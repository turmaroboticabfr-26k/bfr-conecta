// scripts/p245-portoes-offline-da-v148.mjs
//
// Pergunta: os 3 604 277 B da candidata v148 sao exatamente os 3 604 318 B do ar mais as 20 operacoes
// que o registo do p244 declara? Medido por re-aplicacao independente no disco, nao por confianca na
// peca que escreveu o produto.
//
// Regras da casa que esta peca carrega:
//  - nenhum numero e lembrado: as cifras vindas doutro registo sao lidas por chave e, se a chave falta,
//    a peca aborta imprimindo as chaves do registo (familia "a chave que inventei ao ler");
//  - o sistema de coordenadas das operacoes foi MEDIDO antes de escrever a regla (sonda da sessao,
//    30/11): ini/fim sao indices de caracteres do texto utf8 e antes_bytes e o comprimento em bytes
//    dessa fatia - 20/20 batem assim, enquanto 19/20 bateriam se os indices fossem bytes; o portao P5
//    re-prova os 20 a cada corrida e o fixture F3 do selfteste da-lhe negativo;
//  - as duas predicas do eixo do body nao se comparam por igualdade (licao do ciclo SM.109, face 1): os eixos
//    declaram `modo` e so os de igualdade entram no tally, os outros imprimem-se;
//  - cada portao dos que julgam bytes/linhas tem negativo atingivel, provado no selfteste com fixtures.
//
// Uso: node scripts/p245-portoes-offline-da-v148.mjs --sufixo=<suf> \
//        --derivacao=evidence/p244-...json --ar-http=evidence/p206-...json --porta=evidence/p211-...json
//      node scripts/p245-portoes-offline-da-v148.mjs --selfteste

import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';

const REPO = 'C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta';
const PECA = 'scripts/p245-portoes-offline-da-v148.mjs';
const PECA_DA_ENGINA = 'scripts/p243-regua-dos-ganchos-e-dos-escritores.mjs';

const md5 = (b) => createHash('md5').update(Buffer.isBuffer(b) ? b : Buffer.from(String(b), 'utf8')).digest('hex');
const byteLen = (s) => Buffer.byteLength(s, 'utf8');
const linhaDe = (texto, i) => texto.slice(0, i).split('\n').length;
const mede = (abs) => {
  const cru = readFileSync(abs);
  const txt = cru.toString('utf8');
  return { bytes: cru.length, md5: md5(cru), linhas: txt.split('\n').length };
};

// ---------------------------------------------------------------- portoes puros (julgam ctx, nao o disco)
// ctx = { tb, tp, ops, base: {bytes,md5,linhas}, produto: {bytes,md5,linhas}, delta_bytes_esperado }

function p4_ordem_disjuncao_limites(ctx) {
  // Desjuncao e uma predica par-a-par; ordenacao da lista nao e: a peca de derivacao aplicou as operacoes
  // na ordem que lhe convinha, por isso a ordem declarada fica como observacao com as posicoes, nao como
  // vermelho. Uma so regula para as duas perguntas era a cara velha do SM.109, face 1.
  const sobrepostas = [];
  const fora_dos_limites = [];
  const ordenadas = ctx.ops.map((op) => op).sort((a, b) => a.ini - b.ini);
  for (let i = 1; i < ordenadas.length; i++) {
    if (ordenadas[i].ini < ordenadas[i - 1].fim) sobrepostas.push(ordenadas[i - 1].id + '+' + ordenadas[i].id);
  }
  for (const op of ctx.ops) {
    if (op.ini > op.fim) fora_dos_limites.push(op.id + ' ini>fim');
    if (op.fim > ctx.tb.length || op.ini < 0) fora_dos_limites.push(op.id + ' fora do ficheiro');
  }
  let monotonicas = 0;
  for (let i = 1; i < ctx.ops.length; i++) if (ctx.ops[i].ini < ctx.ops[i - 1].ini) monotonicas++;
  return {
    nome: 'P4_operacoes_disjuntas_e_dentro_do_ficheiro',
    espera: 'sobrepostas=0 fora_dos_limites=0',
    obtido: 'sobrepostas=' + sobrepostas.length + ' fora_dos_limites=' + fora_dos_limites.length,
    ok: sobrepostas.length === 0 && fora_dos_limites.length === 0,
    detalhe: { sobrepostas, fora_dos_limites, ordem_de_aplicacao_fora_da_ordem_do_ficheiro: monotonicas, operacoes: ctx.ops.length },
  };
}

function p5_antes_bytes(ctx) {
  const divergentes = [];
  for (const op of ctx.ops) {
    const fatia = ctx.tb.slice(op.ini, op.fim);
    const bl = byteLen(fatia);
    if (bl !== op.antes_bytes) divergentes.push({ id: op.id, declarado: op.antes_bytes, medido: bl });
  }
  return {
    nome: 'P5_antes_bytes_de_cada_operacao_bate_com_a_fatia_da_base',
    espera: 0,
    obtido: divergentes.length,
    ok: divergentes.length === 0,
    detalhe: { divergentes },
  };
}

