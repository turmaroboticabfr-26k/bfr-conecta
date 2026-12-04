// P298-PEN-57 - preflight da candidata `p297-pen57-graus-de-anon-na-mesa-do-historico-ddl-candidata.sql` (SO LEITURA).
// porque: a candidata retira ao `anon` os oito graus nominais que o catalogo lhe da na mesa do historico, e
// nenhuma leitura de memoria diz se o estado de agora ainda e o medido. Esta peca confere quatro coisas:
// (i) que a procedencia citada pela ficha vive no registo da PEN-56 e que o produtor dela no disco tem a mesma
// pegada - e que e aquele registo que nomeia a lacuna como `peca_que_a_reverte = inexistente`;
// (ii) que o catalogo vivo de agora tem a ACL crua, os graus por papel, as duas politicas, os saltadores e os
// gatilhos que a ficha cita, julgado por modo (candidata = oito graus de `anon` presentes; reversao = zero);
// (iii) que a frase de graus da propria ficha nomeia exactamente os oito da lista, a mesa certa e o papel certo,
// e que a trilha do historico nao depende do `anon`: o unicos gatilho que escreve nesta mesa vive na mesa das
// concessoes e e SECURITY INVOKER, pelo que fechar o grau do anon nao parte a trilha;
// (iv) de onde vem o grau (as linhas de `pg_default_acl` do esquema com `anon=`), para a causa ficar medida e nao
// argumentada - e que esta pagina nao toca nesse default.
// modos: --candidata (default) = o banco ainda tem os oito graus; --reversao = a candidata ja foi aplicada e a
// pagina de reversao e a inversa medida (sem aplicacao, este modo da exactamente um vermelho: o do modo pedido).
// nada escreve no banco: toda consulta e select e a peca conta-as; o unico ficheiro escrito e o registo em evidence/.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { DIR, sql } from 'file:///C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta/scripts/c2-lib.mjs';

const REPO = DIR;
const SUF = process.env.P298_SUF;
if (!SUF) throw new Error('ABORTA: P298_SUF e obrigatorio, o registo nao se escreve por cima');
if (!/^[a-z0-9]+$/.test(String(SUF))) throw new Error('ABORTA: P298_SUF fora da gramatica de sufixo: ' + String(SUF).slice(0, 24));
const MODO = process.argv.includes('--reversao') ? 'reversao' : 'candidata';
const SELF = process.env.P298_SELFTESTE === '1';
const t0 = Date.now();
const MESA = 'public.bfr_municipal_grant_history';
const NOME_DA_MESA = 'bfr_municipal_grant_history';
const MESA_DA_CONCESSAO = 'bfr_municipal_access_grants';
const MESA_NOVA_ACL = '{postgres=arwdDxtm/postgres,anon=arwdDxtm/postgres,authenticated=arwdDxtm/postgres,service_role=arwdDxtm/postgres}';
const PAPEL = 'anon';
const GRAUS = ['DELETE', 'INSERT', 'MAINTAIN', 'REFERENCES', 'SELECT', 'TRIGGER', 'TRUNCATE', 'UPDATE'];
const POLITICAS = ['bfr_grant_history_append', 'bfr_grant_history_read'];
const SALTADORES_NA_MESA = ['postgres', 'service_role'];
const PAPEIS_COM_GRAUS = ['anon', 'authenticated', 'postgres', 'service_role'];
const GATILHO_DA_TRILHA = 'bfr_trg_municipal_grant_history';
const FUNCAO_DA_TRILHA = 'bfr_log_municipal_grant_change';
const FICHAS = {
  candidata: REPO + '/scripts/p297-pen57-graus-de-anon-na-mesa-do-historico-ddl-candidata.sql',
  reversao: REPO + '/scripts/p297-pen57-graus-de-anon-na-mesa-do-historico-ddl-reversao.sql',
  preflight: REPO + '/scripts/p298-pen57-graus-de-anon-na-mesa-do-historico-preflight.mjs',
  procedencia: REPO + '/evidence/p280-pen56-conferencia-pos-aplicacao-sm161d.json',
  produtor: REPO + '/scripts/p280-pen56-conferencia-pos-aplicacao.mjs',
  fonte: REPO + '/app/index.html',
};
const VEREDICTO_DE_PROCEDENCIA = 'P280_CONFERENCIA_POS_APLICACAO 15/0 · leituras=15 escritas=0 · fixtures=9/0';
const OUT = REPO + '/evidence/p298-pen57-' + (SELF ? 'selfteste-' : 'preflight-' + MODO + '-') + SUF + '.json';
const ASPA = String.fromCharCode(39);
const md5 = (b) => createHash('md5').update(b).digest('hex');
const leVerdadeiro = (v) => v === true || String(v) === 't';
const normal = (t) => String(t == null ? '' : t).replace(/\s+/g, ' ').trim();
const lit = (v) => ASPA + v + ASPA;
const unicos = (l) => [...new Set(l)].sort();
if (existsSync(OUT)) throw new Error('ABORTA: o registo ja existe, nao se escreve por cima: ' + OUT);

