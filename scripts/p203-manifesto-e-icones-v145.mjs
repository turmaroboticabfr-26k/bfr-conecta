#!/usr/bin/env node
// P203 - CANDIDATA v145: O MANIFESTO E OS ICONES QUE A SHELL PROMETE E NAO TEM, + og:site_name (28/11).
//
// O p186 mediu no ar (registo sm94aa, md5 573de00016fe2d9b87e671bb84d21559) que a shell servida referencia
// activos que nao existem na directoria - manifest.json, uniesco-icon-192.png, uniesco-icon-180.png - e que a
// identidade do navegador nao tem manifest_name, manifest_short_name nem og:site_name. Os icones certos ja
// existem em marca-uniesco/, produzidos pelo p150 a partir do logo oficial anexado pelo dono. Falta liga-los.
//
// Regras desta peca:
//  - escreve so dentro de bfr-candidata-v145-manifesto-uniesco/ e de evidence/. 0 publicacao, 0 deploy,
//    0 DDL, 0 escrita no banco, 0 alteracao de host, de CSP ou de chave de projecto.
//  - as palavras de identidade do manifesto (name, theme-color, lang) sao lidas do proprio HTML e as
//    dimensoes dos icones sao lidas do IHDR do PNG: nada e dactilografado aqui, por isso o portao bate
//    se a shell mudar e deixa de bater se o manifesto for escrito a mao.
//  - cada regra e uma funcao pura chamada duas vezes: uma com os dados reais, outra com um fixture que
//    tem de dar VERMELHO e um que tem de dar verde. Uma regra sem caso positivo nao e medida.
//  - a conta do defeito (tres activos em falta) vem do registo do p186, nao da minha cabeca, e a regra R5
//    confronta essa lista com o que existe na directoria nova.
import { readFileSync, writeFileSync, existsSync, mkdirSync, copyFileSync, rmSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';

const REPO = 'C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta';
const ORIGEM = REPO + '/bfr-candidata-v144c-uniesco';
const SAIDA = REPO + '/bfr-candidata-v145-manifesto-uniesco';
const MARCA = REPO + '/marca-uniesco';
const REGISTO_MARCA = MARCA + '/registo-p150.json';
const REGISTO_AR = REPO + '/evidence/p186-inventario-do-ar-e-do-residuo--sm94aa.json';
const CERTIDAO_ORIGEM = ORIGEM + '/portoes-v144c-candidata.json';
const ANCORA = '  <meta property="og:type" content="website">';
const INJET = '\n  <meta property="og:site_name" content="UNIESCO">';
const ICONES = [
  { saida: 'uniesco-icon-192.png', marca: 'uniesco-simbolo-192.png' },
  { saida: 'uniesco-icon-180.png', marca: 'uniesco-simbolo-180.png' },
  { saida: 'uniesco-icon-512.png', marca: 'uniesco-simbolo-512.png' },
];

const md5 = (b) => createHash('md5').update(Buffer.isBuffer(b) ? b : Buffer.from(String(b))).digest('hex');
const B = (s) => Buffer.byteLength(s);
const n = (t, x) => t.split(x).length - 1;
const le = (p) => readFileSync(p);
const texto = (p) => readFileSync(p, 'utf8');
const ihdr = (buf) => {
  if (buf.length < 24 || buf.readUInt32BE(12) !== 0x49484452) throw new Error('ABORTA: o ficheiro nao tem bloco IHDR de PNG');
  return { largura: buf.readUInt32BE(16), altura: buf.readUInt32BE(20) };
};
const refsDeActivo = (html) => [...html.matchAll(/<link[^>]*rel="(manifest|icon|apple-touch-icon)"[^>]*href="([^"]+)"[^>]*>/g)]
  .map((m) => ({ rel: m[1], href: m[2], caminho: m[2].replace(/^\/+/, '').split('?')[0] }));
const nomeDoActivoAusente = (etiqueta) => String(etiqueta).split(':').pop();

// ------- as regras, puras: cada uma devolve {passou, detalhe}
const REGRAS = {
  R1_a_base_e_o_mesmo_objeto_que_o_ar_mediu: (d) => ({
    passou: d.md5 === d.cert_md5 && d.md5 === d.ar_md5 && d.bytes === d.cert_bytes && d.bytes === d.ar_bytes,
    detalhe: { disco: d.md5, certidao: d.cert_md5, registo_do_ar: d.ar_md5, bytes_disco: d.bytes, bytes_certidao: d.cert_bytes, bytes_ar: d.ar_bytes },
  }),
  R2_a_insercao_e_uma_linha_e_o_resto_byte_a_byte: (d) => ({
    passou: d.ocorrencias === 1 && d.corpo_igual && d.delta === d.bytes_da_linha,
    detalhe: { ocorrencias: d.ocorrencias, corpo_igual: d.corpo_igual, delta_bytes: d.delta, bytes_da_linha: d.bytes_da_linha },
  }),
  R3_o_manifesto_declara_o_que_a_shell_e_o_PNG_dizem: (d) => ({
    passou: d.manifesto.name === d.og_title && d.manifesto.short_name === d.marca_curta && d.manifesto.theme_color === d.theme_color
      && d.manifesto.lang === d.lang && d.manifesto.icons.every((ic) => d.dimensoes[ic.src.replace(/^\//, '')] === ic.sizes)
      && d.manifesto.icons.every((ic) => d.existentes[ic.src.replace(/^\//, '')] === true),
    detalhe: { name: d.manifesto.name, short_name: d.manifesto.short_name, theme_color: d.manifesto.theme_color, lang: d.manifesto.lang, icons: d.manifesto.icons.map((ic) => ic.src + ' ' + ic.sizes), declarado_vs_ihdr: d.dimensoes },
  }),
  R4_cada_copia_bate_com_o_activo_do_produtor_da_marca: (d) => ({
    passou: d.icones.length === d.esperados && d.icones.every((i) => i.md5_copia === i.md5_origem && i.md5_origem === i.md5_do_registo && i.bytes_copia === i.bytes_origem),
    detalhe: d.icones.map((i) => ({ saida: i.saida, origem: i.marca, md5_copia: i.md5_copia, md5_origem: i.md5_origem, md5_do_registo: i.md5_do_registo, bytes: i.bytes_copia })),
  }),
  R5_toda_a_href_de_activo_resolve_e_a_lista_do_p186_fica_vazia: (d) => ({
    passou: d.referencias > 0 && d.faltantes_depois.length === 0 && d.ausentes_do_p186_antes === d.por_Resolver.length && d.por_Resolver.length > 0,
    detalhe: { referencias_na_shell: d.referencias, lista_de_ausentes_lida_do_registo_do_p186: d.ausentes_do_p186_antes, resolviam: d.por_Resolver, faltantes_na_directoria_nova: d.faltantes_depois },
  }),
  R6_o_residuo_da_marca_antiga_nao_aumenta_e_nada_visivel_e_introduzido: (d) => ({
    passou: d.antes === d.depois && d.visiveis_depois === 0,
    detalhe: { frase_antiga_antes: d.antes, frase_antiga_depois: d.depois, visiveis_depois: d.visiveis_depois, por_que_nao_toca: 'host do og:url, chave de projecto e nome de ficheiro tecnico - mudar isso e publicacao ou decisao do dono' },
  }),
  R7_nenhuma_credencial_nova_e_escrita: (d) => ({
    passou: d.jwt_depois <= d.jwt_antes && d.aiza_depois <= d.aiza_antes,
    detalhe: { jwt_antes: d.jwt_antes, jwt_depois: d.jwt_depois, aiza_antes: d.aiza_antes, aiza_depois: d.aiza_depois },
  }),
  R8_o_servidor_local_devolve_os_activos_com_bytes_e_md5_certificados: (d) => ({
    passou: d.probas.length === d.esperados.length && d.esperados.every((u) => d.probas.some((p) => p.url === u)) && d.probas.every((p) => p.status === 200 && p.bytes > 0 && p.igual_ao_disco),
    detalhe: d.probas.map((p) => p.url + ' status=' + p.status + ' bytes=' + p.bytes + ' igual_ao_disco=' + p.igual_ao_disco + ' type=' + p.content_type),
  }),
};

const SUF = (process.argv[2] || '').trim();
if (!SUF) throw new Error('ABORTA: passe o rotulo da corrida como argv[2]; cada corrida precisa de nome proprio');
const EV = REPO + '/evidence/p203-manifesto-e-icones-v145-' + SUF + '.json';
if (existsSync(EV)) throw new Error('ABORTA: ' + EV + ' ja existe - use sufixo novo, sobrescrever apagaria a corrida que a prosa cita');

// ------- os fixtures: cada regra com um caso que tem de dar VERMELHO e um que tem de dar verde
if (process.argv.includes('--fixtures')) {
  const base = tmpdir() + '/p203-fixture-' + process.pid;
  rmSync(base, { recursive: true, force: true });
  const saidaFix = base + '/d';
  mkdirSync(saidaFix, { recursive: true });
  writeFileSync(saidaFix + '/manifest.json', '{}');
  writeFileSync(saidaFix + '/uniesco-icon-192.png', 'x');
  const htmlFix = '<link rel="manifest" href="manifest.json"><link rel="icon" href="uniesco-icon-192.png"><link rel="icon" href="nao-existe.png">';
  const png = Buffer.alloc(24); png.write('IHDR', 12, 'ascii'); png.writeUInt32BE(192, 16); png.writeUInt32BE(192, 20);
  const manOk = { name: 'UNIESCO | X', short_name: 'UNIESCO', theme_color: '#00399b', lang: 'pt-BR', icons: [{ src: '/uniesco-icon-192.png', sizes: '192x192' }] };
  const casos = {};
  const bom = {
    R1_a_base_e_o_mesmo_objeto_que_o_ar_mediu: { md5: 'a', cert_md5: 'a', ar_md5: 'a', bytes: 9, cert_bytes: 9, ar_bytes: 9 },
    R2_a_insercao_e_uma_linha_e_o_resto_byte_a_byte: { ocorrencias: 1, corpo_igual: true, delta: 5, bytes_da_linha: 5 },
    R3_o_manifesto_declara_o_que_a_shell_e_o_PNG_dizem: { manifesto: manOk, og_title: 'UNIESCO | X', marca_curta: 'UNIESCO', theme_color: '#00399b', lang: 'pt-BR', dimensoes: { 'uniesco-icon-192.png': '192x192' }, existentes: { 'uniesco-icon-192.png': true } },
    R4_cada_copia_bate_com_o_activo_do_produtor_da_marca: { esperados: 1, icones: [{ saida: 'i', marca: 'm', md5_copia: 'h', md5_origem: 'h', md5_do_registo: 'h', bytes_copia: 3, bytes_origem: 3 }] },
    R5_toda_a_href_de_activo_resolve_e_a_lista_do_p186_fica_vazia: { referencias: 2, faltantes_depois: [], ausentes_do_p186_antes: 2, por_Resolver: ['manifest.json', 'uniesco-icon-192.png'] },
    R6_o_residuo_da_marca_antiga_nao_aumenta_e_nada_visivel_e_introduzido: { antes: 11, depois: 11, visiveis_depois: 0 },
    R7_nenhuma_credencial_nova_e_escrita: { jwt_antes: 2, jwt_depois: 2, aiza_antes: 0, aiza_depois: 0 },
    R8_o_servidor_local_devolve_os_activos_com_bytes_e_md5_certificados: { esperados: ['/', '/manifest.json'], probas: [{ url: '/', status: 200, bytes: 5, igual_ao_disco: true, content_type: 'text/html' }, { url: '/manifest.json', status: 200, bytes: 2, igual_ao_disco: true, content_type: 'application/manifest+json' }] },
  };
  const ruins = {
    R1_a_base_e_o_mesmo_objeto_que_o_ar_mediu: { md5: 'a', cert_md5: 'b', ar_md5: 'a', bytes: 9, cert_bytes: 9, ar_bytes: 9 },
    R2_a_insercao_e_uma_linha_e_o_resto_byte_a_byte: { ocorrencias: 2, corpo_igual: true, delta: 5, bytes_da_linha: 5 },
    R3_o_manifesto_declara_o_que_a_shell_e_o_PNG_dizem: { manifesto: { ...manOk, icons: [{ src: '/uniesco-icon-192.png', sizes: '512x512' }] }, og_title: 'UNIESCO | X', marca_curta: 'UNIESCO', theme_color: '#00399b', lang: 'pt-BR', dimensoes: { 'uniesco-icon-192.png': '192x192' }, existentes: { 'uniesco-icon-192.png': true } },
    R4_cada_copia_bate_com_o_activo_do_produtor_da_marca: { esperados: 1, icones: [{ saida: 'i', marca: 'm', md5_copia: 'h', md5_origem: 'h', md5_do_registo: 'OUTRO', bytes_copia: 3, bytes_origem: 3 }] },
    R5_toda_a_href_de_activo_resolve_e_a_lista_do_p186_fica_vazia: { referencias: 2, faltantes_depois: ['manifest.json'], ausentes_do_p186_antes: 2, por_Resolver: ['manifest.json', 'uniesco-icon-192.png'] },
    R6_o_residuo_da_marca_antiga_nao_aumenta_e_nada_visivel_e_introduzido: { antes: 11, depois: 12, visiveis_depois: 0 },
    R7_nenhuma_credencial_nova_e_escrita: { jwt_antes: 2, jwt_depois: 3, aiza_antes: 0, aiza_depois: 0 },
    R8_o_servidor_local_devolve_os_activos_com_bytes_e_md5_certificados: { esperados: ['/', '/manifest.json'], probas: [{ url: '/', status: 200, bytes: 5, igual_ao_disco: true, content_type: 'text/html' }, { url: '/manifest.json', status: 404, bytes: 0, igual_ao_disco: false, content_type: 'text/plain' }] },
  };
  casos.verdes_por_regra = Object.keys(bom).map((k) => k.slice(0, 2) + '=' + (REGRAS[k](bom[k]).passou === true));
  casos.falhas_do_positivo = Object.keys(bom).filter((k) => !REGRAS[k](bom[k]).passou).map((k) => k.slice(0, 2) + ' ' + JSON.stringify(REGRAS[k](bom[k]).detalhe));
  casos.vermelhos_por_regra = Object.keys(ruins).map((k) => k.slice(0, 2) + '=' + (REGRAS[k](ruins[k]).passou === false));
  casos.ihdr_le_a_dimensao = ihdr(png).largura === 192 && ihdr(png).altura === 192;
  let gabarito_rebentou = false;
  try { ihdr(Buffer.from('nao png')); } catch (e) { gabarito_rebentou = true; }
  casos.ihdr_rebenta_sem_gabarito = gabarito_rebentou;
  casos.leitor_de_refs_counta_tres = refsDeActivo(htmlFix).length === 3;
  casos.leitor_de_refs_pega_o_caminho_sem_barra = refsDeActivo(htmlFix).every((r) => r.caminho.indexOf('/') !== 0);
  casos.nome_do_activo_ausente_sai_da_etiqueta_do_p186 = nomeDoActivoAusente('apple-touch-icon:uniesco-icon-180.png') === 'uniesco-icon-180.png';
  const todos = casos.verdes_por_regra.every((s) => s.endsWith('=true')) && casos.vermelhos_por_regra.every((s) => s.endsWith('=true'));
  console.log('P203_FIXTURES ' + JSON.stringify(casos, null, 1));
  console.log('P203_FIXTURES_' + (todos ? 'OK' : 'VERMELHO') + ' regras=' + Object.keys(REGRAS).length);
  process.exit(todos ? 0 : 1);
}

// ------- a corrida real
[ORIGEM + '/index.html', CERTIDAO_ORIGEM, REGISTO_MARCA, REGISTO_AR].forEach((p) => { if (!existsSync(p)) throw new Error('ABORTA: falta ' + p); });
if (existsSync(SAIDA)) throw new Error('ABORTA: ' + SAIDA + ' ja existe - a v145 nao se re-gera por cima, use destino novo');

const buf0 = le(ORIGEM + '/index.html');
const txt0 = buf0.toString('utf8');
const cert = JSON.parse(texto(CERTIDAO_ORIGEM));
const ar = JSON.parse(texto(REGISTO_AR));
const reg_marca = JSON.parse(texto(REGISTO_MARCA));
if (!reg_marca.ficheiros) throw new Error('ABORTA: o registo do p150 nao tem o campo ficheiros - o nome era lembrado, nao lido');
if (!ar.activos || !Array.isArray(ar.activos.ausentes_na_directoria)) throw new Error('ABORTA: o registo do p186 nao tem activos.ausentes_na_directoria - a conta do defeito tem de vir da corrida');

const og_title = (/<meta property="og:title" content="([^"]+)"/.exec(txt0) || [])[1] || null;
const theme_color = (/name="theme-color" content="([^"]+)"/.exec(txt0) || [])[1] || null;
const lang = (/<html lang="([^"]+)"/.exec(txt0) || [])[1] || null;
if (!og_title || !theme_color || !lang) throw new Error('ABORTA: nao li og_title/theme_color/lang do HTML - sem leitura nao ha manifesto derivado');

const r = {};
r.R1 = REGRAS.R1_a_base_e_o_mesmo_objeto_que_o_ar_mediu({ md5: md5(buf0), bytes: buf0.length, cert_md5: cert.destino.md5, cert_bytes: cert.destino.bytes, ar_md5: ar.ar.md5, ar_bytes: ar.ar.bytes });

if (n(txt0, ANCORA) !== 1) throw new Error('ABORTA: a ancora do og:type mede ' + n(txt0, ANCORA) + ' (esperava 1)');
if (n(txt0, 'og:site_name') !== 0) throw new Error('ABORTA: a base ja tem og:site_name - esta corrida nao e a primeira');
const txt1 = txt0.replace(ANCORA, ANCORA + INJET);
r.R2 = REGRAS.R2_a_insercao_e_uma_linha_e_o_resto_byte_a_byte({
  ocorrencias: n(txt1, 'og:site_name'), corpo_igual: txt1.replace(INJET, '') === txt0, delta: B(txt1) - B(txt0), bytes_da_linha: B(INJET),
});

mkdirSync(SAIDA, { recursive: true });
const icones = [];
const dimensoes = {};
const existentes = {};
for (const i of ICONES) {
  const src = le(MARCA + '/' + i.marca);
  copyFileSync(MARCA + '/' + i.marca, SAIDA + '/' + i.saida);
  const copia = le(SAIDA + '/' + i.saida);
  const dim = ihdr(src);
  dimensoes[i.saida] = dim.largura + 'x' + dim.altura;
  existentes[i.saida] = true;
  icones.push({ saida: i.saida, marca: i.marca, md5_origem: md5(src), md5_copia: md5(copia), md5_do_registo: reg_marca.ficheiros[i.marca] ? reg_marca.ficheiros[i.marca].md5 : null, bytes_origem: src.length, bytes_copia: copia.length, bytes_do_registo: reg_marca.ficheiros[i.marca] ? reg_marca.ficheiros[i.marca].bytes : null, dimensao: dimensoes[i.saida] });
}
const manifesto = {
  name: og_title,
  short_name: 'UNIESCO',
  lang: lang,
  start_url: '/',
  scope: '/',
  display: 'standalone',
  background_color: '#ffffff',
  theme_color: theme_color,
  icons: icones.map((i) => ({ src: '/' + i.saida, sizes: i.dimensao, type: 'image/png', purpose: i.saida.indexOf('512') >= 0 ? 'any maskable' : 'any' })),
};
const textoManifesto = JSON.stringify(manifesto, null, 2) + '\n';
writeFileSync(SAIDA + '/manifest.json', textoManifesto);
writeFileSync(SAIDA + '/index.html', txt1);

r.R3 = REGRAS.R3_o_manifesto_declara_o_que_a_shell_e_o_PNG_dizem({ manifesto, og_title, marca_curta: 'UNIESCO', theme_color, lang, dimensoes, existentes });
r.R4 = REGRAS.R4_cada_copia_bate_com_o_activo_do_produtor_da_marca({ esperados: ICONES.length, icones });

const refs = refsDeActivo(txt1);
const ausentesDoP186 = ar.activos.ausentes_na_directoria.map(nomeDoActivoAusente);
r.R5 = REGRAS.R5_toda_a_href_de_activo_resolve_e_a_lista_do_p186_fica_vazia({
  referencias: refs.length,
  faltantes_depois: refs.map((x) => x.caminho).filter((c) => !existsSync(SAIDA + '/' + c)),
  ausentes_do_p186_antes: ar.activos.ausentes_na_directoria.length,
  por_Resolver: ausentesDoP186,
});

const semTags = (t) => t.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<!--[\s\S]*?-->/g, ' ').replace(/<[^>]*>/g, ' ');
r.R6 = REGRAS.R6_o_residuo_da_marca_antiga_nao_aumenta_e_nada_visivel_e_introduzido({
  antes: n(txt0, 'BFR Conecta') + n(txt0, 'BFR CONECTA'),
  depois: n(txt1, 'BFR Conecta') + n(txt1, 'BFR CONECTA'),
  visiveis_depois: n(semTags(txt1), 'BFR Conecta') + n(semTags(txt1), 'BFR CONECTA'),
});
r.R7 = REGRAS.R7_nenhuma_credencial_nova_e_escrita({
  jwt_antes: n(txt0, 'eyJ'), jwt_depois: n(txt1 + textoManifesto, 'eyJ'),
  aiza_antes: n(txt0, 'AIza'), aiza_depois: n(txt1 + textoManifesto, 'AIza'),
});

const MIME = { '.html': 'text/html; charset=utf-8', '.json': 'application/manifest+json', '.png': 'image/png' };
const servidor = createServer((req, res) => {
  const caminho = req.url === '/' ? '/index.html' : req.url.split('?')[0];
  const ficheiro = SAIDA + caminho;
  if (caminho.indexOf('..') >= 0 || !ficheiro.startsWith(SAIDA + '/') || !existsSync(ficheiro)) { res.writeHead(404); res.end('fora'); return; }
  const corpo = le(ficheiro);
  res.writeHead(200, { 'content-type': MIME[caminho.slice(caminho.lastIndexOf('.'))] || 'application/octet-stream', 'content-length': String(corpo.length) });
  res.end(corpo);
});
await new Promise((resolve) => servidor.listen(0, '127.0.0.1', resolve));
const porta = servidor.address().port;
const provados = ['/', '/manifest.json', '/uniesco-icon-192.png', '/uniesco-icon-180.png', '/uniesco-icon-512.png'];
const probas = [];
for (const u of provados) {
  const resp = await fetch('http://127.0.0.1:' + porta + u);
  const b = Buffer.from(await resp.arrayBuffer());
  const nome = u === '/' ? 'index.html' : u.replace(/^\//, '');
  probas.push({ url: u, status: resp.status, bytes: b.length, content_type: resp.headers.get('content-type'), igual_ao_disco: md5(b) === (u === '/' ? md5(txt1) : md5(le(SAIDA + '/' + nome))) });
}
servidor.close();
r.R8 = REGRAS.R8_o_servidor_local_devolve_os_activos_com_bytes_e_md5_certificados({ esperados: provados, probas });

const nomes = Object.keys(REGRAS);
const por_regra = {};
nomes.forEach((k, i) => {
  const atalho = 'R' + (i + 1);
  if (k.slice(0, atalho.length) !== atalho || k.charAt(atalho.length) !== '_') throw new Error('ABORTA: a regra ' + k + ' nao esta na posicao ' + atalho + ' - a ordem de declaracao e o indice do resultado, e se divergirimos o veredicto seria de outra regra');
  if (!r[atalho]) throw new Error('ABORTA: nao corri a regra ' + atalho + ' (' + k + ')');
  por_regra[k] = r[atalho];
});
const ruins = nomes.filter((k) => !por_regra[k].passou);
const registo = {
  programa: 'scripts/p203-manifesto-e-icones-v145.mjs',
  em: new Date().toISOString(),
  sufixo: SUF,
  pergunta: 'a shell promete manifest.json e icones que nao existem na directoria; passam a existir, com o og:site_name, sem mais nenhuma linha do produto tocada?',
  origem: { pasta: 'bfr-candidata-v144c-uniesco', md5: md5(buf0), bytes: buf0.length, veredito_da_certidao: cert.veredito },
  ar_motivador: { registo: 'evidence/p186-inventario-do-ar-e-do-residuo--sm94aa.json', em: ar.em, md5_do_ar: ar.ar.md5, bytes_do_ar: ar.ar.bytes, activos_ausentes: ar.activos.ausentes_na_directoria, campos_de_identidade: ar.campos_de_identidade_do_navegador },
  destino: { pasta: 'bfr-candidata-v145-manifesto-uniesco', index_html: { md5: md5(txt1), bytes: B(txt1), delta_bytes: B(txt1) - B(buf0) }, manifest_json: { bytes: B(textoManifesto), md5: md5(textoManifesto) }, icones },
  manifesto_escrito: manifesto,
  valores_lidos_da_shell: { og_title, theme_color, lang },
  portoes: { total: nomes.length, falhas: ruins.length },
  lista_de_vermelhos: ruins,
  o_que_prova: 'que a base certificada e a mesma que o ar mediu, que a unica alteracao ao HTML e uma linha de og:site_name, que o manifesto declara o nome, o tema e o idioma lidos do proprio HTML e as dimensoes lidas do IHDR do PNG, que cada copia de icon e byte a byte o activo do p150, que nenhuma href de activo fica sem ficheiro na directora nova, e que um servidor local devolve os cinco caminhos com 200 e md5 igual ao disco',
  o_que_NAO_prova: 'que o ar publico sirva os activos (isto e a directora local, nao o deploy); que o host do og:url ou o host da CSP deixem de citar a marca antiga; que o instalavel de Android ou iOS tenha sido testado num aparelho; que as 11 ocorrencias da frase antiga tenham sido removidas - esta peca nao as toca',
  veredito: ruins.length ? 'P203_MANIFESTO_VERMELHO ' + ruins.length + ' de ' + nomes.length : 'P203_MANIFESTO_OK ' + nomes.length + '/0',
};
if (ruins.length) {
  writeFileSync(EV.replace('.json', '-VERMELHO.json'), JSON.stringify({ ...registo, portoes_por_regra: por_regra }, null, 2) + '\n');
  console.log('P203_MANIFESTO_VERMELHO ' + ruins.length + ' de ' + nomes.length + ' ' + JSON.stringify(ruins));
  console.log('vermelho_preservado_em=' + EV.replace('.json', '-VERMELHO.json'));
  Object.entries(por_regra).forEach(([k, v]) => console.log('  ' + k + '=' + (v.passou ? 'OK' : 'VERMELHO') + ' ' + JSON.stringify(v.detalhe).slice(0, 220)));
  process.exit(1);
}
writeFileSync(EV, JSON.stringify({ ...registo, portoes_por_regra: por_regra }, null, 2) + '\n');
writeFileSync(SAIDA + '/portoes-v145-candidata.json', JSON.stringify({ ...registo, portoes_por_regra: por_regra }, null, 2) + '\n');
console.log('P203_MANIFESTO_OK ' + nomes.length + '/0 · delta_bytes=' + (B(txt1) - B(buf0)) + ' · manifesto=' + B(textoManifesto) + 'B · icones=' + icones.length + ' · local: ' + probas.map((p) => p.url + '=' + p.status + '/' + p.bytes).join(' '));
console.log('registo_em=' + EV);
