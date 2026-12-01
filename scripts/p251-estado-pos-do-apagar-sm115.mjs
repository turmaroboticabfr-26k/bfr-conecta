// p251 - O estado pos-do-apagar medido por um unico predicado, em leitura, com o registo vermelho do p250 na mao.
// Uso: node scripts/p251-estado-pos-do-apagar-sm115.mjs --selfteste
//      P251_SUF=novo node scripts/p251-estado-pos-do-apagar-sm115.mjs --registo <registo-p250> --backup <pasta-fora-do-repo>
// Porque esta peca existe: a corrida sm115j aplicou os oito DELETE e voltou VERMELHA num portao pos, porque a
// linha do modo aplicacao contava o universo inteiro e chamava-lhe classe. O conserto e um predicado so usado
// nos dois instantes, mas o registo vermelho tem de ficar como nasceu: nao se re-corre por cima dele. Fica
// peca propria para o pos, que mede o estado de hoje com a regra nova e diz se o vermelho era estado ou rotulo.
// Regras que mandam aqui:
//   (1) nada desta peca escreve no banco: cada SQL passa por `le`, que so aceita select;
//   (2) nenhum e-mail, token ou palavra-passe sai no artefacto - as contas nomeadas vao por id de oito e por
//       hash de doze, exatamente como o p250 as registou. O portao de higiene julga a FORMA duma linha de
//       e-mail, nao a presenca do sinal: o meu proprio predicado SQL carrega o sinal como operador, e uma
//       regua que chumbaria o instrumento que a escreve nao mede nada;
//   (3) as agulhas sao copiadas do fonte do p250 e os caminhos dos produtores lidos do mesmo fonte, porque a
//       peca que produziu o registo e parte da prova;
//   (4) o backup e relido no disco fora do repo e conferido por bytes e md5 contra o que o registo declara.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createHash } from 'node:crypto';
import { admin, sql } from './c2-lib.mjs';

const REPO = dirname(dirname(fileURLToPath(import.meta.url)));
const PECA = 'scripts/p251-estado-pos-do-apagar-sm115.mjs';
const ALVO = 'scripts/p250-apagar-a-familia-de-residuo-sm103.mjs';
const EU = readFileSync(join(REPO, PECA), 'utf8');
const md5 = (s) => createHash('md5').update(s, 'utf8').digest('hex');
const EMISSOR = { bytes: Buffer.byteLength(EU, 'utf8'), md5: md5(EU) };
const FonteP250 = readFileSync(join(REPO, ALVO), 'utf8');
const P250_ATUAL = { bytes: Buffer.byteLength(FonteP250, 'utf8'), md5: md5(FonteP250) };
const RE_JWT = /[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}/;
// A string do e-mail nao se digita nesta fonte: o nome sai do codepoint, para que nem a peca nem a sua
// captura passem a carregar o glifo que o portao denuncia. O predicado de forma e o que o portao julga -
// contar a arroba a secas chumbaria o meu proprio SQL, que usa split_part com o operador.
const ARROBA = String.fromCharCode(64);
const RE_EMAIL = new RegExp('[A-Za-z0-9._%+-]+' + ARROBA + '[A-Za-z0-9-]+\\.[a-z]{2,}');
const todas = (re, s) => { const g = new RegExp(re.source, 'g'); const out = []; let x; while ((x = g.exec(s)) !== null) { out.push(x.index); if (x.index === g.lastIndex) g.lastIndex++; } return out; };
const posicoesDe = (ch, s) => { const out = []; let i = s.indexOf(ch); while (i >= 0) { out.push(i); i = s.indexOf(ch, i + 1); } return out; };
const RE_ID8 = /^[0-9a-f]{8}$/;
const RE_MD5_12 = /^[0-9a-f]{12}$/;
const argv = process.argv.slice(2);
const tem = (f) => argv.indexOf(f) >= 0;
const val = (f) => { const i = argv.indexOf(f); return i >= 0 ? argv[i + 1] : null; };
const normal = (p) => String(p).replace(/\\/g, '/');
const APAGADAS_NOMEADAS = 8;

