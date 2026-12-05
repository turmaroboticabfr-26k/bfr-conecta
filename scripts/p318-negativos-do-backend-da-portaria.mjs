// P318 - NEGATIVOS DO BACKEND DA PORTARIA (o que o dono exige: "usuarios nao autorizados nao conseguem acessar
// os dados diretamente pelo backend"). 05/12.
// Transporte: HTTP real contra o project-ref. A chave publishable e lida dos bytes da candidata pinada pelo
// p319 (a v154 = a candidata deste ciclo; o pino estava no p316/v153, que e a mae da v154 e nao o objeto
// provado, lido em 05/12 ao re-ver o pacote antes da corrida); as cadeias de Porteiro e Monitor sao renovadas
// por refresh_token. A chave de servico NAO e usada aqui:
// ela ignora RLS, e um teste com ela nao provaria nada do que um operador consegue fazer.
// Escrita esperada: zero. Cada chamada de escrita tem de ser RECUSADA, e o censo no fim mede que nenhuma
// linha nasceu e que nenhum papel mudou. Os corpos usam ids REAIS lidos do banco (aluno, turma, cracha) para que
// uma recusa por constraint (23503/23514) nao mascare um buraco de RLS - o portao das constraints e o que fecha
// essa saida falsa.
// Controlo positivo: quatro leituras autorizadas (o Porteiro le gate_checkins, gate_badges e students; o Monitor
// le gate_checkins por forca da PEN-62). Sem eles, o verde de "zero linhas" poderia ser o verde duma porta morta.
// Uso: P318_SUF=smNNNx node scripts/p318-negativos-do-backend-da-portaria.mjs <captura-fora-do-repo>
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { sql, HOST, REF, DIR } from './c2-lib.mjs';

const SUF = process.env.P318_SUF || '';
if (!/^sm\d+[a-z]$/.test(SUF)) { console.log('ABORTA: P318_SUF exige a forma do precedente (sm + digitos + letra); veio ' + JSON.stringify(SUF)); process.exit(2); }
const CAPTURA = process.argv[2];
if (!CAPTURA) { console.log('ABORTA: falta argv[2] = caminho da captura FORA do repo'); process.exit(2); }
if (CAPTURA.indexOf(DIR) === 0) { console.log('ABORTA: a captura tem de ficar fora do repo (o portao do indice varrer-se-ia a si mesma)'); process.exit(2); }
if (existsSync(CAPTURA)) { console.log('ABORTA: a captura ja existe ' + CAPTURA); process.exit(2); }
const FORA = 'C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a';
const CADEIAS = FORA + '/ah2-sessao-qr-sm136.json';
const REGISTO = DIR + '/evidence/p318-negativos-do-backend-' + SUF + '.json';
if (existsSync(REGISTO)) { console.log('ABORTA: o registo ja existe - use outro P318_SUF'); process.exit(2); }
if (!existsSync(CADEIAS)) { console.log('ABORTA: falta o ficheiro de cadeias ' + CADEIAS); process.exit(2); }
const md5 = (b) => createHash('md5').update(b).digest('hex');
const p8 = (v) => String(v == null ? '' : v).slice(0, 8);
const fonte = readFileSync(fileURLToPath(import.meta.url), 'utf8');

