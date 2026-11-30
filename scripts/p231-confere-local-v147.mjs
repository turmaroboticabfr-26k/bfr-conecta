#!/usr/bin/env node
// P231b — CONFERIDOR DA PROVA LOCAL DA v147 (30/11). Le o registo do servidor, o jsonl de pedidos, a medida
// do browser e o embed do worker do bundle; classifica cada ocorrencia residual da marca antiga e escreve a
// evidencia. A regra: nenhuma ocorrencia fica sem classe — o que sobrar sem nome derruba o portao.
// Uso: P231_SUF=<suf> node scripts/p231-confere-local-v147.mjs
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const DIR = 'C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta';
const SUF = String(process.env.P231_SUF || '').trim();
if (!/^[a-z0-9]{2,12}$/.test(SUF)) throw new Error('ABORTA: P231_SUF em falta ou com forma inesperada');
const REG = DIR + '/evidence/p231-servidor-v147-' + SUF + '.json';
const LOG = DIR + '/evidence/p231-pedidos-v147-' + SUF + '.jsonl';
const BRW = DIR + '/evidence/p231-medida-browser-v147-' + SUF + '.json';
const EV = DIR + '/evidence/p231-prova-local-v147-' + SUF + '.json';
const BUNDLE = DIR + '/worker-deploy-v147-renome-uniesco';
for (const f of [REG, LOG, BRW, BUNDLE + '/worker.mjs', BUNDLE + '/esperado-v147.json']) if (!existsSync(f)) throw new Error('ABORTA: falta em disco ' + f.replace(DIR + '/', ''));
if (existsSync(EV)) throw new Error('ABORTA: ' + EV.replace(DIR + '/', '') + ' existe — use outro sufixo');

const CH = (...c) => String.fromCharCode(...c);
const RE = CH(98, 102, 114);
const NOVA = 'uniesco';
const md5 = (b) => createHash('md5').update(Buffer.isBuffer(b) ? b : Buffer.from(String(b))).digest('hex');
const B = (s) => Buffer.byteLength(s);
const PECA_TXT = readFileSync(fileURLToPath(import.meta.url), 'utf8');

const reg = JSON.parse(readFileSync(REG, 'utf8'));
const esperado = JSON.parse(readFileSync(BUNDLE + '/esperado-v147.json', 'utf8'));
const brwLido = JSON.parse(readFileSync(BRW, 'utf8'));
const brw = typeof brwLido === 'string' ? JSON.parse(brwLido) : brwLido;
const pedidos = readFileSync(LOG, 'utf8').split('\n').filter((l) => l.trim()).map((l) => JSON.parse(l));
const workerTxt = readFileSync(BUNDLE + '/worker.mjs', 'utf8');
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
const eHtml = extrai(workerTxt, 'const HTML = ');
if (!eHtml) throw new Error('ABORTA: embed HTML nao extraivel do worker do bundle');
const html = eHtml.corpo;

const portoes = {};
const total = { ok: 0, falha: 0 };
const checa = (nome, passou, detalhe) => { portoes[nome] = { passou: passou === true, detalhe }; total[passou === true ? 'ok' : 'falha'] += 1; };

// c1 — o servidor serviu o embed do bundle e o embed e o que o p230 certificou
checa('c1_o_servidor_serviu_o_embed_do_bundle_certificado', reg.veredito === 'P231_SERVIDOR_OK' && reg.html_servido.md5 === md5(html) && reg.html_servido.bytes === B(html) && esperado.htmlMd5 === md5(html) && esperado.htmlBytes === B(html), { servidor: reg.html_servido, certidao_p230: { htmlMd5: esperado.htmlMd5, htmlBytes: esperado.htmlBytes } });

// c2 — o log de pedidos: '/' com os bytes do embed; activos sao os do public; 404 so nas classes nomeadas
const daRaiz = pedidos.filter((p) => p.caminho.split('?')[0] === '/');
const raizOk = daRaiz.length >= 1 && daRaiz.every((p) => p.status === 200 && p.bytes === B(html));
const activos = pedidos.filter((p) => p.caminho.split('?')[0] !== '/' && p.status === 200);
const activosNomes = [...new Set(activos.map((p) => p.caminho.split('?')[0].replace(/^\/+/, '')))];
const nomesPublic = new Set(Object.values(esperado.mapa_de_activos));
const activosForaDoMapa = activosNomes.filter((n) => !nomesPublic.has(n));
const os404 = pedidos.filter((p) => p.status === 404 && p.caminho.split('?')[0] !== '/');
const classe404 = (c) => {
  const so = c.split('?')[0];
  if (so === '/' + 'sw-v4.js') return 'sw_virtual_do_worker';
  if (so === '/cdn-cgi/rum') return 'beacon_da_borda_cloudflare';
  return 'INESPERADO';
};
const classes404 = [...new Set(os404.map((p) => classe404(p.caminho)))];
const jsTrocadosPedidos = activosNomes.filter((n) => n.endsWith('.js') && esperado.activos_trocados.includes(n));
const refsAntigasPedidas = pedidos.filter((p) => new RegExp('(^|/)' + RE + '-').test(p.caminho.split('?')[0]));
checa('c2_o_log_mostra_raiz_certa_activos_do_public_e_404_so_nas_classes_nomeadas', raizOk && activosForaDoMapa.length === 0 && classes404.every((c) => c !== 'INESPERADO') && refsAntigasPedidas.length === 0 && jsTrocadosPedidos.length === 3, { pedidos: pedidos.length, raiz: daRaiz.length, activos_200: activosNomes.length, activos_fora_do_mapa: activosForaDoMapa, os_404: os404.map((p) => p.caminho), classes_404: classes404, js_novos_pedidos: jsTrocadosPedidos, pedidos_com_marca_antiga_no_caminho: refsAntigasPedidas.map((p) => p.caminho) });

