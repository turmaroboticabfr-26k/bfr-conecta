// P268-PEN-53 - quem pode ESCREVER concessoes hoje, medido no catalogo vivo (SO LEITURA).
// porque: a porta da publicacao nao tem objecto porque o painel de autorizacoes (§7 do briefing) ainda nao existe.
// Escrever esse painel sem medir a superficie de escrita da mesa seria adivinhar: se nenhum papel de navegador tem
// grau E politica para INSERT/UPDATE/DELETE, a candidata publicada continuaria a pedir SQL a mao e a porta de
// publicacao deixaria de ter custo conhecido. Esta peca mede os dois eixos separadamente (grau nominal e politica
// RLS) e a fuga de RLS do papel, e escreve a tabela por papel x comando.
// nao pede DDL: o veredicto e um custo escrito, nao uma autorizacao. 0 DDL, 0 publicacao, 0 mint, 0 rotacao, 0 push.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { DIR, sql } from 'file:///C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta/scripts/c2-lib.mjs';

const REPO = DIR;
const SUF = process.env.P268_SUF;
if (!SUF) throw new Error('ABORTA: P268_SUF e obrigatorio, o registo nao se escreve por cima');
const ASPA = String.fromCharCode(39);
const ESQUEMA = 'public';
const MESA = 'bfr_municipal_access_grants';
const MESA_Q = ESQUEMA + '.' + MESA;
const MESA_LIT = ASPA + MESA_Q + ASPA;
const PERFIS_Q = ESQUEMA + '.profiles';
const COMANDOS = ['INSERT', 'UPDATE', 'DELETE'];
const LETRA_DO_COMANDO = { INSERT: 'a', UPDATE: 'w', DELETE: 'd' };
const GRAUS_LEGITIMOS = ['DELETE', 'INSERT', 'MAINTAIN', 'REFERENCES', 'SELECT', 'TRIGGER', 'TRUNCATE', 'UPDATE'];
const LETRAS_LEGITIMAS = ['*', 'a', 'r', 'w', 'd', 'x', 't'];
const PAPEIS_DE_NAVEGADOR = ['anon', 'authenticated'];
const PAPEIS_MIRADOS = ['anon', 'authenticated', 'service_role', 'postgres'];
const FUNCOES_MIRADAS = ['bfr_is_platform_admin', 'bfr_is_municipal_authority', 'bfr_has_municipal_grant', 'bfr_municipal_municipalities', 'bfr_municipal_scope_diagnostico'];
const NOME_DA_PECA = REPO + '/scripts/p268-pen53-quem-pode-escrever-concessoes.mjs';
const OUT = REPO + '/evidence/p268-pen53-superficie-de-escrita-' + SUF + '.json';
const md5 = (b) => createHash('md5').update(b).digest('hex');
const normal = (t) => String(t).replace(/\s+/g, ' ').trim();
const soSelect = (c) => /^\s*(select|with)\b/i.test(String(c));
const unicos = (l) => [...new Set(l)].sort();
const le_verdadeiro = (v) => v === true || String(v) === 't';
const PADROES_DE_PESSOAL = [
  /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/,
  /\b\d{11}\b/,
  /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/,
  /(?:password|senha|apikey|api_key)\s*[:=]\s*['"][^'"]{6,}['"]/i,
];
const contaPessoal = (texto) => PADROES_DE_PESSOAL.map((p) => (String(texto).match(new RegExp(p.source, 'g')) || []).length).reduce((a, b) => a + b, 0);
const tem_grau = (linhas, papel, grau) => linhas.some((x) => String(x.papel) === papel && String(x.grau).toUpperCase() === grau);
const comando_coberto = (politicas, papel, comando) =>
  politicas.some((p) => {
    const papeis = String(p.papeis || '').split(',').map(normal).filter((x) => x.length > 0);
    const papel_casa = papeis.length === 0 || papeis.includes(papel);
    const cmd = String(p.comando);
    return papel_casa && (cmd === '*' || cmd === LETRA_DO_COMANDO[comando]);
  });