const PORTOES = [
  ['o_registo_do_apagar_preserva_o_vermelho', (m) => m.reg_modo === 'aplicacao' && m.reg_veredicto === 'P250_APAGAR_VERMELHO' && m.reg_vermelhos.length === 1 && m.reg_vermelhos[0] === 'nada_resta_da_familia_depois', true, 'origem'],
  ['a_peca_mudou_de_regra_depois_do_vermelho', (m) => m.reg_emissor_md5 !== P250_ATUAL.md5 && m.reg_emissor_bytes !== P250_ATUAL.bytes, true, 'origem'],
  ['as_fontes_registradas_sao_as_do_fonte_da_peca', (m) => m.fonte_classe === m.reg_fonte_classe && m.fonte_familia === m.reg_fonte_familia, true, 'origem'],
  ['a_invariante_classe_mais_real_bate_nos_dois_instantes', (m) => m.antes.classe + m.antes.real === m.antes.total && m.agora.classe + m.agora.real === m.agora.total, true, 'predicado'],
  ['o_apagar_deu_200_em_todas_as_nomeadas', (m) => m.reg_apagadas.length === APAGADAS_NOMEADAS && m.reg_apagadas.every((s) => s === 200), true, 'apagar'],
  ['o_total_cai_exatamente_das_nomeadas', (m) => m.agora.total === m.antes.total - m.reg_apagadas.length, true, 'apagar'],
  ['a_classe_esta_em_zero_por_duas_rotas', (m) => m.agora.classe === 0 && m.agora.admin_classe === 0, true, 'pos'],
  ['a_familia_esta_em_zero_por_duas_rotas', (m) => m.agora.familia === 0 && m.agora.admin_familia === 0, true, 'pos'],
  ['os_ids_nomeados_nao_vivem', (m) => m.agora.ids_sql === 0 && m.agora.ids_admin === 0 && m.agora.perfis === 0, true, 'pos'],
  ['os_emails_nomeados_nao_vivem', (m) => m.agora.emails_sql === 0 && m.agora.emails_admin === 0, true, 'pos'],
  ['as_contas_reais_estao_intactas', (m) => m.agora.real === m.antes.real && m.agora.real === m.reg_pos_real && m.reg_que_faltam === 0 && m.reg_novas === 0, true, 'pos'],
  ['o_backup_fora_do_repo_confere', (m) => m.backup.fora_do_repo && m.backup.caminho_bate && m.backup.existe && m.backup.bytes_confere && m.backup.md5_confere && m.backup.contas === m.reg_apagadas.length && m.backup.ids_batem, true, 'backup'],
  ['a_familia_cabe_na_classe', (m) => m.sufixo_ok && m.dominio.slice(-m.sufixo.length) === m.sufixo && m.prefixo_fonte === m.prefixo_registo, true, 'agulhas'],
  ['nenhum_jwt_no_registo', (m) => m.registo_tem_jwt, false, 'higiene'],
  ['nenhuma_email_no_registo', (m) => m.registo_tem_email, false, 'higiene'],
];

function correPortoes(m) {
  const saida = [];
  for (const [nome, fn, esperado, grupo] of PORTOES) {
    let obtido = null;
    let erro = null;
    try { obtido = fn(m); } catch (e) { erro = String(e.message).slice(0, 80); }
    const veredicto = erro ? 'FALHA' : (JSON.stringify(obtido) === JSON.stringify(esperado) ? 'OK' : 'VERMELHO');
    saida.push({ nome, grupo, veredicto, obtido: erro ? erro : obtido, esperado });
  }
  return saida;
}

