// P304 — aplicador da FACE B da PEN-59 (o apagamento das 2 linhas do fixture), com pré-voo pinned, conferência
// separada e reversão de frase própria.
//
// O que esta peça é: a única via escrita para `scripts/p290-pen59-apagar-do-municipio-do-fixture-dml-candidata.sql`.
// Ela não re-dactilografia nada: as duas chaves do alvo, a mesa de cada uma e o município legítimo a preservar são
// lidos do registo do censo e do registo do pré-voo citados no comando, e a peça aborta se algum não for lido.
//
// O que esta peça NÃO prova, e isto é a razão de ela existir separada da p303: o apagamento é irreversível como
// registo. O gatilho AFTER ROW escreve uma linha `operacao='delete'` no histórico que nenhuma política permite
// apagar (`politicas_de_apagar_o_historico = []`), por isso o `--reverter` é uma re-inserção de dados e não uma
// volta atrás do estado. A face A (`p289`, aplicada a 03/12) já gastou o seu OK; esta peça nunca escreve `status`.
//
// Modos:
//   P304_SUF=smNNNa node scripts/p304-pen59-face-b-aplica.mjs --selfteste
//   P304_SUF=smNNNb node scripts/p304-pen59-face-b-aplica.mjs --aplicar --preflight evidence/<registo> --ok "<frase>"
//   P304_SUF=smNNNc node scripts/p304-pen59-face-b-aplica.mjs --conferir --conferir-de evidence/<registo de aplicacao>
//   P304_SUF=smNNNd node scripts/p304-pen59-face-b-aplica.mjs --reverter --preflight evidence/<registo> --ok "<frase>"
//
// Frases exigidas, por modo, literais e não intercambiáveis. NENHUMA delas foi dada pelo dono até à volta `sm194b`
// em que esta peça foi escrita: o `ok para todos` de 03/12 cobre a linha «PEN-57...61, DELETE de limpeza» desta
// tabela na medida em que pede OK por linha, e a frase por linha continua por receber. Publicação, mint, rotação e
// push têm OK próprio.
const FRASES = {
  aplicar: 'apaga a linha ef4647c2 do municipio do fixture e a linha 8b075951 da concessao',
  reverter: 'repoe as duas linhas do fixture que a face B apagou',
};
const OK_ORIGEM = 'nenhuma frase recebida: a face B pede OK por linha e a linha ainda nao o tem (medido na volta sm194b)';

import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { DIR, sql } from 'file:///C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta/scripts/c2-lib.mjs';

const REPO = DIR;
const EU = readFileSync(new URL(import.meta.url), 'utf8');
const md5 = (t) => createHash('md5').update(t).digest('hex');
const PEGADA = { bytes: Buffer.byteLength(EU), md5: md5(EU) };

const SUF = process.env.P304_SUF;
if (!SUF) { console.log('ABORTA: falta P304_SUF (o nome do registo nunca e deduzido)'); process.exit(2); }
if (!/^sm\d+[a-z]$/.test(SUF)) { console.log('ABORTA: P304_SUF tem de ser smNNN com letra, lido do molde do comando'); process.exit(2); }

const argv = process.argv.slice(2);
const tem = (f) => argv.indexOf(f) !== -1;
const flag = (f) => { const i = argv.indexOf(f); return i === -1 ? null : argv[i + 1]; };
const SELFTESTE = tem('--selfteste');
const APLICAR = tem('--aplicar');
const CONFERENCIA = tem('--conferir');
const REVERTER = tem('--reverter');

const F_CAND = 'scripts/p290-pen59-apagar-do-municipio-do-fixture-dml-candidata.sql';
const F_REV = 'scripts/p290-pen59-apagar-do-municipio-do-fixture-dml-reversao.sql';
const F_PREFLIGHT_PECA = 'scripts/p291-pen59-limpeza-preflight.mjs';
const MESA_M = 'bfr_municipalities';
const MESA_G = 'bfr_municipal_access_grants';
const MESA_H = 'bfr_municipal_grant_history';
const MESAS_ALVO = ['public.' + MESA_M, 'public.' + MESA_G];

const le = (rel) => {
  const p = rel.match(/^[A-Za-z]:[\\/]/) ? rel : REPO + '/' + rel;
  if (!existsSync(p)) throw new Error('ABORTA: nao ha ficheiro em ' + rel);
  return readFileSync(p, 'utf8');
};
const pega = (rel) => { const t = le(rel); return { caminho: rel, bytes: Buffer.byteLength(t), md5: md5(t) }; };
// a pega de um caminho que pode nao existir: os portoes de recusa precisam de a pedir antes de saber se existe.
const pegaSe = (rel) => {
  if (!rel) return { caminho: null, bytes: 0, md5: '' };
  const p = rel.match(/^[A-Za-z]:[\\/]/) ? rel : REPO + '/' + rel;
  if (!existsSync(p)) return { caminho: rel, bytes: 0, md5: '' };
  const t = readFileSync(p, 'utf8');
  return { caminho: rel, bytes: Buffer.byteLength(t), md5: md5(t) };
};

