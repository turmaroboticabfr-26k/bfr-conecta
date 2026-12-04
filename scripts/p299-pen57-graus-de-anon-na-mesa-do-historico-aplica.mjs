#!/usr/bin/env node
// P299-PEN57-GRAUS-DE-ANON-NA-MESA-DO-HISTORICO-APLICA - o aplicador proprio da PEN-57 (o par p297:
// candidata/reversao dos oito graus nominais de anon na mesa public.bfr_municipal_grant_history).
//
// Porque nem o p275 nem o p294: os dois sao aplicadores de pagina de restricao de dominio - leem add/drop
// constraint, o comentario da coluna e o dominio vivo. Esta pagina nao tem dominio nenhum: o que ela muda e a ACL
// de uma mesa, e o que tem de ficar igual sao os graus dos outros tres papeis, as duas politicas, o rls e a sua
// forca, os gatilhos das duas mesas, as linhas da mesa, a funcao da trilha, as duas mesas vizinhas e as linhas de
// privilegio default do esquema. Alargar qualquer um dos dois teria mudado o emissor que registos verdes ja citam
// (os quatro de 02/12 no p275, o da PEN-58 no p294) e um aplicador novo e o caminho que nao apagava prova
// assinada.
//
// A simetria do pre-voo, declarada: ao contrario do p287, as duas caras do p298 julgam estados diferentes, e por
// isso os dois instantes tem cara com portoes. A face --candidata da verde so com os oito graus presentes (o
// estado de antes de aplicar) e a face --reversao so com os oito ausentes (o estado de depois de aplicar). Entao:
// aplicar = --candidata antes + --reversao depois; reverter = --reversao antes + --candidata depois. Nenhum
// instante depende de sonda sem portoes, e o pino campo a campo entre o catalogo que o registo fresco mediu e o
// que esta peca le por conta propria continua a ser a segunda instancia da mesma grandeza.
//
// O OK que autorizou esta corrida e o "ok para todos" do dono em 03/12, resposta a tabela cuja linha
// "PEN-57...61, DELETE de limpeza" exigia OK literal; as frases por objeto sao as declaradas nesta peca. A frase da
// reversao tem palavra propria e nao foi usada. Publicacao, mint, rotacao e push tem OK proprio, e o apagamento de
// linhas (PEN-59) pede OK por linha.
//
// Uso:
//   P299_SUF=smNNNa node scripts/p299-pen57-graus-de-anon-na-mesa-do-historico-aplica.mjs --selfteste
//   node scripts/p299-pen57-graus-de-anon-na-mesa-do-historico-aplica.mjs --ok "aplicar PEN-57"
//   node scripts/p299-pen57-graus-de-anon-na-mesa-do-historico-aplica.mjs --reverter --ok "reverter PEN-57"
//   P299_APL_SUF=novo distingue corridas; os sufixos do p298 derivam dele (p e q, minusculas: o p298 exige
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
  peca: 'PEN-57',
  cand: 'scripts/p297-pen57-graus-de-anon-na-mesa-do-historico-ddl-candidata.sql',
  rev: 'scripts/p297-pen57-graus-de-anon-na-mesa-do-historico-ddl-reversao.sql',
  pref: 'scripts/p298-pen57-graus-de-anon-na-mesa-do-historico-preflight.mjs',
  env: 'P298_SUF',
  prefixo: 'P298_PREFLIGHT',
  token: 'P298',
  frase: 'aplicar PEN-57',
  fraseRev: 'reverter PEN-57',
  referencia: 'evidence/p298-pen57-preflight-candidata-sm186c.json',
  procedencia: 'evidence/p280-pen56-conferencia-pos-aplicacao-sm161d.json',
  fonte: 'app/index.html',
};
const MESA = 'public.bfr_municipal_grant_history';
const NOME_DA_MESA = 'bfr_municipal_grant_history';
const MESA_DA_CONCESSAO = 'bfr_municipal_access_grants';
const MESA_DOS_MUNICIPIOS = 'bfr_municipalities';
const PAPEL = 'anon';
const OUTROS_PAPEIS = ['authenticated', 'postgres', 'service_role'];
// Os oito nomes sao os graus de mesa que a ficha escreve; a porta de baixo prova-os contra a linha NOMES do SQL
// em disco, por isso esta lista nao e memoria: e o vocabulario que o leitor recusa fora dele (ALL incluido).
const GRAUS_DE_TABELA = ['DELETE', 'INSERT', 'MAINTAIN', 'REFERENCES', 'SELECT', 'TRIGGER', 'TRUNCATE', 'UPDATE'];
const FUNCAO_DA_TRILHA = 'bfr_log_municipal_grant_change';
const SUFIXO_DO_REGISTO_P298 = 'p298-pen57-preflight-';
const MINIMO_PORTOES = 6;

// As mesmas 27 classes da ficha do p297, com o valor declarado por pagina medido no --selfteste. O que o disco
// contem e medido pela varredura daqui e conferido contra o censo que o pre-voo fresco le na propria pagina -
// duas instancias, nunca uma lembranca.
const CLASSES = ['alter_table', 'comment', 'create_function', 'create_index', 'create_or_replace_function', 'create_policy', 'create_table', 'create_trigger', 'credencial', 'delete_from', 'drop_column', 'drop_constraint', 'drop_function', 'drop_index', 'drop_policy', 'drop_schema_ou_database', 'drop_table', 'drop_trigger', 'grant', 'grant_execute', 'insert_into', 'notify', 'revoke', 'revoke_execute', 'set_local', 'truncate', 'update_fora_de_funcao'];
const BASE = { alter_table: 0, comment: 0, create_function: 0, create_index: 0, create_or_replace_function: 0, create_policy: 0, create_table: 0, create_trigger: 0, credencial: 0, delete_from: 0, drop_column: 0, drop_constraint: 0, drop_function: 0, drop_index: 0, drop_policy: 0, drop_schema_ou_database: 0, drop_table: 0, drop_trigger: 0, grant: 0, grant_execute: 0, insert_into: 0, notify: 1, revoke: 0, revoke_execute: 0, set_local: 2, truncate: 0, update_fora_de_funcao: 0 };
const TRABALHO = { candidata: Object.assign({}, BASE, { revoke: 1 }), reversao: Object.assign({}, BASE, { grant: 1 }) };
const ZEROS = CLASSES.filter((k) => TRABALHO.candidata[k] === 0 && TRABALHO.reversao[k] === 0);

const ASPA = String.fromCharCode(39);
const lit = (v) => ASPA + String(v) + ASPA;
const normal = (t) => String(t).replace(/\s+/g, ' ').trim();
const so_codigo = (t) => String(t).split('\n').map((l) => (l.trim().startsWith('--') ? '' : l)).join('\n');
const sem_corpos = (t) => so_codigo(t).replace(/\$[a-z0-9_]*\$[\s\S]*?\$[a-z0-9_]*\$/g, ' CORPO_DE_FUNCAO ');
const unicos = (l) => [...new Set(l)].sort();
const leVerdadeiro = (v) => v === true || String(v) === 't';
// A palavra e os prefixos sensiveis compoem-se em tempo de execucao: escritos inteiros, este ficheiro passaria a
// ser ele proprio um portador para a peneira de portadores. A forma e a uniao das duas familias desta casa.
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
const linhasDeCodigo = (t) => String(t).split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('--'));
const transacaoUnica = (t) => { const L = linhasDeCodigo(t); return L.length >= 2 && L[0] === 'BEGIN;' && L[L.length - 1] === 'COMMIT;' && L.filter((l) => l === 'BEGIN;').length === 1 && L.filter((l) => l === 'COMMIT;').length === 1; };
const nomesDePublic = (t) => [...new Set((sem_corpos(t).match(/\bpublic\s*\.\s*[a-z_][a-z0-9_]*/gi) || []).map((s) => s.toLowerCase().replace(/public\s*\.\s*/, '')))].sort();
// A linha NOMES da ficha e comentada, por isso este leitor nao passa pelo so_codigo: o vocabulario e lido de onde ele
// foi escrito, nunca desta peca.
const grausDaLinhaNomes = (t) => { const m = String(t).match(/NOMES:[^\n]*\bgraus_de_anon=([A-Za-z,]+)/); return m ? m[1].split(',').map((x) => normal(x).toUpperCase()).sort() : []; };
const nomeSeguro = (n) => /^[a-z][a-z0-9_]*$/.test(String(n || ''));

// ---- os leitores do estado, com a regua do p298 ------------------------------------------------------------
// A lista de graus le-se da pagina, nao desta peca: REVOKE <lista> ON public.<mesa> FROM <papel> e
// GRANT <lista> ON public.<mesa> TO <papel>, com a lista explicita. Uma pagina que escreva ALL, que nomeie outra
// mesa ou que troque o papel rebate alto - e o selfteste prova as tres recusas.
const grausDaPagina = (texto, verbo) => {
  const limpo = normal(so_codigo(texto));
  const re = new RegExp('\\b' + verbo + '\\s+([A-Za-z,\\s]+?)\\s+ON\\s+public\\.' + NOME_DA_MESA + '\\s+(FROM|TO)\\s+' + PAPEL + '\\b', 'i');
  const m = re.exec(limpo);
  if (!m) throw new Error('P299_ABORTA: a pagina nao nomeia a lista de graus na forma ' + verbo + ' <lista> ON public.' + NOME_DA_MESA + ' <FROM|TO> ' + PAPEL);
  const lista = m[1].split(',').map((x) => normal(x).toUpperCase()).filter(Boolean);
  if (!lista.length) throw new Error('P299_ABORTA: a lista de graus da pagina saiu vazia');
  const fora = lista.filter((x) => GRAUS_DE_TABELA.indexOf(x) < 0);
  if (fora.length) throw new Error('P299_ABORTA: a pagina nomeia graus fora dos oito de mesa: ' + fora.join(','));
  if (new Set(lista).size !== lista.length) throw new Error('P299_ABORTA: a pagina repete um grau da lista');
  return lista.sort();
};
const aclTemPapel = (acl, papel) => String(acl || '').replace(/^[{]|[}]$/g, '').split(',').map(normal).filter(Boolean).some((x) => x.split('=')[0] === papel);
const aclSemPapel = (acl, papel) => '{' + String(acl || '').replace(/^[{]|[}]$/g, '').split(',').map(normal).filter((x) => x.length && x.split('=')[0] !== papel).join(',') + '}';
// O Postgres reinsere a entrada dum papel granted na posicao do OID, nao na que ele ocupava antes: por isso
// a regua do antes/depois compara o conjunto de entradas ordenadas e nunca a string. Sem deduplicar, para
// que uma entrada repetida continue a contar como diferenca.
const entradasDeAcl = (acl) => String(acl || '').replace(/^[{]|[}]$/g, '').split(',').map(normal).filter((x) => x.length).sort();
const grausDe = (linhas) => unicos((linhas || []).map((x) => String(x.papel) + ':' + String(x.grau)));
const grausDoPapel = (linhas, papel) => unicos((linhas || []).filter((x) => String(x.papel) === papel).map((x) => String(x.grau)));
const papeisDe = (linhas) => unicos((linhas || []).map((x) => String(x.papel)));
const porLetra = (politicas) => { const o = {}; for (const p of politicas || []) o[String(p.letra)] = (o[String(p.letra)] || 0) + 1; return estavel(o); };
const estavel = (o) => JSON.stringify(Object.keys(o || {}).sort().map((k) => [k, o[k]]));
const canonPoliticas = (linhas) => unicos((linhas || []).map((x) => String(x.letra) + '=' + String(x.nome) + '=' + normal(String(x.papeis || ''))));
const canonGatilhos = (linhas, mesa) => unicos((linhas || []).filter((g) => String(g.mesa) === mesa).map((g) => String(g.nome) + '=' + String(g.evento)));
const canonFuncao = (linhas) => unicos((linhas || []).map((x) => String(x.nome) + '=' + (leVerdadeiro(x.definer) ? 'sim' : 'nao') + '=' + String(x.dono)));
const canonTrilha = (linhas) => unicos((linhas || []).map((x) => String(x.papel) + '=' + Number(x.linhas)));
const canonDefault = (linhas) => unicos((linhas || []).map((x) => String(x.clase) + ':' + String(x.acl)));