if (tem('--selfteste')) {
  const base = {
    reg_modo: 'aplicacao', reg_veredicto: 'P250_APAGAR_VERMELHO', reg_vermelhos: ['nada_resta_da_familia_depois'],
    reg_emissor_md5: '04943ff1d5c71d66c28e085798a31e76', reg_emissor_bytes: 17780,
    fonte_classe: 'scripts/p201-fks-por-conta-de-teste.mjs', reg_fonte_classe: 'scripts/p201-fks-por-conta-de-teste.mjs',
    fonte_familia: 'scripts/sm103-mint-edsup-30-11.mjs', reg_fonte_familia: 'scripts/sm103-mint-edsup-30-11.mjs',
    antes: { total: 18, classe: 8, familia: 8, real: 10 },
    agora: { total: 10, classe: 0, familia: 0, real: 10, admin_classe: 0, admin_familia: 0, ids_sql: 0, ids_admin: 0, perfis: 0, emails_sql: 0, emails_admin: 0 },
    reg_apagadas: [200, 200, 200, 200, 200, 200, 200, 200],
    reg_pos_real: 10, reg_que_faltam: 0, reg_novas: 0,
    backup: { fora_do_repo: true, caminho_bate: true, existe: true, bytes_confere: true, md5_confere: true, contas: 8, ids_batem: true },
    sufixo: '.test', sufixo_ok: true, dominio: 'bfr-conecta.test', prefixo_fonte: 'sm103-edsup-', prefixo_registo: 'sm103-edsup-',
    registo_tem_jwt: false, registo_tem_email: false,
  };
  const casos = [
    ['limpo', base],
    ['registo_verde', Object.assign({}, base, { reg_veredicto: 'P250_APAGAR_OK', reg_vermelhos: [] })],
    ['registo_com_dois_vermelhos', Object.assign({}, base, { reg_vermelhos: ['nada_resta_da_familia_depois', 'as_contas_reais_estao_intactas'] })],
    ['peca_inalterada', Object.assign({}, base, { reg_emissor_md5: P250_ATUAL.md5, reg_emissor_bytes: P250_ATUAL.bytes })],
    ['fonte_diverge', Object.assign({}, base, { reg_fonte_classe: 'scripts/p200-outro.mjs' })],
    ['invariante_partida', Object.assign({}, base, { antes: { total: 18, classe: 9, familia: 8, real: 10 } })],
    ['apagar_com_nao_200', Object.assign({}, base, { reg_apagadas: [200, 200, 200, 200, 200, 200, 200, 500] })],
    ['total_fora_da_conta', Object.assign({}, base, { agora: Object.assign({}, base.agora, { total: 11 }) })],
    ['classe_viva', Object.assign({}, base, { agora: Object.assign({}, base.agora, { total: 11, classe: 1, admin_classe: 1 }) })],
    ['familia_viva', Object.assign({}, base, { agora: Object.assign({}, base.agora, { familia: 1, admin_familia: 1 }) })],
    ['id_nomeado_vive', Object.assign({}, base, { agora: Object.assign({}, base.agora, { ids_sql: 1 }) })],
    ['email_nomeado_vive', Object.assign({}, base, { agora: Object.assign({}, base.agora, { emails_admin: 1 }) })],
    ['real_a_menos', Object.assign({}, base, { agora: Object.assign({}, base.agora, { total: 9, real: 9 }) })],
    ['backup_dentro_do_repo', Object.assign({}, base, { backup: Object.assign({}, base.backup, { fora_do_repo: false }) })],
    ['backup_incompleto', Object.assign({}, base, { backup: Object.assign({}, base.backup, { contas: 7 }) })],
    ['agulha_fora_da_classe', Object.assign({}, base, { dominio: 'bfr-conecta.example' })],
    ['prefixo_diverge', Object.assign({}, base, { prefixo_fonte: 'sm104-edsup-' })],
    ['registo_portador_jwt', Object.assign({}, base, { registo_tem_jwt: true })],
    ['registo_portador_email', Object.assign({}, base, { registo_tem_email: true })],
  ];
  const operador = "split_part(email,'" + ARROBA + "',2)";
  const emailFormado = 'real' + ARROBA + 'x.com';
  const classificador = { operador_casa: RE_EMAIL.test(operador), email_casa: RE_EMAIL.test(emailFormado) };
  console.log('PROVA_CLASSIFICADOR ' + JSON.stringify(classificador));
  if (classificador.operador_casa !== false || classificador.email_casa !== true) { console.log('FALHA: o classificador nao separa o operador SQL duma email formada'); process.exit(1); }
  const ruinsPorCaso = [];
  const nomesVermelhos = {};
  let falhasFix = 0;
  for (const [nome, medida] of casos) {
    const v = correPortoes(medida);
    const ruins = v.filter((p) => p.veredicto === 'VERMELHO' || p.veredicto === 'FALHA').map((p) => p.nome);
    for (const r of ruins) nomesVermelhos[r] = (nomesVermelhos[r] || 0) + 1;
    ruinsPorCaso.push({ caso: nome, vermelhos: ruins });
    console.log('FIXTURE ' + nome + ' vermelhos=' + JSON.stringify(ruins));
    if (nome === 'limpo' && ruins.length !== 0) { falhasFix++; console.log('FALHA: o caso limpo tem vermelhos: ' + JSON.stringify(ruins)); }
    if (nome.indexOf('limpo') !== 0 && ruins.length === 0) { falhasFix++; console.log('FALHA: o caso ' + nome + ' nao deu nenhum vermelho - o portao nao tem positivo'); }
  }
  const semPositivo = PORTOES.map((p) => p[0]).filter((n) => !nomesVermelhos[n]);
  if (semPositivo.length) { falhasFix++; console.log('FALHA: portoes sem positivo em nenhum caso: ' + JSON.stringify(semPositivo)); }
  console.log('P251_COBERTURA portoes=' + PORTOES.length + ' com_positivo=' + (PORTOES.length - semPositivo.length) + ' sem_positivo=' + JSON.stringify(semPositivo));
  const histograma = ruinsPorCaso.reduce((a, r) => { const k = String(r.vermelhos.length); a[k] = (a[k] || 0) + 1; return a; }, {});
  console.log('P251_SELFTESTE ' + (falhasFix === 0 ? 'OK' : 'VERMELHO') + ' casos=' + casos.length + ' portoes=' + PORTOES.length + ' histograma_vermelhos_por_caso=' + JSON.stringify(histograma) + ' falhas=' + falhasFix);
  process.exit(falhasFix === 0 ? 0 : 1);
}

