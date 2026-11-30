// p241 - a conferencia do reparo entre os dois censos: o que o p239 escreveu e o que o p236 passou a ver.
//
// Porque esta peca existe: o comparador versionado das duas corridas (p170) rege a REPRODUTIBILIDADE duma mesma
// medida -- ele exige que cada folha tenha par na outra ronda. Uma volta de reparo muda o mundo varrido, por isso
// as listas mudam de tamanho e o p170 rebate vermelho com 1 201 folhas sem par, que e a resposta certa a outra
// pergunta. A pergunta desta volta e outra: o reparo escreveu exatamente o que declarou, e o censo novo e o censo
// velho menos exatamente o que foi escrito? Isso e uma particao fechada entre tres registos, e nao tinha
// instrumento. As cifras do censo velhos estao no registo do p236 da ronda sm106l (691 coordenadas) e as do novo
// no registo da ronda sm107b (247); o p239 da ronda sm107a declara 444 escritas e 189 recusadas pelo alvo. O que
// saiu, o que entrou e o que ficou apenas deslocado sao desta peca, que os imprime no proprio registo: as quatro
// classes do vocabulario de coordenadas, mais a diferenca de lista em nomes_sairam e nomes_entraram.
//
// As cinco caras, cada uma com o seu controlo negativo no selfteste:
//   1 proveniencia: os tres registos resolvem em disco e a pegada de cada um bate com o fonte do seu produtor;
//   2 o mesmo feixe: os dois censos e o reparo mediram os mesmos bytes publicados -- sem isto a diferenca nao e
//      do reparo, e sim de eu ter comparado duas publicacoes diferentes;
//   3 a cadeia: o reparo consumiu exatamente o censo de antes (md5 do insumo) e o censo de depois e posterior;
//   4 o mundo: o disco de hoje bate com o `md5_depois` do registo, o blob do historico com o `md5_antes`, o
//      numero de linhas nao mudou, o delta de bytes bate por duas vias e o conjunto que o git da como alterado
//      e o conjunto que o registo nomeia -- a prova da escrita nao vem da vontade do escritor, vem do historico;
//   5 a particao das coordenadas em quatro classes declaradas (inalterada, removida_pelo_reparo,
//      deslocada_por_crescimento, nova_no_censo), impressas mesmo a zero, com as identidades fechadas: removidas
//      = escritas + deslocadas, novas = deslocadas, nenhum nome entra, nenhuma recusada desaparece.
//
// Uso: set P241_SUF=<sufixo> && node scripts/p241-conferencia-do-reparo-entre-os-dois-censos.mjs --antes <reg> --depois <reg> --reparo <reg> [--baseline <ref>]
//      node scripts/p241-conferencia-do-reparo-entre-os-dois-censos.mjs --selfteste
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const EU = 'scripts/p241-conferencia-do-reparo-entre-os-dois-censos.mjs';
const RAIZ = execFileSync('git', ['rev-parse', '--show-toplevel'], { cwd: dirname(fileURLToPath(import.meta.url)), encoding: 'utf8' }).trim().replace(/\\/g, '/');
const T0 = Date.now();

const md5 = (s) => createHash('md5').update(s).digest('hex');
const bytes = (s) => Buffer.byteLength(s, 'utf8');
const linhas = (s) => (s.length === 0 ? 0 : s.split('\n').length);
const o8 = (s) => (s ? String(s).slice(0, 8) : null);
const ID = (s) => String(s).split(' @ ')[0];
const COORD = (s) => String(s).split(' @ ')[1];

// As quatro classes de diferenca de coordenada entre os dois censos. Uma coordenada pode mudar de string sem que
// ninguem a tenha escrito: um token mais longo na mesma linha empurra as ocorrencias que ficam a sua direita. Sem
// esta classe a particao nao fecha, e o verde teria de ser obtido a lancar diferenca em cima de igualdade.
const CLASSES_DE_COORDENADA = ['inalterada', 'removida_pelo_reparo', 'deslocada_por_crescimento', 'nova_no_censo'];

function argvPara() {
  const a = process.argv.slice(2);
  const out = { selfteste: false, antes: null, depois: null, reparo: null, baseline: 'HEAD' };
  for (let i = 0; i < a.length; i++) {
    const t = a[i];
    if (t === '--selfteste') out.selfteste = true;
    else if (t === '--antes') out.antes = a[++i];
    else if (t === '--depois') out.depois = a[++i];
    else if (t === '--reparo') out.reparo = a[++i];
    else if (t === '--baseline') out.baseline = a[++i];
    else throw new Error('ABORTA: argumento nao entendido -- ' + t);
  }
  return out;
}

const linha_de = (c) => { const q = String(c).split(':'); return q[0] + ':' + q[1]; };
const ficheiro_de = (c) => String(c).split(':')[0];
const clonar = (o) => JSON.parse(JSON.stringify(o));

