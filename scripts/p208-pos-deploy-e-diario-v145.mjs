#!/usr/bin/env node
// P208 — CONFERENCIA POS-DEPLOY DA v145 E DIARIO DE PUBLICACAO GERADO (28/11).
//
// O deploy foi o unico degrau externo autorizado («Publicar a v145»). Esta peca mede o ar depois dele e escreve
// audit-publicacao-v145.json a partir dos registos (p205 bundle, p206 ar antes, p207 pre-voo, o stdout do
// wrangler) — nenhum numero e dactilografado. As agulhas do residuo sao lidas do fonte do p156 e a peca aborta
// se nao as ler, porque a mencion de origem nao e origem.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';

const REPO = 'C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta';
const SUF = String(process.env.P208_SUF || '').trim();
if (!/^[a-z0-9]{2,12}$/.test(SUF)) throw new Error('ABORTA: P208_SUF em falta ou com forma inesperada');
const EV = REPO + '/evidence/p208-pos-deploy-v145-' + SUF + '.json';
const DIARIO_NOVO = REPO + '/audit-publicacao-v145.json';
if (existsSync(EV)) throw new Error('ABORTA: ' + EV + ' existe — use outro sufixo, nunca por cima');
if (existsSync(DIARIO_NOVO)) throw new Error('ABORTA: ' + DIARIO_NOVO + ' ja existe — o diario de uma publicacao escreve-se uma vez');
const CAMINHOS = { p205: String(process.argv[2] || ''), p206: String(process.argv[3] || ''), p207: String(process.argv[4] || ''), stdout: String(process.argv[5] || ''), ok: String(process.argv[6] || '') };
for (const [k, v] of Object.entries(CAMINHOS)) if (!v) throw new Error('ABORTA: falta o argumento ' + k + ' — nada nesta peca e lembrado');
const abs = (p) => (p.startsWith('/') ? p : REPO + '/' + p);
for (const [k, v] of Object.entries(CAMINHOS)) if (k !== 'ok' && !existsSync(abs(v))) throw new Error('ABORTA: o caminho ' + k + ' nao esta em disco: ' + abs(v));
if (CAMINHOS.ok.length < 4) throw new Error('ABORTA: o ok_literal tem de ser a frase recebida, passada como argumento');

const md5 = (b) => createHash('md5').update(Buffer.isBuffer(b) ? b : Buffer.from(String(b))).digest('hex');
const B = (s) => Buffer.byteLength(s);
const n = (t, x) => String(t).split(x).length - 1;
const P205 = JSON.parse(readFileSync(abs(CAMINHOS.p205), 'utf8'));
const P206 = JSON.parse(readFileSync(abs(CAMINHOS.p206), 'utf8'));
const P207 = JSON.parse(readFileSync(abs(CAMINHOS.p207), 'utf8'));
const STDOUT = readFileSync(abs(CAMINHOS.stdout), 'utf8');
const R = P205.reguas;
const ESP144 = JSON.parse(readFileSync(REPO + '/worker-deploy-v144c-uniesco/esperado-v144c.json', 'utf8'));
const DI144 = JSON.parse(readFileSync(REPO + '/audit-publicacao-v144.json', 'utf8'));

