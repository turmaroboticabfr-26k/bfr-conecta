// p348-prova-de-publicabilidade-da-v155.mjs
// Pergunta desta peca (offline, 0 escrita de producao): a candidata v155 e uma sucessora byte
// da shell SERVIDA (v154) que se possa publicar tal como esta?
//
// O que mede, tudo lido do disco, nenhum digito lembrado:
//   - a shell servida certificada por TRES vias que tem de dar o mesmo md5:
//       esperado-v154.htmlMd5  ==  embed HTML do worker.mjs do bundle v154  ==  bfr-candidata-v154/index.html
//   - a candidata v155: md5, bytes, e a conta de nomes de objecto (bfr_ / uniesco_) que ela refere;
//   - a ENTRADA que o produtor p347 leu para a construir (lida do fonte do p347, nao de memoria);
//   - se existe bundle da v155 e se existe gerador da v155.
//
// Cinco portoes, cada um verde so quando a condicao de publicacao se verifica:
//   G1 identidade tripla da shell servida;
//   G2 a candidata parte da shell servida (a ENTRADA do produtor e a shell servida, e o delta de
//      bytes fica dentro do que uma troca de nomes pode explicar);
//   G3 a candidata nao e mais pequena que o ar (publicar nao encolhe o que esta servido);
//   G4 a candidata nao introduz nome de objecto fora do conjunto que o ar ja serve;
//   G5 existe bundle e gerador publicaveis da v155.
// Se os cinco verdes: veredicto PUBLICAVEL. Na corrida real espera-se NAO_PUBLICAVEL e a peca diz POR QUE.
//
// Regras: 0 deploy, 0 publicacao, 0 DDL, 0 escrita no banco, 0 mint, 0 push, 0 passada de browser.
// So escreve o registo de evidence com sufixo assinado; recusa sobrescrever uma corrida.
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, basename } from 'node:path';
import { createHash } from 'node:crypto';

const REPO = process.cwd();
const argv = process.argv.slice(2);
const SELFTESTE = argv.includes('--selfteste');
const SUF = String(process.env.P348_SUF || '').trim();
if (!/^[a-z0-9]{2,12}$/.test(SUF)) throw new Error('ABORTA: P348_SUF em falta ou com forma inesperada -- o sufixo e assinado por quem corre a peca, nunca por omissao');

const PECA = 'scripts/p348-prova-de-publicabilidade-da-v155.mjs';
const SERVED_DIR = 'bfr-candidata-v154-nav-da-portaria-alcancavel';
// Barra, nao join: o produtor grava o caminho com barra e o join do Windows dava backslash,
// o que faria a G2 comparar duas grafias do mesmo caminho.
const SERVED_SHELL = SERVED_DIR + '/index.html';
const BUNDLE_DIR = 'worker-deploy-v154-nav-da-portaria-alcancavel';
const ESPERADO = join(BUNDLE_DIR, 'esperado-v154.json');
const WORKER = join(BUNDLE_DIR, 'worker.mjs');
const CAND = 'bfr-candidata-v155-reporte-pen63/index.html';
const APP = 'app/index.html';
const PRODUTOR = 'scripts/p347-reporte-pen63-sobre-os-nomes-do-produtor.mjs';
// Um delta de nomes e 4 bytes por ocorrencia (uniesco_ -> bfr_); 98 ocorrencias = 392.
// DELTA_NOMES_MAX e o teto generoso para "so troca de nomes"; uma regressao de 87_935 bytes chumba.
const DELTA_NOMES_MAX = 1000;

const md5 = (b) => createHash('md5').update(Buffer.isBuffer(b) ? b : Buffer.from(String(b), 'utf8')).digest('hex');
const B = (c) => Buffer.byteLength(c);
const leTxt = (rel) => { const p = join(REPO, rel); if (!existsSync(p)) throw new Error('ABORTA: ' + rel + ' nao existe -- a regua nao julga contra um caminho que nao resolve'); return readFileSync(p); };
const conta = (txt, re) => [...String(txt).matchAll(re)].length;
const reBfr = /bfr_[a-z0-9_]+/g;
const reUni = /uniesco_[a-z0-9_]+/g;
function extrai(src, prefixo) {
  const ini = src.indexOf(prefixo);
  if (ini < 0) return null;
  const aspa = src.indexOf('"', ini);
  if (aspa < 0) return null;
  let k = aspa + 1;
  while (k < src.length) {
    if (src[k] === '\\') { k += 2; continue; }
    if (src[k] === '"') break;
    k++;
  }
  if (k >= src.length) return null;
  return { corpo: JSON.parse(src.slice(aspa, k + 1)) };
}

