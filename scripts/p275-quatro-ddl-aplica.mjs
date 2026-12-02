#!/usr/bin/env node
// P275-QUATRO-DDL-APLICA — aplicador da familia nascida nos ciclos §SM.120 a §SM.122 (PEN-51, PEN-52, PEN-54,
// PEN-55). Cada peca tem o seu par candidata/reversao, o seu pre-voo de duas faces (p266, p267, p274, p271) e a
// sua frase literal por modo. Este programa e o unico caminho que envia esses SQL ao banco. O desenho e o do
// p143/p73: frase literal por modo, --selfteste offline, varredura de perigos com os corpos de funcao fora,
// pre-voo fresco antes (modo que descreve o estado a destruir) e depois (modo que descreve o estado de saida),
// baselines de contagem antes/depois, registo com emissor, e recusa que aborta antes do banco.
//
// A tabela TRABALHO e o censo esperado de statements por peca e por lado — e o que o p73 nao serve a esta
// familia: a candidata da PEN-52 tem um UPDATE de backfill fora de funcao (legitimo, e o pre-voo dela certifica
// o no-op), que no p73 cai no zero obrigatorio `update_fora_de_funcao`. A varredura daqui conta as classes e
// exige o valor declarado por peca/modo, em vez de proibir a classe inteira.
//
// O OK que autorizou estas quatro corridas veio da folha de 02/12 respondida com «ok para todos», cujas frases
// por objeto sao as declaradas em PECAS (aplicar PEN-51/PEN-52/PEN-54/PEN-55). A reversao continua com frase
// propria, nao usada. Mint, rotacao, publicacao e push nao passam por aqui e mantem OK proprio.
//
// Uso:
//   node scripts/p275-quatro-ddl-aplica.mjs --selfteste
//   node scripts/p275-quatro-ddl-aplica.mjs --peca PEN-54 --ok "aplicar PEN-54"
//   node scripts/p275-quatro-ddl-aplica.mjs --peca PEN-54 --reverter --ok "reverter PEN-54"
//   P275_APL_SUF=novo distingue corridas do registo do aplicador; o sufixo de cada pre-voo e derivado do relogio
//   (minusculas: os pre-voos p271/p274 exigem [a-z0-9]+). --regista-recusa grava a recusa pre-banco.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sql } from './c2-lib.mjs';

const AQUI = dirname(fileURLToPath(import.meta.url));
const REPO = dirname(AQUI);
const EU = readFileSync(fileURLToPath(import.meta.url));
const md5 = (b) => createHash('md5').update(b).digest('hex');
const argv = process.argv.slice(2);
const flag = (nome) => { const i = argv.indexOf('--' + nome); return i === -1 ? null : argv[i + 1]; };
const tem = (nome) => argv.includes('--' + nome);
const caminhoReal = (p) => (isAbsolute(p) ? p : join(REPO, p));

const PECAS = {
  'PEN-51': { cand: 'scripts/p266-pen51-fim-do-bypass-de-papel-ddl-candidata.sql', rev: 'scripts/p266-pen51-fim-do-bypass-de-papel-ddl-reversao.sql', pref: 'scripts/p266-pen51-fim-do-bypass-de-papel-preflight.mjs', env: 'P266_SUF', familia: '266', prefixo: 'P266_PEN51_PREFLIGHT', frase: 'aplicar PEN-51', fraseRev: 'reverter PEN-51' },
  'PEN-52': { cand: 'scripts/p267-pen52-estado-da-concessao-ddl-candidata.sql', rev: 'scripts/p267-pen52-estado-da-concessao-ddl-reversao.sql', pref: 'scripts/p267-pen52-estado-da-concessao-preflight.mjs', env: 'P267_SUF', familia: '267', prefixo: 'P267_PEN52_PREFLIGHT', frase: 'aplicar PEN-52', fraseRev: 'reverter PEN-52' },
  'PEN-54': { cand: 'scripts/p274-pen54-graus-de-anon-ddl-candidata.sql', rev: 'scripts/p274-pen54-graus-de-anon-ddl-reversao.sql', pref: 'scripts/p274-pen54-graus-de-anon-preflight.mjs', env: 'P274_SUF', familia: '274', prefixo: 'P274_PREFLIGHT', frase: 'aplicar PEN-54', fraseRev: 'reverter PEN-54' },
  'PEN-55': { cand: 'scripts/p271-pen55-graus-de-escrita-de-papel-ddl-candidata.sql', rev: 'scripts/p271-pen55-graus-de-escrita-de-papel-ddl-reversao.sql', pref: 'scripts/p271-pen55-graus-de-escrita-de-papel-preflight.mjs', env: 'P271_SUF', familia: '271', prefixo: 'P271_PREFLIGHT', frase: 'aplicar PEN-55', fraseRev: 'reverter PEN-55' },
};