// ============================================================ O NUCLEO (puro, com a leitura injectada)
// ctx = { leAtual(f), leBaseline(f), alteradosPeloGit() } -- no selfteste os tres sao mapas em memoria, na
// corrida real o disco, o blob do git e o `git diff --name-only`. A regua e a mesma nos dois lados.
function conferir(ANT, DEP, REP, ctx, opts) {
  const falhas = [];
  const g = (nome, ok, obtido) => { falhas.push({ portao: nome, verde: !!ok, obtido }); return !!ok; };
  const estaVerde = (r) => !!(r.total && r.total.falha === 0 && r.total.ok > 0);

  // --- cara 1: proveniencia dos tres registos, medida no fonte de cada produtor
  const pegadas = [];
  for (const [rotulo, r] of [['antes', ANT], ['depois', DEP], ['reparo', REP]]) {
    const caminho = r.programa ? join(RAIZ, String(r.programa)) : '';
    const existe = !!caminho && existsSync(caminho);
    const fonte = existe ? readFileSync(caminho, 'utf8') : '';
    pegadas.push({
      rotulo, programa: r.programa, existe,
      bytes_fonte: existe ? bytes(fonte) : null, emissor_bytes: r.emissor_bytes,
      md5_fonte_8: existe ? o8(md5(fonte)) : null, emissor_md5_8: o8(r.emissor_md5),
      bate: existe && bytes(fonte) === r.emissor_bytes && md5(fonte) === r.emissor_md5,
    });
  }
  g('os_tres_registos_resolvem_em_disco_e_a_pegada_bate_com_o_fonte_de_cada_produtor', pegadas.every((p) => p.bate), { pegadas });

  // --- cara 2: os tres falam do mesmo feixe publicado
  const feixes = { antes: ANT.ar, depois: DEP.ar, reparo: REP.ar };
  const campos = ['md5', 'bytes', 'url'];
  const divergem = campos.filter((c) => !(feixes.antes[c] && feixes.antes[c] === feixes.depois[c] && feixes.antes[c] === feixes.reparo[c]));
  g('os_dois_censos_e_o_reparo_medem_o_mesmo_feixe_publicado', divergem.length === 0, { campos, divergem, md5_antes: o8(feixes.antes.md5) });

  // --- cara 3: a cadeia de consumo e o tempo das tres corridas
  const consumo = REP.registro_consumido || {};
  g('o_reparo_consumiu_exatamente_o_censo_de_antes', !!consumo.md5 && consumo.md5 === opts.insumoMd5 && consumo.programa === ANT.programa, {
    consumo_md5_8: o8(consumo.md5), insumo_lido_md5_8: o8(opts.insumoMd5), consumo_programa: consumo.programa, antes_programa: ANT.programa,
  });
  g('o_censo_novo_e_posterior_ao_reparo_e_o_reparo_ao_censo_velho', Date.parse(DEP.em) > Date.parse(REP.em) && Date.parse(REP.em) >= Date.parse(ANT.em), { antes: ANT.em, reparo: REP.em, depois: DEP.em });
  g('os_tres_registos_estao_verdes_e_o_reparo_esta_no_modo_aplicado', estaVerde(ANT) && estaVerde(DEP) && estaVerde(REP) && REP.modo === 'aplicado', { antes: ANT.total, depois: DEP.total, reparo: REP.total, modo: REP.modo });

  // --- cara 4: o mundo (disco e historico) bate com o que o registo da escrita declarou
  const fichas = Object.values(REP.reparo_por_ficheiro || {});
  const soma_reescritas = fichas.reduce((s, f) => s + f.reescritas, 0);
  const soma_coordenadas = fichas.reduce((s, f) => s + f.coordenadas, 0);
  g('as_contas_por_ficheiro_batem_com_o_agregado_do_registo', fichas.length > 0 && soma_reescritas === REP.agregado.reescritas && soma_coordenadas === REP.agregado.coordenadas_de_reparo, {
    soma_reescritas, agregado_reescritas: REP.agregado.reescritas, soma_coordenadas, agregado_coordenadas: REP.agregado.coordenadas_de_reparo, fichas: fichas.length,
  });

  const mundo = [];
  for (const f of fichas) {
    let atual = null; let base = null;
    try { atual = ctx.leAtual(f.ficheiro); } catch (e) { atual = null; }
    try { base = ctx.leBaseline(f.ficheiro); } catch (e) { base = null; }
    mundo.push({
      ficheiro: f.ficheiro,
      md5_depois_bate: atual !== null && md5(atual) === f.md5_depois,
      bytes_depois_bate: atual !== null && bytes(atual) === f.bytes_depois,
      md5_antes_bate: base !== null && md5(base) === f.md5_antes,
      linhas_iguais: atual !== null && base !== null && linhas(atual) === linhas(base),
      delta_por_duas_vias: atual !== null && base !== null && (bytes(atual) - bytes(base)) === (f.bytes_depois - f.bytes_antes),
    });
  }
  const sem = (chave) => mundo.filter((m) => !m[chave]).map((m) => m.ficheiro);
  g('o_disco_de_hoje_bate_com_o_depois_que_o_registo_da_escrita_declarou', mundo.length > 0 && sem('md5_depois_bate').length === 0 && sem('bytes_depois_bate').length === 0, { ficheiros: mundo.length, divergentes: sem('md5_depois_bate').concat(sem('bytes_depois_bate')) });
  g('a_baseline_do_historico_bate_com_o_antes_que_o_registo_da_escrita_declarou', mundo.length > 0 && sem('md5_antes_bate').length === 0, { baseline: opts.baseline, ficheiros: mundo.length, divergentes: sem('md5_antes_bate') });
  g('o_numero_de_linhas_de_cada_ficheiro_nao_mudou_entre_a_baseline_e_o_disco', mundo.length > 0 && sem('linhas_iguais').length === 0, { divergentes: sem('linhas_iguais') });
  g('o_delta_de_bytes_de_cada_ficheiro_bate_por_duas_vias', mundo.length > 0 && sem('delta_por_duas_vias').length === 0, { explicacao: 'uma via e disco menos baseline, a outra e o par de cifras do registo', divergentes: sem('delta_por_duas_vias') });

  const nomeados = fichas.map((f) => f.ficheiro).sort();
  const peloGit = (ctx.alteradosPeloGit() || []).slice().sort();
  const so_no_registo = nomeados.filter((n) => peloGit.indexOf(n) < 0);
  const so_no_git = peloGit.filter((n) => nomeados.indexOf(n) < 0);
  g('o_que_o_git_da_como_alterado_e_a_lista_que_o_registo_nomeia', nomeados.length > 0 && so_no_registo.length === 0 && so_no_git.length === 0, { registo: nomeados.length, git: peloGit.length, so_no_registo, so_no_git });

  // --- cara 5: a particao das coordenadas entre os dois censos
  const mapa = (r) => { const m = {}; for (const f of (r.classe_que_rebenta || [])) m[f.nome] = (f.coordenadas || []).slice(); return m; };
  const A = mapa(ANT); const B = mapa(DEP);
  const escritos = new Set(nomeados);
  const recusadas = new Set((REP.coordenadas_recusadas_pelo_alvo || []).map((x) => x.nome + ' @ ' + x.coord));
  const saida = {}; for (const c of CLASSES_DE_COORDENADA) saida[c] = [];
  const nomesA = Object.keys(A); const nomesB = Object.keys(B);
  const totalA = nomesA.reduce((s, n) => s + A[n].length, 0);
  const totalB = nomesB.reduce((s, n) => s + B[n].length, 0);
  for (const n of nomesA) {
    const emB = new Set(B[n] || []);
    const linhasB = new Set([...emB].map(linha_de));
    for (const c of A[n]) {
      const id = n + ' @ ' + c;
      if (emB.has(c)) { saida.inalterada.push(id); continue; }
      if (linhasB.has(linha_de(c))) { saida.deslocada_por_crescimento.push(id); continue; }
      saida.removida_pelo_reparo.push(id);
    }
  }
  const vistas = new Set(); for (const n of nomesA) for (const c of A[n]) vistas.add(n + ' @ ' + c);
  for (const n of nomesB) for (const c of B[n]) if (!vistas.has(n + ' @ ' + c)) saida.nova_no_censo.push(n + ' @ ' + c);

  const removidas = saida.removida_pelo_reparo.length + saida.deslocada_por_crescimento.length;
  const fora_dos_escritos = saida.removida_pelo_reparo.concat(saida.deslocada_por_crescimento).filter((id) => !escritos.has(ficheiro_de(COORD(id))));
  g('toda_coordenada_que_desapareceu_do_censo_vive_num_ficheiro_que_o_reparo_escreveu', fora_dos_escritos.length === 0, { removidas, fora_dos_escritos: fora_dos_escritos.slice(0, 20) });
  g('as_coordenadas_removidas_partem_se_entre_escrita_e_deslocamento', removidas === REP.agregado.reescritas + saida.deslocada_por_crescimento.length, { removidas, escritas: REP.agregado.reescritas, deslocadas: saida.deslocada_por_crescimento.length });

  const mal_emparelhadas = saida.deslocada_por_crescimento.filter((id) => {
    const n = ID(id); const c = COORD(id);
    return saida.nova_no_censo.filter((outro) => ID(outro) === n && linha_de(COORD(outro)) === linha_de(c)).length !== 1;
  });
  g('cada_coordenada_deslocada_tem_um_unico_par_novo_na_mesma_linha', saida.deslocada_por_crescimento.length === saida.nova_no_censo.length && mal_emparelhadas.length === 0, {
    deslocadas: saida.deslocada_por_crescimento.length, novas: saida.nova_no_censo.length, mal_emparelhadas: mal_emparelhadas.slice(0, 20),
  });

  const no_censo_novo = new Set(); for (const n of nomesB) for (const c of B[n]) no_censo_novo.add(n + ' @ ' + c);
  const recusadas_perdidas = [...recusadas].filter((id) => !no_censo_novo.has(id));
  g('nenhuma_coordenada_recusada_pelo_alvo_desapareceu_do_censo', recusadas_perdidas.length === 0, { recusadas_no_registo: recusadas.size, ausentes_no_censo_novo: recusadas_perdidas.slice(0, 20) });
  // O censo do que ficou de fora, em dados e nao em portao: a recusa e legitima (o ficheiro pincha outro alvo),
  // por isso uma cara que a proibisse seria o defeito da regua que so sabe negar. O que a volta seguinte precisa
  // de ler sao os nomes e as familias, medidos aqui e nao lembrados de uma sonda avulsa.
  const recus = (REP.coordenadas_recusadas_pelo_alvo || []);
  const censo_das_recusadas = {
    coordenadas: recus.length,
    nomes: new Set(recus.map((x) => x.nome)).size,
    ficheiros: new Set(recus.map((x) => x.ficheiro)).size,
    por_alvo: recus.reduce((m, x) => { const k = String(x.alvo || 'sem_alvo'); m[k] = (m[k] || 0) + 1; return m; }, {}),
    em_ficheiro_escrito: recus.filter((x) => escritos.has(x.ficheiro)).length,
  };

  const entraram = nomesB.filter((n) => !A[n]);
  const sairam = nomesA.filter((n) => !B[n]);
  // Um nome que sai do censo sem deixar coordenada pode sair por duas razoes: o reparo escreveu-lhe as
  // coordenadas (legitimo) ou o censo novo deixou de o listar por qualquer outro motivo (a classe a que ele
  // pertence mudou, o instrumento foi apagado, a pasta varrida passou a ser outra). A partida sem base e a
  // segunda cara. A versao ingenua -- "saiu deixando coordenada inalterada" -- nunca tem positivo, porque as
  // coordenadas dum nome ausente do censo novo nao tem onde ser inalteradas: a chave e o nome, e o nome foi.
  const partida_sem_base = sairam.filter((n) => A[n].some((c) => !escritos.has(ficheiro_de(c))));
  g('nenhum_nome_novo_entra_e_todo_nome_que_sai_deixa_o_censo_por_ficheiro_escrito', entraram.length === 0 && partida_sem_base.length === 0, { entraram, sairam: sairam.length, partida_sem_base: partida_sem_base.slice(0, 20) });
  g('o_agregado_dos_dois_censos_bate_com_o_numero_de_coordenadas_escritas', totalA - REP.agregado.reescritas === totalB && totalA - removidas + saida.nova_no_censo.length === totalB, {
    coordenadas_antes: totalA, coordenadas_depois: totalB, escritas: REP.agregado.reescritas, removidas, novas: saida.nova_no_censo.length,
  });
  // Sem portao aqui: cada coordenada de A cai por construcao em uma e uma unica classe, e cada coordenada de B ou
  // e inalterada ou e nova, por isso "as classes partem por inteiro os dois censos" nunca tem corrida legitima em
  // que mude. e o fecho com o registo da escrita que mede (as_coordenadas_removidas_partem_se), nao a soma das
  // proprias buckets. As quatro classes vao como dados impressos, com os nomes e as listas, mesmo a zero.
  const classes_impresas = CLASSES_DE_COORDENADA.map((c) => c + '=' + saida[c].length);

  const nomes_dos_portaos = falhas.map((f) => f.portao);
  // A conta e feita no instante em que esta cara corre, por isso nao pode ser lida como o numero de portaos da
  // corrida: as duas caras de higiene seguem-se a ela. O que mede sao os duplicados, e a lista diz-no.
  g('os_portaos_desta_corrida_tem_nomes_distintos', new Set(nomes_dos_portaos).size === nomes_dos_portaos.length, {
    portaos_contados_ate_aqui: nomes_dos_portaos.length, duplicados: nomes_dos_portaos.filter((n, i) => nomes_dos_portaos.indexOf(n) !== i),
  });
  g('nenhum_portao_fica_sem_cara_medida', falhas.every((f) => f.obtido !== undefined && f.obtido !== null), { sem_cara: falhas.filter((f) => !f.obtido).map((f) => f.portao) });

  return {
    pegadas, feixes, fichas, mundo, saida,
    vocabulario: { classes: CLASSES_DE_COORDENADA, impresso: classes_impresas },
    agregado: {
      nomes_antes: nomesA.length, nomes_depois: nomesB.length, coordenadas_antes: totalA, coordenadas_depois: totalB,
      escritas: REP.agregado.reescritas, recusadas: recusadas.size, inalteradas: saida.inalterada.length,
      removidas_pelo_reparo: saida.removida_pelo_reparo.length, deslocadas: saida.deslocada_por_crescimento.length,
      novas: saida.nova_no_censo.length, nomes_sairam: sairam.length, nomes_entraram: entraram.length,
      ficheiros_no_registo: nomeados.length, ficheiros_pelo_git: peloGit.length,
    },
    recusadas: censo_das_recusadas,
    listas: {
      nomes_que_sairam: sairam.slice().sort(),
      coordenadas_deslocadas: saida.deslocada_por_crescimento.slice().sort(),
      coordenadas_novas: saida.nova_no_censo.slice().sort(),
    },
    falhas,
  };
}

