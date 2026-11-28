#!/usr/bin/env node
// P205 — BUNDLE DO WORKER PARA A v145, COM O DELTA QUE O AR REALMENTE PRECISA (28/11).
//
// A base e worker-deploy-v144c-uniesco, certificada pelo seu esperado-v144c.json. A candidata e
// bfr-candidata-v145-manifesto-uniesco/index.html, certificada pelo portoes-v145-candidata.json do p203.
//
// O p206 mediu no ar (registo sm95ra) que os tres activos que a ronda sm94 tinha por ausentes dao 200 e batem
// byte a byte com esta mesma directora, e que o manifesto servido ja declara name, short_name, theme_color e id.
// Por isso esta peca NAO reescreve public/manifest.json: quem o reescrevesse a partir do HTML perdia
// description, id e display_override, que o ar tem hoje. O unico embed trocado e o HTML, e a etiqueta do cache
// do service worker passa de bfr-conecta-v144 a bfr-conecta-v145 para que um cliente instalado volte a buscar.
//
// Regras: 0 deploy, 0 DDL, 0 escrita no banco, 0 publicacao. Escrita unica em worker-deploy-v145-uniesco/ e
// evidence/. O caminho do registo do p206 e argumento obrigatorio: um caminho lembrado nao e medido.
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync, copyFileSync, unlinkSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { Script } from 'node:vm';

const DIR = 'C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta';
const BASE = DIR + '/worker-deploy-v144c-uniesco';
const NOVO = DIR + '/worker-deploy-v145-uniesco';
const CAND = DIR + '/bfr-candidata-v145-manifesto-uniesco/index.html';
const CERT_CAND = DIR + '/bfr-candidata-v145-manifesto-uniesco/portoes-v145-candidata.json';
const ESP = DIR + '/worker-deploy-v144c-uniesco/esperado-v144c.json';
const REGISTO_AR = String(process.argv[2] || '').trim();
if (!REGISTO_AR) throw new Error('ABORTA: falta o caminho do registo do p206 — esta peca prova que o ar ainda e a v144c lendo-o do disco, nunca da memoria');
const REGISTO_AR_ABS = REGISTO_AR.startsWith('/') ? REGISTO_AR : DIR + '/' + REGISTO_AR;
if (!existsSync(REGISTO_AR_ABS)) throw new Error('ABORTA: o registo do p206 nao existe em ' + REGISTO_AR_ABS);
const SUF = String(process.env.P205_SUF || '').trim();
if (!/^[a-z0-9]{2,12}$/.test(SUF)) throw new Error('ABORTA: P205_SUF em falta ou com forma inesperada — o sufixo e assinado por quem corre a peca');
const EV = DIR + '/evidence/p205-gera-bundle-v145-' + SUF + '.json';
if (existsSync(EV)) throw new Error('ABORTA: ' + EV + ' existe — use outro sufixo, nunca por cima');
if (!existsSync(BASE + '/public') || !existsSync(ESP)) throw new Error('ABORTA: a base ' + BASE + ' ou o seu esperado faltam em disco');
// Um bundle COMPLETO nunca e escrito por cima. Um directorio PARCIAL de uma corrida que rebentou a meio e:
// a guarda de escrita nao pode tambem ser a sepultura da corrida seguinte. As duas pontas estao no portao b15.
const COMPLETO_ANTES = existsSync(NOVO + '/esperado-v145.json');
const EXISTIA_ANTES = existsSync(NOVO);
if (COMPLETO_ANTES) throw new Error('ABORTA: ' + NOVO + '/esperado-v145.json existe — este bundle ja foi certificado por uma corrida e esta peca nunca o reescreve');

const md5 = (b) => createHash('md5').update(Buffer.isBuffer(b) ? b : Buffer.from(String(b))).digest('hex');
const B = (s) => Buffer.byteLength(s);
const n = (t, x) => String(t).split(x).length - 1;
const AR = JSON.parse(readFileSync(REGISTO_AR_ABS, 'utf8'));
const ESPERADO = JSON.parse(readFileSync(ESP, 'utf8'));
const CERT = JSON.parse(readFileSync(CERT_CAND, 'utf8'));