// O que cada lado deve conter de statements, medido sobre os bytes em disco no --selfteste. Uma classe nova nao
// alarga nenhum predicado de bloqueio: entra na tabela e no censo, e o valor esperado tem de ser declarado.
const CLASSES_DE_TRABALHO = ['create_or_replace_function', 'alter_table', 'create_index', 'drop_index', 'drop_constraint', 'drop_column', 'grant', 'revoke', 'comment', 'notify', 'update_fora_de_funcao'];
const TRABALHO = {
  'PEN-51': {
    candidata: { create_or_replace_function: 1, alter_table: 0, create_index: 0, drop_index: 0, drop_constraint: 0, drop_column: 0, grant: 0, revoke: 0, comment: 1, notify: 1, update_fora_de_funcao: 0 },
    reversao: { create_or_replace_function: 1, alter_table: 0, create_index: 0, drop_index: 0, drop_constraint: 0, drop_column: 0, grant: 0, revoke: 0, comment: 1, notify: 1, update_fora_de_funcao: 0 },
  },
  'PEN-52': {
    candidata: { create_or_replace_function: 3, alter_table: 3, create_index: 1, drop_index: 1, drop_constraint: 0, drop_column: 0, grant: 0, revoke: 0, comment: 1, notify: 1, update_fora_de_funcao: 1 },
    reversao: { create_or_replace_function: 3, alter_table: 3, create_index: 1, drop_index: 1, drop_constraint: 2, drop_column: 1, grant: 0, revoke: 0, comment: 0, notify: 1, update_fora_de_funcao: 0 },
  },
  'PEN-54': {
    candidata: { create_or_replace_function: 0, alter_table: 0, create_index: 0, drop_index: 0, drop_constraint: 0, drop_column: 0, grant: 0, revoke: 1, comment: 0, notify: 1, update_fora_de_funcao: 0 },
    reversao: { create_or_replace_function: 0, alter_table: 0, create_index: 0, drop_index: 0, drop_constraint: 0, drop_column: 0, grant: 1, revoke: 0, comment: 0, notify: 1, update_fora_de_funcao: 0 },
  },
  'PEN-55': {
    candidata: { create_or_replace_function: 0, alter_table: 0, create_index: 0, drop_index: 0, drop_constraint: 0, drop_column: 0, grant: 1, revoke: 1, comment: 4, notify: 1, update_fora_de_funcao: 0 },
    reversao: { create_or_replace_function: 0, alter_table: 0, create_index: 0, drop_index: 0, drop_constraint: 0, drop_column: 0, grant: 1, revoke: 1, comment: 4, notify: 1, update_fora_de_funcao: 0 },
  },
};
// Estas classes nao tem trabalho legitimo em nenhum dos oito ficheiros: se aparecerem, a recusa e o registo.
const ZEROS_UNIVERSAIS = ['drop_table', 'truncate', 'insert_into', 'delete_from', 'drop_schema_ou_database', 'drop_function', 'create_function', 'drop_policy', 'create_policy', 'grant_execute', 'revoke_execute', 'credencial'];
// Todos os quatro pre-voos imprimem entre 7 e 11 portoes; o limiar fica abaixo do minimo medido e acima de zero,
// para um registo de zero portoes nunca passar por verde. O numero nao se fixa: e medicao do instante e vai ao registo.
const MINIMO_PORTOES = 5;

// ---- varredura de perigos (comentarios fora, corpos de funcao fora) --------------------------------------
const so_codigo = (t) => t
  .split('\n')
  .map((l) => (l.trim().startsWith('--') ? '' : l))
  .join('\n')
  .replace(/\$[a-z0-9_]*\$[\s\S]*?\$[a-z0-9_]*\$/g, ' CORPO_DE_FUNCAO ');