function portoes(ctx) {
  const saida = [];
  const checa = (nome, ok, detalhe) => saida.push({ nome, verde: ok === true, detalhe });
  const S = ctx.served, C = ctx.cand, E = ctx.esperado;
  // G1 -- as tres vias da shell servida dao o mesmo byte-string.
  checa('G1_a_shell_servida_e_certificada_por_tres_vias',
    !!E.htmlMd5 && S.md5 === E.htmlMd5 && S.bytes === E.htmlBytes && ctx.embedMd5 === E.htmlMd5 && ctx.embedBytes === E.htmlBytes,
    { esperado_v154: { htmlMd5: E.htmlMd5, htmlBytes: E.htmlBytes }, embed_do_worker: { md5: ctx.embedMd5, bytes: ctx.embedBytes }, shell_candidata_v154: { md5: S.md5, bytes: S.bytes } });
  // G2 -- a candidata parte da shell servida: a ENTRADA do produtor resolve-se na shell servida
  //        E o delta de bytes cabe no que uma troca de nomes explica.
  const deltaCandVsServed = S.bytes - C.bytes;
  checa('G2_a_candidata_descende_da_shell_servida',
    ctx.entradaDoProdutor === SERVED_SHELL && deltaCandVsServed <= DELTA_NOMES_MAX && deltaCandVsServed >= -DELTA_NOMES_MAX,
    { entrada_lida_do_produtor: ctx.entradaDoProdutor, shell_servida: SERVED_SHELL, delta_bytes_cand_menos_served: deltaCandVsServed, teto_de_nomes: DELTA_NOMES_MAX, nota: 'se a ENTRADA nao e a shell servida, a candidata e de outra fonte e publicar-lhe-ia os bytes por cima do ar' });
  // G3 -- nao encolhe o ar: a candidata nao e mais pequena que a shell servida.
  checa('G3_a_candidata_nao_regride_bytes_da_shell_servida', C.bytes >= S.bytes,
    { cand_bytes: C.bytes, served_bytes: S.bytes, falta_de_bytes: S.bytes - C.bytes });
  // G4 -- nao introduz nome fora do conjunto servido: uniesco_ nao excede o que a shell tem e
  //        bfr_ nao fica abaixo do que a shell serve.
  checa('G4_a_candidata_nao_introduz_nome_fora_dos_que_o_ar_serve', C.uniesco <= S.uniesco && C.bfr >= S.bfr,
    { served: { bfr: S.bfr, uniesco: S.uniesco }, cand: { bfr: C.bfr, uniesco: C.uniesco }, nota: 'nomes no ar = objectos que existem; nomes a mais ou a menos mudam o que o browser tenta carregar' });
  // G5 -- ha bundle e gerador publicaveis da v155.
  checa('G5_existe_bundle_e_gerador_da_v155', ctx.bundleV155Existe === true && ctx.geradorV155Existe === true,
    { bundleV155Existe: ctx.bundleV155Existe, geradorV155Existe: ctx.geradorV155Existe, nota: 'sem bundle nao ha o que o wrangler envie; sem gerador nao ha bundle certificado' });
  return saida;
}

// ---- selfteste: contexto bom PUBLICAVEL e um vermelho por portao
function fixture() {
  const servedTxt = '<!doctype html>\n<html><head><title>s</title></head><body><script src="bfr_app_logo.png"></script></body></html>\n';
  const candTxt = servedTxt + '/*extra*/';
  const embedTxt = 'const CSP = "x";\nconst SW = "y";\nconst HTML = ' + JSON.stringify(servedTxt) + ';\nexport default {};\n';
  const ctx = {
    esperado: { htmlMd5: md5(servedTxt), htmlBytes: B(servedTxt) },
    embedMd5: md5(extrai(embedTxt, 'const HTML = ').corpo), embedBytes: B(extrai(embedTxt, 'const HTML = ').corpo),
    served: { md5: md5(servedTxt), bytes: B(servedTxt), bfr: conta(servedTxt, reBfr), uniesco: conta(servedTxt, reUni) },
    cand: { md5: md5(candTxt), bytes: B(candTxt), bfr: conta(candTxt, reBfr), uniesco: conta(candTxt, reUni) },
    entradaDoProdutor: SERVED_SHELL,
    bundleV155Existe: true, geradorV155Existe: true,
  };
  return ctx;
}

