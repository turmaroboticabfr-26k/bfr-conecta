// P291 - O PRE-VOO DA LIMPEZA DO FIXTURE (PEN-59): julga as quatro paginas p289/p290 antes de qualquer escrita.
//
// Existe porque as paginas de limpeza sao as primeiras desta auditoria que mudam LINHAS em vez de objectos de
// esquema, e porque a ordem de correcao do dono poe uma condicao nelas: remover os registros temporarios SO
// "depois de verificar que não são dados legítimos de usuários", e "não apagar usuários reais, contas existentes,
// dados escolares ou permissões legítimas". Verificar e medir, nao afirmar. Esta peca faz as duas coisas:
//   * julga o TEXTO de cada pagina (regras puras, com fixture que dispara): quais mesas ela escreve, se toda
//     escrita nomeia a chave primaria do alvo, se a guarda vem antes da escrita, se e transaccao unica, e se as
//     cifras da sua linha MEDIDA batem com o que o catalogo vivo diz agora;
//   * mede o BANCO (so leitura): as duas linhas alvo coluna a coluna, o que aponta para elas, os gatilhos, as
//     politicas por comando, os graus de apagamento por papel, a cadeia do historico e - o numero que a pagina nao
//     pode inventar - quantas linhas reais de trabalho estao em torno das duas contas envolvidas.
//
// Modos:
//   node scripts/p291-pen59-limpeza-preflight.mjs --selfteste
//   node scripts/p291-pen59-limpeza-preflight.mjs --candidata p289        (P291_SUF=smNNNa)
//   node scripts/p291-pen59-limpeza-preflight.mjs --candidata p290
//   node scripts/p291-pen59-limpeza-preflight.mjs --reversao  p289|p290
// Em modo --reversao a peca julga o estado DEPOIS da candidata, por isso o portao
// `o_estado_do_banco_e_o_do_modo_pedido` rebate vermelho enquanto a candidata nao foi aplicada - o mesmo molde de
// P274_PREFLIGHT_REVERSAO 11/1 (SSM.122) e P271_PREFLIGHT_REVERSAO 13/1 (SSM.123). A p289 foi aplicada em 03/12,
// logo o seu modo --candidata e que passa a rebater; a p290 continua no estado anterior e o seu --candidata e o
// seu --reversao que se distinguem por esse portao.
//
// Regras desta casa, aplicadas:
//   * os uuid do alvo NAO sao dactilografados aqui: vao lidos do registo do censo p288, e a peca aborta se nao os
//     ler (mencao de origem nao e origem);
//   * as paginas julgadas sao lidas do disco e a sua identidade (bytes/md5) vai no registo, para a re-corrida
//     byte-a-byte ser possivel;
//   * `colunas_fora_do_snapshot` e medido por interseccao de nomes com a tabela de alias declarada, nao por olho;
//   * endereco eletronico e nome de pessoa nao entram no registo: so ids, papéis, datas e contagens;
//   * P291_SUF e obrigatorio e a guarda de sobrescrita aborta contra registo ja escrito;
//   * 0 DDL, 0 DML, 0 DELETE, 0 aplicacao, 0 publicacao, 0 mint, 0 rotacao, 0 push, 0 byte do ar tocado.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { DIR, sql } from 'file:///C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta/scripts/c2-lib.mjs';

const REPO = DIR;
const EU = 'scripts/p291-pen59-limpeza-preflight.mjs';
const ARG = process.argv.slice(2);
const MODO = ARG.find((a) => a === '--selfteste' || a === '--candidata' || a === '--reversao');
const PAG = ARG.find((a) => a === 'p289' || a === 'p290');
if (!MODO) throw new Error('ABORTA: nomeie o modo --selfteste | --candidata | --reversao');
const SELF = MODO === '--selfteste';
const SUF = process.env.P291_SUF;
if (!SELF && !SUF) throw new Error('ABORTA: P291_SUF e obrigatorio, o registo nao se escreve por cima');
if (!SELF && !PAG) throw new Error('ABORTA: nomeie a pagina julgada (p289 ou p290)');
const OUT = REPO + '/evidence/p291-pen59-limpeza-preflight' + (SUF ? '-' + SUF : '') + '.json';
if (SUF && existsSync(OUT)) throw new Error('ABORTA: ' + OUT + ' existe - correr com P291_SUF=novo, nao por cima');

const md5 = (b) => createHash('md5').update(String(b)).digest('hex');
const ASPA = String.fromCharCode(39);
const LEITURA_DO_DISCO = (c) => readFileSync(REPO + '/' + c);
const EMISSOR = { bytes: Buffer.byteLength(LEITURA_DO_DISCO(EU), 'utf8'), md5: md5(LEITURA_DO_DISCO(EU)) };
const AGULHA_EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;

const MESA_G = 'bfr_municipal_access_grants';
const MESA_M = 'bfr_municipalities';
const MESA_H = 'bfr_municipal_grant_history';
// O censo citado e o instante DEPOIS da face A (p289 aplicada em 03/12): o snapshot anterior ja nao descreve a
// linha viva (status/revoked_at mudaram) nem o historico (1 linha -> 2), e o portao por coluna compararia o banco
// contra uma fotografia superada.
const F_CENSO = 'evidence/p288-censo-das-linhas-do-fixture-sm192a.json';
const PCS = {
  p289: {
    candidata: 'scripts/p289-pen59-revogacao-da-concessao-do-fixture-dml-candidata.sql',
    reversao: 'scripts/p289-pen59-revogacao-da-concessao-do-fixture-dml-reversao.sql',
    mesas_de_escrita: [MESA_G], escritas: [1, 1],
    estado_pedido: { tabela: MESA_G, coluna: 'status', valor: 'revogado' },
  },
  p290: {
    candidata: 'scripts/p290-pen59-apagar-do-municipio-do-fixture-dml-candidata.sql',
    reversao: 'scripts/p290-pen59-apagar-do-municipio-do-fixture-dml-reversao.sql',
    mesas_de_escrita: [MESA_G, MESA_M], escritas: [2, 2],
    estado_pedido: { tabela: MESA_M, coluna: 'id', valor: 'ausente' },
  },
};

// ---- so-leitura, com contador das duas faces ---------------------------------------------------------------
let leituras = 0;
let escritasTentadas = 0;
const soSelect = (c) => /^\s*(select|with)\b/i.test(String(c));
const q = async (txt) => {
  if (!soSelect(txt)) { escritasTentadas++; throw new Error('ABORTA: esta peca e so-leitura e alguem lhe passou ' + String(txt).slice(0, 40)); }
  leituras++;
  return sql(txt);
};
const listaDeTres = '(' + [MESA_G, MESA_M, MESA_H].map((m) => ASPA + m + ASPA).join(',') + ')';