function stripComentarios(txt) {
  return txt.split('\n').filter((l) => !l.trim().startsWith('--')).join('\n');
}
function escritasDaPagina(txt) {
  const corpo = stripComentarios(txt);
  const saida = [];
  const re = /(DELETE FROM|INSERT INTO|UPDATE)\s+public\.([a-z_]+)/gi;
  let m;
  while ((m = re.exec(corpo)) !== null) saida.push({ verbo: m[1].toUpperCase(), mesa: 'public.' + m[2].toLowerCase() });
  return saida;
}
function uuidsDaPagina(txt) {
  const corpo = stripComentarios(txt);
  const re = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;
  return Array.from(new Set((corpo.match(re) || []).map((u) => u.toLowerCase())));
}
function transacaoUnica(txt) {
  const corpo = stripComentarios(txt);
  const inicios = (corpo.match(/^\s*BEGIN\s*;/gim) || []).length;
  const fins = (corpo.match(/^\s*COMMIT\s*;/gim) || []).length;
  const abortos = (corpo.match(/^\s*ROLLBACK\s*;/gim) || []).length;
  const iBegin = corpo.search(/\bBEGIN\s*;/i);
  const iCommit = corpo.search(/\bCOMMIT\s*;/i);
  return { inicios: inicios, fins: fins, rollback: abortos, ordem: iBegin >= 0 && iCommit > iBegin };
}
function guardaAntesDaEscrita(txt) {
  const corpo = stripComentarios(txt);
  const iDo = corpo.indexOf('DO $$');
  const iRaise = corpo.indexOf('RAISE EXCEPTION');
  const iEscrita = Math.max(corpo.indexOf('DELETE FROM'), corpo.indexOf('INSERT INTO'), corpo.indexOf('UPDATE '));
  const acha = (i) => (i === -1 ? Infinity : i);
  const pos = [acha(iDo), acha(iRaise), acha(iEscrita)];
  return { tem_do: iDo !== -1, tem_raise: iRaise !== -1, antes_da_escrita: iDo !== -1 && iRaise !== -1 && iRaise < iEscrita, iDo: pos[0], iRaise: pos[1], iEscrita: pos[2] };
}
function chavesDoCenso(alvo) {
  const a = alvo || {};
  const chaves = (a.chaves || []).map(String);
  const total = Number(a.total);
  if (!Number.isFinite(total) || total <= 0) return { ok: false, causa: 'o censo nao declara um total de linhas do alvo' };
  if (chaves.length !== total) return { ok: false, causa: 'o censo conta ' + total + ' linhas do alvo e nomeia ' + chaves.length + ' chaves' };
  const porMesa = a.linhas_por_mesa || {};
  for (const m of Object.keys(porMesa)) {
    const n = chaves.filter((k) => k.indexOf(m + '::') === 0).length;
    if (n !== Number(porMesa[m])) return { ok: false, causa: 'a mesa ' + m + ' e contada ' + porMesa[m] + ' vezes e nomeada ' + n + ' vezes' };
  }
  const dados = {};
  for (const m of MESAS_ALVO) {
    const nomes = chaves.filter((k) => k.indexOf(m + '::') === 0).map((k) => k.split('::')[1].toLowerCase());
    if (namesCheck(nomes) !== 1) return { ok: false, causa: 'o censo nomeia ' + nomes.length + ' linhas de ' + m + ', a pagina precisa exatamente uma' };
    dados[m] = nomes[0];
  }
  return { ok: true, dados: dados, chaves: chaves };
}
function namesCheck(nomes) {
  const unicos = Array.from(new Set(nomes.filter((u) => /^[0-9a-f-]{36}$/.test(u))));
  return unicos.length;
}
function chavesDoCensoSet(alvo) {
  return new Set(((alvo || {}).chaves || []).map((k) => String(k).split('::')[1]).filter(Boolean).map((u) => u.toLowerCase()));
}
// a chave que a pagina escreve: a do WHERE id duma DELETE e a primeira duma VALUES de INSERT. O resto sao valores de coluna.
function chavesDeEscrita(txt) {
  const corpo = stripComentarios(txt);
  const re = /(?:DELETE\s+FROM\s+public\.[a-z_]+\s+WHERE\s+id\s*=\s*|INSERT\s+INTO\s+public\.[a-z_]+\s*\([^)]*\)\s*VALUES\s*\(\s*)'([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})'/gi;
  const out = [];
  let m;
  while ((m = re.exec(corpo)) !== null) out.push(m[1].toLowerCase());
  return Array.from(new Set(out));
}
// os registos que a propria pagina cita: a procedencia dos uuids de valor e lida daqui, nunca lembrada.
function registosCitados(txt) {
  return Array.from(new Set(String(txt).match(/evidence\/[A-Za-z0-9._-]+\.json/g) || []));
}
// dois eixos separados, cada um com o seu positivo: (a) a chave que a pagina escreve tem de ser a que o censo nomeia; (b) um uuid de coluna fora do alvo so vale se a pagina citar o registo onde ele foi medido.
function escritaForaDoCenso(txt, alvo) {
  const permitidas = chavesDoCensoSet(alvo);
  return chavesDeEscrita(txt).filter((u) => !permitidas.has(u));
}
function procedenciaEmFalta(txt, alvo) {
  const permitidas = chavesDoCensoSet(alvo);
  const fora = uuidsDaPagina(txt).filter((u) => !permitidas.has(u));
  const citados = registosCitados(txt).filter((r) => existsSync(REPO + '/' + r));
  const corpo = citados.map((r) => readFileSync(REPO + '/' + r, 'utf8').toLowerCase()).join('\n');
  return { uuids_fora: fora, registos_lidos: citados, em_falta: fora.filter((u) => corpo.indexOf(u) === -1) };
}
function uuidValido(u) { return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(String(u).toLowerCase()); }
function fraseDoModo(modo, dada) {
  const pedida = modo === 'reverter' ? FRASES.reverter : FRASES.aplicar;
  const outra = modo === 'reverter' ? FRASES.aplicar : FRASES.reverter;
  if (!dada) return { ok: false, motivos: ['falta --ok com a frase literal do modo ' + modo], pedida: pedida };
  if (dada === outra) return { ok: false, motivos: ['a frase dada pertence ao outro modo: ' + modo + ' nao autoriza ' + (modo === 'reverter' ? 'apagar' : 'repor')], pedida: pedida };
  if (dada !== pedida) return { ok: false, motivos: ['a frase nao e a literal exigida para ' + modo], pedida: pedida };
  return { ok: true, frase: dada };
}
function diffEstado(antes, depois, modo) {
  const maus = [];
  if (modo === 'aplicar') {
    if (depois.municipios !== antes.municipios - 1) maus.push('municipios: antes=' + antes.municipios + ' depois=' + depois.municipios);
    if (depois.concessoes !== antes.concessoes - 1) maus.push('concessoes: antes=' + antes.concessoes + ' depois=' + depois.concessoes);
    if (depois.historico !== antes.historico + 1) maus.push('historico: antes=' + antes.historico + ' depois=' + depois.historico);
    if (depois.operacao_ultima !== 'delete') maus.push('operacao_ultima=' + depois.operacao_ultima);
    if (depois.contas !== antes.contas) maus.push('contas: antes=' + antes.contas + ' depois=' + depois.contas);
    if (depois.escolas_legitimas !== antes.escolas_legitimas) maus.push('escolas_legitimas: antes=' + antes.escolas_legitimas + ' depois=' + depois.escolas_legitimas);
    if (depois.municipio_legitimo !== true) maus.push('municipio_legitimo=ausente');
  } else {
    if (depois.municipios !== antes.municipios + 1) maus.push('municipios: antes=' + antes.municipios + ' depois=' + depois.municipios);
    if (depois.concessoes !== antes.concessoes + 1) maus.push('concessoes: antes=' + antes.concessoes + ' depois=' + depois.concessoes);
    if (depois.historico !== antes.historico + 1) maus.push('historico: antes=' + antes.historico + ' depois=' + depois.historico);
    if (depois.operacao_ultima !== 'insert') maus.push('operacao_ultima=' + depois.operacao_ultima);
    if (depois.contas !== antes.contas) maus.push('contas: antes=' + antes.contas + ' depois=' + depois.contas);
  }
  return maus;
}