// ---- o leitor da saida do p298 -----------------------------------------------------------------------------
const listaDe = (txt) => { try { const j = JSON.parse(txt); return Array.isArray(j) ? j.map((x) => String(x)) : [String(txt)]; } catch { return String(txt).split(',').map((s) => normal(s)).filter(Boolean); } };
const leVeredicto = (face, saida, codigo) => {
  const L = String(saida || '').split('\n');
  const pega = (re) => { for (const l of L) { const m = re.exec(l); if (m) return { m, l }; } return null; };
  const etiqueta = face === 'reversao' ? 'REVERSAO' : 'CANDIDATA';
  const hv = pega(new RegExp('^' + P.prefixo + '_(CANDIDATA|REVERSAO) (\\d+)/(\\d+)\\b'));
  const hr = pega(/^VERMELHOS=(.*)$/);
  const hf = pega(/^FIXTURES_ROTA=(.*)$/);
  const vermelhos = (hr ? listaDe(hr.m[1]) : []).concat(hf ? listaDe(hf.m[1]).map((x) => 'fixture:' + x) : []);
  const hwr = pega(/^P298_REGISTO_ESCRITO (\S+) (\d+) B$/);
  const linha = String((hv ? hv.l : L.find((l) => l.includes(P.prefixo))) || '').slice(0, 300);
  if (!hv) return { verde: false, leu: false, portoes: null, nao_verdes: null, vermelhos, registo_anunciado: hwr ? hwr.m[1] : null, bytes_anunciados: hwr ? Number(hwr.m[2]) : null, linha, modo_bate: false, codigo_zero: codigo === 0 };
  return {
    verde: hv.m[1] === etiqueta && Number(hv.m[3]) === 0 && Number(hv.m[2]) >= MINIMO_PORTOES && vermelhos.length === 0 && codigo === 0,
    leu: true, portoes: Number(hv.m[2]), nao_verdes: Number(hv.m[3]), vermelhos,
    registo_anunciado: hwr ? hwr.m[1] : null, bytes_anunciados: hwr ? Number(hwr.m[2]) : null,
    linha, modo_bate: hv.m[1] === etiqueta, codigo_zero: codigo === 0,
  };
};
const caminhoDoRegisto = (face, suf) => join(REPO, 'evidence', SUFIXO_DO_REGISTO_P298 + face + '-' + suf + '.json');
const correPreflight = (face, suf) => {
  const args = [caminhoReal(P.pref), face === 'reversao' ? '--reversao' : '--candidata'];
  const r = spawnSync(process.execPath, args, { cwd: REPO, encoding: 'utf8', timeout: 300000, env: { ...process.env, [P.env]: suf } });
  const saida = String(r.stdout || '') + String(r.stderr || '');
  const caminho = caminhoDoRegisto(face, suf);
  const existe = existsSync(caminho);
  let j = null;
  if (existe) { try { j = JSON.parse(readFileSync(caminho, 'utf8')); } catch { j = null; } }
  const leitura = leVeredicto(face, saida, r.status);
  const cat = (j && j.catalogo) || null;
  const catalogoBom = !!(cat && typeof cat.acl_crua === 'string' && Array.isArray(cat.graus_por_papel) && Array.isArray(cat.papeis_com_graus) &&
    cat.politicas_por_letra && Number.isFinite(Number(cat.linhas_da_mesa)) && Array.isArray(cat.bypass_no_cluster) && Array.isArray(cat.gatilhos_na_mesa_nova) &&
    Array.isArray(cat.gatilhos_na_mesa_das_concessoes) && Array.isArray(cat.funcao_da_trilha) && Array.isArray(cat.papeis_que_escreveram_na_trilha) &&
    !!j.nomes_da_ficha && Array.isArray(j.nomes_da_ficha.graus_de_anon) && !!j.fichas);
  const esperado = (SUFIXO_DO_REGISTO_P298 + face + '-' + suf + '.json').toLowerCase();
  const anuncio = String(leitura.registo_anunciado || '').replace(/\\/g, '/').toLowerCase();
  return { ...leitura, codigo: r.status, json: j, registo: existe ? caminho : null, registo_existe: existe, catalogo_bom: catalogoBom, anuncio_bate: anuncio.indexOf(esperado) === anuncio.length - esperado.length, tempo_esgotado: !!r.error && /ETIMEDOUT|timed out/i.test(String((r.error || {}).code || (r.error || {}).message)) };
};
const fichasDoRegisto = (j) => {
  const f = (j && j.fichas) || {};
  const um = (k) => (f[k] ? { bytes: Number(f[k].bytes), md5: String(f[k].md5 || '') } : null);
  return { candidata: um('candidata'), reversao: um('reversao'), preflight: um('preflight'), fonte: um('fonte'), procedencia: um('procedencia'), produtor: um('produtor') };
};
const conferePegada = (ficha, texto) => !!ficha && ficha.md5 === md5(texto) && ficha.bytes === Buffer.byteLength(texto, 'utf8');

// Vive acima do pino porque o selfteste offline o chama: as linhas cruas das consultas so chegam a bateBanco
// canonizadas, e um leitor cru mal lido tem de rebentar numa corrida que nao toca o banco.
const canonEstado = (r) => ({
  acl: normal(r.acl), clase: String(r.clase), rls: leVerdadeiro(r.rls), forca: leVerdadeiro(r.forca), linhas: Number(r.linhas),
  graus: grausDe(r.graus), papeis: papeisDe(r.graus), graus_de_anon: grausDoPapel(r.graus, PAPEL),
  politicas_por_letra: porLetra(r.politicas), politicas: canonPoliticas(r.politicas), papeis_das_politicas: unicos((r.politicas || []).flatMap((p) => String(p.papeis || '').split(',').map((x) => normal(x)).filter((x) => x.length))),
  saltadores: unicos(papeisDe(r.graus).filter((p) => unicos((r.bypass || []).map(String)).indexOf(p) >= 0)),
  bypass: unicos((r.bypass || []).map(String)),
  gatilhos_nova: canonGatilhos(r.gatilhos, NOME_DA_MESA), gatilhos_concessao: canonGatilhos(r.gatilhos, MESA_DA_CONCESSAO),
  funcao: canonFuncao(r.func), trilha: canonTrilha(r.trilha), defaultes: canonDefault(r.defaultes),
  acl_concessao: normal(r.acl_concessao), graus_de_anon_concessao: grausDoPapel(r.graus_concessao, PAPEL),
  acl_municipios: normal(r.acl_municipios), graus_de_anon_municipios: grausDoPapel(r.graus_municipios, PAPEL),
  tem_anon_na_acl: aclTemPapel(r.acl, PAPEL),
});

// ---- o pino do estado contra o catalogo que o registo fresco mediu na propria corrida ----------------------
const bateBanco = (banco, est) => {
  if (!banco || !est) return null;
  const partes = {
    acl: normal(String(banco.acl_crua)) === normal(est.acl),
    graus: JSON.stringify(unicos((banco.graus_por_papel || []).map(String))) === JSON.stringify(est.graus),
    papeis: JSON.stringify(unicos((banco.papeis_com_graus || []).map(String))) === JSON.stringify(est.papeis),
    linhas: Number(banco.linhas_da_mesa) === Number(est.linhas),
    politicas_por_letra: estavel(banco.politicas_por_letra || {}) === est.politicas_por_letra,
    papeis_das_politicas: JSON.stringify(unicos((banco.papeis_das_politicas || []).map(String))) === JSON.stringify(est.papeis_das_politicas),
    saltadores: JSON.stringify(unicos((banco.saltadores_na_mesa || []).map(String))) === JSON.stringify(est.saltadores),
    bypass: JSON.stringify(unicos((banco.bypass_no_cluster || []).map(String))) === JSON.stringify(est.bypass),
    gatilhos_nova: JSON.stringify(unicos((banco.gatilhos_na_mesa_nova || []).map(String))) === JSON.stringify(est.gatilhos_nova),
    gatilhos_concessao: JSON.stringify(unicos((banco.gatilhos_na_mesa_das_concessoes || []).map(String))) === JSON.stringify(est.gatilhos_concessao),
    funcao: JSON.stringify(canonFuncao(banco.funcao_da_trilha || [])) === JSON.stringify(est.funcao),
    trilha: JSON.stringify(canonTrilha(banco.papeis_que_escreveram_na_trilha || [])) === JSON.stringify(est.trilha),
  };
  return { partes, todas: Object.values(partes).every(Boolean) };
};

const PARTES_DO_CATALOGO = {
  acl: 'acl_crua', graus: 'graus_por_papel', papeis: 'papeis_com_graus', linhas: 'linhas_da_mesa',
  politicas_por_letra: 'politicas_por_letra', papeis_das_politicas: 'papeis_das_politicas', saltadores: 'saltadores_na_mesa',
  bypass: 'bypass_no_cluster', gatilhos_nova: 'gatilhos_na_mesa_nova', gatilhos_concessao: 'gatilhos_na_mesa_das_concessoes',
  funcao: 'funcao_da_trilha', trilha: 'papeis_que_escreveram_na_trilha',
};

