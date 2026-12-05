// §SM.136 porta (G) — mint de DUAS contas de teste da Portaria (uma Porteiro, uma Monitor) com cadeia viva.
// Sem argv[3]=APLICAR faz só pré-voo em leitura. Nada de senha ou token é impresso; a captura vive fora do repo.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import crypto from 'node:crypto';
import { sql, HOST } from './c2-lib.mjs';

const CAPTURA = process.argv[2];
const MODO = process.argv[3] || 'preflight';
if (!CAPTURA) { console.log('ABORTA: falta argv[2] = caminho da captura fora do repo'); process.exit(2); }
if (existsSync(CAPTURA)) { console.log('ABORTA: a captura ja existe ' + CAPTURA); process.exit(2); }
if (MODO !== 'preflight' && MODO !== 'APLICAR') { console.log('ABORTA: argv[3] so aceita preflight ou APLICAR, lido=' + MODO); process.exit(2); }

const FORA = 'C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a';
const CRED = 'C:/Users/pcmac/.ah2-senhas-de-teste.json';
const CADEIAS = FORA + '/ah2-sessao-qr-sm136.json';
const DOMINIO = 'bfr-conecta.test';
const PAPEIS = [
  { chave: 'gatekeeper_sm136', papel: 'gatekeeper', local: 'ah2-gatekeeper-sm136', nome: 'CONTATO DE TESTE Portaria (SM136)' },
  { chave: 'monitor_sm136', papel: 'monitor', local: 'ah2-monitor-sm136', nome: 'CONTATO DE TESTE Monitoria (SM136)' },
];

const out = [];
const say = (s) => { out.push(s); console.log(s); };
const p8 = (u) => String(u).slice(0, 8);
const q = async (t) => {
  const r = await sql(t);
  if (r && Array.isArray(r.result)) return r.result;
  if (Array.isArray(r)) return r;
  throw new Error('ABORTA: o sql devolveu forma inesperada ' + JSON.stringify(r).slice(0, 200));
};

const fonte = readFileSync(new URL(import.meta.url), 'utf8');
say('emissor_chars=' + fonte.length + ' emissor_bytes=' + Buffer.byteLength(fonte, 'utf8') + ' emissor_md5=' + crypto.createHash('md5').update(fonte, 'utf8').digest('hex'));
say('HOST=' + HOST + ' modo=' + MODO + ' em=' + new Date().toISOString());
say('alvos=' + PAPEIS.map((p) => p.chave + ':' + p.papel + ':' + p.local + '@' + DOMINIO).join(' '));

const portao = [];
const g = (nome, dado, esperado) => {
  const ok = JSON.stringify(dado) === JSON.stringify(esperado);
  portao.push({ nome, ok, dado, esperado });
  say((ok ? 'VERDE   ' : 'VERMELHO ') + nome + ' dado=' + JSON.stringify(dado) + ' esperado=' + JSON.stringify(esperado));
};

const serviceKey = readFileSync('C:/Users/pcmac/.supabase-service-role', 'utf8').trim();
const admin = async (path, init) => {
  const r = await fetch(HOST + path, {
    ...init,
    headers: { apikey: serviceKey, Authorization: 'Bearer ' + serviceKey, 'Content-Type': 'application/json', ...(init?.headers || {}) },
  });
  const t = await r.text();
  let j; try { j = JSON.parse(t); } catch { j = { bruto: t.slice(0, 240) }; }
  return { status: r.status, j };
};

const shell = await fetch('https://bfr-conecta.turmaroboticabfr.workers.dev/').then((r) => r.text());
const anon = (shell.match(/SUPABASE_PUBLISHABLE_KEY\s*=\s*['"]([^'"]+)['"]/) || [])[1];
say('shell_bytes=' + Buffer.byteLength(shell, 'utf8') + ' shell_md5=' + crypto.createHash('md5').update(shell, 'utf8').digest('hex') + ' anon_lida=' + (anon ? 'sim' : 'nao') + (anon ? ' anon_chars=' + anon.length : ''));

const BASE = await q(`select (select count(*) from auth.users) as contas_auth, (select count(*) from public.profiles) as perfis,
  (select count(*) from public.staff_schools) as vinculos, (select count(*) from public.gate_checkins) as registros,
  (select count(*) from public.bfr_school_shift_settings) as turnos, (select count(*) from public.bfr_school_calendar_days) as dias`);
say('BASELINE_ANTES=' + JSON.stringify(BASE[0]));

