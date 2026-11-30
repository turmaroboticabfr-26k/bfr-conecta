#!/usr/bin/env node
// P206 — OS ACTIVOS E A IDENTIDADE MEDIDOS NO AR POR HTTP, E NAO NUMA DIRECTORIA (28/11).
//
// O p186 escreve no seu registo um bloco chamado `ar`, mas a linha 266 do fonte faz
// readFileSync(join(RAIZ, ALVO_DIR, 'index.html')) e a presenca de um activo e medida por existsSync nessa
// mesma directoria. Isso mede uma PASTA de candidata. A ronda sm94 leu desse registo que manifest.json e os
// dois icones estavam 'ausentes_na_directoria' e que manifest_name/manifest_short_name nao existiam, e a p203
// construiu a candidata v145 em cima dessa conta. O diario de publicacao da propria v144c ja dizia outra
// coisa: conferencia_no_ar.manifest = 'UNIESCO / UNIESCO / #00399b'.
//
// Esta peca mede a mesma lista por HTTP contra o URL lido do diario de publicacao mais novo. A divergencia
// fica registada com as duas rotas lado a lado, nao harmonizada.
//
// Regras: so leitura. 0 deploy, 0 publicacao, 0 escrita no banco, 0 byte de produto. Escrita unica em
// evidence/p206-*.json. O sufixo e obrigatorio: sem P206_SUF a peca aborta, porque um nome lembrado e o
// mesmo defeito do campo lembrado.
//
// (29/11) A directoria publicada era composta como 'worker-deploy-' + versao + '-uniesco', e a v146 vive em
// 'worker-deploy-v146-cracha-uniesco' — a corrida sm104c abortou la. A resolucao passou a ser medida: o
// bundle.workerMd5 que o diario registou escolhe as candidatas, e a assinatura do conteudo publico exige que
// todas tenham os MESMOS bytes — assim a escolha do nome nao pode mudar o R4. Se diferirem, aborta.
import { readFileSync, writeFileSync, existsSync, mkdirSync, rmSync, readdirSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const REPO = 'C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta';
const EU = readFileSync(fileURLToPath(import.meta.url), 'utf8');
const SUF = String(process.env.P206_SUF || '').trim();
if (!/^[a-z0-9]{2,12}$/.test(SUF)) throw new Error('ABORTA: P206_SUF em falta ou com forma inesperada — o sufixo e assinado por quem corre a peca, nunca por omissao');
const EV = REPO + '/evidence/p206-activos-do-ar-por-http-' + SUF + '.json';
if (existsSync(EV)) throw new Error('ABORTA: ' + EV + ' existe — use outro sufixo, nunca por cima');

const md5 = (b) => createHash('md5').update(Buffer.isBuffer(b) ? b : Buffer.from(String(b))).digest('hex');
const B = (s) => Buffer.byteLength(s);
const n = (t, x) => String(t).split(x).length - 1;

// Identidade de conteudo de uma pasta publicada: lista ordenada caminho:md5:bytes, hasheada uma vez. Serve a
// resolucao da directoria publicada: duas directorias com a mesma assinatura sao o mesmo ar, seja qual for o nome.
const listaRecursiva = (base, pre) => {
  const saida = [];
  for (const e of readdirSync(base, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))) {
    const rel = pre ? pre + '/' + e.name : e.name;
    if (e.isDirectory()) saida.push.apply(saida, listaRecursiva(base + '/' + e.name, rel));
    else { const b = readFileSync(base + '/' + e.name); saida.push(rel + ':' + md5(b) + ':' + b.length); }
  }
  return saida;
};
const assinaturaPublica = (dir) => md5(listaRecursiva(dir, '').join('\n'));

// ------- extractores, escritos uma so vez: o mesmo codigo serve o ar, a directora e o fixture
const refsLocais = (html) => [...String(html).matchAll(/<link[^>]*rel="(manifest|icon|apple-touch-icon)"[^>]*href="([^"]+)"[^>]*>/g)]
  .map((m) => ({ rel: m[1], href: m[2].replace(/^\/+/, '').split('?')[0] }));
const temaDaShell = (html) => { const m = /name="theme-color" content="([^"]+)"/.exec(String(html)); return m ? m[1] : null; };
const ogDaShell = (html) => { const m = /<meta property="og:site_name" content="([^"]*)"/.exec(String(html)); return m ? { presente: true, valor: m[1] } : { presente: false, valor: null }; };
const semOg = (html) => String(html).replace(/<meta property="og:site_name"[^>]*>/g, '');

