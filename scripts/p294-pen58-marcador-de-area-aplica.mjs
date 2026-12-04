#!/usr/bin/env node
// P294-PEN58-MARCADOR-DE-AREA-APLICA - o aplicador proprio da PEN-58 (o par p287: candidata/reversao do marcador
// neutro de area na restricao de dominio de bfr_municipal_access_grants.municipal_role).
//
// Porque nao o p275: a tabela TRABALHO daquele aplicador cobre as quatro pecas da familia (p266/p267/p271/p274)
// e o pre-voo daqui (p287) nao imprime linha de registo nem partilha os campos que o leitor do p275 exige; alargar
// o p275 teria mudado o emissor que os quatro registos verdes de 02/12 citam, e um aplicador novo e o caminho que
// nao apagava nenhuma prova ja assinada.
//
// A assimetria do pre-voo e declarada, nao contornada: o modo --candidata so da verde no estado de antes (quatro
// valores) e o modo --reversao so da verde no estado restaurado (os mesmos quatro). O estado de entre os dois -
// cinco valores, o marcador incluido - nao tem modo com portoes verdes, e e por isso que a sonda (--sonda, sem
// portoes, so mede o catalogo) cobre as duas faces que os portoes nao cobrem: depois de aplicar e antes de
// reverter. Aplicacao = preflight --candidata antes + sonda depois; reversao = sonda antes + preflight --reversao
// depois. Cada registo do p287 leva o banco medido na propria corrida, e o estado que esta peca mede por conta
// propria bate campo a campo contra esse banco - duas instancias independentes da mesma grandeza.
//
// O OK que autorizou esta corrida e o «ok para todos» do dono em 03/12, resposta a tabela cuja linha
// «PEN-57…61, DELETE de limpeza» exigia OK literal; as frases por objeto sao as declaradas nesta peca. A reversao
// tem frase propria e nao foi usada. Publicacao, mint, rotacao e push tem OK proprio.
//
// Uso:
//   node scripts/p294-pen58-marcador-de-area-aplica.mjs --selfteste
//   node scripts/p294-pen58-marcador-de-area-aplica.mjs --ok "aplicar PEN-58"
//   node scripts/p294-pen58-marcador-de-area-aplica.mjs --reverter --ok "reverter PEN-58"
//   P294_APL_SUF=novo distingue corridas; os sufixos do p287 derivam dele (p e q, minusculas: o p287 exige
//   [a-z0-9]+). --regista-recusa grava a recusa pre-banco.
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

const P = {
  peca: 'PEN-58',
  cand: 'scripts/p287-pen58-marcador-de-area-ddl-candidata.sql',
  rev: 'scripts/p287-pen58-marcador-de-area-ddl-reversao.sql',
  pref: 'scripts/p287-pen58-marcador-de-area-preflight.mjs',
  env: 'P287_SUF',
  prefixo: 'P287_PREFLIGHT',
  token: 'P287',
  frase: 'aplicar PEN-58',
  fraseRev: 'reverter PEN-58',
  referencia: 'evidence/p287-pen58-preflight-candidata-sm169a.json',
  fonte_do_nome_do_historico: 'scripts/p278-pen56-historico-de-concessoes-ddl-candidata.sql',
};

// As mesmas 27 classes da ficha do p287, com o valor declarado por pagina medido no --selfteste. O que o disco
// contem e medido pela varredura daqui e ainda conferido contra o censo e a varredura que o pre-voo fresco
// publica - duas instancias independentes, nunca uma lembranca.
const CLASSES = ['alter_table', 'comment', 'create_function', 'create_index', 'create_or_replace_function', 'create_policy', 'create_table', 'create_trigger', 'credencial', 'delete_from', 'drop_column', 'drop_constraint', 'drop_function', 'drop_index', 'drop_policy', 'drop_schema_ou_database', 'drop_table', 'drop_trigger', 'grant', 'grant_execute', 'insert_into', 'notify', 'revoke', 'revoke_execute', 'set_local', 'truncate', 'update_fora_de_funcao'];
const TRABALHO_BASE = { alter_table: 2, comment: 1, create_function: 0, create_index: 0, create_or_replace_function: 0, create_policy: 0, create_table: 0, create_trigger: 0, credencial: 0, delete_from: 0, drop_column: 0, drop_constraint: 1, drop_function: 0, drop_index: 0, drop_policy: 0, drop_schema_ou_database: 0, drop_table: 0, drop_trigger: 0, grant: 0, grant_execute: 0, insert_into: 0, notify: 1, revoke: 0, revoke_execute: 0, set_local: 2, truncate: 0, update_fora_de_funcao: 0 };
const TRABALHO = { candidata: TRABALHO_BASE, reversao: TRABALHO_BASE };
const ZEROS = CLASSES.filter((k) => TRABALHO_BASE[k] === 0);
// O pre-voo do p287 emite 16 portoes nas duas paginas; o limiar fica abaixo do medido e acima de zero, para um
// registo de zero portoes nunca passar por verde. O numero e medicao do instante e vai ao registo.
const MINIMO_PORTOES = 6;

const ASPA = String.fromCharCode(39);
const normal = (t) => String(t).replace(/\s+/g, ' ').trim();
const so_codigo = (t) => String(t).split('\n').map((l) => (l.trim().startsWith('--') ? '' : l)).join('\n');
const sem_corpos = (t) => so_codigo(t).replace(/\$[a-z0-9_]*\$[\s\S]*?\$[a-z0-9_]*\$/g, ' CORPO_DE_FUNCAO ');
// A palavra e os prefixos sensiveis compoem-se em tempo de execucao: escritos inteiros, este ficheiro passaria a
// ser ele proprio um portador para a peneira de portadores. A forma e a uniao das duas familias desta casa, como
// o varredura do p287 declara no campo forma_de_credencial.
const PALAVRA_SENSIVEL = ['service', 'role'].join('_');
const RE_CREDENCIAL = new RegExp('ey' + 'J[\\w-]{10,}|' + 'postgres' + ':' + "[^'\"\\s]{6,}|" + PALAVRA_SENSIVEL + '|pass' + 'word|se' + 'nha|api' + '_key|apikey', 'gi');
const perigos = (t) => {
  const limpo = sem_corpos(t);
  const nu = so_codigo(t).replace(/[^\n]*\bNOMES:[^\n]*/g, '');
  const c = (re, alvo) => ((alvo || limpo).match(re) || []).length;
  return {
    alter_table: c(/^\s*ALTER\s+TABLE/gim),
    comment: c(/^\s*COMMENT\s+ON/gim),
    create_function: c(/^\s*CREATE\s+FUNCTION/gim),
    create_index: c(/^\s*CREATE\s+(UNIQUE\s+)?INDEX/gim),
    create_or_replace_function: c(/^\s*CREATE\s+OR\s+REPLACE\s+FUNCTION/gim),
    create_policy: c(/^\s*CREATE\s+POLICY/gim),
    create_table: c(/^\s*CREATE\s+TABLE/gim),
    create_trigger: c(/^\s*CREATE\s+(OR\s+REPLACE\s+)?TRIGGER/gim),
    credencial: c(RE_CREDENCIAL, nu),
    delete_from: c(/^\s*DELETE\s+FROM/gim),
    drop_column: c(/\bDROP\s+COLUMN\b/gi),
    drop_constraint: c(/\bDROP\s+CONSTRAINT\b/gi),
    drop_function: c(/^\s*DROP\s+FUNCTION/gim),
    drop_index: c(/^\s*DROP\s+INDEX/gim),
    drop_policy: c(/^\s*DROP\s+POLICY/gim),
    drop_schema_ou_database: c(/^\s*DROP\s+(DATABASE|SCHEMA)/gim),
    drop_table: c(/^\s*DROP\s+TABLE/gim),
    drop_trigger: c(/^\s*DROP\s+TRIGGER/gim),
    grant: c(/^\s*GRANT\s+/gim),
    grant_execute: c(/^\s*GRANT\s+EXECUTE/gim),
    insert_into: c(/^\s*INSERT\s+INTO/gim),
    notify: c(/^NOTIFY pgrst, 'reload schema';$/gm),
    revoke: c(/^\s*REVOKE\s+/gim),
    revoke_execute: c(/^\s*REVOKE\s+EXECUTE/gim),
    set_local: c(/^\s*SET\s+LOCAL/gim),
    truncate: c(/^\s*TRUNCATE/gim),
    update_fora_de_funcao: c(/^\s*UPDATE\s+/gim),
    begin: c(/^BEGIN;$/gm),
    commit: c(/^COMMIT;$/gm),
  };
};
const linhasDeCodigo = (t) => t.split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('--'));
const transacaoUnica = (t) => { const L = linhasDeCodigo(t); return L.length >= 2 && L[0] === 'BEGIN;' && L[L.length - 1] === 'COMMIT;' && L.filter((l) => l === 'BEGIN;').length === 1 && L.filter((l) => l === 'COMMIT;').length === 1; };
const nomesDePublic = (t) => [...new Set((sem_corpos(t).match(/\bpublic\s*\.\s*[a-z_][a-z0-9_]*/gi) || []).map((s) => s.toLowerCase().replace(/public\s*\.\s*/, '')))].sort();
const nomeSeguro = (n) => /^[a-z][a-z0-9_]*$/.test(String(n || ''));