// ---- as paginas, lidas do disco ----------------------------------------------------------------------------
function lePagina(caminho) {
  if (!existsSync(REPO + '/' + caminho)) throw new Error('ABORTA: a pagina ' + caminho + ' nao esta no disco');
  const buf = LEITURA_DO_DISCO(caminho);
  return { caminho, texto: buf.toString('utf8'), bytes: Buffer.byteLength(buf, 'utf8'), md5: md5(buf) };
}
// O quadro de toda a analise de texto: as linhas de comentario sao retiradas antes de contar, porque a prosa das
// proprias paginas nomeia UPDATE/DELETE/INSERT e contaria como escrita. Declarado no registo.
function semComentario(texto) {
  return String(texto).split(String.fromCharCode(10)).map((l) => {
    const i = l.indexOf('--');
    return i < 0 ? l : l.slice(0, i);
  }).join(String.fromCharCode(10));
}
const RE_ESCRITA = /\b(update|insert\s+into|delete\s+from)\s+(?:([a-z_][a-z0-9_]*)\.)?([a-z_][a-z0-9_]*)/gi;
function escritasDaPagina(texto) {
  const t = semComentario(texto);
  const out = [];
  for (const m of t.matchAll(RE_ESCRITA)) {
    const ate = t.indexOf(';', m.index);
    out.push({ comando: m[1].toUpperCase().replace(/\s+/g, ' '), mesa: (m[2] ? m[2] + '.' : '') + m[3], index: m.index, chunk: t.slice(m.index, ate < 0 ? t.length : ate) });
  }
  return out;
}
// o comando lido da pagina vem na forma composta ("INSERT INTO", "DELETE FROM"), o evento do gatilho lido do
// catalogo na simples ("INSERT"). Comparar os dois exige o verbo; foi por ignorar isto que a regua de linhas de
// historico acrescentadas deu 0 numa pagina que escrevia 1 linha.
const verboDe = (comando) => String(comando).toUpperCase().split(' ')[0];
// uma cifra da regua pode vir de quatro sitios, e um leitor precisa de saber qual deles a autoriza: o catalogo vivo,
// a conta feita sobre o texto da propria pagina, um registo versionado, ou a ficha que eu escrevi para a peca. A
// classificacao e gateada: uma chave nova sem fonte (ou com duas) rebate o portao em vez de ficar solta.
function divideFontes(chaves, fontes) {
  const nomes = Object.keys(fontes);
  return {
    sem_fonte: chaves.filter((k) => !nomes.some((f) => fontes[f].indexOf(k) >= 0)),
    fonte_dupla: chaves.filter((k) => nomes.filter((f) => fontes[f].indexOf(k) >= 0).length > 1),
  };
}
// uma cifra declarada na pagina e que a regua viva nao calcula nao e conferida por nenhum leitor: fica fora. A classe
// existiu e foi impressa sem julgar (a chave do bloqueio, na volta sm174a), pelo que passa a rebate o portao.
function cifrasForaDaRegua(chavesDaPagina, chavesDaRegua) {
  return chavesDaPagina.filter((k) => chavesDaRegua.indexOf(k) < 0);
}
function leMedida(texto) {
  const m = String(texto).match(/^--\s*MEDIDA:\s*(.+)$/m);
  if (!m) throw new Error('ABORTA: a pagina nao declara uma linha MEDIDA, as suas cifras nao sao conferiveis');
  const o = {};
  for (const par of m[1].matchAll(/([a-z_][a-z0-9_]*)=(\S+)/g)) o[par[1]] = par[2];
  if (Object.keys(o).length === 0) throw new Error('ABORTA: a linha MEDIDA da pagina nao contem nenhum par chave=valor');
  return o;
}
function guarda(texto) {
  const t = semComentario(texto);
  const e = escritasDaPagina(texto);
  const iDo = t.indexOf('DO $$');
  const iRaise = t.indexOf('RAISE EXCEPTION');
  const iEscrita = e.length ? e[0].index : -1;
  return { tem_do: iDo >= 0, tem_raise: iRaise >= 0, antes_da_escrita: iDo >= 0 && iRaise > iDo && iEscrita > iRaise, iDo, iRaise, iEscrita };
}
function transacao(texto) {
  const t = semComentario(texto);
  return {
    inicios: (t.match(/^\s*BEGIN;/gm) || []).length,
    fins: (t.match(/^\s*COMMIT;/gm) || []).length,
    rollback: (t.match(/^\s*ROLLBACK;/gm) || []).length,
    ordem: t.indexOf('BEGIN;') >= 0 && t.indexOf('COMMIT;') > t.indexOf('BEGIN;'),
  };
}
function chavesNomeadas(chunk, chaves) {
  const vistas = chaves.filter((c) => String(chunk).indexOf(c) >= 0);
  return { nomeia: vistas.length > 0, quantas: vistas.length };
}
// colunas de um INSERT, e o par (coluna -> literal) tal como a pagina o escreve
function colunasDoInsert(chunk) {
  const m = String(chunk).match(/insert\s+into\s+\S+\s*\(([^)]*)\)\s*values\s*\(([\s\S]*)\)/i);
  if (!m) return [];
  const cols = m[1].split(',').map((c) => c.trim());
  const vals = [];
  let buf = '';
  let aspa = 0;
  for (const ch of m[2]) {
    if (ch === ASPA) aspa = 1 - aspa;
    if (ch === ',' && !aspa) { vals.push(buf.trim()); buf = ''; continue; }
    buf += ch;
  }
  vals.push(buf.trim());
  return cols.map((c, i) => ({ coluna: c, literal: vals[i] === undefined ? '' : vals[i] }));
}
const NORMALIZA = (v) => String(v).replace(/::[a-z_]+/gi, '').replace(/^'(.*)'$/, '$1').trim().toLowerCase();
// colunas de um UPDATE: o par (coluna -> literal) entre o SET e o WHERE, com as aspas respeitadas
function colunasDoUpdate(chunk) {
  const t = String(chunk);
  const iSet = t.search(/\bset\b/i);
  const iWhere = t.search(/\bwhere\b/i);
  if (iSet < 0 || iWhere < 0 || iWhere < iSet) return [];
  const corpo = t.slice(iSet + 3, iWhere);
  const pares = [];
  let buf = '';
  let aspa = 0;
  const empurra = (s) => {
    const m = String(s).match(/^\s*([a-z_][a-z0-9_]*)\s*=\s*([\s\S]*)$/i);
    if (m) pares.push({ coluna: m[1], literal: m[2].trim() });
  };
  for (const ch of corpo) {
    if (ch === ASPA) aspa = 1 - aspa;
    if (ch === ',' && !aspa) { empurra(buf); buf = ''; continue; }
    buf += ch;
  }
  empurra(buf);
  return pares;
}
// as paginas de reversao tem duas formas legitimas: re-INSERT (p290) ou UPDATE de volta (p289). Ler so a primeira
// deixava a segunda sem positivo possivel, e o vermelho de "nada comparado" nao se distinguiria do de
// "comparou e divergiu" - o molde do ramo sem positivo.
function paresEscritos(chunk, comando) {
  return /INSERT/i.test(comando) ? colunasDoInsert(chunk) : colunasDoUpdate(chunk);
}
// nomes que o snapshot do censo usa para colunas cujo nome no catalogo e outro
const ALIAS = { role: 'municipal_role', criado: 'created_at' };
function cobreSnapshot(colunas, snapshotLinhas) {
  const vistos = new Set();
  for (const l of snapshotLinhas) for (const k of Object.keys(l)) vistos.add(ALIAS[k] || k);
  const cobertas = colunas.filter((c) => vistos.has(c.coluna)).map((c) => c.coluna);
  return { cobertas, fora: colunas.filter((c) => !vistos.has(c.coluna)).map((c) => c.coluna), vistos: [...vistos].sort() };
}