// c3 — a medida do browser: a pagina renderizou com a marca nova, os recursos novos carregaram e TODA a
// ocorrencia residual da marca antiga no HTML tem classe (nome_de_banco / global_do_codigo); "outro" = 0.
const T = RE;
const host = T + '-conecta.turmarobotic' + 'a' + T + '.workers.dev';
const hostRanges = [];
for (let j = html.indexOf(host); j >= 0; j = html.indexOf(host, j + 1)) hostRanges.push([j, j + host.length]);
const dentroDoHost = (i) => hostRanges.some(([a, b]) => i >= a && i < b);
const ocorrencias = [];
for (let i = html.indexOf(T); i >= 0; i = html.indexOf(T, i + 1)) ocorrencias.push(i);
const classes = { dentro_do_host_de_infra: 0, identificador_snake_case: 0, global_do_codigo: 0, outro: 0 };
const nomesNoBanco = new Set();
const globaisDoCodigo = new Set();
const amostrasOutro = [];
for (const i of ocorrencias) {
  if (dentroDoHost(i)) { classes.dentro_do_host_de_infra += 1; continue; }
  const jan = html.slice(Math.max(0, i - 80), i + 80);
  const antes = html.slice(Math.max(0, i - 2), i);
  const depois = html.slice(i + T.length, i + T.length + 40);
  const mSnake = /^_[a-z0-9]/.test(depois) && /^($|[^A-Za-z0-9_])/.test(antes.slice(-1));
  if (mSnake) {
    const nome = (T + depois).match(new RegExp('^' + T + '_[a-z0-9_]+'))[0];
    nomesNoBanco.add(nome); classes.identificador_snake_case += 1; continue;
  }
  if (antes.endsWith('__')) {
    const nome = (T + depois).match(new RegExp('^' + T + '[A-Za-z0-9_]*'))[0];
    globaisDoCodigo.add(nome); classes.global_do_codigo += 1; continue;
  }
  classes.outro += 1;
  if (amostrasOutro.length < 10) amostrasOutro.push(jan);
}
const somaClasses = classes.dentro_do_host_de_infra + classes.identificador_snake_case + classes.global_do_codigo + classes.outro;
const recursosNovos = (brw.recursos || []).map((r) => r.name.split('?')[0]);
const jsNovosCarregados = esperado.activos_trocados.filter((n) => n.endsWith('.js')).filter((n) => recursosNovos.includes(n));
checa('c3_a_pagina_renderiza_a_marca_nova_e_toda_a_ocorrencia_residual_tem_classe', brw.readyState === 'complete' && /^UNIESCO/.test(brw.title) && brw.og_site_name === 'UNIESCO' && jsNovosCarregados.length === 3 && recursosNovos.includes(esperado.activos_trocados.find((n) => n.endsWith('.png'))) && somaClasses === ocorrencias.length && classes.outro === 0, { titulo: brw.title, og: brw.og_site_name, readyState: brw.readyState, token_total_no_browser: brw.token_total, ocorrencias_no_embed: ocorrencias.length, classes, soma_classes: somaClasses, nomes_no_banco: [...nomesNoBanco].sort(), globais_do_codigo: [...globaisDoCodigo].sort(), amostras_outro: amostrasOutro, js_novos_carregados: jsNovosCarregados, recursos: brw.recursos });

const out = {
  veredito: (total.falha === 0 ? 'P231_PROVA_LOCAL_OK ' : 'P231_PROVA_LOCAL_VERMELHO ') + total.ok + '/' + total.falha,
  em: new Date().toISOString(), sufixo: SUF, programa: 'scripts/p231-confere-local-v147.mjs',
  emissor_bytes: B(PECA_TXT), emissor_md5: md5(PECA_TXT), publicado: false,
  fonte_do_servidor: REG.replace(DIR + '/', ''), log: LOG.replace(DIR + '/', ''), medida_do_browser: BRW.replace(DIR + '/', ''),
  o_que_prova: 'que o bundle v147, servido do disco, entrega a shell certificada e que o browser a renderiza com a marca nova; e que cada ocorrencia em MINUSCULAS da marca antiga no HTML tem classe nomeada — nada fica sem nome (a familia em maiusculas e medida a parte pelo p232)',
  o_que_NAO_prova: 'o comportamento no ar depois do deploy (pos-deploy), nem o service worker local (e virtual do worker e falha aqui por construcao), nem as rotas autenticadas, nem a familia em MAIUSCULAS da marca antiga (p232)',
  classes_residuais: { dentro_do_host_de_infra: classes.dentro_do_host_de_infra, identificador_snake_case: classes.identificador_snake_case, global_do_codigo: classes.global_do_codigo, outro: classes.outro },
  nomes_no_banco: [...nomesNoBanco].sort(), globais_do_codigo: [...globaisDoCodigo].sort(),
  pedidos: pedidos.length, os_404: os404.map((p) => ({ caminho: p.caminho, classe: classe404(p.caminho) })),
  browser: { titulo: brw.title, og: brw.og_site_name, sw_api: brw.sw_api, sw_controlador: brw.sw_controlador },
  portoes, total,
};
writeFileSync(EV, JSON.stringify(out, null, 2) + '\n');
console.log(out.veredito + ' — pedidos=' + pedidos.length + ' · 404=' + JSON.stringify(out.os_404) + ' · residuo: host=' + classes.dentro_do_host_de_infra + ' snake=' + classes.identificador_snake_case + ' globais=' + classes.global_do_codigo + ' outro=' + classes.outro + ' · titulo=' + JSON.stringify(brw.title));
process.exit(total.falha === 0 ? 0 : 1);