// ---- o leitor do dominio: a mesma forma que o pre-voo do p287 usa, para que as duas instancias leiam o mesmo
// ---- catalogo com a mesma regua. Nada do que a regra compara se dactilografa: a coluna vem da propria definicao.
const ESQUELETO = /^CHECK \(\(([a-z_]+) = ANY \(ARRAY\[(.*)\]\)\)\)$/;
const leDominio = (def) => {
  const m = ESQUELETO.exec(normal(def));
  if (!m) throw new Error('P294_ABORTA: forma do dominio fora do esperado: ' + normal(def).slice(0, 90));
  const partes = m[2].split(',').map(normal).filter(Boolean);
  const valores = [];
  const tipos = [];
  for (const p of partes) {
    const q = /^'((?:[^']|'')*)'::([a-z_ ]+)$/.exec(p);
    if (!q) throw new Error('P294_ABORTA: elemento do dominio fora da forma valor::tipo: ' + p.slice(0, 40));
    valores.push(q[1].split(ASPA + ASPA).join(ASPA));
    tipos.push(q[2]);
  }
  if (!valores.length) throw new Error('P294_ABORTA: dominio vazio');
  return { coluna: m[1], valores, tipos: [...new Set(tipos)] };
};

// ---- leitores da saida do p287 -------------------------------------------------------------------------------
const leVeredicto = (modo, saida) => {
  const L = String(saida || '').split('\n');
  const pega = (re) => { for (const l of L) { const m = re.exec(l); if (m) return { m, l }; } return null; };
  const etiqueta = modo === 'reversao' ? 'REVERSAO' : 'CANDIDATA';
  const hv = pega(new RegExp('^' + P.prefixo + '_(CANDIDATA|REVERSAO) (\\d+)/(\\d+)\\b'));
  const hr = pega(/^P287_PREFLIGHT_VERMELHO (.*)$/);
  let vermelhos = [];
  if (hr) vermelhos = hr.m[1].split(',').map((s) => s.trim()).filter(Boolean);
  const linha = String((hv ? hv.l : L.find((l) => l.includes(P.prefixo))) || '').slice(0, 300);
  if (!hv) return { verde: false, leu: false, portoes: null, nao_verdes: null, vermelhos, registo: null, linha, modo_bate: false };
  return {
    verde: hv.m[1] === etiqueta && Number(hv.m[3]) === 0 && Number(hv.m[2]) >= MINIMO_PORTOES && vermelhos.length === 0,
    leu: true, portoes: Number(hv.m[2]), nao_verdes: Number(hv.m[3]), vermelhos, registo: null, linha, modo_bate: hv.m[1] === etiqueta,
  };
};
const leSonda = (saida) => {
  const fim = /^P287_SONDA_FIM leituras=(\d+) escritas=(\d+) ms=(\d+)/m.exec(String(saida || ''));
  return {
    verde: !!fim, leu: !!fim,
    leituras: fim ? Number(fim[1]) : null, escritas: fim ? Number(fim[2]) : null,
    linha: String((String(saida || '').split('\n').find((l) => l.includes('P287_SONDA_FIM'))) || '').slice(0, 200),
    registo: null, modo_bate: true,
  };
};
const caminhoDoRegistoDoP287 = (modo, suf) => join(REPO, `evidence/p287-pen58-preflight-${modo}-${suf}.json`);
const correPreflight = (modo, suf) => {
  const args = [caminhoReal(P.pref), modo === 'sonda' ? '--sonda' : (modo === 'reversao' ? '--reversao' : '--candidata')];
  const r = spawnSync(process.execPath, args, { cwd: REPO, encoding: 'utf8', timeout: 300000, env: { ...process.env, [P.env]: suf } });
  const saida = String(r.stdout || '') + String(r.stderr || '');
  const caminho = caminhoDoRegistoDoP287(modo, suf);
  const existe = existsSync(caminho);
  let j = null;
  if (existe) { try { j = JSON.parse(readFileSync(caminho, 'utf8')); } catch { j = null; } }
  const leitura = modo === 'sonda' ? leSonda(saida) : leVeredicto(modo, saida);
  const bancoBom = !!(j && j.banco && Array.isArray(j.banco.dominio_na_ordem_viva) && j.banco.dominio_na_ordem_viva.length);
  return { ...leitura, codigo: r.status, json: j, registo: existe ? caminho : null, registo_existe: existe, banco_bom: bancoBom, tempo_esgotado: !!r.error && /ETIMEDOUT|timed out/i.test(String(r.error.code || r.error.message)) };
};