// escrita real = grau E (politica OU fuga de RLS): um verde dum eixo sozinho nao escreve nada sob RLS ligado,
// e foi por isso que as duas colunas se imprimem separadas em cada linha da tabela.
const pode_escrever = (graus, politicas, bypass, papel, comando) => {
  const pelo_grau = tem_grau(graus, papel, comando);
  const pela_politica = comando_coberto(politicas, papel, comando);
  const pela_fuga = bypass === true;
  return { papel, comando, grau_nominal: pelo_grau, politica_coberta: pela_politica, ignora_rls: pela_fuga, pode_escrever: pelo_grau && (pela_politica || pela_fuga) };
};
const tem_anon = (acl) => /(^|[{,])anon\s*=/i.test(String(acl));

const fixtures = [];
const fx = (nome, dispara, naoDispara) => fixtures.push({ nome, dispara: !!dispara, nao_dispara: !!naoDispara });
const GRAUS_FX = [
  { papel: 'authenticated', grau: 'INSERT' },
  { papel: 'authenticated', grau: 'SELECT' },
  { papel: 'anon', grau: 'SELECT' },
];
const POLITICA_ADMIN = { nome: 'p_admin_update', papeis: 'postgres,service_role', comando: 'w', qual: 'bfr_is_platform_admin()', verificacao: '' };
const POLITICA_TODOS = { nome: 'p_tudo', papeis: '', comando: '*', qual: 'true', verificacao: 'true' };
fx('o_grau_nominal_le_um_comando_por_papel_e_nao_confunde_papeis',
  tem_grau(GRAUS_FX, 'authenticated', 'INSERT') === true && tem_grau(GRAUS_FX, 'anon', 'SELECT') === true,
  tem_grau(GRAUS_FX, 'anon', 'INSERT') === false && tem_grau(GRAUS_FX, 'service_role', 'SELECT') === false);
fx('a_politica_casa_por_papel_e_por_letra_e_a_lista_vazia_de_papeis_cobre_todos',
  comando_coberto([POLITICA_ADMIN], 'postgres', 'UPDATE') === true && comando_coberto([POLITICA_TODOS], 'anon', 'INSERT') === true,
  comando_coberto([POLITICA_ADMIN], 'anon', 'UPDATE') === false && comando_coberto([], 'postgres', 'INSERT') === false);
fx('a_escrita_pedre_grau_e_politica_ou_grau_e_fuga_e_recusa_o_grau_so',
  pode_escrever(GRAUS_FX, [POLITICA_TODOS], false, 'authenticated', 'INSERT').pode_escrever === true &&
    pode_escrever([{ papel: 'service_role', grau: 'DELETE' }], [], true, 'service_role', 'DELETE').pode_escrever === true,
  pode_escrever(GRAUS_FX, [POLITICA_ADMIN], false, 'authenticated', 'INSERT').pode_escrever === false &&
    pode_escrever([], [POLITICA_TODOS], true, 'anon', 'INSERT').pode_escrever === false);
fx('a_verdade_do_catalogo_le_booleano_e_letra_e_recusa_null_e_falsa',
  le_verdadeiro(true) === true && le_verdadeiro('t') === true,
  le_verdadeiro(false) === false && le_verdadeiro('f') === false && le_verdadeiro(null) === false);
fx('o_anon_ve_na_acl_como_entrada_e_a_regex_nao_casa_a_palavra_num_nome',
  tem_anon('{postgres=X/postgres,anon=X/postgres}') === true,
  tem_anon('{postgres=X/postgres,authenticated=X/postgres}') === false && tem_anon('anon_nao_e_entrada=') === false);
fx('so_select_aceita_com_e_recusa_update',
  soSelect('select 1') === true && soSelect('with x as (select 1) select * from x') === true,
  soSelect('update t set a = 1') === false && soSelect('') === false);
fx('varredura_de_pessoal_dispara_num_email_e_nao_num_nome_de_mesa',
  contaPessoal('amostra' + String.fromCharCode(64) + 'exemplo.test') > 0,
  contaPessoal(MESA_Q + ' ' + COMANDOS[0]) === 0);
fx('as_tres_letras_de_comando_sao_distintas_e_o_asterisco_nao_e_letra_de_nada',
  unicos(COMANDOS.map((c) => LETRA_DO_COMANDO[c])).length === 3 && Object.keys(LETRA_DO_COMANDO).length === 3,
  LETRA_DO_COMANDO.INSERT === 'a' && LETRA_DO_COMANDO.DELETE === 'd' && LETRA_DO_COMANDO.SELECT === undefined);

const semCara = fixtures.filter((f) => !f.dispara || !f.nao_dispara).map((f) => f.nome);
const caras_mortas = fixtures.filter((f) => !f.dispara || !f.nao_dispara).map((f) => ({ nome: f.nome, dispara: f.dispara, nao_dispara: f.nao_dispara }));
if (process.argv.includes('--selfteste')) {
  if (existsSync(OUT)) throw new Error('ABORTA: ' + OUT + ' ja existe, de um P268_SUF novo');
  const reg = {
    tipo: 'selfteste',
    veredito: semCara.length ? 'P268_SELFTESTE VERMELHO ' + semCara.length + '/' + fixtures.length : 'P268_SELFTESTE ' + fixtures.length + '/0',
    sem_as_duas_caras: semCara, caras_mortas, fixtures: fixtures.length, banco: 0, em: new Date().toISOString(),
  };
  writeFileSync(OUT, JSON.stringify(reg, null, 2));
  console.log(reg.veredito + ' P268_ESCRITO ' + OUT);
  if (semCara.length) { console.log(JSON.stringify(caras_mortas)); process.exit(1); }
  process.exit(0);
}
if (semCara.length) throw new Error('ABORTA: fixtures sem as duas caras antes de correr: ' + JSON.stringify(caras_mortas));

if (!existsSync(NOME_DA_PECA)) throw new Error('ABORTA: a peca nao se encontra em ' + NOME_DA_PECA + ', a pegada do emissor nao seria prova');
const eu = readFileSync(NOME_DA_PECA);

let leituras = 0;
let escritasTentadas = 0;
const vivo = async (consulta) => {
  leituras++;
  if (!soSelect(consulta)) escritasTentadas++;
  return sql(consulta);
};
const lista_de = (l) => '(' + l.map((x) => ASPA + x + ASPA).join(',') + ')';

const classe = await vivo('select c.relname as mesa, c.relrowsecurity as rls, c.relforcerowsecurity as forcar, c.relacl::text as graus_de_acl' +
  ' from pg_class c where c.oid = ' + MESA_LIT + '::regclass');
const politicas = await vivo('select p.polname as nome, p.polcmd as comando,' +
  ' (select string_agg(r.rolname, ' + ASPA + ',' + ASPA + ' order by r.rolname) from unnest(p.polroles) u join pg_roles r on r.oid = u) as papeis,' +
  ' coalesce(pg_get_expr(p.polqual, p.polrelid), ' + ASPA + ASPA + ') as qual,' +
  ' coalesce(pg_get_expr(p.polwithcheck, p.polrelid), ' + ASPA + ASPA + ') as verificacao' +
  ' from pg_policy p where p.polrelid = ' + MESA_LIT + '::regclass order by p.polname');
const graus = await vivo('select coalesce(r.rolname, ' + ASPA + '(sem papel)' + ASPA + ') as papel, a.privilege_type as grau' +
  ' from pg_class c, aclexplode(c.relacl) a left join pg_roles r on r.oid = a.grantee' +
  ' where c.oid = ' + MESA_LIT + '::regclass order by papel, grau');
const fugas = await vivo('select rolname as papel, rolbypassrls as ignorar_rls, rolsuper as super from pg_roles where rolname in ' +
  lista_de(PAPEIS_MIRADOS) + ' order by rolname');
const funcoes = await vivo('select p.proname as nome, coalesce(p.proacl::text, ' + ASPA + '(sem acl)' + ASPA + ') as graus,' +
  ' pg_get_function_identity_arguments(p.oid) as argumentos' +
  ' from pg_proc p join pg_namespace n on n.oid = p.pronamespace' +
  ' where n.nspname = ' + ASPA + ESQUEMA + ASPA + ' and p.proname in ' + lista_de(FUNCOES_MIRADAS) + ' order by p.proname');
const enum_papeis = await vivo('select e.enumlabel as papel, e.enumsortorder::int as ordem' +
  ' from pg_type t join pg_enum e on e.enumtypid = t.oid where t.typname = ' + ASPA + 'account_role' + ASPA + ' order by e.enumsortorder');
const contas_por_papel = await vivo('select role::text as papel, count(*)::int as contas from ' + PERFIS_Q + ' group by role order by role');
const linhas_da_mesa = await vivo('select count(*)::int as linhas from ' + MESA_Q);

const bypass_de = (papel) => {
  const r = fugas.find((x) => String(x.papel) === papel);
  return r ? le_verdadeiro(r.ignorar_rls) || le_verdadeiro(r.super) : false;
};
const superficie = [];
for (const papel of PAPEIS_MIRADOS) for (const comando of COMANDOS) superficie.push(pode_escrever(graus, politicas, bypass_de(papel), papel, comando));
const escrevem = superficie.filter((s) => s.pode_escrever === true);
const navegadores_que_escrevem = escrevem.filter((s) => PAPEIS_DE_NAVEGADOR.includes(s.papel));
const nomes_das_funcoes_lidas = unicos(funcoes.map((f) => String(f.nome)));
const linhas_nulas = classe.length !== 1 ? [] : [classe[0].rls, classe[0].forcar].filter((v) => ![true, false, 't', 'f'].includes(v));

const portoes = [];
const g = (nome, verde, detalhe) => {
  if (detalhe === undefined) throw new Error('ABORTA: portao sem causa detalhada: ' + nome);
  portoes.push({ nome, verde: !!verde, detalhe });
  return !!verde;
};

g('a_mesa_viva_resolve_e_o_rls_lido_como_verdade_das_quatro_formas',
  classe.length === 1 && String(classe[0].mesa) === MESA && linhas_nulas.length === 0,
  { mesa_resolvida: classe.length === 1 ? String(classe[0].mesa) : 'a consulta nao devolveu uma linha', rls_ligado: classe[0] ? classe[0].rls : null, forcar_rls: classe[0] ? classe[0].forcar : null, valores_fora_das_formas: linhas_nulas, acl_crua: classe[0] ? classe[0].graus_de_acl : null });

g('as_politicas_da_mesa_tem_nome_e_letra_de_comando_legitima_e_imprimem_se_mesmo_zeradas',
  politicas.every((p) => String(p.nome).length > 0 && LETRAS_LEGITIMAS.includes(String(p.comando)) === true),
  { politicas_lidas: politicas.length, por_comando: COMANDOS.map((c) => ({ comando: c, n: politicas.filter((p) => String(p.comando) === LETRA_DO_COMANDO[c] || String(p.comando) === '*').length })), letras_lidas: unicos(politicas.map((p) => String(p.comando))), nomes: politicas.map((p) => String(p.nome)), linhas_da_mesa: Number(linhas_da_mesa[0].linhas) });

g('os_graus_nominais_classificam_se_por_papel_so_com_nomes_de_grau_conhecidos',
  graus.length > 0 && graus.every((x) => String(x.papel).length > 0 && GRAUS_LEGITIMOS.includes(String(x.grau)) === true),
  { papeis_com_graus: unicos(graus.map((x) => String(x.papel))), graus_de_anon: graus.filter((x) => String(x.papel) === 'anon').map((x) => String(x.grau)).sort(), linhas_de_grau: graus.length, nomes_desconhecidos: unicos(graus.map((x) => String(x.grau))).filter((x) => !GRAUS_LEGITIMOS.includes(x)) });

g('a_superficie_de_escrita_julga_os_dois_eixos_por_separado_e_nomeia_quem_escreve',
  superficie.length === PAPEIS_MIRADOS.length * COMANDOS.length &&
    superficie.every((s) => typeof s.pode_escrever === 'boolean' && typeof s.grau_nominal === 'boolean' && typeof s.politica_coberta === 'boolean' && COMANDOS.includes(s.comando) && PAPEIS_MIRADOS.includes(s.papel)),
  { espacos_medidos: superficie.length, escrevem: escrevem.map((s) => s.papel + ':' + s.comando), navegadores_que_escrevem: navegadores_que_escrevem.map((s) => s.papel + ':' + s.comando), tabela: superficie });

g('as_funcoes_miradas_existem_e_a_de_plataforma_tem_nome_lido',
  nomes_das_funcoes_lidas.includes('bfr_is_platform_admin') === true && nomes_das_funcoes_lidas.length === FUNCOES_MIRADAS.length,
  { pedidas: FUNCOES_MIRADAS.length, lidas: nomes_das_funcoes_lidas.length, ausentes: FUNCOES_MIRADAS.filter((f) => !nomes_das_funcoes_lidas.includes(f)), graus_por_funcao: funcoes.map((f) => ({ nome: f.nome, graus: f.graus, argumentos: f.argumentos })) });

g('os_papeis_do_enum_sao_lidos_por_ordem_e_as_contas_por_papel_sao_numericas',
  enum_papeis.length >= 1 && enum_papeis.every((x) => String(x.papel).length > 0) && contas_por_papel.every((x) => Number.isFinite(Number(x.contas))),
  { papeis_do_enum: enum_papeis.length, nomes: enum_papeis.map((x) => String(x.papel)), contas_por_papel: contas_por_papel.map((x) => x.papel + '=' + Number(x.contas)), total_contas: contas_por_papel.reduce((a, x) => a + Number(x.contas), 0) });

g('os_papeis_mirados_tem_fuga_de_rls_lida_e_service_role_nomeado',
  fugas.length === PAPEIS_MIRADOS.length && fugas.every((x) => x.ignorar_rls !== null && x.ignorar_rls !== undefined && x.super !== null && x.super !== undefined),
  { esperados: PAPEIS_MIRADOS.length, lidos: fugas.length, por_papel: fugas.map((x) => x.papel + ':bypass=' + x.ignorar_rls + ':super=' + x.super), ausentes: PAPEIS_MIRADOS.filter((p) => !fugas.some((x) => String(x.papel) === p)) });

const achados_na_peca = contaPessoal(eu.toString('utf8'));
g('nenhuma_escrita_tentada_e_nenhum_dado_pessoal_na_peca',
  escritasTentadas === 0 && leituras >= 8 && achados_na_peca === 0,
  { consultas_de_leitura: leituras, chamadas_de_escrita: escritasTentadas, padroes_contados: PADROES_DE_PESSOAL.length, achados_na_peca });

const vermelhos = portoes.filter((p) => !p.verde).map((p) => p.nome);
const veredito = vermelhos.length ? 'P268_VERMELHO_portoes=' + JSON.stringify(vermelhos) : 'P268_ESCRITA_MEDIDA ' + portoes.length + '/0';
const registo = {
  tipo: 'medida',
  veredito,
  porta_da_publicacao: {
    painel_de_autorizacoes_no_feixe_lido_por_p268: 'esta peca nao le o feixe, so o catalogo; a ausencia de painel vem do censo das candidatas',
    objecto_built_por_publicar: 'nenhum acima da v148 (medido pelo p211 nos ciclos §SM.115 e §SM.116)',
    custo_se_publicar_sem_ddl: navegadores_que_escrevem.length === 0
      ? 'o painel publicado nao consegue escrever uma concessao: conceder e revogar continua a ser SQL a mao'
      : 'o painel publicado escreve: ' + navegadores_que_escrevem.map((s) => s.papel + ':' + s.comando).join(','),
  },
  superficie_de_escrita: superficie,
  escrevem: escrevem.map((s) => s.papel + ':' + s.comando),
  navegadores_que_escrevem: navegadores_que_escrevem.map((s) => s.papel + ':' + s.comando),
  rls: classe[0] ? { ligado: classe[0].rls, forcar: classe[0].forcar, acl_crua: classe[0].graus_de_acl } : null,
  politicas,
  graus,
  fugas,
  funcoes,
  papeis_do_enum: enum_papeis.map((x) => x.papel),
  contas_por_papel,
  linhas_da_mesa: Number(linhas_da_mesa[0].linhas),
  o_que_prova: 'que o RLS da mesa esta ligado (ou nao) neste instante, quantas politicas existem e por que comando e papel, que graus nominais cada papel tem na mesa, quais dos quatro papeis mirados ignoram RLS, e por isso exactamente quais pares papel x comando podem hoje escrever uma concessao; prova tambem que as cinco funcoes miradas existem e com que graus de execucao, quantos valores tem o enum de papel e quantas contas caem em cada um.',
  o_que_NAO_prova: 'que o painel de autorizacoes exista em algum feixe (esta peca nao le feixe nem HTTP do sitio); que a escrita medida funcione de um navegador de facto - so le o catalogo; o efeito da PEN-51 ou da PEN-52, porque nenhuma das duas foi aplicada; nem pede politica, funcao ou grau novos.',
  o_que_este_verde_nao_autoriza: ['escrever no banco', 'aplicar DDL', 'publicar', 'mint ou rotacao de credenciais', 'git push'],
  instrumento: 'scripts/p268-pen53-quem-pode-escrever-concessoes.mjs',
  emissor_bytes: eu.length,
  emissor_md5: md5(eu),
  sufixo: SUF,
  consultas_de_leitura: leituras,
  chamadas_de_escrita: escritasTentadas,
  portoes: portoes.length,
  portoes_lidos: portoes,
  vermelhos,
  fixtures: fixtures.length,
  em: new Date().toISOString(),
};
if (existsSync(OUT)) throw new Error('ABORTA: ' + OUT + ' ja existe, de um P268_SUF novo');
writeFileSync(OUT, JSON.stringify(registo, null, 2));
console.log(veredito + ' registo=' + OUT);
console.log('escrevem=' + JSON.stringify(escrevem.map((s) => s.papel + ':' + s.comando)));
console.log('navegadores_que_escrevem=' + JSON.stringify(navegadores_que_escrevem.map((s) => s.papel + ':' + s.comando)));
console.log('rls=' + JSON.stringify(classe[0] ? { ligado: classe[0].rls, forcar: classe[0].forcar } : null) + ' politicas=' + politicas.length + ' graus=' + graus.length + ' linhas=' + Number(linhas_da_mesa[0].linhas) + ' leituras=' + leituras);
if (vermelhos.length) process.exit(1);
