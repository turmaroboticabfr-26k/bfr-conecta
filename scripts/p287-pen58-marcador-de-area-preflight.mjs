// P287-PEN-58 - preflight da candidata do marcador neutro de area (SO LEITURA, zero escrita no banco).
//
// porque: a correcao que o dono pediu (02/12) tira do seletor os quatro cargos inventados e poe um unico
// interruptor por conta - «esta conta esta autorizada para esta area». Esse interruptor nao tem onde ser
// gravado: a restricao de dominio viva da mesa das concessoes so admite as quatro palavras que o dono recusou,
// medida por `scripts/p286-censo-das-opcoes-no-ar-e-das-linhas-vivas.mjs` no registo `p286-censo-das-opcoes-*.json`.
// A candidata `scripts/p287-pen58-marcador-de-area-ddl-candidata.sql` abre espaco para o marcador sem fechar
// nada do que existe. Esta peca julga as duas paginas SQL contra o catalogo vivo e nao aplica nada.
//
// modos: --sonda = so mede o catalogo vivo e escreve o censo (corre antes das fichas, por isso nao as exige);
// --candidata = julga as duas paginas contra o estado de ANTES (o banco ainda com quatro valores);
// --reversao = julga o estado de DEPOIS, que sem aplicacao da exactamente um vermelho: o do portao do modo;
// --selfteste = nao ve banco, corre os fixtures dos leitores e das regras.
//
// regua por origem: as classes de perigo comuns leem-se do bloco `perigos` do aplicador da familia
// (`scripts/p275-quatro-ddl-aplica.mjs`), linha a linha, e a peca aborta se alguma sumir de la - dactilografadas
// seriam a quinta instancia de «mencao de origem nao e origem». Os nomes (marcador, restricao, valores legados)
// leem-se da propria ficha. O que o banco admite le-se do catalogo. Nada se lembra.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { DIR, sql } from 'file:///C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta/scripts/c2-lib.mjs';

const REPO = DIR;
const SUF = process.env.P287_SUF;
if (!SUF) throw new Error('ABORTA: P287_SUF e obrigatorio, o registo nao se escreve por cima');
if (!/^[a-z0-9]+$/.test(String(SUF))) throw new Error('ABORTA: P287_SUF fora da gramatica de sufixo: ' + String(SUF).slice(0, 24));
const FLAGS = ['--sonda', '--candidata', '--reversao', '--selfteste'].filter((f) => process.argv.slice(2).includes(f));
if (FLAGS.length !== 1) throw new Error('ABORTA: um modo por corrida, lido das bandeirolas: ' + (FLAGS.join(',') || 'nenhuma'));
const MODO = FLAGS[0].slice(2);
const EXTRA = process.argv.slice(2).filter((a) => !a.startsWith('--'));
if (EXTRA.length) throw new Error('ABORTA: argumento posicional nao conhecido: ' + EXTRA.join(','));
const t0 = Date.now();

const FICHAS = {
  candidata: REPO + '/scripts/p287-pen58-marcador-de-area-ddl-candidata.sql',
  reversao: REPO + '/scripts/p287-pen58-marcador-de-area-ddl-reversao.sql',
  preflight: REPO + '/scripts/p287-pen58-marcador-de-area-preflight.mjs',
  aplicador: REPO + '/scripts/p275-quatro-ddl-aplica.mjs',
  contador: REPO + '/scripts/p286-censo-das-opcoes-no-ar-e-das-linhas-vivas.mjs',
  ddl_historico: REPO + '/scripts/p278-pen56-historico-de-concessoes-ddl-candidata.sql',
};
const MESA = 'public.bfr_municipal_access_grants';
const NOME_DA_MESA = 'bfr_municipal_access_grants';
const COLUNA = 'municipal_role';

const md5 = (b) => createHash('md5').update(b).digest('hex');
const bytes = (s) => Buffer.byteLength(s, 'utf8');
const normal = (t) => String(t).replace(/\s+/g, ' ').trim();
const unicos = (l) => Array.from(new Set(l.map(String))).sort();
const ASPA = String.fromCharCode(39);
const PONTO_E_VIRGULA = String.fromCharCode(59);
const MSG_COMENTARIO = 'o COMMENT da pagina nao devolve o literal';
const lit = (s) => ASPA + String(s).split(ASPA).join(ASPA + ASPA) + ASPA;
for (const k of ['aplicador', 'contador', 'ddl_historico', 'preflight']) {
  if (!existsSync(FICHAS[k])) throw new Error('ABORTA: a peca de origem nao esta no disco: ' + FICHAS[k]);
}
const OUT = REPO + '/evidence/p287-pen58-preflight-' + MODO + '-' + SUF + '.json';
if (existsSync(OUT)) throw new Error('ABORTA: ' + OUT + ' ja existe, de um P287_SUF novo');

// ---- o nome da mesa de historico vem da DDL que a cria, nao da memoria -------------------------------------
const NOME_DO_HISTORICO = (readFileSync(FICHAS.ddl_historico, 'utf8').match(/create table(?: if not exists)?\s+(?:public\.)?([a-z_]+)/i) || [])[1];
if (!NOME_DO_HISTORICO) throw new Error('ABORTA: o nome da mesa de historico nao se leu da DDL que a cria');
const MESA_DO_HISTORICO = 'public.' + NOME_DO_HISTORICO;

// ---- gramatura de classes lida do aplicador ----------------------------------------------------------------
const CLASSES_COMUNS = ['alter_table', 'comment', 'create_function', 'create_index', 'create_or_replace_function',
  'create_policy', 'delete_from', 'drop_column', 'drop_constraint', 'drop_function', 'drop_index', 'drop_policy',
  'drop_schema_ou_database', 'drop_table', 'grant', 'grant_execute', 'insert_into', 'notify', 'revoke',
  'revoke_execute', 'set_local', 'truncate', 'update_fora_de_funcao'];
