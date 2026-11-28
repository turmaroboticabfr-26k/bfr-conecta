#!/usr/bin/env node
// P207 — PRE-VOO DA v145: O AR AINDA E O QUE O p206 MEDIU, E O QUE MUDA E UMA LINHA (28/11).
//
// So leitura. Nada e publicado por esta peca: ela prova, no instante antes do deploy, (i) que o ar continua a
// ser a shell cujo hash o p206 leu, (ii) que o bundle candidato esta em disco e bate com o esperado que o
// gerador escreveu, (iii) que a reversao esta pronta porque a base v144c esta intacta, (iv) que o pin do
// wrangler e lido do diario e nao lembrado, e (v) que o delta nao carrega credencial nenhuma.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';

const REPO = 'C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta';
const SUF = String(process.env.P207_SUF || '').trim();
if (!/^[a-z0-9]{2,12}$/.test(SUF)) throw new Error('ABORTA: P207_SUF em falta ou com forma inesperada');
const EV = REPO + '/evidence/p207-preflight-v145-' + SUF + '.json';
if (existsSync(EV)) throw new Error('ABORTA: ' + EV + ' existe — use outro sufixo, nunca por cima');
const REGISTO_AR = String(process.argv[2] || '').trim();
const REGISTO_BUNDLE = String(process.argv[3] || '').trim();
if (!REGISTO_AR || !REGISTO_BUNDLE) throw new Error('ABORTA: precisam dois caminhos — o registo do p206 (o ar medido) e o registo do p205 (o bundle certificado). Nenhum e lembrado.');
const abs = (p) => (p.startsWith('/') ? p : REPO + '/' + p);
if (!existsSync(abs(REGISTO_AR)) || !existsSync(abs(REGISTO_BUNDLE))) throw new Error('ABORTA: um dos dois registos nao esta em disco');

const md5 = (b) => createHash('md5').update(Buffer.isBuffer(b) ? b : Buffer.from(String(b))).digest('hex');
const B = (s) => Buffer.byteLength(s);
const n = (t, x) => String(t).split(x).length - 1;
const AR = JSON.parse(readFileSync(abs(REGISTO_AR), 'utf8'));
const BUNDLE = JSON.parse(readFileSync(abs(REGISTO_BUNDLE), 'utf8'));
const R = BUNDLE.reguas;
const ESP144 = JSON.parse(readFileSync(REPO + '/worker-deploy-v144c-uniesco/esperado-v144c.json', 'utf8'));
const DI = JSON.parse(readFileSync(REPO + '/audit-publicacao-v144.json', 'utf8'));
const DIARIO = REPO + '/docs/auditoria-bfr-conecta.md';

