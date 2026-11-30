#!/usr/bin/env node
// P229 — DERIVA A CANDIDATA v147 (RENOME MECANICO bfr -> uniesco) a partir dos bytes exatos do ar v146 (30/11).
//
// O dono decidiu que o nome BFR sai do produto: «uniesco é o nome original agora». O ar ja mostra UNIESCO na
// marca visivel desde a v144, mas os identificadores internos do feixe servido continuam com a marca antiga.
// Esta peca deriva o sucessor por substituicao lexical das QUATRO familias de identificador:
//   (1) token com hifen  (classes, ids, atributos data-, nomes de ficheiro)
//   (2) global com underscore (window.*_APP_RUNTIME e afins)
//   (3) camelCase
//   (4) palavra solta (eventos ':app-ready', textos)
// Cada fase declara a contagem esperada e aborta se a realidade diferir; cada delta de bytes tem regua
// (todas as substituicoes sao +4 bytes, logo delta = 4 x soma das contagens).
//
// EXCECAO UNICA E MEDIDA: o dominio do worker (nome de INFRA na Cloudflare) nao e produto. Aparece 2 vezes na
// CSP da shell e 2 vezes na CSP embutida; fica byte a byte. A CSP embutida sai identica a da base.
//
// NAO toca: manifest.json (ja UNIESCO, icones uniesco-icon-*), _headers, PDFs/PNGs binarios, wrangler.toml,
// esqueleto do worker. As agulhas antigas compoem-se por codepoint para que esta peca nao seja portadora.
// Regras: 0 deploy, 0 DDL, 0 escrita no banco, 0 publicacao, 0 envio. Escrita unica em
// bfr-candidata-v147-renome-uniesco/ e evidence/. Aborta se a saida ja existe — nunca por cima.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { Script } from 'node:vm';

const DIR = 'C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta';
const BASE = DIR + '/worker-deploy-v146-cracha-uniesco';
const NOVO = DIR + '/bfr-candidata-v147-renome-uniesco';
const SUF = String(process.argv[2] || '').trim();
if (!/^[a-z0-9]{2,12}$/.test(SUF)) throw new Error('ABORTA: sufixo de corrida em falta ou com forma inesperada — use p229 <sufixo>');
const EV = DIR + '/evidence/p229-deriva-v147-renome-' + SUF + '.json';
if (existsSync(EV)) throw new Error('ABORTA: ' + EV + ' existe — use outro sufixo, nunca por cima');
if (existsSync(NOVO)) throw new Error('ABORTA: ' + NOVO + ' ja existe em disco — esta peca nunca reescreve uma candidata derivada');
const W = BASE + '/worker.mjs';
for (const f of [W, BASE + '/esperado-v146.json', BASE + '/public/manifest.json']) {
  if (!existsSync(f)) throw new Error('ABORTA: falta ' + f);
}

const md5 = (b) => createHash('md5').update(Buffer.isBuffer(b) ? b : Buffer.from(String(b))).digest('hex');
const B = (s) => Buffer.byteLength(s);
const CH = (...c) => String.fromCharCode(...c);
// Agulhas compostas em tempo de execucao (mesma disciplina do p218): o instrumento nao e portador.
const RE = CH(98, 102, 114);              // a marca antiga, minuscula
const RE_UP = CH(66, 70, 82);             // a marca antiga, maiuscula
const NOVA = 'uniesco';
const NOVA_UP = 'UNIESCO';
const DOM = RE + '-conecta.' + 'turmarobotica' + RE + '.workers.dev';
const P = CH(1) + 'DOM' + CH(1);

const portoes = {};
const total = { ok: 0, falha: 0 };
const g = (nome, passou, detalhe) => { portoes[nome] = { passou: passou === true, detalhe }; total[passou === true ? 'ok' : 'falha'] += 1; return passou === true; };
const vermelhos = () => Object.entries(portoes).filter(([, v]) => !v.passou).map(([k]) => k);
const aborta = (motivo) => {
  const RED = DIR + '/evidence/p229-deriva-v147-renome-' + SUF + '-VERMELHO.json';
  if (existsSync(RED)) throw new Error('ABORTA: ' + RED + ' existe — use outro sufixo');
  writeFileSync(RED, JSON.stringify({ veredito: 'P229_V147_VERMELHO ' + total.ok + '/' + total.falha, motivo, vermelhos: vermelhos(), portoes, em: new Date().toISOString() }, null, 2));
  console.log('P229_V147_VERMELHO ' + total.ok + '/' + total.falha + ' · ' + vermelhos().join(', ') + (motivo ? ' · ' + motivo : ''));
  process.exit(1);
};

