// P323 — GRAUS E ALCANCE DAS FORMAS DE LEITURA DA PORTARIA, LIDOS DO BANCO (so leitura). 05/12.
// Porque: o p322 mediu que nenhuma das 9 politicas de students e nenhuma das 8 de classes tem o termo do
// Porteiro, entao a linha que o Porteiro escreve aparece na sua propria tabela sem nome nem turma (o embed
// devolve null sob RLS). Antes de pedir ao dono a frase de uma DDL, as tres formas possiveis de autorizao
// tm de ter custo medido e no lembrado: (a) s papel, (b) papel + escola do vinculo, (c) s os alunos que a
// propria conta registou. A (b) depende de staff_schools, que o p322 contou em 2 linhas na base inteira.
// Regua do zero: cada forma contar um numero; se uma forma contar zero em toda a gente, isso dito e no
// escondido atras dum "depende do vínculo".
// Uso: P323_SUF=smNNNx node scripts/p323-graus-e-alcance-das-formas-de-leitura-da-portaria.mjs <captura-fora-do-repo>
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { sql, DIR } from './c2-lib.mjs';

const SUF = process.env.P323_SUF || '';
if (!/^sm\d+[a-z]$/.test(SUF)) { console.log('ABORTA: P323_SUF exige a forma do precedente (sm + digitos + letra); veio ' + JSON.stringify(SUF)); process.exit(2); }
const CAPTURA = process.argv[2];
if (!CAPTURA) { console.log('ABORTA: falta argv[2] = caminho da captura FORA do repo'); process.exit(2); }
if (CAPTURA.indexOf(DIR) === 0) { console.log('ABORTA: a captura tem de ficar fora do repo'); process.exit(2); }
if (existsSync(CAPTURA)) { console.log('ABORTA: a captura ja existe ' + CAPTURA); process.exit(2); }
const FORA = 'C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a';
const CADEIAS = FORA + '/ah2-sessao-qr-sm136.json';
if (!existsSync(CADEIAS)) { console.log('ABORTA: falta o ficheiro de cadeias ' + CADEIAS); process.exit(2); }
const REGISTO = DIR + '/evidence/p323-formas-de-leitura-' + SUF + '.json';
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
  if (!/^[0-9a-f-]{36}$/.test(s)) throw new Error('ABORTA: uid fora da forma uuid: ' + JSON.stringify(s.slice(0, 40)));
  return "'" + s + "'::uuid";
};

// --- (0) o grau de mesa: sem SELECT para authenticated, a politica sozinha nao abre nada -------------
const graus = await q("select table_name, grantee, string_agg(privilege_type, ',' order by privilege_type) as graus from information_schema.role_table_grants where table_schema = 'public' and table_name in ('students','classes') and grantee in ('anon','authenticated') group by table_name, grantee order by table_name, grantee");
for (const g of graus) say('graus=' + g.table_name + '/' + g.grantee + ' [' + g.graus + ']');
const tem_select = (tabela) => graus.some((g) => g.table_name === tabela && g.grantee === 'authenticated' && g.graus.split(',').includes('SELECT'));
gate('as_duas_mesas_tem_select_para_authenticated', ['classes', 'students'].filter(tem_select), ['classes', 'students']);

// --- (1) quem porta o papel da Portaria e quantos tem vinculo de escola -----------------------------
const papeis = await q("select p.role::text as papel, count(*)::int as contas, count(ss.id)::int as linhas_de_vinculo, count(distinct ss.school_id)::int as escolas_lidas from public.profiles p left join public.staff_schools ss on ss.profile_id = p.id where p.role::text in ('gatekeeper','monitor') group by p.role::text order by p.role::text");
for (const r of papeis) say('papel=' + r.papel + ' contas=' + r.contas + ' linhas_de_vinculo=' + r.linhas_de_vinculo + ' escolas_lidas=' + r.escolas_lidas);
gate('os_papeis_da_portaria_existem_em_profiles', papeis.map((r) => r.papel).sort(), ['gatekeeper', 'monitor']);