function ultimoPreflight(pagina, modo) {
  const dir = REPO + '/evidence';
  let melhor = null;
  for (const n of readdirSync(dir)) {
    if (!n.startsWith('p291-pen59-limpeza-preflight-') || !n.endsWith('.json')) continue;
    let j;
    try { j = JSON.parse(readFileSync(dir + '/' + n, 'utf8')); } catch (e) { continue; }
    if (j.pagina !== pagina || j.modo !== modo) continue;
    if (!melhor || String(j.em) > String(melhor.j.em)) melhor = { nome: n, j: j };
  }
  if (!melhor) throw new Error('ABORTA: nao ha no disco preflight de ' + pagina + ' em modo ' + modo);
  return { caminho: 'evidence/' + melhor.nome, reg: melhor.j };
}

const PREF_FIX = ultimoPreflight('p290', '--candidata');
const CENSO_FIX = JSON.parse(le(PREF_FIX.reg.procedencia.censo));

const FIXTURES = [];
function fx(nome, partida, legitima) { FIXTURES.push({ nome: nome, partida: partida, legitima: legitima }); }

fx('a_pagina_da_candidata_so_apaga_as_duas_mesas_do_alvo',
  () => escritasDaPagina('DELETE FROM public.bfr_municipal_access_grants WHERE id = x;\nDELETE FROM public.profiles WHERE id = y;').some((e) => MESAS_ALVO.indexOf(e.mesa) === -1),
  () => !escritasDaPagina(le(F_CAND)).some((e) => MESAS_ALVO.indexOf(e.mesa) === -1));
fx('a_chave_de_escrita_fora_do_censo_e_apanhada_e_a_pagina_medida_nao',
  () => escritaForaDoCenso("DELETE FROM public.bfr_municipalities WHERE id = 'cde2740e-9f09-45a5-9cd6-6ee3d6b17268'::uuid;", CENSO_FIX.alvo).length === 1,
  () => escritaForaDoCenso(le(F_CAND), CENSO_FIX.alvo).length === 0 && escritaForaDoCenso(le(F_REV), CENSO_FIX.alvo).length === 0 && chavesDeEscrita(le(F_CAND)).length === 2);
fx('o_uuid_de_valor_sem_procedencia_citada_e_apanhado_e_a_pagina_medida_nao',
  () => procedenciaEmFalta("DELETE FROM public.bfr_municipal_access_grants WHERE id = '8b075951-64ae-4ac7-b6f8-32bcd593df67'::uuid AND profile_id = '11111111-1111-1111-1111-111111111111';", CENSO_FIX.alvo).em_falta.length === 1,
  () => procedenciaEmFalta(le(F_REV), CENSO_FIX.alvo).em_falta.length === 0 && procedenciaEmFalta(le(F_REV), CENSO_FIX.alvo).uuids_fora.length === 2 && procedenciaEmFalta(le(F_CAND), CENSO_FIX.alvo).em_falta.length === 0);
fx('a_transaccao_unica_rejeita_a_pagina_com_dois_begin',
  () => transacaoUnica('BEGIN;\nDELETE FROM public.bfr_municipalities WHERE id = z;\nBEGIN;\nCOMMIT;').inicios === 2,
  () => transacaoUnica(le(F_CAND)).inicios === 1 && transacaoUnica(le(F_CAND)).fins === 1 && transacaoUnica(le(F_CAND)).rollback === 0 && transacaoUnica(le(F_CAND)).ordem === true);
fx('a_guarda_existe_antes_da_escrita_e_a_falta_se_ve',
  () => guardaAntesDaEscrita('DELETE FROM public.bfr_municipalities WHERE id = z;').antes_da_escrita === false,
  () => guardaAntesDaEscrita(le(F_CAND)).antes_da_escrita === true && guardaAntesDaEscrita(le(F_REV)).antes_da_escrita === true);
fx('o_censo_incoerente_rebenta_e_o_medido_passa',
  () => chavesDoCenso({ total: 3, linhas_por_mesa: {}, chaves: ['public.bfr_municipalities::' + CENSO_FIX.alvo.chaves[0].split('::')[1]] }).ok === false,
  () => chavesDoCenso(CENSO_FIX.alvo).ok === true);
fx('o_censo_sem_linha_de_dado_rebenta',
  () => chavesDoCenso({ total: 1, linhas_por_mesa: {}, chaves: ['public.bfr_municipal_grant_history::1'] }).ok === false,
  () => chavesDoCenso(CENSO_FIX.alvo).ok === true);
fx('as_duas_mesas_pedem_uma_linha_cada_e_o_zero_se_ve',
  () => chavesDoCenso({ total: 2, linhas_por_mesa: {}, chaves: ['public.bfr_municipalities::11111111-1111-1111-1111-111111111111', 'public.bfr_municipalities::22222222-2222-2222-2222-222222222222'] }).ok === false,
  () => { const r = chavesDoCenso(CENSO_FIX.alvo); return Object.keys(r.dados).length === 2 && Object.values(r.dados).every((u) => uuidValido(u)); });
fx('a_frase_do_outro_modo_nao_autoriza_esta_escrita',
  () => fraseDoModo('aplicar', FRASES.reverter).ok === false && fraseDoModo('reverter', FRASES.aplicar).ok === false,
  () => fraseDoModo('aplicar', FRASES.aplicar).ok === true && fraseDoModo('reverter', FRASES.reverter).ok === true);
fx('a_frase_lembrada_nao_e_a_litigiosa',
  () => fraseDoModo('aplicar', 'apagar o fixture').ok === false && fraseDoModo('aplicar', null).ok === false,
  () => fraseDoModo('aplicar', FRASES.aplicar).frase === FRASES.aplicar);
fx('o_apagamento_que_nao_acrescenta_rasto_e_apanhado',
  () => diffEstado({ municipios: 2, concessoes: 1, historico: 2, contas: 2, escolas_legitimas: 4 }, { municipios: 1, concessoes: 0, historico: 2, operacao_ultima: 'delete', contas: 2, escolas_legitimas: 4, municipio_legitimo: true }, 'aplicar').length === 1,
  () => diffEstado({ municipios: 2, concessoes: 1, historico: 2, contas: 2, escolas_legitimas: 4 }, { municipios: 1, concessoes: 0, historico: 3, operacao_ultima: 'delete', contas: 2, escolas_legitimas: 4, municipio_legitimo: true }, 'aplicar').length === 0);