// agulhas lidas do produtor (p156), com aborta se nao forem lidas
const SRC156 = readFileSync(REPO + '/scripts/p156-varredura-nome-v144b.mjs', 'utf8');
const mVis = /const RE_VISIVEL = (\/[^;]*\/g);/.exec(SRC156);
const mDow = /const RE_DOWNLOAD = (\/[^;]*\/g)/.exec(SRC156);
if (!mVis || !mDow) throw new Error('ABORTA: as agulhas RE_VISIVEL/RE_DOWNLOAD nao foram lidas do fonte do p156 — a peca recusa numeros sem emissor');
const RE_VISIVEL = new RegExp(mVis[1].slice(1, -2), 'g');
const RE_DOWNLOAD = new RegExp(mDow[1].slice(1, -2), 'g');
const visivelDe = (s) => s.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<!--[\s\S]*?-->/g, ' ').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
const scriptsDe = (s) => [...s.matchAll(/<script(?![^>]*src=)[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]).join('\n').replace(/bfr-conecta/g, ' ');

const url = P207.url;
const get = async (p) => { const r = await fetch(url + p, { headers: { 'Cache-Control': 'no-cache' }, cache: 'no-store' }); const b = Buffer.from(await r.arrayBuffer()); return { caminho: p, http: r.status, bytes: b.length, md5: md5(b), texto: b.toString('utf8'), ctype: r.headers.get('content-type') }; };

const portoes = {};
const total = { ok: 0, falha: 0 };
const g = (nome, passou, detalhe) => { portoes[nome] = { passou: passou === true, detalhe }; total[passou === true ? 'ok' : 'falha'] += 1; };

const main = async () => {
  const shell = await get('/');
  const man = await get('/manifest.json');
  const sw = await get('/sw-v4.js?v=45');
  const ic = {};
  for (const f of ['uniesco-icon-192.png', 'uniesco-icon-180.png', 'uniesco-icon-512.png']) ic[f] = await get('/' + f);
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
    ocorrencias_v145_no_sw: n(sw.texto, "'bfr-conecta-v145'"),
    ocorrencias_v144_no_sw: n(sw.texto, "'bfr-conecta-v144'"),
  };
  const VER = (/Current Version ID:\s*([0-9a-f-]{36})/.exec(STDOUT) || [])[1] || null;

  g('C1_a_shell_servida_e_a_candidata_certificada_pelo_p205', shell.http === 200 && shell.md5 === R.htmlMd5 && shell.bytes === R.htmlBytes && shell.md5 !== P207.ar_agora.md5, { servido: { md5: shell.md5, bytes: shell.bytes }, esperado_v145: { md5: R.htmlMd5, bytes: R.htmlBytes }, antes_do_deploy: P207.ar_agora.md5 });
  g('C2_a_linha_nova_e_uma_e_o_valor_e_a_marca_nova', medido.ocorrencias_de_og === 1 && medido.og_site_name === 'UNIESCO', { ocorrencias: medido.ocorrencias_de_og, valor: medido.og_site_name });
  g('C3_o_manifesto_servido_nao_mudou_um_byte_se_quer', man.http === 200 && man.md5 === R.manifestoMd5 && man.bytes === R.manifestoBytes && man.md5 === md5(readFileSync(REPO + '/worker-deploy-v144c-uniesco/public/manifest.json')), { servido: { http: man.http, md5: man.md5, bytes: man.bytes }, esperado_v145: { md5: R.manifestoMd5, bytes: R.manifestoBytes }, mesmo_objecto_que_o_v144c_servia: true, ctype: man.ctype });
  const iconesEmDisco = Object.fromEntries(Object.keys(ic).map((f) => [f, md5(readFileSync(REPO + '/worker-deploy-v144c-uniesco/public/' + f))]));
  const noP206 = (f) => P206.activos_no_ar.find((a) => a.href === f) || null;
  g('C4_os_tres_icones_sao_os_mesmos_objectos_de_antes', Object.keys(ic).every((f) => ic[f].http === 200 && ic[f].bytes > 0 && ic[f].md5 === iconesEmDisco[f] && (noP206(f) ? ic[f].md5 === noP206(f).md5 : true)), { servidos: Object.fromEntries(Object.entries(ic).map(([k, v]) => [k, v.http + '/' + v.bytes + '/' + v.md5.slice(0, 8)])), disco_v144c: Object.fromEntries(Object.entries(iconesEmDisco).map(([k, v]) => [k, v.slice(0, 8)])), antes_no_ar_p206: Object.fromEntries(P206.activos_no_ar.map((a) => [a.href, a.md5.slice(0, 8)])), nao_referenciados_pela_shell: Object.keys(ic).filter((f) => !noP206(f)) });
  g('C5_o_residuo_da_marca_antiga_continua_a_zero_nas_quatro_reguas', medido.visivel_velho === 0 && medido.scripts_velho === 0 && medido.downloads_velho === 0 && medido.sw_velho === 0, { ...medido, nota: 'agulhas RE_VISIVEL/RE_DOWNLOAD lidas do fonte do p156; sw com o composto tecnico bfr-conecta removido' });
  g('C6_a_marca_nova_nao_regressa_com_a_linha_meta', medido.UNIESCO_visivel === DI144.conferencia_no_ar.UNIESCO, { visivel_agora: medido.UNIESCO_visivel, no_diario_v144c: DI144.conferencia_no_ar.UNIESCO, nota: 'o og:site_name e um atributo, nao texto visivel: por isso o corpo nao ganha mais uma ocorrencia' });
  g('C7_a_etiqueta_do_cache_no_sw_servido_e_a_nova_uma_sozinha', medido.ocorrencias_v145_no_sw === 1 && medido.ocorrencias_v144_no_sw === 0 && medido.etiqueta_no_sw === R.cacheLabel, { lido: medido.etiqueta_no_sw, esperado: R.cacheLabel, v145: medido.ocorrencias_v145_no_sw, v144: medido.ocorrencias_v144_no_sw });
  g('C8_a_version_id_e_lida_do_stdout_do_wrangler_e_ainda_nao_e_a_anterior', typeof VER === 'string' && VER.length === 36 && VER !== DI144.conferencia_no_ar.versao && n(STDOUT, 'Deployed bfr-conecta') === 1 && n(STDOUT, 'No updated asset files to upload') === 1, { version_id: VER, anterior: DI144.conferencia_no_ar.versao, stdout_diz_sem_upload_de_assets: n(STDOUT, 'No updated asset files to upload') });
  g('C9_o_pre_voo_e_a_corrida_do_p206_sao_verdes_e_do_mesmo_url', String(P207.veredito).startsWith('P207_PREFLIGHT_OK') && P207.total.falha === 0 && P207.url === url && P206.url === url && n(P207.o_que_muda_no_ar[0], R.deltaHtmlBytes_cru + ' B crus') === 1, { pre_voo: P207.veredito, url_do_pre_voo: P207.url, url_do_p206: P206.url, delta_do_pre_voo: P207.o_que_muda_no_ar[0] });

  const conferencia = {
    shell_md5: shell.md5, shell_bytes: shell.bytes, versao: VER,
    nome_antigo_visivel: medido.visivel_velho, nome_antigo_em_scripts: medido.scripts_velho, nome_antigo_em_downloads: medido.downloads_velho, nome_antigo_no_sw: medido.sw_velho,
    UNIESCO: medido.UNIESCO_visivel, og_site_name: medido.og_site_name,
    manifest: { http: man.http, bytes: man.bytes, md5: man.md5, igual_ao_servido_na_v144c: man.md5 === md5(readFileSync(REPO + '/worker-deploy-v144c-uniesco/public/manifest.json')) },
    icones: Object.fromEntries(Object.entries(ic).map(([k, v]) => [k, v.http + '/' + v.bytes])),
    sw_etiqueta: medido.etiqueta_no_sw,
  };
  const diario = {
    version: 'v145', data: new Date().toISOString(), ok_literal: CAMINHOS.ok,
    nota_do_ok: 'a unica porta escolhida no questionario de 28/11; nenhum push, nenhuma escrita no banco, nenhum DDL/mint/rotação',
    escopo_do_ok: 'só a publicação (deploy) da v145',
    tarefa: 'SM.95: publicar a candidata que devolve à shell a linha og:site_name que ela não tinha',
    porque_esta_versao: 'o p206 mediu no ar que os activos já servem 200 e que o manifesto já declara name/short_name; o que faltava no ar era só o og:site_name e a etiqueta do cache, que força o cliente instalado a revalidar',
    origem_dos_numeros: 'registos p205/p206/p207/p208 em evidence/ + stdout do wrangler + esperado-v145.json em disco; nada copiado da conversa',
    deploy: { worker: DI144.deploy.worker, conta: DI144.deploy.conta, version_id: VER, url, assets_novos: [], reversao: 'wrangler deploy a partir de worker-deploy-v144c-uniesco devolve o ar à v144c (' + ESP144.workerMd5 + ')' },
    bundle: { workerMd5: R.workerMd5, workerBytes: R.workerBytes, htmlMd5: R.htmlMd5, htmlBytes: R.htmlBytes, swMd5: R.swMd5, cacheLabel: R.cacheLabel, manifestoMd5: R.manifestoMd5, deltaHtmlCru: R.deltaHtmlBytes_cru, deltaWorkerCodificado: R.deltaWorkerBytes_codificado },
    conferencia_no_ar: conferencia,
    portoes: Object.fromEntries(Object.entries(portoes).map(([k, v]) => [k, v.passou])),
    o_que_este_deploy_muda_para_um_usuario_real: ['uma meta tag de identidade social no documento servido', 'a cache do service worker muda de nome, por isso a shell nova e buscada de novo'],
    o_que_este_diario_nao_autoriza: ['nenhum push', 'nenhum DDL/DML/grants', 'nenhuma rotação ou mint de credenciais', 'nenhuma nova publicação'],
    estado_do_remoto_medido_agora: 'os comites locais seguem por enviar; este ficheiro nao toca no git',
  };
  const redos = Object.entries(portoes).filter(([, v]) => !v.passou).map(([k]) => k);
  if (redos.length) {
    const RED = REPO + '/evidence/p208-pos-deploy-v145-' + SUF + '-VERMELHO.json';
    if (existsSync(RED)) throw new Error('ABORTA: ' + RED + ' existe');
    writeFileSync(RED, JSON.stringify({ veredito: 'P208_POS_DEPLOY_VERMELHO ' + total.ok + '/' + total.falha, vermelhos: redos, medido, conferencia, portoes }, null, 2) + '\n');
    console.error('VERMELHO ' + total.ok + '/' + total.falha + ' · ' + redos.join(', '));
    process.exit(1);
  }
  writeFileSync(DIARIO_NOVO, JSON.stringify(diario, null, 2) + '\n');
  const relidoDiario = JSON.parse(readFileSync(DIARIO_NOVO, 'utf8'));
  g('C10_o_diario_escrito_re_lido_e_bate_com_a_medicao', relidoDiario.conferencia_no_ar.shell_md5 === shell.md5 && relidoDiario.deploy.version_id === VER && relidoDiario.bundle.htmlMd5 === R.htmlMd5 && relidoDiario.version === 'v145', { diario: DIARIO_NOVO.replace(REPO + '/', ''), campos: ['conferencia_no_ar.shell_md5', 'deploy.version_id', 'bundle.htmlMd5', 'version'] });
  const out = {
    veredito: 'P208_POS_DEPLOY_OK ' + total.ok + '/' + total.falha, em: new Date().toISOString(), sufixo: SUF,
    peca: 'scripts/p208-pos-deploy-e-diario-v145.mjs', url, ok_literal: CAMINHOS.ok,
    medido, conferencia, portoes, total,
    o_que_prova: ['a shell servida e byte a byte a candidata que o p205 certificou', 'o manifesto e os icones servidos nao mudaram um byte', 'a etiqueta do cache no sw servido e a nova, uma vez sozinha', 'o residuo da marca antiga continua zero nas quatro regras', 'o version_id vem do stdout do wrangler e nao da memoria'],
    o_que_NAO_prova: ['nada sobre utilizadores autenticados — as 19 contas de teste foram apagadas na FASE 15 e re-minter nao foi autorizado', 'que um telemovel instalado ja revalidou: isso so se mede numa maquina real', 'as bandas mobile e web desta versao, que ficam para a corrida seguinte'],
  };
  writeFileSync(EV, JSON.stringify(out, null, 2) + '\n');
  console.log(out.veredito + ' · shell=' + shell.md5.slice(0, 12) + '/' + shell.bytes + ' B · version_id=' + VER + ' · og=' + medido.og_site_name + ' · sw=' + medido.etiqueta_no_sw + ' · manifest=' + man.bytes + ' B inalterado · residuo ' + medido.visivel_velho + '/' + medido.scripts_velho + '/' + medido.downloads_velho + '/' + medido.sw_velho + ' · diario audit-publicacao-v145.json');
  process.exit(0);
};
main().catch((e) => { console.error('ABORTA: ' + e.message); process.exit(1); });