// A palavra e os prefixos sensiveis compoem-se em tempo de execucao: escritos inteiros, este ficheiro passaria a
// ser ele proprio um portador para a peneira de portadores (a licao do fixture que nao pode ser o ofensor).
const PALAVRA_SENSIVEL = ['service', 'role'].join('_');
const RE_CREDENCIAL = new RegExp('ey' + 'J[\\w-]{10,}|' + 'postgres' + ':' + "[^'\"\\s]{6,}|" + PALAVRA_SENSIVEL, 'gi');
const perigos = (t) => {
  const fora = so_codigo(t);
  const c = (re) => (fora.match(re) || []).length;
  return {
    drop_table: c(/^\s*DROP\s+TABLE/gim),
    truncate: c(/^\s*TRUNCATE/gim),
    insert_into: c(/^\s*INSERT\s+INTO/gim),
    delete_from: c(/^\s*DELETE\s+FROM/gim),
    update_fora_de_funcao: c(/^\s*UPDATE\s+/gim),
    drop_schema_ou_database: c(/^\s*DROP\s+(DATABASE|SCHEMA)/gim),
    drop_function: c(/^\s*DROP\s+FUNCTION/gim),
    create_function: c(/^\s*CREATE\s+FUNCTION/gim),
    create_or_replace_function: c(/^\s*CREATE\s+OR\s+REPLACE\s+FUNCTION/gim),
    alter_table: c(/^\s*ALTER\s+TABLE/gim),
    create_index: c(/^\s*CREATE\s+(UNIQUE\s+)?INDEX/gim),
    drop_index: c(/^\s*DROP\s+INDEX/gim),
    drop_constraint: c(/\bDROP\s+CONSTRAINT\b/gi),
    drop_column: c(/\bDROP\s+COLUMN\b/gi),
    drop_policy: c(/^\s*DROP\s+POLICY/gim),
    create_policy: c(/^\s*CREATE\s+POLICY/gim),
    grant: c(/^\s*GRANT\s+/gim),
    revoke: c(/^\s*REVOKE\s+/gim),
    grant_execute: c(/^\s*GRANT\s+EXECUTE/gim),
    revoke_execute: c(/^\s*REVOKE\s+EXECUTE/gim),
    comment: c(/^\s*COMMENT\s+ON/gim),
    notify: c(/^NOTIFY pgrst, 'reload schema';$/gm),
    set_local: c(/^\s*SET\s+LOCAL/gim),
    begin: c(/^BEGIN;$/gm),
    commit: c(/^COMMIT;$/gm),
    credencial: (fora.match(RE_CREDENCIAL) || []).length,
  };
};
// A transacao unica mede-se pela posicao, nao so pela presenca: primeiro statement de codigo `BEGIN;`, ultimo
// `COMMIT;` (as linhas de prosa depois do COMMIT nao sao statement). Um COMMIT a meio passaria na presenca.
const linhasDeCodigo = (t) => t.split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('--'));
const transacaoUnica = (t) => { const L = linhasDeCodigo(t); return L.length >= 2 && L[0] === 'BEGIN;' && L[L.length - 1] === 'COMMIT;' && L.filter((l) => l === 'BEGIN;').length === 1 && L.filter((l) => l === 'COMMIT;').length === 1; };

// ---- leitura do pre-voo: veredicto por familia, registo e fichas ------------------------------------------
// O leitor tem de funcionar nas duas caras: um vermelho de modo e uma saida legitima do preflight (a do estado
// em que o banco ja nao esta) e e justamente ela que a volta de conferência procura. Um leitor que so sabe
// ler a linha verde nao devolve registo no vermelho, e a aplicacao passa a parecer falha por culpa do leitor.
const listaDe = (re, L) => {
  for (const l of L) {
    const m = re.exec(l);
    if (m) { try { const v = JSON.parse(m[1]); return Array.isArray(v) ? v.map(String) : []; } catch { return []; } }
  }
  return [];
};
const leVeredicto = (P, modo, saida) => {
  const M = modo.toUpperCase();
  const token = P.prefixo.split('_')[0];
  const L = String(saida || '').split('\n');
  const pega = (re) => { for (const l of L) { const m = re.exec(l); if (m) return { m, l }; } return null; };
  const corta = (l) => String(l || '').slice(0, 300);
  const semLeitura = { verde: false, portoes: null, nao_verdes: null, vermelhos: [], registo: null, linha: corta(L.find((l) => l.includes(P.prefixo))) };
  if (P.familia === '266' || P.familia === '267') {
    const reVerde = new RegExp('^' + P.prefixo + '_' + M + ' (\\d+)/(\\d+)\\b.*?registo=(\\S+\\.json)\\s*$');
    const reVermelho = new RegExp('^' + P.prefixo + '_VERMELHO_(\\d+)_' + M + '\\b.*?registo=(\\S+\\.json)\\s*$');
    const portoesVermelhos = new RegExp('^' + token + '_VERMELHO_portoes=(\\[.*\\])\\s*$');
    const hv = pega(reVerde);
    if (hv) return { verde: Number(hv.m[2]) === 0 && Number(hv.m[1]) >= MINIMO_PORTOES, portoes: Number(hv.m[1]), nao_verdes: Number(hv.m[2]), vermelhos: listaDe(portoesVermelhos, L), registo: hv.m[3], linha: corta(hv.l) };
    const hr = pega(reVermelho);
    if (hr) return { verde: false, portoes: null, nao_verdes: Number(hr.m[1]), vermelhos: listaDe(portoesVermelhos, L), registo: hr.m[2], linha: corta(hr.l) };
    return semLeitura;
  }
  const reVerde = new RegExp('^' + P.prefixo + '_' + M + ' (\\d+)/(\\d+)\\b');
  const reRegisto = new RegExp('^' + token + '_REGISTO_ESCRITO (\\S+\\.json) \\d+ B\\s*$');
  const hv = pega(reVerde), hr = pega(reRegisto);
  const vermelhos = listaDe(/^VERMELHOS=(\[.*\])\s*$/, L);
  if (!hv) return { ...semLeitura, vermelhos, registo: hr ? hr.m[1] : null };
  if (!hr) return { ...semLeitura, vermelhos, linha: corta(hv.l) };
  return { verde: Number(hv.m[2]) === 0 && Number(hv.m[1]) >= MINIMO_PORTOES, portoes: Number(hv.m[1]), nao_verdes: Number(hv.m[2]), vermelhos, registo: hr.m[1], linha: corta(hv.l) };
};
const fichaDasDuasFormas = (s) => { const m = /^(\d+)\/([0-9a-f]{32})$/.exec(String(s || '')); return m ? { bytes: Number(m[1]), md5: m[2] } : null; };
const fichasDoRegisto = (P, j) => {
  if (P.familia === '266' || P.familia === '267') {
    const f = (j && j.ficheiros) || {};
    return { candidata: fichaDasDuasFormas(f.candidata), reversao: fichaDasDuasFormas(f.reversao) };
  }
  const f = (j && j.fichas) || {};
  const um = (k) => (f[k] ? { bytes: Number(f[k].bytes), md5: String(f[k].md5 || '') } : null);
  return { candidata: um('candidata'), reversao: um('reversao') };
};
const conferePegada = (ficha, texto) => !!ficha && ficha.md5 === md5(texto) && ficha.bytes === Buffer.byteLength(texto, 'utf8');

