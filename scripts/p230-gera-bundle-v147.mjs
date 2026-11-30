#!/usr/bin/env node
// P230 — BUNDLE DO WORKER PARA A v147 (RENOME DA MARCA ANTIGA PARA UNIESCO) (30/11).
//
// A base e worker-deploy-v146-cracha-uniesco, certificada pelo seu esperado-v146.json, e o ar e a shell que o
// registo do p206 (argumento obrigatorio) mediu por HTTP nesta corrida. A candidata e a saida do p229 — o
// directorio composto em CAND_DIR — com index.html, os tres js renomeados, o logo (so nome) e o sw, todos
// com as pegadas na certidao-v147.json.
//
// O que muda no ar sao QUATRO coisas, cada uma com a sua regua: o embed HTML, os tres js e o nome do logo em
// public/, e o embed SW (nove tokens da marca no total, dos quais um e a etiqueta do cache). A CSP embutida
// fica byte a byte: as duas ancoras do dominio worker sao INFRA e nao produto. O manifest.json, _headers,
// PDFs/PNGs binarios, icones uniesco-*, wrangler.toml e o esqueleto do worker nao mudam.
//
// Nenhum candidato e aceite por confianca: cada um e reconstruido aqui a partir dos bytes da base com as
// mesmas cinco fases do p229, e o portao exige igualdade byte a byte com o que o p229 escreveu.
//
// Regras: 0 deploy, 0 publicacao, 0 DDL, 0 escrita no banco, 0 mint. Escrita unica em
// worker-deploy-v147-renome-uniesco/ e evidence/. Os dois registos de origem sao argumentos: um caminho
// lembrado nao e medido.
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync, copyFileSync, unlinkSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { Script } from 'node:vm';
import { fileURLToPath } from 'node:url';

const DIR = 'C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta';
const CH = (...c) => String.fromCharCode(...c);
// Agulhas antigas compostas em tempo de execucao (mesma disciplina do p218/p229): o instrumento nao e portador.
const RE = CH(98, 102, 114);
const RE_UP = CH(66, 70, 82);
const NOVA = 'uniesco';
const NOVA_UP = 'UNIESCO';
const BASE = DIR + '/worker-deploy-v146-cracha-uniesco';
const NOVO = DIR + '/worker-deploy-v147-renome-uniesco';
const CAND_DIR = DIR + '/' + RE + '-candidata-v147-renome-uniesco';
const CAND_HTML = CAND_DIR + '/index.html';
const CAND_SW = CAND_DIR + '/sw-v4-renomeado.js';
const CERT = CAND_DIR + '/certidao-v147.json';
const ESP = BASE + '/esperado-v146.json';

const REGISTO_AR = String(process.argv[2] || '').trim();
if (!REGISTO_AR) throw new Error('ABORTA: falta o caminho do registo do p206 (o ar medido) — esta peca prova que o ar ainda e a v146 lendo-o do disco, nunca da memoria');
const SUF = String(process.env.P230_SUF || '').trim();
if (!/^[a-z0-9]{2,12}$/.test(SUF)) throw new Error('ABORTA: P230_SUF em falta ou com forma inesperada — o sufixo e assinado por quem corre a peca');
const abs = (p) => (p.startsWith('/') ? p : DIR + '/' + p);
const REGISTO_AR_ABS = abs(REGISTO_AR);
if (!existsSync(REGISTO_AR_ABS)) throw new Error('ABORTA: o registo do p206 nao existe em ' + REGISTO_AR_ABS);
const EV = DIR + '/evidence/p230-gera-bundle-v147-' + SUF + '.json';
if (existsSync(EV)) throw new Error('ABORTA: ' + EV + ' existe — use outro sufixo, nunca por cima');
for (const f of [BASE + '/worker.mjs', BASE + '/public', CAND_HTML, CAND_SW, CERT, ESP]) {
  if (!existsSync(f)) throw new Error('ABORTA: falta em disco ' + f.replace(DIR + '/', ''));
}
// Um bundle COMPLETO nunca e escrito por cima; um directorio PARCIAL de uma corrida que rebentou a meio e a
// unica coisa que deixa a corrida seguinte acontecer. As duas pontas estao no portao b22.
const COMPLETO_ANTES = existsSync(NOVO + '/esperado-v147.json');
const EXISTIA_ANTES = existsSync(NOVO);
if (COMPLETO_ANTES) throw new Error('ABORTA: ' + NOVO + '/esperado-v147.json existe — este bundle ja foi certificado por uma corrida e esta peca nunca o reescreve');