const CLASSES_DECLARADAS_AQUI = ['create_table', 'create_trigger', 'drop_trigger'];
const CLASSES_DA_FICHA = CLASSES_COMUNS.concat(CLASSES_DECLARADAS_AQUI, ['credencial']).sort();
const so_codigo = (t) => String(t).split('\n').map((l) => (l.trim().startsWith('--') ? '' : l)).join('\n');
const sem_corpos = (t) => so_codigo(t).replace(/\$[a-z0-9_]*\$[\s\S]*?\$[a-z0-9_]*\$/g, ' CORPO_DE_FUNCAO ');
const statements = (t) => sem_corpos(t).split(';').map(normal).filter((s) => s.length > 3);
const conta = (t, re) => (t.match(re) || []).length;
const linhasDeCodigo = (t) => t.split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('--'));
const transacaoUnica = (t) => {
  const L = linhasDeCodigo(t);
  return L.length >= 2 && L[0] === 'BEGIN;' && L[L.length - 1] === 'COMMIT;'
    && L.filter((l) => l === 'BEGIN;').length === 1 && L.filter((l) => l === 'COMMIT;').length === 1;
};
const regexesDoAplicador = (texto) => {
  const mapa = {};
  for (const m of String(texto).matchAll(/^\s*([a-z_]+): c\(\/(.*)\/([a-z]*)\),?$/gm)) mapa[m[1]] = new RegExp(m[2], m[3]);
  const faltam = CLASSES_COMUNS.filter((c) => !mapa[c]);
  if (faltam.length) throw new Error('ABORTA: o aplicador nao declara a regua da classe ' + faltam.join(',') + ', o censo dos dois lados nao seria o mesmo');
  return mapa;
};
const textoAplicador = readFileSync(FICHAS.aplicador, 'utf8');
const CHAVES_DO_APLICADOR = Object.keys(regexesDoAplicador(textoAplicador));
const REGUAS = {
  origem_do_comum: FICHAS.aplicador.slice(REPO.length + 1),
  comum: regexesDoAplicador(textoAplicador),
  proprias: {
    create_table: /^\s*CREATE\s+TABLE/gim,
    create_trigger: /^\s*CREATE\s+(OR\s+REPLACE\s+)?TRIGGER/gim,
    drop_trigger: /^\s*DROP\s+TRIGGER/gim,
  },
  // A regua de credencial e a UNIAO das duas familias da casa: a do aplicador (a palavra de servico, o token
  // comecado nas duas letras e a ligacao de base) e a dos pre-voos (rotulo sensivel seguido de literal).
  // Uniao e o que da forca ao zero: zero na uniao implica zero em cada metade separada.
  credencial: () => {
    const palavraDeServico = ['serv' + 'ice', 'ro' + 'le'].join('_');
    return new RegExp('ey' + 'J[\\w-]{10,}|pos' + 'tgres:' + "[^'\"\\s]{6,}|" + palavraDeServico
      + '|pass' + 'word|se' + 'nha|api' + '_key|apikey', 'gi');
  },
};
const varredura = (texto) => {
  const limpo = sem_corpos(texto);
  const nu = so_codigo(texto).replace(/[^\n]*\bNOMES:[^\n]*/g, '');
  const out = {};
  for (const c of CLASSES_COMUNS) out[c] = conta(limpo, REGUAS.comum[c]);
  for (const c of CLASSES_DECLARADAS_AQUI) out[c] = conta(limpo, REGUAS.proprias[c]);
  out.credencial = conta(nu, REGUAS.credencial());
  return out;
};
const nomeia = (frase, mesa) => new RegExp('(^|[^a-z0-9_])' + mesa + '($|[^a-z0-9_])', 'i').test(frase);
const frasesQueNomeiam = (texto, mesa) => statements(texto).filter((s) => nomeia(s, mesa)).map(normal);
const frasesDeClasse = (texto, classe) => {
  const re = REGUAS.comum[classe] || REGUAS.proprias[classe];
  if (!re) throw new Error('ABORTA: a classe ' + classe + ' nao tem regua, o alvo dela nao se pode medir');
  const semG = new RegExp(re.source, re.flags.replace('g', ''));
  return statements(texto).filter((s) => semG.test(s));
};

// ---- leitores da ficha -------------------------------------------------------------------------------------
const leLinha = (texto, rotulo) => {
  const linha = String(texto).split('\n').map(normal).find((l) => l.startsWith('-- ' + rotulo + ':'));
  if (!linha) throw new Error('ABORTA: a ficha nao tem linha ' + rotulo + ', nada do que ela cita se confere');
  return linha.slice(('-- ' + rotulo + ':').length).trim();
};
const MSG_FICHA = {
  par_fora_da_forma: 'par da ficha fora da forma etiqueta=valor',
  classe_desconhecida: 'classe que nenhum medidor desta casa conhece',
  cifra_fora_da_forma: 'cifra da ficha fora da forma inteiro',
  classe_faltante: 'classe medida omitida',
};
const paresDe = (corpo) => {
  const out = {};
  for (const par of corpo.split(/\s+/).filter(Boolean)) {
    const m = /^([a-z_0-9]+)=(.+)$/.exec(par);
    if (!m) throw new Error('ABORTA: ' + MSG_FICHA.par_fora_da_forma + ': ' + par);
    out[m[1]] = m[2];
  }
  return out;
};
const inteirosDaFicha = (texto, rotulo) => {
  const p = paresDe(leLinha(texto, rotulo));
  for (const [k, v] of Object.entries(p)) {
    if (rotulo === 'CENSO' && !CLASSES_DA_FICHA.includes(k)) throw new Error('ABORTA: o censo da ficha declara ' + MSG_FICHA.classe_desconhecida + ': ' + k);
    if (!/^[0-9]+$/.test(v)) throw new Error('ABORTA: ' + MSG_FICHA.cifra_fora_da_forma + ': ' + k + '=' + v);
  }
  if (rotulo === 'CENSO') {
    const faltam = CLASSES_DA_FICHA.filter((k) => !(k in p));
    if (faltam.length) throw new Error('ABORTA: o censo da ficha omite ' + MSG_FICHA.classe_faltante + ': ' + faltam.join(','));
  }
  return Object.fromEntries(Object.entries(p).map(([k, v]) => [k, Number(v)]));
};
const medidaDaFicha = (t) => inteirosDaFicha(t, 'MEDIDA');
const censoDaFicha = (t) => inteirosDaFicha(t, 'CENSO');
const nomesDaFicha = (texto) => paresDe(leLinha(texto, 'NOMES'));

