// P283 — diario de publicacao da v149 e a conferencia do ar depois do envio (02-12).
// Porque existe: o deploy foi o degrau autorizado pelo OK literal «publica a v149», resposta a pergunta de
// escopo em que cada porta ia com o seu custo. Nenhum numero se dactilografia aqui: a identidade da candidata
// le-se do registo do p282 e do esperado que ele escreveu, o produto certifica-se contra o registo do p277,
// o ar antes e depois le-se dos dois registos do p206, o identificador da versao le-se do stdout do wrangler,
// e o censo de activos se lê do mesmo stdout e confronta-se com o disco.
// Aborta se alguma chave faltar, em vez de escolher por omissao.
import { readFileSync, writeFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { join } from 'node:path';

const REPO = 'C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta';
const SUF = String(process.env.P283_SUF || '').trim();
if (!/^[a-z0-9]{2,12}$/.test(SUF)) throw new Error('ABORTA: P283_SUF em falta ou com forma inesperada -- o sufixo e assinado por quem corre a peca, nunca por omissao');
const OUT = join(REPO, 'evidence/p283-diario-de-publicacao-da-v149-' + SUF + '.json');
const AUDIT = join(REPO, 'audit-publicacao-v149.json');
if (existsSync(OUT)) throw new Error('ABORTA: ' + OUT + ' existe -- use outro sufixo, nunca por cima duma corrida');
if (existsSync(AUDIT)) throw new Error('ABORTA: ' + AUDIT + ' existe -- o diario de uma versao nao se re-escreve');

const PECA = 'scripts/p283-pos-deploy-e-diario-da-v149.mjs';
const ENTRADAS = {
  p282: 'evidence/p282-bundle-da-v149-sm162d.json',
  esperado_bundle: 'worker-deploy-v149-area-do-email/esperado-v149.json',
  p277: 'evidence/p277-v149-area-do-email-sm156c.json',
  p206_antes: 'evidence/p206-activos-do-ar-por-http-sm162c.json',
  p206_depois: 'evidence/p206-activos-do-ar-por-http-sm162h-VERMELHO.json',
  stdout: 'C:/Users/pcmac/Documents/Qoder/2026-11-15/2e9c4296/deploy-v149-sm162g.txt',
  diario_anterior: 'audit-publicacao-v148.json',
  p211: 'evidence/p211-porta-da-publicacao-contra-o-ar-sm162e.json',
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
const md5 = (b) => createHash('md5').update(Buffer.isBuffer(b) ? b : Buffer.from(String(b), 'utf8')).digest('hex');

const p282 = le('p282', ['reguas', 'portoes', 'veredito', 'emissor_md5', 'emissor_bytes']);
const esperado = le('esperado_bundle', ['htmlMd5', 'workerMd5', 'cacheLabel', 'emissor_md5']);
const p277 = le('p277', ['produto', 'base', 'portoes', 'veredito', 'instrumento']);
const antes = le('p206_antes', ['shell', 'versao_no_ar', 'url', 'veredito']);
const depois = le('p206_depois', ['shell', 'url', 'manifesto_servido', 'veredito', 'activos_no_ar']);
const diarioAnterior = le('diario_anterior', ['version', 'deploy', 'conferencia_no_ar']);
const p211 = le('p211', ['veredito', 'vermelhos', 'total', 'emissor_md5', 'peca']);
const stdoutTxt = le('stdout');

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

const BUNDLE_DIR = join(REPO, 'worker-deploy-v149-area-do-email');
const activosEscritos = readdirSync(join(BUNDLE_DIR, 'public')).filter((f) => statSync(join(BUNDLE_DIR, 'public', f)).isFile());
const raizDoBundle = readdirSync(BUNDLE_DIR).filter((f) => statSync(join(BUNDLE_DIR, f)).isFile());
const CAND = join(REPO, 'bfr-candidata-v149-area-do-email', 'index.html');
const WORKER_DO_BUNDLE = join(BUNDLE_DIR, 'worker.mjs');
// As chaves que o consumidor do diario le nao se lembram: extraem-se do fonte dele e o diario tem de as
// declarar todas. Foi esta extracao que apanhou o nome errado gravado na primeira corrida da peca.
const p206FonteTxt = readFileSync(join(REPO, ENTRADAS.p206_fonte), 'utf8');
const CHAVES_DO_CONSUMIDOR = [...new Set((p206FonteTxt.match(/\bD\.[a-zA-Z_][a-zA-Z0-9_]*(?:\.[a-zA-Z_][a-zA-Z0-9_]*)?/g) || []).map((s) => s.slice(2)))].sort();
if (CHAVES_DO_CONSUMIDOR.length === 0) throw new Error('ABORTA: nenhuma leitura D.<campo> foi achada no fonte do consumidor -- extracao vazia nunca e verde');
const resolve = (o, caminho) => caminho.split('.').reduce((a, k) => (a && a[k] !== undefined ? a[k] : undefined), o);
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

const hashDasQuatroRotas = [depois.shell.md5, p282.reguas.htmlMd5, esperado.htmlMd5, p277.produto.md5];
gate('c1_a_shell_servida_e_o_mesmo_hash_por_quatro_rotas_independentes', [...new Set(hashDasQuatroRotas)].length, 1,
  { ar: depois.shell.md5, registo_do_p282: p282.reguas.htmlMd5, esperado_do_bundle: esperado.htmlMd5, certidao_do_p277: p277.produto.md5 });
gate('c2_a_shell_servida_bate_em_bytes_com_a_candidata_medida_no_disco', depois.shell.bytes, p277.produto.bytes,
  { no_ar: depois.shell.bytes, no_p277: p277.produto.bytes, no_disco: statSync(CAND).size, caminho_no_registo: p277.produto.ficheiro });
gate('c3_o_ar_mudou_em_relacao_ao_instante_antes_do_envio', depois.shell.md5 !== antes.shell.md5, true,
  { antes: antes.shell.md5, depois: depois.shell.md5, versao_antes: antes.versao_no_ar });
gate('c4_o_identificador_da_versao_tem_forma_de_uuid_e_nao_e_o_da_versao_anterior', /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(versionId) && versionId !== diarioAnterior.deploy.version_id, true,
  { novo: versionId, anterior: diarioAnterior.deploy.version_id });
gate('c5_a_url_do_envio_e_a_url_medida_no_ar', mUrl[0], depois.url);
gate('c6_a_pegada_do_emissor_do_bundle_bate_com_o_fonte_em_disco', [p282.emissor_md5, p282.emissor_bytes], (() => { const c = join(REPO, p282.peca); return [md5(readFileSync(c)), statSync(c).size]; })(),
  { peca: p282.peca, esperado_do_p282: esperado.emissor_md5 });
gate('c7_o_status_do_ar_e_200_e_a_marca_nao_regressou', [depois.shell.status, depois.shell.og_site_name, depois.shell.theme_color, depois.manifesto_servido.md5],
  [200, diarioAnterior.conferencia_no_ar.og_site_name, diarioAnterior.conferencia_no_ar.theme_color, diarioAnterior.conferencia_no_ar.manifesto_md5],
  { manifesto_no_ar: depois.manifesto_servido.md5, manifesto_no_diario_anterior: diarioAnterior.conferencia_no_ar.manifesto_md5 });
gate('c8_os_activos_lidos_pelo_wrangler_sao_os_escritos_no_bundle', Number(mActivos[1]), activosEscritos.length,
  { stdout: Number(mActivos[1]), no_disco: activosEscritos.length, censo_do_p282: p282.reguas.activos_na_base });
gate('c9_a_etiqueta_de_cache_nova_e_a_que_o_bundle_declarou', [esperado.cacheLabel, esperado.baseCacheLabel], [p282.etiquetas.nova, p282.etiquetas.velha],
  { nova: esperado.cacheLabel, velha: esperado.baseCacheLabel, numero_lido_da_base: p282.etiquetas.numero_lido_da_base, numero_lido_do_p277: p282.etiquetas.numero_lido_do_p277 });
gate('c10_o_veredito_do_bundle_que_subiu_nao_tinha_vermelho', [p282.veredito.indexOf('P282_VERDE') === 0, p282.total.falha], [true, 0],
  { veredito_lido: p282.veredito, total_lido: p282.total, registos_da_ronda: p282.portoes.length });
gate('c11_a_certidao_do_p277_e_verde_e_a_pegada_do_emissor_bate_com_o_disco', [p277.vermelhos.length, p277.portoes.every((p) => p.verde === true), md5(readFileSync(join(REPO, p277.instrumento.ficheiro))) === p277.instrumento.emissor_md5, statSync(join(REPO, p277.instrumento.ficheiro)).size === p277.instrumento.emissor_bytes], [0, true, true, true],
  { veredito: p277.veredito, portoes: p277.portoes.length, emissor_no_registo: p277.instrumento.emissor_md5, peca: p277.instrumento.ficheiro });
gate('c12_o_worker_que_subiu_e_o_mesmo_medido_no_bundle_em_disco', [md5(readFileSync(WORKER_DO_BUNDLE)), statSync(WORKER_DO_BUNDLE).size], [p282.reguas.workerMd5, p282.reguas.workerBytes],
  { no_esperado: esperado.workerMd5, directoria: 'worker-deploy-v149-area-do-email' });
gate('c13_as_classes_vermelhas_do_portao_antes_do_envio_sao_so_as_tres_conhecidas', [...p211.vermelhos].map((v) => v.split('_')[0]).sort(), ['R3', 'R5', 'R6'],
  { veredito: p211.veredito, vermelhos: p211.vermelhos, nota: 'R3 e R5 sao a assinatura do pre-deploy (a candidata maxima ainda nao ia no ar); R6 e o p211 a ancorar no registo velho da familia p171, ponta registada no ciclo' });


const git = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: REPO, encoding: 'utf8' }).trim();
const sb = execFileSync('git', ['status', '--short', '--branch'], { cwd: REPO, encoding: 'utf8' }).split('\n')[0];