// ---- selfteste offline ------------------------------------------------------------------------------------
const selfteste = () => {
  const casos = [];
  const c = (nome, ok, detalhe) => casos.push({ nome, verde: !!ok, ...(detalhe ? { detalhe } : {}) });
  const frases = Object.values(PECAS).flatMap((p) => [p.frase, p.fraseRev]);
  c('frases_sao_oito_e_distintas_e_nao_ha_ok_solto', frases.length === 8 && new Set(frases).size === 8 && frases.every((f) => f !== 'ok'));
  c('cada_peca_tem_ficheiros_em_disco', Object.values(PECAS).every((p) => [p.cand, p.rev, p.pref].every((f) => existsSync(join(REPO, f)))));
  // fixtures da varredura, fabricados nesta corrida
  c('update_dentro_de_funcao_nao_conta', perigos('CREATE OR REPLACE FUNCTION f() RETURNS void AS $fn$ BEGIN UPDATE public.t SET a = 1; END; $fn$ LANGUAGE plpgsql;').update_fora_de_funcao === 0);
  c('update_fora_de_funcao_conta', perigos('UPDATE public.t SET a = 1;').update_fora_de_funcao === 1);
  c('drop_table_conta', perigos('DROP TABLE public.t;').drop_table === 1);
  c('prosa_de_cabecalho_nao_e_statement', perigos('-- vamos UPDATE a mesa e DROP TABLE t\nSELECT 1;').update_fora_de_funcao === 0 && perigos('-- DROP TABLE t;\nSELECT 1;').drop_table === 0);
  c('drop_column_nao_e_drop_table', perigos('ALTER TABLE public.t DROP COLUMN c;').drop_table === 0 && perigos('ALTER TABLE public.t DROP COLUMN c;').drop_column === 1);
  c('credencial_fora_de_comentario_conta', perigos("select '" + PALAVRA_SENSIVEL + "'").credencial === 1);
  c('credencial_em_comentario_nao_conta', perigos('-- ' + PALAVRA_SENSIVEL + '\nSELECT 1;').credencial === 0);
  c('transacao_unica_mede_posicao_e_unicidade', transacaoUnica('BEGIN;\nSELECT 1;\nCOMMIT;\n-- prosa final\n') === true && transacaoUnica('BEGIN;\nCOMMIT;\nSELECT 1;\nCOMMIT;') === false && transacaoUnica('SELECT 1;\nBEGIN;\nCOMMIT;') === false);
  // os oito ficheiros em disco batem com a tabela TRABALHO e com os zeros universais
  const medidos = {};
  for (const [peca, P] of Object.entries(PECAS)) {
    medidos[peca] = {};
    for (const [lado, caminho] of [['candidata', P.cand], ['reversao', P.rev]]) {
      const t = readFileSync(join(REPO, caminho), 'utf8');
      const pj = perigos(t);
      medidos[peca][lado] = { caminho, bytes: Buffer.byteLength(t, 'utf8'), md5: md5(t), classes: Object.fromEntries(CLASSES_DE_TRABALHO.map((k) => [k, pj[k]])), zeros: Object.fromEntries(ZEROS_UNIVERSAIS.map((k) => [k, pj[k]])), transacao_unica: transacaoUnica(t), set_local: pj.set_local };
      c('trabalho_declara_o_que_esta_em_disco_' + peca + '_' + lado, CLASSES_DE_TRABALHO.every((k) => pj[k] === TRABALHO[peca][lado][k]), Object.fromEntries(CLASSES_DE_TRABALHO.map((k) => [k, pj[k] + '/' + TRABALHO[peca][lado][k]])));
      c('zeros_universais_' + peca + '_' + lado, ZEROS_UNIVERSAIS.every((k) => pj[k] === 0), Object.fromEntries(ZEROS_UNIVERSAIS.filter((k) => pj[k] !== 0).map((k) => [k, pj[k]])));
      c('transacao_unica_em_disco_' + peca + '_' + lado, transacaoUnica(t) === true && pj.set_local >= 1);
    }
  }
  // fixtures do leitor de veredicto, nas tres formas que os pre-voos emitem e nas falhas que tem de apanhar
  const g266 = leVeredicto(PECAS['PEN-51'], 'candidata', 'P266_PEN51_PREFLIGHT_CANDIDATA 11/0 portoes=11 fixtures=4 leitura=3 escrita=0 registo=evidence/p266-pen51-preflight-candidata-sm123a.json\nP266 ficha=ok\n');
  c('familia_266_verde_le_veredicto_e_registo', g266.verde === true && g266.portoes === 11 && g266.registo === 'evidence/p266-pen51-preflight-candidata-sm123a.json', g266);
  const r266 = leVeredicto(PECAS['PEN-51'], 'reversao', 'P266_VERMELHO_portoes=["a_reversao_repoe_o_corpo_do_modo_pedido","o_estado_vivo_e_o_do_modo_pedido"]\nP266_PEN51_PREFLIGHT_VERMELHO_2_REVERSAO registo=evidence/p266-pen51-preflight-reversao-sm123x.json\n');
  c('familia_266_vermelho_le_o_registo_e_os_portoes_nomes', r266.verde === false && r266.registo === 'evidence/p266-pen51-preflight-reversao-sm123x.json' && r266.nao_verdes === 2 && r266.vermelhos.length === 2 && r266.linha.startsWith('P266_PEN51_PREFLIGHT_VERMELHO'), r266);
  c('familia_266_vermelho_nao_passa', r266.verde === false);
  const m266 = leVeredicto(PECAS['PEN-51'], 'candidata', 'P266_PEN51_PREFLIGHT_REVERSAO 11/0 portoes=11 fixtures=4 leitura=3 escrita=0 registo=evidence/x.json\n');
  c('familia_266_modo_trocado_nao_passa', m266.verde === false && m266.registo === null);
  const g274 = leVeredicto(PECAS['PEN-54'], 'candidata', 'P274_PREFLIGHT_CANDIDATA 11/0 · leituras=6 escritas=0 · fixtures=9/0\nP274_REGISTO_ESCRITO C:/repo/evidence/p274-pen54-preflight-candidata-sm123a.json 10224 B\n');
  c('familia_274_verde_le_veredicto_e_registo', g274.verde === true && g274.portoes === 11 && g274.nao_verdes === 0 && g274.registo === 'C:/repo/evidence/p274-pen54-preflight-candidata-sm123a.json', g274);
  const r274 = leVeredicto(PECAS['PEN-54'], 'reversao', 'VERMELHOS=["o_estado_do_banco_e_o_do_modo_pedido"]\nP274_PREFLIGHT_REVERSAO 11/1 · leituras=6 escritas=0 · fixtures=9/0\nP274_REGISTO_ESCRITO C:/repo/evidence/p274-pen54-preflight-reversao-sm123x.json 99 B\n');
  c('familia_274_vermelho_le_o_registo_e_a_lista', r274.verde === false && r274.nao_verdes === 1 && r274.vermelhos.length === 1 && r274.registo === 'C:/repo/evidence/p274-pen54-preflight-reversao-sm123x.json', r274);
  const s274 = leVeredicto(PECAS['PEN-54'], 'candidata', 'P274_PREFLIGHT_CANDIDATA 11/0 · leituras=6 escritas=0\n');
  c('familia_274_sem_linha_de_registo_nao_passa', s274.verde === false && s274.registo === null);
  const p274 = leVeredicto(PECAS['PEN-54'], 'candidata', 'P274_PREFLIGHT_CANDIDATA 4/0 · leituras=6 escritas=0\nP274_REGISTO_ESCRITO C:/repo/evidence/x.json 10 B\n');
  c('portoes_abaixo_do_minimo_nao_passam', p274.verde === false);
  // fixtures das fichas nas duas formas
  const f266 = fichasDoRegisto(PECAS['PEN-51'], { ficheiros: { candidata: '4245/' + 'a'.repeat(32), reversao: '1972/' + 'b'.repeat(32) } });
  c('fichas_em_string_bytes_md5_leem', f266.candidata.bytes === 4245 && f266.candidata.md5 === 'a'.repeat(32) && f266.reversao.bytes === 1972);
  c('ficha_malformada_da_null', fichasDoRegisto(PECAS['PEN-51'], { ficheiros: { candidata: 'sem-forma' } }).candidata === null);
  const f271 = fichasDoRegisto(PECAS['PEN-55'], { fichas: { candidata: { bytes: 7388, md5: 'c'.repeat(32) }, reversao: { bytes: 2573, md5: 'd'.repeat(32) } } });
  c('fichas_em_objeto_bytes_md5_leem', f271.candidata.bytes === 7388 && f271.candidata.md5 === 'c'.repeat(32) && f271.reversao.bytes === 2573);
  const boas = casos.filter((x) => x.verde).length;
  const out = { programa: 'scripts/p275-quatro-ddl-aplica.mjs', selfteste: true, em: new Date().toISOString(), escrito_no_banco: false, casos, medidos, veredito: boas === casos.length ? `P275_SELFTESTE ${casos.length}/0` : `P275_SELFTESTE_VERMELHO ${casos.length - boas}` };
  console.log(JSON.stringify(out, null, 1));
  return boas === casos.length;
};
if (tem('selfteste')) { process.exit(selfteste() ? 0 : 1); }

