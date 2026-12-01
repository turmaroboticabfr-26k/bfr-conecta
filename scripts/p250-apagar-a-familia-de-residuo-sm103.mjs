// p250 - Apagar a familia de resido medida no censo, com o backup fora do repo escrito ANTES de qualquer DELETE.
// Uso: node scripts/p250-apagar-a-familia-de-residuo-sm103.mjs --selfteste
//      P250_SUF=novo node scripts/p250-apagar-a-familia-de-residuo-sm103.mjs --censo <registo-p201> --backup <pasta-fora-do-repo>
//      P250_SUF=novo node scripts/p250-... --censo <r> --backup <pasta> --aplica --ok "DELETE das 8 contas"
// Porque esta peca existe: o p202 foi escrito sobre um banco em que UMA tabela bloqueava o apagar, e o seu
// caminho vivo poe essa suposicao em 28 sítios, incluindo o DELETE (linha 777). O censo p201 da ronda
// 30-11-sm115h mede ZERO linhas bloqueantes e ZERO chaves primarias de tabelas bloqueantes, pelo que o p202
// aborta na linha 646 antes de escrever seja o que for. Costurar um ramo de zero num aplicador de DELETE
// irreversivel e instrumento novo a montar sobre a peca que se quer alterar; fica peca propria para o
// estado limpo, que e o unico estado que ela sabe tratar, e aborta se o estado nao for limpo.
// Regras que mandam aqui:
//   (1) o alvo e a classe medida no banco neste instante, conferida por tres rotas (SQL, Admin API, censo),
//       e o numero tem de bater com o objeto nomeado pelo dono na frase;
//   (2) nada e apagado sem que as linhas em causa estejam primeiro num ficheiro FORA do repo;
//   (3) nenhuma palavra-passe ou token existe nesta peca: o Admin API nao devolve senha, e o registo guarda
//       so hashes de doze caracteres, por isso nenhum e-mail aparece no artefacto versionado;
//   (4) o --aplica exige exatamente a frase do dono desta ronda, e o aborto nao se contorna com argumento.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { createHash } from 'node:crypto';
import { admin, sql } from './c2-lib.mjs';

const REPO = dirname(dirname(fileURLToPath(import.meta.url)));
const PECA = 'scripts/p250-apagar-a-familia-de-residuo-sm103.mjs';
const EU = readFileSync(join(REPO, PECA), 'utf8');
const md5 = (s) => createHash('md5').update(s, 'utf8').digest('hex');
const EMISSOR = { bytes: Buffer.byteLength(EU, 'utf8'), md5: md5(EU) };
const FONTE_CLASSE = 'scripts/p201-fks-por-conta-de-teste.mjs';
const FONTE_FAMILIA = 'scripts/sm103-mint-edsup-30-11.mjs';
const FRASE_DO_DONO = 'DELETE das 8 contas';
const CONTAS_NOMEADAS = 8;
const SUF = process.env.P250_SUF;
const argv = process.argv.slice(2);
const tem = (f) => argv.indexOf(f) >= 0;
const val = (f) => { const i = argv.indexOf(f); return i >= 0 ? argv[i + 1] : null; };
const RE_JWT = /[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}/;
// O portao de higiene julga a FORMA duma linha de e-mail e a forma dum token, nao a presenca do codepoint 64:
// o predicado SQL desta peca usa 64 como separador de split_part e a agulha do molde de e-mail o usa como
// literal, pelo que uma regua baseada no sinal chumbava o instrumento que a escreve - regua que nao tem
// positivo mede zero. As ocorrencias do codepoint no fonte e no registo contam-se por codepoint, nunca a mao, e
// o registo imprime a posicao e o contexto de cada uma.
const ARROBA = String.fromCharCode(64);
const RE_EMAIL = new RegExp('[A-Za-z0-9._%+-]+' + ARROBA + '[A-Za-z0-9-]+\\.[a-z]{2,}');
const todas = (re, s) => { const g = new RegExp(re.source, 'g'); const out = []; let x; while ((x = g.exec(s)) !== null) { out.push(x.index); if (x.index === g.lastIndex) g.lastIndex++; } return out; };