// ---- leitores do catalogo ----------------------------------------------------------------------------------
// O dominio extrai-se do texto que o proprio servidor devolve, pela forma que ele devolve: se a restricao deixar
// de ser ANY(ARRAY[...]), o esqueleto nao casa e a peca aborta, porque ai a pagina escrita a mao deixaria de ser
// comparavel com o estado vivo.
const ESQUELETO = /^CHECK \(\(([a-z_]+) = ANY \(ARRAY\[(.*)\]\)\)\)$/;
const MSG_DOMINIO = {
  forma_inesperada: 'a definicao do catalogo nao e a forma ANY(ARRAY[...]) esperada',
  outra_coluna: 'a restricao lida domina a coluna ',
  elemento_fora_da_forma: 'elemento do ARRAY fora da forma valor::tipo',
  array_vazio: 'o ARRAY do catalogo vem vazio, nao ha dominio a comparar',
};
const leDominio = (def) => {
  const m = ESQUELETO.exec(normal(def));
  if (!m) throw new Error('ABORTA: ' + MSG_DOMINIO.forma_inesperada + ': ' + normal(def).slice(0, 90));
  if (m[1] !== COLUNA) throw new Error('ABORTA: ' + MSG_DOMINIO.outra_coluna + m[1] + ', nao ' + COLUNA);
  const partes = m[2].split(',').map(normal).filter(Boolean);
  const valores = [];
  const tipos = [];
  for (const p of partes) {
    const q = /^'((?:[^']|'')*)'::([a-z_ ]+)$/.exec(p);
    if (!q) throw new Error('ABORTA: ' + MSG_DOMINIO.elemento_fora_da_forma + ': ' + p.slice(0, 40));
    valores.push(q[1].split(ASPA + ASPA).join(ASPA));
    tipos.push(q[2]);
  }
  if (!valores.length) throw new Error('ABORTA: ' + MSG_DOMINIO.array_vazio);
  return { valores, tipos: unicos(tipos) };
};
const esqueletoDaDef = (def) => normal(def).replace(/'[^']*'::[a-z_ ]+/g, ASPA + 'VALOR' + ASPA + '::TIPO');
const leComentarioDaPagina = (texto, alvo) => {
  const frase = frasesDeClasse(texto, 'comment').find((f) => normal(f).startsWith(alvo));
  if (!frase) return { escreveu: false, nulo: false, texto: '' };
  if (/\bIS\s+NULL\b/i.test(frase)) return { escreveu: true, nulo: true, texto: '' };
  const m = /\bIS\s+'((?:[^']|'')*)'/i.exec(frase);
  if (!m) throw new Error('ABORTA: ' + MSG_COMENTARIO + ': ' + normal(frase).slice(0, 70));
  return { escreveu: true, nulo: false, texto: m[1].split(ASPA + ASPA).join(ASPA) };
};
const leAddConstraintDaPagina = (texto) => {
  const frase = frasesDeClasse(texto, 'alter_table').find((f) => /\bADD\s+CONSTRAINT\b/i.test(f));
  if (!frase) return null;
  const nome = /\bADD\s+CONSTRAINT\s+([a-z0-9_]+)/i.exec(frase);
  const def = /CHECK \(\(.*?\)\)(?=;|\s*$)/i.exec(frase) || /CHECK \(.*\)/i.exec(frase);
  if (!nome || !def) throw new Error('ABORTA: o ADD CONSTRAINT da pagina nao devolve nome e CHECK separados: ' + normal(frase).slice(0, 90));
  const dom = leDominio(def[0]);
  return { nome: nome[1], def: normal(def[0]), valores: dom.valores, tipos: dom.tipos, not_valid: /\bNOT\s+VALID\b/i.test(frase) };
};
const leDropConstraintDaPagina = (texto) => {
  const nomes = [];
  for (const f of frasesDeClasse(texto, 'alter_table')) {
    const m = /\bDROP\s+CONSTRAINT\s+(?:IF\s+EXISTS\s+)?([a-z0-9_]+)/i.exec(f);
    if (m) nomes.push(m[1]);
  }
  return nomes;
};

// ---- portoes e fixtures ------------------------------------------------------------------------------------
const portoes = [];
const fixtures = [];
const g = (nome, verde, detalhe) => {
  if (detalhe === undefined) throw new Error('ABORTA: portao sem causa detalhada: ' + nome);
  portoes.push({ nome, verde: !!verde, detalhe });
};
const fx = (nome, pega_o_partido, nao_pega_o_legitimo) => {
  const faltas = Array.isArray(pega_o_partido)
    ? pega_o_partido.filter((c) => !c[1]).map((c) => c[0])
    : (pega_o_partido ? [] : ['sem_etiqueta']);
  fixtures.push({ nome, pega_o_partido: faltas.length === 0, nao_pega_o_legitimo: !!nao_pega_o_legitimo, faltas });
};
const AMOSTRA_DE_PAGINA = [
  'BEGIN;',
  'SET LOCAL statement_timeout = ' + lit('120s') + ';',
  'ALTER TABLE ' + MESA,
  '  DROP CONSTRAINT r_check;',
  'ALTER TABLE ' + MESA,
  '  ADD CONSTRAINT r_check CHECK ((' + COLUNA + ' = ANY (ARRAY[' + lit('z') + '::text, ' + lit('a') + '::text])));',
  'COMMENT ON COLUMN ' + MESA + '.' + COLUNA + ' IS ' + lit('texto com ' + ASPA + 'aspas' + ASPA) + ';',
  'NOTIFY pgrst, ' + lit('reload schema') + ';',
  'COMMIT;',
].join('\n');

fx('o_leitor_de_dominio_aborta_fora_da_forma_e_da_coluna', [
  ['outra_coluna', (() => { try { leDominio('CHECK ((outra_coluna = ANY (ARRAY[' + lit('a') + '::text])))'); return false; } catch (e) { return String(e.message).includes(MSG_DOMINIO.outra_coluna); } })()],
  ['dois_fechos', (() => { try { leDominio('CHECK ((' + COLUNA + ' = ANY (ARRAY[' + lit('a') + '::text]))'); return false; } catch (e) { return String(e.message).includes(MSG_DOMINIO.forma_inesperada); } })()],
  ['qualificador_de_enum', (() => { try { leDominio('CHECK ((' + COLUNA + ' = ANY (municipal_role_enum[])))'); return false; } catch (e) { return String(e.message).includes(MSG_DOMINIO.forma_inesperada); } })()],
  ['elemento_sem_tipo', (() => { try { leDominio('CHECK ((' + COLUNA + ' = ANY (ARRAY[' + lit('a') + '])))'); return false; } catch (e) { return String(e.message).includes(MSG_DOMINIO.elemento_fora_da_forma); } })()],
  ['array_vazio', (() => { try { leDominio('CHECK ((' + COLUNA + ' = ANY (ARRAY[])))'); return false; } catch (e) { return String(e.message).includes(MSG_DOMINIO.array_vazio); } })()],
], (() => { const d = leDominio('CHECK ((' + COLUNA + ' = ANY (ARRAY[' + lit('b') + '::varchar, ' + lit('a') + '::varchar])))'); return d.valores.join(',') === 'b,a' && d.tipos.join(',') === 'varchar'; })());
fx('o_esqueleto_e_cego_ao_valor_e_surdo_a_contagem',
  esqueletoDaDef('CHECK ((' + COLUNA + ' = ANY (ARRAY[' + lit('um') + '::text])))') === esqueletoDaDef('CHECK ((' + COLUNA + ' = ANY (ARRAY[' + lit('dois') + '::text])))')
    && esqueletoDaDef('CHECK ((' + COLUNA + ' = ANY (ARRAY[' + lit('um') + '::text, ' + lit('dois') + '::text])))') === esqueletoDaDef('CHECK ((' + COLUNA + ' = ANY (ARRAY[' + lit('tres') + '::text, ' + lit('quatro') + '::text])))'),
  esqueletoDaDef('CHECK ((' + COLUNA + ' = ANY (ARRAY[' + lit('um') + '::text])))') !== esqueletoDaDef('CHECK ((' + COLUNA + ' = ANY (ARRAY[' + lit('um') + '::text, ' + lit('dois') + '::text])))'));
