// P296 — diario de publicacao da v151 e a conferencia do ar depois do envio (03-12).
// Porque existe: o deploy da v151 foi o degrau (b) da celula PEN-61, coberto pela palavra «ok para todos»
// sobre a folha de pendencias. A v151 nao sobe sobre a v149 directamente: a cadeia tem dois saltos
// (v149 -> v150 pelo p284, v150 -> v151 pelo p292) e a v150 nunca vai ao ar, por isso este diario ganha
// um portao proprio de cadeia que o molde do p283 (um salto so) nao tinha. O resto segue o molde: nada se
// dactilografa, a identidade da candidata le-se do registo do p295 e do esperado que ele escreveu, o
// produto certifica-se contra o registo do p292, o ar antes e depois le-se dos dois registos do p206, o
// identificador da versao le-se do stdout do wrangler, e o censo de activos se le do mesmo stdout e se
// confronta com o disco. Aborta se alguma chave faltar, em vez de escolher por omissao.
import { readFileSync, writeFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { join } from 'node:path';

const REPO = 'C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta';
const SUF = String(process.env.P296_SUF || '').trim();
if (!/^[a-z0-9]{2,12}$/.test(SUF)) throw new Error('ABORTA: P296_SUF em falta ou com forma inesperada -- o sufixo e assinado por quem corre a peca, nunca por omissao');
const OUT = join(REPO, 'evidence/p296-diario-de-publicacao-da-v151-' + SUF + '.json');
const AUDIT = join(REPO, 'audit-publicacao-v151.json');
if (existsSync(OUT)) throw new Error('ABORTA: ' + OUT + ' existe -- use outro sufixo, nunca por cima duma corrida');
if (existsSync(AUDIT)) throw new Error('ABORTA: ' + AUDIT + ' existe -- o diario de uma versao nao se re-escreve');

const PECA = 'scripts/p296-pos-deploy-e-diario-da-v151.mjs';
const ENTRADAS = {
  p295: 'evidence/p295-bundle-da-v151-sm200e.json',
  esperado_bundle: 'worker-deploy-v151-autorizacao-so-por-email/esperado-v151.json',
  p292: 'evidence/p292-v151-autorizacao-so-por-email-sm177b.json',
  p284: 'evidence/p284-v150-painel-de-autorizacoes-sm164f.json',
  p206_antes: 'evidence/p206-activos-do-ar-por-http-sm200b.json',
  p206_depois: 'evidence/p206-activos-do-ar-por-http-sm200j-VERMELHO.json',
  stdout: 'C:/Users/pcmac/Documents/Qoder/2026-11-15/2e9c4296/deploy-v151-sm200i.txt',
  diario_anterior: 'audit-publicacao-v149.json',
  p211: 'evidence/p211-porta-da-publicacao-contra-o-ar-sm200h.json',
  p206_fonte: 'scripts/p206-activos-do-ar-por-http.mjs',
};

function le(que, chaves) {
  const caminho = que === 'stdout' ? ENTRADAS.stdout : join(REPO, ENTRADAS[que]);
  if (!existsSync(caminho)) throw new Error('ABORTA: falta a entrada ' + que + ' (' + ENTRADAS[que] + ')');
  if (que === 'stdout') return readFileSync(caminho, 'utf8');
  const o = JSON.parse(readFileSync(caminho, 'utf8'));
  const faltam = (chaves || []).filter((k) => !(k in o));
  if (faltam.length) throw new Error('ABORTA: ' + que + ' nao declara ' + faltam.join(',') + ' -- as chaves lidas sao ' + Object.keys(o).join(','));
  return o;
}
const resolve = (o, caminho) => caminho.split('.').reduce((a, k) => (a && a[k] !== undefined ? a[k] : undefined), o);
const garante = (nome, o, caminhos) => {
  const faltam = caminhos.filter((c) => { const v = resolve(o, c); return v === undefined || v === null; });
  if (faltam.length) throw new Error('ABORTA: ' + nome + ' nao declara ' + faltam.join(',') + ' -- caminhos lidos ' + JSON.stringify(caminhos));
};
const md5 = (b) => createHash('md5').update(Buffer.isBuffer(b) ? b : Buffer.from(String(b), 'utf8')).digest('hex');

const p295 = le('p295', ['reguas', 'portoes', 'veredito', 'emissor_md5', 'emissor_bytes', 'peca', 'total', 'etiquetas']);
const esperado = le('esperado_bundle', ['htmlMd5', 'workerMd5', 'cacheLabel', 'baseCacheLabel', 'emissor_md5', 'derivacoes_em_cadeia']);
const p292 = le('p292', ['produto', 'entrada', 'veredito', 'instrumento', 'portoes', 'vermelhos']);
const p284 = le('p284', ['base', 'produto', 'peca', 'emissor_md5', 'emissor_bytes', 'portoes', 'vermelhos']);
const antes = le('p206_antes', ['shell', 'versao_no_ar', 'url', 'veredito']);
const depois = le('p206_depois', ['shell', 'url', 'manifesto_servido', 'veredito', 'activos_no_ar']);
const diarioAnterior = le('diario_anterior', ['version', 'deploy', 'conferencia_no_ar']);
const p211 = le('p211', ['veredito', 'vermelhos', 'total', 'emissor_md5', 'peca']);
const stdoutTxt = le('stdout');

garante('p295.reguas', p295.reguas, ['htmlMd5', 'workerMd5', 'workerBytes', 'cacheLabel', 'activos_na_base']);
garante('p295.etiquetas', p295.etiquetas, ['nova', 'velha']);
garante('p292.produto', p292.produto, ['md5', 'bytes', 'ficheiro']);
garante('p292.entrada', p292.entrada, ['md5', 'bytes']);
garante('p292.instrumento', p292.instrumento, ['ficheiro', 'emissor_md5', 'emissor_bytes']);
garante('p284.base', p284.base, ['md5', 'bytes']);
garante('p284.produto', p284.produto, ['md5', 'bytes']);
garante('antes.shell', antes.shell, ['md5', 'bytes']);
garante('depois.shell', depois.shell, ['md5', 'bytes', 'status', 'og_site_name', 'theme_color']);
garante('depois.manifesto_servido', depois.manifesto_servido, ['md5', 'name', 'short_name', 'theme_color']);
garante('diarioAnterior.deploy', diarioAnterior.deploy, ['version_id']);
garante('diarioAnterior.conferencia_no_ar', diarioAnterior.conferencia_no_ar, ['og_site_name', 'theme_color', 'manifesto_md5']);

const cadeia = esperado.derivacoes_em_cadeia;
if (!Array.isArray(cadeia) || cadeia.length !== 2) throw new Error('ABORTA: o esperado nao declara as duas derivacoes em cadeia');
const hop1 = cadeia[0];
const hop2 = cadeia[1];
garante('derivacoes_em_cadeia[0]', hop1, ['peca', 'base.md5', 'produto.md5']);
garante('derivacoes_em_cadeia[1]', hop2, ['peca', 'entrada.md5', 'produto.md5']);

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

const BUNDLE_DIR = join(REPO, 'worker-deploy-v151-autorizacao-so-por-email');
const activosEscritos = readdirSync(join(BUNDLE_DIR, 'public')).filter((f) => statSync(join(BUNDLE_DIR, 'public', f)).isFile());
const raizDoBundle = readdirSync(BUNDLE_DIR).filter((f) => statSync(join(BUNDLE_DIR, f)).isFile());
const CAND = join(REPO, 'bfr-candidata-v151-autorizacao-so-por-email', 'index.html');
const WORKER_DO_BUNDLE = join(BUNDLE_DIR, 'worker.mjs');
// As chaves que o consumidor do diario le nao se lembram: extraem-se do fonte dele e o diario tem de as
// declarar todas. Foi esta extracao que apanhou o nome errado gravado na primeira corrida do p283.
const p206FonteTxt = readFileSync(join(REPO, ENTRADAS.p206_fonte), 'utf8');
const CHAVES_DO_CONSUMIDOR = [...new Set((p206FonteTxt.match(/\bD\.[a-zA-Z_][a-zA-Z0-9_]*(?:\.[a-zA-Z_][a-zA-Z0-9_]*)?/g) || []).map((s) => s.slice(2)))].sort();
if (CHAVES_DO_CONSUMIDOR.length === 0) throw new Error('ABORTA: nenhuma leitura D.<campo> foi achada no fonte do consumidor -- extracao vazia nunca e verde');
const faltam_no = (o) => CHAVES_DO_CONSUMIDOR.filter((c) => { const v = resolve(o, c); return v === undefined || v === null || v === ''; });

function varre_caminhos(obj, prefixo, saida) {
  for (const [k, v] of Object.entries(obj)) {
    const caminho = prefixo ? prefixo + '.' + k : k;
    if (Array.isArray(v)) { for (let i = 0; i < v.length; i++) varre_caminhos(v[i], caminho + '[' + i + ']', saida); }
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

const hashDasQuatroRotas = [depois.shell.md5, p295.reguas.htmlMd5, esperado.htmlMd5, p292.produto.md5];
gate('c1_a_shell_servida_e_o_mesmo_hash_por_quatro_rotas_independentes', [...new Set(hashDasQuatroRotas)].length, 1,
  { ar: depois.shell.md5, registo_do_p295: p295.reguas.htmlMd5, esperado_do_bundle: esperado.htmlMd5, certidao_do_p292: p292.produto.md5 });
gate('c1b_a_cadeia_das_duas_derivacoes_fecha_sobre_o_ar_antes_e_depois',
  [p284.base.md5 === antes.shell.md5, p284.produto.md5 === p292.entrada.md5, p292.produto.md5 === depois.shell.md5,
    hop1.base.md5 === antes.shell.md5, hop1.produto.md5 === hop2.entrada.md5, hop2.produto.md5 === depois.shell.md5],
  [true, true, true, true, true, true],
  { ar_antes: antes.shell.md5, base_do_p284: p284.base.md5, produto_do_p284: p284.produto.md5, entrada_do_p292: p292.entrada.md5, produto_do_p292: p292.produto.md5, ar_depois: depois.shell.md5, saltos: [149, 150, 150, 151],
    nota: 'a v150 nao sobe ao ar: o salto v149 -> v151 prova-se pelos dois elos fechados sobre o ar de antes e de depois, lidos dos registos e da copia embutida no esperado' });
gate('c2_a_shell_servida_bate_em_bytes_com_a_candidata_medida_no_disco', [depois.shell.bytes, statSync(CAND).size], [p292.produto.bytes, p292.produto.bytes],
  { no_ar: depois.shell.bytes, no_p292: p292.produto.bytes, no_disco: statSync(CAND).size, caminho_no_registo: p292.produto.ficheiro });
gate('c3_o_ar_mudou_em_relacao_ao_instante_antes_do_envio', depois.shell.md5 !== antes.shell.md5, true,
  { antes: antes.shell.md5, depois: depois.shell.md5, versao_antes: antes.versao_no_ar });
gate('c4_o_identificador_da_versao_tem_forma_de_uuid_e_nao_e_o_da_versao_anterior', /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(versionId) && versionId !== diarioAnterior.deploy.version_id, true,
  { novo: versionId, anterior: diarioAnterior.deploy.version_id });
gate('c5_a_url_do_envio_e_a_url_medida_no_ar', mUrl[0], depois.url);
gate('c6_a_pegada_do_emissor_do_bundle_bate_com_o_fonte_em_disco', [p295.emissor_md5, p295.emissor_bytes], (() => { const c = join(REPO, p295.peca); return [md5(readFileSync(c)), statSync(c).size]; })(),
  { peca: p295.peca, esperado_do_p295: esperado.emissor_md5 });
gate('c7_o_status_do_ar_e_200_e_a_marca_nao_regressou', [depois.shell.status, depois.shell.og_site_name, depois.shell.theme_color, depois.manifesto_servido.md5],
  [200, diarioAnterior.conferencia_no_ar.og_site_name, diarioAnterior.conferencia_no_ar.theme_color, diarioAnterior.conferencia_no_ar.manifesto_md5],
  { manifesto_no_ar: depois.manifesto_servido.md5, manifesto_no_diario_anterior: diarioAnterior.conferencia_no_ar.manifesto_md5 });
gate('c8_os_activos_lidos_pelo_wrangler_sao_os_escritos_no_bundle', Number(mActivos[1]), activosEscritos.length,
  { stdout: Number(mActivos[1]), no_disco: activosEscritos.length, censo_do_p295: p295.reguas.activos_na_base });
gate('c9_a_etiqueta_de_cache_nova_e_a_que_o_bundle_declarou', [esperado.cacheLabel, esperado.baseCacheLabel], [p295.etiquetas.nova, p295.etiquetas.velha],
  { nova: esperado.cacheLabel, velha: esperado.baseCacheLabel, numero_lido_da_base: p295.etiquetas.numero_lido_da_base, numero_lido_do_p292: p295.etiquetas.numero_lido_do_p292 });
gate('c10_o_veredito_do_bundle_que_subiu_nao_tinha_vermelho', [p295.veredito.indexOf('P295_VERDE') === 0, p295.total.falha], [true, 0],
  { veredito_lido: p295.veredito, total_lido: p295.total, registos_da_ronda: p295.portoes.length });
gate('c11_a_certidao_do_p292_e_verde_e_a_pegada_do_emissor_bate_com_o_disco', [p292.vermelhos.length, p292.portoes.every((p) => p.verde === true), md5(readFileSync(join(REPO, p292.instrumento.ficheiro))) === p292.instrumento.emissor_md5, statSync(join(REPO, p292.instrumento.ficheiro)).size === p292.instrumento.emissor_bytes], [0, true, true, true],
  { veredito: p292.veredito, portoes: p292.portoes.length, emissor_no_registo: p292.instrumento.emissor_md5, peca: p292.instrumento.ficheiro });
gate('c11b_a_certidao_do_p284_esta_verde_pelos_portoes_e_a_pegada_do_emissor_bate_com_o_disco', [p284.vermelhos.length, p284.portoes.every((p) => p.verde === true), md5(readFileSync(join(REPO, p284.peca))) === p284.emissor_md5, statSync(join(REPO, p284.peca)).size === p284.emissor_bytes], [0, true, true, true],
  { portoes: p284.portoes.length, emissor_no_registo: p284.emissor_md5, peca: p284.peca, nota: 'o p284 nao declara veredito: a certidao dele julga-se pelos portoes e vermelhos, como o registo dele os grava' });
gate('c12_o_worker_que_subiu_e_o_mesmo_medido_no_bundle_em_disco', [md5(readFileSync(WORKER_DO_BUNDLE)), statSync(WORKER_DO_BUNDLE).size], [p295.reguas.workerMd5, p295.reguas.workerBytes],
  { no_esperado: esperado.workerMd5, directoria: 'worker-deploy-v151-autorizacao-so-por-email' });
gate('c13_as_classes_vermelhas_do_portao_antes_do_envio_sao_so_as_duas_conhecidas', [...p211.vermelhos].map((v) => v.split('_')[0]).sort(), ['R3', 'R5'],
  { veredito: p211.veredito, vermelhos: p211.vermelhos, nota: 'R3 e R5 sao a assinatura honesta do pre-deploy: a candidata maxima ainda nao ia no ar e o bundle maximo ainda nao estava publicado. O R6, que no ciclo da v149 aparecia por causa da ancora velha do p171, foi fechado por re-corrida fresca do p171 antes do envio' });


const git = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: REPO, encoding: 'utf8' }).trim();
const sb = execFileSync('git', ['status', '--short', '--branch'], { cwd: REPO, encoding: 'utf8' }).split('\n')[0];

// A identidade de quem escreve o diario nao pode ser so um nome: o ciclo seguinte prova "e a mesma peca"
// por re-hash em disco contra estes dois campos, como ja faz com os emissores do p295, do p292 e do p284.
const fonte_da_peca = readFileSync(join(REPO, PECA));
const emissor_md5 = md5(fonte_da_peca);
const emissor_bytes = fonte_da_peca.length;

const corpo = {
  version: 'v151',
  data: new Date().toISOString(),
  ok_literal: 'ok para todos',
  nota_do_ok: 'resposta a folha de pendencias de 02/12, em que cada linha ia com o seu custo; a palavra cobre a linha de publicacao v150/v151 desta folha e nada mais',
  escopo_do_ok: 'so o deploy: o resto das linhas da folha vive nos registos proprios; 0 DDL nova, 0 mint, 0 rotacao, 0 DELETE, 0 push deste comite',
  peca_que_escreve_este_diario: PECA,
  emissor_md5,
  emissor_bytes,
  sufixo: SUF,
  origem_dos_numeros: {
    bundle: ENTRADAS.p295 + ' → reguas, veredito, etiquetas e emissor',
    esperado_do_bundle: ENTRADAS.esperado_bundle + ' → htmlMd5, workerMd5, cacheLabel e as duas derivacoes em cadeia',
    candidata_certificada: ENTRADAS.p292 + ' → produto e instrumento',
    primeira_derivacao: ENTRADAS.p284 + ' → base, produto e emissor',
    ar_antes: ENTRADAS.p206_antes + ' → shell',
    ar_depois: ENTRADAS.p206_depois + ' → shell, manifesto_servido, activos_no_ar',
    identificador: ENTRADAS.stdout + ' → regex do Current Version ID, do Uploaded, do Read N files e do Total Upload',
    versao_anterior: ENTRADAS.diario_anterior + ' → deploy.version_id e conferencia_no_ar',
  },
  bundle: { directoria: 'worker-deploy-v151-autorizacao-so-por-email', workerMd5: p295.reguas.workerMd5, worker_bytes: p295.reguas.workerBytes, cache_label: p295.reguas.cacheLabel, ficheiros_na_directoria: raizDoBundle.length + activosEscritos.length, activos_no_disco: activosEscritos.length },
  deploy: {
    worker: mWorker[1],
    version_id: versionId,
    url: depois.url,
    upload_kib: mUpload ? mUpload[1] : null,
  },
  publicado: true,
  antes_do_envio: { shell_md5: antes.shell.md5, shell_bytes: antes.shell.bytes, versao_no_ar: antes.versao_no_ar },
  candidata_no_disco: { directoria: 'bfr-candidata-v151-autorizacao-so-por-email', index_html_md5: p292.produto.md5, index_html_bytes: p292.produto.bytes },
  cadeia_das_duas_derivacoes: {
    saltos: [149, 150, 150, 151],
    primeira: { peca: hop1.peca, base_md5: hop1.base.md5, produto_md5: hop1.produto.md5 },
    segunda: { peca: hop2.peca, entrada_md5: hop2.entrada.md5, produto_md5: hop2.produto.md5 },
    nota: 'a v150 nao sobe ao ar: o salto v149 -> v151 e certificado pelos dois elos e fechado sobre o ar de antes e de depois no portao c1b',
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
  vereditos_lidos: { p295: p295.veredito, p292: p292.veredito, p284: 'o registo do p284 nao declara veredito: julga-se pelos portoes (20/20)', p206_antes: antes.veredito, p206_depois: depois.veredito, p211: p211.veredito },
  o_que_este_deploy_muda_para_um_usuario_real: 'os quatro cargos municipais saem do seletor de cargo (continuam guardados nas linhas vivas do banco); a caixa da area deixa de misturar cidade com cargo e resolve o municipio pela concessao viva; o painel de autorizacoes deixa de listar os quatro papeis municipais e a caixa de conceder grava o marcador em vez do papel cru. Os bytes servidos passaram de ' + antes.shell.bytes + ' para ' + depois.shell.bytes + '.',
  o_que_este_diario_nao_autoriza: 'DDL nova, DML, DELETE das linhas do fixture, mint, rotacao, decisoes humanas e qualquer envio para o remoto',
  o_que_nao_prova: 'que a opcao nova funcione para um utilizador real: nenhum browser correu depois deste deploy; o p206 mede bytes, cabecalhos e manifesto, nao interacao. A aplicacao da PEN-58 (o dominio que admite o marcador) vive nos registos do aplicador dela e nao se re-conta aqui: este diario prova o deploy, nao a escrita no banco.',
  estado_do_remoto_medido_agora: { head: git, status_sb_primeira_linha: sb },
};
const vazios_no_diario = apanha_vazios(corpo);
gate('c14_nenhum_campo_do_diario_fica_vazio', [vazios_no_diario.length, fix_sujo.length, fix_limpo.length], [0, 2, 0],
  { caminhos_vazios: vazios_no_diario, fixture_sujo: fix_sujo, nota: 'os dois fixtures dao dente a varredura: o sujo devolve os dois caminhos omissos, o limpo devolve zero' });
const contrato_partido = JSON.parse(JSON.stringify(corpo));
delete contrato_partido.bundle.workerMd5;
gate('c15_o_diario_declara_todas_as_chaves_que_o_consumidor_do_ar_le', [faltam_no(corpo).length, faltam_no(contrato_partido).length, faltam_no(diarioAnterior).length], [0, 1, 0],
  { chaves_lidas_do_fonte: CHAVES_DO_CONSUMIDOR, faltam_no_meu_diario: faltam_no(corpo), faltam_no_fixture_partido: faltam_no(contrato_partido), faltam_no_diario_anterior: faltam_no(diarioAnterior),
    nota: 'o terceiro digito e uma assercao, nao uma medida a exibir: o diario da v149 foi escrito pelo p283 sob o mesmo contrato do consumidor, por isso tem de devolver zero. No ciclo da v149 o digito valia 1 e era a medida do diario da v148, que antecedeu o contrato.' });
const fonte_relida = readFileSync(join(REPO, PECA));
const bate_com_o_fonte = (par) => par[0] === md5(fonte_relida) && par[1] === fonte_relida.length;
const pegada_adulterada = ['0'.repeat(32), emissor_bytes + 1];
gate('c16_a_pegada_declarada_bate_com_uma_segunda_leitura_do_fonte_e_a_adulterada_nao',
  [bate_com_o_fonte([emissor_md5, emissor_bytes]), bate_com_o_fonte(pegada_adulterada), /^[0-9a-f]{32}$/.test(emissor_md5) && emissor_bytes > 0], [true, false, true],
  { caminho: PECA, declarada: [emissor_md5, emissor_bytes], relida_agora: [md5(fonte_relida), fonte_relida.length], adulterada: pegada_adulterada,
    nota: 'o segundo elemento e o controlo que da dente a comparacao: uma pegada de exemplo, com o hash trocado e o comprimento a mais, nao pode bater. Sem ele o portao so diria que concordo comigo mesmo.' });
const diario = Object.assign({}, corpo, {
  portoes,
  vermelhos,
  contrato_do_consumidor_medido: { fonte: ENTRADAS.p206_fonte, chaves: CHAVES_DO_CONSUMIDOR, faltam_no_diario: faltam_no(corpo) },
  adaptacoes_sobre_o_molde_p283: {
    cadeia: 'o p283 certificava um salto so (a certidao do p277 era o elo unico); aqui o c1b fecha os dois elos v149 -> v150 -> v151 sobre o ar de antes e de depois, lidos dos registos e da copia embutida no esperado',
    p284: 'o p283 nao lia a primeira derivacao; aqui o c11b julga a certidao do p284 pelos portoes (o registo dele nao declara veredito) e confere a pegada do emissor em disco',
    c13: 'a assinatura pre-deploy e o par R3+R5, nao o trio R3+R5+R6: o R6 foi fechado por re-corrida fresca do p171 antes do envio',
    c15: 'o terceiro digito passou de medida (v148 -> 1) para assercao (v149 -> 0), porque o diario anterior foi escrito sob o mesmo contrato do consumidor',
  },
  guarda_de_campos_vazios: { verificado: true, caminhos_vazios: vazios_no_diario, sujo_do_fixture: fix_sujo, limpo_do_fixture: fix_limpo },
});
writeFileSync(AUDIT, JSON.stringify(diario, null, 2));
const saida = Object.assign({}, diario, { veredito: vermelhos.length ? 'P296_VERMELHO ' + (portoes.length - vermelhos.length) + '/' + vermelhos.length : 'P296_VERDE ' + portoes.length + '/0' });
writeFileSync(OUT, JSON.stringify(saida, null, 2));
console.log('portoes=' + portoes.length + ' vermelhos=' + JSON.stringify(vermelhos));
console.log(saida.veredito + ' :: audito_em=' + AUDIT + ' :: registo=' + OUT + ' :: 0 DDL, 0 mint, 0 rotacao, 0 push, 0 escrita no banco');
