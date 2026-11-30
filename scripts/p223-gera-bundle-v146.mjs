#!/usr/bin/env node
// P223 - BUNDLE DO WORKER PARA A v146 DO CRACHA (29/11).
//
// A base e worker-deploy-v145-uniesco, certificada pelo seu esperado-v145.json, e o ar e a shell que o
// registo do p206 (argumento obrigatorio) mediu por HTTP nesta corrida. A candidata e a saida do p218:
// bfr-candidata-v146-cracha-uniesco/index.html e bfr-candidata-v146-cracha-uniesco/bfr-responsive-presentation.js,
// ambos com as pegadas na certidao portoes-v146-candidata.json.
//
// O que muda no ar sao TRES coisas, cada uma com a sua regua: o embed HTML, o activo da casca e a etiqueta
// do cache do service worker (v145 para v146, para que um cliente instalado volte a buscar).
//
// O que esta peca NAO copia e o manifest.json da directora da candidata: ele tem 633 B e o ar tem 626 B, e a
// diferenca medida no portao b18 desta corrida mostra que o da candidata nao tem description, id nem
// display_override e poe os icones em caminho absoluto. Reescreve-lo a partir do HTML era o defeito que o
// cabecalho do p205 ja nomeava, e aqui passa a portao: o manifesto do bundle novo e byte a byte o da base.
//
// Regras: 0 deploy, 0 publicacao, 0 DDL, 0 escrita no banco, 0 mint. Escrita unica em
// worker-deploy-v146-cracha-uniesco/ e evidence/. Os dois registos de origem sao argumentos: um caminho
// lembrado nao e medido.
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync, copyFileSync, unlinkSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { Script } from 'node:vm';
import { fileURLToPath } from 'node:url';

const DIR = 'C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta';
const BASE = DIR + '/worker-deploy-v145-uniesco';
const NOVO = DIR + '/worker-deploy-v146-cracha-uniesco';
const CAND_DIR = DIR + '/bfr-candidata-v146-cracha-uniesco';
const CAND_HTML = CAND_DIR + '/index.html';
const CAND_CASCA = CAND_DIR + '/bfr-responsive-presentation.js';
const CERT = CAND_DIR + '/portoes-v146-candidata.json';
const ESP = BASE + '/esperado-v145.json';
const ASSET_CASCA = 'bfr-responsive-presentation.js';
const NOVA_ETIQUETA = 'bfr-conecta-v146';
const ETIQUETA_BASE = 'bfr-conecta-v145';

const REGISTO_AR = String(process.argv[2] || '').trim();
if (!REGISTO_AR) throw new Error('ABORTA: falta o caminho do registo do p206 (o ar medido) - esta peca prova que o ar ainda e a v145 lendo-o do disco, nunca da memoria');
const SUF = String(process.env.P223_SUF || '').trim();
if (!/^[a-z0-9]{2,12}$/.test(SUF)) throw new Error('ABORTA: P223_SUF em falta ou com forma inesperada - o sufixo e assinado por quem corre a peca');
const abs = (p) => (p.startsWith('/') ? p : DIR + '/' + p);
const REGISTO_AR_ABS = abs(REGISTO_AR);
if (!existsSync(REGISTO_AR_ABS)) throw new Error('ABORTA: o registo do p206 nao existe em ' + REGISTO_AR_ABS);
const EV = DIR + '/evidence/p223-gera-bundle-v146-' + SUF + '.json';
if (existsSync(EV)) throw new Error('ABORTA: ' + EV + ' existe - use outro sufixo, nunca por cima');
for (const f of [BASE + '/worker.mjs', BASE + '/public', BASE + '/public/' + ASSET_CASCA, CAND_HTML, CAND_CASCA, CERT, ESP]) {
  if (!existsSync(f)) throw new Error('ABORTA: falta em disco ' + f.replace(DIR + '/', ''));
}
// Um bundle COMPLETO nunca e escrito por cima; um directorio PARCIAL de uma corrida que rebentou a meio e a
// unica coisa que deixa a corrida seguinte acontecer. As duas pontas estao no portao b1.
const COMPLETO_ANTES = existsSync(NOVO + '/esperado-v146.json');
const EXISTIA_ANTES = existsSync(NOVO);
if (COMPLETO_ANTES) throw new Error('ABORTA: ' + NOVO + '/esperado-v146.json existe - este bundle ja foi certificado por uma corrida e esta peca nunca o reescreve');