fx('a_reinsercao_que_toca_contas_e_apanhada',
  () => diffEstado({ municipios: 1, concessoes: 0, historico: 3, contas: 2 }, { municipios: 2, concessoes: 1, historico: 4, operacao_ultima: 'insert', contas: 3 }, 'reverter').length === 1,
  () => diffEstado({ municipios: 1, concessoes: 0, historico: 3, contas: 2 }, { municipios: 2, concessoes: 1, historico: 4, operacao_ultima: 'insert', contas: 2 }, 'reverter').length === 0);

function runSelfteste() {
  const maus = [];
  let cobertos = 0;
  for (const f of FIXTURES) {
    let pega = false; let legitima = false; let erro = null;
    try { pega = f.partida() === true; } catch (e) { pega = false; erro = String(e && e.message || e); }
    try { legitima = f.legitima() === true; } catch (e) { legitima = false; erro = (erro || '') + String(e && e.message || e); }
    if (pega && legitima) cobertos++; else maus.push(f.nome + (erro ? ' | ' + erro.slice(0, 80) : ''));
    console.log((pega && legitima ? 'COBERTO ' : 'VERMELHO ') + f.nome + ' {"pega_o_partido":' + pega + ',"nao_pega_o_legitimo":' + legitima + '}');
  }
  console.log('P304_SELFTESTE ' + cobertos + '/' + maus.length + ' · fixtures=' + FIXTURES.length + ' · maus=' + JSON.stringify(maus));
  console.log('EMISSOR ' + PEGADA.bytes + ' ' + PEGADA.md5);
  process.exit(maus.length ? 1 : 0);
}

// ---- o estado vivo: so leitura, com as leituras contadas e as escritas do leitor recusadas ---------------------
let leituras = 0;
let escritasTentadas = 0;
const eSoLeitura = (t) => /^\s*(select|with)\b/i.test(String(t || ''));
const qRows = async (t) => {
  if (!eSoLeitura(t)) { escritasTentadas++; throw new Error('P304_ABORTA: o leitor desta peca nao aceita frase que nao seja SELECT: ' + String(t).slice(0, 70)); }
  leituras++;
  return await sql(t);
};
const qInt = async (t) => Number((await qRows(t))[0].n);
// um uuid entra na frase por esta via: validado antes, citado entre aspas, nunca interpolado cru.
const lit = (v) => {
  if (!uuidValido(v)) throw new Error('P304_ABORTA: o leitor recusa um identificador que nao e uuid: ' + String(v).slice(0, 40));
  return "'" + String(v).toLowerCase() + "'::uuid";
};

async function leEstado(idGrant, idMun, idLegitimo) {
  const s = {};
  s.municipios = await qInt('select count(*)::int as n from public.' + MESA_M);
  s.concessoes = await qInt('select count(*)::int as n from public.' + MESA_G);
  s.historico = await qInt('select count(*)::int as n from public.' + MESA_H);
  s.contas = await qInt('select count(*)::int as n from public.profiles');
  const mun = await qRows('select id::text as id, name, uf, (select count(*) from public.schools sc where sc.municipality_id = m.id)::int as escolas from public.' + MESA_M + ' m where id = ' + lit(idMun));
  s.municipio_do_fixture = mun.length === 1 ? { presente: true, nome: mun[0].name, uf: mun[0].uf, escolas: Number(mun[0].escolas) } : { presente: false };
  s.escolas_do_fixture = mun.length === 1 ? Number(mun[0].escolas) : 0;
  const leg = uuidValido(idLegitimo) ? await qRows('select id::text as id, name, (select count(*) from public.schools sc where sc.municipality_id = m.id)::int as escolas from public.' + MESA_M + ' m where id = ' + lit(idLegitimo)) : [];
  s.municipio_legitimo = leg.length === 1 ? true : false;
  s.escolas_legitimas = leg.length === 1 ? Number(leg[0].escolas) : -1;
  const g = await qRows('select id::text as id, status, municipal_role, municipality_id::text as municipio, profile_id::text as conta from public.' + MESA_G + ' where id = ' + lit(idGrant));
  s.concessao = g.length === 1 ? { presente: true, status: g[0].status, role: g[0].municipal_role, municipio: String(g[0].municipio).toLowerCase(), conta: String(g[0].conta).toLowerCase() } : { presente: false };
  const hist = await qRows('select seq::text as seq, operacao, mudou_papel, anterior_hash, registro_hash from public.' + MESA_H + ' where grant_id = ' + lit(idGrant) + ' order by seq');
  s.linhas_no_historico = hist.length;
  s.operacao_ultima = hist.length ? String(hist[hist.length - 1].operacao) : null;
  s.cadeia = cadeia(hist);
  return s;
}

function cadeia(rows) {
  const quebras = [];
  let hashes_fora = 0;
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    if (!/^[0-9a-f]{64}$/.test(String(r.registro_hash || '').toLowerCase())) hashes_fora++;
    if (i === 0) continue;
    const ant = String(rows[i - 1].registro_hash || '').toLowerCase();
    const cur = String(r.anterior_hash || '').toLowerCase();
    if (cur && cur !== ant) quebras.push('seq=' + r.seq + ' anterior_hash=' + cur.slice(0, 12) + ' esperado=' + ant.slice(0, 12));
  }
  return { linhas: rows.length, quebras: quebras, hashes_fora_de_64: hashes_fora };
}

function portao(G, nome, verde, detalhe) {
  G.push({ nome: nome, verde: verde === true, detalhe: detalhe });
  console.log((verde === true ? 'COBERTO ' : 'VERMELHO ') + nome + ' ' + JSON.stringify(detalhe).slice(0, 400));
}

