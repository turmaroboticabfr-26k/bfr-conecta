// P276 - A OPCAO DE MARCAR UM EMAIL PARA UMA AREA: o molde que ja existe no feixe servido e o que falta para ele
// chegar a mesa das concessoes (SO LEITURA).
//
// Existe porque o dono trocou a porta do mint: em vez de uma lista de nomes e emails entregue de fora, a opcao de
// dizer «este email pertence a esta area» tem de viver no aplicativo, «igual como da pra escolher se e professor,
// coordenador, diretor e etc». Esta peca mede as duas pontas dessa frase no instante em que corre:
//   * o molde: o painel `Contas e cargos` e o seu seletor de cargo existem mesmo no feixe servido (md5 igual ao do
//     diario de publicacao mais recente), com as ancoragens e os numeros de linha lidos do disco;
//   * a ausencia: o mesmo feixe nao tem UM so caminho que escreva na mesa das concessoes, e nao cita nenhuma das
//     quatro palavras que a mesa usa para nomear a area. Enquanto isso for zero, a unica porta de concessao e
//     externa, e a porta do mint fica dependente duma lista.
//   * o banco de hoje: colunas, dominios, politicas, gatilhos e censos lidos do catalogo, depois das quatro DDL
//     autorizadas no §SM.123 (a coluna de estado ja existe viva, o que muda a classe dum requisito face ao
//     contrato medido no §SM.121).
//
// Regras que esta peca carrega:
//   nenhuma agulha dactilografada como medida: as palavras que ela procura saem de ENCARGOS/REQUISITOS e os
//     numeros de linha saem do ficheiro; a chave do projeto nunca entra aqui (vem de `scripts/c2-lib.mjs`);
//   identidade provada antes de contar: feixe medido contra `conferencia_no_ar.shell_md5` do diario mais novo, e
//     o ficheiro do disco so e citado se o md5 dele for o do ar;
//   o dominio de `municipal_role` confere entre DOIS corpus independentes (o catalogo vivo e o DDL versionado),
//     porque um valor lido dum regex sem caso positivo nao e medida;
//   cada requisito sai numa das quatro classes e a soma das classes fecha com o numero de requisitos;
//   0 DDL, 0 DML, 0 publicacao, 0 mint, 0 rotacao, 0 push, 0 linha de ledger tocada.
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { DIR, sql } from 'file:///C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta/scripts/c2-lib.mjs';

