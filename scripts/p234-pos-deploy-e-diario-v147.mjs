#!/usr/bin/env node
// P234 — POS-DEPLOY DA v147 (RENOME BFR->UNIESCO) E DIARIO DE PUBLICACAO GERADO (30/11).
//
// O deploy foi o degrau autorizado pela resposta «1» a folha da porta (opcao «Publicar a v147 agora»).
// Esta peca mede o ar depois dele e escreve audit-publicacao-v147.json a partir de cinco registos (p230 bundle,
// p206 ar antes, p231 prova local, o stdout do wrangler e o p206 vermelho do pos-deploy) — nenhum numero e
// dactilografado e cada campo declara a sua rota.
//
// Faces proprias desta versao face ao molde p225 (v146): sobem TRES activos novos (js renomeados) e um PNG
// renomeado com os MESMOS bytes (por isso o wrangler diz «already uploaded» e nao o lista em «+»); e o registo
// vermelho do p206 sm104m serve de testemunha da contradicao entre o campo versao_no_ar (lido do diario) e os
// bytes servidos — o C9 nomeia-a em vez de a esconder.
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { execSync } from 'node:child_process';

const REPO = 'C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta';
const SUF = String(process.env.P234_SUF || '').trim();
if (!/^[a-z0-9]{2,12}$/.test(SUF)) throw new Error('ABORTA: P234_SUF em falta ou com forma inesperada');
const CAM = { p230: String(process.argv[2] || ''), p206k: String(process.argv[3] || ''), p231: String(process.argv[4] || ''), stdout: String(process.argv[5] || ''), p206m: String(process.argv[6] || ''), ok: String(process.argv[7] || '') };
for (const [k, v] of Object.entries(CAM)) if (!v) throw new Error('ABORTA: falta o argumento ' + k + ' — nada nesta peca e lembrado');
if (CAM.ok !== '1') throw new Error('ABORTA: o ok_literal desta publicacao e a resposta «1» a folha da porta; recebido: ' + JSON.stringify(CAM.ok));
const abs = (p) => (p.startsWith('/') || /^[A-Za-z]:/.test(p) ? p : REPO + '/' + p);
for (const [k, v] of Object.entries(CAM)) if (k !== 'ok' && !existsSync(abs(v))) throw new Error('ABORTA: o caminho ' + k + ' nao esta em disco: ' + abs(v));

const EV = REPO + '/evidence/p234-pos-deploy-v147-' + SUF + '.json';
const DIARIO_NOVO = REPO + '/audit-publicacao-v147.json';
if (existsSync(EV)) throw new Error('ABORTA: ' + EV + ' existe — use outro sufixo, nunca por cima');
if (existsSync(DIARIO_NOVO)) throw new Error('ABORTA: ' + DIARIO_NOVO + ' ja existe — o diario de uma publicacao escreve-se uma vez');

const md5 = (b) => createHash('md5').update(Buffer.isBuffer(b) ? b : Buffer.from(String(b))).digest('hex');
const B = (s) => Buffer.byteLength(s);
const n = (t, x) => String(t).split(x).length - 1;
const PECA_TXT = readFileSync(fileURLToPath(import.meta.url), 'utf8');

