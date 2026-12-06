// p334-gera-bundle-da-v154.mjs
// Pergunta desta peca: o bundle da v154 e o bundle da v151 com dois corpos trocados (a shell e a etiqueta do
// service worker) e mais nenhum byte alterado, com a shell certificada por TRES derivacoes em cadeia?
//
// O ar serve a v151. Sobre ela correm tres derivadores, cada um a comecar no produto do anterior:
//   p310 (v152, portaria sem turno)  ·  p316 (v153, monitor na portaria)  ·  p319 (v154, nav alcancavel).
// A cadeia fecha por cinco igualdades medidas, nenhuma lembrada:
//   esperado-v151.htmlMd5 == p310.pino[0] == registo do ar (p206, desta corrida) == p310.entrada.md5 == embed HTML da base
//   p310.produto == p316.entrada  ·  p316.produto == p319.entrada  ·  p319.produto == a candidata em disco.
// Os tres registos tem formas diferentes e cada um e lido como esta, sem normalizar:
//   o p310 nao tem modo nem sufixo, declara o pino como par [md5, bytes] e grava as preservacoes como
//   triples em `preservacao` mais as duas `perdas_contadas`; o p316 e o p319 tem `modo`, `sufixo`, `pino_de`
//   (o caminho do registo anterior) e `preservacao` como objeto com `igual_a_soma`, `reversao_byte_a_byte` e
//   `vermelhos_do_selfteste`. Um quarto campo existe so no p319: `regras_do_contentor_no_produto`.
//
// Molde: p295-gera-bundle-da-v151, com os tres reparos que la ficaram escritos (nenhum portao sem negativo
// possivel, nenhuma contagem em linha de comando, nenhuma chave lida de memoria) e uma cara nova medida aqui:
// as tres certidoes tem de somar o delta cru da shell, porque com duas o p12 era uma soma de dois termos.
//
// Regras: 0 deploy, 0 publicacao, 0 DDL, 0 escrita no banco, 0 mint, 0 push, 0 passada de browser. So escreve
// o bundle novo, que nao pode existir antes da corrida, e o registo de evidence com sufixo assinado.
import { existsSync, mkdirSync, copyFileSync, readFileSync, readdirSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { join, basename } from 'node:path';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { Script } from 'node:vm';

const REPO = process.cwd();
const argv = process.argv.slice(2);
const SELFTESTE = argv.includes('--selfteste');
const flag = (nome) => {
  const m = argv.find((a) => a.indexOf('--' + nome + '=') === 0);
  return m ? m.slice(nome.length + 3) : null;
};
const exigido = (nome, porque) => {
  const v = flag(nome);
  if (!v) throw new Error('ABORTA: falta --' + nome + '= -- ' + porque);
  return v;
};
const SUF = String(process.env.P334_SUF || '').trim();
if (!/^[a-z0-9]{2,12}$/.test(SUF)) throw new Error('ABORTA: P334_SUF em falta ou com forma inesperada -- o sufixo e assinado por quem corre a peca, nunca por omissao');
const MARCA = 'uniesco';
const PECA = 'scripts/p334-gera-bundle-da-v154.mjs';

const md5 = (b) => createHash('md5').update(Buffer.isBuffer(b) ? b : Buffer.from(String(b), 'utf8')).digest('hex');
const B = (conteudo) => Buffer.byteLength(conteudo);
const Bf = (caminho) => statSync(caminho).size;
const confere_bytes = (rows) => rows.map((r) => {
  const real = statSync(r.caminho).size;
  return { campo: r.campo, no_registo: r.valor, no_disco: real, bate: r.valor === real, igual_ao_len_do_caminho: r.valor === Buffer.byteLength(r.caminho) };
});
const n = (s, agulha) => (String(s).split(agulha).length - 1);
const le = (caminho, chaves) => {
  if (!existsSync(caminho)) throw new Error('ABORTA: ' + caminho + ' nao existe em disco');
  const j = JSON.parse(readFileSync(caminho, 'utf8'));
  const faltam = (chaves || []).filter((k) => j[k] === undefined);
  if (faltam.length) throw new Error('ABORTA: ' + caminho + ' nao declara ' + faltam.join(',') + ' -- as chaves lidas sao ' + Object.keys(j).join(','));
  return j;
};
const leAninhado = (j, ramo, chaves, nome) => {
  const r = j[ramo];
  if (!r || typeof r !== 'object') throw new Error('ABORTA: o ' + nome + ' nao declara o ramo ' + ramo + ' -- a forma do registo le-se do proprio registo, nunca de memoria');
  const faltam = chaves.filter((k) => r[k] === undefined);
  if (faltam.length) throw new Error('ABORTA: o ' + nome + ' nao declara ' + ramo + '.' + faltam.join(',') + ' -- as chaves do ramo sao ' + Object.keys(r).join(','));
  return r;
};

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
const refsDaShell = (s) => [...new Set([...String(s).matchAll(/(?:src|href)="([^"]+)"/g)].map((m) => m[1])
  .filter((u) => !/^[a-z][a-z0-9+.-]*:/i.test(u) && u.indexOf('${') < 0)
  .map((u) => u.split('?')[0].split('#')[0]).filter((u) => u !== '' && u !== './'))];
// O numero da versao le-se sempre do nome da directoria bfr-candidata-vNNN que o registo cita; os tres
// registos dao esse nome em chaves diferentes (entrada.ficheiro, produto.diretoria), por isso a sonda recebe
// o nome ja escolhido por quem le o registo e nao vai adivinha-lo.
const numeroDoNome = (nome) => {
  const parte = String(nome).split(/[\\/]/).filter(Boolean);
  const dir = parte.length > 1 ? parte[parte.length - 2] : parte[0];
  const m = /^bfr-candidata-v(\d+)/.exec(dir || '');
  return m ? { numero: Number(m[1]), directoria: dir } : { numero: null, directoria: dir };
};

function constroi(baseTxt, embeds, produto, swNovo) {
  const spans = [{ nome: 'CSP', span: embeds.CSP }, { nome: 'SW', span: embeds.SW }, { nome: 'HTML', span: embeds.HTML }].sort((a, b) => a.span.ini - b.span.ini);
  const novos = { CSP: embeds.CSP.corpo, SW: swNovo, HTML: produto };
  let out = '', cursor = 0;
  for (const sp of spans) { out += baseTxt.slice(cursor, sp.span.ini - 1) + JSON.stringify(novos[sp.nome]); cursor = sp.span.fim + 1; }
  return out + baseTxt.slice(cursor);
}

// ---- os portoes, puros sobre um contexto: cada um tem negativo provavel no selfteste
function portoes(ctx) {
  const saida = [];
  const checa = (nome, ok, detalhe) => saida.push({ nome, verde: ok === true, detalhe });
  const E = ctx.esperado, AR = ctx.ar, R310 = ctx.reg310, R316 = ctx.reg316, R319 = ctx.reg319, base = ctx.base, cand = ctx.cand;
  const chavesEsperadas = ['workerMd5', 'workerBytes', 'htmlMd5', 'htmlBytes', 'swMd5', 'swBytes', 'cacheLabel', 'manifestoMd5', 'manifestoBytes', 'cascaMd5', 'cascaBytes', 'headersMd5'];
  const saltos = [numeroDoNome(R310.entrada.ficheiro).numero, numeroDoNome(R310.produto.diretoria).numero, numeroDoNome(R316.produto.diretoria).numero, numeroDoNome(R319.produto.diretoria).numero];
  checa('p1_o_esperado_da_base_declara_as_reguas_que_a_peca_usa', chavesEsperadas.every((k) => E[k] !== undefined), { chaves_lidas: Object.keys(E).length, ausentes: chavesEsperadas.filter((k) => E[k] === undefined) });
  checa('p2_a_base_e_o_worker_que_o_esperado_certificou', md5(base.txt) === E.workerMd5 && B(base.txt) === E.workerBytes && md5(base.txt + '/*X*/') !== E.workerMd5, { lido: { md5: md5(base.txt), bytes: B(base.txt) }, esperado: { md5: E.workerMd5, bytes: E.workerBytes } });
  checa('p3_a_shell_da_base_e_a_que_o_ar_devolve_neste_instante', md5(base.embeds.HTML.corpo) === E.htmlMd5 && B(base.embeds.HTML.corpo) === E.htmlBytes && md5(base.embeds.HTML.corpo) === AR.shell.md5 && B(base.embeds.HTML.corpo) === AR.shell.bytes && AR.shell.status === 200 && AR.total.falha === 0 && String(AR.veredito || '').indexOf('P206_AR_OK') === 0, { embed: { md5: md5(base.embeds.HTML.corpo), bytes: B(base.embeds.HTML.corpo) }, ar: AR.shell, veredito_do_p206: AR.veredito, falha_do_p206: AR.total.falha, esperado: { md5: E.htmlMd5, bytes: E.htmlBytes }, etiqueta_do_ar: AR.versao_no_ar, url: AR.url });
  checa('p4_a_cadeia_das_tres_derivacoes_fecha_sobre_o_ar_do_instante',
    String(R310.pino[0]) === AR.shell.md5 && Number(R310.pino[1]) === AR.shell.bytes && String(R310.pino[0]) === E.htmlMd5
    && String(R310.entrada.md5) === AR.shell.md5 && Number(R310.entrada.bytes) === AR.shell.bytes
    && String(R310.produto.md5) === String(R316.entrada.md5) && Number(R310.produto.bytes) === Number(R316.entrada.bytes)
    && String(R316.produto.md5) === String(R319.entrada.md5) && Number(R316.produto.bytes) === Number(R319.entrada.bytes)
    && R310.pino_declarado_por === ctx.esperado_caminho_relativo
    && saltos.every((x) => x !== null) && saltos[1] === saltos[0] + 1 && saltos[2] === saltos[1] + 1 && saltos[3] === saltos[2] + 1,
    { ar_neste_instante: { md5: AR.shell.md5, bytes: AR.shell.bytes, versao: AR.versao_no_ar }, pino_do_p310: R310.pino, pino_declarado_por: R310.pino_declarado_por, esperado_da_corrida: ctx.esperado_caminho_relativo, saltos: saltos, nota: 'se o ar mudou desde a primeira derivacao, ou se um dos tres elos nao casa, a candidata nao e sucessora do que esta servido e o bundle nao pode ir' });
  checa('p5_as_tres_certidoes_sao_verdes_e_o_produto_final_bate_com_o_disco',
    [R310, R316, R319].every((r) => String(r.veredito) === 'CANDIDATA_ESCRITA')
    && R316.preservacao.igual_a_soma === true && R316.preservacao.reversao_byte_a_byte === true && R316.preservacao.vermelhos_do_selfteste.length === 0
    && R319.preservacao.igual_a_soma === true && R319.preservacao.reversao_byte_a_byte === true && R319.preservacao.vermelhos_do_selfteste.length === 0
    && Array.isArray(R310.preservacao) && Array.isArray(R310.perdas_contadas) && R310.bloco_script.every((x) => x === 'ok')
    && md5(cand.buffer) === R319.produto.md5 && cand.tamanho_do_ficheiro === R319.produto.bytes && B(cand.txt) === cand.tamanho_do_ficheiro,
    { vereditos: [R310.veredito, R316.veredito, R319.veredito], selftestes_lidos: [R310.preservacao.length, R316.preservacao.casos_do_selfteste, R319.preservacao.casos_do_selfteste], vermelhos_declarados: R316.preservacao.vermelhos_do_selfteste.length + R319.preservacao.vermelhos_do_selfteste.length, perdas_contadas_do_p310: R310.perdas_contadas, bloco_script: R310.bloco_script, produto: { no_registo: { md5: R319.produto.md5, bytes: R319.produto.bytes }, no_disco: { md5: md5(cand.buffer), bytes: cand.tamanho_do_ficheiro }, na_corrida: { bytes: cand.bytes } } });
  checa('p6_as_pegadas_dos_tres_emissores_batem_com_o_fonte_em_disco',
    [R310, R316, R319].every((r, i) => ctx['pegada' + i].md5 === r.emissor_md5 && ctx['pegada' + i].bytes === r.emissor_bytes && r.emissor_bytes !== Buffer.byteLength(r.peca))
    && ctx.pegada0.caminho === R310.peca && ctx.pegada1.caminho === R316.peca && ctx.pegada2.caminho === R319.peca,
    { lidas_do_disco: [0, 1, 2].map((i) => ({ peca: ctx['pegada' + i].caminho, no_disco: { md5: ctx['pegada' + i].md5, bytes: ctx['pegada' + i].bytes }, no_registo: { md5: [R310, R316, R319][i].emissor_md5, bytes: [R310, R316, R319][i].emissor_bytes } })) });
  checa('p7_o_numero_novo_ve_do_registo_certificado_e_a_etiqueta_com_ele', ctx.numeroCandidata === ctx.numeroBase + 3 && ctx.numeroCandidata === saltos[3] && ctx.etiquetaNova === MARCA + '-conecta-v' + ctx.numeroCandidata && ctx.directoria_certificada === basename(cand.dir), { numero_lido_da_base: ctx.numeroBase, numero_do_registo_do_p319: ctx.numeroCandidata, directoria_certificada: ctx.directoria_certificada, directoria_passada: basename(cand.dir), etiqueta_nova: ctx.etiquetaNova });
  checa('p8_os_activos_da_candidata_sao_um_subconjunto_byte_identico_do_public_da_base', cand.activos.length === 0 || (cand.activos.every((a) => a.iguais === true) && cand.activos.every((a) => a.na_base === true)), { activos_na_base: base.activos.filter((a) => a.nome !== 'index.html').length, activos_na_candidata: cand.activos.length, nomes: cand.activos.map((a) => a.nome) });
  checa('p9_o_sw_novo_e_a_troca_exacta_da_etiqueta_e_compila', ctx.sw === base.embeds.SW.corpo.replace(ctx.etiquetaBase, ctx.etiquetaNova) && n(ctx.sw, ctx.etiquetaBase) === 0 && n(ctx.sw, "'" + ctx.etiquetaNova + "'") === 1 && B(ctx.sw) === B(base.embeds.SW.corpo) && ctx.swCompila === true && md5(ctx.sw + '/*X*/') !== md5(base.embeds.SW.corpo + '/*X*/'), { etiqueta_velha: ctx.etiquetaBase, etiqueta_nova: ctx.etiquetaNova, bytes_base: B(base.embeds.SW.corpo), bytes_novo: B(ctx.sw), velha_no_novo: n(ctx.sw, ctx.etiquetaBase), nova_no_novo: n(ctx.sw, "'" + ctx.etiquetaNova + "'"), compila: ctx.swCompila });
  checa('p10_os_tres_embeds_reextraidos_batem', !!ctx.re.HTML && !!ctx.re.SW && !!ctx.re.CSP && md5(ctx.re.HTML.corpo) === cand.txtMd5 && B(ctx.re.HTML.corpo) === cand.bytes && ctx.re.SW.corpo === ctx.sw && ctx.re.CSP.corpo === base.embeds.CSP.corpo && JSON.stringify(base.embeds.CSP.corpo) === base.txt.slice(base.embeds.CSP.ini - 1, base.embeds.CSP.fim + 1), { html: ctx.re.HTML ? md5(ctx.re.HTML.corpo) : null, esperado_html: cand.txtMd5, sw_igual: !!ctx.re.SW && ctx.re.SW.corpo === ctx.sw, csp_igual: !!ctx.re.CSP && ctx.re.CSP.corpo === base.embeds.CSP.corpo });
  checa('p11_fora_dos_tres_embeds_o_worker_e_byte_a_byte', md5(esqueleto(ctx.worker, ctx.spansNovo)) === ctx.esqueletoBase && md5(esqueleto(ctx.worker + ' /*X*/', ctx.spansNovo)) !== ctx.esqueletoBase, { antes: ctx.esqueletoBase, depois: md5(esqueleto(ctx.worker, ctx.spansNovo)) });
  const somaDasCertidoes = (Number(R310.produto.bytes) - Number(R310.entrada.bytes)) + (Number(R316.produto.bytes) - Number(R316.entrada.bytes)) + (Number(R319.produto.bytes) - Number(R319.entrada.bytes));
  checa('p12_os_deltas_fecham_pela_soma_das_tres_certidoes', ctx.deltaWorker === ctx.deltaCodHtml + ctx.deltaCodSw && ctx.deltaCodHtml - ctx.deltaCruHtml === ctx.escapaHtml && ctx.deltaCodSw - ctx.deltaCruSw === ctx.escapaSw && ctx.deltaCruHtml === cand.bytes - B(base.embeds.HTML.corpo) && ctx.deltaCruHtml === somaDasCertidoes && ctx.deltaCruSw === 0, { delta_worker: ctx.deltaWorker, delta_cod_html: ctx.deltaCodHtml, delta_cru_html: ctx.deltaCruHtml, delta_cod_sw: ctx.deltaCodSw, delta_cru_sw: ctx.deltaCruSw, escapados_html: ctx.escapaHtml, escapados_sw: ctx.escapaSw, soma_das_tres_certidoes: somaDasCertidoes, deltas_por_certidao: [Number(R310.produto.bytes) - Number(R310.entrada.bytes), Number(R316.produto.bytes) - Number(R316.entrada.bytes), Number(R319.produto.bytes) - Number(R319.entrada.bytes)] });
  checa('p13_a_shell_nova_introduz_zero_referencias_por_resolver', ctx.refsNovasNaoResolvidas.length === 0 && ctx.refsAntigas.length === 0, { refs_na_shell: ctx.refsNovas.length, nao_resolvidas: ctx.refsNovasNaoResolvidas, fora_do_ambito: ctx.refsAntigas });
  return saida;
}

// ---- selfteste: o contexto bom verde e um vermelho por portao
function fixture() {
  const shell = '<!doctype html>\n<html>\n<head>\n<title>v151</title>\n<script src="' + MARCA + '-app-logo.png"></script>\n<script src="' + MARCA + '-responsive-presentation.js"></script>\n</head>\n<body>\n<div id="x"></div>\n</body>\n</html>\n';
  const swBase = "const CACHE = '" + MARCA + '-conecta-v151\';\nconst PREFIX = \'' + MARCA + "-conecta-';\n";
  const csp = "default-src 'self'";
  const txt = 'const A = 1;\nconst CSP = ' + JSON.stringify(csp) + ';\nconst SW = ' + JSON.stringify(swBase) + ';\nconst HTML = ' + JSON.stringify(shell) + ';\nexport default { fetch() { return new Response(A); } };\n';
  const embeds = { CSP: extrai(txt, 'const CSP = '), SW: extrai(txt, 'const SW = '), HTML: extrai(txt, 'const HTML = ') };
  const p152 = shell.replace('<title>v151</title>', '<title>v152</title>');
  const p153 = p152.replace('<title>v152</title>', '<title>v153</title>');
  const produto = p153.replace('<title>v153</title>', '<title>v154</title>\n<script src="' + MARCA + '-teacher-audit.js"></script>');
  const activosBase = [{ nome: MARCA + '-app-logo.png', corpo: Buffer.from('LOGO') }, { nome: MARCA + '-responsive-presentation.js', corpo: Buffer.from('CASCA') }, { nome: MARCA + '-teacher-audit.js', corpo: Buffer.from('AUDIT') }, { nome: 'manifest.json', corpo: Buffer.from('{}') }];
  const preserv = (ent, prod, casos) => ({ linhas_entrada: 10, linhas_produto: 10, bytes_entrada: B(ent), bytes_produto: B(prod), delta_bytes: B(prod) - B(ent), soma_dos_deltas: B(prod) - B(ent), igual_a_soma: true, reversao_byte_a_byte: true, casos_do_selfteste: casos, vermelhos_do_selfteste: [] });
  const ctx = {
    esperado: { workerMd5: md5(txt), workerBytes: B(txt), htmlMd5: md5(shell), htmlBytes: B(shell), swMd5: md5(swBase), swBytes: B(swBase), cacheLabel: MARCA + '-conecta-v151', manifestoMd5: md5('{}'), manifestoBytes: 2, cascaMd5: md5('CASCA'), cascaBytes: 5, headersMd5: md5('H') },
    esperado_caminho_relativo: 'worker-deploy-v151-autorizacao-so-por-email/esperado-v151.json',
    ar: { shell: { status: 200, md5: md5(shell), bytes: B(shell) }, total: { falha: 0 }, veredito: 'P206_AR_OK 9/0', versao_no_ar: 'v151', url: 'https://exemplo.workers.dev' },
    reg310: { peca: 'scripts/p310-derivador-da-v152-portaria-sem-turno.mjs', emissor_md5: null, emissor_bytes: null, pino: [md5(shell), B(shell)], pino_declarado_por: 'worker-deploy-v151-autorizacao-so-por-email/esperado-v151.json', entrada: { ficheiro: 'bfr-candidata-v151-autorizacao-so-por-email/index.html', md5: md5(shell), bytes: B(shell) }, produto: { diretoria: 'bfr-candidata-v152-portaria-sem-turno', md5: md5(p152), bytes: B(p152) }, veredito: 'CANDIDATA_ESCRITA', preservacao: [['x', 1, 1]], perdas_contadas: [['a', 6, 5, 1]], bloco_script: ['ok', 'ok'] },
    reg316: { peca: 'scripts/p316-derivador-da-v153-monitor-na-portaria.mjs', emissor_md5: null, emissor_bytes: null, modo: 'candidata', sufixo: 'sm000a', entrada: { ficheiro: 'bfr-candidata-v152-portaria-sem-turno/index.html', md5: md5(p152), bytes: B(p152) }, produto: { diretoria: 'bfr-candidata-v153-monitor-na-portaria', md5: md5(p153), bytes: B(p153) }, veredito: 'CANDIDATA_ESCRITA', preservacao: preserv(p152, p153, 24) },
    reg319: { peca: 'scripts/p319-derivador-da-v154-nav-da-portaria-alcancavel.mjs', emissor_md5: null, emissor_bytes: null, modo: 'candidata', sufixo: 'sm000q', entrada: { ficheiro: 'bfr-candidata-v153-monitor-na-portaria/index.html', md5: md5(p153), bytes: B(p153) }, produto: { diretoria: 'bfr-candidata-v154-nav-da-portaria-alcancavel', md5: md5(produto), bytes: B(produto) }, veredito: 'CANDIDATA_ESCRITA', preservacao: preserv(p153, produto, 28) },
    base: { txt, embeds, activos: activosBase.concat([{ nome: 'index.html', corpo: Buffer.from(shell, 'utf8') }]) },
    cand: { dir: 'bfr-candidata-v154-nav-da-portaria-alcancavel', caminho: 'bfr-candidata-v154-nav-da-portaria-alcancavel/index.html', buffer: Buffer.from(produto, 'utf8'), txt: produto, txtMd5: md5(produto), bytes: B(produto), tamanho_do_ficheiro: B(produto), activos: [] },
    etiquetaBase: MARCA + '-conecta-v151',
    etiquetaNova: MARCA + '-conecta-v154',
    numeroBase: 151,
    numeroCandidata: 154,
    directoria_certificada: 'bfr-candidata-v154-nav-da-portaria-alcancavel',
    produto,
  };
  const nomes = ['pegada0', 'pegada1', 'pegada2'];
  nomes.forEach((chave, i) => {
    ctx[chave] = { caminho: [ctx.reg310, ctx.reg316, ctx.reg319][i].peca, md5: md5('peca-' + i), bytes: [16763, 19184, 18306][i] };
    [ctx.reg310, ctx.reg316, ctx.reg319][i].emissor_md5 = ctx[chave].md5;
    [ctx.reg310, ctx.reg316, ctx.reg319][i].emissor_bytes = ctx[chave].bytes;
  });
  ctx.sw = ctx.base.embeds.SW.corpo.replace(ctx.etiquetaBase, ctx.etiquetaNova);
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
  const nomes2 = new Set(ctx.base.activos.map((a) => a.nome));
  ctx.refsNovasNaoResolvidas = ctx.refsNovas.filter((r) => !nomes2.has(r.replace(/^\/+/, '')));
  ctx.refsAntigas = ctx.refsNovas.filter((r) => r.indexOf('bfr-') === 0);
  return ctx;
}

const FIXTURES = [
  ['p1_esperado_sem_regua', (c) => { c.esperado = Object.assign({}, c.esperado); delete c.esperado.headersMd5; }],
  ['p2_base_nao_e_a_certificada', (c) => { c.base.txt = c.base.txt + '/*Z*/'; }],
  ['p3_ar_mudou_depois_do_registo', (c) => { c.ar.shell = { status: 200, md5: 'mudado', bytes: 1 }; }],
  ['p4_pino_do_p310_nao_e_o_ar', (c) => { c.reg310.pino = ['outro', 7]; }],
  ['p4_primeiro_elo_nao_casa', (c) => { c.reg310.produto = { diretoria: c.reg310.produto.diretoria, md5: 'outro', bytes: 7 }; }],
  ['p4_segundo_elo_nao_casa', (c) => { c.reg316.produto = { diretoria: c.reg316.produto.diretoria, md5: 'outro', bytes: 7 }; }],
  ['p4_pino_declarado_por_divergente', (c) => { c.reg310.pino_declarado_por = 'worker-deploy-v149-area-do-email/esperado-v149.json'; }],
  // A mesma directoria escrita com barra do Windows: o registo do p310 grava barra, por isso esta e a aula que o portao tem de chumbar.
  ['p4_mesmo_caminho_com_barra_invertida', (c) => { c.reg310.pino_declarado_por = c.esperado_caminho_relativo.replace('/', '\\'); }],
  ['p4_saltos_nao_consecutivos', (c) => { c.reg316.produto = { diretoria: 'bfr-candidata-v199-monitor-na-portaria', md5: c.reg316.produto.md5, bytes: c.reg316.produto.bytes }; }],
  ['p5_certidao_do_p316_nao_diz_ESCRITA', (c) => { c.reg316.veredito = 'CANDIDATA_RECUSADA'; }],
  ['p5_reversao_do_p319_nao_byte_a_byte', (c) => { c.reg319.preservacao.reversao_byte_a_byte = false; }],
  ['p5_selfteste_do_p319_com_vermelho', (c) => { c.reg319.preservacao.vermelhos_do_selfteste = ['um']; }],
  ['p5_bloco_script_do_p310_nao_ok', (c) => { c.reg310.bloco_script = ['ok', 'partido']; }],
  ['p5_produto_difere_do_disco', (c) => { c.reg319.produto = { diretoria: c.reg319.produto.diretoria, md5: c.reg319.produto.md5, bytes: c.reg319.produto.bytes + 9 }; }],
  ['p6_pegada_do_emissor_do_p316_divergente', (c) => { c.pegada1.md5 = md5('p316-script-mudado'); }],
  ['p6_emissor_bytes_com_comprimento_do_caminho', (c) => { c.pegada2.bytes = Buffer.byteLength(c.reg319.peca); c.reg319.emissor_bytes = c.pegada2.bytes; }],
  ['p7_numero_nao_consecutivo', (c) => { c.numeroCandidata = 155; c.etiquetaNova = MARCA + '-conecta-v155'; }],
  ['p8_activo_novo_fora_da_base', (c) => { c.cand.activos = [{ nome: 'extra.js', iguais: false, na_base: false }]; }],
  ['p9_sw_nao_e_a_troca', (c) => { c.sw = c.sw + '\nconst X = 1;'; c.worker = constroi(c.base.txt, c.base.embeds, c.produto, c.sw); const r = { CSP: extrai(c.worker, 'const CSP = '), SW: extrai(c.worker, 'const SW = '), HTML: extrai(c.worker, 'const HTML = ') }; c.re = r; c.spansNovo = [{ nome: 'CSP', ini: r.CSP.ini, fim: r.CSP.fim }, { nome: 'SW', ini: r.SW.ini, fim: r.SW.fim }, { nome: 'HTML', ini: r.HTML.ini, fim: r.HTML.fim }]; c.deltaCodSw = B(c.sw) - B(c.base.embeds.SW.corpo); c.deltaCruSw = c.deltaCodSw; c.escapaSw = 0; c.deltaWorker = B(c.worker) - B(c.base.txt); }],
  ['p10_embed_nao_reextraiavel', (c) => { c.re.HTML = null; }],
  ['p11_byte_fora_dos_embeds', (c) => { c.worker = c.worker + '\n/*extra*/'; }],
  ['p12_soma_das_certidoes_mexida', (c) => { c.reg319.produto = { diretoria: c.reg319.produto.diretoria, md5: c.reg319.produto.md5, bytes: c.reg319.produto.bytes + 7 }; }],
  ['p12_fecho_do_worker_partido', (c) => { c.deltaWorker = c.deltaWorker + 3; }],
  ['p13_referencia_por_resolver', (c) => { c.refsNovasNaoResolvidas = ['falta.js']; }],
];

function selfteste() {
  const bom = fixture();
  const lista = portoes(bom);
  const nomes = lista.map((p) => p.nome);
  const duplicados = nomes.filter((x, i) => nomes.indexOf(x) !== i);
  const falhas = [];
  const vermelhosBom = lista.filter((p) => !p.verde).map((p) => p.nome);
  if (vermelhosBom.length) falhas.push('o contexto bom nao deu verde em todos os portoes: ' + JSON.stringify(vermelhosBom));
  const relatorio = [];
  for (const [nome, mexe] of FIXTURES) {
    const c = fixture();
    mexe(c);
    const l = portoes(c);
    const vermelhos = l.filter((p) => !p.verde).map((p) => p.nome);
    const alvo = nome.split('_')[0];
    const atingiu = vermelhos.some((v) => v.indexOf(alvo + '_') === 0);
    relatorio.push({ fixture: nome, vermelhos, atingiu_alvo: atingiu, contagem: vermelhos.length });
    if (!atingiu) falhas.push('o fixture ' + nome + ' nao atingiu o portao ' + alvo + ' (deu: ' + (vermelhos.join(',') || 'nenhum') + ')');
  }
  const alvos = new Set(FIXTURES.map((f) => f[0].split('_')[0]));
  const semFixture = nomes.filter((p) => !alvos.has(p.split('_')[0]));
  if (semFixture.length) falhas.push('portoes sem fixture que os atinja: ' + JSON.stringify(semFixture));
  const camPeca = join(REPO, PECA);
  const bytesCertos = confere_bytes([{ campo: 'peca', valor: statSync(camPeca).size, caminho: camPeca }])[0];
  const bytesDeCaminho = confere_bytes([{ campo: 'peca', valor: Buffer.byteLength(camPeca), caminho: camPeca }])[0];
  if (statSync(camPeca).size === Buffer.byteLength(camPeca)) falhas.push('a guarda de bytes nao tem dente: tamanho do ficheiro e comprimento do caminho coincidem para ' + PECA);
  if (bytesCertos.bate !== true) falhas.push('a guarda de bytes chumbou o valor lido do ficheiro: ' + JSON.stringify(bytesCertos));
  if (bytesDeCaminho.bate !== false || bytesDeCaminho.igual_ao_len_do_caminho !== true) falhas.push('a guarda de bytes nao apanhou a firma do defeito: ' + JSON.stringify(bytesDeCaminho));
  const registo = {
    peca: PECA, modo: 'selfteste', sufixo: SUF, em: new Date().toISOString(),
    portoes_de_leitura: nomes.length, verdes_no_contexto_bom: lista.length - vermelhosBom.length, duplicados_de_nome: duplicados,
    fixtures: relatorio.length, vermelhos_por_fixture: relatorio.map((r) => r.fixture + '=' + r.contagem),
    cobertura_de_fixtures: { alvos: alvos.size, portoes_sem_fixture: semFixture },
    guarda_de_bytes: { dente: statSync(camPeca).size !== Buffer.byteLength(camPeca), com_valor_de_ficheiro: bytesCertos, com_valor_de_caminho: bytesDeCaminho },
    falhas,
    veredito: falhas.length ? 'P334_SELFTESTE_VERMELHO ' + falhas.length : 'P334_SELFTESTE_OK ' + nomes.length + '/' + relatorio.length,
  };
  console.log(JSON.stringify(registo, null, 2));
  if (falhas.length) process.exit(1);
  return;
}

if (SELFTESTE) { selfteste(); process.exit(0); }

// ---- corrida real: ler, medir, portoes, so entao escrever
const abs = (p) => (p.indexOf('/') === 0 || /^[a-zA-Z]:/.test(p) ? p : join(REPO, p));
const BASE = exigido('base', 'o bundle de onde se copiam os activos e o worker (worker-deploy-v151)');
const CAND = exigido('candidata', 'a directoria da candidata certificada pelo p319');
const NOVO = exigido('novo', 'o directorio do bundle a escrever -- nunca por cima dum bundle existente');
const REGISTO_AR = exigido('ar', 'o registo do p206 tirado NO instante da corrida, para o portao p3 nao julgar com um ar velho');
const REGISTO_P310 = exigido('p310', 'o registo da primeira derivacao (v151 para v152)');
const REGISTO_P316 = exigido('p316', 'o registo da segunda derivacao (v152 para v153)');
const REGISTO_P319 = exigido('p319', 'o registo da terceira derivacao (v153 para v154)');
const baseDir = abs(BASE), candDir = abs(CAND), novoDir = abs(NOVO);
if (!existsSync(baseDir)) throw new Error('ABORTA: a base ' + BASE + ' nao existe');
if (!existsSync(candDir)) throw new Error('ABORTA: a candidata ' + CAND + ' nao existe');
if (existsSync(novoDir)) throw new Error('ABORTA: ' + NOVO + ' ja existe -- nunca se escreve por cima dum bundle; use outro --novo=');
const esperados = readdirSync(baseDir).filter((f) => /^esperado-v\d+\.json$/.test(f));
if (esperados.length !== 1) throw new Error('ABORTA: a base tem ' + esperados.length + ' ficheiros esperado-vNNN.json (' + esperados.join(',') + ') -- a regua de origem nao pode escolher-se por memoria');
const ESPERADO_BASE = join(baseDir, esperados[0]);
// O caminho relativo compoe-se com barra, nao com join: o registo do p310 grava o pino com barra e o join do
// Windows dava backslash, o que fazia o portao p4 julgar duas grafias do mesmo caminho.
const esperado_caminho_relativo = basename(baseDir) + '/' + esperados[0];
const E = le(abs(ESPERADO_BASE), ['workerMd5', 'workerBytes', 'htmlMd5', 'htmlBytes', 'swMd5', 'swBytes', 'cacheLabel', 'manifestoMd5', 'manifestoBytes', 'cascaMd5', 'cascaBytes', 'headersMd5']);
const AR = le(abs(REGISTO_AR), ['shell', 'veredito', 'total', 'versao_no_ar', 'url']);
const R310 = le(abs(REGISTO_P310), ['peca', 'emissor_md5', 'emissor_bytes', 'pino', 'pino_declarado_por', 'entrada', 'produto', 'veredito', 'preservacao', 'perdas_contadas', 'bloco_script']);
const R316 = le(abs(REGISTO_P316), ['peca', 'emissor_md5', 'emissor_bytes', 'modo', 'sufixo', 'entrada', 'produto', 'veredito', 'preservacao']);
const R319 = le(abs(REGISTO_P319), ['peca', 'emissor_md5', 'emissor_bytes', 'modo', 'sufixo', 'entrada', 'produto', 'veredito', 'preservacao']);
leAninhado(R310, 'entrada', ['ficheiro', 'md5', 'bytes'], 'p310');
leAninhado(R310, 'produto', ['diretoria', 'md5', 'bytes'], 'p310');
leAninhado(R316, 'entrada', ['ficheiro', 'md5', 'bytes'], 'p316');
leAninhado(R316, 'produto', ['diretoria', 'md5', 'bytes'], 'p316');
leAninhado(R319, 'entrada', ['ficheiro', 'md5', 'bytes'], 'p319');
leAninhado(R319, 'produto', ['diretoria', 'md5', 'bytes'], 'p319');
for (const [r, nome] of [[R316, 'p316'], [R319, 'p319']]) {
  for (const k of ['igual_a_soma', 'reversao_byte_a_byte', 'casos_do_selfteste', 'vermelhos_do_selfteste']) if (r.preservacao[k] === undefined) throw new Error('ABORTA: o ' + nome + ' nao declara preservacao.' + k + ' -- a forma le-se do registo, nunca de memoria');
}
if (!Array.isArray(R310.pino) || R310.pino.length !== 2) throw new Error('ABORTA: o pino do p310 nao e um par [md5, bytes] -- leio ' + JSON.stringify(R310.pino));
if (!Array.isArray(R310.bloco_script)) throw new Error('ABORTA: o bloco_script do p310 nao e lista -- leio ' + JSON.stringify(R310.bloco_script));
for (const r of [R310, R316, R319]) if (!existsSync(join(REPO, r.peca))) throw new Error('ABORTA: a peca que ' + r.peca + ' declara nao existe em disco -- a pegada nao se confere contra um nome');
const baseTxt = readFileSync(join(baseDir, 'worker.mjs'), 'utf8');
const embeds = { CSP: extrai(baseTxt, 'const CSP = '), SW: extrai(baseTxt, 'const SW = '), HTML: extrai(baseTxt, 'const HTML = ') };
if (!embeds.CSP || !embeds.SW || !embeds.HTML) throw new Error('ABORTA: os tres embeds nao sao extraiveis da base -- a peca morre antes de escrever seja o que for');
const mEtq = /'([a-z]+-conecta-v(\d+))'/.exec(embeds.SW.corpo);
if (!mEtq) throw new Error('ABORTA: nao li a etiqueta de cache no embed do SW da base -- o portao p7 nao pode julgar com um numero lembrado');
const etiquetaBase = mEtq[1], numeroBase = Number(mEtq[2]);
const candCaminho = join(candDir, 'index.html');
if (!existsSync(candCaminho)) throw new Error('ABORTA: ' + CAND + '/index.html nao existe -- nao se publica uma directoria sem shell');
const candBuffer = readFileSync(candCaminho);
const candTxt = candBuffer.toString('utf8');
const lido = numeroDoNome(R319.produto.diretoria + '/index.html');
if (!lido.numero) throw new Error('ABORTA: o produto do p319 nao nomeia uma directoria bfr-candidata-vNNN -- leio ' + R319.produto.diretoria);
const etiquetaNova = MARCA + '-conecta-v' + lido.numero;
const paraBuffer = (x) => (Buffer.isBuffer(x) ? x : Buffer.from(String(x), 'utf8'));
const activosBase = readdirSync(join(baseDir, 'public')).filter((f) => statSync(join(baseDir, 'public', f)).isFile()).map((nome) => ({ nome, corpo: readFileSync(join(baseDir, 'public', nome)) }));
const candFiles = readdirSync(candDir).filter((f) => statSync(join(candDir, f)).isFile() && f !== 'index.html' && !/^certidao-/.test(f) && !/^esperado-/.test(f) && !/^sw-.*\.js$/.test(f));
const candAct = candFiles.map((nome) => {
  const b = readFileSync(join(candDir, nome));
  const daBase = activosBase.find((a) => a.nome === nome);
  return { nome, iguais: !!daBase && paraBuffer(daBase.corpo).equals(paraBuffer(b)), na_base: !!daBase };
});
const pegada = (caminho) => ({ caminho, md5: md5(readFileSync(join(REPO, caminho))), bytes: statSync(join(REPO, caminho)).size });
const ctx = {
  esperado: E, ar: AR, reg310: R310, reg316: R316, reg319: R319, esperado_caminho_relativo,
  pegada0: pegada(R310.peca), pegada1: pegada(R316.peca), pegada2: pegada(R319.peca),
  base: { txt: baseTxt, embeds, activos: activosBase.concat([{ nome: 'index.html', corpo: candBuffer }]) },
  cand: { dir: candDir, caminho: candCaminho, buffer: candBuffer, txt: candTxt, txtMd5: md5(candTxt), bytes: B(candTxt), tamanho_do_ficheiro: Bf(candCaminho), activos: candAct },
  etiquetaBase, etiquetaNova, numeroBase, numeroCandidata: lido.numero, directoria_certificada: numeroDoNome(R319.produto.diretoria + '/index.html').directoria,
  produto: candTxt,
};
if (md5(candBuffer) !== md5(candTxt)) throw new Error('ABORTA: a shell lida em buffer e a lida em utf8 dao md5 diferentes -- o ficheiro nao e texto utf8 limpo e o embed nao pode ser escrito');
ctx.sw = ctx.base.embeds.SW.corpo.replace(ctx.etiquetaBase, ctx.etiquetaNova);
try { new Script(ctx.sw); ctx.swCompila = true; } catch (e) { ctx.swCompila = false; }
ctx.worker = constroi(ctx.base.txt, ctx.base.embeds, ctx.produto, ctx.sw);
ctx.re = { CSP: extrai(ctx.worker, 'const CSP = '), SW: extrai(ctx.worker, 'const SW = '), HTML: extrai(ctx.worker, 'const HTML = ') };
ctx.spansNovo = ctx.re.CSP && ctx.re.SW && ctx.re.HTML ? [{ nome: 'CSP', ini: ctx.re.CSP.ini, fim: ctx.re.CSP.fim }, { nome: 'SW', ini: ctx.re.SW.ini, fim: ctx.re.SW.fim }, { nome: 'HTML', ini: ctx.re.HTML.ini, fim: ctx.re.HTML.fim }] : [];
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
const alvos = new Set(FIXTURES.map((f) => f[0].split('_')[0]));
const semFixture = lista.map((p) => p.nome).filter((nome) => !alvos.has(nome.split('_')[0]));
lista.push({ nome: 'p14_cada_portao_de_leitura_tem_fixture_que_o_atinja', verde: semFixture.length === 0, detalhe: { portoes: lista.length, alvos_na_tabela: alvos.size, sem_fixture: semFixture } });
let falha = 0;
for (const p of lista) { if (!p.verde) falha++; console.log((p.verde ? 'OK  ' : 'NAO ') + p.nome + ' :: ' + JSON.stringify(p.detalhe)); }
if (falha) { console.log('P334_VERMELHO ' + (lista.length - falha) + '/' + falha + ' :: nada foi escrito'); process.exit(1); }

mkdirSync(join(novoDir, 'public'), { recursive: true });
writeFileSync(join(novoDir, 'worker.mjs'), ctx.worker);
for (const a of activosBase) copyFileSync(join(baseDir, 'public', a.nome), join(novoDir, 'public', a.nome));
copyFileSync(join(baseDir, 'wrangler.toml'), join(novoDir, 'wrangler.toml'));
const tempCheck = join(novoDir, 'p334-worker-check.tmp.mjs');
writeFileSync(tempCheck, ctx.worker);
const chk = spawnSync(process.execPath, ['--check', tempCheck], { encoding: 'utf8' });
unlinkSync(tempCheck);
const relido = readFileSync(join(novoDir, 'worker.mjs'), 'utf8');
const reRe = { CSP: extrai(relido, 'const CSP = '), SW: extrai(relido, 'const SW = '), HTML: extrai(relido, 'const HTML = ') };
const activosEscritos = readdirSync(join(novoDir, 'public')).filter((f) => statSync(join(novoDir, 'public', f)).isFile());
const divergentes = activosEscritos.filter((nome) => !readFileSync(join(novoDir, 'public', nome)).equals(readFileSync(join(baseDir, 'public', nome))));
const faltantes = activosBase.map((a) => a.nome).filter((nome) => !activosEscritos.includes(nome));
const a_mais = activosEscritos.filter((nome) => !activosBase.some((a) => a.nome === nome));
const depois = [
  { nome: 'p15_o_worker_escrito_bate_com_o_da_corrida_e_compila', verde: relido === ctx.worker && md5(relido) === md5(ctx.worker) && chk.status === 0, detalhe: { md5: md5(relido), bytes: B(relido), check_status: chk.status, erro: chk.status === 0 ? null : String(chk.stderr || '').trim().slice(0, 200) } },
  { nome: 'p16_os_activos_escritos_sao_copia_byte_a_byte_e_o_html_nao_e_activo', verde: activosEscritos.length === activosBase.length && divergentes.length === 0 && faltantes.length === 0 && a_mais.length === 0 && !activosEscritos.includes('index.html'), detalhe: { na_base: activosBase.length, no_novo: activosEscritos.length, divergentes, faltantes, a_mais, index_como_activo: activosEscritos.includes('index.html') } },
  { nome: 'p17_a_etiqueta_nova_esta_no_worker_escrito_uma_vez_e_a_velha_zero', verde: n(relido, ctx.etiquetaNova) === 1 && n(relido, ctx.etiquetaBase) === 0 && !!reRe.SW && n(reRe.SW.corpo, "'" + ctx.etiquetaNova + "'") === 1 && !!reRe.HTML && md5(reRe.HTML.corpo) === ctx.cand.txtMd5, detalhe: { nova: n(relido, ctx.etiquetaNova), velha: n(relido, ctx.etiquetaBase), html_do_worker_relido: reRe.HTML ? md5(reRe.HTML.corpo) : null, esperado: ctx.cand.txtMd5 } },
  { nome: 'p18_o_wrangler_e_os_headers_sao_os_da_base', verde: readFileSync(join(novoDir, 'wrangler.toml')).equals(readFileSync(join(baseDir, 'wrangler.toml'))) && readFileSync(join(novoDir, 'public', '_headers')).equals(readFileSync(join(baseDir, 'public', '_headers'))), detalhe: { wrangler_md5: md5(readFileSync(join(novoDir, 'wrangler.toml'))), headers_md5: md5(readFileSync(join(novoDir, 'public', '_headers'))), headers_da_base: E.headersMd5, bate_com_a_base: md5(readFileSync(join(novoDir, 'public', '_headers'))) === E.headersMd5 } },
];
const reguas = {
  versao: 'v' + lido.numero,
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
  produto_md5: ctx.cand.txtMd5, produto_bytes: ctx.cand.bytes,
  operacoes_da_cadeia: [R310, R316, R319].map((r) => (r.operacoes || []).length),
  derivacoes_em_cadeia: [
    { peca: R310.peca, entrada: { md5: R310.entrada.md5, bytes: R310.entrada.bytes }, produto: { md5: R310.produto.md5, bytes: R310.produto.bytes }, emissor: { md5: R310.emissor_md5, bytes: R310.emissor_bytes } },
    { peca: R316.peca, entrada: { md5: R316.entrada.md5, bytes: R316.entrada.bytes }, produto: { md5: R316.produto.md5, bytes: R316.produto.bytes }, emissor: { md5: R316.emissor_md5, bytes: R316.emissor_bytes } },
    { peca: R319.peca, entrada: { md5: R319.entrada.md5, bytes: R319.entrada.bytes }, produto: { md5: R319.produto.md5, bytes: R319.produto.bytes }, emissor: { md5: R319.emissor_md5, bytes: R319.emissor_bytes } },
  ],
  origemReguas: [ESPERADO_BASE, REGISTO_AR, REGISTO_P310, REGISTO_P316, REGISTO_P319, join(CAND, 'index.html')],
  ar_no_momento: { registo: REGISTO_AR, url: AR.url, versao: AR.versao_no_ar, shell_md5: AR.shell.md5, shell_bytes: AR.shell.bytes, veredito_do_p206: AR.veredito },
  gerada_por: PECA,
  emissor_md5: md5(readFileSync(join(REPO, PECA))), emissor_bytes: Bf(join(REPO, PECA)),
  publicada: false,
  nota: 'bundle local da candidata v154 (o contentor da nav da portaria deixa de poder ser esmagado), terceira derivacao sobre a v151 que o ar serve. As tres correcoes (portaria sem turno, monitor na portaria, nav alcancavel) sobem juntas. Nada foi publicado, nada foi escrito no banco, nenhuma linha do ledger se fecha aqui.',
};
const nomeEsperado = 'esperado-v' + lido.numero + '.json';
writeFileSync(join(novoDir, nomeEsperado), JSON.stringify(reguas, null, 2) + '\n');
const relidoEsperado = JSON.parse(readFileSync(join(novoDir, nomeEsperado), 'utf8'));
const camposBateram = ['workerMd5', 'workerBytes', 'swMd5', 'swBytes', 'htmlMd5', 'htmlBytes', 'cacheLabel', 'cascaMd5', 'cascaBytes', 'headersMd5', 'publicada'].every((k) => relidoEsperado[k] === reguas[k]);
depois.push({ nome: 'p19_o_esperado_re_lido_do_disco_bate_com_a_corrida', verde: camposBateram && relidoEsperado.emissor_md5 === md5(readFileSync(join(REPO, PECA))), detalhe: { campos: ['workerMd5', 'workerBytes', 'swMd5', 'swBytes', 'htmlMd5', 'htmlBytes', 'cacheLabel', 'cascaMd5', 'cascaBytes', 'headersMd5', 'publicada'], bate: camposBateram, emissor: { md5: reguas.emissor_md5, bytes: reguas.emissor_bytes } } });
const raizDepois = readdirSync(novoDir).filter((f) => statSync(join(novoDir, f)).isFile()).sort();
depois.push({ nome: 'p20_a_raiz_do_bundle_e_esperado_worker_wrangler_e_nada_mais', verde: raizDepois.join(' ') === [nomeEsperado, 'worker.mjs', 'wrangler.toml'].sort().join(' '), detalhe: { raiz: raizDepois } });
const linhasDeBytes = confere_bytes([
  { campo: 'workerBytes', valor: reguas.workerBytes, caminho: join(novoDir, 'worker.mjs') },
  { campo: 'cascaBytes', valor: reguas.cascaBytes, caminho: join(novoDir, 'public', MARCA + '-responsive-presentation.js') },
  { campo: 'manifestoBytes', valor: reguas.manifestoBytes, caminho: join(novoDir, 'public', 'manifest.json') },
  { campo: 'emissor_bytes', valor: reguas.emissor_bytes, caminho: join(REPO, PECA) },
  { campo: 'produto_bytes', valor: reguas.produto_bytes, caminho: candCaminho },
]);
const bytesQueNaoBatem = linhasDeBytes.filter((l) => !l.bate).map((l) => l.campo);
const fingidas = linhasDeBytes.filter((l) => l.igual_ao_len_do_caminho).map((l) => l.campo);
depois.push({
  nome: 'p21_as_cifras_de_bytes_do_registo_batem_com_o_tamanho_lido_do_ficheiro',
  verde: bytesQueNaoBatem.length === 0 && fingidas.length === 0,
  detalhe: { medido: linhasDeBytes, divergentes: bytesQueNaoBatem, com_firma_de_comprimento_de_caminho: fingidas, nota: 'cada cifra confere-se contra o tamanho do ficheiro que o campo nomeia, e produto_bytes e a shell da candidata na sua directoria, nao o worker' },
});

let falhaTotal = falha;
for (const p of depois) { if (!p.verde) falhaTotal++; console.log((p.verde ? 'OK  ' : 'NAO ') + p.nome + ' :: ' + JSON.stringify(p.detalhe)); }
const todos = lista.concat(depois);
const veredito = falhaTotal ? 'P334_VERMELHO ' + (todos.length - falhaTotal) + '/' + falhaTotal : 'P334_VERDE ' + todos.length + '/0';
const registoCaminho = join(REPO, 'evidence/p334-bundle-da-v154-' + SUF + '.json');
if (existsSync(registoCaminho)) throw new Error('ABORTA: o registo ' + registoCaminho + ' ja existe -- use outro P334_SUF, nunca escreva por cima duma corrida');
writeFileSync(registoCaminho, JSON.stringify({
  peca: PECA, em: new Date().toISOString(), sufixo: SUF, veredito,
  total: { ok: todos.length - falhaTotal, falha: falhaTotal },
  portoes: todos,
  emissor_md5: reguas.emissor_md5, emissor_bytes: reguas.emissor_bytes,
  origem: { base: BASE, esperado: ESPERADO_BASE, candidata: CAND, registo_do_ar: REGISTO_AR, registo_do_p310: REGISTO_P310, registo_do_p316: REGISTO_P316, registo_do_p319: REGISTO_P319, novo: NOVO },
  etiquetas: { velha: ctx.etiquetaBase, nova: ctx.etiquetaNova, numero_lido_da_base: numeroBase, numero_lido_do_p319: lido.numero },
  reguas,
  o_que_prova: 'o bundle escrito difere da base v151 em dois corpos e mais nada: o embed HTML e a shell certificada pela cadeia de tres derivacoes (o p310 partiu do feixe que o esperado-v151 e o registo do ar nomeiam no instante desta corrida, o p316 comecou no produto do p310 e o p319 no produto do p316, com os quatro numeros de versao consecutivos lidos dos nomes de directoria), o embed SW tem uma unica etiqueta nova com o numero lido do registo, e o esqueleto fora dos tres embeds e byte a byte igual; os activos do public sao copia byte a byte da base; o worker compila; o esperado re-lido bate com a corrida.',
  o_que_NAO_prova: 'nada do ar depois do envio: esta peca nao publica, nao corre wrangler, nao toca no banco. Ela nao prova que a pagina renderiza nem que a Portaria passa a estar alcancavel -- isso exige passada de browser, que e peca separada depois do deploy. A conferencia do ar depois do envio tambem e separada.',
}, null, 2) + '\n');
console.log(veredito + ' :: ' + registoCaminho + ' :: 0 deploy, 0 publicacao, 0 DDL, 0 escrita no banco, 0 mint, 0 push');
if (falhaTotal) process.exit(1);
