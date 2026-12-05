// §SM.136 porta (G)/(J) — preflight EM LEITURA: contas dos dois papéis, linha de turno, crachas e baselines.
// 0 escritas: só SELECT. Captura vive fora do repo; argv[2] = caminho da captura, aborta se já existe.
import { readFileSync, existsSync } from 'node:fs';
import crypto from 'node:crypto';
import { sql, HOST } from './c2-lib.mjs';

const CAPTURA = process.argv[2];
if (!CAPTURA) { console.log('ABORTA: falta argv[2] = caminho da captura fora do repo'); process.exit(2); }
if (existsSync(CAPTURA)) { console.log('ABORTA: a captura já existe ' + CAPTURA); process.exit(2); }

const p8 = (u) => String(u).slice(0, 8);
const p5 = (u) => String(u).slice(0, 5);
const q = async (t) => {
  const r = await sql(t);
  if (r && Array.isArray(r.result)) return r.result;
  if (Array.isArray(r)) return r;
  throw new Error('ABORTA: o sql devolveu forma inesperada ' + JSON.stringify(r).slice(0, 200));
};
const out = [];
const say = (s) => { out.push(s); console.log(s); };

// identidade do emissor, medida no próprio fonte
const fonte = readFileSync(new URL(import.meta.url), 'utf8');
say('emissor_chars=' + fonte.length + ' emissor_bytes=' + Buffer.byteLength(fonte, 'utf8') + ' emissor_md5=' + crypto.createHash('md5').update(fonte, 'utf8').digest('hex'));
say('HOST=' + HOST + ' em=' + new Date().toISOString());

const CRED = 'C:/Users/pcmac/.ah2-senhas-de-teste.json';
say('ficheiro_de_credenciais_existe=' + String(existsSync(CRED)));
const cred = existsSync(CRED) ? JSON.parse(readFileSync(CRED, 'utf8')) : {};
const emailsDoFicheiro = Array.isArray(cred) ? cred.map((c) => c.email) : Object.values(cred).map((v) => (typeof v === 'string' ? v : v && v.email)).filter(Boolean);
say('credenciais_forma=' + (Array.isArray(cred) ? 'array' : typeof cred) + ' credenciais_chaves=' + Object.keys(cred).length + ' emails_no_ficheiro=' + emailsDoFicheiro.length);

const TABELAS = await q(`select table_name from information_schema.tables where table_schema='public' and (table_name ilike '%shift%' or table_name ilike '%turno%' or table_name ilike '%calendar%') order by table_name`);
say('TABELAS_DE_TURNO ' + JSON.stringify(TABELAS.map((r) => r.table_name)));

const CONTAS = await q(`
select u.id, u.email, u.created_at, u.last_sign_in_at, u.email_confirmed_at, u.phone,
       (u.encrypted_password is null or u.encrypted_password='') as senha_nula,
       char_length(coalesce(u.encrypted_password,'')) as comp_senha, u.banned_until,
       p.role, p.full_name, p.id is not null as tem_perfil
from auth.users u left join public.profiles p on p.id = u.id
where p.role in ('gatekeeper','monitor')
order by p.role, u.created_at`);
say('CONTAS_DOS_DOIS_PAPEIS=' + CONTAS.length);
for (const c of CONTAS) {
  say('CONTA uid=' + p8(c.id) + ' papel=' + c.role + ' nome_chars=' + (c.full_name ? String(c.full_name).length : 0) +
    ' email_local=' + String(c.email).split('@')[0] + ' email_dom=' + String(c.email).split('@')[1] +
    ' senha_nula=' + c.senha_nula + ' comp_senha=' + c.comp_senha + ' created=' + c.created_at +
    ' ultimo_login=' + (c.last_sign_in_at ?? 'nenhum') + ' email_confirmado=' + (c.email_confirmed_at ? 'sim' : 'nao') +
    ' tem_telefone=' + String(!!c.phone) + ' ban=' + (c.banned_until ?? 'nenhum') +
    ' no_ficheiro=' + emailsDoFicheiro.includes(c.email));
}

const VINC = await q(`
select p.id as uid, p.role, count(ss.school_id) as vinculos, min(ss.school_id::text) as escola
from public.profiles p left join public.staff_schools ss on ss.profile_id = p.id
where p.role in ('gatekeeper','monitor') group by p.id, p.role order by p.role`);
say('VINCULOS=' + JSON.stringify(VINC.map((v) => ({ papel: v.role, uid: p8(v.uid), n: Number(v.vinculos), escola: p5(v.escola) }))));

