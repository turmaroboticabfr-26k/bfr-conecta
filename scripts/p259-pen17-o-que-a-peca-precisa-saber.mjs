// P259 -- LEITURA. O que a peca de DDL da PEN-17 tem de saber antes de existir.
// A linha diz: "notificacao automatica de frequencia/nota ao responsavel, nao implementado". O desenho nao se
// inventa: tem de casar com (a) a unica funcao do catalogo que escreve no canal, (b) o vocabulario de marcador
// que a casa ja usa noutra mesa, (c) os graus reais dos ganchos, (d) as politicas que deixam o responsavel ler,
// (e) o volume de fan-out e (f) o que o bundle realmente consulta. Tudo aqui e SELECT sobre pg_catalog,
// information_schema e dois ficheiros do disco. Nada escreve no banco.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import crypto from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { sql } from './c2-lib.mjs';

const DIR = 'C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta';
const SUF = process.argv[2];
if (!SUF) throw new Error('ABORTA: falta o sufixo da corrida (nome novo por volta, nunca o mesmo duas vezes)');
const OUT = DIR + '/evidence/p259-pen17-o-que-a-peca-precisa-saber-' + SUF + '.json';
if (existsSync(OUT)) throw new Error('ABORTA: o registo ' + OUT + ' ja existe; de-lhe nome novo, nao o sobrescreva');
const EU = fileURLToPath(import.meta.url);
const BUNDLE = DIR + '/app/index.html';
const PAGINA_PEN50 = DIR + '/scripts/p256-pen50-graus-de-anon-ddl-candidata.sql';
const PAGINA_PEN47 = DIR + '/scripts/p255-pen47-politicas-de-negacao-ddl-candidata.sql';
for (const f of [BUNDLE, PAGINA_PEN50, PAGINA_PEN47, EU]) {
  if (!existsSync(f)) throw new Error('ABORTA: um caminho declarado nao resolve em disco: ' + f);
}

// --- o instrumento de si mesmo (a re-corrida byte-a-byte e o que autoriza dizer "a mesma regua") ---
const euBuf = readFileSync(EU);
const md5 = (b) => crypto.createHash('md5').update(b).digest('hex');
const EMISSOR = { bytes: euBuf.length, md5: md5(euBuf) };

// --- a guarda de paridade de apostrofos, com o positivo provado em execucao ---
// Nasceu de um 42601 do ciclo anterior: uma aspa a mais so se ve no servidor, longe da causa. Aqui o texto ja
// estava limpo e a guarda abortou a mais; por isso o fixture e composto em tempo de execucao (nunca digitado no
// fonte, que e varrido pelo portao de higiene) e a peca recusa-se a correr sem ele ter rebentado.
const ASPA = String.fromCharCode(39);
const RE_ASPAS = new RegExp(ASPA, 'g');
const Q = (txt) => {
  const n = (String(txt).match(RE_ASPAS) || []).length;
  if (n % 2 !== 0) throw new Error('ABORTA local: consulta com ' + n + ' apostrofos (esperado par) -> ' + String(txt).slice(0, 200));
  return txt;
};
const lit = (v) => ASPA + v + ASPA;
const lista = (a) => a.map(lit).join(',');
const ID = /^[a-z_][a-z0-9_]*$/;
const nome_seguro = (v, origem) => {
  if (!ID.test(String(v))) throw new Error('ABORTA: nome lido de ' + origem + ' nao e identificador: ' + JSON.stringify(String(v).slice(0, 60)));
  return v;
};
const fixtures = [];
function fx(nome, esperado, obtido) {
  const bate = esperado === obtido;
  fixtures.push({ nome, esperado, obtido, bate });
  if (!bate) throw new Error('ABORTA: o fixture ' + nome + ' nao bate (' + JSON.stringify(esperado) + ' vs ' + JSON.stringify(obtido) + ')');
}
const partido = 'select ' + lit('a') + ASPA + ' from x';
let abortou_o_partido = false;
try { Q(partido); } catch (e) { abortou_o_partido = true; }
fx('a_guarda_de_paridade_rebenta_com_aspa_a_mais', true, abortou_o_partido);
fx('a_guarda_de_paridade_deixa_passar_texto_par', 'select 1', Q('select 1'));
const run = (rotulo, txt) => sql(Q(txt));

const portoes = [];
const vermelhos = [];
function g(nome, ok, detalhe) {
  if (detalhe === undefined || detalhe === null) throw new Error('ABORTA: o portao ' + nome + ' foi declarado sem detalhe');
  portoes.push({ nome, verde: ok === true, detalhe });
  if (ok !== true) vermelhos.push(nome);
}
const unicos = (l) => [...new Set(l)].sort();