// ============================================================ SELFTESTE
function selfteste() {
  const AR = { url: 'https://fx-exemplo.workers.dev', md5: 'a'.repeat(32), bytes: 1234 };
  const folha = (nome, coords) => ({ nome, coordenadas: coords });
  const ficha = (ficheiro, escritas, atual, base) => ({
    ficheiro, coordenadas: escritas, reescritas: escritas,
    bytes_antes: bytes(base), bytes_depois: bytes(atual), md5_antes: md5(base), md5_depois: md5(atual),
  });
  const mkCtx = (mapa, baseline, alterados) => ({
    leAtual: (f) => { if (mapa[f] === undefined) throw new Error('ausente no disco sintetico'); return mapa[f]; },
    leBaseline: (f) => { if (baseline[f] === undefined) throw new Error('ausente na baseline sintetica'); return baseline[f]; },
    alteradosPeloGit: () => alterados,
  });

  const BASE = { 'fx-um.mjs': 'aa\nbb\n', 'fx-dois.mjs': 'cc\n', 'fx-tres.mjs': 'dd\n' };
  const ATUAL = { 'fx-um.mjs': 'aaaa\nbbbb\n', 'fx-dois.mjs': 'cccc\n', 'fx-tres.mjs': 'dd\n' };
  const ESCRITOS = ['fx-um.mjs', 'fx-dois.mjs'];

  const ANT = {
    programa: 'scripts/p236-fx.mjs', em: '2026-11-30T00:00:00.000Z', ar: AR, total: { ok: 1, falha: 0 },
    instrumentos: { pasta: 'scripts' }, emissor_bytes: 0, emissor_md5: '',
    classe_que_rebenta: [
      folha('#-fx-um', ['fx-um.mjs:1:1', 'fx-um.mjs:2:1', 'fx-dois.mjs:1:1']),
      folha('#-fx-dois', ['fx-um.mjs:2:7', 'fx-tres.mjs:1:1']),
    ],
  };
  const REP = {
    programa: 'scripts/p239-fx.mjs', em: '2026-11-30T01:00:00.000Z', ar: AR, total: { ok: 1, falha: 0 }, modo: 'aplicado',
    registro_consumido: { programa: 'scripts/p236-fx.mjs', md5: 'ainda nao' },
    agregado: { reescritas: 3, coordenadas_de_reparo: 3 },
    reparo_por_ficheiro: { 0: ficha('fx-um.mjs', 2, ATUAL['fx-um.mjs'], BASE['fx-um.mjs']), 1: ficha('fx-dois.mjs', 1, ATUAL['fx-dois.mjs'], BASE['fx-dois.mjs']) },
    coordenadas_recusadas_pelo_alvo: [{ nome: '#-fx-dois', coord: 'fx-tres.mjs:1:1', ficheiro: 'fx-tres.mjs', alvo: 'pin_antigo' }],
    emissor_bytes: 0, emissor_md5: '',
  };
  const DEP = {
    programa: 'scripts/p236-fx.mjs', em: '2026-11-30T02:00:00.000Z', ar: AR, total: { ok: 1, falha: 0 },
    instrumentos: { pasta: 'scripts' }, emissor_bytes: 0, emissor_md5: '',
    classe_que_rebenta: [folha('#-fx-dois', ['fx-um.mjs:2:9', 'fx-tres.mjs:1:1'])],
  };
  // A particao esperada deste par: tres coordenadas escritas caem (2 em fx-um, 1 em fx-dois), uma sobe de coluna
  // porque o token da sua esquerda cresceu (fx-um:2:7 -> fx-um:2:9), uma fica inalterada e recusada pelo alvo.
  // 5 coordenadas antes, 2 depois, e 5 - 3 = 2 fecha o agregado pelos dois sentidos.
  const OPTS = { baseline: 'HEAD', insumoMd5: null };
  OPTS.insumoMd5 = 'md5-do-censo-de-antes';
  REP.registro_consumido.md5 = OPTS.insumoMd5;
  // Os produtores dos fixtures nao existem em disco: a cara 1 e exercida a parte, com o fonte desta propria peca.
  for (const r of [ANT, DEP, REP]) {
    r.programa = EU;
    const fonte = readFileSync(join(RAIZ, EU), 'utf8');
    r.emissor_bytes = bytes(fonte);
    r.emissor_md5 = md5(fonte);
  }
  // O registro consumido aponta para o produtor do censo de antes, que e o ANT: os dois partilham o nome depois
  // desta troca, senao a cara 3 rebate vermelha por causa do fixture e nao por causa da regua.
  REP.registro_consumido.programa = ANT.programa;
  const ctxBase = () => mkCtx(ATUAL, BASE, ESCRITOS);
  const verde = conferir(ANT, DEP, REP, ctxBase(), OPTS);

  const casos = [];
  const ok = (nome, esperado, obtido) => casos.push({ nome, esperado, obtido, passou: esperado === obtido });
  const cara = (res, prefixo) => { const f = res.falhas.find((x) => x.portao.indexOf(prefixo) === 0); return f ? f.verde : null; };

  ok('verde_base_todas_as_caras_fecham', true, verde.falhas.every((f) => f.verde));
  ok('verde_base_a_particao_bate', 'inalteradas=1 removidas_pelo_reparo=3 deslocadas=1 novas=1', ['inalteradas', 'removidas_pelo_reparo', 'deslocadas', 'novas'].map((k) => k + '=' + verde.agregado[k]).join(' '));
  ok('verde_base_o_agregado_dos_dois_censos', '5->2', verde.agregado.coordenadas_antes + '->' + verde.agregado.coordenadas_depois);
  ok('verde_base_as_quatro_classes_estao_declaradas', 4, Object.keys(verde.saida).length);
  ok('verde_base_o_censo_das_recusadas_tem_nomes_e_familia', 'coordenadas=1 nomes=1 ficheiros=1 em_ficheiro_escrito=0 por_alvo={"pin_antigo":1}',
    ['coordenadas', 'nomes', 'ficheiros', 'em_ficheiro_escrito'].map((k) => k + '=' + verde.recusadas[k]).join(' ') + ' por_alvo=' + JSON.stringify(verde.recusadas.por_alvo));
  ok('verde_base_nenhum_portao_sem_cara', true, cara(verde, 'nenhum_portao_fica_sem_cara_medida'));

  const negativos = [
    ['negativo_os_dois_censos_nao_medem_o_mesmo_feixe', 'os_dois_censos', () => { const x = clonar(DEP); x.ar = { url: AR.url, md5: 'b'.repeat(32), bytes: 1234 }; return x; }, 'DEP'],
    ['negativo_o_reparo_consumiu_outro_censo', 'o_reparo_consumiu', () => { const x = clonar(REP); x.registro_consumido.md5 = md5('outro censo'); return x; }, 'REP'],
    ['negativo_o_reparo_nao_consuiu_o_programa_do_antes', 'o_reparo_consumiu', () => { const x = clonar(REP); x.registro_consumido.programa = 'scripts/outra-peca.mjs'; return x; }, 'REP'],
    ['negativo_o_censo_novo_e_anterior_ao_reparo', 'o_censo_novo_e_posterior', () => { const x = clonar(DEP); x.em = '2026-11-30T00:30:00.000Z'; return x; }, 'DEP'],
    ['negativo_um_nome_novo_entra_no_censo', 'nenhum_nome_novo_entra', () => { const x = clonar(DEP); x.classe_que_rebenta.push(folha('#-fx-novo', ['fx-sete.mjs:1:1'])); return x; }, 'DEP'],
    ['negativo_um_nome_sai_sem_ficheiro_escrito_por_tras', 'nenhum_nome_novo_entra', () => {
      const a = clonar(ANT); a.classe_que_rebenta.push(folha('#-fx-cinco', ['fx-tres.mjs:1:1']));
      return [a, clonar(DEP)];
    }, 'AMBOS'],
    ['negativo_uma_coordenada_recusada_desapareceu', 'nenhuma_coordenada_recusada', () => { const x = clonar(DEP); x.classe_que_rebenta = [folha('#-fx-dois', ['fx-um.mjs:2:9'])]; return x; }, 'DEP'],
    ['negativo_uma_deslocada_fica_sem_par_novo', 'cada_coordenada_deslocada', () => { const x = clonar(DEP); x.classe_que_rebenta = [folha('#-fx-dois', ['fx-um.mjs:2:9', 'fx-um.mjs:2:40', 'fx-tres.mjs:1:1'])]; return x; }, 'DEP'],
    ['negativo_uma_removida_vive_fora_dos_ficheiros_escritos', 'toda_coordenada_que_desapareceu', () => {
      const a = clonar(ANT); a.classe_que_rebenta.push(folha('#-fx-quatro', ['fx-nove.mjs:3:3']));
      const d = clonar(DEP); d.classe_que_rebenta.push(folha('#-fx-quatro', []));
      return [a, d];
    }, 'AMBOS'],
    ['negativo_o_numero_de_escritas_nao_bate_com_as_removidas', 'as_coordenadas_removidas_partem_se', () => { const x = clonar(REP); x.agregado.reescritas = 2; x.reparo_por_ficheiro[0].reescritas = 1; return x; }, 'REP'],
    ['negativo_o_disco_diverge_do_depois_declarado', 'o_disco_de_hoje', 'DISCO'],
    ['negativo_a_baseline_diverge_do_antes_declarado', 'a_baseline_do_historico', 'BASELINE'],
    ['negativo_uma_linha_entrou_no_ficheiro', 'o_numero_de_linhas', 'LINHA'],
    ['negativo_o_delta_de_bytes_nao_bate_por_duas_vias', 'o_delta_de_bytes', 'DELTA'],
    ['negativo_o_git_mostra_um_ficheiro_que_o_registo_nao_nomeia', 'o_que_o_git_da_como_alterado', 'GIT'],
    ['negativo_o_reparo_esta_em_modo_medida', 'os_tres_registos_estao_verdes', () => { const x = clonar(REP); x.modo = 'medida'; return x; }, 'REP'],
    ['negativo_o_censo_novo_esta_vermelho', 'os_tres_registos_estao_verdes', () => { const x = clonar(DEP); x.total = { ok: 1, falha: 3 }; return x; }, 'DEP'],
    ['negativo_a_pegada_do_produtor_diverge_do_fonte', 'os_tres_registos_resolvem', () => { const x = clonar(REP); x.emissor_md5 = 'z'.repeat(32); return x; }, 'REP'],
    ['negativo_umas_contas_por_ficheiro_divergem_do_agregado', 'as_contas_por_ficheiro', () => { const x = clonar(REP); x.agregado.reescritas = 9; return x; }, 'REP'],
  ];
  for (const [nome, prefixo, mut, alvo] of negativos) {
    const A2 = clonar(ANT); const D2 = clonar(DEP); const R2 = clonar(REP);
    let c = ctxBase();
    if (mut === 'DISCO') { const m = Object.assign({}, ATUAL); m['fx-um.mjs'] = m['fx-um.mjs'] + ' '; c = mkCtx(m, BASE, ESCRITOS); }
    else if (mut === 'BASELINE') { const b = Object.assign({}, BASE); b['fx-dois.mjs'] = b['fx-dois.mjs'] + ' '; c = mkCtx(ATUAL, b, ESCRITOS); }
    // O mutante tem de acrescentar uma LINHA, nao letras: 'xx' colado no fim de um texto que ja acaba em salto
    // ocupa a linha vazia que contava, e o contador nao se move -- o vermelho que se esperava era do fixture.
    else if (mut === 'LINHA') { const m = Object.assign({}, ATUAL); m['fx-um.mjs'] = m['fx-um.mjs'] + 'xx\n'; c = mkCtx(m, BASE, ESCRITOS); }
    else if (mut === 'DELTA') { const m = Object.assign({}, ATUAL); m['fx-dois.mjs'] = 'cc\n'; c = mkCtx(m, BASE, ESCRITOS); }
    else if (mut === 'GIT') { c = mkCtx(ATUAL, BASE, ESCRITOS.concat(['fx-extra.mjs'])); }
    else {
      const v = mut();
      if (alvo === 'DEP') { D2.ar = v.ar; D2.em = v.em; D2.total = v.total; D2.classe_que_rebenta = v.classe_que_rebenta; }
      else if (alvo === 'REP') { R2.registro_consumido = v.registro_consumido; R2.modo = v.modo; R2.agregado = v.agregado; R2.reparo_por_ficheiro = v.reparo_por_ficheiro; R2.emissor_md5 = v.emissor_md5; }
      else if (alvo === 'AMBOS') { A2.classe_que_rebenta = v[0].classe_que_rebenta; D2.classe_que_rebenta = v[1].classe_que_rebenta; }
    }
    ok(nome, false, cara(conferir(A2, D2, R2, c, OPTS), prefixo));
  }

  // A mesma cara no ramo legitimo do zero: um censo novo em que o reparo nao deslocou nenhuma coordenada tem de
  // imprimir deslocadas=0 novas=0, manter as duas listas vazias no registo e continuar verde. Sem este caso a cara
  // so saberia proibir, que e o defeito do portao agregado de sempre.
  const D_sem_desloc = clonar(DEP);
  D_sem_desloc.classe_que_rebenta = [folha('#-fx-dois', ['fx-um.mjs:2:7', 'fx-tres.mjs:1:1'])];
  const sd = conferir(ANT, D_sem_desloc, REP, ctxBase(), OPTS);
  ok('positivo_a_ausencia_de_deslocadas_e_a_classe_a_zero_impressa', true,
    cara(sd, 'cada_coordenada_deslocada') === true && cara(sd, 'as_coordenadas_removidas_partem_se') === true
    && sd.agregado.deslocadas === 0 && sd.agregado.novas === 0
    && sd.vocabulario.impresso.join(' ') === 'inalterada=2 removida_pelo_reparo=3 deslocada_por_crescimento=0 nova_no_censo=0'
    && sd.listas.coordenadas_deslocadas.length === 0 && sd.listas.coordenadas_novas.length === 0);

  const faltas = casos.filter((c) => !c.passou);
  for (const c of casos) console.log('  ' + c.nome + ' esperado=' + String(c.esperado) + ' obtido=' + String(c.obtido) + (c.passou ? '' : '  <-- FALTA'));
  console.log('FIXTURES casos=' + casos.length + ' faltas=' + JSON.stringify(faltas.map((c) => c.nome)));
  console.log('  CARAS ' + verde.falhas.length + ' verdes_no_verde_base=' + verde.falhas.filter((f) => f.verde).length);
  const veredito = faltas.length === 0 ? 'P241_SELFTESTE ' + casos.length + '/0 sufixo=' + SUF : 'P241_SELFTESTE ' + casos.length + '/' + faltas.length + ' sufixo=' + SUF;
  // O selfteste tambem e um achado e vive num registo, nao so no stdout: e a unica prova de que cada cara tem
  // fixture que dispara, e um registo sem pegada do emissor nao amarra o verde ao fonte que esta em disco.
  const OUT_ST = join(RAIZ, 'evidence', 'p241-selfteste-do-instrumento-' + SUF + '.json');
  if (existsSync(OUT_ST)) throw new Error('ABORTA: o registro do selfteste existe, nao se sobrescreve -- ' + OUT_ST);
  const fonte_st = readFileSync(join(RAIZ, EU), 'utf8');
  const obtido_st = {};
  for (const c of casos) obtido_st[c.nome] = c.passou === true;
  mkdirSync(join(RAIZ, 'evidence'), { recursive: true });
  writeFileSync(OUT_ST, JSON.stringify({
    programa: EU, em: new Date().toISOString(), dur_ms: Date.now() - T0, sufixo: SUF, modo: 'selfteste',
    emissor_bytes: bytes(fonte_st), emissor_md5: md5(fonte_st),
    casos: casos.length, faltas: faltas.map((c) => c.nome), obtido: obtido_st,
    caras_do_verde_base: { contadas: verde.falhas.length, verdes: verde.falhas.filter((f) => f.verde).length },
    o_que_prova: 'que cada cara da conferencia tem um mutante que a faz falhar e que nenhum mutante inocuo a faz falhar, incluindo a ausencia de deslocadas a imprimir a sua classe a zero.',
    o_que_NAO_prova: 'que os insumos da volta batem com os registos que declaram -- isso e a cara da corrida de medida, com outro sufixo e outro registo.',
    veredito,
  }, null, 1), 'utf8');
  console.log('  registo=' + OUT_ST);
  console.log(veredito);
  process.exit(faltas.length === 0 ? 0 : 1);
}