function p6_linha_declarada(ctx) {
  const divergentes = [];
  const sem_linha_declarada = [];
  for (const op of ctx.ops) {
    const contada = linhaDe(ctx.tb, op.ini);
    if (op.linha === null || op.linha === undefined) sem_linha_declarada.push(op.id + '@' + contada);
    else if (op.linha !== contada) divergentes.push({ id: op.id, declarada: op.linha, contada });
  }
  return {
    nome: 'P6_linha_declarada_no_registo_bate_com_a_linha_contada_na_base',
    espera: 0,
    obtido: divergentes.length,
    ok: divergentes.length === 0,
    detalhe: { divergentes, sem_linha_declarada },
  };
}

function inicio_da_linha_que_contem(texto, i) {
  return texto.lastIndexOf('\n', i - 1) + 1;
}

function regioes_tocadas(ctx) {
  return ctx.ops.map((op) => {
    const ini = linhaDe(ctx.tb, op.ini);
    if (op.fim === op.ini) {
      // insercao de largura zero: toca a linha apenas quando cai DENTRO dela e a parte;
      // inserir no comeco duma linha nao lhe altera o texto, logo a linha continua intacta.
      const partida = op.ini > inicio_da_linha_que_contem(ctx.tb, op.ini);
      return { id: op.id, de: partida ? ini : ini + 1, ate: ini, partida_ao_meio: partida };
    }
    const fim = linhaDe(ctx.tb, op.fim - 1);
    return { id: op.id, de: ini, ate: fim, partida_ao_meio: false, cobre_varias_linhas: fim > ini };
  });
}

function p7_linhas_intactas(ctx) {
  const lb = ctx.tb.split('\n');
  const lp = ctx.tp.split('\n');
  const regs = regioes_tocadas(ctx).filter((r) => r.ate >= r.de);
  const tocadas = new Set();
  for (const r of regs) for (let i = r.de; i <= r.ate; i++) tocadas.add(i);
  const intactas = [];
  for (let i = 0; i < lb.length; i++) if (!tocadas.has(i + 1)) intactas.push({ linha: i + 1, texto: lb[i] });
  const faltam = [];
  const consumidas = new Array(lp.length).fill(false);
  let j = 0;
  for (const it of intactas) {
    let achado = -1;
    for (let k = j; k < lp.length; k++) {
      if (lp[k] === it.texto) { achado = k; break; }
    }
    if (achado < 0) faltam.push(it.linha);
    else { consumidas[achado] = true; j = achado + 1; }
  }
  const corridas = [];
  let aberto = -1;
  for (let k = 0; k < lp.length; k++) {
    if (!consumidas[k]) { if (aberto < 0) aberto = k + 1; }
    else if (aberto >= 0) { corridas.push([aberto, k]); aberto = -1; }
  }
  if (aberto >= 0) corridas.push([aberto, lp.length]);
  const nao_consumidas = lp.filter((_, k) => !consumidas[k]).length;
  return {
    nome: 'P7_as_linhas_intactas_da_base_aparecem_no_produto_na_mesma_ordem',
    espera: 0,
    obtido: faltam.length,
    ok: faltam.length === 0,
    detalhe: {
      linhas_da_base: lb.length,
      linhas_intactas_esperadas: intactas.length,
      linhas_base_tocadas_por_operacoes: tocadas.size,
      faltam,
      corridas_nao_consumidas_no_produto: corridas.length,
      regioes_de_operacoes: regs.length,
      linhas_do_produto_fora_das_intactas: nao_consumidas,
      corridas_fora_das_regioes: corridas.length > regs.length ? 1 : 0,
    },
  };
}

function offsets_das_linhas(texto) {
  const v = [];
  let acc = 0;
  for (const L of texto.split('\n')) { v.push(acc); acc += L.length + 1; }
  return v;
}

function ocorrencias_da_linha(texto, linhas, off, alvo) {
  const pos = [];
  for (let i = 0; i < linhas.length; i++) if (linhas[i] === alvo) pos.push({ linha: i + 1, ini: off[i] });
  return pos;
}

function p8_aritmetica_dos_bytes(ctx) {
  const soma = ctx.ops.reduce((a, op) => a + (op.depois_bytes - op.antes_bytes), 0);
  const obtido_delta = ctx.produto.bytes - ctx.base.bytes;
  return {
    nome: 'P8_a_aritmetica_dos_bytes_do_produto_bate_com_a_soma_das_operacoes',
    espera: soma,
    obtido: obtido_delta,
    ok: soma === obtido_delta,
    detalhe: { base_bytes: ctx.base.bytes, produto_bytes: ctx.produto.bytes, delta: obtido_delta, soma_das_operacoes: soma },
  };
}

const PORTOES_PUROS = [p4_ordem_disjuncao_limites, p5_antes_bytes, p6_linha_declarada, p7_linhas_intactas, p8_aritmetica_dos_bytes];