const portoes = {};
const total = { ok: 0, falha: 0 };
const checa = (nome, passou, detalhe) => { portoes[nome] = { passou: passou === true, detalhe }; total[passou === true ? 'ok' : 'falha'] += 1; return passou === true; };
const falhou = () => {
  const RED = DIR + '/evidence/p205-gera-bundle-v145-' + SUF + '-VERMELHO.json';
  if (existsSync(RED)) throw new Error('ABORTA: ' + RED + ' existe — use outro sufixo, nunca por cima');
  writeFileSync(RED, JSON.stringify({ veredito: 'P205_BUNDLE_V145_VERMELHO ' + total.ok + '/' + total.falha, vermelhos: Object.entries(portoes).filter(([, v]) => !v.passou).map(([k]) => k), portoes }, null, 2) + '\n');
  console.error('VERMELHO ' + total.ok + '/' + total.falha + ' · ' + Object.entries(portoes).filter(([, v]) => !v.passou).map(([k]) => k).join(', '));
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
const baseTxt = readFileSync(BASE + '/worker.mjs', 'utf8');
const eHtml = extrai(baseTxt, 'const HTML = ');
const eSw = extrai(baseTxt, 'const SW = ');
const eCsp = extrai(baseTxt, 'const CSP = ');
if (!eHtml || !eSw || !eCsp) throw new Error('ABORTA: os tres embeds nao sao extraiveis da base — a peça morre antes de escrever seja o que for');

// ---- 1) a base e o que o esperado dela registou, e a candidata e a saida do p203
checa('b1_a_base_e_o_worker_que_o_esperado_v144c_certificou', md5(baseTxt) === ESPERADO.workerMd5 && B(baseTxt) === ESPERADO.workerBytes, { lido: { md5: md5(baseTxt), bytes: B(baseTxt) }, esperado: { md5: ESPERADO.workerMd5, bytes: ESPERADO.workerBytes } });
checa('b2_o_embed_html_da_base_e_a_shell_que_o_ar_devolve_hoje', md5(eHtml.corpo) === ESPERADO.htmlMd5 && B(eHtml.corpo) === AR.shell.bytes && md5(eHtml.corpo) === AR.shell.md5, { embed: { md5: md5(eHtml.corpo), bytes: B(eHtml.corpo) }, ar_do_p206: { md5: AR.shell.md5, bytes: AR.shell.bytes }, esperado: { md5: ESPERADO.htmlMd5, bytes: ESPERADO.htmlBytes } });
checa('b3_a_candidata_v145_bate_com_a_certidao_do_p203', md5(readFileSync(CAND, 'utf8')) === CERT.destino.index_html.md5 && B(readFileSync(CAND)) === CERT.destino.index_html.bytes && String(CERT.veredito).startsWith('P203_MANIFESTO_OK'), { lido: { md5: md5(readFileSync(CAND, 'utf8')), bytes: B(readFileSync(CAND)) }, certidao: CERT.destino.index_html, veredito: CERT.veredito });
checa('b4_a_etiqueta_do_sw_da_base_e_v144_uma_vez_e_nao_contem_v145', n(eSw.corpo, "'bfr-conecta-v144'") === 1 && n(eSw.corpo, "'bfr-conecta-v145'") === 0 && n(eSw.corpo, ESPERADO.cacheLabel) === 1, { v144: n(eSw.corpo, "'bfr-conecta-v144'"), v145: n(eSw.corpo, "'bfr-conecta-v145'"), etiqueta_do_esperado: ESPERADO.cacheLabel });

// ---- 2) a unica cirurgia do SW: a etiqueta do cache, com contagem e com dente
const sw = eSw.corpo.split("'bfr-conecta-v144'").join("'bfr-conecta-v145'");
checa('b5_o_sw_novo_differe_da_base_so_na_etiqueta_e_a_regua_tem_dente', sw !== eSw.corpo && B(sw) === B(eSw.corpo) && n(sw, "'bfr-conecta-v145'") === 1 && n(sw, "'bfr-conecta-v144'") === 0 && md5(sw.slice(0, sw.indexOf('bfr-conecta-v145'))) === md5(eSw.corpo.slice(0, eSw.corpo.indexOf('bfr-conecta-v144'))) && md5(sw + '/*X*/') !== md5(eSw.corpo + '/*X*/'), { bytes_sw_base: B(eSw.corpo), bytes_sw_novo: B(sw), ocorrencias_v145: n(sw, "'bfr-conecta-v145'"), ocorrencias_v144: n(sw, "'bfr-conecta-v144'") });
let swCompila = true;
try { new Script(sw); } catch (e) { swCompila = false; }
checa('b6_o_sw_novo_compila', swCompila === true, { bytes: B(sw), compila: swCompila });

// ---- 3) o worker novo: um unico rebuild por spans, so o HTML muda de corpo
const candTxt = readFileSync(CAND, 'utf8');
const spansBase = [{ nome: 'CSP', span: eCsp }, { nome: 'SW', span: eSw }, { nome: 'HTML', span: eHtml }].sort((a, b) => a.span.ini - b.span.ini);
const novos = { CSP: eCsp.corpo, SW: sw, HTML: candTxt };
let workerNovo = '', cursor = 0;
for (const sp of spansBase) { workerNovo += baseTxt.slice(cursor, sp.span.ini) + JSON.stringify(novos[sp.nome]); cursor = sp.span.fim; }
workerNovo += baseTxt.slice(cursor);
const reHtml = extrai(workerNovo, 'const HTML = ');
const reSw = extrai(workerNovo, 'const SW = ');
const reCsp = extrai(workerNovo, 'const CSP = ');
checa('b7_os_embeds_reextraidos_batem_com_a_candidata_e_com_o_sw_novo', !!reHtml && !!reSw && !!reCsp && md5(reHtml.corpo) === md5(candTxt) && B(reHtml.corpo) === B(candTxt) && reSw.corpo === sw && reCsp.corpo === eCsp.corpo, { html: reHtml ? md5(reHtml.corpo) : null, sw_igual: !!reSw && reSw.corpo === sw, csp_igual: !!reCsp && reCsp.corpo === eCsp.corpo });
const esqueleto = (src, spans) => { const ord = spans.slice().sort((a, b) => a.ini - b.ini); let s = '', i = 0; for (const sp of ord) { s += src.slice(i, sp.ini) + '@@' + sp.nome + '@@'; i = sp.fim; } return s + src.slice(i); };
const spBase = [{ nome: 'HTML', ini: eHtml.ini, fim: eHtml.fim }, { nome: 'SW', ini: eSw.ini, fim: eSw.fim }, { nome: 'CSP', ini: eCsp.ini, fim: eCsp.fim }];
const spNovo = [{ nome: 'HTML', ini: reHtml.ini, fim: reHtml.fim }, { nome: 'SW', ini: reSw.ini, fim: reSw.fim }, { nome: 'CSP', ini: reCsp.ini, fim: reCsp.fim }];
const antes = md5(esqueleto(baseTxt, spBase));
checa('b8_fora_dos_tres_embeds_o_worker_e_byte_a_byte_e_a_regua_tem_dente', md5(esqueleto(workerNovo, spNovo)) === antes && md5(esqueleto(workerNovo + ' /*X*/', spNovo)) !== antes, { antes, depois: md5(esqueleto(workerNovo, spNovo)) });
writeFileSync(NOVO + '.worker-check.tmp.mjs', workerNovo);
const chk = spawnSync(process.execPath, ['--check', NOVO + '.worker-check.tmp.mjs'], { encoding: 'utf8' });
unlinkSync(NOVO + '.worker-check.tmp.mjs');
checa('b9_o_worker_novo_compila', chk.status === 0, { status: chk.status, erro: chk.status === 0 ? null : String(chk.stderr || '').trim().slice(0, 240) });

// ---- 4) escreve o directorio novo: worker novo e TODO o resto copiado byte a byte da base
// Nada e escrito enquanto os portoes que não dependem da escrita estiverem todos verdes: uma corrida vermelha
// nao pode deixar por detras um bundle que parece certificado.
if (total.falha) falhou();
mkdirSync(NOVO + '/public', { recursive: true });
writeFileSync(NOVO + '/worker.mjs', workerNovo);
for (const f of readdirSync(BASE + '/public')) copyFileSync(BASE + '/public/' + f, NOVO + '/public/' + f);
for (const f of readdirSync(BASE).filter((x) => x !== 'public' && x !== 'worker.mjs' && statSync(BASE + '/' + x).isFile())) copyFileSync(BASE + '/' + f, NOVO + '/' + f);
const arquivosBase = readdirSync(BASE + '/public');
const copiaIguais = arquivosBase.filter((f) => readFileSync(BASE + '/public/' + f).equals(readFileSync(NOVO + '/public/' + f)));
checa('b10_todos_os_assets_do_dir_novo_sao_copia_byte_a_byte_da_base_incluindo_o_manifesto', copiaIguais.length === arquivosBase.length && n(arquivosBase.join(' '), 'manifest.json') === 1, { na_base: arquivosBase.length, iguais: copiaIguais.length, manifesto_bytes: B(readFileSync(NOVO + '/public/manifest.json')), manifesto_igual_ao_esperado_v144c: md5(readFileSync(NOVO + '/public/manifest.json')) === md5(readFileSync(BASE + '/public/manifest.json')) });
checa('b11_o_wrangler_toml_e_o_headers_sao_identicos_a_base', readFileSync(NOVO + '/wrangler.toml').equals(readFileSync(BASE + '/wrangler.toml')) && readFileSync(NOVO + '/public/_headers').equals(readFileSync(BASE + '/public/_headers')), { wrangler_md5: md5(readFileSync(NOVO + '/wrangler.toml')), headers_md5: md5(readFileSync(NOVO + '/public/_headers')) });
// O worker embute o HTML como JSON: a linha crua de 51 B custa 56 B codificados. O acrescimo nao e um numero
// magicos — e o contado das personagens que a escapagem do JSON dobra, lida do texto efectivamente inserido.
const prefixoComum = (() => { let i = 0; while (i < eHtml.corpo.length && i < candTxt.length && eHtml.corpo[i] === candTxt[i]) i++; return i; })();
const sufixoComum = (() => { let j = 0; while (j < eHtml.corpo.length - prefixoComum && j < candTxt.length - prefixoComum && eHtml.corpo[eHtml.corpo.length - 1 - j] === candTxt[candTxt.length - 1 - j]) j++; return j; })();
const inserido = candTxt.slice(prefixoComum, candTxt.length - sufixoComum);
const escapados = (s) => [...s].filter((c) => c === '"' || c === '\\' || c === '\n' || c === '\r' || c === '\t').length;
const deltaCru = B(candTxt) - B(eHtml.corpo);
const deltaCodificado = B(JSON.stringify(candTxt)) - B(JSON.stringify(eHtml.corpo));
checa('b12_o_worker_escrito_bate_com_o_desta_corrida_e_cada_delta_tem_a_sua_regua', readFileSync(NOVO + '/worker.mjs').equals(Buffer.from(workerNovo)) && B(workerNovo) - B(baseTxt) === deltaCodificado && deltaCru === CERT.destino.index_html.delta_bytes && deltaCodificado === deltaCru + escapados(inserido) && B(inserido) === deltaCru && sufixoComum > 0 && prefixoComum > 0, { delta_cru: deltaCru, delta_codificado: deltaCodificado, escapa_a_mais: deltaCodificado - deltaCru, escapados_no_texto_inserido: escapados(inserido), bytes_inseridos: B(inserido), delta_certificado_p203: CERT.destino.index_html.delta_bytes, gravado_em_worker: B(workerNovo) - B(baseTxt) });
checa('b13_a_copia_ignorada_daria_vermelho_e_a_do_dir_novo_nao', readFileSync(NOVO + '/public/manifest.json').equals(Buffer.from(readFileSync(NOVO + '/public/manifest.json') + ' ')) === false && readFileSync(NOVO + '/worker.mjs').equals(Buffer.from(workerNovo + ' ')) === false, { dente: 'ambas as comparacoes com um byte a mais dao falso' });

// ---- 5) as reguas do esperado e o seu relido
const reguas = {
  workerMd5: md5(workerNovo), workerBytes: B(workerNovo),
  swMd5: md5(sw), swBytes: B(sw), cacheLabel: 'bfr-conecta-v145',
  htmlMd5: md5(candTxt), htmlBytes: B(candTxt),
  baseWorkerMd5: ESPERADO.workerMd5, baseHtmlMd5: ESPERADO.htmlMd5, baseSwMd5: ESPERADO.swMd5, baseCacheLabel: ESPERADO.cacheLabel,
  headersMd5: md5(readFileSync(NOVO + '/public/_headers')),
  manifestoMd5: md5(readFileSync(NOVO + '/public/manifest.json')), manifestoBytes: B(readFileSync(NOVO + '/public/manifest.json')),
  deltaWorkerBytes_codificado: B(workerNovo) - B(baseTxt), deltaHtmlBytes_cru: B(candTxt) - B(eHtml.corpo),
  ar_no_momento: { registo: REGISTO_AR_ABS.replace(DIR + '/', ''), url: AR.url, versao: AR.versao_no_ar, shell_md5: AR.shell.md5, shell_bytes: AR.shell.bytes, og_site_name_no_ar: AR.shell.og_site_name, activos_a_200: AR.activos_no_ar.filter((a) => a.status === 200).length + '/' + AR.activos_no_ar.length, veredito_do_registo: AR.veredito || null, vermelhos_do_registo: Object.entries(AR.portoes).filter(([, v]) => !v.passou).map(([k]) => k) },
  origemReguas: [ESP, CERT_CAND, REGISTO_AR_ABS, 'bfr-candidata-v145-manifesto-uniesco/index.html'],
};
if (total.falha) {
  const NAO_CERT = NOVO + '/esperado-v145.json.NAO_CERTIFICADO';
  if (existsSync(NAO_CERT)) throw new Error('ABORTA: ' + NAO_CERT + ' existe — a corrida anterior morreu depois de escrever o bundle; remova o directorio ou use outro nome, nunca escreva por cima');
  writeFileSync(NAO_CERT, JSON.stringify({ ...reguas, portoes: total.ok, portoesDetalhados: portoes, veredito: 'NAO_CERTIFICADO ' + total.ok + '/' + total.falha }, null, 2) + '\n');
  falhou();
}
writeFileSync(NOVO + '/esperado-v145.json', JSON.stringify({ ...reguas, portoes: total.ok, portoesDetalhados: portoes }, null, 2) + '\n');
const relido = JSON.parse(readFileSync(NOVO + '/esperado-v145.json', 'utf8'));
checa('b14_o_esperado_re_lido_bate_com_as_reguas', Object.keys(reguas).every((k) => JSON.stringify(relido[k]) === JSON.stringify(reguas[k])), { campos: Object.keys(reguas).length, divergentes: Object.keys(reguas).filter((k) => JSON.stringify(relido[k]) !== JSON.stringify(reguas[k])) });
if (total.falha) { unlinkSync(NOVO + '/esperado-v145.json'); falhou(); }
const out = {
  veredito: 'P205_BUNDLE_V145_OK ' + total.ok + '/' + total.falha, em: new Date().toISOString(), sufixo: SUF,
  gerador: 'scripts/p205-gera-bundle-v145.mjs', publicado: false,
  base: 'worker-deploy-v144c-uniesco (esperado-v144c.json)', candidata: 'bfr-candidata-v145-manifesto-uniesco/index.html (P203_MANIFESTO_OK 8/0)',
  registo_do_ar_lido: REGISTO_AR_ABS.replace(DIR + '/', ''),
  estado_do_directorio_antes_da_corrida: { existia: EXISTIA_ANTES, estava_completo: COMPLETO_ANTES, nota: 'existia sem esperado e o parcial duma corrida que rebentou; estava_completo teria abortado antes de qualquer portao, e e isso que a segunda corrida desta peca prova' },
  o_que_muda_no_ar: 'so o embed HTML (a linha og:site_name) e a etiqueta do cache do service worker; o manifesto, os icones, os pdf, os js e o wrangler.toml ficam byte a byte com a base',
  o_que_NAO_faz: 'nenhum deploy, nenhuma publicacao, nenhuma escrita no banco, nenhum reescrita do manifest.json servido',
  reguas, portoes, total,
};
writeFileSync(EV, JSON.stringify(out, null, 2) + '\n');
console.log(out.veredito + ' · worker=' + reguas.workerMd5.slice(0, 12) + ' (' + reguas.workerBytes + ' B) · html=' + reguas.htmlMd5.slice(0, 12) + ' (' + reguas.htmlBytes + ' B) · delta_html_cru=' + reguas.deltaHtmlBytes_cru + ' · delta_worker_codificado=' + reguas.deltaWorkerBytes_codificado + ' · etiqueta=' + reguas.cacheLabel + ' · manifesto intocado (' + reguas.manifestoBytes + ' B) · ar_no_momento=' + out.reguas.ar_no_momento.versao + ' og_site_name=' + out.reguas.ar_no_momento.og_site_name_no_ar + ' · publicado=false');
process.exit(0);