// ---- a guarda do censo citado -------------------------------------------------------------------------------
// Nao pinha o numero de linhas do alvo: a face A (p289, aplicada em 03/12) acrescentou uma linha ao historico e a
// lista do censo passou de 3 para 4, pelo que um digito fixo rebentaria sobre um censo honesto. O que a peca exige
// e a propriedade que torna o censo utilizavel: cada linha contada tem chave nomeada, cada mesa e nomeada tantas
// vezes como e contada, e as duas linhas de dados que a pagina apaga la estao, uma por mesa.
function guardaDoCenso(alvo, mesasDeDados) {
  const a = alvo || {};
  const chaves = (a.chaves || []).map(String);
  const porMesa = a.linhas_por_mesa || {};
  const total = Number(a.total);
  if (!Number.isFinite(total) || total <= 0) return { ok: false, causa: 'o censo nao declara um total de linhas do alvo' };
  if (chaves.length !== total) return { ok: false, causa: 'o censo conta ' + total + ' linhas do alvo e nomeia ' + chaves.length + ' chaves' };
  for (const m of Object.keys(porMesa)) {
    const n = chaves.filter((k) => k.indexOf(m + '::') === 0).length;
    if (n !== Number(porMesa[m])) return { ok: false, causa: 'a mesa ' + m + ' e contada ' + porMesa[m] + ' vezes e nomeada ' + n + ' vezes' };
  }
  for (const m of mesasDeDados || []) {
    const n = chaves.filter((k) => k.indexOf('public.' + m + '::') === 0).length;
    if (n !== 1) return { ok: false, causa: 'o censo nomeia ' + n + ' linhas de public.' + m + ', a pagina precisa exatamente uma' };
  }
  return { ok: true, chaves: chaves, total: total };
}

// ---- selfteste ---------------------------------------------------------------------------------------------
const FX_G = 'public.' + MESA_G;
const PAGINA_BOA = [
  '-- pagina de exemplo', '-- MEDIDA: linhas_alvo=1 politicas_de_delete=0',
  'BEGIN;', 'DO $$ BEGIN IF 1<>1 THEN RAISE EXCEPTION x; END IF; END $$;',
  "UPDATE public.bfr_municipal_access_grants SET status = 'revogado' WHERE id = '8b075951-64ae-4ac7-b6f8-32bcd593df67'::uuid;",
  'COMMIT;',
].join(String.fromCharCode(10));
const PAGINA_MAU_PREDICADO = PAGINA_BOA.replace("WHERE id = '8b075951-64ae-4ac7-b6f8-32bcd593df67'::uuid", "WHERE status = 'ativo'");
const PAGINA_MAU_MESA = PAGINA_BOA.replace('public.bfr_municipal_access_grants', 'public.profiles');
const PAGINA_MAU_SEM_GUARDA = PAGINA_BOA.replace('DO $$ BEGIN IF 1<>1 THEN RAISE EXCEPTION x; END IF; END $$;', '');
const PAGINA_MAU_DUPLA_TRANSACCAO = PAGINA_BOA.replace('COMMIT;', 'COMMIT;' + String.fromCharCode(10) + 'BEGIN;');
const PAGINA_SEM_MEDIDA = PAGINA_BOA.replace('-- MEDIDA: linhas_alvo=1 politicas_de_delete=0', '-- nada medido');
const FX_CHAVE = '8b075951-64ae-4ac7-b6f8-32bcd593df67';
const FX_SNAPSHOT = [{ id: 'x', role: 'equipe_administrativa', criado: '2026-11-18' }];
const FX_INSERT = "INSERT INTO public.bfr_municipalities (id, name, uf, created_at, updated_at) VALUES ('a'::uuid, 'b', 'SP', '2026-11-18 04:31:09.323427+00'::timestamptz, now());";
const FX_MESA = 'public.' + MESA_M;
const FX_MESA_H = 'public.' + MESA_H;
const FX_CHAVES_4 = [FX_MESA + '::m1', FX_G + '::g1', FX_MESA_H + '::1', FX_MESA_H + '::2'];
const FX_POR_MESA_4 = { 'public.bfr_municipalities': 1, 'public.bfr_municipal_access_grants': 1, 'public.bfr_municipal_grant_history': 2 };
const FX_POR_MESA_3 = { 'public.bfr_municipalities': 1, 'public.bfr_municipal_access_grants': 1, 'public.bfr_municipal_grant_history': 1 };