fx('o_censo_da_ficha_exige_classe_conhecida_e_inteiro', [
  ['cifra_letra', (() => { try { censoDaFicha('-- CENSO: ' + CLASSES_DA_FICHA.map((c) => c + '=0').join(' ').replace('alter_table=0', 'alter_table=quatro')); return false; } catch (e) { return String(e.message).includes(MSG_FICHA.cifra_fora_da_forma); } })()],
  ['classe_inventada', (() => { try { censoDaFicha('-- CENSO: ' + CLASSES_DA_FICHA.map((c) => c + '=0').join(' ') + ' classe_inventada=1'); return false; } catch (e) { return String(e.message).includes(MSG_FICHA.classe_desconhecida); } })()],
  ['classe_omitida', (() => { try { censoDaFicha('-- CENSO: alter_table=2'); return false; } catch (e) { return String(e.message).includes(MSG_FICHA.classe_faltante); } })()],
], censoDaFicha('-- CENSO: ' + CLASSES_DA_FICHA.map((c) => c + '=0').join(' ')).alter_table === 0);
fx('a_varredura_ignora_prosa_de_cabecalho_e_conta_o_codigo',
  varredura('-- vamos ALTER TABLE public.x DROP CONSTRAINT y\nSELECT 1;').alter_table === 0
    && varredura('-- vamos ALTER TABLE public.x DROP CONSTRAINT y\nSELECT 1;').drop_constraint === 0,
  varredura(AMOSTRA_DE_PAGINA).alter_table === 2 && varredura(AMOSTRA_DE_PAGINA).drop_constraint === 1 && varredura(AMOSTRA_DE_PAGINA).notify === 1);
fx('a_regua_de_credencial_e_uniao_e_a_prosa_da_ficha_nao_conta',
  varredura('SELECT ' + ('pass' + 'word') + ' = ' + lit('abc123456')).credencial === 1
    && varredura('SELECT ' + lit('ey' + 'Jabcdefghij0123456789')).credencial === 1
    && varredura('SELECT ' + lit('pos' + 'tgres://a:b@h')).credencial === 1,
  varredura('-- NOMES: ' + ('se' + 'nha') + ' = ' + lit('abc123456') + '\nSELECT 1;').credencial === 0
    && varredura(AMOSTRA_DE_PAGINA).credencial === 0);
fx('a_transacao_unica_mede_posicao_e_unicidade',
  transacaoUnica('BEGIN;\nCOMMIT;\nSELECT 1;\nCOMMIT;') === false && transacaoUnica('SELECT 1;\nBEGIN;\nCOMMIT;') === false
    && transacaoUnica('BEGIN;\nBEGIN;\nCOMMIT;') === false && transacaoUnica('COMMIT;\nSELECT 1;') === false,
  transacaoUnica('BEGIN;\nSELECT 1;\nCOMMIT;\n-- prosa\n') === true && transacaoUnica(AMOSTRA_DE_PAGINA) === true);
fx('os_leitores_da_pagina_separam_add_de_drop_e_de_comment',
  (() => {
    const add = leAddConstraintDaPagina(AMOSTRA_DE_PAGINA);
    const com = leComentarioDaPagina(AMOSTRA_DE_PAGINA, 'COMMENT ON COLUMN');
    return leDropConstraintDaPagina(AMOSTRA_DE_PAGINA).join(',') === 'r_check' && add.valores.join(',') === 'z,a' && add.nome === 'r_check'
      && add.not_valid === false && add.tipos.join(',') === 'text' && com.escreveu === true && com.texto === 'texto com ' + ASPA + 'aspas' + ASPA;
  })(),
  (() => {
    const nulo = ['BEGIN;', 'COMMENT ON COLUMN ' + MESA + '.' + COLUNA + ' IS NULL;', 'COMMIT;'].join('\n');
    const com = leComentarioDaPagina(nulo, 'COMMENT ON COLUMN');
    return com.escreveu === true && com.nulo === true && leAddConstraintDaPagina(nulo) === null && leDropConstraintDaPagina(nulo).length === 0;
  })());
fx('um_ponto_e_virgula_dentro_do_literal_do_comment_aborta_o_leitor',
  (() => {
    const partido = ['BEGIN;', 'COMMENT ON COLUMN ' + MESA + '.' + COLUNA + ' IS '
      + lit('autorizado' + PONTO_E_VIRGULA + ' os legados ficam') + ';', 'COMMIT;'].join('\n');
    try { leComentarioDaPagina(partido, 'COMMENT ON COLUMN'); return false; }
    catch (e) { return String(e.message).includes(MSG_COMENTARIO); }
  })(),
  (() => {
    const com = leComentarioDaPagina(AMOSTRA_DE_PAGINA, 'COMMENT ON COLUMN');
    return com.escreveu === true && !com.texto.includes(PONTO_E_VIRGULA);
  })());
fx('a_frase_que_nomeia_a_mesa_nao_casa_a_do_historico',
  nomeia('ALTER TABLE ' + MESA + ' DROP CONSTRAINT x', NOME_DA_MESA) && !nomeia('ALTER TABLE ' + MESA_DO_HISTORICO + ' DROP CONSTRAINT x', NOME_DA_MESA),
  frasesQueNomeiam(AMOSTRA_DE_PAGINA, NOME_DA_MESA).length === 3 && frasesQueNomeiam(AMOSTRA_DE_PAGINA, NOME_DO_HISTORICO).length === 0);
fx('a_regua_comum_ve_do_aplicador_e_aborta_se_a_classe_sumir_dele',
  (() => { try { regexesDoAplicador('    revoke: c(/^\\s*REVOKE\\s+/gim),\n'); return false; } catch (e) { return /ABORTA/.test(String(e.message)); } })(),
  REGUAS.comum.truncate.flags === 'gim' && REGUAS.comum.notify.source === "^NOTIFY pgrst, 'reload schema';$");

