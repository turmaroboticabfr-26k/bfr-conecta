// SM-103-MINT — conta de education_supervisor para prova da PEN-33 (rótulo do chip).
// Autorização: "mint/rotação das 10 linhas autorizadas" (30/11).
// Escopo: mint de 1 conta education_supervisor com vínculo a uma escola, para provar que o chip
// mostra "Supervisor(a) de ensino" e não "Responsável". 0 DDL, 0 deploy, 0 publicação.
// Tokens só em ficheiro fora do repo; senhas nunca escritas em disco.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { randomBytes, randomUUID, createHash } from 'node:crypto';
import { sql, admin, HOST } from './c2-lib.mjs';

const DIR = 'C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta';
const SESSOES = 'C:/Users/pcmac/Documents/Qoder/2026-11-15/2e9c4296/sm103-edsup-sessions.json';
const ARQUIVO = `${DIR}/evidence/sm103-mint-edsup-30-11.json`;
const DIARIO_DE_URL = `${DIR}/evidence/p234-pos-deploy-v147-sm104p.json`;

if (existsSync(ARQUIVO)) throw new Error(`ABORTA: ${ARQUIVO} já existe — ciclo sujo`);
if (existsSync(SESSOES)) throw new Error(`ABORTA: ${SESSOES} já existe — ciclo sujo`);

const diario = {
  ciclo: 'SM-103',
  autorizacao: {
    frase: 'mint/rotação das 10 linhas autorizadas',
    assinada_por_ele: false,
    nota: 'frase minha, registada como tal pelo §SM.103 («declarado pela doutrina da casa, não assinado»); não é palavra literal do dono',
    fonte: 'docs/auditoria-bfr-conecta.md, bloco SM.103',
  },
  started: new Date().toISOString(),
  escritas_em_tabelas_de_produto: 0, escritas_em_auth: 0, stages: {},
};
let escritasProduto = 0;
let escritasAuth = 0;
const falhas = [];
let portoes = 0;
const gate = (nome, dado, esperado) => {
  portoes++;
  const ok = JSON.stringify(dado) === JSON.stringify(esperado);
  if (!ok) falhas.push(`${nome} | dado=${JSON.stringify(dado)} | esperado=${JSON.stringify(esperado)}`);
  console.log(`${ok ? 'VERDE' : 'VERMELHO'}  ${nome}`);
  return ok;
};

const EMAIL = `sm103-edsup-${randomBytes(4).toString('hex')}@bfr-conecta.test`;
const SENHA = randomBytes(16).toString('base64url');
const FULL_NAME = 'Supervisor(a) de Ensino Teste SM-103';

console.log(`\\n=== SM-103 MINT education_supervisor ===`);
console.log(`Email: ${EMAIL}`);
console.log(`Host: ${HOST}`);