// os nomes que a candidata da PEN-17 vai usar, declarados aqui para a leitura os conferir no catalogo
const MODELO = 'bfr_notify_guardian_on_route_incident';
const CANAL = 'student_messages';
const FONTES = ['attendance', 'grades'];
const FUNCAO_PROPOSTA = 'bfr_notify_guardian_on_record_change';
const GANCHOS_PROPOSTOS = ['trg_attendance_notify_guardian', 'trg_grades_notify_guardian'];
const PAPEIS = ['anon', 'authenticated', 'service_role', 'postgres'];

// --- 1 o canal: lido por duas rotas que terao de bater (nome no bundle e nome no catalogo) ---
const bundleBuf = readFileSync(BUNDLE);
const bundle = bundleBuf.toString('utf8');
const sitios_split = (agulha) => bundle.split(agulha).length - 1;
const sitios_regex = (agulha) => (bundle.match(new RegExp(agulha.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g')) || []).length;
const A1 = ".from('" + CANAL + "')";
const A2 = ".from('notifications')";
const n_canal_s = sitios_split(A1), n_canal_r = sitios_regex(A1);
const n_notif_s = sitios_split(A2), n_notif_r = sitios_regex(A2);
fx('as_duas_rotas_de_contagem_batem_no_canal', n_canal_s, n_canal_r);
fx('as_duas_rotas_de_contagem_batem_na_mesa_ilegitima', n_notif_s, n_notif_r);
g('o_canal_e_o_student_messages_e_nao_uma_mesa_notifications',
  n_canal_s > 0 && n_notif_s === 0,
  { bundle_bytes: bundleBuf.length, bundle_md5: md5(bundleBuf), sitios_student_messages: n_canal_s,
    sitios_from_notifications: n_notif_s, sitios_da_palavra_student_messages: sitios_split(CANAL) });

// --- 2 quem escreve no canal, por duas rotas (corpo da funcao e ganchos das mesas) ---
const escritoras = await run('escritoras', 'select p.proname as nome, p.prosecdef as definer, l.lanname as linguagem from pg_proc p ' +
  'join pg_namespace n on n.oid = p.pronamespace join pg_language l on l.oid = p.prolang where n.nspname = ' + lit('public') +
  ' and p.prosrc ilike ' + lit('%' + CANAL + '%') + ' order by 1');
const NOME_FALSO = 'bfr_p259_controlo_negativo_inexistente';
const escritoras_falsas = await run('escritoras_falso', 'select p.proname as nome from pg_proc p join pg_namespace n on n.oid = p.pronamespace ' +
  'where n.nspname = ' + lit('public') + ' and p.prosrc ilike ' + lit('%' + NOME_FALSO + '%'));
fx('a_rota_de_corpo_da_zero_para_nome_inventado', 0, escritoras_falsas.length);
const ganchos_do_canal = await run('ganchos_do_canal', 'select c.relname as mesa, t.tgname as gancho, p.proname as func from pg_trigger t ' +
  'join pg_class c on c.oid = t.tgrelid join pg_proc p on p.oid = t.tgfoid join pg_namespace n on n.oid = c.relnamespace ' +
  'where not t.tgisinternal and n.nspname = ' + lit('public') + ' and p.prosrc ilike ' + lit('%' + CANAL + '%') + ' order by 1, 2');
g('a_unica_escritora_do_canal_e_o_gancho_do_modelo',
  escritoras.length === 1 && escritoras[0].nome === MODELO && ganchos_do_canal.length === 1 && ganchos_do_canal[0].mesa === 'route_incidents',
  { escritoras: escritoras.map((e) => e.nome + '/definer=' + e.definer + '/' + e.linguagem),
    ganchos: ganchos_do_canal.map((x) => x.mesa + '::' + x.gancho), controlo_negativo: escritoras_falsas.length });

// --- 3 os graus da modelo, lidos por duas rotas que terao de concordar ---
const grausRota = {};
for (const papel of PAPEIS) {
  const r = await run('graus_rota_a', 'select has_function_privilege(' + lit(papel) + ', p.oid, ' + lit('EXECUTE') + ') as pode from pg_proc p ' +
    'join pg_namespace n on n.oid = p.pronamespace where n.nspname = ' + lit('public') + ' and p.proname = ' + lit(MODELO));
  if (r.length !== 1) throw new Error('ABORTA: a rota a dos graus devolve ' + r.length + ' linhas para ' + MODELO);
  grausRota[papel] = r[0].pode === true;
}
const proacl = await run('graus_rota_b', 'select coalesce(array_to_string(p.proacl, chr(44)), ' + lit('') + ') as acl from pg_proc p ' +
  'join pg_namespace n on n.oid = p.pronamespace where n.nspname = ' + lit('public') + ' and p.proname = ' + lit(MODELO));
if (proacl.length !== 1) throw new Error('ABORTA: a rota b dos graus devolve ' + proacl.length + ' linhas');
const ACL = String(proacl[0].acl);
const grausAcl = {};
for (const papel of PAPEIS) grausAcl[papel] = new RegExp('(^|,)' + papel + '=').test(ACL);
// a rota b e fraca sozinha: o acl pode omitir concedidos quando o default_acl manda. A divergencia e registada,
// nao harmonizada, e o portao decide pela rota a (has_function_privilege resolve heranca e default).
const divergem = PAPEIS.filter((p) => grausAcl[p] !== grausRota[p]);
g('a_modelo_nao_tem_grau_de_authenticated_nem_de_anon_e_o_service_role_tem',
  grausRota['authenticated'] === false && grausRota['anon'] === false && grausRota['service_role'] === true,
  { funcao: MODELO, pela_funcao_de_predicado: grausRota, pelo_acl_cru: grausAcl, acl: ACL.slice(0, 160),
    papeis_em_que_as_duas_rotas_divergem: divergem });

// --- 4 os quatro ganchos sem grau de authenticated estao todos em mesas sem linhas? ---
const matriz = await run('matriz', 'select p.proname as func, c.relname as mesa, ' +
  'has_function_privilege(' + lit('anon') + ', p.oid, ' + lit('EXECUTE') + ') as anon, ' +
  'has_function_privilege(' + lit('authenticated') + ', p.oid, ' + lit('EXECUTE') + ') as aut, ' +
  'has_function_privilege(' + lit('service_role') + ', p.oid, ' + lit('EXECUTE') + ') as svc, p.prosecdef as definer ' +
  'from pg_trigger t join pg_class c on c.oid = t.tgrelid join pg_proc p on p.oid = t.tgfoid ' +
  'join pg_namespace n on n.oid = c.relnamespace where not t.tgisinternal and n.nspname = ' + lit('public') + ' order by 1, 2');
const semAut = unicos(matriz.filter((m) => m.aut !== true).map((m) => m.func));
const volumeDasMesas = {};
for (const mesa of unicos(matriz.filter((m) => semAut.includes(m.func)).map((m) => m.mesa))) {
  nome_seguro(mesa, 'pg_class dos ganchos');
  const v = await run('volume_mesa', 'select count(*)::int as n from public.' + mesa);
  volumeDasMesas[mesa] = Number(v[0].n);
}
const mesasSemAut = unicos(matriz.filter((m) => semAut.includes(m.func)).map((m) => m.mesa));
const todasVazias = mesasSemAut.every((m) => volumeDasMesas[m] === 0);
g('os_ganchos_sem_grau_de_authenticated_nunca_foram_exercitados',
  semAut.length > 0 && todasVazias,
  { funcoes_sem_grau: semAut, mesas: mesasSemAut, volume_por_mesa: volumeDasMesas,
    leitura: 'conjunto vazio em todas => o servidor nao tem caso vivido de um pedido autenticado a disparar um gancho sem EXECUTE' });
const padroes = {};
for (const f of unicos(matriz.map((m) => m.func))) {
  const m = matriz.find((x) => x.func === f);
  const chave = 'anon=' + m.anon + ' aut=' + m.aut + ' svc=' + m.svc + ' definer=' + m.definer;
  padroes[chave] = (padroes[chave] || 0) + 1;
}
const com_anon = unicos(matriz.filter((m) => m.anon === true).map((m) => m.func));
g('nenhum_ganho_do_esquema_da_grau_de_anon_e_a_majoria_da_grau_de_authenticated',
  com_anon.length === 0 && matriz.length > 0,
  { funcoes_distintas: unicos(matriz.map((m) => m.func)).length, padroes: padroes, com_grau_de_anon: com_anon });

// --- 5 prova de disparo: que mesas de auditoria tem linhas com autor que e um perfil real ---
const colsAudit = await run('cols_audit', 'select table_name as mesa, column_name as coluna, data_type as tipo from information_schema.columns ' +
  'where table_schema = ' + lit('public') + ' and table_name like ' + lit('%audit%') + ' order by 1, 2');
const RE_AUTOR = /(^|_)(actor|user|entered|created|changed|performed)($|_)/;
const disparos = [];
for (const mesa of unicos(colsAudit.map((c) => c.mesa))) {
  nome_seguro(mesa, 'information_schema das auditorias');
  const cols = unicos(colsAudit.filter((c) => c.mesa === mesa && RE_AUTOR.test(c.coluna) && /uuid|text/.test(String(c.tipo))).map((c) => c.coluna));
  for (const col of cols) {
    nome_seguro(col, 'information_schema das auditorias');
    const r = await run('disparo', 'select count(*)::int as linhas, count(' + col + ')::int com_autor, ' +
      'count(distinct ' + col + ')::int autores from public.' + mesa);
    let sao_perfil = 0;
    if (Number(r[0].com_autor) > 0) {
      const p = await run('sao_perfil', 'select count(*)::int as n from (select distinct ' + col + ' as a from public.' + mesa +
        ' where ' + col + ' is not null) x join public.profiles pr on pr.id = x.a');
      sao_perfil = Number(p[0].n);
    }
    const func = unicos(matriz.filter((m) => m.mesa === mesa).map((m) => m.func));
    disparos.push({ mesa, coluna: col, linhas: Number(r[0].linhas), com_autor: Number(r[0].com_autor),
      autores: Number(r[0].autores), autores_sao_perfis: sao_perfil, ganchos_da_mesa: func,
      graus_dos_ganchos: func.map((f) => { const m = matriz.find((x) => x.func === f); return m ? f + '/aut=' + m.aut : f + '/sem_gancho'; }) });
  }
}
const provados = disparos.filter((d) => d.autores_sao_perfis > 0);
const provados_sem_aut = provados.filter((d) => d.graus_dos_ganchos.some((x) => x.endsWith('/aut=false')));
g('o_unico_disparo_provado_por_dado_e_de_um_gancho_com_grau_de_authenticated',
  provados.length > 0 && provados_sem_aut.length === 0,
  { mesas_de_auditoria_com_autor_de_perfil: provados.map((d) => d.mesa + '.' + d.coluna + '/linhas=' + d.linhas + '/autores=' + d.autores_sao_perfis + '/' + d.graus_dos_ganchos.join(',')),
    ganchos_disparados_sem_grau: provados_sem_aut.length, linhas_de_todas_as_auditorias: disparos.map((d) => d.mesa + '=' + d.linhas) });

// --- 6 o marcador de envio que a casa ja usa, e a ausencia dele nas duas mesas fonte ---
const MARCAS = ['notification_status', 'notified_at'];
const colunasPorMesa = {};
for (const mesa of unicos(['route_incidents'].concat(FONTES))) {
  const cs = await run('colunas_mesa', 'select column_name as coluna, data_type as tipo, is_nullable as nulable, coalesce(column_default,' +
    lit('') + ') as padrao from information_schema.columns where table_schema = ' + lit('public') + ' and table_name = ' +
    lit(mesa) + ' order by ordinal_position');
  colunasPorMesa[mesa] = cs;
}
const checksMarca = await run('checks_route_incidents', 'select conrelid::regclass::text as mesa, conname as nome, pg_get_constraintdef(oid) as def ' +
  'from pg_constraint where contype = ' + lit('c') + ' and conrelid in (to_regclass(' + lit('public.route_incidents') + '),' +
  ' to_regclass(' + lit('public.attendance') + '), to_regclass(' + lit('public.grades') + ')) order by 1, 2');
const checksDeMarca = checksMarca.filter((c) => String(c.def).indexOf('notification_status') !== -1);
g('o_marcador_existe_so_na_mesa_do_modelo_e_o_seu_vocabulario_e_de_dois_valores',
  colunasPorMesa['attendance'].every((c) => !MARCAS.includes(c.coluna)) &&
  colunasPorMesa['grades'].every((c) => !MARCAS.includes(c.coluna)) &&
  MARCAS.every((m) => colunasPorMesa['route_incidents'].some((c) => c.coluna === m)) && checksDeMarca.length === 1,
  { marcador_em_route_incidents: colunasPorMesa['route_incidents'].filter((c) => MARCAS.includes(c.coluna)),
    colunas_em_attendance: colunasPorMesa['attendance'].length, colunas_em_grades: colunasPorMesa['grades'].length,
    check_lido: checksDeMarca.map((c) => c.mesa + '::' + c.nome + '::' + String(c.def).slice(0, 120)) });
const volumesMarca = [];
for (const mesa of ['route_incidents'].concat(FONTES)) {
  nome_seguro(mesa, 'lista de mesas da PEN-17');
  const v = await run('volume_marca', 'select count(*)::int as n from public.' + mesa);
  volumesMarca.push(mesa + '=' + Number(v[0].n));
}
g('a_mesa_do_modelo_nunca_recebeu_um_incidente', volumesMarca.indexOf('route_incidents=0') !== -1,
  { volumes: volumesMarca, leitura: 'o desenho do modelo esta provado no catalogo, nunca no dado' });

// --- 7 o fan-out e o autor: o que limita o efeito do aviso ---
const gs = await run('fan_out', 'select count(*)::int as linhas, count(distinct student_id)::int as alunos, count(distinct profile_id)::int as responsaveis from public.guardian_students');
const autores = [];
for (const mesa of FONTES) {
  nome_seguro(mesa, 'FONTES da PEN-17');
  const cs = colunasPorMesa[mesa].map((c) => c.coluna);
  const col = cs.includes('entered_by') ? 'entered_by' : (cs.find((c) => /(^|_)(entered|created|changed)_by$/.test(c)) || '');
  const v = await run('autores_fonte', 'select count(*)::int as linhas, count(' + (col || '1') + ')::int com_autor from public.' + mesa);
  autores.push({ mesa, coluna_lida: col, linhas: Number(v[0].linhas), com_autor: Number(v[0].com_autor), sem_autor: Number(v[0].linhas) - Number(v[0].com_autor) });
}
const canalCols = await run('colunas_canal', 'select column_name as coluna, data_type as tipo, is_nullable as nulable, coalesce(column_default,' +
  lit('') + ') as padrao from information_schema.columns where table_schema = ' + lit('public') + ' and table_name = ' + lit(CANAL) + ' order by ordinal_position');
const naoNulas = canalCols.filter((c) => c.nulable === 'NO' && !c.padrao).map((c) => c.coluna);
g('o_autor_do_aviso_lerse_de_uma_coluna_que_no_dado_nunca_nula',
  canalCols.some((c) => c.coluna === 'sender_id' && c.nulable === 'NO') &&
  autores.every((a) => a.sem_autor === 0 && a.coluna_lida !== ''),
  { colunas_obrigatorias_sem_padrao: naoNulas, colunas_do_canal: canalCols.map((c) => c.coluna + '/' + c.tipo + '/null=' + c.nulable),
    autores_lidos: autores, leitura: 'o sender_id do canal e obrigatorio e sem padrao; as duas mesas fonte tem coluna de autor e zero linhas sem autor, logo o gancho pode usa-la e ainda assim tem de guardar o caso nulo' });

// --- 8 o vocabulario de category nao pode mudar ---
const checksCanal = await run('checks_canal', 'select conname as nome, pg_get_constraintdef(oid) as def from pg_constraint where conrelid = ' +
  'to_regclass(' + lit('public.' + CANAL) + ') and contype = ' + lit('c') + ' order by 1');
const catCheck = checksCanal.find((c) => String(c.def).indexOf('category') !== -1);
const rotulosCheck = catCheck ? unicos([...String(catCheck.def).matchAll(/'([^']+)'/g)].map((m) => m[1])) : [];
const valoresCanal = await run('valores_canal', 'select coalesce(category,' + lit('<null>') + ') as balde, count(*)::int as n from public.' + CANAL + ' group by 1 order by 2 desc, 1');
g('a_aviso_pode_usar_um_rotulo_que_o_check_ja_admite',
  rotulosCheck.includes('general') && valoresCanal.every((v) => rotulosCheck.includes(v.balde) || v.balde === '<null>'),
  { check_lido: catCheck ? catCheck.nome : null, rotulos_admitidos: rotulosCheck,
    valores_no_dado: valoresCanal.map((v) => v.balde + '=' + v.n) });

// --- 9 quem le o canal: as politicas e os seus papeis ---
const pol = await run('politicas', 'select polname as nome, polcmd as cmd, polpermissive as permissiva, ' +
  '(select array_agg(r.rolname) from pg_roles r where r.oid = any(polroles)) as papeis, ' +
  'coalesce(pg_get_expr(polqual, polrelid),' + lit('') + ') as usando, coalesce(pg_get_expr(polwithcheck, polrelid),' + lit('') + ') as com_check ' +
  'from pg_policy where polrelid = to_regclass(' + lit('public.' + CANAL) + ') order by 1');
const politicasDeLeitura = pol.filter((p) => p.cmd === 'r' || p.cmd === '*');
g('ja_existe_politica_de_leitura_para_o_responsavel_e_todas_sao_de_authenticated',
  politicasDeLeitura.length > 0 && pol.every((p) => String(p.papeis).indexOf('authenticated') !== -1),
  { politicas: pol.map((p) => ({ nome: p.nome, cmd: p.cmd, permissiva: p.permissiva, papeis: p.papeis })),
    expressoes: pol.map((p) => p.nome + ' USING ' + String(p.usando).slice(0, 180)).concat(pol.filter((p) => p.com_check).map((p) => p.nome + ' WITH CHECK ' + String(p.com_check).slice(0, 180))) });
const rls = await run('rls', 'select relname as mesa, relrowsecurity as rls, relforcerowsecurity as force from pg_class where oid in (' +
  'to_regclass(' + lit('public.' + CANAL) + '), to_regclass(' + lit('public.route_incidents') + '),' +
  FONTES.map((m) => 'to_regclass(' + lit('public.' + m) + ')').join(',') + ') order by 1');
const bypass = await run('bypass', 'select rolname as papel, rolbypassrls as bypass from pg_roles where rolname in (' + lista(PAPEIS) + ') order by 1');
g('a_escrita_do_gancho_nao_precisa_de_politica_nova_por_ser_security_definer',
  rls.every((r) => r.rls === true) && bypass.some((b) => b.papel === 'postgres' && b.bypass === true),
  { rls_por_mesa: rls.map((r) => r.mesa + '/rls=' + r.rls + '/force=' + r.force), bypass: bypass.map((b) => b.papel + '=' + b.bypass) });

// --- 10 a heranca que obriga a revoke by name: o default_acl ---
const defaults = await run('defaults', 'select r.rolname as dono, d.defaclobjtype as tipo, d.defaclacl::text as graus from pg_default_acl d ' +
  'join pg_roles r on r.oid = d.defaclrole order by 1, 2');
const TRAD = { r: 'tabelas', v: 'vistas', m: 'materializadas', f: 'funcoes', s: 'sequencias', t: 'tipos', a: 'agregados' };
const anonNoDefault = defaults.filter((d) => String(d.graus).indexOf('anon=') !== -1);
g('o_default_acl_da_casa_da_grau_de_anon_por_nome_ao_criar_objetos',
  anonNoDefault.length > 0,
  { linhas: defaults.map((d) => d.dono + '/' + (TRAD[d.tipo] || d.tipo) + ' => ' + String(d.graus).slice(0, 120)),
    com_grau_de_anon: anonNoDefault.length,
    leitura: 'REVOKE ... FROM PUBLIC nao chega: a pagina nova tem de nomear anon' });

// --- 11 o nome proposto nao pode colidir, e a pagina da PEN-50 ja toca nas duas mesas ---
const nomesVivos = await run('nomes_vivos', 'select proname as nome from pg_proc p join pg_namespace n on n.oid = p.pronamespace ' +
  'where n.nspname = ' + lit('public') + ' and proname in (' + lit(FUNCAO_PROPOSTA) + ',' + lit(MODELO) + ')');
const ganchosVivos = await run('ganchos_vivos', 'select t.tgname as nome from pg_trigger t join pg_class c on c.oid = t.tgrelid ' +
  'join pg_namespace n on n.oid = c.relnamespace where not t.tgisinternal and n.nspname = ' + lit('public') +
  ' and t.tgname in (' + lista(GANCHOS_PROPOSTOS) + ')');
g('os_nomos_propostos_estao_livres_no_catalogo',
  nomesVivos.length === 1 && nomesVivos[0].nome === MODELO && ganchosVivos.length === 0,
  { funcao_proposta: FUNCAO_PROPOSTA, funcoes_lividas: nomesVivos.map((x) => x.nome), ganchos_propostos: GANCHOS_PROPOSTOS,
    ganchos_lividos: ganchosVivos.map((x) => x.nome) });
const pen50 = readFileSync(PAGINA_PEN50, 'utf8');
const pen47 = readFileSync(PAGINA_PEN47, 'utf8');
// a pagina da PEN-50 escreve cada alvo como public.<nome> (medido no disco: REVOKE ALL ON TABLE public.x FROM anon);
// a régua que agulhava "on|to|from + nome" apanhava as palavras SQL (anon, table) em vez dos objetos.
const mesasCitadas = (t) => unicos([...t.matchAll(/\bpublic\.([a-z][a-z0-9_]*)/gi)].map((m) => m[1].toLowerCase()));
// o positivo do extractor e provado em execucao, senao um zero silencioso passaria por "nao ha interseccao"
fx('o_extractor_de_alvos_da_pagina_da_positivo_num_texto_de_exemplo', 1, mesasCitadas('REVOKE ALL ON TABLE public.' + FONTES[0] + ' FROM anon').length);
fx('o_extractor_de_alvos_da_pagina_da_zero_para_o_alvo_sem_esquema', 0, mesasCitadas('REVOKE ALL ON TABLE ' + FONTES[0] + ' FROM anon').length);
const p50mesas = mesasCitadas(pen50), p47mesas = mesasCitadas(pen47);
const colisao50 = FONTES.filter((m) => p50mesas.includes(m));
const nomesDasPaginas = (t) => unicos([...t.matchAll(/\b(bfr_[a-z0-9_]+)\b/g)].map((m) => m[1]));
const colideNome = nomesDasPaginas(pen50).concat(nomesDasPaginas(pen47)).includes(FUNCAO_PROPOSTA);
g('a_pagina_da_PEN_50_ja_toca_nas_duas_mesas_e_nao_ha_colisao_de_funcao',
  colisao50.length === FONTES.length && colideNome === false,
  { pen50_bytes: Buffer.byteLength(pen50), pen50_mesas: p50mesas, pen50_interseccao_com_a_pen17: colisao50,
    pen47_mesas: p47mesas, funcoes_nas_duas_paginas: nomesDasPaginas(pen50).concat(nomesDasPaginas(pen47)).length,
    funcao_proposta_ja_usada: colideNome });

// --- 12 a corpo da modelo: a guarda contra o rebentamento que mataria a escrita-mae ---
const corpo = await run('corpo', 'select prosrc as texto, length(prosrc)::int as n from pg_proc p join pg_namespace n on n.oid = p.pronamespace ' +
  'where n.nspname = ' + lit('public') + ' and p.proname = ' + lit(MODELO));
if (corpo.length !== 1) throw new Error('ABORTA: o corpo da modelo devolve ' + corpo.length + ' linhas');
const corpoTexto = String(corpo[0].texto);
const temExcepcao = /exception\s+when\s+others/i.test(corpoTexto);
const destinos = unicos([...corpoTexto.matchAll(/into\s+([a-z_.]+)/gi)].map((m) => m[1]).filter((d) => /^[a-z][a-z0-9_.]*$/.test(d) && !/^(new|old|v_)/.test(d)));
const temGetDiag = /get\s+diagnostics/i.test(corpoTexto);
const temAuthUid = /auth\.uid\s*\(\s*\)/i.test(corpoTexto);
g('a_modelo_protege_a_escrita_mae_e_escreve_so_no_canal_declado',
  temExcepcao === true && temGetDiag === true && destinos.length === 1 && destinos[0] === 'public.' + CANAL,
  { caracteres: Number(corpo[0].n), md5_do_corpo: md5(Buffer.from(corpoTexto, 'utf8')),
    bloco_exception_when_others: temExcepcao, get_diagnostics: temGetDiag, auth_uid_no_corpo: temAuthUid,
    destinos_de_insert: destinos,
    regra_lida_da_documentacao: 'um gancho corre na mesma transacao da escrita-mae; se rebentar, ambas sao anuladas' });

// --- 13 as ajudas de escopo que a candidata pode chamar (lidas, nao lembradas) ---
const ajudas = await run('ajudas', "select p.proname as nome, pg_get_function_identity_arguments(p.oid) as argumentos from pg_proc p " +
  'join pg_namespace n on n.oid = p.pronamespace where n.nspname = ' + lit('public') + ' and p.proname ~ ' + lit('^bfr_(staff|can|rls)') + ' order by 1');
const nomesDeAjudas = ajudas.map((a) => a.nome);
g('as_ajudas_de_predicado_existem_e_sao_de_um_esquema_so',
  nomesDeAjudas.length > 0 && unicos(nomesDeAjudas).length === nomesDeAjudas.length,
  { ajudas: ajudas.map((a) => a.nome + '(' + String(a.argumentos).slice(0, 80) + ')') });

// --- o registo ---
const saida = {
  em: new Date().toISOString(),
  instrumento: 'scripts/p259-pen17-o-que-a-peca-precisa-saber.mjs',
  emissor_bytes: EMISSOR.bytes,
  emissor_md5: EMISSOR.md5,
  sufixo: SUF,
  escrita_no_banco: 'nenhuma',
  chamadas_de_escrita: 0,
  server_version_num: Number((await run('versao', 'select current_setting(' + lit('server_version_num') + ')::int as n'))[0].n),
  canal: { mesa: CANAL, sitios_no_bundle: n_canal_s, sitios_de_notifications: n_notif_s,
    colunas: canalCols.map((c) => c.coluna + '/' + c.tipo + '/null=' + c.nulable),
    politicas: pol.map((p) => p.nome + '/' + p.cmd + '/' + p.papeis),
    rls: rls.map((r) => r.mesa + '/rls=' + r.rls + '/force=' + r.force) },
  modelo: { funcao: MODELO, graus_por_predicado: grausRota, acl_cru: ACL.slice(0, 200),
    caracteres_do_corpo: Number(corpo[0].n), md5_do_corpo: md5(Buffer.from(corpoTexto, 'utf8')),
    exception_when_others: temExcepcao, get_diagnostics: temGetDiag, auth_uid: temAuthUid, destinos: destinos,
    gancho: ganchos_do_canal.map((x) => x.mesa + '::' + x.gancho) },
  ganchos: { funcoes_distintas: unicos(matriz.map((m) => m.func)).length, padroes: padroes,
    sem_grau_de_authenticated: semAut, volume_das_suas_mesas: volumeDasMesas, com_grau_de_anon: com_anon },
  disparo_provado: { mesas_com_autor_de_perfil: provados.map((d) => d.mesa + '.' + d.coluna + '/linhas=' + d.linhas + '/perfis=' + d.autores_sao_perfis + '/ganchos=' + d.graus_dos_ganchos.join('+')),
    ganchos_disparados_sem_grau_aut: provados_sem_aut.length, censo_das_auditorias: disparos.map((d) => d.mesa + '=' + d.linhas) },
  marcador: { em_route_incidents: colunasPorMesa['route_incidents'].filter((c) => MARCAS.includes(c.coluna)).map((c) => c.coluna + '/' + c.tipo + '/null=' + c.nulable + '/def=' + c.padrao),
    check: checksDeMarca.map((c) => c.nome + '::' + String(c.def).slice(0, 160)), volumes: volumesMarca },
  fan_out: { guardian_students: { linhas: Number(gs[0].linhas), alunos: Number(gs[0].alunos), responsaveis: Number(gs[0].responsaveis) },
    fontes: autores },
  category: { rotulos_admitidos: rotulosCheck, valores_no_dado: valoresCanal.map((v) => v.balde + '=' + v.n) },
  default_acl: { linhas: defaults.length, com_grau_de_anon: anonNoDefault.length,
    graus: defaults.map((d) => d.dono + '/' + (TRAD[d.tipo] || d.tipo) + ' => ' + String(d.graus).slice(0, 140)) },
  nomes: { funcao_proposta: FUNCAO_PROPOSTA, ganchos_propostos: GANCHOS_PROPOSTOS, funcoes_lividas: nomesVivos.map((x) => x.nome),
    ganchos_lividos: ganchosVivos.map((x) => x.nome) },
  paginas_irmas: { pen50_bytes: Buffer.byteLength(pen50), pen50_mesas: p50mesas, pen50_interseccao: colisao50,
    pen47_mesas: p47mesas },
  ajudas_de_predicado: ajudas.map((a) => a.nome + '(' + String(a.argumentos).slice(0, 90) + ')'),
  o_que_prova: 'o bundle consulta student_messages e nunca uma mesa notifications; uma unica funcao do catalogo escreve no canal e e o gancho de route_incidents; essa funcao nao tem grau de authenticated nem de anon e os seus quatro irmaos sem grau estao todos em mesas de zero linhas, logo o servidor nunca exerceu um gancho autenticado sem EXECUTE; as unicas auditorias com autor de perfil vivo vem de ganchos com grau de authenticated; o marcador de envio existe so em route_incidents com dois valores no CHECK e zero linhas dadas; attendance e grades nao tem marcador nem coluna de autor nula no dado; o fan-out actual e de um responsavel; o CHECK de category ja admite o rotulo que o aviso usaria; as politicas do canal sao todas de authenticated e o definer contorna o RLS; o default_acl da grau de anon por nome ao criar objetos, pelo que o REVOKE de PUBLIC nao chega; os nomes propostos estao livres; o corpo da modelo tem exception-when-others e get diagnostics e escreve num unico destino.',
  o_que_NAO_prova: 'que o banco esteja assim no instante de aplicar; se o PostgreSQL exige EXECUTE do invoker no disparo (a documentacao do CREATE TRIGGER so o exige no CREATE e o banco nao tem caso vivido); o que o responsavel deve receber como texto e em que lingua; se o marcador deve marcar as 25+112 linhas ja existentes; e o efeito no browser.',
  o_que_este_verde_nao_autoriza: ['criar a funcao', 'criar os ganchos', 'adicionar colunas', 'correr DDL', 'publicar', 'escrever no banco', 'mint ou rotacao de credenciais', 'git push'],
  portoes, vermelhos, fixtures,
};
const texto = JSON.stringify(saida, null, 2);
const sinaisSuspeitos = {
  emails: (texto.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+/g) || []).length,
  digitos_longos: (texto.match(/\b\d{9,}\b/g) || []).length,
  blocos_de_token: (texto.match(/[A-Za-z0-9+/]{40,}\.?[A-Za-z0-9+/]*={0,2}/g) || []).length,
};
const portador = Object.entries(sinaisSuspeitos).filter(([, n]) => Number(n) > 0).map(([k]) => k);
if (portador.length > 0) throw new Error('ABORTA: o registo traz sinais de dado pessoal por classe: ' + portador.join(',') + ' contagens=' + JSON.stringify(sinaisSuspeitos));
writeFileSync(OUT, texto);
const veredicto = vermelhos.length === 0 ? 'P259_PEN17_CENSO_VERDE ' + portoes.length + '/0' : 'P259_PEN17_CENSO_VERMELHO_' + vermelhos.length;
console.log(veredicto + ' registo=' + OUT + ' portoes=' + portoes.length + ' falhas=' + vermelhos.length + ' fixtures=' + fixtures.length + ' emissor=' + EMISSOR.bytes + 'B ' + EMISSOR.md5.slice(0, 12));
console.log('vermelhos=' + JSON.stringify(vermelhos));
console.log('pg=' + saida.server_version_num + ' canal_sitios=' + n_canal_s + ' notifications_sitios=' + n_notif_s + ' escritoras=' + escritoras.length + ' graus_modelo=' + PAPEIS.map((p) => p + '=' + grausRota[p]).join(','));
console.log('ganchos=' + saida.ganchos.funcoes_distintas + ' sem_aut=' + semAut.length + ' com_anon=' + com_anon.length + ' padroes=' + JSON.stringify(padroes));
console.log('disparos_com_perfil=' + provados.length + ' sem_aut=' + provados_sem_aut.length + ' volumes_marca=' + volumesMarca.join(','));
console.log('fan_out=' + JSON.stringify(saida.fan_out) .replace(/\s+/g, ' '));
console.log('category_admitidos=' + rotulosCheck.join(',') + ' dados=' + saida.category.valores_no_dado.join(',') + ' default_anon=' + anonNoDefault.length + '/' + defaults.length);
console.log('corpo=' + corpoTexto.length + 'car exception=' + temExcepcao + ' diag=' + temGetDiag + ' uid=' + temAuthUid + ' destinos=' + destinos.join(',') + ' ajudas=' + nomesDeAjudas.length);
console.log('pen50_mesas=' + p50mesas.join(',') + ' interseccao=' + colisao50.join(',') + ' nomes_livres=' + (nomesVivos.length === 1 && ganchosVivos.length === 0));
if (vermelhos.length > 0) process.exit(1);