function selfteste() {
  const FIX = [];
  const fx = (nome, pega_o_partido, nao_pega_o_legitimo) => FIX.push({ nome, pega_o_partido: !!pega_o_partido, nao_pega_o_legitimo: !!nao_pega_o_legitimo, faltas: [!pega_o_partido && 'partido', !nao_pega_o_legitimo && 'legitimo'].filter(Boolean) });
  fx('a_pagina_julgada_so_escreve_na_mesa_do_alvo',
    escritasDaPagina(PAGINA_MAU_MESA).some((e) => e.mesa === 'public.profiles'),
    escritasDaPagina(PAGINA_BOA).every((e) => e.mesa === FX_G) && escritasDaPagina(PAGINA_BOA).length === 1),
  fx('o_predicado_apertado_rejeita_a_classe_de_estado',
    !chavesNomeadas(escritasDaPagina(PAGINA_MAU_PREDICADO)[0].chunk, [FX_CHAVE]).nomeia,
    chavesNomeadas(escritasDaPagina(PAGINA_BOA)[0].chunk, [FX_CHAVE]).nomeia),
  fx('a_guarda_existe_antes_da_escrita_e_a_falta_se_ve',
    guarda(PAGINA_MAU_SEM_GUARDA).antes_da_escrita === false,
    guarda(PAGINA_BOA).antes_da_escrita === true),
  fx('a_transaccao_unica_rejeita_a_pagina_com_dois_begin',
    transacao(PAGINA_MAU_DUPLA_TRANSACCAO).inicios === 2,
    transacao(PAGINA_BOA).inicios === 1 && transacao(PAGINA_BOA).fins === 1 && transacao(PAGINA_BOA).ordem === true),
  fx('a_linha_medida_e_obrigatoria_e_parseia',
    (() => { try { leMedida(PAGINA_SEM_MEDIDA); return false; } catch (e) { return String(e.message).indexOf('ABORTA') === 0; } })(),
    leMedida(PAGINA_BOA).linhas_alvo === '1' && leMedida(PAGINA_BOA).politicas_de_delete === '0'),
  fx('as_colunas_do_insert_leram_se_pares_com_as_aspas',
    colunasDoInsert(FX_INSERT).length === 5 && colunasDoInsert(FX_INSERT).some((c) => c.coluna === 'updated_at' && c.literal === 'now()'),
    colunasDoInsert('SELECT 1').length === 0),
  fx('a_cobertura_do_snapshot_nao_confunde_o_nome_da_coluna',
    cobreSnapshot(colunasDoInsert(FX_INSERT), FX_SNAPSHOT).fora.indexOf('updated_at') >= 0,
    cobreSnapshot(colunasDoInsert(FX_INSERT), FX_SNAPSHOT).cobertas.indexOf('created_at') >= 0),
  fx('a_normalizacao_ignora_o_cast_e_a_caixa',
    NORMALIZA("'SP'::bpchar") === 'sp' && NORMALIZA("'2026-11-18 04:31:09.323427+00'::timestamptz") === '2026-11-18 04:31:09.323427+00',
    NORMALIZA('now()') !== NORMALIZA('2026-11-18 04:31:09.323427+00'));
  // as quatro paginas reais tem de passar nas regras puras, sem banco
  const reais = ['p289', 'p290'].flatMap((p) => [lePagina(PCS[p].candidata), lePagina(PCS[p].reversao)]);
  const foraDoAlvo = (pg) => {
    const permitido = PCS[pg.caminho.indexOf('p289') >= 0 ? 'p289' : 'p290'].mesas_de_escrita;
    return escritasDaPagina(pg.texto).filter((e) => permitido.indexOf(e.mesa.replace('public.', '')) < 0).map((e) => e.comando + ' ' + e.mesa);
  };
  fx('as_quatro_paginas_do_disco_passam_na_guarda_e_na_transaccao',
    reais.some((pg) => pg.texto.split(String.fromCharCode(10)).some((l) => l.indexOf('RAISE EXCEPTION') >= 0) && guarda(pg.texto.replace(/DO \$\$[\s\S]*?\$\$;/, '')).antes_da_escrita === false),
    reais.every((pg) => guarda(pg.texto).antes_da_escrita && transacao(pg.texto).inicios === 1 && transacao(pg.texto).fins === 1));
  fx('as_quatro_paginas_nao_escrevem_fora_das_mesas_do_alvo',
    escritasDaPagina(PAGINA_MAU_MESA).some((e) => PCS.p289.mesas_de_escrita.indexOf(e.mesa.replace('public.', '')) < 0),
    reais.every((pg) => foraDoAlvo(pg).length === 0));
  fx('as_duas_formas_de_reversao_dao_pares_coluna_literal',
    (() => {
      const rev = reais.find((pg) => pg.caminho.indexOf('reversao') >= 0 && pg.texto.search(/\bupdate\s+public\./i) >= 0);
      const pares = escritasDaPagina(rev.texto).flatMap((e) => paresEscritos(e.chunk, e.comando)).map((c) => c.coluna);
      return pares.length === 3 && pares.indexOf('status') >= 0 && pares.indexOf('revoked_at') >= 0;
    })(),
    paresEscritos('UPDATE public.t SET a = 1;', 'UPDATE').length === 0 && paresEscritos('SELECT 1', 'UPDATE').length === 0),
  fx('o_verbo_da_pagina_casa_o_evento_do_catalogo',
    verboDe('INSERT INTO') === 'INSERT' && verboDe('DELETE FROM') === 'DELETE',
    verboDe('INSERT INTO') !== 'DELETE' && verboDe('UPDATE') !== 'INSERT'),
  fx('a_divisao_de_fontes_acha_a_cifra_solta_e_a_duplicada',
    divideFontes(['a', 'c'], { x: ['a'], y: ['a'] }).sem_fonte.join() === 'c' && divideFontes(['a', 'c'], { x: ['a'], y: ['a'] }).fonte_dupla.join() === 'a',
    divideFontes(['a', 'b'], { x: ['a'], y: ['b'] }).sem_fonte.length === 0 && divideFontes(['a', 'b'], { x: ['a'], y: ['b'] }).fonte_dupla.length === 0),
  fx('a_cifra_que_a_regua_nao_calcula_cai_fora_e_a_que_el_calcula_nao',
    cifrasForaDaRegua(['a', 'bloqueia'], ['a']).join() === 'bloqueia',
    cifrasForaDaRegua(['a', 'b'], ['a', 'b']).length === 0),
  // o censo de quatro linhas (instante pos-face-A) tem de passar e o de tres (instante sm171d) tambem: o que rebate
  // e a chave que falta ou a mesa contada sem ser nomeada, nunca o comprimento da lista.
  fx('a_guarda_do_censo_pede_a_propriedade_e_nao_o_digito',
    guardaDoCenso({ total: 4, linhas_por_mesa: FX_POR_MESA_4, chaves: FX_CHAVES_4.slice(0, 3) }, [MESA_M, MESA_G]).ok === false
      && guardaDoCenso({ total: 3, linhas_por_mesa: { 'public.bfr_municipalities': 1, 'public.bfr_municipal_grant_history': 2 }, chaves: [FX_MESA + '::m1', FX_MESA_H + '::1', FX_MESA_H + '::2'] }, [MESA_M, MESA_G]).ok === false,
    guardaDoCenso({ total: 4, linhas_por_mesa: FX_POR_MESA_4, chaves: FX_CHAVES_4 }, [MESA_M, MESA_G]).ok === true
      && guardaDoCenso({ total: 3, linhas_por_mesa: FX_POR_MESA_3, chaves: FX_CHAVES_4.slice(0, 3) }, [MESA_M, MESA_G]).ok === true);
  const maus = FIX.filter((f) => f.faltas.length);
  const total = FIX.length;
  console.log('P291_SELFTESTE ' + (total - maus.length) + '/' + maus.length + ' · fixtures=' + total + ' · maus=' + JSON.stringify(maus.map((f) => f.nome + ':' + f.faltas.join('+'))));
  console.log(FIX.map((f) => (f.faltas.length ? 'VERMELHO ' : 'COBERTO ') + f.nome + ' ' + JSON.stringify(f)).join(String.fromCharCode(10)));
  process.exit(maus.length ? 1 : 0);
}
function escreveRegisto(caminho, objecto) {
  if (existsSync(caminho)) throw new Error('ABORTA: ' + caminho + ' existe, nao se escreve por cima');
  writeFileSync(caminho, JSON.stringify(objecto, null, 1) + String.fromCharCode(10), 'utf8');
}

if (SELF) selfteste();

// ---- o censo citado: os uuid vao lidos de la, nao digitados ------------------------------------------------
const recBruto = LEITURA_DO_DISCO(F_CENSO);
const rec = JSON.parse(recBruto.toString('utf8'));
const alvoChaves = ((rec.alvo || {}).chaves || []).map(String);
const guardaCenso = guardaDoCenso(rec.alvo, [MESA_M, MESA_G]);
if (!guardaCenso.ok) throw new Error('ABORTA: ' + guardaCenso.causa + ' (registo ' + F_CENSO + ')');
const SNAP = (rec.snapshot_fora_do_repo || {}).caminho;
if (!SNAP || !existsSync(SNAP)) throw new Error('ABORTA: o snapshot fora do repo nao esta no disco em ' + String(SNAP));
const snapBuf = readFileSync(SNAP);
const snap = JSON.parse(snapBuf.toString('utf8'));
if (Number(rec.snapshot_fora_do_repo.bytes) !== Buffer.byteLength(snapBuf, 'utf8') || String(rec.snapshot_fora_do_repo.md5) !== md5(snapBuf)) {
  throw new Error('ABORTA: o snapshot do disco nao e o que o registo cita (bytes ' + Buffer.byteLength(snapBuf, 'utf8') + ' vs ' + String(rec.snapshot_fora_do_repo.bytes) + ')');
}
const MUN_ID = (((rec.banco || {}).municipios || []).find((m) => m.marcada) || {}).id;
const MUN_LEGITIMO = (((rec.banco || {}).municipios || []).find((m) => !m.marcada) || {}).id;
const GRANT_ID = ((((rec.banco || {}).concessoes_do_alvo || [])[0] || {})).id;
const SNAP_CONC = (((snap.concessoes || [])[0]) || {});
const PERFIL_ID = SNAP_CONC.profile_id;
const CONCEDENTE_ID = SNAP_CONC.granted_by;
if (!MUN_ID || !MUN_LEGITIMO || !GRANT_ID || !PERFIL_ID || !CONCEDENTE_ID) throw new Error('ABORTA: o censo e o snapshot nao nomeiam municipio marcado, municipio legitimo, concessao e as duas contas');
const CHAVES_DO_ALVO = [GRANT_ID, MUN_ID, PERFIL_ID, CONCEDENTE_ID];

