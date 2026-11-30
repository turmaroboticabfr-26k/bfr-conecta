// P249 — diario de publicacao da v148 e a conferencia do ar depois do envio (30-11).
// Porque existe: o deploy foi o degrau autorizado pela resposta «Publicar a v148» a pergunta de escopo.
// Nenhum numero e dactilografado: a identidade da candidata le-se pelo chave do registo do p211, o ar
// antes e depois le-se dos dois registos do p206, o version id le-se do stdout do wrangler por padrao,
// e o veredicto do pre-voo le-se do registo do p245 com a pegada do emissor conferida contra o fonte.
// Aborta se alguma chave faltar, em vez de escolher por omissao.
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { join } from 'node:path';

const REPO = 'C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta';
const SUF = String(process.env.P249_SUF || '').trim();
if (!/^[a-z0-9]{2,12}$/.test(SUF)) throw new Error('ABORTA: P249_SUF em falta ou com forma inesperada');
const OUT = join(REPO, 'evidence/p249-diario-de-publicacao-da-v148-' + SUF + '.json');
const AUDIT = join(REPO, 'audit-publicacao-v148.json');
if (existsSync(OUT)) throw new Error('ABORTA: ' + OUT + ' existe - use outro sufixo, nunca por cima');
if (existsSync(AUDIT)) throw new Error('ABORTA: ' + AUDIT + ' existe - o diario de uma versao nao se re-escreve');

const ENTRADAS = {
  p211: 'evidence/p211-porta-da-publicacao-contra-o-ar-sm113a.json',
  p206_antes: 'evidence/p206-activos-do-ar-por-http-sm113a.json',
  p206_depois: 'evidence/p206-activos-do-ar-por-http-sm113b-VERMELHO.json',
  p245: 'evidence/p245-portoes-offline-da-v148-sm113b.json',
  stdout: 'C:/Users/pcmac/Documents/Qoder/2026-11-15/2e9c4296/deploy-v148-sm113a.txt',
};

function leJson(que, chave) {
  const caminho = join(REPO, ENTRADAS[que]);
  if (!existsSync(caminho)) throw new Error('ABORTA: falta a entrada ' + que + ' (' + ENTRADAS[que] + ')');
  const o = JSON.parse(readFileSync(caminho, 'utf8'));
  if (!(chave in o)) throw new Error('ABORTA: ' + que + ' nao tem a chave ' + chave + ' — as chaves lidas sao ' + Object.keys(o).join(','));
  return o;
}
const p211 = leJson('p211', 'disco').disco;
const antes = leJson('p206_antes', 'shell').shell;
const depois = leJson('p206_depois', 'shell').shell;
const p245 = leJson('p245', 'veredito');
if (!existsSync(ENTRADAS.stdout)) throw new Error('ABORTA: falta o stdout do wrangler em ' + ENTRADAS.stdout);
const stdoutTxt = readFileSync(ENTRADAS.stdout, 'utf8');

const mVer = /Current Version ID:\s*([0-9a-f-]{36})/.exec(stdoutTxt);
if (!mVer) throw new Error('ABORTA: o stdout nao traz um version id com forma de uuid — o identificador nao pode ser lembrado');
const versionId = mVer[1];
const mUrl = /https:\/\/[a-z0-9.-]+\.workers\.dev/.exec(stdoutTxt);
if (!mUrl) throw new Error('ABORTA: o stdout nao declara a url para onde se enviou');

const fonteP245 = readFileSync(join(REPO, 'scripts/p245-portoes-offline-da-v148.mjs'), 'utf8');
const pegDaPeca = createHash('md5').update(fonteP245, 'utf8').digest('hex');

const vermelhos = [];
const portoes = [];
const gate = (nome, obtido, esperado) => {
  const ok = JSON.stringify(obtido) === JSON.stringify(esperado);
  portoes.push(nome);
  if (!ok) vermelhos.push(nome + ' | obtido=' + JSON.stringify(obtido) + ' | esperado=' + JSON.stringify(esperado));
  return ok;
};

gate('c1_a_shell_servida_bate_com_a_candidata_medida_no_disco',
  [depois.md5, depois.bytes], [p211.index_html_md5, p211.index_html_bytes]);
gate('c2_o_ar_mudou_em_relacao_ao_instante_antes_do_envio', depois.md5 !== antes.md5, true);
gate('c3_o_identificador_da_versao_tem_forma_de_uuid', /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(versionId), true);
gate('c4_a_url_do_envio_e_a_url_medida_no_ar', mUrl[0], p206url());
function p206url() {
  const o = JSON.parse(readFileSync(join(REPO, ENTRADAS.p206_depois), 'utf8'));
  if (!o.url) throw new Error('ABORTA: o registo do p206 depois nao declara url');
  return o.url;
}
gate('c5_o_pre_voo_deu_verde_cheio', p245.veredito, 'P245_VERDE');
gate('c6_a_pegada_do_emissor_do_pre_voo_bate_com_o_fonte_em_disco', p245.emissor_md5, pegDaPeca);
gate('c7_o_status_do_ar_e_200', depois.status, 200);

