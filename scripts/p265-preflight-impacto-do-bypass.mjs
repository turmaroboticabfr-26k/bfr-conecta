// P265 -- LEITURA. O impacto de tirar o acesso municipal do ramo do papel, medido no catalogo vivo.
//
// porque: a porta de DDL foi apresentada com a frase-modelo «Aplicar o DDL da peça scripts/pNNN-...», e o dono
// colou-a de volta. Uma porta com um nome que não existe no disco não é uma decisão dele — é trabalho meu por
// fazer. Esta peça fecha o degrau anterior à escrita: mede no banco, em leitura, (i) se o ramo do papel ainda
// está na definição viva de `bfr_is_municipal_authority()`, (ii) quantos perfis entrariam hoje por esse ramo
// sem ter concessão viva, (iii) se a mesa de concessões tem coluna de estado (o §2 do briefing pede
// ativo/suspenso/revogado), (iv) a que município apontam as concessões e quantas escolas esse município tem no
// escopo, (v) o que a mesa de auditoria contém no instante. Sem estes números a remoção do bypass é uma
// mudança de segurança às cegas: pode calhar em cima de gente real (o §14 do briefing proíbe estragar o que
// já funciona) ou pode ser um ramo morto que não fecha nada.
//
// Regras: 0 escrita, 0 DDL, 0 publicação, 0 mint, 0 rotação. Nenhum e-mail, nenhum token, nenhuma senha no
// artefacto — o que sai são contagens, papéis, prefixos de uuid de 8 caracteres e nomes de município.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';

const REPO = path.resolve(fileURLToPath(import.meta.url), '..', '..');
const SUFIXO = process.env.P265_SUF;
const { sql } = await import(pathToFileURL(path.join(REPO, 'scripts', 'c2-lib.mjs')).href);

const REL = (p) => path.relative(REPO, p).split(path.sep).join('/');
const pegada = (abs) => {
  const b = fs.readFileSync(abs);
  return { bytes: b.length, md5: createHash('md5').update(b).digest('hex') };
};
const PREDICADOS = ['bfr_is_municipal_authority', 'bfr_has_municipal_grant', 'bfr_is_platform_admin'];
const MESA = 'bfr_municipal_access_grants';

// ——— predicações puras, cada uma com os dois lados provados ———
// (1) O ramo do papel numa definição lida do catálogo. A agulha é o nome do papel comparado a um literal de
// string; um comentário que cite o papel sem comparação não conta, senão o detector apanha a própria justificação.
const RAMO_PAPEL = /\brole\s*=\s*'([a-z_]+)'/;
const leRamoDoPapel = (def) => {
  const m = RAMO_PAPEL.exec(String(def || '').replace(/--[^\n]*/g, ''));
  return m ? m[1] : null;
};
const FIX_RAMO_SIM = "SELECT public.bfr_has_municipal_grant(NULL) OR COALESCE((SELECT true FROM public.profiles WHERE id = auth.uid() AND role = 'education_supervisor'::account_role), false);";
const FIX_RAMO_NAO = 'SELECT public.bfr_has_municipal_grant(NULL);';
const FIX_RAMO_SO_COMENTARIO = "-- nunca o papel 'education_supervisor' como prova\nSELECT public.bfr_has_municipal_grant(NULL);";
// (2) O detector de coluna de estado: a lista de colunas lida do catálogo, não a memória do desenho.
const temColunaDeEstado = (colunas) => colunas.some((c) => /^(status|estado)$/i.test(String(c)));
const FIX_COLUNAS_SEM_ESTADO = ['id', 'profile_id', 'municipality_id', 'municipal_role', 'granted_by', 'granted_at', 'revoked_by', 'revoked_at'];
const FIX_COLUNAS_COM_ESTADO = FIX_COLUNAS_SEM_ESTADO.concat(['status']);
// (3) A coluna de tempo da mesa de auditoria tem duas grafias neste repo (`created_at` noutros sítios, `at`
// aqui). Uma régua duma só forma chumba a corrida por falta de agulha, nao por falta de dados: escolhe-se o nome
// que existe no catalogo lido e o outro fica registado como nao aplicavel.
const NOMES_DE_TEMPO = ['created_at', 'at'];
const nomeDaColunaDeTempo = (colunas) => NOMES_DE_TEMPO.find((n) => colunas.includes(n)) || null;
const FIX_TEMPO_AT = ['id', 'action', 'actor', 'at', 'detail', 'entity'];
const FIX_TEMPO_CREATED = ['id', 'action', 'actor', 'created_at', 'entity'];
const FIX_TEMPO_NENHUM = ['id', 'action', 'actor'];
// (3) Quem entra só pelo papel: precisa do papel do ramo e de não ter concessão viva.
const entraSoPeloPapel = (perfil, papelDoRamo, idsComConcessaoViva) =>
  papelDoRamo !== null && perfil.papel === papelDoRamo && !idsComConcessaoViva.has(perfil.id.slice(0, 8));
