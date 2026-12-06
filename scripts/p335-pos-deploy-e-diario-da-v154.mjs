// P335 — diario de publicacao da v154 e a conferencia do ar depois do envio (06-12).
// Porque existe: o dono nomeou o objeto («Publicar a v154») e o degrau do deploy nao tem diario enquanto os
// numeros viverem na minha prosa. O molde e o do p296 (v151), com cinco diferencas medidas na fonte lida:
//  (i) a cadeia tem tres saltos (v151 -> v152 pelo p310, v152 -> v153 pelo p316, v153 -> v154 pelo p319) e
//      nenhum dos intermedios vai ao ar, pelo que o portao de cadeia fecha oito assercoes, nao seis;
//  (ii) os registos dos tres derivadores nao declaram `portoes` nem `vermelhos` (declaram `veredito`
//      CANDIDATA_ESCRITA, `entrada`, `produto` e a pegada do emissor), entao a certidao julga-se por esses
//      campos e nao por um array que neles nao existe;
//  (iii) o nome dos tres registos e das duas directorias le-se no campo `origem` do registo do p334, nunca
//      dactilografado;
//  (iv) o registo do p206 «depois» vive sob nome `-VERMELHO` enquanto o diario nao existe (regra na linha 331
//      do fonte dele), por isso a resolucao tenta as duas rotas e grava qual usou;
//  (v) o feixe da v154 nao tem index.html na directoria public: a shell servida vive dentro do worker, logo a
//      conferencia e por bytes servidos e o portao c21 bate a frase do wrangler com o censo de activos trocados.
import { readFileSync, writeFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { join } from 'node:path';

const REPO = 'C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta';
const SESSAO = 'C:/Users/pcmac/Documents/Qoder/2026-11-15/2e9c4296';
const SUF = String(process.env.P335_SUF || '').trim();
if (!/^[a-z0-9]{2,12}$/.test(SUF)) throw new Error('ABORTA: P335_SUF em falta ou com forma inesperada -- o sufixo e assinado por quem corre a peca, nunca por omissao');
const PECA = 'scripts/p335-pos-deploy-e-diario-da-v154.mjs';
const OUT = join(REPO, 'evidence/p335-diario-de-publicacao-da-v154-' + SUF + '.json');
const AUDIT = join(REPO, 'audit-publicacao-v154.json');
if (existsSync(OUT)) throw new Error('ABORTA: ' + OUT + ' existe -- use outro sufixo, nunca por cima duma corrida');
if (existsSync(AUDIT)) throw new Error('ABORTA: ' + AUDIT + ' existe -- o diario de uma versao nao se re-escreve');

const ENTRADAS = {
  p334: 'evidence/p334-bundle-da-v154-sm234b.json',
  p206_antes: 'evidence/p206-activos-do-ar-por-http-sm238a.json',
  p206_depois: 'evidence/p206-activos-do-ar-por-http-sm238c.json',
  p211: 'evidence/p211-porta-da-publicacao-contra-o-ar-sm238b.json',
  stdout: SESSAO + '/deploy-v154-stdout.txt',
  diario_anterior: 'audit-publicacao-v151.json',
  p206_fonte: 'scripts/p206-activos-do-ar-por-http.mjs',
};

const md5 = (b) => createHash('md5').update(Buffer.isBuffer(b) ? b : Buffer.from(String(b), 'utf8')).digest('hex');
const le = (que, chaves) => {
  const caminho = que === 'stdout' ? ENTRADAS.stdout : join(REPO, ENTRADAS[que]);
  if (!existsSync(caminho)) throw new Error('ABORTA: falta a entrada ' + que + ' (' + ENTRADAS[que] + ')');
  if (que === 'stdout') return readFileSync(caminho, 'utf8');
  const o = JSON.parse(readFileSync(caminho, 'utf8'));
  const faltam = (chaves || []).filter((k) => !(k in o));
  if (faltam.length) throw new Error('ABORTA: ' + que + ' nao declara ' + faltam.join(',') + ' -- as chaves lidas sao ' + Object.keys(o).join(','));
  return o;
};
// O vermelho do p206 grava-se com sufixo proprio (fonte dele, linha 331): resolvo as duas rotas e registo
// qual delas existe, para o diario nao afirmar um caminho que nao foi o lido.
const le_p206 = (que) => {
  const base = join(REPO, ENTRADAS[que]);
  const vermelho = base.replace(/\.json$/, '-VERMELHO.json');
  if (existsSync(base)) return { o: JSON.parse(readFileSync(base, 'utf8')), rota: ENTRADAS[que], rota_vermelha: false };
  if (existsSync(vermelho)) return { o: JSON.parse(readFileSync(vermelho, 'utf8')), rota: vermelho.slice(REPO.length + 1).replace(/\\/g, '/'), rota_vermelha: true };
  throw new Error('ABORTA: nenhuma das duas rotas do p206 existe para ' + ENTRADAS[que]);
};
const resolve = (o, caminho) => caminho.split('.').reduce((a, k) => (a && a[k] !== undefined ? a[k] : undefined), o);
const garante = (nome, o, caminhos) => {
  const faltam = caminhos.filter((c) => { const v = resolve(o, c); return v === undefined || v === null; });
  if (faltam.length) throw new Error('ABORTA: ' + nome + ' nao declara ' + faltam.join(',') + ' -- o caminho esperado nao e o que o registo gravou');
};

const p334 = le('p334', ['peca', 'em', 'sufixo', 'veredito', 'total', 'portoes', 'emissor_md5', 'emissor_bytes', 'origem', 'etiquetas', 'reguas']);
const antes_l = le_p206('p206_antes');
const depois_l = le_p206('p206_depois');
const antes = antes_l.o;
const depois = depois_l.o;
const diarioAnterior = le('diario_anterior', ['version', 'deploy', 'conferencia_no_ar']);
const p211 = le('p211', ['veredito', 'vermelhos', 'total', 'emissor_md5', 'peca']);
const stdoutTxt = le('stdout');

garante('p334.reguas', p334.reguas, ['versao', 'workerMd5', 'workerBytes', 'cacheLabel', 'htmlMd5', 'htmlBytes', 'activos_na_base', 'activos_trocados', 'baseHtmlMd5', 'baseCacheLabel', 'derivacoes_em_cadeia', 'operacoes_da_cadeia', 'ar_no_momento.shell_md5', 'publicada']);
garante('p334.etiquetas', p334.etiquetas, ['nova', 'velha', 'numero_lido_da_base', 'numero_lido_do_p319']);
garante('p334.origem', p334.origem, ['base', 'candidata', 'novo', 'registo_do_ar', 'registo_do_p310', 'registo_do_p316', 'registo_do_p319']);
garante('antes.shell', antes.shell, ['md5', 'bytes', 'status', 'og_site_name', 'theme_color']);
garante('antes.url', antes, ['url']);
garante('depois.shell', depois.shell, ['md5', 'bytes', 'status', 'og_site_name', 'theme_color']);
garante('depois.manifesto_servido', depois.manifesto_servido, ['md5', 'name', 'short_name', 'theme_color']);
garante('depois.portoes', depois, ['portoes.R2_o_hash_da_shell_servida_e_o_hash_que_o_diario_conferiu.detalhe.diario.md5']);
garante('diarioAnterior.deploy', diarioAnterior.deploy, ['version_id', 'url']);
garante('diarioAnterior.conferencia_no_ar', diarioAnterior.conferencia_no_ar, ['og_site_name', 'theme_color', 'manifesto_md5', 'shell_md5']);

// O esperado vive dentro do bundle que o proprio registo do p334 nomeia: nenhum caminho e lembrado aqui.
const BUNDLE_DIR = join(REPO, p334.origem.novo);
const ESPERADO_CAMINHO = join(BUNDLE_DIR, 'esperado-' + p334.reguas.versao + '.json');
if (!existsSync(ESPERADO_CAMINHO)) throw new Error('ABORTA: o bundle nomeado pelo p334 nao traz o esperado: ' + ESPERADO_CAMINHO);
const esperado = JSON.parse(readFileSync(ESPERADO_CAMINHO, 'utf8'));
garante('esperado', esperado, ['versao', 'htmlMd5', 'workerMd5', 'cacheLabel', 'baseCacheLabel', 'baseHtmlMd5', 'emissor_md5', 'publicada', 'derivacoes_em_cadeia', 'deltaHtmlBytes_cru', 'activos_trocados']);

const cadeia = esperado.derivacoes_em_cadeia;
if (!Array.isArray(cadeia) || cadeia.length !== 3) throw new Error('ABORTA: o esperado nao declara as tres derivacoes em cadeia (lidas: ' + (Array.isArray(cadeia) ? cadeia.length : 'nao e array') + ')');
const hops = [
  { registo: p334.origem.registo_do_p310, salto: cadeia[0] },
  { registo: p334.origem.registo_do_p316, salto: cadeia[1] },
  { registo: p334.origem.registo_do_p319, salto: cadeia[2] },
].map((h) => {
  const caminho = join(REPO, h.registo.replace(/\\/g, '/'));
  if (!existsSync(caminho)) throw new Error('ABORTA: o p334 nomeia um registo de derivacao que nao esta em disco: ' + h.registo);
  return Object.assign(h, { o: JSON.parse(readFileSync(caminho, 'utf8')) });
});
for (const h of hops) {
  garante('registo_' + h.registo, h.o, ['peca', 'veredito', 'entrada.md5', 'produto.md5', 'produto.bytes', 'emissor_md5', 'emissor_bytes']);
  const fonte = join(REPO, h.o.peca);
  if (!existsSync(fonte)) throw new Error('ABORTA: a peca ' + h.o.peca + ' nomeada pelo registo ' + h.registo + ' nao esta em disco');
}

const mVer = /Current Version ID:\s*([0-9a-f-]{36})/.exec(stdoutTxt);
if (!mVer) throw new Error('ABORTA: o stdout nao traz um version id com forma de uuid -- o identificador nao pode ser lembrado');
const versionId = mVer[1];
const mUrl = /https:\/\/[a-z0-9.-]+\.workers\.dev/.exec(stdoutTxt);
if (!mUrl) throw new Error('ABORTA: o stdout nao declara a url para onde se enviou');
const mWorker = /Uploaded\s+(\S+)/.exec(stdoutTxt);
if (!mWorker) throw new Error('ABORTA: o stdout nao nomeia o worker que subiu');
const mActivos = /Read\s+(\d+)\s+files from the assets directory/.exec(stdoutTxt);
if (!mActivos) throw new Error('ABORTA: o stdout nao declara quantos activos o wrangler leu');
const mUpload = /Total Upload:\s*([\d.]+)/.exec(stdoutTxt);
if (!mUpload) throw new Error('ABORTA: o stdout nao declara os KiB do envio');
const mWrangler = /wrangler\s+(\d+\.\d+\.\d+)/.exec(stdoutTxt);
if (!mWrangler) throw new Error('ABORTA: o stdout nao declara a versao do wrangler -- a regua da versao fixada nao pode ser lembrada');
const fraseActivosIguais = /No updated asset files to upload/.test(stdoutTxt);

const entradasDoBundle = readdirSync(BUNDLE_DIR, { withFileTypes: true });
const raizDoBundle = entradasDoBundle.filter((e) => e.isFile()).map((e) => e.name).sort();
const activosEscritos = readdirSync(join(BUNDLE_DIR, 'public')).filter((f) => statSync(join(BUNDLE_DIR, 'public', f)).isFile());
const wranglerToml = readFileSync(join(BUNDLE_DIR, 'wrangler.toml'), 'utf8');
const CAND = join(REPO, p334.origem.candidata, 'index.html');
if (!existsSync(CAND)) throw new Error('ABORTA: a candidata nomeada pelo p334 nao tem index.html: ' + p334.origem.candidata);
const WORKER_DO_BUNDLE = join(BUNDLE_DIR, 'worker.mjs');

const p206FonteTxt = readFileSync(join(REPO, ENTRADAS.p206_fonte), 'utf8');
const CHAVES_DO_CONSUMIDOR = [...new Set((p206FonteTxt.match(/\bD\.[a-zA-Z_][a-zA-Z0-9_]*(?:\.[a-zA-Z_][a-zA-Z0-9_]*)?/g) || []).map((s) => s.slice(2)))].sort();
if (CHAVES_DO_CONSUMIDOR.length === 0) throw new Error('ABORTA: nenhuma leitura D.<campo> foi achada no fonte do consumidor -- extracao vazia nunca e verde');
const faltam_no = (o) => CHAVES_DO_CONSUMIDOR.filter((c) => { const v = resolve(o, c); return v === undefined || v === null || v === ''; });

function varre_caminhos(obj, prefixo, saida) {
  for (const [k, v] of Object.entries(obj)) {
    const caminho = prefixo ? prefixo + '.' + k : k;
    if (Array.isArray(v)) { for (let i = 0; i < v.length; i++) varre_caminhos(v[i], caminho + '[' + 'i' + ']', saida); }
    else if (v && typeof v === 'object') varre_caminhos(v, caminho, saida);
    else saida.push([caminho, v]);
  }
  return saida;
}
const vazio = (v) => v === '' || v === null || v === undefined;
const apanha_vazios = (obj) => varre_caminhos(obj, '', []).filter(([, v]) => vazio(v)).map(([c]) => c);
const fix_sujo = apanha_vazios({ url: 'https://x', manifesto_md5: '', deploy: { version_id: null } });
const fix_limpo = apanha_vazios({ url: 'https://x', manifesto_md5: 'a1', deploy: { version_id: 'b2' } });

const vermelhos = [];
const portoes = [];
const gate = (nome, obtido, esperadoValor, detalhe) => {
  const ok = JSON.stringify(obtido) === JSON.stringify(esperadoValor);
  portoes.push(nome);
  if (!ok) vermelhos.push(nome + ' | obtido=' + JSON.stringify(obtido) + ' | esperado=' + JSON.stringify(esperadoValor) + (detalhe ? ' | ' + JSON.stringify(detalhe) : ''));
  return ok;
};

gate('c1_a_shell_servida_e_o_mesmo_hash_por_quatro_rotas_independentes', [...new Set([depois.shell.md5, p334.reguas.htmlMd5, esperado.htmlMd5, hops[2].o.produto.md5])].length, 1,
  { ar: depois.shell.md5, registo_do_p334: p334.reguas.htmlMd5, esperado_do_bundle: esperado.htmlMd5, certidao_do_p319: hops[2].o.produto.md5 });
gate('c1b_a_cadeia_das_tres_derivacoes_fecha_sobre_o_ar_antes_e_depois', [
  hops[0].o.entrada.md5 === antes.shell.md5,
  hops[0].o.produto.md5 === hops[1].o.entrada.md5,
  hops[1].o.produto.md5 === hops[2].o.entrada.md5,
  hops[2].o.produto.md5 === depois.shell.md5,
  cadeia[0].entrada.md5 === antes.shell.md5,
  cadeia[0].produto.md5 === cadeia[1].entrada.md5,
  cadeia[1].produto.md5 === cadeia[2].entrada.md5,
  cadeia[2].produto.md5 === depois.shell.md5,
], [true, true, true, true, true, true, true, true],
  { ar_antes: antes.shell.md5, ar_depois: depois.shell.md5, saltos_lidos_do_esperado: cadeia.map((c) => c.peca),
    nota: 'a v152 e a v153 nunca vao ao ar: os dois saltos intermedios so podem provar-se pelos elos fechados sobre o ar de antes e de depois, lidos dos tres registos e da copia embutida no esperado' });
const bytesDaCandidata = statSync(CAND).size;
const rotasDosBytes = [depois.shell.bytes, esperado.htmlBytes, p334.reguas.htmlBytes, bytesDaCandidata, hops[2].o.produto.bytes];
gate('c2_os_bytes_da_shell_servida_batem_por_cinco_rotas', [...new Set(rotasDosBytes)].length, 1,
  { no_ar: depois.shell.bytes, no_esperado: esperado.htmlBytes, no_p334: p334.reguas.htmlBytes, no_disco_da_candidata: bytesDaCandidata, na_certidao_do_p319: hops[2].o.produto.bytes, caminho: p334.origem.candidata + '/index.html' });
gate('c3_o_ar_mudou_em_relacao_ao_instante_antes_do_envio_pelo_delta_que_o_esperado_declarou', [depois.shell.md5 !== antes.shell.md5, depois.shell.bytes - antes.shell.bytes], [true, esperado.deltaHtmlBytes_cru],
  { antes: antes.shell.md5, antes_bytes: antes.shell.bytes, depois: depois.shell.md5, depois_bytes: depois.shell.bytes, delta_declarado_no_esperado: esperado.deltaHtmlBytes_cru });
gate('c4_o_identificador_da_versao_tem_forma_de_uuid_e_nao_e_o_da_versao_anterior', [/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(versionId), versionId !== diarioAnterior.deploy.version_id], [true, true],
  { novo: versionId, anterior: diarioAnterior.deploy.version_id });
gate('c5_a_url_do_envio_e_a_url_medida_no_ar_e_a_que_o_diario_anterior_declarou', [...new Set([mUrl[0], depois.url, antes.url, diarioAnterior.deploy.url])].length, 1,
  { url_do_stdout: mUrl[0], url_medida_depois: depois.url, url_medida_antes: antes.url, url_do_diario_anterior: diarioAnterior.deploy.url });
const pegadaP334Relida = [md5(readFileSync(join(REPO, p334.peca))), statSync(join(REPO, p334.peca)).size];
gate('c6_a_pegada_do_emissor_do_bundle_bate_com_o_fonte_em_disco', [p334.emissor_md5, p334.emissor_bytes], pegadaP334Relida,
  { peca: p334.peca, declarada_no_esperado: esperado.emissor_md5, lida_agora: pegadaP334Relida });
gate('c7_o_status_do_ar_e_200_e_a_marca_nao_regressou', [depois.shell.status, depois.shell.og_site_name, depois.shell.theme_color, depois.manifesto_servido.md5],
  [200, diarioAnterior.conferencia_no_ar.og_site_name, diarioAnterior.conferencia_no_ar.theme_color, diarioAnterior.conferencia_no_ar.manifesto_md5],
  { manifesto_no_ar: depois.manifesto_servido.md5, manifesto_no_diario_anterior: diarioAnterior.conferencia_no_ar.manifesto_md5 });
gate('c8_os_activos_lidos_pelo_wrangler_sao_os_escritos_no_bundle_e_os_contados_pelo_p334', [...new Set([Number(mActivos[1]), activosEscritos.length, p334.reguas.activos_na_base])].length, 1,
  { stdout: Number(mActivos[1]), no_disco: activosEscritos.length, censo_do_p334: p334.reguas.activos_na_base });
gate('c9_a_etiqueta_de_cache_nova_e_a_que_o_bundle_e_o_p334_declararam_juntos', [esperado.cacheLabel, esperado.baseCacheLabel, p334.etiquetas.nova === esperado.cacheLabel, p334.etiquetas.velha === esperado.baseCacheLabel],
  [p334.etiquetas.nova, p334.etiquetas.velha, true, true],
  { nova: esperado.cacheLabel, velha: esperado.baseCacheLabel, numero_lido_da_base: p334.etiquetas.numero_lido_da_base, numero_lido_do_p319: p334.etiquetas.numero_lido_do_p319 });
gate('c10_o_veredito_do_bundle_que_subiu_nao_tinha_vermelho_e_declarou_se_nao_publicado_no_instante', [p334.veredito.indexOf('P334_VERDE') === 0, p334.total.falha, p334.portoes.every((p) => p.verde === true), p334.reguas.publicada, esperado.publicada],
  [true, 0, true, false, false],
  { veredito_lido: p334.veredito, total_lido: p334.total, portoes_no_p334: p334.portoes.length,
    nota: 'o par publicada=false e o instantaneo da geracao do feixe: a publicacao prova-se por este diario contra o ar, nao por uma palavra que eu escreva no expected' });
gate('c11_as_tres_certidoes_da_cadeia_declaram_a_escrita_e_a_pegada_do_emissor_bate_com_o_disco',
  hops.map((h) => [h.o.veredito === 'CANDIDATA_ESCRITA', md5(readFileSync(join(REPO, h.o.peca))) === h.o.emissor_md5, statSync(join(REPO, h.o.peca)).size === h.o.emissor_bytes]),
  [[true, true, true], [true, true, true], [true, true, true]],
  { registos: hops.map((h) => h.registo), vereditos: hops.map((h) => h.o.veredito),
    nota: 'os tres registos nao tem array de portoes: a certidao deles e o par veredito + pegada do emissor, que e o que gravam' });
gate('c11b_os_tres_registos_batem_com_a_copia_embutida_no_esperado',
  hops.map((h, i) => [h.o.produto.md5 === cadeia[i].produto.md5, h.o.produto.bytes === cadeia[i].produto.bytes, h.o.emissor_md5 === cadeia[i].emissor.md5, h.o.peca === cadeia[i].peca]),
  [[true, true, true, true], [true, true, true, true], [true, true, true, true]],
  { nota: 'sem este portao a cadeia poderia ser uma lista inventada dentro do esperado: aqui cada elo e confrontado com o registo que o escreveu' });
gate('c12_o_worker_que_subiu_e_o_mesmo_medido_no_bundle_em_disco', [md5(readFileSync(WORKER_DO_BUNDLE)), statSync(WORKER_DO_BUNDLE).size], [p334.reguas.workerMd5, p334.reguas.workerBytes],
  { no_esperado: esperado.workerMd5, directoria: p334.origem.novo });
gate('c13_as_classes_vermelhas_do_portao_antes_do_envio_sao_so_as_duas_conhecidas', [...p211.vermelhos].map((v) => v.split('_')[0]).sort(), ['R3', 'R5'],
  { veredito: p211.veredito, vermelhos: p211.vermelhos, nota: 'R3 e R5 sao a assinatura honesta do pre-deploy: a candidata maxima ainda nao ia no ar e o bundle maximo ainda nao estava publicado' });
const pegadaP211Relida = md5(readFileSync(join(REPO, p211.peca)));
gate('c14_a_pegada_declarada_do_portao_e_do_bundle_bate_com_o_fonte_em_disco', [pegadaP211Relida === p211.emissor_md5, md5(readFileSync(join(REPO, p334.peca))) === p334.emissor_md5], [true, true],
  { p211_peca: p211.peca, p334_peca: p334.peca });
gate('c15_a_versao_que_o_ar_servia_antes_e_a_que_o_diario_anterior_e_o_p334_declararam', [antes.versao_no_ar, antes.shell.md5, p334.reguas.ar_no_momento.shell_md5, antes.shell.md5 === p334.reguas.ar_no_momento.shell_md5],
  [diarioAnterior.version, diarioAnterior.conferencia_no_ar.shell_md5, antes.shell.md5, true],
  { versao_no_diario_anterior: diarioAnterior.version, shell_no_diario_anterior: diarioAnterior.conferencia_no_ar.shell_md5,
    ar_no_momento_do_p334: p334.reguas.ar_no_momento, registo_do_ar_citado_pelo_p334: p334.origem.registo_do_ar,
    nota: 'o campo versao_no_ar do p206 e lido do diario mais novo (fonte dele, linha 290), nao medido nos bytes: por isso so vale como ancora do que estava publicado, e a identidade do ar e o shell.md5' });
const vermelhosDoDepoisPelaFiltro = Object.entries(depois.portoes).filter(([, v]) => v.passou === false).map(([k]) => k.split('_')[0]);
gate('c16_a_unicidade_do_vermelho_do_ar_depois_tem_causa_no_diario_anterior', [vermelhosDoDepoisPelaFiltro, (depois.vermelhos || []).map((v) => v.split('_')[0]).sort(), resolve(depois, 'portoes.R2_o_hash_da_shell_servida_e_o_hash_que_o_diario_conferiu.detalhe.diario.md5')],
  [['R2'], ['R2'], diarioAnterior.conferencia_no_ar.shell_md5],
  { veredito_do_depois: depois.veredito, rota_do_registo: depois_l.rota, total_do_depois: depois.total,
    nota: 'o vermelho R2 e o atraso do diario e nao um deploy errado: o hash com que ele compara e o do diario anterior, que este portao grava e o c20 re-corre' });
// Os tres portaos que julgam o diario (c17 campos vazios, c18 contrato do consumidor, c20 conferencia) correm
// depois da montagem, sobre o objeto escrito: julgar uma copia minha nao e julgar o produto.
const corpo = {
  version: p334.reguas.versao,
  data: new Date().toISOString(),
  ok_literal: 'Publicar a v154',
  nota_do_ok: 'primeira linha da mensagem do dono de 06/12, que nomeia o objeto e a versao. As outras duas linhas da mesma mensagem («Aplicar DDL linha a linha» e «Mint/rotação:» com a lista vazia depois dos dois pontos) nomeiam classe sem nomear linha nem objeto, pelo que nao autorizam execucao nenhuma e continuam porta.',
  escopo_do_ok: 'so o deploy da ' + p334.reguas.versao + ': 0 DDL, 0 DML, 0 DELETE, 0 mint, 0 rotacao, 0 push deste comite, 0 escrita no banco',
  peca_que_escreve_este_diario: PECA,
  wrangler: { versao_lida_do_stdout: mWrangler[1], comando: 'npx -y wrangler@' + mWrangler[1] + ' deploy', directoria: p334.origem.novo, stdout: ENTRADAS.stdout, fixada_porque: 'o diario §X.2 registra que a 4.156 quebra o upload de activos com o erro 100312' },
  bundle: { directoria: p334.origem.novo, workerMd5: p334.reguas.workerMd5, worker_bytes: p334.reguas.workerBytes, cache_label: p334.reguas.cacheLabel, activos_no_disco: activosEscritos.length, ficheiros_na_raiz: raizDoBundle },
  deploy: { worker: mWorker[1], version_id: versionId, url: depois.url, upload_kib: mUpload[1] },
  publicado: true,
  antes_do_envio: { shell_md5: antes.shell.md5, shell_bytes: antes.shell.bytes, versao_no_ar: antes.versao_no_ar, registo: antes_l.rota },
  depois_do_envio: { shell_md5: depois.shell.md5, shell_bytes: depois.shell.bytes, registo: depois_l.rota },
  candidata_no_disco: { directoria: p334.origem.candidata, index_html_md5: hops[2].o.produto.md5, index_html_bytes: hops[2].o.produto.bytes },
  cadeia_das_tres_derivacoes: {
    saltos_lidos_das_certidoes: hops.map((h) => h.o.produto.md5),
    operacoes_por_salto: p334.reguas.operacoes_da_cadeia,
    saltos: hops.map((h) => ({ peca: h.o.peca, registo: h.registo, em: h.o.em, entrada_md5: h.o.entrada.md5, entrada_bytes: h.o.entrada.bytes, produto_md5: h.o.produto.md5, produto_bytes: h.o.produto.bytes, veredito: h.o.veredito })),
    nota: 'a v152 e a v153 nao sobem ao ar: o salto v151 -> v154 e certificado pelos tres registos e fechado sobre o ar de antes e de depois no portao c1b',
  },
  conferencia_no_ar: {
    shell_md5: depois.shell.md5,
    shell_bytes: depois.shell.bytes,
    versao: versionId,
    og_site_name: depois.shell.og_site_name,
    theme_color: depois.shell.theme_color,
    manifest: [depois.manifesto_servido.name, depois.manifesto_servido.short_name, depois.manifesto_servido.theme_color].join(' / '),
    manifesto_md5: depois.manifesto_servido.md5,
    activos_no_ar: depois.activos_no_ar,
  },
  entradas: ENTRADAS,
  origem_dos_numeros: {
    bundle: ENTRADAS.p334 + ' -> reguas, veredito, etiquetas, origem, emissor e ar_no_momento',
    esperado_do_bundle: p334.origem.novo + '/esperado-' + p334.reguas.versao + '.json -> htmlMd5, htmlBytes, workerMd5, cacheLabel, delta e as tres derivacoes em cadeia',
    certidoes_da_cadeia: hops.map((h) => h.registo + ' (' + h.o.peca + ')').join(' | '),
    ar_antes: antes_l.rota + ' -> shell, url, versao_no_ar',
    ar_depois: depois_l.rota + ' -> shell, manifesto_servido, activos_no_ar, portoes',
    porta_antes_do_envio: ENTRADAS.p211 + ' -> veredito, vermelhos, emissor',
    identificador: ENTRADAS.stdout + ' -> regex do Current Version ID, do Uploaded, do Read N files, do Total Upload e da versao do wrangler',
    versao_anterior: ENTRADAS.diario_anterior + ' -> deploy.version_id, deploy.url e conferencia_no_ar',
    contrato_do_consumidor: ENTRADAS.p206_fonte + ' -> regex das leituras D.<campo>',
  },
  vereditos_lidos: {
    p334: p334.veredito,
    p310: hops[0].o.veredito,
    p316: hops[1].o.veredito,
    p319: hops[2].o.veredito,
    p206_antes: antes.veredito,
    p206_depois: depois.veredito,
    p211: p211.veredito,
  },
  o_que_este_deploy_muda_para_um_usuario_real: 'as tres correccoes sobem juntas: a Portaria deixa de exigir turno ativo para responder, o papel Monitor passa a ter a Portaria no seu rol de abas, e o contentor da barra antiga deixa de poder esmagar a navegacao. Os bytes servidos passaram de ' + antes.shell.bytes + ' para ' + depois.shell.bytes + ' (delta ' + esperado.deltaHtmlBytes_cru + '), o manifesto e a marca ficaram iguais e os activos do public nao foram tocados.',
  o_que_este_diario_nao_autoriza: 'DDL nova, DML, DELETE, mint, rotacao, decisoes humanas e qualquer envio para o remoto',
  o_que_nao_prova: 'que a pagina renderiza ou que a Portaria passa a estar alcancavel para um utilizador real depois deste deploy: nenhuma passada de browser correu contra o ar publicado. A passada provada no browser e a do feixe (P321_PASSADA_PROVADA, 60 portoes), tirada na candidata antes do envio. O p206 mede bytes, cabecalhos e manifesto, nao interacao.',
  estado_do_remoto_medido_agora: { head: execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: REPO, encoding: 'utf8' }).trim(), status_sb_primeira_linha: execFileSync('git', ['status', '--short', '--branch'], { cwd: REPO, encoding: 'utf8' }).split('\n')[0] },
  adaptacoes_sobre_o_molde_p296: {
    cadeia: 'tres saltos e oito assercoes no c1b (quatro pelos registos, quatro pela copia do esperado), em vez dos dois saltos e seis assercoes da v151',
    certidoes: 'o p296 lia portoes e vermelhos das certidoes; os registos do p310/p316/p319 nao os tem, por isso o c11 julga o par veredito + pegada e o c11b confronta cada elo com a copia do esperado',
    nomes: 'o p296 dactilografava os caminhos; aqui os tres registos e as duas directorias vem do campo origem do registo do p334',
    c13: 'a assinatura pre-deploy e o par R3+R5, a mesma que o molde da v151 registou',
    c16: 'portao novo: o vermelho do ar depois do envio e o atraso do diario, com o hash comparado gravado no registo, e o c20 prova que o diario ja nao esta atrasado',
    wrangler: 'a versao do wrangler e lida do stdout por regex e nao da memoria',
  },
};
gate('c19_a_raiz_do_bundle_e_a_que_a_peca_escreveu_e_o_wrangler_aponta_para_o_worker_medido', [raizDoBundle, /name\s*=\s*"([^"]+)"/.exec(wranglerToml)[1], /main\s*=\s*"([^"]+)"/.exec(wranglerToml)[1], existsSync(join(BUNDLE_DIR, /main\s*=\s*"([^"]+)"/.exec(wranglerToml)[1]))],
  [['esperado-' + p334.reguas.versao + '.json', 'worker.mjs', 'wrangler.toml'], mWorker[1], 'worker.mjs', true],
  { raiz_lida: raizDoBundle, toml: wranglerToml.trim(), nota: 'a directoria traz ainda .wrangler, a cache que a corrida do wrangler escreveu no instante do envio: nao e ficheiro do feixe e nao vai para o indice' });
const frase_bate_com_censo = [fraseActivosIguais === (esperado.activos_trocados.length === 0), fraseActivosIguais === (p334.reguas.activos_trocados.length === 0)];
gate('c21_a_frase_do_wrangler_sobre_activos_bate_com_o_censo_de_activos_trocados', [fraseActivosIguais, p334.reguas.activos_trocados.length, esperado.activos_trocados.length], [true, 0, 0],
  { frase_no_stdout: 'No updated asset files to upload', presentes: fraseActivosIguais, trocados_no_p334: p334.reguas.activos_trocados.length, trocados_no_esperado: esperado.activos_trocados.length,
    igualdade_das_duas_rotas: frase_bate_com_censo,
    nota: 'a shell servida vive dentro do worker, nao em public/index.html: por isso o wrangler nao tinha activo novo para subir e os tres correccoes vao todas no corpo do worker' });

const fonte_da_peca = readFileSync(join(REPO, PECA));
const emissor_md5 = md5(fonte_da_peca);
const emissor_bytes = fonte_da_peca.length;
const vazios_no_corpo = apanha_vazios(corpo);
const diario = Object.assign({}, corpo, {
  emissor_md5,
  emissor_bytes,
  sufixo: SUF,
  portoes,
  vermelhos,
  contrato_do_consumidor_medido: { fonte: ENTRADAS.p206_fonte, chaves: CHAVES_DO_CONSUMIDOR, quantas: CHAVES_DO_CONSUMIDOR.length },
  rotas_lidas: { p206_antes: antes_l.rota, p206_depois: depois_l.rota, rota_vermelha_usada: depois_l.rota_vermelha },
  esperado_do_bundle_declara: { publicada_no_instante_da_geracao: esperado.publicada, cacheLabel: esperado.cacheLabel, htmlMd5: esperado.htmlMd5 },
  guarda_de_campos_vazios: { verificado: true, caminhos_vazios_no_diario: vazios_no_corpo, sujo_do_fixture: fix_sujo, limpo_do_fixture: fix_limpo },
});
gate('c17_nenhum_campo_do_diario_fica_vazio', [apanha_vazios(diario).length, fix_sujo.length, fix_limpo.length], [0, 2, 0],
  { caminhos_vazios: apanha_vazios(diario), fixture_sujo: fix_sujo, fixture_limpo: fix_limpo, nota: 'os dois fixtures dao dente a varredura: o sujo devolve os dois caminhos omissos, o limpo devolve zero' });
gate('c18_o_diario_declara_todas_as_chaves_que_o_consumidor_do_ar_le', [faltam_no(diario).length, faltam_no({}).length, faltam_no(diarioAnterior).length, CHAVES_DO_CONSUMIDOR.length],
  [0, CHAVES_DO_CONSUMIDOR.length, 0, CHAVES_DO_CONSUMIDOR.length],
  { fonte: ENTRADAS.p206_fonte, chaves_lidas_do_fonte: CHAVES_DO_CONSUMIDOR, chaves_que_faltam_no_meu_diario: faltam_no(diario), chaves_que_faltam_no_diario_anterior: faltam_no(diarioAnterior),
    nota: 'o segundo digito e o controlo que da dente ao primeiro (o objeto vazio tem de perder as nove) e o terceiro e uma assercao: o diario da v151, escrito pelo p296 sob o mesmo contrato, devolve zero' });
gate('c20_a_conferencia_que_o_diario_escreve_e_a_que_o_ar_devolve', [diario.conferencia_no_ar.shell_md5, diario.conferencia_no_ar.shell_bytes, diario.conferencia_no_ar.shell_md5 === esperado.htmlMd5, diario.version, diario.publicado],
  [depois.shell.md5, depois.shell.bytes, true, p334.reguas.versao, true], { lida_do_diario: diario.conferencia_no_ar, medida_no_ar: depois.shell, html_do_esperado: esperado.htmlMd5 });
const pegada_adulterada = ['0'.repeat(32), emissor_bytes + 1];
const bate_com_o_fonte = (par) => par[0] === md5(readFileSync(join(REPO, PECA))) && par[1] === readFileSync(join(REPO, PECA)).length;
gate('c22_a_pegada_declarada_do_diario_bate_com_uma_segunda_leitura_do_fonte_e_a_adulterada_nao', [bate_com_o_fonte([emissor_md5, emissor_bytes]), bate_com_o_fonte(pegada_adulterada), /^[0-9a-f]{32}$/.test(emissor_md5) && emissor_bytes > 0], [true, false, true],
  { caminho: PECA, declarada: [emissor_md5, emissor_bytes], adulterada: pegada_adulterada,
    nota: 'o segundo elemento e o controlo que da dente a comparacao: sem ele o portao so diria que concordo comigo mesmo' });
writeFileSync(AUDIT, JSON.stringify(diario, null, 2));
const saida = Object.assign({}, diario, { veredito: vermelhos.length ? 'P335_VERMELHO ' + (portoes.length - vermelhos.length) + '/' + vermelhos.length : 'P335_VERDE ' + portoes.length + '/0' });
writeFileSync(OUT, JSON.stringify(saida, null, 2));
console.log('portoes=' + portoes.length + ' vermelhos=' + JSON.stringify(vermelhos));
console.log(saida.veredito + ' :: diario_em=' + AUDIT + ' :: registo=' + OUT + ' :: 0 DDL, 0 mint, 0 rotacao, 0 push, 0 escrita no banco');
