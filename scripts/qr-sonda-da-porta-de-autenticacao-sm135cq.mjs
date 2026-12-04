// Porta da autenticacao: medir em LEITURA se a afirmacao recebida numa notificacao de tarefa em
// fundo tem correspondencia no disco do servico. Porque existe: a notificacao afirmava uma peca
// scripts/qr-sonda-de-login-qr-portao-sm135q.mjs e um registo evidence/...json que nao existem em
// parte nenhuma, e afirmava refresh_sessions com 0 linhas mais 6 linhas escritas em auth. Nada se
// cita sem se medir. Zero escrita, zero rotacao, zero publicacao; nenhum e-mail nem token se imprime.
import { sql } from 'file:///C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta/scripts/c2-lib.mjs';

const nomes = ['sessions', 'refresh_tokens', 'refresh_sessions', 'mfa_amr_claims', 'one_time_tokens'];
const lista = nomes.map((n) => "'" + n + "'").join(',');

const existe = await sql(
  'select relname as nome, to_regclass(\'auth.\' || relname) as reg from pg_class' +
    " where relnamespace = (select oid from pg_namespace where nspname = 'auth') and relname in (" + lista + ') order by relname;'
);
const contagens = await sql(
  'select' +
    " (select count(*)::text from auth.users) as contas_auth," +
    " (select count(*)::text from auth.users where created_at > '2026-12-04T19:00:00Z') as contas_nascidas_depois_das_1900," +
    " (select count(*)::text from auth.users where updated_at > '2026-12-04T19:00:00Z') as contas_actualizadas_depois_das_1900," +
    " (select count(*)::text from auth.sessions) as auth_sessions," +
    " (select count(*)::text from auth.refresh_tokens) as auth_refresh_tokens"
);
const perfis = await sql(
  "select role, count(*)::text as n from public.profiles where role in ('gatekeeper','monitor') group by role order by role;"
);
const checkins = await sql(
  'select count(*)::text as gate_checkins, max(checked_at)::text as mais_recente from public.gate_checkins;'
);

console.log('TABELAS_AUTH_NO_CATALOGO=' + existe.map((r) => r.nome + '=' + (r.reg === null ? 'NULL' : 'existe')).join(' '));
console.log('CONTAGENS ' + JSON.stringify(contagens[0]));
console.log('PERFIS ' + perfis.map((r) => r.role + '=' + r.n).join(' '));
console.log('CHECKINS ' + JSON.stringify(checkins[0]));
console.log('SONDA_FEITA escritas=0');