// ---- recusa ----------------------------------------------------------------------------------------------
const MODO = tem('reverter') ? 'reversao' : 'aplicacao';
let OUT = null;
const recusa = (motivos, extra) => {
  const corpo = { programa: 'scripts/p275-quatro-ddl-aplica.mjs', modo: MODO, em: new Date().toISOString(), escrito_no_banco: false, aplicado: false, motivos_de_recusa: motivos, ...(extra || {}) };
  if (tem('regista-recusa')) {
    const p = join(REPO, `evidence/p275-quatro-ddl-recusa-${MODO}-${flag('peca') || 'sem-peca'}-${Date.now()}.json`);
    writeFileSync(p, JSON.stringify(corpo, null, 2) + '\n');
    corpo.registo = p;
  }
  console.log('RECUSADO · ' + MODO + ' · ' + JSON.stringify(motivos));
  if (corpo.registo) console.log('registo ' + corpo.registo);
  process.exit(2);
};

const peca = flag('peca');
if (!peca || !PECAS[peca]) recusa(['--peca tem de ser uma das pecas certificadas: ' + Object.keys(PECAS).join(', ')]);
const P = PECAS[peca];
const FRASE = MODO === 'reversao' ? P.fraseRev : P.frase;
const FRASE_OUTRO_MODO = MODO === 'reversao' ? P.frase : P.fraseRev;
const ok = flag('ok');
if (ok === null) recusa([`falta --ok com a frase literal deste modo (${FRASE}); sem frase, nada e escrito`]);
if (ok !== FRASE) recusa([
  `--ok nao e a frase certificada deste modo; esperado exatamente "${FRASE}"`,
  ...(ok === FRASE_OUTRO_MODO ? [`a frase "${ok}" pertence ao outro modo desta peca: aplicar e reverter sao OKs distintos`] : []),
  `frases certificadas desta familia: ${JSON.stringify(Object.values(PECAS).flatMap((x) => [x.frase, x.fraseRev]))}`,
]);