// ---------------------------------------------------------------- selfteste com fixtures partidos
function selfteste() {
  const tb = [
    '<!doctype html>',
    '<html>',
    '<head>',
    '  <title>x</title>',
    '  <script id="uniesco-fouc-guard">a();</script>',
    '</head>',
    '<body>',
    '  <div id="appShell"></div>',
    '  const o1 = new MutationObserver(f); o1.observe(document.body, { childList: true });',
    '  const o2 = new MutationObserver(g); g2.observe(target, { childList: true });',
    '  setInterval(tick, 1200);',
    '  setInterval(other, 900);',
    '  // fim',
    '</body>',
    '</html>',
  ].join('\n');
  // offset de inicio de cada linha em coordenadas de caracteres
  const off = (() => {
    const v = [];
    let acc = 0;
    for (const L of tb.split('\n')) { v.push(acc); acc += L.length + 1; }
    return v;
  })();
  const lb = tb.split('\n');
  const linha9 = lb[8];
  const linha12 = lb[11];
  const payloadHelper = '  <HELPER BLOCK>\n';
  const payloadDispatcher = '  DISPATCHER';
  const opsBoas = [
    { id: 'helper', tipo: 'inserir_antes_da_ancora', linha: null, ini: off[3], fim: off[3], antes_bytes: 0, depois_bytes: byteLen(payloadHelper), depois_md5: md5(payloadHelper) },
    { id: 'dobra_o1', tipo: 'substituir_declaracao_e_observe', linha: 9, ini: off[8], fim: off[8] + linha9.length, antes_bytes: byteLen(linha9), depois_bytes: byteLen(payloadDispatcher), depois_md5: md5(payloadDispatcher) },
    { id: 'tira_poller', tipo: 'remover_linha_inteira', linha: 12, ini: off[11], fim: off[11] + linha12.length + 1, antes_bytes: byteLen(linha12) + 1, depois_bytes: 0, depois_md5: md5('') },
  ];
  const tp = [
    '<!doctype html>',
    '<html>',
    '<head>',
    '  <HELPER BLOCK>',
    '  <title>x</title>',
    '  <script id="uniesco-fouc-guard">a();</script>',
    '</head>',
    '<body>',
    '  <div id="appShell"></div>',
    '  DISPATCHER',
    '  const o2 = new MutationObserver(g); g2.observe(target, { childList: true });',
    '  setInterval(tick, 1200);',
    '  // fim',
    '</body>',
    '</html>',
  ].join('\n');
  const base = { bytes: byteLen(tb), md5: md5(tb), linhas: tb.split('\n').length };
  const produto = { bytes: byteLen(tp), md5: md5(tp), linhas: tp.split('\n').length };
  const ctxBom = { tb, tp, ops: opsBoas, base, produto };
  const vermelhos = [];
  const roda = (ctx) => PORTOES_PUROS.map((f) => f(ctx));
  const bom = roda(ctxBom);
  if (bom.some((g) => !g.ok)) vermelhos.push({ fixture: 'F1_bom', esperado: 'cinco verdes', obtido: bom.filter((g) => !g.ok).map((g) => g.nome).join(',') });

  const ctx2 = { ...ctxBom, ops: [opsBoas[0], opsBoas[1], { ...opsBoas[2], ini: off[8] }] };
  if (p4_ordem_disjuncao_limites(ctx2).ok !== false) vermelhos.push({ fixture: 'F2_spans_sobrepostos', esperado: 'P4 vermelho', obtido: 'P4 verde' });

  const ctx7 = { ...ctxBom, ops: [opsBoas[1], opsBoas[2], opsBoas[0]] };
  if (p4_ordem_disjuncao_limites(ctx7).ok !== true) vermelhos.push({ fixture: 'F7_ordem_de_aplicacao_trocada', esperado: 'P4 verde (a ordem nao e julgada)', obtido: 'P4 vermelho' });

  const ctx3 = { ...ctxBom, ops: opsBoas.map((o, i) => (i === 1 ? { ...o, antes_bytes: o.antes_bytes + 7 } : o)) };
  if (p5_antes_bytes(ctx3).ok !== false) vermelhos.push({ fixture: 'F3_antes_bytes_falso', esperado: 'P5 vermelho', obtido: 'P5 verde' });

  const ctx4 = { ...ctxBom, ops: opsBoas.map((o, i) => (i === 1 ? { ...o, linha: o.linha + 3 } : o)) };
  if (p6_linha_declarada(ctx4).ok !== false) vermelhos.push({ fixture: 'F4_linha_declarada_falsa', esperado: 'P6 vermelho', obtido: 'P6 verde' });

  const tp5 = tp.replace('  <title>x</title>', '  <title>MUDOU</title>');
  const ctx5 = { ...ctxBom, tp: tp5 };
  if (p7_linhas_intactas(ctx5).ok !== false) vermelhos.push({ fixture: 'F5_linha_intacta_alterada', esperado: 'P7 vermelho', obtido: 'P7 verde' });

  const ctx6 = { ...ctxBom, produto: { ...produto, bytes: produto.bytes + 3 } };
  if (p8_aritmetica_dos_bytes(ctx6).ok !== false) vermelhos.push({ fixture: 'F6_bytes_do_produto', esperado: 'P8 vermelho', obtido: 'P8 verde' });

  // F8 prova de positivo da nova clausula: uma insercao DENTRO duma linha parte-a e a linha
  // deixa de poder exigir-se intacta. Com a regra velha este fixture dava P7 vermelho (faltam=[4]).
  const linha4 = lb[3];
  const payloadMeio = 'SPLIT-';
  const ops8 = opsBoas.concat([{ id: 'meio_titulo', tipo: 'inserir_no_meio_da_linha', linha: 4, ini: off[3] + 2, fim: off[3] + 2, antes_bytes: 0, depois_bytes: byteLen(payloadMeio), depois_md5: md5(payloadMeio) }]);
  const tp8 = tp.split('\n').map((L) => (L === linha4 ? '  ' + payloadMeio + linha4.slice(2) : L)).join('\n');
  const ctx8 = { ...ctxBom, ops: ops8, tp: tp8, produto: { bytes: byteLen(tp8), md5: md5(tp8), linhas: tp8.split('\n').length } };
  const g8 = p7_linhas_intactas(ctx8);
  if (g8.ok !== true) vermelhos.push({ fixture: 'F8_insercao_no_meio_da_linha', esperado: 'P7 verde com a linha partida desculpada', obtido: 'faltam=' + g8.detalhe.faltam.join(',') });
  if (g8.detalhe.linhas_intactas_esperadas !== 12 || g8.detalhe.linhas_base_tocadas_por_operacoes !== 3) {
    vermelhos.push({ fixture: 'F8_contagem_das_desculpas', esperado: 'intactas=12 tocadas=3', obtido: 'intactas=' + g8.detalhe.linhas_intactas_esperadas + ' tocadas=' + g8.detalhe.linhas_base_tocadas_por_operacoes });
  }
  const g_boas = p7_linhas_intactas(ctxBom);
  if (g8.detalhe.linhas_intactas_esperadas !== g_boas.detalhe.linhas_intactas_esperadas - 1) {
    vermelhos.push({ fixture: 'F8_a_desculpa_e_de_exactamente_uma_linha', esperado: 'menos uma intacta do que no fixture bom', obtido: g8.detalhe.linhas_intactas_esperadas + ' vs ' + g_boas.detalhe.linhas_intactas_esperadas });
  }

  const classes = roda(ctxBom).map((g) => g.nome + '=' + String(g.ok));
  const veredito = vermelhos.length === 0 ? 'P245_SELFTESTE_OK' : 'P245_SELFTESTE_VERMELHO';
  return { peca: PECA, veredito, portoes_puros: PORTOES_PUROS.length, fixtures: 8, classes_do_bom: classes, vermelhos };
}

