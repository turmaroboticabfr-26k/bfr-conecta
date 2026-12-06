// P341 (SOMENTE LEITURA) — as entradas que um fonte versionado declara e que nao estao no indice.
//
// Por que existe: o §SM.149 versionou o `scripts/p338-pen22-oraculo-da-portaria-preflight.mjs` e o seu registo,
// mas o `ENTRADAS` do p338 le dois ficheiros que so existem na arvore de trabalho. Um comite que depende dum
// input nao versionado reproduce-se nesta maquina e morre noutro clone: a cifra `27/0` do pre-voo passa a ser
// uma memoria, nao uma medicao. Nenhum portao meu media isto — o `ah1` julga citacoes do diario contra o disco,
// e uma entrada de fonte nunca citada no diario nunca entrou no caminho dele.
//
// A regua e por produtor, nunca por etiqueta (licao do §SM.149): cada caminho sai com o nome do fonte que o le.
// O indice e medido por `git ls-files`, nunca por `existsSync` — a confusao dos dois e precisamente o defeito que
// esta peca apanha: um ficheiro pode estar em disco e fora do indice, e e isso que torna o comite nao re-produzivel.
//
// Duas voltas anteriores (sm258a, sm258b) mediram um dominio mais estreito do que os blocos declaram:
// 1) a lista de cinco prefixos aceitava so `evidence/ docs/ app/ scripts/ worker/` e descartava cinco caminhos de
//    valor que estao no indice: `audit-publicacao-v148.json`, `audit-publicacao-v149.json`, `audit-publicacao-v151.json`
//    e os dois `worker-deploy-vNNN-*/esperado-vNNN.json` dos blocos do p283, do p296 e do p335. A sonda de sessao
//    contou 25 strings com a lista e 30 com a regra; a lista lembrada e o defeito, a regra por classe e a medida.
// 2) a classe INEXISTENTE nao prova peca partida: o `scripts/p335-pos-deploy-e-diario-da-v154.mjs` declara a rota
//    `evidence/p206-activos-do-ar-por-http-sm238c.json` e cai na reserva `-VERMELHO.json` (linhas 52-57 dele), que
//    e o nome que o proprio registo grava em `rotas_lidas` com `rota_vermelha_usada=true`; quem escreve o sufixo e
//    o `scripts/p206-activos-do-ar-por-http.mjs:331`. Desde o sm258c cada INEXISTENTE sai com a causa classificada e
//    a rota de reserva conferida no indice, porque um censo sem causa lida e uma etiqueta.
//
// O censo de `fora_do_indice` imprime-se mesmo quando vazio e nao e portao: uma entrada nao versionada pode ser
// legitima (sonda intermedia, caminho de ambiente), e um portao que proibe uma classe legitima fica verde porque
// proibe, nao porque mede — licao do §SM.148. O que os portoes julgam e a saude do instrumento.
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';

const SUF = process.env.P341_SUF;
if (!SUF) throw new Error('ABORTA: falta P341_SUF — o nome do registo nao se lembra, declara-se');
const REPO = fs.realpathSync('.');
if (!/[\\/]bfr-conecta$/.test(REPO)) throw new Error('ABORTA: a peca corre na raiz do repo, o cwd lido e ' + REPO);
const MINHA_PAGINA = 'scripts/p341-entradas-de-peca-versionada-fora-do-indice.mjs';
const OUT = REPO + '/evidence/p341-entradas-de-peca-versionada-fora-do-indice-' + SUF + '.json';
if (fs.existsSync(OUT)) throw new Error('ABORTA: ' + OUT + ' existe - correr com outro nome, nao por cima');
const pegada = (b) => createHash('md5').update(b).digest('hex');