const faltam = [P.pref, P.cand, P.rev].filter((f) => !existsSync(join(REPO, f)));
if (faltam.length) recusa(['ficheiro da peca nao existe em disco: ' + faltam.join(', ')]);
const txtCand = readFileSync(join(REPO, P.cand), 'utf8');
const txtRev = readFileSync(join(REPO, P.rev), 'utf8');
const NOME_ALVO = MODO === 'reversao' ? 'reversao' : 'candidata';
const NOME_CONTRA = MODO === 'reversao' ? 'candidata' : 'reversao';
const txtAlvo = MODO === 'reversao' ? txtRev : txtCand;
const pjCand = perigos(txtCand), pjRev = perigos(txtRev);
const pjAlvo = MODO === 'reversao' ? pjRev : pjCand;
const ofensas = [];
for (const [lado, pj] of [['candidata', pjCand], ['reversao', pjRev]]) {
  for (const z of ZEROS_UNIVERSAIS) if (pj[z] !== 0) ofensas.push(lado + '.' + z + '=' + pj[z]);
}
if (ofensas.length) recusa(['varredura de perigos: classe que esta familia exige a zero: ' + ofensas.join(', ')]);
const desvios = CLASSES_DE_TRABALHO.filter((k) => pjAlvo[k] !== TRABALHO[peca][NOME_ALVO][k]).map((k) => k + '=' + pjAlvo[k] + ' (esperado ' + TRABALHO[peca][NOME_ALVO][k] + ')');
const desviosContra = CLASSES_DE_TRABALHO.filter((k) => (MODO === 'reversao' ? pjCand : pjRev)[k] !== TRABALHO[peca][NOME_CONTRA][k]).map((k) => k + '=' + (MODO === 'reversao' ? pjCand : pjRev)[k] + ' (esperado ' + TRABALHO[peca][NOME_CONTRA][k] + ')');
if (desvios.length || desviosContra.length) recusa(['o SQL em disco nao e o censo certificado desta peca/lado', ...(desvios.length ? ['alvo: ' + desvios.join(', ')] : []), ...(desviosContra.length ? ['contra: ' + desviosContra.join(', ')] : [])]);
if (!transacaoUnica(txtAlvo)) recusa(['o SQL deste modo nao e uma transacao unica: primeiro statement BEGIN;, ultimo COMMIT;']);
if (!transacaoUnica(MODO === 'reversao' ? txtCand : txtRev)) recusa(['o SQL do lado de volta nao e uma transacao unica']);

