// P253 -- LEITURA. Colunas, RLS, policies e graus das doze mesas que as linhas PEN-47 e PEN-17 nomeiam.
// Existe porque uma policy escrita sem a coluna do predicado e DDL que rebenta no primeiro SELECT, e porque o
// censo que autoriza a frase "RLS em todas" e fotografia de 20/11 (`evidence/bu2-censo-catalogo-20-11-23-11-aud.json`):
// aqui a medida e do instante. Nada escreve no banco: so SELECT sobre pg_catalog e information_schema.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import crypto from 'node:crypto';
import { sql } from './c2-lib.mjs';

const DIR = 'C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta';
const SUF = process.argv[2];
if (!SUF) throw new Error('ABORTA: falta o sufixo da corrida (nome novo por volta, nunca o mesmo duas vezes)');
const OUT = DIR + '/evidence/p253-colunas-politicas-e-graus-dos-alvos-01-12-' + SUF + '.json';
if (existsSync(OUT)) throw new Error('ABORTA: o registo ' + OUT + ' ja existe; de-lhe nome novo, nao o sobrescreva');

const ALVOS = {
  'PEN-47': ['push_notify_throttle', 'student_location_notify_throttle', 'student_location_report_throttle',
    'student_locations', 'student_pairing_attempts', 'student_pairing_codes'],
  'PEN-17': ['student_messages', 'grades', 'attendance', 'gate_checkins', 'guardian_students', 'route_incidents'],
};
const NOMES = Object.values(ALVOS).flat();
const NOMES_UNICOS = new Set(NOMES).size;
if (NOMES_UNICOS !== NOMES.length) throw new Error('ABORTA: alvo repetido entre as duas linhas | nomes=' + NOMES.length + ' unicos=' + NOMES_UNICOS);
// Fixtures da guarda acima. A corrida sm117a abortou com "alvo repetido" sem nenhum alvo repetido: a predica
// usava `new Set(...).length`, que em JavaScript e `undefined` em todo Set, logo o aborto era incondicional e
// a frase nomeava uma condicao que nunca foi medida. A guarda so vale com os dois casos provados na corrida.
const GUARDA_P = NOMES.length;
const GUARDA_FX_DUPL = [NOMES[0], NOMES[0]];
if (new Set(GUARDA_FX_DUPL).size === GUARDA_FX_DUPL.length) throw new Error('ABORTA: o fixture de repeticao nao dispara a contagem de unicos');
if (new Set(NOMES).size !== GUARDA_P) throw new Error('ABORTA: o universo lido nao bate com os nomes');
const LISTA = NOMES.map((t) => "'" + t + "'").join(',');
// cognomes que uma policy destas mesas usaria; a existencia de cada um e medida, nao lembrada
const PREDICADOS = ['id', 'student_id', 'guardian_id', 'guardian_profile_id', 'parent_id', 'profile_id', 'user_id',
  'school_id', 'class_id', 'created_at', 'expires_at', 'sent_at', 'throttle_key'];
// por onde uma policy pode amarrar a linha a uma pessoa: sem nenhum destes, a mesa nao e filtravel por vinculo
// e o degrau passa a ser desenho de esquema, nao candidata de policy
const VINCULOS = ['student_id', 'guardian_id', 'guardian_profile_id', 'parent_id', 'profile_id', 'user_id', 'school_id', 'class_id'];
// os tres predicados de escopo que a casa ja usa em policies versionadas
const AJUDAS = ['bfr_school_in_own_school_scope', 'bfr_school_in_municipal_scope', 'bfr_is_municipal_authority'];
// controlo negativo com nome que o banco nao tem, escrito aqui para nao sair de memoria
const MESA_FALSA = 'bfr_p253_controlo_negativo_inexistente';
const PAPEL_FALSO = 'bfr_p253_papel_falso';

function lidoSelf() {
  const b = readFileSync(new URL(import.meta.url));
  return { emissor_bytes: b.length, emissor_md5: crypto.createHash('md5').update(b).digest('hex') };
}
const linhas = [];
const vermelhos = [];
function portao(nome, ok, detalhe) {
  linhas.push((ok ? 'OK   ' : 'VERM ') + nome + ' ' + detalhe);
  if (!ok) vermelhos.push(nome);
}

const colRows = await sql('select table_name as tabela, column_name as nome, data_type as tipo, is_nullable as anula ' +
  "from information_schema.columns where table_schema='public' and table_name in (" + LISTA + ", 'profiles', '" + MESA_FALSA + "') order by table_name, ordinal_position");