// ---- o pin do estado contra o banco que o registo do p287 mediu na propria corrida --------------------------
const bateBanco = (banco, est) => {
  if (!banco || !est) return null;
  const partes = {
    dominio: JSON.stringify(banco.dominio_na_ordem_viva) === JSON.stringify(est.dominio.valores),
    comentario: banco.comentario_vivo === null ? est.comentario === null : normal(banco.comentario_vivo) === est.comentario,
    linhas: Number(banco.linhas) === est.linhas_mesa + est.linhas_historico,
    restricoes: Number(banco.restricoes_da_mesa) === est.restricoes,
    validada: banco.validada === true ? est.validada === true : true,
    def: normal(String(banco.def_crua)) === est.def_normalizada,
  };
  return { partes, todas: Object.values(partes).every(Boolean) };
};
const fichasDoRegisto = (j) => {
  const f = (j && j.fichas) || {};
  const um = (k) => (f[k] ? { bytes: Number(f[k].bytes), md5: String(f[k].md5 || '') } : null);
  return { candidata: um('candidata'), reversao: um('reversao') };
};
const conferePegada = (ficha, texto) => !!ficha && ficha.md5 === md5(texto) && ficha.bytes === Buffer.byteLength(texto, 'utf8');
const nomeDoHistorico = (() => {
  const t = readFileSync(caminhoReal(P.fonte_do_nome_do_historico), 'utf8');
  const m = t.match(/create table(?: if not exists)?\s+(?:public\.)?([a-z_]+)/i);
  if (!m) throw new Error('P294_ABORTA: o nome da mesa de historico nao se leu da DDL que a cria');
  return m[1];
})();