async function runVivo(modo) {
  const t0 = Date.now();
  const G = [];
  const F_PAG = modo === 'reverter' ? F_REV : F_CAND;
  const MODO_PREFLIGHT = modo === 'reverter' ? '--reversao' : '--candidata';
  const texto = le(F_PAG);
  const PAG = pega(F_PAG);

  // (1) a frase do modo, literal
  const fr = fraseDoModo(modo, flag('--ok'));
  portao(G, 'o_ok_e_a_frase_literal_do_modo', fr.ok === true, { modo: modo, motivos: fr.motivos || [], frase_dada: flag('--ok') || null });

  // (2) o pino do pre-voo: ficheiro citado, emissor no disco, pagina julgada, zero vermelhos, zero escritas
  const pfArg = flag('--preflight');
  let pf = null;
  const pfPega = pegaSe(pfArg);
  try { pf = JSON.parse(le(pfArg || '—')); } catch (e) { pf = null; }
  portao(G, 'o_preflight_citado_e_lido_do_disco', pf !== null && pfPega !== null, { caminho: pfArg || null, bytes: pfPega ? pfPega.bytes : 0 });
  if (pf === null) return recusa(G, modo, { t0: t0 }, null, null, null);

  const pecaPf = pegaSe(pf.peca || F_PREFLIGHT_PECA);
  portao(G, 'o_emissor_do_preflight_bate_com_o_fonte_no_disco', pecaPf.md5 === (pf.emissor || {}).md5 && pecaPf.bytes === (pf.emissor || {}).bytes,
    { ficheiro: pf.peca, no_disco: pecaPf.bytes + ' ' + pecaPf.md5, no_registo: ((pf.emissor || {}).bytes || 0) + ' ' + ((pf.emissor || {}).md5 || '') });
  portao(G, 'o_preflight_julga_a_pagina_deste_modo', pf.pagina === 'p290' && pf.modo === MODO_PREFLIGHT, { pagina: pf.pagina, modo: pf.modo, pedido: MODO_PREFLIGHT });
  const pj = pf.pagina_julgada || {};
  portao(G, 'a_pagina_julgada_e_a_mesma_no_disco', pj.md5 === PAG.md5 && pj.caminho === F_PAG, { no_registo: pj.md5, no_disco: PAG.md5, caminho_no_registo: pj.caminho, caminho_julgado: F_PAG });
  portao(G, 'o_pre_voo_do_modo_nao_tem_vermelho', Array.isArray(pf.vermelhos) && pf.vermelhos.length === 0, { vermelhos: pf.vermelhos || [], veredito: pf.veredito });
  portao(G, 'o_pre_voo_tentou_zero_escritas', pf.escritas_tentadas === 0 && Number(pf.leituras) > 0, { escritas_tentadas: pf.escritas_tentadas, leituras: pf.leituras });

  // (3) o censo por de traz do pre-voo, com a pegada
  const prov = pf.procedencia || {};
  let censo = null;
  const censoPega = pegaSe(prov.censo);
  try { censo = JSON.parse(le(prov.censo || '—')); } catch (e) { censo = null; }
  portao(G, 'o_censo_pinado_bate_com_a_pegada', censo !== null && censoPega !== null && censoPega.md5 === prov.censo_md5,
    { caminho: prov.censo || null, no_disco: censoPega ? censoPega.md5 : '', no_registo: prov.censo_md5 || '' });
  if (censo === null) return recusa(G, modo, { t0: t0 }, pf, PAG, null);

  // (4) as chaves do alvo, lidas do censo
  const cv = chavesDoCenso(censo.alvo);
  const idMun = cv.ok ? cv.dados['public.' + MESA_M] : null;
  const idGrant = cv.ok ? cv.dados['public.' + MESA_G] : null;
  portao(G, 'as_chaves_do_alvo_sao_lidas_do_censo', cv.ok === true, cv.ok ? { chaves: cv.chaves.length, municipio: idMun, concessao: idGrant } : { causa: cv.causa });
  if (!cv.ok) return recusa(G, modo, { t0: t0 }, pf, PAG, censo);

  // (5) a pagina: mesas, verbo, chaves, transaccao, guarda
  const escritas = escritasDaPagina(texto);
  const fora = escritas.filter((e) => MESAS_ALVO.indexOf(e.mesa) === -1).map((e) => e.verbo + ' ' + e.mesa);
  portao(G, 'a_pagina_escreve_so_nas_mesas_do_alvo', fora.length === 0, { escritas: escritas.map((e) => e.verbo + ' ' + e.mesa), fora: fora });
  const verboEsperado = modo === 'reverter' ? 'INSERT INTO' : 'DELETE FROM';
  portao(G, 'a_pagina_do_modo_escreve_so_com_o_verbo_do_modo', escritas.length === 2 && escritas.every((e) => e.verbo === verboEsperado),
    { esperado: verboEsperado, medidas: escritas.map((e) => e.verbo + ' ' + e.mesa) });
  const chavesEscritas = chavesDeEscrita(texto);
  const nomeadas = [idMun, idGrant].map((u) => String(u).toLowerCase());
  const chavesErradas = chavesEscritas.filter((u) => nomeadas.indexOf(u) === -1);
  portao(G, 'a_chave_de_escrita_e_a_que_o_censo_nomeia', chavesEscritas.length === 2 && chavesErradas.length === 0,
    { escritas: chavesEscritas, nomeadas_do_censo: nomeadas, fora_do_censo: escritaForaDoCenso(texto, censo.alvo), erradas: chavesErradas });
  const proc = procedenciaEmFalta(texto, censo.alvo);
  portao(G, 'os_uuids_fora_do_alvo_tem_procedencia_lida', proc.em_falta.length === 0,
    { uuids_fora: proc.uuids_fora, registos_lidos: proc.registos_lidos, sem_procedencia: proc.em_falta });
  const tr = transacaoUnica(texto);
  portao(G, 'a_pagina_e_transaccao_unica_sem_rollback', tr.inicios === 1 && tr.fins === 1 && tr.rollback === 0 && tr.ordem === true, tr);
  const gu = guardaAntesDaEscrita(texto);
  portao(G, 'a_guarda_vem_antes_da_escrita', gu.antes_da_escrita === true, { tem_do: gu.tem_do, tem_raise: gu.tem_raise, antes_da_escrita: gu.antes_da_escrita });

  // (6) o municipio a preservar, lido do censo pelo marcador do produtor, nunca lembrado
  const muns = (censo.banco || {}).municipios || [];
  const leg = muns.filter((m) => m.marcada !== true && uuidValido(m.id));
  portao(G, 'o_municipio_a_preservar_e_lido_do_censo', leg.length === 1 && muns.filter((m) => m.marcada === true).length === 1,
    { lidos: muns.length, nao_marcados: leg.map((m) => m.id.slice(0, 8)), marcados: muns.filter((m) => m.marcada === true).length });
  const idLegitimo = leg.length === 1 ? leg[0].id : null;

  // (7) o estado vivo, lido so em SELECT
  const antes = await leEstado(idGrant, idMun, idLegitimo);
  portao(G, 'o_estado_vivo_e_o_do_modo_pedido', modo === 'reverter'
    ? (antes.concessao.presente === false && antes.municipio_do_fixture.presente === false)
    : (antes.concessao.presente === true && antes.concessao.status === 'revogado' && antes.municipio_do_fixture.presente === true),
    { modo: modo, concessao_presente: antes.concessao.presente, status: antes.concessao.status || null, municipio_presente: antes.municipio_do_fixture.presente, concessoes_na_mesa: antes.concessoes, linhas_no_historico: antes.linhas_no_historico });
  portao(G, 'nenhuma_escola_aponta_para_o_municipio_do_fixture', antes.escolas_do_fixture === 0, { escolas_do_fixture: antes.escolas_do_fixture, cascata_medida_no_pre_voo: (pf.regua_viva || {}).cascata_medida });
  const alvoNasContas = await qInt('select count(*)::int as n from public.profiles where id = ' + lit(idGrant) + ' or id = ' + lit(idMun));
  portao(G, 'as_contas_estao_fora_do_alvo', alvoNasContas === 0 && antes.contas > 0 && (pf.regua_viva || {}).contas_no_alvo === 0,
    { contas_na_base: antes.contas, chaves_do_alvo_que_sao_conta: alvoNasContas, contas_no_alvo_no_pre_voo: (pf.regua_viva || {}).contas_no_alvo, conta_da_concessao: antes.concessao.conta || null });
  const histDoCenso = ((censo.banco || {}).historico_do_alvo || []).length;
  portao(G, 'o_rasto_antes_tem_as_linhas_lidas_do_censo', antes.linhas_no_historico === histDoCenso, { no_banco: antes.linhas_no_historico, no_censo: histDoCenso });

  const vermelhosPre = G.filter((g) => g.verde !== true).map((g) => g.nome);
  if (vermelhosPre.length) return recusa(G, modo, { t0: t0 }, pf, PAG, censo, { antes: antes, motivo: vermelhosPre, idLegitimo: idLegitimo });

  // (8) a escrita: uma chamada, a pagina inteira, nada re-dactilografado
  let erro = null;
  try { await sql(texto); } catch (e) { erro = String((e && e.message) || e).slice(0, 400); }
  const depois = await leEstado(idGrant, idMun, idLegitimo);
  if (erro) {
    portao(G, 'a_falha_nao_escreveu_nada', JSON.stringify(antes) === JSON.stringify(depois), { erro: erro, igual: JSON.stringify(antes) === JSON.stringify(depois) });
    return recusa(G, modo, { t0: t0 }, pf, PAG, censo, { antes: antes, depois: depois, erro: erro, escreveu: false, idLegitimo: idLegitimo });
  }

  // (9) o depois julgado pelo diff do modo, pela cadeia de hashes e pelo rasto que fica
  const mausDif = diffEstado(antes, depois, modo);
  portao(G, 'o_estado_depois_bate_com_a_previsao_do_modo', mausDif.length === 0, { modo: modo, divergentes: mausDif, antes: { municipios: antes.municipios, concessoes: antes.concessoes, historico: antes.historico }, depois: { municipios: depois.municipios, concessoes: depois.concessoes, historico: depois.historico, operacao_ultima: depois.operacao_ultima } });
  portao(G, 'a_cadeia_de_hashes_do_historico_continua_integra', depois.cadeia.quebras.length === 0 && depois.cadeia.hashes_fora_de_64 === 0, depois.cadeia);
  portao(G, 'o_rasto_irreversivel_fica_no_banco_sem_politica_que_o_apague', depois.linhas_no_historico === antes.linhas_no_historico + 1 && depois.operacao_ultima === (modo === 'reverter' ? 'insert' : 'delete'),
    { politicas_de_apagar_o_historico: (pf.regua_viva || {}).politicas_de_apagar_o_historico, gatilho: unicosGatilhos(pf), linhas_antes: antes.linhas_no_historico, linhas_depois: depois.linhas_no_historico, operacao: depois.operacao_ultima });

  return grava(G, modo, { t0: t0 }, pf, PAG, censo, { antes: antes, depois: depois, escreveu: true, idLegitimo: idLegitimo, sql: { bytes: Buffer.byteLength(texto), chamadas: 1 } });
}