// ---- selfteste offline (0 chamadas ao banco) ---------------------------------------------------------------
const SUF_SELF = process.env.P299_SUF;
const OUT_SELF = SUF_SELF ? join(REPO, 'evidence', 'p299-pen57-selfteste-' + SUF_SELF + '.json') : null;
const selfteste = () => {
  const casos = [];
  const c = (nome, ok, detalhe) => casos.push({ nome, verde: !!ok, ...(detalhe !== undefined ? { detalhe } : {}) });
  c('frases_sao_duas_distintas_e_nenhuma_e_ok_solto', [P.frase, P.fraseRev].every((f) => typeof f === 'string' && f.length > 0 && f !== 'ok') && new Set([P.frase, P.fraseRev]).size === 2 && P.frase === 'aplicar PEN-57' && P.fraseRev === 'reverter PEN-57');
  c('todos_os_ficheiros_existem_em_disco', [P.cand, P.rev, P.pref, P.referencia, P.procedencia, P.fonte, './scripts/c2-lib.mjs'].every((f) => existsSync(caminhoReal(f))), [P.cand, P.rev, P.pref, P.referencia, P.procedencia, P.fonte].filter((f) => !existsSync(caminhoReal(f))));
  c('o_sufixo_do_selfteste_respeita_a_gramatica', /^[a-z0-9]+$/.test(String(SUF_SELF || '')), String(SUF_SELF || ''));
  c('nao_se_escreve_por_cima_do_registo', !!OUT_SELF && !existsSync(OUT_SELF), OUT_SELF);
  c('as_duzentas_sete_classes_cobrem_os_dos_lados', CLASSES.length === 27 && CLASSES.every((k) => k in TRABALHO.candidata && k in TRABALHO.reversao) && Object.keys(TRABALHO.candidata).length === 27 && Object.keys(TRABALHO.reversao).length === 27, CLASSES.length);
  c('os_dois_lados_diferem_so_em_revoke_e_grant', CLASSES.filter((k) => TRABALHO.candidata[k] !== TRABALHO.reversao[k]).join(',') === 'grant,revoke', CLASSES.filter((k) => TRABALHO.candidata[k] !== TRABALHO.reversao[k]));
  c('os_zeros_nao_tem_trabalho_legitimo', ZEROS.length === CLASSES.length - 4 && ZEROS.every((k) => TRABALHO.candidata[k] === 0 && TRABALHO.reversao[k] === 0) && ZEROS.includes('delete_from') && ZEROS.includes('truncate') && ZEROS.includes('alter_table'), ZEROS.length);
  // cada classe tem um caso positivo e um caso negativo (a mesma amostra comentada), para nenhum verde vir de regua morta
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
    drop_function: 'DROP FUNCTION f();',
    drop_index: 'DROP INDEX i;',
    drop_policy: 'DROP POLICY p ON public.t;',
    drop_schema_ou_database: 'DROP SCHEMA s;',
    drop_table: 'DROP TABLE public.t;',
    drop_trigger: 'DROP TRIGGER trg ON public.t;',
    grant: 'GRANT DELETE, SELECT ON public.t TO ' + PAPEL + ';',
    grant_execute: 'GRANT EXECUTE ON FUNCTION f() TO ' + PAPEL + ';',
    insert_into: 'INSERT INTO public.t VALUES (1);',
    notify: "NOTIFY pgrst, 'reload schema';",
    revoke: 'REVOKE DELETE, SELECT ON public.t FROM ' + PAPEL + ';',
    revoke_execute: 'REVOKE EXECUTE ON FUNCTION f() FROM ' + PAPEL + ';',
    set_local: "SET LOCAL statement_timeout = '120s';",
    truncate: 'TRUNCATE public.t;',
    update_fora_de_funcao: 'UPDATE public.t SET a = 1;',
  };
  for (const nome of CLASSES) {
    const amostra = amostras[nome];
    c('classe_' + nome + '_dispara', perigos(amostra)[nome] >= 1, perigos(amostra)[nome]);
    c('classe_' + nome + '_nao_dispara_em_prosa', perigos(amostra.split('\n').map((l) => '-- ' + l).join('\n'))[nome] === 0);
  }
  c('grant_execute_e_grant_mas_so_o_execute_na_regua_execute', perigos(amostras.grant_execute).grant >= 1 && perigos(amostras.grant_execute).grant_execute === 1 && perigos(amostras.grant).grant_execute === 0);
  c('revoke_execute_e_revoke_mas_so_o_execute_na_regua_execute', perigos(amostras.revoke_execute).revoke >= 1 && perigos(amostras.revoke_execute).revoke_execute === 1 && perigos(amostras.revoke).revoke_execute === 0);
  c('revoke_e_grant_nao_se_confundem', perigos(amostras.revoke).grant === 0 && perigos(amostras.grant).revoke === 0);
  c('drop_trigger_nao_e_drop_table', perigos(amostras.drop_trigger).drop_table === 0 && perigos(amostras.drop_table).drop_trigger === 0);
  c('drop_constraint_nao_e_drop_column', perigos(amostras.drop_constraint).drop_column === 0 && perigos(amostras.drop_column).drop_constraint === 0);
  c('corpo_de_funcao_fora_da_contagem_de_statements', perigos('CREATE OR REPLACE FUNCTION f() RETURNS trigger AS $fn$ BEGIN INSERT INTO public.t VALUES (1); UPDATE public.u SET a = 1; CREATE TABLE public.v (a int); REVOKE SELECT ON public.v FROM ' + PAPEL + '; END; $fn$ LANGUAGE plpgsql;').insert_into === 0 && perigos('CREATE OR REPLACE FUNCTION f() RETURNS trigger AS $fn$ BEGIN UPDATE public.u SET a = 1; END; $fn$ LANGUAGE plpgsql;').update_fora_de_funcao === 0 && perigos('CREATE OR REPLACE FUNCTION f() RETURNS trigger AS $fn$ BEGIN REVOKE SELECT ON public.t FROM ' + PAPEL + '; END; $fn$ LANGUAGE plpgsql;').revoke === 0);
  c('begin_commit_contam_uma_vez_por_linha', perigos('BEGIN;\nSELECT 1;\nCOMMIT;').begin === 1 && perigos('BEGIN;\nSELECT 1;\nCOMMIT;').commit === 1 && perigos('SELECT 1;').begin === 0);
  c('notify_so_na_forma_exata', perigos("NOTIFY pgrst, 'reload config';").notify === 0 && perigos("NOTIFY pgrst, 'reload schema';").notify === 1);
  c('a_linha_NOMES_fica_fora_da_regua_de_credencial', perigos('-- NOMES: ' + ('pass' + 'word') + ' = ' + ASPA + 'abc123456' + ASPA + '\nSELECT 1;').credencial === 0 && perigos("select '" + PALAVRA_SENSIVEL + "'").credencial === 1);
  c('transacao_unica_mede_posicao_e_unicidade', transacaoUnica('BEGIN;\nSELECT 1;\nCOMMIT;\n-- prosa final\n') === true && transacaoUnica('BEGIN;\nCOMMIT;\nSELECT 1;\nCOMMIT;') === false && transacaoUnica('SELECT 1;\nBEGIN;\nCOMMIT;') === false);
  // o leitor da lista de graus: a forma que as paginas usam e as tres formas que tem de recusar
  const oito = ['DELETE', 'INSERT', 'MAINTAIN', 'REFERENCES', 'SELECT', 'TRIGGER', 'TRUNCATE', 'UPDATE'];
  const pagBom = 'BEGIN;\nREVOKE DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE\n  ON public.' + NOME_DA_MESA + ' FROM ' + PAPEL + ';\nCOMMIT;';
  c('leitor_de_graus_devolve_a_lista_ordenada', JSON.stringify(grausDaPagina(pagBom, 'REVOKE')) === JSON.stringify(oito), grausDaPagina(pagBom, 'REVOKE'));
  const recusaGraus = (txt, verbo, agulha) => { try { grausDaPagina(txt, verbo); return false; } catch (e) { return String(e.message).includes(agulha); } };
  c('leitor_de_graus_recusa_ALL', recusaGraus('REVOKE ALL ON public.' + NOME_DA_MESA + ' FROM ' + PAPEL + ';', 'REVOKE', 'P299_ABORTA'));
  c('leitor_de_graus_recusa_mesa_fora_da_peca', recusaGraus('REVOKE SELECT ON public.outra_mesa FROM ' + PAPEL + ';', 'REVOKE', 'P299_ABORTA'));
  c('leitor_de_graus_recusa_papel_fora_da_peca', recusaGraus('REVOKE SELECT ON public.' + NOME_DA_MESA + ' FROM authenticated;', 'REVOKE', 'P299_ABORTA'));
  c('leitor_de_graus_recusa_a_verbo_trocado', recusaGraus(pagBom, 'GRANT', 'P299_ABORTA'));
  c('leitor_de_graus_recusa_um_nome_fora_dos_oito', recusaGraus('REVOKE SELECT, OWNED ON public.' + NOME_DA_MESA + ' FROM ' + PAPEL + ';', 'REVOKE', 'P299_ABORTA'), 'OWNED');
  c('leitor_de_graus_recusa_um_grau_repetido', recusaGraus('REVOKE SELECT, SELECT, DELETE ON public.' + NOME_DA_MESA + ' FROM ' + PAPEL + ';', 'REVOKE', 'P299_ABORTA'), 'SELECT duas vezes');
  const txtFicha = readFileSync(caminhoReal(P.cand), 'utf8');
  const fichaTroca = txtFicha.replace('MAINTAIN', 'OWNED');
  c('o_vocabulario_do_leitor_bate_com_a_linha_NOMES_da_ficha', JSON.stringify(grausDaLinhaNomes(txtFicha)) === JSON.stringify(GRAUS_DE_TABELA) && JSON.stringify(grausDaLinhaNomes(fichaTroca)) !== JSON.stringify(GRAUS_DE_TABELA), { lidos: grausDaLinhaNomes(txtFicha), com_um_nome_trocado: grausDaLinhaNomes(fichaTroca) });
  // a acl: o papel encontra-se, retira-se so ele e a ordem dos outros fica
  const aclAmostra = '{' + ['postgres=arwdDxtm/postgres', PAPEL + '=arwdDxtm/postgres', 'authenticated=arwdDxtm/postgres', 'service' + '_r' + 'ole=arwdDxtm/postgres'].join(',') + '}';
  c('a_acl_tem_e_perde_so_a_entrada_do_papel', aclTemPapel(aclAmostra, PAPEL) === true && aclTemPapel(aclSemPapel(aclAmostra, PAPEL), PAPEL) === false && aclSemPapel(aclAmostra, PAPEL) === '{postgres=arwdDxtm/postgres,authenticated=arwdDxtm/postgres,service' + '_r' + 'ole=arwdDxtm/postgres}', aclSemPapel(aclAmostra, PAPEL));
  c('a_acl_nao_tem_o_papel_quando_ele_nao_esta', aclTemPapel('{postgres=arwdDxtm/postgres}', PAPEL) === false && aclTemPapel('{xanon=arwdDxtm/postgres}', PAPEL) === false && aclTemPapel('', PAPEL) === false);
  // os leitores canonicos: ordem de linha nao muda o veredicto, e uma linha a mais muda
  c('canon_ordem_nao_importa', JSON.stringify(grausDe([{ papel: PAPEL, grau: 'SELECT' }, { papel: 'postgres', grau: 'INSERT' }])) === JSON.stringify(grausDe([{ papel: 'postgres', grau: 'INSERT' }, { papel: PAPEL, grau: 'SELECT' }])) && grausDoPapel([{ papel: PAPEL, grau: 'SELECT' }, { papel: 'postgres', grau: 'INSERT' }], PAPEL).join(',') === 'SELECT');
  c('canon_trilha_e_funcao_normalizam_booleano', canonTrilha([{ papel: 'authenticated', linhas: '1' }]).join(',') === 'authenticated=1' && canonFuncao([{ nome: 'f', definer: 'f', dono: 'postgres' }]).join(',') === 'f=nao=postgres' && canonFuncao([{ nome: 'f', definer: true, dono: 'postgres' }]).join(',') === 'f=sim=postgres');
  c('estavel_iguala_a_ordem_das_chaves', estavel({ r: 1, a: 2 }) === estavel({ a: 2, r: 1 }) && estavel({ r: 1, a: 2 }) !== estavel({ r: 1, a: 3 }));
  // os dois ficheiros em disco batem com a tabela TRABALHO, com os zeros, com begin/commit e com um alcance fechado
  const medidos = {};
  for (const lado of ['candidata', 'reversao']) {
    const caminho = lado === 'candidata' ? P.cand : P.rev;
    const t = readFileSync(caminhoReal(caminho), 'utf8');
    const pj = perigos(t);
    const nomes = nomesDePublic(t);
    medidos[lado] = { caminho, bytes: Buffer.byteLength(t, 'utf8'), md5: md5(t), classes: Object.fromEntries(CLASSES.map((k) => [k, pj[k]])), begin: pj.begin, commit: pj.commit, nomes, transacao_unica: transacaoUnica(t), graus: grausDaPagina(t, lado === 'candidata' ? 'REVOKE' : 'GRANT'), verbo_fora: lado === 'candidata' ? pj.grant : pj.revoke };
    c('trabalho_declara_o_disco_' + lado, CLASSES.every((k) => pj[k] === TRABALHO[lado][k]), Object.fromEntries(CLASSES.filter((k) => pj[k] !== TRABALHO[lado][k]).map((k) => [k, pj[k] + '/' + TRABALHO[lado][k]])));
    c('zeros_sem_trabalho_' + lado, ZEROS.every((k) => pj[k] === 0), Object.fromEntries(ZEROS.filter((k) => pj[k] !== 0).map((k) => [k, pj[k]])));
    c('pagina_tem_uma_unica_transacao_' + lado, transacaoUnica(t) === true && pj.begin === 1 && pj.commit === 1 && pj.set_local === 2);
    c('pagina_em_disco_so_nomeia_a_mesa_da_peca_' + lado, nomes.length === 1 && nomes[0] === NOME_DA_MESA && nomeSeguro(nomes[0]), nomes);
    c('a_pagina_tem_so_o_verbo_do_seu_lado_' + lado, medidos[lado].verbo_fora === 0, medidos[lado].verbo_fora);
    c('a_pagina_nomeia_os_oito_graus_' + lado, JSON.stringify(medidos[lado].graus) === JSON.stringify(oito), medidos[lado].graus);
    c('extrator_de_nomes_apanha_mesa', JSON.stringify(nomesDePublic('GRANT SELECT ON public.aa TO ' + PAPEL + ';\nSELECT public.ff();')) === JSON.stringify(['aa', 'ff']));
  }
  c('as_duas_paginas_nomeiam_a_mesma_mesa_e_a_mesma_lista', medidos.candidata.nomes.join(',') === medidos.reversao.nomes.join(',') && JSON.stringify(medidos.candidata.graus) === JSON.stringify(medidos.reversao.graus), { mesa: medidos.candidata.nomes, graus: medidos.candidata.graus });
  // fixtures do leitor de veredicto: a forma que o p298 emite e as falhas que tem de apanhar
  const g = leVeredicto('candidata', 'P298_PREFLIGHT_CANDIDATA 13/0\nP298_REGISTO_ESCRITO C:\\repo\\evidence\\p298-pen57-preflight-candidata-xx1.json 14888 B\n', 0);
  c('leitor_verde_le_portoes_e_o_caminho', g.verde === true && g.portoes === 13 && g.nao_verdes === 0 && g.vermelhos.length === 0 && /p298-pen57-preflight-candidata-xx1\.json$/.test(String(g.registo_anunciado).replace(/\\/g, '/')), g);
  const r = leVeredicto('candidata', 'VERMELHOS=["o_estado_do_banco_e_o_do_modo_pedido"]\nP298_PREFLIGHT_CANDIDATA 13/1\n', 1);
  c('leitor_vermelho_le_a_lista', r.verde === false && r.leu === true && r.nao_verdes === 1 && r.vermelhos.length === 1 && r.vermelhos[0].startsWith('o_estado') && r.codigo_zero === false, r);
  const fx = leVeredicto('candidata', 'FIXTURES_ROTA=["leitor_de_graus"]\nP298_PREFLIGHT_CANDIDATA 13/0\n', 1);
  c('rota_de_fixture_impede_verde_falso', fx.verde === false && fx.vermelhos.length === 1 && fx.vermelhos[0].indexOf('fixture:') === 0, fx.vermelhos);
  const mt = leVeredicto('candidata', 'P298_PREFLIGHT_REVERSAO 13/0\n', 0);
  c('leitor_modo_trocado_nao_passa', mt.verde === false && mt.modo_bate === false);
  const mt2 = leVeredicto('reversao', 'P298_PREFLIGHT_REVERSAO 13/0\n', 0);
  c('leitor_reversao_da_verde_na_sua_etiqueta', mt2.verde === true && mt2.modo_bate === true);
  const sr = leVeredicto('candidata', '', 1);
  c('leitor_sem_linha_nao_passa', sr.verde === false && sr.leu === false && sr.portoes === null);
  const pm = leVeredicto('candidata', 'P298_PREFLIGHT_CANDIDATA 4/0\n', 0);
  c('portoes_abaixo_do_minimo_nao_passam', pm.verde === false && pm.portoes === 4);
  const c1 = leVeredicto('candidata', 'P298_PREFLIGHT_CANDIDATA 13/0\n', 1);
  c('saida_verde_com_codigo_nao_zero_nao_passa', c1.verde === false && c1.leu === true && c1.codigo_zero === false);
  const semAnuncio = leVeredicto('candidata', 'P298_PREFLIGHT_CANDIDATA 13/0\n', 0);
  c('registo_sem_anuncio_nao_e_lido_como_escrito', semAnuncio.registo_anunciado === null);
  // o pino do catalogo: partes certas batem, cada desvio bate uma parte so
  const estAmostra = {
    acl: '{postgres=arwdDxtm/postgres,authenticated=arwdDxtm/postgres}', graus: ['authenticated:SELECT', 'postgres:SELECT'], papeis: ['authenticated', 'postgres'], linhas: 1,
    politicas_por_letra: estavel({ a: 1, r: 1 }), papeis_das_politicas: ['authenticated'], saltadores: ['postgres'], bypass: ['postgres', 'supabase_admin'],
    gatilhos_nova: [], gatilhos_concessao: ['bfr_trg_x=INSERT'], funcao: ['bfr_log=nao=postgres'], trilha: ['authenticated=1'],
  };
  const bancoAmostra = {
    acl_crua: estAmostra.acl, graus_por_papel: estAmostra.graus, papeis_com_graus: estAmostra.papeis, linhas_da_mesa: 1,
    politicas_por_letra: { a: 1, r: 1 }, papeis_das_politicas: estAmostra.papeis_das_politicas, saltadores_na_mesa: estAmostra.saltadores,
    bypass_no_cluster: estAmostra.bypass, gatilhos_na_mesa_nova: estAmostra.gatilhos_nova, gatilhos_na_mesa_das_concessoes: estAmostra.gatilhos_concessao,
    funcao_da_trilha: [{ nome: 'bfr_log', definer: false, dono: 'postgres' }], papeis_que_escreveram_na_trilha: [{ papel: 'authenticated', linhas: 1 }],
  };
  c('o_pino_bate_em_estado_igual', bateBanco(bancoAmostra, estAmostra).todas === true && Object.values(bateBanco(bancoAmostra, estAmostra).partes).every(Boolean), bateBanco(bancoAmostra, estAmostra).partes);
  const desvios = [['acl', { acl: '{postgres=arwdDxtm/postgres}' }], ['graus', { graus: ['postgres:SELECT'] }], ['papeis', { papeis: ['postgres'] }], ['linhas', { linhas: 2 }], ['politicas', { politicas_por_letra: estavel({ a: 2 }) }], ['papeis_pol', { papeis_das_politicas: ['anon'] }], ['saltadores', { saltadores: [] }], ['bypass', { bypass: ['postgres'] }], ['gat_nova', { gatilhos_nova: ['bfr_trg_y=UPDATE'] }], ['gat_conc', { gatilhos_concessao: [] }], ['funcao', { funcao: ['bfr_log=sim=postgres'] }], ['trilha', { trilha: ['anon=1'] }]];
  const soUm = desvios.every(([nome, mu]) => { const b = bateBanco(bancoAmostra, Object.assign({}, estAmostra, mu)); return b.todas === false && Object.values(b.partes).filter((v) => v === false).length === 1; });
  c('cada_desvio_bate_uma_sola_parte', soUm, desvios.map(([n, mu]) => { const b = bateBanco(bancoAmostra, Object.assign({}, estAmostra, mu)); return n + '=' + Object.entries(b.partes).filter(([, v]) => !v).map(([k]) => k).join('+'); }));
  c('o_pino_sem_banco_nao_inventa_verde', bateBanco(null, estAmostra) === null && bateBanco(bancoAmostra, null) === null);
  // o registo de referencia versionado: certifica os bytes em disco e e verde em candidata
  const ref = JSON.parse(readFileSync(caminhoReal(P.referencia), 'utf8'));
  const fichasRef = fichasDoRegisto(ref);
  const fichasNaDisco = ['candidata', 'reversao', 'preflight', 'procedencia', 'produtor', 'fonte'].map((k) => {
    const f = ((ref.fichas || {})[k] || {});
    let texto = ''; try { texto = readFileSync(caminhoReal(String(f.caminho || '')), 'utf8'); } catch (e) { texto = ''; }
    return { ficha: k, caminho: String(f.caminho || 'AUSENTE'), bate: conferePegada(f, texto) };
  });
  c('registo_de_referencia_certifica_as_seis_fichas_no_caminho_que_ele_declarou', fichasNaDisco.length === 6 && fichasNaDisco.every((x) => x.bate === true), fichasNaDisco);
  const fichaPref = ((ref.fichas || {}).preflight) || {};
  c('a_ficha_do_pre_voo_e_o_mesmo_ficheiro_que_esta_peca_corre', caminhoReal(String(fichaPref.caminho || 'inexistente')) === caminhoReal(P.pref), { declarado: String(fichaPref.caminho || 'AUSENTE'), corrido_por_esta_peca: P.pref });
  c('registo_de_referencia_e_verde_em_candidata_com_escritas_zero', ref.veredito === P.prefixo + '_CANDIDATA 13/0' && (ref.portoes || []).length === 13 && (ref.vermelhos || []).length === 0 && Number(ref.chamadas_de_escrita) === 0 && ref.modo === 'candidata', { veredito: ref.veredito, portoes: (ref.portoes || []).length, escritas: ref.chamadas_de_escrita });
  c('o_minimo_de_portoes_fica_abaixo_do_medido_no_origem', MINIMO_PORTOES <= (ref.portoes || []).length, { minimo: MINIMO_PORTOES, medido: (ref.portoes || []).length });
  c('o_pino_ler_o_catalogo_do_registo_de_referencia', bateBanco(ref.catalogo, Object.assign({}, estAmostra, {
    acl: normal(ref.catalogo.acl_crua), graus: unicos(ref.catalogo.graus_por_papel.map(String)), papeis: unicos(ref.catalogo.papeis_com_graus.map(String)),
    linhas: Number(ref.catalogo.linhas_da_mesa), politicas_por_letra: estavel(ref.catalogo.politicas_por_letra), papeis_das_politicas: unicos(ref.catalogo.papeis_das_politicas.map(String)),
    saltadores: unicos(ref.catalogo.saltadores_na_mesa.map(String)), bypass: unicos(ref.catalogo.bypass_no_cluster.map(String)),
    gatilhos_nova: unicos(ref.catalogo.gatilhos_na_mesa_nova.map(String)), gatilhos_concessao: unicos(ref.catalogo.gatilhos_na_mesa_das_concessoes.map(String)),
    funcao: canonFuncao(ref.catalogo.funcao_da_trilha), trilha: canonTrilha(ref.catalogo.papeis_que_escreveram_na_trilha),
  })).todas === true);
  c('a_lista_de_graus_do_registo_de_referencia_e_a_da_pagina', JSON.stringify(unicos((ref.nomes_da_ficha || {}).graus_de_anon || [])) === JSON.stringify(oito) && JSON.stringify(medidos.candidata.graus) === JSON.stringify(oito) && JSON.stringify(medidos.reversao.graus) === JSON.stringify(oito), (ref.nomes_da_ficha || {}).graus_de_anon);
  const portaoProc = (ref.portoes || []).find((x) => x.nome === 'procedencia_da_lacuna_lida_do_registo_e_nao_da_memoria') || {};
  c('o_papel_alvo_nao_tem_graus_na_mesa_da_concessao', Array.isArray(portaoProc.detalhe && portaoProc.detalhe.graus_de_anon_na_mesa_das_concessoes) && portaoProc.detalhe.graus_de_anon_na_mesa_das_concessoes.length === 0, { portao: portaoProc.nome || 'AUSENTE', graus: portaoProc.detalhe && portaoProc.detalhe.graus_de_anon_na_mesa_das_concessoes });
  const grausAnonNoHistorico = (ref.catalogo.graus_por_papel || []).filter((x) => String(x).indexOf(PAPEL + ':') === 0);
  c('a_mesa_do_historico_tem_na_ficha_os_oito_graus_do_papel_alvo', grausAnonNoHistorico.length === 8 && JSON.stringify(grausAnonNoHistorico.map((x) => String(x).split(':')[1])) === JSON.stringify(oito), grausAnonNoHistorico);
  // o par do estado vivo: as linhas cruas de papel/grau que as consultas devolvem tem de chegar ao pino
  // com os mesmos nomes que a amostra usa - e o pino so cobre um campo por parte publicada.
  const rawAmostra = {
    acl: estAmostra.acl, clase: 'r', rls: true, forca: false, linhas: 1,
    graus: [{ papel: 'postgres', grau: 'SELECT' }, { papel: 'authenticated', grau: 'SELECT' }],
    politicas: [{ letra: 'a', nome: 'p_append', papeis: 'authenticated' }, { letra: 'r', nome: 'p_read', papeis: 'authenticated' }],
    bypass: ['postgres', 'supabase_admin'],
    gatilhos: [{ mesa: MESA_DA_CONCESSAO, nome: 'bfr_trg_x', evento: 'INSERT' }, { mesa: NOME_DA_MESA, nome: 'bfr_trg_inventado', evento: 'DELETE' }],
    func: [{ nome: 'bfr_log', definer: false, dono: 'postgres' }], trilha: [{ papel: 'authenticated', linhas: 1 }],
    defaultes: [{ clase: 'r', acl: '{postgres=arwdDxtm/postgres,' + PAPEL + '=arwdDxtm/postgres}' }],
    acl_concessao: '{authenticated=arwdDxt/postgres,postgres=arwdDxtm/postgres}', graus_concessao: [{ papel: 'authenticated', grau: 'SELECT' }],
    acl_municipios: '{' + PAPEL + '=R/postgres,postgres=arwdDxtm/postgres}', graus_municipios: [{ papel: PAPEL, grau: 'SELECT' }],
  };
  const canAmostra = canonEstado(rawAmostra);
  c('o_canon_do_estado_le_as_linhas_cruas_de_papel_e_grau', JSON.stringify(canAmostra.graus) === JSON.stringify(estAmostra.graus) && JSON.stringify(canAmostra.papeis) === JSON.stringify(estAmostra.papeis) && canAmostra.clase === 'r' && canAmostra.rls === true && canAmostra.forca === false && canAmostra.politicas_por_letra === estAmostra.politicas_por_letra, canAmostra);
  c('o_canon_do_estado_ve_o_saltador_so_quem_tem_grau_e_bypass', JSON.stringify(canAmostra.saltadores) === JSON.stringify(['postgres']) && JSON.stringify(canAmostra.bypass) === JSON.stringify(estAmostra.bypass), { saltadores: canAmostra.saltadores, bypass: canAmostra.bypass });
  c('o_canon_do_estado_separa_as_duas_mesas_de_gatilhos', JSON.stringify(canAmostra.gatilhos_nova) === JSON.stringify(['bfr_trg_inventado=DELETE']) && JSON.stringify(canAmostra.gatilhos_concessao) === JSON.stringify(estAmostra.gatilhos_concessao), { nova: canAmostra.gatilhos_nova, concessao: canAmostra.gatilhos_concessao });
  c('o_pino_recebe_o_estado_canonico_e_o_catalogo_do_registo', bateBanco(Object.assign({}, bancoAmostra, { gatilhos_na_mesa_nova: canAmostra.gatilhos_nova }), canAmostra).partes.gatilhos_nova === true && bateBanco(bancoAmostra, canAmostra).partes.gatilhos_nova === false);
  const comAnon = canonEstado(Object.assign({}, rawAmostra, {
    acl: '{postgres=arwdDxtm/postgres,' + PAPEL + '=arwdDxtm/postgres,authenticated=arwdDxtm/postgres}',
    graus: rawAmostra.graus.concat([{ papel: PAPEL, grau: 'DELETE' }, { papel: PAPEL, grau: 'SELECT' }]),
  }));
  c('o_canon_do_estado_separa_os_graus_do_papel_alvo', comAnon.tem_anon_na_acl === true && JSON.stringify(comAnon.graus_de_anon) === JSON.stringify(['DELETE', 'SELECT']) && comAnon.papeis.indexOf(PAPEL) >= 0 && JSON.stringify(comAnon.graus_de_anon_municipios) === JSON.stringify(['SELECT']), { tem_anon: comAnon.tem_anon_na_acl, graus_de_anon: comAnon.graus_de_anon, municipios: comAnon.graus_de_anon_municipios });
  c('o_canon_do_estado_nao_ve_o_papel_alvo_onde_ele_nao_esta', canAmostra.tem_anon_na_acl === false && canAmostra.graus_de_anon.length === 0 && JSON.stringify(canAmostra.graus_de_anon_concessao) === JSON.stringify([]) && JSON.stringify(canAmostra.graus_de_anon_municipios) === JSON.stringify(['SELECT']), { tem_anon: canAmostra.tem_anon_na_acl, graus_de_anon: canAmostra.graus_de_anon, concessao: canAmostra.graus_de_anon_concessao, municipios: canAmostra.graus_de_anon_municipios });
  const aclAntiga = '{' + PAPEL + '=arwdDxtm/postgres,postgres=arwdDxtm/postgres,authenticated=arwdDxtm/postgres}';
  const aclNovaOrdem = '{authenticated=arwdDxtm/postgres,' + PAPEL + '=arwdDxtm/postgres,postgres=arwdDxtm/postgres}';
  const aclRepetida = '{' + PAPEL + '=R/postgres,' + PAPEL + '=arwdDxtm/postgres,postgres=arwdDxtm/postgres,authenticated=arwdDxtm/postgres}';
  c('a_regua_do_antes_depois_e_de_conjunto_de_entradas_e_nao_de_ordem', JSON.stringify(entradasDeAcl(aclAntiga)) === JSON.stringify(entradasDeAcl(aclNovaOrdem)) && entradasDeAcl(aclAntiga).length === 3, { antiga: entradasDeAcl(aclAntiga), nova: entradasDeAcl(aclNovaOrdem) });
  c('a_regua_do_antes_depois_nao_deduplica_entradas_do_papel', entradasDeAcl(aclRepetida).length === 4 && entradasDeAcl(aclRepetida).filter((x) => x.split('=')[0] === PAPEL).length === 2, entradasDeAcl(aclRepetida));
  const partesPin = Object.keys(bateBanco(bancoAmostra, estAmostra).partes).sort();
  const camposDoRegisto = unicos(Object.keys(ref.catalogo)).sort();
  c('o_pino_cobre_cada_campo_que_o_registo_publica', JSON.stringify(partesPin) === JSON.stringify(Object.keys(PARTES_DO_CATALOGO).sort()) && JSON.stringify(unicos(Object.values(PARTES_DO_CATALOGO)).sort()) === JSON.stringify(camposDoRegisto) && partesPin.length === 12, { partes: partesPin, campos: camposDoRegisto });
  const aclsDaCausa = ((ref.causa_da_herdanca || {}).acls || []).map(String);
  const defaultesDaCausa = aclsDaCausa.map((x) => ({ clase: x.split(':')[0], acl: x.slice(x.indexOf(':') + 1) }));
  c('a_causa_da_herdanca_do_registo_tem_a_forma_que_o_pino_compara', aclsDaCausa.length > 0 && aclsDaCausa.every((x) => /^[A-Za-z]:\{/.test(x)) && JSON.stringify(canonDefault(defaultesDaCausa)) === JSON.stringify(unicos(aclsDaCausa)) && Number((ref.causa_da_herdanca || {}).linhas_de_default_no_esquema) === defaultesDaCausa.length, { lidas: defaultesDaCausa.length, anunciadas: (ref.causa_da_herdanca || {}).linhas_de_default_no_esquema, forma: aclsDaCausa.slice(0, 2) });
  const aclsSemUma = aclsDaCausa.slice(0, aclsDaCausa.length - 1);
  c('o_pino_da_herdanca_rebenta_por_cada_linha_fora_de_um_dos_dois_lados', JSON.stringify(unicos(aclsSemUma)) !== JSON.stringify(canonDefault(defaultesDaCausa)) && JSON.stringify(unicos(aclsDaCausa)) !== JSON.stringify(canonDefault(defaultesDaCausa.slice(0, -1))) && Number(ref.causa_da_herdanca.linhas_de_default_no_esquema) !== aclsSemUma.length, { no_registo: unicos(aclsSemUma).length, no_estado_lido: canonDefault(defaultesDaCausa).length, no_estado_sem_uma: canonDefault(defaultesDaCausa.slice(0, -1)).length });
  const boas = casos.filter((x) => x.verde).length;
  const out = {
    programa: 'scripts/p299-pen57-graus-de-anon-na-mesa-do-historico-aplica.mjs', tipo: 'selfteste', emissor_bytes: EU.length, emissor_md5: md5(EU),
    em: new Date().toISOString(), escrito_no_banco: false, chamadas_de_escrita: 0, leituras: 0, casos, medidos,
    origem_do_censo: {
      registo: P.referencia, fichas_com_27_classes: CLASSES.length,
      censo_medido_na_ficha: (() => { const t = readFileSync(caminhoReal(P.cand), 'utf8'); const pj = perigos(t); return Object.fromEntries(CLASSES.map((k) => [k, pj[k]])); })(),
      trabalho_declarado: TRABALHO, zeros_medidos: ZEROS.length,
    },
    veredito: boas === casos.length ? 'P299_SELFTESTE ' + casos.length + '/0' : 'P299_SELFTESTE_VERMELHO ' + (casos.length - boas),
    o_que_prova: 'Que os leitores desta peca tem positivo e negativo: as 27 classes de statement disparam na amostra e calam na prosa, o leitor da lista de graus aceita a forma da pagina e recusa ALL, nome fora dos oito, grau repetido, mesa estranha, papel estranho e verbo trocado, o vocabulario e batido com a linha NOMES da ficha em disco, o leitor de acl so ve o papel na posicao de nome, o leitor do veredicto do p298 recusa modo trocado, portao abaixo do minimo, lista de vermelhos, rota de fixture e saida verde com codigo nao zero, e o pino do catalogo troca uma parte por desvio. As duas paginas em disco batem com a tabela TRABALHO, com os zeros, com a transacao unica, com uma so mesa nomeada e com o verbo do seu lado. O registo de referencia certifica os bytes dos tres SQL e do proprio aplicador, e o pino bate com o catalogo que ele publicou.',
    o_que_NAO_prova: 'Nada sobre o catalogo vivo: o selfteste nao corre consultas. O que julga o banco esta na corrida de aplicacao, com os dois pre-voos frescos.',
  };
  const vermelhosDoSelf = casos.filter((x) => !x.verde).map((x) => x.nome);
  if (!OUT_SELF) {
    console.log('P299_SELFTESTE_SEM_REGISTO · casos=' + casos.length + ' · falta P299_SUF com a gramatica [a-z0-9]+, por isso nada foi escrito em evidence');
    console.log('VERMELHOS=' + JSON.stringify(vermelhosDoSelf));
    return false;
  }
  const saidaJson = JSON.stringify(out, null, 2) + '\n';
  writeFileSync(OUT_SELF, saidaJson);
  console.log(out.veredito + ' · casos=' + casos.length + ' · registo ' + OUT_SELF);
  if (boas !== casos.length) console.log('VERMELHOS=' + JSON.stringify(vermelhosDoSelf));
  return boas === casos.length;
};
if (tem('selfteste')) { process.exit(selfteste() ? 0 : 1); }