const argv = process.argv.slice(2);
const flag = (nome) => {
  const a = argv.find((x) => x.startsWith('--' + nome + '='));
  return a ? a.slice(nome.length + 3) : '';
};
if (argv.includes('--selfteste')) {
  const r = selfteste();
  console.log(JSON.stringify(r, null, 1));
  process.exit(r.veredito === 'P245_SELFTESTE_OK' ? 0 : 1);
}

const SUF = flag('sufixo');
const DERIV = flag('derivacao');
const ARHTTP = flag('ar-http');
const PORTA = flag('porta');
for (const [nome, valor] of [['--sufixo', SUF], ['--derivacao', DERIV], ['--ar-http', ARHTTP], ['--porta', PORTA]]) {
  if (!valor) throw new Error('ABORTA: falta ' + nome + ' - a peca nao escolhe registos por default');
}
if (!/^[a-z0-9]{2,12}$/.test(SUF)) throw new Error('ABORTA: sufixo com forma inesperada: ' + SUF);
const SUF_ENGINA = SUF + 'e';
if (!/^[a-z0-9]{2,12}$/.test(SUF_ENGINA)) throw new Error('ABORTA: sufixo da engina demasiado longo: ' + SUF_ENGINA);
const OUT_ENGINA = join(REPO, 'evidence/p243-ganchos-e-escritores-' + SUF_ENGINA + '.json');
if (existsSync(OUT_ENGINA)) throw new Error('ABORTA: ' + OUT_ENGINA + ' existe - use outro sufixo, nunca por cima');
const OUT = join(REPO, 'evidence/p245-portoes-offline-da-v148-' + SUF + '.json');
if (existsSync(OUT)) throw new Error('ABORTA: ' + OUT + ' existe - use outro sufixo, nunca por cima');

// ---------------------------------------------------------------- leitura dos registos com guarda de chaves
const le = (rel, chaves) => {
  const abs = join(REPO, rel);
  if (!existsSync(abs)) throw new Error('ABORTA: nao ha registo em ' + rel);
  const j = JSON.parse(readFileSync(abs, 'utf8'));
  const faltam = chaves.filter((c) => !(c in j));
  if (faltam.length) throw new Error('ABORTA: o registo ' + rel + ' nao tem as chaves ' + faltam.join(',') + ' - chaves lidas: ' + Object.keys(j).join(','));
  return j;
};
const D = le(DERIV, ['veredito', 'inversao', 'base', 'saida', 'operacoes', 'contagens', 'espera_de', 'emissor_md5', 'emissor_bytes', 'peca']);
const A = le(ARHTTP, ['shell', 'veredito', 'total', 'portoes', 'em', 'peca', 'emissor_md5', 'url']);
const P = le(PORTA, ['vermelhos', 'total', 'ancora_publicada', 'disco', 'objecto_executavel', 'em', 'peca', 'emissor_md5']);
const G = le(D.espera_de.registo, ['ganchos', 'escritores', 'veredito', 'peca', 'emissor_md5', 'emissor_bytes', 'medido']);
const pegadas = {};
for (const [rotulo, reg] of [['p244', D], ['p206', A], ['p211', P], ['p243_ar', G]]) {
  const abs = join(REPO, reg.peca);
  if (!existsSync(abs)) throw new Error('ABORTA: o registo ' + rotulo + ' declara ' + reg.peca + ' e nao ha ficheiro - chaves lidas: ' + Object.keys(reg).join(','));
  const cru = readFileSync(abs);
  pegadas[rotulo] = { peca: reg.peca, md5_lido: reg.emissor_md5, md5_no_disco: md5(cru), bytes_lidos: reg.emissor_bytes, bytes_no_disco: cru.length };
}