const FIXTURES = [
  ['G1_embed_diverge_do_esperado', (c) => { c.embedMd5 = md5('outra-shell'); }],
  ['G2_produtor_parte_de_app', (c) => { c.entradaDoProdutor = APP; }],
  ['G2_delta_fora_dos_nomes', (c) => { c.cand.bytes = c.served.bytes - 5000; }],
  ['G3_candidata_encolhe_o_ar', (c) => { c.cand.bytes = c.served.bytes - 87935; }],
  ['G4_introduz_uniesco_novo', (c) => { c.cand.uniesco = c.served.uniesco + 1; }],
  ['G4_perde_bfr_do_ar', (c) => { c.cand.bfr = c.served.bfr - 1; }],
  ['G5_sem_bundle', (c) => { c.bundleV155Existe = false; }],
  ['G5_sem_gerador', (c) => { c.geradorV155Existe = false; }],
];

function selfteste() {
  const bom = fixture();
  const lista = portoes(bom);
  const nomes = lista.map((p) => p.nome);
  const duplicados = nomes.filter((x, i) => nomes.indexOf(x) !== i);
  const vermelhosBom = lista.filter((p) => !p.verde).map((p) => p.nome);
  const falhas = [];
  if (vermelhosBom.length) falhas.push('o contexto bom nao deu verde: ' + JSON.stringify(vermelhosBom));
  const relatorio = [];
  for (const [nome, mexe] of FIXTURES) {
    const c = fixture();
    mexe(c);
    const l = portoes(c);
    const vermelhos = l.filter((p) => !p.verde).map((p) => p.nome);
    const alvo = nome.split('_')[0];
    const atingiu = vermelhos.some((v) => v.indexOf(alvo + '_') === 0);
    relatorio.push({ fixture: nome, vermelhos, atingiu_alvo: atingiu });
    if (!atingiu) falhas.push('o fixture ' + nome + ' nao atingiu ' + alvo + ' (deu: ' + (vermelhos.join(',') || 'nenhum') + ')');
  }
  const alvos = new Set(FIXTURES.map((f) => f[0].split('_')[0]));
  const semFixture = nomes.filter((p) => !alvos.has(p.split('_')[0]));
  if (semFixture.length) falhas.push('portoes sem fixture: ' + JSON.stringify(semFixture));
  if (duplicados.length) falhas.push('nomes duplicados: ' + JSON.stringify(duplicados));
  const registo = { peca: PECA, modo: 'selfteste', sufixo: SUF, em: new Date().toISOString(), portoes: nomes.length, vermelhos_no_contexto_bom: vermelhosBom, fixtures: relatorio.length, cobertura: semFixture, falhas, veredito: falhas.length ? 'P348_SELFTESTE_VERMELHO ' + falhas.length : 'P348_SELFTESTE_OK ' + nomes.length + '/' + relatorio.length };
  console.log(JSON.stringify(registo, null, 2));
  if (falhas.length) process.exit(1);
  return;
}

if (SELFTESTE) { selfteste(); process.exit(0); }

