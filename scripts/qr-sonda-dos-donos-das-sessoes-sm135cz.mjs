// Porta da autenticacao, face 4: quem sao os donos das duas linhas de sessao que o servico traz.
// Uso: node scripts/qr-sonda-dos-donos-das-sessoes-sm135cz.mjs
// Porque existe: o sm135cq conta auth_sessions=2 e o sm135cy mostra uma conta com sessao movida as
// 21:37Z. Se nenhuma das duas sessoes pertence a um perfil gatekeeper ou monitor, entao nao ha
// passada autenticada possivel sem mint, e a porta deixa de ser hipotese para ser medida. Nenhum
// token nem e-mail se imprime; uid so em prefixo de 8 letras.
import { sql } from 'file:///C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta/scripts/c2-lib.mjs';

const donos = await sql(
  'select left(s.user_id::text,8) as uid, s.created_at::text as sessao_criada,' +
    " coalesce(s.not_after::text,'NULL') as valida_ate, p.role as papel," +
    " (p.id is not null) as tem_perfil," +
    ' u.created_at::text as conta_criada, u.last_sign_in_at::text as ultimo_login,' +
    ' (u.encrypted_password is null) as senha_nula' +
    ' from auth.sessions s' +
    ' left join public.profiles p on p.id = s.user_id' +
    ' left join auth.users u on u.id = s.user_id' +
    ' order by s.created_at desc;'
);
const papeis = await sql(
  'select role, count(*)::int as n, sum(case when id in (select user_id from auth.sessions) then 1 else 0 end)::int as com_sessao' +
    ' from public.profiles group by role order by role;'
);

console.log('INSTANTE_DA_CORRIDA=' + new Date().toISOString());
console.log('LINHAS_DE_SESSAO=' + donos.length);
for (const d of donos) {
  console.log(
    ' uid=' + d.uid + ' papel=' + (d.papel || 'SEM_PERFIL') + ' tem_perfil=' + d.tem_perfil +
      ' sessao_criada=' + d.sessao_criada + ' valida_ate=' + d.valida_ate +
      ' conta_criada=' + d.conta_criada + ' ultimo_login=' + (d.ultimo_login || 'nunca') +
      ' senha_nula=' + d.senha_nula
  );
}
console.log('PAPEIS_E_SESSOES=' + papeis.length);
for (const r of papeis) console.log(' ' + r.role + '=' + r.n + ' com_sessao=' + r.com_sessao);
console.log('SONDA_FEITA escritas=0');