const REPO = DIR;
const SUF = process.env.P276_SUF;
if (!SUF) throw new Error('ABORTA: P276_SUF e obrigatorio, o registo nao se escreve por cima');
const OUT = REPO + '/evidence/p276-opcao-de-area-' + SUF + '.json';
if (existsSync(OUT)) throw new Error('ABORTA: ' + OUT + ' ja existe, de um P276_SUF novo');
const md5 = (b) => createHash('md5').update(b).digest('hex');
const METADE = (t) => "'" + String(t).replace(/'/g, "''") + "'";
const soSelect = (c) => /^\s*(select|with)\b/i.test(String(c));
let leituras = 0;
let escritasTentadas = 0;
const q = async (txt) => {
  if (!soSelect(txt)) { escritasTentadas++; throw new Error('ABORTA: esta peca e so-leitura e alguem lhe passou ' + String(txt).slice(0, 40)); }
  leituras++;
  return sql(txt);
};

// ---- 1) as quatro classes e o classificador, com fixture nos dois sentidos ---------------------------------
const CLASSES = ['PODE_HOJE', 'PRECISA_FEIXE', 'PRECISA_DDL_COM_PECA', 'PRECISA_DDL_SEM_PECA'];
const classifica = (req, mundo) => {
  if (mundo[req.teste]) return 'PODE_HOJE';
  if (!req.peca) return 'PRECISA_FEIXE';
  return req.pecaexiste ? 'PRECISA_DDL_COM_PECA' : 'PRECISA_DDL_SEM_PECA';
};
const FIX_MUNDO = {
  teste_a: true, teste_b: false, teste_c: false, teste_d: false, teste_e: false,
};
const FIX_REQUISITOS = [
  { id: 'fix_pode', teste: 'teste_a', peca: null },
  { id: 'fix_feixe', teste: 'teste_b', peca: null },
  { id: 'fix_ddl_com_peca', teste: 'teste_c', peca: 'qualquer.sql', pecaexiste: true },
  { id: 'fix_ddl_sem_peca', teste: 'teste_d', peca: 'nada.sql', pecaexiste: false },
  { id: 'fix_feixe_vence_peca', teste: 'teste_e', peca: 'outra.sql', pecaexiste: true },
];
const fixMundoComTesteE = Object.assign({}, FIX_MUNDO, { teste_e: true });
const FIX_CLASSES = [
  classifica(FIX_REQUISITOS[0], FIX_MUNDO),
  classifica(FIX_REQUISITOS[1], FIX_MUNDO),
  classifica(FIX_REQUISITOS[2], FIX_MUNDO),
  classifica(FIX_REQUISITOS[3], FIX_MUNDO),
  classifica(FIX_REQUISITOS[4], fixMundoComTesteE),
];
const FIX_CLASSES_ESPERADO = ['PODE_HOJE', 'PRECISA_FEIXE', 'PRECISA_DDL_COM_PECA', 'PRECISA_DDL_SEM_PECA', 'PODE_HOJE'];

// ---- 2) a identidade do ar, lida do diario de publicacao mais recente --------------------------------------
const F_P249 = readdirSync(REPO + '/evidence').filter((f) => /^p249-diario-de-publicacao-da-v148-.*\.json$/.test(f)).sort().pop();
if (!F_P249) throw new Error('ABORTA: nao ha diario de publicacao da v148 em evidence/ — a identidade do ar nao se supoe');
const p249 = JSON.parse(readFileSync(REPO + '/evidence/' + F_P249, 'utf8'));
const URL_AR = p249.deploy && p249.deploy.url;
const SHELL_MD5_ESPERADO = p249.conferencia_no_ar && p249.conferencia_no_ar.shell_md5;
const VERSAO_DO_REGISTO = p249.conferencia_no_ar && p249.conferencia_no_ar.versao;
if (!URL_AR || !SHELL_MD5_ESPERADO) throw new Error('ABORTA: o diario ' + F_P249 + ' nao tem deploy.url/conferencia_no_ar.shell_md5');
const rShell = await fetch(URL_AR + '/', { headers: { 'Cache-Control': 'no-cache' }, signal: AbortSignal.timeout(30000) });
if (rShell.status !== 200) throw new Error('ABORTA: o ar respondeu ' + rShell.status + ' ao shell — nada a medir');
const bytesShell = Buffer.from(await rShell.arrayBuffer());
const SHELL_MD5_MEDIDO = md5(bytesShell);
if (SHELL_MD5_MEDIDO !== SHELL_MD5_ESPERADO) throw new Error('ABORTA: o shell do ar tem md5 ' + SHELL_MD5_MEDIDO + ' e o diario prega ' + SHELL_MD5_ESPERADO + ' — nao se conta nada sobre um ar que nao e o registado');

// ---- 3) o mesmo feixe em disco, escolhido por md5 e nao por nome lembrado ----------------------------------
const candidatos = [];
for (const pasta of readdirSync(REPO)) {
  for (const sub of ['', '/public']) {
    const f = REPO + '/' + pasta + sub + '/index.html';
    if (!existsSync(f)) continue;
    if (!/^(bfr-candidata|worker-deploy)/.test(pasta)) continue;
    candidatos.push(f);
  }
}
const noDisco = [];
for (const f of candidatos) {
  const t = readFileSync(f);
  if (md5(t) === SHELL_MD5_MEDIDO) noDisco.push({ ficheiro: f.slice(REPO.length + 1), bytes: t.length });
}
if (noDisco.length !== 1) throw new Error('ABORTA: ' + noDisco.length + ' ficheiros em disco com o md5 do ar (' + SHELL_MD5_MEDIDO + ') — a fonte das linhas tem de ser uma');
const FIX = noDisco[0].ficheiro;
const textoShell = readFileSync(REPO + '/' + FIX, 'utf8');

// ---- 4) o molde medido no feixe (contagens e linhas, nunca digitos lembrados) ------------------------------
const linhas = textoShell.split('\n');
const conta = (agulha) => {
  const pos = [];
  for (let i = 0; i < linhas.length; i++) {
    let c = 0, desde = 0;
    for (;;) { const j = linhas[i].indexOf(agulha, desde); if (j < 0) break; c++; desde = j + agulha.length; }
    if (c) pos.push({ linha: i + 1, vezes: c });
  }
  return { total: pos.reduce((a, x) => a + x.vezes, 0), posicoes: pos };
};
const MOLDE = ['const profileRoleOptions = [', 'id="roleManagementPanel"', 'roleAccountRegistrationForm', 'data-profile-role', "rpc('set_profile_role'", 'name="role" required', 'data-role-management-list'];
const AREA = ['bfr_municipal_access_grants', 'municipality_id', 'municipal_role', 'bfr_municipalities', 'bfr_municipal_municipalities', 'bfr_municipal_scope_diagnostico', 'granted_by'];
const molde = Object.fromEntries(MOLDE.map((a) => [a, conta(a)]));
const area = Object.fromEntries(AREA.map((a) => [a, conta(a)]));
const reEscrita = /from\(\s*'bfr_municipal_access_grants'\s*\)\s*\.\s*(insert|update|upsert|delete)\b/g;
const escritasNoFeixe = [...textoShell.matchAll(reEscrita)].map((m) => m[1]);
const fixEscritaDispara = [..."x.from('bfr_municipal_access_grants').insert({})".matchAll(reEscrita)].map((m) => m[1]);
const reLeitura = /from\(\s*'bfr_municipal_access_grants'\s*\)\s*\.\s*(select)\b/g;
const leiturasDaMesaNoFeixe = [...textoShell.matchAll(reLeitura)].length;
const fixLeituraDispara = [..."y.from('bfr_municipal_access_grants').select('id')".matchAll(reLeitura)].length;

// ---- 5) o banco de hoje, lido do catalogo vivo (todas SELECT) ----------------------------------------------
const MESA = 'bfr_municipal_access_grants';
const CONTAS = 'profiles';
const MUNICIPIOS = 'bfr_municipalities';
const colunasDe = async (tabela) => (await q('select column_name as nome from information_schema.columns where table_schema = ' + METADE('public') + ' and table_name = ' + METADE(tabela) + ' order by ordinal_position')).map((r) => String(r.nome));
const colunasMesa = await colunasDe(MESA);
const colunasContas = await colunasDe(CONTAS);
const colunasMunicipios = await colunasDe(MUNICIPIOS);
const colunaEstado = colunasMesa.find((c) => /^(status|estado)$/i.test(c)) || null;
const colunaConcedidoPor = colunasMesa.find((c) => /granted_by/i.test(c)) || null;

const restricoes = await q('select conname as nome, pg_get_constraintdef(oid) as def from pg_constraint where conrelid = ' + METADE('public.' + MESA) + '::regclass order by 1');
const rolNames = restricoes.filter((r) => new RegExp('\\b' + (colunaEstado || 'zzz_sem_estado') + '\\b', 'i').test(String(r.def)));
const literais = (def) => [...String(def).matchAll(/'([^']*)'/g)].map((m) => m[1]);
const valoresDeEstado = [...new Set(rolNames.flatMap((r) => literais(r.def)))].sort();
const restricaoRole = restricoes.find((r) => /municipal_role/i.test(String(r.def))) || null;
const valoresRoleCatalogo = restricaoRole ? [...new Set(literais(restricaoRole.def))].sort() : [];
const restricaoRoleDDL = /municipal_role\s+text\s+NOT NULL\s+CHECK\s*\(municipal_role\s+IN\s*\(([\s\S]*?)\)\)/i.exec(readFileSync(REPO + '/scripts/sm4-ddl-municipal-candidata.sql', 'utf8'));
const valoresRoleDDL = restricaoRoleDDL ? restricaoRoleDDL[1].split(',').map((x) => String(x).trim().replace(/^'|'$/g, '')).filter(Boolean).sort() : [];

const politicasDe = async (tabela) => q('select pol.polname as nome, pol.polcmd as comando, coalesce((select string_agg(case when r = 0 then ' + METADE('public') + ' else pg_get_userbyid(r) end, ' + METADE(',') + ' order by 1) from unnest(pol.polroles) r), ' + METADE('') + ') as papeis, coalesce(pg_get_expr(pol.polqual, pol.polrelid), ' + METADE('') + ') as qual, coalesce(pg_get_expr(pol.polwithcheck, pol.polrelid), ' + METADE('') + ') as verificacao from pg_policy pol join pg_class c on c.oid = pol.polrelid join pg_namespace n on n.oid = c.relnamespace where n.nspname = ' + METADE('public') + ' and c.relname = ' + METADE(tabela) + ' order by 1');
const politicasMesa = await politicasDe(MESA);
const politicasMunicipios = await politicasDe(MUNICIPIOS);
const politicasContas = await politicasDe(CONTAS);
const gatilhosMesa = (await q('select tgname as nome from pg_trigger where not tgisinternal and tgrelid = ' + METADE('public.' + MESA) + '::regclass order by 1')).map((r) => String(r.nome));
const gatilhosContas = (await q('select tgname as nome from pg_trigger where not tgisinternal and tgrelid = ' + METADE('public.' + CONTAS) + '::regclass order by 1')).map((r) => String(r.nome));
const rlsMesa = (await q('select c.relrowsecurity as rls, c.relforcerowsecurity as forcar from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = ' + METADE('public') + ' and c.relname = ' + METADE(MESA)))[0] || {};
const rlsMunicipios = (await q('select c.relrowsecurity as rls from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = ' + METADE('public') + ' and c.relname = ' + METADE(MUNICIPIOS)))[0] || {};

const temSelectMunicipios = politicasMunicipios.some((p) => ['r', 'a', '*'].includes(String(p.comando)) && /authenticated/.test(String(p.papeis)));
const quemPodeConceder = politicasMesa.filter((p) => ['a', 'i', '*'].includes(String(p.comando)) && /authenticated/.test(String(p.papeis)));
const quemPodeRevogar = politicasMesa.filter((p) => ['a', 'w', 'u', '*'].includes(String(p.comando)) && /authenticated/.test(String(p.papeis)));
const podeExecutar = async (assinatura) => {
  try {
    const r = (await q('select has_function_privilege(' + METADE('authenticated') + ', ' + METADE(assinatura) + ', ' + METADE('EXECUTE') + ') as pode'))[0];
    return { pode: r ? (r.pode === true || String(r.pode) === 't') : null, causa: null };
  } catch (e) {
    return { pode: null, causa: String(e && e.message ? e.message : e).slice(0, 120) };
  }
};
const executavelMunicipiosDoChamador = await podeExecutar('public.bfr_municipal_municipalities()');
const executavelDiagnostico = await podeExecutar('public.bfr_municipal_scope_diagnostico()');

const linhasMesa = (await q('select count(*)::int as n from public.' + MESA))[0].n;
const porEstado = colunaEstado
  ? await q('select ' + colunaEstado + ' as estado, count(*)::int as n from public.' + MESA + ' group by 1 order by 1')
  : [];
const perfisComConcessao = (await q('select count(distinct profile_id)::int as n from public.' + MESA))[0].n;
const municipiosComConcessao = (await q('select count(distinct municipality_id)::int as n from public.' + MESA))[0].n;
const totalContas = (await q('select count(*)::int as n from public.' + CONTAS))[0].n;
const totalMunicipios = (await q('select count(*)::int as n from public.' + MUNICIPIOS))[0].n;
const contasPorPapel = await q('select role as papel, count(*)::int as n from public.' + CONTAS + ' group by 1 order by 2 desc, 1');
const semConcessao = (await q('select count(*)::int as n from public.' + CONTAS + ' p where not exists (select 1 from public.' + MESA + ' g where g.profile_id = p.id)'))[0].n;

// ---- 6) os requisitos da opcao, classificados contra o mundo medido ---------------------------------------
const MUNDO = {
  feixe_escreve_concessoes: escritasNoFeixe.length > 0,
  feixe_tem_seletor_de_area: area['municipality_id'].total > 0 && area['municipal_role'].total > 0,
  banco_aceita_insercao_de_concessao: quemPodeConceder.length > 0,
  banco_aceita_revogacao: quemPodeRevogar.length > 0,
  admin_ve_lista_de_municipios: temSelectMunicipios,
  municipio_legivel_existe: colunasMunicipios.some((c) => /name|nome/i.test(c)),
  estado_de_tres_valores_vivo: !!colunaEstado && valoresDeEstado.length === 3,
  conta_resolvivel_por_email: colunasContas.some((c) => /^email$/i.test(c)),
  historico_a_prova_de_adulteracao: gatilhosMesa.length > 0,
  concessao_diferida_para_conta_que_ainda_nao_entrou: gatilhosContas.length > 0,
};
const REQUISITOS = [
  { id: 'marcar_um_email_para_a_area_na_tela_de_contas', teste: 'feixe_tem_seletor_de_area', peca: null },
  { id: 'o_feixe_escreve_na_mesa_das_concessoes', teste: 'feixe_escreve_concessoes', peca: null },
  { id: 'quem_pode_conceder_ja_pode', teste: 'banco_aceita_insercao_de_concessao', peca: null },
  { id: 'quem_pode_revogar_ja_pode', teste: 'banco_aceita_revogacao', peca: null },
  { id: 'a_lista_de_municipios_para_escolher', teste: 'admin_ve_lista_de_municipios', peca: null },
  { id: 'o_nome_legivel_do_municipio', teste: 'municipio_legivel_existe', peca: null },
  { id: 'o_estado_ativo_suspenso_revogado', teste: 'estado_de_tres_valores_vivo', peca: 'p267-pen52-estado-da-concessao-ddl-candidata.sql', pecaexiste: true },
  { id: 'resolver_a_conta_a_partir_do_email', teste: 'conta_resolvivel_por_email', peca: null },
  { id: 'historico_a_prova_de_adulteracao', teste: 'historico_a_prova_de_adulteracao', peca: null },
  { id: 'concessao_diferida_para_quem_ainda_nao_entrou', teste: 'concessao_diferida_para_conta_que_ainda_nao_entrou', peca: null },
];
const requisitos = REQUISITOS.map((r) => ({ id: r.id, classe: classifica(r, MUNDO), teste: r.teste, valor: !!MUNDO[r.teste], peca: r.peca || null }));
const porClasse = Object.fromEntries(CLASSES.map((k) => [k, requisitos.filter((r) => r.classe === k).map((r) => r.id)]));

// ---- 7) portoes e veredicto --------------------------------------------------------------------------------
const falhas = [];
const gate = (nome, obtido, esperado, detalhe) => {
  const verde = JSON.stringify(obtido) === JSON.stringify(esperado);
  if (!verde) falhas.push(nome);
  return { nome, verde, obtido, esperado, detalhe };
};
const somaClasses = CLASSES.reduce((a, k) => a + porClasse[k].length, 0);
const somaPorEstado = porEstado.reduce((a, r) => a + Number(r.n), 0);
const portoes = [
  gate('a_identidade_do_ar_confere_antes_de_contar', [SHELL_MD5_MEDIDO, bytesShell.length === readFileSync(REPO + '/' + FIX).length], [SHELL_MD5_ESPERADO, true], { url: URL_AR, bytes: bytesShell.length, versao_no_registo: VERSAO_DO_REGISTO, fonte: 'evidence/' + F_P249 }),
  gate('o_ficheiro_citado_e_o_mesmo_md5_do_ar', [noDisco.length, noDisco.map((x) => x.ficheiro)], [1, [FIX]], { fix: FIX, varridos: candidatos.length }),
  gate('a_regua_de_escrita_dispara_no_fixture_e_da_zero_no_ar', [escritasNoFeixe.length, fixEscritaDispara.length], [0, 1], { leituras_da_mesa_no_feixe: leiturasDaMesaNoFeixe, fixture_leitura: fixLeituraDispara }),
  gate('as_ancoragens_do_molde_sao_lidas_do_feixe', MOLDE.map((a) => molde[a].total > 0), MOLDE.map(() => true), { por_agulha: Object.fromEntries(MOLDE.map((a) => [a, molde[a].total])) }),
  gate('as_palavras_da_area_sao_contadas_e_impressas_mesmo_a_zero', AREA.map((a) => typeof area[a].total === 'number'), AREA.map(() => true), { por_palavra: Object.fromEntries(AREA.map((a) => [a, area[a].total])) }),
  gate('o_dominio_da_area_bate_entre_catalogo_e_DDL_versionado', [valoresRoleCatalogo.length > 0, valoresRoleCatalogo], [true, valoresRoleDDL], { catalogo: valoresRoleCatalogo, ddl: valoresRoleDDL, restricao: restricaoRole ? restricaoRole.nome : null }),
  gate('o_estado_existe_com_tres_valores_na_restricao', [!!colunaEstado, valoresDeEstado.length, valoresDeEstado.includes('ativo')], [true, 3, true], { coluna: colunaEstado, valores: valoresDeEstado, restricoes_lidas: restricoes.length }),
  gate('a_contagem_por_estado_bate_com_as_linhas', [somaPorEstado, linhasMesa], [linhasMesa, linhasMesa], { por_estado: porEstado, nota: 'imprime-se vazia se a coluna nao existe' }),
  gate('as_concessoes_cabem_nas_contas', [perfisComConcessao <= totalContas, municipiosComConcessao <= totalMunicipios, semConcessao <= totalContas], [true, true, true], { contas: totalContas, municipios: totalMunicipios, perfis_com_concessao: perfisComConcessao, municipios_com_concessao: municipiosComConcessao, contas_sem_concessao: semConcessao }),
  gate('a_aritmetica_das_quatro_classes_fecha', [somaClasses, requisitos.every((r) => CLASSES.includes(r.classe))], [REQUISITOS.length, true], { por_classe: Object.fromEntries(CLASSES.map((k) => [k, porClasse[k].length])), nota: 'imprime-se mesmo quando uma classe fica vazia' }),
  gate('o_classificador_dispara_nos_dois_sentidos_do_fixture', FIX_CLASSES, FIX_CLASSES_ESPERADO, { primeiras_quatro: 'uma por classe', quinta: 'o teste verdadeiro vence a peca' }),
  gate('zero_escrita_nesta_peca', escritasTentadas, 0, { consultas_de_leitura: leituras, chamadas_http: 1 }),
];
const em = new Date().toISOString();
const eu = readFileSync(new URL(import.meta.url), 'utf8');
const registo = {
  tipo: 'opcao_de_area_molde_do_feixe_e_o_que_falta',
  peca: 'scripts/p276-opcao-de-area-molde-do-feixe-e-o-que-falta.mjs',
  veredito: falhas.length ? 'P276_OPCAO_DE_AREA_VERMELHO ' + falhas.length + '/' + portoes.length + ' falhas=' + falhas.join(',') : 'P276_OPCAO_DE_AREA_MEDIDO ' + portoes.length + '/0',
  pergunta_do_dono: 'colocar no aplicativo a opcao de marcar que um email e de uma area, igual ao seletor de cargo',
  ar: { url: URL_AR, shell_md5_esperado: SHELL_MD5_ESPERADO, shell_md5_medido: SHELL_MD5_MEDIDO, shell_bytes: bytesShell.length, versao_no_registo: VERSAO_DO_REGISTO, fonte: 'evidence/' + F_P249, ficheiro_no_disco: FIX },
  molde_no_feixe: { contagens: Object.fromEntries(MOLDE.map((a) => [a, { total: molde[a].total, linhas: molde[a].posicoes.map((p) => p.linha) }])), linhas_totais: linhas.length },
  area_no_feixe: Object.fromEntries(AREA.map((a) => [a, { total: area[a].total, linhas: area[a].posicoes.slice(0, 6).map((p) => p.linha) }])),
  caminhos_de_escrita_da_mesa_no_feixe: escritasNoFeixe,
  caminhos_de_leitura_da_mesa_no_feixe: leiturasDaMesaNoFeixe,
  banco: {
    mesa: { nome: MESA, colunas: colunasMesa, coluna_estado: colunaEstado, coluna_concedido_por: colunaConcedidoPor, rls_ligado: rlsMesa.rls === true || String(rlsMesa.rls) === 't', forcar_rls: rlsMesa.forcar === true || String(rlsMesa.forcar) === 't', gatilhos: gatilhosMesa, politicas: politicasMesa, linhas: linhasMesa, por_estado: porEstado, restricoes: restricoes.map((r) => r.nome) },
    dominio_da_area: { catalogo: valoresRoleCatalogo, ddl_versionado: valoresRoleDDL, restricao: restricaoRole ? restricaoRole.nome : null, lido_no_ddl: restricaoRoleDDL ? 'sim' : 'nao' },
    valores_de_estado: valoresDeEstado,
    municipios: { nome: MUNICIPIOS, colunas: colunasMunicipios, total: totalMunicipios, rls_ligado: rlsMunicipios.rls === true || String(rlsMunicipios.rls) === 't', politicas: politicasMunicipios, select_para_authenticated: temSelectMunicipios },
    contas: { nome: CONTAS, tem_email: colunasContas.some((c) => /^email$/i.test(c)), total: totalContas, gatilhos: gatilhosContas, politicas: politicasContas.length, por_papel: contasPorPapel },
    concessoes: { perfis_com_concessao: perfisComConcessao, municipios_com_concessao: municipiosComConcessao, contas_sem_concessao: semConcessao },
    funcoes: { municipios_do_chamador: executavelMunicipiosDoChamador, diagnostico: executavelDiagnostico },
    mundo: MUNDO,
  },
  requisitos,
  por_classe: porClasse,
  o_que_prova: 'no instante da corrida: o feixe servido tem o molde do seletor de cargo em linhas nomeadas e tem zero caminhos que escrevam na mesa das concessoes, e o banco de hoje ja aceita insercao e revogacao de concessao por quem pode conceder',
  o_que_NAO_prova: 'que a opcao de area funciona depois de escrita (o feixe nao a tem), que o fluxo autenticado de sete contas foi corrido contra o backend, que o historico das concessoes e a prova de adulteracao (gatilhos medidos na mesa: ' + gatilhosMesa.length + '), que uma concessao possa ser marcada para um email que ainda nao tem conta',
  o_que_este_verde_nao_autoriza: ['escrever o feixe', 'aplicar DDL', 'publicar', 'mint ou rotacao de credenciais', 'git push', 'escrever no banco'],
  instrumento: { ficheiro: 'scripts/p276-opcao-de-area-molde-do-feixe-e-o-que-falta.mjs', emissor_bytes: Buffer.byteLength(eu), emissor_md5: md5(Buffer.from(eu)) },
  sufixo: SUF,
  consultas_de_leitura: leituras,
  chamadas_de_escrita: escritasTentadas,
  fixtures: { classes: FIX_CLASSES, escrita_dispara: fixEscritaDispara.length, leitura_dispara: fixLeituraDispara },
  portoes, vermelhos: falhas, em,
};
writeFileSync(OUT, JSON.stringify(registo, null, 2));
console.log(registo.veredito + ' · requisitos=' + requisitos.length + ' pode_hoje=' + porClasse.PODE_HOJE.length + ' so_feixe=' + porClasse.PRECISA_FEIXE.length + ' ddl_com_peca=' + porClasse.PRECISA_DDL_COM_PECA.length + ' ddl_sem_peca=' + porClasse.PRECISA_DDL_SEM_PECA.length);
console.log('P276_ESCRITAS_NO_FEIXE=' + escritasNoFeixe.length + ' LEITURAS_DA_MESA=' + leiturasDaMesaNoFeixe + ' CONCESSOES=' + linhasMesa + ' CONTAS=' + totalContas + ' SEM_CONCESSAO=' + semConcessao + ' MUNICIPIOS=' + totalMunicipios + ' GATILHOS_DA_MESA=' + gatilhosMesa.length);
if (falhas.length) process.exitCode = 1;
