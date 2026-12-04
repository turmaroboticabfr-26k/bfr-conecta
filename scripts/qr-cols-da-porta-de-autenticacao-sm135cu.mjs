import { sql } from 'file:///C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta/scripts/c2-lib.mjs';
const r = await sql("select table_schema||'.'||table_name as t, column_name, data_type from information_schema.columns where (table_schema='auth' and table_name in ('users','sessions','refresh_tokens')) or (table_schema='public' and table_name='profiles') order by t, ordinal_position;");
for (const x of r) console.log(x.t + ' ' + x.column_name + ':' + x.data_type);
console.log('COLS_LIDAS=' + r.length + ' escritas=0');