// A identidade de quem escreve o diario nao pode ser so um nome: o ciclo seguinte prova "e a mesma peca"
// por re-hash em disco contra estes dois campos, como ja faz com os emissores do p282 e do p277 acima.
const fonte_da_peca = readFileSync(join(REPO, PECA));
const emissor_md5 = md5(fonte_da_peca);
const emissor_bytes = fonte_da_peca.length;

const corpo = {
  version: 'v149',
  data: new Date().toISOString(),
  ok_literal: 'publica a v149',
  nota_do_ok: 'resposta a pergunta de escopo de 02/12, em que cada porta ia com o seu custo; a palavra nao e OK de DDL, mint, rotacao nem envio',
  escopo_do_ok: 'so o deploy: 0 DDL, 0 mint, 0 rotacao, 0 DELETE, 0 push',
  peca_que_escreve_este_diario: PECA,
  emissor_md5,
  emissor_bytes,
  sufixo: SUF,
  origem_dos_numeros: {
    bundle: ENTRADAS.p282 + ' → reguas, veredito e emissor',
    esperado_do_bundle: ENTRADAS.esperado_bundle + ' → htmlMd5, workerMd5, cacheLabel',
    candidata_certificada: ENTRADAS.p277 + ' → produto e instrumento',
    ar_antes: ENTRADAS.p206_antes + ' → shell',
    ar_depois: ENTRADAS.p206_depois + ' → shell, manifesto_servido, activos_no_ar',
    identificador: ENTRADAS.stdout + ' → regex do Current Version ID, do Uploaded e do Read N files',
    versao_anterior: ENTRADAS.diario_anterior + ' → deploy.version_id e conferencia_no_ar',
  },
  bundle: { directoria: 'worker-deploy-v149-area-do-email', workerMd5: p282.reguas.workerMd5, worker_bytes: p282.reguas.workerBytes, cache_label: p282.reguas.cacheLabel, ficheiros_na_directoria: raizDoBundle.length + activosEscritos.length, activos_no_disco: activosEscritos.length },
  deploy: {
    worker: mWorker[1],
    version_id: versionId,
    url: depois.url,
    upload_kib: mUpload ? mUpload[1] : null,
  },
  publicado: true,
  antes_do_envio: { shell_md5: antes.shell.md5, shell_bytes: antes.shell.bytes, versao_no_ar: antes.versao_no_ar },
  candidata_no_disco: { directoria: 'bfr-candidata-v149-area-do-email', index_html_md5: p277.produto.md5, index_html_bytes: p277.produto.bytes },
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
  vereditos_lidos: { p282: p282.veredito, p277: p277.veredito, p206_antes: antes.veredito, p206_depois: depois.veredito },
  o_que_este_deploy_muda_para_um_usuario_real: 'a conta de e-mail de um servidor passa a ter a opcao de marcar a area a que pertence, no mesmo molde em que se escolhe professor, coordenador ou director; o cargo continua a ser o que da o acesso, e a area e o que diz a que secretaria o e-mail cai. Os bytes servidos passaram de ' + antes.shell.bytes + ' para ' + depois.shell.bytes + '.',
  o_que_este_diario_nao_autoriza: 'DDL, mint, rotacao, DELETE das contas de residuo, decisoes humanas e qualquer envio para o remoto',
  o_que_nao_prova: 'que a opcao nova funcione para um utilizador real: nenhum browser correu depois deste deploy; o p206 mede bytes, cabecalhos e manifesto, nao interacao. A mesa do historico (PEN-56) esta no banco, mas a linha do ledger so se fecha com a tela que a escreve.',
  estado_do_remoto_medido_agora: { head: git, status_sb_primeira_linha: sb },
};
const vazios_no_diario = apanha_vazios(corpo);
gate('c14_nenhum_campo_do_diario_fica_vazio', [vazios_no_diario.length, fix_sujo.length, fix_limpo.length], [0, 2, 0],
  { caminhos_vazios: vazios_no_diario, fixture_sujo: fix_sujo, nota: 'os dois fixtures dao dente a varredura: o sujo devolve os dois caminhos omissos, o limpo devolve zero' });