const ESCOLA = await q(`select id, name from public.schools where id::text like '08ebe%' limit 1`);
say('ESCOLA_ALVO=' + ESCOLA.length + ' id=' + (ESCOLA[0] ? p8(ESCOLA[0].id) + ' nome_chars=' + String(ESCOLA[0].name).length : 'nenhuma'));
const VINC_MODELO = await q(`select role, count(*) as n from public.staff_schools group by role order by role`);
say('STAFF_SCHOOLS_ROLES=' + JSON.stringify(VINC_MODELO));
const CHECK = await q(`select conname, pg_get_constraintdef(oid) as def from pg_constraint where conrelid = 'public.staff_schools'::regclass and contype = 'c'`);
for (const r of CHECK) say('CHECK ' + r.conname + ' :: ' + String(r.def).replace(/\s+/g, ' '));
const INSERCOES = await q(`select count(*) as n from pg_policy p join pg_class c on c.oid = p.polrelid where c.relname = 'staff_schools' and p.polcmd in ('a','*')`);
say('POLITICAS_DE_INSERCAO_em_staff_schools=' + INSERCOES[0].n);

const LIVRES = await q(`select email from auth.users where email in ('${PAPEIS[0].local}@${DOMINIO}','${PAPEIS[1].local}@${DOMINIO}')`);
say('EMAILS_JA_EXISTEM=' + LIVRES.length);
const PAPEIS_NO_AR = await q(`select p.role, count(*) as n from public.profiles p where p.role in ('gatekeeper','monitor') group by p.role`);
say('CONTAS_DOS_DOIS_PAPEIS_NO_AR=' + JSON.stringify(PAPEIS_NO_AR));
const ENUM = await q(`select count(*) as n from pg_enum e join pg_type t on t.oid=e.enumtypid where t.typname='account_role' and e.enumlabel in ('gatekeeper','monitor')`);
say('ENUM_TEM_OS_DOIS_PAPEIS=' + ENUM[0].n);

const cred = JSON.parse(readFileSync(CRED, 'utf8'));
const chavesCred = Object.keys(cred);
say('credenciais_chaves_antes=' + chavesCred.length + ' colisiones=' + chavesCred.filter((k) => PAPEIS.some((p) => p.chave === k)).length);
const uidsCred = chavesCred.map((k) => String(cred[k].uid || ''));
const VIVAS = await q(`select id from auth.users where id::text in (${uidsCred.map((u) => `'${u}'`).join(',') || "''"})`);
say('credenciais_que_ainda_resolvem_em_auth_users=' + VIVAS.length + ' de ' + chavesCred.length);
say('cadeias_ficheiro_existe=' + existsSync(CADEIAS));

if (MODO === 'preflight') {
  say('PREFLIGHT_SEM_ESCRITA_FEITO — escrever exige argv[3]=APLICAR');
  writeFileSync(CAPTURA, out.join('\n') + '\n', 'utf8');
  const b = readFileSync(CAPTURA);
  console.log('captura=' + CAPTURA + ' bytes=' + b.length + ' md5=' + crypto.createHash('md5').update(b).digest('hex'));
  process.exit(0);
}

const senhas = PAPEIS.map(() => crypto.randomBytes(18).toString('base64url'));
const criados = [];
for (let i = 0; i < PAPEIS.length; i++) {
  const alvo = PAPEIS[i];
  const r = await admin('/auth/v1/admin/users', {
    method: 'POST',
    body: JSON.stringify({ email: alvo.local + '@' + DOMINIO, password: senhas[i], email_confirm: true, app_metadata: { provider: 'email', providers: ['email'] }, user_metadata: { full_name: alvo.nome } }),
  });
  const uid = r.j?.id || r.j?.user?.id || null;
  say('CRIACAO chave=' + alvo.chave + ' http=' + r.status + ' uid=' + (uid ? p8(uid) : 'nenhum') + ' email_confirmado=' + (r.j?.email_confirmed_at ? 'sim' : 'nao') + (r.j?.message ? ' msg=' + String(r.j.message).slice(0, 80) : ''));
  if (!uid) { say('ABORTA: a criacao da conta ' + alvo.chave + ' nao devolveu uid'); process.exit(1); }
  criados.push({ ...alvo, uid, senha: senhas[i] });
}

for (const c of criados) {
  const r = await admin('/auth/v1/token?grant_type=password', { method: 'POST', headers: { apikey: anon }, body: JSON.stringify({ email: c.local + '@' + DOMINIO, password: c.senha }) });
  c.chain = r.j?.access_token ? r.j : null;
  say('LOGIN chave=' + c.chave + ' http=' + r.status + ' chain=' + (c.chain ? 'sim' : 'nao') + ' access_chars=' + (c.chain ? String(c.chain.access_token).length : 0) + ' expira_em=' + (c.chain?.expires_at || c.chain?.expires_in || 'desconhecido') + (r.j?.error_description ? ' desc=' + String(r.j.error_description).slice(0, 60) : ''));
}