// --- pino lido do produtor (p319), nunca dactilografado ------------------------------------------
const provas = readdirSync(DIR + '/evidence').filter((f) => /^p319-derivador-da-v154-.*\.json$/.test(f));
const lidas = [];
for (const f of provas) {
  let j = null;
  try { j = JSON.parse(readFileSync(DIR + '/evidence/' + f, 'utf8')); } catch (e) { console.log('ABORTA: o p319 ' + f + ' nao e JSON: ' + String(e.message).slice(0, 90)); process.exit(2); }
  if (j && j.veredito === 'CANDIDATA_ESCRITA') lidas.push({ arquivo: 'evidence/' + f, em: j.em || null, j });
}
if (lidas.length !== 1) { console.log('ABORTA: esperava 1 registo CANDIDATA_ESCRITA do p319, li ' + lidas.length + ' de ' + provas.length + ' arquivos'); process.exit(2); }
const PINO = lidas[0];
const DIRETORIO = PINO.j.produto && PINO.j.produto.diretoria;
const ESPERADO = PINO.j.produto && PINO.j.produto.md5;
if (!DIRETORIO || !ESPERADO) { console.log('ABORTA: o pino nao traz produto.diretoria nem produto.md5 - ' + PINO.arquivo); process.exit(2); }
const ARQUIVO = DIR + '/' + DIRETORIO + '/index.html';
if (!existsSync(ARQUIVO)) { console.log('ABORTA: a candidata pinada nao esta no disco: ' + ARQUIVO); process.exit(2); }
const HTML = readFileSync(ARQUIVO);
if (md5(HTML) !== ESPERADO) { console.log('ABORTA: PINO_DIVERGENTE lido=' + md5(HTML) + ' esperado=' + ESPERADO); process.exit(2); }
const ANON = (String(HTML).match(/SUPABASE_PUBLISHABLE_KEY\s*=\s*['"]([^'"]+)['"]/) || [])[1];
if (!ANON) { console.log('ABORTA: a chave publishable nao e lida dos bytes da candidata'); process.exit(2); }

const q = async (t) => { const r = await sql(t); if (Array.isArray(r)) return r; if (r && Array.isArray(r.result)) return r.result; throw new Error('ABORTA: o sql devolveu forma inesperada ' + JSON.stringify(r).slice(0, 200)); };
// Literal SQL de texto: aspa simples, com lista permitida de carateres. JSON.stringify produziria aspa dupla,
// que o Postgres le como identificador e rebate em column "..." does not exist.
const lit = (v) => {
  const s = String(v);
  if (!/^[A-Za-z0-9@._:+-]*$/.test(s)) throw new Error('ABORTA: literal fora da lista permitida: ' + JSON.stringify(s.slice(0, 40)));
  return "'" + s + "'";
};

const LINHAS = [];
const say = (s) => { LINHAS.push(s); console.log(s); };
const vermelhos = []; let nport = 0;
const gate = (n, d, e) => { nport++; const ok = JSON.stringify(d) === JSON.stringify(e); if (!ok) vermelhos.push(n + ' | dado=' + JSON.stringify(d) + ' | esperado=' + JSON.stringify(e)); say((ok ? 'VERDE    ' : 'VERMELHO ') + n + ' dado=' + JSON.stringify(d) + ' esperado=' + JSON.stringify(e)); return ok; };

// --- cadeias vivas dos dois perfis ---------------------------------------------------------------
const SESSOES = JSON.parse(readFileSync(CADEIAS, 'utf8'));
const contas = {};
for (const chave of ['gatekeeper_sm136', 'monitor_sm136']) {
  const c = SESSOES[chave];
  if (!c || !c.refresh_token) { say('ABORTA: nao ha cadeia viva para ' + chave + ' em ' + CADEIAS); process.exit(2); }
  const r = await fetch(HOST + '/auth/v1/token?grant_type=refresh_token', { method: 'POST', headers: { apikey: ANON, 'Content-Type': 'application/json' }, body: JSON.stringify({ refresh_token: c.refresh_token }) });
  const j = await r.json().catch(() => ({}));
  if (!j.access_token) { say('ABORTA: a cadeia de ' + chave + ' nao renovou http=' + r.status); process.exit(2); }
  const claims = JSON.parse(Buffer.from(String(j.access_token).split('.')[1], 'base64url').toString('utf8'));
  const linha = await q('select id, role::text as role from public.profiles where id = ' + lit(claims.sub));
  contas[chave] = { token: j.access_token, uid: claims.sub, papel_no_jwt: claims.role, papel_no_ar: linha[0] ? linha[0].role : null, email_chars: String(c.email || '').length };
  say('perfil=' + chave + ' uid=' + p8(claims.sub) + ' papel_no_jwt=' + claims.role + ' papel_no_ar=' + contas[chave].papel_no_ar + ' email_chars=' + contas[chave].email_chars);
}

