// §SM.136 T1b — preflight EM LEITURA da premissa do PEN-62 e do dia letivo.
// 0 escritas: só SELECT. Captura vive fora do repo; argv[2] = caminho da captura, aborta se ja existe.
import { readFileSync, existsSync, writeFileSync } from 'node:fs';
import crypto from 'node:crypto';
import { sql, HOST } from './c2-lib.mjs';

const CAPTURA = process.argv[2];
if (!CAPTURA) { console.log('ABORTA: falta argv[2] = caminho da captura fora do repo'); process.exit(2); }
if (existsSync(CAPTURA)) { console.log('ABORTA: a captura ja existe ' + CAPTURA); process.exit(2); }

const q = async (t) => {
  const r = await sql(t);
  if (r && Array.isArray(r.result)) return r.result;
  if (Array.isArray(r)) return r;
  throw new Error('ABORTA: o sql devolveu forma inesperada ' + JSON.stringify(r).slice(0, 200));
};
const out = [];
const say = (s) => { out.push(s); console.log(s); };

const fonte = readFileSync(new URL(import.meta.url), 'utf8');
say('emissor_chars=' + fonte.length + ' emissor_bytes=' + Buffer.byteLength(fonte, 'utf8') + ' emissor_md5=' + crypto.createHash('md5').update(fonte, 'utf8').digest('hex'));
say('HOST=' + HOST + ' em=' + new Date().toISOString());