for (const c of criados) {
  const tem = await q(`select id, role, full_name, email from public.profiles where id = '${c.uid}'`);
  if (tem.length === 0) {
    await q(`insert into public.profiles(id,email,full_name,role) values('${c.uid}','${c.local}@${DOMINIO}','${c.nome}','${c.papel}')`);
    say('PERFIL chave=' + c.chave + ' acao=inserido');
  } else if (tem[0].role !== c.papel) {
    await q(`update public.profiles set role='${c.papel}' where id='${c.uid}'`);
    say('PERFIL chave=' + c.chave + ' acao=papel_alterado de=' + tem[0].role + ' para=' + c.papel);
  } else say('PERFIL chave=' + c.chave + ' acao=ja_estava_igual papel=' + tem[0].role);
  say('VINCULO chave=' + c.chave + ' criado=0 — o CHECK da coluna role nao aceita gatekeeper nem monitor, ver staff_schools_role_check acima');
}

const pose = await q(`select p.role, p.id, (select count(*) from public.staff_schools ss where ss.profile_id=p.id) as vinculos from public.profiles p where p.id in ('${criados[0].uid}','${criados[1].uid}')`);
for (const p of pose) say('CONFERENCIA uid=' + p8(p.id) + ' papel=' + p.role + ' vinculos=' + p.vinculos);
const BASEDEPOIS = await q(`select (select count(*) from auth.users) as contas_auth, (select count(*) from public.profiles) as perfis, (select count(*) from public.staff_schools) as vinculos, (select count(*) from public.gate_checkins) as registros from auth.users limit 1`);
say('BASELINE_DEPOIS=' + JSON.stringify(BASEDEPOIS[0]));

const sessao = {};
for (const c of criados) if (c.chain) sessao[c.chave] = { id: c.chain.user?.id || c.uid, email: c.local + '@' + DOMINIO, ...c.chain };
if (existsSync(CADEIAS)) { say('ABORTA: o ficheiro de cadeias ja existe ' + CADEIAS + ' — as contas foram criadas, re-corra a escrita de cadeias a mao'); }
else { writeFileSync(CADEIAS, JSON.stringify(sessao, null, 2) + '\n'); say('CADEIAS_ESCRITAS chaves=' + Object.keys(sessao).join(',') + ' bytes=' + Buffer.byteLength(JSON.stringify(sessao, null, 2))); }

const antes = JSON.stringify(cred);
for (const c of criados) {
  if (cred[c.chave]) { say('ABORTA: a chave ' + c.chave + ' ja existia no ficheiro de credenciais — nada foi sobrescrito'); }
  else cred[c.chave] = { senha: c.senha, desde: new Date().toISOString(), uid: c.uid, email: c.local + '@' + DOMINIO };
}
if (JSON.stringify(cred) !== antes) {
  writeFileSync(CRED + '.antes-sm136', antes, 'utf8');
  writeFileSync(CRED, JSON.stringify(cred, null, 2) + '\n');
  say('CREDENCIAIS_ESCRITAS chaves_depois=' + Object.keys(cred).length + ' backup=existe');
} else say('CREDENCIAIS_INALTERADAS');

g('duas_contas_criadas', criados.length, 2);
g('duas_cadeias_vivas', criados.filter((c) => c.chain).length, 2);
g('dois_papeis_distintos', pose.map((p) => p.role).sort().join(','), 'gatekeeper,monitor');
g('zero_vinculos_criados', pose.map((p) => Number(p.vinculos)).join(','), '0,0');
g('emails_distintos', new Set(criados.map((c) => c.local + '@' + DOMINIO)).size, 2);
g('nada_de_registo_apagado', Number(BASEDEPOIS[0].registros) >= Number(BASE[0].registros), true);
g('crecimento_de_contas', Number(BASEDEPOIS[0].contas_auth) - Number(BASE[0].contas_auth), 2);

say('PORTOES=' + portao.filter((p) => p.ok).length + '/' + portao.length + ' vermelhos=' + JSON.stringify(portao.filter((p) => !p.ok).map((p) => p.nome)));
say(portao.every((p) => p.ok) ? 'MINT_FEITO_VERDE' : 'MINT_COM_VERMELHO');
say('uids_completos=' + criados.map((c) => c.chave + '=' + c.uid).join(' '));
writeFileSync(CAPTURA, out.join('\n') + '\n', 'utf8');
const b = readFileSync(CAPTURA);
console.log('captura=' + CAPTURA + ' bytes=' + b.length + ' md5=' + crypto.createHash('md5').update(b).digest('hex'));
process.exit(portao.every((p) => p.ok) ? 0 : 1);