if (MODO === 'selfteste') {
  const maus = fixtures.filter((f) => !(f.pega_o_partido && f.nao_pega_o_legitimo));
  const causas = maus.map((m) => m.nome + (m.pega_o_partido ? '' : ' na metade partido' + (m.faltas.length ? '[' + m.faltas.join(',') + ']' : '')) + (m.nao_pega_o_legitimo ? '' : ' na metade legitimo'));
  const texto = readFileSync(FICHAS.preflight, 'utf8');
  const reg = {
    instrumento: { ficheiro: 'scripts/p287-pen58-marcador-de-area-preflight.mjs', emissor_bytes: bytes(texto), emissor_md5: md5(texto) },
    modo: MODO, sufixo: SUF, classes_da_ficha: CLASSES_DA_FICHA, chaves_do_aplicador: CHAVES_DO_APLICADOR,
    fixtures: fixtures.map((f) => ({ nome: f.nome, pega_o_partido: f.pega_o_partido, nao_pega_o_legitimo: f.nao_pega_o_legitimo, faltas: f.faltas })),
    fixtures_total: fixtures.length, maus: causas, ms: Date.now() - t0,
    o_que_prova: 'os leitores de ficha, de dominio, de credencial e de transacao desta peca, com caso partido e caso legitimo por regua',
    o_que_NAO_prova: 'nada do banco: o modo --selfteste nao abre ligacao; as classes de perigo vivem no texto desta peca',
  };
  writeFileSync(OUT, JSON.stringify(reg, null, 1), 'utf8');
  console.log('P287_SELFTESTE ' + (fixtures.length - maus.length) + '/' + maus.length + ' · fixtures=' + fixtures.length + ' classes=' + CLASSES_DA_FICHA.length);
  if (maus.length) console.log('P287_SELFTESTE_FALHAS ' + causas.join(','));
  process.exit(maus.length ? 1 : 0);
}

// ---- consultas (so leitura, contadas) ----------------------------------------------------------------------
let leituras = 0;
let escritasTentadas = 0;
const vivo = async (consulta) => {
  leituras++;
  if (!/^\s*(select|with)\b/i.test(String(consulta))) escritasTentadas++;
  return sql(consulta);
};
const restricoesDe = (mesa) => vivo('select conname as nome, pg_get_constraintdef(oid) as def, convalidated as validada'
  + ' from pg_constraint where conrelid = ' + lit(mesa) + '::regclass order by 1');
const colunaDe = (mesa) => vivo('select ' + lit(mesa) + '::regclass::text as mesa, a.attname as coluna,'
  + ' format_type(a.atttypid, a.atttypmod) as tipo, t.typtype as natureza_do_tipo, a.attnotnull as nao_nulo,'
  + ' col_description(a.attrelid, a.attnum) as comentario'
  + ' from pg_attribute a join pg_type t on t.oid = a.atttypid'
  + ' where a.attrelid = ' + lit(mesa) + '::regclass and a.attname = ' + lit(COLUNA));
const valoresVivos = () => vivo('select ' + lit(NOME_DA_MESA) + ' as mesa, ' + COLUNA + ' as valor, count(*)::int as linhas'
  + ' from ' + MESA + ' group by 2 union all select ' + lit(NOME_DO_HISTORICO) + ', ' + COLUNA + ', count(*)::int'
  + ' from ' + MESA_DO_HISTORICO + ' group by 2 order by 1, 2');
const enums = () => vivo('select t.typname as nome, e.enumlabel as rotulo from pg_type t'
  + ' join pg_enum e on e.enumtypid = t.oid where t.typname in (' + lit('account_role') + ', ' + lit(COLUNA) + ')'
  + ' order by 1, e.enumsortorder');
const citamAColuna = () => vivo("select p.proname as nome, 'funcao' as classe from pg_proc p join pg_namespace n on n.oid = p.pronamespace"
  + ' where n.nspname = ' + lit('public') + ' and p.prosrc ilike ' + lit('%' + COLUNA + '%')
  + ' union all select viewname, ' + lit('vista') + ' from pg_views where schemaname = ' + lit('public') + ' and definition ilike ' + lit('%' + COLUNA + '%')
  + ' union all select policyname, ' + lit('politica') + ' from pg_policies where schemaname = ' + lit('public')
  + ' and (qual ilike ' + lit('%' + COLUNA + '%') + ' or with_check ilike ' + lit('%' + COLUNA + '%') + ') order by 2, 1');
const grausDaMesa = () => vivo('select privilege_type as grau, grantee as papel from information_schema.role_table_grants'
  + ' where table_schema = ' + lit('public') + ' and table_name = ' + lit(NOME_DA_MESA) + ' order by 2, 1');
const servidor = () => vivo('select current_setting(' + lit('server_version') + ') as versao, current_database() as base');

const [rsConcessoes, rsHistorico, colConcessoes, colHistorico, valores, rotulos, citacoes, graus, srv] = await Promise.all([
  restricoesDe(MESA), restricoesDe(MESA_DO_HISTORICO), colunaDe(MESA), colunaDe(MESA_DO_HISTORICO),
  valoresVivos(), enums(), citamAColuna(), grausDaMesa(), servidor(),
]);

const restricaoViva = rsConcessoes.find((r) => r.nome === NOME_DA_MESA + '_' + COLUNA + '_check');
if (!restricaoViva) throw new Error('ABORTA: o catalogo nao devolve a restricao ' + NOME_DA_MESA + '_' + COLUNA + '_check entre ' + rsConcessoes.map((r) => r.nome).join(','));
const dominioVivo = leDominio(restricaoViva.def);
const vivas = dominioVivo.valores;
const comentarioVivo = (colConcessoes[0] || {}).comentario;
if (colConcessoes.length !== 1 || colHistorico.length !== 1) throw new Error('ABORTA: a coluna ' + COLUNA + ' nao aparece exatamente uma vez por mesa: ' + colConcessoes.length + '/' + colHistorico.length);

// Uma segunda leitura, so possivel depois de o dominio ser medido: que objetos do esquema trazem UMA DAS PALAVRAS
// vivas escrita no proprio corpo. Sao eles que uma quinta palavra passa por cima em silencio - as que apenas
// citam a coluna nao. A lista de agulhas vem do catalogo lido acima, nao da minha memoria.
const fixadores = await vivo('with v(valor) as (select * from unnest(array[' + vivas.map(lit).join(',') + ']))'
  + " select 'funcao' as classe, p.proname as objeto from pg_proc p join pg_namespace n on n.oid = p.pronamespace cross join v"
  + ' where n.nspname = ' + lit('public') + ' and p.prosrc ilike ' + lit('%') + ' || v.valor || ' + lit('%')
  + ' union all select ' + lit('vista') + ', vw.viewname from pg_views vw cross join v'
  + ' where vw.schemaname = ' + lit('public') + ' and vw.definition ilike ' + lit('%') + ' || v.valor || ' + lit('%')
  + ' union all select ' + lit('politica') + ', pol.policyname from pg_policies pol cross join v'
  + ' where pol.schemaname = ' + lit('public') + ' and (pol.qual ilike ' + lit('%') + ' || v.valor || ' + lit('%')
  + ' or pol.with_check ilike ' + lit('%') + ' || v.valor || ' + lit('%') + ')'
  + ' group by 1, 2 order by 1, 2');

