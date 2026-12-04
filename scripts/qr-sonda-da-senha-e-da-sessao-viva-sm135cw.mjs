// Porta da autenticacao, face 2: porque rebenta o login por senha gravada dos dois papeis.
// Uso: node scripts/qr-sonda-da-senha-e-da-sessao-viva-sm135cw.mjs
// Porque existe: o sm135ct devolveu tem_senha_hash=null para as duas contas vivas, o que vale
// "a coluna e NULL" tanto como "o campo nao chegou lido" -- as duas leituras tem consequencias
// diferentes para a porta do mint. Entao le-se a coluna diretamente: nula ou nao nula, comprimento, e a
// janela da sessao viva contra o instante da corrida. Acrescem os tipos das tres colunas do enlace,
// porque o sm135cr abortou com "operator does not exist: character varying = uuid".
// Zero escrita: so select. Nenhum e-mail, token ou hash se imprime; uid so em prefixo de 8 letras.
import { sql } from 'file:///C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta/scripts/c2-lib.mjs';

const AGORA = new Date().toISOString();
const papéis = ['gatekeeper', 'monitor'];
const inPapeis = papéis.map((p) => "'" + p + "'").join(',');

const linhas = await sql(
  'select p.role as papel, left(p.id::text,8) as uid,' +
    ' (u.id is not null) as conta_existe,' +
    ' (u.encrypted_password is null) as senha_nula,' +
    ' coalesce(length(u.encrypted_password), -1)::int as comp_senha,' +
    ' (select count(*)::int from auth.sessions s where s.user_id = p.id) as sessoes,' +
    ' (select max(s.not_after)::text from auth.sessions s where s.user_id = p.id) as sessao_valida_ate,' +
    " (select count(*)::int from auth.refresh_tokens t where t.user_id = p.id::text) as refresh," +
    ' (select count(*)::int from auth.users o where o.email = u.email) as contas_por_email_exato' +
    ' from public.profiles p left join auth.users u on u.id = p.id' +
    ' where p.role in (' + inPapeis + ') order by p.role, p.created_at;'
);
const tipos = await sql(
  'select table_schema, table_name, column_name, data_type from information_schema.columns' +
    " where (table_schema = 'auth' and table_name in ('sessions','refresh_tokens','users') and column_name = 'user_id')" +
    "    or (table_schema = 'public' and table_name = 'profiles' and column_name = 'id')" +
    ' order by table_schema, table_name, column_name;'
);

if (!linhas.length) throw new Error('ABORTA: nenhuma linha de perfil dos papeis ' + papéis.join(','));
console.log('INSTANTE_DA_CORRIDA=' + AGORA);
for (const r of linhas) {
  const valida = r.sessao_valida_ate ? new Date(r.sessao_valida_ate) : null;
  console.log(
    'papel=' + r.papel +
      ' uid=' + r.uid +
      ' conta_existe=' + r.conta_existe +
      ' senha_nula=' + r.senha_nula +
      ' comp_senha=' + r.comp_senha +
      ' sessoes=' + r.sessoes +
      ' refresh=' + r.refresh +
      ' sessao_valida_ate=' + (r.sessao_valida_ate || 'nenhuma') +
      ' sessao_viva_agora=' + (valida ? String(valida.getTime() > Date.now()) : 'n/a') +
      ' contas_por_email_exato=' + r.contas_por_email_exato
  );
}
console.log('TIPOS_DO_ENLACE=' + tipos.length);
for (const t of tipos) console.log(' ' + t.table_schema + '.' + t.table_name + '.' + t.column_name + ' = ' + t.data_type);
console.log('SONDA_FEITA escritas=0');
