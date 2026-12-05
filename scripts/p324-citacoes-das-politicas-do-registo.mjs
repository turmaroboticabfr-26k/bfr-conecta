// P324 — AS POLITICAS DO REGISTO CITEM A MESA DOS ALUNOS? LER O QUE EXISTE ANTES DE ESCREVER A CANDIDATA PEN-64 (so leitura). 05/12.
// Porque: a p323 mediu as tres formas de abrir nome e turma na listagem da Portaria e a mais estreita (a c) e um
// predicado que, para saber se um aluno pertence ao proprio registro, tem de consultar gate_checkins DENTRO duma
// politica de students. Em Postgres a subconsulta duma politica corre como o usuario da sessao e, portanto, obedece
// as politicas da mesa consultada. Se alguma politica de gate_checkins citar students, o ciclo fecha e a sessao rebate
// com recursao; se nao citar, a via inline e segura mas passa a ser a primeira do genero neste esquema.
// A resposta nao se lembra: le-se o catalogo e procura-se a mesa como token inteiro, com a fixtura que prova que o
// varredor dispara. Mede-se tambem o definidor (prosecdef) dos predicados da casa, porque o molde da PEN-62 e funcao
// SECURITY DEFINER + GRANT + politica, e os dois nomes novos tem de nao existir ainda no banco.
// Uso: P324_SUF=smNNNx node scripts/p324-citacoes-das-politicas-do-registo.mjs <captura-fora-do-repo>
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { sql, DIR } from './c2-lib.mjs';

const SUF = process.env.P324_SUF || '';
if (!/^sm\d+[a-z]$/.test(SUF)) { console.log('ABORTA: P324_SUF exige a forma do precedente (sm + digitos + letra); veio ' + JSON.stringify(SUF)); process.exit(2); }
const CAPTURA = process.argv[2];
if (!CAPTURA) { console.log('ABORTA: falta argv[2] = caminho da captura FORA do repo'); process.exit(2); }
if (CAPTURA.indexOf(DIR) === 0) { console.log('ABORTA: a captura tem de ficar fora do repo'); process.exit(2); }
if (existsSync(CAPTURA)) { console.log('ABORTA: a captura ja existe ' + CAPTURA); process.exit(2); }
const REGISTO = DIR + '/evidence/p324-citacoes-das-politicas-' + SUF + '.json';
if (existsSync(REGISTO)) { console.log('ABORTA: o registo ja existe ' + REGISTO); process.exit(2); }
const md5 = (b) => createHash('md5').update(b).digest('hex');
const fonte = readFileSync(fileURLToPath(import.meta.url), 'utf8');

const MESAS = ['classes', 'gate_checkins', 'students'];
const CASAS = ['bfr_can_manage_student_directory', 'bfr_pedagogical_can_manage_student', 'bfr_school_in_own_school_scope', 'is_gatekeeper', 'is_monitor', 'is_staff'];
const NOVOS = ['bfr_gate_registered_student', 'bfr_gate_registered_class'];

const LINHAS = [];
const say = (s) => { LINHAS.push(s); console.log(s); };
const vermelhos = []; let nport = 0;
const gate = (n, d, e) => { nport++; const ok = JSON.stringify(d) === JSON.stringify(e); if (!ok) vermelhos.push(n + ' | dado=' + JSON.stringify(d) + ' | esperado=' + JSON.stringify(e)); say((ok ? 'VERDE    ' : 'VERMELHO ') + n + ' dado=' + JSON.stringify(d) + ' esperado=' + JSON.stringify(e)); return ok; };

let lidas = 0; const fora_da_leitura = [];
const q = async (t) => {
  const cav = String(t).trim().toLowerCase();
  if (!cav.startsWith('select') && !cav.startsWith('with')) fora_da_leitura.push(cav.slice(0, 8));
  lidas++;
  const r = await sql(t);
  if (Array.isArray(r)) return r;
  if (r && Array.isArray(r.result)) return r.result;
  throw new Error('ABORTA: o sql devolveu forma inesperada ' + JSON.stringify(r).slice(0, 200));
};
const cita = (texto, nomes, mesa_propria) => {
  const tokens = (' ' + String(texto) + ' ').toLowerCase().split(/[^a-z0-9_]+/).filter(Boolean);
  return nomes.filter((n) => n !== mesa_propria && tokens.includes(n.toLowerCase())).sort();
};

// --- (0) o vocabulario de mesas: a lista nao se dactilografa, le-se -------------
const mesas = (await q("select table_name as nome from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE' order by table_name")).map((r) => r.nome);
say('mesas_no_esquema=' + mesas.length);

// --- (1) as politicas das tres mesas com a citacao por token inteiro -------------
const licores = MESAS.map((m) => "'" + m + "'").join(',');
const aplanar = (t) => String(t == null ? '' : t).replace(/\s+/g, ' ').trim();
const politicas = await q("select tablename, policyname, cmd, qual, with_check from pg_policies where schemaname = 'public' and tablename in (" + licores + ') order by tablename, policyname');
for (const p of politicas) {
  p.qual = aplanar(p.qual);
  p.verificacao = aplanar(p.with_check);
  delete p.with_check;
  p.citacoes = cita(p.qual + ' ' + p.verificacao, mesas, p.tablename);
  say('politica=' + p.tablename + '/' + p.policyname + ' cmd=' + p.cmd + ' cita=[' + p.citacoes.join(',') + ']');
}
const por_mesa = MESAS.map((m) => m + '=' + politicas.filter((p) => p.tablename === m).length).join(' ');
say('politicas_lidas=' + politicas.length + ' ' + por_mesa);
const reg_cita_alunos = politicas.filter((p) => p.tablename === 'gate_checkins' && p.citacoes.includes('students')).map((p) => p.policyname);
const reg_cita_turmas = politicas.filter((p) => p.tablename === 'gate_checkins' && p.citacoes.includes('classes')).map((p) => p.policyname);
say('gate_checkins_cita_students=' + JSON.stringify(reg_cita_alunos));
say('gate_checkins_cita_classes=' + JSON.stringify(reg_cita_turmas));