const md5 = (b) => createHash('md5').update(Buffer.isBuffer(b) ? b : Buffer.from(String(b))).digest('hex');
const B = (s) => Buffer.byteLength(s);
const n = (t, x) => String(t).split(x).length - 1;
const PECA = fileURLToPath(import.meta.url);
const PECA_TXT = readFileSync(PECA, 'utf8');
const AR = JSON.parse(readFileSync(REGISTO_AR_ABS, 'utf8'));
const ESPERADO = JSON.parse(readFileSync(ESP, 'utf8'));
const CERTIDAO = JSON.parse(readFileSync(CERT, 'utf8'));
const ETIQUETA_BASE = ESPERADO.cacheLabel;
const NOVA_ETIQUETA = NOVA + '-conecta-v147';
const ETQ_UNI_146 = NOVA + '-conecta-v146';

const portoes = {};
const total = { ok: 0, falha: 0 };
const checa = (nome, passou, detalhe) => { portoes[nome] = { passou: passou === true, detalhe }; total[passou === true ? 'ok' : 'falha'] += 1; return passou === true; };
const falhou = () => {
  const RED = DIR + '/evidence/p230-gera-bundle-v147-' + SUF + '-VERMELHO.json';
  if (existsSync(RED)) throw new Error('ABORTA: ' + RED + ' existe — use outro sufixo, nunca por cima');
  writeFileSync(RED, JSON.stringify({ veredito: 'P230_BUNDLE_V147_VERMELHO ' + total.ok + '/' + total.falha, vermelhos: Object.entries(portoes).filter(([, v]) => !v.passou).map(([k]) => k), portoes, emissor_bytes: B(PECA_TXT), emissor_md5: md5(PECA_TXT) }, null, 2) + '\n');
  console.error('VERMELHO ' + total.ok + '/' + total.falha + ' — ' + Object.entries(portoes).filter(([, v]) => !v.passou).map(([k]) => k).join(', '));
  process.exit(1);
};

const extrai = (src, marcador) => {
  const j = src.indexOf(marcador);
  if (j < 0) return null;
  const q = src.indexOf('"', j + marcador.length);
  if (q < 0) return null;
  let k = q + 1;
  for (;;) {
    const c = src.indexOf('"', k);
    if (c < 0) return null;
    let bs = 0, i = c - 1;
    while (src[i] === '\\') { bs++; i--; }
    if (bs % 2 === 0) return { ini: q, fim: c + 1, corpo: JSON.parse(src.slice(q, c + 1)) };
    k = c + 1;
  }
};

// As cinco fases do p229, na mesma ordem. O censo e SEQUENCIAL: cada familia conta no texto que as fases
// anteriores deixaram, como o p229 as declara. Ler todas sobre o texto original inflaciona a soma — o padrao
// da palavra solta tambem casa dentro de um token com hifen (uma corrida vermelha de 30/11 mediu 627 onde
// eram 351) — e a regra dos quatro bytes por ocorrencia deixa de fechar. A prova continua a ser a igualdade
// byte a byte com o que o p229 escreveu.
const contaFases = (s) => {
  const c = {};
  c.hifen = (s.match(new RegExp(RE + '-', 'g')) || []).length;
  s = s.replace(new RegExp(RE + '-', 'g'), NOVA + '-');
  c.underscore = (s.match(new RegExp(RE_UP + '_', 'g')) || []).length;
  s = s.replace(new RegExp(RE_UP + '_', 'g'), NOVA_UP + '_');
  c.camel = (s.match(new RegExp('\\b' + RE + '([A-Z][a-zA-Z]*)', 'g')) || []).length;
  s = s.replace(new RegExp('\\b' + RE + '([A-Z][a-zA-Z]*)', 'g'), (x) => NOVA + x.slice(RE.length));
  c.solta = (s.match(new RegExp('\\b' + RE + '\\b', 'g')) || []).length;
  s = s.replace(new RegExp('\\b' + RE + '\\b', 'g'), NOVA);
  c.soltaUp = (s.match(new RegExp('\\b' + RE_UP + '\\b', 'g')) || []).length;
  s = s.replace(new RegExp('\\b' + RE_UP + '\\b', 'g'), NOVA_UP);
  c.residual = (s.match(new RegExp(RE, 'g')) || []).length;
  return c;
};
const renomeia = (s) => s
  .replace(new RegExp(RE + '-', 'g'), NOVA + '-')
  .replace(new RegExp(RE_UP + '_', 'g'), NOVA_UP + '_')
  .replace(new RegExp('\\b' + RE + '([A-Z][a-zA-Z]*)', 'g'), (x) => NOVA + x.slice(RE.length))
  .replace(new RegExp('\\b' + RE + '\\b', 'g'), NOVA)
  .replace(new RegExp('\\b' + RE_UP + '\\b', 'g'), NOVA_UP);