const FIX_PERFIL_RAMO = { id: 'aaaaaaaa-1111-0000-0000-000000000000', papel: 'education_supervisor' };
const FIX_PERFIL_COM_CONCESSAO = { id: 'bbbbbbbb-2222-0000-0000-000000000000', papel: 'education_supervisor' };
const FIX_CONCESSOES = new Set(['bbbbbbbb']);

const FALHAS = [];
let MEDIDOS = 0;
// A cifra do veredito conta as assercoes que correram, nao as que eu dactilografei no cabecalho: uma constante
// a manter em passo com a lista e a mesma familia de defeito da contagem auto-referente.
const aponta = (nome, obtido, esperado) => { MEDIDOS++; if (obtido !== esperado) FALHAS.push(nome + ' obtido=' + String(obtido)); };
if ((process.argv[2] || '') === '--selfteste') {
  if (!SUFIXO) { console.error('ABORTA: P265_SUF e obrigatorio mesmo no selfteste - o registo e uma corrida'); process.exit(1); }
  aponta('ramo_lido_no_fixture_positivo', leRamoDoPapel(FIX_RAMO_SIM), 'education_supervisor');
  aponta('ramo_nulo_no_fixture_negativo', leRamoDoPapel(FIX_RAMO_NAO), null);
  aponta('ramo_nulo_quando_so_o_comentario_cita', leRamoDoPapel(FIX_RAMO_SO_COMENTARIO), null);
  aponta('coluna_de_estado_ausente_no_fixture', temColunaDeEstado(FIX_COLUNAS_SEM_ESTADO), false);
  aponta('coluna_de_estado_presente_no_fixture', temColunaDeEstado(FIX_COLUNAS_COM_ESTADO), true);
  aponta('entra_so_pelo_papel_sem_concessao', entraSoPeloPapel(FIX_PERFIL_RAMO, 'education_supervisor', FIX_CONCESSOES), true);
  aponta('nao_entra_quem_ja_tem_concessao', entraSoPeloPapel(FIX_PERFIL_COM_CONCESSAO, 'education_supervisor', FIX_CONCESSOES), false);
  aponta('ramo_nao_detectado_nao_da_accesso', entraSoPeloPapel(FIX_PERFIL_RAMO, null, FIX_CONCESSOES), false);
  aponta('coluna_de_tempo_na_grafia_at', nomeDaColunaDeTempo(FIX_TEMPO_AT), 'at');
  aponta('coluna_de_tempo_na_grafia_created_at', nomeDaColunaDeTempo(FIX_TEMPO_CREATED), 'created_at');
  aponta('coluna_de_tempo_ausente_devolve_nulo', nomeDaColunaDeTempo(FIX_TEMPO_NENHUM), null);
  if (MEDIDOS < 11) { console.error('ABORTA: o selfteste correu ' + MEDIDOS + ' assercoes e o minimo documentado e 11 - uma assercao apagada nao pode dar verde'); process.exit(1); }
  const OUT_SELF = path.join(REPO, 'evidence', 'p265-selfteste-' + SUFIXO + '.json');
  if (fs.existsSync(OUT_SELF)) { console.error('ABORTA: ' + REL(OUT_SELF) + ' existe - use P265_SUF novo'); process.exit(1); }
  const reg = { tipo: 'selfteste', veredito: FALHAS.length ? 'P265_SELFTESTE VERMELHO ' + FALHAS.length + '/' + MEDIDOS : 'P265_SELFTESTE ' + MEDIDOS + '/0',
    falhas: FALHAS, assensoes_corridas: MEDIDOS, rede: 0, banco: 0, em: new Date().toISOString(), emissor_bytes: 0, emissor_md5: '' };
  const eu = pegada(path.join(REPO, 'scripts', 'p265-preflight-impacto-do-bypass.mjs'));
  reg.emissor_bytes = eu.bytes; reg.emissor_md5 = eu.md5;
  fs.writeFileSync(OUT_SELF, JSON.stringify(reg, null, 2) + '\n');
  console.log(reg.veredito + ' P265_ESCRITO ' + REL(OUT_SELF));
  process.exit(FALHAS.length ? 1 : 0);
}
if (!SUFIXO) { console.error('ABORTA: uso: P265_SUF=<sufixo> node scripts/p265-preflight-impacto-do-bypass.mjs'); process.exit(1); }
const OUT = path.join(REPO, 'evidence', 'p265-preflight-impacto-do-bypass-' + SUFIXO + '.json');
if (fs.existsSync(OUT)) { console.error('ABORTA: ' + REL(OUT) + ' existe - correr com P265_SUF novo, nunca por cima'); process.exit(1); }