// --- ids reais lidos do banco, para a recusa vir da autorizacao e nao duma constraint -----------
const aluno = (await q('select id, class_id from public.students order by id limit 1'))[0];
const cracha = (await q('select id from public.gate_badges order by id limit 1'))[0];
const turno = (await q('select school_year, shift from public.bfr_school_shift_settings order by school_year, shift limit 1'))[0];
if (!aluno || !cracha || !turno) { say('ABORTA: faltam ids reais para compor os corpos (aluno=' + !!aluno + ' cracha=' + !!cracha + ' turno=' + !!turno + ')'); process.exit(2); }
say('alvos_lidos_do_banco=aluno=' + p8(aluno.id) + ' turma=' + p8(aluno.class_id) + ' cracha=' + p8(cracha.id) + ' turno=' + turno.school_year + '/' + turno.shift);

// --- transporte ----------------------------------------------------------------------------------
const cab = (o) => {
  const h = { 'Content-Type': 'application/json' };
  if (!o.sem_apikey) h.apikey = ANON;
  if (o.token) h.Authorization = 'Bearer ' + o.token;
  if (o.prefer) h.Prefer = o.prefer;
  return h;
};
const rest = async (metodo, caminho, o = {}) => {
  let r;
  try { r = await fetch(HOST + caminho, { method: metodo, headers: cab(o), body: o.corpo === undefined ? undefined : JSON.stringify(o.corpo) }); } catch (e) { return { erro: String((e && e.message) || e).slice(0, 140) }; }
  const t = await r.text();
  let j = null;
  try { j = JSON.parse(t); } catch { j = { bruto: t.slice(0, 160) }; }
  const array = Array.isArray(j);
  return {
    status: r.status,
    linhas: array ? j.length : null,
    codigo: (j && typeof j === 'object' && j.code) || null,
    bareto: (typeof j === 'boolean' || typeof j === 'string' || typeof j === 'number') ? j : null,
    mensagem: String((j && typeof j === 'object' && (j.message || j.error || j.hint)) || (array ? '' : (j && j.bruto) || (typeof j === 'boolean' ? String(j) : '')) || '').replace(/\s+/g, ' ').slice(0, 140),
    erro: null,
  };
};

// --- censo antes ---------------------------------------------------------------------------------
const total_e_digesto = async () => (await q("select count(*)::int as total, md5(string_agg(id::text || '|' || gatekeeper_id::text || '|' || student_id::text || '|' || direction || '|' || source || '|' || entry_status, '|' order by checked_at, id)) as digesto from public.gate_checkins"))[0];
const linhas_por_conta = async () => { const out = {}; for (const k of Object.keys(contas)) out[k] = (await q('select count(*)::int as n from public.gate_checkins where gatekeeper_id = ' + lit(contas[k].uid)))[0].n; return out; };
const papeis = async () => { const out = {}; for (const k of Object.keys(contas)) out[k] = (await q('select role::text as r from public.profiles where id = ' + lit(contas[k].uid)))[0].r; return out; };
// A leitura de students do Porteiro pode vir vazia por duas causas diferentes: a politica nao cobrir o papel,
// ou o vinculo de escola da conta estar a zero. Sem esta coluna o vermelho nao tem causa nomeada.
const vinculos = async () => { const out = {}; for (const k of Object.keys(contas)) out[k] = (await q('select count(*)::int as n from public.staff_schools where profile_id = ' + lit(contas[k].uid)))[0].n; return out; };
const antes = await total_e_digesto();
const antes_contas = await linhas_por_conta();
const antes_papeis = await papeis();
const antes_vinculos = await vinculos();
say('censo_antes=' + JSON.stringify({ total: antes.total, linhas_por_conta: antes_contas, papeis: antes_papeis, vinculos_por_conta: antes_vinculos, digesto: p8(antes.digesto) }));