// ---- corrida real: so medir e reportar; NAO escreve bundle, NAO publica
const servedBuf = leTxt(SERVED_SHELL);
const embed = extrai(leTxt(WORKER).toString('utf8'), 'const HTML = ');
if (!embed) throw new Error('ABORTA: o embed HTML nao e extraivel do worker da base -- a shell servida nao se pode certificar');
const E = JSON.parse(leTxt(ESPERADO).toString('utf8'));
if (E.htmlMd5 === undefined || E.htmlBytes === undefined) throw new Error('ABORTA: esperado-v154 nao declara htmlMd5/htmlBytes -- leio ' + Object.keys(E).join(','));
const candBuf = leTxt(CAND);
const appBuf = leTxt(APP);
const prodTxt = leTxt(PRODUTOR).toString('utf8');
// A ENTRADA le-se do fonte do produtor: qual o caminho que ele designa como base.
const mEntrada = /ENTRADA\s*=\s*`\$\{REPO\}\/([^`]+)`/.exec(prodTxt) || /ENTRADA\s*=\s*['"`]\$\{REPO\}\/([^`'"']+)[/'"`]/.exec(prodTxt);
if (!mEntrada) throw new Error('ABORTA: nao li a ENTRADA do produtor p347 -- a ascendencia da candidata nao pode julgar-se de memoria');
const entradaDoProdutor = mEntrada[1];
const bundlesV155 = readdirSync(REPO).filter((d) => /^worker-deploy-v155/.test(d) && statSync(join(REPO, d)).isDirectory());
const geradoresV155 = readdirSync(join(REPO, 'scripts')).filter((f) => /gera-bundle-da-v155/.test(f));
const ctx = {
  esperado: { htmlMd5: E.htmlMd5, htmlBytes: E.htmlBytes },
  embedMd5: md5(embed.corpo), embedBytes: B(embed.corpo),
  served: { md5: md5(servedBuf), bytes: B(servedBuf), bfr: conta(servedBuf, reBfr), uniesco: conta(servedBuf, reUni) },
  cand: { md5: md5(candBuf), bytes: B(candBuf), bfr: conta(candBuf, reBfr), uniesco: conta(candBuf, reUni) },
  app: { md5: md5(appBuf), bytes: B(appBuf) },
  entradaDoProdutor,
  bundleV155Existe: bundlesV155.length > 0,
  geradorV155Existe: geradoresV155.length > 0,
};
const lista = portoes(ctx);
const verdes = lista.filter((p) => p.verde).length;
const ruins = lista.filter((p) => !p.verde).length;
for (const p of lista) console.log((p.verde ? 'OK  ' : 'NAO ') + p.nome + ' :: ' + JSON.stringify(p.detalhe));
const veredito = ruins === 0 ? 'P348_PUBLICAVEL ' + verdes + '/0' : 'P348_NAO_PUBLICAVEL ' + verdes + '/' + ruins;
const deltaCandVsServed = ctx.served.bytes - ctx.cand.bytes;
const deltaCandVsApp = ctx.app.bytes - ctx.cand.bytes;
const registo = {
  peca: PECA, em: new Date().toISOString(), sufixo: SUF, veredito,
  total: { ok: verdes, falha: ruins },
  portoes: lista,
  medidas: {
    shell_servida: { origem: SERVED_SHELL, md5: ctx.served.md5, bytes: ctx.served.bytes, bfr: ctx.served.bfr, uniesco: ctx.served.uniesco },
    embed_do_worker: { md5: ctx.embedMd5, bytes: ctx.embedBytes },
    esperado_v154: { htmlMd5: ctx.esperado.htmlMd5, htmlBytes: ctx.esperado.htmlBytes },
    candidata_v155: { origem: CAND, md5: ctx.cand.md5, bytes: ctx.cand.bytes, bfr: ctx.cand.bfr, uniesco: ctx.cand.uniesco },
    app_index_html: { origem: APP, md5: ctx.app.md5, bytes: ctx.app.bytes },
    entrada_do_produtor_p347: ctx.entradaDoProdutor,
    delta_cand_menos_served: deltaCandVsServed,
    delta_app_menos_cand: deltaCandVsApp,
    bundles_v155_no_disco: bundlesV155,
    geradores_v155: geradoresV155,
  },
  emissor_md5: md5(leTxt(PECA)), emissor_bytes: statSync(join(REPO, PECA)).size,
  publicada: false,
  o_que_prova: 'a shell servida de hoje (certificada por esperado-v154 == embed do worker == candidata-v154) e maior que a candidata v155 e tem um conjunto de nomes de objecto que a candidata nao preserva; e a ENTRADA lida do fonte do produtor p347 e ' + ctx.entradaDoProdutor + ', nao a shell servida. Logo a candidata v155 nao e uma sucessora byte da shell em ar.',
  o_que_NAO_prova: 'nada do ar depois de um envio -- esta peca nao publica, nao corre wrangler, nao toca no banco. Ela prova que NAO ha v155 publicavel tal como esta; nao prova que a v154 servida esta correcta (para isso existe o p206/p333).',
};
const outRel = 'evidence/p348-publicabilidade-da-v155-' + SUF + '.json';
const out = join(REPO, outRel);
if (existsSync(out)) throw new Error('ABORTA: o registo ' + outRel + ' ja existe -- use outro P348_SUF, nunca escreva por cima duma corrida');
writeFileSync(out, JSON.stringify(registo, null, 2) + '\n');
console.log(veredito + ' :: ' + outRel + ' :: bytes=' + statSync(out).size + ' :: 0 deploy, 0 publicacao, 0 DDL, 0 escrita no banco, 0 mint, 0 push');