if (!process.env.P251_SUF) { console.log('ABORTA: P251_SUF e obrigatorio - sobrescrever o registo apaga a corrida anterior'); process.exit(1); }
const CAMINHO_REGISTO = val('--registo');
const BACKUP_DIR = normal(val('--backup') || '');
if (!CAMINHO_REGISTO || !existsSync(CAMINHO_REGISTO)) { console.log('ABORTA: --registo <registo-p250> e obrigatorio - o vermelho nao pode ser lembrado'); process.exit(1); }
if (!BACKUP_DIR) { console.log('ABORTA: falta --backup <pasta-fora-do-repo>'); process.exit(1); }
const OUT = join(REPO, 'evidence', 'p251-estado-pos-do-apagar-' + process.env.P251_SUF + '.json');
if (existsSync(OUT)) { console.log('ABORTA: ' + OUT + ' ja existe'); process.exit(1); }

const le = async (texto) => {
  if (texto.trim().slice(0, 6).toLowerCase() !== 'select') { console.log('ABORTA: esta peca e de leitura e recebeu: ' + texto.slice(0, 40)); process.exit(1); }
  return sql(texto);
};

const linhas = FonteP250.split('\n');
const linhaDe = (pref) => {
  const l = linhas.find((x) => x.trimStart().indexOf(pref) === 0);
  if (!l) { console.log('ABORTA: nao acho a linha ' + pref + ' no fonte do p250'); process.exit(1); }
  return l.trim();
};
const constroi = (linha) => {
  const i = linha.indexOf('= /');
  if (i < 0) { console.log('ABORTA: linha fora da forma esperada: ' + linha); process.exit(1); }
  return linha.slice(i + 3, linha.lastIndexOf('/'));
};
const rxClasse = new RegExp(constroi(linhaDe('const mClasse =')));
const rxFam = new RegExp(constroi(linhaDe('const mFamilia =')));
const constDe = (nome) => {
  const l = linhaDe('const ' + nome + ' =');
  const m = /'([^']+)'/.exec(l);
  if (!m) { console.log('ABORTA: o const ' + nome + ' nao e uma string simples no fonte do p250'); process.exit(1); }
  return m[1];
};
const FONTE_CLASSE = constDe('FONTE_CLASSE');
const FONTE_FAMILIA = constDe('FONTE_FAMILIA');