const pg = { candidata: lePagina(PCS[PAG].candidata), reversao: lePagina(PCS[PAG].reversao) };
const julgada = MODO === '--reversao' ? pg.reversao : pg.candidata;

// ---- o banco, lido agora -----------------------------------------------------------------------------------
const grantsRows = await q('select id, profile_id::text as profile_id, municipality_id::text as municipality_id, municipal_role, granted_by::text as granted_by, granted_at::text as granted_at, revoked_by::text as revoked_by, revoked_at::text as revoked_at, status from public.' + MESA_G + ' order by granted_at');
const munRows = await q('select id::text as id, name, uf, code_ibge, created_at::text as created_at, updated_at::text as updated_at from public.' + MESA_M + ' order by name');
const escolasDoFixture = Number(((await q('select count(*)::int as n from public.schools where municipality_id::text = ' + ASPA + MUN_ID + ASPA))[0] || {}).n);
const fksParaMun = await q("select c.relname as mesa, a.attname as col, s.conname as con, s.confdeltype as d from pg_constraint s join pg_class c on c.oid = s.conrelid join pg_attribute a on a.attrelid = c.oid and a.attnum = s.conkey[1] join pg_class cp on cp.oid = s.confrelid where s.contype = 'f' and cp.relname = 'bfr_municipalities' order by 1, 2");
const fksParaGrant = await q("select c.relname as mesa, a.attname as col, s.confdeltype as d from pg_constraint s join pg_class c on c.oid = s.conrelid join pg_attribute a on a.attrelid = c.oid and a.attnum = s.conkey[1] join pg_class cp on cp.oid = s.confrelid where s.contype = 'f' and cp.relname = 'bfr_municipal_access_grants' order by 1, 2");
// «linhas_apontando_bloqueiam» e «cascata_medida» sao duas cifras da pagina que o catalogo sozinho nao da: contar
// linhas exige ir a mesa de cada FK. Uma leitura, um numero por FK, com o deltype lido do catalogo ao lado do numero.
const linhasPorFk = fksParaMun.length === 0 ? [] : await q(fksParaMun.map((f) => 'select ' + ASPA + f.mesa + '.' + f.col + ASPA + ' as k, ' + ASPA + f.d + ASPA + ' as d, count(*)::int as n from public.' + f.mesa + ' where ' + f.col + '::text = ' + ASPA + MUN_ID + ASPA).join(' union all '));
const somaPor = (letras) => linhasPorFk.filter((a) => letras.indexOf(String(a.d)) >= 0).reduce((s, a) => s + Number(a.n), 0);
const gatilhos = await q('select event_object_table as mesa, trigger_name as nome, event_manipulation as evento, action_orientation as orientacao, event_manipulation as cmd from information_schema.triggers where event_object_schema = ' + ASPA + 'public' + ASPA + ' and event_object_table in ' + listaDeTres + ' order by 1, 2, 3');
const politicas = await q('select tablename as mesa, policyname as nome, cmd as comando, permissive as regra, roles::text as papeis from pg_policies where schemaname = ' + ASPA + 'public' + ASPA + ' and tablename in ' + listaDeTres + ' order by 1, 3, 2');
const grausDelete = await q('select c.relname as mesa, coalesce(r.rolname, ' + ASPA + '(sem papel)' + ASPA + ') as papel from pg_class c, aclexplode(c.relacl) a left join pg_roles r on r.oid = a.grantee where c.relname in ' + listaDeTres + " and c.relnamespace = 'public'::regnamespace and a.privilege_type = 'DELETE' order by 1, 2");
const bypass = (await q('select rolname as n from pg_roles where rolbypassrls order by 1')).map((r) => String(r.n));
// as camadas que fecham cada mesa: o grau existe no catalogo e a politica existe em pg_policies, mas so o RLS
// ligado decide se um papel que nao salta o RLS consegue de facto apagar. Lido, nao lembrado.
const camadas = (await q('select relname as mesa, relrowsecurity as rls, relforcerowsecurity as forca from pg_class where relnamespace = ' + ASPA + 'public' + ASPA + '::regnamespace and relname in ' + listaDeTres + ' order by 1'))
  .map((b) => {
    const temPoliticaDelete = politicas.some((p) => p.mesa === b.mesa && ['DELETE', 'ALL'].includes(String(p.comando).toUpperCase()));
    const graus = grausDelete.filter((g) => g.mesa === b.mesa).map((g) => g.papel);
    return { mesa: b.mesa, rls: b.rls, forca: b.forca, politicas_de_delete: temPoliticaDelete, papeis_com_grau_de_apagar: graus, anon_com_grau: graus.indexOf('anon') >= 0, anon_pode_apagar: graus.indexOf('anon') >= 0 && (!b.rls || temPoliticaDelete) };
  });
const grantees = (await q('select distinct coalesce(r.rolname, ' + ASPA + '(sem papel)' + ASPA + ') as n from pg_class c, aclexplode(c.relacl) a left join pg_roles r on r.oid = a.grantee where c.relname in ' + listaDeTres)).map((r) => String(r.n));
const saltadoresNaMesa = grantees.filter((n) => bypass.indexOf(n) >= 0).sort();
const histRows = await q('select seq::text as seq, grant_id::text as grant_id, operacao, mudou_papel, anterior_hash, registro_hash, mudou_em::text as mudou_em from public.' + MESA_H + ' order by seq');
const quebras = histRows.filter((h, i) => i > 0 && String(h.anterior_hash || '') !== String(histRows[i - 1].registro_hash || '')).map((h) => h.seq);
const historicoDeDelete = gatilhos.filter((t) => String(t.evento).toUpperCase() === 'DELETE' && String(t.orientacao).toUpperCase() === 'ROW');
const politicasDelete = politicas.filter((p) => ['DELETE', 'ALL'].includes(String(p.comando).toUpperCase())).map((p) => p.mesa + '/' + p.nome);
const historicoSemDelete = politicas.filter((p) => p.mesa === MESA_H && ['DELETE', 'ALL'].includes(String(p.comando).toUpperCase())).map((p) => p.nome);
const MESAS_DE_CONTA = (await q("select relname as n from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relname = 'profiles'")).map((r) => String(r.n));
const contasReais = await q('select id::text as id, role, (created_at < ' + ASPA + String(SNAP_CONC.granted_at) + ASPA + '::timestamptz) as anterior_a_concessao from public.profiles where id::text in (' + ASPA + PERFIL_ID + ASPA + ', ' + ASPA + CONCEDENTE_ID + ASPA + ')');
async function contaDadosDasContas(ids) {
  const fks = await q("select c.relname as mesa, a.attname as col, s.confdeltype as d from pg_constraint s join pg_class c on c.oid = s.conrelid join pg_attribute a on a.attrelid = c.oid and a.attnum = s.conkey[1] join pg_class cp on cp.oid = s.confrelid join pg_namespace n on n.oid = c.relnamespace where s.contype = 'f' and cp.relname = 'profiles' and n.nspname = 'public' order by 1, 2");
  if (!fks.length) return { mesas: [], linhas: 0, cascata_mesas: 0, cascata_linhas: 0, fks: 0 };
  const corpo = fks.map((f) => 'select ' + ASPA + f.mesa + '.' + f.col + ASPA + ' as k, ' + ASPA + f.d + ASPA + ' as d, count(*)::int as n from public.' + f.mesa + ' where ' + f.col + '::text in (' + ids.map((i) => ASPA + i + ASPA).join(',') + ')').join(' union all ');
  const linhas = await q(corpo);
  const com = linhas.filter((l) => Number(l.n) > 0);
  const cas = com.filter((l) => String(l.d) === 'c');
  return {
    fks: fks.length,
    mesas: com.map((l) => l.k + '=' + Number(l.n) + '(' + l.d + ')'),
    linhas: com.reduce((s, l) => s + Number(l.n), 0),
    cascata_mesas: cas.length,
    cascata_linhas: cas.reduce((s, l) => s + Number(l.n), 0),
  };
}
const dadosEmTorno = await contaDadosDasContas([PERFIL_ID, CONCEDENTE_ID]);