function unicosGatilhos(pf) {
  const g = ((pf || {}).banco || {}).gatilhos || [];
  return Array.from(new Set(g.filter((x) => String(x).indexOf('DELETE') !== -1)));
}

function resumoG(G) {
  const vermelhos = G.filter((g) => g.verde !== true).map((g) => g.nome);
  return { portoes: G.length, vermelhos: vermelhos, veredito: (G.length - vermelhos.length) + '/' + vermelhos.length };
}

function caminhoDoRegisto(modo) {
  return REPO + '/evidence/p304-pen59-face-b-' + modo + '-' + SUF + '.json';
}

function escreveRegisto(modo, obj) {
  const c = caminhoDoRegisto(modo);
  if (existsSync(c)) throw new Error('P304_ABORTA: o registo ' + c + ' ja existe; o nome nunca e sobrescrito (usa outro P304_SUF)');
  const r = resumoG(obj.portoes);
  obj.vermelhos = r.vermelhos;
  obj.veredito = r.veredito;
  obj.leituras = leituras;
  obj.escritas_tentadas = escritasTentadas;
  obj.em = new Date().toISOString();
  obj.ms = Date.now() - obj.t0;
  delete obj.t0;
  writeFileSync(c, JSON.stringify(obj, null, 2) + '\n');
  return { caminho: 'evidence/p304-pen59-face-b-' + modo + '-' + SUF + '.json', resumo: r };
}

function recusa(G, modo, t0, pf, PAG, censo, extra) {
  const obj = baseRegisto(modo, t0, pf, PAG, censo, G);
  obj.escreveu_banco = false;
  obj.recus_antes_da_escrita = true;
  if (extra) {
    obj.estado_antes = extra.antes || null;
    obj.estado_depois = extra.depois || null;
    obj.motivos_da_recusa = extra.motivo || null;
    obj.erro = extra.erro || null;
  }
  obj.o_que_prova = 'que a peça recusou escrever: os portões pré-escrita estão nomeados com o detalhe medido e nenhuma frase DML foi enviada';
  obj.o_que_NAO_prova = 'nada foi apagado nem reposto: 0 DELETE, 0 INSERT, 0 DDL. A face B pede OK por linha e este registo não é esse OK.';
  const w = escreveRegisto(modo, obj);
  const r = w.resumo;
  console.log('P304_RECUSA_' + modo.toUpperCase() + ' ' + r.veredito + ' · escreveu_banco=false · motivos=' + JSON.stringify(r.vermelhos));
  console.log('REGISTO ' + w.caminho);
  console.log('EMISSOR ' + PEGADA.bytes + ' ' + PEGADA.md5);
  process.exit(1);
}

