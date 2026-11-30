// Sonda de UM login contra o endpoint de autenticacao, com e-mail que nao existe no banco.
// Uso: node scripts/p248-sonda-de-login-sem-escrita.mjs --fixtures
//      P248_SUF=<sufixo> node scripts/p248-sonda-de-login-sem-escrita.mjs
// Porque esta peca existe: o registo SM103_MINT_VERMELHO diz que o login rebateu 401 e o p238 (corrida
// sm107h) escreveu no proprio o_que_NAO_prova que a hipotese alternativa so se separa com uma chamada nova
// ao endpoint. Uma chamada feita a mao no directorio de sessao nao deixa prova em disco, entao a
// discriminacao passa a ter peca versionada com zero escrita.
// Zero escrita, em tres camadas:
//   (1) o e-mail da sonda e da familia do produtor e tem de NAO existir antes - se existir, a sonda
//       falharia sobre conta viva, onde um login rejeitado pode mexer em estado de sessao ou bloqueio;
//   (2) a conta da familia e contada antes e depois da chamada: se o numero mexer, a sonda escreveu;
//   (3) nenhuma credencial se imprime: a chave so aparece no registo por comprimento e md5 de 12.
// Proveniencia: o molde do DIR, o diario de URL, o padrao que extrai a chave e o molde do e-mail leem-se do
// FICHEIRO do produtor. Se la nao estiverem, aborta - esta peca nao reescreve caminhos nem regexes alheias.

import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { randomBytes, createHash } from 'node:crypto';
import { sql, HOST } from './c2-lib.mjs';

const REPO = dirname(dirname(fileURLToPath(import.meta.url)));
const FONTE_MINT = join(REPO, 'scripts', 'sm103-mint-edsup-30-11.mjs');
const FIXTURES = process.argv.includes('--fixtures');
const SUF = process.env.P248_SUF;
const OUT = join(REPO, 'evidence', 'p248-sonda-de-login-sem-escrita-' + SUF + '.json');
const md5 = (s) => createHash('md5').update(s, 'utf8').digest('hex');

const CLASSES = [
  'chave_aceita_credencial_rejeitada',
  'chave_recusada',
  'limite_de_taxa',
  'resposta_nao_json',
  'login_inesperado_200',
];

function classifica(status, txt) {
  if (status === 200) return 'login_inesperado_200';
  let j = null;
  try { j = JSON.parse(txt); } catch { return 'resposta_nao_json'; }
  const corpo = [j.error_code, j.code, j.error, j.msg, j.message, j.error_description]
    .map((x) => (typeof x === 'string' ? x : '')).join(' ').toLowerCase();
  if (/api.?key|unauthorized|no_authorization|bad_jwt/.test(corpo)) return 'chave_recusada';
  if (/invalid_credentials|invalid login/.test(corpo)) return 'chave_aceita_credencial_rejeitada';
  if (/rate|too many|over_capacity|overloaded/.test(corpo)) return 'limite_de_taxa';
  return 'resposta_nao_json';
}

const falhas = [];
let portoes = 0;
const gate = (nome, dado, esperado) => {
  portoes++;
  const ok = JSON.stringify(dado) === JSON.stringify(esperado);
  if (!ok) falhas.push(nome + ' | dado=' + JSON.stringify(dado) + ' | esperado=' + JSON.stringify(esperado));
  console.log((ok ? 'VERDE   ' : 'VERMELHO ') + nome + ' = ' + JSON.stringify(dado));
  return ok;
};