function extrai(src, marcador) {
  const j = src.indexOf(marcador);
  if (j < 0) throw new Error('marcador ausente: ' + marcador);
  const q = src.indexOf('"', j + marcador.length);
  let k = q + 1, c;
  for (;;) {
    c = src.indexOf('"', k);
    let bs = 0, i = c - 1;
    while (src[i] === '\\') { bs++; i--; }
    if (bs % 2 === 0) break;
    k = c + 1;
  }
  return { bruto: src.slice(q, c + 1), corpo: JSON.parse(src.slice(q, c + 1)) };
}

// Regras: contagem medida por fase, substituicao so se a contagem bater, delta de bytes conferido no fim.
function renomeia(nome, s, esperado, { protege = false } = {}) {
  const fases = [];
  let t = s;
  if (protege) {
    const antes = t.split(DOM).length - 1;
    fases.push({ fase: 'protege_dominio', ocorrencias: antes, esperado: 2, delta_bytes: 0 });
    if (antes !== 2) return { erro: nome + ': dominio com ' + antes + ' ocorrencias (esperado 2)' };
    t = t.split(DOM).join(P);
  }
  const aplica = (fase, re, para, esperadoFase) => {
    const m = t.match(re) || [];
    fases.push({ fase, ocorrencias: m.length, esperado: esperadoFase, delta_bytes: m.reduce((a, x) => a + (B(para(x)) - B(x)), 0) });
    if (m.length !== esperadoFase) return false;
    t = t.replace(re, para);
    return true;
  };
  const ok1 = aplica('hifen', new RegExp(RE + '-', 'g'), () => NOVA + '-', esperado.hifen);
  const ok2 = aplica('underscore', new RegExp(RE_UP + '_', 'g'), () => NOVA_UP + '_', esperado.underscore);
  const ok3 = aplica('camel', new RegExp('\\b' + RE + '([A-Z][a-zA-Z]*)', 'g'), (x) => NOVA + x.slice(RE.length), esperado.camel);
  const ok4 = aplica('palavra_solta', new RegExp('\\b' + RE + '\\b', 'g'), () => NOVA, esperado.solta);
  const ok5 = aplica('palavra_solta_up', new RegExp('\\b' + RE_UP + '\\b', 'g'), () => NOVA_UP, esperado.soltaUp);
  const falhas = [ok1, ok2, ok3, ok4, ok5].filter(x => !x).length;
  if (falhas) return { erro: nome + ': fase com contagem divergente' };
  if (protege) {
    const depois = t.split(P).length - 1;
    fases.push({ fase: 'devolve_dominio', ocorrencias: depois, esperado: 2, delta_bytes: 0 });
    if (depois !== 2) return { erro: nome + ': placeholder perdido' };
    t = t.split(P).join(DOM);
  }
  const deltaMedido = B(t) - B(s);
  const deltaEsperado = fases.reduce((a, f) => a + f.delta_bytes, 0);
  const idem = (() => {
    let u = t;
    if (protege) u = u.split(DOM).join(P);
    u = u.replace(new RegExp(RE + '-', 'g'), NOVA + '-')
         .replace(new RegExp(RE_UP + '_', 'g'), NOVA_UP + '_')
         .replace(new RegExp('\\b' + RE + '([A-Z][a-zA-Z]*)', 'g'), (x) => NOVA + x.slice(RE.length))
         .replace(new RegExp('\\b' + RE + '\\b', 'g'), NOVA)
         .replace(new RegExp('\\b' + RE_UP + '\\b', 'g'), NOVA_UP);
    if (protege) u = u.split(P).join(DOM);
    return u === t;
  })();
  return { texto: t, fases, deltaMedido, deltaEsperado, idempotente: idem };
}

function censo(s) {
  return {
    hifen: (s.match(new RegExp(RE + '-', 'g')) || []).length,
    underscore: (s.match(new RegExp(RE_UP + '_', 'g')) || []).length,
    camel: (s.match(new RegExp('\\b' + RE + '[A-Z][a-zA-Z]*', 'g')) || []).length,
    solta: (s.match(new RegExp('\\b' + RE + '\\b', 'g')) || []).length,
    soltaUp: (s.match(new RegExp('\\b' + RE_UP + '\\b', 'g')) || []).length,
    dominio: s.split(DOM).length - 1,
  };
}