// ---- 1) as fontes da corrida resolvidas em disco, uma a uma
const baseTxt = readFileSync(BASE + '/worker.mjs', 'utf8');
const eHtml = extrai(baseTxt, 'const HTML = ');
const eSw = extrai(baseTxt, 'const SW = ');
const eCsp = extrai(baseTxt, 'const CSP = ');
if (!eHtml || !eSw || !eCsp) throw new Error('ABORTA: os tres embeds nao sao extraiveis da base — a peca morre antes de escrever seja o que for');

checa('b1_o_esperado_da_base_declara_as_reguas_que_a_peca_usa', ['workerMd5', 'workerBytes', 'htmlMd5', 'htmlBytes', 'swMd5', 'swBytes', 'cacheLabel', 'manifestoMd5', 'manifestoBytes'].every((k) => ESPERADO[k] !== undefined), { chaves_usadas: 'workerMd5,workerBytes,htmlMd5,htmlBytes,swMd5,swBytes,cacheLabel,manifestoMd5,manifestoBytes', ausentes: ['workerMd5', 'workerBytes', 'htmlMd5', 'htmlBytes', 'swMd5', 'swBytes', 'cacheLabel', 'manifestoMd5', 'manifestoBytes'].filter((k) => ESPERADO[k] === undefined) });
checa('b2_a_base_e_o_worker_que_o_esperado_v146_certificou', md5(baseTxt) === ESPERADO.workerMd5 && B(baseTxt) === ESPERADO.workerBytes, { lido: { md5: md5(baseTxt), bytes: B(baseTxt) }, esperado: { md5: ESPERADO.workerMd5, bytes: ESPERADO.workerBytes } });
checa('b3_o_embed_html_da_base_e_a_shell_que_o_ar_devolve_hoje', md5(eHtml.corpo) === ESPERADO.htmlMd5 && md5(eHtml.corpo) === AR.shell.md5 && B(eHtml.corpo) === AR.shell.bytes && AR.versao_no_ar === 'v146' && String(AR.veredito || '').indexOf('P206_AR_OK') === 0, { embed: { md5: md5(eHtml.corpo), bytes: B(eHtml.corpo) }, ar_do_p206: { md5: AR.shell.md5, bytes: AR.shell.bytes, versao: AR.versao_no_ar, veredito: AR.veredito || null }, esperado: { md5: ESPERADO.htmlMd5, bytes: ESPERADO.htmlBytes } });
checa('b4_a_certidao_e_do_p229_e_verde', CERTIDAO.programa === 'scripts/p229-deriva-v147-renome.mjs' && String(CERTIDAO.veredito || '').indexOf('P229_V147_DERIVADA') === 0 && String(CERTIDAO.veredito || '').indexOf('VERMELHO') === -1 && /^\d+\/0$/.test(String(CERTIDAO.portoes)), { programa: CERTIDAO.programa, veredito: CERTIDAO.veredito, portoes: CERTIDAO.portoes, regua_de_dente: 'uma certidao que nomeasse um vermelho no veredito chumaria nas duas clausuras de texto' });
const candTxt = readFileSync(CAND_HTML, 'utf8');
const discoCand = { md5: md5(candTxt), bytes: B(candTxt) };
checa('b5_a_base_declarada_pelo_p229_e_o_que_esta_em_disco', CERTIDAO.base.workerMd5 === ESPERADO.workerMd5 && CERTIDAO.base.htmlMd5 === ESPERADO.htmlMd5 && CERTIDAO.base.swMd5 === ESPERADO.swMd5 && CERTIDAO.base.cacheLabel === ESPERADO.cacheLabel && discoCand.md5 === CERTIDAO.derivado.index_html.md5 && discoCand.bytes === CERTIDAO.derivado.index_html.bytes && ESPERADO.htmlMd5 === AR.shell.md5, { candidata: discoCand, certidao_derivado: CERTIDAO.derivado.index_html, certidao_base: CERTIDAO.base, esperado_ar: { md5: ESPERADO.htmlMd5, bytes: ESPERADO.htmlBytes } });

