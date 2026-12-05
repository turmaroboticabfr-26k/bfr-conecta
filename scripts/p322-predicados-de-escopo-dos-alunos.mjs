// P322 - PREDICADOS DE ESCOPO DOS ALUNOS, LIDOS DO BANCO (so leitura). 05/12.
// Porque: o p318 (registo evidence/p318-negativos-do-backend-sm136t.json) mediu o Porteiro a ler 0 linhas de
// students e o mesmo catalogo mostrou `is_gatekeeper` em 2 politicas - ambas de gate_badges/gate_checkins - e
// em nenhuma das 9 de students. Falta saber o que cada predicado de escopo governa, para a candidata da
// leitura do nome pelo Porteiro ter alvo certo e para a porta (M) ter custo lido e nao lembrado.
// Regua do zero: o mesmo varrimento prova o positivo (o termo do Porteiro existe no catalogo) antes de julgar
// a ausencia em students; sem o positivo, o zero seria o verde duma porta morta.
// Uso: P322_SUF=smNNNx node scripts/p322-predicados-de-escopo-dos-alunos.mjs <captura-fora-do-repo>
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { sql, DIR } from './c2-lib.mjs';

const SUF = process.env.P322_SUF || '';
if (!/^sm\d+[a-z]$/.test(SUF)) { console.log('ABORTA: P322_SUF exige a forma do precedente (sm + digitos + letra); veio ' + JSON.stringify(SUF)); process.exit(2); }
const CAPTURA = process.argv[2];
if (!CAPTURA) { console.log('ABORTA: falta argv[2] = caminho da captura FORA do repo'); process.exit(2); }
if (CAPTURA.indexOf(DIR) === 0) { console.log('ABORTA: a captura tem de ficar fora do repo'); process.exit(2); }
if (existsSync(CAPTURA)) { console.log('ABORTA: a captura ja existe ' + CAPTURA); process.exit(2); }
const FORA = 'C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a';
const CADEIAS = FORA + '/ah2-sessao-qr-sm136.json';
if (!existsSync(CADEIAS)) { console.log('ABORTA: falta o ficheiro de cadeias ' + CADEIAS); process.exit(2); }
const REGISTO = DIR + '/evidence/p322-predicados-de-escopo-' + SUF + '.json';
if (existsSync(REGISTO)) { console.log('ABORTA: o registo ja existe ' + REGISTO); process.exit(2); }
const md5 = (b) => createHash('md5').update(b).digest('hex');
const p8 = (v) => String(v == null ? '' : v).slice(0, 8);
const fonte = readFileSync(fileURLToPath(import.meta.url), 'utf8');

const LINHAS = [];
const say = (s) => { LINHAS.push(s); console.log(s); };
const vermelhos = []; let nport = 0;
const gate = (n, d, e) => { nport++; const ok = JSON.stringify(d) === JSON.stringify(e); if (!ok) vermelhos.push(n + ' | dado=' + JSON.stringify(d) + ' | esperado=' + JSON.stringify(e)); say((ok ? 'VERDE    ' : 'VERMELHO ') + n + ' dado=' + JSON.stringify(d) + ' esperado=' + JSON.stringify(e)); return ok; };

let lidas = 0; let fora_da_leitura = [];
const q = async (t) => {
  const cav = String(t).trim().toLowerCase();
  if (!cav.startsWith('select') && !cav.startsWith('with')) fora_da_leitura.push(cav.slice(0, 8));
  lidas++;
  const r = await sql(t);
  if (Array.isArray(r)) return r;
  if (r && Array.isArray(r.result)) return r.result;
  throw new Error('ABORTA: o sql devolveu forma inesperada ' + JSON.stringify(r).slice(0, 200));
};
const lit = (v) => {
  const s = String(v);
  if (!/^[A-Za-z0-9@._:+-]*$/.test(s)) throw new Error('ABORTA: literal fora da lista permitida: ' + JSON.stringify(s.slice(0, 40)));
  return "'" + s + "'";
};

// --- os nove nomes que os quals das tabelas da Portaria usam --------------------------------------
const NOMES = ['is_gatekeeper', 'is_monitor', 'is_staff', 'can_register_gate_entry', 'current_role',
  'bfr_school_in_own_school_scope', 'bfr_school_in_municipal_scope', 'bfr_is_education_supervisor',
  'bfr_pedagogical_can_manage_student'];