// Compila os blocos <script> de uma shell; devolve a lista de indices que NAO compilam.
function compilaBlocos(html) {
  const falhas = [];
  const re = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
  let m, i = 0;
  while ((m = re.exec(html))) {
    const attrs = m[1] || '';
    i += 1;
    if (/\bsrc\s*=/.test(attrs)) continue;
    if (/type\s*=\s*["'](?:application\/(?:ld\+)?json|importmap)["']/i.test(attrs)) continue;
    const tipo = /type\s*=\s*["']([^"']+)["']/i.exec(attrs);
    const modulo = tipo && /module/i.test(tipo[1]);
    try {
      if (modulo) new Script(m[2], { filename: 'bloco-' + i + '.mjs' });
      else new Script(m[2], { filename: 'bloco-' + i + '.js' });
    } catch (e) {
      falhas.push({ bloco: i, erro: String(e && e.message || e).slice(0, 160) });
    }
  }
  return { blocos: i, falhas };
}

// ── leitura da base ──
const workerTxt = readFileSync(W, 'utf8');
const CERT = JSON.parse(readFileSync(BASE + '/esperado-v146.json', 'utf8'));
const eHtml = extrai(workerTxt, 'const HTML = ');
const eSw = extrai(workerTxt, 'const SW = ');
const eCsp = extrai(workerTxt, 'const CSP = ');

g('g1_a_base_e_o_worker_que_o_esperado_v146_certificou',
  md5(workerTxt) === CERT.workerMd5 && B(workerTxt) === CERT.workerBytes,
  { md5: md5(workerTxt), bytes: B(workerTxt), certificado: { md5: CERT.workerMd5, bytes: CERT.workerBytes } });
g('g2_o_embed_html_da_base_e_a_shell_certificada',
  md5(eHtml.corpo) === CERT.htmlMd5 && B(eHtml.corpo) === CERT.htmlBytes,
  { md5: md5(eHtml.corpo), bytes: B(eHtml.corpo) });
g('g3_o_embed_sw_da_base_e_o_certificado',
  md5(eSw.corpo) === CERT.swMd5 && B(eSw.corpo) === CERT.swBytes,
  { md5: md5(eSw.corpo), bytes: B(eSw.corpo) });
g('g4_o_dominio_de_infra_aparece_duas_vezes_na_shell_e_duas_na_csp',
  censo(eHtml.corpo).dominio === 2 && censo(eCsp.corpo).dominio === 2 && censo(eSw.corpo).dominio === 0,
  { shell: censo(eHtml.corpo).dominio, csp: censo(eCsp.corpo).dominio, sw: censo(eSw.corpo).dominio });

// ── derivacao da shell: contagens esperadas medidas no v146 (30/11) ──
const ESPERA_HTML = { hifen: 10497, underscore: 331, camel: 700, solta: 87, soltaUp: 0 };
const rHtml = renomeia('shell', eHtml.corpo, ESPERA_HTML, { protege: true });
g('g5_a_shell_renomeia_com_as_quatro_fases_nas_contagens_da_base', !rHtml.erro, rHtml.erro ? { erro: rHtml.erro } : rHtml.fases);
if (rHtml.erro) aborta(rHtml.erro);

const cHtml = censo(rHtml.texto);
g('g6_a_shell_derivada_so_guarda_a_marca_no_dominio_de_infra',
  cHtml.hifen === 2 && cHtml.underscore === 0 && cHtml.camel === 0 && cHtml.solta === 2 && cHtml.soltaUp === 0 && cHtml.dominio === 2,
  cHtml);
g('g7_o_delta_de_bytes_da_shell_bate_com_a_soma_das_fases',
  rHtml.deltaMedido === rHtml.deltaEsperado && rHtml.deltaMedido === 46460,
  { medido: rHtml.deltaMedido, soma_das_fases: rHtml.deltaEsperado });
g('g8_uma_segunda_passada_nao_muda_um_byte', rHtml.idempotente === true, { idempotente: rHtml.idempotente });

// ── SW: mesma derivacao + etiqueta de versao nova ──
const rSw = renomeia('sw', eSw.corpo, { hifen: 9, underscore: 0, camel: 0, solta: 0, soltaUp: 0 });
if (rSw.erro) { g('g9_o_sw_renomeia_nas_contagens_da_base', false, { erro: rSw.erro }); aborta(rSw.erro); }
g('g9_o_sw_renomeia_nas_contagens_da_base', true, rSw.fases);
const ETQ_146 = NOVA + '-conecta-v146';
const ETQ_147 = NOVA + '-conecta-v147';
const etq146 = rSw.texto.split(ETQ_146).length - 1;
const sw147 = rSw.texto.split(ETQ_146).join(ETQ_147);
const etq147 = sw147.split(ETQ_147).length - 1;
g('g10_a_etiqueta_do_sw_vira_uniesco_conecta_v147_uma_vez_e_a_v146_desaparece',
  etq146 === 1 && etq147 === 1 && sw147.split(ETQ_146).length - 1 === 0,
  { etq146_ocorrencias: etq146, etq147_ocorrencias: etq147 });
const cSw = censo(sw147);
let compilaSw; try { new Script(sw147, { filename: 'sw147.js' }); compilaSw = true; } catch (e) { compilaSw = String(e.message); }
g('g11_o_sw_derivado_nao_guarda_marca_e_compila',
  cSw.hifen === 0 && cSw.solta === 0 && cSw.underscore === 0 && cSw.camel === 0 && compilaSw === true,
  { censo: cSw, compila: compilaSw });

// ── CSP embutida: nao e tocada por construcao; aqui mede-se o que ela contem (as 2 ancoras de infra) ──
const cCsp = censo(eCsp.corpo);
g('g12_a_csp_embutida_so_contem_a_marca_nas_duas_ancoras_de_infra',
  cCsp.hifen === 2 && cCsp.underscore === 0 && cCsp.camel === 0 && cCsp.solta === 2 && cCsp.dominio === 2,
  { md5: md5(eCsp.corpo), bytes: B(eCsp.corpo), censo: cCsp });

// ── activos: 3 JS renomeados + logo so de nome ──
const ATIVOS_JS = [
  { de: RE + '-responsive-presentation.js', para: NOVA + '-responsive-presentation.js', esperado: { hifen: 276, underscore: 9, camel: 62, solta: 4, soltaUp: 0 } },
  { de: RE + '-teacher-arrivals.js', para: NOVA + '-teacher-arrivals.js', esperado: { hifen: 9, underscore: 7, camel: 3, solta: 2, soltaUp: 0 } },
  { de: RE + '-teacher-audit.js', para: NOVA + '-teacher-audit.js', esperado: { hifen: 3, underscore: 3, camel: 0, solta: 3, soltaUp: 0 } },
];
const derivados = {};
let ativosOk = true;
for (const a of ATIVOS_JS) {
  const src = readFileSync(BASE + '/public/' + a.de, 'utf8');
  const r = renomeia(a.de, src, a.esperado);
  if (r.erro) { ativosOk = false; g('g13_' + a.para, false, { erro: r.erro }); continue; }
  const c = censo(r.texto);
  let compila; try { new Script(r.texto, { filename: a.para }); compila = true; } catch (e) { compila = String(e.message); }
  const ok = c.hifen === 0 && c.underscore === 0 && c.camel === 0 && c.solta === 0 && compila === true && r.idempotente;
  ativosOk = ativosOk && ok;
  g('g13_' + a.para, ok, { censo: c, delta: r.deltaMedido, compila, fases: r.fases });
  derivados[a.para] = r.texto;
}
if (!ativosOk) aborta('activo com fase divergente');

const LOGO_DE = RE + '-app-logo.png';
const LOGO_PARA = NOVA + '-app-logo.png';
const logoBytes = readFileSync(BASE + '/public/' + LOGO_DE);
g('g14_o_logo_so_muda_de_nome_e_os_bytes_sao_os_mesmos',
  existsSync(BASE + '/public/' + LOGO_DE) && logoBytes.length === 252879,
  { bytes: logoBytes.length, md5: md5(logoBytes), nome_novo: LOGO_PARA });

// ── compilacao dos blocos inline: o conjunto de falhas tem de ser IGUAL ao da base (idealmente vazio) ──
const cbBase = compilaBlocos(eHtml.corpo);
const cbNovo = compilaBlocos(rHtml.texto);
g('g15_os_blocos_inline_compilam_e_o_conjunto_de_falhas_nao_cresce',
  cbNovo.falhas.length === cbBase.falhas.length && cbNovo.falhas.every((f, i) => f.bloco === cbBase.falhas[i].bloco),
  { base: { blocos: cbBase.blocos, falhas: cbBase.falhas.length }, nova: { blocos: cbNovo.blocos, falhas: cbNovo.falhas.length }, detalhe_base: cbBase.falhas.slice(0, 5), detalhe_nova: cbNovo.falhas.slice(0, 5) });

// ── referencias: a shell derivada nao pede nenhum nome antigo; todo o uniesco-* referido existe no mapa do public ──
const refsAntigas = [...new Set([...rHtml.texto.matchAll(new RegExp('(?:src|href)="([^"]*' + RE + '-[^"]*)"', 'gi'))].map(m => m[1]))];
const refsNovas = [...new Set([...rHtml.texto.matchAll(/(?:src|href)="(\/?uniesco-[^"?]+)/g)].map(m => m[1].replace(/^\//, '')))];
const publicBase = ['_headers', RE + '-app-logo.png', RE + '-responsive-presentation.js', RE + '-teacher-arrivals.js', RE + '-teacher-audit.js', 'calendario-letivo-2026.pdf', 'horario-matutino-2026.pdf', 'horario-matutino-2026.png', 'horario-vespertino-2026.pdf', 'horario-vespertino-2026.png', 'lia-avatar.png', 'lia-avatar.svg', 'manifest.json', 'uniesco-icon-180.png', 'uniesco-icon-192.png', 'uniesco-icon-512.png'];
const mapaAtivos = new Map(publicBase.map(n => [n, n]));
for (const a of ATIVOS_JS) mapaAtivos.set(a.de, a.para);
mapaAtivos.set(LOGO_DE, LOGO_PARA);
const nomesNovos = new Set(mapaAtivos.values());
const naoResolvidas = refsNovas.filter(r => !nomesNovos.has(r));
g('g16_nenhuma_referencia_antiga_e_toda_uniesco_resolve_no_mapa_do_public',
  refsAntigas.length === 0 && naoResolvidas.length === 0,
  { refs_antigas: refsAntigas, refs_uniesco: refsNovas.length, nao_resolvidas: naoResolvidas, activos_no_public: publicBase.length });

// ── colisoes: nenhum sufixo existe nas duas marcas (medido 30/11; se aparecer, o portao mostra) ──
const dashBfr = new Set([...eHtml.corpo.matchAll(new RegExp(RE + '-([a-z0-9-]+)', 'g'))].map(m => m[1]));
const dashUni = new Set([...eHtml.corpo.matchAll(new RegExp(NOVA + '-([a-z0-9-]+)', 'g'))].map(m => m[1]));
const colisoes = [...dashBfr].filter(x => dashUni.has(x));
g('g17_nenhum_sufixo_de_classe_existe_nas_duas_marcas', colisoes.length === 0, { colisoes });

// ── escrita: so depois de todos os portoes verdes ──
if (total.falha > 0) aborta('portoes vermelhos antes da escrita — nada gravado');
mkdirSync(NOVO, { recursive: true });
writeFileSync(NOVO + '/index.html', rHtml.texto);
for (const [nome, txt] of Object.entries(derivados)) writeFileSync(NOVO + '/' + nome, txt);
writeFileSync(NOVO + '/' + LOGO_PARA, logoBytes);
writeFileSync(NOVO + '/sw-v4-renomeado.js', sw147);
const certidao = {
  programa: 'scripts/p229-deriva-v147-renome.mjs',
  em: new Date().toISOString(),
  base: { directorio: BASE, workerMd5: CERT.workerMd5, htmlMd5: CERT.htmlMd5, swMd5: CERT.swMd5, cacheLabel: CERT.cacheLabel },
  derivado: {
    index_html: { bytes: B(rHtml.texto), md5: md5(rHtml.texto), delta_bytes: rHtml.deltaMedido },
    js: Object.fromEntries(Object.entries(derivados).map(([k, v]) => [k, { bytes: B(v), md5: md5(v) }])),
    sw: { bytes: B(sw147), md5: md5(sw147), cacheLabel: ETQ_147 },
    logo: { nome: LOGO_PARA, bytes: logoBytes.length, md5: md5(logoBytes) },
  },
  fases_da_shell: rHtml.fases,
  censo_pos_shell: cHtml,
  excecao: { dominio_de_infra: DOM, ocorrencias_shell: 2, ocorrencias_csp: 2, csp_byte_a_byte: true },
  refs: { antigas: [], uniesco: refsNovas.length, mapa: Object.fromEntries(mapaAtivos) },
  compilacao: { shell_blocos: cbNovo.blocos, shell_falhas: cbNovo.falhas.length, js_activos: 3 },
  portoes: total.ok + '/' + total.falha,
  veredito: 'P229_V147_DERIVADA',
};
writeFileSync(NOVO + '/certidao-v147.json', JSON.stringify(certidao, null, 2));
writeFileSync(EV, JSON.stringify({ ...certidao, portoesDetalhados: portoes }, null, 2));
console.log('P229_V147_DERIVADA ' + total.ok + '/' + total.falha + ' · shell ' + B(rHtml.texto) + ' B ' + md5(rHtml.texto) + ' (delta ' + rHtml.deltaMedido + ') · sw ' + ETQ_147 + ' · blocos ' + cbNovo.blocos + '/falhas ' + cbNovo.falhas.length);