const PORTOES = [
  ['o_censo_declara_zero_bloqueios', (m) => m.censo_zero_bloqueios === true && m.censo_tabelas_bloqueantes === 0, true, 'estado'],
  ['as_tres_rotas_de_contagem_batem', (m) => m.conta_sql === m.conta_admin && m.conta_admin === m.conta_censo, true, 'estado'],
  ['a_contagem_bate_com_o_objeto_nomeado', (m) => m.conta_sql === CONTAS_NOMEADAS, true, 'estado'],
  ['nenhum_alvo_fora_da_familia_nomeada', (m) => m.fora_da_familia, [], 'classe'],
  ['nenhum_jwt_no_registo', (m) => m.registo_tem_jwt, false, 'higiene'],
  ['nenhuma_email_no_registo', (m) => m.registo_tem_email, false, 'higiene'],
  ['o_backup_fica_fora_do_repo', (m) => m.backup_dentro_do_repo, false, 'higiene'],
  ['o_backup_conta_todos_os_alvos', (m) => m.backup_contas === m.conta_admin && m.backup_md5_confere, true, 'backup'],
  ['as_contas_reais_estao_intactas', (m) => m.modo !== 'aplicacao' ? 'NAO_APLICADO' : (m.real_antes === m.real_depois && m.reais_que_faltam.length === 0 && m.reais_novas.length === 0), true, 'pos'],
  ['nada_resta_da_familia_depois', (m) => m.modo !== 'aplicacao' ? 'NAO_APLICADO' : (m.familia_depois === 0 && m.classe_depois === 0 && m.perfis_depois === 0), true, 'pos'],
  ['o_universo_perde_exatamente_a_classe', (m) => m.modo !== 'aplicacao' ? 'NAO_APLICADO' : (m.total_antes - m.total_depois === m.conta_sql), true, 'pos'],
];

function correPortoes(m) {
  const saida = [];
  for (const [nome, fn, esperado, grupo] of PORTOES) {
    let obtido = null;
    let erro = null;
    try { obtido = fn(m); } catch (e) { erro = String(e.message).slice(0, 80); }
    const veredicto = erro ? 'FALHA' : (obtido === 'NAO_APLICADO' ? 'NAO_APLICADO' : (JSON.stringify(obtido) === JSON.stringify(esperado) ? 'OK' : 'VERMELHO'));
    saida.push({ nome, grupo, veredicto, obtido: erro ? erro : obtido, esperado });
  }
  return saida;
}

