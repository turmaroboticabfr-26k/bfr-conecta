// §SM.136 T5b — derivador mecânico da candidata v154 sobre os bytes da v153.
// A v153 já abre a Portaria ao Monitor no reconhecimento de papel; o que a corrida de browser mediu
// (evidence/p317-passada-da-portaria-v153-sm136y.json) foi OUTRA coisa: o botão da Portaria existe, tem
// rótulo, e não é alcançável porque o contentor `.uniesco-legacy-nav` — item de flex column dentro de
// `.sidebar` (linha 1853) com `overflow:auto` — tem o seu tamanho mínimo automático anulado e é esmagado
// a altura de cliente 0 (medido no Monitor: rect [14,451,192,0], scroll_height 213, scroll_top 152).
// Esta peça troca UMA declaração e nada mais: `flex-shrink:0` na regra de dimensão do contentor, para que
// ele guarde a altura do próprio conteúdo (o `max-height:315px` já lá está e continua a governar) e a
// barra lateral, que já tem `overflow-y:auto` na linha 14415, role como foi desenhado para rolar.
// 0 design novo, 0 botão fictício, 0 permissão retirada, 0 regra mobile tocada.
// Escrita: nenhuma fora da diretoria da candidata. 0 DDL, 0 publicação, 0 push.
// Uso: P319_SUF=smNNNx node scripts/p319-derivador-da-v154-nav-da-portaria-alcancavel.mjs --selfteste
//      P319_SUF=smNNNx node scripts/p319-derivador-da-v154-nav-da-portaria-alcancavel.mjs --escreve
import { readFileSync, writeFileSync, existsSync, readdirSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import vm from 'node:vm';

const SUF = process.env.P319_SUF || '';
if (!/^sm\d+[a-z]$/.test(SUF)) { console.log('ABORTA: P319_SUF exige a forma do precedente (sm + digitos + letra); veio ' + JSON.stringify(SUF)); process.exit(2); }
const SELFTESTE = process.argv.includes('--selfteste');
const ESCREVE = process.argv.includes('--escreve');
const PERMITE = process.argv.includes('--permite-sobrescrever');
if (SELFTESTE === ESCREVE) { console.log('ABORTA: um unico modo por corrida (--selfteste OU --escreve)'); process.exit(2); }

const REPO = 'C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta';
const ENTRADA = REPO + '/bfr-candidata-v153-monitor-na-portaria/index.html';
// O pino nao e dactilografado: le-se do registo do produtor da v153 (p316), para que esta candidata
// derive dos bytes que aquele registo certificou e nao dum digito lembrado nem doutro ficheiro na pasta.
const FAMILIA_DO_PINO = /^p316-derivador-da-v153-.*\.json$/;
const DIRETORIA = REPO + '/bfr-candidata-v154-nav-da-portaria-alcancavel';
const SADA = DIRETORIA + '/index.html';
const REGISTO = REPO + '/evidence/p319-derivador-da-v154-' + SUF + '.json';

const OPERACOES = [
  {
    nome: 'A_contentor_da_legacy_nav_deixa_de_poder_ser_esmagado',
    ancora: ".uniesco-legacy-nav{max-height:315px;overflow:auto;padding-right:2px}",
    novo: ".uniesco-legacy-nav{max-height:315px;overflow:auto;padding-right:2px;flex-shrink:0}",
    motivo: 'item de flex column com overflow:auto tem automatic min size 0, pelo que o sidebar o encolhe ate altura 0 e o botao da Portaria fica recortado; flex-shrink:0 devolve-lhe a altura do conteudo, que o max-height:315px ja limita.',
  },
];

const md5 = (s) => createHash('md5').update(s, 'utf8').digest('hex');
const conta = (t, s) => t.split(s).length - 1;
const naoLatino = (s) => Array.from(s).filter((c) => { const n = c.codePointAt(0); return n > 0x024f; }).length;

function deriva(texto, ops) {
  // As posições medem-se todas no texto de entrada: trocar à medida que se anda procuraria a
  // segunda âncora num texto já remexido e o span declarado deixaria de ser o da v153.
  const spans = [];
  for (const op of ops) {
    const n = conta(texto, op.ancora);
    if (n !== 1) throw new Error('ABORTA ' + op.nome + ': a ancora aparece ' + n + ' vezes, a peça exige 1');
    const ini = texto.indexOf(op.ancora);
    spans.push({ nome: op.nome, ini, fim: ini + op.ancora.length });
  }
  const ordenadas = spans.slice().sort((a, b) => a.ini - b.ini);
  for (let i = 1; i < ordenadas.length; i++) {
    if (ordenadas[i].ini < ordenadas[i - 1].fim) throw new Error('ABORTA spans sobrepostos: ' + ordenadas[i - 1].nome + ' e ' + ordenadas[i].nome);
  }
  let t = texto;
  for (const op of ops) t = t.split(op.ancora).join(op.novo);
  return { texto: t, spans };
}

function inverte(texto, ops) {
  let t = texto;
  for (const op of ops) {
    const n = conta(t, op.novo);
    if (n !== 1) throw new Error('ABORTA inversao ' + op.nome + ': o substituto aparece ' + n + ' vezes');
    t = t.split(op.novo).join(op.ancora);
  }
  return t;
}

// A edição é de CSS, não de JavaScript: o bloco que a contém resolve num <style>, e é esse bloco que se
// mede (com o `id` lido dos atributos, para o registo dizer de onde a regra saiu). Copiar o veredicto de
// compilação do p316 para aqui mediria um bloco <script> que esta peça não toca.
function listaEstilos(texto) {
  const re = /<style([^>]*)>([\s\S]*?)<\/style>/gi;
  const fora = [];
  let m;
  while ((m = re.exec(texto))) {
    const id = /id\s*=\s*["']?([^"'\s>]+)/i.exec(m[1]);
    fora.push({ ini: m.index, conteudo_ini: m.index + m[0].indexOf('>') + 1, fim: m.index + m[0].length, id: id ? id[1] : null, code: m[2] });
  }
  return fora;
}
function estiloDe(fora, pos) {
  return fora.find((b) => pos >= b.conteudo_ini && pos < b.fim) || null;
}
// Chavetas equilibradas é o predicado possível para CSS: uma declaração sem a regra inteira escrita
// dentro do par `{ }` rebenta a folha toda, e o navegador não avisa no código de saída.
function chavetas(code) {
  const abre = conta(code, '{');
  const fecha = conta(code, '}');
  return { abre, fecha, equilibradas: abre === fecha };
}
function estiloTocado(texto, sondas) {
  const fora = listaEstilos(texto);
  return sondas.map((sonda, i) => {
    const pos = texto.indexOf(sonda);
    const b = estiloDe(fora, pos);
    return { nome: OPERACOES[i].nome, bloco: b ? b.id : null, contido: !!b, chavetas: b ? chavetas(b.code) : null };
  });
}
// Régua do domínio (medida, não proibida): que mais regras no documento dimensionam o mesmo contentor.
function censusDasRegrasDoContentor(texto) {
  const re = /\.uniesco-legacy-nav\s*\{[^}]*\}/g;
  return (texto.match(re) || []).map((r) => r.replace(/\s+/g, ' '));
}

function escreveRegisto(j) {
  if (existsSync(REGISTO)) { console.log('ABORTA: o registo já existe em ' + REGISTO + ' - escolha um P319_SUF novo, a corrida anterior é prova de um instante'); process.exit(2); }
  writeFileSync(REGISTO, JSON.stringify(j, null, 2) + '\n');
}

// O pino resolve por veredicto do produtor, nunca por nome lembrado: mais do que um CANDIDATA_ESCRITA da
// família deixaria a candidata desta volta derivar de bytes que nenhum comite certificou.
function lePino(txt) {
  const provas = readdirSync(REPO + '/evidence').filter((f) => FAMILIA_DO_PINO.test(f));
  const lidas = [];
  for (const f of provas) {
    let j = null;
    try { j = JSON.parse(readFileSync(REPO + '/evidence/' + f, 'utf8')); } catch (e) { throw new Error('ABORTA: o p316 ' + f + ' nao e JSON: ' + String(e.message).slice(0, 90)); }
    if (j && j.veredito === 'CANDIDATA_ESCRITA') lidas.push({ arquivo: 'evidence/' + f, j });
  }
  if (lidas.length !== 1) throw new Error('ABORTA: a familia do pino tem ' + lidas.length + ' registos CANDIDATA_ESCRITA, a peça exige exatamente 1 - lista=' + JSON.stringify(lidas.map((l) => l.arquivo)));
  const j = lidas[0].j;
  const pino = j.produto;
  if (!pino || !pino.md5 || !pino.bytes) throw new Error('ABORTA: o registo do produtor nao traz produto.md5/produto.bytes');
  const b = Buffer.byteLength(txt, 'utf8');
  const h = md5(txt);
  if (h !== pino.md5 || b !== pino.bytes) throw new Error('ABORTA: PINO_DIVERGENTE disco=' + h + '/' + b + ' pino=' + pino.md5 + '/' + pino.bytes);
  return { md5: h, bytes: b, lido_de: lidas[0].arquivo, emissor_da_v153: j.peca, em: j.em || null };
}

function runSelfteste() {
  const bruto = readFileSync(ENTRADA, 'utf8');
  const pino = lePino(bruto);
  const cases = [];
  const g = (nome, dado, esperado) => cases.push({ nome, dado, esperado, ok: JSON.stringify(dado) === JSON.stringify(esperado) });

  g('a_operacao_existe', OPERACOES.length, 1);
  g('a_ancora_e_ascii_pura', naoLatino(OPERACOES[0].ancora), 0);
  g('o_novo_e_ascii_puro', naoLatino(OPERACOES[0].novo), 0);
  g('nenhum_injectado_tem_backtick', OPERACOES.filter((o) => o.novo.includes(String.fromCharCode(96))).map((o) => o.nome), []);
  g('nenhum_injectado_fecha_o_script', OPERACOES.filter((o) => o.novo.toLowerCase().includes('</scr' + 'ipt>')).map((o) => o.nome), []);
  g('nenhum_injectado_fecha_o_style', OPERACOES.filter((o) => o.novo.toLowerCase().includes('</sty' + 'le>')).map((o) => o.nome), []);
  g('cada_operacao_muda_o_texto', OPERACOES.filter((o) => o.novo === o.ancora).map((o) => o.nome), []);
  // a declaração injectada tem de caber dentro duma regra: um `;` a mais ou a menos é o que parte a folha
  g('a_declaracao_injectada_termina_em_ponto_e_virgula_ou_chaveta', /[;}]$/.test(OPERACOES[0].novo), true);

  const d = deriva(bruto, OPERACOES);
  g('o_derivado_difere_da_entrada', d.texto !== bruto, true);
  g('a_ancora_fica_as_vezes_que_o_substituto_a_pede', conta(d.texto, OPERACOES[0].ancora), conta(OPERACOES[0].novo, OPERACOES[0].ancora));
  g('o_substituto_fica_uma_vez', conta(d.texto, OPERACOES[0].novo), 1);
  g('flex_shrink_surge_uma_vez_a_mais_no_documento', conta(d.texto, 'flex-shrink:0') - conta(bruto, 'flex-shrink:0'), 1);
  const esperadoDelta = OPERACOES.reduce((a, o) => a + (Buffer.byteLength(o.novo, 'utf8') - Buffer.byteLength(o.ancora, 'utf8')), 0);
  g('o_delta_de_bytes_bate_com_a_soma', Buffer.byteLength(d.texto, 'utf8') - Buffer.byteLength(bruto, 'utf8'), esperadoDelta);
  g('a_inversao_devolve_os_bytes_de_entrada', md5(inverte(d.texto, OPERACOES)), pino.md5);
  g('o_ficheiro_nao_tem_CR', bruto.includes('\r'), false);

  const noEntrada = estiloTocado(bruto, OPERACOES.map((o) => o.ancora));
  const noProduto = estiloTocado(d.texto, OPERACOES.map((o) => o.novo));
  g('a_ancora_vive_dentro_dum_style_na_entrada', noEntrada.map((e) => e.contido), [true]);
  g('o_substituto_vive_dentro_dum_style_no_produto', noProduto.map((e) => e.contido), [true]);
  g('o_bloco_de_estilo_tocado_e_o_mesmo_antes_e_depois', noProduto[0].bloco, noEntrada[0].bloco);
  g('as_chavetas_do_bloco_tocado_sao_equilibradas_na_entrada', noEntrada[0].chavetas.equilibradas, true);
  g('as_chavetas_do_bloco_tocado_sao_equilibradas_no_produto', noProduto[0].chavetas.equilibradas, true);
  g('nenhum_bloco_style_nasce_ou_morre', listaEstilos(d.texto).length, listaEstilos(bruto).length);
  g('nenhum_bloco_script_nasce_ou_morre', (d.texto.match(/<script/gi) || []).length, (bruto.match(/<script/gi) || []).length);

  // Os positivos das réguas novas: sem caso que dispare, 'equilibradas' e 'dentro dum style' não medem nada.
  const sem_fixo = OPERACOES[0].novo.slice(0, -1);
  const estiloSemFixo = d.texto.replace(OPERACOES[0].novo, sem_fixo);
  const blocoSemFixo = estiloDe(listaEstilos(estiloSemFixo), estiloSemFixo.indexOf(sem_fixo));
  g('uma_chaveta_apagada_rebenta_o_equilibrio', blocoSemFixo ? chavetas(blocoSemFixo.code).equilibradas : 'sem-bloco', false);
  const ancoraForaDeEstilo = bruto.replace(OPERACOES[0].ancora, 'const x = 1;') + '\n' + OPERACOES[0].ancora;
  g('uma_ancora_fora_de_style_e_nao_contida', estiloTocado(ancoraForaDeEstilo, [OPERACOES[0].ancora])[0].contido, false);
  const fixtureDuplicada = bruto.slice(0, 4000) + OPERACOES[0].ancora + '\n' + bruto.slice(4000);
  g('uma_ancora_replicada_rebenta', (() => { try { deriva(fixtureDuplicada, OPERACOES); return false; } catch (e) { return String(e.message).startsWith('ABORTA ' + OPERACOES[0].nome); } })(), true);
  const fixtureSemAncora = bruto.replace(OPERACOES[0].ancora, '.uniesco-legacy-nav{display:none}');
  g('uma_ancora_apagada_rebenta', (() => { try { deriva(fixtureSemAncora, OPERACOES); return false; } catch (e) { return String(e.message).startsWith('ABORTA ' + OPERACOES[0].nome); } })(), true);
  g('um_substituto_replicado_rebenta_a_inversao', (() => { try { inverte(d.texto + '\n' + OPERACOES[0].novo, OPERACOES); return false; } catch (e) { return String(e.message).startsWith('ABORTA inversao ' + OPERACOES[0].nome); } })(), true);
  g('um_texto_alterado_rebenta_o_pino', (() => { try { lePino(bruto.slice(0, bruto.length - 1)); return 'passou'; } catch (e) { return String(e.message).startsWith('ABORTA: PINO_DIVERGENTE'); } })(), true);

  // census do domínio: o que mais dimensiona o contentor, lido do produto (régua com um membro não é lista
  // lembrada — se aqui aparecer outra regra com altura, a decisão de escopo tem de ser re-tomada à mão)
  const regras = censusDasRegrasDoContentor(d.texto);

  const vermelhos = cases.filter((c) => !c.ok);
  console.log('P319_SELFTESTE ' + cases.length + '/' + vermelhos.length + ' · maus=' + JSON.stringify(vermelhos.map((v) => v.nome)));
  vermelhos.forEach((v) => console.log('  VERMELHO ' + v.nome + ' dado=' + JSON.stringify(v.dado) + ' esperado=' + JSON.stringify(v.esperado)));
  console.log('P319_REGRAS_DO_CONTENTOR_NO_PRODUTO ' + regras.length + ' · ' + JSON.stringify(regras));
  if (!SELFTESTE) return { cases, vermelhos, regras };
  escreveRegisto({
    em: new Date().toISOString(), peca: 'scripts/p319-derivador-da-v154-nav-da-portaria-alcancavel.mjs',
    emissor_bytes: Buffer.byteLength(readFileSync(new URL(import.meta.url)), 'utf8'),
    emissor_md5: md5(readFileSync(new URL(import.meta.url), 'utf8')),
    modo: 'selfteste', sufixo: SUF, casos: cases.length, veredito: vermelhos.length ? 'P319_SELFTESTE_VERMELHO' : 'P319_SELFTESTE_VERDE',
    lista_de_vermelhos: vermelhos.map((v) => v.nome),
    pino_entrada: { ficheiro: 'bfr-candidata-v153-monitor-na-portaria/index.html', md5: pino.md5, bytes: pino.bytes, lido_de: pino.lido_de },
    regras_do_contentor: regras,
    o_que_prova: ['a ancora existe uma vez nos bytes pinados da v153, vive dentro dum bloco <style> de id lido do proprio documento, e a troca e invertivel byte a byte contra o pino', 'o bloco tocado tem chavetas equilibradas antes e depois e nem um bloco <style> nem um <script> nasce ou morre', 'as quatro reguas negativas tem positivo: chaveta apagada, ancora fora de style, ancora replicada, ancora apagada e substituto replicado rebentam todas'],
    o_que_NAO_prova: ['que o botao da Portaria passa a ser alcancavel no browser - isso e a corrida de CDP, nao esta peca', 'nada sobre o ar: esta peca nao publica e nao le o que esta servido'],
  });
  process.exit(vermelhos.length ? 1 : 0);
}