// ——— o que se lê do banco ———
const defs = await sql(`select p.proname as nome, pg_get_functiondef(p.oid) as definicao, p.prosecdef as security_definer, p.provolatile as volatile
  from pg_proc p join pg_namespace n on n.oid=p.pronamespace and n.nspname='public' where p.proname in ('${PREDICADOS.join("','")}') order by 1`);
if (defs.length !== PREDICADOS.length) {
  console.error('ABORTA: dos ' + PREDICADOS.length + ' predicados esperados o catalogo devolveu ' + defs.length + ' - a varredura ficaria muda sobre um nome que nao existe');
  process.exit(1);
}
const colGrants = await sql(`select column_name as coluna from information_schema.columns
  where table_schema='public' and table_name='${MESA}' order by 1`);
const colAuditoria = await sql(`select column_name as coluna from information_schema.columns
  where table_schema='public' and table_name='bfr_municipal_audit' order by 1`);
const temMesaDeAuditoria = colAuditoria.length > 0;
const colunasDeAuditoria = colAuditoria.map((c) => c.coluna);
const colunaDeTempoDaAuditoria = nomeDaColunaDeTempo(colunasDeAuditoria);
const perfis = await sql(`select id::text as id, role::text as papel from public.profiles order by 2,1`);
const grants = await sql(`select g.id::text as id, left(g.profile_id::text, 8) as perfil, left(g.municipality_id::text, 8) as municipio,
    g.municipal_role as papel_municipal, (g.revoked_at is null) as viva,
    (select count(*)::int from public.schools s where s.municipality_id = g.municipality_id) as escolas_no_municipio,
    (select p.role::text from public.profiles p where p.id = g.profile_id) as papel_da_conta
  from public.${MESA} g order by 3,2`);
const municipios = await sql(`select m.id::text as id, m.name as nome, m.uf as uf,
    (select count(*)::int from public.schools s where s.municipality_id = m.id) as escolas_no_escopo,
    (select count(*)::int from public.${MESA} g where g.municipality_id = m.id and g.revoked_at is null) as concessoes_vivas
  from public.bfr_municipalities m order by 3,1`);
const linhasDeAuditoria = temMesaDeAuditoria
  ? (await sql(`select count(*)::int as linhas${colunaDeTempoDaAuditoria ? ', max("' + colunaDeTempoDaAuditoria + '") as mais_recente' : ', null as mais_recente'}, count(distinct actor)::int as autores
      from public.bfr_municipal_audit`))[0]
  : { linhas: null, mais_recente: null, autores: null };

const defAutoridade = defs.find((d) => d.nome === 'bfr_is_municipal_authority');
const defAdmin = defs.find((d) => d.nome === 'bfr_is_platform_admin');
const papelDoRamo = leRamoDoPapel(defAutoridade.definicao);
// A outra porta de entrada (a de plataforma) le-se da definicao viva do mesmo catalogo: dactilografar `developer`
// aqui seria a minha copia de um literal que o banco pode ja nao ter.
const papelDaPlataforma = leRamoDoPapel(defAdmin.definicao);
const idsComConcessaoViva = new Set(grants.filter((g) => g.viva).map((g) => g.perfil));
const soPeloPapel = perfis.filter((p) => entraSoPeloPapel(p, papelDoRamo, idsComConcessaoViva));
const papeis = {};
for (const p of perfis) papeis[p.papel] = (papeis[p.papel] || 0) + 1;
const papeisQueJaEntramSemConcessao = [papelDoRamo, papelDaPlataforma].filter((r) => r !== null);
const concessionariosVivos = grants.filter((g) => g.viva);
const contasConcessionadasSemPapelMunicipal = concessionariosVivos.filter((g) => g.papel_da_conta !== null && !papeisQueJaEntramSemConcessao.includes(g.papel_da_conta));