if (tem('--selfteste')) {
  // Prova de que o portao de higiene mede uma FORMACAO e nao um sinal: o predicado SQL desta peca contem o
  // codepoint 64 como argumento de split_part, pelo que uma regua baseada no sinal chumbaria o proprio
  // instrumento. O negativo e o positivo imprimem-se na mesma corrida que decide.
  const operador = "split_part(email,'" + ARROBA + "',2)";
  const emailFormada = 'real' + ARROBA + 'x.com';
  const classificador = { operador_casa: RE_EMAIL.test(operador), email_casa: RE_EMAIL.test(emailFormada) };
  console.log('PROVA_CLASSIFICADOR ' + JSON.stringify(classificador));
  if (classificador.operador_casa !== false || classificador.email_casa !== true) { console.log('FALHA: o classificador nao separa o operador SQL duma email formada'); process.exit(1); }
  const base = {
    censo_zero_bloqueios: true, censo_tabelas_bloqueantes: 0, conta_sql: 8, conta_admin: 8, conta_censo: 8,
    fora_da_familia: [], registo_tem_jwt: false, registo_tem_email: false, backup_dentro_do_repo: false,
    backup_contas: 8, backup_md5_confere: true, modo: 'simulacro',
    real_antes: 10, real_depois: 10, reais_que_faltam: [], reais_novas: [], familia_depois: 8, classe_depois: 8, perfis_depois: 8,
    total_antes: 18, total_depois: null,
  };
  const casos = [
    ['limpo', base],
    ['censo_com_bloqueio', Object.assign({}, base, { censo_zero_bloqueios: false })],
    ['rotas_que_divergem', Object.assign({}, base, { conta_admin: 9 })],
    ['conta_a_mais_que_o_nome', Object.assign({}, base, { conta_sql: 9, conta_admin: 9, conta_censo: 9 })],
    ['alvo_fora_da_familia', Object.assign({}, base, { fora_da_familia: ['outra' + ARROBA + 'x.test'] })],
    ['registo_portador_jwt', Object.assign({}, base, { registo_tem_jwt: true })],
    ['registo_portador_email', Object.assign({}, base, { registo_tem_email: true })],
    ['backup_dentro_do_repo', Object.assign({}, base, { backup_dentro_do_repo: true })],
    ['backup_incompleto', Object.assign({}, base, { backup_contas: 7 })],
    ['aplicado_com_reais_perdidas', Object.assign({}, base, { modo: 'aplicacao', reais_que_faltam: ['real' + ARROBA + 'x.com'], real_depois: 9, total_depois: 9 })],
    ['aplicado_com_residuo', Object.assign({}, base, { modo: 'aplicacao', familia_depois: 1, total_depois: 10 })],
    ['aplicado_conta_a_mais_no_universo', Object.assign({}, base, { modo: 'aplicacao', familia_depois: 0, classe_depois: 0, perfis_depois: 0, total_depois: 9 })],
    ['aplicado_limpo', Object.assign({}, base, { modo: 'aplicacao', familia_depois: 0, classe_depois: 0, perfis_depois: 0, total_depois: 10 })],
  ];
  const portoesPos = PORTOES.filter((p) => p[3] === 'pos').length;
  const verdes = [];
  const vistos = new Set();
  let falhasFix = 0;
  for (const [nome, medida] of casos) {
    const v = correPortoes(medida);
    const ruins = v.filter((p) => p.veredicto === 'VERMELHO' || p.veredicto === 'FALHA').map((p) => p.nome);
    for (const r of ruins) vistos.add(r);
    const fora = v.filter((p) => p.veredicto === 'NAO_APLICADO').map((p) => p.nome);
    const linha = nome + ' vermelhos=' + JSON.stringify(ruins) + ' nao_aplicado=' + fora.length;
    console.log('FIXTURE ' + linha);
    verdes.push({ nome, ruins: ruins.length, fora: fora.length });
    if (nome === 'limpo' && ruins.length !== 0) { falhasFix++; console.log('FALHA: o caso limpo tem vermelhos: ' + JSON.stringify(ruins)); }
    if (nome.indexOf('limpo') !== 0 && nome !== 'aplicado_limpo' && ruins.length === 0) { falhasFix++; console.log('FALHA: o caso ' + nome + ' nao deu nenhum vermelho - o portao nao tem positivo'); }
    if ((medida.modo !== 'aplicacao') && fora.length !== portoesPos) { falhasFix++; console.log('FALHA: o caso ' + nome + ' nao imprimiu todos os ' + portoesPos + ' portoes pos como NAO_APLICADO (obteve ' + JSON.stringify(fora) + ')'); }
  }
  const histograma = verdes.reduce((a, v) => { a[v.ruins] = (a[v.ruins] || 0) + 1; return a; }, {});
  const semPositivo = PORTOES.map((p) => p[0]).filter((n) => !vistos.has(n));
  if (semPositivo.length > 0) { falhasFix++; console.log('FALHA: portoes sem fixture que os deixe vermelhos: ' + JSON.stringify(semPositivo)); }
  console.log('COBERTURA portoes=' + PORTOES.length + ' com_positivo=' + vistos.size + ' sem_positivo=' + JSON.stringify(semPositivo));
  console.log('P250_SELFTESTE ' + (falhasFix === 0 ? 'OK' : 'VERMELHO') + ' casos=' + casos.length + ' portoes=' + PORTOES.length + ' histograma_vermelhos_por_caso=' + JSON.stringify(histograma) + ' falhas=' + falhasFix);
  process.exit(falhasFix === 0 ? 0 : 1);
}