const FUNCS = await q(`
select p.oid, p.proname, p.prosecdef, pg_get_function_arguments(p.oid) as argumentos,
       has_function_privilege('anon', p.oid, 'execute') as anon_pode,
       has_function_privilege('authenticated', p.oid, 'execute') as authenticated_pode,
       pg_get_functiondef(p.oid) as definicao
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname='public' and p.proname in ('register_gate_checkin','register_gate_checkin_v2','can_register_gate_entry','active_school_shift')
order by p.proname`);
say('FUNCS_ENCONTRADAS=' + FUNCS.length + ' ' + FUNCS.map((f) => f.proname).join(','));
for (const f of FUNCS) {
  const def = String(f.definicao || '');
  say('FUNC nome=' + f.proname + ' secdef=' + f.prosecdef + ' anon_pode=' + f.anon_pode + ' authenticated_pode=' + f.authenticated_pode +
    ' args_chars=' + String(f.argumentos || '').length + ' def_bytes=' + Buffer.byteLength(def, 'utf8') + ' def_md5=' + crypto.createHash('md5').update(def, 'utf8').digest('hex'));
  const chamaV1 = /public\.register_gate_checkin\s*\(|[^_2]register_gate_checkin\s*\(/.test(def);
  say('  chama_register_gate_checkin=' + chamaV1 + ' menciona_v2=' + /register_gate_checkin_v2/.test(def) +
    ' menciona_is_gatekeeper=' + /is_gatekeeper/.test(def) + ' menciona_is_monitor=' + /is_monitor/.test(def) +
    ' menciona_can_register=' + /can_register_gate_entry/.test(def) + ' menciona_shift=' + /shift/i.test(def) +
    ' menciona_calendario=' + /calendar|calend/i.test(def) + ' menciona_turno=' + /turno/i.test(def) +
    ' menciona_staff_schools=' + /staff_schools/.test(def));
  say('DEFINICAO_INICIO ' + f.proname);
  for (const linha of def.split('\n')) say('  | ' + linha);
  say('DEFINICAO_FIM ' + f.proname);
}

const POLICIES = await q(`
select polname, polcmd, pg_get_expr(polqual, polrelid) as usando, pg_get_expr(polwithcheck, polrelid) as verificando,
       (select string_agg(r.rolname, ',') from unnest(polroles) as x(oid) join pg_roles r on r.oid = x.oid) as para_papeis
from pg_policy where polrelid = 'public.gate_checkins'::regclass order by polname`);
say('POLICIES_GATE_CHECKINS=' + POLICIES.length);
for (const p of POLICIES) say('POLICY ' + p.polname + ' cmd=' + p.polcmd + ' papeis=' + (p.para_papeis || 'todos') + ' usando=' + (p.usando || 'null') + ' verificando=' + (p.verificando || 'null'));
const RLS = await q(`select relname, relrowsecurity, relforcerowsecurity from pg_class where relname in ('gate_checkins','gate_badges','students','staff_schools','bfr_school_shift_settings','uniesco_school_calendar_days') order by relname`);
say('RLS=' + JSON.stringify(RLS));

const POL2 = await q(`
select c.relname, p.polname, p.polcmd, pg_get_expr(p.polqual, p.polrelid) as usando
from pg_policy p join pg_class c on c.oid = p.polrelid
where c.relname in ('bfr_school_shift_settings','bfr_school_calendar_days','students','gate_badges','staff_schools')
order by c.relname, p.polname`);
say('POLITICAS_DAS_OUTRAS_TABELAS=' + POL2.length);
for (const p of POL2) say('POLICY ' + p.relname + ' nome=' + p.polname + ' cmd=' + p.polcmd + ' usando=' + String(p.usando || 'null').replace(/\s+/g, ' ').slice(0, 240));
const PRED = await q(`
select p.proname, pg_get_functiondef(p.oid) as def from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname='public' and p.proname in ('is_gatekeeper','is_monitor','is_staff') order by p.proname`);
for (const f of PRED) say('PREDICADO ' + f.proname + ' = ' + String(f.def).replace(/\s+/g, ' ').slice(0, 420));
const GRAUS = await q(`
select c.relname, has_table_privilege('anon', c.oid, 'select') as anon_le, has_table_privilege('authenticated', c.oid, 'select') as authenticated_le
from pg_class c where c.relname in ('bfr_school_shift_settings','bfr_school_calendar_days','gate_checkins','gate_badges','students','staff_schools','classes') and c.relkind in ('r','v','p') order by c.relname`);
say('GRAUS_DE_TABELA=' + JSON.stringify(GRAUS));

const NOMES = await q(`
select table_name from information_schema.tables where table_schema='public' and (table_name ilike '%calendar%' or table_name ilike '%calend%') order by table_name`);
say('TABELAS_DE_CALENDARIO=' + JSON.stringify(NOMES.map((r) => r.table_name)));
const EXISTE = await q(`select to_regclass('public.uniesco_school_calendar_days') as no_nome_do_app, to_regclass('public.bfr_school_calendar_days') as no_nome_da_base`);
say('CALENDARIO_EXISTE_no_nome_do_app=' + (EXISTE[0].no_nome_do_app === null ? 'nao' : String(EXISTE[0].no_nome_do_app)) + ' no_nome_da_base=' + (EXISTE[0].no_nome_da_base === null ? 'nao' : String(EXISTE[0].no_nome_da_base)));
const COL = await q(`select column_name from information_schema.columns where table_schema='public' and table_name='bfr_school_calendar_days' order by ordinal_position`);
const COLS = COL.map((c) => c.column_name);
say('CALENDARIO_COLUNAS=' + COLS.join(','));
const tem = (n) => COLS.includes(n);
if (tem('school_date')) {
  const filtros = [];
  if (tem('source_status')) filtros.push("count(*) filter (where source_status='confirmed') as confirmadas_de_fonte");
  if (tem('calendar_status')) filtros.push("count(*) filter (where calendar_status='school_day') as dias_letivos");
  if (tem('school_year')) filtros.push('count(distinct school_year) as anos');
  const CAL = await q('select count(*) as linhas, min(school_date) as minima, max(school_date) as maxima' + (filtros.length ? ', ' + filtros.join(', ') : '') + ' from public.bfr_school_calendar_days');
  say('CALENDARIO_DIAS=' + JSON.stringify(CAL[0]));
  const cols = ['school_date'].concat(['school_year', 'calendar_status', 'label', 'source_status', 'confirmed_by', 'confirmed_at', 'updated_at'].filter(tem));
  const HOJE = await q('select ' + cols.join(',') + " from public.bfr_school_calendar_days where school_date in (date '2026-12-04', date '2026-12-05', date '2026-12-07') order by school_date");
  say('CALENDARIO_DAS_DATAS=' + HOJE.length + ' colunas_lidas=' + cols.join(','));
  for (const h of HOJE) say('DIA ' + Object.entries(h).map(([k, v]) => k + '=' + (v === null ? 'null' : String(v).slice(0, 22))).join(' '));
  if (tem('school_year')) {
    const CAL_POR_ANO = await q("select school_year, count(*) as n, min(school_date) as minima, max(school_date) as maxima from public.bfr_school_calendar_days group by school_year order by school_year");
    say('CALENDARIO_POR_ANO=' + JSON.stringify(CAL_POR_ANO));
  }
} else say('CALENDARIO_SEM_COLUNA_school_date');

const CHK = await q(`
select count(*) as total,
       count(*) filter (where lower(coalesce(source,''))='qr') as fonte_qr,
       count(*) filter (where lower(coalesce(source,''))='manual') as fonte_manual,
       count(*) filter (where source is null or source='') as fonte_nula,
       count(distinct gatekeeper_id) as porteiros_distintos,
       count(*) filter (where gatekeeper_id is null) as sem_porteiro,
       count(*) filter (where entry_status='blocked') as bloqueadas,
       count(*) filter (where entry_status='pending_visual') as pendentes,
       min(checked_at) as mais_velha, max(checked_at) as mais_nova,
       count(*) filter (where checked_at::date = date '2026-12-04') as hoje
from public.gate_checkins`);
say('GATE_CHECKINS=' + JSON.stringify(CHK[0]));
const CHEFK = await q(`
select (select count(*) from public.gate_checkins gc left join auth.users u on u.id=gc.gatekeeper_id where gc.gatekeeper_id is not null and u.id is null) as porteiro_orfao,
       (select count(*) from public.gate_checkins gc left join public.students s on s.id=gc.student_id where s.id is null) as aluno_orfao,
       (select count(*) from public.gate_checkins gc left join public.classes c on c.id=gc.class_id where c.id is null) as turma_orfa,
       (select count(distinct gc.gatekeeper_id) from public.gate_checkins gc) as porteiros,
       (select string_agg(x, ' ') from (select left(gc.gatekeeper_id::text, 8) as x, count(*) as n from public.gate_checkins gc where gc.gatekeeper_id is not null group by 1 order by 2 desc limit 6) t) as oito_primeiros`);
say('GATE_CHECKINS_FK=' + JSON.stringify(CHEFK[0]));
const CHK_POR_DIA = await q(`select checked_at::date as dia, count(*) as n from public.gate_checkins group by 1 order by 1 desc limit 10`);
say('GATE_CHECKINS_POR_DIA=' + JSON.stringify(CHK_POR_DIA.map((r) => String(r.dia) + ':' + r.n)));

say('PREMISSA_EM_LEITURA_FEITA');
writeFileSync(CAPTURA, out.join('\n') + '\n', 'utf8');
const buf = readFileSync(CAPTURA);
console.log('captura=' + CAPTURA + ' bytes=' + buf.length + ' md5=' + crypto.createHash('md5').update(buf).digest('hex'));