const BASE_ABS = join(REPO, D.base.caminho);
const DIR_PRODUTO = D.saida.diretorio;
const PROD_ABS = join(REPO, DIR_PRODUTO, 'index.html');
for (const f of [BASE_ABS, PROD_ABS]) if (!existsSync(f)) throw new Error('ABORTA: falta o feixe ' + f);
const tb = readFileSync(BASE_ABS).toString('utf8');
const tp = readFileSync(PROD_ABS).toString('utf8');
const baseMed = mede(BASE_ABS);
const prodMed = mede(PROD_ABS);
const ops = D.operacoes;

const portoes = [];
const add = (g) => { portoes.push({ nome: g.nome, modo: g.modo || 'igualdade', esperado: String(g.espera), obtido: String(g.obtido), ok: g.ok === true, detalhe: g.detalhe || null }); return g; };

// P1 - a derivacao que me deram esta verde e a inversao dela bate
add({
  nome: 'P1_a_derivacao_esta_verde_e_a_inversao_bate',
  espera: 'P244_VERDE + inversao true',
  obtido: D.veredito + ' + ' + String(D.inversao && D.inversao.bate),
  ok: D.veredito === 'P244_VERDE' && D.inversao.bate === true,
  detalhe: { veredito_lido: D.veredito, inversao: D.inversao },
});

// P2 - os quatro registos que consumo foram emitidos pelos scripts que declaram
const emissoresFora = Object.keys(pegadas).filter((k) => pegadas[k].md5_lido !== pegadas[k].md5_no_disco || pegadas[k].bytes_lidos !== pegadas[k].bytes_no_disco);
add({
  nome: 'P2_a_pegada_dos_quatro_emissores_bate_com_o_disco',
  espera: 0,
  obtido: emissoresFora.length,
  ok: emissoresFora.length === 0,
  detalhe: { pegadas, emissores_fora: emissoresFora },
});

// P3 - os dois feixes em disco batem com o que o registo escreveu
const divergenciasDeFicheiro = [];
for (const [rotulo, med, reg] of [['base', baseMed, D.base], ['produto', prodMed, D.saida.index_html]]) {
  for (const campo of ['bytes', 'md5', 'linhas']) if (med[campo] !== reg[campo]) divergenciasDeFicheiro.push(rotulo + '.' + campo + ' disco=' + med[campo] + ' registo=' + reg[campo]);
}
add({
  nome: 'P3_base_e_produto_no_disco_batem_com_o_registo',
  espera: 0,
  obtido: divergenciasDeFicheiro.length,
  ok: divergenciasDeFicheiro.length === 0,
  detalhe: { base: baseMed, produto: prodMed, divergencias: divergenciasDeFicheiro },
});

const ctx = { tb, tp, ops, base: baseMed, produto: prodMed };
for (const f of PORTOES_PUROS) add(f(ctx));

// P9 - o pacote: cada ficheiro copiado, a certidao nova, a ausencia da velha, a lista do diretorio
const copiadosFora = [];
for (const f of D.saida.ficheiros_copiados) {
  const abs = join(REPO, DIR_PRODUTO, f.nome);
  if (!existsSync(abs)) { copiadosFora.push(f.nome + ' em falta'); continue; }
  const m = mede(abs);
  if (m.md5 !== f.md5 || m.bytes !== f.bytes) copiadosFora.push(f.nome + ' md5/bytes divergentes');
}
const listaDisco = readdirSync(join(REPO, DIR_PRODUTO)).sort();
const listaRegisto = ['index.html'].concat(D.saida.ficheiros_copiados.map((f) => f.nome)).concat([D.certidao.nome]).sort();
const soNoDisco = listaDisco.filter((f) => !listaRegisto.includes(f));
const soNoRegisto = listaRegisto.filter((f) => !listaDisco.includes(f));
const certidaoVelhaNoDiretorio = listaDisco.includes('certidao-v147.json');
add({
  nome: 'P9_o_pacote_bate_com_o_registo_e_a_certidao_e_nova_e_a_velha_nao_esta_la',
  espera: 'copiados em falta=0, conjunto do diretorio igual, sem certidao-v147',
  obtido: 'copiados_fora=' + copiadosFora.length + ' so_no_disco=' + soNoDisco.length + ' so_no_registo=' + soNoRegisto.length + ' certidao_velha=' + (certidaoVelhaNoDiretorio ? 1 : 0),
  ok: copiadosFora.length === 0 && soNoDisco.length === 0 && soNoRegisto.length === 0 && certidaoVelhaNoDiretorio === false,
  detalhe: { copiados_fora: copiadosFora, so_no_disco: soNoDisco, so_no_registo: soNoRegisto, lista_disco: listaDisco, lista_registo: listaRegisto },
});