// a classe de credencial: o nome do padrao vive neste fonte; o texto que o casa e composto em tempo de
// execucao para que a prosa desta peca nao seja ela propria um portador.
const PADROES = [
  { nome: 'chave_de_projecto_ou_config_externa', re: new RegExp('eyJ[A-Za-z0-9_-]{8,}\\.[A-Za-z0-9_-]{8,}\\.[A-Za-z0-9_-]{8,}') },
  { nome: 'chave_privada_em_texto', re: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
  { nome: 'token_de_servico_com_prefixo', re: /\b(sk|pk|cf|glpat|ghp|xox[baprs])[-_][A-Za-z0-9]{12,}\b/ },
];
const varreCredencial = (texto) => PADROES.filter((p) => p.re.test(texto)).map((p) => p.nome);

const portoes = {};
const total = { ok: 0, falha: 0 };
const checa = (nome, passou, detalhe) => { portoes[nome] = { passou: passou === true, detalhe }; total[passou === true ? 'ok' : 'falha'] += 1; };

const main = async () => {
  const r = await fetch(AR.url.replace(/\/+$/, '') + '/', { headers: { 'Cache-Control': 'no-cache' }, cache: 'no-store' });
  const corpo = Buffer.from(await r.arrayBuffer());
  checa('p1_o_ar_ainda_e_a_shell_que_o_p206_mediu', r.status === 200 && md5(corpo) === AR.shell.md5 && corpo.length === AR.shell.bytes && AR.shell.md5 === ESP144.htmlMd5, { lido: { status: r.status, md5: md5(corpo), bytes: corpo.length }, p206: { md5: AR.shell.md5, bytes: AR.shell.bytes }, esperado_v144c: ESP144.htmlMd5 });

  checa('p2_o_bundle_a_publicar_bate_com_o_esperado_que_o_gerador_escreveu', existsSync(REPO + '/worker-deploy-v145-uniesco/worker.mjs') && existsSync(REPO + '/worker-deploy-v145-uniesco/wrangler.toml') && md5(readFileSync(REPO + '/worker-deploy-v145-uniesco/worker.mjs')) === R.workerMd5 && B(readFileSync(REPO + '/worker-deploy-v145-uniesco/worker.mjs')) === R.workerBytes && md5(readFileSync(REPO + '/worker-deploy-v145-uniesco/public/manifest.json')) === R.manifestoMd5, { disco: { worker: md5(readFileSync(REPO + '/worker-deploy-v145-uniesco/worker.mjs')), bytes: B(readFileSync(REPO + '/worker-deploy-v145-uniesco/worker.mjs')) }, esperado: { worker: R.workerMd5, bytes: R.workerBytes } });

  const base144Txt = readFileSync(REPO + '/worker-deploy-v144c-uniesco/worker.mjs');
  checa('p3_a_reversao_esta_pronta_a_disco', md5(base144Txt) === ESP144.workerMd5 && base144Txt.length === ESP144.workerBytes && existsSync(REPO + '/worker-deploy-v144c-uniesco/wrangler.toml'), { md5: md5(base144Txt), esperado: ESP144.workerMd5, bytes: base144Txt.length, nota: 'wrangler deploy a partir de worker-deploy-v144c-uniesco devolve o ar ao que esta servido agora' });

  const txt = corpo.toString('utf8');
  const deltaCru = R.deltaHtmlBytes_cru;
  const candTxt = readFileSync(REPO + '/bfr-candidata-v145-manifesto-uniesco/index.html', 'utf8');
  let pi = 0; while (pi < txt.length && pi < candTxt.length && txt[pi] === candTxt[pi]) pi++;
  let si = 0; while (si < txt.length - pi && si < candTxt.length - pi && txt[txt.length - 1 - si] === candTxt[candTxt.length - 1 - si]) si++;
  const inserido = candTxt.slice(pi, candTxt.length - si);
  if (B(inserido) !== R.deltaHtmlBytes_cru) throw new Error('ABORTA: o texto inserido mede ' + B(inserido) + ' B mas o gerador certificou ' + R.deltaHtmlBytes_cru + ' B — as duas rotas tem de bater antes de qualquer conta');
  const linhaOg = n(txt, 'og:site_name');
  checa('p4_a_mudanca_no_ar_e_a_linha_do_og_site_name_e_a_etiqueta_do_cache', deltaCru === 51 && R.deltaWorkerBytes_codificado === deltaCru + 5 && R.cacheLabel === 'bfr-conecta-v145' && ESP144.cacheLabel === 'bfr-conecta-v144' && linhaOg === 0, { delta_html_cru: deltaCru, delta_worker_codificado: R.deltaWorkerBytes_codificado, etiqueta_nova: R.cacheLabel, etiqueta_no_ar: ESP144.cacheLabel, ocorrencias_de_og_no_ar: linhaOg });

  checa('p5_a_conta_e_o_nome_do_worker_sao_os_do_diario_e_a_peca_nao_os_imprime', typeof DI.deploy.worker === 'string' && typeof DI.deploy.conta === 'string' && DI.deploy.conta.length > 3, { worker: DI.deploy.worker, conta_md5: md5(DI.deploy.conta).slice(0, 12) + ' (hash, nunca o endereco)', url_do_diario: DI.deploy.url });

  const diarioTxt = readFileSync(DIARIO, 'utf8');
  const linhas = diarioTxt.split('\n');
  const linhaPin = linhas.findIndex((l) => /wrangler@4\.154\.0/.test(l) && /100312/.test(l));
  checa('p6_o_pin_do_wrangler_e_lido_do_diario_e_nao_lembrado', linhaPin >= 0 && n(linhas[linhaPin] || '', 'wrangler@4.154.0') === 1, { linha_do_diario: linhaPin + 1, ocorrencias_do_pin_nessa_linha: n(linhas[linhaPin] || '', 'wrangler@4.154.0'), ocorrencias_do_codigo_de_erro: n(linhas[linhaPin] || '', '100312') });

  // O positivo e composto em tempo de execucao: uma string JWT escrita a mao neste fonte faria desta peca a
  // portadora que ela procura, e o portao do indice varre os proprios scripts.
  const b64u = (s) => Buffer.from(s, 'utf8').toString('base64url');
  const fixtureJwt = b64u('{"alg":"RS256","typ":"JWT"}') + '.' + b64u('{"sub":"fixture","nome":"peca"}') + '.' + 'k'.repeat(43);
  const achadosNoDelta = varreCredencial(inserido);
  const fixturePositivo = varreCredencial(fixtureJwt);
  checa('p7_o_delta_que_sobe_para_o_ar_nao_carrega_credencial_e_a_varredura_tem_positivo', achadosNoDelta.length === 0 && fixturePositivo.length === 1, { no_delta: achadosNoDelta, no_fixture_positivo: fixturePositivo });

  const registo = {
    peca: 'scripts/p207-preflight-v145.mjs', sufixo: SUF, em: new Date().toISOString(),
    pergunta: 'o que exactamente vai mudar no ar se o proximo comando for o deploy da v145, e como se volta atras',
    origem_dos_numeros: { registo_do_ar: abs(REGISTO_AR).replace(REPO + '/', ''), registo_do_bundle: abs(REGISTO_BUNDLE).replace(REPO + '/', ''), esperado_v144c: 'worker-deploy-v144c-uniesco/esperado-v144c.json', diario_de_publicacao: 'audit-publicacao-v144.json' },
    url: AR.url, ar_agora: { md5: md5(corpo), bytes: corpo.length, versao: AR.versao_no_ar },
    bundle: { worker_md5: R.workerMd5, worker_bytes: R.workerBytes, html_md5: R.htmlMd5, html_bytes: R.htmlBytes, cache_label: R.cacheLabel, manifesto_md5: R.manifestoMd5 },
    o_que_muda_no_ar: ['uma linha de meta, ' + B(inserido) + ' B crus, que no HTML embutido em JSON custam ' + R.deltaWorkerBytes_codificado + ' B', 'a etiqueta do cache do service worker: ' + ESP144.cacheLabel + ' para ' + R.cacheLabel],
    o_que_NAO_muda: ['manifest.json servido', 'os icones', 'os pdf e js de sempre', 'o wrangler.toml', 'os headers de seguranca', 'a CSP', 'o worker fora dos tres embeds'],
    reversao: 'wrangler deploy a partir de worker-deploy-v144c-uniesco (worker ' + ESP144.workerMd5 + ', ' + ESP144.workerBytes + ' B) devolve o ar ao que este pre-voo mediu',
    varredura_de_credencial_no_delta: achadosNoDelta,
    o_que_prova: ['o ar nao mudou desde a corrida do p206', 'o bundle em disco e o bundle que o gerador certificou', 'a reversao existe como directorio integro', 'o pin do wrangler esta escrito no diario com a razao dele', 'o delta nao contem nada da classe de credencial, e a varredura tem o seu positivo'],
    o_que_NAO_prova: ['que o deploy va correr — nenhuma chamada de escrita e feita por esta peca', 'que um navegador instalado reflicta a nova etiqueta antes de o service worker ser buscado de novo'],
    portoes, total,
  };
  const corposNoRegisto = Object.keys(registo).filter((k) => /corpo|body|html_texto/.test(k));
  checa('p8_o_registo_do_pre_voo_nao_guarda_o_texto_servido', corposNoRegisto.length === 0 && B(JSON.stringify(registo)) < 8000, { chaves_de_corpo: corposNoRegisto, bytes_do_registo_antes_deste_portao: B(JSON.stringify(registo)) });
  const vermelhos = Object.entries(portoes).filter(([, v]) => !v.passou).map(([k]) => k);
  if (vermelhos.length) {
    const RED = REPO + '/evidence/p207-preflight-v145-' + SUF + '-VERMELHO.json';
    if (existsSync(RED)) throw new Error('ABORTA: ' + RED + ' existe');
    writeFileSync(RED, JSON.stringify({ veredito: 'P207_PREFLIGHT_VERMELHO ' + total.ok + '/' + total.falha, vermelhos, registo }, null, 2) + '\n');
    console.error('VERMELHO ' + total.ok + '/' + total.falha + ' · ' + vermelhos.join(', '));
    process.exit(1);
  }
  registo.veredito = 'P207_PREFLIGHT_OK ' + total.ok + '/' + total.falha;
  writeFileSync(EV, JSON.stringify(registo, null, 2) + '\n');
  console.log(registo.veredito + ' · ar=' + AR.versao_no_ar + ' ' + md5(corpo).slice(0, 12) + '/' + corpo.length + ' B · bundle=' + R.workerMd5.slice(0, 12) + '/' + R.workerBytes + ' B · sobe 1 linha (' + B(inserido) + ' B crus) e a etiqueta ' + ESP144.cacheLabel + '->' + R.cacheLabel + ' · reversao pronta: worker-deploy-v144c-uniesco');
  process.exit(0);
};
main().catch((e) => { console.error('ABORTA: ' + e.message); process.exit(1); });