const ARG = argvPara();
const SUF = String(process.env.P241_SUF || '').trim();
if (!SUF) throw new Error('ABORTA: P241_SUF e obrigatorio (cada corrida tem o seu nome, nunca se sobrescreve um registo)');

if (ARG.selfteste) selfteste();

if (!ARG.antes || !ARG.depois || !ARG.reparo) throw new Error('ABORTA: --antes, --depois e --reparo sao obrigatorios');
const cam = (p) => (/^[A-Za-z]:/.test(p) || p.indexOf('/') === 0 ? p : join(RAIZ, p));
const insumos = {};
for (const [rotulo, p] of [['antes', ARG.antes], ['depois', ARG.depois], ['reparo', ARG.reparo]]) {
  const c = cam(p);
  if (!existsSync(c)) throw new Error('ABORTA: o insumo ' + rotulo + ' nao resolve em disco -- ' + c);
  const bruto = readFileSync(c, 'utf8');
  const r = JSON.parse(bruto);
  insumos[rotulo] = { caminho: c, bytes: bytes(bruto), md5: md5(bruto), programa: r.programa, em: r.em };
}
const OUT = join(RAIZ, 'evidence', 'p241-conferencia-do-reparo-entre-os-dois-censos-' + SUF + '.json');
if (existsSync(OUT)) throw new Error('ABORTA: o registro existe, nao se sobrescreve -- ' + OUT);