const reg = {
  tipo: 'preflight_de_impacto',
  peca: 'scripts/p265-preflight-impacto-do-bypass.mjs',
  alvo: 'o ramo do papel em bfr_is_municipal_authority() e a ausencia de coluna de estado na mesa de concessoes',
  rede_usada: 'so SELECT via c2-lib (information_schema, pg_proc, pg_namespace e as tres mesas do modulo)',
  predicados_no_catalogo: defs.map((d) => ({
    nome: d.nome,
    security_definer: d.security_definer === true,
    volatilidade: d.volatile,
    ramo_do_papel_detectado: leRamoDoPapel(d.definicao),
    bytes_da_definicao: d.definicao.length,
    citam_a_mesa_de_concessoes: /bfr_municipal_access_grants/.test(d.definicao),
    definicao_md5: createHash('md5').update(d.definicao).digest('hex'),
  })),
  papel_do_ramo_na_autoridade: papelDoRamo,
  papel_do_ramo_na_plataforma: papelDaPlataforma,
  papeis_que_entram_sem_concessao_lidos_das_definicoes: papeisQueJaEntramSemConcessao,
  colunas_da_mesa_de_concessoes: colGrants.map((c) => c.coluna),
  tem_coluna_de_estado: temColunaDeEstado(colGrants.map((c) => c.coluna)),
  colunas_da_mesa_de_auditoria: colAuditoria.map((c) => c.coluna),
  populacao: {
    perfis: perfis.length,
    por_papel: papeis,
    perfis_com_o_papel_do_ramo: perfis.filter((p) => papelDoRamo !== null && p.papel === papelDoRamo).length,
    entrariam_so_pelo_papel: soPeloPapel.length,
    ids_dos_que_entrariam_so_pelo_papel: soPeloPapel.map((p) => p.id.slice(0, 8)),
  },
  concessoes: {
    linhas: grants.length,
    vivas: grants.filter((g) => g.viva).length,
    revogadas: grants.filter((g) => !g.viva).length,
    perfis_distintos_com_concessao_viva: idsComConcessaoViva.size,
    concessionarios_cujo_papel_de_conta_nao_e_municipal: contasConcessionadasSemPapelMunicipal.map((g) => g.perfil + ':' + g.papel_da_conta),
    por_municipio: grants.map((g) => ({ municipio: g.municipio, papel_municipal: g.papel_municipal, viva: g.viva, escolas_no_municipio: g.escolas_no_municipio, papel_da_conta: g.papel_da_conta })),
  },
  municipios: municipios.map((m) => ({ id: m.id.slice(0, 8), nome: m.nome, uf: m.uf, escolas_no_escopo: m.escolas_no_escopo, concessoes_vivas: m.concessoes_vivas })),
  auditoria: {
    mesa_existe: temMesaDeAuditoria,
    coluna_de_tempo_lida: colunaDeTempoDaAuditoria,
    linhas: linhasDeAuditoria.linhas,
    mais_recente: linhasDeAuditoria.mais_recente,
    autores_distintos: linhasDeAuditoria.autores,
  },
  o_que_prova: [
    'que a definicao viva do predicado contem (ou nao) um ramo que compara o papel da conta a um literal, e qual o literal',
    'quantos perfis existem por papel e quantos entrariam no modulo municipal exclusivamente por esse ramo, sem concessao viva',
    'que a mesa de concessoes tem (ou nao) coluna que expresse estado para alem de revoked_at',
    'a que municipio aponta cada concessao e quantas escolas esse municipio tem ligadas no instante',
    'o conteudo medido da mesa de auditoria no instante da corrida',
  ],
  o_que_NAO_prova: [
    'que a remocao do ramo e segura para o futuro: prova o instante medido, nao o que o dono pretende criar (mint de servidores esta por vir)',
    'que abrir o painel escreve auditoria: conta linhas existentes, nao reproduz um acesso',
    'nada do feixe publicado: o filtro de navegacao do frontend e medido por outras pecas (p243, p250, p251)',
    'que o papel do ramo seja o unico caminho de entrada: `bfr_is_platform_admin` (`developer`) e outra porta e continua intacta',
  ],
  em: new Date().toISOString(),
  emissor_bytes: 0,
  emissor_md5: '',
};
const eu = pegada(path.join(REPO, 'scripts', 'p265-preflight-impacto-do-bypass.mjs'));
reg.emissor_bytes = eu.bytes;
reg.emissor_md5 = eu.md5;
fs.writeFileSync(OUT, JSON.stringify(reg, null, 2) + '\n');
console.log('P265_ESCRITO em=' + REL(OUT));
console.log('ramo_do_papel=' + String(papelDoRamo) + ' entrariam_so_pelo_papel=' + soPeloPapel.length + ' perfis=' + perfis.length + ' concessoes_vivas=' + grants.filter((g) => g.viva).length + ' tem_coluna_de_estado=' + reg.tem_coluna_de_estado + ' linhas_de_auditoria=' + String(linhasDeAuditoria.linhas));
console.log('P265_SO_LEITURA 0_escrita 0_ddl 0_publicacao 0_mint');