const PCOLS = await q(`select column_name from information_schema.columns where table_schema='public' and table_name='profiles' order by ordinal_position`);
say('PROFILES_COLUNAS=' + PCOLS.length + ' ' + PCOLS.map((c) => c.column_name).join(','));
const SCOLS = await q(`select column_name from information_schema.columns where table_schema='public' and table_name='staff_schools' order by ordinal_position`);
say('STAFF_SCHOOLS_COLUNAS=' + SCOLS.map((c) => c.column_name).join(','));
const SCOL = await q(`select column_name from information_schema.columns where table_schema='public' and table_name='bfr_school_shift_settings' order by ordinal_position`);
say('SHIFT_COLUNAS=' + SCOL.map((c) => c.column_name).join(','));
const TURNO = await q(`select * from public.bfr_school_shift_settings limit 5`);
const ESCOLAS = await q(`select id, name from public.schools order by name limit 10`);
say('ESCOLAS=' + ESCOLAS.length + ' ' + ESCOLAS.map((e) => p5(e.id) + ':' + String(e.name).slice(0, 18)).join(' | '));
const VINC_TODOS = await q(`select count(*) as n, count(distinct profile_id) as perfis, count(distinct school_id) as escolas from public.staff_schools`);
say('STAFF_SCHOOLS_TOTAL=' + JSON.stringify(VINC_TODOS[0]));
const POR_PAPEL = await q(`
select p.role, count(distinct p.id) as contas,
       count(distinct p.id) filter (where ss.profile_id is not null) as com_vinculo
from public.profiles p left join public.staff_schools ss on ss.profile_id = p.id
group by p.role order by contas desc`);
say('PAPEIS=' + JSON.stringify(POR_PAPEL.map((r) => r.role + ':' + r.contas + 'c/' + r.com_vinculo + 'v')));
say('TURNO_LINHAS=' + TURNO.length);
for (const t of TURNO) {
  const campos = Object.keys(t).map((k) => k + '=' + (typeof t[k] === 'string' && t[k].length > 26 ? t[k].slice(0, 26) + '…' : JSON.stringify(t[k])));
  say('TURNO ' + campos.join(' '));
}
const COLS = await q(`select column_name, data_type, is_nullable from information_schema.columns where table_schema='public' and table_name='bfr_school_shift_settings' order by ordinal_position`);
say('TURNO_COLUNAS=' + COLS.length + ' ' + COLS.map((c) => c.column_name).join(','));

const CALEND = await q(`select count(*) as n, count(*) filter (where confirmed_at is not null) as confirmados, min(school_date) as minima, max(school_date) as maxima from public.bfr_school_calendar`)
  .catch(() => 'SEM_TABELA_bfr_school_calendar');
say('CALENDARIO=' + JSON.stringify(CALEND));

const AMOSTRA = await q(`
(select gb.badge_token, gb.active as cracha_ativo, s.active as aluno_ativo, s.class_id, s.school_id, s.official_name, 'ativo' as classe
 from public.gate_badges gb join public.students s on s.id = gb.student_id
 where gb.active and s.active limit 4)
union all
(select gb.badge_token, gb.active, s.active, s.class_id, s.school_id, s.official_name, 'inativo'
 from public.gate_badges gb join public.students s on s.id = gb.student_id
 where gb.active and not s.active limit 2)
union all
(select gb.badge_token, gb.active, s.active, s.class_id, s.school_id, s.official_name, 'cracha_inativo'
 from public.gate_badges gb join public.students s on s.id = gb.student_id
 where not gb.active limit 2)`);
const CRACHAS = AMOSTRA;
say('CRACHAS_AMOSTRA=' + CRACHAS.length + ' (tokens completos ficam só nesta captura, fora do repo)');
for (const c of CRACHAS) say('CRACHA classe=' + c.classe + ' tok=' + String(c.badge_token).slice(0, 8) + ' cracha_ativo=' + c.cracha_ativo + ' aluno_ativo=' + c.aluno_ativo + ' escola=' + p5(c.school_id) + ' turma=' + p5(c.class_id) + ' nome_chars=' + String(c.official_name ?? '').length);
const ATIVOS = await q(`select count(*) as n from public.gate_badges gb join public.students s on s.id=gb.student_id where gb.active and s.active`);
const INATIVOS = await q(`select count(*) as n from public.gate_badges gb join public.students s on s.id=gb.student_id where gb.active and not s.active`);
say('CRACHAS_ALUNO_ATIVO=' + JSON.stringify(ATIVOS) + ' CRACHAS_ALUNO_INATIVO=' + JSON.stringify(INATIVOS));

const BASE = await q(`
select (select count(*) from auth.users) as contas_auth,
       (select count(*) from public.profiles) as perfis,
       (select count(*) from public.schools) as escolas,
       (select count(*) from public.students) as alunos,
       (select count(*) from public.gate_checkins) as gate_checkins,
       (select count(*) from public.gate_badges) as gate_badges,
       (select count(*) from public.bfr_school_shift_settings) as turnos,
       (select count(*) from auth.sessions) as sessoes_auth,
       (select count(*) from auth.refresh_tokens) as refresh_auth`);
say('BASELINE=' + JSON.stringify(BASE[0]));

const SESSOES = await q(`
select s.id, s.user_id, u.email, s.created_at, s.not_after
from auth.sessions s join auth.users u on u.id = s.user_id
where s.not_after is null or s.not_after > now()
order by s.created_at desc limit 10`);
say('SESSOES_VIVAS=' + SESSOES.length);
for (const s of SESSOES) say('SESSAO uid=' + p8(s.user_id) + ' email_local=' + String(s.email).split('@')[0] + ' created=' + s.created_at + ' not_after=' + (s.not_after ?? 'NULL'));

const FUNCS = await q(`
select p.proname, has_function_privilege('authenticated', p.oid, 'execute') as authenticated_pode
from pg_proc p join pg_namespace n on n.oid=p.pronamespace
where n.nspname='public' and p.proname in ('register_gate_checkin_v2','register_gate_checkin','can_register_gate_entry','is_gatekeeper','is_monitor','active_school_shift')
order by p.proname`);
say('FUNCS=' + JSON.stringify(FUNCS));
say('PREFLIGHT_EM_LEITURA_FEITO');

const fs = await import('node:fs/promises');
await fs.writeFile(CAPTURA, out.join('\n') + '\n', 'utf8');
const rb = await fs.readFile(CAPTURA);
console.log('captura=' + CAPTURA + ' bytes=' + rb.length + ' md5=' + crypto.createHash('md5').update(rb).digest('hex'));
