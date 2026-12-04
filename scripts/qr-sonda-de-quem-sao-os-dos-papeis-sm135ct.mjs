// Porta da autenticacao, volta 3: quem e hoje o Porteiro e o Monitor no servico, sem imprimir
// endereco nem token. Porque existe: a volta 2 (sm135cr) mediu SEM_PERFIL para os dois uid gravados
// em C:/Users/pcmac/.ah2-senhas-de-teste.json, enquanto a sonda sm135n do mesmo dia media
// perfis_gatekeeper=1 e perfis_monitor=1. So ha duas explicacoes possiveis e leem-se no disco do
// servico: ou o uid gravado esta velho, ou o perfil e de outra conta. Zero escrita.
import { readFileSync, existsSync } from 'node:fs';
import { sql } from 'file:///C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta/scripts/c2-lib.mjs';

const CRED = 'C:/Users/pcmac/.ah2-senhas-de-teste.json';
if (!existsSync(CRED)) throw new Error('ABORTA: falta ' + CRED);
const cred = JSON.parse(readFileSync(CRED, 'utf8'));
const alvos = ['gatekeeper', 'monitor'];
const faltam = alvos.filter((p) => !cred[p] || !cred[p].uid);
if (faltam.length) throw new Error('ABORTA: sem uid gravado para ' + faltam.join(','));
const uids = alvos.map((p) => String(cred[p].uid));

const gravadosExistem = await sql(
  'select g.uid as uid, (select count(*)::int from auth.users u where u.id::text = g.uid) as existe_em_auth_users' +
    ' from (values ' + uids.map((u) => "('" + u + "')").join(',') + ') as g(uid);'
);
const papeis = await sql(
  'select p.id::text as uid, p.role, p.created_at::text as criado,' +
    " (u.id is not null) as conta_existe, (length(u.encrypted_password) > 0) as tem_senha_hash," +
    ' u.deleted_at::text as conta_apagada_em,' +
    ' (select count(*)::int from auth.sessions s where s.user_id::text = p.id::text) as sessoes,' +
    ' (select count(*)::int from auth.refresh_tokens t where t.user_id = p.id::text) as refresh_tokens,' +
    ' u.last_sign_in_at::text as ultimo_login' +
    " from public.profiles p left join auth.users u on u.id::text = p.id::text" +
    " where p.role in ('gatekeeper','monitor') order by p.role, p.created_at;"
);
const emailsDeGradados = await sql(
  'select count(*)::text as n from auth.users where email in (' +
    alvos.map((p) => "'" + String(cred[p].email).replace(/'/g, "''") + "'").join(',') + ');'
);

for (const p of alvos) {
  const uid = String(cred[p].uid);
  const g = gravadosExistem.find((r) => r.uid === uid);
  const emGrado = papeis.find((r) => r.uid === uid);
  console.log('papel=' + p + ' uid_gravado=' + uid.slice(0, 8) + ' existe_em_auth_users=' + (g ? g.existe_em_auth_users : 'ERRO') +
    ' tem_linha_de_perfil=' + (emGrado ? 'sim' : 'nao'));
}
console.log('LINHAS_DE_PERFIL_DA_FAMILIA=' + papeis.length);
for (const r of papeis) {
  console.log(' papel=' + r.role + ' uid=' + String(r.uid).slice(0, 8) + ' criado=' + r.criado +
    ' conta_existe=' + r.conta_existe + ' tem_senha_hash=' + r.tem_senha_hash +
    ' sessoes=' + r.sessoes + ' refresh_tokens=' + r.refresh_tokens +
    ' conta_apagada_em=' + (r.conta_apagada_em || 'nunca') +
    ' ultimo_login=' + (r.ultimo_login || 'nunca'));
}
console.log('CONTAS_PELO_EMAIL_GRADO=' + emailsDeGradados[0].n + ' de 2 gravados');
console.log('SONDA_FEITA escritas=0');