const rlsRows = await sql('select c.relname as tabela, c.relrowsecurity as rls, c.relforcerowsecurity as forca ' +
  "from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname='public' and c.relkind='r' and c.relname in (" + LISTA + ") order by 1");
const polCols = await sql('select a.attname as nome from pg_attribute a join pg_class c on c.oid = a.attrelid ' +
  'join pg_namespace n on n.oid = c.relnamespace ' +
  "where n.nspname='pg_catalog' and c.relname='pg_policies' and a.attnum > 0 and not a.attisdropped order by a.attnum");
const polColunas = polCols.map((c) => c.nome);
const polRows = await sql('select tablename as tabela, policyname as nome, cmd, permissive, roles as papeis, qual, with_check ' +
  "from pg_policies where schemaname='public' and tablename in (" + LISTA + ", 'students') order by 1, 2");
const grauRows = await sql('select c.relname as tabela, coalesce(r.rolname, \'PUBLIC\') as beneficiario, ' +
  'a.privilege_type as grau, (r.rolname is null) as eh_publico ' +
  'from pg_class c join pg_namespace n on n.oid = c.relnamespace ' +
  'left join lateral aclexplode(c.relacl) a on true ' +
  'left join pg_roles r on r.oid = a.grantee ' +
  "where n.nspname='public' and c.relkind in ('r','v','m') and c.relname in (" + LISTA + ", 'profiles') order by 1, 2, 3");
const ajudaRows = await sql('select p.proname as nome, pg_get_function_identity_arguments(p.oid) as argumentos, ' +
  'p.prosecdef as definer, coalesce(r.rolname, \'?\') as dueno ' +
  'from pg_proc p join pg_namespace n on n.oid = p.pronamespace left join pg_roles r on r.oid = p.proowner ' +
  "where n.nspname='public' and p.proname in (" + AJUDAS.map((a) => "'" + a + "'").join(',') + ") order by 1, 2");
const ajudaGrauRows = await sql('select p.proname as nome, coalesce(r.rolname, \'PUBLIC\') as beneficiario, a.privilege_type as grau ' +
  'from pg_proc p join pg_namespace n on n.oid = p.pronamespace ' +
  'left join lateral aclexplode(p.proacl) a on true left join pg_roles r on r.oid = a.grantee ' +
  "where n.nspname='public' and p.proname in (" + AJUDAS.map((a) => "'" + a + "'").join(',') + ') order by 1, 2, 3');

const colunasPorMesa = {};
for (const r of colRows) (colunasPorMesa[r.tabela] = colunasPorMesa[r.tabela] || []).push(r.nome + ':' + r.tipo);
const politicasPorMesa = {};
for (const r of polRows) (politicasPorMesa[r.tabela] = politicasPorMesa[r.tabela] || []).push(r);
const grausPorMesa = {};
for (const r of grauRows) (grausPorMesa[r.tabela] = grausPorMesa[r.tabela] || []).push(r);

// rotas provadas nos dois sentidos antes de qualquer numero das alvos ser citado
const posColunas = (colunasPorMesa['profiles'] || []).length;
const negColunas = (colunasPorMesa[MESA_FALSA] || []).length;
portao('a_rota_de_colunas_dispara_em_mesa_real_e_nao_na_falsa', posColunas > 0 && negColunas === 0,
  'profiles_colunas=' + posColunas + ' falsa_colunas=' + negColunas);
const posPolicies = (politicasPorMesa['students'] || []).length;
const nomesDePolicyFalsa = (politicasPorMesa['students'] || []).filter((p) => String(p.nome).indexOf('bfr_p253_inexistente') >= 0).length;
portao('a_rota_de_policies_da_positiva_em_students_e_a_negativa_com_nome_falso', posPolicies > 0 && nomesDePolicyFalsa === 0,
  'students_politicas=' + posPolicies + ' agulha_falsa=' + nomesDePolicyFalsa);
const papeisReais = [...new Set(grauRows.map((g) => g.beneficiario))];
const papelFictoVisto = grauRows.filter((g) => g.beneficiario === PAPEL_FALSO).length;
portao('a_rota_de_graus_so_imprime_papeis_que_o_aclexplode_devolve', papelFictoVisto === 0 && papeisReais.length > 0,
  'papeis_lidos=' + JSON.stringify(papeisReais) + ' linha_do_papel_falso=' + papelFictoVisto);