const ANT = JSON.parse(readFileSync(cam(ARG.antes), 'utf8'));
const DEP = JSON.parse(readFileSync(cam(ARG.depois), 'utf8'));
const REP = JSON.parse(readFileSync(cam(ARG.reparo), 'utf8'));
const PASTA = (ANT.instrumentos && ANT.instrumentos.pasta) || '';
if (!PASTA) throw new Error('ABORTA: a pasta varrida nao se le do censo de antes (instrumentos.pasta) -- nada de a lembrar');
const git = (args) => execFileSync('git', args, { cwd: RAIZ, encoding: 'utf8', maxBuffer: 128 * 1024 * 1024 });
const ctx = {
  leAtual: (f) => readFileSync(join(RAIZ, PASTA, f), 'utf8'),
  leBaseline: (f) => git(['show', ARG.baseline + ':' + PASTA + '/' + f]),
  alteradosPeloGit: () => git(['diff', '--name-only', ARG.baseline, '--', PASTA]).split('\n').map((s) => s.trim()).filter(Boolean).map((s) => s.slice(PASTA.length + 1)),
};
const R = conferir(ANT, DEP, REP, ctx, { baseline: ARG.baseline, insumoMd5: insumos.antes.md5 });
const faltas = R.falhas.filter((f) => !f.verde);