// ---- 2) activos: o mapa deriva do que esta em public/ e o p229 reconstroi-se fase a fase
const publicBase = readdirSync(BASE + '/public');
const mapa = new Map(publicBase.map((f) => [f, f.startsWith(RE + '-') ? NOVA + f.slice(RE.length) : f]));
const trocados = [...mapa.entries()].filter(([a, b]) => a !== b).map(([a]) => a);
checa('b6_o_mapa_renomeia_quatro_activos_e_nenhum_outro', trocados.length === 4 && trocados.filter((f) => f.endsWith('.js')).length === 3 && trocados.filter((f) => f.endsWith('.png')).length === 1, { na_base: publicBase.length, trocados, mapa });
const jsTrocados = trocados.filter((f) => f.endsWith('.js')).sort();
const jsReconstruidos = {};
let jsOk = true;
for (const de of jsTrocados) {
  const para = mapa.get(de);
  const baseJs = readFileSync(BASE + '/public/' + de, 'utf8');
  const candJs = readFileSync(CAND_DIR + '/' + para, 'utf8');
  const reconstruido = renomeia(baseJs);
  const c = contaFases(baseJs);
  const soma = c.hifen + c.underscore + c.camel + c.solta + c.soltaUp;
  const igualCertidao = CERTIDAO.derivado.js[para] && md5(candJs) === CERTIDAO.derivado.js[para].md5 && B(candJs) === CERTIDAO.derivado.js[para].bytes;
  const passa = reconstruido === candJs && igualCertidao && B(candJs) - B(baseJs) === 4 * soma && c.soltaUp === 0;
  jsOk = jsOk && passa;
  jsReconstruidos[para] = { passa, fases: c, soma, delta: 4 * soma, igual_candidata: reconstruido === candJs, igual_certidao: igualCertidao, bytes: { base: B(baseJs), candidata: B(candJs) } };
}
checa('b7_os_tres_js_sao_a_reconstrucao_fase_a_fase_da_base_e_batem_com_a_certidao', jsOk === true, jsReconstruidos);
const LOGO_DE = trocados.find((f) => f.endsWith('.png'));
const LOGO_PARA = mapa.get(LOGO_DE);
const logoBaseBytes = readFileSync(BASE + '/public/' + LOGO_DE);
const logoCandBytes = readFileSync(CAND_DIR + '/' + LOGO_PARA);
checa('b8_o_logo_so_muda_de_nome_e_os_bytes_sao_os_da_base', logoBaseBytes.equals(logoCandBytes) && md5(logoCandBytes) === CERTIDAO.derivado.logo.md5 && logoCandBytes.length === CERTIDAO.derivado.logo.bytes, { de: LOGO_DE, para: LOGO_PARA, bytes: logoCandBytes.length, md5: md5(logoCandBytes), certidao: CERTIDAO.derivado.logo });

// ---- 3) a unica cirurgia do SW: as cinco fases + a etiqueta, com contagem e com dente
const cSwBase = contaFases(eSw.corpo);
const swFases = renomeia(eSw.corpo);
const sw = swFases.split(ETQ_UNI_146).join(NOVA_ETIQUETA);
const candSw = readFileSync(CAND_SW, 'utf8');
const swSoma = cSwBase.hifen + cSwBase.underscore + cSwBase.camel + cSwBase.solta + cSwBase.soltaUp;
checa('b9_o_sw_novo_e_a_reconstrucao_da_base_mais_a_etiqueta_nova_e_a_regua_tem_dente', sw === candSw && n(eSw.corpo, "'" + ETIQUETA_BASE + "'") === 1 && n(sw, "'" + NOVA_ETIQUETA + "'") === 1 && n(sw, ETIQUETA_BASE) === 0 && n(sw, RE) === 0 && B(sw) - B(eSw.corpo) === 4 * swSoma && md5(sw) === CERTIDAO.derivado.sw.md5 && B(sw) === CERTIDAO.derivado.sw.bytes && md5(sw + '/*X*/') !== md5(eSw.corpo + '/*X*/'), { bytes_sw_base: B(eSw.corpo), bytes_sw_novo: B(sw), fases_base: cSwBase, delta: B(sw) - B(eSw.corpo), etiqueta_base_ocorrencias: n(eSw.corpo, "'" + ETIQUETA_BASE + "'"), etiqueta_nova_ocorrencias: n(sw, "'" + NOVA_ETIQUETA + "'"), iguais_ao_candidato: sw === candSw, igual_ao_certificado: md5(sw) === CERTIDAO.derivado.sw.md5 });
let swCompila = true;
try { new Script(sw); } catch (e) { swCompila = false; }
checa('b10_o_sw_novo_compila', swCompila === true, { bytes: B(sw), compila: swCompila });