const rsHistoricoQueCitam = rsHistorico.filter((r) => normal(r.def).includes(COLUNA));
const outrosCitam = rsConcessoes.filter((r) => r.nome !== restricaoViva.nome && normal(r.def).includes(COLUNA));
const rotulosDoAccount = rotulos.filter((r) => r.nome === 'account_role').map((r) => r.rotulo);
if (!rotulosDoAccount.length) throw new Error('ABORTA: nenhum rotulo do account_role no catalogo, a colisao do marcador nao se pode medir');

const censoVivo = {
  restricao: restricaoViva.nome,
  restricoes_da_mesa: rsConcessoes.length,
  restricoes_do_historico: rsHistorico.length,
  restricoes_do_historico_que_citam_a_coluna: rsHistoricoQueCitam.map((r) => r.nome),
  restricoes_terceiras_da_mesa_que_citam_a_coluna: outrosCitam.map((r) => r.nome),
  def_crua: normal(restricaoViva.def),
  esqueleto: esqueletoDaDef(restricaoViva.def),
  validada: restricaoViva.validada,
  dominio_na_ordem_viva: vivas,
  valores_admissiveis_antes: vivas.length,
  tipos_do_array: dominioVivo.tipos,
  tipo_da_coluna: colConcessoes[0].tipo,
  natureza_do_tipo: colConcessoes[0].natureza_do_tipo,
  nao_nulo: colConcessoes[0].nao_nulo,
  tipo_do_historico: colHistorico[0].tipo,
  comentario_vivo: comentarioVivo === null ? null : normal(String(comentarioVivo)),
  linhas: valores.reduce((s, v) => s + v.linhas, 0),
  valores_por_mesa: valores.map((v) => v.mesa + ':' + v.valor + '=' + v.linhas),
  rotulos_do_account_role: rotulosDoAccount,
  objetos_que_citam_a_coluna: citacoes.map((c) => c.classe + ':' + c.nome),
  objetos_que_fixam_uma_palavra_viva: fixadores.map((f) => f.classe + ':' + f.objeto),
  graus_da_mesa: graus.map((x) => x.papel + '/' + x.grau),
  servidor: srv[0].versao,
};

const leFicha = (caminho) => {
  if (!existsSync(caminho)) throw new Error('ABORTA: ficha em falta: ' + caminho);
  const texto = readFileSync(caminho, 'utf8');
  return { texto, bytes: bytes(texto), md5: md5(texto) };
};
const textoPreflight = readFileSync(FICHAS.preflight, 'utf8');
const regBase = {
  instrumento: { ficheiro: 'scripts/p287-pen58-marcador-de-area-preflight.mjs', emissor_bytes: bytes(textoPreflight), emissor_md5: md5(textoPreflight) },
  modo: MODO, sufixo: SUF,
  origem_das_reguas: { comum: REGUAS.origem_do_comum, declaradas_aqui: CLASSES_DECLARADAS_AQUI, forma_de_credencial: 'uniao das duas familias desta casa' },
  procedencia: { contador_das_opcoes: 'scripts/p286-censo-das-opcoes-no-ar-e-das-linhas-vivas.mjs', aplicador_da_familia: 'scripts/p275-quatro-ddl-aplica.mjs', nome_do_historico_lido_de: 'scripts/p278-pen56-historico-de-concessoes-ddl-candidata.sql' },
  banco: censoVivo, leituras, escritas_tentadas: escritasTentadas,
};

if (MODO === 'sonda') {
  regBase.o_que_prova = 'o estado vivo em que a candidata se escreve: ' + censoVivo.restricoes_da_mesa + ' restricoes na mesa das concessoes, dominio de '
    + censoVivo.valores_admissiveis_antes + ' valores na ordem do catalogo, coluna do tipo ' + censoVivo.tipo_da_coluna + ' (natureza ' + censoVivo.natureza_do_tipo
    + '), ' + censoVivo.linhas + ' linhas nas duas mesas, comentario ' + (censoVivo.comentario_vivo === null ? 'ausente' : 'presente com ' + bytes(censoVivo.comentario_vivo) + ' bytes')
    + ', ' + censoVivo.objetos_que_citam_a_coluna.length + ' objetos que citam a coluna e ' + censoVivo.objetos_que_fixam_uma_palavra_viva.length + ' que fixam uma das palavras vivas';
  regBase.o_que_NAO_prova = 'que a candidata seja aplicavel: isso julgam os modos --candidata e --reversao. Nada se escreve no banco nem no esquema.';
  regBase.ms = Date.now() - t0;
  writeFileSync(OUT, JSON.stringify(regBase, null, 1), 'utf8');
  console.log('P287_SONDA dominio=' + censoVivo.valores_admissiveis_antes + ' · ordem=' + vivas.join(',') + ' · linhas=' + censoVivo.linhas + ' · tipo=' + censoVivo.tipo_da_coluna + '(' + censoVivo.natureza_do_tipo + ')');
  console.log('P287_SONDA_RESTRICOES ' + censoVivo.restricoes_da_mesa + '/' + censoVivo.restricoes_do_historico + ' · outras_citam=' + (censoVivo.restricoes_terceiras_da_mesa_que_citam_a_coluna.join(',') || 'nenhuma') + ' · historico_cita=' + (censoVivo.restricoes_do_historico_que_citam_a_coluna.join(',') || 'nenhuma'));
  console.log('P287_SONDA_COMENTARIO ' + (censoVivo.comentario_vivo === null ? 'NULL' : bytes(censoVivo.comentario_vivo) + 'B ' + md5(censoVivo.comentario_vivo).slice(0, 12)));
  console.log('P287_SONDA_OBJETOS citam=' + (censoVivo.objetos_que_citam_a_coluna.join(',') || 'nenhum') + ' · fixam=' + (censoVivo.objetos_que_fixam_uma_palavra_viva.join(',') || 'nenhum'));
  console.log('P287_SONDA_DEF ' + censoVivo.def_crua);
  console.log('P287_SONDA_FIM leituras=' + leituras + ' escritas=' + escritasTentadas + ' ms=' + regBase.ms);
  process.exit(0);
}