if (FIXTURES) {
  const casos = [
    { nome: 'senha_errada', status: 400, txt: JSON.stringify({ code: 400, error_code: 'invalid_credentials', msg: 'Invalid login credentials' }) },
    { nome: 'apikey_ruim', status: 401, txt: JSON.stringify({ code: 401, message: 'Invalid API key' }) },
    { nome: 'taxa', status: 429, txt: JSON.stringify({ code: 429, error_code: 'over_capacity', msg: 'too many requests' }) },
    { nome: 'html_de_proxy', status: 502, txt: '<html>bad gateway</html>' },
    { nome: 'vinte_zero', status: 200, txt: JSON.stringify({ access_token: 'x' }) },
  ];
  const obtidas = casos.map((c) => classifica(c.status, c.txt));
  const histograma = CLASSES.reduce((a, k) => { a[k] = obtidas.filter((x) => x === k).length; return a; }, {});
  gate('cada_classe_declarada_tem_caso', Array.from(new Set(obtidas)).sort(), CLASSES.slice().sort());
  gate('nenhum_fixture_produz_duas_classes', Object.values(histograma), [1, 1, 1, 1, 1]);
  gate('a_classe_da_senha_e_diferente_da_classe_da_chave', classifica(400, casos[0].txt) !== classifica(401, casos[1].txt), true);
  gate('nenhuma_classe_fora_do_vocabulario', obtidas.filter((x) => !CLASSES.includes(x)), []);
  console.log('P248_FIXTURES ' + portoes + '/' + falhas.length + ' vermes=' + JSON.stringify(falhas.map((f) => f.split(' |')[0])));
  console.log('P248_HISTOGRAMA ' + JSON.stringify(histograma));
  process.exit(falhas.length ? 1 : 0);
}

if (!SUF) throw new Error('ABORTA: P248_SUF e obrigatorio - sobrescrever o registo apaga a corrida anterior');
if (existsSync(OUT)) throw new Error('ABORTA: ' + OUT + ' ja existe - re-corrida escreveria por cima duma prova');
if (!existsSync(FONTE_MINT)) throw new Error('ABORTA: o fonte do produtor nao resolve em disco: ' + FONTE_MINT);