const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
OUT = join(REPO, `evidence/p275-quatro-ddl-aplica-${MODO}-${peca}-${stamp}.json`);
const SUF = (MODO === 'reversao' ? 'r' : 'a') + stamp.toLowerCase();
if (existsSync(OUT)) recusa(['o artefacto desta execucao ja existe: ' + OUT]);
if (!/^[a-z0-9]+$/.test(SUF)) recusa(['o sufixo derivado do relogio nao respeita [a-z0-9]+: ' + SUF]);

// ---- pre-voo fresco: antes e depois, com o modo invertido com a direccao --------------------------------
const correPreflight = (modo, suf) => {
  const args = [join(REPO, P.pref), ...(modo === 'reversao' ? ['--reversao'] : [])];
  const r = spawnSync(process.execPath, args, { cwd: REPO, encoding: 'utf8', timeout: 300000, env: { ...process.env, [P.env]: suf } });
  const saida = String(r.stdout || '') + String(r.stderr || '');
  const leitura = leVeredicto(P, modo, saida);
  if (r.error && /ETIMEDOUT|timed out/i.test(String(r.error.code || r.error.message))) return { ...leitura, verde: false, tempo_esgotado: true, saida_ultima: saida.trim().split('\n').filter(Boolean).pop() || '' };
  let registoJson = null;
  if (leitura.registo && existsSync(caminhoReal(leitura.registo))) registoJson = JSON.parse(readFileSync(caminhoReal(leitura.registo), 'utf8'));
  return { ...leitura, codigo: r.status, registo_json: registoJson, registo_existe: !!(leitura.registo && existsSync(caminhoReal(leitura.registo))), saida_ultima: saida.trim().split('\n').filter(Boolean).pop() || '' };
};
const MODO_ANTES = MODO === 'reversao' ? 'reversao' : 'candidata';
const MODO_DEPOIS = MODO === 'reversao' ? 'candidata' : 'reversao';

const MESAS_DE_BASELINE = ['schools', 'students', 'classes', 'profiles', 'staff_schools', 'bfr_municipal_access_grants'];
const conta = async () => { const r = await sql('select ' + MESAS_DE_BASELINE.map((m) => `(select count(*)::int from public.${m}) as ${m}`).join(', ')); return r[0]; };

const t0 = Date.now();
let escreveuBanco = false;
let erroDeEscrita = null;
let erroDeRuntime = null;
const reg = {
  programa: 'scripts/p275-quatro-ddl-aplica.mjs', peca, modo: MODO,
  emissor_bytes: EU.length, emissor_md5: md5(EU),
  em: new Date().toISOString(),
  ok_literal_usado: ok, frase_certificada: FRASE, frase_do_outro_modo_nao_autoriza: FRASE_OUTRO_MODO,
  ok_origem: 'folha de 02/12 respondida com «ok para todos»; as frases por objeto sao as declaradas em PECAS',
  ficheiros: { candidata: { caminho: P.cand, bytes: Buffer.byteLength(txtCand, 'utf8'), md5: md5(txtCand) }, reversao: { caminho: P.rev, bytes: Buffer.byteLength(txtRev, 'utf8'), md5: md5(txtRev) } },
  varredura: { candidata: pjCand, reversao: pjRev, trabalho_exigido: TRABALHO[peca], zeros_universais: ZEROS_UNIVERSAIS },
};