// ---- 4) o worker novo: um unico rebuild por spans; so HTML e SW mudam de corpo
const spansBase = [{ nome: 'CSP', span: eCsp }, { nome: 'SW', span: eSw }, { nome: 'HTML', span: eHtml }].sort((a, b) => a.span.ini - b.span.ini);
const novos = { CSP: eCsp.corpo, SW: sw, HTML: candTxt };
let workerNovo = '', cursor = 0;
for (const sp of spansBase) { workerNovo += baseTxt.slice(cursor, sp.span.ini) + JSON.stringify(novos[sp.nome]); cursor = sp.span.fim; }
workerNovo += baseTxt.slice(cursor);
const reHtml = extrai(workerNovo, 'const HTML = ');
const reSw = extrai(workerNovo, 'const SW = ');
const reCsp = extrai(workerNovo, 'const CSP = ');
checa('b11_os_embeds_reextraidos_batem_com_a_candidata_com_o_sw_novo_e_com_a_csp_intacta', !!reHtml && !!reSw && !!reCsp && md5(reHtml.corpo) === md5(candTxt) && B(reHtml.corpo) === B(candTxt) && reSw.corpo === sw && reCsp.corpo === eCsp.corpo && JSON.stringify(eCsp.corpo) === baseTxt.slice(eCsp.ini, eCsp.fim), { html: reHtml ? md5(reHtml.corpo) : null, sw_igual: !!reSw && reSw.corpo === sw, csp_igual: !!reCsp && reCsp.corpo === eCsp.corpo, csp_codificacao_byte_a_byte: JSON.stringify(eCsp.corpo) === baseTxt.slice(eCsp.ini, eCsp.fim) });
const esqueleto = (src, spans) => { const ord = spans.slice().sort((a, b) => a.ini - b.ini); let s = '', i = 0; for (const sp of ord) { s += src.slice(i, sp.ini) + '@@' + sp.nome + '@@'; i = sp.fim; } return s + src.slice(i); };
const spBase = [{ nome: 'HTML', ini: eHtml.ini, fim: eHtml.fim }, { nome: 'SW', ini: eSw.ini, fim: eSw.fim }, { nome: 'CSP', ini: eCsp.ini, fim: eCsp.fim }];
const spNovo = [{ nome: 'HTML', ini: reHtml.ini, fim: reHtml.fim }, { nome: 'SW', ini: reSw.ini, fim: reSw.fim }, { nome: 'CSP', ini: reCsp.ini, fim: reCsp.fim }];
const antes = md5(esqueleto(baseTxt, spBase));
checa('b12_fora_dos_tres_embeds_o_worker_e_byte_a_byte_e_a_regua_tem_dente', md5(esqueleto(workerNovo, spNovo)) === antes && md5(esqueleto(workerNovo + ' /*X*/', spNovo)) !== antes, { antes, depois: md5(esqueleto(workerNovo, spNovo)) });
writeFileSync(DIR + '/p230-worker-check.tmp.mjs', workerNovo);
const chk = spawnSync(process.execPath, ['--check', DIR + '/p230-worker-check.tmp.mjs'], { encoding: 'utf8' });
unlinkSync(DIR + '/p230-worker-check.tmp.mjs');
checa('b13_o_worker_novo_compila', chk.status === 0, { status: chk.status, erro: chk.status === 0 ? null : String(chk.stderr || '').trim().slice(0, 240) });

// ---- 5) nada escrito enquanto os portoes que nao dependem da escrita nao estiverem todos verdes
if (total.falha) falhou();
mkdirSync(NOVO + '/public', { recursive: true });
writeFileSync(NOVO + '/worker.mjs', workerNovo);
for (const f of publicBase) copyFileSync(BASE + '/public/' + f, NOVO + '/public/' + mapa.get(f));
for (const de of jsTrocados) writeFileSync(NOVO + '/public/' + mapa.get(de), readFileSync(CAND_DIR + '/' + mapa.get(de)));
copyFileSync(BASE + '/wrangler.toml', NOVO + '/wrangler.toml');

const intocados = publicBase.filter((f) => !trocados.includes(f));
const intocadosOk = intocados.every((f) => readFileSync(BASE + '/public/' + f).equals(readFileSync(NOVO + '/public/' + f)));
// Dos quatro renomeados so o logo muda APENAS de nome; os tres js mudam de conteudo e a igualdade deles com a
// candidata e o que b7/b15 provam — exigir aqui copia da base seria exigir que o rename nao tivesse acontecido.
const iguaisAoOriginal = trocados.filter((de) => readFileSync(BASE + '/public/' + de).equals(readFileSync(NOVO + '/public/' + mapa.get(de)))).map((de) => mapa.get(de));
checa('b14_os_doze_intocados_sao_copia_byte_a_byte_e_dos_quatro_renomeados_so_o_logo_mantem_os_bytes', intocadosOk && iguaisAoOriginal.length === 1 && iguaisAoOriginal[0] === LOGO_PARA, { na_base: publicBase.length, intocados: intocados.length, renomeados_iguais_ao_original: iguaisAoOriginal });
const novoCascaNome = NOVA + '-responsive-presentation.js';
const cascaBaseNome = RE + '-responsive-presentation.js';
const cascaGravada = readFileSync(NOVO + '/public/' + novoCascaNome);
const cascaCand = readFileSync(CAND_DIR + '/' + novoCascaNome);
const cascaBase = readFileSync(BASE + '/public/' + cascaBaseNome);
checa('b15_a_casca_escrita_bate_com_a_candidata_e_a_regua_tem_dente', cascaGravada.equals(cascaCand) && !cascaGravada.equals(cascaBase) && cascaGravada.equals(Buffer.concat([cascaCand, Buffer.from(' ')])) === false, { gravada: { md5: md5(cascaGravada), bytes: B(cascaGravada) }, candidata: { md5: md5(cascaCand), bytes: B(cascaCand) }, base: { md5: md5(cascaBase), bytes: B(cascaBase) } });
let jsCompilam = true;
const jsCompilaDetalhe = {};
for (const de of jsTrocados) {
  const para = mapa.get(de);
  try { new Script(readFileSync(NOVO + '/public/' + para, 'utf8'), { filename: para }); jsCompilaDetalhe[para] = true; } catch (e) { jsCompilaDetalhe[para] = String(e.message).slice(0, 160); jsCompilam = false; }
}
checa('b16_os_tres_js_escritos_compilam', jsCompilam === true, jsCompilaDetalhe);
checa('b17_o_manifesto_do_bundle_novo_e_o_da_base_byte_a_byte', readFileSync(NOVO + '/public/manifest.json').equals(readFileSync(BASE + '/public/manifest.json')) && md5(readFileSync(NOVO + '/public/manifest.json')) === ESPERADO.manifestoMd5 && B(readFileSync(NOVO + '/public/manifest.json')) === ESPERADO.manifestoBytes, { gravado: { md5: md5(readFileSync(NOVO + '/public/manifest.json')), bytes: B(readFileSync(NOVO + '/public/manifest.json')) }, esperado: { md5: ESPERADO.manifestoMd5, bytes: ESPERADO.manifestoBytes } });