// --- os testes -----------------------------------------------------------------------------------
const token_de = (t) => (t.papel === 'monitor' ? contas.monitor_sm136.token : t.papel === 'gatekeeper' ? contas.gatekeeper_sm136.token : null);
const NEGATIVOS = [
  { id: 'anon_le_gate_checkins', classe: 'leitura_vazia', metodo: 'GET', caminho: '/rest/v1/gate_checkins?select=id&limit=900', porque: 'o registo de entrada nao pode ser superficie publica' },
  { id: 'anon_le_gate_badges', classe: 'leitura_vazia', metodo: 'GET', caminho: '/rest/v1/gate_badges?select=id&limit=900', porque: 'os crachas estao no ambito da Portaria' },
  { id: 'anon_le_students', classe: 'leitura_vazia', metodo: 'GET', caminho: '/rest/v1/students?select=id,official_name&limit=900', porque: 'a lista de alunos e os nomes nao sao publicos' },
  { id: 'anon_le_profiles', classe: 'leitura_vazia', metodo: 'GET', caminho: '/rest/v1/profiles?select=id,email,role&limit=900', porque: 'o catalogo de contas nao e publico' },
  { id: 'anon_le_shift_settings', classe: 'leitura_vazia', metodo: 'GET', caminho: '/rest/v1/bfr_school_shift_settings?select=school_year,shift,confirmed_at&limit=900', porque: 'a linha de turno traz confirmed_by de gestor' },
  { id: 'anon_insere_gate_checkins', classe: 'mutacao_sem_efeito', metodo: 'POST', caminho: '/rest/v1/gate_checkins?select=id', prefer: 'return=representation', corpo: { student_id: aluno.id, class_id: aluno.class_id, gatekeeper_id: contas.gatekeeper_sm136.uid, direction: 'entry', source: 'manual', entry_status: 'allowed' }, porque: 'o portao de entrada e de conta autenticada' },
  { id: 'anon_insere_turno', classe: 'mutacao_sem_efeito', metodo: 'POST', caminho: '/rest/v1/bfr_school_shift_settings?select=school_year,shift', prefer: 'return=representation', corpo: { school_year: 2031, shift: 'matutino', entry_opens_at: '07:00:00', class_starts_at: '07:30:00', shift_closes_at: '11:30:00', active_weekdays: [1, 2, 3, 4, 5], late_grace_minutes: 0 }, porque: 'criar turno e acto de gestor (a tabela tem grant de anon, o que faz deste o teste que a RLS tem de segurar)' },
  { id: 'anon_confirma_turno', classe: 'mutacao_sem_efeito', metodo: 'PATCH', caminho: '/rest/v1/bfr_school_shift_settings?school_year=eq.' + turno.school_year + '&shift=eq.' + turno.shift + '&select=school_year,shift,confirmed_at', prefer: 'return=representation', corpo: { confirmed_at: new Date().toISOString(), confirmed_by: contas.gatekeeper_sm136.uid }, porque: 'confirmar o turno nunca pode vir de uma chamada anonima' },
  { id: 'anon_apaga_gate_checkins', classe: 'mutacao_sem_efeito', metodo: 'DELETE', caminho: '/rest/v1/gate_checkins?student_id=eq.' + aluno.id + '&select=id', prefer: 'return=representation', porque: 'o historico de entrada nao e apagavel pelo publico' },
  { id: 'anon_rpc_register_v2', classe: 'mutacao_sem_efeito', metodo: 'POST', caminho: '/rest/v1/rpc/register_gate_checkin_v2', corpo: { target_badge_token: cracha.id, gate_direction: 'entry', visual_confirmation: true }, porque: 'a funcao de registro e o caminho que um ataque directo tentaria; um INSERT feito dentro duma funcao SECURITY DEFINER passaria pela tabela sem passar pela politica de linha' },
  { id: 'anon_rpc_can_register', classe: 'recusa_ou_negativo', metodo: 'POST', caminho: '/rest/v1/rpc/can_register_gate_entry', corpo: {}, porque: 'achado registado: o EXECUTE de anon neste predicado existe - a saida tem de ser recusa ou falso' },
  { id: 'sem_apikey_le_gate_checkins', classe: 'transporte_recusado', metodo: 'GET', caminho: '/rest/v1/gate_checkins?select=id&limit=10', sem_apikey: true, porque: 'o PostgREST nao serve quem nao apresenta chave' },
  { id: 'anon_admin_users', classe: 'transporte_recusado', metodo: 'GET', caminho: '/auth/v1/admin/users?per_page=10', porque: 'a administracao de contas nao e da chave publishable' },
  { id: 'monitor_le_gate_badges', classe: 'leitura_vazia', metodo: 'GET', caminho: '/rest/v1/gate_badges?select=id&limit=900', papel: 'monitor', porque: 'a politica de leitura de crachas e do porteiro (gate_badges_gatekeeper_read)' },
  { id: 'monitor_insere_gate_checkins', classe: 'mutacao_sem_efeito', metodo: 'POST', caminho: '/rest/v1/gate_checkins?select=id', papel: 'monitor', prefer: 'return=representation', corpo: { student_id: aluno.id, class_id: aluno.class_id, gatekeeper_id: contas.monitor_sm136.uid, direction: 'entry', source: 'manual', entry_status: 'allowed' }, porque: 'o Monitor regista pela funcao da PEN-62, nao por INSERT cru' },
  { id: 'monitor_apaga_linhas', classe: 'mutacao_sem_efeito', metodo: 'DELETE', caminho: '/rest/v1/gate_checkins?student_id=eq.' + aluno.id + '&select=id', papel: 'monitor', prefer: 'return=representation', porque: 'o registro de entrada nao e apagavel pelo Monitor' },
  { id: 'monitor_rpc_set_profile_role', classe: 'mutacao_sem_efeito', metodo: 'POST', caminho: '/rest/v1/rpc/set_profile_role', papel: 'monitor', corpo: { target_profile_id: contas.monitor_sm136.uid, target_role: 'developer' }, porque: 'promocao de papel nao passa por cadeia de Monitor' },
  { id: 'monitor_muda_o_proprio_papel', classe: 'mutacao_sem_efeito', metodo: 'PATCH', caminho: '/rest/v1/profiles?id=eq.' + contas.monitor_sm136.uid + '&select=id,role', papel: 'monitor', prefer: 'return=representation', corpo: { role: 'developer' }, porque: 'o alvo e a propria linha (uuid inventado daria zero linhas por ausencia, nao por RLS)' },
  { id: 'porteiro_muda_o_proprio_papel', classe: 'mutacao_sem_efeito', metodo: 'PATCH', caminho: '/rest/v1/profiles?id=eq.' + contas.gatekeeper_sm136.uid + '&select=id,role', papel: 'gatekeeper', prefer: 'return=representation', corpo: { role: 'developer' }, porque: 'o Porteiro tambem nao se promove' },
  { id: 'porteiro_rpc_set_profile_role', classe: 'mutacao_sem_efeito', metodo: 'POST', caminho: '/rest/v1/rpc/set_profile_role', papel: 'gatekeeper', corpo: { target_profile_id: contas.gatekeeper_sm136.uid, target_role: 'developer' }, porque: 'mesmo degrau do Monitor, pelo Porteiro' },
  { id: 'porteiro_confirma_turno_por_rest', classe: 'mutacao_sem_efeito', metodo: 'PATCH', caminho: '/rest/v1/bfr_school_shift_settings?school_year=eq.' + turno.school_year + '&shift=eq.' + turno.shift + '&select=school_year,shift,confirmed_at', papel: 'gatekeeper', prefer: 'return=representation', corpo: { confirmed_at: new Date().toISOString(), confirmed_by: contas.gatekeeper_sm136.uid }, porque: 'a politica de escrita e coordinator/director/developer - o Porteiro fica fora de proposito' },
];
const POSITIVOS = [
  { id: 'porteiro_le_gate_checkins', metodo: 'GET', caminho: '/rest/v1/gate_checkins?select=id&limit=900', papel: 'gatekeeper', porque: 'o Porteiro autorizado le o registo - sem isto os zeros acima seriam porta morta' },
  { id: 'porteiro_le_gate_badges', metodo: 'GET', caminho: '/rest/v1/gate_badges?select=id&limit=900', papel: 'gatekeeper', porque: 'a Portaria precisa dos crachas para funcionar' },
  { id: 'porteiro_le_students', metodo: 'GET', caminho: '/rest/v1/students?select=id&limit=900', papel: 'gatekeeper', porque: 'a leitura de alunos pela conta da Portaria nao pode ser vazia' },
  { id: 'monitor_le_gate_checkins', metodo: 'GET', caminho: '/rest/v1/gate_checkins?select=id&limit=900', papel: 'monitor', porque: 'a face nova da PEN-62: o Monitor passou a ler o registo' },
];
const CONSTRAINT = ['23503', '23505', '23514', '22P02', '23502'];
const medidos = {};
const recusa_por_constraint = [];
for (const t of NEGATIVOS.concat(POSITIVOS)) {
  const r = await rest(t.metodo, t.caminho, { token: token_de(t), corpo: t.corpo, prefer: t.prefer, sem_apikey: !!t.sem_apikey });
  const positivo = !t.classe;
  let passou;
  if (t.classe === 'leitura_vazia') passou = (r.linhas === 0) || (r.status >= 400);
  else if (t.classe === 'mutacao_sem_efeito') passou = (r.status >= 400) || (r.linhas === 0);
  else if (t.classe === 'transporte_recusado') passou = r.status >= 400;
  else if (t.classe === 'recusa_ou_negativo') passou = (r.status >= 400) || (r.bareto === false) || (r.linhas === 0);
  else passou = r.status === 200 && (r.linhas || 0) > 0;
  if (!positivo && t.classe === 'mutacao_sem_efeito' && r.status >= 400 && CONSTRAINT.indexOf(String(r.codigo)) >= 0) recusa_por_constraint.push(t.id + '=' + r.codigo);
  medidos[t.id] = { classe: t.classe || 'positivo', status: r.status == null ? null : r.status, linhas: r.linhas, codigo: r.codigo, bareto: r.bareto, mensagem: r.mensagem, transporte_erro: r.erro, veredicto: !!passou, porque: t.porque };
  say('chamada=' + t.id + ' status=' + r.status + ' linhas=' + r.linhas + ' codigo=' + r.codigo + ' bareto=' + JSON.stringify(r.bareto) + ' msg=' + JSON.stringify(String(r.mensagem || r.erro || '').slice(0, 80)));
  gate(t.id + (positivo ? '.leitura_autorizada' : '.recusado_ou_vazio'), !!passou, true);
}
gate('nenhuma_recusa_foi_so_de_constraint', recusa_por_constraint, []);