const mWorker = /Uploaded\s+(\S+)/.exec(stdoutTxt);
if (!mWorker) throw new Error('ABORTA: o stdout nao nomeia o worker que subiu');
const git = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: REPO, encoding: 'utf8' }).trim();
const sb = execFileSync('git', ['status', '--short', '--branch'], { cwd: REPO, encoding: 'utf8' }).split('\n')[0];
const p206Depois = JSON.parse(readFileSync(join(REPO, ENTRADAS.p206_depois), 'utf8'));

const diario = {
  version: 'v148',
  data: new Date().toISOString(),
  ok_literal: 'Publicar a v148',
  nota_do_ok: 'resposta a pergunta de escopo de 30/11, em que cada porta ia com o seu custo',
  escopo_do_ok: 'so o deploy: 0 DDL, 0 mint, 0 rotacao, 0 DELETE, 0 push',
  peca_que_escreve_este_diario: 'scripts/p249-diario-de-publicacao-da-v148.mjs',
  sufixo: SUF,
  origem_dos_numeros: {
    candidata: ENTRADAS.p211 + ' → disco.index_html_md5/index_html_bytes',
    ar_antes: ENTRADAS.p206_antes + ' → shell',
    ar_depois: ENTRADAS.p206_depois + ' → shell',
    pre_voo: ENTRADAS.p245 + ' → veredito e emissor_md5',
    identificador: ENTRADAS.stdout + ' → regex do Current Version ID',
  },
  bundle: (() => {
    const dir = join(REPO, 'worker-deploy-v148-produto-uniesco');
    const worker = readFileSync(join(dir, 'worker.mjs'));
    const contados = readdirSync(dir).length;
    if (!contados) throw new Error('ABORTA: a directoria do bundle esta vazia — nao se publica um nome sem conteudo');
    return { directoria: 'worker-deploy-v148-produto-uniesco', workerMd5: createHash('md5').update(worker).digest('hex'), ficheiros_na_directoria: contados };
  })(),
  deploy: {
    worker: mWorker[1],
    version_id: versionId,
    url: p206url(),
    upload_kib: (/Total Upload:\s*([\d.]+)/.exec(stdoutTxt) || [])[1] || null,
  },
  publicado: true,
  antes_do_envio: { shell_md5: antes.md5, shell_bytes: antes.bytes, versao_no_ar: JSON.parse(readFileSync(join(REPO, ENTRADAS.p206_antes), 'utf8')).versao_no_ar },
  candidata_no_disco: { directoria: p211.directoria_maxima, index_html_md5: p211.index_html_md5, index_html_bytes: p211.index_html_bytes },
  conferencia_no_ar: {
    shell_md5: depois.md5,
    shell_bytes: depois.bytes,
    versao: versionId,
    og_site_name: depois.og_site_name,
    theme_color: depois.theme_color,
    manifesto: [p206Depois.manifesto_servido.name, p206Depois.manifesto_servido.short_name, p206Depois.manifesto_servido.theme_color].join(' / '),
    manifesto_md5: p206Depois.manifesto_servido.md5,
  },
  entradas: ENTRADAS,
  portao_do_pre_voo: { veredito: p245.veredito, portoes: p245.portoes, emissor_md5: p245.emissor_md5 },
  o_que_este_deploy_muda_para_um_usuario_real: 'retira do anon os agregados municipais que a PEN-37 nomeia e fecha o painel na troca de vista; os bytes servidos passaram de ' + antes.bytes + ' para ' + depois.bytes,
  o_que_este_diario_nao_autoriza: 'DDL, mint, rotacao, DELETE das contas de residuo, decisoes humanas e qualquer envio para o remoto',
  o_que_nao_prova: 'que a pagina funcione para um utilizador real: nenhum browser correu depois do deploy; o p206 mede bytes, cabecalhos e manifesto, nao interacao',
  portoes,
  vermelhos,
  estado_do_remoto_medido_agora: { head: git, status_sb_primeira_linha: sb },
};
writeFileSync(AUDIT, JSON.stringify(diario, null, 2));
const saida = { ...diario, veredito: vermelhos.length ? 'P249_VERMELHO' : 'P249_VERDE' };
writeFileSync(OUT, JSON.stringify(saida, null, 2));
console.log('portoes=' + portoes.length + ' vermelhos=' + JSON.stringify(vermelhos));
console.log(vermelhos.length ? 'P249_VERMELHO ' + vermelhos.length + '/' + portoes.length : 'P249_VERDE ' + portoes.length + '/0');
console.log('audito_em=' + AUDIT + ' registo=' + OUT);