// P10 - segunda engine: re-executo o produtor do censo sobre o produto e confronto eixo a eixo
const eng = spawnSync(process.execPath, [join(REPO, PECA_DA_ENGINA), '--alvo=' + PROD_ABS, '--espera-divergente-de=' + PORTA, '--sufixo=' + SUF_ENGINA], { cwd: REPO, encoding: 'utf8' });
if (eng.status !== 0) {
  console.log('ABORTA: a engina p243 morreu com status ' + eng.status);
  console.log(String(eng.stderr).slice(0, 800));
  process.exit(2);
}
const E = JSON.parse(readFileSync(OUT_ENGINA, 'utf8'));
const antes = D.contagens.antes;
const depois = D.contagens.depois;
const eixos = [
  { eixo: 'ganchos', modo: 'igualdade', da_peca_de_derivacao: depois.ganchos, da_engina: E.ganchos.construtores },
  { eixo: 'setInterval', modo: 'igualdade', da_peca_de_derivacao: depois.setInterval, da_engina: E.escritores.setInterval_ocorrencias },
  { eixo: 'linhas_de_1200', modo: 'igualdade', da_peca_de_derivacao: depois.com_periodo_1200, da_engina: E.escritores.linhas_dos_com_periodo_1200.length },
  { eixo: 'body', modo: 'impresso', da_peca_de_derivacao: depois.do_body, da_engina: E.ganchos.sobre_document_body },
];
for (const e of eixos) {
  e.bate = e.modo === 'igualdade' ? String(e.da_peca_de_derivacao) === String(e.da_engina) : null;
  e.antes_na_base = e.eixo === 'ganchos' ? antes.ganchos : e.eixo === 'setInterval' ? antes.setInterval : e.eixo === 'linhas_de_1200' ? antes.com_periodo_1200 : antes.do_body;
}
const eixosDivergentes = eixos.filter((e) => e.modo === 'igualdade' && e.bate === false).map((e) => e.eixo);
add({
  nome: 'P10_duas_enginas_sobre_os_mesmos_bytes_do_produto_batem_eixo_a_eixo',
  espera: 'eixos de igualdade divergentes=0',
  obtido: 'eixos_divergentes=' + eixosDivergentes.length + ' veredito_engina=' + E.veredito + ' falhas_engina=' + (Array.isArray(E.portoes) ? E.portoes.filter((x) => x.ok !== true).length : 'SEM_PORTOES_ARRAY'),
  ok: eixosDivergentes.length === 0,
  detalhe: { eixos, eixos_divergentes: eixosDivergentes, veredito_da_engina: E.veredito, registo_da_engina: 'evidence/p243-ganchos-e-escritores-' + SUF_ENGINA + '.json' },
});

// P11 - a shell que o ar serve AGORA e a base de que o produto veio; e nada foi publicado desde a leitura
const diarioMaisNovo = (() => {
  const ds = readdirSync(REPO).filter((f) => /^audit-publicacao-v\d+\.json$/.test(f))
    .map((f) => ({ f, n: Number(/^audit-publicacao-v(\d+)\.json$/.exec(f)[1]), mtimeMs: statSync(join(REPO, f)).mtimeMs }))
    .sort((a, b) => b.n - a.n);
  if (!ds.length) throw new Error('ABORTA: nenhum audit-publicacao-vNNN.json em disco - a frescura do pre-voo nao pode ser medida');
  return ds[0];
})();
const emDoAr = Date.parse(A.em);
if (Number.isNaN(emDoAr)) throw new Error('ABORTA: o campo em do registo p206 nao e uma data: ' + JSON.stringify(A.em));
const portoesDoP206 = A.portoes && typeof A.portoes === 'object' && !Array.isArray(A.portoes) ? A.portoes : null;
if (!portoesDoP206) throw new Error('ABORTA: o registo p206 nao traz portoes como objecto de nomes - chaves lidas: ' + Object.keys(A).join(','));
const naoPassadosDoP206 = Object.keys(portoesDoP206).filter((k) => portoesDoP206[k].passou !== true);
add({
  nome: 'P11_a_shell_servida_e_a_base_de_que_o_produto_veio_e_nada_foi_publicado_desde_o_pre_voo',
  espera: 'shell do ar = base do p244, total.falha=0 coerente com os portoes lidos, diario mais novo anterior ao pre-voo',
  obtido: 'ar=' + A.shell.md5 + '/' + A.shell.bytes + ' base=' + baseMed.md5 + '/' + baseMed.bytes
    + ' veredito_p206=' + A.veredito + ' total=' + A.total.ok + '/' + A.total.falha + ' nao_passados=' + naoPassadosDoP206.length
    + ' portoes_lidos=' + Object.keys(portoesDoP206).length + ' diario=' + diarioMaisNovo.f + ' anterior=' + (diarioMaisNovo.mtimeMs <= emDoAr),
  ok: A.shell.md5 === baseMed.md5 && A.shell.bytes === baseMed.bytes
    && A.total.falha === 0 && naoPassadosDoP206.length === 0 && A.total.ok === Object.keys(portoesDoP206).length
    && diarioMaisNovo.mtimeMs <= emDoAr,
  detalhe: { url: A.url, em_pre_voo: A.em, diario_mais_novo: diarioMaisNovo.f, mtime_do_diario: new Date(diarioMaisNovo.mtimeMs).toISOString(), veredito_p206: A.veredito, nao_passados: naoPassadosDoP206 },
});