// Um campo cujo valor e `undefined` nao se escreve em JSON: a chave desaparece do registo e a prosa ao lado
// fica a prometer uma leitura que nunca houve — assim o `hash_shell_esperado` citado neste ciclo veio mudo.
// O predicado e o do `p204` (mesma forma, mesmos casos) somado-lhe o buraco de lista, que o JSON grava como
// null e por isso se cala tambem. Cada ponta tem fixture na mesma corrida, porque um varredor sem positivo
// e um ramo morto.
function caminhosIndefinidos(o, pre) {
  const s = [];
  if (!o || typeof o !== 'object') return s;
  for (const k of Object.keys(o)) {
    const v = o[k];
    if (v === undefined) s.push(pre + k);
    else if (Array.isArray(v)) v.forEach((x, i) => {
      if (x === undefined) s.push(pre + k + '[' + i + ']');
      else if (x && typeof x === 'object') s.push.apply(s, caminhosIndefinidos(x, pre + k + '[' + i + '].'));
    });
    else if (typeof v === 'object') s.push.apply(s, caminhosIndefinidos(v, pre + k + '.'));
  }
  return s;
}

// ------- as regras, puras: cada uma devolve {passou, detalhe}
const REGRAS = {
  R1_a_url_e_as_reguas_sao_lidas_do_diario_de_publicacao_mais_novo: (d) => ({
    passou: typeof d.url === 'string' && /^https:\/\//.test(d.url) && !/\s/.test(d.url) && typeof d.md5_do_diario === 'string' && /^[0-9a-f]{32}$/.test(d.md5_do_diario) && Number(d.bytes_do_diario) > 0,
    detalhe: { diario: d.diario, url: d.url, versao: d.versao_do_diario, md5_do_diario: d.md5_do_diario, bytes_do_diario: d.bytes_do_diario },
  }),
  R2_o_hash_da_shell_servida_e_o_hash_que_o_diario_conferiu: (d) => ({
    passou: d.status === 200 && d.md5_servido === d.md5_do_diario && d.bytes_servido === d.bytes_do_diario,
    detalhe: { status: d.status, servido: { md5: d.md5_servido, bytes: d.bytes_servido }, diario: { md5: d.md5_do_diario, bytes: d.bytes_do_diario } },
  }),
  R3_cada_activo_local_referenciado_na_shell_devolve_200_com_bytes: (d) => ({
    passou: Array.isArray(d.locais) && d.locais.length > 0 && d.locais.every((a) => a.status === 200 && a.bytes > 0),
    detalhe: { referenciados: d.locais.length, falham: d.locais.filter((a) => a.status !== 200 || !(a.bytes > 0)).map((a) => a.href + '=' + a.status + '/' + a.bytes) },
  }),
  R4_os_bytes_servidos_batem_com_a_directoria_publicada: (d) => ({
    passou: Array.isArray(d.pares) && d.pares.length > 0 && d.pares.every((p) => p.md5_servido === p.md5_disco && p.bytes_servido === p.bytes_disco),
    detalhe: { conferidos: d.pares.length, divergentes: d.pares.filter((p) => p.md5_servido !== p.md5_disco || p.bytes_servido !== p.bytes_disco).map((p) => p.caminho + ' ar=' + p.bytes_servido + '/' + String(p.md5_servido).slice(0, 8) + ' disco=' + p.bytes_disco + '/' + String(p.md5_disco).slice(0, 8)) },
  }),
  R5_o_manifesto_servido_declara_o_que_o_navegador_usa: (d) => ({
    passou: d.status === 200 && typeof d.name === 'string' && d.name.length > 0 && typeof d.short_name === 'string' && d.short_name.length > 0 && d.theme_color === d.theme_color_da_shell && d.id === '/',
    detalhe: { status: d.status, name: d.name, short_name: d.short_name, theme_color: d.theme_color, theme_color_da_shell: d.theme_color_da_shell, id: d.id },
  }),
  R6_a_sonda_do_og_site_name_tem_as_duas_pontas: (d) => ({
    passou: d.com_valor === true && d.sem_valor === false,
    detalhe: { ve_com_og: d.com_valor, ve_sem_og: d.sem_valor, valor_lido_no_ar: d.valor_lido },
  }),
  R7_as_duas_rotas_sao_listas_do_mesmo_tamanho_e_a_divergencia_e_lista: (d) => ({
    passou: Array.isArray(d.no_ar) && Array.isArray(d.na_directoria) && d.no_ar.length === d.na_directoria.length && d.no_ar.length > 0 && Array.isArray(d.divergencias),
    detalhe: { activos: d.no_ar.length, divergencias: d.divergencias.map((x) => x.href + ' directora=' + x.existe_na_directoria_da_candidata + ' http=' + x.status_no_ar) },
  }),
  R8_o_registo_nao_guarda_corpus_de_nenhum_body: (d) => ({
    passou: d.strings_maiores_que_o_teto === 0 && n(d.texto_do_registo, '"corpo"') === 0,
    detalhe: { strings_maiores_que_o_teto: d.strings_maiores_que_o_teto, bytes_do_registo: d.bytes_do_registo, teto_de_uma_string: d.teto },
  }),
  // R9 e a regla da publicacao: da VERMELHO contra a v144c (o gap que a v145 fecha) e verde depois do deploy.
  R9_a_shell_servida_declara_og_site_name: (d) => ({
    passou: d.status === 200 && d.og_presente === true && d.og_valor === 'UNIESCO',
    detalhe: { status: d.status, og_presente: d.og_presente, og_valor: d.og_valor },
  }),
};
const nomes = Object.keys(REGRAS);
nomes.forEach((k, i) => { const atalho = 'R' + (i + 1); if (k.slice(0, atalho.length) !== atalho || k.charAt(atalho.length) !== '_') throw new Error('ABORTA: a ordem de ' + k + ' nao resolve em ' + atalho + ' — o atalho do portao e posicional e tem de bater'); });