function baseRegisto(modo, t0, pf, PAG, censo, G) {
  const fr = fraseDoModo(modo, flag('--ok'));
  return {
    peca: 'scripts/p304-pen59-face-b-aplica.mjs',
    emissor: { bytes: PEGADA.bytes, md5: PEGADA.md5 },
    modo: modo,
    sufixo: SUF,
    t0: t0.t0,
    frase: { modo: modo, literal_do_modo: modo === 'reverter' ? FRASES.reverter : FRASES.aplicar, dada: flag('--ok') || null, aceita: fr.ok === true, ok_origem: OK_ORIGEM },
    preflight: pf ? { caminho: flag('--preflight'), bytes: pegaSe(flag('--preflight')).bytes, md5: pegaSe(flag('--preflight')).md5, peca: pf.peca, emissor: pf.emissor, pagina: pf.pagina, modo: pf.modo, veredito: pf.veredito, vermelhos: pf.vermelhos, pagina_julgada: pf.pagina_julgada, regua_viva: pf.regua_viva, leituras: pf.leituras, escritas_tentadas: pf.escritas_tentadas } : null,
    censo: censo ? { caminho: ((pf || {}).procedencia || {}).censo || null, md5: pegaSe(((pf || {}).procedencia || {}).censo).md5, alvo: censo.alvo, vermelho_herdado: censo.vermelhos } : null,
    pagina: PAG,
    portoes: G,
  };
}

function grava(G, modo, t0, pf, PAG, censo, extra) {
  const obj = baseRegisto(modo, t0, pf, PAG, censo, G);
  obj.escreveu_banco = extra.escreveu === true;
  obj.recus_antes_da_escrita = false;
  obj.estado_antes = extra.antes;
  obj.estado_depois = extra.depois;
  obj.municipio_preservado = extra.idLegitimo;
  obj.escrita = extra.sql;
  obj.o_que_prova = 'que as duas linhas do fixture sairam do banco (ou voltaram, no modo reverter) por uma unica chamada com a pagina inteira, sob guarda e em transaccao unica, com o rasto do gatilho medido antes e depois';
  obj.o_que_NAO_prova = 'o apagamento e irreversivel como registo: o gatilho AFTER ROW acrescentou uma linha ao historico que nenhuma politica permite apagar (politicas_de_apagar_o_historico = 0 no pre-voo), e o vermelho herdado do censo ' + JSON.stringify(((censo || {}).vermelhos || [])) + ' continua a dizer que nenhuma fotografia tirada antes descreve o estado depois. Esta peca nao prova o efeito no cache do PostgREST, nem nas opcoes do seletor servido, nem em contas, escolas ou dados escolares.';
  const w = escreveRegisto(modo, obj);
  const r = w.resumo;
  console.log('P304_' + modo.toUpperCase() + ' ' + r.veredito + ' · escreveu_banco=' + obj.escreveu_banco + ' · leituras=' + leituras);
  console.log('REGISTO ' + w.caminho);
  console.log('EMISSOR ' + PEGADA.bytes + ' ' + PEGADA.md5);
  process.exit(r.vermelhos.length ? 1 : 0);
}