// --- (2) a mesa que a Portaria escreve: quantos alunos distintos por conta --------------------------
const SESSOES = JSON.parse(readFileSync(CADEIAS, 'utf8'));
const contas = Object.keys(SESSOES).filter((k) => /gatekeeper|monitor/.test(k)).map((k) => ({ chave: k, uid: SESSOES[k].id || (SESSOES[k].user && SESSOES[k].user.id), email: SESSOES[k].email }));
if (!contas.length) { say('ABORTA: nenhuma conta de Portaria no ficheiro de cadeias'); process.exit(2); }
if (contas.some((c) => !/^[0-9a-f-]{36}$/.test(String(c.uid)))) { say('ABORTA: o uid duma conta do ficheiro de cadeias nao tem a forma uuid - a sonda de alcance nao tem por onde resolver'); process.exit(2); }
const perfil = await q('select id::text as uid, role::text as papel from public.profiles where id in (' + contas.map((c) => lit(c.uid)).join(',') + ') order by role::text, id::text');
for (const r of perfil) say('perfil_lido=' + p8(r.uid) + ' papel=' + r.papel);
gate('cada_uid_da_cadeia_resolve_em_perfil', perfil.length, contas.length);
const geral = await q('select count(*)::int as linhas, count(gatekeeper_id)::int as com_porteiro, count(distinct gatekeeper_id)::int as porteiros_distintos, count(distinct student_id)::int as alunos_distintos from public.gate_checkins');
say('gate_checkins=' + JSON.stringify(geral[0]));
gate('algum_checkin_aponta_um_porteiro', geral[0].com_porteiro > 0, true);
const alcance = {};
for (const c of contas) {
  const b = await q('select count(distinct s.id)::int as alunos from public.students s where exists (select 1 from public.staff_schools ss where ss.profile_id = ' + lit(c.uid) + ' and ss.school_id = s.school_id)');
  const cc = await q('select count(distinct gc.student_id)::int as alunos, count(*)::int as linhas from public.gate_checkins gc where gc.gatekeeper_id = ' + lit(c.uid));
  alcance[c.chave] = { uid: c.uid, papel: (perfil.find((r) => r.uid === c.uid) || {}).papel || null, por_papel: 0, por_vinculo: b[0].alunos, por_registro: cc[0].alunos, linhas_do_porteiro: cc[0].linhas };
  say('alcance=' + c.chave + ' papel=' + alcance[c.chave].papel + ' por_vinculo=' + alcance[c.chave].por_vinculo + ' por_registro=' + alcance[c.chave].por_registro + ' linhas=' + alcance[c.chave].linhas_do_porteiro);
}
const total_alunos = await q('select count(*)::int as alunos from public.students');
say('forma_a_por_papel_alunos=' + total_alunos[0].alunos);
for (const c of contas) alcance[c.chave].por_papel = total_alunos[0].alunos;
gate('a_forma_por_registro_tem_positivo_nas_contas_da_cadeia', contas.filter((c) => alcance[c.chave].por_registro > 0).length, contas.length);
gate('a_peca_so_leu', fora_da_leitura, []);
gate('statements_lidos_sao_os_do_programa', lidas, 1 + 1 + 1 + 1 + contas.length * 2 + 1);

const formas = {
  a_so_papel: { predicado: 'public.is_gatekeeper()', alcance_alunos: total_alunos[0].alunos, custo: 'qualquer conta gatekeeper le a rede inteira de alunos e turmas, sem concessao e sem escola' },
  b_papel_mais_vinculo: { predicado: 'public.is_gatekeeper() and public.bfr_school_in_own_school_scope(school_id)', alcance_por_conta: contas.map((c) => ({ chave: c.chave, alunos: alcance[c.chave].por_vinculo })), custo: 'igual ao molde aplicado na PEN-41 (director/secretary); sem linha em staff_schools nao abre nome nenhum' },
  c_so_o_que_registou: { predicado: 'public.is_gatekeeper() and exists (select 1 from public.gate_checkins gc where gc.student_id = students.id and gc.gatekeeper_id = auth.uid())', alcance_por_conta: contas.map((c) => ({ chave: c.chave, alunos: alcance[c.chave].por_registro, linhas: alcance[c.chave].linhas_do_porteiro })), custo: 'o nome so aparece no registro que a propria conta escreveu; nao alcansa alunos nunca registrados por ela' },
};
const veredito = vermelhos.length ? 'P323_FORMAS_COM_VERMELHO' : 'P323_FORMAS_MEDIDAS';
const registo = {
  peca: 'scripts/p323-graus-e-alcance-das-formas-de-leitura-da-portaria.mjs', em: new Date().toISOString(), sufixo: SUF,
  emissor_bytes: Buffer.byteLength(fonte, 'utf8'), emissor_md5: md5(fonte),
  graus, papeis, gate_checkins: geral[0], total_alunos: total_alunos[0].alunos, alcance, formas,
  leitura: { statements: lidas, fora_da_leitura }, portoes: nport, lista_de_vermelhos: vermelhos, veredito,
  o_que_prova: 'os graus de students e classes para anon e authenticated lidos em information_schema; quantas contas ha em cada papel da Portaria e quantas linhas de staff_schools e escolas distintas cada papel tem; as linhas, os portes com gatekeeper_id preenchido, os porteiros e os alunos distintos de gate_checkins; para cada conta da cadeia o numero de alunos que cada uma das tres formas lhe daria',
  o_que_NAO_prova: 'nada no browser e nenhuma chamada como authenticated - os alcances foram contados pelo privilegio do operador do preflight, pela definicao de cada predicado, e nao pela sessao do papel; que alguma das tres formas seja a desejada (a peca conta, o dono decide); o ar continua nos mesmos bytes, nenhuma politica ou grant foi criado, alterado ou apagado por esta corrida',
};
writeFileSync(REGISTO, JSON.stringify(registo, null, 2) + '\n');
say('REGISTO=' + REGISTO.replace(DIR + '/', '') + ' bytes=' + Buffer.byteLength(JSON.stringify(registo, null, 2)));
say('PORTOES=' + nport + ' vermelhos=' + JSON.stringify(vermelhos));
say(veredito);
writeFileSync(CAPTURA, LINHAS.join('\n') + '\n');
say('captura=' + CAPTURA + ' bytes=' + Buffer.byteLength(LINHAS.join('\n') + '\n') + ' md5=' + md5(LINHAS.join('\n') + '\n'));
process.exit(vermelhos.length ? 1 : 0);