const portoes = {};
const total = { ok: 0, falha: 0 };
const checa = (atalho, dados) => { const r = dados; portoes[nomes[Number(atalho.slice(1)) - 1]] = { passou: r.passou === true, detalhe: r.detalhe }; total[r.passou === true ? 'ok' : 'falha'] += 1; return r.passou === true; };

const main = async () => {
  // ---- 1) identidade do ar lida do diario de publicacao mais novo
  const diarios = readdirSync(REPO).filter((f) => /^audit-publicacao-v\d+\.json$/.test(f))
    .sort((a, b) => parseInt(/v(\d+)/.exec(a)[1], 10) - parseInt(/v(\d+)/.exec(b)[1], 10));
  const DIARIO = diarios.slice(-1)[0];
  const D = JSON.parse(readFileSync(REPO + '/' + DIARIO, 'utf8'));
  const url = (D.deploy && D.deploy.url) ? D.deploy.url : null;
  const md5Diario = (D.conferencia_no_ar && D.conferencia_no_ar.shell_md5) ? D.conferencia_no_ar.shell_md5 : null;
  const bytesDiario = (D.conferencia_no_ar && D.conferencia_no_ar.shell_bytes) ? D.conferencia_no_ar.shell_bytes : null;
  const manifestoDoDiario = (D.conferencia_no_ar && D.conferencia_no_ar.manifest) ? D.conferencia_no_ar.manifest : null;
  checa('R1', REGRAS.R1_a_url_e_as_reguas_sao_lidas_do_diario_de_publicacao_mais_novo({ diario: DIARIO, url, versao_do_diario: D.version, md5_do_diario: md5Diario, bytes_do_diario: bytesDiario }));
  if (!url || !md5Diario || !bytesDiario) throw new Error('ABORTA: o diario ' + DIARIO + ' nao declara deploy.url com conferencia_no_ar.shell_md5/shell_bytes — a identidade do ar tem de ser lida (campos do topo: ' + Object.keys(D).join(',') + ')');
  const base = url.replace(/\/+$/, '');
  // A directoria publicada nao se compoe de memoria: resolve-se pelo worker que o diario diz ter publicado,
  // e exige-se que todas as candidatas tenham o MESMO conteudo publico — se tiverem, o nome nao muda o R4;
  // se nao tiverem, aborta em vez de escolher uma.
  const workerDoDiario = (D.bundle && D.bundle.workerMd5) || null;
  if (typeof workerDoDiario !== 'string' || !/^[0-9a-f]{32}$/.test(workerDoDiario)) throw new Error('ABORTA: o diario ' + DIARIO + ' nao declara bundle.workerMd5 — a directoria publicada resolve-se pelo worker publicado, nunca por um nome composto (chaves do bundle: ' + Object.keys(D.bundle || {}).join(',') + ')');
  const pref = 'worker-deploy-' + D.version;
  const dirsDaVersao = readdirSync(REPO).filter((f) => (f === pref || f.startsWith(pref + '-')) && statSync(REPO + '/' + f).isDirectory() && existsSync(REPO + '/' + f + '/public') && existsSync(REPO + '/' + f + '/worker.mjs'));
  const comWorkerDoDiario = dirsDaVersao.filter((f) => md5(readFileSync(REPO + '/' + f + '/worker.mjs')) === workerDoDiario);
  if (comWorkerDoDiario.length < 1) throw new Error('ABORTA: nenhuma de ' + dirsDaVersao.length + ' directorias ' + pref + '* tem worker.mjs com o md5 que o diario registou (' + workerDoDiario + ') — o ar publicado nao se compara com uma pasta que nao o gerou');
  const assinaturas = new Set(comWorkerDoDiario.map((f) => assinaturaPublica(REPO + '/' + f + '/public')));
  if (assinaturas.size !== 1) throw new Error('ABORTA: ' + comWorkerDoDiario.length + ' directorias com o worker do diario tem conteudos publicos DIFERENTES (' + comWorkerDoDiario.join(', ') + ') — a directoria publicada nao se escolhe por nome');
  const DIR_PUBLICADA = comWorkerDoDiario.slice().sort()[0];
  const candidatas = readdirSync(REPO).filter((f) => f.startsWith('bfr-candidata-' + D.version) && statSync(REPO + '/' + f).isDirectory());
  if (candidatas.length !== 1) throw new Error('ABORTA: ' + candidatas.length + ' directorias comecam por bfr-candidata-' + D.version + ' — a rota da candidata so pode ser medida contra uma, nunca contra um nome lembrado');
  const DIR_CANDIDATA = candidatas[0];

  const get = async (p) => {
    const r = await fetch(base + p, { headers: { 'Cache-Control': 'no-cache' }, cache: 'no-store' });
    const b = Buffer.from(await r.arrayBuffer());
    return { status: r.status, bytes: b.length, md5: md5(b), corpo: b };
  };

  // ---- 2) a shell servida
  const shell = await get('/');
  const html = shell.corpo.toString('utf8');
  const refs = refsLocais(html);
  const tema = temaDaShell(html);
  const og = ogDaShell(html);
  checa('R2', REGRAS.R2_o_hash_da_shell_servida_e_o_hash_que_o_diario_conferiu({ status: shell.status, md5_servido: shell.md5, md5_do_diario: md5Diario, bytes_servido: shell.bytes, bytes_do_diario: bytesDiario }));

  // ---- 3) cada activo local, no ar e na directora publicada (a mesma lista, duas rotas)
  const noAr = [];
  const naPublicada = [];
  for (const a of refs) {
    const r = await get('/' + a.href);
    noAr.push({ rel: a.rel, href: a.href, status: r.status, bytes: r.bytes, md5: r.md5 });
    const caminhoDisco = REPO + '/' + DIR_PUBLICADA + '/public/' + a.href;
    const naDisco = existsSync(caminhoDisco) ? readFileSync(caminhoDisco) : null;
    naPublicada.push({ rel: a.rel, href: a.href, caminho: DIR_PUBLICADA + '/public/' + a.href, bytes: naDisco ? naDisco.length : null, md5: naDisco ? md5(naDisco) : null });
  }
  checa('R3', REGRAS.R3_cada_activo_local_referenciado_na_shell_devolve_200_com_bytes({ locais: noAr }));
  const pares = noAr.map((a) => { const d = naPublicada.find((x) => x.href === a.href); return { caminho: a.href, md5_servido: a.md5, bytes_servido: a.bytes, md5_disco: d ? d.md5 : null, bytes_disco: d ? d.bytes : null }; });
  checa('R4', REGRAS.R4_os_bytes_servidos_batem_com_a_directoria_publicada({ pares }));

  // ---- 4) o manifesto servido
  const man = await get('/manifest.json');
  let manJson = {};
  try { manJson = JSON.parse(man.corpo.toString('utf8')); } catch (e) { manJson = {}; }
  checa('R5', REGRAS.R5_o_manifesto_servido_declara_o_que_o_navegador_usa({ status: man.status, name: manJson.name, short_name: manJson.short_name, theme_color: manJson.theme_color, theme_color_da_shell: tema, id: manJson.id }));
  checa('R9', REGRAS.R9_a_shell_servida_declara_og_site_name({ status: shell.status, og_presente: og.presente, og_valor: og.valor }));

  // ---- 5) a rota da directora da candidata, sobre a qual a ronda sm94 leu o que leu
  const naDirectoria = refs.map((a) => ({ rel: a.rel, href: a.href, existe_na_directoria_da_candidata: existsSync(REPO + '/' + DIR_CANDIDATA + '/' + a.href) }));
  const divergencias = refs.map((a) => {
    const d = naDirectoria.find((x) => x.href === a.href);
    const h = noAr.find((x) => x.href === a.href);
    const existe = d ? d.existe_na_directoria_da_candidata : null;
    const status = h ? h.status : null;
    return { href: a.href, rel: a.rel, existe_na_directoria_da_candidata: existe, status_no_ar: status, sao_a_mesma_afirmacao: existe === (status === 200) };
  }).filter((x) => x.sao_a_mesma_afirmacao === false);
  checa('R7', REGRAS.R7_as_duas_rotas_sao_listas_do_mesmo_tamanho_e_a_divergencia_e_lista({ no_ar: noAr, na_directoria: naDirectoria, divergencias }));

  // ---- 6) o fixture, com o mesmo codigo: servidor local com o activo presente e com a sua falta
  const pasta = tmpdir() + '/p206-fixture-' + SUF;
  if (existsSync(pasta)) rmSync(pasta, { recursive: true, force: true });
  mkdirSync(pasta, { recursive: true });
  const htmlFx = '<html><head><meta name="theme-color" content="#00399b"><meta property="og:site_name" content="UNIESCO">'
    + '<link rel="manifest" href="manifest.json"><link rel="icon" href="existe.png"><link rel="apple-touch-icon" href="tambem-existe.png"></head><body>x</body></html>';
  writeFileSync(pasta + '/manifest.json', JSON.stringify({ name: 'UNIESCO', short_name: 'UNIESCO', theme_color: '#00399b', id: '/', icons: [{ src: 'existe.png' }] }));
  writeFileSync(pasta + '/existe.png', Buffer.alloc(1234, 7));
  writeFileSync(pasta + '/tambem-existe.png', Buffer.alloc(4321, 9));
  const srv = createServer((req, res) => {
    const alvo = (req.url === '/' ? '/index.html' : String(req.url).split('?')[0]);
    if (alvo === '/index.html') { const corpo = req.headers['x-sem'] === '1' ? semOg(htmlFx) : htmlFx; res.writeHead(200, { 'content-type': 'text/html' }); res.end(corpo); return; }
    const ficheiro = pasta + alvo;
    if (!existsSync(ficheiro)) { res.writeHead(404); res.end(''); return; }
    const corpo = readFileSync(ficheiro);
    res.writeHead(200, { 'content-type': alvo.endsWith('.json') ? 'application/json' : 'image/png' }); res.end(corpo);
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const porta = srv.address().port;
  const lerFx = async (caminho) => { const r = await fetch('http://127.0.0.1:' + porta + caminho); const b = Buffer.from(await r.arrayBuffer()); return { status: r.status, bytes: b.length, md5: md5(b), corpo: b }; };
  const fx = {};
  {
    const s = await lerFx('/');
    const h = s.corpo.toString('utf8');
    const lista = refsLocais(h);
    const medidos = [];
    for (const a of lista) { const r = await lerFx('/' + a.href); medidos.push({ rel: a.rel, href: a.href, status: r.status, bytes: r.bytes, md5: r.md5 }); }
    const comFalta = await lerFx('/nao-existe.png');
    fx.r3_tudo_200 = REGRAS.R3_cada_activo_local_referenciado_na_shell_devolve_200_com_bytes({ locais: medidos });
    fx.r3_um_404 = REGRAS.R3_cada_activo_local_referenciado_na_shell_devolve_200_com_bytes({ locais: medidos.concat([{ rel: 'icon', href: 'nao-existe.png', status: comFalta.status, bytes: comFalta.bytes }]) });
    const par = medidos.map((a) => { const disco = existsSync(pasta + '/' + a.href) ? readFileSync(pasta + '/' + a.href) : null; return { caminho: a.href, md5_servido: a.md5, bytes_servido: a.bytes, md5_disco: disco ? md5(disco) : null, bytes_disco: disco ? disco.length : null }; });
    fx.r4_iguais = REGRAS.R4_os_bytes_servidos_batem_com_a_directoria_publicada({ pares: par });
    fx.r4_trocados = REGRAS.R4_os_bytes_servidos_batem_com_a_directoria_publicada({ pares: par.map((p, i) => (i === 0 ? { ...p, bytes_disco: p.bytes_disco + 1 } : p)) });
    const mj = JSON.parse((await lerFx('/manifest.json')).corpo.toString('utf8'));
    fx.r5_bom = REGRAS.R5_o_manifesto_servido_declara_o_que_o_navegador_usa({ status: 200, name: mj.name, short_name: mj.short_name, theme_color: mj.theme_color, theme_color_da_shell: temaDaShell(h), id: mj.id });
    fx.r5_sem_short_name = REGRAS.R5_o_manifesto_servido_declara_o_que_o_navegador_usa({ status: 200, name: mj.name, short_name: '', theme_color: mj.theme_color, theme_color_da_shell: temaDaShell(h), id: mj.id });
    fx.r5_cor_errada = REGRAS.R5_o_manifesto_servido_declara_o_que_o_navegador_usa({ status: 200, name: mj.name, short_name: mj.short_name, theme_color: '#ff0000', theme_color_da_shell: temaDaShell(h), id: mj.id });
    fx.r6_com = REGRAS.R6_a_sonda_do_og_site_name_tem_as_duas_pontas({ com_valor: ogDaShell(h).presente === true, sem_valor: ogDaShell(semOg(h)).presente === true, valor_lido: ogDaShell(h).valor });
    fx.r6_sem = REGRAS.R6_a_sonda_do_og_site_name_tem_as_duas_pontas({ com_valor: ogDaShell(semOg(h)).presente === true, sem_valor: ogDaShell(semOg(h)).presente === true, valor_lido: ogDaShell(semOg(h)).valor });
    fx.r9_no_fixture_com_og = REGRAS.R9_a_shell_servida_declara_og_site_name({ status: s.status, og_presente: ogDaShell(h).presente, og_valor: ogDaShell(h).valor });
    fx.r9_no_fixture_sem_og = REGRAS.R9_a_shell_servida_declara_og_site_name({ status: s.status, og_presente: ogDaShell(semOg(h)).presente, og_valor: ogDaShell(semOg(h)).valor });
    fx.r7_divergencia_detectada = REGRAS.R7_as_duas_rotas_sao_listas_do_mesmo_tamanho_e_a_divergencia_e_lista({
      no_ar: lista.map((a) => ({ rel: a.rel, href: a.href, status: 200 })),
      na_directoria: lista.map((a) => ({ rel: a.rel, href: a.href, existe_na_directoria_da_candidata: a.href === 'tambem-existe.png' ? false : true })),
      divergencias: [{ href: 'tambem-existe.png', existe_na_directoria_da_candidata: false, status_no_ar: 200 }],
    });
    fx.r7_divergencia_nao_detectada = REGRAS.R7_as_duas_rotas_sao_listas_do_mesmo_tamanho_e_a_divergencia_e_lista({
      no_ar: lista.map((a) => ({ rel: a.rel, href: a.href, status: 200 })),
      na_directoria: lista.slice(0, lista.length - 1).map((a) => ({ rel: a.rel, href: a.href, existe_na_directoria_da_candidata: true })),
      divergencias: [],
    });
    fx.r8_cor_no_registo = REGRAS.R8_o_registo_nao_guarda_corpus_de_nenhum_body({ strings_maiores_que_o_teto: 0, texto_do_registo: JSON.stringify({ corpo: h }), bytes_do_registo: B(h), teto: 160 });
    fx.r8_sem_cor = REGRAS.R8_o_registo_nao_guarda_corpus_de_nenhum_body({ strings_maiores_que_o_teto: 0, texto_do_registo: JSON.stringify({ href: 'a.png' }), bytes_do_registo: 40, teto: 160 });
  }
  srv.close();
  rmSync(pasta, { recursive: true, force: true });
  // As duas pontas do varredor, no mesmo codigo que julga o registo: o sujo tem de dar os tres caminhos
  // (chave de objecto, chave dentro de item de lista e item de lista ele proprio) e o limpo zero.
  const guardaFx = {
    sujo: caminhosIndefinidos({ a: 1, b: { c: undefined }, d: [{ e: undefined }, 2], f: [undefined] }, ''),
    limpo: caminhosIndefinidos({ a: 1, b: { c: null }, d: [{ e: 0, f: 'x' }, 2], g: [] }, ''),
  };
  const pontas = {
    r3: [fx.r3_tudo_200.passou === true, fx.r3_um_404.passou === false],
    r4: [fx.r4_iguais.passou === true, fx.r4_trocados.passou === false],
    r5: [fx.r5_bom.passou === true, fx.r5_sem_short_name.passou === false, fx.r5_cor_errada.passou === false],
    r6: [fx.r6_com.passou === true, fx.r6_sem.passou === false],
    r7: [fx.r7_divergencia_detectada.passou === true, fx.r7_divergencia_nao_detectada.passou === false],
    r8: [fx.r8_sem_cor.passou === true, fx.r8_cor_no_registo.passou === false],
    r9: [fx.r9_no_fixture_com_og.passou === true, fx.r9_no_fixture_sem_og.passou === false],
    guarda_campos_vazios: [guardaFx.sujo.length === 3, guardaFx.limpo.length === 0],
  };
  const fixtureOk = Object.values(pontas).every((v) => v.every((x) => x === true));
  if (!fixtureOk) {
    const RED = REPO + '/evidence/p206-activos-do-ar-por-http-' + SUF + '-FIXTURE-VERMELHO.json';
    if (existsSync(RED)) throw new Error('ABORTA: ' + RED + ' existe — use outro sufixo, nunca por cima');
    writeFileSync(RED, JSON.stringify({ veredito: 'P206_FIXTURE_VERMELHO', pontas, regras: Object.fromEntries(Object.entries(fx).map(([k, v]) => [k, { passou: v.passou, detalhe: v.detalhe }])) }, null, 2) + '\n');
    throw new Error('ABORTA: o fixture nao dispara nas duas pontas (' + JSON.stringify(Object.fromEntries(Object.entries(pontas).map(([k, v]) => [k, v]))) + ')');
  }

  // R6 julgada pelo fixture: o que se mede aqui e o codigo da sonda ter as duas pontas, nao o estado do ar.
  checa('R6', { passou: fx.r6_com.passou === true && fx.r6_sem.passou === false, detalhe: { ve_com_og_no_fixture: fx.r6_com.passou, ve_sem_og_no_fixture: fx.r6_sem.passou === false, valor_lido_no_ar: og.valor } });

  // ---- 7) o registo: so hashes, bytes e codigos de estado
  const registo = {
    peca: 'scripts/p206-activos-do-ar-por-http.mjs', sufixo: SUF, em: new Date().toISOString(),
    emissor_bytes: Buffer.byteLength(EU), emissor_md5: md5(EU),
    pergunta: 'o que a shell servida promete contra o que o ar realmente devolve — medido por HTTP, nao por existsSync numa pasta de candidata',
    origem_das_reguas: { diario: DIARIO, url_do_campo: 'deploy.url', hash_do_campo: 'conferencia_no_ar.shell_md5', manifest_do_diario: manifestoDoDiario },
    url: base, versao_no_ar: D.version,
    directoria_publicada: { nome: DIR_PUBLICADA, candidatas_com_o_worker_do_diario: comWorkerDoDiario, assinatura_do_conteudo_publico: assinaturas.values().next().value },
    shell: { status: shell.status, bytes: shell.bytes, md5: shell.md5, theme_color: tema, og_site_name: og.presente ? og.valor : null },
    manifesto_servido: { status: man.status, bytes: man.bytes, md5: man.md5, name: manJson.name, short_name: manJson.short_name, theme_color: manJson.theme_color, id: manJson.id, icons: Array.isArray(manJson.icons) ? manJson.icons.length : 0 },
    activos_no_ar: noAr,
    activos_na_directoria_publicada: naPublicada,
    rota_da_directoria_da_candidata: { directoria: DIR_CANDIDATA, lista: naDirectoria },
    divergencias_entre_o_ar_e_a_directoria_da_candidata: divergencias,
    o_que_prova: [
      'a lista de activos e a mesma que o p186 extrai da shell, mas aqui cada item e pedido ao URL publicado',
      'o hash da shell servida bate com o que o diario de publicacao conferiu',
      'o manifesto servido devolve name, short_name, theme_color e id lidos do JSON servido',
      'os bytes de cada activo do ar batem com os do directorio publicado',
      'a directoria publicada foi resolvida pelo bundle.workerMd5 do diario e pela assinatura do conteudo publico — nunca por um nome composto',
      'as duas rotas (ar e directora da candidata) ficam como listas separadas, com a divergencia em lista propria',
    ],
    o_que_NAO_prova: [
      'o que um navegador instalado mostra, porque nenhuma maquina real abriu o URL',
      'que a v145 seja melhor do que a v144c: esta peca mede o ar actual, nao uma candidata',
      'o conteudo de um body — aqui ficam hash, bytes e codigo de estado',
    ],
    portoes, total,
  };
  const textoDoRegisto = JSON.stringify(registo);
  const maiores = [];
  const varre = (o, caminho) => {
    if (typeof o === 'string') { if (B(o) > 160 && !caminho.startsWith('o_que_')) maiores.push(caminho + '=' + B(o)); return; }
    if (Array.isArray(o)) { o.forEach((x, i) => varre(x, caminho + '[' + i + ']')); return; }
    if (o && typeof o === 'object') { for (const k of Object.keys(o)) varre(o[k], caminho ? caminho + '.' + k : k); }
  };
  varre(registo, '');
  checa('R8', REGRAS.R8_o_registo_nao_guarda_corpus_de_nenhum_body({ strings_maiores_que_o_teto: maiores.length, texto_do_registo: textoDoRegisto, bytes_do_registo: B(textoDoRegisto), teto: 160 }));
  registo.bytes_do_corpo_antes_do_veredito = B(textoDoRegisto);
  registo.strings_do_registo_maiores_que_160_fora_da_prosa = maiores;
  const vaziosAntes = caminhosIndefinidos(registo, '');
  if (vaziosAntes.length) throw new Error('ABORTA: ' + vaziosAntes.length + ' campos undefined nao seriam escritos no registo: ' + JSON.stringify(vaziosAntes) + ' - a prosa ao lado prometeria uma leitura que nao houve');
  registo.guarda_de_campos_vazios = { verificado: true, caminhos_vazios: vaziosAntes.length, sujo_do_fixture: guardaFx.sujo.length, limpo_do_fixture: guardaFx.limpo.length };
  const vermelhos = Object.entries(portoes).filter(([, v]) => !v.passou).map(([k]) => k);
  if (vermelhos.length) {
    registo.veredito = 'P206_AR_VERMELHO ' + total.ok + '/' + total.falha;
    registo.vermelhos = vermelhos;
    const RED = REPO + '/evidence/p206-activos-do-ar-por-http-' + SUF + '-VERMELHO.json';
    if (existsSync(RED)) throw new Error('ABORTA: ' + RED + ' existe — use outro sufixo, nunca por cima');
    writeFileSync(RED, JSON.stringify(registo, null, 2) + '\n');
    console.error(registo.veredito + ' · ' + vermelhos.join(', ') + ' · o registo vermelho leva a medicao toda, porque um vermelho sem dados nao e prova de nada');
    process.exit(1);
  }
  registo.veredito = 'P206_AR_OK ' + total.ok + '/' + total.falha;
  writeFileSync(EV, JSON.stringify(registo, null, 2) + '\n');
  console.log(registo.veredito + ' · ar=' + base + ' · shell=' + shell.md5.slice(0, 12) + '/' + shell.bytes + ' B · manifesto=' + man.status + '/' + man.bytes + ' name=' + manJson.name + '/' + manJson.short_name + ' · activos ' + noAr.filter((a) => a.status === 200).length + '/' + noAr.length + ' a 200 · og_site_name=' + og.presente + ' · divergencias_ar_vs_candidata=' + divergencias.length + ' · campos_vazios_no_registo=' + registo.guarda_de_campos_vazios.caminhos_vazios + ' fixture_sujo=' + guardaFx.sujo.length + ' fixture_limpo=' + guardaFx.limpo.length);
  process.exit(0);
};
main().catch((e) => { console.error('ABORTA: ' + e.message); process.exit(1); });