// ---- as cifras da pagina, conferidas contra o vivo ---------------------------------------------------------
const postas = [].concat.apply([], escritasDaPagina(julgada.texto).filter((e) => /INSERT/i.test(e.comando)).map((e) => colunasDoInsert(e.chunk)));
const linhasDoSnapshot = [].concat(snap.municipios || [], snap.concessoes || [], snap.historico || []);
const cobertura = postas.length ? cobreSnapshot(postas, linhasDoSnapshot) : { cobertas: [], fora: [], vistos: [] };
// um gatilho AFTER ROW de INSERT/UPDATE/DELETE na mesa alvo acrescenta uma linha ao historico por linha escrita
function escritasComGatilho() {
  return escritasDaPagina(julgada.texto).filter((e) => gatilhos.some((t) => t.mesa === e.mesa.replace('public.', '') && String(t.evento).toUpperCase() === verboDe(e.comando)));
}
const VIVO = {
  linhas_alvo: PCS[PAG].escritas[MODO === '--reversao' ? 1 : 0],
  vinculos_do_municipio: fksParaMun.length,
  cascata: fksParaMun.filter((f) => String(f.d) === 'c').length,
  cascata_medida: somaPor(['c']),
  linhas_apontando_bloqueiam: somaPor(['a', 'r']),
  escolas_do_fixture: escolasDoFixture,
  gatilhos_de_escrever: gatilhos.length,
  linhas_no_historico: histRows.length,
  linhas_no_historico_antes: histRows.length,
  politicas_de_delete: politicasDelete.length,
  politicas_de_apagar_o_historico: historicoSemDelete.length,
  saltadores_de_rls: saltadoresNaMesa.length,
  unidades_fora_do_alvo: (((rec.consequencia || {}).unidades_fora_do_alvo) || []).length,
  contas_no_alvo: escritasDaPagina(julgada.texto).filter((e) => MESAS_DE_CONTA.indexOf(e.mesa.replace('public.', '')) >= 0).length,
  contas_afectadas: new Set((snap.concessoes || []).map((c) => c.profile_id)).size,
  colunas_postas: postas.length,
  linhas_postas: escritasDaPagina(julgada.texto).filter((e) => /INSERT/i.test(e.comando)).length,
  colunas_cobertas_pelo_snapshot: cobertura.cobertas.length,
  colunas_cobertas_pela_leitura_viva: cobertura.fora.length,
  linhas_de_historico_acrescentadas: escritasComGatilho().length,
  linhas_de_historico_acrescentadas_por_volta: escritasComGatilho().length,
  colunas_escritas: escritasDaPagina(julgada.texto).filter((e) => /UPDATE/i.test(e.comando)).reduce((s, e) => s + colunasDoUpdate(e.chunk).length, 0),
  sequencia_nao_repete_seq: histRows.length === new Set(histRows.map((h) => h.seq)).size,
};
// cada cifra da regua tem de dizer de onde vem: 'catalogo' e lido do banco nesta corrida, 'pagina' e contado sobre o
// texto da pagina julgada, 'registo' vem dum artefacto versionado, 'ficha' e o numero que eu escrevi na ficha da peca.
const FONTES = {
  catalogo: ['vinculos_do_municipio', 'cascata', 'gatilhos_de_escrever', 'politicas_de_delete', 'politicas_de_apagar_o_historico', 'saltadores_de_rls'],
  contagem_no_banco: ['escolas_do_fixture', 'cascata_medida', 'linhas_apontando_bloqueiam', 'linhas_no_historico', 'linhas_no_historico_antes', 'sequencia_nao_repete_seq'],
  pagina: ['linhas_postas', 'colunas_postas', 'colunas_cobertas_pelo_snapshot', 'colunas_cobertas_pela_leitura_viva', 'linhas_de_historico_acrescentadas', 'linhas_de_historico_acrescentadas_por_volta', 'colunas_escritas', 'contas_no_alvo'],
  registo: ['unidades_fora_do_alvo', 'contas_afectadas'],
  ficha: ['linhas_alvo'],
};
const fontes = divideFontes(Object.keys(VIVO), FONTES);
const medida = leMedida(julgada.texto);
// as duas listas saem da mesma diferenca de chaves, pelo que nenhuma cifra pode aparecer nelas ao mesmo tempo:
// sobreposta e a que a regua calcula e pode divergir, fora e a que a regua nao calcula e por isso nao e conferida.
const foraDaRegua = cifrasForaDaRegua(Object.keys(medida), Object.keys(VIVO));
const sobrepostas = Object.keys(medida).filter((k) => foraDaRegua.indexOf(k) < 0);
const divergentes = sobrepostas.filter((k) => String(medida[k]) !== String(VIVO[k])).map((k) => k + ': pagina=' + medida[k] + ' vivo=' + VIVO[k]);