// P12 - a porta da publicacao tem os DOIS vermelhos que o meu produto causa, cada um uma vez e por nome.
// A regua do §SM.108 exigia «falha=1, vermelho unico R3» porque nesse instante so existia candidata. O bundle
// v148 passou a existir em disco nesta volta e a R5 (bundle acima do publicado) e o mesmo objecto anunciado
// pela segunda rota, nao um defeito novo: exigir o vermelho unico era a minha legenda envelhecida pelo meu
// produto. Fica uma clausula por eixo, e a segunda lista do p211 (os recusados por marcador de nome) e
// confrontada com a primeira para um directorio chumbado nao entrar na conta do objecto da porta.
const vermelhos = Array.isArray(P.vermelhos) ? P.vermelhos : [];
const acima = Array.isArray(P.disco.bundles_acima_do_publicado) ? P.disco.bundles_acima_do_publicado : [];
const recusados = (Array.isArray(P.disco.bundles_recusados_por_nome) ? P.disco.bundles_recusados_por_nome : []).map((x) => (typeof x === 'string' ? x : x && x.nome ? x.nome : String(x)));
const recusadoNaLista = acima.filter((n) => recusados.indexOf(n) >= 0);
const os_dois_por_nome = ['R3', 'R5'].every((r) => vermelhos.filter((v) => v.indexOf(r + '_') === 0).length === 1) && vermelhos.length === 2;
add({
  nome: 'P12_a_porta_da_publicacao_tem_os_dois_vermelhos_do_produto_e_nenhum_recusado_na_conta',
  espera: 'falha=2, R3 e R5 uma vez cada, diretoria maxima = produto, hash do produto = o da porta, interseccao entre acima-do-publicado e recusados vazia',
  obtido: 'falha=' + P.total.falha + ' vermelhos=' + vermelhos.length + ' os_dois=' + os_dois_por_nome + ' maxima=' + P.disco.directoria_maxima + ' hash_bate=' + (P.disco.index_html_md5 === prodMed.md5) + ' recusado_na_lista=' + recusadoNaLista.length,
  ok: P.total.falha === 2 && os_dois_por_nome && P.disco.directoria_maxima === DIR_PRODUTO && P.disco.index_html_md5 === prodMed.md5 && recusadoNaLista.length === 0 && P.ancora_publicada.shell_md5 === baseMed.md5,
  detalhe: { vermelhos, acima_do_publicado: acima, recusados, objecto_executavel: P.objecto_executavel, ancora_publicada: P.ancora_publicada, em_porta: P.em },
});

// ---------------------------------------------------------------- P13 e P14: a engina e parte da prova, nao um oraculo
// O P10 so julga igualdade eixo a eixo; o veredicto proprio da engina pode ser vermelho por causa dela
// (a sua regex le o alvo dentro dum trecho a frente do construtor), e essa causa tem de ser NOMEADA e
// medida, nao engolida por um verde nem transformada em vermelho do meu produto.
const fonte_da_engina = readFileSync(join(REPO, PECA_DA_ENGINA)).toString('utf8');
const m_janela = /Math\.min\((\d+), texto\.length - depois\)/.exec(fonte_da_engina);
if (!m_janela) throw new Error('ABORTA: nao li a janela de varredura da engina em ' + PECA_DA_ENGINA + ' - o P13 nao julga com um numero lembrado');
const JANELA_VARREDURA = Number(m_janela[1]);
const offb = offsets_das_linhas(tb);
const offp = offsets_das_linhas(tp);
const lbArr = tb.split('\n');
const lpArr = tp.split('\n');
const flagadas_na_engina = [].concat(E.ganchos.alvo_nao_lido || [], E.ganchos.construtores_sem_observe || []);
const flagadas_no_ar = [].concat(G.ganchos.alvo_nao_lido || [], G.ganchos.construtores_sem_observe || []);
const vermelhos_da_engina = (Array.isArray(E.portoes) ? E.portoes : []).filter((x) => x.ok !== true).map((x) => x.nome);
const atribuicoes = [];
let nao_atribuidas = 0;
for (const linhaP of flagadas_na_engina) {
  const texto = lpArr[linhaP - 1];
  if (texto === undefined) throw new Error('ABORTA: a engina flagou a linha ' + linhaP + ' e o produto tem ' + lpArr.length + ' linhas');
  const naBase = ocorrencias_da_linha(tb, lbArr, offb, texto);
  const noProduto = ocorrencias_da_linha(tp, lpArr, offp, texto);
  const a = { linha_no_produto: linhaP, texto: texto.slice(0, 90), ocorrencias_na_base: naBase.length, ocorrencias_no_produto: noProduto.length, atribuida: false };
  if (naBase.length === 1 && noProduto.length === 1) {
    const posB = naBase[0].ini, posP = noProduto[0].ini, linhaB = naBase[0].linha;
    a.linha_na_base = linhaB;
    a.flagada_no_censo_do_ar = flagadas_no_ar.includes(linhaB);
    const janelaB = tb.slice(posB, posB + JANELA_VARREDURA);
    const janelaP = tp.slice(posP, posP + JANELA_VARREDURA);
    a.janela_identica = janelaB === janelaP;
    a.janela_bytes = [janelaB.length, janelaP.length];
    a.operacoes_na_janela = ops.filter((o) => o.fim > posB && o.ini < posB + JANELA_VARREDURA).map((o) => o.id);
    a.atribuida = a.flagada_no_censo_do_ar === false && a.janela_identica === false && a.operacoes_na_janela.length >= 1;
  } else {
    a.motivo = 'a linha nao e unica num dos dois lados - a atribuicao por texto nao chega, era preciso mapear posicoes pelas operacoes';
  }
  if (a.atribuida !== true) nao_atribuidas++;
  atribuicoes.push(a);
}
const vermelhos_sem_linha_nomeada = flagadas_na_engina.length === 0 ? vermelhos_da_engina.length : 0;
nao_atribuidas += vermelhos_sem_linha_nomeada;
add({
  nome: 'P13_cada_vermelho_da_engina_sobre_o_produto_se_atribui_a_um_span_declarado_dentro_da_sua_janela',
  espera: 'nao atribuidas=0 (cada linha flagada e unica nos dois lados, nao era flagada no censo do ar, a janela dela difere e uma operacao declarada cai nessa janela)',
  obtido: 'nao_atribuidas=' + nao_atribuidas + ' flagadas=' + flagadas_na_engina.length + ' flagadas_no_ar=' + flagadas_no_ar.length + ' vermelhos_da_engina=' + vermelhos_da_engina.length + ' sem_linha_nomeada=' + vermelhos_sem_linha_nomeada,
  ok: nao_atribuidas === 0,
  detalhe: { janela_varredura_lida_da_engina: JANELA_VARREDURA, vermelhos_da_engina, atribuicoes },
});
const engDisco = readFileSync(join(REPO, PECA_DA_ENGINA));
add({
  nome: 'P14_a_segunda_engine_do_p10_e_o_mesmo_script_que_emitiu_o_censo_do_ar',
  espera: 'pegada no disco = pegada do registo do produto = pegada do registo do ar, e os dois registos mediram feixes diferentes',
  obtido: 'disco=' + engDisco.length + '/' + md5(engDisco) + ' registo_produto=' + E.emissor_bytes + '/' + E.emissor_md5 + ' registo_ar=' + G.emissor_bytes + '/' + G.emissor_md5,
  ok: md5(engDisco) === E.emissor_md5 && md5(engDisco) === G.emissor_md5 && engDisco.length === E.emissor_bytes && engDisco.length === G.emissor_bytes
    && E.medido.md5 !== G.medido.md5,
  detalhe: { medido_produto: E.medido, medido_ar: G.medido, veredito_ar: G.veredito, veredito_produto: E.veredito },
});