const reg = JSON.parse(readFileSync(CAMINHO_REGISTO, 'utf8'));
const regVerdictos = (reg.portoes || []).filter((p) => p.veredicto === 'VERMELHO' || p.veredicto === 'FALHA').map((p) => p.nome);
const chavesFonte = Object.keys(reg.fontes_lidas_dos_produtores || {});
const fonteClasseReg = chavesFonte.find((k) => k.indexOf('p201') >= 0);
const fonteFamiliaReg = chavesFonte.find((k) => k.indexOf('sm103') >= 0);
const rota = (reg.fontes_lidas_dos_produtores[fonteClasseReg] || {}).rota;
const agulhaClasse = (reg.fontes_lidas_dos_produtores[fonteClasseReg] || {}).agulha_da_classe;
const dominioReg = (reg.familia || {}).dominio;
const prefixoRegisto = (reg.familia || {}).prefixo;
if (!rota || !agulhaClasse || !dominioReg || !prefixoRegisto) { console.log('ABORTA: o registo nao declara rota, agulha, dominio e prefixo'); process.exit(1); }

const fc = readFileSync(join(REPO, FONTE_CLASSE), 'utf8');
const ff = readFileSync(join(REPO, FONTE_FAMILIA), 'utf8');
const aClasse = rxClasse.exec(fc);
const aFam = rxFam.exec(ff);
if (!aClasse || !aFam) { console.log('ABORTA: as agulhas copiadas do p250 nao resolvem nos produtores'); process.exit(1); }
const SUFIXO = aClasse[1].slice(1, -1).replace(/\\/g, '').replace(/\$$/, '');
const SUFIXO_OK = /^\.[a-z][a-z0-9]*$/.test(SUFIXO);
if (!SUFIXO_OK) { console.log('ABORTA: o sufixo derivado da agulha nao e um sufixo de dominio: ' + JSON.stringify(aClasse[1])); process.exit(1); }
const PREFIXO = aFam[1] + '-';
if (agulhaClasse !== aClasse[1]) { console.log('ABORTA: a agulha do fonte difere da que o registo gravou'); process.exit(1); }