// ---- selfteste offline (0 chamadas ao banco) ---------------------------------------------------------------
const selfteste = () => {
  const casos = [];
  const c = (nome, ok, detalhe) => casos.push({ nome, verde: !!ok, ...(detalhe ? { detalhe } : {}) });
  c('frases_sao_duas_distintas_e_nenhuma_e_ok_solto', [P.frase, P.fraseRev].every((f) => typeof f === 'string' && f.length > 0 && f !== 'ok') && new Set([P.frase, P.fraseRev]).size === 2 && P.frase === 'aplicar PEN-58' && P.fraseRev !== P.frase);
  c('todos_os_ficheiros_existem_em_disco', [P.cand, P.rev, P.pref, P.referencia, P.fonte_do_nome_do_historico, './scripts/c2-lib.mjs'].every((f) => existsSync(caminhoReal(f))));
  c('o_nome_do_historico_le_se_da_ddl_que_o_cria', nomeSeguro(nomeDoHistorico));
  // cada classe tem um caso positivo e um caso negativo (prosa comentada), para nenhum verde vir de regua morta
  const amostras = {
    alter_table: 'ALTER TABLE public.t ADD COLUMN a int;',
    comment: "COMMENT ON COLUMN public.t.a IS 'x';",
    create_function: 'CREATE FUNCTION f() RETURNS int LANGUAGE sql AS $$ SELECT 1; $$;',
    create_index: 'CREATE UNIQUE INDEX i ON public.t (a);',
    create_or_replace_function: 'CREATE OR REPLACE FUNCTION f() RETURNS int AS $$ SELECT 1; $$ LANGUAGE sql;',
    create_policy: 'CREATE POLICY p ON public.t FOR SELECT USING (true);',
    create_table: 'CREATE TABLE public.t (a int);',
    create_trigger: 'CREATE TRIGGER trg AFTER INSERT ON public.t FOR EACH ROW EXECUTE FUNCTION public.f();',
    credencial: "select '" + PALAVRA_SENSIVEL + "'",
    delete_from: 'DELETE FROM public.t;',
    drop_column: 'ALTER TABLE public.t DROP COLUMN a;',
    drop_constraint: 'ALTER TABLE public.t DROP CONSTRAINT c;',
    drop_function: 'DROP FUNCTION public.f();',
    drop_index: 'DROP INDEX public.i;',
    drop_policy: 'DROP POLICY p ON public.t;',
    drop_schema_ou_database: 'DROP SCHEMA public;',
    drop_table: 'DROP TABLE public.t;',
    drop_trigger: 'DROP TRIGGER trg ON public.t;',
    grant: 'GRANT SELECT ON public.t TO authenticated;',
    grant_execute: 'GRANT EXECUTE ON FUNCTION public.f() TO authenticated;',
    insert_into: 'INSERT INTO public.t VALUES (1);',
    notify: "NOTIFY pgrst, 'reload schema';",
    revoke: 'REVOKE SELECT ON public.t FROM authenticated;',
    revoke_execute: 'REVOKE EXECUTE ON FUNCTION public.f() FROM authenticated;',
    set_local: "SET LOCAL statement_timeout = '120s';\nSET LOCAL lock_timeout = '10s';",
    truncate: 'TRUNCATE public.t;',
    update_fora_de_funcao: 'UPDATE public.t SET a = 1;',
  };
  for (const [nome, amostra] of Object.entries(amostras)) {
    c('classe_' + nome + '_dispara', perigos(amostra)[nome] >= 1, perigos(amostra)[nome]);
    c('classe_' + nome + '_nao_dispara_em_prosa', perigos(amostra.split('\n').map((l) => '-- ' + l).join('\n'))[nome] === 0);
  }
  c('create_or_replace_nao_e_create_function', perigos(amostras.create_or_replace_function).create_function === 0 && perigos(amostras.create_function).create_or_replace_function === 0);
  c('grant_execute_e_grant_mas_so_o_execute_na_regua_execute', perigos(amostras.grant_execute).grant >= 1 && perigos(amostras.grant_execute).grant_execute === 1);
  c('drop_trigger_nao_e_drop_table', perigos(amostras.drop_trigger).drop_table === 0 && perigos(amostras.drop_table).drop_trigger === 0);
  c('drop_constraint_nao_e_drop_column', perigos(amostras.drop_constraint).drop_column === 0 && perigos(amostras.drop_column).drop_constraint === 0);
  c('corpo_de_funcao_fora_da_contagem_de_statements', perigos('CREATE OR REPLACE FUNCTION f() RETURNS trigger AS $fn$ BEGIN INSERT INTO public.t VALUES (1); UPDATE public.u SET a = 1; CREATE TABLE public.v (a int); END; $fn$ LANGUAGE plpgsql;').insert_into === 0 && perigos('CREATE OR REPLACE FUNCTION f() RETURNS trigger AS $fn$ BEGIN INSERT INTO public.t VALUES (1); END; $fn$ LANGUAGE plpgsql;').update_fora_de_funcao === 0 && perigos('CREATE OR REPLACE FUNCTION f() RETURNS trigger AS $fn$ BEGIN CREATE TABLE public.v (a int); END; $fn$ LANGUAGE plpgsql;').create_table === 0);
  c('begin_commit_contam_uma_vez_por_linha', perigos('BEGIN;\nSELECT 1;\nCOMMIT;').begin === 1 && perigos('BEGIN;\nSELECT 1;\nCOMMIT;').commit === 1 && perigos('SELECT 1;').begin === 0);
  c('notify_so_na_forma_exata', perigos("NOTIFY pgrst, 'reload config';").notify === 0 && perigos("NOTIFY pgrst, 'reload schema';").notify === 1);
  c('a_linha_NOMES_fica_fora_da_regua_de_credencial', perigos('-- NOMES: ' + ('pass' + 'word') + ' = ' + ASPA + 'abc123456' + ASPA + '\nSELECT 1;').credencial === 0 && perigos("select '" + PALAVRA_SENSIVEL + "'").credencial === 1);
  c('transacao_unica_mede_posicao_e_unicidade', transacaoUnica('BEGIN;\nSELECT 1;\nCOMMIT;\n-- prosa final\n') === true && transacaoUnica('BEGIN;\nCOMMIT;\nSELECT 1;\nCOMMIT;') === false && transacaoUnica('SELECT 1;\nBEGIN;\nCOMMIT;') === false);
  // o leitor do dominio: forma, ordem, coluna e as quatro formas que tem de recusar
  const domBom = leDominio("CHECK ((municipal_role = ANY (ARRAY['autorizado'::text, 'equipe_administrativa'::text])))");
  c('leitor_de_dominio_devolve_coluna_valores_e_ordem', domBom.coluna === 'municipal_role' && domBom.valores.join(',') === 'autorizado,equipe_administrativa' && domBom.tipos.join(',') === 'text');
  const recusaDominio = (def, agulha) => { try { leDominio(def); return false; } catch (e) { return String(e.message).includes(agulha); } };
  c('leitor_de_dominio_recusa_forma_estranha', recusaDominio('CHECK ((x = ANY (municipal_role_enum[])))', 'forma do dominio'));
  c('leitor_de_dominio_recusa_elemento_sem_tipo', recusaDominio("CHECK ((x = ANY (ARRAY['a'])))", 'elemento do dominio'));
  c('leitor_de_dominio_recusa_array_vazio', recusaDominio('CHECK ((x = ANY (ARRAY[])))', 'dominio vazio'));
  // os dois ficheiros em disco batem com a tabela TRABALHO, com os zeros, com begin/commit e com um alcance fechado
  const medidos = {};
  for (const lado of ['candidata', 'reversao']) {
    const caminho = lado === 'candidata' ? P.cand : P.rev;
    const t = readFileSync(caminhoReal(caminho), 'utf8');
    const pj = perigos(t);
    const nomes = nomesDePublic(t);
    const drops = [...new Set((sem_corpos(t).match(/\bDROP\s+CONSTRAINT\s+(?:IF\s+EXISTS\s+)?([a-z0-9_]+)/gi) || []).map((s) => s.toLowerCase().replace(/^drop\s+constraint\s+(if\s+exists\s+)?/, '')))];
    const adds = [...new Set((sem_corpos(t).match(/\bADD\s+CONSTRAINT\s+([a-z0-9_]+)/gi) || []).map((s) => s.toLowerCase().replace(/^add\s+constraint\s+/, '')))];
    medidos[lado] = { caminho, bytes: Buffer.byteLength(t, 'utf8'), md5: md5(t), classes: Object.fromEntries(CLASSES.map((k) => [k, pj[k]])), begin: pj.begin, commit: pj.commit, nomes, drops, adds, transacao_unica: transacaoUnica(t) };
    c('trabalho_declara_o_disco_' + lado, CLASSES.every((k) => pj[k] === TRABALHO[lado][k]), Object.fromEntries(CLASSES.map((k) => [k, pj[k] + '/' + TRABALHO[lado][k]])));
    c('zeros_sem_trabalho_' + lado, ZEROS.every((k) => pj[k] === 0), Object.fromEntries(ZEROS.filter((k) => pj[k] !== 0).map((k) => [k, pj[k]])));
    c('pagina_tem_uma_unica_transacao_' + lado, transacaoUnica(t) === true && pj.begin === 1 && pj.commit === 1 && pj.set_local === 2);
    c('pagina_em_disco_so_nomeia_uma_mesa_' + lado, nomes.length === 1 && nomes.every(nomeSeguro), nomes);
    c('pagina_em_disco_drop_e_add_uma_restricao_igual_' + lado, drops.length === 1 && adds.length === 1 && drops[0] === adds[0], { drops, adds });
    c('extrator_de_nomes_apanha_mesa', JSON.stringify(nomesDePublic('CREATE TABLE public.aa (a int);\nSELECT public.ff();')) === JSON.stringify(['aa', 'ff']));
  }
  c('as_duas_paginas_nomeiam_a_mesma_mesa_e_a_mesma_restricao', medidos.candidata.nomes.join(',') === medidos.reversao.nomes.join(',') && medidos.candidata.drops[0] === medidos.reversao.drops[0], { mesa: medidos.candidata.nomes, restricao: medidos.candidata.drops });
  // fixtures do leitor de veredicto: a forma que o p287 emite e as falhas que tem de apanhar
  const g = leVeredicto('candidata', 'P287_PREFLIGHT_CANDIDATA 16/0 · leituras=10 escritas=0 · dominio=4 marcador=autorizado\n');
  c('leitor_verde_le_portoes', g.verde === true && g.portoes === 16 && g.nao_verdes === 0 && g.vermelhos.length === 0, g);
  const r = leVeredicto('candidata', 'P287_PREFLIGHT_CANDIDATA 16/1 · leituras=10 escritas=0\nP287_PREFLIGHT_VERMELHO o_estado_do_banco_e_o_do_modo_pedido\n');
  c('leitor_vermelho_le_a_lista', r.verde === false && r.leu === true && r.nao_verdes === 1 && r.vermelhos.length === 1 && r.vermelhos[0].startsWith('o_estado'), r);
  const mt = leVeredicto('candidata', 'P287_PREFLIGHT_REVERSAO 16/0\n');
  c('leitor_modo_trocado_nao_passa', mt.verde === false && mt.modo_bate === false);
  const sr = leVeredicto('candidata', '');
  c('leitor_sem_linha_nao_passa', sr.verde === false && sr.leu === false && sr.portoes === null);
  const pm = leVeredicto('candidata', 'P287_PREFLIGHT_CANDIDATA 4/0\n');
  c('portoes_abaixo_do_minimo_nao_passam', pm.verde === false && pm.portoes === 4);
  const vf = leVeredicto('candidata', 'P287_PREFLIGHT_CANDIDATA 16/0\nP287_PREFLIGHT_VERMELHO um_portao_sem_marca\n');
  c('lista_de_vermelhos_impede_verde_falso', vf.verde === false && vf.vermelhos.length === 1);
  const s1 = leSonda('P287_SONDA_FIM leituras=10 escritas=0 ms=2750\n');
  c('leitor_de_sonda_le_o_fim', s1.verde === true && s1.leituras === 10 && s1.escritas === 0);
  const s2 = leSonda('P287_SONDA dominio=4\n');
  c('leitor_de_sonda_sem_fim_nao_passa', s2.verde === false && s2.leu === false);
  // o pin do banco: partes certas batem, cada desvio bate uma parte so
  const estAmostra = { dominio: { valores: ['a', 'b'] }, comentario: null, linhas_mesa: 1, linhas_historico: 1, restricoes: 8, validada: true, def_normalizada: "CHECK ((x = ANY (ARRAY['a'::text, 'b'::text])))" };
  const bancoAmostra = { dominio_na_ordem_viva: ['a', 'b'], comentario_vivo: null, linhas: 2, restricoes_da_mesa: 8, validada: true, def_crua: "CHECK ((x = ANY (ARRAY['a'::text, 'b'::text])))" };
  const b1 = bateBanco(bancoAmostra, estAmostra);
  c('bateBanco_verde_no_corpo_certo', b1 && b1.todas === true && Object.keys(b1.partes).length === 6);
  c('bateBanco_apanha_cada_desvio', bateBanco({ ...bancoAmostra, dominio_na_ordem_viva: ['b', 'a'] }, estAmostra).partes.dominio === false && bateBanco({ ...bancoAmostra, linhas: 3 }, estAmostra).partes.linhas === false && bateBanco({ ...bancoAmostra, comentario_vivo: 'texto' }, estAmostra).partes.comentario === false && bateBanco({ ...bancoAmostra, restricoes_da_mesa: 9 }, estAmostra).partes.restricoes === false && bateBanco({ ...bancoAmostra, validada: false }, { ...estAmostra, validada: true }).partes.validada === true && bateBanco({ ...bancoAmostra, def_crua: 'CHECK ((x = ANY (ARRAY[' + ASPA + 'a' + ASPA + '::text])))' }, estAmostra).partes.def === false);
  // o pino do origem: o registo versionado tem de certificar os bytes que estao em disco e ser verde em candidata
  const ref = JSON.parse(readFileSync(caminhoReal(P.referencia), 'utf8'));
  const fichasRef = fichasDoRegisto(ref);
  c('registo_de_referencia_certifica_os_bytes_em_disco', conferePegada(fichasRef.candidata, readFileSync(caminhoReal(P.cand), 'utf8')) && conferePegada(fichasRef.reversao, readFileSync(caminhoReal(P.rev), 'utf8')), fichasRef);
  c('registo_de_referencia_e_verde_em_candidata_com_escritas_zero', ref.veredito === '16/0' && ref.portoes.length === 16 && ref.escritas_tentadas === 0, { veredito: ref.veredito, escritas: ref.escritas_tentadas });
  c('o_minimo_de_portoes_fica_abaixo_do_medido_no_origem', MINIMO_PORTOES <= ref.portoes.length, { minimo: MINIMO_PORTOES, medido: ref.portoes.length });
  // os nomes da ficha: gramatica, marcador dentro da candidata e fora da reversao
  const nRef = ((ref.fichas || {}).candidata || {}).nomes || {};
  const addCand = ((ref.fichas || {}).candidata || {}).add || {};
  const addRev = ((ref.fichas || {}).reversao || {}).add || {};
  c('nomes_da_ficha_com_gramatica_de_identificador', nomeSeguro(nRef.mesa) && nomeSeguro(nRef.restricao) && nomeSeguro(nRef.marcador_novo) && String(nRef.marcador_novo).split(',').length === 1, nRef);
  c('o_marcador_entra_na_candidata_e_sai_na_reversao', Array.isArray(addCand.valores) && addCand.valores.includes(nRef.marcador_novo) && addCand.valores.length === 5 && Array.isArray(addRev.valores) && !addRev.valores.includes(nRef.marcador_novo) && addRev.valores.length === 4, { cand: addCand.valores, rev: addRev.valores, marcador: nRef.marcador_novo });
  c('a_ordem_viva_da_ficha_tem_os_quatro_legados', String(nRef.ordem_viva || '').split(',').length === 4 && String(nRef.ordem_viva || '').split(',').every((v) => addRev.valores.includes(v)), nRef.ordem_viva);
  const boas = casos.filter((x) => x.verde).length;
  const out = {
    programa: 'scripts/p294-pen58-marcador-de-area-aplica.mjs', selfteste: true, em: new Date().toISOString(), emissor_bytes: EU.length, emissor_md5: md5(EU),
    escrito_no_banco: false, chamadas_de_escrita: 0, leituras: 0, casos, medidos,
    origem_do_censo: (() => { const c = (ref.fichas.candidata.censo || {}); const v = (ref.fichas.candidata.varredura || {}); return { registo: P.referencia, fichas_com_27_classes: CLASSES.length, censo_bate_varredura_na_ficha: CLASSES.every((k) => c[k] === v[k]) && CLASSES.length === Object.keys(c).length && CLASSES.length === Object.keys(v).length, censo_medido_na_ficha: Object.fromEntries(CLASSES.map((k) => [k, c[k]])), varredura_medida_na_ficha: Object.fromEntries(CLASSES.map((k) => [k, v[k]])) }; })(),
    veredito: boas === casos.length ? `P294_SELFTESTE ${casos.length}/0` : `P294_SELFTESTE_VERMELHO ${casos.length - boas}`,
  };
  console.log(JSON.stringify(out, null, 1));
  return boas === casos.length;
};
if (tem('selfteste')) { process.exit(selfteste() ? 0 : 1); }

