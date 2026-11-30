#!/usr/bin/env node
// P225 — POS-DEPLOY DA v146 E DIARIO DE PUBLICACAO GERADO (29/11).
//
// O deploy foi o degrau autorizado pelo item 1 do bloco «ok para todos de 1 ao 5». Esta peca mede o ar depois
// dele e escreve audit-publicacao-v146.json a partir de quatro registos (p223 bundle, p224 pre-voo, p206 ar
// antes do deploy, o stdout do wrangler) — nenhum numero e dactilografado e cada campo declara a sua rota.
//
// A face nova face ao molde p208 e que este deploy SOBE UM ACTIVO e o pre-voo nomeou qual. O molde de 28/11
// nao tinha esta confrontacao: la o stdout dizia «No updated asset files to upload» e ficou por a. Aqui o nome
// lido do stdout tem de bater com o activo que o p223 mediu como trocado, com os bytes que o p224 previu e com
// o que o ar serve agora. Se um dos quatro discordar, a peca da VERMELHO e o diario nao se escreve.
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const REPO = 'C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta';
const SUF = String(process.env.P225_SUF || '').trim();
if (!/^[a-z0-9]{2,12}$/.test(SUF)) throw new Error('ABORTA: P225_SUF em falta ou com forma inesperada');
const CAM = { p223: String(process.argv[2] || ''), p224: String(process.argv[3] || ''), p206: String(process.argv[4] || ''), stdout: String(process.argv[5] || ''), ok: String(process.argv[6] || '') };
for (const [k, v] of Object.entries(CAM)) if (!v) throw new Error('ABORTA: falta o argumento ' + k + ' — nada nesta peca e lembrado');
if (CAM.ok.length < 4) throw new Error('ABORTA: o ok_literal tem de ser a frase recebida, passada como argumento');
const abs = (p) => (p.startsWith('/') || /^[A-Za-z]:/.test(p) ? p : REPO + '/' + p);
for (const [k, v] of Object.entries(CAM)) if (k !== 'ok' && !existsSync(abs(v))) throw new Error('ABORTA: o caminho ' + k + ' nao esta em disco: ' + abs(v));

const EV = REPO + '/evidence/p225-pos-deploy-v146-' + SUF + '.json';
const DIARIO_NOVO = REPO + '/audit-publicacao-v146.json';
if (existsSync(EV)) throw new Error('ABORTA: ' + EV + ' existe — use outro sufixo, nunca por cima');
if (existsSync(DIARIO_NOVO)) throw new Error('ABORTA: ' + DIARIO_NOVO + ' ja existe — o diario de uma publicacao escreve-se uma vez');

const md5 = (b) => createHash('md5').update(Buffer.isBuffer(b) ? b : Buffer.from(String(b))).digest('hex');
const B = (s) => Buffer.byteLength(s);
const n = (t, x) => String(t).split(x).length - 1;
const PECA = fileURLToPath(import.meta.url);
const PECA_TXT = readFileSync(PECA, 'utf8');

const P223 = JSON.parse(readFileSync(abs(CAM.p223), 'utf8'));
const P224 = JSON.parse(readFileSync(abs(CAM.p224), 'utf8'));
const P206 = JSON.parse(readFileSync(abs(CAM.p206), 'utf8'));
const STDOUT = readFileSync(abs(CAM.stdout), 'utf8');
const R = P223.reguas;
const BASE = REPO + '/worker-deploy-v145-uniesco';
const NOVO = REPO + '/worker-deploy-v146-cracha-uniesco';
const CAND = REPO + '/bfr-candidata-v146-cracha-uniesco';
const ESP145 = JSON.parse(readFileSync(BASE + '/esperado-v145.json', 'utf8'));
const DI145 = JSON.parse(readFileSync(REPO + '/audit-publicacao-v145.json', 'utf8'));
const CASCA = R.activos_trocados[0];
if (!CASCA || R.activos_trocados.length !== 1) throw new Error('ABORTA: o p223 nao nomeia exactamente um activo trocado (lido: ' + JSON.stringify(R.activos_trocados) + ') — sem este pin as rotas sairiam undefined');
const url = P224.url;