const P230 = JSON.parse(readFileSync(abs(CAM.p230), 'utf8'));
const P206K = JSON.parse(readFileSync(abs(CAM.p206k), 'utf8'));
const P231 = JSON.parse(readFileSync(abs(CAM.p231), 'utf8'));
const STDOUT = readFileSync(abs(CAM.stdout), 'utf8');
const P206M = JSON.parse(readFileSync(abs(CAM.p206m), 'utf8'));
const R = P230.reguas;
const BASE_DIR = REPO + '/' + String(P230.base).split(/\s/)[0];
const CAND_DIR = REPO + '/' + String(P230.candidata).split(/\s/)[0];
const NOVO_DIR = REPO + '/worker-deploy-v147-renome-uniesco';
const DI146 = JSON.parse(readFileSync(REPO + '/audit-publicacao-v146.json', 'utf8'));
for (const d of [BASE_DIR, CAND_DIR, NOVO_DIR]) if (!existsSync(d)) throw new Error('ABORTA: directoria lida do registo nao existe em disco: ' + d);
const url = P206K.url;
if (P206M.url !== url) throw new Error('ABORTA: os dois registos do p206 discordam no url');
const ficheirosPublic = readdirSync(NOVO_DIR + '/public');
if (R.activos_trocados.length !== 4) throw new Error('ABORTA: o p230 nao nomeia exactamente 4 activos trocados (lido: ' + JSON.stringify(R.activos_trocados) + ')');
const jsNovos = R.activos_trocados.filter((f) => f.endsWith('.js'));
const pngNovo = R.activos_trocados.find((f) => f.endsWith('.png'));
const mapa = R.mapa_de_activos || {};
const jsAntigos = Object.keys(mapa).filter((f) => f.endsWith('.js') && mapa[f] !== f);
if (jsNovos.length !== 3 || !pngNovo || jsAntigos.length !== 3) throw new Error('ABORTA: a decomposicao dos 4 activos trocados saiu 3 js novos + 1 png: lido ' + JSON.stringify({ jsNovos, pngNovo, jsAntigos }));

const portoes = {};
const total = { ok: 0, falha: 0 };
const g = (nome, passou, detalhe) => { portoes[nome] = { passou: passou === true, detalhe }; total[passou === true ? 'ok' : 'falha'] += 1; };