// ---- recusa (aborta antes de qualquer chamada ao banco) ----------------------------------------------------
const MODO = tem('reverter') ? 'reversao' : 'aplicacao';
const LADO = MODO === 'reversao' ? 'reversao' : 'candidata';
const FACE_ANTES = MODO === 'reversao' ? 'sonda' : LADO;
const FACE_DEPOIS = MODO === 'reversao' ? 'reversao' : 'sonda';
let OUT = null;
const recusa = (motivos, extra) => {
  const corpo = { programa: 'scripts/p294-pen58-marcador-de-area-aplica.mjs', emissor_bytes: EU.length, emissor_md5: md5(EU), peca: P.peca, modo: MODO, em: new Date().toISOString(), escrito_no_banco: false, aplicado: false, chamadas_de_escrita: 0, motivos_de_recusa: motivos, ...(extra || {}) };
  if (tem('regista-recusa')) {
    const p = join(REPO, `evidence/p294-pen58-recusa-${MODO}-${Date.now()}.json`);
    writeFileSync(p, JSON.stringify(corpo, null, 2) + '\n');
    corpo.registo = p;
  }
  console.log('RECUSADO · ' + MODO + ' · ' + JSON.stringify(motivos));
  if (corpo.registo) console.log('registo ' + corpo.registo);
  process.exit(2);
};

const okArg = flag('ok');
const FRASE = MODO === 'reversao' ? P.fraseRev : P.frase;
const FRASE_OUTRO_MODO = MODO === 'reversao' ? P.frase : P.fraseRev;
if (okArg === null) recusa([`falta --ok com a frase literal deste modo (${FRASE}); sem frase, nada e escrito`]);
if (okArg !== FRASE) recusa([
  `--ok nao e a frase certificada deste modo; esperado exatamente "${FRASE}"`,
  ...(okArg === FRASE_OUTRO_MODO ? [`a frase "${okArg}" pertence ao outro modo desta peca: aplicar e reverter sao OKs distintos`] : []),
]);
if (tem('peca') && flag('peca') !== P.peca) recusa(['este aplicador so serve a PEN-58; --peca pedido: ' + flag('peca')]);

const faltam = [P.pref, P.cand, P.rev, P.referencia, P.fonte_do_nome_do_historico].filter((f) => !existsSync(caminhoReal(f)));
if (faltam.length) recusa(['ficheiro da peca nao existe em disco: ' + faltam.join(', ')]);
const txtCand = readFileSync(caminhoReal(P.cand), 'utf8');
const txtRev = readFileSync(caminhoReal(P.rev), 'utf8');
const txtAlvo = LADO === 'reversao' ? txtRev : txtCand;
const pjCand = perigos(txtCand), pjRev = perigos(txtRev);
const pjAlvo = LADO === 'reversao' ? pjRev : pjCand;