const contrato_partido = JSON.parse(JSON.stringify(corpo));
delete contrato_partido.bundle.workerMd5;
gate('c15_o_diario_declara_todas_as_chaves_que_o_consumidor_do_ar_le', [faltam_no(corpo).length, faltam_no(contrato_partido).length, faltam_no(diarioAnterior).length], [0, 1, 1],
  { chaves_lidas_do_fonte: CHAVES_DO_CONSUMIDOR, faltam_no_meu_diario: faltam_no(corpo), faltam_no_fixture_partido: faltam_no(contrato_partido), faltam_no_diario_anterior: faltam_no(diarioAnterior),
    nota: 'o terceiro digito vale 1 e e a medida do diario anterior, nao do meu: essa versao nunca declarou a chave com o nome que o leitor do ar usa, por isso a legenda de procedencia dele sai nula em toda re-corrida ancorada nela. Um diario de publicacao nao se re-escreve, entao o nome novo entra so a partir desta versao.' });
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
  correcoes_sobre_a_volta_anterior: {
    sm162j: 'gravou bundle.worker_md5 em vez de bundle.workerMd5; o consumidor do ar (p206, linha 142) le a segunda e abortou. O registo dessa corrida ficou em evidence/p283-...-sm162j.json e o diario dela foi retirado do caminho do contrato para evidence/p283-audit-v149-SUPERADA-sm162j.json.',
    sm162m: 'deu VERMELHO 14/1 so no portao das chaves, porque eu tinha declarado o nome velho da legenda do manifesto enquanto o leitor do ar le o nome novo. Verde na primeira volta, vermelho na segunda: a regua nova estava a fazer o trabalho dela. O nome passou a um so (o que o consumidor le), a corrida vermelha ficou em evidence/p283-diario-de-publicacao-da-v149-sm162m.json e o diario dela foi retirado do caminho do contrato para evidence/p283-audit-v149-SUPERADA-sm162m.json.',
    sm162n: 'deu VERDE 15/0 e o leitor do ar confirmou o contrato (P206_AR_OK 9/0), mas o diario declarava apenas o NOME da peca que o escreveu, nao a pegada dela, enquanto os registos do p282 e do p277 carregam as duas coisas desde os ciclos anteriores. Acrescentei o par emissor e um portao com o controlo negativo; a corrida verde anterior ficou em evidence/p283-diario-de-publicacao-da-v149-sm162n.json e o diario dela foi retirado do caminho do contrato para evidence/p283-audit-v149-SUPERADA-sm162n.json. Os valores conferidos nao mudaram: o que difere e o carimbo do instante e esta lista.',
  },
  guarda_de_campos_vazios: { verificado: true, caminhos_vazios: vazios_no_diario, sujo_do_fixture: fix_sujo, limpo_do_fixture: fix_limpo },
});
writeFileSync(AUDIT, JSON.stringify(diario, null, 2));
const saida = Object.assign({}, diario, { veredito: vermelhos.length ? 'P283_VERMELHO ' + (portoes.length - vermelhos.length) + '/' + vermelhos.length : 'P283_VERDE ' + portoes.length + '/0' });
writeFileSync(OUT, JSON.stringify(saida, null, 2));
console.log('portoes=' + portoes.length + ' vermelhos=' + JSON.stringify(vermelhos));
console.log(saida.veredito + ' :: audito_em=' + AUDIT + ' :: registo=' + OUT + ' :: 0 DDL, 0 mint, 0 rotacao, 0 push, 0 escrita no banco');
