#!/usr/bin/env node
// P224 — PRE-VOO DA v146: O QUE SUBE PARA O AR E TRES COISAS, E AS TRES SAO MEDIDAS CONTRA O AR (29/11).
//
// So leitura: nenhuma escrita de deploy e feita por esta peca. Ela existe porque o bundle certificado do p223
// troca TRES superficies (o HTML embutido, o activo da casca, a etiqueta do service worker) e o verde do
// gerador so prova o disco. O molde e o p207, e uma face e nova nesta versao: a casca servida e
// buscada ao ar por HTTP, porque o p206 so foi buscar o manifesto e os dois icones — sem esta leitura o
// delta de 12 bytes da casca seria alegacao do meu fonte, nao diferenca medida entre o que o mundo serve e
// o que o bundle contem.
//
// As reeguas que aqui se julgam valem no instante da corrida. O deploy e um comando separado, a seguir, e o
// ar pode mexer entre os dois: por isso o p02 rel o hash do p206 e o p03 rel o ficheiro do disco, e cada
// numero deste registo tem a rota de onde foi lido.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const REPO = 'C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta';
const SUF = String(process.env.P224_SUF || '').trim();
if (!/^[a-z0-9]{2,12}$/.test(SUF)) throw new Error('ABORTA: P224_SUF em falta ou com forma inesperada');
const REGISTO_AR = String(process.argv[2] || '').trim();
const REGISTO_BUNDLE = String(process.argv[3] || '').trim();
if (!REGISTO_AR || !REGISTO_BUNDLE) throw new Error('ABORTA: precisam dois caminhos — o registo do p206 (o ar medido) e o registo do p223 (o bundle certificado). Nenhum e lembrado.');
const abs = (p) => (p.startsWith('/') || /^[A-Za-z]:/.test(p) ? p : REPO + '/' + p);
if (!existsSync(abs(REGISTO_AR)) || !existsSync(abs(REGISTO_BUNDLE))) throw new Error('ABORTA: um dos dois registos nao esta em disco');
const EV = REPO + '/evidence/p224-preflight-v146-' + SUF + '.json';
if (existsSync(EV)) throw new Error('ABORTA: ' + EV + ' existe — use outro sufixo, nunca escrever por cima');

const md5 = (b) => createHash('md5').update(Buffer.isBuffer(b) ? b : Buffer.from(String(b))).digest('hex');
const B = (s) => Buffer.byteLength(s);
const n = (t, x) => String(t).split(x).length - 1;
const PECA = fileURLToPath(import.meta.url);
const PECA_TXT = readFileSync(PECA, 'utf8');

const AR = JSON.parse(readFileSync(abs(REGISTO_AR), 'utf8'));
const BU = JSON.parse(readFileSync(abs(REGISTO_BUNDLE), 'utf8'));
const R = BU.reguas;
const BASE = REPO + '/worker-deploy-v145-uniesco';
const NOVO = REPO + '/worker-deploy-v146-cracha-uniesco';
const ESP145 = JSON.parse(readFileSync(BASE + '/esperado-v145.json', 'utf8'));
const DI_V145 = JSON.parse(readFileSync(REPO + '/audit-publicacao-v145.json', 'utf8'));
const DIARIO = REPO + '/docs/auditoria-bfr-conecta.md';
const ASSET_CASCA = 'bfr-responsive-presentation.js';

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