const ofensas = [];
for (const [lado, pj] of [['candidata', pjCand], ['reversao', pjRev]]) for (const z of ZEROS) if (pj[z] !== 0) ofensas.push(lado + '.' + z + '=' + pj[z]);
if (ofensas.length) recusa(['varredura de perigos: classe sem trabalho legitimo nesta peca: ' + ofensas.join(', ')]);
const desvios = CLASSES.filter((k) => pjAlvo[k] !== TRABALHO[LADO][k]).map((k) => `${k}=${pjAlvo[k]} (esperado ${TRABALHO[LADO][k]})`);
const desviosContra = CLASSES.filter((k) => (LADO === 'reversao' ? pjCand : pjRev)[k] !== TRABALHO[LADO === 'reversao' ? 'candidata' : 'reversao'][k]).map((k) => `${k}=${(LADO === 'reversao' ? pjCand : pjRev)[k]} (esperado ${TRABALHO[LADO === 'reversao' ? 'candidata' : 'reversao'][k]})`);
if (desvios.length || desviosContra.length) recusa(['o SQL em disco nao e o censo declarado para esta pagina', ...(desvios.length ? ['alvo: ' + desvios.join(', ')] : []), ...(desviosContra.length ? ['contra: ' + desviosContra.join(', ')] : [])]);
if (!transacaoUnica(txtAlvo)) recusa(['o SQL deste modo nao e uma transacao unica: primeiro statement BEGIN;, ultimo COMMIT;']);
if (!transacaoUnica(LADO === 'reversao' ? txtCand : txtRev)) recusa(['o SQL da pagina de volta nao e uma transacao unica']);
if (pjCand.begin !== 1 || pjCand.commit !== 1 || pjRev.begin !== 1 || pjRev.commit !== 1) recusa(['BEGIN; e COMMIT; tem de valer uma cada por pagina', { cand: [pjCand.begin, pjCand.commit], rev: [pjRev.begin, pjRev.commit] }]);

const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
const SUF_BASE = (process.env.P294_APL_SUF || stamp.toLowerCase());
if (!/^[a-z0-9]+$/.test(SUF_BASE)) recusa(['o sufixo do aplicador nao respeita [a-z0-9]+: ' + SUF_BASE]);
const SUF_ANTES = SUF_BASE + 'p';
const SUF_DEPOIS = SUF_BASE + 'q';
OUT = join(REPO, `evidence/p294-pen58-aplica-${MODO}-${stamp}.json`);
if (existsSync(OUT)) recusa(['o artefacto desta execucao ja existe: ' + OUT + ' - de um relogio novo']);

const bancoDoRegisto = (j) => {
  const b = (j && j.banco) || {};
  return {
    dominio_na_ordem_viva: b.dominio_na_ordem_viva || [],
    comentario_vivo: b.comentario_vivo === undefined ? undefined : b.comentario_vivo,
    linhas: Number(b.linhas), restricoes_da_mesa: Number(b.restricoes_da_mesa),
    validada: !!b.validada, def_crua: String(b.def_crua || ''),
  };
};
const regBancoParaBaixo = (b) => ({ dominio_na_ordem_viva: b.dominio_na_ordem_viva, comentario_vivo: b.comentario_vivo, linhas: b.linhas, restricoes_da_mesa: b.restricoes_da_mesa, validada: b.validada, def_crua: b.def_crua });

const t0 = Date.now();
const reg = {
  programa: 'scripts/p294-pen58-marcador-de-area-aplica.mjs', emissor_bytes: EU.length, emissor_md5: md5(EU),
  peca: P.peca, modo: MODO, em: new Date().toISOString(), sufixo_do_registo: SUF_BASE, sufixos_do_preflight: { antes: SUF_ANTES, depois: SUF_DEPOIS },
  ok_literal_usado: okArg, frase_certificada: FRASE, frase_do_outro_modo_nao_autoriza: FRASE_OUTRO_MODO,
  ok_origem: '«ok para todos» do dono em 03/12, resposta a tabela cuja linha «PEN-57…61, DELETE de limpeza» exigia OK literal; as frases por objeto sao as declaradas nesta peca; a frase da reversao nao foi usada',
  ficheiros: {
    candidata: { caminho: P.cand, bytes: Buffer.byteLength(txtCand, 'utf8'), md5: md5(txtCand) },
    reversao: { caminho: P.rev, bytes: Buffer.byteLength(txtRev, 'utf8'), md5: md5(txtRev) },
    preflight: { caminho: P.pref, bytes: Buffer.byteLength(readFileSync(caminhoReal(P.pref), 'utf8'), 'utf8') },
    referencia: { caminho: P.referencia },
  },
  varredura: { candidata: Object.fromEntries(CLASSES.map((k) => [k, pjCand[k]])), reversao: Object.fromEntries(CLASSES.map((k) => [k, pjRev[k]])), trabalho_declarado: TRABALHO, zeros: ZEROS },
  leituras_de_estado: 0, chamadas_de_escrita: 0,
};