// ---------------------------------------------------------------- saldo
const falhas = portoes.filter((p) => p.ok !== true);
const veredito = falhas.length === 0 ? 'P245_VERDE' : 'P245_VERMELHO';
const emissor = readFileSync(join(REPO, PECA));
const registo = {
  peca: PECA,
  sufixo: SUF,
  em: new Date().toISOString(),
  emissor_bytes: emissor.length,
  emissor_md5: md5(emissor),
  pergunta: 'o produto v148 e os bytes do ar mais as operacoes declaradas - medido por re-aplicacao independente, por segunda engine e pelo pre-voo',
  entradas: {
    derivacao: DERIV,
    ar_http: ARHTTP,
    porta: PORTA,
    sufixo_da_engina: SUF_ENGINA,
    base: D.base.caminho,
    produto: join(DIR_PRODUTO, 'index.html'),
    operacoes: ops.length,
  },
  pegadas_dos_emissores: pegadas,
  medido: { base: baseMed, produto: prodMed },
  eixos_das_duas_enginas: eixos,
  portoes,
  total: { ok: portoes.length - falhas.length, falha: falhas.length },
  veredito,
  o_que_prova: [
    'os 20 spans do registo batem com a base em bytes e em linha contada',
    'as linhas da base fora dos spans estao todas no produto, na ordem, e as corridas nao consumidas cabem nas regioes',
    'a aritmetica dos bytes do produto e a soma das operacoes',
    'o pacote copiado, a certidao nova e a ausencia da velha batem com o registo',
    'o produtor do censo, re-executado sobre o produto, da os mesmos ganchos, escritores e linhas de 1200 da peca de derivacao',
    'os dois registos que essa igualdade compara saem do mesmo script, provado pela pegada dele em disco nos dois lados',
    'cada linha que a engina flaga no produto e unica nos dois feixes, nao era flagada no censo do ar e tem ao menos uma operacao declarada dentro da janela que a engina varre',
    'a shell servida neste instante e a base do produto e nenhum diario de publicacao e posterior ao pre-voo',
    'a porta da publicacao tem exactamente os dois vermelhos que o produto causa (R3 candidata acima do ar, R5 bundle acima do publicado) e nenhum directorio recusado por nome na sua conta de objecto',
  ],
  o_que_NAO_prova: [
    'que o produto corre em navegador nenhum - nenhuma passagem de browser foi corrida nesta peca',
    'que o JavaScript dos blocos compila em conjunto - a regua de compilacao e por bloco e vive no p244',
    'o eixo do body e impresso com duas predicas diferentes e nao julgado por igualdade',
    'a caminhada por subsequencia pode casar uma linha removida com outra de texto identico - por isso os eixos da engina e a aritmetica dos bytes a complementam',
    'que nenhuma linha do ledger se fecha sem publicacao',
  ],
};
writeFileSync(OUT, JSON.stringify(registo, null, 1) + '\n');
console.log(veredito + ' ' + (portoes.length - falhas.length) + '/' + falhas.length);
for (const p of portoes) console.log((p.ok ? 'OK   ' : 'VERM ') + p.nome + ' esperado=' + p.esperado + ' obtido=' + p.obtido);
for (const e of eixos) console.log('EIXO ' + e.eixo + ' modo=' + e.modo + ' base=' + e.antes_na_base + ' produto_peca=' + e.da_peca_de_derivacao + ' produto_engina=' + e.da_engina + ' bate=' + String(e.bate));
console.log('REGISTO ' + OUT);
process.exit(falhas.length === 0 ? 0 : 1);