const ler = (nome) => {
  if (!existsSync(nome)) throw new Error('ABORTA: sem ficha em ' + nome);
  const buf = readFileSync(nome);
  return { caminho: nome, bytes: buf.length, md5: md5(buf), texto: buf.toString('utf8') };
};
const semComentarios = (texto) => String(texto).split('\n').filter((x) => !/^\s*--/.test(x)).join('\n');
const medidaDaFicha = (texto) => {
  const m = /^--\s*MEDIDA:\s*(.+)$/m.exec(String(texto));
  if (!m) throw new Error('ABORTA: a ficha nao tem linha MEDIDA, logo as cifras citadas nao tem origem verificavel');
  const saida = {};
  for (const par of normal(m[1]).split(' ')) {
    const p = par.split('=');
    if (p.length !== 2 || !/^\d+$/.test(p[1])) throw new Error('ABORTA: par da linha MEDIDA fora da forma chave=inteiro: ' + par);
    saida[p[0]] = Number(p[1]);
  }
  return saida;
};
const nomesDaFicha = (texto) => {
  const m = /^--\s*NOMES:\s*(.+)$/m.exec(String(texto));
  if (!m) throw new Error('ABORTA: a ficha nao tem linha NOMES, logo os nomes citados nao se conferem');
  const saida = {};
  for (const par of normal(m[1]).split(' ')) {
    const p = par.split('=');
    if (p.length !== 2) throw new Error('ABORTA: par da linha NOMES fora da forma chave=lista: ' + par);
    saida[p[0]] = p[1].split(',').map((x) => normal(x)).filter((x) => x.length > 0);
  }
  return saida;
};
const LICITOS = /^(BEGIN|COMMIT|SET LOCAL|REVOKE|GRANT|NOTIFY)\b/i;
const PROIBIDOS = /\b(ALTER TABLE|CREATE TABLE|DROP |INSERT INTO|UPDATE\s+\w+\s+SET\b|DELETE FROM|TRUNCATE\s+["a-z0-9_]|ALTER ROLE|ALTER DEFAULT|OWNER TO|RESET\b)/i;
const frases = (texto) => {
  const limpo = semComentarios(texto);
  const partes = [];
  let atual = '';
  let emAspa = false;
  for (let i = 0; i < limpo.length; i++) {
    const c = limpo[i];
    if (emAspa) { atual += c; if (c === ASPA) emAspa = false; continue; }
    if (c === ASPA) { emAspa = true; atual += c; continue; }
    if (c === ';') { partes.push(atual); atual = ''; continue; }
    atual += c;
  }
  if (atual.trim().length > 0) partes.push(atual);
  if (emAspa) throw new Error('ABORTA: a ficha tem aspa par partida, nenhuma contagem de frases vale');
  return partes.map(normal).filter((s) => s.length > 0);
};
const foraDosLicitos = (texto) => frases(texto).filter((s) => !LICITOS.test(s));
const verbosProibidos = (texto) => frases(texto).filter((s) => PROIBIDOS.test(s));
const ordemDosGraus = (texto) => {
  const re = /^\s*(REVOKE|GRANT)\b/gim;
  const vistos = [];
  let m;
  while ((m = re.exec(String(texto)))) vistos.push(m[1].toUpperCase());
  return vistos;
};
const grausDaFrase = (texto, verbo) => {
  const alvo = frases(texto).filter((s) => new RegExp('^' + verbo + '\\b', 'i').test(s));
  if (alvo.length !== 1) return { frases: alvo.length, graus: [], tabela: null, papel: null };
  const m = /^(REVOKE|GRANT)\s+([a-z, ]+?)\s+ON\s+([a-z0-9_.]+)\s+(FROM|TO)\s+([a-z_]+)$/i.exec(alvo[0]);
  if (!m) return { frases: 1, graus: [], tabela: null, papel: null };
  return { frases: 1, graus: m[2].split(',').map((x) => normal(x).toUpperCase()).sort(), tabela: m[3], papel: m[5] };
};
// os tres leitores novos desta peca sao funcoes puras para terem fixture dos dois sentidos: o que conta o grau de
// apagamento no default do esquema, o que intersecta papeis com a lista de bypass, e o que isola o gatilho duma mesa.
const defaultComPapel = (linhas, papel) => (linhas || []).filter((l) => String(l.clase) === 'r' && String(l.acl || '').indexOf(papel + '=') >= 0);
const filtraSaltadores = (papeis, bypass) => (papeis || []).filter((p) => (bypass || []).indexOf(p) >= 0).sort();
const gatilhosDaMesa = (linhas, mesa) => unicos((linhas || []).filter((t) => String(t.mesa) === mesa).map((t) => t.nome + '=' + t.evento));
const PADROES_DE_PESSOAL = [
  /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/,
  /\b\d{11}\b/,
  /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/,
  /(?:password|senha|apikey|api_key)\s*[:=]\s*['"][^'"]{6,}['"]/i,
];
const contaPessoal = (texto) => PADROES_DE_PESSOAL.map((p) => (String(texto).match(new RegExp(p.source, 'g')) || []).length).reduce((a, b) => a + b, 0);
function posicoesDe(texto, agulha) {
  const t = String(texto);
  const out = [];
  for (let i = t.indexOf(agulha); i >= 0; i = t.indexOf(agulha, i + agulha.length)) out.push(i);
  return out;
}
const aclSemPapel = (acl, papel) => '{' + String(acl).slice(1, -1).split(',').filter((x) => !x.startsWith(papel + '=')).join(',') + '}';
const soSelect = (c) => /^\s*(select|with)\b/i.test(String(c));
let leituras = 0;
let escritasTentadas = 0;
const vivo = async (consulta) => {
  leituras++;
  if (!soSelect(consulta)) escritasTentadas++;
  return sql(consulta);
};
const portoes = [];
const fixtures = [];
const g = (nome, verde, detalhe) => {
  if (detalhe === undefined) throw new Error('ABORTA: portao sem causa detalhada: ' + nome);
  portoes.push({ nome, verde: !!verde, detalhe });
};
const fx = (nome, dispara, naoDispara) => fixtures.push({ nome, dispara: !!dispara, nao_dispara: !!naoDispara });

// --- os leitores provam-se em execucao, com a cara positiva e a negativa na mesma corrida ---
const AMOSTRA = [
  '-- x',
  '-- MEDIDA: mesas_alvo=1 graus_de_anon=8',
  '-- NOMES: graus_de_anon=DELETE,UPDATE saltadores=postgres',
  'BEGIN;',
  'SET LOCAL statement_timeout = ' + lit('120s') + ';',
  'REVOKE DELETE, UPDATE ON ' + MESA + ' FROM anon;',
  'NOTIFY pgrst, ' + lit('reload schema') + ';',
  'COMMIT;',
].join('\n');
fx('a_ficha_le_as_cifras_e_recusa_valor_que_nao_e_inteiro',
  (() => { try { medidaDaFicha('-- MEDIDA: a=quatro'); return false; } catch (e) { return /ABORTA/.test(String(e.message)); } })(),
  medidaDaFicha(AMOSTRA).mesas_alvo === 1);
fx('os_nomes_partem_se_mantem_as_listas_ordenadas',
  nomesDaFicha(AMOSTRA).graus_de_anon.join(',') === 'DELETE,UPDATE',
  nomesDaFicha(AMOSTRA).saltadores.join(',') === 'postgres');
fx('o_corte_de_frases_nao_parte_no_ponto_e_virgula_que_vive_dentro_de_aspas',
  frases(AMOSTRA).length === 5,
  frases('COMMENT ON COLUMN public.profiles.role IS ' + lit('a;b') + ';').length === 1);
fx('os_verbos_proibidos_pegam_o_comando_truncate_e_nao_o_grau_truncate_da_revogacao',
  verbosProibidos('TRUNCATE ' + MESA + ';').length === 1 && verbosProibidos('ALTER TABLE ' + MESA + ' OWNER TO postgres;').length === 1,
  verbosProibidos('REVOKE DELETE, TRUNCATE, UPDATE ON ' + MESA + ' FROM anon;').length === 0);
fx('a_lista_de_licitos_recusa_um_create_function_e_aceita_a_amostra',
  foraDosLicitos('CREATE OR REPLACE FUNCTION public.f() RETURNS int AS $fn$ SELECT 1 $fn$;').length === 1,
  foraDosLicitos(AMOSTRA).length === 0);
fx('a_ordem_dos_graus_chumba_a_pagina_que_da_o_grau_antes_de_o_retirar',
  ordemDosGraus('GRANT DELETE ON ' + MESA + ' TO anon;\nREVOKE DELETE ON ' + MESA + ' FROM anon;').join(',') !== 'REVOKE',
  ordemDosGraus('REVOKE DELETE ON ' + MESA + ' FROM anon;').join(',') === 'REVOKE');
fx('a_frase_de_graus_le_lista_alvo_e_papel_e_chumba_verbo_ou_mesa_trocada',
  (() => { const r = grausDaFrase('REVOKE DELETE, INSERT, UPDATE ON ' + MESA + ' FROM anon;', 'REVOKE'); return r.frases === 1 && r.graus.join(',') === 'DELETE,INSERT,UPDATE' && r.tabela === MESA && r.papel === 'anon'; })(),
  grausDaFrase('REVOKE DELETE ON public.outra_mesa FROM anon;', 'REVOKE').tabela !== MESA && grausDaFrase('REVOKE DELETE ON ' + MESA + ' TO anon;', 'GRANT').frases === 0);
// os tres leitores novos: cada um com cara positiva e negativa, porque um contador sem positivo nao e medida.
fx('o_contador_de_default_pega_a_classe_r_com_o_papel_e_recusa_as_outras_classes',
  defaultComPapel([{ clase: 'r', acl: '{anon=a/postgres}' }, { clase: 'f', acl: '{anon=X/postgres}' }, { clase: 'S', acl: '{anon=r/postgres}' }], PAPEL).length === 1,
  defaultComPapel([{ clase: 'r', acl: '{authenticated=a/postgres}' }, { clase: 'r', acl: '{postgres=a/postgres}' }], PAPEL).length === 0);
fx('a_interseccao_dos_saltadores_nunca_inventa_um_papel_fora_da_lista',
  filtraSaltadores(['service_role', 'postgres', 'authenticated'], ['postgres', 'service_role', 'supabase_admin']).join(',') === 'postgres,service_role',
  filtraSaltadores(['anon', 'authenticated'], ['postgres', 'service_role']).length === 0);
fx('o_gatilho_le_so_por_mesa_e_nao_confunde_a_mesa_dos_graus_com_a_do_historico',
  gatilhosDaMesa([{ mesa: MESA_DA_CONCESSAO, nome: GATILHO_DA_TRILHA, evento: 'INSERT' }, { mesa: NOME_DA_MESA, nome: 'outro', evento: 'DELETE' }], NOME_DA_MESA).join(',') === 'outro=DELETE',
  gatilhosDaMesa([{ mesa: MESA_DA_CONCESSAO, nome: GATILHO_DA_TRILHA, evento: 'INSERT' }], NOME_DA_MESA).length === 0);
fx('a_expectativa_da_reversao_e_a_acl_sem_o_papel_e_nao_a_acl_de_antes',
  aclSemPapel(MESA_NOVA_ACL, PAPEL).indexOf(PAPEL + '=') < 0 && aclSemPapel(MESA_NOVA_ACL, PAPEL).split(',').length === 3,
  aclSemPapel(MESA_NOVA_ACL, 'service_role').indexOf(PAPEL + '=') >= 0);

// o selfteste e a cara dos leitores: corre sem banco e sem catalogo, por isso rebate antes das consultas.
if (SELF) {
  const rotaFx = fixtures.filter((f) => !f.dispara || !f.nao_dispara).map((f) => f.nome);
  const aqui = readFileSync(FICHAS.preflight);
  const reg = {
    tipo: 'selfteste',
    veredito: 'P298_SELFTESTE ' + fixtures.length + '/' + rotaFx.length,
    em: new Date().toISOString(),
    msd: Date.now() - t0,
    emissor_bytes: aqui.length,
    emissor_md5: md5(aqui),
    o_que_prova: 'que cada leitor da ficha (MEDIDA, NOMES, corte de frases por aspa, verbos licitos e proibidos com o grau TRUNCATE dentro da REVOKE e o ALTER DEFAULT proibido, ordem dos graus, a frase de graus com lista, mesa e papel, o contador de default por classe, a interseccao dos saltadores, o gatilho por mesa e a ACL sem o papel) tem cara positiva e negativa na mesma corrida',
    o_que_NAO_prova: 'nada sobre o catalogo vivo nem sobre o fonte do repo: o selfteste nao corre consultas, e o portao que julga o banco e o modo esta na corrida de medida',
    fixtures,
    rota: rotaFx,
  };
  writeFileSync(OUT, JSON.stringify(reg, null, 1) + '\n', 'utf8');
  console.log(reg.veredito + (rotaFx.length ? ' [' + rotaFx.join(',') + ']' : ''));
  console.log('P298_REGISTO_ESCRITO ' + OUT + ' ' + Buffer.byteLength(JSON.stringify(reg, null, 1) + '\n', 'utf8') + ' B');
  process.exit(rotaFx.length ? 1 : 0);
}

// --- o registo de procedencia: a cifra citada tem de viver no artefacto que a produz ---
const reg280buf = ler(FICHAS.procedencia);
const produtor = ler(FICHAS.produtor);
const reg280 = JSON.parse(reg280buf.texto);
const estado280 = reg280.estado_lido_agora;
const lacuna280 = reg280.lacuna_de_grau_de_anon_na_mesa_nova;
const aclDoRegisto = estado280 && typeof estado280.acl_da_mesa_nova === 'string' ? estado280.acl_da_mesa_nova : null;
if (!estado280 || !lacuna280) throw new Error('ABORTA: o registo da procedencia nao tem os campos que a ficha cita (estado_lido_agora, lacuna_de_grau_de_anon_na_mesa_nova)');

// --- o catalogo vivo ---
const tabela = await vivo('select relname as mesa, relkind as clase, relrowsecurity as rls, relforcerowsecurity as forca, relacl::text as acl,' +
  ' (select count(*)::int from ' + MESA + ') as linhas' +
  ' from pg_class where oid = ' + lit(MESA) + '::regclass');
const mesasComONome = await vivo('select relname as mesa, relkind as clase from pg_class' +
  ' where relname = ' + lit(NOME_DA_MESA) + ' and relnamespace = ' + lit('public') + '::regnamespace');
const grausNaMesa = await vivo('select coalesce(r.rolname, ' + ASPA + '(sem papel)' + ASPA + ') as papel, a.privilege_type as grau' +
  ' from pg_class c, aclexplode(c.relacl) a left join pg_roles r on r.oid = a.grantee where c.oid = ' + lit(MESA) + '::regclass');
const papeisNaMesa = await vivo('select distinct coalesce(r.rolname, ' + ASPA + '(sem papel)' + ASPA + ') as papel' +
  ' from pg_class c, aclexplode(c.relacl) a left join pg_roles r on r.oid = a.grantee where c.oid = ' + lit(MESA) + '::regclass');
const privilegios = await vivo('select g as grau, has_table_privilege(' + lit(PAPEL) + ', ' + lit(MESA) + ', g) as tem' +
  ' from unnest(array[' + GRAUS.map((x) => lit(x)).join(',') + ']) as g');
const politicas = await vivo('select polcmd as letra, polname as nome,' +
  ' (select string_agg(r.rolname, ' + lit(',') + ' order by r.rolname) from unnest(polroles) u join pg_roles r on r.oid = u) as papeis' +
  ' from pg_policy where polrelid = ' + lit(MESA) + '::regclass order by polcmd, polname');
const saltosDaMesa = await vivo('select rolname as papel, rolbypassrls as salta from pg_roles' +
  ' where rolname in (' + PAPEIS_COM_GRAUS.map((x) => lit(x)).join(',') + ') and rolbypassrls = true');
const saltosDoCluster = await vivo('select rolname as papel from pg_roles where rolbypassrls = true order by rolname');
const gatilhos = await vivo('select event_object_table as mesa, trigger_name as nome, event_manipulation as evento' +
  ' from information_schema.triggers where event_object_schema = ' + lit('public') +
  ' and event_object_table in (' + lit(NOME_DA_MESA) + ',' + lit(MESA_DA_CONCESSAO) + ') order by 1, 2, 3');
const funcDaTrilha = await vivo('select p.proname as nome, p.prosecdef as definer, r.rolname as dono from pg_proc p' +
  ' join pg_roles r on r.oid = p.proowner where p.proname = ' + lit(FUNCAO_DA_TRILHA));
const defaultes = await vivo('select d.defaclobjtype as clase, d.defaclacl::text as acl from pg_default_acl d' +
  ' join pg_namespace n on n.oid = d.defaclnamespace where n.nspname = ' + lit('public'));
const trilhaEscreveComo = await vivo('select mudou_papel as papel, count(*)::int as linhas from ' + MESA + ' group by 1 order by 1');

const grausDeAnon = unicos(grausNaMesa.filter((x) => x.papel === PAPEL).map((x) => x.grau));
const papeisAgora = unicos(papeisNaMesa.map((x) => x.papel));
const papeisEsperados = (MODO === 'candidata' ? PAPEIS_COM_GRAUS : PAPEIS_COM_GRAUS.filter((x) => x !== PAPEL)).slice().sort();
const porLetra = {};
for (const p of politicas) porLetra[p.letra] = (porLetra[p.letra] || 0) + 1;
const nomesDePolitica = unicos(politicas.map((p) => p.nome));
const papeisDasPoliticas = unicos(politicas.flatMap((p) => String(p.papeis || '').split(',').map((x) => normal(x)).filter((x) => x.length > 0)));
const saltadoresMedidos = filtraSaltadores(papeisAgora, unicos(saltosDoCluster.map((s) => s.papel)));
const bypassDoCluster = unicos(saltosDoCluster.map((s) => s.papel));
const gatilhosNaMesaNova = gatilhosDaMesa(gatilhos, NOME_DA_MESA);
const gatilhosNaMesaDaConcessao = gatilhosDaMesa(gatilhos, MESA_DA_CONCESSAO);
const defaultComAnon = defaultComPapel(defaultes, PAPEL);
const fonte = ler(FICHAS.fonte);
const referenciasNoFonte = posicoesDe(fonte.texto, NOME_DA_MESA).length;

// --- os portoes ---
const m = medidaDaFicha(ler(FICHAS.candidata).texto);
const n = nomesDaFicha(ler(FICHAS.candidata).texto);
g('procedencia_da_lacuna_lida_do_registo_e_nao_da_memoria',
  reg280.veredito === VEREDICTO_DE_PROCEDENCIA && reg280.emissor_md5 === produtor.md5 && Number(reg280.emissor_bytes) === produtor.bytes &&
  (lacuna280.graus_lidos || []).length === m.graus_de_anon &&
  Array.isArray(estado280.graus_de_anon_na_mesa_das_concessoes) && estado280.graus_de_anon_na_mesa_das_concessoes.length === 0 &&
  String(lacuna280.peca_que_a_reverte).indexOf('inexistente') === 0,
  { veredito_lido: reg280.veredito, esperado: VEREDICTO_DE_PROCEDENCIA, emissor_bytes_registo: reg280.emissor_bytes, produtor_bytes: produtor.bytes, emissor_md5_bate: reg280.emissor_md5 === produtor.md5, graus_lidos_na_procedencia: lacuna280.graus_lidos, graus_de_anon_na_mesa_das_concessoes: estado280.graus_de_anon_na_mesa_das_concessoes, peca_que_a_reverte: lacuna280.peca_que_a_reverte });
g('a_mesa_resolve_por_classe_e_o_rls_do_catalogo_e_o_do_registo',
  tabela.length === m.mesas_alvo && mesasComONome.length === m.mesas_alvo && mesasComONome.every((x) => String(x.clase) === 'r') &&
  leVerdadeiro(tabela[0].rls) === true && leVerdadeiro(tabela[0].forca) === false &&
  estado280.rls_da_mesa_nova.ligado === leVerdadeiro(tabela[0].rls) && estado280.rls_da_mesa_nova.forcado === leVerdadeiro(tabela[0].forca),
  { mesas_alvo_da_ficha: m.mesas_alvo, linhas_lidas: tabela.length, objetos_com_o_nome: mesasComONome, rls: tabela[0].rls, forca: tabela[0].forca, rls_da_procedencia: estado280.rls_da_mesa_nova, linhas_da_mesa: tabela[0].linhas });
g('o_estado_do_banco_e_o_do_modo_pedido',
  (MODO === 'candidata'
    ? grausDeAnon.join(',') === GRAUS.join(',') && GRAUS.length === m.graus_de_anon && privilegios.every((x) => leVerdadeiro(x.tem) === true) && tabela[0].acl === aclDoRegisto
    : grausDeAnon.length === 0 && privilegios.every((x) => leVerdadeiro(x.tem) === false) && tabela[0].acl === aclSemPapel(aclDoRegisto, PAPEL)) &&
  papeisAgora.join(',') === papeisEsperados.join(',') &&
  grausNaMesa.length === (MODO === 'candidata' ? m.linhas_de_grau : m.linhas_de_grau - m.graus_de_anon),
  { modo: MODO, graus_de_anon_agora: grausDeAnon, graus_esperados: MODO === 'candidata' ? GRAUS : [], privilegios_por_grau: privilegios.map((x) => x.grau + ':' + (leVerdadeiro(x.tem) === true ? 'sim' : 'nao')), acl_agora: tabela[0].acl, acl_esperada_no_modo: MODO === 'candidata' ? aclDoRegisto : aclSemPapel(aclDoRegisto, PAPEL), papeis_agora: papeisAgora, papeis_esperados: papeisEsperados, linhas_de_grau_agora: grausNaMesa.length, linhas_esperadas: MODO === 'candidata' ? m.linhas_de_grau : m.linhas_de_grau - m.graus_de_anon });
g('as_duas_politicas_existem_por_nome_so_para_authenticated_e_nenhuma_de_delete',
  politicas.length === m.politicas_da_mesa && nomesDePolitica.join(',') === POLITICAS.slice().sort().join(',') &&
  (porLetra.d || 0) === m.policy_de_delete && unicos(n.politicas).join(',') === POLITICAS.slice().sort().join(',') &&
  papeisDasPoliticas.length === 1 && papeisDasPoliticas[0] === 'authenticated',
  { politicas_lidas: politicas.length, nomes: nomesDePolitica, nomes_da_ficha: n.politicas, por_comando: porLetra, papeis: papeisDasPoliticas });
g('os_graus_da_mesa_sao_oito_por_papel_e_os_papeis_sao_os_da_ficha',
  papeisAgora.length > 0 && papeisAgora.every((x) => PAPEIS_COM_GRAUS.includes(x)) &&
  grausNaMesa.length === papeisAgora.length * GRAUS.length &&
  unicos(n.papeis_com_graus).join(',') === PAPEIS_COM_GRAUS.slice().sort().join(',') &&
  m.papeis_com_graus === PAPEIS_COM_GRAUS.length,
  { papeis_agora: papeisAgora, papeis_da_ficha: n.papeis_com_graus, cifra_papeis_da_ficha: m.papeis_com_graus, linhas_de_grau_agora: grausNaMesa.length, graus_por_papel: GRAUS.length });
g('quem_salta_o_rls_na_mesa_e_no_cluster_sao_os_da_ficha_e_os_dois_papeis_de_navegador_nao',
  saltadoresMedidos.join(',') === SALTADORES_NA_MESA.slice().sort().join(',') && unicos(n.saltadores).join(',') === SALTADORES_NA_MESA.slice().sort().join(',') &&
  bypassDoCluster.length === m.saltadores_no_cluster && saltadoresMedidos.length === m.saltadores_na_mesa &&
  !saltadoresMedidos.includes(PAPEL) && !saltadoresMedidos.includes('authenticated') && !bypassDoCluster.includes(PAPEL) && !bypassDoCluster.includes('authenticated'),
  { saltadores_na_mesa_medidos: saltadoresMedidos, saltadores_da_ficha: n.saltadores, cifra_da_mesa: m.saltadores_na_mesa, bypass_no_cluster: bypassDoCluster, cifra_do_cluster: m.saltadores_no_cluster, papeis_consultados: PAPEIS_COM_GRAUS.length });
g('a_trilha_do_historico_nao_depende_do_grau_de_anon',
  gatilhosNaMesaNova.length === m.gatilhos_na_mesa && gatilhosNaMesaDaConcessao.length === 3 &&
  gatilhosNaMesaDaConcessao.every((x) => String(x).indexOf(GATILHO_DA_TRILHA + '=') === 0) &&
  funcDaTrilha.length === 1 && leVerdadeiro(funcDaTrilha[0].definer) === false && funcDaTrilha[0].dono === 'postgres' &&
  trilhaEscreveComo.length > 0 && trilhaEscreveComo.every((x) => x.papel !== PAPEL),
  { gatilhos_na_mesa_nova: gatilhosNaMesaNova, gatilhos_na_mesa_das_concessoes: gatilhosNaMesaDaConcessao, funcao_da_trilha: funcDaTrilha, papeis_que_escreveram_na_trilha: trilhaEscreveComo });
g('a_ficha_revoga_exactamente_os_oito_graus_e_a_reversao_devolve_os_mesmos',
  (() => {
    const cand = grausDaFrase(ler(FICHAS.candidata).texto, 'REVOKE');
    const rev = grausDaFrase(ler(FICHAS.reversao).texto, 'GRANT');
    return cand.frases === 1 && cand.graus.join(',') === GRAUS.join(',') && cand.tabela === MESA && cand.papel === PAPEL &&
      rev.frases === 1 && rev.graus.join(',') === GRAUS.join(',') && rev.tabela === MESA && rev.papel === PAPEL &&
      unicos(n.graus_de_anon).join(',') === GRAUS.join(',') && unicos(n.mesa).join(',') === NOME_DA_MESA;
  })(),
  { candidata: grausDaFrase(ler(FICHAS.candidata).texto, 'REVOKE'), reversao: grausDaFrase(ler(FICHAS.reversao).texto, 'GRANT'), graus_esperados: GRAUS, graus_da_ficha: n.graus_de_anon, mesa_da_ficha: n.mesa, mesa_esperada: NOME_DA_MESA });
g('a_ficha_nao_tem_verbo_fora_dos_licitos_nem_proibido',
  foraDosLicitos(ler(FICHAS.candidata).texto).length === 0 && foraDosLicitos(ler(FICHAS.reversao).texto).length === 0 &&
  verbosProibidos(ler(FICHAS.candidata).texto).length === 0 && verbosProibidos(ler(FICHAS.reversao).texto).length === 0 &&
  ordemDosGraus(ler(FICHAS.candidata).texto).join(',') === 'REVOKE' &&
  ordemDosGraus(ler(FICHAS.reversao).texto).join(',') === 'GRANT',
  { fora_da_candidata: foraDosLicitos(ler(FICHAS.candidata).texto), fora_da_reversao: foraDosLicitos(ler(FICHAS.reversao).texto), proibidos_da_candidata: verbosProibidos(ler(FICHAS.candidata).texto), proibidos_da_reversao: verbosProibidos(ler(FICHAS.reversao).texto), ordem_candidata: ordemDosGraus(ler(FICHAS.candidata).texto), ordem_reversao: ordemDosGraus(ler(FICHAS.reversao).texto) });
g('nenhuma_escrita_tentada_e_as_cifras_de_conta_batem',
  escritasTentadas === 0 && leituras >= 10 && referenciasNoFonte === m.referencias_no_fonte_do_repo &&
  Number(tabela[0].linhas) === m.linhas_na_mesa && grausNaMesa.length === papeisNaMesa.length * GRAUS.length && grausNaMesa.length >= GRAUS.length,
  { leituras: leituras, escritas_tentadas: escritasTentadas, referencias_no_fonte_medidas: referenciasNoFonte, referencias_da_ficha: m.referencias_no_fonte_do_repo, fonte_bytes: fonte.bytes, fonte_md5: fonte.md5, linhas_da_mesa_agora: tabela[0].linhas, linhas_da_ficha: m.linhas_na_mesa, papeis_na_mesa: papeisNaMesa.length, graus_na_mesa: grausNaMesa.length });
g('a_causa_da_herdanca_e_medida_e_esta_pagina_nao_a_toca',
  defaultComAnon.length === m.privilegios_default_de_mesa_com_anon && defaultes.length >= m.privilegios_default_de_mesa_com_anon &&
  defaultComAnon.every((x) => String(x.acl).indexOf(PAPEL + '=arwdDxtm') >= 0) &&
  verbosProibidos(ler(FICHAS.candidata).texto).length === 0 &&
  semComentarios(ler(FICHAS.candidata).texto).toUpperCase().indexOf('ALTER DEFAULT') < 0 &&
  semComentarios(ler(FICHAS.reversao).texto).toUpperCase().indexOf('ALTER DEFAULT') < 0,
  { linhas_de_default_no_esquema: defaultes.length, com_grau_de_anon_na_classe_r: defaultComAnon.length, cifra_da_ficha: m.privilegios_default_de_mesa_com_anon, acls: defaultes.map((x) => x.clase + ':' + x.acl) });
g('nenhum_dado_pessoal_entra_no_registo',
  contaPessoal(ler(FICHAS.candidata).texto) === 0 && contaPessoal(ler(FICHAS.reversao).texto) === 0 &&
  contaPessoal(JSON.stringify(portoes.map((p) => p.nome))) === 0,
  { padroes_variados: PADROES_DE_PESSOAL.length, fichas_varridas: 2, achados_nas_fichas: contaPessoal(ler(FICHAS.candidata).texto) + contaPessoal(ler(FICHAS.reversao).texto) });

// nenhuma cifra ou nome da ficha pode ficar sem portao: a lista declara-se por nome e o portao chumba se o
// mapa e a ficha lida divergirem, porque uma chave nova na linha MEDIDA nao tem de passar muda.
const CIFRA_JULGADA = {
  mesas_alvo: 'a_mesa_resolve_por_classe_e_o_rls_do_catalogo_e_o_do_registo',
  papeis_com_graus: 'os_graus_da_mesa_sao_oito_por_papel_e_os_papeis_sao_os_da_ficha',
  graus_de_anon: 'o_estado_do_banco_e_o_do_modo_pedido',
  linhas_de_grau: 'o_estado_do_banco_e_o_do_modo_pedido',
  politicas_da_mesa: 'as_duas_politicas_existem_por_nome_so_para_authenticated_e_nenhuma_de_delete',
  policy_de_delete: 'as_duas_politicas_existem_por_nome_so_para_authenticated_e_nenhuma_de_delete',
  saltadores_na_mesa: 'quem_salta_o_rls_na_mesa_e_no_cluster_sao_os_da_ficha_e_os_dois_papeis_de_navegador_nao',
  saltadores_no_cluster: 'quem_salta_o_rls_na_mesa_e_no_cluster_sao_os_da_ficha_e_os_dois_papeis_de_navegador_nao',
  referencias_no_fonte_do_repo: 'nenhuma_escrita_tentada_e_as_cifras_de_conta_batem',
  linhas_na_mesa: 'nenhuma_escrita_tentada_e_as_cifras_de_conta_batem',
  gatilhos_na_mesa: 'a_trilha_do_historico_nao_depende_do_grau_de_anon',
  privilegios_default_de_mesa_com_anon: 'a_causa_da_herdanca_e_medida_e_esta_pagina_nao_a_toca',
};
const NOME_JULGADO = {
  mesa: 'a_ficha_revoga_exactamente_os_oito_graus_e_a_reversao_devolve_os_mesmos',
  graus_de_anon: 'a_ficha_revoga_exactamente_os_oito_graus_e_a_reversao_devolve_os_mesmos',
  papeis_com_graus: 'os_graus_da_mesa_sao_oito_por_papel_e_os_papeis_sao_os_da_ficha',
  politicas: 'as_duas_politicas_existem_por_nome_so_para_authenticated_e_nenhuma_de_delete',
  saltadores: 'quem_salta_o_rls_na_mesa_e_no_cluster_sao_os_da_ficha_e_os_dois_papeis_de_navegador_nao',
};
const nomesDosPortoes = portoes.map((p) => p.nome);
g('nenhuma_cifra_ou_nome_da_ficha_fica_sem_portao',
  unicos(Object.keys(m)).join('|') === unicos(Object.keys(CIFRA_JULGADA)).join('|') &&
  unicos(Object.keys(n)).join('|') === unicos(Object.keys(NOME_JULGADO)).join('|') &&
  Object.values(CIFRA_JULGADA).concat(Object.values(NOME_JULGADO)).every((nome) => nomesDosPortoes.includes(nome)),
  { cifras_da_ficha: unicos(Object.keys(m)), cifras_fora_do_mapa: unicos(Object.keys(m)).filter((k) => !(k in CIFRA_JULGADA)), mapa_fora_das_cifras: unicos(Object.keys(CIFRA_JULGADA)).filter((k) => !(k in m)), nomes_da_ficha: unicos(Object.keys(n)), nomes_fora_do_mapa: unicos(Object.keys(n)).filter((k) => !(k in NOME_JULGADO)), mapa_fora_dos_nomes: unicos(Object.keys(NOME_JULGADO)).filter((k) => !(k in n)), portoes_nao_corridos: Object.values(CIFRA_JULGADA).concat(Object.values(NOME_JULGADO)).filter((nome) => !nomesDosPortoes.includes(nome)) });

const vermelhos = portoes.filter((p) => !p.verde).map((p) => p.nome);
const fixtures_rota = fixtures.filter((f) => !f.dispara || !f.nao_dispara).map((f) => f.nome);
const veredito = (MODO === 'candidata' ? 'P298_PREFLIGHT_CANDIDATA ' : 'P298_PREFLIGHT_REVERSAO ') + portoes.length + '/' + vermelhos.length;

const registo = {
  tipo: 'preflight',
  modo: MODO,
  veredito,
  em: new Date().toISOString(),
  msd: Date.now() - t0,
  o_que_prova: 'que o catalogo vivo de agora fixa a mesa ' + NOME_DA_MESA + ' com o RLS ligado e a forca desligada, que o papel ' + PAPEL + ' tem exactamente os oito graus nominais da ficha neste modo (ou zero, no modo reversao), que as duas politicas existem por nome e so para authenticated com zero de DELETE, que os dois papeis de navegador nao saltam o RLS (na mesa e no cluster), que a frase de graus da ficha revoga (e a da reversao devolve) a mesma lista de oito com a mesa e o papel certos, que a trilha do historico e escrita por um gatilho SECURITY INVOKER da mesa das concessoes que nunca escreve como ' + PAPEL + ', de onde vem o grau (as linhas de default do esquema com ' + PAPEL + '=) e que esta pagina nao toca nesse default, e que o fonte do repo tem ' + referenciasNoFonte + ' referencias a mesa',
  o_que_NAO_prova: 'que o anon hoje leia ou escreva um byte - esta peca so le o catalogo; que nenhum cliente fora do repo use a mesa com o anon; o efeito de aplicar (mede-se na conferencia do aplicador depois); e que o grau nao volte por outra mesa nova, porque o default do esquema fica como esta',
  o_que_este_verde_nao_autoriza: 'aplicar a candidata, publicar feixe, mintar contas, rodar rotacao, aplicar a PEN-60 ou a PEN-59, ou enviar nada - a pagina de DDL so corre com o OK literal do dono nomeando o caminho dela',
  emissor_bytes: ler(FICHAS.preflight).bytes,
  emissor_md5: ler(FICHAS.preflight).md5,
  fichas: Object.keys(FICHAS).reduce((acc, k) => { acc[k] = { caminho: FICHAS[k].replace(REPO + '/', ''), bytes: ler(FICHAS[k]).bytes, md5: ler(FICHAS[k]).md5 }; return acc; }, {}),
  procedencia: { registo: 'evidence/p280-pen56-conferencia-pos-aplicacao-sm161d.json', veredito: reg280.veredito, emissor_md5: reg280.emissor_md5, acl_do_registo: aclDoRegisto, peca_que_a_reverte: lacuna280.peca_que_a_reverte },
  catalogo: {
    acl_crua: tabela[0].acl,
    graus_por_papel: unicos(grausNaMesa.map((x) => x.papel + ':' + x.grau)),
    papeis_com_graus: papeisAgora,
    politicas_por_letra: porLetra,
    papeis_das_politicas: papeisDasPoliticas,
    saltadores_na_mesa: saltadoresMedidos,
    bypass_no_cluster: bypassDoCluster,
    gatilhos_na_mesa_nova: gatilhosNaMesaNova,
    gatilhos_na_mesa_das_concessoes: gatilhosNaMesaDaConcessao,
    funcao_da_trilha: funcDaTrilha,
    papeis_que_escreveram_na_trilha: trilhaEscreveComo,
    linhas_da_mesa: tabela[0].linhas,
  },
  causa_da_herdanca: { linhas_de_default_no_esquema: defaultes.length, com_grau_de_anon_na_classe_r: defaultComAnon.length, acls: defaultes.map((x) => x.clase + ':' + x.acl) },
  fonte: { caminho: FICHAS.fonte.replace(REPO + '/', ''), bytes: fonte.bytes, md5: fonte.md5, referencias: referenciasNoFonte },
  medida_da_ficha: m,
  nomes_da_ficha: n,
  portoes,
  vermelhos,
  fixtures: { total: fixtures.length, rota: fixtures_rota },
  leituras_de_catalogo: leituras,
  chamadas_de_escrita: escritasTentadas,
  zeros: { ddl_aplicado: 0, publicacao: 0, mint: 0, rotacao: 0, push: 0, delete_de_dados: 0, bytes_do_ar_alterados: 0 },
};
const saida = JSON.stringify(registo, null, 1) + '\n';
if (vermelhos.length) console.log('VERMELHOS=' + JSON.stringify(vermelhos));
if (fixtures_rota.length) console.log('FIXTURES_ROTA=' + JSON.stringify(fixtures_rota));
writeFileSync(OUT, saida, 'utf8');
console.log(veredito + ' · leituras=' + leituras + ' escritas=' + escritasTentadas + ' · fixtures=' + fixtures.length + '/' + fixtures_rota.length);
console.log('P298_REGISTO_ESCRITO ' + OUT + ' ' + Buffer.byteLength(saida, 'utf8') + ' B');
if (vermelhos.length + fixtures_rota.length) process.exit(1);