// ---- 6) as referencias da shell nova: nenhuma antiga, todas as novas resolvem no public novo
// A shell traz scripts inline, por isso o regex de atributos tambem apanha literais de template (valores com
// ${...}): sao construcoes de runtime, nao referencias a ficheiros, e ganham classe nomeada em vez de sumirem.
const refsAttrs = [...candTxt.matchAll(/(?:src|href)="([^"]+)"/g)].map((m) => m[1]);
const temEsquema = (u) => /^[a-z][a-z0-9+.-]*:/i.test(u);
const refsAntigas = refsAttrs.filter((u) => new RegExp('(^|[/"])' + RE + '-').test(u));
const refsDeTemplate = [...new Set(refsAttrs.filter((u) => u.indexOf('${') >= 0))];
const refsLocais = [...new Set(refsAttrs.filter((u) => !temEsquema(u) && u.indexOf('${') < 0).map((u) => u.split('?')[0].split('#')[0]).filter((u) => u !== '' && u !== './'))];
const nomesNovos = new Set([...mapa.values()]);
const naoResolvidas = refsLocais.filter((r) => !nomesNovos.has(r.replace(/^\/+/, '')));
checa('b18_nenhuma_referencia_antiga_na_shell_e_toda_referencia_literal_resolve_no_public_novo', refsAntigas.length === 0 && naoResolvidas.length === 0 && refsLocais.filter((r) => r.replace(/^\/+/, '').indexOf(NOVA + '-') === 0).length >= 6, { refs_antigas: refsAntigas, refs_literais: refsLocais, nao_resolvidas: naoResolvidas, refs_novas: refsLocais.filter((r) => r.indexOf(NOVA + '-') === 0).length, classe_template_fora_da_conta: refsDeTemplate.length, nota: 'os valores com ${...} sao literais de template do javascript inline, nao atributos servidos' });
checa('b19_o_wrangler_toml_e_o_headers_sao_identicos_a_base', readFileSync(NOVO + '/wrangler.toml').equals(readFileSync(BASE + '/wrangler.toml')) && readFileSync(NOVO + '/public/_headers').equals(readFileSync(BASE + '/public/_headers')) && n(readFileSync(NOVO + '/wrangler.toml', 'utf8'), RE + '-conecta') === 1, { wrangler_md5: md5(readFileSync(NOVO + '/wrangler.toml')), headers_md5: md5(readFileSync(NOVO + '/public/_headers')), nota: 'o nome do worker na wrangler.toml e infra (Cloudflare) e fica como esta — uma ocorrencia, medida' });