const md5 = (b) => createHash('md5').update(Buffer.isBuffer(b) ? b : Buffer.from(String(b))).digest('hex');
const B = (s) => Buffer.byteLength(s);
const n = (t, x) => String(t).split(x).length - 1;
// A pegada do emissor e lida do disco no instante da corrida: um registo sem ela nao e comparavel pelo p170.
const PECA = fileURLToPath(import.meta.url);
const PECA_TXT = readFileSync(PECA, 'utf8');
const AR = JSON.parse(readFileSync(REGISTO_AR_ABS, 'utf8'));
const ESPERADO = JSON.parse(readFileSync(ESP, 'utf8'));
const CERTIDAO = JSON.parse(readFileSync(CERT, 'utf8'));

const portoes = {};
const total = { ok: 0, falha: 0 };
const checa = (nome, passou, detalhe) => { portoes[nome] = { passou: passou === true, detalhe }; total[passou === true ? 'ok' : 'falha'] += 1; return passou === true; };
const falhou = () => {
  const RED = DIR + '/evidence/p223-gera-bundle-v146-' + SUF + '-VERMELHO.json';
  if (existsSync(RED)) throw new Error('ABORTA: ' + RED + ' existe - use outro sufixo, nunca por cima');
  writeFileSync(RED, JSON.stringify({ veredito: 'P223_BUNDLE_V146_VERMELHO ' + total.ok + '/' + total.falha, vermelhos: Object.entries(portoes).filter(([, v]) => !v.passou).map(([k]) => k), portoes, emissor_bytes: B(PECA_TXT), emissor_md5: md5(PECA_TXT) }, null, 2) + '\n');
  console.error('VERMELHO ' + total.ok + '/' + total.falha + ' - ' + Object.entries(portoes).filter(([, v]) => !v.passou).map(([k]) => k).join(', '));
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

// ---- 1) as tres fontes da corrida resolvidas em disco, uma a uma
const baseTxt = readFileSync(BASE + '/worker.mjs', 'utf8');
const eHtml = extrai(baseTxt, 'const HTML = ');
const eSw = extrai(baseTxt, 'const SW = ');
const eCsp = extrai(baseTxt, 'const CSP = ');
if (!eHtml || !eSw || !eCsp) throw new Error('ABORTA: os tres embeds nao sao extraiveis da base - a peca morre antes de escrever seja o que for');

checa('b1_o_esperado_da_base_declara_as_reguas_que_a_peca_usa', ['workerMd5', 'workerBytes', 'htmlMd5', 'htmlBytes', 'swMd5', 'cacheLabel', 'manifestoMd5', 'manifestoBytes'].every((k) => ESPERADO[k] !== undefined), { chaves_usadas: 'workerMd5,workerBytes,htmlMd5,htmlBytes,swMd5,cacheLabel,manifestoMd5,manifestoBytes', ausentes: ['workerMd5', 'workerBytes', 'htmlMd5', 'htmlBytes', 'swMd5', 'cacheLabel', 'manifestoMd5', 'manifestoBytes'].filter((k) => ESPERADO[k] === undefined) });
checa('b2_a_base_e_o_worker_que_o_esperado_v145_certificou', md5(baseTxt) === ESPERADO.workerMd5 && B(baseTxt) === ESPERADO.workerBytes, { lido: { md5: md5(baseTxt), bytes: B(baseTxt) }, esperado: { md5: ESPERADO.workerMd5, bytes: ESPERADO.workerBytes } });
checa('b3_o_embed_html_da_base_e_a_shell_que_o_ar_devolve_hoje', md5(eHtml.corpo) === ESPERADO.htmlMd5 && md5(eHtml.corpo) === AR.shell.md5 && B(eHtml.corpo) === AR.shell.bytes, { embed: { md5: md5(eHtml.corpo), bytes: B(eHtml.corpo) }, ar_do_p206: { md5: AR.shell.md5, bytes: AR.shell.bytes }, esperado: { md5: ESPERADO.htmlMd5, bytes: ESPERADO.htmlBytes } });
checa('b4_a_certidao_e_do_p218_e_verde', CERTIDAO.programa === 'scripts/p218-deriva-v146-cracha.mjs' && String(CERTIDAO.veredito).indexOf('P218_V146_DERIVADA') === 0 && String(CERTIDAO.veredito).indexOf('VERMELHO') === -1 && CERTIDAO.portoes.falhas === 0, { programa: CERTIDAO.programa, veredito: CERTIDAO.veredito, falhas: CERTIDAO.portoes.falhas, regua_de_dente: 'uma certidao que nomeasse um vermelho no veredito chumaria nas duas clausuras de texto' });
checa('b5_a_base_declarada_pelo_p218_e_o_que_esta_em_disco', md5(readFileSync(CAND_HTML, 'utf8')) === CERTIDAO.derivado.html.md5 && B(readFileSync(CAND_HTML)) === CERTIDAO.derivado.html.bytes && CERTIDAO.base.md5 === ESPERADO.htmlMd5 && CERTIDAO.base.bytes === AR.shell.bytes, { candidata: { md5: md5(readFileSync(CAND_HTML, 'utf8')), bytes: B(readFileSync(CAND_HTML)) }, certidao_derivado: CERTIDAO.derivado.html, certidao_base: CERTIDAO.base, esperado_ar: { md5: ESPERADO.htmlMd5, bytes: AR.shell.bytes } });
checa('b6_a_casca_base_do_p218_e_a_que_o_directorio_da_base_tem', md5(readFileSync(BASE + '/public/' + ASSET_CASCA, 'utf8')) === CERTIDAO.casca_base.md5 && B(readFileSync(BASE + '/public/' + ASSET_CASCA)) === CERTIDAO.casca_base.bytes && CERTIDAO.casca_base.ficheiro === BASE + '/public/' + ASSET_CASCA, { lida: { md5: md5(readFileSync(BASE + '/public/' + ASSET_CASCA, 'utf8')), bytes: B(readFileSync(BASE + '/public/' + ASSET_CASCA)) }, certidao: CERTIDAO.casca_base });
checa('b7_a_casca_candidata_bate_com_a_certidao', md5(readFileSync(CAND_CASCA, 'utf8')) === CERTIDAO.derivado.casca.md5 && B(readFileSync(CAND_CASCA)) === CERTIDAO.derivado.casca.bytes, { lida: { md5: md5(readFileSync(CAND_CASCA, 'utf8')), bytes: B(readFileSync(CAND_CASCA)) }, certidao: CERTIDAO.derivado.casca });
checa('b8_a_etiqueta_do_sw_da_base_e_v145_uma_vez_e_nao_contem_v146', n(eSw.corpo, "'" + ETIQUETA_BASE + "'") === 1 && n(eSw.corpo, "'" + NOVA_ETIQUETA + "'") === 0 && ESPERADO.cacheLabel === ETIQUETA_BASE, { v145: n(eSw.corpo, "'" + ETIQUETA_BASE + "'"), v146: n(eSw.corpo, "'" + NOVA_ETIQUETA + "'"), etiqueta_do_esperado: ESPERADO.cacheLabel });

// ---- 2) a unica cirurgia do SW: a etiqueta, com contagem e com dente
const sw = eSw.corpo.split("'" + ETIQUETA_BASE + "'").join("'" + NOVA_ETIQUETA + "'");
checa('b9_o_sw_novo_differe_da_base_so_na_etiqueta_e_a_regua_tem_dente', sw !== eSw.corpo && B(sw) === B(eSw.corpo) && n(sw, "'" + NOVA_ETIQUETA + "'") === 1 && n(sw, "'" + ETIQUETA_BASE + "'") === 0 && md5(sw.slice(0, sw.indexOf(NOVA_ETIQUETA))) === md5(eSw.corpo.slice(0, eSw.corpo.indexOf(ETIQUETA_BASE))) && md5(sw + '/*X*/') !== md5(eSw.corpo + '/*X*/'), { bytes_sw_base: B(eSw.corpo), bytes_sw_novo: B(sw), ocorrencias_novas: n(sw, "'" + NOVA_ETIQUETA + "'"), ocorrencias_velhas: n(sw, "'" + ETIQUETA_BASE + "'") });
let swCompila = true;
try { new Script(sw); } catch (e) { swCompila = false; }
checa('b10_o_sw_novo_compila', swCompila === true, { bytes: B(sw), compila: swCompila });

// ---- 3) o worker novo: um unico rebuild por spans, so o HTML muda de corpo
const candTxt = readFileSync(CAND_HTML, 'utf8');
const spansBase = [{ nome: 'CSP', span: eCsp }, { nome: 'SW', span: eSw }, { nome: 'HTML', span: eHtml }].sort((a, b) => a.span.ini - b.span.ini);
const novos = { CSP: eCsp.corpo, SW: sw, HTML: candTxt };
let workerNovo = '', cursor = 0;
for (const sp of spansBase) { workerNovo += baseTxt.slice(cursor, sp.span.ini) + JSON.stringify(novos[sp.nome]); cursor = sp.span.fim; }
workerNovo += baseTxt.slice(cursor);
const reHtml = extrai(workerNovo, 'const HTML = ');
const reSw = extrai(workerNovo, 'const SW = ');
const reCsp = extrai(workerNovo, 'const CSP = ');
checa('b11_os_embeds_reextraidos_batem_com_a_candidata_e_com_o_sw_novo', !!reHtml && !!reSw && !!reCsp && md5(reHtml.corpo) === md5(candTxt) && B(reHtml.corpo) === B(candTxt) && reSw.corpo === sw && reCsp.corpo === eCsp.corpo, { html: reHtml ? md5(reHtml.corpo) : null, sw_igual: !!reSw && reSw.corpo === sw, csp_igual: !!reCsp && reCsp.corpo === eCsp.corpo });
const esqueleto = (src, spans) => { const ord = spans.slice().sort((a, b) => a.ini - b.ini); let s = '', i = 0; for (const sp of ord) { s += src.slice(i, sp.ini) + '@@' + sp.nome + '@@'; i = sp.fim; } return s + src.slice(i); };
const spBase = [{ nome: 'HTML', ini: eHtml.ini, fim: eHtml.fim }, { nome: 'SW', ini: eSw.ini, fim: eSw.fim }, { nome: 'CSP', ini: eCsp.ini, fim: eCsp.fim }];
const spNovo = [{ nome: 'HTML', ini: reHtml.ini, fim: reHtml.fim }, { nome: 'SW', ini: reSw.ini, fim: reSw.fim }, { nome: 'CSP', ini: reCsp.ini, fim: reCsp.fim }];
const antes = md5(esqueleto(baseTxt, spBase));
checa('b12_fora_dos_tres_embeds_o_worker_e_byte_a_byte_e_a_regua_tem_dente', md5(esqueleto(workerNovo, spNovo)) === antes && md5(esqueleto(workerNovo + ' /*X*/', spNovo)) !== antes, { antes, depois: md5(esqueleto(workerNovo, spNovo)) });
writeFileSync(DIR + '/p223-worker-check.tmp.mjs', workerNovo);
const chk = spawnSync(process.execPath, ['--check', DIR + '/p223-worker-check.tmp.mjs'], { encoding: 'utf8' });
unlinkSync(DIR + '/p223-worker-check.tmp.mjs');
checa('b13_o_worker_novo_compila', chk.status === 0, { status: chk.status, erro: chk.status === 0 ? null : String(chk.stderr || '').trim().slice(0, 240) });

// ---- 4) nada escrito enquanto os portoes que nao dependem da escrita nao estiverem todos verdes
if (total.falha) falhou();
mkdirSync(NOVO + '/public', { recursive: true });
writeFileSync(NOVO + '/worker.mjs', workerNovo);
const ficheirosPublic = readdirSync(BASE + '/public');
for (const f of ficheirosPublic) copyFileSync(BASE + '/public/' + f, NOVO + '/public/' + f);
writeFileSync(NOVO + '/public/' + ASSET_CASCA, readFileSync(CAND_CASCA));
for (const f of readdirSync(BASE).filter((x) => x !== 'public' && x !== 'worker.mjs' && statSync(BASE + '/' + x).isFile())) copyFileSync(BASE + '/' + f, NOVO + '/' + f);

const iguais = ficheirosPublic.filter((f) => f !== ASSET_CASCA && readFileSync(BASE + '/public/' + f).equals(readFileSync(NOVO + '/public/' + f)));
checa('b14_todos_os_assets_menos_a_casca_sao_copia_byte_a_byte_da_base', iguais.length === ficheirosPublic.length - 1, { na_base: ficheirosPublic.length, copiados_iguais: iguais.length, trocados: ficheirosPublic.filter((f) => !iguais.includes(f)) });
checa('b15_a_casca_escrita_bate_com_a_candidata_e_a_regua_tem_dente', readFileSync(NOVO + '/public/' + ASSET_CASCA).equals(Buffer.from(readFileSync(CAND_CASCA))) && !readFileSync(NOVO + '/public/' + ASSET_CASCA).equals(Buffer.from(readFileSync(BASE + '/public/' + ASSET_CASCA))) && readFileSync(NOVO + '/public/' + ASSET_CASCA).equals(Buffer.from(readFileSync(CAND_CASCA) + ' ')) === false, { gravada: { md5: md5(readFileSync(NOVO + '/public/' + ASSET_CASCA)), bytes: B(readFileSync(NOVO + '/public/' + ASSET_CASCA)) }, candidata: { md5: md5(readFileSync(CAND_CASCA)), bytes: B(readFileSync(CAND_CASCA)) } });
let cascaCompila = true;
try { new Script(readFileSync(NOVO + '/public/' + ASSET_CASCA, 'utf8')); } catch (e) { cascaCompila = false; }
checa('b16_a_casca_escrita_compila', cascaCompila === true, { bytes: B(readFileSync(NOVO + '/public/' + ASSET_CASCA)), compila: cascaCompila });
checa('b17_o_manifesto_do_bundle_novo_e_o_da_base_byte_a_byte', readFileSync(NOVO + '/public/manifest.json').equals(readFileSync(BASE + '/public/manifest.json')) && md5(readFileSync(NOVO + '/public/manifest.json')) === ESPERADO.manifestoMd5 && B(readFileSync(NOVO + '/public/manifest.json')) === ESPERADO.manifestoBytes, { gravado: { md5: md5(readFileSync(NOVO + '/public/manifest.json')), bytes: B(readFileSync(NOVO + '/public/manifest.json')) }, esperado: { md5: ESPERADO.manifestoMd5, bytes: ESPERADO.manifestoBytes } });
const MAN = JSON.parse(readFileSync(NOVO + '/public/manifest.json', 'utf8'));
const MAN_CAND = JSON.parse(readFileSync(CAND_DIR + '/manifest.json', 'utf8'));
const campos_ar = ['description', 'id', 'display_override'];
checa('b18_o_manifesto_da_candidata_nao_ia_ser_o_servido_e_isto_medido_nos_dois_lados', campos_ar.every((k) => MAN[k] !== undefined && MAN_CAND[k] === undefined) && B(readFileSync(CAND_DIR + '/manifest.json')) !== ESPERADO.manifestoBytes, { no_bundle: campos_ar.map((k) => k + '=' + JSON.stringify(MAN[k]).slice(0, 46)), na_candidata: campos_ar.map((k) => k + '=' + (MAN_CAND[k] === undefined ? 'ausente' : 'presente')), bytes_bundle: ESPERADO.manifestoBytes, bytes_candidata: B(readFileSync(CAND_DIR + '/manifest.json')) });
checa('b19_o_wrangler_toml_e_o_headers_sao_identicos_a_base', readFileSync(NOVO + '/wrangler.toml').equals(readFileSync(BASE + '/wrangler.toml')) && readFileSync(NOVO + '/public/_headers').equals(readFileSync(BASE + '/public/_headers')), { wrangler_md5: md5(readFileSync(NOVO + '/wrangler.toml')), headers_md5: md5(readFileSync(NOVO + '/public/_headers')) });

// ---- 5) os deltas com a sua regua, e nenhuma credencial no que sobe
const prefixoComum = (() => { let i = 0; while (i < eHtml.corpo.length && i < candTxt.length && eHtml.corpo[i] === candTxt[i]) i++; return i; })();
const sufixoComum = (() => { let j = 0; while (j < eHtml.corpo.length - prefixoComum && j < candTxt.length - prefixoComum && eHtml.corpo[eHtml.corpo.length - 1 - j] === candTxt[candTxt.length - 1 - j]) j++; return j; })();
const inserido = candTxt.slice(prefixoComum, candTxt.length - sufixoComum);
const removido = eHtml.corpo.slice(prefixoComum, eHtml.corpo.length - sufixoComum);
const escapados = (s) => [...s].filter((c) => c === '"' || c === '\\' || c === '\n' || c === '\r' || c === '\t').length;
const deltaCru = B(candTxt) - B(eHtml.corpo);
const deltaCodificado = B(JSON.stringify(candTxt)) - B(JSON.stringify(eHtml.corpo));
// A regua do p205 (delta_codificado = delta_cru + escapados(no texto inserido)) so vale para UMA insercao
// continua. Aqui a candidata mexe a shell em muitos pontos, e a janela prefixo/sufixo engole o que e igual
// entre dois deles: a identidade que vale nos dois casos e por contagem global dos caracteres que o JSON
// dobra, e e ela que o portao cobre. A janela fica registada como medida, nao como igualdade.
checa('b20_o_worker_escrito_bate_com_o_desta_corrida_e_cada_delta_tem_a_sua_regua', readFileSync(NOVO + '/worker.mjs').equals(Buffer.from(workerNovo)) && B(workerNovo) - B(baseTxt) === deltaCodificado && deltaCru === CERTIDAO.derivado.html.delta_bytes && deltaCodificado - deltaCru === escapados(candTxt) - escapados(eHtml.corpo) && B(inserido) - B(removido) === deltaCru && sufixoComum > 0 && prefixoComum > 0 && escapados(candTxt + '\\') - escapados(candTxt) === 1, { delta_cru: deltaCru, delta_codificado: deltaCodificado, escapa_a_mais: deltaCodificado - deltaCru, escapados_na_candidata: escapados(candTxt), escapados_na_base: escapados(eHtml.corpo), bytes_na_janela_inserida: B(inserido), bytes_na_janela_removida: B(removido), prefixo_comum: prefixoComum, sufixo_comum: sufixoComum, delta_certificado_p218: CERTIDAO.derivado.html.delta_bytes, gravado_em_worker: B(readFileSync(NOVO + '/worker.mjs')) - B(baseTxt) });
const deltaCasca = B(readFileSync(CAND_CASCA)) - B(readFileSync(BASE + '/public/' + ASSET_CASCA));
checa('b21_o_delta_da_casca_bate_com_a_certidao', deltaCasca === CERTIDAO.derivado.casca.delta_bytes && deltaCasca !== 0, { delta: deltaCasca, certidao: CERTIDAO.derivado.casca.delta_bytes });
// A varredura de credencial do delta pertence ao preflight (e o p207 ja a tem, com o seu positivo); o que
// este portao prova e que o HTML da candidata nao virou activo: a lista de public/ do bundle novo e a mesma
// da base, sem index.html dentro, porque o shell sobe como embed e um segundo ficheiro servido daria duas
// fontes para a mesma pagina.
const listaNova = readdirSync(NOVO + '/public');
checa('b22_o_directorio_novo_nao_ganhou_nem_perdeu_um_activo_e_o_html_nao_e_activo', listaNova.length === ficheirosPublic.length && listaNova.slice().sort().join(' ') === ficheirosPublic.slice().sort().join(' ') && !listaNova.includes('index.html') && readdirSync(NOVO).includes('index.html') === false, { na_base: ficheirosPublic.length, no_novo: listaNova.length, index_como_activo: listaNova.includes('index.html'), index_na_raiz_do_directorio: readdirSync(NOVO).includes('index.html'), dente: readdirSync(CAND_DIR).includes('index.html') });

// ---- 6) as reguas do esperado e o seu relido
const reguas = {
  workerMd5: md5(workerNovo), workerBytes: B(workerNovo),
  swMd5: md5(sw), swBytes: B(sw), cacheLabel: NOVA_ETIQUETA,
  htmlMd5: md5(candTxt), htmlBytes: B(candTxt),
  cascaMd5: md5(readFileSync(NOVO + '/public/' + ASSET_CASCA)), cascaBytes: B(readFileSync(NOVO + '/public/' + ASSET_CASCA)),
  baseWorkerMd5: ESPERADO.workerMd5, baseHtmlMd5: ESPERADO.htmlMd5, baseSwMd5: ESPERADO.swMd5, baseCacheLabel: ESPERADO.cacheLabel, baseCascaMd5: CERTIDAO.casca_base.md5, baseCascaBytes: CERTIDAO.casca_base.bytes,
  headersMd5: md5(readFileSync(NOVO + '/public/_headers')),
  manifestoMd5: md5(readFileSync(NOVO + '/public/manifest.json')), manifestoBytes: B(readFileSync(NOVO + '/public/manifest.json')),
  deltaWorkerBytes_codificado: B(workerNovo) - B(baseTxt), deltaHtmlBytes_cru: deltaCru, deltaCascaBytes_cru: deltaCasca,
  activos_na_base: ficheirosPublic.length, activos_trocados: ficheirosPublic.filter((f) => !iguais.includes(f)),
  ar_no_momento: { registo: REGISTO_AR_ABS.replace(DIR + '/', ''), url: AR.url, versao: AR.versao_no_ar, shell_md5: AR.shell.md5, shell_bytes: AR.shell.bytes, veredito_do_registo: AR.veredito || null },
  origemReguas: [ESP, CERT, REGISTO_AR_ABS, CAND_HTML, CAND_CASCA],
};
if (total.falha) {
  const NAO_CERT = NOVO + '/esperado-v146.json.NAO_CERTIFICADO';
  if (existsSync(NAO_CERT)) throw new Error('ABORTA: ' + NAO_CERT + ' existe - a corrida anterior morreu depois de escrever o bundle; remova o directorio ou use outro nome, nunca escreva por cima');
  writeFileSync(NAO_CERT, JSON.stringify({ ...reguas, portoes: total.ok, portoesDetalhados: portoes, veredito: 'NAO_CERTIFICADO ' + total.ok + '/' + total.falha }, null, 2) + '\n');
  falhou();
}
writeFileSync(NOVO + '/esperado-v146.json', JSON.stringify({ ...reguas, portoes: total.ok, portoesDetalhados: portoes }, null, 2) + '\n');
const relido = JSON.parse(readFileSync(NOVO + '/esperado-v146.json', 'utf8'));
checa('b23_o_esperado_re_lido_bate_com_as_reguas', Object.keys(reguas).every((k) => JSON.stringify(relido[k]) === JSON.stringify(reguas[k])), { campos: Object.keys(reguas).length, divergentes: Object.keys(reguas).filter((k) => JSON.stringify(relido[k]) !== JSON.stringify(reguas[k])) });
if (total.falha) { unlinkSync(NOVO + '/esperado-v146.json'); falhou(); }
const out = {
  veredito: 'P223_BUNDLE_V146_OK ' + total.ok + '/' + total.falha, em: new Date().toISOString(), sufixo: SUF,
  programa: 'scripts/p223-gera-bundle-v146.mjs', emissor_bytes: B(PECA_TXT), emissor_md5: md5(PECA_TXT),
  publicado: false,
  base: 'worker-deploy-v145-uniesco (esperado-v145.json)', candidata: 'bfr-candidata-v146-cracha-uniesco (portoes-v146-candidata.json, P218_V146_DERIVADA 26/0)',
  registo_do_ar_lido: REGISTO_AR_ABS.replace(DIR + '/', ''),
  estado_do_directorio_antes_da_corrida: { existia: EXISTIA_ANTES, estava_completo: COMPLETO_ANTES },
  o_que_muda_no_ar: 'o embed HTML, o activo ' + ASSET_CASCA + ' e a etiqueta do cache do service worker (' + ETIQUETA_BASE + ' para ' + NOVA_ETIQUETA + ')',
  o_que_NAO_muda: 'manifest.json, os tres icones, os dois pdf, os dois png de horario, os dois js de teacher, lia-avatar, _headers, wrangler.toml - tudo byte a byte com a base v145',
  o_que_NAO_faz: 'nenhum deploy, nenhuma publicacao, nenhuma escrita no banco, nenhum DDL, nenhum mint, nenhuma rotagao',
  o_que_NAO_prova: 'que o ar fique certo depois do deploy - isso e do pos-deploy; nem que o cracha se le bem no browser servido - isso e da re-corrida do p220 contra o URL do ar',
  reguas, portoes, total,
};
writeFileSync(EV, JSON.stringify(out, null, 2) + '\n');
console.log(out.veredito + ' - worker=' + reguas.workerMd5.slice(0, 12) + ' (' + reguas.workerBytes + ' B, delta ' + reguas.deltaWorkerBytes_codificado + ') - html=' + reguas.htmlMd5.slice(0, 12) + ' (' + reguas.htmlBytes + ' B, delta ' + reguas.deltaHtmlBytes_cru + ') - casca=' + reguas.cascaMd5.slice(0, 12) + ' (' + reguas.cascaBytes + ' B, delta ' + reguas.deltaCascaBytes_cru + ') - etiqueta=' + reguas.cacheLabel + ' - manifesto intocado (' + reguas.manifestoBytes + ' B) - activos ' + reguas.activos_na_base + ' trocados=' + JSON.stringify(reguas.activos_trocados) + ' - ar_no_momento=' + reguas.ar_no_momento.versao + ' - publicado=false');
process.exit(0);
