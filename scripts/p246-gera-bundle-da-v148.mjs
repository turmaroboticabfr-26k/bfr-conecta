// p246-gera-bundle-da-v148.mjs
// Pergunta desta peca: o bundle da v148 e a base da v147 com dois corpos trocados (a shell e a etiqueta do
// service worker) e mais nenhum byte alterado? Quem responde e a igualdade byte a byte, nunca a intencao.
//
// Regras da casa que a peca cumpre:
//  - nenhuma cifra lembrada: a etiqueta velha le-se do embed do SW da base e a nova vem do campo `versao` da
//    certidao do p244; se alguma nao se ler, a peca aborta em vez de julgar com numero de cabeca;
//  - os conjuntos vem de readdir, nao de listas dactilografadas (o numero de activos e impresso, nao asserido);
//  - cada portao tem negativo atingivel, provado no selfteste com fixtures -- o verde vazio nao e prova;
//  - nada se escreve enquanto os portoes de leitura nao estiverem todos verdes, e o directorio novo nao pode
//    existir antes da corrida (nunca se escreve por cima dum bundle);
//  - 0 deploy, 0 publicacao, 0 DDL, 0 escrita no banco, 0 mint, 0 push.
import { existsSync, mkdirSync, copyFileSync, readFileSync, readdirSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { Script } from 'node:vm';

const REPO = process.cwd();
const argv = process.argv.slice(2);
const flag = (nome, defeto) => {
  const m = argv.find((a) => a.indexOf('--' + nome + '=') === 0);
  return m ? m.slice(nome.length + 3) : defeto;
};
const SELFTESTE = argv.includes('--selfteste');
const SUFIXO = flag('sufixo', 'sm109v');
const BASE = flag('base', 'worker-deploy-v147-renome-uniesco');
const CAND = flag('candidata', 'bfr-candidata-v148-produto-uniesco');
const NOVO = flag('novo', 'worker-deploy-v148-produto-uniesco');
const REGISTO_AR = flag('ar', 'evidence/p206-activos-do-ar-por-http-sm109n.json');
const REGISTO_P244 = flag('registo-p244', 'evidence/p244-derivacao-da-v148-sm109h.json');
const ESPERADO_BASE = flag('esperado', join(BASE, 'esperado-v147.json'));
const MARCA = 'uniesco';
const PECA = 'scripts/p246-gera-bundle-da-v148.mjs';

const md5 = (b) => createHash('md5').update(b).digest('hex');
// B mede conteudo, Bf mede ficheiro. A regua unica que aceitava os dois (Buffer.byteLength do proprio
// caminho quando o argumento era string) gravou cascaBytes 139, manifestoBytes 118 e emissor_bytes 99 no
// registo sm109x: eram comprimentos de caminho. O p19 cross-checka os quatro campos por outra rota.
const B = (conteudo) => Buffer.byteLength(conteudo);
const Bf = (caminho) => statSync(caminho).size;
// A cifra so vale se bater com o tamanho lido do ficheiro por outra rota. igual_ao_len_do_caminho nomeia
// a firma do defeito do sm109x em vez de assentar um booleano sem causa.
const confere_bytes = (rows) => rows.map((r) => {
  const real = statSync(r.caminho).size;
  return { campo: r.campo, no_registo: r.valor, no_disco: real, bate: r.valor === real, igual_ao_len_do_caminho: r.valor === Buffer.byteLength(r.caminho) };
});
const n = (s, agulha) => (s.split(agulha).length - 1);
const le = (caminho, chaves) => {
  if (!existsSync(caminho)) throw new Error('ABORTA: ' + caminho + ' nao existe em disco');
  const j = JSON.parse(readFileSync(caminho, 'utf8'));
  const faltam = (chaves || []).filter((k) => j[k] === undefined);
  if (faltam.length) throw new Error('ABORTA: ' + caminho + ' nao declara ' + faltam.join(',') + ' -- as chaves lidas sao ' + Object.keys(j).join(','));
  return j;
};
// Os tres embeds sao literais de aspas duplas JSON; o leitor varre escapes para nao cortar num \" do meio.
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
  return { ini: aspa + 1, fim: k, corpo: JSON.parse(src.slice(aspa, k + 1)) };
}
const esqueleto = (src, spans) => {
  const ord = spans.slice().sort((a, b) => a.ini - b.ini);
  let s = '', i = 0;
  for (const sp of ord) { s += src.slice(i, sp.ini) + '@@' + sp.nome + '@@'; i = sp.fim; }
  return s + src.slice(i);
};
const escapados = (s) => [...s].filter((c) => c === '"' || c === '\\' || c === '\n' || c === '\r' || c === '\t').length;
const refsDaShell = (s) => [...new Set([...s.matchAll(/(?:src|href)="([^"]+)"/g)].map((m) => m[1]).filter((u) => !/^[a-z][a-z0-9+.-]*:/i.test(u) && u.indexOf('${') < 0).map((u) => u.split('?')[0].split('#')[0]).filter((u) => u !== '' && u !== './'))];

function constroi(baseTxt, embeds, produto, swNovo) {
  const spans = [{ nome: 'CSP', span: embeds.CSP }, { nome: 'SW', span: embeds.SW }, { nome: 'HTML', span: embeds.HTML }].sort((a, b) => a.span.ini - b.span.ini);
  const novos = { CSP: embeds.CSP.corpo, SW: swNovo, HTML: produto };
  let out = '', cursor = 0;
  // ini/fim dao-se por dentro das aspas: o corte tem de as incluir, senao o JSON.stringify ajunta
  // as suas por cima e o embed fica duplamente citado (o fixture do selfteste apanhou isso).
  for (const sp of spans) { out += baseTxt.slice(cursor, sp.span.ini - 1) + JSON.stringify(novos[sp.nome]); cursor = sp.span.fim + 1; }
  return out + baseTxt.slice(cursor);
}

// ---- os portoes, puros sobre um contexto: assim cada um tem negativo provavel no selfteste
function portoes(ctx) {
  const saida = [];
  const checa = (nome, ok, detalhe) => saida.push({ nome, ok: ok === true, detalhe });
  const E = ctx.esperado, AR = ctx.ar, CERT = ctx.cert, base = ctx.base, cand = ctx.cand;
  const chavesEsperadas = ['workerMd5', 'workerBytes', 'htmlMd5', 'htmlBytes', 'swMd5', 'swBytes', 'cacheLabel', 'manifestoMd5', 'manifestoBytes', 'cascaMd5', 'cascaBytes'];
  checa('p1_o_esperado_da_base_declara_as_reguas_que_a_peca_usa', chavesEsperadas.every((k) => E[k] !== undefined), { chaves_lidas: Object.keys(E).length, ausentes: chavesEsperadas.filter((k) => E[k] === undefined) });
  checa('p2_a_base_e_o_worker_que_o_esperado_certificou', md5(base.txt) === E.workerMd5 && B(base.txt) === E.workerBytes && md5(base.txt + '/*X*/') !== E.workerMd5, { lido: { md5: md5(base.txt), bytes: B(base.txt) }, esperado: { md5: E.workerMd5, bytes: E.workerBytes } });
  checa('p3_a_shell_da_base_e_a_que_o_ar_devolve_hoje', md5(base.embeds.HTML.corpo) === E.htmlMd5 && B(base.embeds.HTML.corpo) === E.htmlBytes && md5(base.embeds.HTML.corpo) === AR.shell.md5 && B(base.embeds.HTML.corpo) === AR.shell.bytes && AR.total.falha === 0 && String(AR.veredito || '').indexOf('P206_AR_OK') === 0, { embed: { md5: md5(base.embeds.HTML.corpo), bytes: B(base.embeds.HTML.corpo) }, ar: AR.shell, ar_veredito: AR.veredito, ar_falha: AR.total.falha, esperado: { md5: E.htmlMd5, bytes: E.htmlBytes }, etiqueta_do_ar: AR.versao_no_ar });
  checa('p4_a_etiqueta_velha_so_aparece_uma_vez_no_worker_e_a_nova_zero', n(base.txt, ctx.etiquetaBase) === 1 && n(base.txt, ctx.etiquetaNova) === 0 && n(base.embeds.SW.corpo, "'" + ctx.etiquetaBase + "'") === 1, { worker_etiqueta_velha: n(base.txt, ctx.etiquetaBase), worker_etiqueta_nova: n(base.txt, ctx.etiquetaNova), sw_etiqueta_velha: n(base.embeds.SW.corpo, "'" + ctx.etiquetaBase + "'"), etiqueta_velha: ctx.etiquetaBase, etiqueta_nova: ctx.etiquetaNova });
  const R = ctx.reg;
  const verdes = Array.isArray(R.portoes) ? R.portoes.filter((p) => p.ok === true).length : 0;
  checa('p5_a_certidao_e_o_registo_do_p244_batem_com_a_base_do_ar_e_com_o_produto_do_disco_e_nada_publicado', CERT.gerada_por === R.peca && String(R.veredito).indexOf('P244') === 0 && String(R.veredito).indexOf('VERMELHO') < 0 && Array.isArray(R.portoes) && R.portoes.length > 0 && verdes === R.portoes.length && CERT.publicada === false && CERT.emissor_md5 === R.emissor_md5 && R.emissor_md5 === ctx.emissor_p244_md5_lido && R.certidao.md5 === ctx.certidao_md5_lido && R.base.md5 === md5(base.embeds.HTML.corpo) && CERT.derivada_de.md5 === md5(base.embeds.HTML.corpo) && CERT.derivada_de.bytes === B(base.embeds.HTML.corpo) && CERT.produto.md5 === cand.index.md5 && CERT.produto.bytes === cand.index.bytes && R.saida.index_html.md5 === cand.index.md5 && R.saida.index_html.bytes === cand.index.bytes, { peca_do_registo: R.peca, gerada_por: CERT.gerada_por, veredito_do_p244: R.veredito, portoes_verdes: verdes + '/' + R.portoes.length, publicada_na_certidao: CERT.publicada, emissor_md5: { na_certidao: CERT.emissor_md5, no_registo: R.emissor_md5, no_disco: ctx.emissor_p244_md5_lido }, certidao_md5: { no_registo: R.certidao.md5, lido_do_disco: ctx.certidao_md5_lido }, base_no_registo: R.base, certidao_base: CERT.derivada_de, embed_da_base: { md5: md5(base.embeds.HTML.corpo), bytes: B(base.embeds.HTML.corpo) }, certidao_produto: CERT.produto, saida_no_registo: R.saida.index_html, disco_produto: cand.index });
  checa('p6_o_numero_da_etiqueta_nova_ve_da_certidao_e_e_o_seguinte', ctx.numeroBase === Number(ctx.numeroCertidao) - 1 && ctx.etiquetaNova === MARCA + '-conecta-v' + ctx.numeroCertidao && ctx.numeroNovo === Number(ctx.numeroCertidao), { lido_da_base: ctx.etiquetaBase, numero_base: ctx.numeroBase, numero_da_certidao: ctx.numeroCertidao, etiqueta_nova: ctx.etiquetaNova });
  checa('p7_os_activos_da_candidata_sao_um_subconjunto_byte_identico_do_public_da_base', cand.activos.length > 0 && cand.activos.every((a) => a.iguais === true) && cand.activos.every((a) => a.na_base === true), { activos_na_base: base.activos.filter((a) => a.nome !== 'index.html').length, com_index_na_lista: base.activos.length, activos_na_candidata: cand.activos.length, nomes: cand.activos.map((a) => a.nome), fora_da_base: cand.activos.filter((a) => !a.na_base).map((a) => a.nome), divergentes: cand.activos.filter((a) => a.na_base && !a.iguais).map((a) => a.nome), nota: 'a lista do p12 inclui o index.html; a contagem de activos exclue-o pelo nome, porque e o p14 que o proibe como activo' });
  checa('p8_o_sw_novo_e_a_troca_exacta_da_etiqueta_e_compila', ctx.sw === cand.sw.corpo.replace(ctx.etiquetaBase, ctx.etiquetaNova) && n(ctx.sw, ctx.etiquetaBase) === 0 && n(ctx.sw, "'" + ctx.etiquetaNova + "'") === 1 && B(ctx.sw) === B(base.embeds.SW.corpo) && ctx.swCompila === true && md5(ctx.sw + '/*X*/') !== md5(base.embeds.SW.corpo + '/*X*/'), { bytes_base: B(base.embeds.SW.corpo), bytes_novo: B(ctx.sw), velha_no_novo: n(ctx.sw, ctx.etiquetaBase), nova_no_novo: n(ctx.sw, "'" + ctx.etiquetaNova + "'"), igual_a_candidata: ctx.sw === cand.sw.corpo.replace(ctx.etiquetaBase, ctx.etiquetaNova), compila: ctx.swCompila });
  checa('p9_os_tres_embeds_reextraidos_batem', !!ctx.re.HTML && !!ctx.re.SW && !!ctx.re.CSP && md5(ctx.re.HTML.corpo) === cand.index.md5 && B(ctx.re.HTML.corpo) === cand.index.bytes && ctx.re.SW.corpo === ctx.sw && ctx.re.CSP.corpo === base.embeds.CSP.corpo && JSON.stringify(base.embeds.CSP.corpo) === base.txt.slice(base.embeds.CSP.ini - 1, base.embeds.CSP.fim + 1), { html: ctx.re.HTML ? md5(ctx.re.HTML.corpo) : null, esperado_html: cand.index.md5, sw_igual: !!ctx.re.SW && ctx.re.SW.corpo === ctx.sw, csp_igual: !!ctx.re.CSP && ctx.re.CSP.corpo === base.embeds.CSP.corpo, csp_codificacao_byte_a_byte: !!ctx.re.CSP && JSON.stringify(base.embeds.CSP.corpo) === base.txt.slice(base.embeds.CSP.ini - 1, base.embeds.CSP.fim + 1) });
  checa('p10_fora_dos_tres_embeds_o_worker_e_byte_a_byte', md5(esqueleto(ctx.worker, ctx.spansNovo)) === ctx.esqueletoBase && md5(esqueleto(ctx.worker + ' /*X*/', ctx.spansNovo)) !== ctx.esqueletoBase, { antes: ctx.esqueletoBase, depois: md5(esqueleto(ctx.worker, ctx.spansNovo)) });
  checa('p11_os_deltas_fecham_por_regua', ctx.deltaWorker === ctx.deltaCodHtml + ctx.deltaCodSw && ctx.deltaCodHtml - ctx.deltaCruHtml === ctx.escapaHtml && ctx.deltaCodSw - ctx.deltaCruSw === ctx.escapaSw && ctx.deltaCruHtml === cand.index.bytes - B(base.embeds.HTML.corpo) && ctx.deltaCruHtml === CERT.produto.bytes - CERT.derivada_de.bytes && ctx.deltaCruSw === 0 && n(ctx.produto + '\\', '') - n(ctx.produto, '') === 1, { delta_worker: ctx.deltaWorker, delta_cod_html: ctx.deltaCodHtml, delta_cru_html: ctx.deltaCruHtml, delta_cod_sw: ctx.deltaCodSw, delta_cru_sw: ctx.deltaCruSw, escapados_html: ctx.escapaHtml, escapados_sw: ctx.escapaSw, delta_das_certidoes: CERT.produto.bytes - CERT.derivada_de.bytes });
  checa('p12_a_shell_nova_introduz_zero_referencias_por_resolver', ctx.refsNovasNaoResolvidas.length === 0 && ctx.refsAntigas.length === 0, { refs_na_shell: ctx.refsNovas.length, nao_resolvidas: ctx.refsNovasNaoResolvidas, fora_do_ambito: ctx.refsAntigas });
  return saida;
}

// ---- selfteste: o contexto bom verde e um vermelho por portao, mais quatro contra os eixos do p5
function fixture() {
  const shell = '<!doctype html>\n<html>\n<head>\n<title>v147</title>\n<script src="' + MARCA + '-app-logo.png"></script>\n<script src="' + MARCA + '-responsive-presentation.js"></script>\n</head>\n<body>\n<div id="x"></div>\n</body>\n</html>\n';
  const swBase = "const CACHE = '" + MARCA + '-conecta-v147\';\nconst PREFIX = \'' + MARCA + "-conecta-';\n";
  const csp = "default-src 'self'";
  const txt = 'const A = 1;\nconst CSP = ' + JSON.stringify(csp) + ';\nconst SW = ' + JSON.stringify(swBase) + ';\nconst HTML = ' + JSON.stringify(shell) + ';\nexport default { fetch() { return new Response(A); } };\n';
  const embeds = { CSP: extrai(txt, 'const CSP = '), SW: extrai(txt, 'const SW = '), HTML: extrai(txt, 'const HTML = ') };
  const produto = shell.replace('<title>v147</title>', '<title>v148</title>\n<script src="' + MARCA + '-teacher-audit.js"></script>');
  const activosBase = [{ nome: MARCA + '-app-logo.png', corpo: 'LOGO' }, { nome: MARCA + '-responsive-presentation.js', corpo: 'CASCA' }, { nome: MARCA + '-teacher-audit.js', corpo: 'AUDIT' }, { nome: 'manifest.json', corpo: '{}' }, { nome: MARCA + '-icon-192.png', corpo: 'ICON' }];
  const ctx = {
    esperado: { workerMd5: md5(txt), workerBytes: B(txt), htmlMd5: md5(shell), htmlBytes: B(shell), swMd5: md5(swBase), swBytes: B(swBase), cacheLabel: MARCA + '-conecta-v147', manifestoMd5: 'x', manifestoBytes: 1, cascaMd5: md5('CASCA'), cascaBytes: 5 },
    ar: { shell: { md5: md5(shell), bytes: B(shell) }, total: { falha: 0 }, veredito: 'P206_AR_OK 9/0', versao_no_ar: 'v147' },
    cert: { gerada_por: 'scripts/p244-derivador-da-v148-produto-uniesco.mjs', publicada: false, derivada_de: { md5: md5(shell), bytes: B(shell) }, produto: { md5: md5(produto), bytes: B(produto) }, versao: 'v148-candidata', emissor_md5: null, emissor_bytes: 73423, linhas_do_ledger: ['RM-4.1 / PEN-18', 'RM-2.8 / PEN-19', 'RM-2.1 / PEN-01'], operacoes: ['helper_dispatcher', 'menu_ouvinte'] },
    reg: { peca: 'scripts/p244-derivador-da-v148-produto-uniesco.mjs', veredito: 'P244_VERDE', portoes: [{ nome: 'a', ok: true }, { nome: 'b', ok: true }], emissor_md5: null, base: { md5: md5(shell), bytes: B(shell) }, saida: { index_html: { md5: md5(produto), bytes: B(produto) } }, certidao: { nome: 'certidao-v148.json', md5: null }, inversao: { bate: true } },
    base: { txt, embeds, activos: activosBase.concat([{ nome: 'index.html', corpo: shell }]) },
    cand: { index: { md5: md5(produto), bytes: B(produto) }, sw: { corpo: swBase }, activos: activosBase.slice(0, 3).map((a) => ({ nome: a.nome, iguais: true, na_base: true })) },
    etiquetaBase: MARCA + '-conecta-v147',
    etiquetaNova: MARCA + '-conecta-v148',
    numeroBase: 147,
    numeroCertidao: '148',
    numeroNovo: 148,
    produto,
  };
  // as duas pegadas do p244 dao-se por valor fixo: no fixture nao ha ficheiro em disco, mas o portao
  // exige que os tres lados (certidao, registo, disco) nomeiem o mesmo digest.
  ctx.emissor_p244_md5_lido = md5('p244-script-fixture');
  ctx.cert.emissor_md5 = ctx.emissor_p244_md5_lido;
  ctx.reg.emissor_md5 = ctx.emissor_p244_md5_lido;
  ctx.certidao_md5_lido = md5('certidao-v148-fixture');
  ctx.reg.certidao.md5 = ctx.certidao_md5_lido;
  ctx.sw = ctx.cand.sw.corpo.replace(ctx.etiquetaBase, ctx.etiquetaNova);
  try { new Script(ctx.sw); ctx.swCompila = true; } catch (e) { ctx.swCompila = false; }
  ctx.worker = constroi(ctx.base.txt, ctx.base.embeds, ctx.produto, ctx.sw);
  ctx.re = { CSP: extrai(ctx.worker, 'const CSP = '), SW: extrai(ctx.worker, 'const SW = '), HTML: extrai(ctx.worker, 'const HTML = ') };
  ctx.spansNovo = [{ nome: 'CSP', ini: ctx.re.CSP.ini, fim: ctx.re.CSP.fim }, { nome: 'SW', ini: ctx.re.SW.ini, fim: ctx.re.SW.fim }, { nome: 'HTML', ini: ctx.re.HTML.ini, fim: ctx.re.HTML.fim }];
  ctx.esqueletoBase = md5(esqueleto(ctx.base.txt, [{ nome: 'CSP', ini: embeds.CSP.ini, fim: embeds.CSP.fim }, { nome: 'SW', ini: embeds.SW.ini, fim: embeds.SW.fim }, { nome: 'HTML', ini: embeds.HTML.ini, fim: embeds.HTML.fim }]));
  ctx.deltaWorker = B(ctx.worker) - B(ctx.base.txt);
  ctx.deltaCruHtml = B(ctx.produto) - B(ctx.base.embeds.HTML.corpo);
  ctx.deltaCodHtml = B(JSON.stringify(ctx.produto)) - B(JSON.stringify(ctx.base.embeds.HTML.corpo));
  ctx.deltaCruSw = B(ctx.sw) - B(ctx.base.embeds.SW.corpo);
  ctx.deltaCodSw = B(JSON.stringify(ctx.sw)) - B(JSON.stringify(ctx.base.embeds.SW.corpo));
  ctx.escapaHtml = escapados(ctx.produto) - escapados(ctx.base.embeds.HTML.corpo);
  ctx.escapaSw = escapados(ctx.sw) - escapados(ctx.base.embeds.SW.corpo);
  ctx.refsNovas = refsDaShell(ctx.produto);
  const nomes = new Set(ctx.base.activos.map((a) => a.nome));
  ctx.refsNovasNaoResolvidas = ctx.refsNovas.filter((r) => !nomes.has(r.replace(/^\/+/, '')));
  ctx.refsAntigas = ctx.refsNovas.filter((r) => r.indexOf('bfr-') === 0);
  return ctx;
}

function selfteste() {
  const bom = fixture();
  const vermelhosEsperados = [
    ['p2_base_nao_e_a_certificada', (c) => { c.base.txt = c.base.txt + '/*Z*/'; }],
    ['p3_shell_nao_e_a_do_ar', (c) => { c.ar.shell = { md5: 'mudado', bytes: 1 }; }],
    ['p4_etiqueta_duplicada', (c) => { c.base.txt = c.base.txt.replace('const A = 1;', "const A = '" + c.etiquetaBase + "';"); c.esperado.workerMd5 = md5(c.base.txt); c.esperado.workerBytes = B(c.base.txt); const e = { CSP: extrai(c.base.txt, 'const CSP = '), SW: extrai(c.base.txt, 'const SW = '), HTML: extrai(c.base.txt, 'const HTML = ') }; c.base.embeds = e; c.esqueletoBase = md5(esqueleto(c.base.txt, [{ nome: 'CSP', ini: e.CSP.ini, fim: e.CSP.fim }, { nome: 'SW', ini: e.SW.ini, fim: e.SW.fim }, { nome: 'HTML', ini: e.HTML.ini, fim: e.HTML.fim }])); }],
    ['p1_esperado_sem_regua', (c) => { c.esperado = Object.assign({}, c.esperado); delete c.esperado.cascaMd5; }],
    ['p5_registo_do_p244_com_portao_vermelho', (c) => { c.reg.portoes[1].ok = false; c.reg.veredito = 'P244_VERDE'; }],
    ['p5_certidao_de_outra_peca', (c) => { c.reg.peca = 'scripts/p999-outra.mjs'; }],
    ['p5_pegada_do_emissor_divergente', (c) => { c.emissor_p244_md5_lido = md5('p244-script-mudado'); }],
    ['p5_produto_difere_do_disco', (c) => { c.reg.saida.index_html.bytes = c.reg.saida.index_html.bytes + 9; }],
    ['p6_numero_nao_consecutivo', (c) => { c.numeroCertidao = '151'; c.etiquetaNova = MARCA + '-conecta-v151'; }],
    ['p7_activo_diferente', (c) => { c.cand.activos[0].iguais = false; }],
    ['p8_sw_nao_e_a_troca', (c) => { c.sw = c.sw + '\nconst X = 1;'; c.worker = constroi(c.base.txt, c.base.embeds, c.produto, c.sw); const r = { CSP: extrai(c.worker, 'const CSP = '), SW: extrai(c.worker, 'const SW = '), HTML: extrai(c.worker, 'const HTML = ') }; c.re = r; c.spansNovo = [{ nome: 'CSP', ini: r.CSP.ini, fim: r.CSP.fim }, { nome: 'SW', ini: r.SW.ini, fim: r.SW.fim }, { nome: 'HTML', ini: r.HTML.ini, fim: r.HTML.fim }]; c.deltaCodSw = B(c.sw) - B(c.base.embeds.SW.corpo); c.deltaCruSw = c.deltaCodSw; c.escapaSw = 0; c.deltaWorker = B(c.worker) - B(c.base.txt); }],
    ['p9_embed_nao_reextraiavel', (c) => { c.re.HTML = null; }],
    ['p10_byte_fora_dos_embeds', (c) => { c.worker = c.worker + '\n/*extra*/'; }],
    ['p11_delta_mexido', (c) => { c.cert.produto = { md5: c.cert.produto.md5, bytes: c.cert.produto.bytes + 7 }; }],
    ['p12_referencia_por_resolver', (c) => { c.refsNovasNaoResolvidas = ['falta.js']; }],
  ];
  const relatorio = [];
  const falhas = [];
  const bomLista = portoes(bom);
  const bomVerdes = bomLista.filter((p) => p.ok).map((p) => p.nome);
  if (bomVerdes.length !== bomLista.length) falhas.push('o contexto bom nao deu verde em todos os portoes: ' + JSON.stringify(bomLista.filter((p) => !p.ok)));
  for (const [nome, mexe] of vermelhosEsperados) {
    const c = fixture();
    mexe(c);
    const lista = portoes(c);
    const vermelhos = lista.filter((p) => !p.ok).map((p) => p.nome);
    const alvo = nome.split('_')[0];
    const atingiu = vermelhos.some((v) => v.indexOf(alvo + '_') === 0);
    relatorio.push({ fixture: nome, vermelhos, atingiu_alvo: atingiu, contagem: vermelhos.length });
    if (!atingiu) falhas.push('o fixture ' + nome + ' nao atingiu o portao ' + alvo + ' (deu: ' + (vermelhos.join(',') || 'nenhum') + ')');
  }
  // Guarda da classe que o sm109x deixou passar: a mesma confere_bytes corrida sobre um ficheiro real, com
  // o valor certo (zero divergentes) e com o comprimento do caminho (um divergente com a firma nomeada).
  const camPeca = join(REPO, PECA);
  const bytesCertos = confere_bytes([{ campo: 'peca', valor: statSync(camPeca).size, caminho: camPeca }])[0];
  const bytesDeCaminho = confere_bytes([{ campo: 'peca', valor: Buffer.byteLength(camPeca), caminho: camPeca }])[0];
  if (statSync(camPeca).size === Buffer.byteLength(camPeca)) falhas.push('a guarda de bytes nao tem dente: tamanho do ficheiro e comprimento do caminho coincidem para ' + PECA);
  if (bytesCertos.bate !== true) falhas.push('a guarda de bytes chumbou o valor lido do ficheiro: ' + JSON.stringify(bytesCertos));
  if (bytesDeCaminho.bate !== false || bytesDeCaminho.igual_ao_len_do_caminho !== true) falhas.push('a guarda de bytes nao apanhou a firma do defeito: ' + JSON.stringify(bytesDeCaminho));
  const registo = { peca: PECA, modo: 'selfteste', em: new Date().toISOString(), portoes_no_contexto_bom: bomLista.length, verdes_no_contexto_bom: bomVerdes.length, fixtures: relatorio.length, vermelhos_por_fixture: relatorio.map((r) => r.fixture + '=' + r.contagem), guarda_de_bytes: { dente: statSync(camPeca).size !== Buffer.byteLength(camPeca), com_valor_de_ficheiro: bytesCertos, com_valor_de_caminho: bytesDeCaminho }, falhas, veredito: falhas.length ? 'P246_SELFTESTE_VERMELHO' : 'P246_SELFTESTE_OK' };
  console.log(JSON.stringify(registo, null, 2));
  if (falhas.length) process.exit(1);
  return;
}

// ---- corrida real: ler, medir, portoes, so entao escrever
if (SELFTESTE) { selfteste(); process.exit(0); }
const abs = (p) => (p.indexOf('/') === 0 || /^[a-zA-Z]:/.test(p) ? p : join(REPO, p));
const E = le(abs(ESPERADO_BASE), ['workerMd5', 'workerBytes', 'htmlMd5', 'htmlBytes', 'swMd5', 'swBytes', 'cacheLabel', 'manifestoMd5', 'manifestoBytes', 'cascaMd5', 'cascaBytes']);
const AR = le(abs(REGISTO_AR), ['shell', 'veredito', 'total', 'versao_no_ar']);
const certCaminho = join(abs(CAND), 'certidao-v148.json');
const CERT = le(certCaminho, ['gerada_por', 'publicada', 'derivada_de', 'produto', 'versao', 'emissor_md5', 'emissor_bytes', 'linhas_do_ledger', 'operacoes']);
const REG = le(abs(REGISTO_P244), ['peca', 'veredito', 'portoes', 'emissor_md5', 'emissor_bytes', 'base', 'saida', 'certidao', 'inversao']);
const baseDir = abs(BASE);
const candDir = abs(CAND);
const novoDir = abs(NOVO);
const baseTxt = readFileSync(join(baseDir, 'worker.mjs'), 'utf8');
const embeds = { CSP: extrai(baseTxt, 'const CSP = '), SW: extrai(baseTxt, 'const SW = '), HTML: extrai(baseTxt, 'const HTML = ') };
if (!embeds.CSP || !embeds.SW || !embeds.HTML) throw new Error('ABORTA: os tres embeds nao sao extraiveis da base -- a peca morre antes de escrever seja o que for');
const mEtq = /'([a-z]+-conecta-v(\d+))'/.exec(embeds.SW.corpo);
if (!mEtq) throw new Error('ABORTA: nao li a etiqueta de cache no embed do SW da base -- o p6 nao pode julgar com um numero lembrado');
const etiquetaBase = mEtq[1], numeroBase = Number(mEtq[2]);
const mVer = /^v(\d+)/.exec(String(CERT.versao));
if (!mVer) throw new Error('ABORTA: o campo versao da certidao (' + CERT.versao + ') nao nomeia um numero de versao');
const numeroCertidao = mVer[1];
const etiquetaNova = MARCA + '-conecta-v' + numeroCertidao;
if (existsSync(novoDir)) throw new Error('ABORTA: ' + NOVO + ' ja existe -- nunca se escreve por cima dum bundle; use --novo= com outro nome');
// Os activos leem-se em bruto: um png passado por 'utf8' ja nao e o mesmo byte (as sequencias invalidas
// viram U+FFFD) e a candidata daria divergencia falsa -- o vermelho do sm109w foi da regua, nao do produto.
const paraBuffer = (x) => (Buffer.isBuffer(x) ? x : Buffer.from(String(x), 'utf8'));
const activosBase = readdirSync(join(baseDir, 'public')).filter((f) => statSync(join(baseDir, 'public', f)).isFile()).map((nome) => ({ nome, corpo: readFileSync(join(baseDir, 'public', nome)) }));
const candFiles = readdirSync(candDir).filter((f) => statSync(join(candDir, f)).isFile() && f !== 'index.html' && !/^certidao-/.test(f) && f !== 'sw-v4-renomeado.js');
const candAct = candFiles.map((nome) => {
  const b = readFileSync(join(candDir, nome));
  const daBase = activosBase.find((a) => a.nome === nome);
  return { nome, iguais: !!daBase && paraBuffer(daBase.corpo).equals(paraBuffer(b)), na_base: !!daBase };
});
if (candAct.some((a) => !a.na_base)) throw new Error('ABORTA: a candidata traz activos que nao existem no public da base: ' + candAct.filter((a) => !a.na_base).map((a) => a.nome).join(','));
const produtoTxt = readFileSync(join(candDir, 'index.html'), 'utf8');
const swCandTxt = readFileSync(join(candDir, 'sw-v4-renomeado.js'), 'utf8');
const ctx = {
  esperado: E, ar: AR, cert: CERT, reg: REG,
  certidao_md5_lido: md5(readFileSync(certCaminho)),
  emissor_p244_md5_lido: md5(readFileSync(join(REPO, REG.peca))),
  base: { txt: baseTxt, embeds, activos: activosBase.concat([{ nome: 'index.html', corpo: produtoTxt }]) },
  cand: { index: { md5: md5(produtoTxt), bytes: B(produtoTxt) }, sw: { corpo: swCandTxt }, activos: candAct },
  etiquetaBase, etiquetaNova, numeroBase, numeroCertidao, numeroNovo: Number(numeroCertidao),
  produto: produtoTxt,
};
ctx.sw = ctx.cand.sw.corpo.replace(ctx.etiquetaBase, ctx.etiquetaNova);
try { new Script(ctx.sw); ctx.swCompila = true; } catch (e) { ctx.swCompila = false; }
ctx.worker = constroi(ctx.base.txt, ctx.base.embeds, ctx.produto, ctx.sw);
ctx.re = { CSP: extrai(ctx.worker, 'const CSP = '), SW: extrai(ctx.worker, 'const SW = '), HTML: extrai(ctx.worker, 'const HTML = ') };
ctx.spansNovo = ctx.re.CSP ? [{ nome: 'CSP', ini: ctx.re.CSP.ini, fim: ctx.re.CSP.fim }, { nome: 'SW', ini: ctx.re.SW.ini, fim: ctx.re.SW.fim }, { nome: 'HTML', ini: ctx.re.HTML.ini, fim: ctx.re.HTML.fim }] : [];
ctx.esqueletoBase = md5(esqueleto(baseTxt, [{ nome: 'CSP', ini: embeds.CSP.ini, fim: embeds.CSP.fim }, { nome: 'SW', ini: embeds.SW.ini, fim: embeds.SW.fim }, { nome: 'HTML', ini: embeds.HTML.ini, fim: embeds.HTML.fim }]));
ctx.deltaWorker = B(ctx.worker) - B(ctx.base.txt);
ctx.deltaCruHtml = B(ctx.produto) - B(ctx.base.embeds.HTML.corpo);
ctx.deltaCodHtml = B(JSON.stringify(ctx.produto)) - B(JSON.stringify(ctx.base.embeds.HTML.corpo));
ctx.deltaCruSw = B(ctx.sw) - B(ctx.base.embeds.SW.corpo);
ctx.deltaCodSw = B(JSON.stringify(ctx.sw)) - B(JSON.stringify(ctx.base.embeds.SW.corpo));
ctx.escapaHtml = escapados(ctx.produto) - escapados(ctx.base.embeds.HTML.corpo);
ctx.escapaSw = escapados(ctx.sw) - escapados(ctx.base.embeds.SW.corpo);
ctx.refsNovas = refsDaShell(ctx.produto);
const nomesBase = new Set(activosBase.map((a) => a.nome));
ctx.refsNovasNaoResolvidas = ctx.refsNovas.filter((r) => !nomesBase.has(r.replace(/^\/+/, '')));
ctx.refsAntigas = ctx.refsNovas.filter((r) => r.indexOf('bfr-') === 0);

const lista = portoes(ctx);
let falha = 0;
for (const p of lista) { if (!p.ok) falha++; console.log((p.ok ? 'OK  ' : 'NAO ') + p.nome + ' :: ' + JSON.stringify(p.detalhe)); }
if (falha) { console.log('P246_VERMELHO ' + (lista.length - falha) + '/' + falha + ' :: nada foi escrito'); process.exit(1); }

mkdirSync(join(novoDir, 'public'), { recursive: true });
writeFileSync(join(novoDir, 'worker.mjs'), ctx.worker);
for (const a of activosBase) copyFileSync(join(baseDir, 'public', a.nome), join(novoDir, 'public', a.nome));
copyFileSync(join(baseDir, 'wrangler.toml'), join(novoDir, 'wrangler.toml'));
const tempCheck = join(novoDir, 'p246-worker-check.tmp.mjs');
writeFileSync(tempCheck, ctx.worker);
const chk = spawnSync(process.execPath, ['--check', tempCheck], { encoding: 'utf8' });
unlinkSync(tempCheck);
const relido = readFileSync(join(novoDir, 'worker.mjs'), 'utf8');
const reRe = { CSP: extrai(relido, 'const CSP = '), SW: extrai(relido, 'const SW = '), HTML: extrai(relido, 'const HTML = ') };
const activosEscritos = readdirSync(join(novoDir, 'public')).filter((f) => statSync(join(novoDir, 'public', f)).isFile());
// o p14 imprime ONDE divergiu (faltante, a mais, byte diferente) em vez de assentar um booleano so:
// foi a agregacao que me deixou com um vermelho sem causa na corrida sm109x.
const divergentes = activosEscritos.filter((nome) => !readFileSync(join(novoDir, 'public', nome)).equals(readFileSync(join(baseDir, 'public', nome))));
const faltantes = activosBase.map((a) => a.nome).filter((nome) => !activosEscritos.includes(nome));
const a_mais = activosEscritos.filter((nome) => !activosBase.some((a) => a.nome === nome));
const depois = [
  { nome: 'p13_o_worker_escrito_bate_com_o_da_corrida_e_compila', ok: relido === ctx.worker && md5(relido) === md5(ctx.worker) && chk.status === 0, detalhe: { md5: md5(relido), bytes: B(relido), check_status: chk.status, erro: chk.status === 0 ? null : String(chk.stderr || '').trim().slice(0, 200) } },
  { nome: 'p14_os_activos_escritos_sao_copia_byte_a_byte_e_o_html_nao_e_activo', ok: activosEscritos.length === activosBase.length && divergentes.length === 0 && faltantes.length === 0 && a_mais.length === 0 && !activosEscritos.includes('index.html'), detalhe: { na_base: activosBase.length, no_novo: activosEscritos.length, divergentes, faltantes, a_mais, index_como_activo: activosEscritos.includes('index.html'), nota: 'a raiz do bundle so pode julgar-se depois de o esperado se escrever -- e o p18' } },
  { nome: 'p15_a_etiqueta_nova_esta_no_worker_escrito_uma_vez_e_a_velha_zero', ok: n(relido, ctx.etiquetaNova) === 1 && n(relido, ctx.etiquetaBase) === 0 && !!reRe.SW && n(reRe.SW.corpo, "'" + ctx.etiquetaNova + "'") === 1 && !!reRe.HTML && md5(reRe.HTML.corpo) === ctx.cand.index.md5, detalhe: { nova: n(relido, ctx.etiquetaNova), velha: n(relido, ctx.etiquetaBase), html_do_worker_relido: reRe.HTML ? md5(reRe.HTML.corpo) : null } },
  { nome: 'p16_o_wrangler_e_os_headers_sao_os_da_base', ok: readFileSync(join(novoDir, 'wrangler.toml')).equals(readFileSync(join(baseDir, 'wrangler.toml'))) && readFileSync(join(novoDir, 'public', '_headers')).equals(readFileSync(join(baseDir, 'public', '_headers'))), detalhe: { wrangler_md5: md5(readFileSync(join(novoDir, 'wrangler.toml'))), headers_md5: md5(readFileSync(join(novoDir, 'public', '_headers'))) } },
];
const reguas = {
  versao: 'v' + numeroCertidao,
  workerMd5: md5(relido), workerBytes: B(relido),
  swMd5: md5(reRe.SW.corpo), swBytes: B(reRe.SW.corpo),
  cacheLabel: ctx.etiquetaNova,
  htmlMd5: md5(reRe.HTML.corpo), htmlBytes: B(reRe.HTML.corpo),
  cascaMd5: md5(readFileSync(join(novoDir, 'public', MARCA + '-responsive-presentation.js'))),
  cascaBytes: Bf(join(novoDir, 'public', MARCA + '-responsive-presentation.js')),
  baseWorkerMd5: E.workerMd5, baseHtmlMd5: E.htmlMd5, baseSwMd5: E.swMd5, baseCacheLabel: ctx.etiquetaBase, baseCascaMd5: E.cascaMd5, baseCascaBytes: E.cascaBytes,
  headersMd5: md5(readFileSync(join(novoDir, 'public', '_headers'))),
  manifestoMd5: md5(readFileSync(join(novoDir, 'public', 'manifest.json'))), manifestoBytes: Bf(join(novoDir, 'public', 'manifest.json')),
  deltaWorkerBytes_codificado: ctx.deltaWorker, deltaHtmlBytes_cru: ctx.deltaCruHtml, deltaSwBytes_cru: ctx.deltaCruSw,
  deltaCascaBytes_cru: Bf(join(novoDir, 'public', MARCA + '-responsive-presentation.js')) - E.cascaBytes,
  activos_na_base: activosBase.length, activos_trocados: [],
  produto_md5: ctx.cand.index.md5, produto_bytes: ctx.cand.index.bytes,
  linhas_do_ledger: CERT.linhas_do_ledger,
  origemReguas: [ESPERADO_BASE, join(CAND, 'certidao-v148.json'), REGISTO_P244, REGISTO_AR],
  ar_no_momento: { registo: REGISTO_AR, url: AR.url || null, versao: AR.versao_no_ar, shell_md5: AR.shell.md5, shell_bytes: AR.shell.bytes, veredito_do_p206: AR.veredito },
  gerada_por: PECA,
  emissor_md5: md5(readFileSync(join(REPO, PECA))), emissor_bytes: Bf(join(REPO, PECA)),
  publicada: false,
  nota: 'bundle local da candidata v148. Nada foi publicado, nada foi escrito no banco, nenhuma linha do ledger se fecha aqui.',
};
writeFileSync(join(novoDir, 'esperado-v148.json'), JSON.stringify(reguas, null, 2) + '\n');
const relidoEsperado = JSON.parse(readFileSync(join(novoDir, 'esperado-v148.json'), 'utf8'));
const camposBateram = ['workerMd5', 'workerBytes', 'swMd5', 'swBytes', 'htmlMd5', 'htmlBytes', 'cacheLabel', 'cascaMd5', 'cascaBytes', 'publicada'].every((k) => relidoEsperado[k] === reguas[k]);
depois.push({ nome: 'p17_o_esperado_re_lido_do_disco_bate_com_a_corrida', ok: camposBateram && relidoEsperado.emissor_md5 === md5(readFileSync(join(REPO, PECA))), detalhe: { campos: ['workerMd5', 'workerBytes', 'swMd5', 'swBytes', 'htmlMd5', 'htmlBytes', 'cacheLabel', 'cascaMd5', 'cascaBytes', 'publicada'], bate: camposBateram, emissor: { md5: reguas.emissor_md5, bytes: reguas.emissor_bytes } } });
const raizDepois = readdirSync(novoDir).filter((f) => statSync(join(novoDir, f)).isFile()).sort();
depois.push({ nome: 'p18_a_raiz_do_bundle_e_esperado_worker_wrangler_e_nada_mais', ok: raizDepois.join(' ') === 'esperado-v148.json worker.mjs wrangler.toml', detalhe: { raiz: raizDepois } });
const linhasDeBytes = confere_bytes([
  { campo: 'workerBytes', valor: reguas.workerBytes, caminho: join(novoDir, 'worker.mjs') },
  { campo: 'cascaBytes', valor: reguas.cascaBytes, caminho: join(novoDir, 'public', MARCA + '-responsive-presentation.js') },
  { campo: 'manifestoBytes', valor: reguas.manifestoBytes, caminho: join(novoDir, 'public', 'manifest.json') },
  { campo: 'emissor_bytes', valor: reguas.emissor_bytes, caminho: join(REPO, PECA) },
]);
const bytesQueNaoBatem = linhasDeBytes.filter((l) => !l.bate).map((l) => l.campo);
depois.push({ nome: 'p19_as_cifras_de_bytes_do_registo_batem_com_o_tamanho_lido_do_ficheiro', ok: bytesQueNaoBatem.length === 0, detalhe: { medido: linhasDeBytes, divergentes: bytesQueNaoBatem, nota: 'no sm109x cascaBytes=139, manifestoBytes=118 e emissor_bytes=99 eram comprimentos de caminho; a firma igual_ao_len_do_caminho nomeia a classe' } });

let falhaTotal = falha;
for (const p of depois) { if (!p.ok) falhaTotal++; console.log((p.ok ? 'OK  ' : 'NAO ') + p.nome + ' :: ' + JSON.stringify(p.detalhe)); }
const veredito = falhaTotal ? 'P246_VERMELHO ' + (lista.length + depois.length - falhaTotal) + '/' + falhaTotal : 'P246_VERDE ' + (lista.length + depois.length) + '/0';
const registoCaminho = join(REPO, 'evidence', 'p246-bundle-da-v148-' + SUFIXO + '.json');
if (existsSync(registoCaminho)) throw new Error('ABORTA: o registo ' + registoCaminho + ' ja existe -- use --sufixo= novo, nunca escreva por cima duma corrida');
writeFileSync(registoCaminho, JSON.stringify({
  peca: PECA, em: new Date().toISOString(), sufixo: SUFIXO, veredito,
  total: { ok: lista.length + depois.length - falhaTotal, falha: falhaTotal },
  portoes: lista.concat(depois),
  emissor_md5: reguas.emissor_md5, emissor_bytes: reguas.emissor_bytes,
  origem: { base: BASE, candidata: CAND, esperado: ESPERADO_BASE, registo_do_ar: REGISTO_AR, certidao: join(CAND, 'certidao-v148.json'), registo_do_p244: REGISTO_P244, pino: { certidao_md5_lido: ctx.certidao_md5_lido, certidao_md5_no_registo: REG.certidao.md5, p244_md5_no_disco: ctx.emissor_p244_md5_lido, p244_md5_declarado: REG.emissor_md5, portoes_verdes: REG.portoes.filter((p) => p.ok === true).length + '/' + REG.portoes.length }, novo: NOVO },
  etiquetas: { velha: ctx.etiquetaBase, nova: ctx.etiquetaNova, numero_lido_da_base: numeroBase, numero_lido_da_certidao: numeroCertidao },
  o_que_prova: 'o bundle escrito difere da base v147 em dois corpos e mais nada: o embed HTML e o produto certificado pelo p244, o embed SW tem uma unica etiqueta nova lida da certidao, e o esqueleto fora dos tres embeds e byte a byte igual; os activos do public sao copia byte a byte da base; o worker compila; o esperado re-lido bate com a corrida.',
  o_que_NAO_prova: 'nada do ar: esta peca nao publica, nao corre wrangler, nao toca no banco. Ela prova a forma do bundle, nao que o produto se comporte no browser -- isso e a prova local (A/B de disparos por segundo) e o pre-voo vivo.',
}, null, 2) + '\n');
console.log(veredito + ' :: ' + registoCaminho + ' :: 0 deploy, 0 publicacao, 0 DDL, 0 escrita no banco, 0 mint, 0 push');
if (falhaTotal) process.exit(1);