const fonte = readFileSync(FONTE_MINT, 'utf8');
const m_dir = /const DIR = '([^']+)'/.exec(fonte);
const m_diario = /const DIARIO_DE_URL = `([^`]+)`/.exec(fonte);
const m_re = /const ANON_KEY = \(?\/(.*)\/\.exec\(shellTxt\)/.exec(fonte);
const m_email = /const EMAIL = `([A-Za-z0-9-]+)-\$\{[^}]+\}@([A-Za-z0-9.-]+)`/.exec(fonte);
const lidas = { DIR: m_dir, DIARIO_DE_URL: m_diario, padrao_da_chave: m_re, molde_do_email: m_email };
for (const nome of Object.keys(lidas)) {
  if (!lidas[nome]) throw new Error('ABORTA: ' + nome + ' nao se le no fonte do produtor - a peca nao reescreve o predicado alheio');
}
const diario = m_diario[1].replace('${DIR}', m_dir[1]);
if (!existsSync(diario)) throw new Error('ABORTA: o diario de URL lido do fonte nao resolve em disco: ' + diario);
const RE_CHAVE = new RegExp(m_re[1]);
const PREFIXO = m_email[1];
const DOMINIO = m_email[2];

const urlApp = JSON.parse(readFileSync(diario, 'utf8')).url;
if (!urlApp) throw new Error('ABORTA: o diario de publicacao nao declara url - o alvo nao pode ser lembrado');

const lit = (s) => s.replace(/'/g, "''");
const contaFamilia = async () => Number((await sql("select count(*)::text as n from auth.users where email like '" + lit(PREFIXO) + "-%'"))[0].n);
const existe = async (email) => (await sql("select count(*)::text as n from auth.users where email = '" + lit(email) + "'"))[0].n !== '0';

const antes = await contaFamilia();
const email = PREFIXO + '-' + randomBytes(4).toString('hex') + '@' + DOMINIO;
if (await existe(email)) throw new Error('ABORTA: o e-mail sorteado ja existe em auth.users - a sonda falharia sobre conta viva');

const shellTxt = await (await fetch(urlApp, { cache: 'no-store' })).text();
const ANON_KEY = (RE_CHAVE.exec(shellTxt) || [])[1];
gate('o_feixe_declara_a_chave', typeof ANON_KEY === 'string' && ANON_KEY.length > 0, true);

const sonda = { chamadas_ao_endpoint: 0, status: null, classe: null, corpo_curto: null, tokens_presentes: null, erro_de_rede: null };
if (ANON_KEY) {
  sonda.chamadas_ao_endpoint = 1;
  try {
    const r = await fetch(HOST + '/auth/v1/token?grant_type=password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'apikey': ANON_KEY },
      body: JSON.stringify({ email: email, password: randomBytes(16).toString('base64url') }),
    });
    const t = await r.text();
    sonda.status = r.status;
    sonda.classe = classifica(r.status, t);
    sonda.corpo_curto = t.slice(0, 160).replace(/[A-Za-z0-9._-]{20,}/g, '<opaco>');
    sonda.tokens_presentes = /access_token/.test(t);
  } catch (e) {
    sonda.erro_de_rede = String(e && e.message ? e.message : e).slice(0, 160);
  }
}

const depois = await contaFamilia();
const passou_a_existir = await existe(email);

const saida = {
  peca: 'scripts/p248-sonda-de-login-sem-escrita.mjs',
  modo: 'sonda viva',
  em: new Date().toISOString(),
  autorizacao: 'uma chamada ao endpoint de autenticacao, escolhida pelo dono nesta ronda; 0 DDL, 0 DML, 0 grants, 0 DELETE, 0 mint, 0 rotacao, 0 publicacao',
  fontes_lidas_do_produtor: {
    arquivo: 'scripts/sm103-mint-edsup-30-11.mjs',
    bytes: Buffer.byteLength(fonte, 'utf8'),
    md5: md5(fonte),
    diario_de_url: diario,
    padrao_da_chave: m_re[1],
    prefixo_do_email: PREFIXO,
    dominio_do_email: DOMINIO,
  },
  emissor: { bytes: Buffer.byteLength(readFileSync(join(REPO, 'scripts', 'p248-sonda-de-login-sem-escrita.mjs'), 'utf8'), 'utf8'), md5: md5(readFileSync(join(REPO, 'scripts', 'p248-sonda-de-login-sem-escrita.mjs'), 'utf8')) },
  alvo: { url_app: urlApp, host_lido_do_lib: HOST, caminho: '/auth/v1/token?grant_type=password' },
  feixe: { bytes: Buffer.byteLength(shellTxt, 'utf8'), ocorrencias_da_chave: (shellTxt.match(new RegExp(m_re[1], 'g')) || []).length },
  chave: { comprimento: ANON_KEY ? ANON_KEY.length : 0, md5_12: ANON_KEY ? md5(ANON_KEY).slice(0, 12) : null },
  sonda,
  escritas: { contas_da_familia_antes: antes, contas_da_familia_depois: depois, novas: depois - antes },
  portoes: 0,
  falhas,
  o_que_prova: 'se o endpoint de autenticacao aceita a chave que os bytes servidos declaram hoje: a classe da resposta separa chave recusada de credencial rejeitada sem criar conta, e a contagem da familia antes e depois prova que a chamada nao escreveu em auth.users.',
  o_que_NAO_prova: 'nao prova que uma conta criada pelo mint faria login: a senha do mint e gerada no mesmo processo e a resposta a uma conta inexistente pode vir com o mesmo codigo por desenho (a GoTrue nao distingue conta ausente de senha errada). Nao prova quantas linhas do grupo se fecham com o mint. Linhas de audit log do auth, se o projecto as escrever, nao sao medidas aqui.',
};

gate('houve_exactamente_uma_chamada', sonda.chamadas_ao_endpoint, 1);
gate('a_resposta_foi_classificada', CLASSES.includes(sonda.classe), true);
gate('a_contagem_da_familia_nao_mexe', depois - antes, 0);
gate('o_email_da_sonda_nao_passou_a_existir', passou_a_existir, false);
gate('nenhuma_cadeia_nasceu_da_sonda', sonda.tokens_presentes, false);
saida.portoes = portoes;
saida.falhas = falhas;
const serial = JSON.stringify(saida, null, 2);
// As tres portoes seguintes julgam o texto serializado: o veredicto delas sai pelo codigo e pelo stdout,
// nao por campo do registo, porque acrescentar campo ao registo mudaria o texto que elas inspecionam.
gate('a_chave_nao_se_escreve_no_registo', ANON_KEY ? serial.includes(ANON_KEY) : false, false);
gate('a_senha_nao_se_escreve_no_registo', /[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}/.test(serial), false);
gate('o_registo_declara_o_emissor', typeof saida.emissor.md5 === 'string' && saida.emissor.md5.length === 32, true);

saida.portoes = portoes;
saida.falhas = falhas;
writeFileSync(OUT, JSON.stringify(saida, null, 2));
console.log('P248_ESCRITO em=' + OUT + ' portoes=' + portoes + ' vermes=' + falhas.length + ' classe=' + sonda.classe + ' status=' + sonda.status);
process.exit(falhas.length ? 1 : 0);