// ---- 7) os deltas com a sua regua
const prefixoComum = (() => { let i = 0; while (i < eHtml.corpo.length && i < candTxt.length && eHtml.corpo[i] === candTxt[i]) i++; return i; })();
const sufixoComum = (() => { let j = 0; while (j < eHtml.corpo.length - prefixoComum && j < candTxt.length - prefixoComum && eHtml.corpo[eHtml.corpo.length - 1 - j] === candTxt[candTxt.length - 1 - j]) j++; return j; })();
const inserido = candTxt.slice(prefixoComum, candTxt.length - sufixoComum);
const removido = eHtml.corpo.slice(prefixoComum, eHtml.corpo.length - sufixoComum);
const escapados = (s) => [...s].filter((c) => c === '"' || c === '\\' || c === '\n' || c === '\r' || c === '\t').length;
const deltaCruHtml = B(candTxt) - B(eHtml.corpo);
const deltaCruSw = B(sw) - B(eSw.corpo);
const deltaCodHtml = B(JSON.stringify(candTxt)) - B(JSON.stringify(eHtml.corpo));
const deltaCodSw = B(JSON.stringify(sw)) - B(JSON.stringify(eSw.corpo));
const deltaWorker = B(workerNovo) - B(baseTxt);
const escapaHtml = escapados(candTxt) - escapados(eHtml.corpo);
const escapaSw = escapados(sw) - escapados(eSw.corpo);
checa('b20_o_worker_escrito_bate_com_o_desta_corrida_e_cada_delta_tem_a_sua_regua', readFileSync(NOVO + '/worker.mjs').equals(Buffer.from(workerNovo)) && deltaWorker === deltaCodHtml + deltaCodSw && deltaCodHtml - deltaCruHtml === escapaHtml && deltaCodSw - deltaCruSw === escapaSw && deltaCruHtml === CERTIDAO.derivado.index_html.delta_bytes && deltaCruSw === CERTIDAO.derivado.sw.bytes - ESPERADO.swBytes && B(inserido) - B(removido) === deltaCruHtml && sufixoComum > 0 && prefixoComum > 0 && escapados(candTxt + '\\') - escapados(candTxt) === 1, { delta_worker: deltaWorker, delta_cru_html: deltaCruHtml, delta_cod_html: deltaCodHtml, delta_cru_sw: deltaCruSw, delta_cod_sw: deltaCodSw, escapa_a_mais_html: deltaCodHtml - deltaCruHtml, escapa_a_mais_sw: deltaCodSw - deltaCruSw, escapa_html_medido: escapaHtml, escapa_sw_medido: escapaSw, bytes_na_janela_inserida: B(inserido), bytes_na_janela_removida: B(removido), prefixo_comum: prefixoComum, sufixo_comum: sufixoComum, delta_certificado_p229: CERTIDAO.derivado.index_html.delta_bytes, delta_sw_certificado: CERTIDAO.derivado.sw.bytes - ESPERADO.swBytes });
const deltasJs = Object.fromEntries(Object.entries(jsReconstruidos).map(([para, d]) => [para, { delta: d.delta, medido: d.bytes.candidata - d.bytes.base }]));
checa('b21_o_delta_de_cada_js_bate_com_quatro_bytes_por_ocorrencia_das_cinco_fases', Object.values(deltasJs).every((d) => d.delta === d.medido && d.delta > 0), deltasJs);
const listaNova = readdirSync(NOVO + '/public');
const raizNova = readdirSync(NOVO).filter((f) => statSync(NOVO + '/' + f).isFile());
checa('b22_o_directorio_novo_nao_ganhou_nem_perdeu_um_activo_e_o_html_nao_e_activo', listaNova.length === publicBase.length && listaNova.slice().sort().join(' ') === [...nomesNovos].sort().join(' ') && !listaNova.includes('index.html') && raizNova.slice().sort().join(' ') === 'worker.mjs wrangler.toml', { na_base: publicBase.length, no_novo: listaNova.length, index_como_activo: listaNova.includes('index.html'), raiz_do_directorio: raizNova, dente: readdirSync(CAND_DIR).includes('index.html') });