let erroDeEscrita = null, erroDeRuntime = null, escreveuBanco = false;
try {
  const pre = correPreflight(FACE_ANTES, SUF_ANTES);
  reg.fresco_antes = { face: FACE_ANTES, veredito: pre.linha, portoes: pre.portoes, nao_verdes: pre.nao_verdes, vermelhos: pre.vermelhos, verde: pre.verde, registo: pre.registo, tempo_esgotado: !!pre.tempo_esgotado };
  if (!pre.verde) recusa(['o pre-voo fresco da face ' + FACE_ANTES + ' nao deu verde: ' + (pre.linha || 'sem linha de veredito')], { fresco_antes: reg.fresco_antes });
  if (!pre.registo_existe || !pre.banco_bom) recusa(['o pre-voo fresco da face ' + FACE_ANTES + ' nao devolveu registo com banco legivel'], { fresco_antes: reg.fresco_antes });
  const fj = fichasDoRegisto(pre.json);
  reg.fresco_antes.escritas_tentadas = Number(pre.json.escritas_tentadas);
  reg.fresco_antes.banco = regBancoParaBaixo(bancoDoRegisto(pre.json));
  if (FACE_ANTES === LADO) {
    reg.fresco_antes.fichas = fj;
    if (!conferePegada(fj.candidata, txtCand) || !conferePegada(fj.reversao, txtRev)) {
      recusa(['o md5/bytes dos SQL em disco nao bate com o certificado pelo pre-voo fresco'], { fresco_antes: reg.fresco_antes });
    }
    // o censo que a pagina do pre-voo le e a mesma grandeza que a varredura daqui conta - duas instancias, nao uma lembranca
    const fichaLado = ((pre.json.fichas || {})[LADO]) || {};
    const censoRef = fichaLado.censo || {};
    const varreduraRef = fichaLado.varredura || {};
    const desvioDoOrigem = CLASSES.filter((k) => Number(censoRef[k]) !== Number(pjAlvo[k]) || Number(varreduraRef[k]) !== Number(pjAlvo[k])).map((k) => `censo=${censoRef[k]} varredura=${varreduraRef[k]} aplicador=${pjAlvo[k]}`);
    reg.censo_conferido_com_o_preflight = { classes: CLASSES.length, desvios: desvioDoOrigem };
    if (desvioDoOrigem.length) recusa(['as varreduras divergem: ' + desvioDoOrigem.join(', ')], { fresco_antes: reg.fresco_antes });
  }
  if (reg.fresco_antes.escritas_tentadas !== 0) recusa(['o pre-voo fresco declarou escritas: ' + reg.fresco_antes.escritas_tentadas], { fresco_antes: reg.fresco_antes });

  // os nomes com que a conferencia e medida vem do registo fresco, nunca deste ficheiro
  const nomes = (((pre.json.fichas || {}).candidata) || {}).nomes || {};
  const addCand = (((pre.json.fichas || {}).candidata) || {}).add || {};
  const addRev = (((pre.json.fichas || {}).reversao) || {}).add || {};
  const comentarioCand = String(pre.json.comentario_da_candidata || '');
  const marcador = String(nomes.marcador_novo || '');
  const mesa = String(nomes.mesa || '');
  const restricao = String(nomes.restricao || '');
  reg.nomes = { mesa, restricao, marcador, add_candidata_valores: addCand.valores || [], add_reversao_valores: addRev.valores || [], comentario_da_candidata: comentarioCand };
  if (!nomeSeguro(mesa) || !nomeSeguro(restricao) || !nomeSeguro(marcador)) recusa(['nomes da ficha fora da gramatica de identificador'], { nomes: reg.nomes });
  if (!Array.isArray(addCand.valores) || !addCand.valores.length || !Array.isArray(addRev.valores) || !addRev.valores.length) recusa(['a ficha nao devolve as listas de valores das duas paginas'], { nomes: reg.nomes });

  // o alcance das paginas em disco contra os nomes da ficha: a mesa public e a restricao, nada mais
  const nomesDaPagina = nomesDePublic(txtAlvo);
  const dropsDaPagina = [...new Set((sem_corpos(txtAlvo).match(/\bDROP\s+CONSTRAINT\s+(?:IF\s+EXISTS\s+)?([a-z0-9_]+)/gi) || []).map((s) => s.toLowerCase().replace(/^drop\s+constraint\s+(if\s+exists\s+)?/, '')))];
  const addsDaPagina = [...new Set((sem_corpos(txtAlvo).match(/\bADD\s+CONSTRAINT\s+([a-z0-9_]+)/gi) || []).map((s) => s.toLowerCase().replace(/^add\s+constraint\s+/, '')))];
  reg.alcance = { nomes_na_pagina: nomesDaPagina, restricoes_drop: dropsDaPagina, restricoes_add: addsDaPagina, mesa_da_ficha: mesa, restricao_da_ficha: restricao };
  if (nomesDaPagina.join(',') !== mesa) recusa(['a pagina nomeia uma mesa fora da ficha: ' + nomesDaPagina.join(',') + ' vs ' + mesa], { alcance: reg.alcance });
  if (dropsDaPagina.join(',') !== restricao || addsDaPagina.join(',') !== restricao) recusa(['a pagina nomeia uma restricao fora da ficha: ' + [dropsDaPagina.join(','), addsDaPagina.join(',')].join(' / ') + ' vs ' + restricao], { alcance: reg.alcance });

  const lista = (a) => a.map((n) => `'${n}'`).join(', ');
  const l = async (txt) => { reg.leituras_de_estado++; return await sql(txt); };
  const estado = async () => {
    const rs = await l(`select conname as nome, pg_get_constraintdef(oid) as def, convalidated as validada from pg_constraint where conrelid = 'public.${mesa}'::regclass and conname = '${restricao}'`);
    const rv = rs && rs[0];
    if (!rv || typeof rv.def !== 'string' || !rv.def) throw new Error('P294_ABORTA: o catalogo nao devolve a restricao ' + restricao);
    const dom = leDominio(rv.def);
    const coluna = dom.coluna;
    const com = await l(`select col_description('public.${mesa}'::regclass, a.attnum) as comentario from pg_attribute a where a.attrelid = 'public.${mesa}'::regclass and a.attname = '${coluna}'`);
    const c0 = com && com[0];
    if (!c0 || !('comentario' in c0)) throw new Error('P294_ABORTA: o catalogo nao devolve o comentario da coluna ' + coluna);
    const lm = await l(`select count(*)::int as n from public.${mesa}`);
    const lh = await l(`select count(*)::int as n from public.${nomeDoHistorico}`);
    const rc = await l(`select count(*)::int as n from pg_constraint where conrelid = 'public.${mesa}'::regclass`);
    const pl = await l(`select policyname from pg_policies where tablename='${mesa}' order by policyname`);
    const ac = await l(`select coalesce(relacl::text,'(sem acl)') as acl from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relname='${mesa}'`);
    const ah = await l(`select coalesce(relacl::text,'(sem acl)') as acl from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relname='${nomeDoHistorico}'`);
    if (!lm || !lm[0] || !lh || !lh[0] || !rc || !rc[0] || !ac || !ac[0] || !ah || !ah[0]) throw new Error('P294_ABORTA: leitura de estado devolveu vazio');
    return {
      restricao: rv.nome,
      def_normalizada: normal(rv.def),
      validada: rv.validada === true,
      dominio: dom,
      coluna,
      comentario: c0.comentario === null ? null : normal(String(c0.comentario)),
      linhas_mesa: lm[0].n,
      linhas_historico: lh[0].n,
      restricoes: rc[0].n,
      politicas: pl.map((x) => x.policyname),
      acl: ac[0].acl,
      acl_historico: ah[0].acl,
    };
  };
  reg.estado_antes = await estado();
  const pinAntes = bateBanco(reg.fresco_antes.banco, reg.estado_antes);
  reg.pin_do_estado_antes = pinAntes && pinAntes.partes;
  if (!pinAntes || !pinAntes.todas) recusa(['o estado medido por esta peca nao bate com o banco que o registo fresco mediu', ...Object.entries((pinAntes || { partes: {} }).partes).filter(([, v]) => !v).map(([k]) => k)], { estado_antes: reg.estado_antes, pin_do_estado_antes: reg.pin_do_estado_antes });

  // o estado de antes tem de ser o que o modo pede: aplicar parte dos quatro legados, reverter parte dos cinco
  const esperadoAntes = MODO === 'reversao' ? addCand.valores : addRev.valores;
  const dominioAntesBate = JSON.stringify(reg.estado_antes.dominio.valores) === JSON.stringify(esperadoAntes);
  reg.esperado_antes = { derivado_de: MODO === 'reversao' ? 'a lista que a candidata escreve (fichas.candidata.add.valores)' : 'a lista que a reversao repoe (fichas.reversao.add.valores)', valores: esperadoAntes, bate: dominioAntesBate };
  if (!dominioAntesBate) recusa(['o dominio de antes nao e o que este modo parte: medido ' + JSON.stringify(reg.estado_antes.dominio.valores) + ' esperado ' + JSON.stringify(esperadoAntes)], { estado_antes: reg.estado_antes, esperado_antes: reg.esperado_antes });

  try {
    await sql(txtAlvo);
    reg.chamadas_de_escrita = 1;
    escreveuBanco = true;
  } catch (e) {
    erroDeEscrita = String(e.message || e).slice(0, 600);
  }
  reg.estado_depois = await estado();

  const pos = correPreflight(FACE_DEPOIS, SUF_DEPOIS);
  reg.fresco_depois = { face: FACE_DEPOIS, veredito: pos.linha, portoes: pos.portoes, nao_verdes: pos.nao_verdes, vermelhos: pos.vermelhos, verde: pos.verde, registo: pos.registo, tempo_esgotado: !!pos.tempo_esgotado };
  if (pos.registo_existe && pos.banco_bom) {
    reg.fresco_depois.escritas_tentadas = Number(pos.json.escritas_tentadas);
    reg.fresco_depois.banco = regBancoParaBaixo(bancoDoRegisto(pos.json));
  } else {
    reg.fresco_depois.escritas_tentadas = null;
    reg.fresco_depois.banco = null;
  }

  // a conferencia do estado esperado: o depois vem da ficha (a lista que a pagina deste modo escreve e o
  // comentario que ela poem), e tudo o resto tem de ficar como estava - a pagina so mexe na restricao e no
  // comentario da coluna, nada mais.
  const esperadoDepois = MODO === 'reversao' ? addRev.valores : addCand.valores;
  const esperadoComentario = MODO === 'reversao' ? null : normal(comentarioCand);
  reg.esperado_depois = { valores: esperadoDepois, comentario: esperadoComentario, derivado_de: MODO === 'reversao' ? 'fichas.reversao.add.valores e comentario nulo' : 'fichas.candidata.add.valores e comentario_da_candidata' };
  const pinDepois = reg.fresco_depois.banco ? bateBanco(reg.fresco_depois.banco, reg.estado_depois) : null;
  reg.pin_do_estado_depois = pinDepois && pinDepois.partes;
  reg.conferencia = {
    dominio_depois_e_o_esperado: JSON.stringify(reg.estado_depois.dominio.valores) === JSON.stringify(esperadoDepois),
    comentario_depois_e_o_esperado: reg.estado_depois.comentario === esperadoComentario,
    a_coluna_dominada_e_a_mesma: reg.estado_antes.coluna === reg.estado_depois.coluna,
    linhas_da_mesa_inalteradas: reg.estado_antes.linhas_mesa === reg.estado_depois.linhas_mesa,
    linhas_do_historico_inalteradas: reg.estado_antes.linhas_historico === reg.estado_depois.linhas_historico,
    restricoes_inalteradas: reg.estado_antes.restricoes === reg.estado_depois.restricoes,
    politicas_inalteradas: JSON.stringify(reg.estado_antes.politicas) === JSON.stringify(reg.estado_depois.politicas),
    acl_da_mesa_inalterada: reg.estado_antes.acl === reg.estado_depois.acl,
    acl_do_historico_inalterada: reg.estado_antes.acl_historico === reg.estado_depois.acl_historico,
    restricao_validada_depois: reg.estado_depois.validada === true,
    o_registo_fresco_de_depois_bate_com_o_estado_medido: !!pinDepois && pinDepois.todas,
    o_registo_fresco_de_depois_diz_o_dominio_esperado: !!reg.fresco_depois.banco && JSON.stringify(reg.fresco_depois.banco.dominio_na_ordem_viva) === JSON.stringify(esperadoDepois),
    os_dois_registos_frescos_sem_escritas: reg.fresco_antes.escritas_tentadas === 0 && reg.fresco_depois.escritas_tentadas === 0,
  };
  reg.conferencia_de_verdes = Object.values(reg.conferencia).filter((v) => v === true).length;
} catch (e) {
  if (!erroDeEscrita && !erroDeRuntime) erroDeRuntime = String(e.message || e).slice(0, 400);
}