try {
  const pre = correPreflight(MODO_ANTES, SUF);
  reg.preflight_antes = { modo: MODO_ANTES, veredito: pre.linha, portoes: pre.portoes || null, nao_verdes: pre.nao_verdes, vermelhos_lidos: pre.vermelhos, verde: pre.verde, registo: pre.registo || null, tempo_esgotado: !!pre.tempo_esgotado };
  if (!pre.verde) recusa(['preflight em modo ' + MODO_ANTES + ' nao deu verde: ' + (pre.linha || pre.saida_ultima)], { preflight_antes: reg.preflight_antes });
  if (!pre.registo_existe) recusa(['preflight em modo ' + MODO_ANTES + ' nao devolveu registo legivel: ' + pre.saida_ultima], { preflight_antes: reg.preflight_antes });
  const fichasPre = fichasDoRegisto(P, pre.registo_json);
  if (!conferePegada(fichasPre.candidata, txtCand) || !conferePegada(fichasPre.reversao, txtRev)) {
    recusa(['o md5/bytes dos SQL em disco nao bate com o certificado pelo preflight fresco', { fichas_do_preflight: fichasPre, candidata: reg.ficheiros.candidata, reversao: reg.ficheiros.reversao }], { preflight_antes: reg.preflight_antes });
  }
  reg.preflight_antes.fichas = fichasPre;

  reg.baselines_antes = await conta();
  try {
    await sql(txtAlvo);
    escreveuBanco = true;
  } catch (e) {
    erroDeEscrita = String(e.message || e).slice(0, 600);
  }
  reg.baselines_depois = await conta();

  const pos = correPreflight(MODO_DEPOIS, SUF);
  reg.preflight_depois = { modo: MODO_DEPOIS, veredito: pos.linha, portoes: pos.portoes || null, nao_verdes: pos.nao_verdes, vermelhos_lidos: pos.vermelhos, verde: pos.verde, registo: pos.registo || null };
  if (pos.registo_json) { const fichasPos = fichasDoRegisto(P, pos.registo_json); reg.preflight_depois.fichas = fichasPos; reg.fichas_batem_depois = conferePegada(fichasPos.candidata, txtCand) && conferePegada(fichasPos.reversao, txtRev); }
  else reg.fichas_batem_depois = false;
} catch (e) {
  if (!erroDeEscrita && !erroDeRuntime) erroDeRuntime = String(e.message || e).slice(0, 400);
}

const fichasBatem = reg.preflight_antes && reg.preflight_antes.fichas && conferePegada(reg.preflight_antes.fichas.candidata, txtCand) && conferePegada(reg.preflight_antes.fichas.reversao, txtRev) && reg.fichas_batem_depois === true;
const baselinesIguais = JSON.stringify(reg.baselines_antes) === JSON.stringify(reg.baselines_depois);
reg.gates = [
  { id: 'preflight_antes_verde', ok: !!(reg.preflight_antes && reg.preflight_antes.verde) },
  { id: 'fichas_do_preflight_batem_com_o_disco_nas_duas_voltas', ok: fichasBatem === true },
  { id: 'preflight_depois_verde', ok: !!(reg.preflight_depois && reg.preflight_depois.verde) },
  { id: 'baselines_iguais', ok: baselinesIguais === true },
];
const conferenciaVerde = !erroDeEscrita && !erroDeRuntime && escreveuBanco && reg.gates.every((g) => g.ok);
const PALAVRA = MODO === 'reversao' ? 'REVERTIDA' : 'APLICADA';
reg.tempo_ms = Date.now() - t0;
reg.escreveu_banco = escreveuBanco;
reg.erro_de_escrita = erroDeEscrita;
reg.erro_de_runtime = erroDeRuntime;
reg.veredito = erroDeRuntime ? `P275_DDL_ABORTADA ${peca}`
  : erroDeEscrita ? `P275_DDL_${MODO === 'reversao' ? 'REVERSAO' : 'APLICACAO'}_ABORTADA ${peca}`
    : (conferenciaVerde ? `P275_DDL_${PALAVRA}_E_CONFERIDA ${peca}` : `P275_DDL_${PALAVRA}_COM_CONFERENCIA_VERMELHA ${peca}`);
reg.o_que_prova = 'Com a frase literal do modo: os dois ficheiros SQL estao integros (bytes/md5 contra as fichas do preflight fresco, nas duas voltas), o censo de statements por classe e o declarado na tabela TRABALHO para esta peca e este lado, a varredura nao encontrou nenhuma classe dos zeros universais, o preflight fresco no modo ' + MODO_ANTES + ' passou antes da escrita, o preflight fresco no modo ' + MODO_DEPOIS + ' passou depois, e as contagens de baseline (seis mesas, incluindo a das concessoes) ficaram identicas.';
reg.o_que_NAO_prova = 'Nao prova o efeito em RLS nem em sessoes reais (nenhuma sessao de utilizador correu); nao prova o feixe publicado (app/index.html) — a troca da chamada direta pela rota e da candidata de publicacao; nao executa nem autoriza a reversao, a publicacao, o push, o mint ou a rotacao — cada um tem a sua frase propria.';
reg.node_exit_esperado = conferenciaVerde ? 0 : 1;

if (existsSync(OUT)) OUT = OUT.replace(/\.json$/, '-' + Date.now() + '.json');
writeFileSync(OUT, JSON.stringify(reg, null, 2) + '\n');
console.log(`PECA ${peca} · modo ${MODO} · escrito ${escreveuBanco} · SQL ${NOME_ALVO} ${reg.ficheiros[NOME_ALVO].md5} · preflight antes ${reg.preflight_antes ? reg.preflight_antes.veredito : 'AUSENTE'}`);
console.log('BASELINES ' + JSON.stringify({ antes: reg.baselines_antes, depois: reg.baselines_depois }));
console.log(reg.veredito + ' · registo ' + OUT);
process.exit(conferenciaVerde ? 0 : 1);