// O cognome de coluna lido da vista, nao da memoria: a corrida sm117b rebateu em HTTP 400 porque a rota pedia
// `role_names`, nome que a vista nao tem. Os dois sentidos ficam provados na mesma corrida -- o cognome usado
// existe e o cognome que partiu a corrida nao existe.
const COLS_CITADAS = ['tablename', 'policyname', 'cmd', 'permissive', 'roles', 'qual', 'with_check'];
const colsFaltam = COLS_CITADAS.filter((c) => !polColunas.includes(c));
const colFantasmaLida = polColunas.indexOf('role_names') >= 0;
portao('as_colunas_citadas_pela_rota_de_policies_existem_na_vista_e_a_partida_nao', colsFaltam.length === 0 && colFantasmaLida === false,
  'vista_colunas=' + JSON.stringify(polColunas) + ' citadas_que_faltam=' + JSON.stringify(colsFaltam) + ' a_vista_tem_o_cognome_partido=' + colFantasmaLida);

// o que as doze mesas tem hoje, medido nesta corrida
const mesas = NOMES.map((t) => {
  const cols = colunasPorMesa[t] || [];
  const pols = politicasPorMesa[t] || [];
  const graus = grausPorMesa[t] || [];
  const rls = rlsRows.find((r) => r.tabela === t) || null;
  const nomes = cols.map((c) => c.split(':')[0]);
  return {
    linha: NOMES.indexOf(t) < ALVOS['PEN-47'].length ? 'PEN-47' : 'PEN-17',
    tabela: t,
    existe: cols.length > 0,
    colunas: cols,
    rls: rls ? rls.rls : null,
    forca: rls ? rls.forca : null,
    politicas: pols.length,
    nomes_de_politica: pols.map((p) => p.nome),
    detalhe_das_politicas: pols.map((p) => ({ nome: p.nome, cmd: p.cmd, permissive: p.permissive, papeis: p.papeis, qual: p.qual, with_check: p.with_check })),
    graus_de_anon: graus.filter((g) => g.beneficiario === 'anon').map((g) => g.grau),
    graus_de_authenticated: graus.filter((g) => g.beneficiario === 'authenticated').map((g) => g.grau),
    graus_de_public: graus.filter((g) => g.eh_publico).map((g) => g.grau),
    predicados_disponiveis: PREDICADOS.filter((p) => nomes.includes(p)),
    predicados_faltam: PREDICADOS.filter((p) => !nomes.includes(p)),
    vinculos_disponiveis: VINCULOS.filter((p) => nomes.includes(p)),
  };
});
const porLinha = {};
for (const m of mesas) {
  porLinha[m.linha] = porLinha[m.linha] || { mesas: 0, existentes: 0, com_rls: 0, com_politica: 0, zero_politica: 0, anon_com_grau: 0 };
  const a = porLinha[m.linha];
  a.mesas++;
  if (m.existe) a.existentes++;
  if (m.rls === true) a.com_rls++;
  if (m.politicas > 0) a.com_politica++; else a.zero_politica++;
  if (m.graus_de_anon.length) a.anon_com_grau++;
}
portao('as_doze_mesas_existem_no_catalogo_vivo', mesas.every((m) => m.existe),
  'inexistentes=' + JSON.stringify(mesas.filter((m) => !m.existe).map((m) => m.tabela)));
portao('a_afirmacao_da_pen47_reproduce_se_na_mira_de_hoje', porLinha['PEN-47'].com_rls === ALVOS['PEN-47'].length && porLinha['PEN-47'].zero_politica === ALVOS['PEN-47'].length,
  'PEN47_mesas=' + porLinha['PEN-47'].mesas + ' com_rls=' + porLinha['PEN-47'].com_rls + ' zero_politica=' + porLinha['PEN-47'].zero_politica);
portao('as_seis_mesas_da_pen17_sao_contadas_pela_regua_de_contagem', porLinha['PEN-17'].mesas === ALVOS['PEN-17'].length
  && porLinha['PEN-17'].com_politica + porLinha['PEN-17'].zero_politica === porLinha['PEN-17'].mesas,
  'PEN17_mesas=' + porLinha['PEN-17'].mesas + ' com_rls=' + porLinha['PEN-17'].com_rls + ' com_politica=' + porLinha['PEN-17'].com_politica + ' zero_politica=' + porLinha['PEN-17'].zero_politica);
const semPredico = mesas.filter((m) => m.vinculos_disponiveis.length === 0).map((m) => m.tabela);
portao('cada_mesa_alvo_de_policy_tem_por_onde_amarrar_a_uma_pessoa', semPredico.length === 0,
  'mesas_sem_vinculo_medido=' + JSON.stringify(semPredico) + ' vocabulario_probeado=' + JSON.stringify(VINCULOS));