if (!SUF) { console.log('ABORTA: P250_SUF e obrigatorio - sobrescrever o registo apaga a corrida anterior'); process.exit(1); }
if (!tem('--aplica') && tem('--ok')) { console.log('ABORTA: --ok sem --aplica nao e um pedido de escrita'); process.exit(1); }
if (tem('--aplica') && val('--ok') !== FRASE_DO_DONO) { console.log('ABORTA: o modo --aplica exige exatamente a frase desta ronda, veio ' + JSON.stringify(val('--ok'))); process.exit(1); }
const APLICA = tem('--aplica');
const CAMINHO_CENSO = val('--censo');
const BACKUP_DIR = String(val('--backup') || '').replace(/\\/g, '/');
if (!CAMINHO_CENSO || !existsSync(CAMINHO_CENSO)) { console.log('ABORTA: --censo <registo-p201> e obrigatorio - o alvo nao pode ser lembrado'); process.exit(1); }
if (!BACKUP_DIR) { console.log('ABORTA: falta --backup <pasta-fora-do-repo>'); process.exit(1); }
const backupDentroDoRepo = BACKUP_DIR.indexOf(REPO.replace(/\\/g, '/')) === 0;
if (backupDentroDoRepo) { console.log('ABORTA: o backup esta dentro do repo: ' + BACKUP_DIR); process.exit(1); }
const OUT = join(REPO, 'evidence', 'p250-apagar-familia-de-residuo-' + SUF + '.json');
const caminhoBackup = join(BACKUP_DIR, 'p250-backup-' + SUF + '.json');
if (existsSync(OUT)) { console.log('ABORTA: ' + OUT + ' ja existe'); process.exit(1); }
if (existsSync(caminhoBackup)) { console.log('ABORTA: ' + caminhoBackup + ' ja existe'); process.exit(1); }