// --- (2) os predicados da casa: quem e SECURITY DEFINER e o que carregam de search_path -------------
const alvo = CASAS.concat(NOVOS);
const funcoes = await q("select p.proname as nome, p.prosecdef as definidor, coalesce(array_to_string(p.proconfig, ','), '') as configuracao, (select count(*)::int from pg_proc p2 where p2.proname = p.proname) as sobrecargas from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname in (" + alvo.map((f) => "'" + f + "'").join(',') + ') group by p.oid order by p.proname');
for (const f of funcoes) say('funcao=' + f.nome + ' definidor=' + f.definidor + ' config=' + JSON.stringify(f.configuracao) + ' sobrecargas=' + f.sobrecargas);
const lidos_nomes = funcoes.map((f) => f.nome);
gate('os_predicados_da_casa_resolvem_em_pg_proc', CASAS.filter((n) => lidos_nomes.includes(n)), CASAS);

// --- (3) os dois nomes que a candidata pretende criar nao podem existir -------------
gate('os_dois_nomes_novos_nao_estao_usados', NOVOS.filter((n) => lidos_nomes.includes(n)), []);

// --- fixtura do varredor: sem positivo medido a predicacao de ausencia nao vale -------------
const FIX_NOMES = ['classes', 'gate_checkins', 'guardian_students', 'students'];
const FIX_TEXTO = '(EXISTS ( SELECT 1 FROM guardian_students gs JOIN students s ON ((s.id = gs.student_id)) WHERE (s.class_id = classes.id)))';
gate('o_varredor_de_citacoes_dispara_na_fixtura', cita(FIX_TEXTO, FIX_NOMES, 'students'), ['classes', 'guardian_students']);

gate('as_tres_mesas_tem_politicas_lidas', MESAS.filter((m) => politicas.some((p) => p.tablename === m)).sort(), MESAS);
gate('toda_politica_sai_com_lista_de_citacoes', politicas.filter((p) => !Array.isArray(p.citacoes)).length, 0);
gate('a_peca_so_leu', fora_da_leitura, []);
gate('statements_lidos_sao_os_do_programa', lidas, 3);

const veredito = vermelhos.length ? 'P324_CITACOES_COM_VERMELHO' : 'P324_CITACOES_MEDIDAS';
const registo = {
  peca: 'scripts/p324-citacoes-das-politicas-do-registo.mjs', em: new Date().toISOString(), sufixo: SUF,
  emissor_bytes: Buffer.byteLength(fonte, 'utf8'), emissor_md5: md5(fonte),
  mesas_no_esquema: mesas.length, politicas, contagem_por_mesa: Object.fromEntries(MESAS.map((m) => [m, politicas.filter((p) => p.tablename === m).length])),
  gate_checkins_cita_students: reg_cita_alunos, gate_checkins_cita_classes: reg_cita_turmas,
  funcoes_casas: funcoes.filter((f) => CASAS.includes(f.nome)), nomes_novos_encontrados: NOVOS.filter((n) => lidos_nomes.includes(n)),
  fixtura: { texto: FIX_TEXTO, nomes: FIX_NOMES, esperado: ['classes', 'guardian_students'], obtido: cita(FIX_TEXTO, FIX_NOMES, 'students') },
  leitura: { statements: lidas, fora_da_leitura }, portoes: nport, lista_de_vermelhos: vermelhos, veredito,
  o_que_prova: 'quantas politicas tem cada uma das tres mesas e, para cada politica, que outras mesas do esquema aparecem no seu qual ou no seu with_check como token inteiro; se alguma politica de gate_checkins cita students ou classes, lido do catalogo no instante da corrida; o prosecdef e o proconfig dos seis predicados da casa que a candidata imita; que os dois nomes de funcao que a candidata PEN-64 pretende criar ainda nao existem no esquema public',
  o_que_NAO_prova: 'nenhuma chamada como authenticated e nenhum INSERT/SELECT real - a peca so le o catalogo; que a via inline seja segura para os outros papeis: o que se julga aqui e a cadeia de citacao entre as tres mesas, e uma politica nova de outra mesa pode mudar a resposta amanha; se o dono quer a forma (a), (b) ou (c) - a p323 conta os alcances, a decisao e dele',
};
writeFileSync(REGISTO, JSON.stringify(registo, null, 2) + '\n');
say('REGISTO=' + REGISTO.replace(DIR + '/', '') + ' bytes=' + Buffer.byteLength(JSON.stringify(registo, null, 2)));
say('PORTOES=' + nport + ' vermelhos=' + JSON.stringify(vermelhos));
say(veredito);
writeFileSync(CAPTURA, LINHAS.join('\n') + '\n');
say('captura=' + CAPTURA + ' bytes=' + Buffer.byteLength(LINHAS.join('\n') + '\n') + ' md5=' + md5(LINHAS.join('\n') + '\n'));
process.exit(vermelhos.length ? 1 : 0);