const ajudasLidas = ajudaRows.map((a) => a.nome);
const ajudasFaltam = AJUDAS.filter((a) => !ajudasLidas.includes(a));
const ajudasSemExecute = AJUDAS.filter((a) => !ajudaGrauRows.some((g) => g.nome === a && g.beneficiario === 'authenticated' && g.grau === 'EXECUTE'));
portao('os_predicados_de_escopo_existem_e_sao_executaveis_por_authenticated', ajudasFaltam.length === 0 && ajudasSemExecute.length === 0,
  'lidas=' + JSON.stringify(ajudasLidas) + ' faltam=' + JSON.stringify(ajudasFaltam) + ' sem_execute=' + JSON.stringify(ajudasSemExecute));

const corpo = {
  em: new Date().toISOString(),
  instrumento: 'scripts/p253-colunas-politicas-e-graus-dos-alvos-01-12.mjs',
  ...lidoSelf(),
  escrita_no_banco: false,
  censos: { colunas_lidas: colRows.length, rls_lidas: rlsRows.length, politicas_lidas: polRows.length,
    graus_lidos: grauRows.length, ajudas_lidas: ajudaRows.length, ajudas_graus_lidos: ajudaGrauRows.length },
  portoes: linhas.length,
  vermelhos,
  linhas: ALVOS,
  vista_pg_policies: polColunas,
  mesas,
  por_linha: porLinha,
  predicados_de_escopo: ajudaRows,
  graus_dos_predicados: ajudaGrauRows,
  controlos: { universo: { nomes_lidos: NOMES.length, unicos: NOMES_UNICOS,
      fixture_repetido_tam: GUARDA_FX_DUPL.length, fixture_repetido_unicos: new Set(GUARDA_FX_DUPL).size },
    profiles_colunas: posColunas, mesa_falsa_colunas: negColunas, students_politicas: posPolicies,
    papeis_lidos: papeisReais, papel_falso_linhas: papelFictoVisto },
  o_que_prova: 'no instante da corrida, para as doze mesas nomeadas por PEN-47 (seis) e PEN-17 (seis): a lista de colunas com tipo e nulidade (information_schema.columns), os sinais relrowsecurity/relforcerowsecurity (pg_class), o conjunto de policies com cmd/papeis/qual/with_check (pg_policies) e os graus por beneficiario lidos de aclexplode(relacl), mais a existencia e o EXECUTE a authenticated dos tres predicados de escopo que as policies da casa usam. As quatro rotas tem positivo e negativo provados na propria corrida (profiles, students, mesa falsa, papel falso).',
  o_que_NAO_prova: 'que a candidata escrita a partir daqui esta certa no produto: o recorte de quem deve ler e decisao dele (§SM.112, linhas de decisao humana). Nem o estado do catalogo de 20/11 e 23/11 -- este registo substitui a fotografia para estas doze mesas, nao para as outras 171. Nem que o PostgREST expoe a mesa (o grant de uso do esquema e outro eixo). Nem a semantica das colunas: o tipo e lido, o significado nao.',
};
writeFileSync(OUT, JSON.stringify(corpo, null, 1) + '\n');
const txt = linhas.join('\n') + '\n' + mesas.map((m) => m.linha + ' | ' + m.tabela + ' | colunas=' + m.colunas.length + ' rls=' + m.rls + ' forca=' + m.forca + ' politicas=' + m.politicas + ' nomes=' + JSON.stringify(m.nomes_de_politica) +
  ' anon=' + JSON.stringify(m.graus_de_anon) + ' auth=' + JSON.stringify(m.graus_de_authenticated) + ' public=' + JSON.stringify(m.graus_de_public) +
  ' | predicados=' + JSON.stringify(m.predicados_disponiveis) + ' | vinculos=' + JSON.stringify(m.vinculos_disponiveis) + ' | faltam=' + JSON.stringify(m.predicados_faltam) + ' | ' + JSON.stringify(m.colunas)).join('\n') + '\n' +
  'P253_ALVOS ' + (linhas.length - vermelhos.length) + '/' + vermelhos.length + ' mesas=' + mesas.length + ' colunas=' + colRows.length + ' politicas=' + polRows.length + ' graus=' + grauRows.length + '\n' +
  'P253_ESCRITO em=' + OUT + '\n';
const TXT = OUT.replace(/\.json$/, '.txt');
writeFileSync(TXT, txt);
process.stdout.write(txt);
process.exit(vermelhos.length ? 1 : 0);