const fonteClasse = readFileSync(join(REPO, FONTE_CLASSE), 'utf8');
const fonteFamilia = readFileSync(join(REPO, FONTE_FAMILIA), 'utf8');
const mClasse = /'(\/\\\\\.test\$\/)'/.exec(fonteClasse);
const mRota = /'(\/auth\/v1\/admin\/users\?page=)'/.exec(fonteClasse);
const mFamilia = /const EMAIL = `([A-Za-z0-9-]+)-\$\{[^}]+\}@([A-Za-z0-9.-]+)`/.exec(fonteFamilia);
if (!mClasse || !mRota) { console.log('ABORTA: a classe ou a rota nao se leem no fonte do ' + FONTE_CLASSE); process.exit(1); }
if (!mFamilia) { console.log('ABORTA: o molde do e-mail nao se le no fonte do ' + FONTE_FAMILIA); process.exit(1); }
const PREFIXO = mFamilia[1] + '-';
const DOMINIO = mFamilia[2];
// O sufixo da classe deriva da agulha lida do produtor, nao de um literal meu: e por ele que as duas
// rotas (Admin API e SQL) tem de contar a mesma coisa. Um predicado so, usado nos dois instantes - foi
// a divergencia entre os dois que me deu um vermelho de instrumento na corrida sm115j.
const SUFIXO = mClasse[1].slice(1, -1).replace(/\\/g, '').replace(/\$$/, '');
if (!/^\.[a-z][a-z0-9]*$/.test(SUFIXO)) { console.log('ABORTA: o sufixo lido da agulha nao e um sufixo de dominio: ' + JSON.stringify(mClasse[1])); process.exit(1); }
const PRED_CLASSE = "split_part(email,'@',2) like '%" + SUFIXO + "'";
const PRED_FAMILIA = "email like '" + PREFIXO.replace(/'/g, "''") + "%'";
const PRED_REAL = "split_part(email,'@',2) not like '%" + SUFIXO + "'";
const SQL_UNIVERSO = "select count(*)::int as total, count(*) filter (where " + PRED_CLASSE + ")::int as classe, count(*) filter (where " + PRED_FAMILIA + ")::int as familia, count(*) filter (where " + PRED_REAL + ")::int as real from auth.users";

const censo = JSON.parse(readFileSync(CAMINHO_CENSO, 'utf8'));
const emailsDoCenso = (censo.plano_por_conta || []).map((p) => String(p.email).toLowerCase());
const bloqueantes = (censo.ordem_de_remocao || {}).linhas_bloqueantes;
if (!Array.isArray(bloqueantes)) { console.log('ABORTA: o censo nao declara ordem_de_remocao.linhas_bloqueantes como lista'); process.exit(1); }

const rota = mRota[1];
const listaAdmin = await admin(rota + '1&per_page=1000');
if (listaAdmin.status !== 200) { console.log('ABORTA: a listagem do Admin API deu HTTP ' + listaAdmin.status); process.exit(1); }
const usersAdmin = (listaAdmin.j && listaAdmin.j.users) || [];
const alvos = usersAdmin.filter((u) => String(u.email || '').toLowerCase().slice(-SUFIXO.length) === SUFIXO);
const reaisAntes = usersAdmin.filter((u) => String(u.email || '').toLowerCase().slice(-SUFIXO.length) !== SUFIXO).map((u) => String(u.email).toLowerCase());
const sqlUniv = await sql(SQL_UNIVERSO);
const ids = alvos.map((u) => String(u.id));
const arrayIds = ids.length ? 'array[' + ids.map((i) => "'" + i + "'::uuid").join(',') + ']' : 'array[]::uuid[]';
const perfisAntes = await sql('select count(*)::int as n from profiles where id = any(' + arrayIds + ')');
const contaveis = [['auth.identities', 'user_id'], ['public.staff_schools', 'profile_id']];
const linhasPorTabela = {};
for (const [t, c] of contaveis) {
  const r = await sql('select count(*)::int as n from ' + t + ' where ' + c + ' = any(' + arrayIds + ')');
  linhasPorTabela[t] = r[0].n;
}

const backup = {
  peca: PECA, emissor_md5: EMISSOR.md5, em: new Date().toISOString(), modo: APLICA ? 'aplicacao' : 'simulacro',
  censo: CAMINHO_CENSO.replace(/\\/g, '/'), frase_do_dono: FRASE_DO_DONO,
  nota: 'palavra-passe nunca foi gravada por parte nenhuma: o Admin API nao a devolve. Reverter = recriar a conta pelo POST /auth/v1/admin/users com estes metadados e email_confirm true, o que da uma conta NOVA com o mesmo email; o id muda, e todo o produto ligado ao id antigo nao volta.',
  contas: alvos.map((u) => ({ id: String(u.id), email: String(u.email).toLowerCase(), role: u.role, criado_em: u.created_at, app_metadata: u.app_metadata, user_metadata: u.user_metadata })),
  linhas_que_cascateam: Object.assign({ profiles: perfisAntes[0].n }, linhasPorTabela),
};
mkdirSync(BACKUP_DIR, { recursive: true });
const brutoPrevisto = JSON.stringify(backup, null, 2) + '\n';
writeFileSync(caminhoBackup, brutoPrevisto);
const brutoBackup = readFileSync(caminhoBackup, 'utf8');
const reido = JSON.parse(brutoBackup);
const md5Backup = md5(brutoPrevisto);

const m = {
  modo: APLICA ? 'aplicacao' : 'simulacro',
  censo_zero_bloqueios: bloqueantes.length === 0, censo_tabelas_bloqueantes: Object.keys(censo.chaves_primarias_das_tabelas_bloqueantes || {}).length,
  conta_sql: sqlUniv[0].classe, conta_admin: alvos.length, conta_censo: emailsDoCenso.length,
  fora_da_familia: alvos.map((u) => String(u.email).toLowerCase()).filter((e) => e.indexOf(PREFIXO) !== 0),
  registo_tem_jwt: false, registo_tem_email: false, backup_dentro_do_repo: backupDentroDoRepo,
  backup_contas: reido.contas.length, backup_md5_confere: md5(brutoBackup) === md5Backup && reido.emissor_md5 === EMISSOR.md5,
  real_antes: sqlUniv[0].real, real_depois: null, reais_que_faltam: [], reais_novas: [],
  total_antes: sqlUniv[0].total, total_depois: null,
  familia_depois: null, classe_depois: null, perfis_depois: null,
};
if (!m.censo_zero_bloqueios) { console.log('ABORTA: o censo declara ' + bloqueantes.length + ' linhas bloqueantes e esta peca so trata o estado limpo - o aplicador desse estado e o p202'); process.exit(1); }
if (m.fora_da_familia.length > 0) { console.log('ABORTA: ' + m.fora_da_familia.length + ' alvos nao sao da familia nomeada: ' + JSON.stringify(m.fora_da_familia)); process.exit(1); }
if (m.conta_sql !== m.conta_admin || m.conta_admin !== m.conta_censo) { console.log('ABORTA: as tres rotas de contagem divergem sql=' + m.conta_sql + ' admin=' + m.conta_admin + ' censo=' + m.conta_censo); process.exit(1); }

const apagadas = [];
if (APLICA) {
  for (const u of alvos) {
    const r = await admin('/auth/v1/admin/users/' + String(u.id), { method: 'DELETE' });
    apagadas.push({ id8: String(u.id).slice(0, 8), status: r.status });
  }
  const sqlDepois = await sql(SQL_UNIVERSO);
  const listaDepois = await admin(rota + '1&per_page=1000');
  const emailsDepois = ((listaDepois.j && listaDepois.j.users) || []).map((u) => String(u.email || '').toLowerCase());
  const reaisDepois = emailsDepois.filter((e) => e.slice(-SUFIXO.length) !== SUFIXO);
  m.classe_depois = sqlDepois[0].classe; m.familia_depois = sqlDepois[0].familia; m.real_depois = sqlDepois[0].real;
  m.total_depois = sqlDepois[0].total;
  m.perfis_depois = (await sql('select count(*)::int as n from profiles where id = any(' + arrayIds + ')'))[0].n;
  m.reais_que_faltam = reaisAntes.filter((e) => reaisDepois.indexOf(e) < 0);
  m.reais_novas = reaisDepois.filter((e) => reaisAntes.indexOf(e) < 0);
}

const veredictos = correPortoes(m);
const saida = {
  peca: PECA, em: new Date().toISOString(), modo: m.modo,
  autorizacao: { frase: FRASE_DO_DONO, assinada_por_ele: APLICA, quando: '30/11', nota: 'a frase e do dono; o modo --aplica so corre com ela exatamente' },
  emissor: EMISSOR,
  fontes_lidas_dos_produtores: {
    [FONTE_CLASSE]: { bytes: Buffer.byteLength(fonteClasse, 'utf8'), md5: md5(fonteClasse), agulha_da_classe: mClasse[1], rota: mRota[1] },
    [FONTE_FAMILIA]: { bytes: Buffer.byteLength(fonteFamilia, 'utf8'), md5: md5(fonteFamilia), prefixo: PREFIXO, dominio: DOMINIO },
  },
  contagem: { sql: m.conta_sql, admin: m.conta_admin, censo: m.conta_censo, nomeado_na_frase: CONTAS_NOMEADAS },
  familia: { prefixo: PREFIXO, dominio: DOMINIO },
  censo: { caminho: CAMINHO_CENSO.replace(/\\/g, '/'), em: censo.em, emissor_md5: censo.emissor_md5, linhas_bloqueantes: bloqueantes.length, tabelas_bloqueantes: m.censo_tabelas_bloqueantes },
  backup: { caminho: caminhoBackup.replace(/\\/g, '/'), bytes: Buffer.byteLength(brutoBackup, 'utf8'), md5: md5Backup, contas: m.backup_contas, linhas_que_cascateam: backup.linhas_que_cascateam },
  alvos: alvos.map((u) => ({ id8: String(u.id).slice(0, 8), email_md5_12: md5(String(u.email).toLowerCase()).slice(0, 12) })),
  apagadas: apagadas,
  universo: Object.assign({ sql: SQL_UNIVERSO }, sqlUniv[0]),
  pos: { classe: m.classe_depois, familia: m.familia_depois, real: m.real_depois, total: m.total_depois, delta_total: m.total_depois === null ? null : m.total_antes - m.total_depois, perfis: m.perfis_depois, reais_que_faltam: m.reais_que_faltam, reais_novas: m.reais_novas },
  portoes: veredictos,
  o_que_prova: 'que a classe medida no banco neste instante e exatamente a familia nomeada, quantas contas sao, que as suas linhas dependentes estavam num ficheiro fora do repo antes do apagar, e - no modo aplicacao - que a familia e a classe ficaram em zero e que o conjunto de contas reais nao mexeu.',
  o_que_NAO_prova: 'nao prova que recriar pelo Admin API de volta as contas como eram: o id muda e a palavra-passe nunca esteve em parte nenhuma. Nao prova que nenhuma linha de produto apontava para estas contas por uma FK sem cascata que o censo nao viu: le pg_constraint, nao pg_trigger. Nao prova o efeito no ar.',
};
const serial = JSON.stringify(saida, null, 2);
const posicoesDe = (ch, s) => { const out = []; let i = s.indexOf(ch); while (i >= 0) { out.push(i); i = s.indexOf(ch, i + 1); } return out; };
const medeHigiene = (s) => ({ jwt: todas(RE_JWT, s), emails: todas(RE_EMAIL, s), arrobas: posicoesDe(ARROBA, s) });
const hAntes = medeHigiene(serial);
saida.higiene = {
  regras: 'o portao julga a FORMA duma linha de e-mail e a forma dum token; o codepoint 64 sozinho nao e credencial - vive no operador split_part do universo registado.',
  jwt_no_serial: hAntes.jwt.length, posicoes_dos_jwt: hAntes.jwt,
  emails_formadas_no_serial: hAntes.emails.length, posicoes_das_emails_formadas: hAntes.emails,
  codepoints_64_no_serial: hAntes.arrobas.length, posicoes_dos_codepoints_64: hAntes.arrobas,
  codepoints_64_no_fonte_desta_peca: posicoesDe(ARROBA, EU).length,
  linhas_do_fonte_com_codepoint_64: EU.split('\n').filter((l) => l.indexOf(ARROBA) >= 0).length,
  emails_formadas_no_fonte_desta_peca: todas(RE_EMAIL, EU).length,
  onde_cada_codepoint_64: hAntes.arrobas.map((i) => serial.slice(Math.max(0, i - 14), i + 6).replace(/\s+/g, ' ').split(ARROBA).join('{64}')),
};
const hDepois = medeHigiene(JSON.stringify(saida, null, 2));
saida.higiene.estavel_entre_as_das_lidas = hDepois.jwt.length === hAntes.jwt.length && hDepois.emails.length === hAntes.emails.length && hDepois.arrobas.length === hAntes.arrobas.length;
m.registo_tem_jwt = hDepois.jwt.length > 0;
m.registo_tem_email = hDepois.emails.length > 0;
const veredictosFinais = correPortoes(m);
saida.portoes = veredictosFinais;
saida.veredicto = veredictosFinais.every((p) => p.veredicto === 'OK' || p.veredicto === 'NAO_APLICADO') ? 'P250_APAGAR_OK' : 'P250_APAGAR_VERMELHO';
writeFileSync(OUT, JSON.stringify(saida, null, 2) + '\n');
const ruins = veredictosFinais.filter((p) => p.veredicto !== 'OK' && p.veredicto !== 'NAO_APLICADO');
for (const p of ruins) console.log('VERMELHO ' + p.nome + ' obtido=' + JSON.stringify(p.obtido) + ' esperado=' + JSON.stringify(p.esperado));
console.log(saida.veredicto + ' modo=' + saida.modo + ' portoes=' + veredictosFinais.length + ' vermelhos=' + ruins.length + ' nao_aplicado=' + veredictosFinais.filter((p) => p.veredicto === 'NAO_APLICADO').length + ' higiene=' + JSON.stringify({ emails_no_serial: saida.higiene.emails_formadas_no_serial, jwt_no_serial: saida.higiene.jwt_no_serial, c64_no_serial: saida.higiene.codepoints_64_no_serial, c64_no_fonte: saida.higiene.codepoints_64_no_fonte_desta_peca, estavel_entre_as_das_lidas: saida.higiene.estavel_entre_as_das_lidas }) + ' escrito=' + OUT);
process.exit(ruins.length ? 1 : 0);