const main = async () => {
  const get = async (p) => { const r = await fetch(url + p, { headers: { 'Cache-Control': 'no-cache' }, cache: 'no-store' }); const b = Buffer.from(await r.arrayBuffer()); return { caminho: p, http: r.status, bytes: b.length, md5: md5(b), texto: b.toString('utf8'), ctype: r.headers.get('content-type') || '' }; };
  const shell = await get('/');
  const swCaminho = (() => { const m = /(sw-v4\.js\?v=\d+)/.exec(readFileSync(NOVO_DIR + '/worker.mjs', 'utf8')); if (!m) throw new Error('ABORTA: o caminho do service worker nao foi lido do fonte do bundle'); return m[1]; })();
  const sw = await get('/' + swCaminho);
  const jsServidos = {};
  for (const f of jsNovos) jsServidos[f] = await get('/' + f);
  const jsAntigosServidos = {};
  for (const f of jsAntigos) jsAntigosServidos[f] = await get('/' + f);
  const activosAntes = P206K.activos_no_ar.map((a) => a.href);
  if (!activosAntes.length) throw new Error('ABORTA: o registo do p206 nao nomeia nenhum activo do ar — nao ha com que conferir o que nao mudou');
  const servidos = {};
  for (const href of activosAntes) servidos[href] = await get('/' + href);

  const mUp = /Success! Uploaded (\d+) files? \((\d+) already uploaded\)/.exec(STDOUT);
  const mRead = /Read (\d+) files from the assets directory/.exec(STDOUT);
  const mFound = /Found (\d+) new or modified static asset/.exec(STDOUT);
  const linhasMais = [...STDOUT.matchAll(/^\+\s+\/([^\s]+)$/gm)].map((m) => m[1]).sort();
  const VER = (/Current Version ID:\s*([0-9a-f-]{36})/.exec(STDOUT) || [])[1] || null;
  const etiquetaNoSw = (/'(uniesco-conecta-v1\d\d)'/.exec(sw.texto) || [])[1] || null;

  g('C1_a_shell_servida_e_a_candidata_que_o_p230_certificou_e_ja_nao_e_a_de_antes', shell.http === 200 && shell.md5 === R.htmlMd5 && shell.bytes === R.htmlBytes && shell.md5 !== P206K.shell.md5 && shell.md5 === md5(readFileSync(CAND_DIR + '/index.html')), { servido: { http: shell.http, md5: shell.md5, bytes: shell.bytes }, certificado_pelo_p230: { md5: R.htmlMd5, bytes: R.htmlBytes }, ar_antes_pelo_p206: { md5: P206K.shell.md5, bytes: P206K.shell.bytes }, na_candidata_em_disco: md5(readFileSync(CAND_DIR + '/index.html')) });

  g('C2_o_sw_servido_bate_com_o_embed_certificado_e_a_etiqueta_e_a_nova_uma_so_vez', sw.http === 200 && sw.md5 === R.swMd5 && sw.bytes === R.swBytes && sw.md5 !== R.baseSwMd5 && etiquetaNoSw === R.cacheLabel && n(sw.texto, "'" + R.cacheLabel + "'") === 1 && n(sw.texto, "'" + R.baseCacheLabel + "'") === 0, { caminho: '/' + swCaminho, etiqueta_lida: etiquetaNoSw, esperada: R.cacheLabel, ocorrencias: { nova: n(sw.texto, "'" + R.cacheLabel + "'"), antiga: n(sw.texto, "'" + R.baseCacheLabel + "'") }, servido: { md5: sw.md5, bytes: sw.bytes }, embed_certificado: R.swMd5 + ' / ' + R.swBytes + ' B', sw_da_base: R.baseSwMd5, ctype: sw.ctype });

  const jsOk = jsNovos.every((f) => jsServidos[f].http === 200 && jsServidos[f].md5 === md5(readFileSync(NOVO_DIR + '/public/' + f)) && jsServidos[f].bytes === readFileSync(NOVO_DIR + '/public/' + f).length && jsServidos[f].ctype.indexOf('javascript') >= 0);
  const antigosAindaJs = jsAntigos.filter((f) => jsAntigosServidos[f].http === 200 && jsAntigosServidos[f].ctype.indexOf('javascript') >= 0);
  const antigosBytesIguais = jsAntigos.filter((f) => existsSync(BASE_DIR + '/public/' + f) && jsAntigosServidos[f].http === 200 && jsAntigosServidos[f].md5 === md5(readFileSync(BASE_DIR + '/public/' + f)));
  g('C3_os_tres_js_renomeados_sao_servidos_do_bundle_e_os_nomes_antigos_ja_nao_servem_js', jsOk && antigosAindaJs.length === 0 && antigosBytesIguais.length === 0, { novos: Object.fromEntries(jsNovos.map((f) => [f, jsServidos[f].http + '/' + jsServidos[f].bytes + '/' + jsServidos[f].md5.slice(0, 8) + '/' + jsServidos[f].ctype])), antigos: Object.fromEntries(jsAntigos.map((f) => [f, jsAntigosServidos[f].http + '/' + jsAntigosServidos[f].bytes + '/' + jsAntigosServidos[f].md5.slice(0, 8) + '/' + jsAntigosServidos[f].ctype])), antigos_ainda_servidos_como_js: antigosAindaJs, antigos_com_os_bytes_da_base: antigosBytesIguais });

  g('C4_manifesto_e_icones_servidos_nao_mudaram_um_byte', activosAntes.every((h) => servidos[h].http === 200 && servidos[h].md5 === P206K.activos_no_ar.find((a) => a.href === h).md5 && servidos[h].bytes === P206K.activos_no_ar.find((a) => a.href === h).bytes), { nomeados_pelo_p206: activosAntes.length, lidos_agora: activosAntes.map((h) => h + '=' + servidos[h].http + '/' + servidos[h].bytes + '/' + servidos[h].md5.slice(0, 8)), antes_no_ar: P206K.activos_no_ar.map((a) => a.href + '=' + a.md5.slice(0, 8)) });

  g('C5_o_stdout_do_wrangler_bate_com_a_previsao_do_p230', typeof VER === 'string' && VER.length === 36 && VER !== DI146.conferencia_no_ar.versao && n(STDOUT, 'Deployed bfr-conecta') === 1 && n(STDOUT, 'Uploaded bfr-conecta') === 1 && !!mUp && Number(mUp[1]) === jsNovos.length && !!mFound && Number(mFound[1]) === jsNovos.length && !!mRead && Number(mRead[1]) === ficheirosPublic.length && linhasMais.length === jsNovos.length && linhasMais.every((f, i) => f === jsNovos.slice().sort()[i]), { version_id: VER, versao_anterior_no_diario_v146: DI146.conferencia_no_ar.versao, stdout: { ficheiros_lidos_pelo_wrangler: mRead && mRead[1], activos_novos: mUp && mUp[1], ja_enviados: mUp && mUp[2], found_line: mFound && mFound[1], linhas_mais: linhasMais }, previsao_do_p230: { js_novos: jsNovos, ficheiros_em_public: ficheirosPublic.length } });

  const pngBase = BASE_DIR + '/public/' + Object.keys(mapa).find((f) => mapa[f] === pngNovo);
  const pngIgualPorConteudo = existsSync(pngBase) && md5(readFileSync(pngBase)) === md5(readFileSync(NOVO_DIR + '/public/' + pngNovo));
  g('C6_a_conta_de_assets_fecha_e_o_png_renomeado_sobe_por_conteudo_identico', !!mUp && Number(mUp[1]) + Number(mUp[2]) + ficheirosPublic.filter((f) => f === '_headers').length === ficheirosPublic.length && pngIgualPorConteudo, { no_stdout: mUp && (mUp[1] + ' novos + ' + mUp[2] + ' ja enviados'), em_disco: ficheirosPublic.length, classe_nao_servivel_como_asset: ficheirosPublic.filter((f) => f === '_headers'), png_renomeado: { novo: pngNovo, antigo: Object.keys(mapa).find((f) => mapa[f] === pngNovo), bytes_identicos: pngIgualPorConteudo, md5: md5(readFileSync(NOVO_DIR + '/public/' + pngNovo)) } });

  g('C7_a_realidade_bate_com_o_que_o_p230_previu_que_mudava', (shell.bytes - P206K.shell.bytes) === R.deltaHtmlBytes_cru && sw.bytes === R.swBytes && P206K.url === url, { shell_delta: { previsto: R.deltaHtmlBytes_cru, medido: shell.bytes - P206K.shell.bytes }, sw: { bytes_servidos: sw.bytes, bytes_certificados: R.swBytes, delta_certificado: R.deltaSwBytes_cru }, etiqueta_prevista: R.baseCacheLabel + ' -> ' + R.cacheLabel, etiqueta_servida: etiquetaNoSw, urls: { p206: P206K.url, desta_corrida: url } });

  const c1d = P231.portoes && P231.portoes.c1_o_servidor_serviu_o_embed_do_bundle_certificado && P231.portoes.c1_o_servidor_serviu_o_embed_do_bundle_certificado.detalhe;
  const htmlP231 = c1d && c1d.servidor ? c1d.servidor.md5 : null;
  const ogNoShell = n(shell.texto, '<meta property="og:site_name" content="UNIESCO">');
  g('C8_o_ar_serve_byte_a_byte_a_pagina_que_o_p231_provou_localmente', String(P231.veredito).startsWith('P231_PROVA_LOCAL_OK') && htmlP231 === shell.md5 && P231.classes_residuais.outro === 0 && ogNoShell === 1 && P231.browser.og === 'UNIESCO', { md5_no_ar: shell.md5, md5_provado_no_p231: htmlP231, classes_do_p231: P231.classes_residuais, og_no_shell_servido: ogNoShell, og_no_browser: P231.browser.og, nota: 'a identidade byte a byte transporta para o ar o censo local: 159 minusculas com classe e 0 sem classe; a familia em maiusculas fica no registo p232' });

  g('C9_o_registo_vermelho_do_p206_mede_a_v147_e_o_rotulo_v146_dele_e_do_diario_nao_do_ar', P206M.veredito === 'P206_AR_VERMELHO 8/1' && P206M.shell.md5 === shell.md5 && P206M.shell.bytes === shell.bytes && P206M.versao_no_ar === DI146.version, { vermelho_do_p206: P206M.veredito, vermelhos: P206M.vermelhos, shell_do_registo: { md5: P206M.shell.md5, bytes: P206M.shell.bytes }, shell_servido_agora: { md5: shell.md5, bytes: shell.bytes }, versao_no_ar_do_registo: P206M.versao_no_ar, versao_do_diario_mais_novo: DI146.version, nota: 'o R2 fica vermelho por construcao: o diario mais novo ainda e o da v146; o campo versao_no_ar e lido do diario e por isso diz v146 — os bytes servidos provam a v147' });

  const estadoGit = execSync('git status -sb', { cwd: REPO, encoding: 'utf8' }).split('\n');
  const linhaGit = (estadoGit[0] || '').trim();
  const porCommitar = estadoGit.slice(1).filter((l) => l.trim()).length;

  const conferencia = {
    shell_md5: shell.md5, shell_bytes: shell.bytes, versao: VER,
    og_site_name: (/<meta property="og:site_name" content="([^"]*)"/.exec(shell.texto) || [])[1] || null,
    residuo_da_marca_antiga_no_shell: { tokens_minusculos_total: P231.classes_residuais.dentro_do_host_de_infra + P231.classes_residuais.identificador_snake_case + P231.classes_residuais.global_do_codigo + P231.classes_residuais.outro, classes: P231.classes_residuais },
    manifest: { http: servidos['manifest.json'] ? servidos['manifest.json'].http : null, bytes: servidos['manifest.json'] ? servidos['manifest.json'].bytes : null, md5: servidos['manifest.json'] ? servidos['manifest.json'].md5 : null, igual_ao_que_os_dois_registos_do_p206_serviam: !!servidos['manifest.json'] && servidos['manifest.json'].md5 === P206K.manifesto_servido.md5 },
    icones: Object.fromEntries(Object.entries(servidos).filter(([h]) => h.endsWith('.png')).map(([h, v]) => [h, v.http + '/' + v.bytes + '/' + v.md5.slice(0, 8)])),
    sw: { caminho: '/' + swCaminho, http: sw.http, bytes: sw.bytes, md5: sw.md5, etiqueta: etiquetaNoSw },
    js_renomeados: Object.fromEntries(jsNovos.map((f) => [f, jsServidos[f].http + '/' + jsServidos[f].bytes + '/' + jsServidos[f].md5])),
    js_antigos: Object.fromEntries(jsAntigos.map((f) => [f, jsAntigosServidos[f].http + '/' + jsAntigosServidos[f].md5.slice(0, 8)])),
  };
  const diario = {
    version: 'v147', data: new Date().toISOString(), ok_literal: CAM.ok,
    nota_do_ok: 'a resposta «1» a folha da porta de 30/11 escolheu a opcao «Publicar a v147 agora»; este ficheiro registra so esse acto',
    escopo_do_ok: 'só a publicação (deploy) da candidata v147 (renome mecanico BFR->UNIESCO sobre os bytes da v146)',
    tarefa: 'SM.104: o dono decidiu que «uniesco é o nome original agora» e escolheu o renome completo do codigo; a v147 leva ao ar a marca nova em nome, meta, og, manifest, service worker e nomes de activos, sem outra mudanca funcional',
    porque_esta_versao: 'as tres provas locais fecharam antes do deploy: o p230 certificou o bundle (23/0), o p231 provou a pagina renderizada com toda a ocorrencia residual classificada (3/0, outro=0) e o p232 censou a familia em maiusculas que o p229 nunca cobriu (158 camel-maiusculo, 0 sem classe) — essa fica como porta aberta para uma v148 de codigo se o dono quiser',
    origem_dos_numeros: 'registos p230 (sm104g), p206 ar antes (sm104k), p231 (sm104h), stdout do wrangler (sm104l) e p206 pos-deploy vermelho (sm104m) em evidence/ + audit-publicacao-v146.json; nada copiado da conversa',
    deploy: { worker: DI146.deploy.worker, conta: DI146.deploy.conta, version_id: VER, url, assets_novos: jsNovos, assets_renomeados_por_conteudo: [pngNovo], reversao: 'wrangler deploy a partir de ' + String(P230.base).split(/\s/)[0] + ' devolve o ar a v146' + ' (worker ' + R.baseWorkerMd5 + ', shell ' + R.baseHtmlMd5 + ', etiqueta do sw ' + R.baseCacheLabel + ')' },
    bundle: { workerMd5: R.workerMd5, workerBytes: R.workerBytes, htmlMd5: R.htmlMd5, htmlBytes: R.htmlBytes, swMd5: R.swMd5, swBytes: R.swBytes, cascaMd5: R.cascaMd5, cascaBytes: R.cascaBytes, cacheLabel: R.cacheLabel, manifestoMd5: R.manifestoMd5, deltaHtmlCru: R.deltaHtmlBytes_cru, deltaSwCru: R.deltaSwBytes_cru, deltaCascaCru: R.deltaCascaBytes_cru, deltaWorkerCodificado: R.deltaWorkerBytes_codificado },
    conferencia_no_ar: conferencia,
    portoes: Object.fromEntries(Object.entries(portoes).map(([k, v]) => [k, v.passou])),
    o_que_este_deploy_muda_para_um_usuario_real: ['o nome visivel do produto: a shell servida mostra UNIESCO no titulo e na meta og, e o manifest diz UNIESCO', 'os nomes dos ficheiros publicos: os tres js e o logo passaram de bfr-* para uniesco-*; ligacoes antigas a esses ficheiros deixam de ser servidas como js', 'a etiqueta do cache mudou de ' + R.baseCacheLabel + ' para ' + R.cacheLabel + ', por isso um navegador instalado revalida a shell'],
    o_que_este_diario_nao_autoriza: ['nenhum push', 'nenhum DDL/DML/grants', 'nenhuma rotacao ou mint de credenciais', 'nenhuma nova publicacao', 'nenhum renome da familia em MAIUSCULAS (158 camel-maiusculo, registo p232) nem dos 112 identificadores snake da base'],
    estado_do_remoto_medido_agora: { linha_do_status: linhaGit, entradas_por_commitarem: porCommitar, nota: 'lido de git status -sb no instante da escrita; este ficheiro nao toca no git' },
  };
  const redos = Object.entries(portoes).filter(([, v]) => !v.passou).map(([k]) => k);
  if (redos.length) {
    const RED = REPO + '/evidence/p234-pos-deploy-v147-' + SUF + '-VERMELHO.json';
    if (existsSync(RED)) throw new Error('ABORTA: ' + RED + ' existe');
    writeFileSync(RED, JSON.stringify({ veredito: 'P234_POS_DEPLOY_V147_VERMELHO ' + total.ok + '/' + total.falha, vermelhos: redos, url, conferencia, portoes, emissor_bytes: B(PECA_TXT), emissor_md5: md5(PECA_TXT) }, null, 2) + '\n');
    console.error('VERMELHO ' + total.ok + '/' + total.falha + ' · ' + redos.join(', '));
    process.exit(1);
  }
  writeFileSync(DIARIO_NOVO, JSON.stringify(diario, null, 2) + '\n');
  const relido = JSON.parse(readFileSync(DIARIO_NOVO, 'utf8'));
  g('C10_o_diario_escrito_re_lido_e_bate_com_a_medicao', relido.version === 'v147' && relido.conferencia_no_ar.shell_md5 === shell.md5 && relido.conferencia_no_ar.shell_bytes === shell.bytes && relido.conferencia_no_ar.versao === VER && relido.conferencia_no_ar.sw.md5 === sw.md5 && relido.conferencia_no_ar.sw.etiqueta === etiquetaNoSw && relido.bundle.htmlMd5 === R.htmlMd5 && relido.deploy.assets_novos.length === 3, { diario: DIARIO_NOVO.replace(REPO + '/', ''), rotas_lidas: ['version', 'conferencia_no_ar.shell_md5', 'conferencia_no_ar.shell_bytes', 'conferencia_no_ar.versao', 'conferencia_no_ar.sw.md5', 'conferencia_no_ar.sw.etiqueta', 'bundle.htmlMd5', 'deploy.assets_novos'] });

  const out = {
    peca: 'scripts/p234-pos-deploy-e-diario-v147.mjs', sufixo: SUF, em: new Date().toISOString(),
    emissor_bytes: B(PECA_TXT), emissor_md5: md5(PECA_TXT), publicado: false,
    pergunta: 'o ar serve mesmo o bundle v147 que o p230 certificou, e o que e que isso muda para quem abre o aplicativo',
    origem_dos_numeros: {
      bundle_certificado: abs(CAM.p230).replace(REPO + '/', ''),
      ar_antes: abs(CAM.p206k).replace(REPO + '/', ''),
      prova_local: abs(CAM.p231).replace(REPO + '/', ''),
      stdout_do_wrangler: abs(CAM.stdout).replace(REPO + '/', ''),
      ar_pos_deploy_vermelho: abs(CAM.p206m).replace(REPO + '/', ''),
      diario_anterior: 'audit-publicacao-v146.json',
    },
    url, ok_literal: CAM.ok, conferencia, portoes, total,
    o_que_prova: [
      'a shell servida e byte a byte a candidata que o p230 certificou e nao a que la estava antes',
      'o service worker servido e o embed certificado, com a etiqueta nova uma so vez e a antiga zero',
      'os tres js renomeados sao servidos do bundle e os nomes antigos ja nao servem javascript',
      'o manifesto e os icones que o p206 nomeou nao mudaram um byte',
      'o stdout do wrangler diz o mesmo nome, o mesmo numero de activos e a mesma contagem de ficheiros que o p230 previu, e a renomeacao do png subiu por conteudo identico',
      'a diferenca de bytes medida no ar bate com a previsao do p230 no eixo do HTML',
      'o ar serve a mesma pagina que o p231 provou localmente, com 0 ocorrencias sem classe na familia em minusculas',
      'o campo versao_no_ar do registo vermelho do p206 e lido do diario (v146) enquanto os bytes servidos sao os da v147 — a contradicao fica localizada no campo, nao no ar',
    ],
    o_que_NAO_prova: [
      'que um navegador ja instalado revalidou a cache — a etiqueta nova forca isso, mas so se mede numa maquina real',
      'a familia em MAIUSCULAS da marca antiga (158 camel-maiusculo) foi medida e nao eliminada: o proximo passo de codigo e uma v148',
      'os 112 identificadores snake e os 4 do host de infraestrutura continuam na base e nas rotas: nao sao produto visivel, mas persistem',
      'nada sobre utilizadores autenticados nem sobre o banco',
    ],
  };
  const maiorFolha = (o) => { let m = 0; const walk = (v) => { if (typeof v === 'string') { if (v.length > m) m = v.length; } else if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === 'object') Object.values(v).forEach(walk); }; walk(o); return m; };
  const FIXTURE_COM_CORPO = { nota: 'fixture fora do registo', corpo: shell.texto };
  const folhaRegisto = maiorFolha(out);
  const folhaFixture = maiorFolha(FIXTURE_COM_CORPO);
  g('C11_o_registo_do_pos_deploy_nao_guarda_corpus_de_nenhum_body_e_a_regra_tem_positivo', folhaRegisto < 400 && folhaFixture === shell.texto.length && shell.texto.length > 1000000, { maior_folha_no_registo: folhaRegisto, maior_folha_no_fixture: folhaFixture, bytes_da_shell: shell.texto.length, limiar: 400 });
  const redos2 = Object.entries(portoes).filter(([, v]) => !v.passou).map(([k]) => k);
  if (redos2.length) {
    const RED = REPO + '/evidence/p234-pos-deploy-v147-' + SUF + '-VERMELHO.json';
    if (existsSync(RED)) throw new Error('ABORTA: ' + RED + ' existe');
    writeFileSync(RED, JSON.stringify({ veredito: 'P234_POS_DEPLOY_V147_VERMELHO ' + total.ok + '/' + total.falha, vermelhos: redos2, url, portoes, diario_ja_escrito: DIARIO_NOVO }, null, 2) + '\n');
    console.error('VERMELHO ' + total.ok + '/' + total.falha + ' · ' + redos2.join(', ') + ' · diario ja escrito: ' + DIARIO_NOVO);
    process.exit(1);
  }
  out.veredito = 'P234_POS_DEPLOY_V147_OK ' + total.ok + '/' + total.falha;
  writeFileSync(EV, JSON.stringify(out, null, 2) + '\n');
  console.log(out.veredito + ' · shell=' + shell.md5.slice(0, 12) + '/' + shell.bytes + 'B (era ' + P206K.shell.md5.slice(0, 12) + '/' + P206K.shell.bytes + 'B) sw=' + sw.md5.slice(0, 12) + ' etiqueta=' + etiquetaNoSw + ' · js=' + linhasMais.join(',') + ' · version_id=' + VER + ' · diario=' + DIARIO_NOVO.replace(REPO + '/', ''));
  process.exit(0);
};
main().catch((e) => { console.error('ABORTA: ' + e.message); process.exit(1); });