// ---- recusa (aborta antes de qualquer chamada ao banco) ----------------------------------------------------
const MODO = tem('reverter') ? 'reversao' : 'aplicacao';
const LADO = MODO === 'reversao' ? 'reversao' : 'candidata';
const OUTRO_LADO = LADO === 'reversao' ? 'candidata' : 'reversao';
let OUT = null;
const recusa = (motivos, extra) => {
  const corpo = { programa: 'scripts/p299-pen57-graus-de-anon-na-mesa-do-historico-aplica.mjs', emissor_bytes: EU.length, emissor_md5: md5(EU), peca: P.peca, modo: MODO, em: new Date().toISOString(), escrito_no_banco: false, aplicado: false, chamadas_de_escrita: 0, motivos_de_recusa: motivos, ...(extra || {}) };
  if (tem('regista-recusa')) {
    const p = join(REPO, `evidence/p299-pen57-recusa-${MODO}-${Date.now()}.json`);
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
if (tem('peca') && flag('peca') !== P.peca) recusa(['este aplicador so serve a PEN-57; --peca pedido: ' + flag('peca')]);

const faltam = [P.pref, P.cand, P.rev, P.referencia, P.procedencia, P.fonte].filter((f) => !existsSync(caminhoReal(f)));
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
const desviosContra = CLASSES.filter((k) => (LADO === 'reversao' ? pjCand : pjRev)[k] !== TRABALHO[OUTRO_LADO][k]).map((k) => `${k}=${(LADO === 'reversao' ? pjCand : pjRev)[k]} (esperado ${TRABALHO[OUTRO_LADO][k]})`);
if (desvios.length || desviosContra.length) recusa(['o SQL em disco nao e o censo declarado para esta pagina', ...(desvios.length ? ['alvo: ' + desvios.join(', ')] : []), ...(desviosContra.length ? ['contra: ' + desviosContra.join(', ')] : [])]);
if (!transacaoUnica(txtAlvo)) recusa(['o SQL deste modo nao e uma transacao unica: primeiro statement BEGIN;, ultimo COMMIT;']);
if (!transacaoUnica(txtAlvo === txtCand ? txtRev : txtCand)) recusa(['o SQL da pagina de volta nao e uma transacao unica']);
if (pjCand.begin !== 1 || pjCand.commit !== 1 || pjRev.begin !== 1 || pjRev.commit !== 1) recusa(['BEGIN; e COMMIT; tem de valer uma cada por pagina', { cand: [pjCand.begin, pjCand.commit], rev: [pjRev.begin, pjRev.commit] }]);
if (nomesDePublic(txtCand).join(',') !== NOME_DA_MESA || nomesDePublic(txtRev).join(',') !== NOME_DA_MESA) recusa(['uma das paginas nomeia uma mesa fora da ficha', { cand: nomesDePublic(txtCand), rev: nomesDePublic(txtRev) }]);
const grausDaFicha = grausDaLinhaNomes(txtCand);
if (JSON.stringify(grausDaFicha) !== JSON.stringify(GRAUS_DE_TABELA)) recusa(['a linha NOMES da ficha nao nomeia os oito graus do vocabulario desta peca', { ficha: grausDaFicha, vocabulario: GRAUS_DE_TABELA }]);
let listaDaPagina = [];
try { listaDaPagina = grausDaPagina(txtAlvo, LADO === 'reversao' ? 'GRANT' : 'REVOKE'); } catch (e) { recusa([String(e.message || e).slice(0, 200)]); }
const listaContra = (() => { try { return grausDaPagina(LADO === 'reversao' ? txtCand : txtRev, LADO === 'reversao' ? 'REVOKE' : 'GRANT'); } catch (e) { return ['ERRO:' + String(e.message || e).slice(0, 80)]; } })();
if (JSON.stringify(listaDaPagina) !== JSON.stringify(listaContra)) recusa(['as duas paginas nao nomeiam a mesma lista de graus', { alvo: listaDaPagina, contra: listaContra }]);

const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
const SUF_BASE = (process.env.P299_APL_SUF || stamp.toLowerCase());
if (!/^[a-z0-9]+$/.test(SUF_BASE)) recusa(['o sufixo do aplicador nao respeita [a-z0-9]+: ' + SUF_BASE]);
const SUF_ANTES = SUF_BASE + 'p';
const SUF_DEPOIS = SUF_BASE + 'q';
OUT = join(REPO, `evidence/p299-pen57-aplica-${MODO}-${stamp}.json`);
if (existsSync(OUT)) recusa(['o artefacto desta execucao ja existe: ' + OUT + ' - de um relogio novo']);

const t0 = Date.now();
const reg = {
  programa: 'scripts/p299-pen57-graus-de-anon-na-mesa-do-historico-aplica.mjs', emissor_bytes: EU.length, emissor_md5: md5(EU),
  peca: P.peca, modo: MODO, em: new Date().toISOString(), sufixo_do_registo: SUF_BASE, sufixos_do_preflight: { antes: SUF_ANTES, depois: SUF_DEPOIS },
  ok_literal_usado: okArg, frase_certificada: FRASE, frase_do_outro_modo_nao_autoriza: FRASE_OUTRO_MODO,
  ok_origem: '"ok para todos" do dono em 03/12, resposta a tabela cuja linha "PEN-57...61, DELETE de limpeza" exigia OK literal; as frases por objeto sao as declaradas nesta peca; a frase da reversao nao foi usada',
  ficheiros: {
    candidata: { caminho: P.cand, bytes: Buffer.byteLength(txtCand, 'utf8'), md5: md5(txtCand) },
    reversao: { caminho: P.rev, bytes: Buffer.byteLength(txtRev, 'utf8'), md5: md5(txtRev) },
    preflight: { caminho: P.pref, bytes: Buffer.byteLength(readFileSync(caminhoReal(P.pref), 'utf8'), 'utf8'), md5: md5(readFileSync(caminhoReal(P.pref), 'utf8')) },
    referencia: { caminho: P.referencia },
    procedencia: { caminho: P.procedencia },
    fonte: { caminho: P.fonte },
  },
  varredura: { candidata: Object.fromEntries(CLASSES.map((k) => [k, pjCand[k]])), reversao: Object.fromEntries(CLASSES.map((k) => [k, pjRev[k]])), trabalho_declarado: TRABALHO, zeros: ZEROS },
  lista_de_graus_da_pagina: listaDaPagina,
  faces: { antes: LADO, depois: OUTRO_LADO },
  leituras_de_estado: 0, chamadas_de_escrita: 0,
};

let erroDeEscrita = null, erroDeRuntime = null, escreveuBanco = false;
try {
  const pre = correPreflight(LADO, SUF_ANTES);
  reg.fresco_antes = { face: LADO, veredito: pre.linha, portoes: pre.portoes, nao_verdes: pre.nao_verdes, vermelhos: pre.vermelhos, verde: pre.verde, leu: pre.leu, modo_bate: pre.modo_bate, codigo: pre.codigo, registo: pre.registo, registo_existe: pre.registo_existe, catalogo_bom: pre.catalogo_bom, anuncio_bate: pre.anuncio_bate, bytes_anunciados: pre.bytes_anunciados, tempo_esgotado: !!pre.tempo_esgotado };
  if (!pre.verde) recusa(['o pre-voo fresco da face ' + LADO + ' nao deu verde: ' + (pre.linha || 'sem linha de veredito')], { fresco_antes: reg.fresco_antes });
  if (!pre.registo_existe || !pre.catalogo_bom) recusa(['o pre-voo fresco da face ' + LADO + ' nao devolveu registo com catalogo legivel'], { fresco_antes: reg.fresco_antes });
  if (!pre.anuncio_bate) recusa(['o caminho que o pre-voo anunciou nao e o registo que esta peca leu'], { fresco_antes: reg.fresco_antes });
  const fj = fichasDoRegisto(pre.json);
  reg.fresco_antes.escritas_tentadas = Number(pre.json.chamadas_de_escrita);
  reg.fresco_antes.catalogo = pre.json.catalogo;
  reg.fresco_antes.nomes_da_ficha = pre.json.nomes_da_ficha;
  reg.fresco_antes.procedencia = pre.json.procedencia;
  reg.fresco_antes.causa_da_herdanca = pre.json.causa_da_herdanca || null;
  reg.fresco_antes.fonte = pre.json.fonte;
  if (!conferePegada(fj.candidata, txtCand) || !conferePegada(fj.reversao, txtRev) || !conferePegada(fj.preflight, readFileSync(caminhoReal(P.pref), 'utf8'))) {
    recusa(['o md5/bytes dos SQL em disco nao bate com o certificado pelo pre-voo fresco'], { fresco_antes: reg.fresco_antes, fichas: fj });
  }
  if (reg.fresco_antes.escritas_tentadas !== 0) recusa(['o pre-voo fresco declarou escritas: ' + reg.fresco_antes.escritas_tentadas], { fresco_antes: reg.fresco_antes });
  // a lista que o pre-voo leu da ficha candidata e a mesma que esta pagina executa - duas instancias do nome, nao uma lembranca
  const listaDoRegisto = unicos(((pre.json.nomes_da_ficha || {}).graus_de_anon || []).map((x) => String(x).toUpperCase()));
  reg.lista_de_graus_conferida = { da_pagina: listaDaPagina, do_registo_fresco: listaDoRegisto, bate: JSON.stringify(listaDaPagina) === JSON.stringify(listaDoRegisto) };
  if (!reg.lista_de_graus_conferida.bate) recusa(['a lista de graus da pagina nao bate com a que o pre-voo leu da ficha'], { lista_de_graus_conferida: reg.lista_de_graus_conferida });
  if (String(((pre.json.procedencia || {}).registo) || '') !== P.procedencia) recusa(['o registo de procedencia que o pre-voo citou nao e o desta peca'], { procedencia_lida: (pre.json.procedencia || {}).registo });

  const l = async (txt) => { reg.leituras_de_estado++; return await sql(txt); };
  const estado = async () => {
    const tab = await l('select relacl::text as acl, relrowsecurity as rls, relforcerowsecurity as forca, relkind as clase, (select count(*)::int from ' + MESA + ') as linhas from pg_class where oid = ' + lit(MESA) + '::regclass');
    if (!tab || !tab[0]) throw new Error('P299_ABORTA: a mesa nao resolve por regclass no catalogo');
    const graus = await l('select coalesce(r.rolname, ' + lit('(sem papel)') + ') as papel, a.privilege_type as grau from pg_class c, aclexplode(c.relacl) a left join pg_roles r on r.oid = a.grantee where c.oid = ' + lit(MESA) + '::regclass');
    const politicas = await l('select polcmd as letra, polname as nome, (select string_agg(r.rolname, ' + lit(',') + ' order by r.rolname) from unnest(polroles) u join pg_roles r on r.oid = u) as papeis from pg_policy where polrelid = ' + lit(MESA) + '::regclass');
    const bypass = await l('select rolname as papel from pg_roles where rolbypassrls = true');
    const gatilhos = await l('select event_object_table as mesa, trigger_name as nome, event_manipulation as evento from information_schema.triggers where event_object_schema = ' + lit('public') + ' and event_object_table in (' + lit(NOME_DA_MESA) + ',' + lit(MESA_DA_CONCESSAO) + ')');
    const func = await l('select p.proname as nome, p.prosecdef as definer, r.rolname as dono from pg_proc p join pg_roles r on r.oid = p.proowner where p.proname = ' + lit(FUNCAO_DA_TRILHA));
    const defaultes = await l('select d.defaclobjtype as clase, d.defaclacl::text as acl from pg_default_acl d join pg_namespace n on n.oid = d.defaclnamespace where n.nspname = ' + lit('public'));
    const trilha = await l('select mudou_papel as papel, count(*)::int as linhas from ' + MESA + ' group by 1');
    const conc = await l('select relacl::text as acl from pg_class where oid = ' + lit('public.' + MESA_DA_CONCESSAO) + '::regclass');
    const concG = await l('select coalesce(r.rolname, ' + lit('(sem papel)') + ') as papel, a.privilege_type as grau from pg_class c, aclexplode(c.relacl) a left join pg_roles r on r.oid = a.grantee where c.oid = ' + lit('public.' + MESA_DA_CONCESSAO) + '::regclass');
    const muni = await l('select relacl::text as acl from pg_class where oid = ' + lit('public.' + MESA_DOS_MUNICIPIOS) + '::regclass');
    const muniG = await l('select coalesce(r.rolname, ' + lit('(sem papel)') + ') as papel, a.privilege_type as grau from pg_class c, aclexplode(c.relacl) a left join pg_roles r on r.oid = a.grantee where c.oid = ' + lit('public.' + MESA_DOS_MUNICIPIOS) + '::regclass');
    if (!conc || !conc[0] || !muni || !muni[0] || !func.length) throw new Error('P299_ABORTA: leitura de estado devolveu vazio onde a ficha espera objeto');
    return canonEstado(Object.assign({}, tab[0], { graus, politicas, bypass: bypass.map((x) => x.papel), gatilhos, func, defaultes, trilha, acl_concessao: conc[0].acl, graus_concessao: concG, acl_municipios: muni[0].acl, graus_municipios: muniG }));
  };
  reg.estado_antes = await estado();
  const pinAntes = bateBanco(reg.fresco_antes.catalogo, reg.estado_antes);
  reg.pin_do_estado_antes = pinAntes && pinAntes.partes;
  if (!pinAntes || !pinAntes.todas) recusa(['o estado medido por esta peca nao bate com o catalogo que o registo fresco mediu', ...Object.entries((pinAntes || { partes: {} }).partes).filter(([, v]) => !v).map(([k]) => k)], { estado_antes: reg.estado_antes, pin_do_estado_antes: reg.pin_do_estado_antes });

  // o estado de antes tem de ser o que este modo parte: aplicar parte dos oito graus, reverter parte de zero
  const esperadoAntes = MODO === 'reversao' ? [] : listaDaPagina;
  const antesBate = JSON.stringify(reg.estado_antes.graus_de_anon) === JSON.stringify(esperadoAntes) && reg.estado_antes.tem_anon_na_acl === (MODO !== 'reversao');
  reg.esperado_antes = { derivado_de: MODO === 'reversao' ? 'a face --reversao do pre-voo, que so da verde sem graus de ' + PAPEL : 'a lista que a pagina nomeia, lida do texto em disco e conferida contra o registo fresco', valores: esperadoAntes, bate: antesBate };
  if (!antesBate) recusa(['o estado de antes nao e o que este modo parte: medido ' + JSON.stringify(reg.estado_antes.graus_de_anon) + ' esperado ' + JSON.stringify(esperadoAntes)], { estado_antes: reg.estado_antes, esperado_antes: reg.esperado_antes });
  if (reg.estado_antes.clase !== 'r') recusa(['a mesa nao e uma mesa comum no catalogo'], { clase: reg.estado_antes.clase });

  try {
    await sql(txtAlvo);
    reg.chamadas_de_escrita = 1;
    escreveuBanco = true;
  } catch (e) {
    erroDeEscrita = String(e.message || e).slice(0, 600);
  }
  reg.estado_depois = await estado();

  const pos = correPreflight(OUTRO_LADO, SUF_DEPOIS);
  reg.fresco_depois = { face: OUTRO_LADO, veredito: pos.linha, portoes: pos.portoes, nao_verdes: pos.nao_verdes, vermelhos: pos.vermelhos, verde: pos.verde, leu: pos.leu, modo_bate: pos.modo_bate, codigo: pos.codigo, registo: pos.registo, registo_existe: pos.registo_existe, catalogo_bom: pos.catalogo_bom, anuncio_bate: pos.anuncio_bate, bytes_anunciados: pos.bytes_anunciados, tempo_esgotado: !!pos.tempo_esgotado };
  if (pos.registo_existe && pos.catalogo_bom) {
    reg.fresco_depois.escritas_tentadas = Number(pos.json.chamadas_de_escrita);
    reg.fresco_depois.catalogo = pos.json.catalogo;
    reg.fresco_depois.nomes_da_ficha = pos.json.nomes_da_ficha;
    reg.fresco_depois.causa_da_herdanca = pos.json.causa_da_herdanca || null;
    reg.fresco_depois.procedencia = pos.json.procedencia;
    reg.fresco_depois.fichas = fichasDoRegisto(pos.json);
  } else {
    reg.fresco_depois.escritas_tentadas = null;
    reg.fresco_depois.catalogo = null;
    reg.fresco_depois.nomes_da_ficha = null;
    reg.fresco_depois.causa_da_herdanca = null;
  }
  const pinDepois = reg.fresco_depois.catalogo ? bateBanco(reg.fresco_depois.catalogo, reg.estado_depois) : null;
  reg.pin_do_estado_depois = pinDepois && pinDepois.partes;

  const esperadoOutros = reg.estado_antes.graus.filter((x) => x.indexOf(PAPEL + ':') !== 0);
  const medidoOutros = reg.estado_depois.graus.filter((x) => x.indexOf(PAPEL + ':') !== 0);
  const esperadoDepois = MODO === 'reversao' ? listaDaPagina : [];
  const entradasAntes = entradasDeAcl(reg.estado_antes.acl);
  const aclEsperadaDepois = MODO === 'reversao' ? entradasAntes : entradasAntes.filter((x) => x.split('=')[0] !== PAPEL);
  reg.conferencia = {
    os_graus_de_anon_depois_sao_os_que_este_modo_escreve: JSON.stringify(reg.estado_depois.graus_de_anon) === JSON.stringify(esperadoDepois),
    a_lista_de_graus_do_depois_bate_com_a_pagina: MODO === 'reversao' ? JSON.stringify(reg.estado_depois.graus_de_anon) === JSON.stringify(listaDaPagina) : JSON.stringify(listaDaPagina) === JSON.stringify(reg.fresco_depois.nomes_da_ficha ? unicos(reg.fresco_depois.nomes_da_ficha.graus_de_anon.map((x) => String(x).toUpperCase())) : ['AUSENTE']),
    a_entrada_de_papel_na_acl_e_a_do_modo: reg.estado_depois.tem_anon_na_acl === (MODO === 'reversao') && JSON.stringify(entradasDeAcl(reg.estado_depois.acl)) === JSON.stringify(aclEsperadaDepois),
    os_outros_papeis_inalterados: JSON.stringify(esperadoOutros) === JSON.stringify(medidoOutros) && OUTROS_PAPEIS.every((p) => JSON.stringify(reg.estado_antes.graus.filter((x) => x.indexOf(p + ':') === 0)) === JSON.stringify(reg.estado_depois.graus.filter((x) => x.indexOf(p + ':') === 0))),
    o_rls_e_a_forca_inalterados: reg.estado_antes.rls === reg.estado_depois.rls && reg.estado_antes.forca === reg.estado_depois.forca && reg.estado_depois.rls === true && reg.estado_depois.forca === false,
    as_politicas_inalteradas: JSON.stringify(reg.estado_antes.politicas) === JSON.stringify(reg.estado_depois.politicas) && JSON.stringify(reg.estado_antes.politicas_por_letra) === JSON.stringify(reg.estado_depois.politicas_por_letra),
    os_gatilhos_das_duas_mesas_inalterados: JSON.stringify(reg.estado_antes.gatilhos_nova) === JSON.stringify(reg.estado_depois.gatilhos_nova) && JSON.stringify(reg.estado_antes.gatilhos_concessao) === JSON.stringify(reg.estado_depois.gatilhos_concessao) && reg.estado_depois.gatilhos_nova.length === 0,
    a_funcao_da_trilha_inalterada: JSON.stringify(reg.estado_antes.funcao) === JSON.stringify(reg.estado_depois.funcao) && reg.estado_depois.funcao.length === 1 && String(reg.estado_depois.funcao[0]).indexOf('=nao=') > 0,
    as_linhas_da_mesa_inalteradas: reg.estado_antes.linhas === reg.estado_depois.linhas && Number.isFinite(reg.estado_depois.linhas),
    quem_escreveu_na_trilha_inalterado: JSON.stringify(reg.estado_antes.trilha) === JSON.stringify(reg.estado_depois.trilha),
    a_mesa_das_concessoes_inalterada: reg.estado_antes.acl_concessao === reg.estado_depois.acl_concessao && JSON.stringify(reg.estado_antes.graus_de_anon_concessao) === JSON.stringify(reg.estado_depois.graus_de_anon_concessao) && reg.estado_depois.graus_de_anon_concessao.length === 0,
    a_mesa_dos_municipios_inalterada: reg.estado_antes.acl_municipios === reg.estado_depois.acl_municipios && JSON.stringify(reg.estado_antes.graus_de_anon_municipios) === JSON.stringify(reg.estado_depois.graus_de_anon_municipios),
    a_causa_da_herdanca_inalterada: JSON.stringify(reg.estado_antes.defaultes) === JSON.stringify(reg.estado_depois.defaultes) && reg.estado_depois.defaultes.length > 0,
    a_causa_da_herdanca_lida_bate_com_a_do_registo_de_depois: JSON.stringify(unicos((((reg.fresco_depois || {}).causa_da_herdanca || {}).acls || []).map(String))) === JSON.stringify(reg.estado_depois.defaultes) && Number((((reg.fresco_depois || {}).causa_da_herdanca || {}).linhas_de_default_no_esquema)) === reg.estado_depois.defaultes.length,
    o_estado_de_antes_bate_com_o_registo_fresco_de_antes: !!(pinAntes && pinAntes.todas),
    o_estado_de_depois_bate_com_o_registo_fresco_de_depois: !!(pinDepois && pinDepois.todas),
    os_dois_registos_frescos_certificam_os_sql_em_disco: !!(reg.fresco_depois.fichas && conferePegada(reg.fresco_depois.fichas.candidata, txtCand) && conferePegada(reg.fresco_depois.fichas.reversao, txtRev) && conferePegada(reg.fresco_depois.fichas.preflight, readFileSync(caminhoReal(P.pref), 'utf8'))),
    os_dois_registos_frescos_sem_escritas: reg.fresco_antes.escritas_tentadas === 0 && reg.fresco_depois.escritas_tentadas === 0,
    os_dois_registos_frescos_verdes_sem_vermelhos: !!(reg.fresco_antes.verde && reg.fresco_depois.verde) && reg.fresco_antes.vermelhos.length === 0 && reg.fresco_depois.vermelhos.length === 0 && reg.fresco_antes.portoes >= MINIMO_PORTOES && reg.fresco_depois.portoes >= MINIMO_PORTOES,
  };
  reg.conferencia_de_verdes = Object.values(reg.conferencia).filter((v) => v === true).length;
} catch (e) {
  if (!erroDeEscrita && !erroDeRuntime) erroDeRuntime = String(e.message || e).slice(0, 400);
}

const conferenciaVerde = !erroDeEscrita && !erroDeRuntime && escreveuBanco && reg.conferencia && reg.conferencia_de_verdes === Object.keys(reg.conferencia || {}).length && !!(reg.fresco_depois && reg.fresco_depois.verde) && !!(reg.fresco_antes && reg.fresco_antes.verde);
reg.escreveu_banco = escreveuBanco;
reg.erro_de_escrita = erroDeEscrita;
reg.erro_de_runtime = erroDeRuntime;
reg.tempo_ms = Date.now() - t0;
reg.veredito = erroDeRuntime ? 'P299_DDL_ABORTADA PEN-57'
  : !escreveuBanco ? 'P299_DDL_ESCRITA_ABORTADA PEN-57'
    : conferenciaVerde ? (MODO === 'reversao' ? 'P299_DDL_REVERTIDA_E_CONFERIDA PEN-57' : 'P299_DDL_APLICADA_E_CONFERIDA PEN-57')
      : `P299_DDL_${MODO === 'reversao' ? 'REVERTIDA' : 'APLICADA'}_COM_CONFERENCIA_VERMELHA PEN-57`;
reg.o_que_prova = 'Com a frase literal deste modo: os dois SQL estao integros (bytes/md5 contra as fichas dos dois pre-voos frescos, e o pre-voo confere o proprio aplicador), o censo de statements por classe bate com o declarado e com a lista que a pagina do pre-voo le da ficha, as duas paginas sao transaccao unica e nomeiam uma so mesa, a face certa do pre-voo correu antes e a face certa depois (candidata julga os oito graus presentes, reversao julga os oito ausentes) com o catalogo do registo pino a pino contra o estado lido por esta peca, os graus de anon de depois sao os que este modo escreve, e os graus dos outros tres papeis, as duas politicas, o rls e a sua forca, os gatilhos das duas mesas, a funcao da trilha, as linhas da mesa, quem escreveu na trilha, a mesa das concessoes, a mesa dos municipios e as linhas de privilegio default do esquema ficaram identicos nos dois instantes.';
reg.o_que_NAO_prova = 'Nao prova o efeito em sessoes reais de nenhum papel: nenhum browser correu nesta corrida, e a superficie anonima do historico foi medida antes de aplicar (200 com zero linhas por falta de politica, 401 sem a chave, no registo da PEN-56). Depois do REVOKE o mesmo pedido tende a rebate de permissao em vez de conjunto vazio - o que se mede e a matriz anonima do p273 re-corrida com sufixo novo, nao esta peca. Nao toca na causa medida da heranca (as linhas de ALTER DEFAULT PRIVILEGES de classe r), em bfr_municipalities (PEN-60), em bfr_municipal_access_grants (PEN-54), no relforcerowsecurity nem nos graus de authenticated, e nao apaga linha nenhuma: apagamento e a PEN-59, com OK por linha. Nao executa nem autoriza publicacao, mint, rotacao, nova DDL nem push - cada um tem frase propria.';
reg.zeros = { ddl_de_terceiros: 0, publicacao: 0, mint: 0, rotacao: 0, push: 0, delete_de_dados: 0, linhas_escritas_ou_apagadas: 0, bytes_do_ar_alterados: 0, navegador: 0 };

writeFileSync(OUT, JSON.stringify(reg, null, 2) + '\n');
console.log('PEN-57 · modo ' + MODO + ' · escrito ' + escreveuBanco + ' · candidata ' + reg.ficheiros.candidata.md5 + ' · reversao ' + reg.ficheiros.reversao.md5 + ' · fresco antes (' + LADO + ') ' + (reg.fresco_antes ? reg.fresco_antes.veredito : 'AUSENTE'));
console.log('ESTADO_ANTES ' + JSON.stringify({ acl_tem_anon: reg.estado_antes ? reg.estado_antes.tem_anon_na_acl : null, graus_de_anon: reg.estado_antes ? reg.estado_antes.graus_de_anon : null, papeis: reg.estado_antes ? reg.estado_antes.papeis : null, linhas: reg.estado_antes ? reg.estado_antes.linhas : null, politicas: reg.estado_antes ? reg.estado_antes.politicas : null }));
console.log('ESTADO_DEPOIS ' + JSON.stringify({ acl_tem_anon: reg.estado_depois ? reg.estado_depois.tem_anon_na_acl : null, graus_de_anon: reg.estado_depois ? reg.estado_depois.graus_de_anon : null, papeis: reg.estado_depois ? reg.estado_depois.papeis : null, linhas: reg.estado_depois ? reg.estado_depois.linhas : null, acl: reg.estado_depois ? reg.estado_depois.acl : null }));
console.log('CONFERENCIA ' + JSON.stringify(reg.conferencia) + ' verdes=' + (reg.conferencia_de_verdes || 0) + '/' + Object.keys(reg.conferencia || {}).length);
console.log('FRESCO_DEPOIS ' + JSON.stringify(reg.fresco_depois || null));
console.log(reg.veredito + ' · leituras=' + reg.leituras_de_estado + ' escritas=' + reg.chamadas_de_escrita + ' · registo ' + OUT);
process.exit(conferenciaVerde ? 0 : 1);