async function runEscrita() {
  const bruto = readFileSync(ENTRADA, 'utf8');
  const pino = lePino(bruto);
  if (existsSync(SADA) && !PERMITE) { console.log('ABORTA: a candidata ja existe em ' + SADA + ' (use --permite-sobrescrever so se souber porque)'); process.exit(2); }
  const before = runSelfteste();
  const d = deriva(bruto, OPERACOES);
  mkdirSync(DIRETORIA, { recursive: true });
  writeFileSync(SADA, d.texto, 'utf8');
  const deVolta = readFileSync(SADA, 'utf8');
  const bytes = Buffer.byteLength(deVolta, 'utf8');
  const h = md5(deVolta);
  const preservacao = {
    linhas_entrada: bruto.split('\n').length, linhas_produto: deVolta.split('\n').length,
    bytes_entrada: Buffer.byteLength(bruto, 'utf8'), bytes_produto: bytes,
    delta_bytes: bytes - Buffer.byteLength(bruto, 'utf8'),
    soma_dos_deltas: OPERACOES.reduce((a, o) => a + (Buffer.byteLength(o.novo, 'utf8') - Buffer.byteLength(o.ancora, 'utf8')), 0),
    igual_a_soma: bytes - Buffer.byteLength(bruto, 'utf8') === OPERACOES.reduce((a, o) => a + (Buffer.byteLength(o.novo, 'utf8') - Buffer.byteLength(o.ancora, 'utf8')), 0),
    reversao_byte_a_byte: md5(inverte(deVolta, OPERACOES)) === pino.md5,
    casos_do_selfteste: before.cases.length, vermelhos_do_selfteste: before.vermelhos.map((v) => v.nome),
  };
  const veredito = before.vermelhos.length ? 'P319_ESCRITA_COM_VERMELHO' : 'CANDIDATA_ESCRITA';
  const reg = {
    em: new Date().toISOString(), peca: 'scripts/p319-derivador-da-v154-nav-da-portaria-alcancavel.mjs',
    emissor_bytes: Buffer.byteLength(readFileSync(new URL(import.meta.url)), 'utf8'),
    emissor_md5: md5(readFileSync(new URL(import.meta.url), 'utf8')),
    modo: 'escreve', sufixo: SUF,
    entrada: { ficheiro: 'bfr-candidata-v153-monitor-na-portaria/index.html', md5: pino.md5, bytes: pino.bytes },
    pino_de: pino.lido_de, pino_declurado_por: pino.emissor_da_v153, pino_em: pino.em,
    produto: { diretoria: 'bfr-candidata-v154-nav-da-portaria-alcancavel', md5: h, bytes },
    veredito,
    blocos_tocados: {
      entrada: estiloTocado(bruto, OPERACOES.map((o) => o.ancora)),
      produto: estiloTocado(deVolta, OPERACOES.map((o) => o.novo)),
      blocos_style_antes: listaEstilos(bruto).length, blocos_style_depois: listaEstilos(deVolta).length,
      blocos_script_antes: (bruto.match(/<script/gi) || []).length, blocos_script_depois: (deVolta.match(/<script/gi) || []).length,
    },
    regras_do_contentor_no_produto: censusDasRegrasDoContentor(deVolta),
    preservacao,
    operacoes: OPERACOES.map((o, i) => ({ nome: o.nome, ancora_bytes: Buffer.byteLength(o.ancora, 'utf8'), novo_bytes: Buffer.byteLength(o.novo, 'utf8'), posicao_no_instante_da_leitura: d.spans[i].ini, motivo: o.motivo })),
    o_que_prova: ['os bytes da v154 sao os da v153 com uma troca unica dentro do bloco <style> cujo id esta neste registo, e a inversao devolve byte a byte o pino ' + pino.md5 + ' que esta no campo `entrada` deste mesmo registo',
      'o reconhecimento de papel e as cinco trocas da v153 continuam intactos: nada de JavaScript ou de permissoes foi tocado, so a declaracao de encolhimento do contentor'],
    o_que_NAO_prova: ['que o registro saia no banco pelo Monitor - exige a corrida de browser com a cadeia viva',
      'que a candidata esteja publicada - esta peca nao toca no ar nem no bundle; so escreve na diretoria da candidata e em evidence/',
      'que o conserto cubra todas as larguras: a regra mobile que esconde .sidebar > .uniesco-legacy-nav nao foi tocada e nao foi re-medida'],
  };
  escreveRegisto(reg);
  console.log(veredito + ' · ' + h + ' · ' + bytes + ' B · ' + REGISTO.split('/').pop());
  process.exit(before.vermelhos.length ? 1 : 0);
}

if (SELFTESTE) runSelfteste();
else await runEscrita();