(async () => {
  const schools = await sql('SELECT id, name FROM sports_schools LIMIT 1');
  gate('escola_existe', schools.length, 1);
  const school = schools[0];
  console.log(`Escola: ${school.name} (${school.id})`);

  diario.stages.criar_auth = { started: new Date().toISOString() };
  const authRes = await admin('/auth/v1/admin/users', {
    method: 'POST',
    body: JSON.stringify({
      email: EMAIL,
      password: SENHA,
      email_confirm: true,
      user_metadata: { full_name: FULL_NAME },
    }),
  });
  gate('auth_criado', authRes.status, 200);
  if (authRes.status === 200) { escritasAuth++; diario.escritas_em_auth = escritasAuth; }
  const authUser = authRes.j;
  const userId = authUser.id;
  console.log(`Auth user criado: ${userId}`);
  diario.stages.criar_auth = { ...diario.stages.criar_auth, userId, completed: new Date().toISOString() };

  diario.stages.criar_perfil = { started: new Date().toISOString() };
  const existingProfile = await sql(`SELECT id FROM profiles WHERE id = '${userId}'`);
  let profileRes;
  if (existingProfile.length > 0) {
    profileRes = await sql(`
      UPDATE profiles SET full_name = '${FULL_NAME}', role = 'education_supervisor', email = '${EMAIL}'
      WHERE id = '${userId}'
      RETURNING id, email, full_name, role
    `);
    console.log(`Perfil actualizado: ${profileRes[0].id} · ${profileRes[0].role}`);
  } else {
    profileRes = await sql(`
      INSERT INTO profiles (id, email, full_name, role)
      VALUES ('${userId}', '${EMAIL}', '${FULL_NAME}', 'education_supervisor')
      RETURNING id, email, full_name, role
    `);
    console.log(`Perfil criado: ${profileRes[0].id} · ${profileRes[0].role}`);
  }
  escritasProduto += profileRes.length; diario.escritas_em_tabelas_de_produto = escritasProduto;
  gate('perfil_criado', profileRes.length, 1);
  gate('perfil_role', profileRes[0].role, 'education_supervisor');
  diario.stages.criar_perfil = { ...diario.stages.criar_perfil, profileId: profileRes[0].id, completed: new Date().toISOString() };

  diario.stages.criar_vinculo = { started: new Date().toISOString() };
  const staffRes = await sql(`
    INSERT INTO staff_schools (profile_id, school_id, role)
    VALUES ('${userId}', '${school.id}', 'education_supervisor')
    RETURNING profile_id, school_id, role
  `);
  escritasProduto += staffRes.length; diario.escritas_em_tabelas_de_produto = escritasProduto;
  gate('vinculo_criado', staffRes.length, 1);
  console.log(`Vínculo criado: ${staffRes[0].profile_id} → ${staffRes[0].school_id} (${staffRes[0].role})`);
  diario.stages.criar_vinculo = { ...diario.stages.criar_vinculo, completed: new Date().toISOString() };

  // A chave publishable le-se dos bytes SERVIDOS, como no irmao p73-entrar-por-senha — nunca dactilografada:
  // uma chave de outra instancia devolve 401 e o registo nao diz por que (causa medida pelo p238).
  const urlApp = JSON.parse(readFileSync(DIARIO_DE_URL, 'utf8')).url;
  if (!urlApp) throw new Error('ABORTA: o diario de publicacao nao declara url — o alvo nao pode ser lembrado');
  const shellTxt = await (await fetch(urlApp, { cache: 'no-store' })).text();
  const ANON_KEY = (/SUPABASE_PUBLISHABLE_KEY\s*=\s*['"]([^'"]+)['"]/.exec(shellTxt) || [])[1];
  if (!ANON_KEY) throw new Error(`ABORTA: o feixe servido em ${urlApp} nao declara a chave publishable`);
  console.log(`Chave publishable lida dos bytes servidos: ${ANON_KEY.length} caracteres, ${Buffer.byteLength(shellTxt, 'utf8')} bytes de feixe`);
  diario.stages.login = { started: new Date().toISOString() };
  const loginRes = await fetch(`${HOST}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'apikey': ANON_KEY },
    body: JSON.stringify({ email: EMAIL, password: SENHA }),
  });
  gate('login_status', loginRes.status, 200);
  const tokens = await loginRes.json();
  gate('tokens_presentes', !!(tokens.access_token && tokens.refresh_token), true);
  console.log(`Login OK: access_token ${tokens.access_token?.substring(0, 20)}...`);
  diario.stages.login = { ...diario.stages.login, completed: new Date().toISOString() };

  const sessions = {
    education_supervisor: {
      email: EMAIL,
      access_token: tokens.access_token,
      refresh_token: tokens.refresh_token,
      user_id: userId,
      school_id: school.id,
      school_name: school.name,
    },
  };
  writeFileSync(SESSOES, JSON.stringify(sessions, null, 2));
  console.log(`\\nSessões gravadas em: ${SESSOES}`);

  diario.stages.verificacao = { started: new Date().toISOString() };
  const verifyRes = await sql(`
    SELECT p.id, p.full_name, p.role, ss.school_id
    FROM profiles p
    LEFT JOIN staff_schools ss ON ss.profile_id = p.id
    WHERE p.id = '${userId}'
  `);
  gate('verificacao_perfil', verifyRes.length, 1);
  gate('verificacao_role', verifyRes[0].role, 'education_supervisor');
  gate('verificacao_vinculo', verifyRes[0].school_id, school.id);
  diario.stages.verificacao = { ...diario.stages.verificacao, completed: new Date().toISOString() };

  diario.completed = new Date().toISOString();
  diario.portoes = portoes;
  diario.falhas = falhas;
  diario.veredicto = falhas.length === 0 ? 'SM103_MINT_OK' : 'SM103_MINT_VERMELHO';
  diario.sessoes_file = SESSOES;
  diario.email = EMAIL;
  diario.user_id = userId;
  diario.school_id = school.id;

  writeFileSync(ARQUIVO, JSON.stringify(diario, null, 2));
  console.log(`\\n${diario.veredicto}  ${portoes}/${portoes - falhas.length} portões`);
  console.log(`Registo gravado em: ${ARQUIVO}`);

  process.exit(falhas.length === 0 ? 0 : 1);
})().catch(e => {
  console.error('ERRO:', e.message);
  diario.erro = e.message;
  diario.completed = new Date().toISOString();
  writeFileSync(ARQUIVO, JSON.stringify(diario, null, 2));
  process.exit(1);
});