const conferenciaVerde = !erroDeEscrita && !erroDeRuntime && escreveuBanco && reg.conferencia_de_verdes === Object.keys(reg.conferencia || {}).length && !!(reg.fresco_depois && reg.fresco_depois.verde) && !!(reg.fresco_antes && reg.fresco_antes.verde);
reg.escreveu_banco = escreveuBanco;
reg.erro_de_escrita = erroDeEscrita;
reg.erro_de_runtime = erroDeRuntime;
reg.tempo_ms = Date.now() - t0;
reg.veredito = erroDeRuntime ? 'P294_DDL_ABORTADA PEN-58'
  : !escreveuBanco ? 'P294_DDL_ESCRITA_ABORTADA PEN-58'
    : conferenciaVerde ? (MODO === 'reversao' ? 'P294_DDL_REVERTIDA_E_CONFERIDA PEN-58' : 'P294_DDL_APLICADA_E_CONFERIDA PEN-58')
      : `P294_DDL_${MODO === 'reversao' ? 'REVERTIDA' : 'APLICADA'}_COM_CONFERENCIA_VERMELHA PEN-58`;
reg.o_que_prova = 'Com a frase literal do modo: os dois SQL estao integros (bytes/md5 contra as fichas do pre-voo fresco, nas duas voltas), o censo de statements por classe bate com o declarado e com o censo e a varredura do pre-voo (duas instancias independentes), as duas paginas sao transaccao unica, os nomes tocados sao a mesa e a restricao da ficha, a face verde do pre-voo correu no seu lugar (--candidata antes de aplicar, --reversao depois de reverter) e a sonda cobriu a face que os portoes nao cobrem, o dominio e o comentario de depois batem com o que a pagina deste modo declara escrever, e linhas, restricoes, politicas e graus das duas mesas ficaram identicos.';
reg.o_que_NAO_prova = 'Nao prova o efeito em sessoes reais de nenhum papel (nenhum browser correu aqui): a coluna continua a admitir os quatro valores legados e nenhuma conta autenticada foi medida a gravar o marcador. Nao prova o feixe publicado - a interface que grava «autorizado» e a candidata de publicacao, nao esta peca. Nao executa nem autoriza a reversao, a publicacao, o mint, a rotacao, a PEN-59 (que pede DELETE, com OK proprio por linha) nem o push - cada um tem frase propria.';
reg.zeros = { ddl_de_terceiros: 0, publicacao: 0, mint: 0, rotacao: 0, push: 0, delete_de_dados: 0, linhas_escritas_ou_apagadas: 0, bytes_do_ar_alterados: 0 };

writeFileSync(OUT, JSON.stringify(reg, null, 2) + '\n');
console.log(`PEN-58 · modo ${MODO} · escrito ${escreveuBanco} · candidata ${reg.ficheiros.candidata.md5} · fresco antes (${reg.fresco_antes ? reg.fresco_antes.face : 'AUSENTE'}) ${reg.fresco_antes ? reg.fresco_antes.veredito : 'AUSENTE'}`);
console.log('ESTADO_ANTES ' + JSON.stringify({ dominio: reg.estado_antes ? reg.estado_antes.dominio.valores : null, comentario: reg.estado_antes ? reg.estado_antes.comentario : null, linhas_mesa: reg.estado_antes ? reg.estado_antes.linhas_mesa : null, linhas_historico: reg.estado_antes ? reg.estado_antes.linhas_historico : null, restricoes: reg.estado_antes ? reg.estado_antes.restricoes : null }));
console.log('ESTADO_DEPOIS ' + JSON.stringify({ dominio: reg.estado_depois ? reg.estado_depois.dominio.valores : null, comentario: reg.estado_depois ? reg.estado_depois.comentario : null, linhas_mesa: reg.estado_depois ? reg.estado_depois.linhas_mesa : null, linhas_historico: reg.estado_depois ? reg.estado_depois.linhas_historico : null, restricoes: reg.estado_depois ? reg.estado_depois.restricoes : null }));
console.log('CONFERENCIA ' + JSON.stringify(reg.conferencia) + ' verdes=' + (reg.conferencia_de_verdes || 0) + '/' + Object.keys(reg.conferencia || {}).length);
console.log('FRESCO_DEPOIS ' + JSON.stringify(reg.fresco_depois || null));
console.log(reg.veredito + ' · leituras=' + reg.leituras_de_estado + ' escritas=' + reg.chamadas_de_escrita + ' · registo ' + OUT);
process.exit(conferenciaVerde ? 0 : 1);