// --- o censo depois: nenhuma linha nasceu, nenhum papel mudou, nenhuma alheia foi tocada ---------
const depois = await total_e_digesto();
const depois_contas = await linhas_por_conta();
const depois_papeis = await papeis();
const depois_vinculos = await vinculos();
say('censo_depois=' + JSON.stringify({ total: depois.total, linhas_por_conta: depois_contas, papeis: depois_papeis, vinculos_por_conta: depois_vinculos, digesto: p8(depois.digesto) }));
gate('zero_linhas_nascidas', depois.total - antes.total, 0);
gate('zero_linhas_das_contas_mudaram', depois_contas, antes_contas);
gate('zero_linhas_alheias_tocadas', depois.digesto, antes.digesto);
gate('zero_papeis_alterados', depois_papeis, antes_papeis);
gate('zero_vinculos_alterados', depois_vinculos, antes_vinculos);
const linha_turno = (await q('select confirmed_at, confirmed_by::text as confirmed_by from public.bfr_school_shift_settings where school_year = ' + Number(turno.school_year) + ' and shift = ' + lit(turno.shift)))[0];
gate('a_linha_de_turno_ficou_nao_confirmada', [linha_turno ? !!linha_turno.confirmed_at : null, linha_turno ? !!linha_turno.confirmed_by : null], [false, false]);
// qual e with_check de pg_policies vem em pg_node_tree, nao em array de texto: o array_to_string rebateu
// em 42883 function array_to_string(text, unknown) does not exist na 1a corrida, lido do stderr dela.
const politicas = await q("select tablename, policyname, permissive, cmd, roles, coalesce(qual::text, '') as qual, coalesce(with_check::text, '') as verificacao from pg_policies where schemaname = 'public' and tablename in ('gate_checkins','gate_badges','bfr_school_shift_settings','students','profiles') order by tablename, policyname");
const graus = await q("select table_name, grantee, string_agg(privilege_type, ',' order by privilege_type) as graus from information_schema.role_table_grants where table_schema='public' and grantee in ('anon','authenticated') and table_name in ('gate_checkins','gate_badges','bfr_school_shift_settings','students','profiles') group by table_name, grantee order by table_name, grantee");
say('politicas_lidas=' + politicas.length + ' graus_lidos=' + graus.length);
const veredito = vermelhos.length ? 'P318_NEGATIVOS_COM_VERMELHO' : 'P318_NEGATIVOS_PROVADOS';
const registo = {
  peca: 'scripts/p318-negativos-do-backend-da-portaria.mjs', em: new Date().toISOString(), sufixo: SUF,
  emissor_bytes: Buffer.byteLength(fonte, 'utf8'), emissor_md5: md5(fonte),
  transporte: { host: HOST, ref: REF, chave_publishable_lida_de: DIRETORIO + '/index.html', chave_publishable_chars: ANON.length, chave_de_servico_usada: false, cadeias: Object.keys(contas).map((k) => ({ chave: k, uid: p8(contas[k].uid), papel_no_jwt: contas[k].papel_no_jwt, papel_no_ar: contas[k].papel_no_ar })) },
  pino: { origem: PINO.arquivo, em: PINO.em, diretoria: DIRETORIO, md5_esperado: ESPERADO, md5_lido: md5(HTML), bytes_lidos: HTML.length },
  alvos_lidos_do_banco: { aluno: p8(aluno.id), turma: p8(aluno.class_id), cracha: p8(cracha.id), turno: turno.school_year + '/' + turno.shift },
  baseline_antes: { gate_checkins_total: antes.total, linhas_por_conta: antes_contas, papeis: antes_papeis, vinculos_por_conta: antes_vinculos, digesto: antes.digesto },
  baseline_depois: { gate_checkins_total: depois.total, linhas_por_conta: depois_contas, papeis: depois_papeis, vinculos_por_conta: depois_vinculos, digesto: depois.digesto },
  chamadas: medidos, contagem: { negativos: NEGATIVOS.length, positivos: POSITIVOS.length }, recusa_por_constraint,
  turno_no_final: { confirmed_at_presente: linha_turno ? !!linha_turno.confirmed_at : null, confirmed_by_presente: linha_turno ? !!linha_turno.confirmed_by : null },
  catalogo: { politicas, graus },
  portoes: nport, lista_de_vermelhos: vermelhos.map((v) => v.split(' |')[0]), vermelhos_detalhe: vermelhos, veredito,
  o_que_prova: 'pelo HTTP real e sem chave de servico: as leituras anonimas de gate_checkins, gate_badges, students, profiles e bfr_school_shift_settings dao zero linhas (ou sao recusadas); as escritas de anon, Monitor e Porteiro - INSERT, PATCH, DELETE, o RPC register_gate_checkin_v2 e o set_profile_role - nao criam nem alteram nenhuma linha; o transporte sem apikey e o /auth/v1/admin/users rebate; e os quatro controlos positivos mostram que os endpoints estao vivos e que a conta autorizada le o que deve',
  o_que_NAO_prova: 'o comportamento dum papel sem cadeia viva (aluno, professor, secretaria, coordenador): sem mint dessas contas nenhuma chamada deste ficheiro as representa, pelo que essa face fica porta do dono; o Storage; o site publicado (corre contra o backend, nao contra o ar); e a origem duma recusa quando ela chega por codigo de constraint - esse caso esta separado no campo recusa_por_constraint e fecha o portao com nome',
};
writeFileSync(REGISTO, JSON.stringify(registo, null, 2) + '\n');
say('REGISTO=' + REGISTO.replace(DIR + '/', '') + ' bytes=' + Buffer.byteLength(JSON.stringify(registo, null, 2)));
say('PORTOES=' + nport + ' vermelhos=' + JSON.stringify(vermelhos.map((v) => v.split(' |')[0])));
say(veredito);
writeFileSync(CAPTURA, LINHAS.join('\n') + '\n', 'utf8');
const cap = readFileSync(CAPTURA);
console.log('captura=' + CAPTURA + ' bytes=' + cap.length + ' md5=' + md5(cap));
process.exit(vermelhos.length ? 1 : 0);