const funcoes = {};
for (const nome of NOMES) {
  const r = await q("select p.oid, pg_get_functiondef(p.oid) as def from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = " + lit(nome) + ' order by p.oid');
  funcoes[nome] = { variantes: r.length, defs: r.map((x) => String(x.def)), chars: r.reduce((a, x) => a + String(x.def).length, 0), md5: md5(r.map((x) => String(x.def)).join('|')) };
  say('funcao=' + nome + ' variantes=' + r.length + ' chars=' + funcoes[nome].chars + ' md5=' + p8(funcoes[nome].md5));
}
const ausentes = NOMES.filter((n) => funcoes[n].variantes === 0);
gate('todos_os_nomes_do_catalogo_resolvem_em_funcao', ausentes, []);

// --- o que as politicas das cinco tabelas dizem, com o positivo antes da ausencia -------------------
const politicas = await q("select tablename, policyname, cmd, roles, coalesce(qual::text, '') as qual, coalesce(with_check::text, '') as verificacao from pg_policies where schemaname = 'public' and tablename in ('students','gate_checkins','gate_badges','classes') order by tablename, policyname");
const contem = (alvo, termo) => [...new Set(politicas.filter((r) => r.tablename === alvo && ((r.qual + ' ' + r.verificacao).indexOf(termo) >= 0)).map((r) => r.policyname))].sort();
const do_porteiro_em_qual = [...new Set(politicas.filter((r) => (r.qual + ' ' + r.verificacao).indexOf('is_gatekeeper') >= 0).map((r) => r.tablename))].sort();
say('politicas_lidas=' + politicas.length);
say('politicas_de_students=' + JSON.stringify(politicas.filter((r) => r.tablename === 'students').map((r) => r.cmd + ':' + r.policyname)));
say('is_gatekeeper_vive_em=' + JSON.stringify(do_porteiro_em_qual));
say('is_monitor_vive_em=' + JSON.stringify([...new Set(politicas.filter((r) => (r.qual + ' ' + r.verificacao).indexOf('is_monitor') >= 0).map((r) => r.tablename))].sort()));
gate('o_termo_do_porteiro_tem_positivo_no_catalogo', do_porteiro_em_qual.length > 0, true);
gate('nenhuma_politica_de_students_usa_o_termo_do_porteiro', contem('students', 'is_gatekeeper'), []);
gate('students_tem_politicas_de_select_lidas', politicas.filter((r) => r.tablename === 'students' && (r.cmd === 'SELECT' || r.cmd === 'ALL')).length > 0, true);

// --- a casa das contas de teste: colunas e vinculos, lidos e nao assumidos --------------------------
const colunas = await q("select table_name, column_name, data_type from information_schema.columns where table_schema = 'public' and table_name in ('profiles','staff_schools') order by table_name, ordinal_position");
const tem = (tabela, coluna) => colunas.some((c) => c.table_name === tabela && c.column_name === coluna);
say('colunas_de_profiles=' + JSON.stringify(colunas.filter((c) => c.table_name === 'profiles').map((c) => c.column_name)));
say('colunas_de_staff_schools=' + JSON.stringify(colunas.filter((c) => c.table_name === 'staff_schools').map((c) => c.column_name)));
gate('as_duas_tabelas_tem_colunas_lidas', colunas.filter((c) => c.table_name === 'profiles').length > 0 && colunas.filter((c) => c.table_name === 'staff_schools').length > 0, true);

const SESSOES = JSON.parse(readFileSync(CADEIAS, 'utf8'));
const emails = ['gatekeeper_sm136', 'monitor_sm136'].map((k) => ({ chave: k, email: SESSOES[k] && SESSOES[k].email }));
if (emails.some((e) => !e.email)) { say('ABORTA: falta o e-mail duma conta no ficheiro de cadeias'); process.exit(2); }
if (!tem('profiles', 'email')) { say('ABORTA: a coluna email nao foi lida em information_schema para profiles - a sonda de conta nao tem por onde resolver'); process.exit(2); }
const contas = {};
for (const e of emails) {
  const select = 'select id::text as id, role::text as role' + (tem('profiles', 'school_id') ? ", coalesce(school_id::text, 'NULL') as school_id" : '') + ' from public.profiles where email = ' + lit(e.email);
  const r = await q(select);
  contas[e.chave] = { linhas: r.length, uid: r[0] ? r[0].id : null, papel: r[0] ? r[0].role : null, school_id: r[0] ? r[0].school_id : null };
  const v = r[0] ? (await q('select count(*)::int as n from public.staff_schools where profile_id = ' + lit(r[0].id)))[0].n : null;
  contas[e.chave].vinculos = v;
  say('conta=' + e.chave + ' uid=' + p8(contas[e.chave].uid) + ' papel=' + contas[e.chave].papel + ' school_id=' + String(contas[e.chave].school_id).slice(0, 8) + ' vinculos=' + String(v));
}
gate('cada_e_mail_da_cadeia_resolve_em_uma_conta', emails.map((e) => contas[e.chave].linhas), [1, 1]);