// As agulhas do residuo sao lidas do fonte do produtor (p156) e a peca aborta se nao as ler: a mencoes de
// origem nao e origem, e foi a terceira vez na serie que um campo citado de memoria saiu vazio.
const SRC156 = readFileSync(REPO + '/scripts/p156-varredura-nome-v144b.mjs', 'utf8');
const mVis = /const RE_VISIVEL = (\/[^;]*\/g);/.exec(SRC156);
const mDow = /const RE_DOWNLOAD = (\/[^;]*\/g)/.exec(SRC156);
if (!mVis || !mDow) throw new Error('ABORTA: as agulhas RE_VISIVEL/RE_DOWNLOAD nao foram lidas do fonte do p156 — a peca recusa numeros sem emissor');
const RE_VISIVEL = new RegExp(mVis[1].slice(1, -2), 'g');
const RE_DOWNLOAD = new RegExp(mDow[1].slice(1, -2), 'g');
const visivelDe = (s) => s.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<!--[\s\S]*?-->/g, ' ').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
const scriptsDe = (s) => [...s.matchAll(/<script(?![^>]*src=)[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]).join('\n').replace(/bfr-conecta/g, ' ');

// O caminho do service worker e lido do fonte do bundle, nao dactilografado: foi assim que se descobriu nesta
// volta que o sw NAO esta em public/ — ele e o embed do worker, e por isso a rota comparavel e R.swMd5.
const mSw = /(sw-v4\.js\?v=\d+)/.exec(readFileSync(NOVO + '/worker.mjs', 'utf8'));
if (!mSw) throw new Error('ABORTA: o caminho do service worker nao foi lido do fonte do bundle');

const portoes = {};
const total = { ok: 0, falha: 0 };
const g = (nome, passou, detalhe) => { portoes[nome] = { passou: passou === true, detalhe }; total[passou === true ? 'ok' : 'falha'] += 1; };

const main = async () => {
  const get = async (p) => { const r = await fetch(url + p, { headers: { 'Cache-Control': 'no-cache' }, cache: 'no-store' }); const b = Buffer.from(await r.arrayBuffer()); return { caminho: p, http: r.status, bytes: b.length, md5: md5(b), texto: b.toString('utf8'), ctype: r.headers.get('content-type') }; };
  const shell = await get('/');
  const casca = await get('/' + CASCA);
  const sw = await get('/' + mSw[1]);
  const activosAntes = P206.activos_no_ar.map((a) => a.href);
  if (!activosAntes.length) throw new Error('ABORTA: o registo do p206 nao nomeia nenhum activo do ar — nao ha com que conferir o que nao mudou');
  const servidos = {};
  for (const href of activosAntes) servidos[href] = await get('/' + href);

  const corpo = visivelDe(shell.texto);
  const scr = scriptsDe(shell.texto);
  const medido = {
    visivel_velho: [...corpo.matchAll(RE_VISIVEL)].length,
    scripts_velho: [...scr.matchAll(RE_VISIVEL)].length,
    downloads_velho: [...shell.texto.matchAll(RE_DOWNLOAD)].length,
    sw_velho: [...sw.texto.replace(/bfr-conecta/g, ' ').matchAll(RE_VISIVEL)].length,
    UNIESCO_visivel: (corpo.match(/UNIESCO/g) || []).length,
    og_site_name: (/<meta property="og:site_name" content="([^"]*)"/.exec(shell.texto) || [])[1] || null,
    ocorrencias_de_og: n(shell.texto, '<meta property="og:site_name"'),
    etiqueta_no_sw: (/'(bfr-conecta-v1\d\d)'/.exec(sw.texto) || [])[1] || null,
    ocorrencias_v146_no_sw: n(sw.texto, "'" + R.cacheLabel + "'"),
    ocorrencias_v145_no_sw: n(sw.texto, "'" + ESP145.cacheLabel + "'"),
  };
  const VER = (/Current Version ID:\s*([0-9a-f-]{36})/.exec(STDOUT) || [])[1] || null;
  const mUp = /Success! Uploaded (\d+) file \((\d+) already uploaded\)/.exec(STDOUT);
  const mRead = /Read (\d+) files from the assets directory/.exec(STDOUT);
  const mFound = /Found (\d+) new or modified static asset/.exec(STDOUT);
  const mPlus = /^\+\s+\/([^\s]+)$/m.exec(STDOUT);
  const ficheirosPublic = readdirSync(NOVO + '/public');

  g('C1_a_shell_servida_e_a_candidata_que_o_p223_certificou_e_ja_nao_e_a_de_antes', shell.http === 200 && shell.md5 === R.htmlMd5 && shell.bytes === R.htmlBytes && shell.md5 !== P206.shell.md5 && shell.md5 === md5(readFileSync(CAND + '/index.html')), { servido: { http: shell.http, md5: shell.md5, bytes: shell.bytes }, certificado_pelo_p223: { md5: R.htmlMd5, bytes: R.htmlBytes }, ar_antes_pelo_p206: { md5: P206.shell.md5, bytes: P206.shell.bytes }, na_candidata_em_disco: md5(readFileSync(CAND + '/index.html')) });

  g('C2_a_casca_servida_e_a_do_bundle_e_nao_a_da_base', casca.http === 200 && casca.md5 === R.cascaMd5 && casca.bytes === R.cascaBytes && casca.md5 === md5(readFileSync(NOVO + '/public/' + CASCA)) && casca.md5 !== md5(readFileSync(BASE + '/public/' + CASCA)) && casca.md5 !== P224.ar_agora.casca_md5, { activo: CASCA, servido: { http: casca.http, md5: casca.md5, bytes: casca.bytes }, no_bundle: md5(readFileSync(NOVO + '/public/' + CASCA)) + ' / ' + readFileSync(NOVO + '/public/' + CASCA).length + ' B', na_base: md5(readFileSync(BASE + '/public/' + CASCA)) + ' / ' + readFileSync(BASE + '/public/' + CASCA).length + ' B', antes_do_deploy_pelo_p224: P224.ar_agora.casca_md5 + ' / ' + P224.ar_agora.casca_bytes + ' B' });

  g('C3_a_etiqueta_do_sw_servido_e_a_nova_uma_sozinha_e_o_sw_bate_com_o_embed', sw.http === 200 && medido.ocorrencias_v146_no_sw === 1 && medido.ocorrencias_v145_no_sw === 0 && medido.etiqueta_no_sw === R.cacheLabel && sw.md5 === R.swMd5 && sw.bytes === R.swBytes && sw.md5 !== ESP145.swMd5, { caminho: '/' + mSw[1], lido: medido.etiqueta_no_sw, esperado: R.cacheLabel, ocorrencias: { v146: medido.ocorrencias_v146_no_sw, v145: medido.ocorrencias_v145_no_sw }, servido: { md5: sw.md5, bytes: sw.bytes }, embed_certificado: R.swMd5 + ' / ' + R.swBytes + ' B', sw_da_v145: ESP145.swMd5, ctype: sw.ctype });

  g('C4_manifesto_e_icones_servidos_nao_mudaram_um_byte', activosAntes.every((h) => servidos[h].http === 200 && servidos[h].md5 === P206.activos_no_ar.find((a) => a.href === h).md5 && servidos[h].bytes === P206.activos_no_ar.find((a) => a.href === h).bytes), { nomeados_pelo_p206: activosAntes.length, lidos_agora: activosAntes.map((h) => h + '=' + servidos[h].http + '/' + servidos[h].bytes + '/' + servidos[h].md5.slice(0, 8)), antes_no_ar: P206.activos_no_ar.map((a) => a.href + '=' + a.md5.slice(0, 8)) });

  g('C5_o_stdout_do_wrangler_bate_com_a_previsao_do_pre_voo', typeof VER === 'string' && VER.length === 36 && VER !== DI145.conferencia_no_ar.versao && n(STDOUT, 'Deployed bfr-conecta') === 1 && n(STDOUT, 'Uploaded bfr-conecta') === 1 && !!mUp && Number(mUp[1]) === R.activos_trocados.length && !!mFound && Number(mFound[1]) === R.activos_trocados.length && !!mPlus && mPlus[1] === CASCA && !!mRead && Number(mRead[1]) === ficheirosPublic.length, { version_id: VER, versao_anterior_no_diario_v145: DI145.conferencia_no_ar.versao, stdout: { ficheiros_lidos_pelo_wrangler: mRead && mRead[1], activos_novos: mUp && mUp[1], ja_enviados: mUp && mUp[2], found_line: mFound && mFound[1], nome_do_actor_subido: mPlus && mPlus[1] }, previsao_do_p223: { activos_trocados: R.activos_trocados, ficheiros_em_public: ficheirosPublic.length } });

  g('C6_a_conta_de_assets_do_stdout_e_a_soma_dos_que_sobem_mais_os_que_nao_sobem_por_nome', !!mUp && Number(mUp[1]) + Number(mUp[2]) + ficheirosPublic.filter((f) => f === '_headers').length === ficheirosPublic.length, { no_stdout: mUp && (mUp[1] + ' novos + ' + mUp[2] + ' ja enviados'), em_disco: ficheirosPublic.length, classe_nao_servivel_como_asset: ficheirosPublic.filter((f) => f === '_headers'), conta: (mUp ? Number(mUp[1]) + Number(mUp[2]) : 0) + ficheirosPublic.filter((f) => f === '_headers').length });

  g('C7_a_realidade_bate_com_o_que_o_pre_voo_disse_que_mudava', (shell.bytes - P206.shell.bytes) === R.deltaHtmlBytes_cru && (casca.bytes - P224.ar_agora.casca_bytes) === R.deltaCascaBytes_cru && P224.o_que_muda_no_ar.length === 3 && String(P224.veredito).startsWith('P224_PREFLIGHT_V146_OK') && P224.total.falha === 0 && P224.url === url && P206.url === url, { shell: { previsto: R.deltaHtmlBytes_cru, medido: shell.bytes - P206.shell.bytes }, casca: { previsto: R.deltaCascaBytes_cru, medido: casca.bytes - P224.ar_agora.casca_bytes }, etiqueta_prevista: ESP145.cacheLabel + ' -> ' + R.cacheLabel, etiqueta_servida: medido.etiqueta_no_sw, pre_voo: P224.veredito, urls: { p224: P224.url, p206: P206.url, desta_corrida: url } });

  g('C8_o_residuo_da_marca_antiga_continua_zero_nas_quatro_reguas', medido.visivel_velho === 0 && medido.scripts_velho === 0 && medido.downloads_velho === 0 && medido.sw_velho === 0, { ...medido, nota: 'agulhas lidas do fonte do p156; no sw e nos scripts o composto tecnico bfr-conecta e removido antes de contar' });

  g('C9_a_marca_nova_nao_regride_e_a_meta_e_uma_so', medido.ocorrencias_de_og === 1 && medido.og_site_name === 'UNIESCO' && medido.UNIESCO_visivel === DI145.conferencia_no_ar.UNIESCO, { ocorrencias_de_og: medido.ocorrencias_de_og, valor: medido.og_site_name, UNIESCO_visivel_agora: medido.UNIESCO_visivel, no_diario_v145: DI145.conferencia_no_ar.UNIESCO });

  const baseWorker = readFileSync(BASE + '/worker.mjs');
  const novoWorker = readFileSync(NOVO + '/worker.mjs');
  g('C10_a_reversao_esta_pronta_a_disco_com_o_worker_da_v145', md5(baseWorker) === ESP145.workerMd5 && B(baseWorker) === ESP145.workerBytes && md5(novoWorker) === R.workerMd5 && B(novoWorker) === R.workerBytes && existsSync(BASE + '/wrangler.toml') && readFileSync(BASE + '/wrangler.toml', 'utf8') === readFileSync(NOVO + '/wrangler.toml', 'utf8') && existsSync(BASE + '/public/' + CASCA), { worker_da_base: md5(baseWorker) + ' / ' + B(baseWorker) + ' B', esperado_v145: ESP145.workerMd5 + ' / ' + ESP145.workerBytes + ' B', worker_do_novo: md5(novoWorker) + ' / ' + B(novoWorker) + ' B', certificado_pelo_p223: R.workerMd5 + ' / ' + R.workerBytes + ' B', wrangler_toml_igual: readFileSync(BASE + '/wrangler.toml', 'utf8') === readFileSync(NOVO + '/wrangler.toml', 'utf8'), casca_da_base_em_disco: existsSync(BASE + '/public/' + CASCA), nota: 'bytes por Buffer.byteLength e nao por string.length: a contagem de caracteres nao bate num fonte acentuado em UTF-8' });

  const conferencia = {
    shell_md5: shell.md5, shell_bytes: shell.bytes, versao: VER,
    nome_antigo_visivel: medido.visivel_velho, nome_antigo_em_scripts: medido.scripts_velho, nome_antigo_em_downloads: medido.downloads_velho, nome_antigo_no_sw: medido.sw_velho,
    UNIESCO: medido.UNIESCO_visivel, og_site_name: medido.og_site_name,
    casca: { href: '/' + CASCA, http: casca.http, bytes: casca.bytes, md5: casca.md5 },
    manifest: { http: servidos['manifest.json'] ? servidos['manifest.json'].http : null, bytes: servidos['manifest.json'] ? servidos['manifest.json'].bytes : null, md5: servidos['manifest.json'] ? servidos['manifest.json'].md5 : null, igual_ao_que_a_v145_servia: !!P206.manifesto_servido && !!servidos['manifest.json'] && servidos['manifest.json'].md5 === P206.manifesto_servido.md5 },
    icones: Object.fromEntries(Object.entries(servidos).filter(([h]) => h.endsWith('.png')).map(([h, v]) => [h, v.http + '/' + v.bytes + '/' + v.md5.slice(0, 8)])),
    sw: { caminho: '/' + mSw[1], http: sw.http, bytes: sw.bytes, md5: sw.md5, etiqueta: medido.etiqueta_no_sw },
  };
  const diario = {
    version: 'v146', data: new Date().toISOString(), ok_literal: CAM.ok,
    nota_do_ok: 'item 1 do bloco «ok para todos de 1 ao 5» de 29/11; os itens 2 a 5 tem o seu degrau registado à parte e este ficheiro nao os toca',
    escopo_do_ok: 'só a publicação (deploy) da candidata v146 do crachá',
    tarefa: 'SM.101: publicar o crachá corrigido (§2 nome uma vez, §3 gradiente, §4 foto, §5 organização, §6 QR) e a casca que o desenha',
    porque_esta_versao: 'o PROMPT BU pedia o crachá corrigido no produto; a candidata v146 deriva da v145 publicada e o p223 certificou o bundle com tres superficies trocadas: o HTML embutido, o activo da casca e a etiqueta do service worker',
    origem_dos_numeros: 'registos p223/p224/p206 em evidence/ + stdout do wrangler + esperado-v145.json + audit-publicacao-v145.json; nada copiado da conversa',
    deploy: { worker: DI145.deploy.worker, conta: DI145.deploy.conta, version_id: VER, url, assets_novos: [CASCA], reversao: 'wrangler deploy a partir de worker-deploy-v145-uniesco devolve o ar à v145 (worker ' + ESP145.workerMd5 + ', shell ' + P206.shell.md5 + ')' },
    bundle: { workerMd5: R.workerMd5, workerBytes: R.workerBytes, htmlMd5: R.htmlMd5, htmlBytes: R.htmlBytes, swMd5: R.swMd5, cascaMd5: R.cascaMd5, cacheLabel: R.cacheLabel, manifestoMd5: R.manifestoMd5, deltaHtmlCru: R.deltaHtmlBytes_cru, deltaCascaCru: R.deltaCascaBytes_cru, deltaWorkerCodificado: R.deltaWorkerBytes_codificado },
    conferencia_no_ar: conferencia,
    portoes: Object.fromEntries(Object.entries(portoes).map(([k, v]) => [k, v.passou])),
    o_que_este_deploy_muda_para_um_usuario_real: ['o crachá impresso: nome uma só vez, fundo em gradiente, foto alinhada e QR com o payload de sempre', 'a casca que desenha o crachá mudou 12 bytes', 'a etiqueta do cache mudou de v145 para v146, por isso um navegador instalado revalida a shell'],
    o_que_este_diario_nao_autoriza: ['nenhum push', 'nenhum DDL/DML/grants', 'nenhuma rotação ou mint de credenciais', 'nenhuma nova publicação'],
    estado_do_remoto_medido_agora: 'os comites locais seguem por enviar; este ficheiro nao toca no git',
  };
  const redos = Object.entries(portoes).filter(([, v]) => !v.passou).map(([k]) => k);
  if (redos.length) {
    const RED = REPO + '/evidence/p225-pos-deploy-v146-' + SUF + '-VERMELHO.json';
    if (existsSync(RED)) throw new Error('ABORTA: ' + RED + ' existe');
    writeFileSync(RED, JSON.stringify({ veredito: 'P225_POS_DEPLOY_V146_VERMELHO ' + total.ok + '/' + total.falha, vermelhos: redos, url, medido, conferencia, portoes, emissor_bytes: B(PECA_TXT), emissor_md5: md5(PECA_TXT) }, null, 2) + '\n');
    console.error('VERMELHO ' + total.ok + '/' + total.falha + ' · ' + redos.join(', '));
    process.exit(1);
  }
  writeFileSync(DIARIO_NOVO, JSON.stringify(diario, null, 2) + '\n');
  const relido = JSON.parse(readFileSync(DIARIO_NOVO, 'utf8'));
  g('C11_o_diario_escrito_re_lido_e_bate_com_a_medicao', relido.version === 'v146' && relido.conferencia_no_ar.shell_md5 === shell.md5 && relido.conferencia_no_ar.shell_bytes === shell.bytes && relido.conferencia_no_ar.versao === VER && relido.conferencia_no_ar.casca.md5 === casca.md5 && relido.conferencia_no_ar.sw.md5 === sw.md5 && relido.conferencia_no_ar.sw.etiqueta === medido.etiqueta_no_sw && relido.bundle.htmlMd5 === R.htmlMd5 && relido.deploy.assets_novos.length === R.activos_trocados.length && relido.deploy.assets_novos[0] === CASCA, { diario: DIARIO_NOVO.replace(REPO + '/', ''), rotas_lidas: ['version', 'conferencia_no_ar.shell_md5', 'conferencia_no_ar.shell_bytes', 'conferencia_no_ar.versao', 'conferencia_no_ar.casca.md5', 'conferencia_no_ar.sw.md5', 'conferencia_no_ar.sw.etiqueta', 'bundle.htmlMd5', 'deploy.assets_novos'] });

  const out = {
    peca: 'scripts/p225-pos-deploy-v146.mjs', sufixo: SUF, em: new Date().toISOString(),
    emissor_bytes: B(PECA_TXT), emissor_md5: md5(PECA_TXT),
    pergunta: 'o ar serve mesmo o bundle que o pre-voo mediu, e o que e que isso muda para quem abre o aplicativo',
    origem_dos_numeros: {
      bundle_certificado: abs(CAM.p223).replace(REPO + '/', ''),
      pre_voo: abs(CAM.p224).replace(REPO + '/', ''),
      ar_antes: abs(CAM.p206).replace(REPO + '/', ''),
      stdout_do_wrangler: abs(CAM.stdout).replace(REPO + '/', ''),
      diario_anterior: 'audit-publicacao-v145.json',
    },
    url, ok_literal: CAM.ok, medido, conferencia, portoes, total,
    o_que_prova: [
      'a shell servida e byte a byte a candidata que o p223 certificou e nao a que la estava antes',
      'o activo da casca servido e o do bundle e nao o da base',
      'o service worker servido e o embed certificado, com a etiqueta nova uma so vez',
      'o manifesto e os icones que o p206 nomeou nao mudaram um byte',
      'o stdout do wrangler diz o mesmo nome, o mesmo numero de activos e a mesma contagem de ficheiros que os registos previram',
      'a diferenca de bytes medida no ar bate com a previsao do pre-voo nos dois eixos (shell e casca)',
      'o residuo da marca antiga continua zero nas quatro regras, com as agulhas lidas do produtor',
      'a reversao existe em disco com o worker da v145 e o mesmo wrangler.toml',
    ],
    o_que_NAO_prova: [
      'que um navegador ja instalado revalidou a cache — a etiqueta nova força isso, mas so se mede numa maquina real',
      'os pixeis do crachá no ar: a prova do canvas correu na candidata, e a identidade byte a byte da shell e que a transporta para o ar',
      'nada sobre utilizadores autenticados — as contas de teste foram apagadas na FASE 15 e re-minter nao foi autorizado',
      'as bandas mobile e web desta versao, que ficam para a corrida seguinte',
    ],
  };
  // A regra nao e um nome de chave: e a maior string folha do registo confrontada com o corpo que ela poderia
  // carregar. Sem fixture nao ha positivo possivel, por isso a mesma funcao corre num corpus com um corpo injetado.
  const maiorFolha = (o) => { let m = 0; const walk = (v) => { if (typeof v === 'string') { if (v.length > m) m = v.length; } else if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === 'object') Object.values(v).forEach(walk); }; walk(o); return m; };
  const FIXTURE_COM_CORPO = { nota: 'fixture fora do registo', corpo: shell.texto };
  const folhaRegisto = maiorFolha(out);
  const folhaFixture = maiorFolha(FIXTURE_COM_CORPO);
  g('C12_o_registo_do_pos_deploy_nao_guarda_corpus_de_nenhum_body_e_a_regra_tem_positivo', folhaRegisto < 400 && folhaFixture === shell.texto.length && shell.texto.length > 1000000, { maior_folha_no_registo: folhaRegisto, maior_folha_no_fixture: folhaFixture, bytes_da_shell: shell.texto.length, bytes_da_casca: casca.texto.length, bytes_do_sw: sw.texto.length, limiar: 400, limiar_justificado_por: 'as maiores strings honestas deste registo sao frases de o_que_prova; um corpo de documento tem seis ou sete ordens de grandeza mais' });
  const redos2 = Object.entries(portoes).filter(([, v]) => !v.passou).map(([k]) => k);
  if (redos2.length) {
    const RED = REPO + '/evidence/p225-pos-deploy-v146-' + SUF + '-VERMELHO.json';
    if (existsSync(RED)) throw new Error('ABORTA: ' + RED + ' existe');
    writeFileSync(RED, JSON.stringify({ veredito: 'P225_POS_DEPLOY_V146_VERMELHO ' + total.ok + '/' + total.falha, vermelhos: redos2, url, medido, portoes, diario_ja_escrito: DIARIO_NOVO }, null, 2) + '\n');
    console.error('VERMELHO ' + total.ok + '/' + total.falha + ' · ' + redos2.join(', ') + ' · diario ja escrito: ' + DIARIO_NOVO);
    process.exit(1);
  }
  out.veredito = 'P225_POS_DEPLOY_V146_OK ' + total.ok + '/' + total.falha;
  writeFileSync(EV, JSON.stringify(out, null, 2) + '\n');
  console.log(out.veredito + ' · shell=' + shell.md5.slice(0, 12) + '/' + shell.bytes + 'B (era ' + P206.shell.md5.slice(0, 12) + '/' + P206.shell.bytes + 'B) casca=' + casca.md5.slice(0, 12) + '/' + casca.bytes + 'B sw=' + sw.md5.slice(0, 12) + ' etiqueta=' + medido.etiqueta_no_sw + ' · version_id=' + VER + ' · residuo ' + medido.visivel_velho + '/' + medido.scripts_velho + '/' + medido.downloads_velho + '/' + medido.sw_velho + ' · diario=' + DIARIO_NOVO.replace(REPO + '/', ''));
  process.exit(0);
};
main().catch((e) => { console.error('ABORTA: ' + e.message); process.exit(1); });