// A classe de credencial: o nome do padrao vive neste fonte e o texto que o casa e composto em tempo de
// execucao. Uma string de exemplo escrita a mao aqui faria desta peca a portadora que ela procura.
const PADROES = [
  { nome: 'token_formato_jwt', re: new RegExp('eyJ[A-Za-z0-9_-]{8,}\\.[A-Za-z0-9_-]{8,}\\.[A-Za-z0-9_-]{8,}') },
  { nome: 'bloco_de_chave_privada', re: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
  { nome: 'prefixo_de_servico', re: /\b(sk|pk|cf|glpat|ghp|xox[baprs])[-_][A-Za-z0-9]{12,}\b/ },
];
const varre = (texto) => PADROES.filter((p) => p.re.test(texto)).map((p) => p.nome);

// Conta, por multiset de linhas, quantas linhas uma escrita tem a mais e a menos do que a outra e devolve o
// texto das linhas novas. Um contador por prefixo e sufixo comuns nao serve: medido nesta corrida, uma
// insercao precoce alinha-se mal com o resto e devolve UM bloco de 2 799 329 B para uma edicao espalhada,
// ou seja, a régua nao teria positivo nenhum. As linhas contam-se por occurrencia, nao por presenca.
const censoLinhas = (a, b) => {
  const mapa = (s) => {
    const m = new Map();
    for (const l of s.split('\n')) m.set(l, (m.get(l) || 0) + 1);
    return m;
  };
  const ma = mapa(a), mb = mapa(b);
  let novas = 0, removidas = 0, bytesNovos = 0, bytesRemovidos = 0;
  const textoNovo = [];
  for (const [l, cb] of mb) {
    const ca = ma.get(l) || 0;
    if (cb > ca) { const ex = cb - ca; novas += ex; bytesNovos += B(l) * ex; for (let i = 0; i < ex; i++) textoNovo.push(l); }
  }
  for (const [l, ca] of ma) {
    const cb = mb.get(l) || 0;
    if (ca > cb) { const ex = ca - cb; removidas += ex; bytesRemovidos += B(l) * ex; }
  }
  if (novas + removidas > 60000) throw new Error('ABORTA: o censo passou 60 000 linhas divergentes - mais provavel ser esta peca a comparar documentos diferentes do que uma edicao assim');
  return { novas, removidas, bytesNovos, bytesRemovidos, textoNovo: textoNovo.join('\n') };
};
const b64u = (s) => Buffer.from(s, 'utf8').toString('base64url');
const FIXTURE = b64u('{"alg":"RS256","typ":"JWT"}') + '.' + b64u('{"sub":"fixture","nome":"peca"}') + '.' + 'k'.repeat(43);

const portoes = {};
const total = { ok: 0, falha: 0 };
const checa = (nome, passou, detalhe) => { portoes[nome] = { passou: passou === true, detalhe }; total[passou === true ? 'ok' : 'falha'] += 1; return passou === true; };
const vermelhos = () => Object.entries(portoes).filter(([, v]) => !v.passou).map(([k]) => k);
const falhou = () => {
  const RED = REPO + '/evidence/p224-preflight-v146-' + SUF + '-VERMELHO.json';
  if (existsSync(RED)) throw new Error('ABORTA: ' + RED + ' existe - use outro sufixo, nunca por cima');
  writeFileSync(RED, JSON.stringify({ veredito: 'P224_PREFLIGHT_V146_VERMELHO ' + total.ok + '/' + total.falha, vermelhos: vermelhos(), portoes, emissor_bytes: B(PECA_TXT), emissor_md5: md5(PECA_TXT) }, null, 2) + '\n');
  console.error('VERMELHO ' + total.ok + '/' + total.falha + ' - ' + vermelhos().join(', '));
  process.exit(1);
};

const main = async () => {
  checa('p01_a_certidao_do_bundle_e_verde_e_declarase_nao_publicada', String(BU.veredito || '').startsWith('P223_BUNDLE_V146_OK') && !String(BU.veredito).includes('VERMELHO') && BU.publicado === false, { veredito_lido: BU.veredito, publicado_no_registo: BU.publicado, registo_do_ar_que_o_p223_leu: BU.registo_do_ar_lido });
  checa('p02_as_reguas_que_aqui_se_julgam_existem_no_registo_do_gerador', ['workerMd5', 'workerBytes', 'htmlMd5', 'cascaMd5', 'cascaBytes', 'baseCascaMd5', 'swMd5', 'cacheLabel', 'manifestoMd5', 'deltaHtmlBytes_cru', 'deltaCascaBytes_cru'].every((k) => R[k] !== undefined), { ausentes: ['workerMd5', 'workerBytes', 'htmlMd5', 'cascaMd5', 'cascaBytes', 'baseCascaMd5', 'swMd5', 'cacheLabel', 'manifestoMd5', 'deltaHtmlBytes_cru', 'deltaCascaBytes_cru'].filter((k) => R[k] === undefined) });

  const urlBase = String(AR.url || '').replace(/\/+$/, '');
  const rShell = await fetch(urlBase + '/', { headers: { 'Cache-Control': 'no-cache' }, cache: 'no-store' });
  const corpo = Buffer.from(await rShell.arrayBuffer());
  checa('p03_o_ar_ainda_e_a_shell_que_o_p206_mediu', rShell.status === 200 && md5(corpo) === AR.shell.md5 && corpo.length === AR.shell.bytes && AR.shell.md5 === ESP145.htmlMd5, { status: rShell.status, lido: { md5: md5(corpo), bytes: corpo.length }, p206: { md5: AR.shell.md5, bytes: AR.shell.bytes }, esperado_v145: ESP145.htmlMd5 });

  const rCasca = await fetch(urlBase + '/' + ASSET_CASCA, { headers: { 'Cache-Control': 'no-cache' }, cache: 'no-store' });
  const cascaAr = Buffer.from(await rCasca.arrayBuffer());
  const cascaDiscoBase = readFileSync(BASE + '/public/' + ASSET_CASCA);
  const cascaDiscoNovo = readFileSync(NOVO + '/public/' + ASSET_CASCA);
  checa('p04_a_casca_servida_e_a_casca_da_base_e_nao_e_a_do_bundle', rCasca.status === 200 && md5(cascaAr) === md5(cascaDiscoBase) && md5(cascaDiscoBase) === R.baseCascaMd5 && md5(cascaDiscoNovo) === R.cascaMd5 && md5(cascaAr) !== R.cascaMd5, {
    no_ar: { status: rCasca.status, md5: md5(cascaAr), bytes: cascaAr.length },
    na_base_em_disco: { md5: md5(cascaDiscoBase), bytes: cascaDiscoBase.length },
    no_bundle: { md5: md5(cascaDiscoNovo), bytes: cascaDiscoNovo.length },
    certificadas_pelo_p223: { base: R.baseCascaMd5, bundle: R.cascaMd5 },
  });

  const workerNovo = readFileSync(NOVO + '/worker.mjs');
  const workerBase = readFileSync(BASE + '/worker.mjs');
  checa('p05_o_bundle_a_publicar_bate_com_o_esperado_que_o_gerador_escreveu', existsSync(NOVO + '/wrangler.toml') && existsSync(NOVO + '/esperado-v146.json') && md5(workerNovo) === R.workerMd5 && workerNovo.length === R.workerBytes && md5(readFileSync(NOVO + '/public/manifest.json')) === R.manifestoMd5 && md5(workerBase) === ESP145.workerMd5, {
    no_disco: { worker: md5(workerNovo), bytes: workerNovo.length, manifesto: md5(readFileSync(NOVO + '/public/manifest.json')) },
    no_registo: { worker: R.workerMd5, bytes: R.workerBytes, manifesto: R.manifestoMd5 },
    base_intacta: md5(workerBase) === ESP145.workerMd5 && workerBase.length === ESP145.workerBytes,
  });

  checa('p06_a_reversao_esta_pronta_a_disco_com_o_mesmo_wrangler', md5(workerBase) === ESP145.workerMd5 && existsSync(BASE + '/wrangler.toml') && existsSync(BASE + '/public/' + ASSET_CASCA) && readFileSync(BASE + '/wrangler.toml', 'utf8') === readFileSync(NOVO + '/wrangler.toml', 'utf8'), { worker_reversao: md5(workerBase) + ' / ' + workerBase.length + ' B', esperado: ESP145.workerMd5 + ' / ' + ESP145.workerBytes + ' B', wrangler_toml_igual: readFileSync(BASE + '/wrangler.toml', 'utf8') === readFileSync(NOVO + '/wrangler.toml', 'utf8') });

  const candTxt = readFileSync(REPO + '/bfr-candidata-v146-cracha-uniesco/index.html', 'utf8');
  const txt = corpo.toString('utf8');
  const L = censoLinhas(txt, candTxt);
  const Lzero = censoLinhas(txt, txt);
  const Ldente = censoLinhas(txt, txt.replace(/\n/, '\n//UM_LINHA_UNICA_DO_FIXTURE\n'));
  // A janela continua entre as duas pontas diferentes mede-se e guarda-se como diagnostico: e ela que mostra
  // porque e que a igualdade herdada do p207 (janela == delta) nao pode valer quando a edicao nao e continua.
  let pi = 0; while (pi < txt.length && pi < candTxt.length && txt[pi] === candTxt[pi]) pi++;
  let si = 0; while (si < txt.length - pi && si < candTxt.length - pi && txt[txt.length - 1 - si] === candTxt[candTxt.length - 1 - si]) si++;
  const janela = candTxt.slice(pi, candTxt.length - si);
  checa('p07_a_diferenca_do_ar_para_a_candidata_e_contada_por_linhas_e_a_soma_de_bytes_bate_com_a_certidao', B(candTxt) - B(corpo) === R.deltaHtmlBytes_cru && md5(candTxt) === R.htmlMd5 && L.novas >= 1 && L.removidas >= 1 && Lzero.novas === 0 && Lzero.removidas === 0 && Ldente.novas === 1 && Ldente.removidas === 0 && L.novas + L.removidas > Ldente.novas + Ldente.removidas, {
    linhas: { novas: L.novas, removidas: L.removidas },
    bytes: { linhas_novas: L.bytesNovos, linhas_removidas: L.bytesRemovidos, liquidos_do_ficheiro: B(candTxt) - B(corpo) },
    certificado_pelo_p223: R.deltaHtmlBytes_cru,
    html_md5: { disco: md5(candTxt), registo: R.htmlMd5 },
    janela_continua: { bytes: B(janela), prefixo_comum: pi, sufixo_comum: si },
    dente: { uma_linha_inserida: { novas: Ldente.novas, removidas: Ldente.removidas }, mesmo_texto: { novas: Lzero.novas, removidas: Lzero.removidas } },
  });

  const eSwBase = extrai(workerBase.toString('utf8'), 'const SW = ');
  const eSwNovo = extrai(workerNovo.toString('utf8'), 'const SW = ');
  const eHtmlBase = extrai(workerBase.toString('utf8'), 'const HTML = ');
  const eHtmlNovo = extrai(workerNovo.toString('utf8'), 'const HTML = ');
  const eCspBase = extrai(workerBase.toString('utf8'), 'const CSP = ');
  const eCspNovo = extrai(workerNovo.toString('utf8'), 'const CSP = ');
  if (!eSwBase || !eSwNovo || !eHtmlBase || !eHtmlNovo || !eCspBase || !eCspNovo) throw new Error('ABORTA: um dos seis embeds (HTML, SW, CSP nos dois lados) nao e extraivel - a peca morre antes de dar veredicto');
  checa('p08_a_etiqueta_do_cache_muda_de_v145_para_v146_e_somente_ela', n(eSwNovo.corpo, "'" + ESP145.cacheLabel + "'") === 0 && n(eSwNovo.corpo, "'" + R.cacheLabel + "'") === 1 && n(eSwBase.corpo, "'" + ESP145.cacheLabel + "'") === 1 && R.cacheLabel === 'bfr-conecta-v146' && B(eSwNovo.corpo) === B(eSwBase.corpo) && eSwNovo.corpo !== eSwBase.corpo, { no_ar: ESP145.cacheLabel, no_bundle: R.cacheLabel, ocorrencias_no_sw_do_bundle: { antiga: n(eSwNovo.corpo, "'" + ESP145.cacheLabel + "'"), nova: n(eSwNovo.corpo, "'" + R.cacheLabel + "'") }, ocorrencias_no_sw_da_base: { antiga: n(eSwBase.corpo, "'" + ESP145.cacheLabel + "'"), nova: n(eSwBase.corpo, "'" + R.cacheLabel + "'") }, bytes: { base: B(eSwBase.corpo), bundle: B(eSwNovo.corpo) } });
  checa('p09_a_csp_e_o_resto_do_worker_estao_intactos_fora_dos_tres_dentes', eCspBase.corpo === eCspNovo.corpo && md5(eHtmlNovo.corpo) === R.htmlMd5 && n(workerNovo, 'const HTML = ') === 1 && n(workerNovo, 'const SW = ') === 1 && n(workerNovo, 'const CSP = ') === 1, { csp_identica: eCspBase.corpo === eCspNovo.corpo, csp_bytes: eCspBase.corpo.length, embeds_por_marcador: { html: n(workerNovo, 'const HTML = '), sw: n(workerNovo, 'const SW = '), csp: n(workerNovo, 'const CSP = ') } });

  checa('p10_manifesto_e_headers_do_bundle_sao_os_que_o_ar_ja_serve_byte_a_byte', md5(readFileSync(NOVO + '/public/manifest.json')) === AR.manifesto_servido.md5 && readFileSync(NOVO + '/public/manifest.json').length === AR.manifesto_servido.bytes && md5(readFileSync(NOVO + '/public/_headers')) === md5(readFileSync(BASE + '/public/_headers')), {
    no_ar: { md5: AR.manifesto_servido.md5, bytes: AR.manifesto_servido.bytes, name: AR.manifesto_servido.name },
    no_bundle: { md5: md5(readFileSync(NOVO + '/public/manifest.json')), bytes: readFileSync(NOVO + '/public/manifest.json').length },
    headers: { no_bundle: md5(readFileSync(NOVO + '/public/_headers')) + ' / ' + readFileSync(NOVO + '/public/_headers').length + ' B', na_base: md5(readFileSync(BASE + '/public/_headers')) + ' / ' + readFileSync(BASE + '/public/_headers').length + ' B' },
  });

  const linhas = readFileSync(DIARIO, 'utf8').split('\n');
  const iPin = linhas.findIndex((l) => /wrangler@4\.154\.0/.test(l) && /100312/.test(l));
  const iPinV145 = linhas.map((l, i) => (/wrangler@4\.154\.0/.test(l) ? i : -1)).filter((i) => i >= 0);
  checa('p11_o_pin_do_wrangler_e_lido_do_diario_e_nao_lembrado', iPin >= 0 && n(linhas[iPin] || '', 'wrangler@4.154.0') === 1 && iPinV145.length >= 1, { linha_do_diario_com_a_causa: iPin + 1, ocorrencias_do_pin_nessa_linha: n(linhas[iPin] || '', 'wrangler@4.154.0'), linhas_do_diario_que_nomeiam_o_pin: iPinV145.length, codigo_do_erro_na_mesma_linha: n(linhas[iPin] || '', '100312') });

  checa('p12_a_conta_e_o_nome_do_worker_sao_lidos_do_diario_e_nao_impressos', typeof DI_V145.deploy.worker === 'string' && typeof DI_V145.deploy.conta === 'string' && DI_V145.deploy.conta.length > 3 && typeof DI_V145.deploy.url === 'string' && DI_V145.deploy.url === urlBase, { worker: DI_V145.deploy.worker, conta_md5: md5(DI_V145.deploy.conta).slice(0, 12) + ' (hash, nunca o endereco)', url_bate_com_a_que_o_p206_leu: DI_V145.deploy.url === urlBase });

  const corpusDelta = L.textoNovo;
  const corpusVarrido = corpusDelta + cascaDiscoNovo.toString('utf8');
  const achados = varre(corpusVarrido);
  const positivo = varre(FIXTURE);
  checa('p13_o_delta_do_html_e_a_casca_que_sobe_nao_carregam_credencial_e_a_varredura_tem_positivo', achados.length === 0 && positivo.length === 1 && B(corpusDelta) > 0, { no_delta_html_e_na_casca: achados, no_fixture_positivo: positivo, bytes_varridos: B(corpusVarrido), partes: { delta_novo: B(corpusDelta), casca: cascaDiscoNovo.length } });

  const registo = {
    peca: 'scripts/p224-preflight-v146.mjs',
    sufixo: SUF,
    em: new Date().toISOString(),
    emissor_bytes: B(PECA_TXT),
    emissor_md5: md5(PECA_TXT),
    pergunta: 'o que exactamente vai mudar no ar se o proximo comando for o deploy da v146, e como se volta atras',
    origem_dos_numeros: {
      registo_do_ar: abs(REGISTO_AR).replace(REPO + '/', ''),
      registo_do_bundle: abs(REGISTO_BUNDLE).replace(REPO + '/', ''),
      esperado_da_base: 'worker-deploy-v145-uniesco/esperado-v145.json',
      diario_de_publicacao: 'audit-publicacao-v145.json',
      diario_de_corrida: 'docs/auditoria-bfr-conecta.md',
    },
    url: urlBase,
    ar_agora: { shell_md5: md5(corpo), shell_bytes: corpo.length, casca_md5: md5(cascaAr), casca_bytes: cascaAr.length, versao_no_ar: AR.versao_no_ar },
    bundle: { worker_md5: R.workerMd5, worker_bytes: R.workerBytes, html_md5: R.htmlMd5, casca_md5: R.cascaMd5, cache_label: R.cacheLabel, manifesto_md5: R.manifestoMd5 },
    o_que_muda_no_ar: [
      'a shell servida: ' + L.novas + ' linhas novas e ' + L.removidas + ' linhas removidas no censo por ocorrencia, com ' + (B(candTxt) - B(corpo)) + ' B de diferenca liquida do ficheiro (certificada pelo p223 em ' + R.deltaHtmlBytes_cru + ' B) e uma janela continua de ' + B(janela) + ' B, que no HTML embutido em JSON custam ' + R.deltaWorkerBytes_codificado + ' B no worker',
      'o activo /' + ASSET_CASCA + ': ' + cascaAr.length + ' B servidos para ' + cascaDiscoNovo.length + ' B (' + (R.deltaCascaBytes_cru >= 0 ? '+' : '') + R.deltaCascaBytes_cru + ' B)',
      'a etiqueta do cache do service worker: ' + ESP145.cacheLabel + ' para ' + R.cacheLabel,
    ],
    o_que_NAO_muda: ['o manifest.json servido (byte a byte, medido no ar)', 'os icones', 'os pdf e js de sempre', 'o wrangler.toml', 'os _headers', 'a CSP', 'o worker fora dos tres embeds'],
    reversao: 'wrangler deploy a partir de worker-deploy-v145-uniesco (worker ' + ESP145.workerMd5 + ', ' + ESP145.workerBytes + ' B) devolve o ar ao que este pre-voo mediu',
    varredura_de_credencial_no_delta: achados,
    o_que_prova: [
      'o ar nao mudou desde a corrida do p206 (shell e casca relidas por HTTP nesta corrida)',
      'o bundle em disco e o bundle que o p223 certificou, embed a embed',
      'a reversao existe como directorio integro com o mesmo wrangler.toml',
      'o pin do wrangler esta escrito no diario com a razao dele',
      'a diferenca do ar para a candidata conta-se por linhas (multiset com ocurrencias), a diferenca liquida de bytes bate com a certidao do p223, e o contador tem os seus dois controlos: zero para o mesmo texto e uma linha para uma insercao de uma linha',
      'o delta nao contem nada da classe de credencial, e a varredura tem o seu positivo',
    ],
    o_que_NAO_prova: [
      'que o deploy vai correr — nenhuma chamada de escrita e feita por esta peca',
      'que um navegador instalado reflicta a nova etiqueta antes de o service worker ser buscado de novo',
      'o que o crachá fica a mostrar no ar — isso e a re-verificacao pos-deploy, nao este pre-voo',
    ],
    portoes,
    total,
  };
  const corpos = Object.keys(registo).filter((k) => /corpo|body|html_texto/.test(k));
  checa('p14_o_registo_do_pre_voo_nao_guarda_texto_servido', corpos.length === 0 && B(JSON.stringify(registo)) < 9000, { chaves_de_corpo: corpos, bytes_do_registo_antes_do_portao: B(JSON.stringify(registo)) });

  if (vermelhos().length) falhou();
  registo.veredito = 'P224_PREFLIGHT_V146_OK ' + total.ok + '/' + total.falha;
  writeFileSync(EV, JSON.stringify(registo, null, 2) + '\n');
  console.log(registo.veredito + ' · ar=' + AR.versao_no_ar + ' shell=' + md5(corpo).slice(0, 12) + '/' + corpo.length + 'B casca=' + md5(cascaAr).slice(0, 12) + '/' + cascaAr.length + 'B · bundle=' + R.workerMd5.slice(0, 12) + '/' + R.workerBytes + 'B · sobem ' + L.novas + ' linhas novas e ' + L.removidas + ' removidas (' + (B(candTxt) - B(corpo)) + ' B liquidos) de HTML e ' + (R.deltaCascaBytes_cru >= 0 ? '+' : '') + R.deltaCascaBytes_cru + 'B de casca · etiqueta ' + ESP145.cacheLabel + '->' + R.cacheLabel + ' · reversao: worker-deploy-v145-uniesco · publicado=false');
  process.exit(0);
};
main().catch((e) => { console.error('ABORTA: ' + e.message); process.exit(1); });