// ---- 8) as reguas do esperado e o seu relido
const reguas = {
  workerMd5: md5(workerNovo), workerBytes: B(workerNovo),
  swMd5: md5(sw), swBytes: B(sw), cacheLabel: NOVA_ETIQUETA,
  htmlMd5: md5(candTxt), htmlBytes: B(candTxt),
  cascaMd5: md5(readFileSync(NOVO + '/public/' + novoCascaNome)), cascaBytes: B(readFileSync(NOVO + '/public/' + novoCascaNome)),
  baseWorkerMd5: ESPERADO.workerMd5, baseHtmlMd5: ESPERADO.htmlMd5, baseSwMd5: ESPERADO.swMd5, baseCacheLabel: ESPERADO.cacheLabel, baseCascaMd5: ESPERADO.cascaMd5, baseCascaBytes: ESPERADO.cascaBytes,
  headersMd5: md5(readFileSync(NOVO + '/public/_headers')),
  manifestoMd5: md5(readFileSync(NOVO + '/public/manifest.json')), manifestoBytes: B(readFileSync(NOVO + '/public/manifest.json')),
  deltaWorkerBytes_codificado: deltaWorker, deltaHtmlBytes_cru: deltaCruHtml, deltaSwBytes_cru: deltaCruSw, deltaCascaBytes_cru: B(readFileSync(NOVO + '/public/' + novoCascaNome)) - ESPERADO.cascaBytes,
  activos_na_base: publicBase.length, activos_trocados: trocados.map((de) => mapa.get(de)),
  mapa_de_activos: Object.fromEntries(mapa),
  ar_no_momento: { registo: REGISTO_AR_ABS.replace(DIR + '/', ''), url: AR.url, versao: AR.versao_no_ar, shell_md5: AR.shell.md5, shell_bytes: AR.shell.bytes, versao_do_p206: AR.veredito || null },
  origemReguas: [ESP, CERT, REGISTO_AR_ABS, CAND_HTML, CAND_SW],
};
if (total.falha) {
  const NAO_CERT = NOVO + '/esperado-v147.json.NAO_CERTIFICADO';
  if (existsSync(NAO_CERT)) throw new Error('ABORTA: ' + NAO_CERT + ' existe — a corrida anterior morreu depois de escrever o bundle; remova o directorio ou use outro nome, nunca escreva por cima');
  writeFileSync(NAO_CERT, JSON.stringify({ ...reguas, portoes: total.ok, portoesDetalhados: portoes, veredito: 'NAO_CERTIFICADO ' + total.ok + '/' + total.falha }, null, 2) + '\n');
  falhou();
}
writeFileSync(NOVO + '/esperado-v147.json', JSON.stringify({ ...reguas, portoes: total.ok, portoesDetalhados: portoes }, null, 2) + '\n');
const relido = JSON.parse(readFileSync(NOVO + '/esperado-v147.json', 'utf8'));
checa('b23_o_esperado_re_lido_bate_com_as_reguas', Object.keys(reguas).every((k) => JSON.stringify(relido[k]) === JSON.stringify(reguas[k])), { campos: Object.keys(reguas).length, divergentes: Object.keys(reguas).filter((k) => JSON.stringify(relido[k]) !== JSON.stringify(reguas[k])) });
if (total.falha) { unlinkSync(NOVO + '/esperado-v147.json'); falhou(); }
const out = {
  veredito: 'P230_BUNDLE_V147_OK ' + total.ok + '/' + total.falha, em: new Date().toISOString(), sufixo: SUF,
  programa: 'scripts/p230-gera-bundle-v147.mjs', emissor_bytes: B(PECA_TXT), emissor_md5: md5(PECA_TXT),
  publicado: false,
  base: 'worker-deploy-v146-cracha-uniesco (esperado-v146.json)',
  candidata: CAND_DIR.replace(DIR + '/', '') + ' (certidao-v147.json, P229_V147_DERIVADA ' + CERTIDAO.portoes + ')',
  registo_do_ar_lido: REGISTO_AR_ABS.replace(DIR + '/', ''),
  estado_do_directorio_antes_da_corrida: { existia: EXISTIA_ANTES, estava_completo: COMPLETO_ANTES },
  o_que_muda_no_ar: 'o embed HTML, os tres js e o nome do logo em public/, e o embed SW (nove tokens da marca, um deles a etiqueta ' + ETIQUETA_BASE + ' para ' + NOVA_ETIQUETA + ')',
  o_que_NAO_muda: 'manifest.json, _headers, os tres icones uniesco-*, os dois pdf, os dois png de horario, lia-avatar, a CSP embutida (duas ancoras de infra), o esqueleto do worker e wrangler.toml — byte a byte com a base v146',
  o_que_NAO_faz: 'nenhum deploy, nenhuma publicacao, nenhuma escrita no banco, nenhum DDL, nenhum mint, nenhuma rotacao',
  o_que_NAO_prova: 'que o ar fique certo depois do deploy — isso e do pos-deploy; nem que a shell renomeada se le bem no browser — isso e da prova local do p231',
  reguas, portoes, total,
};
writeFileSync(EV, JSON.stringify(out, null, 2) + '\n');
console.log(out.veredito + ' — worker=' + reguas.workerMd5.slice(0, 12) + ' (' + reguas.workerBytes + ' B, delta ' + reguas.deltaWorkerBytes_codificado + ') — html=' + reguas.htmlMd5.slice(0, 12) + ' (' + reguas.htmlBytes + ' B, delta ' + reguas.deltaHtmlBytes_cru + ') — sw=' + reguas.swMd5.slice(0, 12) + ' (' + reguas.swBytes + ' B, delta ' + reguas.deltaSwBytes_cru + ') — etiqueta=' + reguas.cacheLabel + ' — casca=' + reguas.cascaMd5.slice(0, 12) + ' (' + reguas.cascaBytes + ' B, delta ' + reguas.deltaCascaBytes_cru + ') — activos ' + reguas.activos_na_base + ' trocados=' + JSON.stringify(reguas.activos_trocados) + ' — ar_no_momento=' + reguas.ar_no_momento.versao + ' — publicado=false');
process.exit(0);