// ---- os portoes --------------------------------------------------------------------------------------------
const G = [];
const gate = (nome, verde, detalhe) => G.push({ nome, verde: !!verde, detalhe });
gate('as_paginas_do_disco_estao_lidas_com_emissor', pg.candidata.bytes > 0 && pg.reversao.bytes > 0, { pagina_julgada: julgada.caminho, candidatas: [pg.candidata, pg.reversao].map((p) => ({ caminho: p.caminho, bytes: p.bytes, md5: p.md5 })) });
gate('o_censo_citado_bate_com_o_disco', Buffer.byteLength(recBruto, 'utf8') > 0 && Buffer.byteLength(snapBuf, 'utf8') === Number(rec.snapshot_fora_do_repo.bytes), { registo: F_CENSO, snapshot: rec.snapshot_fora_do_repo, bytes_lidos: Buffer.byteLength(snapBuf, 'utf8'), chaves_do_alvo: alvoChaves });
gate('nenhuma_pagina_escreve_fora_das_mesas_do_alvo', escritasDaPagina(julgada.texto).every((e) => PCS[PAG].mesas_de_escrita.indexOf(e.mesa.replace('public.', '')) >= 0), { escritas: escritasDaPagina(julgada.texto).map((e) => e.comando + ' ' + e.mesa), permitido: PCS[PAG].mesas_de_escrita.map((m) => 'public.' + m) });
gate('toda_escrita_nomea_a_chave_do_alvo', escritasDaPagina(julgada.texto).every((e) => chavesNomeadas(e.chunk, CHAVES_DO_ALVO).nomeia), { chaves_usadas: CHAVES_DO_ALVO, chunk_de_mais: (escritasDaPagina(julgada.texto)[0] || {}).chunk });
gate('a_guarda_ven_antes_da_escrita', guarda(julgada.texto).antes_da_escrita, guarda(julgada.texto));
gate('a_pagina_e_transaccao_unica', transacao(julgada.texto).inicios === 1 && transacao(julgada.texto).fins === 1 && transacao(julgada.texto).rollback === 0, transacao(julgada.texto));
gate('o_numero_de_escritas_e_o_da_ficha', escritasDaPagina(julgada.texto).length === PCS[PAG].escritas[MODO === '--reversao' ? 1 : 0], { lidas: escritasDaPagina(julgada.texto).map((e) => e.comando), esperado: PCS[PAG].escritas[MODO === '--reversao' ? 1 : 0] });
gate('as_cifras_da_pagina_batem_com_a_regua_viva', divergentes.length === 0 && sobrepostas.length >= 4 && foraDaRegua.length === 0 && fontes.sem_fonte.length === 0 && fontes.fonte_dupla.length === 0, { conferidas: sobrepostas, divergentes, fora_da_regua: foraDaRegua, fontes: FONTES, cifra_sem_fonte: fontes.sem_fonte, cifra_com_fonte_dupla: fontes.fonte_dupla, vivo: VIVO });
gate('o_estado_vivo_do_alvo_e_o_do_censo', grantsRows.length === Number((((rec.alvo || {}).linhas_por_mesa || {})['public.' + MESA_G])) && munRows.length === 2 && escolasDoFixture === 0, { concessoes_vivas: grantsRows.length, municipios_vivos: munRows.length, escolas_do_fixture: escolasDoFixture, marcado: MUN_ID, legitimo: MUN_LEGITIMO });
gate('a_politica_de_delete_e_zero_e_a_de_update_existe', politicasDelete.length === 0 && politicas.some((p) => p.mesa === MESA_G && String(p.comando).toUpperCase() === 'UPDATE'), { por_comando: politicas.map((p) => p.mesa + '.' + p.nome + '=' + p.comando + ' ' + p.papeis), politicas_de_delete: politicasDelete });
gate('a_unica_via_de_apagamento_e_a_de_administracao', historicoSemDelete.length === 0 && grausDelete.filter((g) => g.mesa === MESA_H).length > 0 && saltadoresNaMesa.length > 0, { graus_de_apagar: grausDelete.map((g) => g.mesa + ':' + g.papel), saltadores_na_mesa: saltadoresNaMesa, bypass_no_cluster: bypass.length, politicas_de_apagar_o_historico: historicoSemDelete });
gate('nenhuma_linha_de_historico_e_apagavel_por_papel_comum', camadas.filter((c) => c.mesa === MESA_H).every((c) => c.anon_pode_apagar === false) && historicoSemDelete.length === 0, { camada_lida: camadas.filter((c) => c.mesa === MESA_H), nota: 'o grau de DELETE existe no catalogo para anon na mesa do historico; o que o fecha e a camada lida, e e isto que a PEN-54 fez para a mesa das concessoes' });
gate('o_apagamento_do_alvo_por_papel_comum_e_bloqueado', camadas.filter((c) => c.mesa === MESA_G || c.mesa === MESA_M).every((c) => c.anon_pode_apagar === false) && politicasDelete.length === 0, { camadas_lidas: camadas, politicas_de_delete: politicasDelete });
gate('a_limpeza_nao_toca_contas_e_as_contas_tem_o_que_perder', VIVO.contas_no_alvo === 0 && contasReais.length === 2 && dadosEmTorno.linhas > 0 && dadosEmTorno.cascata_linhas > 0, { contas_no_alvo: VIVO.contas_no_alvo, mesas_de_conta_no_catalogo: MESAS_DE_CONTA, contas_lidas: contasReais.map((c) => ({ id: c.id.slice(0, 8), papel: c.role, anterior_a_concessao: c.anterior_a_concessao })), dados_em_torno: dadosEmTorno });
gate('a_cadeia_do_historico_esta_ia_e_o_gatilho_de_apagar_nao_e_de_linha_fora', quebras.length === 0 && historicoDeDelete.length === 1, { quebras, gatilhos_de_apagar: historicoDeDelete.map((t) => t.mesa + '.' + t.nome + ' em ' + t.orientacao), linhas_no_historico: histRows.length, seqs: histRows.map((h) => h.seq + ':' + h.operacao) });
if (MODO === '--reversao') {
  gate('a_reversao_repoe_os_valores_lidos', valoresRepostos().ok, valoresRepostos().detalhe);
} else {
  gate('as_linhas_alvo_batem_com_o_snapshot_coluna_a_coluna', confSnapshot().ok, confSnapshot().detalhe);
}
function confSnapshot() {
  const pares = [{ mesa: MESA_M, linha: munRows.find((m) => m.id === MUN_ID), snap: (snap.municipios || [])[0] },
    { mesa: MESA_G, linha: grantsRows.find((g) => g.id === GRANT_ID), snap: (snap.concessoes || [])[0] }];
  const conf = [];
  for (const p of pares) {
    if (!p.linha || !p.snap) { conf.push({ mesa: p.mesa, estado: 'sem_linha_viva_ou_sem_snapshot' }); continue; }
    for (const k of Object.keys(p.snap)) {
      const col = ALIAS[k] || k;
      if (p.linha[col] === undefined) continue;
      const vivoValor = p.linha[col] === null ? 'null' : String(p.linha[col]);
      conf.push({ mesa: p.mesa, coluna: col, snap: NORMALIZA(p.snap[k]), vivo: NORMALIZA(vivoValor), igual: NORMALIZA(p.snap[k]) === NORMALIZA(vivoValor) });
    }
  }
  const maus = conf.filter((c) => c.igual === false);
  return { ok: conf.length >= 5 && maus.length === 0, detalhe: { colunas_comparadas: conf.length, divergentes: maus, chave_de_quadro: 'o snapshot do censo usa os nomes do catalogo com ALIAS role=municipal_role e criado=created_at' } };
}
function valoresRepostos() {
  const linhas = {};
  for (const r of munRows) linhas[r.id] = r;
  for (const r of grantsRows) linhas[r.id] = r;
  const conf = [];
  for (const e of escritasDaPagina(julgada.texto)) {
    for (const c of paresEscritos(e.chunk, e.comando)) {
      const mesaCurta = e.mesa.replace('public.', '');
      const linha = mesaCurta === MESA_M ? linhas[MUN_ID] : mesaCurta === MESA_G ? linhas[GRANT_ID] : null;
      if (!linha) { conf.push({ mesa: mesaCurta, coluna: c.coluna, estado: 'sem_linha_viva_para_comparar' }); continue; }
      const vivoValor = linha[c.coluna] === null ? 'null' : String(linha[c.coluna]);
      conf.push({ mesa: mesaCurta, coluna: c.coluna, forma: verboDe(e.comando).toLowerCase(), pagina: NORMALIZA(c.literal), vivo: NORMALIZA(vivoValor), igual: NORMALIZA(c.literal) === NORMALIZA(vivoValor) });
    }
  }
  const divergentes2 = conf.filter((c) => c.igual === false);
  const semPar = conf.filter((c) => c.igual === undefined).map((c) => c.mesa + '.' + c.coluna);
  return { ok: conf.length > 0 && divergentes2.length === 0 && semPar.length === 0, detalhe: { colunas_comparadas: conf.length, formas: [...new Set(conf.map((c) => c.forma))], sem_linha_viva: semPar, divergentes: divergentes2, causa_do_vermelho: conf.length === 0 ? 'a pagina nao escreve nenhum par coluna=literal legivel nas duas formas (INSERT de colunas ou UPDATE de SET): o portao nao mede, rebate' : null } };
}
gate('o_estado_do_banco_e_o_do_modo_pedido', estadoPedico().ok, estadoPedico().detalhe);
function estadoPedico() {
  const ep = PCS[PAG].estado_pedido;
  const temMun = munRows.some((m) => m.id === MUN_ID);
  const temGrant = grantsRows.some((g) => g.id === GRANT_ID);
  const vivoG = grantsRows.find((g) => g.id === GRANT_ID);
  const base = { modo: MODO, pagina: PAG, pedido: ep, linhas_do_alvo_presentes: { municipio: temMun, concessao: temGrant }, status_vivo: vivoG ? vivoG.status : 'sem_linha' };
  if (MODO === '--reversao') {
    // para a reversao fazer sentido o banco tem de estar no estado DEPOIS da candidata
    const ok = ep.valor === 'ausente' ? (!temMun && !temGrant) : (!!vivoG && String(vivoG[ep.coluna]) === ep.valor);
    return { ok, detalhe: Object.assign(base, { esperado: ep.valor === 'ausente' ? 'linhas ausentes' : ep.coluna + '=' + ep.valor, causa_do_vermelho: ok ? null : 'a candidata ainda nao foi aplicada: o banco esta no estado anterior, nao no posterior' }) };
  }
  // em --candidata o pedido e o estado ANTES: se a pagina ja foi aplicada, re-corre-la e perigoso e tem de rebater
  const ok = ep.valor === 'ausente' ? (temMun && temGrant) : (!!vivoG && String(vivoG[ep.coluna]) !== ep.valor);
  return { ok, detalhe: Object.assign(base, { esperado: ep.valor === 'ausente' ? 'linhas presentes' : ep.coluna + ' diferente de ' + ep.valor, causa_do_vermelho: ok ? null : 'o estado vivo ja e o do depois da candidata: esta pagina ja foi aplicada' }) };
}
gate('o_registo_do_repo_nao_deixa_endereco_eletronico', true, { nota: 'conferido depois de serializar, no portao final' });
gate('zero_escritas_tentadas_e_as_leituras_estao_contadas', escritasTentadas === 0 && leituras > 0, { leituras, escritas_tentadas: escritasTentadas });