// Regua de dominio por classe medida, nao por prefixo lembrado. As quatro causas sao as unicas formas que o
// extractor pode encontrar alem de um caminho: absoluto (fora do indice por natureza), selector de browser,
// string com espaco (prosa ou seletor composto) e string sem extensao (nome de chave, diretorio, identificador).
const CAUSAS_DE_REJEICAO = ['ABSOLUTO_FORA_DO_INDICE', 'SELECTOR', 'TEM_ESPACO', 'SEM_EXTENSAO', 'SEM_LITERAL'];
function causaDeRejeicao(s) {
  if (/^[A-Za-z]:[\\/]/.test(s) || s.startsWith('/')) return 'ABSOLUTO_FORA_DO_INDICE';
  if (/^[#.[]/.test(s)) return 'SELECTOR';
  if (/\s/.test(s)) return 'TEM_ESPACO';
  if (!/\.[A-Za-z0-9]{1,6}$/.test(s)) return 'SEM_EXTENSAO';
  return null;
}

function indiceDoGit() {
  const saida = execFileSync('git', ['-C', REPO, 'ls-files'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  return new Set(saida.split('\n').filter((l) => l !== ''));
}

// Extrai o corpo de `const ENTRADAS = { ... }` contando chavetas: um regex nao fecha o bloco quando ha join(...)
// aninhado, e um bloco lido a meio daria menos caminhos do que o fonte declara.
// O dominio e o bloco de escopo de ficheiro (declarado na coluna zero). A mediacao sm258a apanhou o motivo:
// `scripts/p36b2-navegador-supervisao.mjs` tem um `const ENTRADAS` dentro duma funcao injectada no browser, cujo
// conteudo sao selectors CSS e nao caminhos. Um identificador, duas classes: julgar as duas com a mesma regua da
// vermelho da sonda, nao do objecto (licao do §SM.120/§SM.66). Os blocos locais ficam listados por nome, nao
// engolidos.
function blocosDasEntradas(txt) {
  const out = { escopo_de_ficheiro: null, locais: [] };
  const re = /^const ENTRADAS\b|^[ \t]+const ENTRADAS\b/gm;
  let m;
  while ((m = re.exec(txt)) !== null) {
    const emColunaZero = /^const ENTRADAS\b/.test(m[0]);
    const a = txt.indexOf('{', m.index);
    if (a < 0) continue;
    let fundo = 0, fim = -1;
    for (let i = a; i < txt.length; i++) {
      if (txt[i] === '{') fundo++;
      else if (txt[i] === '}') { fundo--; if (fundo === 0) { fim = i; break; } }
    }
    if (fim < 0) continue;
    const corpo = txt.slice(a + 1, fim);
    if (emColunaZero) out.escopo_de_ficheiro = corpo;
    else out.locais.push({
      offset: m.index,
      caminhos: entradasDoCorpo(corpo).caminhos.length,
      selectors: selectorsDoCorpo(corpo).length,
      rejeitados: entradasDoCorpo(corpo).rejeitados.length,
    });
  }
  return out;
}

function corpoDasEntradas(txt) {
  return blocosDasEntradas(txt).escopo_de_ficheiro;
}

// So o lado direito dos dois-pontos e lido: e assim que as chaves do objecto deixam de contar como caminhos e que
// uma expressao concatenada (`SESSAO + '/deploy-v154-stdout.txt'`) sai registada como nao literal, com o literal que
// ela contem, em vez de entrar no censo como se fosse um caminho inteiro.
function entradasDoCorpo(corpo) {
  const caminhos = [], rejeitados = [], naoLiterais = [];
  for (const linha of corpo.split('\n')) {
    const dp = linha.indexOf(':');
    if (dp < 0) continue;
    let expr = linha.slice(dp + 1).trim().replace(/,\s*$/, '');
    if (expr === '') continue;
    const literal = /^(['"`])([^'"`]*)\1$/.exec(expr);
    const pedacos = literal ? [literal[2]] : (expr.match(/(['"`])([^'"`]*)\1/g) || []).map((t) => t.slice(1, -1));
    if (!literal) {
      if (pedacos.length === 0) rejeitados.push({ string: expr.slice(0, 70), causa: 'SEM_LITERAL', literal_inteiro: false });
      naoLiterais.push({ expressao: expr.slice(0, 90), literais: pedacos.length });
    }
    for (const s of pedacos) {
      const causa = causaDeRejeicao(s);
      if (causa === null) caminhos.push(s);
      else rejeitados.push({ string: s.slice(0, 90), causa, literal_inteiro: !!literal });
    }
  }
  return { caminhos, rejeitados, naoLiterais };
}

function caminhosDoCorpo(corpo) {
  return entradasDoCorpo(corpo).caminhos;
}

function selectorsDoCorpo(corpo) {
  const re = /['"`]([^'"`]+)['"`]/g;
  const s = [];
  let m;
  while ((m = re.exec(corpo)) !== null) if (/^[#.[]/.test(m[1])) s.push(m[1]);
  return s;
}

function classifica(caminhos, indice) {
  return caminhos.map((c) => ({
    caminho: c,
    no_indice: indice.has(c),
    em_disco: fs.existsSync(REPO + '/' + c),
    estado: indice.has(c) ? 'NO_INDICE' : fs.existsSync(REPO + '/' + c) ? 'SO_NA_ARVORE' : 'INEXISTENTE',
  }));
}

// Um INEXISTENTE so e achado se a reserva nao existir: a causa le-se no texto do fonte (que rota ele tenta
// depois) e no indice (se a reserva comitada existe). As duas rotas sao medidas, nenhuma lembrada.
function explicaAusencia(caminho, txtFonte, indice) {
  const reserva = /\.json$/.test(caminho) ? caminho.replace(/\.json$/, '-VERMELHO.json') : null;
  const declara = txtFonte.indexOf('-VERMELHO') >= 0;
  const reservaNoIndice = reserva !== null && indice.has(reserva);
  return {
    rota_de_reserva: reserva,
    reserva_no_indice: reservaNoIndice,
    reserva_em_disco: reserva !== null && fs.existsSync(REPO + '/' + reserva),
    fonte_declara_rota_de_reserva: declara,
    causa: reservaNoIndice && declara ? 'ROTA_DE_RESERVA_NO_INDICE'
      : declara ? 'RESERVA_DECLARADA_FORA_DO_INDICE'
      : 'CONSTANTE_MORTA',
  };
}

const INDICE = indiceDoGit();
const OUTROS = new Set(execFileSync('git', ['-C', REPO, 'ls-files', '--others', '--exclude-standard'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }).split('\n').filter((l) => l !== ''));
const fontesVersionados = Array.from(INDICE).filter((f) => /^scripts\/.*\.mjs$/.test(f)).sort();

const pecas = [];
const cegos = [];
const locais = [];
const rejeitadosPorFonte = {};
const naoLiteraisPorFonte = {};
for (const f of fontesVersionados) {
  const txt = fs.readFileSync(REPO + '/' + f, 'utf8');
  if (txt.indexOf('const ENTRADAS') < 0) continue;
  const b = blocosDasEntradas(txt);
  for (const L of b.locais) locais.push({ fonte: f, offset: L.offset, caminhos: L.caminhos, selectors: L.selectors, rejeitados: L.rejeitados });
  if (b.escopo_de_ficheiro === null) continue;
  const ent = entradasDoCorpo(b.escopo_de_ficheiro);
  if (ent.caminhos.length === 0) cegos.push(f);
  if (ent.rejeitados.length) rejeitadosPorFonte[f] = ent.rejeitados;
  if (ent.naoLiterais.length) naoLiteraisPorFonte[f] = ent.naoLiterais;
  for (const e of classifica(ent.caminhos, INDICE)) {
    const linha = { fonte: f, ...e };
    if (e.estado === 'INEXISTENTE') Object.assign(linha, explicaAusencia(e.caminho, txt, INDICE));
    pecas.push(linha);
  }
}

const fora = pecas.filter((e) => e.estado === 'SO_NA_ARVORE');
const ausentes = pecas.filter((e) => e.estado === 'INEXISTENTE');
const dentro = pecas.filter((e) => e.estado === 'NO_INDICE');
const fontesComEntradas = new Set(pecas.map((e) => e.fonte));

// Fixture nas tres classes, com o caminho de cada uma medido no instante e nao dactilografado: um nome lembrado
// pode ja ter sido versionado ou apagado, e entao o fixture julga uma classe que ja nao existe.
function execFixture(txt, esperado) {
  const corpo = corpoDasEntradas(txt);
  const cams = corpo === null ? [] : caminhosDoCorpo(corpo);
  const med = classifica(cams, INDICE);
  return {
    caminho_testado: cams[0] || null,
    caminhos_extraidos: cams.length,
    estado_medido: med[0] ? med[0].estado : null,
    esperado,
    bate: med.length === 1 && med[0].estado === esperado,
  };
}
const um_no_indice = fontesVersionados[0] || null;
const um_so_na_arvore = Array.from(OUTROS).filter((p) => p.startsWith('evidence/') && fs.existsSync(REPO + '/' + p)).sort()[0] || null;
const fix_indexado = um_no_indice ? execFixture("const ENTRADAS = { a: '" + um_no_indice + "' };\n", 'NO_INDICE') : { bate: false, motivo: 'sem fonte mjs no indice' };
const fix_arvore = um_so_na_arvore ? execFixture("const ENTRADAS = { a: '" + um_so_na_arvore + "' };\n", 'SO_NA_ARVORE') : { bate: false, motivo: 'sem caminho evidence/ fora do indice em disco' };
const fix_ausente = execFixture("const ENTRADAS = { a: 'evidence/p341-fixture-que-nao-existe.json' };\n", 'INEXISTENTE');
const fix_bloco_partido = (() => {
  const corpo = corpoDasEntradas("const ENTRADAS = { a: 'evidence/x.json', b: join(REPO, 'docs/y.md') };\nconst EXTRA = 'evidence/fora-do-bloco.json';\n");
  const cams = caminhosDoCorpo(corpo);
  return { bate: cams.length === 2 && cams.indexOf('evidence/fora-do-bloco.json') < 0, extraidos: cams };
})();

// Fixture da regra de dominio: uma linha por classe, para nenhuma causa declarada ser ramo morto (licao do
// §SM.148/§SM.33 -- uma regua que so tem verde nao mede). As cinco causas tem de sair daqui ou do corpus.
const fix_regra = (() => {
  const corpo = corpoDasEntradas("const ENTRADAS = {\n  a: 'evidence/x.json',\n  b: join(REPO, 'docs/y.md'),\n  c: 'C:/Users/x/deploy.txt',\n  d: '/deploy-v154-stdout.txt',\n  e: '#tab .gate',\n  f: 'sem-extensao',\n  g: 'evidence/a b.md',\n  h: PASTA_DA_SESSAO,\n};\n");
  const ent = entradasDoCorpo(corpo);
  const causas = Array.from(new Set(ent.rejeitados.map((r) => r.causa))).sort();
  const declaradas = CAUSAS_DE_REJEICAO.slice().sort();
  const bate = ent.caminhos.length === 2 && ent.caminhos[0] === 'evidence/x.json' && ent.caminhos[1] === 'docs/y.md'
    && causas.length === declaradas.length && declaradas.every((c) => causas.indexOf(c) >= 0)
    && ent.naoLiterais.length === 2 && ent.rejeitados.length === 6;
  return { bate, caminhos: ent.caminhos, causas_por_rejeicao: ent.rejeitados.map((r) => r.causa), rejeitadas: ent.rejeitados.length, nao_literais: ent.naoLiterais.length };
})();

// Fixture da causa do INEXISTENTE nas duas faces, com um nome de reserva lido do indice e nao dactilografado.
const fix_causa = (() => {
  const reservaReal = Array.from(INDICE).filter((p) => /-VERMELHO\.json$/.test(p)).sort()[0] || null;
  if (reservaReal === null) return { bate: false, motivo: 'nenhum registo -VERMELHO no indice', com: null, sem: null };
  const declarado = "x.replace(/\\.json$/, '-VERMELHO.json');";
  const com = explicaAusencia(reservaReal.replace(/-VERMELHO\.json$/, '.json'), declarado, INDICE);
  const sem = explicaAusencia('evidence/p341-fixture-sem-reserva.json', "const OUT = 'x';", INDICE);
  return { reserva_lida_do_indice: reservaReal, com, sem, bate: com.causa === 'ROTA_DE_RESERVA_NO_INDICE' && sem.causa === 'CONSTANTE_MORTA' };
})();

const por_fonte = Array.from(fontesComEntradas).sort().reduce((o, f) => {
  const l = pecas.filter((e) => e.fonte === f);
  o[f] = { total: l.length, no_indice: l.filter((e) => e.no_indice).length, so_na_arvore: l.filter((e) => e.estado === 'SO_NA_ARVORE').length, inexistente: l.filter((e) => e.estado === 'INEXISTENTE').length };
  return o;
}, {});
const todasAsRejeitadas = Object.keys(rejeitadosPorFonte).reduce((a, f) => a.concat(rejeitadosPorFonte[f].map((r) => f + ' :: ' + r.causa + ' :: ' + r.string)), []);
const porCausa = todasAsRejeitadas.reduce((o, l) => { const c = l.split(' :: ')[1]; o[c] = (o[c] || 0) + 1; return o; }, {});
const causasLidas = Array.from(new Set(Object.keys(rejeitadosPorFonte).reduce((a, f) => a.concat(rejeitadosPorFonte[f].map((r) => r.causa)), []).concat(fix_regra.causas_por_rejeicao))).sort();

const portoes = [];
const falhos = [];
function add(nome, verde, obtido, esperado) {
  portoes.push({ nome, verde: !!verde, obtido, esperado });
  if (!verde) falhos.push(nome);
}
add('a_fixture_das_tres_classes_bate', fix_indexado.bate === true && fix_arvore.bate === true && fix_ausente.bate === true,
  { no_indice: fix_indexado, so_na_arvore: fix_arvore, inexistente: fix_ausente }, 'NO_INDICE, SO_NA_ARVORE e INEXISTENTE cada um na sua corrida');
add('b_o_bloco_para_onde_deve_parar', fix_bloco_partido.bate === true, fix_bloco_partido, 'dois caminhos extraidos e o que vive fora do bloco nao conta');
add('c_o_indice_f_lido_do_git_e_nao_vazio', INDICE.size > 1000, { caminhos_no_indice: INDICE.size, nao_versionados_em_disco: OUTROS.size, fontes_mjs_versionados: fontesVersionados.length }, '> 1000');
add('d_todo_bloco_ENTRADAS_extrai_ao_menos_um_caminho', cegos.length === 0, { blocos_lidos: fontesComEntradas.size, blocos_cegos: cegos }, 'lista vazia');
add('e_a_soma_das_tres_classes_bate_com_o_total', dentro.length + fora.length + ausentes.length === pecas.length,
  { no_indice: dentro.length, so_na_arvore: fora.length, inexistente: ausentes.length, total: pecas.length }, 'os tres somam o total');
add('f_a_conta_por_produtor_bate_com_a_lista_plana', Array.from(fontesComEntradas).reduce((s, f) => s + pecas.filter((e) => e.fonte === f).length, 0) === pecas.length,
  { fontes: fontesComEntradas.size, entradas: pecas.length }, 'a soma por fonte igual o plano');
add('g_as_entradas_fora_do_indice_existem_mesmo_em_disco', fora.every((e) => e.em_disco) && pecas.filter((e) => !e.no_indice).every((e) => e.em_disco === (e.estado === 'SO_NA_ARVORE')),
  { fora_em_disco: fora.filter((e) => e.em_disco).length, fora_total: fora.length }, 'cada SO_NA_ARVORE esta em disco; se nao, e INEXISTENTE e o fonte nao correu');
add('h_a_lista_plana_bate_com_o_agregado_por_fonte', Object.keys(por_fonte).reduce((s, f) => s + por_fonte[f].so_na_arvore, 0) === fora.length,
  { pelo_agregado: Object.keys(por_fonte).reduce((s, f) => s + por_fonte[f].so_na_arvore, 0), pela_lista: fora.length }, 'as duas rotas do mesmo numero');
add('i_a_rota_do_git_e_a_do_existsSync_dao_contas_diferentes_aqui', dentro.filter((e) => !e.em_disco).length === 0,
  { no_indice_sem_disco: dentro.filter((e) => !e.em_disco).length }, 'um caminho no indice sem disco so pode ser trabalho sujo ou rename');
add('j_os_blocos_ENTRADAS_locais_so_tem_selectors', locais.every((L) => L.caminhos === 0),
  { locais }, 'caminhos=0 em cada bloco local; se um dia vier com caminhos, o dominio desta peca mudou e e a regua que tem de se partir');
add('k_a_regra_de_dominio_aceita_por_classe', fix_regra.bate === true, fix_regra, 'dois caminhos aceitos, seis rejeicoes com causa, duas expressoes nao literais');
add('l_as_causas_lidas_e_as_declaradas_sao_o_mesmo_conjunto', causasLidas.every((c) => CAUSAS_DE_REJEICAO.indexOf(c) >= 0) && CAUSAS_DE_REJEICAO.every((c) => causasLidas.indexOf(c) >= 0),
  { declaradas: CAUSAS_DE_REJEICAO.slice().sort(), lidas: causasLidas }, 'nenhuma causa fora da declaracao e nenhuma causa declarada sem corrida que a produza (corpus dos cinco blocos ou fixture)');
add('m_o_INEXISTENTE_sai_com_causa_medida_e_o_fixture_bate_nas_duas_faces', fix_causa.bate === true && ausentes.every((e) => typeof e.causa === 'string' && e.causa.length > 0),
  { fix: fix_causa, ausentes: ausentes.map((a) => a.fonte + ' :: ' + a.caminho + ' :: ' + a.causa) }, 'ROTA_DE_RESERVA_NO_INDICE e CONSTANTE_MORTA cada um provado; um INEXISTENTE sem causa e um censo mudo');

const euBuf = fs.readFileSync(REPO + '/' + MINHA_PAGINA);
const out = {
  peca: MINHA_PAGINA,
  rotulo: 'entradas de fonte versionado confrontadas com o indice do git',
  dominio: 'lado direito dos dois-pontos dum bloco `const ENTRADAS` declarado na coluna zero de um .mjs versionado; string absoluta, selector, com espaco e sem extensao saem rejeitadas com causa; blocos locais dentro de funcao listados a parte',
  em: new Date().toISOString(),
  sufixo: SUF,
  emissor: { bytes: euBuf.length, md5: pegada(euBuf) },
  regra_de_dominio: {
    aceita: 'qualquer string com extensao de 1 a 6 letras que nao seja absoluta, nem selector, nem contenha espaco',
    causas_de_rejeicao: CAUSAS_DE_REJEICAO,
    causas_lidas_nesta_corrida: causasLidas,
    porque: 'a volta sm258b aceitava cinco prefixos lembrados e perdia cinco caminhos de valor ja no indice; a sonda de sessao mediu 25 contra 30',
  },
  fontes_entrada: {
    indice_lido_por: 'git -C <repo> ls-files',
    nao_versionados_lidos_por: 'git -C <repo> ls-files --others --exclude-standard',
    caminhos_no_indice: INDICE.size,
    caminhos_fora_do_indice_em_disco: OUTROS.size,
    fontes_mjs_versionados: fontesVersionados.length,
    fontes_com_bloco_ENTRADAS: Array.from(fontesComEntradas).sort(),
    blocos_cegos: cegos,
    blocos_locais_ENTRADAS: locais,
    rejeitados_por_fonte: rejeitadosPorFonte,
    expressoes_nao_literais_por_fonte: naoLiteraisPorFonte,
  },
  censo: {
    entradas_totais: pecas.length,
    no_indice: dentro.length,
    so_na_arvore: fora.length,
    inexistente: ausentes.length,
    rejeitadas_totais: todasAsRejeitadas.length,
    rejeitadas_por_causa: porCausa,
    por_estado_por_fonte: por_fonte,
    entradas: pecas.map((e) => e.fonte + ' :: ' + e.caminho + ' :: ' + e.estado),
    fora_do_indice: fora.map((e) => ({ fonte: e.fonte, caminho: e.caminho, bytes_em_disco: fs.statSync(REPO + '/' + e.caminho).size })),
    inexistente_de_facto: ausentes.map((e) => ({ fonte: e.fonte, caminho: e.caminho, causa: e.causa, rota_de_reserva: e.rota_de_reserva, reserva_no_indice: e.reserva_no_indice })),
  },
  fixtures: { no_indice: fix_indexado, so_na_arvore: fix_arvore, inexistente: fix_ausente, bloco_para: fix_bloco_partido, regra: fix_regra, causa: fix_causa },
  portoes,
  portoes_falhos: falhos,
  conclusao: falhos.length === 0 ? 'P341_ENTRADAS_MEDIDAS' : 'P341_ENTRADAS_VERMELHO',
  o_que_prova: 'para cada fonte .mjs versionado que declara `const ENTRADAS`, quantos caminhos de valor ele le, quantos estao no indice do git, quantos so na arvore de trabalho, quantos nao existem e com que causa, e quantas strings do bloco foram rejeitadas por classe; a cifra e por produtor, medida em `git ls-files` no instante da corrida',
  o_que_NAO_prova: [
    'que as entradas nao versionadas sejam ilegitimas - a lista e um censo, nao um veredicto; uma sonda intermedia pode viver so na arvore por decisao',
    'que um fonte nao possa correr: a peca le o bloco literal e nao executa o codigo a volta dele. Um INEXISTENTE com causa ROTA_DE_RESERVA_NO_INDICE e uma constante que nao nomeia o ficheiro lido, nao uma peca partida; so CONSTANTE_MORTA e RESERVA_DECLARADA_FORA_DO_INDICE apontam para trabalho',
    'as entradas lidas por argv, por ambiente, por glob ou por concatenação de variaveis: a contagem de `expressoes_nao_literais_por_fonte` e o que o extractor viu mas nao julga, e e por isso que o portao d) mede os blocos cegos em vez de assumir cobertura',
    'que o indice esteja limpo: `git ls-files` julga o que esta comitado, nao o que devia estar',
    'os caminhos absolutos fora do repo (o `stdout` duma corrida de deploy, por exemplo): rejeita-os por classe e diz quantos sao, mas o indice nunca os podia conter',
  ],
};
fs.writeFileSync(OUT, JSON.stringify(out, null, 1), 'utf8');
const saidaTxt = JSON.stringify(out, null, 1);
console.log(out.conclusao + ' ' + portoes.length + '/' + falhos.length + ' portoes_falhos=' + JSON.stringify(falhos));
console.log('FONTES mjs=' + fontesVersionados.length + ' com_ENTRADAS=' + fontesComEntradas.size + ' cegos=' + JSON.stringify(cegos));
console.log('CENSO total=' + pecas.length + ' no_indice=' + dentro.length + ' so_na_arvore=' + fora.length + ' inexistente=' + ausentes.length + ' rejeitadas=' + todasAsRejeitadas.length + ' por_causa=' + JSON.stringify(porCausa));
for (const e of pecas) console.log('ENTRADA ' + e.fonte + ' :: ' + e.caminho + ' :: ' + e.estado + ' :: em_disco=' + e.em_disco + (e.causa ? ' :: causa=' + e.causa : ''));
for (const l of todasAsRejeitadas) console.log('REJEITADA ' + l);
console.log('FIXTURES ' + JSON.stringify({ regra: fix_regra.bate, causa: fix_causa.bate, bloco: fix_bloco_partido.bate, classes: [fix_indexado.bate, fix_arvore.bate, fix_ausente.bate] }));
console.log('EMISSOR=' + out.emissor.bytes + ' ' + out.emissor.md5);
console.log('REGISTO=' + OUT + ' bytes=' + Buffer.byteLength(saidaTxt, 'utf8') + ' md5=' + pegada(Buffer.from(saidaTxt, 'utf8')));
console.log('P341_FIM');