if (MODO === 'candidata' || MODO === 'reversao') {
  const cand = leFicha(FICHAS.candidata);
  const rev = leFicha(FICHAS.reversao);
  const mCand = medidaDaFicha(cand.texto), cCand = censoDaFicha(cand.texto), nCand = nomesDaFicha(cand.texto);
  const cRev = censoDaFicha(rev.texto);
  const vCand = varredura(cand.texto), vRev = varredura(rev.texto);
  const marcadores = (nCand.marcador_novo || '').split(',').map(normal).filter(Boolean);
  if (marcadores.length !== 1) throw new Error('ABORTA: a ficha nao nomeia UM marcador: ' + marcadores.join(','));
  const marcador = marcadores[0];
  const addCand = leAddConstraintDaPagina(cand.texto);
  const addRev = leAddConstraintDaPagina(rev.texto);
  if (!addCand || !addRev) throw new Error('ABORTA: alguma das paginas nao escreve um ADD CONSTRAINT, o dominio nao se repoe por la');
  const comCand = leComentarioDaPagina(cand.texto, 'COMMENT ON COLUMN');
  const comRev = leComentarioDaPagina(rev.texto, 'COMMENT ON COLUMN');
  const esperados = (nCand.valores_legados_mantidos || '').split(',').map(normal).filter(Boolean).sort();
  const zerosDaFamilia = ['drop_table', 'truncate', 'insert_into', 'delete_from', 'drop_schema_ou_database', 'drop_function',
    'create_function', 'create_policy', 'drop_policy', 'grant_execute', 'revoke_execute', 'credencial', 'create_table',
    'create_trigger', 'drop_trigger', 'drop_index', 'create_index', 'drop_column', 'grant', 'revoke', 'update_fora_de_funcao'];

  g('o_estado_do_banco_e_o_do_modo_pedido',
    MODO === 'candidata'
      ? censoVivo.valores_admissiveis_antes === mCand.valores_admissiveis_antes && addCand.valores.length === mCand.valores_admissiveis_depois
      : censoVivo.valores_admissiveis_antes === mCand.valores_admissiveis_depois,
    { modo: MODO, valores_admissiveis_agora: censoVivo.valores_admissiveis_antes, antes_na_ficha: mCand.valores_admissiveis_antes, depois_na_ficha: mCand.valores_admissiveis_depois, dominio_vivo: vivas });
  g('as_duas_paginas_sao_transacao_unica', transacaoUnica(cand.texto) && transacaoUnica(rev.texto),
    { candidata: [linhasDeCodigo(cand.texto)[0], linhasDeCodigo(cand.texto).slice(-1)[0]], reversao: [linhasDeCodigo(rev.texto)[0], linhasDeCodigo(rev.texto).slice(-1)[0]] });
  g('o_censo_declarado_bate_com_a_varredura_nas_duas_paginas',
    CLASSES_DA_FICHA.every((k) => cCand[k] === vCand[k]) && CLASSES_DA_FICHA.every((k) => cRev[k] === vRev[k]),
    { desvios_candidata: CLASSES_DA_FICHA.filter((k) => cCand[k] !== vCand[k]).map((k) => k + '=' + vCand[k] + '/ficha ' + cCand[k]), desvios_reversao: CLASSES_DA_FICHA.filter((k) => cRev[k] !== vRev[k]).map((k) => k + '=' + vRev[k] + '/ficha ' + cRev[k]) });
  g('as_classes_do_aplicador_fora_da_lista_de_trabalho_sao_begin_commit_e_valem_uma_cada',
    CHAVES_DO_APLICADOR.filter((k) => !CLASSES_COMUNS.includes(k) && k !== 'credencial').sort().join(',') === 'begin,commit'
      && conta(sem_corpos(cand.texto), REGUAS.comum.begin) === 1 && conta(sem_corpos(cand.texto), REGUAS.comum.commit) === 1
      && conta(sem_corpos(rev.texto), REGUAS.comum.begin) === 1 && conta(sem_corpos(rev.texto), REGUAS.comum.commit) === 1,
    { chaves_do_aplicador: CHAVES_DO_APLICADOR, fora: CHAVES_DO_APLICADOR.filter((k) => !CLASSES_COMUNS.includes(k) && k !== 'credencial'),
      begin_commit: [conta(sem_corpos(cand.texto), REGUAS.comum.begin), conta(sem_corpos(cand.texto), REGUAS.comum.commit), conta(sem_corpos(rev.texto), REGUAS.comum.begin), conta(sem_corpos(rev.texto), REGUAS.comum.commit)] });
  g('a_mesa_alvo_e_a_das_concessoes_e_nenhuma_outra_nas_duas_paginas',
    frasesQueNomeiam(cand.texto, NOME_DA_MESA).length > 0 && frasesQueNomeiam(cand.texto, NOME_DO_HISTORICO).length === 0
      && frasesQueNomeiam(rev.texto, NOME_DO_HISTORICO).length === 0 && mCand.mesas_alvo === 1,
    { frases_na_mesa_das_concessoes: frasesQueNomeiam(cand.texto, NOME_DA_MESA).length, frases_no_historico: frasesQueNomeiam(cand.texto, NOME_DO_HISTORICO).length, mesas_decladas: mCand.mesas_alvo });
  g('o_drop_constraint_da_candidata_nomeia_a_restricao_viva',
    leDropConstraintDaPagina(cand.texto).join(',') === censoVivo.restricao && cCand.drop_constraint === 1 && cRev.drop_constraint === 1,
    { lido_na_candidata: leDropConstraintDaPagina(cand.texto), lido_na_reversao: leDropConstraintDaPagina(rev.texto), viva_no_catalogo: censoVivo.restricao, restricoes_da_mesa: censoVivo.restricoes_da_mesa });
  g('os_valores_legados_mantidos_sao_os_do_catalogo',
    unicos(esperados).length === esperados.length && esperados.length === censoVivo.valores_admissiveis_antes && esperados.join(',') === unicos(vivas).join(','),
    { ficha: esperados, catalogo_por_letra: unicos(vivas), ordem_viva: vivas });
  g('o_add_constraint_da_candidata_e_os_legados_mais_o_marcador_e_o_marcador_nao_e_cargo',
    addCand.nome === nCand.restricao && addCand.tipos.join(',') === 'text' && addCand.valores.length === vivas.length + 1
      && unicos(addCand.valores).join(',') === unicos(vivas.concat([marcador])).join(',')
      && !vivas.includes(marcador) && !rotulosDoAccount.includes(marcador) && addCand.valores.join(',') === unicos(addCand.valores).join(','),
    { marcador: marcador, pagina: addCand.valores, catalogo: vivas, cargos_do_app: rotulosDoAccount.length, restricao_da_ficha: nCand.restricao, restricao_da_pagina: addCand.nome, tipos: addCand.tipos });
  g('a_reversao_repoe_a_lista_na_ordem_viva_e_na_forma_do_catalogo',
    addRev.valores.join(',') === vivas.join(',') && esqueletoDaDef(addRev.def) === censoVivo.esqueleto && addRev.nome === censoVivo.restricao
      && addRev.tipos.join(',') === censoVivo.tipos_do_array.join(','),
    { reversao: addRev.valores, viva_na_ordem: vivas, esqueleto_da_pagina: esqueletoDaDef(addRev.def), esqueleto_vivo: censoVivo.esqueleto, tipos: [addRev.tipos, censoVivo.tipos_do_array] });
  g('a_reversao_restaura_o_comentario_da_coluna_lido_do_catalogo',
    comCand.escreveu && comRev.escreveu && (censoVivo.comentario_vivo === null ? comRev.nulo === true : normal(comRev.texto) === censoVivo.comentario_vivo),
    { catalogo: censoVivo.comentario_vivo, pagina: comRev.nulo ? 'IS NULL' : normal(comRev.texto).slice(0, 70), bytes_no_catalogo: censoVivo.comentario_vivo === null ? 0 : bytes(censoVivo.comentario_vivo) });
  g('nenhuma_linha_viva_fica_fora_do_dominio_depois_da_candidata',
    valores.every((v) => addCand.valores.includes(v.valor)) && mCand.linhas_da_mesa === valores.filter((v) => v.mesa === NOME_DA_MESA).reduce((s, v) => s + v.linhas, 0)
      && mCand.linhas_fora_do_marcador_novo === valores.filter((v) => v.valor !== marcador).reduce((s, v) => s + v.linhas, 0),
    { valores_vivos: valores.map((v) => v.mesa + ':' + v.valor + '=' + v.linhas), dominio_da_candidata: addCand.valores, linhas_da_mesa_declaradas: mCand.linhas_da_mesa, linhas_fora_do_marcador_na_ficha: mCand.linhas_fora_do_marcador_novo });
  g('a_mesa_de_historico_nao_pede_pagina_irma',
    censoVivo.restricoes_do_historico_que_citam_a_coluna.length === 0 && censoVivo.tipo_do_historico === censoVivo.tipo_da_coluna
      && censoVivo.restricoes_terceiras_da_mesa_que_citam_a_coluna.length === 0,
    { restricoes_do_historico: rsHistorico.map((r) => r.nome + ':' + normal(r.def).slice(0, 40)), que_citam_a_coluna: censoVivo.restricoes_do_historico_que_citam_a_coluna, outras_restricoes_que_citam: censoVivo.restricoes_terceiras_da_mesa_que_citam_a_coluna, tipo_concessoes: censoVivo.tipo_da_coluna, tipo_historico: censoVivo.tipo_do_historico });
  g('o_dominio_e_de_restricao_e_nao_de_enum_nem_de_dominio_de_tipo',
    censoVivo.natureza_do_tipo === 'b' && !rotulos.some((r) => r.nome === COLUNA) && censoVivo.tipos_do_array.join(',') === 'text',
    { natureza: censoVivo.natureza_do_tipo, tipo: censoVivo.tipo_da_coluna, enums_com_o_nome_da_coluna: rotulos.filter((r) => r.nome === COLUNA).length, tipos_do_array: censoVivo.tipos_do_array });
  g('a_candidata_nao_escreve_not_valid_e_a_restricao_viva_esta_validada',
    addCand.not_valid === false && addRev.not_valid === false && censoVivo.validada === true,
    { not_valid_na_candidata: addCand.not_valid, not_valid_na_reversao: addRev.not_valid, validada_agora: censoVivo.validada });
  g('nenhum_objeto_do_esquema_fixa_uma_das_palavras_vivas',
    censoVivo.objetos_que_fixam_uma_palavra_viva.length === 0,
    { citam_a_coluna: censoVivo.objetos_que_citam_a_coluna, fixam_palavra: censoVivo.objetos_que_fixam_uma_palavra_viva, agulhas: vivas, nota: 'as agulhas desta consulta vem do ARRAY lido do catalogo na corrida, nao do texto desta peca' });
  g('as_classes_que_a_familia_poem_a_zero_estao_a_zero_nas_duas_paginas',
    zerosDaFamilia.every((k) => vCand[k] === 0 && vRev[k] === 0),
    { nao_zero_candidata: zerosDaFamilia.filter((k) => vCand[k] !== 0).map((k) => k + '=' + vCand[k]), nao_zero_reversao: zerosDaFamilia.filter((k) => vRev[k] !== 0).map((k) => k + '=' + vRev[k]), zeros_julgadas: zerosDaFamilia.length });

  regBase.marcador = { palavra: marcador, linhas_que_ja_o_usam: valores.filter((v) => v.valor === marcador).reduce((s, v) => s + v.linhas, 0) };
  regBase.comentario_da_candidata = comCand.nulo ? 'IS NULL' : normal(comCand.texto);
  regBase.fichas = {
    candidata: { caminho: FICHAS.candidata.slice(REPO.length + 1), bytes: cand.bytes, md5: cand.md5, medida: mCand, censo: cCand, nomes: nCand, varredura: vCand, add: addCand, drop: leDropConstraintDaPagina(cand.texto) },
    reversao: { caminho: FICHAS.reversao.slice(REPO.length + 1), bytes: rev.bytes, md5: rev.md5, censo: cRev, varredura: vRev, add: addRev, comentario: comRev.nulo ? 'IS NULL' : normal(comRev.texto) },
  };
  regBase.portoes = portoes;
  const vermelhos = portoes.filter((p) => !p.verde);
  regBase.veredito = portoes.length + '/' + vermelhos.length;
  regBase.o_que_prova = 'as duas paginas julgadas contra o catalogo vivo: ' + portoes.length + ' portoes, dominio de ' + censoVivo.valores_admissiveis_antes
    + ' valores lido do servidor, ' + censoVivo.linhas + ' linhas vivas, reversao com a lista e o comentario do catalogo, zero nas ' + zerosDaFamilia.length + ' classes que a familia recusa';
  regBase.o_que_NAO_prova = 'nada foi aplicado: o banco nao mudou. O modo --reversao julga o estado de depois, que so existe depois de aplicar;'
    + ' nenhuma corrida prova que a interface corrigida grava o marcador nem que as contas autenticadas o leem - isso pede feixe e cadeia viva.';
  regBase.ms = Date.now() - t0;
  const serial = JSON.stringify(regBase, null, 1);
  if (/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/.test(serial)) throw new Error('ABORTA: o registo vai levar um endereco eletronico cru');
  writeFileSync(OUT, serial, 'utf8');
  console.log('P287_PREFLIGHT_' + MODO.toUpperCase() + ' ' + portoes.length + '/' + vermelhos.length + ' · leituras=' + leituras + ' escritas=' + escritasTentadas + ' · dominio=' + censoVivo.valores_admissiveis_antes + ' marcador=' + marcador);
  for (const p of portoes) console.log((p.verde ? '  COBERTO ' : '  VERMELHO ') + p.nome);
  if (vermelhos.length) console.log('P287_PREFLIGHT_VERMELHO ' + vermelhos.map((v) => v.nome).join(','));
  process.exit(vermelhos.length ? 1 : 0);
}

throw new Error('ABORTA: modo sem saida definida: ' + MODO);