const fonte = readFileSync(join(RAIZ, EU), 'utf8');
const registo = {
  programa: EU,
  em: new Date().toISOString(),
  dur_ms: Date.now() - T0,
  sufixo: SUF,
  baseline: ARG.baseline,
  emissor_bytes: bytes(fonte),
  emissor_md5: md5(fonte),
  insumos,
  vocabularios: { classes_de_coordenada: CLASSES_DE_COORDENADA, impresso: R.vocabulario.impresso },
  agregado: R.agregado,
  recusadas: R.recusadas,
  pegadas: R.pegadas,
  feixe: R.feixes,
  listas: R.listas,
  portoes: R.falhas,
  total: { ok: R.falhas.length - faltas.length, falha: faltas.length },
  o_que_prova: 'que os tres registos vem dos produtores que declaram e que esses fontes estao em disco, que os tres medem os mesmos bytes publicados, que a escrita do reparo bate ficheiro a ficheiro com o blob da baseline e com o disco de hoje sem mudar o numero de linhas, e que o censo novo e o censo velho menos exatamente as coordenadas escritas, com as deslocadas emparelhadas com as novas e as recusadas pelo alvo todas presentes.',
  o_que_NAO_prova: 'que os instrumentos reparados passem a correr: nada foi executado num browser nesta volta; que as coordenadas recusadas pelo alvo estejam certas -- so registra que continuam no censo; que o feixe publicado seja o sucesso do aplicativo; e nao mede reprodutibilidade de corrida, que e a cara do p170.',
  veredito: faltas.length === 0 ? 'P241_VERDE' : 'P241_VERMELHO',
};
mkdirSync(join(RAIZ, 'evidence'), { recursive: true });
writeFileSync(OUT, JSON.stringify(registo, null, 1), 'utf8');

for (const f of R.falhas) console.log('portao_' + f.portao + '=' + (f.verde ? 'OK' : 'FALTA') + ' obtido=' + JSON.stringify(f.obtido).slice(0, 400));
console.log('  agregado=' + JSON.stringify(R.agregado));
console.log('  recusadas=' + JSON.stringify(R.recusadas));
console.log('  classes=' + R.vocabulario.impresso.join(' '));
console.log('  nomes_que_sairam=' + R.listas.nomes_que_sairam.length + ' sairam=' + JSON.stringify(R.listas.nomes_que_sairam.slice(0, 5)) + ' entraram=' + R.agregado.nomes_entraram + ' deslocadas=' + R.agregado.deslocadas + ' novas=' + R.agregado.novas);
console.log('  registo=' + OUT);
console.log('P241_' + (faltas.length === 0 ? 'VERDE ' : 'VERMELHO ') + (R.falhas.length - faltas.length) + '/' + faltas.length + ' sufixo=' + SUF);
process.exit(faltas.length === 0 ? 0 : 1);