const vinculos_geral = await q('select count(*)::int as linhas, count(distinct profile_id)::int as perfis from public.staff_schools');
const escolas = await q("select (select count(*) from public.schools)::int as escolas, (select count(*) from public.students)::int as alunos, (select count(*) from public.classes)::int as turmas, (select count(*) from public.gate_checkins)::int as checkins");
say('staff_schools=' + JSON.stringify(vinculos_geral[0]));
say('escalas=' + JSON.stringify(escolas[0]));
gate('a_peca_so_leu', fora_da_leitura, []);
gate('statements_lidos_sao_os_do_programa', lidas, NOMES.length + 1 + 1 + emails.length * 2 + 2);

const veredito = vermelhos.length ? 'P322_PREDICADOS_COM_VERMELHO' : 'P322_PREDICADOS_LIDOS';
const registo = {
  peca: 'scripts/p322-predicados-de-escopo-dos-alunos.mjs', em: new Date().toISOString(), sufixo: SUF,
  emissor_bytes: Buffer.byteLength(fonte, 'utf8'), emissor_md5: md5(fonte),
  nomes_procursionados: NOMES, funcoes,
  politicas, resumo_politicas: { por_tabela: politicas.reduce((a, r) => { a[r.tablename] = (a[r.tablename] || 0) + 1; return a; }, {}), is_gatekeeper_em: do_porteiro_em_qual, students_que_leem: politicas.filter((r) => r.tablename === 'students' && (r.cmd === 'SELECT' || r.cmd === 'ALL')).map((r) => r.policyname) },
  colunas: { profiles: colunas.filter((c) => c.table_name === 'profiles').map((c) => c.column_name), staff_schools: colunas.filter((c) => c.table_name === 'staff_schools').map((c) => c.column_name) },
  contas, staff_schools: vinculos_geral[0], escalas: escolas[0],
  leitura: { statements: lidas, fora_da_leitura }, portoes: nport, lista_de_vermelhos: vermelhos, veredito,
  o_que_prova: 'os corpos das nove funcoes que os quals das tabelas da Portaria chamam, resolvidos por nome em pg_proc com variante, chars e md5; o conjunto das politicas de students/gate_checkins/gate_badges/classes com cmd, roles e qual integral; onde o termo do porteiro vive e onde nao; as colunas lidas de profiles e staff_schools, o papel, o school_id e a contagem de vinculos das duas contas da cadeia QR e as escalas das quatro tabelas',
  o_que_NAO_prova: 'nada do comportamento no browser (isso e o p321) nem das recusas por JWT (isso e o p318); o digesto de linhas de gate_checkins; que autorizar a leitura do nome aos alunos seja desejado - a peca le o que existe, nao decide escopo; o ar continua nos mesmos bytes, nenhuma politica foi criada, alterada ou apagada por esta corrida',
};
writeFileSync(REGISTO, JSON.stringify(registo, null, 2) + '\n');
say('REGISTO=' + REGISTO.replace(DIR + '/', '') + ' bytes=' + Buffer.byteLength(JSON.stringify(registo, null, 2)));
say('PORTOES=' + nport + ' vermelhos=' + JSON.stringify(vermelhos));
say(veredito);
writeFileSync(CAPTURA, LINHAS.join('\n') + '\n');
say('captura=' + CAPTURA + ' bytes=' + Buffer.byteLength(LINHAS.join('\n') + '\n') + ' md5=' + md5(LINHAS.join('\n') + '\n'));
process.exit(vermelhos.length ? 1 : 0);