// ---- a conferencia: so leitura, com o registo de escrita pinado ------------------------------------------------
async function runConferencia() {
  const t0 = Date.now();
  const G = [];
  const alvoArg = flag('--conferir-de');
  let reg = null;
  const regPega = pegaSe(alvoArg);
  try { reg = JSON.parse(le(alvoArg || '—')); } catch (e) { reg = null; }
  portao(G, 'o_registo_citado_e_lido_do_disco', reg !== null && regPega.bytes > 0, { caminho: alvoArg || null, bytes: regPega.bytes });
  if (reg === null) return recusaConferencia(G, { t0: t0 });
  portao(G, 'o_registo_e_de_escrita_do_modo_aplicar', reg.modo === 'aplicar' && reg.escreveu_banco === true && reg.recus_antes_da_escrita === false,
    { modo: reg.modo, escreveu_banco: reg.escreveu_banco, recus: reg.recus_antes_da_escrita, veredito: reg.veredito });
  const pg = reg.pagina || {};
  const disco = existsSync(REPO + '/' + (pg.caminho || '—')) ? pega(pg.caminho) : { bytes: 0, md5: '' };
  portao(G, 'a_pagina_aplicada_e_a_mesma_no_disco', pg.md5 === disco.md5 && pg.bytes === disco.bytes, { no_registo: pg.md5, no_disco: disco.md5 });
  const pecaPf = (reg.preflight || {}).peca;
  const emissorPf = pegaSe(pecaPf);
  portao(G, 'o_emissor_do_preflight_pinado_bate_com_o_disco', emissorPf.md5 === ((reg.preflight || {}).emissor || {}).md5, { ficheiro: pecaPf || null, no_registo: ((reg.preflight || {}).emissor || {}).md5, no_disco: emissorPf.md5 });
  portao(G, 'o_emissor_da_peca_pinado_bate_com_o_disco', PEGADA.md5 === (reg.emissor || {}).md5, { no_registo: (reg.emissor || {}).md5, no_disco: PEGADA.md5 });

  const cv = chavesDoCenso(((reg.censo || {}).alvo) || null);
  if (!cv.ok) {
    portao(G, 'as_chaves_do_alvo_sao_lidas_do_censo', false, { causa: cv.causa });
    return recusaConferencia(G, { t0: t0 });
  }
  const idMun = cv.dados['public.' + MESA_M];
  const idGrant = cv.dados['public.' + MESA_G];
  portao(G, 'as_chaves_do_alvo_sao_lidas_do_censo', true, { municipio: idMun.slice(0, 8), concessao: idGrant.slice(0, 8) });
  const idLegitimo = reg.municipio_preservado;
  portao(G, 'o_municipio_preservado_vem_do_registo_pinado', uuidValido(idLegitimo) && idLegitimo.toLowerCase() !== idMun.toLowerCase(),
    { no_registo: idLegitimo || null, alvo_do_censo: idMun.slice(0, 8) });
  const agora = await leEstado(idGrant, idMun, idLegitimo);
  portao(G, 'as_duas_linhas_do_fixture_foram_embora', agora.concessao.presente === false && agora.municipio_do_fixture.presente === false,
    { concessao_presente: agora.concessao.presente, municipio_presente: agora.municipio_do_fixture.presente, concessoes_na_mesa: agora.concessoes, municipios_na_mesa: agora.municipios });
  const antesReg = (reg.estado_antes || {}).linhas_no_historico;
  portao(G, 'o_rasto_do_apagamento_ficou', Number.isFinite(antesReg) && agora.linhas_no_historico === antesReg + 1 && agora.operacao_ultima === 'delete',
    { linhas_no_registo: antesReg, linhas_agora: agora.linhas_no_historico, operacao_ultima: agora.operacao_ultima });
  portao(G, 'a_cadeia_de_hashes_do_historico_continua_integra', agora.cadeia.quebras.length === 0 && agora.cadeia.hashes_fora_de_64 === 0, agora.cadeia);
  const fkMedida = await qInt("select count(*)::int as n from pg_constraint where conrelid = 'public." + MESA_H + "'::regclass and confrelid = 'public." + MESA_G + "'::regclass");
  const orfas = await qInt('select count(*)::int as n from public.' + MESA_H + ' h where h.grant_id = ' + lit(idGrant) + ' and not exists (select 1 from public.' + MESA_G + ' g where g.id = h.grant_id)');
  portao(G, 'o_rasto_fica_mudo_como_referencia', fkMedida === 0 && orfas === agora.linhas_no_historico && agora.linhas_no_historico > 0,
    { fk_do_historico_para_a_concessao: fkMedida, linhas_orfas: orfas, linhas_no_historico: agora.linhas_no_historico });
  const muns = await qRows('select id::text as id, name, (select count(*) from public.schools sc where sc.municipality_id = m.id)::int as escolas from public.' + MESA_M + ' m order by name');
  const legitima = muns.filter((r) => String(r.id).toLowerCase() !== idMun.toLowerCase());
  portao(G, 'o_municipio_legitimo_e_as_escolas_estao_la', legitima.length >= 1 && agora.municipio_legitimo === true && agora.escolas_legitimas === legitima.reduce((a, r) => a + Number(r.escolas), 0),
    { municipios_fora_do_alvo: legitima.length, lidos: legitima.map((l) => String(l.name).slice(0, 24) + ':' + l.escolas), escolas_do_legitimo_no_alvo: agora.escolas_legitimas });
  const regDep = reg.estado_depois || {};
  const divergentes = ['municipios', 'concessoes', 'contas'].filter((k) => Number(regDep[k]) !== Number(agora[k]));
  portao(G, 'o_estado_depois_do_registo_e_o_de_agora', divergentes.length === 0 && Number(regDep.historico) <= agora.historico,
    { divergentes: divergentes, no_registo: { municipios: regDep.municipios, concessoes: regDep.concessoes, contas: regDep.contas, historico: regDep.historico }, agora: { municipios: agora.municipios, concessoes: agora.concessoes, contas: agora.contas, historico: agora.historico } });
  portao(G, 'as_contas_nao_foram_tocadas', Number(reg.estado_antes.contas) === agora.contas && agora.contas > 0, { no_registo_antes: (reg.estado_antes || {}).contas, agora: agora.contas });

  const obj = {
    peca: 'scripts/p304-pen59-face-b-aplica.mjs',
    emissor: { bytes: PEGADA.bytes, md5: PEGADA.md5 },
    modo: 'conferir',
    sufixo: SUF,
    conferido_de: { caminho: alvoArg, bytes: regPega.bytes, md5: regPega.md5, veredito: reg.veredito, em: reg.em },
    estado_agora: agora,
    portoes: G,
    o_que_prova: 'que neste instante as duas linhas do fixture nao estao no banco, o rasto do apagamento la esta com a cadeia de hashes integra e nem contas nem o municipio legitimo foram tocados',
    o_que_NAO_prova: 'nada foi escrito: 0 DELETE, 0 INSERT, 0 DDL. A conferencia nao devolve as linhas e nao prova o efeito no cache do PostgREST nem nas opcoes do seletor servido.',
  };
  const w = escreveRegisto('conferencia', obj);
  const r = w.resumo;
  console.log('P304_CONFERENCIA ' + r.veredito + ' · leituras=' + leituras + ' · vermelhos=' + JSON.stringify(r.vermelhos));
  console.log('REGISTO ' + w.caminho);
  console.log('EMISSOR ' + PEGADA.bytes + ' ' + PEGADA.md5);
  process.exit(r.vermelhos.length ? 1 : 0);
}

function recusaConferencia(G, t0) {
  const obj = {
    peca: 'scripts/p304-pen59-face-b-aplica.mjs',
    emissor: { bytes: PEGADA.bytes, md5: PEGADA.md5 },
    modo: 'conferir',
    sufixo: SUF,
    portoes: G,
    o_que_prova: 'que a conferencia recusou julgar sem o registo de escrita legivel',
    o_que_NAO_prova: 'nada foi escrito nem conferido',
  };
  const w = escreveRegisto('conferencia', obj);
  console.log('P304_CONFERENCIA ' + w.resumo.veredito + ' · vermelhos=' + JSON.stringify(w.resumo.vermelhos));
  console.log('REGISTO ' + w.caminho);
  console.log('EMISSOR ' + PEGADA.bytes + ' ' + PEGADA.md5);
  process.exit(1);
}

// ---- despacho ---------------------------------------------------------------------------------------------
const MODOS = [SELFTESTE, APLICAR, CONFERENCIA, REVERTER].filter((x) => x === true).length;
if (MODOS !== 1) { console.log('ABORTA: um unico modo por corrida (--selfteste | --aplicar | --conferir | --reverter)'); process.exit(2); }
if (SELFTESTE) runSelfteste();
else if (CONFERENCIA) { if (!flag('--conferir-de')) { console.log('ABORTA: --conferir exige --conferir-de <registo de aplicacao>'); process.exit(2); } await runConferencia(); }
else { if (!flag('--preflight')) { console.log('ABORTA: ' + (APLICAR ? '--aplicar' : '--reverter') + ' exige --preflight <registo do p291>'); process.exit(2); } await runVivo(APLICAR ? 'aplicar' : 'reverter'); }