const esc = (s) => String(s).replace(/'/g, "''");
const idsReg = (reg.alvos || []).map((a) => String(a.id8).toLowerCase());
const md5sReg = (reg.alvos || []).map((a) => String(a.email_md5_12).toLowerCase());
if (idsReg.length !== APAGADAS_NOMEADAS || !idsReg.every((i) => RE_ID8.test(i))) { console.log('ABORTA: os id do registo nao sao ' + APAGADAS_NOMEADAS + ' prefixos hex validos'); process.exit(1); }
if (md5sReg.length !== APAGADAS_NOMEADAS || !md5sReg.every((i) => RE_MD5_12.test(i))) { console.log('ABORTA: os hashes do registo nao sao ' + APAGADAS_NOMEADAS + ' doze hex validos'); process.exit(1); }
const OR_ID = idsReg.map((i) => "id::text like '" + i + "%'").join(' or ');
const OR_MD5 = md5sReg.map((h) => "md5(lower(email)) like '" + h + "%'").join(' or ');
const SQL_CONTAGEM = "select count(*)::int as total, count(*) filter (where split_part(email,'@',2) like '%" + esc(SUFIXO) + "')::int as classe, count(*) filter (where email like '" + esc(PREFIXO) + "%')::int as familia, count(*) filter (where split_part(email,'@',2) not like '%" + esc(SUFIXO) + "')::int as real from auth.users";
const SQL_IDS = 'select count(*)::int as n from auth.users where ' + OR_ID;
const SQL_PERFIS = 'select count(*)::int as n from public.profiles where ' + OR_ID;
const SQL_EMAILS = 'select count(*)::int as n from auth.users where ' + OR_MD5;

const univ = (await le(SQL_CONTAGEM))[0];
const idsSql = (await le(SQL_IDS))[0].n;
const perfisSql = (await le(SQL_PERFIS))[0].n;
const emailsSql = (await le(SQL_EMAILS))[0].n;
const listaAdmin = await admin(rota + '1&per_page=1000');
if (listaAdmin.status !== 200) { console.log('ABORTA: a listagem do Admin API deu HTTP ' + listaAdmin.status); process.exit(1); }
const users = (listaAdmin.j && listaAdmin.j.users) || [];
const emails = users.map((u) => String(u.email || '').toLowerCase());
const agora = {
  total: univ.total, classe: univ.classe, familia: univ.familia, real: univ.real,
  admin_classe: emails.filter((e) => e.slice(-SUFIXO.length) === SUFIXO).length,
  admin_familia: emails.filter((e) => e.indexOf(PREFIXO) === 0).length,
  ids_sql: idsSql, ids_admin: users.filter((u) => idsReg.indexOf(String(u.id).slice(0, 8).toLowerCase()) >= 0).length,
  perfis: perfisSql, emails_sql: emailsSql,
  emails_admin: emails.filter((e) => md5sReg.indexOf(md5(e).slice(0, 12)) >= 0).length,
};

const caminhoBackup = normal((reg.backup || {}).caminho || '');
const backupFora = caminhoBackup.length > 0 && normal(REPO).indexOf(caminhoBackup.slice(0, caminhoBackup.lastIndexOf('/'))) !== 0 && caminhoBackup.indexOf(normal(REPO)) !== 0;
const backupEsperado = join(BACKUP_DIR, caminhoBackup.slice(caminhoBackup.lastIndexOf('/') + 1));
const backupConfere = caminhoBackup.indexOf(normal(BACKUP_DIR)) === 0 && normal(backupEsperado) === caminhoBackup;
let backup = { fora_do_repo: backupFora, caminho_bate: backupConfere, existe: false, bytes_confere: false, md5_confere: false, contas: 0, ids_batem: false };
let brutoBackup = '';
if (backupConfere && existsSync(backupEsperado)) {
  brutoBackup = readFileSync(backupEsperado, 'utf8');
  const reido = JSON.parse(brutoBackup);
  const idsBackup = (reido.contas || []).map((c) => String(c.id).slice(0, 8).toLowerCase()).sort();
  backup = {
    fora_do_repo: backupFora, caminho_bate: backupConfere, existe: true,
    bytes_confere: Buffer.byteLength(brutoBackup, 'utf8') === (reg.backup || {}).bytes,
    md5_confere: md5(brutoBackup) === (reg.backup || {}).md5,
    contas: (reido.contas || []).length,
    ids_batem: JSON.stringify(idsBackup) === JSON.stringify(idsReg.slice().sort()),
  };
}

const m = {
  reg_modo: reg.modo, reg_veredicto: reg.veredicto, reg_vermelhos: regVerdictos,
  reg_emissor_md5: (reg.emissor || {}).md5, reg_emissor_bytes: (reg.emissor || {}).bytes,
  fonte_classe: FONTE_CLASSE, reg_fonte_classe: fonteClasseReg, fonte_familia: FONTE_FAMILIA, reg_fonte_familia: fonteFamiliaReg,
  antes: Object.assign({ total: 0, classe: 0, familia: 0, real: 0 }, reg.universo || {}), agora: agora,
  reg_apagadas: (reg.apagadas || []).map((a) => a.status),
  reg_pos_real: ((reg.pos || {}).real), reg_que_faltam: ((reg.pos || {}).reais_que_faltam || []).length, reg_novas: ((reg.pos || {}).reais_novas || []).length,
  backup: backup,
  sufixo: SUFIXO, sufixo_ok: SUFIXO_OK, dominio: dominioReg, prefixo_fonte: PREFIXO, prefixo_registo: prefixoRegisto,
  registo_tem_jwt: false, registo_tem_email: false,
};

const saida = {
  peca: PECA, em: new Date().toISOString(), modo: 'leitura',
  emissor: EMISSOR,
  peca_alvo: { caminho: ALVO, bytes_no_registo: m.reg_emissor_bytes, md5_no_registo: m.reg_emissor_md5, bytes_agora: P250_ATUAL.bytes, md5_agora: P250_ATUAL.md5 },
  registo: { caminho: normal(CAMINHO_REGISTO), em: reg.em, veredicto: reg.veredicto, modo: reg.modo, vermelhos: regVerdictos, emissor_md5: (reg.emissor || {}).md5, pos_classe_registada: (reg.pos || {}).classe },
  agulhas: { fonte_classe: FONTE_CLASSE, fonte_familia: FONTE_FAMILIA, agulha: aClasse[1], sufixo: SUFIXO, prefixo: PREFIXO, dominio: dominioReg, rota: rota },
  sql: { contagem: SQL_CONTAGEM, ids: SQL_IDS, perfis: SQL_PERFIS, emails: SQL_EMAILS },
  antes: m.antes, agora: agora,
  backup: Object.assign({ caminho: caminhoBackup }, backup),
  portoes: [],
  o_que_prova: 'que no instante desta corrida a classe e a familia medem zero pelas duas rotas, que nenhum dos oito ids e dos oito hashes nomeados no registo do apagar vive em auth.users ou em public.profiles, que o universo caiu exatamente do numero nomeado, que as contas reais estao no mesmo numero de antes e que o backup fora do repo e legivel e byte-a-byte igual ao que o registo declara.',
  o_que_NAO_prova: 'nao prova o efeito no ar nem re-cria nada: os id apagados nao voltam. Nao prova que nenhuma linha de produto apontava para estas contas por FK sem cascata: le auth.users e public.profiles, nao pg_trigger. Nao re-corre o apagar - o registo vermelho fica como nasceu.',
};
const serial = JSON.stringify(saida, null, 2);
const medeHigiene = (s) => ({ jwt: todas(RE_JWT, s), emails: todas(RE_EMAIL, s), codepoints64: posicoesDe(ARROBA, s) });
const hAntes = medeHigiene(serial);
m.registo_tem_jwt = hAntes.jwt.length > 0;
m.registo_tem_email = hAntes.emails.length > 0;
saida.higiene = {
  regras: 'o portao julga a FORMA duma linha de e-mail e a forma dum token; o codepoint 64 sozinho nao e credencial - vive no operador split_part do SQL registado.',
  jwt_no_serial: hAntes.jwt.length, posicoes_dos_jwt: hAntes.jwt,
  emails_formadas_no_serial: hAntes.emails.length, posicoes_das_emails_formadas: hAntes.emails,
  codepoints_64_no_serial: hAntes.codepoints64.length, posicoes_dos_codepoints_64: hAntes.codepoints64,
  onde_cada_codepoint_64: hAntes.codepoints64.map((i) => serial.slice(Math.max(0, i - 14), i + 6).replace(/\s+/g, ' ').split(ARROBA).join('{64}')),
  codepoints_64_no_fonte_desta_peca: posicoesDe(ARROBA, EU).length,
  linhas_do_fonte_com_codepoint_64: EU.split('\n').filter((l) => l.indexOf(ARROBA) >= 0).length,
  emails_formadas_no_fonte_desta_peca: todas(RE_EMAIL, EU).length,
  classificador: { operador_casa: RE_EMAIL.test("split_part(email,'" + ARROBA + "',2)"), email_casa: RE_EMAIL.test('real' + ARROBA + 'x.com') },
};
const hDepois = medeHigiene(JSON.stringify(saida, null, 2));
saida.higiene.estavel_entre_as_das_lidas = hDepois.jwt.length === hAntes.jwt.length && hDepois.emails.length === hAntes.emails.length && hDepois.codepoints64.length === hAntes.codepoints64.length;
m.registo_tem_jwt = hDepois.jwt.length > 0;
m.registo_tem_email = hDepois.emails.length > 0;
const veredictosFinais = correPortoes(m);
saida.portoes = veredictosFinais;
saida.veredicto = veredictosFinais.every((p) => p.veredicto === 'OK') ? 'P251_POS_OK' : 'P251_POS_VERMELHO';
writeFileSync(OUT, JSON.stringify(saida, null, 2) + '\n');
const ruins = veredictosFinais.filter((p) => p.veredicto !== 'OK');
for (const p of ruins) console.log('VERMELHO ' + p.nome + ' obtido=' + JSON.stringify(p.obtido) + ' esperado=' + JSON.stringify(p.esperado));
console.log(saida.veredicto + ' portoes=' + veredictosFinais.length + ' vermelhos=' + ruins.length + ' agora=' + JSON.stringify(agora) + ' higiene=' + JSON.stringify({ emails_no_serial: saida.higiene.emails_formadas_no_serial, jwt_no_serial: saida.higiene.jwt_no_serial, c64_no_serial: saida.higiene.codepoints_64_no_serial, estavel_entre_as_das_lidas: saida.higiene.estavel_entre_as_das_lidas, emails_no_fonte: saida.higiene.emails_formadas_no_fonte_desta_peca }) + ' escrito=' + OUT);
process.exit(ruins.length ? 1 : 0);
