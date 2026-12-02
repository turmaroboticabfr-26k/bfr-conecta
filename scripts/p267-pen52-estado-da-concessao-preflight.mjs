// P267-PEN-52 - preflight da candidata `p267-pen52-estado-da-concessao-ddl-candidata.sql` (SO LEITURA).
// porque: a porta foi apresentada como frase-modelo e o dono devolveu-a colada, pelo que o passo antes de escrever
// no banco e medir. Esta peca confere o que nenhuma leitura de memoria da: (i) as nove cifras da ficha sao o
// catalogo de agora, (ii) as tres funcoes que leem a coluna velha sao exatamente as reescritas, (iii) a reversao
// repoe o texto vivo e nao uma reconstrucao, (iv) o backfill e no-op no instante e por isso o custo e zero.
// modos: --candidata (default) = o banco ainda nao tem a coluna `status`; --reversao = o banco ja esta no estado da
// candidata, logo a pagina de reversao e a inversa medida.
// nada escreve no banco: toda consulta e select e a peca conta-as.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { HOST, DIR, sql } from 'file:///C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta/scripts/c2-lib.mjs';

const REPO = DIR;
const SUF = process.env.P267_SUF;
if (!SUF) throw new Error('ABORTA: P267_SUF e obrigatorio, o registo nao se escreve por cima');
const MODO = process.argv.includes('--reversao') ? 'reversao' : 'candidata';
const MESA = 'bfr_municipal_access_grants';
const COL_NOVA = 'status';
const COL_VELHA = 'revoked_at';
const NOME_DO_INDICE = 'bfr_municipal_grants_one_active_per_profile';
const FICHAS = {
  candidata: REPO + '/scripts/p267-pen52-estado-da-concessao-ddl-candidata.sql',
  reversao: REPO + '/scripts/p267-pen52-estado-da-concessao-ddl-reversao.sql',
  preflight: REPO + '/scripts/p267-pen52-estado-da-concessao-preflight.mjs',
};
const OUT = REPO + '/evidence/p267-pen52-preflight-' + MODO + '-' + SUF + '.json';
const ASPA = String.fromCharCode(39);
const md5 = (b) => createHash('md5').update(b).digest('hex');
const normal = (t) => String(t).replace(/\s+/g, ' ').trim();
const guarda = (nome, classe) => {
  if (!/^[a-z_][a-z0-9_]*$/.test(String(nome))) throw new Error('ABORTA: ' + classe + ' fora da gramatica: ' + String(nome).slice(0, 40));
  return String(nome);
};
const ler = (nome) => {
  if (!existsSync(nome)) throw new Error('ABORTA: sem ficha em ' + nome);
  const buf = readFileSync(nome);
  return { texto: buf.toString('utf8'), bytes: buf.length, md5: md5(buf) };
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
const frases = (texto) => {
  const limpo = semComentarios(texto);
  const partes = [];
  let atual = '';
  let emAspa = false;
  let tag = null;
  for (let i = 0; i < limpo.length; i++) {
    const c = limpo[i];
    if (tag !== null) {
      atual += c;
      if (c === '$' && limpo.startsWith(tag, i)) { partes.push(atual.slice(0, i) + tag); atual = ''; i += tag.length - 1; tag = null; }
      continue;
    }
    if (emAspa) { atual += c; if (c === ASPA) emAspa = false; continue; }
    if (c === ASPA) { emAspa = true; atual += c; continue; }
    if (c === '$') {
      const m = /^\$[a-zA-Z0-9_]*\$\s/.exec(limpo.slice(i));
      if (m) { tag = m[0].trim(); atual += tag; i += tag.length - 1; continue; }
    }
    if (c === ';') { partes.push(atual); atual = ''; continue; }
    atual += c;
  }
  if (atual.trim().length > 0) partes.push(atual);
  if (emAspa) throw new Error('ABORTA: a ficha tem aspa par partida, nenhuma contagem de frases vale');
  if (tag !== null) throw new Error('ABORTA: a ficha abre tag de dolar ' + tag + ' e nunca a fecha');
  return partes.map(normal).filter((s) => s.length > 0);
};
// a gramatica desta pagina nao e a da PEN-51: aqui ha ALTER, UPDATE e DROP INDEX, e a lista tem de os nomear para
// que um DELETE ou um GRANT se veja como o intruso que e.
const LICITOS = /^(BEGIN|COMMIT|SET LOCAL|ALTER TABLE|CREATE OR REPLACE FUNCTION|CREATE UNIQUE INDEX|DROP INDEX|UPDATE|COMMENT ON|NOTIFY)\b/i;
const foraDosLicitos = (texto) => frases(texto).filter((s) => !LICITOS.test(s));
const PROIBIDOS = /\b(GRANT|REVOKE|DELETE FROM|TRUNCATE|DROP TABLE|DROP CONSTRAINT(?!\s+(?:IF\s+EXISTS\s+)?\w*(?:_status_check|_estado_coerente))|ALTER ROLE|OWNER TO|ALTER SYSTEM)\b/i;
const verbosProibidos = (texto) => frases(texto).filter((s) => PROIBIDOS.test(s));
// o filtro do backfill vive uma so vez, partilhado pelo portao e pelo fixture: uma sonda que re-dactilografa a janela
// do produtor e a quarta instancia de «mencao de origem nao e origem».
const BACKFILL = new RegExp('^UPDATE public\\.' + MESA + ' SET status = ' + ASPA + 'revogado' + ASPA + ' WHERE revoked_at IS NOT NULL AND status = ' + ASPA + 'ativo' + ASPA + '$', 'i');
const backfillCerto = (texto) => {
  const u = frases(texto).filter((s) => /^UPDATE\b/i.test(s));
  return { updates: u, certo: u.length === 1 && BACKFILL.test(u[0]) };
};
const funcoesDaPagina = (texto) => [...new Set([...semComentarios(texto).matchAll(/CREATE OR REPLACE FUNCTION (?:public\.)?([a-z0-9_]+)/gi)].map((m) => m[1].toLowerCase()))].sort();
const corpoDaPagina = (texto, funcao) => {
  const re = new RegExp('CREATE OR REPLACE FUNCTION (?:public\\.)?' + guarda(funcao, 'nome de funcao') + '([\\s\\S]*?)\\$fn\\$([\\s\\S]*?)\\$fn\\$', 'i');
  const m = re.exec(String(texto));
  return m ? normal(m[2]) : null;
};
const corpoVivo = (def) => {
  const t = String(def || '');
  const a = t.indexOf('$function$');
  const b = t.lastIndexOf('$function$');
  return a === -1 || b <= a ? null : normal(t.slice(a + 10, b));
};
const PADROES_DE_PESSOAL = [
  /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/,
  /\b\d{11}\b/,
  /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/,
  /(?:password|senha|apikey|api_key)\s*[:=]\s*['"][^'"]{6,}['"]/i,
];
const contaPessoal = (texto) => PADROES_DE_PESSOAL.map((p) => (String(texto).match(new RegExp(p.source, 'g')) || []).length).reduce((a, b) => a + b, 0);
const soSelect = (c) => /^\s*(select|with)\b/i.test(String(c));
const unicos = (l) => [...new Set(l)].sort();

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

// --- os leitores provam-se em execucao, com as duas caras na mesma corrida ---
const AMOSTRA = '-- x\n-- MEDIDA: colunas_da_mesa=8 linhas_da_mesa=0\n-- NOMES: funcoes=f1,f2,f3 indices=i1,i2\n' +
  'ALTER TABLE public.m ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT ' + ASPA + 'ativo' + ASPA + ';\n' +
  'UPDATE public.m SET status = ' + ASPA + 'revogado' + ASPA + ' WHERE revoked_at IS NOT NULL AND status = ' + ASPA + 'ativo' + ASPA + ';\n' +
  'CREATE OR REPLACE FUNCTION public.f1() AS $fn$\n  SELECT 1;\n$fn$;\n';
fx('medida_le_os_dois_pares_e_recusa_valor_que_nao_e_inteiro', (() => { const h = medidaDaFicha(AMOSTRA); return h.colunas_da_mesa === 8 && h.linhas_da_mesa === 0; })(),
  (() => { try { medidaDaFicha('-- MEDIDA: colunas_da_mesa=oito'); return false; } catch (e) { return /ABORTA/.test(String(e.message)); } })());
fx('nomes_le_as_duas_listas_por_nome', (() => { const h = nomesDaFicha(AMOSTRA); return h.funcoes.join(',') === 'f1,f2,f3' && h.indices.join(',') === 'i1,i2'; })(),
  (() => { try { nomesDaFicha('-- NOMES: so_chave'); return false; } catch (e) { return /ABORTA/.test(String(e.message)); } })());
fx('a_gramatica_da_pen52_aceita_alter_update_e_drop_index',
  foraDosLicitos('ALTER TABLE public.m ADD COLUMN x int;').length === 0 &&
    foraDosLicitos('UPDATE public.m SET x = 1 WHERE y IS NULL;').length === 0 &&
    foraDosLicitos('DROP INDEX IF EXISTS public.i;').length === 0,
  foraDosLicitos('DELETE FROM public.m;').length === 1);
fx('os_verbos_proibidos_veem_grant_e_delete_e_recusam_so_a_reversao_dos_dois_check',
  verbosProibidos('GRANT ALL ON public.m TO anon;').length === 1 && verbosProibidos('DELETE FROM public.m;').length === 1 &&
    verbosProibidos('ALTER TABLE public.m DROP CONSTRAINT IF EXISTS outra_restricao;').length === 1,
  verbosProibidos('ALTER TABLE public.m DROP CONSTRAINT IF EXISTS ' + MESA + '_status_check;').length === 0 &&
    verbosProibidos('ALTER TABLE public.m DROP CONSTRAINT ' + MESA + '_estado_coerente;').length === 0 &&
    verbosProibidos(AMOSTRA).length === 0);
fx('o_cortador_nao_corte_no_ponto_e_virgula_de_aspa_nem_de_tag',
  frases('COMMENT ON COLUMN public.m.x IS ' + ASPA + 'a; b' + ASPA + ';').length === 1 &&
    frases('CREATE OR REPLACE FUNCTION public.g() AS $fn$\n SELECT 1;\n$fn$;').length === 1,
  frases('SELECT 1; SELECT 2;').length === 2);
let altoComAspa = false;
try { frases('SELECT ' + ASPA + 'aberta x'); } catch (e) { altoComAspa = /ABORTA/.test(String(e.message)); }
fx('o_cortador_rebenta_alto_na_aspa_par', altoComAspa, frases('SELECT ' + ASPA + 'fechada' + ASPA + ';').length === 1);
fx('a_corpo_vivo_se_recorta_entre_as_tags_de_dolar',
  corpoVivo('CREATE OR REPLACE FUNCTION public.f() AS $function$\n  SELECT 1;\n$function$') === 'SELECT 1;',
  corpoVivo('CREATE OR REPLACE FUNCTION public.f() AS $function$\n  SELECT 1;') === null);
fx('o_corpo_da_pagina_le_a_funcao_nomeada_e_devolve_nulo_se_nao_esta',
  corpoDaPagina(AMOSTRA, 'f1') === 'SELECT 1;', corpoDaPagina(AMOSTRA, 'f2') === null);
fx('a_lista_de_funcoes_e_a_reescrita_e_nao_a_mencao_em_comentario',
  funcoesDaPagina(AMOSTRA).join(',') === 'f1',
  funcoesDaPagina('-- CREATE OR REPLACE FUNCTION public.fingida() AS $fn$ SELECT 1; $fn$').length === 0);
// as tres amostras do backfill constroem-se com as constantes da peca, para o fixture nao citar de memoria a
// frase que o portao julga (o produtor e a fonte).
const AMOSTRA_OK = 'UPDATE public.' + MESA + ' SET status = ' + ASPA + 'revogado' + ASPA + ' WHERE revoked_at IS NOT NULL AND status = ' + ASPA + 'ativo' + ASPA + ';';
const AMOSTRA_SEM_FILTRO = 'UPDATE public.' + MESA + ' SET status = ' + ASPA + 'revogado' + ASPA + ';';
const AMOSTRA_DOIS_UPDATES = AMOSTRA_OK + ' UPDATE public.' + MESA + ' SET status = ' + ASPA + 'ativo' + ASPA + ' WHERE profile_id IS NULL;';
fx('o_backfill_de_um_solo_update_na_mesa_com_o_filtro_exigido_e_recusado_o_que_nao_filtra',
  backfillCerto(AMOSTRA_OK).certo === true && backfillCerto(AMOSTRA_OK).updates.length === 1,
  backfillCerto(AMOSTRA_SEM_FILTRO).certo === false && backfillCerto(AMOSTRA_DOIS_UPDATES).certo === false && backfillCerto(AMOSTRA).certo === false);
fx('a_guarda_de_leitura_passa_um_select_e_recusa_um_alter', soSelect('select 1') === true && soSelect('with x as (select 1) select 1') === true,
  soSelect('alter table t add column x int') === false);
fx('varredura_de_pessoal_dispara_num_email_e_nao_num_nome_de_mesa', contaPessoal('amostra' + String.fromCharCode(64) + 'exemplo.test') > 0,
  contaPessoal(MESA + '.' + COL_NOVA) === 0);
let altoSemFicha = false;
try { ler(REPO + '/scripts/p267-ficha-que-nao-existe-' + process.pid + '.sql'); } catch (e) { altoSemFicha = /ABORTA/.test(String(e.message)); }
let leSemAlto = false;
try { ler(FICHAS.candidata); leSemAlto = true; } catch (e) { leSemAlto = false; }
fx('ler_rebate_alto_so_com_a_ficha_ausente', altoSemFicha, leSemAlto);
// o eixo do estado so existe depois de aplicar: com coluna o custo zero e um numero, sem coluna e o null nomeado.
// as duas caras tem de ter positivo, senao a clause do modo passa a ser o que a sonda se da razao.
const custoZero = (tem_coluna, c) => Number(c.total) === 0 && Number(c.revogadas) === 0 && (tem_coluna ? Number(c.nao_ativos) === 0 : c.nao_ativos === null);
fx('o_custo_zero_le_um_numero_com_a_coluna_e_o_null_nomeado_sem_a_coluna',
  custoZero(true, { total: 0, revogadas: 0, nao_ativos: 0 }) === true && custoZero(false, { total: 0, revogadas: 0, nao_ativos: null }) === true,
  custoZero(true, { total: 0, revogadas: 0, nao_ativos: 3 }) === false && custoZero(false, { total: 0, revogadas: 2, nao_ativos: null }) === false &&
    custoZero(false, { total: 0, revogadas: 0, nao_ativos: 0 }) === false);

// As duas clausulas de catalogo leem-se por modo, a face dos portoes 1 e 4 do p267 nesta pagina: o positivo da
// igualdade das cifras e o estado ANTES de aplicar, o do modo de saida e a ficha mais o delta que a propria
// pagina declara. Contado nas frases dela, nao lembrado — se a pagina passasse a declarar tres constraints, o
// esperado passa a ser outro e a conferencia do dia seguinte dira o contrario.
const deltaDeclarado = (campo, frasesDaPagina) =>
  campo === 'colunas_da_mesa' ? frasesDaPagina.filter((s) => /ADD COLUMN\b/i.test(s)).length
    : campo === 'restricoes_da_mesa' ? frasesDaPagina.filter((s) => /ADD CONSTRAINT\b/i.test(s)).length : 0;
const julgaCifrasDoModo = (modo, ficha, vivo, frasesDaPagina) => {
  const esperado = {}; const desvios = [];
  for (const k of Object.keys(ficha)) {
    if (!(k in vivo)) { desvios.push(k + ':sem_par'); continue; }
    esperado[k] = Number(ficha[k]) + (modo === 'reversao' ? deltaDeclarado(k, frasesDaPagina) : 0);
    if (Number(vivo[k]) !== esperado[k]) desvios.push(k + ' ficha=' + ficha[k] + ' esperado=' + esperado[k] + ' vivo=' + vivo[k]);
  }
  for (const k of Object.keys(vivo)) if (!(k in ficha)) desvios.push(k + ':sem_par');
  return { esperado, desvios };
};
// A mencao que o portao julga e a da frase executavel, nao a do texto inteiro: a linha NOMES da pagina cita o
// indice da chave primaria, que partilha o prefixo do nome duma restricao viva, e uma busca sobre a pagina toda
// contava essa prosa como se a pagina tocasse a restricao: as frases leem-se do texto limpo pelo cortador da peca.
const julgaChecksDaPagina = (modo, c) => {
  if (c.declara.length !== 2 || new Set(c.declara).size !== 2) return false;
  if (c.add.length !== 2) return false;
  if (c.declara.some((n) => c.add.some((s) => /ADD CONSTRAINT\b/i.test(s) && s.includes(n)) === false)) return false;
  if (c.exec.some((s) => c.vivas.some((n) => c.declara.includes(n) === false && s.includes(n))) === true) return false;
  const vivasDeclaradas = c.declara.filter((n) => c.vivas.includes(n));
  if (modo === 'candidata') return vivasDeclaradas.length === 0;
  if (vivasDeclaradas.length !== 2) return false;
  return c.declara.every((n) => /^CHECK\b/i.test(String(c.defs[n] || '')));
};
const CHECK_A = MESA + '_status_check';
const CHECK_B = MESA + '_estado_coerente';
const FRASES_AMOSTRA = ['ALTER TABLE public.' + MESA + ' ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT ' + ASPA + 'ativo' + ASPA,
  'ALTER TABLE public.' + MESA + ' ADD CONSTRAINT ' + CHECK_A + ' CHECK (status IN (3))',
  'ALTER TABLE public.' + MESA + ' ADD CONSTRAINT ' + CHECK_B + ' CHECK (x)'];
const ADD_AMOSTRA = FRASES_AMOSTRA.slice(1);
const FICH_AMOSTRA = { colunas_da_mesa: 8, restricoes_da_mesa: 6, indices_da_mesa: 2 };
fx('as_cifras_batem_com_a_ficha_antes_e_com_a_ficha_mais_o_delta_depois',
  julgaCifrasDoModo('candidata', FICH_AMOSTRA, { colunas_da_mesa: 8, restricoes_da_mesa: 6, indices_da_mesa: 2 }, FRASES_AMOSTRA).desvios.length === 0 &&
    julgaCifrasDoModo('reversao', FICH_AMOSTRA, { colunas_da_mesa: 9, restricoes_da_mesa: 8, indices_da_mesa: 2 }, FRASES_AMOSTRA).desvios.length === 0,
  julgaCifrasDoModo('candidata', FICH_AMOSTRA, { colunas_da_mesa: 9, restricoes_da_mesa: 8, indices_da_mesa: 2 }, FRASES_AMOSTRA).desvios.length === 2 &&
    julgaCifrasDoModo('reversao', FICH_AMOSTRA, { colunas_da_mesa: 8, restricoes_da_mesa: 6, indices_da_mesa: 2 }, FRASES_AMOSTRA).desvios.length === 2 &&
    julgaCifrasDoModo('reversao', FICH_AMOSTRA, { colunas_da_mesa: 10, restricoes_da_mesa: 8, indices_da_mesa: 2 }, FRASES_AMOSTRA).desvios.length === 1 &&
    julgaCifrasDoModo('candidata', FICH_AMOSTRA, { colunas_da_mesa: 8, restricoes_da_mesa: 6 }, FRASES_AMOSTRA).desvios.length === 1);
fx('os_dois_check_tem_positivo_antes_de_existirem_e_depois_de_acrescentados',
  julgaChecksDaPagina('candidata', { declara: [CHECK_A, CHECK_B], add: ADD_AMOSTRA, exec: FRASES_AMOSTRA, vivas: [MESA + '_pkey'], defs: {} }) === true &&
    julgaChecksDaPagina('reversao', { declara: [CHECK_A, CHECK_B], add: ADD_AMOSTRA, exec: FRASES_AMOSTRA, vivas: [MESA + '_pkey', CHECK_A, CHECK_B],
      defs: { [CHECK_A]: 'CHECK ((status = ANY (ARRAY[]))', [CHECK_B]: 'CHECK ((x = 1))' } }) === true,
  julgaChecksDaPagina('candidata', { declara: [CHECK_A, CHECK_B], add: ADD_AMOSTRA, exec: FRASES_AMOSTRA, vivas: [MESA + '_pkey', CHECK_A, CHECK_B], defs: {} }) === false &&
    julgaChecksDaPagina('reversao', { declara: [CHECK_A, CHECK_B], add: ADD_AMOSTRA, exec: FRASES_AMOSTRA, vivas: [MESA + '_pkey'], defs: {} }) === false &&
    julgaChecksDaPagina('reversao', { declara: [CHECK_A, CHECK_B], add: ADD_AMOSTRA, exec: FRASES_AMOSTRA, vivas: [CHECK_A, CHECK_B], defs: { [CHECK_A]: 'CHECK ((a = 1))', [CHECK_B]: 'PRIMARY KEY (id)' } }) === false &&
    julgaChecksDaPagina('candidata', { declara: [CHECK_A], add: ADD_AMOSTRA, exec: FRASES_AMOSTRA, vivas: [MESA + '_pkey'], defs: {} }) === false &&
    julgaChecksDaPagina('candidata', { declara: [CHECK_A, CHECK_B], add: FRASES_AMOSTRA, exec: FRASES_AMOSTRA, vivas: [MESA + '_pkey'], defs: {} }) === false &&
    julgaChecksDaPagina('candidata', { declara: [CHECK_A, CHECK_B], add: ADD_AMOSTRA, exec: FRASES_AMOSTRA.concat(['ALTER TABLE public.' + MESA + ' DROP CONSTRAINT ' + MESA + '_pkey;']), vivas: [MESA + '_pkey'], defs: {} }) === false &&
    julgaChecksDaPagina('reversao', { declara: [CHECK_A, CHECK_B], add: ADD_AMOSTRA, exec: FRASES_AMOSTRA.concat(['DROP INDEX public.' + MESA + '_pkey;']), vivas: [MESA + '_pkey', CHECK_A, CHECK_B],
      defs: { [CHECK_A]: 'CHECK ((a = 1))', [CHECK_B]: 'CHECK ((b = 2))' } }) === false);

// anon e uma entrada de acl, nao uma letra dum nome: a mesa chama-se bfr_municipal_access_grants e o indice
// bfr_municipal_grants_one_active_per_profile, logo uma regex sem fronteira contava os proprios nomes como grau.
const tem_anon = (acl) => /(^|[{,])anon\s*=/i.test(String(acl));
const frasesDeGrau = (textos) => textos.flatMap((t) => frases(t)).filter((s) => /^(GRANT|REVOKE)\b/i.test(s));
fx('o_grau_ve_a_palavra_anon_como_entrada_e_o_nome_da_mesa_nao_e_grau',
  tem_anon('{postgres=X/postgres,anon=X/postgres}') === true && frasesDeGrau(['GRANT EXECUTE ON FUNCTION public.f() TO anon;']).length === 1,
  tem_anon('{postgres=X/postgres,authenticated=X/postgres}') === false && tem_anon('{postgres=X/postgres,service_role=X/postgres}') === false &&
    frasesDeGrau([AMOSTRA, 'ALTER TABLE public.' + MESA + ' DROP CONSTRAINT IF EXISTS ' + MESA + '_status_check;']).length === 0);

const semCara = fixtures.filter((f) => !f.dispara || !f.nao_dispara).map((f) => f.nome);
const caras_mortas = fixtures.filter((f) => !f.dispara || !f.nao_dispara).map((f) => ({ nome: f.nome, dispara: f.dispara, nao_dispara: f.nao_dispara }));
if (process.argv.includes('--selfteste')) {
  const OUT_SELF = REPO + '/evidence/p267-selfteste-' + SUF + '.json';
  if (existsSync(OUT_SELF)) throw new Error('ABORTA: ' + OUT_SELF + ' ja existe, de um P267_SUF novo');
  const reg = { tipo: 'selfteste', veredito: semCara.length ? 'P267_SELFTESTE VERMELHO ' + semCara.length + '/' + fixtures.length : 'P267_SELFTESTE ' + fixtures.length + '/0',
    sem_as_duas_caras: semCara, caras_mortas, fixtures: fixtures.length, rede: 0, banco: 0, em: new Date().toISOString() };
  writeFileSync(OUT_SELF, JSON.stringify(reg, null, 2));
  if (semCara.length) { console.log(reg.veredito + ' ' + JSON.stringify(caras_mortas)); process.exit(1); }
  console.log(reg.veredito + ' P267_ESCRITO ' + OUT_SELF.slice(REPO.length + 1));
  process.exit(0);
}
if (semCara.length) throw new Error('ABORTA: fixture sem as duas caras na corrida de medida: ' + semCara.join(','));

// --- o catalogo vivo, contado na mesa ---
const cand = ler(FICHAS.candidata);
const rev = ler(FICHAS.reversao);
const eu = ler(FICHAS.preflight);
const colunasVivas = await vivo("select column_name as nome, is_nullable as nula, coalesce(column_default,'(sem)') as default from information_schema.columns " +
  "where table_schema = 'public' and table_name = '" + guarda(MESA, 'nome de mesa') + "' order by 1");
const restricoesVivas = await vivo('select conname as nome, pg_get_constraintdef(oid) as definicao from pg_constraint ' +
  "where conrelid = ('public." + MESA + "')::regclass order by 1");
const indicesVivos = await vivo('select indexname as nome, indexdef as definicao from pg_indexes where schemaname = ' + ASPA + 'public' + ASPA +
  ' and tablename = ' + ASPA + MESA + ASPA + ' order by 1');
const gatilhosVivos = await vivo('select tgname as nome from pg_trigger where not tgisinternal and tgrelid = (' + ASPA + 'public.' + MESA + ASPA + ')::regclass order by 1');
const funcoesLeitoras = await vivo('select q.proname as nome, length(pg_get_functiondef(q.oid))::int as bytes, md5(pg_get_functiondef(q.oid)::text) as digesto, ' +
  'pg_get_functiondef(q.oid)::text as def, coalesce(q.proacl::text,' + ASPA + '(null)' + ASPA + ') as graus from pg_proc q join pg_namespace ns on ns.oid = q.pronamespace ' +
  "where ns.nspname = 'public' and pg_get_functiondef(q.oid)::text like '%" + COL_VELHA + "%' order by 1");
const politicasLeitoras = await vivo('select count(*)::int as n from pg_policy pol join pg_class c on c.oid = pol.polrelid join pg_namespace ns on ns.oid = c.relnamespace ' +
  "where ns.nspname = 'public' and (pg_get_expr(pol.polqual, pol.polrelid)::text like '%" + COL_VELHA + "%' or pg_get_expr(pol.polwithcheck, pol.polrelid)::text like '%" + COL_VELHA + "%')");
const vistasLeitoras = await vivo('select count(*)::int as n from pg_class c join pg_namespace ns on ns.oid = c.relnamespace join pg_rewrite r on r.ev_class = c.oid ' +
  "where ns.nspname = 'public' and c.relkind = 'v' and text(r.ev_action) like '%" + COL_VELHA + "%'");
// a coluna de estado e justamente o que a candidata acrescenta: no modo `--candidata` ela ainda nao esta no catalogo,
// por isso o eixo le-se `null` com nome em vez de se re-escrever a consulta a apontar para uma coluna ausente.
const temColuna = colunasVivas.some((r) => String(r.nome) === COL_NOVA);
const contagem = await vivo('select count(*)::int as total, count(*) filter (where revoked_at is not null)::int as revogadas, ' +
  (temColuna ? 'count(*) filter (where ' + COL_NOVA + ' is not null and ' + COL_NOVA + ' <> ' + ASPA + 'ativo' + ASPA + ')::int as nao_ativos' : 'null::int as nao_ativos') +
  ' from public.' + MESA);

const nomesDasColunas = colunasVivas.map((r) => String(r.nome));
const nomesDasRestricoes = restricoesVivas.map((r) => String(r.nome));
const nomesDosIndices = indicesVivos.map((r) => String(r.nome));
const nomesDasFuncoes = unicos(funcoesLeitoras.map((r) => String(r.nome)));
const lidos = {
  colunas_da_mesa: colunasVivas.length,
  restricoes_da_mesa: restricoesVivas.length,
  indices_da_mesa: indicesVivos.length,
  gatilhos_da_mesa: gatilhosVivos.length,
  linhas_da_mesa: Number(contagem[0].total),
  linhas_revogadas: Number(contagem[0].revogadas),
  funcoes_que_leem_a_coluna: nomesDasFuncoes.length,
  politicas_que_leem_a_coluna: Number(politicasLeitoras[0].n),
  vistas_que_leem_a_coluna: Number(vistasLeitoras[0].n),
};

g('o_nome_da_candidata_fica_na_familia_do_portao_e_nomeia_a_pen',
  /^p\d+(?:-[a-z0-9]+)*-ddl-candidata\.sql$/.test(FICHAS.candidata.slice(FICHAS.candidata.lastIndexOf('/') + 1)) &&
    /(?:^|-)pen52(?:-|$)/.test(FICHAS.candidata.slice(FICHAS.candidata.lastIndexOf('/') + 1).replace(/\.sql$/, '')),
  { nome: FICHAS.candidata.slice(REPO.length + 1), bytes: cand.bytes, md5: cand.md5, familia: '^p\\d+(?:-[a-z0-9]+)*-ddl-candidata\\.sql$', id: 'pen52' });

const med = medidaDaFicha(cand.texto);
const cifras = julgaCifrasDoModo(MODO, med, lidos, frases(cand.texto));
g('as_cifras_da_ficha_mais_o_delta_declarado_sao_o_catalogo_vivo_por_modo', Object.keys(med).length === Object.keys(lidos).length && cifras.desvios.length === 0,
  { modo: MODO, ficha: med, esperado_no_modo: cifras.esperado, vivo: lidos, desvios: cifras.desvios,
    delta_contado_na_pagina: { colunas_da_mesa: deltaDeclarado('colunas_da_mesa', frases(cand.texto)), restricoes_da_mesa: deltaDeclarado('restricoes_da_mesa', frases(cand.texto)) } });
const nm = nomesDaFicha(cand.texto);
g('os_nomes_de_funcoes_e_indices_da_ficha_sao_os_do_catalogo_por_conjunto',
  unicos(nm.funcoes).join(',') === nomesDasFuncoes.join(',') && unicos(nm.indices).join(',') === nomesDosIndices.join(','),
  { ficha_funcoes: unicos(nm.funcoes), vivo_funcoes: nomesDasFuncoes, ficha_indices: unicos(nm.indices), vivo_indices: nomesDosIndices,
  pegada_das_funcoes: funcoesLeitoras.map((r) => String(r.nome) + '=' + String(r.bytes) + '/' + String(r.digesto).slice(0, 8)) });

const colunaViva = colunasVivas.find((r) => String(r.nome) === COL_NOVA) || null;
g('a_coluna_de_estado_nao_existe_hoje_e_a_candidata_acrescenta_uma_sola',
  (MODO === 'candidata' ? colunaViva === null : colunaViva !== null) &&
    frases(cand.texto).filter((s) => /ADD COLUMN/i.test(s)).length === 1 &&
    /ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'ativo'/i.test(frases(cand.texto).find((s) => /ADD COLUMN/i.test(s)) || ''),
  { coluna_no_catalogo: colunaViva ? colunaViva.nome + ' nula=' + colunaViva.nula + ' default=' + colunaViva.default : '<ausente>',
    colunas_lidas: nomesDasColunas, frases_add_column: frases(cand.texto).filter((s) => /ADD COLUMN/i.test(s)) });

const frasesExecutaveis = frases(semComentarios(cand.texto));
const addDaPagina = frasesExecutaveis.filter((s) => /ADD CONSTRAINT\b/i.test(s));
const declaraDaPagina = addDaPagina.map((s) => (s.match(/ADD CONSTRAINT\s+([a-z0-9_]+)/i) || [])[1]).filter(Boolean);
const defsVivas = {};
for (const r of restricoesVivas) defsVivas[String(r.nome)] = String(r.definicao);
g('os_dois_check_sao_acrescentados_por_nome_e_nenhuma_restricao_viva_alheira_fica_tocada_por_modo',
  julgaChecksDaPagina(MODO, { declara: declaraDaPagina, add: addDaPagina, exec: frasesExecutaveis, vivas: nomesDasRestricoes, defs: defsVivas }),
  { modo: MODO, restricoes_vivas: nomesDasRestricoes, definicoes_vivas: Object.keys(defsVivas).map((n) => n + ' :: ' + defsVivas[n]),
    frases_add_constraint: addDaPagina, nomes_declarados_na_pagina: declaraDaPagina,
    frases_que_nomeiam_uma_restricao_viva: frasesExecutaveis.filter((s) => nomesDasRestricoes.some((n) => s.includes(n))) });

const defDoIndice = (indicesVivos.find((r) => String(r.nome) === NOME_DO_INDICE) || {}).definicao || '';
g('o_indice_unico_troca_so_de_predicado_e_a_reversao_repoe_o_de_ontem',
  indicesVivos.length === 2 && /btree \(profile_id, municipality_id\)/i.test(defDoIndice) &&
    /WHERE \(revoked_at IS NULL\)/i.test(defDoIndice) === (MODO === 'candidata') &&
    frases(cand.texto).some((s) => /^CREATE UNIQUE INDEX\b/i.test(s) && s.includes(NOME_DO_INDICE) && /WHERE \(status = 'ativo'\)/i.test(s)) &&
    frases(cand.texto).filter((s) => /^CREATE UNIQUE INDEX\b/i.test(s)).length === 1 &&
    frases(rev.texto).some((s) => /^CREATE UNIQUE INDEX\b/i.test(s) && /WHERE \(revoked_at IS NULL\)/i.test(s)),
  { indice_vivo: defDoIndice, indices_lidos: nomesDosIndices, frase_na_candidata: frases(cand.texto).filter((s) => /^CREATE UNIQUE INDEX\b/i.test(s)) });

const corposNovos = nomesDasFuncoes.map((f) => ({ nome: f, candidata: corpoDaPagina(cand.texto, f), reversao: corpoDaPagina(rev.texto, f), vivo: corpoVivo((funcoesLeitoras.find((r) => String(r.nome) === f) || {}).def) }));
const cadaNovoTemEstadoAtivo = corposNovos.every((c) => c.candidata !== null && /status = 'ativo'/i.test(c.candidata) && /revoked_at IS NULL/i.test(c.candidata));
const igualdade = MODO === 'candidata'
  ? corposNovos.every((c) => c.reversao !== null && c.vivo !== null && normal(c.reversao) === normal(c.vivo) && c.candidata !== c.vivo)
  : corposNovos.every((c) => c.candidata !== null && c.vivo !== null && normal(c.candidata) === normal(c.vivo));
g('as_tres_funcoes_reescritas_sao_as_tres_leitoras_e_a_reversao_repoe_o_texto_vivo',
  funcoesDaPagina(cand.texto).join(',') === nomesDasFuncoes.join(',') && funcoesDaPagina(rev.texto).join(',') === nomesDasFuncoes.join(',') &&
    corposNovos.length === 3 && cadaNovoTemEstadoAtivo === true && igualdade === true,
  { fichas_reescrevem: funcoesDaPagina(cand.texto), catalogo_le: nomesDasFuncoes, modo: MODO,
    corpos: corposNovos.map((c) => ({ nome: c.nome, candidata_len: c.candidata === null ? -1 : c.candidata.length, reversao_len: c.reversao === null ? -1 : c.reversao.length, vivo_len: c.vivo === null ? -1 : c.vivo.length,
      igual_vivo_reversao: c.reversao !== null && c.vivo !== null && normal(c.reversao) === normal(c.vivo), igual_vivo_candidata: c.candidata !== null && c.vivo !== null && normal(c.candidata) === normal(c.vivo) })) });

const bf = backfillCerto(cand.texto);
const updates = bf.updates;
g('um_solo_backfill_na_mesa_com_filtro_e_nenhum_verbo_destrutivo_na_pagina',
  bf.certo === true && verbosProibidos(cand.texto).length === 0 && verbosProibidos(rev.texto).length === 0 && foraDosLicitos(cand.texto).length === 0 && foraDosLicitos(rev.texto).length === 0,
  { frases_update: updates, backfill_conforme_o_predicado: bf.certo, verbos_proibidos_da_candidata: verbosProibidos(cand.texto), verbos_proibidos_da_reversao: verbosProibidos(rev.texto),
    fora_dos_licitos: { candidata: foraDosLicitos(cand.texto), reversao: foraDosLicitos(rev.texto) }, frases_da_candidata: frases(cand.texto).map((s) => s.slice(0, 60)) });

g('o_custo_de_aplicar_agora_e_medido_e_zero_em_tres_eixos',
  custoZero(temColuna, contagem[0]) === true && Number(lidos.politicas_que_leem_a_coluna) === 0 && Number(lidos.vistas_que_leem_a_coluna) === 0,
  { linhas_da_mesa: Number(contagem[0].total), linhas_revogadas: Number(contagem[0].revogadas), coluna_de_estado_no_catalogo: temColuna,
    linhas_com_estado_nao_ativo: temColuna ? Number(contagem[0].nao_ativos) : 'a_coluna_ainda_nao_existe_no_catalogo',
    politicas_leitoras: Number(politicasLeitoras[0].n), vistas_leitoras: Number(vistasLeitoras[0].n),
    natureza: 'medido no instante: zero linhas a backfillar e zero politicas a reescrever; com dados, o mesmo pre-voo dira o contrario e a pagina deixa de ser segura sem nova leitura' });

const grausDasFuncoes = funcoesLeitoras.map((r) => ({ nome: String(r.nome), graus: String(r.graus) }));
g('os_graus_vivos_das_tres_funcoes_nao_tem_anon_e_as_duas_paginas_nao_dao_nem_tiram_grau',
  grausDasFuncoes.every((x) => tem_anon(x.graus) === false) && frasesDeGrau([cand.texto, rev.texto]).length === 0,
  { graus: grausDasFuncoes, frases_de_grau: frasesDeGrau([cand.texto, rev.texto]),
    nomes_com_a_palavra_grant: [MESA, NOME_DO_INDICE, ...nomesDasRestricoes].filter((n) => /grant/i.test(n)) });

const achados = { candidata: contaPessoal(cand.texto), reversao: contaPessoal(rev.texto), preflight: contaPessoal(eu.texto) };
g('nenhuma_escrita_tentada_e_nenhum_dado_pessoal_em_tres_fichas',
  escritasTentadas === 0 && leituras >= 8 && achados.candidata === 0 && achados.reversao === 0 && achados.preflight === 0,
  { consultas_de_leitura: leituras, chamadas_de_escrita: escritasTentadas, por_documento: achados, padroes_contados: PADROES_DE_PESSOAL.length });

const vermelhos = portoes.filter((p) => !p.verde).map((p) => p.nome);
const verde = vermelhos.length === 0 && semCara.length === 0;
const saida = {
  em: new Date().toISOString(),
  instrumento: 'scripts/p267-pen52-estado-da-concessao-preflight.mjs',
  emissor_bytes: eu.bytes, emissor_md5: eu.md5,
  modo: MODO, sufixo: SUF, host_prefixo: String(HOST).slice(0, 8),
  escrita_no_banco: escritasTentadas === 0 ? 'nenhuma' : 'tentadas', chamadas_de_escrita: escritasTentadas, consultas_de_leitura: leituras,
  ficheiros: { candidata: cand.bytes + '/' + cand.md5, reversao: rev.bytes + '/' + rev.md5, preflight: eu.bytes + '/' + eu.md5 },
  catalogo_vivo: { colunas: nomesDasColunas, restricoes: nomesDasRestricoes, definicoes_de_restricao: restricoesVivas.map((r) => String(r.nome) + ' :: ' + String(r.definicao)),
    indices: nomesDosIndices, indice_de_unicidade: defDoIndice, gatilhos: gatilhosVivos.map((r) => String(r.nome)),
    funcoes_leitoras: funcoesLeitoras.map((r) => ({ nome: String(r.nome), bytes: Number(r.bytes), digesto: String(r.digesto) })) },
  ficha: { medida: med, nomes: nm },
  mundo: { linhas: Number(contagem[0].total), revogadas: Number(contagem[0].revogadas), nao_ativos: Number(contagem[0].nao_ativos),
    politicas_leitoras: Number(politicasLeitoras[0].n), vistas_leitoras: Number(vistasLeitoras[0].n) },
  portoes: portoes.length, portoes_lidos: portoes, vermelhos, fixtures,
  o_que_prova: 'que as nove cifras da linha MEDIDA, acrescidas do delta que a propria pagina declara nos dois modos, batem com o catalogo vivo deste instante e que as duas listas da linha NOMES batem por conjunto, campo a campo; que a mesa nao tem hoje coluna de estado e a candidata lhe acrescenta exatamente uma, chamada status, NOT NULL com default ativo; que a pagina acrescenta dois CHECK pelos nomes que ela mesma declara e nao toca em restricao viva alheia (no modo de entrada os dois nomes ainda nao estao no catalogo, no de saida estao la com definicao CHECK); que o indice unico de (profile_id, municipality_id) troca so de predicado; que as tres funcoes reescritas sao exatamente as tres que hoje leem revoked_at, que nenhum politica e nenhuma vista a leem, e que a reversao repoe, texto por texto, os corpos que vivem no banco; que ha um so UPDATE, na mesa, filtrado por revoked_at is not null e status = ativo; que nenhum verbo destrutivo sai das duas paginas e que os graus vivos das tres funcoes nao tem anon.',
  o_que_NAO_prova: 'que o banco esteja assim no instante de aplicar (a premissa e desta corrida); que a coluna seja escrita por alguem - o painel que a escreve e a PEN-53 e continua por publicar; que a revogacao feche sessoes abertas, que e linha propria do ledger; o que o dono pretende criar amanha; nem a decisao de aplicar, que e do dono com OK literal nomeando esta pagina.',
  o_que_este_verde_nao_autoriza: ['aplicar este DDL', 'publicar', 'mint ou rotacao de credenciais', 'git push'],
  conclusao: verde ? 'P267_PEN52_PREFLIGHT_' + MODO.toUpperCase() + ' ' + portoes.length + '/0' : 'P267_PEN52_PREFLIGHT_VERMELHO_' + vermelhos.length + '_' + MODO.toUpperCase(),
};
const texto = JSON.stringify(saida, null, 2);
if (existsSync(OUT)) throw new Error('ABORTA: o registo ja existe, nao se escreve por cima: ' + OUT + '. De um P267_SUF novo.');
writeFileSync(OUT, texto);
if (!verde) {
  const VER = OUT.replace(/\.json$/, '-VERMELHO.json');
  if (existsSync(VER)) throw new Error('ABORTA: a copia VERMELHO ja existe em ' + VER);
  writeFileSync(VER, texto);
  console.log('P267_VERMELHO_portoes=' + JSON.stringify(vermelhos));
  console.log(saida.conclusao + ' registo=' + OUT.slice(REPO.length + 1));
  process.exit(1);
}
console.log(saida.conclusao + ' portoes=' + portoes.length + ' fixtures=' + fixtures.length + ' leitura=' + leituras + ' escrita=' + escritasTentadas + ' registo=' + OUT.slice(REPO.length + 1));
console.log('medida_ficha=' + JSON.stringify(med));
console.log('vivo=' + JSON.stringify(lidos));
console.log('funcoes=' + nomesDasFuncoes.join(',') + ' indices=' + nomesDosIndices.join(',') + ' linhas=' + contagem[0].total);
process.exit(0);