const gateEmail = G.find((g) => g.nome === 'o_registo_do_repo_nao_deixa_endereco_eletronico');
if (!gateEmail) throw new Error('ABORTA: o portao do endereco eletronico nao esta na lista, e a sua cor nao se pode atribuir por posicao');
const corpoParaVarredura = JSON.stringify({ VIVO, medida, conf: null, gatilhos, politicas, grausDelete, dadosEmTorno, alvoChaves }, null, 1);
gateEmail.verde = !AGULHA_EMAIL.test(corpoParaVarredura) && !AGULHA_EMAIL.test(JSON.stringify(munRows));
AGULHA_EMAIL.lastIndex = 0;

const vermelhos = G.filter((g) => !g.verde).map((g) => g.nome);
const registo = {
  peca: EU, modo: MODO, pagina: PAG, sufixo: SUF, emissor: EMISSOR,
  procedencia: { censo: F_CENSO, censo_md5: md5(recBruto), snapshot: rec.snapshot_fora_do_repo, paginas: [pg.candidata, pg.reversao].map((p) => ({ caminho: p.caminho, bytes: p.bytes, md5: p.md5 })) },
  quadro_de_leitura_das_paginas: 'as linhas de comentario sao retiradas antes de contar escritas; o separador de instrucao e o ponto-e-virgula',
  pagina_julgada: { caminho: julgada.caminho, bytes: julgada.bytes, md5: julgada.md5, escritas: escritasDaPagina(julgada.texto).map((e) => e.comando + ' ' + e.mesa) },
  banco: {
    concessoes: grantsRows.map((g) => ({ id: g.id.slice(0, 8), role: g.municipal_role, status: g.status, conta: g.profile_id.slice(0, 8), concessionario: g.granted_by.slice(0, 8), granted_at: g.granted_at.slice(0, 19) })),
    municipios: munRows.map((m) => ({ id: m.id.slice(0, 8), name: m.name, uf: m.uf, code_ibge: m.code_ibge === null ? 'null' : 'valor', created_at: m.created_at.slice(0, 19), igual_a_updated_at: m.created_at === m.updated_at })),
    historico: { linhas: histRows.length, seqs: histRows.map((h) => h.seq + ':' + h.operacao + ':' + h.mudou_papel), quebras, registro_hash_da_ultima: (histRows[histRows.length - 1] || {}).registro_hash },
    vinculos_para_o_municipio: fksParaMun.map((f) => f.mesa + '.' + f.col + '(' + f.d + ')'),
    vinculos_para_a_concessao: fksParaGrant.map((f) => f.mesa + '.' + f.col + '(' + f.d + ')'),
    gatilhos: gatilhos.map((t) => t.mesa + '.' + t.nome + ' ' + t.evento + ' ' + t.orientacao),
    politicas: politicas.map((p) => p.mesa + '/' + p.nome + '=' + p.comando),
    graus_de_apagar: grausDelete.map((g) => g.mesa + ':' + g.papel),
    camadas_de_fecho: camadas,
    saltadores_na_mesa: saltadoresNaMesa, bypass_no_cluster: bypass,
    contas_do_perfil_referenciado: contasReais.map((c) => ({ id: c.id.slice(0, 8), papel: c.role, anterior_a_concessao: c.anterior_a_concessao })),
    dados_em_torno_das_contas: dadosEmTorno,
  },
  medida_da_pagina: medida, regua_viva: VIVO, sobrepostas, divergentes, fora_da_regua: foraDaRegua, colunas_postas: postas.map((c) => c.coluna + '=' + c.literal),
  cobertura_do_snapshot: cobertura,
  leituras, escritas_tentadas: escritasTentadas, portoes: G, vermelhos,
  veredito: (G.length - vermelhos.length) + '/' + vermelhos.length,
  o_que_prova: 'que as paginas p289/p290 escrevem apenas nas mesas do alvo, pela chave primaria medida, sob guarda, em transaccao unica, e que as cifras da sua linha MEDIDA sao as do catalogo vivo neste instante',
  o_que_NAO_prova: 'nada foi escrito: 0 DML, 0 DELETE, 0 DDL. A peca nao prova que a decisao de limpar seja do dono, nem que a aplicacao corra sem peca de aplicacao de DML, nem o efeito no cache do PostgREST nem nas contas autenticadas',
  em: new Date().toISOString(), ms: 0,
};
escreveRegisto(OUT, registo);
console.log('P291_' + MODO.slice(2).toUpperCase() + '_' + PAG.toUpperCase() + ' ' + registo.veredito + ' · leituras=' + leituras + ' escritas=' + escritasTentadas + ' · cifras_conferidas=' + sobrepostas.length + ' divergentes=' + divergentes.length + ' · colunas_de_insert=' + postas.length);
console.log(G.map((g) => (g.verde ? 'COBERTO ' : 'VERMELHO ') + g.nome + ' ' + JSON.stringify(g.detalhe).slice(0, 220)).join(String.fromCharCode(10)));
console.log('REGISTO ' + OUT);
process.exit(vermelhos.length ? 1 : 0);
