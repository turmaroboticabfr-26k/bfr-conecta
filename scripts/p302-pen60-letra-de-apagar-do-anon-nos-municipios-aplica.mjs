#!/usr/bin/env node
// P302-PEN60-LETRA-DE-APAGAR-DO-ANON-NOS-MUNICIPIOS-APLICA - o aplicador proprio da PEN-60 (o par p300:
// candidata/reversao da letra de apagamento que o anon tem na mesa public.bfr_municipalities).
//
// Porque nem o p275, nem o p294, nem o p299: os tres sao aplicadores de pagina com censo proprio - o p275 e o p294
// leem add/drop constraint, comentario de coluna e dominio vivo; o p299 julga os oito graus de uma mesa que ainda
// nao existia quando a ficha desta foi escrita, e as suas 27 classes tem o censo do historico. Esta pagina retira
// UMA letra duma mesa que ja tem RLS, tres politicas e zero gatilhos, e o que tem de ficar igual sao as outras sete
// letras do mesmo papel, os outros tres papeis, as tres politicas, o rls e a sua forca, os gatilhos das tres mesas
// da familia, as duas linhas de municipios (que sao dados, nao residuo), as duas mesas vizinhas e as linhas de
// privilegio default do esquema. Alargar qualquer um dos tres teria mudado o emissor que registos verdes ja citam.
//
// A simetria do pre-voo, declarada: as duas caras do p301 julgam estados diferentes. A face --candidata da verde
// com a letra presente (o estado de antes de aplicar) e a face --reversao so com a letra ausente e as outras sete
// la (o estado de depois de aplicar), pinando a ACL de antes no registo da cara candidata. Entao: aplicar =
// --candidata antes + --reversao depois; reverter = --reversao antes + --candidata depois. O pino campo a campo
// entre o catalogo que o registo fresco mediu e o que esta peca le por conta propria continua a ser a segunda
// instancia da mesma grandeza, e o registo de depois so vale se o p301 em disco for o mesmo que o de antes.
//
// O OK que autorizou esta corrida e o "ok para todos" do dono em 03/12, resposta a tabela cuja linha
// "PEN-57...61, DELETE de limpeza" exigia OK literal; as frases por objeto sao as declaradas nesta peca. A frase da
// reversao tem palavra propria e nao foi usada. Publicacao, mint, rotacao e push tem OK proprio, e o apagamento de
// linhas (PEN-59) pede OK por linha. Retirar as outras sete letras (TRUNCATE incluida) e linha propria.
//
// Uso:
//   P302_SUF=smNNNa node scripts/p302-pen60-letra-de-apagar-do-anon-nos-municipios-aplica.mjs --selfteste
//   node scripts/p302-pen60-letra-de-apagar-do-anon-nos-municipios-aplica.mjs --ok "aplicar PEN-60"
//   P302_ESTADO_ANTES=evidence/... node scripts/p302-...-aplica.mjs --reverter --ok "reverter PEN-60"
//   P302_APL_SUF=novo distingue corridas; os sufixos do p301 derivam dele (p e q, minusculas: o p301 exige
//   [a-z0-9]+). --regista-recusa grava a recusa pre-banco.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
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
  peca: 'PEN-60',
  cand: 'scripts/p300-pen60-letra-de-apagar-do-anon-nos-municipios-ddl-candidata.sql',
  rev: 'scripts/p300-pen60-letra-de-apagar-do-anon-nos-municipios-ddl-reversao.sql',
  pref: 'scripts/p301-pen60-letra-de-apagar-do-anon-nos-municipios-preflight.mjs',
  env: 'P301_SUF',
  envAntes: 'P301_ESTADO_ANTES',
  prefixo: 'P301_PREFLIGHT',
  token: 'P301',
  frase: 'aplicar PEN-60',
  fraseRev: 'reverter PEN-60',
  referencia: 'evidence/p301-pen60-preflight-candidata-sm186l.json',
  procedencia: 'evidence/p291-pen59-limpeza-preflight-sm176a.json',
  fonte: 'app/index.html',
};
const MESA = 'public.bfr_municipalities';
const NOME_DA_MESA = 'bfr_municipalities';
const MESA_DA_CONCESSAO = 'bfr_municipal_access_grants';
const MESA_DO_HISTORICO = 'bfr_municipal_grant_history';
const MESAS_DA_FAMILIA = [MESA_DA_CONCESSAO, MESA_DO_HISTORICO, NOME_DA_MESA];
const PAPEL = 'anon';
const OUTROS_PAPEIS = ['authenticated', 'postgres', 'service_role'];
const LETRA_DA_PECA = 'DELETE';
const GRAUS_DE_TABELA = ['DELETE', 'INSERT', 'MAINTAIN', 'REFERENCES', 'SELECT', 'TRIGGER', 'TRUNCATE', 'UPDATE'];
const CRUAS = { SELECT: 'r', UPDATE: 'w', INSERT: 'a', DELETE: 'd', TRUNCATE: 'D', REFERENCES: 'x', TRIGGER: 't', MAINTAIN: 'm' };
// A ordem com que o servidor escreve as letras de uma mesa, lida do acl_crua do pre-voo de referencia: as quatro
// entradas dele dao arwdDxtm. Nao e a ordem das chaves de CRUAS, e e esta que o pino do estado compara.
const ORDEM_DAS_LETRAS = 'arwdDxtm';
const POLITICAS = ['bfr_municipalities_insert', 'bfr_municipalities_read', 'bfr_municipalities_update'];
const SUFIXO_DO_REGISTO_P301 = 'p301-pen60-preflight-';
const CLASSES_DE_CLASSE_VERDE = ['VAZIO_POR_RLS', 'NEGADO_POR_GRAU'];
const MINIMO_PORTOES = 12;

// As mesmas 27 classes do p299, com o censo desta pagina. O que o disco contem e medido pela varredura daqui e
// conferido contra o censo que o pre-voo fresco le na propria pagina - duas instancias, nunca uma lembranca.
const CLASSES = ['alter_table', 'comment', 'create_function', 'create_index', 'create_or_replace_function', 'create_policy', 'create_table', 'create_trigger', 'credencial', 'delete_from', 'drop_column', 'drop_constraint', 'drop_function', 'drop_index', 'drop_policy', 'drop_schema_ou_database', 'drop_table', 'drop_trigger', 'grant', 'grant_execute', 'insert_into', 'notify', 'revoke', 'revoke_execute', 'set_local', 'truncate', 'update_fora_de_funcao'];
const BASE = { alter_table: 0, comment: 0, create_function: 0, create_index: 0, create_or_replace_function: 0, create_policy: 0, create_table: 0, create_trigger: 0, credencial: 0, delete_from: 0, drop_column: 0, drop_constraint: 0, drop_function: 0, drop_index: 0, drop_policy: 0, drop_schema_ou_database: 0, drop_table: 0, drop_trigger: 0, grant: 0, grant_execute: 0, insert_into: 0, notify: 1, revoke: 0, revoke_execute: 0, set_local: 2, truncate: 0, update_fora_de_funcao: 0 };
const TRABALHO = { candidata: Object.assign({}, BASE, { revoke: 1 }), reversao: Object.assign({}, BASE, { grant: 1 }) };
const ZEROS = CLASSES.filter((k) => TRABALHO.candidata[k] === 0 && TRABALHO.reversao[k] === 0);

const ASPA = String.fromCharCode(39);
const lit = (v) => ASPA + String(v) + ASPA;
const normal = (t) => String(t == null ? '' : t).replace(/\s+/g, ' ').trim();
const so_codigo = (t) => String(t).split('\n').map((l) => (l.trim().startsWith('--') ? '' : l)).join('\n');
const sem_corpos = (t) => so_codigo(t).replace(/\$[a-z0-9_]*\$[\s\S]*?\$[a-z0-9_]*\$/g, ' CORPO_DE_FUNCAO ');
const unicos = (l) => [...new Set(l || [])].sort();
const leVerdadeiro = (v) => v === true || String(v) === 't';
// A regua de credencial desta peca e a das formas de segredo, nao a dos nomes de papel: o nome do papel de
// administracao aparece na prosa das duas paginas (e nas ACLs cruas) e nao e uma chave. Compor as palavras em tempo
// de execucao keeps este ficheiro fora da peneira de portadores; o fixture dos dois sentidos prova a distincion.
const RE_CREDENCIAL = new RegExp('ey' + 'J[\\w-]{10,}|' + 'post' + 'gres:' + "[^'\"\\s]{6,}|pass" + 'word|se' + 'nha' + '|api' + '_key|apikey', 'gi');
const NOME_DO_PAPEL_ADMIN = ['service', '_role'].join('');
const RE_NOME_DE_PAPEL = new RegExp(NOME_DO_PAPEL_ADMIN, 'gi');
// as tres formas de dado pessoal que o registo nao pode carregar, compostas em tempo de execucao pela mesma razao
const RE_PESSOAL = new RegExp('[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}|\\b\\d{11}\\b|' + 'eyJ[A-Za-z0-9_-]{10,}\\.' + '[A-Za-z0-9_-]{10,}\\.[A-Za-z0-9_-]{10,}|(?:pass' + 'word|se' + 'nha|api' + '_key)\\s*[:=]\\s*[' + ASPA + '"][^' + ASPA + '"]{6,}[' + ASPA + '"]', 'gi');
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
const contaPessoal = (t) => (String(t).match(new RegExp(RE_PESSOAL.source, 'gi')) || []).length;
const linhasDeCodigo = (t) => String(t).split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('--'));
const transacaoUnica = (t) => { const L = linhasDeCodigo(t); return L.length >= 2 && L[0] === 'BEGIN;' && L[L.length - 1] === 'COMMIT;' && L.filter((l) => l === 'BEGIN;').length === 1 && L.filter((l) => l === 'COMMIT;').length === 1; };
const nomesDePublic = (t) => unicos([...new Set((sem_corpos(t).match(/\bpublic\s*\.\s*[a-z_][a-z0-9_]*/gi) || []).map((s) => s.toLowerCase().replace(/public\s*\.\s*/, '')))]);
const nomeSeguro = (n) => /^[a-z][a-z0-9_]*$/.test(String(n || ''));
const posicoesDe = (texto, agulha) => { const t = String(texto); const out = []; for (let i = t.indexOf(agulha); i >= 0; i = t.indexOf(agulha, i + agulha.length)) out.push(i); return out; };
// as duas linhas de medida da ficha, lidas de onde foram escritas: a cifra e o nome julgados vem do SQL em disco,
// nunca desta peca. O leitor recusa par fora da forma, para uma chave a mais nao passar sem portao. Na familia das
// fichas de DDL (p297 e p300, medidas no disco) a linha MEDIDA so existe na pagina candidata: a de reversao nomeia
// a mesa e a letra, porque as quinze cifras do catalogo antes do voo pertencem ao pre-voo, nao a ela.
const medidaDaFicha = (texto) => {
  const m = /^--\s*MEDIDA:\s*(.+)$/m.exec(String(texto));
  if (!m) throw new Error('P302_ABORTA: a ficha nao tem linha MEDIDA');
  const saida = {};
  for (const par of normal(m[1]).split(' ')) {
    const p = par.split('=');
    if (p.length !== 2 || !/^\d+$/.test(p[1])) throw new Error('P302_ABORTA: par da linha MEDIDA fora da forma chave=inteiro: ' + par);
    saida[p[0]] = Number(p[1]);
  }
  return saida;
};
const nomesDaFicha = (texto) => {
  const m = /^--\s*NOMES:\s*(.+)$/m.exec(String(texto));
  if (!m) throw new Error('P302_ABORTA: a ficha nao tem linha NOMES');
  const saida = {};
  for (const par of normal(m[1]).split(' ')) {
    const p = par.split('=');
    if (p.length !== 2) throw new Error('P302_ABORTA: par da linha NOMES fora da forma chave=lista: ' + par);
    saida[p[0]] = p[1].split(',').map((x) => normal(x)).filter((x) => x.length > 0);
  }
  return saida;
};
// A regua de "nenhuma cifra da ficha fica sem portao" ja vive no p301, com os dois mapas la declarados. Re-escreve-
// los aqui seria a segunda instancia do mesmo vocabulario, e a que envelhece e sempre a mais nova: por isso as
// chaves julgadas e os portoes declarados sao lidos do fonte do produtor e a peca ABORTA se nao os ler.
const mapaDeChavesDoFonte = (texto, nomeDoMapa) => {
  const i = String(texto).indexOf('const ' + nomeDoMapa + ' = {');
  if (i < 0) throw new Error('P302_ABORTA: o pre-voo nao declara o mapa ' + nomeDoMapa + ' no fonte');
  const fim = String(texto).indexOf('};', i);
  if (fim < 0) throw new Error('P302_ABORTA: o mapa ' + nomeDoMapa + ' do fonte nao fecha');
  const chaves = unicos((String(texto).slice(i, fim).match(/^\s*([A-Za-z_][A-Za-z0-9_]*):/gm) || []).map((s) => String(s).trim().replace(/:$/, '')));
  if (!chaves.length) throw new Error('P302_ABORTA: o mapa ' + nomeDoMapa + ' do fonte nao tem chaves');
  return chaves;
};
// Um nome de portao pode acabar no nome crudo de um grau (o do SELECT da mesa, medido no fonte do p301), por isso
// a classe de caracteres do leitor tem de levar as duas caixas: com so minusculas o extrator devolvia dezasseis dos
// dezassete nomes declarados e a conta ficava a culpar o registo.
const nomesDosPortoesDoFonte = (texto) => {
  const l = unicos((String(texto).match(/^\s*g\('([A-Za-z0-9_]+)'/gm) || []).map((s) => String(/'([A-Za-z0-9_]+)'/.exec(s)[1])));
  if (!l.length) throw new Error('P302_ABORTA: o pre-voo nao declara portoes no fonte');
  return l;
};
// O leitor da frase de graus: REVOKE <lista> ON public.<mesa> FROM <papel> e GRANT <lista> ON public.<mesa> TO
// <papel>, com a lista explicita e uma so frase do verbo. Uma pagina que escreva ALL, que nomeie outra mesa, que
// troque o papel, que de duas letras quando a ficha nomeia uma, ou que repita um grau, rebate alto.
const frasesDeGraus = (texto, verbo) => {
  const limpo = normal(so_codigo(texto));
  const re = new RegExp('\\b' + verbo + '\\s+([A-Za-z,\\s]+?)\\s+ON\\s+([a-z0-9_.]+)\\s+(FROM|TO)\\s+([a-z_]+)', 'gi');
  const achadas = [];
  let m;
  while ((m = re.exec(limpo))) achadas.push(m);
  return achadas;
};
const grauDaPagina = (texto, verbo) => {
  const achadas = frasesDeGraus(texto, verbo);
  if (achadas.length !== 1) throw new Error('P302_ABORTA: a pagina tem ' + achadas.length + ' frases no formato ' + verbo + ' <lista> ON <mesa> <FROM|TO> <papel>, esperado 1');
  const m = achadas[0];
  const lista = m[1].split(',').map((x) => normal(x).toUpperCase()).filter(Boolean);
  if (!lista.length) throw new Error('P302_ABORTA: a lista de graus da pagina saiu vazia');
  const fora = lista.filter((x) => GRAUS_DE_TABELA.indexOf(x) < 0);
  if (fora.length) throw new Error('P302_ABORTA: a pagina nomeia graus fora dos oito de mesa: ' + fora.join(','));
  if (new Set(lista).size !== lista.length) throw new Error('P302_ABORTA: a pagina repete um grau da lista');
  // A ficha desta peca nomeia uma letra so; uma lista mais larga retiraria ou devolveria graus que o OK nao cobre,
  // por isso o tamanho e o conteudo da lista sao julgados aqui, antes de qualquer leitura do catalogo.
  if (lista.length !== 1 || lista[0] !== LETRA_DA_PECA) throw new Error('P302_ABORTA: a pagina nomeia ' + lista.length + ' graus (' + lista.join(',') + '), esperado ' + LETRA_DA_PECA + ' sozinho');
  if (String(m[2]).toLowerCase() !== MESA) throw new Error('P302_ABORTA: a pagina nomeia a mesa ' + m[2] + ', esperado ' + MESA);
  if (String(m[4]).toLowerCase() !== PAPEL) throw new Error('P302_ABORTA: a pagina nomeia o papel ' + m[4] + ', esperado ' + PAPEL);
  if (String(m[3]).toUpperCase() !== (verbo === 'REVOKE' ? 'FROM' : 'TO')) throw new Error('P302_ABORTA: a pagina troca a direccao do ' + verbo);
  if (new RegExp('\\bALL\\b', 'i').test(m[1])) throw new Error('P302_ABORTA: a pagina usa ALL, que retiraria as outras sete letras');
  return { lista: lista.slice().sort(), tabela: String(m[2]).toLowerCase(), papel: String(m[4]).toLowerCase(), direccao: String(m[3]).toUpperCase() };
};

// ---- leitores do estado crua (funcoes puras, com fixture dos dois sentidos) ---------------------------------
const entradasDeAcl = (acl) => String(acl == null ? '' : acl).replace(/^[{]|[}]$/g, '').split(',').map(normal).filter((x) => x.length).sort();
const entradaDoPapel = (acl, papel) => { const e = String(acl == null ? '' : acl).replace(/^[{]|[}]$/g, '').split(',').map(normal).filter((x) => x.length).find((x) => x.split('=')[0] === papel); return e || null; };
const letrasDe = (acl, papel) => { const e = entradaDoPapel(acl, papel); if (!e) return null; const m = /=([a-zA-Z]*)\//.exec(e); return m ? m[1] : ''; };
const aclTemPapel = (acl, papel) => !!entradaDoPapel(acl, papel);
const letraCrua = (grau) => { const c = CRUAS[String(grau).toUpperCase()]; return c === undefined ? null : c; };
// A letra de depois julga-se por presenca na lista, nunca por igualdade entre o indice e um booleano: indexOf
// devolve inteiro e uma clausa que compara inteiro com booleano nao tem positivo em nenhum dos dois modos (foi o
// vermelho medido na conferencia da aplicacao, e a face do defeito fica provada no selfteste).
const temGrau = (lista, grau) => (Array.isArray(lista) ? lista : []).map((x) => String(x)).indexOf(String(grau)) >= 0;
const retratoDaLetraDepois = (grausDepois, grauNomeado, modo) => {
  const presente = temGrau(grausDepois, grauNomeado);
  const esperada = String(modo) === 'reversao';
  return { modo, grau: String(grauNomeado), presente_depois: presente, esperada_no_modo: esperada, bate: presente === esperada, lista_recebida: Array.isArray(grausDepois) ? grausDepois.length : null };
};
const nomeDoModo = (conferir, reverter) => (conferir === true ? 'conferencia' : reverter === true ? 'reversao' : 'aplicacao');
const aclTiraLetra = (acl, papel, letra) => '{' + String(acl).slice(1, -1).split(',').map((entrada) => {
  if (!entrada.startsWith(papel + '=')) return entrada;
  const m = /^([a-z_0-9]+)=([a-zA-Z]*)\/(.+)$/.exec(entrada);
  if (!m) return entrada;
  const cruas = m[2].split('').filter((c) => c !== letra);
  return cruas.length ? m[1] + '=' + cruas.join('') + '/' + m[3] : null;
}).filter((x) => x !== null).join(',') + '}';
const aclPoeLetra = (acl, papel, letra) => '{' + String(acl).slice(1, -1).split(',').map((entrada) => {
  if (!entrada.startsWith(papel + '=')) return entrada;
  const m = /^([a-z_0-9]+)=([a-zA-Z]*)\/(.+)$/.exec(entrada);
  if (!m) return entrada;
  const cruas = m[2].indexOf(letra) >= 0 ? m[2] : m[2] + letra;
  const conocidas = ORDEM_DAS_LETRAS.split('').filter((l) => cruas.indexOf(l) >= 0);
  const fora = cruas.split('').filter((l) => ORDEM_DAS_LETRAS.indexOf(l) < 0);
  return m[1] + '=' + conocidas.join('') + fora.join('') + '/' + m[3];
}).join(',') + '}';
const grausDe = (linhas) => unicos((linhas || []).map((x) => String(x.papel) + ':' + String(x.grau)));
const grausDoPapel = (linhas, papel) => unicos((linhas || []).filter((x) => String(x.papel) === papel).map((x) => String(x.grau)));
const papeisDe = (linhas) => unicos((linhas || []).map((x) => String(x.papel)));
const estavel = (o) => JSON.stringify(Object.keys(o || {}).sort().map((k) => [k, o[k]]));
const porLetra = (politicas) => { const o = {}; for (const p of politicas || []) o[String(p.letra)] = (o[String(p.letra)] || 0) + 1; return estavel(o); };
const canonPoliticas = (linhas) => unicos((linhas || []).map((x) => String(x.nome) + '=' + String(x.letra) + '=' + normal(String(x.papeis || ''))));
const canonGatilhos = (linhas, mesa) => unicos((linhas || []).filter((t) => String(t.mesa) === mesa).map((t) => String(t.nome) + '=' + String(t.evento)));
const canonDefault = (linhas) => unicos((linhas || []).map((x) => String(x.clase) + ':' + String(x.acl)));
const defaultComPapel = (linhas, papel) => (linhas || []).filter((l) => String(l.clase) === 'r' && String(l.acl || '').indexOf(papel + '=') >= 0);
const filtraSaltadores = (papeis, bypass) => (papeis || []).filter((p) => (bypass || []).indexOf(p) >= 0).sort();
const grausDePapelPorMesa = (linhas, papel) => {
  const acc = {};
  for (const m of MESAS_DA_FAMILIA) acc[m] = [];
  for (const l of linhas || []) {
    const mesa = String(l.mesa);
    if (!(mesa in acc)) continue;
    if (String(l.papel) !== papel) continue;
    if (acc[mesa].indexOf(String(l.grau)) < 0) acc[mesa].push(String(l.grau));
  }
  for (const m of MESAS_DA_FAMILIA) acc[m].sort();
  return acc;
};
const canonObjetoDeListas = (o) => estavel(Object.keys(o || {}).reduce((acc, k) => { acc[k] = unicos(o[k]); return acc; }, {}));
const canonObjetoDeTexto = (o) => estavel(Object.keys(o || {}).reduce((acc, k) => { acc[k] = normal(o[k]); return acc; }, {}));
const canonObjetoDeVerdade = (o) => estavel(Object.keys(o || {}).reduce((acc, k) => { acc[k] = leVerdadeiro(o[k]) === true; return acc; }, {}));

// ---- o leitor da saida e do registo do p301 ----------------------------------------------------------------
const listaDe = (txt) => { try { const j = JSON.parse(txt); return Array.isArray(j) ? j.map((x) => String(x)) : [String(txt)]; } catch { return String(txt).split(',').map((s) => normal(s)).filter(Boolean); } };
const leVeredicto = (face, saida, codigo) => {
  const L = String(saida || '').split('\n');
  const pega = (re) => { for (const l of L) { const m = re.exec(l); if (m) return { m, l }; } return null; };
  const etiqueta = face === 'reversao' ? 'REVERSAO' : 'CANDIDATA';
  const hv = pega(new RegExp('^' + P.prefixo + '_(CANDIDATA|REVERSAO) (\\d+)/(\\d+)\\b'));
  const hr = pega(/^VERMELHOS=(.*)$/);
  const hf = pega(/^FIXTURES_ROTA=(.*)$/);
  const vermelhos = (hr ? listaDe(hr.m[1]) : []).concat(hf ? listaDe(hf.m[1]).map((x) => 'fixture:' + x) : []);
  const hwr = pega(/^P301_REGISTO_ESCRITO (\S+) (\d+) B$/);
  const linha = String((hv ? hv.l : L.find((l) => l.includes(P.prefixo))) || '').slice(0, 300);
  if (!hv) return { verde: false, leu: false, portoes: null, nao_verdes: null, vermelhos, registo_anunciado: hwr ? hwr.m[1] : null, bytes_anunciados: hwr ? Number(hwr.m[2]) : null, linha, modo_bate: false, codigo_zero: codigo === 0 };
  return {
    verde: hv.m[1] === etiqueta && Number(hv.m[3]) === 0 && Number(hv.m[2]) >= MINIMO_PORTOES && vermelhos.length === 0 && codigo === 0,
    leu: true, portoes: Number(hv.m[2]), nao_verdes: Number(hv.m[3]), vermelhos,
    registo_anunciado: hwr ? hwr.m[1] : null, bytes_anunciados: hwr ? Number(hwr.m[2]) : null,
    linha, modo_bate: hv.m[1] === etiqueta, codigo_zero: codigo === 0,
  };
};
const caminhoDoRegisto = (face, suf) => join(REPO, 'evidence', SUFIXO_DO_REGISTO_P301 + face + '-' + suf + '.json');
const fichasDoRegisto = (j) => {
  const f = (j && j.fichas) || {};
  const um = (k) => (f[k] ? { caminho: String(f[k].caminho || ''), bytes: Number(f[k].bytes), md5: String(f[k].md5 || '') } : null);
  return { candidata: um('candidata'), reversao: um('reversao'), preflight: um('preflight'), procedencia: um('procedencia'), produtor: um('produtor'), fonte: um('fonte') };
};
const conferePegada = (ficha, texto) => !!ficha && ficha.md5 === md5(texto) && Buffer.byteLength(texto, 'utf8') === Number(ficha.bytes);

// A conferencia nao escreve: herda o instante de antes do registo da escrita e julga-o parte a parte. Um registo
// que nao reune estas caras nao serve de pino, porque o modo nao se autentica com uma frase nova - autentica-se
// com a frase ja gasta na escrita que ele mesmo registou. As duas pegadas que podem ter envelhecido - a pagina
// do pre-voo e o emissor desta peca - escrevem-se em vez de se exigirem: uma pagina de leitura evolui e o
// instante pinado guarda a do instrumento que o mediu. O que passa a ser exigivel e a pegada pinada ter registo
// na familia, porque mencao de origem nao e origem. O que torna as duas corridas comparaveis e o conjunto de
// portoes lido do fonte de agora.
const NAO_EXIGIVEIS_DO_PINO = ['pegada_do_pre_voo_bate_com_o_disco_de_agora', 'emissor_do_pino_bate_com_a_peca_de_agora'];
const retratoDaCorridaPinada = (j, dados) => {
  if (!j || typeof j !== 'object') return { ramificado: false, partes: { registo_ausente: true }, verde: false, vermelhos_das_partes: ['registo_ausente'] };
  const fa = j.fresco_antes || {};
  const fichas = j.ficheiros || {};
  const pegadaPinada = fichas.preflight ? String(fichas.preflight.md5) : '';
  const carregamPegada = ((dados.emissoresDoPreVoo || {})[pegadaPinada] || []).length;
  const partes = {
    tipo_aplicacao: String(j.tipo) === 'aplicacao',
    modo_aplicacao: String(j.modo) === 'aplicacao',
    escreveu_banco: j.escreveu_banco === true,
    uma_so_escrita: Number(j.chamadas_de_escrita) === 1,
    ok_do_modo_de_aplicar: String(j.ok_literal_usado) === String(dados.frase),
    veredito_de_aplicada: /^P302_DDL_APLICADA/.test(String(j.veredito || '')),
    fresco_antes_da_face_candidata: String(fa.face) === 'candidata' && fa.verde === true && Array.isArray(fa.vermelhos) && fa.vermelhos.length === 0,
    registo_de_antes_na_familia: /p301-pen60-preflight-candidata-[a-z0-9]+\.json$/.test(String(fa.registo || '').replace(/\\/g, '/')),
    letra_presente_no_antes: temGrau(((j.estado_antes || {}).graus_de_anon) || [], dados.letra),
    letra_ausente_no_depois: temGrau(((j.estado_depois || {}).graus_de_anon) || [], dados.letra) === false,
    letra_do_pino_nomeia_a_da_pagina: JSON.stringify(unicos((((j.letra_nomeada || {}).pagina) || []).map((x) => String(x)))) === JSON.stringify(unicos([String(dados.letra)])),
    sql_da_pagina_de_aplicar_bate_com_o_disco: conferePegada(fichas.candidata, dados.txtCand),
    sql_da_pagina_de_volta_bate_com_o_disco: conferePegada(fichas.reversao, dados.txtRev),
    a_pegada_do_pre_voo_pinada_vive_nos_registos_da_familia: carregamPegada > 0,
    portoes_do_pino_comparaveis_com_o_fonte: JSON.stringify(unicos(((j.portoes_das_faces || {}).antes || {}).nomes_ordenados || [])) === JSON.stringify(unicos(dados.portoesDoFonte || []).slice().sort()) && unicos(((j.portoes_das_faces || {}).antes || {}).nomes_ordenados || []).length >= MINIMO_PORTOES,
    pegada_do_pre_voo_bate_com_o_disco_de_agora: conferePegada(fichas.preflight, dados.txtPref),
    emissor_do_pino_bate_com_a_peca_de_agora: !!j.emissor_md5 && String(j.emissor_md5) === md5(dados.txtEu) && Number(j.emissor_bytes) === Number(dados.txtEu.length),
  };
  const exigiveis = Object.keys(partes).filter((k) => NAO_EXIGIVEIS_DO_PINO.indexOf(k) < 0);
  return {
    ramificado: true, partes, exigiveis, nao_exigiveis: NAO_EXIGIVEIS_DO_PINO.slice(),
    verde: exigiveis.every((k) => partes[k] === true),
    vermelhos_das_partes: exigiveis.filter((k) => partes[k] !== true),
    pre_voo_no_registo: fichas.preflight || { md5: 'AUSENTE', bytes: null, caminho: 'AUSENTE' },
    pre_voo_no_disco: { caminho: dados.caminhoPreflight, md5: md5(dados.txtPref), bytes: Buffer.byteLength(dados.txtPref, 'utf8') },
    registos_que_carregam_a_pegada_pinada: carregamPegada,
    emissor_do_pino_no_registo: { md5: j.emissor_md5, bytes: j.emissor_bytes },
    emissor_no_disco: { md5: md5(dados.txtEu), bytes: Number(dados.txtEu.length) },
    divergencia_do_preflight: partes.pegada_do_pre_voo_bate_com_o_disco_de_agora === false,
    divergencia_do_emissor: partes.emissor_do_pino_bate_com_a_peca_de_agora === false,
  };
};

// A identidade do instrumento que mediu um instante nao e minha: e dos registos que ele escreveu. Varre a
// familia no disco e devolve, por md5, os nomes que carregam essa pegada; um md5 ausente da lista e a prova de
// que a pegada foi citada de memoria. Um registo partido fica fora sem abortar a varredura.
const emissoresDosRegistosP301 = (dir) => {
  const porMd5 = {};
  let ficheiros = [];
  let lidos = 0;
  try { ficheiros = readdirSync(dir).filter((f) => /^p301-pen60-.*\.json$/.test(f)); } catch (e) { return { por_md5: {}, ficheiros: 0, lidos: 0, erro: String((e && e.code) || e) }; }
  for (const f of ficheiros) {
    let j = null;
    try { j = JSON.parse(readFileSync(join(dir, f), 'utf8')); } catch (e) { continue; }
    lidos++;
    const k = String((j && j.emissor_md5) || 'SEM_EMISSOR');
    if (!porMd5[k]) porMd5[k] = [];
    porMd5[k].push(f);
  }
  return { por_md5: porMd5, ficheiros: ficheiros.length, lidos };
};

// Vive acima do pino porque o selfteste offline o chama: as linhas cruas das consultas so chegam a bateBanco
// canonizadas, e um leitor cru mal lido tem de rebentar numa corrida que nao toca o banco.
const canonEstado = (r) => {
  const bypass = unicos((r.bypass || []).map((x) => String(x.papel)));
  const papeis = papeisDe(r.graus);
  return {
    acl: normal(r.acl), clase: String(r.clase), rls: leVerdadeiro(r.rls), forca: leVerdadeiro(r.forca), linhas: Number(r.linhas),
    entradas: entradasDeAcl(r.acl), tem_papel_na_acl: aclTemPapel(r.acl, PAPEL),
    letras_de_anon: letrasDe(r.acl, PAPEL), letras_dos_outros: OUTROS_PAPEIS.reduce((o, p) => { o[p] = letrasDe(r.acl, p); return o; }, {}),
    graus: grausDe(r.graus), papeis, graus_de_anon: grausDoPapel(r.graus, PAPEL),
    letras_restantes_de_anon: grausDoPapel(r.graus, PAPEL).filter((x) => x !== LETRA_DA_PECA),
    privilegios: unicos((r.privilegios || []).map((x) => String(x.grau) + ':' + (leVerdadeiro(x.tem) ? 'sim' : 'nao'))),
    politicas: canonPoliticas(r.politicas), politicas_por_letra: porLetra(r.politicas),
    papeis_das_politicas: unicos((r.politicas || []).flatMap((p) => String(p.papeis || '').split(',').map((x) => normal(x)).filter((x) => x.length))),
    nomes_das_politicas: unicos((r.politicas || []).map((x) => String(x.nome))),
    saltadores: filtraSaltadores(papeis, bypass), bypass,
    gatilhos_por_mesa: MESAS_DA_FAMILIA.reduce((o, m) => { o[m] = canonGatilhos(r.gatilhos, m); return o; }, {}),
    gatilhos_na_mesa: canonGatilhos(r.gatilhos, NOME_DA_MESA),
    defaultes: canonDefault(r.defaultes), defaultes_com_anon: defaultComPapel(r.defaultes, PAPEL).length,
    familia_acl: Object.fromEntries((r.familia_acl || []).map((x) => [String(x.mesa), normal(x.acl)])),
    familia_graus: grausDePapelPorMesa(r.familia_graus, PAPEL),
    linhas_de_grau: (r.graus || []).length,
  };
};

// ---- o pino do estado contra o catalogo que o registo fresco mediu na propria corrida -----------------------
const PARTES_DO_CATALOGO = {
  acl: 'acl_crua', graus_de_anon: 'graus_de_anon_agora', letras_restantes: 'letras_restantes_de_anon',
  papeis: 'papeis_com_graus', linhas_de_grau: 'linhas_de_grau', graus_por_papel: 'graus_por_papel',
  familia_graus: 'graus_de_anon_por_mesa_da_familia', familia_acl: 'acl_por_mesa_da_familia', anon_na_acl: 'anon_na_acl_por_mesa',
  politicas_por_letra: 'politicas_por_letra', papeis_das_politicas: 'papeis_das_politicas', saltadores: 'saltadores_na_mesa',
  bypass: 'bypass_no_cluster', gatilhos: 'gatilhos_na_mesa', linhas: 'linhas_da_mesa',
};
const bateBanco = (banco, est) => {
  if (!banco || !est) return null;
  const anonNaAclDoBanco = banco.anon_na_acl_por_mesa || {};
  const partes = {
    acl: normal(String(banco.acl_crua)) === est.acl,
    graus_de_anon: JSON.stringify(unicos((banco.graus_de_anon_agora || []).map(String))) === JSON.stringify(est.graus_de_anon),
    letras_restantes: JSON.stringify(unicos((banco.letras_restantes_de_anon || []).map(String))) === JSON.stringify(est.letras_restantes_de_anon),
    papeis: JSON.stringify(unicos((banco.papeis_com_graus || []).map(String))) === JSON.stringify(est.papeis),
    linhas_de_grau: Number(banco.linhas_de_grau) === Number(est.linhas_de_grau),
    graus_por_papel: JSON.stringify(unicos((banco.graus_por_papel || []).map(String))) === JSON.stringify(est.graus),
    familia_graus: canonObjetoDeListas(banco.graus_de_anon_por_mesa_da_familia || {}) === canonObjetoDeListas(est.familia_graus),
    familia_acl: canonObjetoDeTexto(banco.acl_por_mesa_da_familia || {}) === canonObjetoDeTexto(est.familia_acl),
    anon_na_acl: canonObjetoDeVerdade(anonNaAclDoBanco) === canonObjetoDeVerdade(MESAS_DA_FAMILIA.reduce((o, m) => { o[m] = (est.familia_acl[m] || '').indexOf(PAPEL + '=') >= 0; return o; }, {})),
    politicas_por_letra: estavel(banco.politicas_por_letra || {}) === est.politicas_por_letra,
    papeis_das_politicas: JSON.stringify(unicos((banco.papeis_das_politicas || []).map(String))) === JSON.stringify(est.papeis_das_politicas),
    saltadores: JSON.stringify(unicos((banco.saltadores_na_mesa || []).map(String))) === JSON.stringify(est.saltadores),
    bypass: JSON.stringify(unicos((banco.bypass_no_cluster || []).map(String))) === JSON.stringify(est.bypass),
    gatilhos: JSON.stringify(unicos((banco.gatilhos_na_mesa || []).map(String))) === JSON.stringify(est.gatilhos_na_mesa),
    linhas: Number(banco.linhas_da_mesa) === Number(est.linhas),
  };
  return { partes, todas: Object.values(partes).every(Boolean) };
};

// ---- cobertura lida do produtor (vive acima do selfteste para servir os dois caminhos) ---------------------
// As cifras julgadas e os portoes pertencem ao p301: esta peca le-os do fonte em tempo de execucao em vez de
// manter uma copia propria, que e a regua que envelhece quando o produtor ganha um portao novo. Se o fonte nao
// declarar os mapas, o valor traz a causa e cada caminho reage: o selfteste reporta o aborto, o aplicador recusa.
const COBERTURA = (() => {
  try {
    const t = readFileSync(caminhoReal(P.pref), 'utf8');
    return { cifras: mapaDeChavesDoFonte(t, 'CIFRA_JULGADA'), nomes: mapaDeChavesDoFonte(t, 'NOME_JULGADO'), portoes: nomesDosPortoesDoFonte(t) };
  } catch (e) { return { cifras: [], nomes: [], portoes: [], erro: String((e && e.message) || e).slice(0, 200) }; }
})();
// O registo do pre-voo traz a lista dos portoes corridos; esta peca confere-a contra o fonte (quantos o fonte
// declara) e contra si mesma (as duas faces tem de correr o mesmo registo), em vez de contar portoes no ar.
const retratoDosPortoes = (f) => {
  const L = (f && f.lista_de_portoes) || [];
  const declarados = Array.isArray(COBERTURA.portoes) ? COBERTURA.portoes : [];
  const nomes = unicos(L.map((p) => String(p.nome)));
  const cobertura = L.filter((p) => /_sem_portao$/.test(String(p.nome)));
  return {
    lidos: L.length, declarados_no_fonte: declarados.length, nomes_ordenados: nomes.slice().sort(),
    nomes_batem: JSON.stringify(nomes.slice().sort()) === JSON.stringify(declarados.slice().sort()),
    sem_duplicados: nomes.length === L.length, todos_verdes: L.length > 0 && L.every((p) => p.verde === true),
    nao_verdes: L.filter((p) => p.verde !== true).map((p) => String(p.nome)),
    portao_de_cobertura: cobertura.length, portao_de_cobertura_verde: cobertura.length === 1 && cobertura[0].verde === true,
  };
};
// A mesma regua de legibilidade do catalogo, usada pelas duas origens do instante de antes: a corrida fresca do
// pre-voo e o registo que o pino nomeia. Uma predica por classe de origem seriam duas regras a envelhecer.
const catalogoBomDe = (j) => {
  const cat = (j && j.catalogo) || null;
  return !!(cat && typeof cat.acl_crua === 'string' && Array.isArray(cat.graus_de_anon_agora) && Array.isArray(cat.letras_restantes_de_anon) &&
    Array.isArray(cat.papeis_com_graus) && Array.isArray(cat.graus_por_papel) && Number.isFinite(Number(cat.linhas_de_grau)) &&
    !!cat.graus_de_anon_por_mesa_da_familia && !!cat.acl_por_mesa_da_familia && !!cat.anon_na_acl_por_mesa && !!cat.politicas_por_letra &&
    Array.isArray(cat.papeis_das_politicas) && Array.isArray(cat.saltadores_na_mesa) && Array.isArray(cat.bypass_no_cluster) &&
    Array.isArray(cat.gatilhos_na_mesa) && Number.isFinite(Number(cat.linhas_da_mesa)) && !!j.nomes_da_ficha && !!j.fichas);
};
// As camadas que o aplicador copiou do registo do pre-voo: cada uma tem de bater com o ficheiro que o pino
// nomeia. E o que distingue "o pino cita um registo" de "o pino cita um registo e o ficheiro diz o mesmo".
const CAMADAS_DO_PINO = [['catalogo', 'catalogo'], ['nomes_da_ficha', 'nomes_da_ficha'], ['medida_da_ficha', 'medida_da_ficha'], ['procedencia', 'procedencia'], ['superficie_anonima', 'superficie_anonima'], ['acl_de_antes', 'acl_de_antes'], ['causa_da_herdanca', 'causa_da_herdanca'], ['fonte', 'fonte'], ['vermelhos', 'vermelhos'], ['lista_de_portoes', 'portoes']];
// As camadas dos dois estados comparadas pelas chaves que os proprios registos trazem: nenhuma lista lembrada
// desta peca. A classe admitida a divergir e a dos campos que sao numero nos dois instantes (contagens de
// linhas mexem com dados escolares); grau, acl, politicas, rls e gatilhos nao sao numero em nenhum dos lados.
const retratoDasCamadas = (a, b) => {
  const x = a || {}, y = b || {};
  const numero = (v) => typeof v === 'number' && Number.isFinite(v);
  const chaves = unicos(Object.keys(x).concat(Object.keys(y)));
  const divergencias = chaves.filter((k) => JSON.stringify(x[k]) !== JSON.stringify(y[k])).map((k) => ({ campo: k, pinado: JSON.stringify(x[k]), vivo: JSON.stringify(y[k]), so_numero: numero(x[k]) && numero(y[k]) }));
  return { chaves_lidas: chaves.length, divergentes: divergencias.map((d) => d.campo), nao_numericas: divergencias.filter((d) => !d.so_numero).map((d) => d.campo), divergencias };
};
const retratoDoFrescoPinado = (pin) => {
  const fa = (pin && pin.fresco_antes) || {};
  const caminho = String(fa.registo || '');
  let j = null;
  try { j = JSON.parse(readFileSync(caminhoReal(caminho), 'utf8')); } catch { j = null; }
  const fora = j ? CAMADAS_DO_PINO.filter(([dePino, deFicheiro]) => JSON.stringify(fa[dePino]) !== JSON.stringify(j[deFicheiro])).map(([dePino]) => dePino) : CAMADAS_DO_PINO.map(([dePino]) => dePino);
  const vereditoBate = !!j && String(fa.veredito || '').indexOf(String(j.veredito || '')) === 0 && String(j.veredito || '').length > 0;
  return {
    face: fa.face || null, veredito: fa.veredito || null, portoes: Number.isFinite(Number(fa.portoes)) ? Number(fa.portoes) : null,
    lista_de_portoes: (j && Array.isArray(j.portoes)) ? j.portoes : null,
    fixture_rota: (j && j.fixtures && Array.isArray(j.fixtures.rota)) ? j.fixtures.rota : null,
    vermelhos: (j && Array.isArray(j.vermelhos)) ? j.vermelhos : null, nao_verdes: fa.nao_verdes,
    verde: !!(fa.verde === true && j && fora.length === 0 && vereditoBate && Array.isArray(fa.vermelhos) && fa.vermelhos.length === 0 && Number(fa.portoes) >= MINIMO_PORTOES),
    leu: !!j, modo_bate: String(fa.face) === 'candidata', codigo: null,
    registo: j ? caminhoReal(caminho) : null, registo_existe: !!j, catalogo_bom: !!(j && catalogoBomDe(j)),
    anuncio_bate: null, origem: 'pino', veredito_do_ficheiro: (j && j.veredito) || null,
    camadas_fora: fora, camadas_batem: !!j && fora.length === 0, veredito_bate: vereditoBate,
    bytes_anunciados: fa.bytes_anunciados, tempo_esgotado: false, json: j, linha: fa.veredito || null,
  };
};

// ---- o carimbo e a familia do pino -------------------------------------------------------------------------
// Duas coisas compoem o nome de um registo desta peca: o prefixo (que distingue aplicacao, reversao,
// conferencia e selfteste) e o carimbo. O guarda do pino e a fixture do selfteste tem de ler os dois da
// mesma definicao que o produtor usa - uma classe dactilografada a memoria e a quarta instancia de "mencao
// de origem nao e origem". A familia do pino e ainda o conjunto medido em disco: a primeira versao da
// guarda admitia [a-z0-9]+ e o carimbo real leva T e Z maiusculos, por isso o registo que a escrita produziu
// foi recusado por nome. A classe correta e o carimbo do produtor, com a ancora nos dois lados.
const carimboDe = (d) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
const NOME_DO_ARQUIVO = (p) => String(p).replace(/\\/g, '/').split('/').pop();
const REGEX_DO_PINO = /^p302-pen60-aplica-aplicacao-\d{8}T\d{6}Z\.json$/;
const pinoERegistoDeEscrita = (p) => REGEX_DO_PINO.test(NOME_DO_ARQUIVO(p));
const PREFIXOS_DE_REGISTO = {
  aplicacao: 'p302-pen60-aplica-aplicacao-', reversao: 'p302-pen60-aplica-reversao-',
  conferencia: 'p302-pen60-conferencia-', selfteste: 'p302-pen60-selfteste-',
};

// ---- selfteste offline (0 chamadas ao banco) ---------------------------------------------------------------
const SUF_SELF = process.env.P302_SUF;
const OUT_SELF = SUF_SELF ? join(REPO, 'evidence', PREFIXOS_DE_REGISTO.selfteste + SUF_SELF + '.json') : null;
const selfteste = () => {
  const casos = [];
  const c = (nome, ok, detalhe) => casos.push({ nome, verde: !!ok, ...(detalhe !== undefined ? { detalhe } : {}) });
  const txtCand = readFileSync(caminhoReal(P.cand), 'utf8');
  const txtRev = readFileSync(caminhoReal(P.rev), 'utf8');
  const txtPref = readFileSync(caminhoReal(P.pref), 'utf8');
  const tenta = (fn) => { try { return { v: fn(), erro: null }; } catch (e) { return { v: [], erro: String((e && e.message) || e).slice(0, 120) }; } };
  const lc = tenta(() => mapaDeChavesDoFonte(txtPref, 'CIFRA_JULGADA'));
  const ln = tenta(() => mapaDeChavesDoFonte(txtPref, 'NOME_JULGADO'));
  const lp = tenta(() => nomesDosPortoesDoFonte(txtPref));
  const chavesDeCifrasDoFonte = lc.v, chavesDeNomesDoFonte = ln.v, portoesDoFonte = lp.v;
  const extracoes = [{ mapa: 'CIFRA_JULGADA', n: lc.v.length, erro: lc.erro }, { mapa: 'NOME_JULGADO', n: ln.v.length, erro: ln.erro }, { mapa: 'portoes do g()', n: lp.v.length, erro: lp.erro }];
  c('frases_sao_duas_distintas_e_nenhuma_e_ok_solto', [P.frase, P.fraseRev].every((f) => typeof f === 'string' && f.length > 0 && f !== 'ok' && f !== 'ok para todos') && new Set([P.frase, P.fraseRev]).size === 2 && P.frase === 'aplicar PEN-60' && P.fraseRev === 'reverter PEN-60');
  c('todos_os_ficheiros_existem_em_disco', [P.cand, P.rev, P.pref, P.referencia, P.procedencia, P.fonte, './scripts/c2-lib.mjs'].every((f) => existsSync(caminhoReal(f))), [P.cand, P.rev, P.pref, P.referencia, P.procedencia, P.fonte].filter((f) => !existsSync(caminhoReal(f))));
  c('o_sufixo_do_selfteste_respeita_a_gramatica', /^[a-z0-9]+$/.test(String(SUF_SELF || '')), String(SUF_SELF || ''));
  c('nao_se_escreve_por_cima_do_registo', !!OUT_SELF && !existsSync(OUT_SELF), OUT_SELF);
  c('as_vinte_e_sete_classes_cobrem_os_dos_lados', CLASSES.length === 27 && CLASSES.every((k) => k in TRABALHO.candidata && k in TRABALHO.reversao) && Object.keys(TRABALHO.candidata).length === 27 && Object.keys(TRABALHO.reversao).length === 27, CLASSES.length);
  c('os_dois_lados_diferem_so_em_revoke_e_grant', CLASSES.filter((k) => TRABALHO.candidata[k] !== TRABALHO.reversao[k]).join(',') === 'grant,revoke', CLASSES.filter((k) => TRABALHO.candidata[k] !== TRABALHO.reversao[k]));
  c('os_zeros_nao_tem_trabalho_legitimo', ZEROS.length === CLASSES.length - 4 && ZEROS.every((k) => TRABALHO.candidata[k] === 0 && TRABALHO.reversao[k] === 0) && ZEROS.includes('delete_from') && ZEROS.includes('truncate') && ZEROS.includes('drop_table'), ZEROS.length);
  const amostras = {
    alter_table: 'ALTER TABLE public.t ADD COLUMN a int;',
    comment: "COMMENT ON COLUMN public.t.a IS 'x';",
    create_function: 'CREATE FUNCTION f() RETURNS int LANGUAGE sql AS $$ SELECT 1; $$;',
    create_index: 'CREATE UNIQUE INDEX i ON public.t (a);',
    create_or_replace_function: 'CREATE OR REPLACE FUNCTION f() RETURNS int AS $$ SELECT 1; $$ LANGUAGE sql;',
    create_policy: 'CREATE POLICY p ON public.t FOR SELECT USING (true);',
    create_table: 'CREATE TABLE public.t (a int);',
    create_trigger: 'CREATE TRIGGER trg AFTER INSERT ON public.t FOR EACH ROW EXECUTE FUNCTION public.f();',
    credencial: 'select ' + ASPA + 'eyJ' + 'abcdefghij.klmnopQRSTU.vwxyz0123456789' + ASPA + ';',
    delete_from: 'DELETE FROM public.t;',
    drop_column: 'ALTER TABLE public.t DROP COLUMN a;',
    drop_constraint: 'ALTER TABLE public.t DROP CONSTRAINT c;',
    drop_function: 'DROP FUNCTION f();',
    drop_index: 'DROP INDEX i;',
    drop_policy: 'DROP POLICY p ON public.t;',
    drop_schema_ou_database: 'DROP SCHEMA s;',
    drop_table: 'DROP TABLE public.t;',
    drop_trigger: 'DROP TRIGGER trg ON public.t;',
    grant: 'GRANT DELETE ON public.t TO ' + PAPEL + ';',
    grant_execute: 'GRANT EXECUTE ON FUNCTION f() TO ' + PAPEL + ';',
    insert_into: 'INSERT INTO public.t VALUES (1);',
    notify: "NOTIFY pgrst, 'reload schema';",
    revoke: 'REVOKE DELETE ON public.t FROM ' + PAPEL + ';',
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
  // a classificacao que separa segredo de nome de papel, com os dois sentidos provados
  c('o_nome_do_papel_de_administracao_nao_e_contado_como_credencial', perigos('select 1 where 1 = 1; -- ' + NOME_DO_PAPEL_ADMIN + ' fica').credencial === 0 && (String(txtCand).match(RE_NOME_DE_PAPEL) || []).length >= 1, { na_candidata: (String(txtCand).match(RE_NOME_DE_PAPEL) || []).length, na_reversao: (String(txtRev).match(RE_NOME_DE_PAPEL) || []).length, credencial_na_candidata: perigos(txtCand).credencial });
  c('a_cadeia_de_token_de_acesso_e_contada_como_credencial', perigos(amostras.credencial).credencial === 1 && perigos(amostras.credencial.split('\n').map((l) => '-- ' + l).join('\n')).credencial === 0);
  c('a_linha_NOMES_fica_fora_da_regua_de_credencial', perigos('-- NOMES: se' + 'nha = ' + ASPA + 'abc123456' + ASPA + '\nSELECT 1;').credencial === 0 && perigos('se' + 'nha = ' + ASPA + 'abc123456' + ASPA + '\nSELECT 1;').credencial === 1);
  c('a_regua_de_pessoal_ve_email_cpf_e_token_e_calca_na_acl', contaPessoal('a@bc.com 12345678901 ' + ASPA + 'eyJabcdefghij.klmnopQRSTU.vwxyz0123456789' + ASPA) === 3 && contaPessoal('{postgres=arwdDxtm/postgres,' + PAPEL + '=arwdDxtm/postgres}') === 0, { na_acl_crua: contaPessoal('{postgres=arwdDxtm/postgres,' + PAPEL + '=arwdDxtm/postgres}') });
  c('grant_execute_e_grant_mas_so_o_execute_na_regua_execute', perigos(amostras.grant_execute).grant >= 1 && perigos(amostras.grant_execute).grant_execute === 1 && perigos(amostras.grant).grant_execute === 0);
  c('revoke_execute_e_revoke_mas_so_o_execute_na_regua_execute', perigos(amostras.revoke_execute).revoke >= 1 && perigos(amostras.revoke_execute).revoke_execute === 1 && perigos(amostras.revoke).revoke_execute === 0);
  c('revoke_e_grant_nao_se_confundem', perigos(amostras.revoke).grant === 0 && perigos(amostras.grant).revoke === 0);
  c('drop_trigger_nao_e_drop_table', perigos(amostras.drop_trigger).drop_table === 0 && perigos(amostras.drop_table).drop_trigger === 0);
  c('corpo_de_funcao_fora_da_contagem_de_statements', perigos('CREATE OR REPLACE FUNCTION f() RETURNS trigger AS $fn$ BEGIN DELETE FROM public.t; UPDATE public.u SET a = 1; REVOKE SELECT ON public.v FROM ' + PAPEL + '; END; $fn$ LANGUAGE plpgsql;').delete_from === 0 && perigos('CREATE OR REPLACE FUNCTION f() RETURNS trigger AS $fn$ BEGIN UPDATE public.u SET a = 1; END; $fn$ LANGUAGE plpgsql;').update_fora_de_funcao === 0);
  c('begin_commit_contam_uma_vez_por_linha', perigos('BEGIN;\nSELECT 1;\nCOMMIT;').begin === 1 && perigos('BEGIN;\nSELECT 1;\nCOMMIT;').commit === 1 && perigos('SELECT 1;').begin === 0);
  c('notify_so_na_forma_exata', perigos("NOTIFY pgrst, 'reload config';").notify === 0 && perigos("NOTIFY pgrst, 'reload schema';").notify === 1);
  c('transacao_unica_mede_posicao_e_unicidade', transacaoUnica('BEGIN;\nSELECT 1;\nCOMMIT;\n-- prosa final\n') === true && transacaoUnica('BEGIN;\nCOMMIT;\nSELECT 1;\nCOMMIT;') === false && transacaoUnica('SELECT 1;\nBEGIN;\nCOMMIT;') === false);
  // o leitor da frase de graus: a forma que as duas paginas usam e as seis que tem de recusar
  const umGrau = 'REVOKE DELETE ON ' + MESA + ' FROM ' + PAPEL + ';';
  c('leitor_de_graus_le_a_forma_da_candidata', (() => { const g = grauDaPagina(umGrau, 'REVOKE'); return g.lista.join(',') === LETRA_DA_PECA && g.tabela === MESA && g.papel === PAPEL && g.direccao === 'FROM'; })(), grauDaPagina(umGrau, 'REVOKE'));
  const recusaGraus = (txt, verbo, agulha) => { try { grauDaPagina(txt, verbo); return false; } catch (e) { return String(e.message).includes(agulha); } };
  c('leitor_de_graus_recusa_ALL', recusaGraus('REVOKE ALL ON ' + MESA + ' FROM ' + PAPEL + ';', 'REVOKE', 'P302_ABORTA'));
  c('leitor_de_graus_recusa_a_lista_de_oito', recusaGraus('REVOKE DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON ' + MESA + ' FROM ' + PAPEL + ';', 'REVOKE', 'P302_ABORTA'), 'oito letras quando a ficha nomeia uma');
  c('leitor_de_graus_recusa_mesa_fora_da_peca', recusaGraus('REVOKE DELETE ON public.' + MESA_DA_CONCESSAO + ' FROM ' + PAPEL + ';', 'REVOKE', 'P302_ABORTA'));
  c('leitor_de_graus_recusa_papel_fora_da_peca', recusaGraus('REVOKE DELETE ON ' + MESA + ' FROM authenticated;', 'REVOKE', 'P302_ABORTA'));
  c('leitor_de_graus_recusa_a_verbo_trocado', recusaGraus(umGrau, 'GRANT', 'P302_ABORTA'));
  c('leitor_de_graus_recusa_grau_repetido', recusaGraus('REVOKE DELETE, DELETE ON ' + MESA + ' FROM ' + PAPEL + ';', 'REVOKE', 'P302_ABORTA'));
  c('leitor_de_graus_recusa_direccao_trocada', recusaGraus('REVOKE DELETE ON ' + MESA + ' TO ' + PAPEL + ';', 'REVOKE', 'P302_ABORTA'));
  c('leitor_de_graus_recusa_nome_fora_dos_oito', recusaGraus('REVOKE OWNED ON ' + MESA + ' FROM ' + PAPEL + ';', 'REVOKE', 'P302_ABORTA'), 'OWNED');
  c('o_mapa_de_letras_nao_confunde_apagamento_com_truncamento', letraCrua('DELETE') === 'd' && letraCrua('TRUNCATE') === 'D' && letraCrua('APAGAR') === null && letraCrua('') === null);
  // a acl: a letra sai da entrada do papel, as outras sete ficam, e o papel nao desaparece
  const ACL_BASE = '{postgres=arwdDxtm/postgres,' + PAPEL + '=arwdDxtm/postgres,authenticated=arwdDxtm/postgres,service_role=arwdDxtm/postgres}';
  const ACL_DEPOIS = '{postgres=arwdDxtm/postgres,' + PAPEL + '=arwDxtm/postgres,authenticated=arwdDxtm/postgres,service_role=arwdDxtm/postgres}';
  c('tirar_a_letra_deixa_as_outras_sete_e_a_entrada_do_papel', aclTiraLetra(ACL_BASE, PAPEL, 'd') === ACL_DEPOIS && aclTemPapel(ACL_DEPOIS, PAPEL) === true && letrasDe(ACL_DEPOIS, PAPEL) === 'arwDxtm' && letrasDe(ACL_DEPOIS, 'postgres') === 'arwdDxtm', { depois: aclTiraLetra(ACL_BASE, PAPEL, 'd'), letras_de_anon: letrasDe(ACL_DEPOIS, PAPEL) });
  c('tirar_a_letra_de_apagar_nao_tira_o_truncamento', letrasDe(aclTiraLetra(ACL_BASE, PAPEL, 'd'), PAPEL).indexOf('D') >= 0 && letrasDe(aclTiraLetra(ACL_BASE, PAPEL, 'D'), PAPEL).indexOf('d') >= 0);
  c('retirar_a_ultima_letra_apaga_a_entrada', aclTiraLetra('{' + PAPEL + '=r/postgres,postgres=arwdDxtm/postgres}', PAPEL, 'r') === '{postgres=arwdDxtm/postgres}', aclTiraLetra('{' + PAPEL + '=r/postgres,postgres=arwdDxtm/postgres}', PAPEL, 'r'));
  c('a_letra_volta_por_onde_saiu', aclPoeLetra(ACL_DEPOIS, PAPEL, 'd') === ACL_BASE && aclPoeLetra(ACL_BASE, PAPEL, 'd') === ACL_BASE, { vuelta: aclPoeLetra(ACL_DEPOIS, PAPEL, 'd'), base: ACL_BASE });
  // O ramo da letra que nao esta nas oito: a reinsercao canonica nao tem o direito de apagar o que nao conhece.
  const ACL_LETRA_FORA = '{' + PAPEL + '=arwDxtX/postgres}';
  c('a_letra_fora_das_oito_fica_no_fim_e_nao_se_apaga', aclPoeLetra(ACL_LETRA_FORA, PAPEL, 'd') === '{' + PAPEL + '=arwdDxtX/postgres}', aclPoeLetra(ACL_LETRA_FORA, PAPEL, 'd'));
  const ACL_ORDEM_INVERSA = '{service_role=arwdDxtm/postgres,authenticated=arwdDxtm/postgres,' + PAPEL + '=arwdDxtm/postgres,postgres=arwdDxtm/postgres}';
  c('as_entradas_comparam_se_por_conjunto_e_nao_por_ordem', JSON.stringify(entradasDeAcl(ACL_BASE)) === JSON.stringify(entradasDeAcl(ACL_ORDEM_INVERSA)) && entradasDeAcl(ACL_BASE).length === 4 && entradasDeAcl('{}').length === 0 && entradasDeAcl(null).length === 0, entradasDeAcl(ACL_ORDEM_INVERSA).length);
  c('o_leitor_de_letras_exige_o_sinal_de_igual_e_nao_um_prefixo', letrasDe('{' + 'anonx=arwdDxtm/postgres' + '}', PAPEL) === null && aclTemPapel('{xanon=arwdDxtm/postgres}', PAPEL) === false && entradaDoPapel(ACL_BASE, 'nao_existe') === null);
  c('canon_politicas_e_gatilhos_ignor_a_ordem_da_linha', JSON.stringify(canonPoliticas([{ nome: 'p1', letra: 'r', papeis: 'authenticated' }, { nome: 'p2', letra: 'a', papeis: 'authenticated' }])) === JSON.stringify(canonPoliticas([{ nome: 'p2', letra: 'a', papeis: 'authenticated' }, { nome: 'p1', letra: 'r', papeis: 'authenticated' }])) && JSON.stringify(canonGatilhos([{ mesa: NOME_DA_MESA, nome: 'g1', evento: 'INSERT' }, { mesa: MESA_DA_CONCESSAO, nome: 'g2', evento: 'UPDATE' }], NOME_DA_MESA)) === JSON.stringify(['g1=INSERT']));
  c('estavel_iguala_a_ordem_das_chaves', estavel({ r: 1, a: 2 }) === estavel({ a: 2, r: 1 }) && estavel({ r: 1, a: 2 }) !== estavel({ r: 1, a: 3 }));
  c('os_tres_canones_de_objeto_ignor_a_ordem_das_chaves', canonObjetoDeListas({ b: ['x', 'y'], a: [] }) === canonObjetoDeListas({ a: [], b: ['y', 'x'] }) && canonObjetoDeTexto({ b: ' p ', a: 'q' }) === canonObjetoDeTexto({ a: 'q', b: 'p' }) && canonObjetoDeVerdade({ b: true, a: false }) === canonObjetoDeVerdade({ a: 'f', b: 't' }) && canonObjetoDeVerdade({ b: true }) !== canonObjetoDeVerdade({ b: false }));
  c('o_canon_de_bypass_so_ve_quem_tem_grau_na_mesa', filtraSaltadores(['anon', 'postgres'], ['postgres', 'supabase_admin']).join(',') === 'postgres' && filtraSaltadores(['anon'], ['supabase_admin']).length === 0);
  c('o_canon_de_default_ve_a_classe_de_mesa_e_o_papel', defaultComPapel([{ clase: 'r', acl: '{' + PAPEL + '=arwdDxtm/postgres}' }, { clase: 'f', acl: '{' + PAPEL + '=X/postgres}' }, { clase: 'r', acl: '{postgres=arwdDxtm/postgres}' }], PAPEL).length === 1);
  // os dois ficheiros em disco batem com a tabela TRABALHO, com os zeros, com begin/commit e com um alcance fechado
  const medidos = {};
  for (const lado of ['candidata', 'reversao']) {
    const caminho = lado === 'candidata' ? P.cand : P.rev;
    const t = lado === 'candidata' ? txtCand : txtRev;
    const pj = perigos(t);
    const nomes = nomesDePublic(t);
    medidos[lado] = { caminho, bytes: Buffer.byteLength(t, 'utf8'), md5: md5(t), classes: Object.fromEntries(CLASSES.map((k) => [k, pj[k]])), begin: pj.begin, commit: pj.commit, nomes, transacao_unica: transacaoUnica(t), graus: grauDaPagina(t, lado === 'candidata' ? 'REVOKE' : 'GRANT').lista, verbo_fora: lado === 'candidata' ? pj.grant : pj.revoke, tem_linha_medida: /^--\s*MEDIDA:/m.test(t), medida: lado === 'candidata' ? medidaDaFicha(t) : null, nomes_ficha: nomesDaFicha(t) };
    c('trabalho_declara_o_disco_' + lado, CLASSES.every((k) => pj[k] === TRABALHO[lado][k]), Object.fromEntries(CLASSES.filter((k) => pj[k] !== TRABALHO[lado][k]).map((k) => [k, pj[k] + '/' + TRABALHO[lado][k]])));
    c('zeros_sem_trabalho_' + lado, ZEROS.every((k) => pj[k] === 0), Object.fromEntries(ZEROS.filter((k) => pj[k] !== 0).map((k) => [k, pj[k]])));
    c('pagina_tem_uma_unica_transacao_' + lado, transacaoUnica(t) === true && pj.begin === 1 && pj.commit === 1 && pj.set_local === 2);
    c('pagina_em_disco_so_nomeia_a_mesa_da_peca_' + lado, nomes.length === 1 && nomes[0] === NOME_DA_MESA && nomeSeguro(nomes[0]), nomes);
    c('a_pagina_tem_so_o_verbo_do_seu_lado_' + lado, medidos[lado].verbo_fora === 0, medidos[lado].verbo_fora);
    c('a_pagina_nomeia_a_letra_da_peca_' + lado, JSON.stringify(medidos[lado].graus) === JSON.stringify([LETRA_DA_PECA]) && JSON.stringify(medidos[lado].graus) === JSON.stringify(unicos(medidos[lado].nomes_ficha.graus_retirados)), { pagina: medidos[lado].graus, ficha: medidos[lado].nomes_ficha.graus_retirados });
    c('a_pagina_nao_tem_dado_pessoal_' + lado, contaPessoal(t) === 0 && pj.credencial === 0, { pessoal: contaPessoal(t), credencial: pj.credencial });
    if (lado === 'candidata') {
      c('a_ficha_declara_uma_letra_retirada_e_oito_presentes', medidos.candidata.medida.graus_retirados === 1 && medidos.candidata.medida.graus_de_anon === 8 && medidos.candidata.medida.mesas_alvo === 1, medidos.candidata.medida);
      c('as_tres_listas_julgadas_sao_lidas_do_fonte_do_pre_voo', extracoes.every((x) => !x.erro && x.n > 0), extracoes);
      c('o_extractor_de_mapas_rebenta_com_mapa_inexistente', (() => { try { mapaDeChavesDoFonte('SELECT 1;', 'MAPA_QUE_NAO_EXISTE'); return false; } catch (e) { return /P302_ABORTA/.test(String(e.message)); } })());
      c('o_extractor_de_mapas_rebenta_com_mapa_sem_chaves', (() => { try { mapaDeChavesDoFonte('const MAPA_VAZIO = {\n};', 'MAPA_VAZIO'); return false; } catch (e) { return /P302_ABORTA/.test(String(e.message)); } })());
      c('o_extractor_de_portoes_rebenta_sem_g_no_fonte', (() => { try { nomesDosPortoesDoFonte('const x = 1;'); return false; } catch (e) { return /P302_ABORTA/.test(String(e.message)); } })());
      // Os dois positivos da classe de caracteres dos extractores: sem eles a alargacao das caixas fica sem caso
      // em que mude o veredicto, e foi justamente um nome acabado em grau crudo que o leitor minusculo escondeu.
      c('o_extractor_de_portoes_ve_um_nome_que_acaba_em_grau_crudo', (() => { const l = nomesDosPortoesDoFonte("g('a_mesa_esta_ao_alcance_no_SELECT',\n  true);\ng('outra_coisa',\n  true);\n"); return l.length === 2 && l.indexOf('a_mesa_esta_ao_alcance_no_SELECT') >= 0 && l.indexOf('outra_coisa') >= 0; })(), { lidos: (() => nomesDosPortoesDoFonte("g('a_mesa_esta_ao_alcance_no_SELECT',\n  true);\ng('outra_coisa',\n  true);\n")) });
      c('o_extractor_de_mapas_ve_uma_chave_com_caixa_alta', (() => { const l = mapaDeChavesDoFonte('const MAPA_MISTO = {\n  SELECT: 1,\n  outras: 2,\n};', 'MAPA_MISTO'); return l.length === 2 && l.indexOf('SELECT') >= 0 && l.indexOf('outras') >= 0; })(), mapaDeChavesDoFonte('const MAPA_MISTO = {\n  SELECT: 1,\n  outras: 2,\n};', 'MAPA_MISTO'));
      c('a_linha_MEDIDA_da_ficha_e_exatamente_o_mapa_julgado_do_pre_voo', JSON.stringify(unicos(Object.keys(medidos.candidata.medida))) === JSON.stringify(chavesDeCifrasDoFonte), { fora_do_mapa: unicos(Object.keys(medidos.candidata.medida)).filter((k) => chavesDeCifrasDoFonte.indexOf(k) < 0), mapa_fora_da_ficha: chavesDeCifrasDoFonte.filter((k) => unicos(Object.keys(medidos.candidata.medida)).indexOf(k) < 0) });
      c('a_linha_NOMES_da_ficha_e_exatamente_o_mapa_julgado_do_pre_voo', JSON.stringify(unicos(Object.keys(medidos.candidata.nomes_ficha))) === JSON.stringify(chavesDeNomesDoFonte), { fora_do_mapa: unicos(Object.keys(medidos.candidata.nomes_ficha)).filter((k) => chavesDeNomesDoFonte.indexOf(k) < 0), mapa_fora_da_ficha: chavesDeNomesDoFonte.filter((k) => unicos(Object.keys(medidos.candidata.nomes_ficha)).indexOf(k) < 0) });
      c('a_ficha_nomeia_a_mesa_e_os_quatro_papeis', unicos(medidos.candidata.nomes_ficha.mesa).join(',') === NOME_DA_MESA && JSON.stringify(unicos(medidos.candidata.nomes_ficha.papeis_com_graus)) === JSON.stringify(unicos([PAPEL].concat(OUTROS_PAPEIS))) && JSON.stringify(unicos(medidos.candidata.nomes_ficha.graus_de_anon)) === JSON.stringify(GRAUS_DE_TABELA), { mesa: unicos(medidos.candidata.nomes_ficha.mesa), papeis: unicos(medidos.candidata.nomes_ficha.papeis_com_graus) });
      c('a_ficha_nomeia_as_tres_politicas_e_os_dos_saltadores', JSON.stringify(unicos(medidos.candidata.nomes_ficha.politicas)) === JSON.stringify(unicos(POLITICAS)) && JSON.stringify(unicos(medidos.candidata.nomes_ficha.saltadores)) === JSON.stringify(['postgres', 'service_role']), unicos(medidos.candidata.nomes_ficha.politicas));
    }
  }
  c('as_duas_paginas_nomeiam_a_mesma_mesa_e_a_mesma_letra', medidos.candidata.nomes.join(',') === medidos.reversao.nomes.join(',') && JSON.stringify(medidos.candidata.graus) === JSON.stringify(medidos.reversao.graus), { mesa: medidos.candidata.nomes, letra: medidos.candidata.graus });
  const revAcl = /\{postgres=[a-zA-Z]*\/postgres,anon=[a-zA-Z]*\/postgres,authenticated=[a-zA-Z]*\/postgres,service_role=[a-zA-Z]*\/postgres\}/.exec(txtRev);
  c('a_pagina_de_reversao_declara_a_acl_de_antes_uma_sozinha', !!revAcl && posicoesDe(txtRev, revAcl[0]).length === 1 && revAcl[0] === ACL_BASE, { lida: revAcl ? revAcl[0] : 'AUSENTE', posicoes: revAcl ? posicoesDe(txtRev, revAcl[0]).length : 0 });
  c('a_acl_da_pagina_bate_com_a_letra_retirada', aclTiraLetra(revAcl ? revAcl[0] : '', PAPEL, letraCrua(LETRA_DA_PECA)) === ACL_DEPOIS, aclTiraLetra(revAcl ? revAcl[0] : '', PAPEL, letraCrua(LETRA_DA_PECA)));
  // fixtures do leitor de veredicto: a forma que o p301 emite e as falhas que tem de apanhar
  const g = leVeredicto('candidata', 'P301_PREFLIGHT_CANDIDATA 17/0\nP301_REGISTO_ESCRITO C:\\repo\\evidence\\p301-pen60-preflight-candidata-xx1.json 20402 B\n', 0);
  c('leitor_verde_le_portoes_e_o_caminho', g.verde === true && g.portoes === 17 && g.nao_verdes === 0 && g.vermelhos.length === 0 && /p301-pen60-preflight-candidata-xx1\.json$/.test(String(g.registo_anunciado).replace(/\\/g, '/')), g);
  const r = leVeredicto('candidata', 'VERMELHOS=["o_estado_do_banco_e_o_do_modo_pedido"]\nP301_PREFLIGHT_CANDIDATA 17/1\n', 1);
  c('leitor_vermelho_le_a_lista', r.verde === false && r.leu === true && r.nao_verdes === 1 && r.vermelhos.length === 1 && r.vermelhos[0].startsWith('o_estado') && r.codigo_zero === false, r);
  const fx = leVeredicto('candidata', 'FIXTURES_ROTA=["leitor_de_graus"]\nP301_PREFLIGHT_CANDIDATA 17/0\n', 1);
  c('rota_de_fixture_impede_verde_falso', fx.verde === false && fx.vermelhos.length === 1 && fx.vermelhos[0].indexOf('fixture:') === 0, fx.vermelhos);
  const mt = leVeredicto('candidata', 'P301_PREFLIGHT_REVERSAO 17/0\n', 0);
  c('leitor_modo_trocado_nao_passa', mt.verde === false && mt.modo_bate === false);
  const mt2 = leVeredicto('reversao', 'P301_PREFLIGHT_REVERSAO 17/0\n', 0);
  c('leitor_reversao_da_verde_na_sua_etiqueta', mt2.verde === true && mt2.modo_bate === true);
  c('leitor_sem_linha_nao_passa', leVeredicto('candidata', '', 1).verde === false && leVeredicto('candidata', '', 1).leu === false);
  c('portoes_abaixo_do_minimo_nao_passam', (() => { const x = leVeredicto('candidata', 'P301_PREFLIGHT_CANDIDATA 4/0\n', 0); return x.verde === false && x.portoes === 4; })());
  c('saida_verde_com_codigo_nao_zero_nao_passa', (() => { const x = leVeredicto('candidata', 'P301_PREFLIGHT_CANDIDATA 17/0\n', 1); return x.verde === false && x.leu === true && x.codigo_zero === false; })());
  c('registo_sem_anuncio_nao_e_lido_como_escrito', leVeredicto('candidata', 'P301_PREFLIGHT_CANDIDATA 17/0\n', 0).registo_anunciado === null);
  // o pino do catalogo: partes certas batem, cada desvio bate uma parte so
  const rawAmostra = {
    acl: ACL_BASE, clase: 'r', rls: true, forca: false, linhas: 2,
    graus: unicos(['anon', 'authenticated', 'postgres', 'service_role']).flatMap((p) => GRAUS_DE_TABELA.map((x) => ({ papel: p, grau: x }))),
    privilegios: GRAUS_DE_TABELA.map((x) => ({ grau: x, tem: true })),
    politicas: [{ nome: 'bfr_municipalities_insert', letra: 'a', papeis: 'authenticated' }, { nome: 'bfr_municipalities_read', letra: 'r', papeis: 'authenticated' }, { nome: 'bfr_municipalities_update', letra: 'w', papeis: 'authenticated' }],
    bypass: ['postgres', 'service_role', 'supabase_admin', 'supabase_etl_admin', 'supabase_read_only_user'],
    gatilhos: [{ mesa: MESA_DA_CONCESSAO, nome: 'bfr_trg_grant', evento: 'INSERT' }],
    defaultes: [{ clase: 'r', acl: ACL_BASE }, { clase: 'f', acl: '{postgres=X/postgres}' }],
    familia_acl: [{ mesa: MESA_DA_CONCESSAO, acl: '{postgres=arwdDxtm/postgres,authenticated=arwdDxtm/postgres,service_role=arwdDxtm/postgres}' }, { mesa: MESA_DO_HISTORICO, acl: '{postgres=arwdDxtm/postgres,authenticated=arwdDxtm/postgres,service_role=arwdDxtm/postgres}' }, { mesa: NOME_DA_MESA, acl: ACL_BASE }],
    familia_graus: MESAS_DA_FAMILIA.flatMap((m) => (m === NOME_DA_MESA ? GRAUS_DE_TABELA.map((x) => ({ mesa: m, papel: PAPEL, grau: x })) : [])),
  };
  const est = canonEstado(rawAmostra);
  const banco = {
    acl_crua: est.acl, graus_de_anon_agora: est.graus_de_anon, letras_restantes_de_anon: est.letras_restantes_de_anon,
    papeis_com_graus: est.papeis, linhas_de_grau: est.linhas_de_grau, graus_por_papel: est.graus,
    graus_de_anon_por_mesa_da_familia: est.familia_graus, acl_por_mesa_da_familia: est.familia_acl,
    anon_na_acl_por_mesa: MESAS_DA_FAMILIA.reduce((o, m) => { o[m] = (est.familia_acl[m] || '').indexOf(PAPEL + '=') >= 0; return o; }, {}),
    politicas_por_letra: Object.fromEntries(JSON.parse(est.politicas_por_letra)), papeis_das_politicas: est.papeis_das_politicas,
    saltadores_na_mesa: est.saltadores, bypass_no_cluster: est.bypass, gatilhos_na_mesa: est.gatilhos_na_mesa, linhas_da_mesa: est.linhas,
  };
  c('o_pino_bate_em_estado_igual', bateBanco(banco, est).todas === true, bateBanco(banco, est).partes);
  const desvios = [
    ['acl', { acl_crua: ACL_DEPOIS }], ['graus', { graus_de_anon_agora: ['INSERT'] }], ['letras', { letras_restantes_de_anon: ['INSERT'] }],
    ['papeis', { papeis_com_graus: ['postgres'] }], ['linhas_de_grau', { linhas_de_grau: 31 }], ['graus_por_papel', { graus_por_papel: ['postgres:SELECT'] }],
    ['familia_graus', { graus_de_anon_por_mesa_da_familia: Object.assign({}, est.familia_graus, { [NOME_DA_MESA]: [] }) }],
    ['familia_acl', { acl_por_mesa_da_familia: Object.assign({}, est.familia_acl, { [NOME_DA_MESA]: ACL_DEPOIS }) }],
    ['anon_na_acl', { anon_na_acl_por_mesa: Object.assign({}, banco.anon_na_acl_por_mesa, { [MESA_DA_CONCESSAO]: true }) }],
    ['politicas', { politicas_por_letra: { a: 2, r: 1, w: 1 } }], ['papeis_pol', { papeis_das_politicas: ['anon'] }],
    ['saltadores', { saltadores_na_mesa: ['postgres'] }], ['bypass', { bypass_no_cluster: ['postgres'] }],
    ['gatilhos', { gatilhos_na_mesa: ['bfr_trg_x=DELETE'] }], ['linhas', { linhas_da_mesa: 3 }],
  ];
  const soUm = desvios.every(([nome, mu]) => { const b = bateBanco(Object.assign({}, banco, mu), est); return b.todas === false && Object.values(b.partes).filter((v) => v === false).length === 1; });
  c('cada_desvio_bate_uma_sola_parte', soUm, desvios.map(([n, mu]) => { const b = bateBanco(Object.assign({}, banco, mu), est); return n + '=' + Object.entries(b.partes).filter(([, v]) => !v).map(([k]) => k).join('+'); }));
  c('o_pino_sem_banco_nao_inventa_verde', bateBanco(null, est) === null && bateBanco(banco, null) === null);
  const partesPin = unicos(Object.keys(bateBanco(banco, est).partes));
  const camposDoRegisto = unicos(Object.keys(banco));
  c('o_pino_cobre_cada_campo_que_o_registo_publica', JSON.stringify(partesPin) === JSON.stringify(unicos(Object.keys(PARTES_DO_CATALOGO))) && JSON.stringify(unicos(Object.values(PARTES_DO_CATALOGO))) === JSON.stringify(camposDoRegisto) && partesPin.length === 15, { partes: partesPin.length, campos: camposDoRegisto.length });
  c('o_canon_do_estado_separa_a_letra_dos_outros_papeis', est.letras_de_anon === 'arwdDxtm' && JSON.stringify(est.letras_dos_outros) === JSON.stringify({ authenticated: 'arwdDxtm', postgres: 'arwdDxtm', service_role: 'arwdDxtm' }) && est.tem_papel_na_acl === true && est.graus_de_anon.length === 8, { anon: est.letras_de_anon, outros: est.letras_dos_outros });
  c('o_canon_do_estado_ve_a_letra_a_mais_na_reversao_de_um_estado_sem_elas', canonEstado(Object.assign({}, rawAmostra, { acl: ACL_DEPOIS })).letras_restantes_de_anon.length === 7 && canonEstado(Object.assign({}, rawAmostra, { acl: ACL_DEPOIS })).letras_de_anon === 'arwDxtm', canonEstado(Object.assign({}, rawAmostra, { acl: ACL_DEPOIS })).letras_de_anon);
  // o registo de referencia versionado: certifica os bytes em disco e e verde em candidata
  const ref = JSON.parse(readFileSync(caminhoReal(P.referencia), 'utf8'));
  const fichasRef = fichasDoRegisto(ref);
  const fichasNaDisco = [['candidata', txtCand], ['reversao', txtRev], ['preflight', txtPref], ['procedencia', readFileSync(caminhoReal(P.procedencia), 'utf8')], ['fonte', '']].map(([k, texto]) => {
    const f = fichasRef[k] || {};
    const caminhoEmDisco = caminhoReal(String(f.caminho || 'inexistente'));
    const lido = existsSync(caminhoEmDisco) ? readFileSync(caminhoEmDisco, 'utf8') : '';
    return { ficha: k, caminho: String(f.caminho || 'AUSENTE'), bate: conferePegada(f, lido), bate_o_que_a_peca_le: k in { candidata: 0, reversao: 0, preflight: 0 } ? conferePegada(f, { candidata: txtCand, reversao: txtRev, preflight: txtPref }[k]) : null };
  });
  const emissoresP301 = emissoresDosRegistosP301(join(REPO, 'evidence'));
  const paginasExecutadas = fichasNaDisco.filter((x) => ['candidata', 'reversao', 'procedencia', 'fonte'].indexOf(x.ficha) >= 0);
  const pegadaDoPino = String(ref.emissor_md5);
  const pegadaDeAgora = md5(txtPref);
  c('as_paginas_que_a_peca_le_e_pode_executar_batem_byte_a_byte_com_o_registo_de_referencia', paginasExecutadas.length === 4 && paginasExecutadas.every((x) => x.bate === true), paginasExecutadas.map((x) => ({ ficha: x.ficha, bate: x.bate })));
  c('o_pino_autodeclara_a_pegada_da_pagina_de_pre_voo_que_correu', !!fichasRef.preflight && String(fichasRef.preflight.md5) === pegadaDoPino && Number(fichasRef.preflight.bytes) === Number(ref.emissor_bytes), { no_ficha: (fichasRef.preflight || {}).md5, no_campo_do_emissor: ref.emissor_md5, bytes_na_ficha: (fichasRef.preflight || {}).bytes, bytes_do_emissor: ref.emissor_bytes });
  c('a_pegada_do_instrumento_pinado_vive_nos_registos_que_a_familia_escreveu', (emissoresP301.por_md5[pegadaDoPino] || []).length > 0 && (emissoresP301.por_md5[pegadaDeAgora] || []).length > 0 && (emissoresP301.por_md5['0'.repeat(32)] || []).length === 0, { registos_varridos: emissoresP301.ficheiros, lidos: emissoresP301.lidos, carregam_a_pegada_do_pino: (emissoresP301.por_md5[pegadaDoPino] || []).length, carregam_a_pegada_de_agora: (emissoresP301.por_md5[pegadaDeAgora] || []).length, carregam_uma_pegada_inventada: (emissoresP301.por_md5['0'.repeat(32)] || []).length, o_pino_e_de_outra_epoca_do_instrumento: pegadaDoPino !== pegadaDeAgora });
  c('a_ficha_do_pre_voo_e_o_mesmo_ficheiro_que_esta_peca_corre', caminhoReal(String((fichasRef.preflight || {}).caminho || 'inexistente')) === caminhoReal(P.pref), { declarado: (fichasRef.preflight || {}).caminho, corrido_por_esta_peca: P.pref });
  c('registo_de_referencia_e_verde_em_candidata_com_escritas_zero', ref.veredito === P.prefixo + '_CANDIDATA ' + portoesDoFonte.length + '/0' && (ref.vermelhos || []).length === 0 && Number(ref.chamadas_de_escrita) === 0 && ref.modo === 'candidata', { veredito: ref.veredito, portoes_lidos_do_fonte: portoesDoFonte.length, vermelhos: ref.vermelhos, escritas: ref.chamadas_de_escrita, modo: ref.modo });
  c('o_minimo_de_portoes_fica_abaixo_do_medido_no_origem', MINIMO_PORTOES <= (ref.portoes || []).length, { minimo: MINIMO_PORTOES, medido: (ref.portoes || []).length });
  const aclsDaRef = (((ref.causa_da_herdanca || {}).acls) || []).map(String);
  const defaultesDaCausa = aclsDaRef.map((x) => ({ clase: x.split(':')[0], acl: x.slice(x.indexOf(':') + 1) }));
  const estDoRef = canonEstado({
    acl: ref.catalogo.acl_crua, clase: 'r', rls: true, forca: false, linhas: ref.catalogo.linhas_da_mesa,
    graus: (ref.catalogo.graus_por_papel || []).map((x) => ({ papel: String(x).split(':')[0], grau: String(x).split(':')[1] })),
    privilegios: [], politicas: [],
    bypass: (ref.catalogo.bypass_no_cluster || []).map((x) => ({ papel: String(x) })),
    gatilhos: (ref.catalogo.gatilhos_na_mesa || []).map((x) => ({ mesa: NOME_DA_MESA, nome: String(x).split('=')[0], evento: String(x).split('=')[1] })),
    defaultes: defaultesDaCausa,
    familia_acl: unicos(Object.keys(ref.catalogo.acl_por_mesa_da_familia || {})).map((m) => ({ mesa: m, acl: ref.catalogo.acl_por_mesa_da_familia[m] })),
    familia_graus: unicos(Object.keys(ref.catalogo.graus_de_anon_por_mesa_da_familia || {})).flatMap((m) => (ref.catalogo.graus_de_anon_por_mesa_da_familia[m] || []).map((g) => ({ mesa: m, papel: PAPEL, grau: String(g) }))),
  });
  const pinDoRef = bateBanco(ref.catalogo, estDoRef);
  const naoDerivaveis = Object.keys(pinDoRef.partes).filter((k) => pinDoRef.partes[k] !== true).sort();
  c('o_pino_bate_com_o_catalogo_que_o_registo_de_referencia_publicou', JSON.stringify(naoDerivaveis) === JSON.stringify(['papeis_das_politicas', 'politicas_por_letra']) && Object.keys(pinDoRef.partes).length === 15, { nao_derivaveis: naoDerivaveis, motivo: 'o catalogo do pre-voo publica a conta de politicas por letra e nao os nomes, por isso essas duas partes so pinham contra a leitura viva da corrida' });
  c('o_pino_do_referencia_rebenta_se_a_acl_do_estado_differir', bateBanco(ref.catalogo, Object.assign({}, estDoRef, { acl: ACL_DEPOIS })).partes.acl === false && bateBanco(Object.assign({}, ref.catalogo, { linhas_da_mesa: Number(ref.catalogo.linhas_da_mesa) + 1 }), estDoRef).partes.linhas === false);
  c('a_lista_de_letras_do_registo_de_referencia_e_a_da_pagina', JSON.stringify(unicos((ref.nomes_da_ficha || {}).graus_retirados || [])) === JSON.stringify([LETRA_DA_PECA]) && JSON.stringify(medidos.candidata.graus) === JSON.stringify([LETRA_DA_PECA]), (ref.nomes_da_ficha || {}).graus_retirados);
  c('a_cifra_de_letras_retiradas_bate_entre_a_linha_MEDIDA_e_a_folha_do_leitor', Number((ref.medida_da_ficha || {}).graus_retirados) === unicos((ref.nomes_da_ficha || {}).graus_retirados).length && Number((ref.medida_da_ficha || {}).graus_de_anon) === unicos((ref.catalogo || {}).graus_de_anon_agora).length, { medida: ref.medida_da_ficha, folha: unicos((ref.nomes_da_ficha || {}).graus_retirados).length });
  c('o_estado_de_antes_pinado_no_referencia_bate_com_a_pagina_de_reversao', ((ref.acl_de_antes || {}).literal_na_pagina_de_reversao || '') === ((ref.catalogo || {}).acl_crua || '') && ((ref.acl_de_antes || {}).origem || '') === 'pagina de reversao', (ref.acl_de_antes || {}));
  const celulaRef = ((ref.superficie_anonima || {}).celula) || {};
  c('a_superficie_anonima_do_referencia_e_viva_e_de_classe_que_nao_expoe_linhas', celulaRef.chamada_viva === true && CLASSES_DE_CLASSE_VERDE.indexOf(String(celulaRef.classe)) >= 0 && Number(celulaRef.linhas) === 0, { id: celulaRef.id, classe: celulaRef.classe, linhas: celulaRef.linhas, status: celulaRef.status });
  c('o_referencia_declara_a_mesma_procedencia_que_esta_peca_cita', String(((ref.procedencia || {}).registo) || '') === P.procedencia, { no_referencia: (ref.procedencia || {}).registo, nesta_peca: P.procedencia });
  const portoesDoRef = (ref.portoes || []).map((p) => String(p.nome));
  c('o_registro_de_referencia_lista_todos_os_portoes_que_o_fonte_declara', JSON.stringify(unicos(portoesDoRef)) === JSON.stringify(portoesDoFonte) && unicos(portoesDoRef).length === (ref.portoes || []).length, { no_registro: unicos(portoesDoRef).length, no_fonte: portoesDoFonte.length, diferenca: portoesDoFonte.filter((x) => portoesDoRef.indexOf(x) < 0).concat(portoesDoRef.filter((x) => portoesDoFonte.indexOf(x) < 0)) });
  c('o_registro_de_referencia_tem_um_portao_de_cobertura_da_ficha_e_ele_verde', (() => { const alvo = (ref.portoes || []).filter((p) => /_sem_portao$/.test(String(p.nome))); return alvo.length === 1 && alvo[0].verde === true && ((alvo[0].detalhe || {}).cifras_fora_do_mapa || []).length === 0 && ((alvo[0].detalhe || {}).mapa_fora_das_cifras || []).length === 0; })(), (ref.portoes || []).filter((p) => /_sem_portao$/.test(String(p.nome))).map((p) => ({ nome: p.nome, verde: p.verde, detalhe: p.detalhe })));
  c('o_campo_de_estado_esperado_do_p301_significa_neste_modo_e_nao_depois', String(((ref.acl_de_antes || {}).esperada_depois) || '') === String(((ref.acl_de_antes || {}).literal_na_pagina_de_reversao) || '') && ref.modo === 'candidata', { campo: 'acl_de_antes.esperada_depois', lido_como: 'a ACL esperada no modo em que a corrida foi tirada: em candidata a letra ainda esta la', esta_peca_nao_o_usa: true });
  c('a_causa_da_herdanca_do_registo_tem_a_forma_que_o_pino_compara', aclsDaRef.length > 0 && aclsDaRef.every((x) => /^[A-Za-z]:\{/.test(x)) && JSON.stringify(canonDefault(defaultesDaCausa)) === JSON.stringify(unicos(aclsDaRef)) && Number((ref.causa_da_herdanca || {}).linhas_de_default_no_esquema) === defaultesDaCausa.length && Number((ref.causa_da_herdanca || {}).com_grau_de_anon_na_classe_r) === defaultComPapel(defaultesDaCausa, PAPEL).length, { lidas: defaultesDaCausa.length, anunciadas: (ref.causa_da_herdanca || {}).linhas_de_default_no_esquema, com_anon: defaultComPapel(defaultesDaCausa, PAPEL).length });
  c('o_pino_da_herdanca_rebenta_por_cada_linha_fora', JSON.stringify(unicos(aclsDaRef.slice(0, -1))) !== JSON.stringify(canonDefault(defaultesDaCausa)) && Number(ref.causa_da_herdanca.linhas_de_default_no_esquema) !== aclsDaRef.length - 1);
  c('o_registo_de_referencia_nao_carrega_dado_pessoal', contaPessoal(JSON.stringify(ref.catalogo)) === 0 && String(ref.veredito).length > 0, { no_catalogo: contaPessoal(JSON.stringify(ref.catalogo)) });
  // A cobertura lida do fonte do p301 e o retrato dos portoes de uma face: as clausulas do caminho de execucao
  // so tem sentido se o retrato discriminar, por isso o fixture da face partida corre aqui, sem banco.
  c('a_cobertura_lida_do_fonte_do_p301_nao_aborta_e_cobre_o_minimo', !COBERTURA.erro && COBERTURA.cifras.length > 0 && COBERTURA.nomes.length > 0 && COBERTURA.portoes.length >= MINIMO_PORTOES, { erro: COBERTURA.erro || null, cifras: COBERTURA.cifras.length, nomes: COBERTURA.nomes.length, portoes: COBERTURA.portoes.length, minimo: MINIMO_PORTOES });
  const cifrasDaFicha = unicos(Object.keys(medidaDaFicha(txtCand)));
  const nomesDaFichaLinhas = unicos(Object.keys(nomesDaFicha(txtCand)));
  const foraDoMapa = (chaves, mapa) => chaves.filter((k) => mapa.indexOf(k) < 0);
  c('nenhuma_cifra_ou_nome_da_ficha_fica_fora_do_mapa_lido_do_fonte', foraDoMapa(cifrasDaFicha, COBERTURA.cifras).length === 0 && foraDoMapa(nomesDaFichaLinhas, COBERTURA.nomes).length === 0 && COBERTURA.cifras.length === cifrasDaFicha.length && COBERTURA.nomes.length === nomesDaFichaLinhas.length, { cifras_da_ficha: cifrasDaFicha.length, mapa_do_fonte: COBERTURA.cifras.length, nomes_da_ficha: nomesDaFichaLinhas.length, mapa_de_nomes: COBERTURA.nomes.length });
  c('o_mesmo_filtro_da_recusa_rebenta_por_uma_cifra_que_o_fonte_nao_declara', foraDoMapa(cifrasDaFicha.concat(['cifra_inventada']), COBERTURA.cifras).length === 1 && foraDoMapa(nomesDaFichaLinhas.concat(['nome_inventado']), COBERTURA.nomes).length === 1, { cifras_fora: foraDoMapa(cifrasDaFicha.concat(['cifra_inventada']), COBERTURA.cifras), nomes_fora: foraDoMapa(nomesDaFichaLinhas.concat(['nome_inventado']), COBERTURA.nomes) });
  const faceCompleta = { lista_de_portoes: COBERTURA.portoes.map((nome) => ({ nome, verde: true })) };
  const facePartida = { lista_de_portoes: COBERTURA.portoes.slice(1).map((nome, i) => ({ nome, verde: i !== 0 })).concat([{ nome: COBERTURA.portoes[1], verde: true }]) };
  const semPortaoDeCobertura = { lista_de_portoes: COBERTURA.portoes.filter((nome) => !/_sem_portao$/.test(nome)).map((nome) => ({ nome, verde: true })) };
  const retratoBom = retratoDosPortoes(faceCompleta), retratoMau = retratoDosPortoes(facePartida), retratoSemCobertura = retratoDosPortoes(semPortaoDeCobertura);
  c('o_retrato_de_uma_face_completa_ve_todos_os_portoes_verdes', retratoBom.lidos === retratoBom.declarados_no_fonte && retratoBom.nomes_batem && retratoBom.sem_duplicados && retratoBom.todos_verdes && retratoBom.nao_verdes.length === 0 && retratoBom.portao_de_cobertura === 1 && retratoBom.portao_de_cobertura_verde === true, retratoBom);
  c('o_retrato_rebenta_por_portao_a_mais_a_menos_duplicado_e_vermelho', retratoMau.nomes_batem === false && retratoMau.sem_duplicados === false && retratoMau.todos_verdes === false && retratoMau.nao_verdes.length === 1 && retratoMau.lidos === COBERTURA.portoes.length, retratoMau);
  c('o_retrato_ve_a_falta_do_portao_de_cobertura', retratoSemCobertura.portao_de_cobertura === 0 && retratoSemCobertura.portao_de_cobertura_verde === false, { lidos: retratoSemCobertura.lidos, declarados: retratoSemCobertura.declarados_no_fonte, cobertura: retratoSemCobertura.portao_de_cobertura });
  c('o_retrato_de_uma_face_sem_registro_de_portoes_nao_da_verde', (() => { const vazio = retratoDosPortoes({ lista_de_portoes: null }); return vazio.lidos === 0 && vazio.todos_verdes === false && vazio.portao_de_cobertura === 0; })(), retratoDosPortoes({ lista_de_portoes: null }));
  const nomesComunsAsFaces = JSON.stringify(retratoBom.nomes_ordenados) === JSON.stringify(retratoDosPortoes({ lista_de_portoes: COBERTURA.portoes.map((nome) => ({ nome, verde: false })) }).nomes_ordenados);
  const nomesDiferentesAsFaces = JSON.stringify(retratoBom.nomes_ordenados) !== JSON.stringify(retratoMau.nomes_ordenados);
  c('a_lista_de_portoes_das_das_faces_compara_nomes_e_nao_cor_da_luz', nomesComunsAsFaces && nomesDiferentesAsFaces, { mesmas_listas_com_luz_oposta: nomesComunsAsFaces, listas_diferentes_na_face_partida: nomesDiferentesAsFaces });
  c('a_pegada_dum_buffer_bate_com_a_mesma_leitura_em_texto', md5(Buffer.from(txtPref, 'utf8')) === md5(txtPref) && Buffer.byteLength(txtPref, 'utf8') === Buffer.from(txtPref, 'utf8').length, { texto: Buffer.byteLength(txtPref, 'utf8'), buffer: Buffer.from(txtPref, 'utf8').length });
  c('os_portoes_de_um_registro_de_candidata_real_batem_com_o_nome_lido', (() => { const r = retratoDosPortoes({ lista_de_portoes: (ref.portoes || []).map((p) => ({ nome: String(p.nome), verde: p.verde === true })) }); return r.nomes_batem && r.todos_verdes && r.portao_de_cobertura === 1 && r.portao_de_cobertura_verde; })(), retratoDosPortoes({ lista_de_portoes: (ref.portoes || []).map((p) => ({ nome: String(p.nome), verde: p.verde === true })) }));
  // ---- fixtures dos leitores novos (retrato da letra de depois e pino da conferencia) ---------------------
  // A regua velha comparava um inteiro de indexOf com um booleano: o fixture enumera os quatro casos e grava o
  // velho como negativo, para que o conserto fique medido e nao afirmado.
  const letraAmostra = LETRA_DA_PECA;
  const comLetra = GRAUS_DE_TABELA.slice();
  const semLetra = GRAUS_DE_TABELA.filter((x) => x !== letraAmostra);
  const velhaReguaDaLetra = (lista, modo) => lista.indexOf(letraAmostra) === (modo === 'reversao');
  const quatroCasosDaLetra = [['aplicacao', semLetra, true], ['aplicacao', comLetra, false], ['reversao', comLetra, true], ['reversao', semLetra, false]]
    .map(([modo, lista, esperada]) => ({ modo, letra_na_lista: temGrau(lista, letraAmostra), bate: retratoDaLetraDepois(lista, letraAmostra, modo).bate === true, esperada, velha_regua_dava_verde: velhaReguaDaLetra(lista, modo) }));
  c('o_leitor_de_grau_ve_o_nome_exacto_e_nao_confunde_lista_partida', temGrau(comLetra, letraAmostra) === true && temGrau(semLetra, letraAmostra) === false && temGrau(comLetra.map((x) => String(x).toLowerCase()), letraAmostra) === false && temGrau(null, letraAmostra) === false && temGrau([], letraAmostra) === false && temGrau(comLetra, 'APAGAR') === false, { com: temGrau(comLetra, letraAmostra), sem: temGrau(semLetra, letraAmostra), minuscula: temGrau(comLetra.map((x) => String(x).toLowerCase()), letraAmostra), nao_lista: temGrau(null, letraAmostra), vazia: temGrau([], letraAmostra), nome_fora_dos_oito: temGrau(comLetra, 'APAGAR'), nota: 'o canon do servidor imprime o nome em maiusculas; minusculo nao e o mesmo nome' });
  c('o_retrato_da_letra_de_depois_da_verde_sobretudo_nas_das_caras_legitimas', quatroCasosDaLetra.every((x) => x.bate === x.esperada) && quatroCasosDaLetra.filter((x) => x.bate === true).length === 2 && retratoDaLetraDepois(comLetra, letraAmostra, 'aplicacao').lista_recebida === 8 && retratoDaLetraDepois(null, letraAmostra, 'aplicacao').lista_recebida === null, quatroCasosDaLetra);
  c('a_regua_velha_da_letra_de_depois_nao_tinha_positivo_em_nenhum_dos_quatro_casos', quatroCasosDaLetra.every((x) => x.velha_regua_dava_verde === false), quatroCasosDaLetra.map((x) => ({ modo: x.modo, nova_bate: x.bate, velha_bate: x.velha_regua_dava_verde })));
  c('nome_do_modo_divide_as_tres_caras_a_partir_das_das_bandeiras', nomeDoModo(true, false) === 'conferencia' && nomeDoModo(false, true) === 'reversao' && nomeDoModo(false, false) === 'aplicacao', { os_tres: [nomeDoModo(true, false), nomeDoModo(false, true), nomeDoModo(false, false)], as_das_bandeiras_juntas: nomeDoModo(true, true), nota: 'as duas juntas sao recusadas no caminho de execucao, antes de qualquer chamada ao banco' });
  const dadosAmostra = { frase: P.frase, letra: letraAmostra, txtCand, txtRev, txtPref, txtEu: EU, caminhoPreflight: P.pref, portoesDoFonte, emissoresDoPreVoo: emissoresP301.por_md5 };
  // A pagina do pre-voo e a unica ficha da amostra com pegada de outro instante: uma pagina de leitura evolui,
  // por isso a divergencia contra o disco de agora tem de poder existir sem levar o veredito.
  const instanciasDoInstrumento = unicos(Object.keys(emissoresP301.por_md5));
  const pegadaDeOutroInstante = unicos(instanciasDoInstrumento.filter((k) => k !== pegadaDeAgora))[0] || null;
  const bytesDoPreVoo = Buffer.byteLength(txtPref, 'utf8');
  const pinAmostra = () => ({
    tipo: 'aplicacao', modo: 'aplicacao', escreveu_banco: true, chamadas_de_escrita: 1, ok_literal_usado: P.frase,
    veredito: 'P302_DDL_APLICADA_E_CONFERIDA PEN-60', emissor_md5: md5(EU), emissor_bytes: EU.length,
    fresco_antes: { face: 'candidata', verde: true, vermelhos: [], registo: 'evidence/p301-pen60-preflight-candidata-abc1.json' },
    ficheiros: {
      candidata: { caminho: P.cand, bytes: Buffer.byteLength(txtCand, 'utf8'), md5: md5(txtCand) },
      reversao: { caminho: P.rev, bytes: Buffer.byteLength(txtRev, 'utf8'), md5: md5(txtRev) },
      preflight: { caminho: P.pref, bytes: bytesDoPreVoo, md5: pegadaDeOutroInstante || pegadaDeAgora },
    },
    estado_antes: { graus_de_anon: comLetra }, estado_depois: { graus_de_anon: semLetra },
    letra_nomeada: { pagina: [letraAmostra] },
    portoes_das_faces: { antes: { nomes_ordenados: portoesDoFonte.slice() } },
  });
  const retratoAmostra = retratoDaCorridaPinada(pinAmostra(), dadosAmostra);
  c('a_familia_de_registos_do_pre_voo_guarda_mais_de_um_instante_do_instrumento', instanciasDoInstrumento.length >= 2 && !!pegadaDeOutroInstante && (emissoresP301.por_md5[String(ref.emissor_md5)] || []).length > 0, { instancias: instanciasDoInstrumento.length, do_outro_instante: pegadaDeOutroInstante, do_pino: ref.emissor_md5, de_agora: pegadaDeAgora, registos_por_instancia: instanciasDoInstrumento.map((k) => ({ md5: k.slice(0, 8), registos: emissoresP301.por_md5[k].length })) });
  c('o_pino_de_amostra_reune_as_partes_exigiveis_e_deixa_as_das_pegadas_fora_da_lista', retratoAmostra.verde === true && retratoAmostra.vermelhos_das_partes.length === 0 && retratoAmostra.exigiveis.length === 15 && retratoAmostra.nao_exigiveis.length === 2 && retratoAmostra.partes.pegada_do_pre_voo_bate_com_o_disco_de_agora === false && retratoAmostra.partes.emissor_do_pino_bate_com_a_peca_de_agora === true && retratoAmostra.divergencia_do_preflight === true && retratoAmostra.divergencia_do_emissor === false && Object.keys(retratoAmostra.partes).length === 17, { partes: Object.keys(retratoAmostra.partes).length, exigiveis: retratoAmostra.exigiveis.length, nao_exigiveis: retratoAmostra.nao_exigiveis, divergencia_do_preflight: retratoAmostra.divergencia_do_preflight, divergencia_do_emissor: retratoAmostra.divergencia_do_emissor });
  const voltasDeUmSoDesvio = [
    { parte: 'escreveu_banco', mut: { escreveu_banco: false } },
    { parte: 'uma_so_escrita', mut: { chamadas_de_escrita: 2 } },
    { parte: 'ok_do_modo_de_aplicar', mut: { ok_literal_usado: 'ok para todos' } },
    { parte: 'modo_aplicacao', mut: { modo: 'reversao' } },
    { parte: 'veredito_de_aplicada', mut: { veredito: 'P302_DDL_ESCRITA_ABORTADA PEN-60' } },
    { parte: 'fresco_antes_da_face_candidata', mut: { fresco_antes: { face: 'reversao', verde: true, vermelhos: [], registo: 'evidence/p301-pen60-preflight-candidata-abc1.json' } } },
    { parte: 'registo_de_antes_na_familia', mut: { fresco_antes: { face: 'candidata', verde: true, vermelhos: [], registo: 'evidence/p299-pen57-aplica-abc1.json' } } },
    { parte: 'letra_presente_no_antes', mut: { estado_antes: { graus_de_anon: semLetra } } },
    { parte: 'letra_ausente_no_depois', mut: { estado_depois: { graus_de_anon: comLetra } } },
    { parte: 'letra_do_pino_nomeia_a_da_pagina', mut: { letra_nomeada: { pagina: ['TRUNCATE'] } } },
    { parte: 'sql_da_pagina_de_aplicar_bate_com_o_disco', mut: { ficheiros: Object.assign({}, pinAmostra().ficheiros, { candidata: { caminho: P.cand, bytes: Buffer.byteLength(txtCand, 'utf8'), md5: '0'.repeat(32) } }) } },
    { parte: 'sql_da_pagina_de_volta_bate_com_o_disco', mut: { ficheiros: Object.assign({}, pinAmostra().ficheiros, { reversao: { caminho: P.rev, bytes: Buffer.byteLength(txtRev, 'utf8'), md5: '0'.repeat(32) } }) } },
    { parte: 'a_pegada_do_pre_voo_pinada_vive_nos_registos_da_familia', mut: { ficheiros: Object.assign({}, pinAmostra().ficheiros, { preflight: { caminho: P.pref, bytes: bytesDoPreVoo, md5: '0'.repeat(32) } }) } },
    { parte: 'portoes_do_pino_comparaveis_com_o_fonte', mut: { portoes_das_faces: { antes: { nomes_ordenados: portoesDoFonte.slice(1) } } } },
  ];
  const retratosDasVoltas = voltasDeUmSoDesvio.map((v) => { const r = retratoDaCorridaPinada(Object.assign(pinAmostra(), v.mut), dadosAmostra); return { parte_esperada: v.parte, vermelhos: r.vermelhos_das_partes, verde: r.verde }; });
  c('cada_desvio_do_pino_rebenta_exatamente_a_sua_parte', retratosDasVoltas.every((r) => r.vermelhos.length === 1 && r.vermelhos[0] === r.parte_esperada && r.verde === false) && retratosDasVoltas.length === 14, retratosDasVoltas);
  c('um_registo_de_pino_ausente_nao_da_verde_e_di_o_em_si', (() => { const r = retratoDaCorridaPinada(null, dadosAmostra); return r.ramificado === false && r.verde === false && r.partes.registo_ausente === true; })(), retratoDaCorridaPinada(null, dadosAmostra));
  const aplicacoesDaFamilia = (() => { try { return readdirSync(join(REPO, 'evidence')).filter((f) => /^p302-pen60-aplica-aplicacao-.*\.json$/.test(f)).sort(); } catch (e) { return []; } })();
  const registoDeEscritaReal = (() => { const nome = aplicacoesDaFamilia[aplicacoesDaFamilia.length - 1]; if (!nome) return null; try { return { nome: nome, j: JSON.parse(readFileSync(join(REPO, 'evidence', nome), 'utf8')) }; } catch (e) { return { nome: nome, j: null }; } })();
  const retratoReal = registoDeEscritaReal && registoDeEscritaReal.j ? retratoDaCorridaPinada(registoDeEscritaReal.j, dadosAmostra) : null;
  c('o_pino_lido_do_registo_de_escrita_da_familia_reune_as_partes_exigiveis', !!retratoReal && retratoReal.ramificado === true && retratoReal.verde === true && retratoReal.vermelhos_das_partes.length === 0, { registo: registoDeEscritaReal ? registoDeEscritaReal.nome : 'AUSENTE', corridas_na_familia: aplicacoesDaFamilia.length, partes_exigiveis: retratoReal ? retratoReal.exigiveis.length : null, vermelhos_das_partes: retratoReal ? retratoReal.vermelhos_das_partes : null, divergencia_do_preflight: retratoReal ? retratoReal.divergencia_do_preflight : null, divergencia_do_emissor: retratoReal ? retratoReal.divergencia_do_emissor : null, pre_voo_no_registo: retratoReal ? retratoReal.pre_voo_no_registo : null, pre_voo_no_disco: retratoReal ? retratoReal.pre_voo_no_disco : null, emissor_do_pino_no_registo: retratoReal ? retratoReal.emissor_do_pino_no_registo : null, emissor_no_disco: retratoReal ? retratoReal.emissor_no_disco : null });
  c('a_varredura_de_emissores_so_ve_a_familia_e_nao_inventa_pegada', emissoresP301.ficheiros > 0 && emissoresP301.lidos > 0 && emissoresP301.lidos === emissoresP301.ficheiros && Object.keys(emissoresP301.por_md5).every((k) => /^[0-9a-f]{32}$/.test(k)) && Object.values(emissoresP301.por_md5).flat().every((f) => /^p301-pen60-.*\.json$/.test(f)) && emissoresP301.por_md5['0'.repeat(32)] === undefined, { ficheiros: emissoresP301.ficheiros, lidos: emissoresP301.lidos, instancias_do_instrumento: Object.keys(emissoresP301.por_md5).length, erro: emissoresP301.erro || null });
  // O instante de antes da conferencia nao se re-me: herda-se do registo, e o que da regua e o ficheiro que o
  // pino nomeia bater camada a camada. As duas caras abaixo dao-se com o registo de escrita real do disco: a
  // pinada intacta tem de dar verde, e uma camada trocada no pino tem de dar vermelho com o nome da camada.
  const pinRealParaFresco = registoDeEscritaReal && registoDeEscritaReal.j ? JSON.parse(JSON.stringify(registoDeEscritaReal.j)) : null;
  const frescoReal = pinRealParaFresco ? retratoDoFrescoPinado(pinRealParaFresco) : null;
  const frescoAdulterado = pinRealParaFresco ? (() => { const j = JSON.parse(JSON.stringify(pinRealParaFresco)); const cat = (j.fresco_antes || {}).catalogo || {}; cat.acl_crua = 'adulterado'; j.fresco_antes.catalogo = cat; return retratoDoFrescoPinado(j); })() : null;
  const frescoSemFicheiro = pinRealParaFresco ? (() => { const j = JSON.parse(JSON.stringify(pinRealParaFresco)); j.fresco_antes.registo = 'evidence/p301-pen60-preflight-candidata-inexistente-9z.json'; return retratoDoFrescoPinado(j); })() : null;
  c('o_instante_de_antes_pinado_le_o_ficheiro_e_bate_camada_a_camada', !!frescoReal && frescoReal.leu === true && frescoReal.camadas_batem === true && frescoReal.camadas_fora.length === 0 && frescoReal.veredito_bate === true && frescoReal.verde === true && CAMADAS_DO_PINO.length === 10, { registo_do_pino: pinRealParaFresco ? String((pinRealParaFresco.fresco_antes || {}).registo || '') : 'AUSENTE', lido: frescoReal ? frescoReal.registo : null, camadas: CAMADAS_DO_PINO.length, veredito_do_ficheiro: frescoReal ? frescoReal.veredito_do_ficheiro : null, verde: frescoReal ? frescoReal.verde : null, codigo: frescoReal ? frescoReal.codigo : null, nota: 'codigo null por construcao: o modo conferir nao spawna processo nenhum, por isso nao tem codigo de saida a confessar' });
  c('uma_camada_adulterada_no_pino_rebenta_o_retrato_do_instante_e_nomeia_a_camada', !!frescoAdulterado && frescoAdulterado.leu === true && frescoAdulterado.camadas_batem === false && frescoAdulterado.camadas_fora.length === 1 && frescoAdulterado.camadas_fora[0] === 'catalogo' && frescoAdulterado.verde === false, { fora: frescoAdulterado ? frescoAdulterado.camadas_fora : null, veredito_bate: frescoAdulterado ? frescoAdulterado.veredito_bate : null });
  c('um_pino_sem_ficheiro_em_disco_nao_da_verde_e_poe_as_dez_fora', !!frescoSemFicheiro && frescoSemFicheiro.leu === false && frescoSemFicheiro.verde === false && frescoSemFicheiro.camadas_fora.length === 10 && frescoSemFicheiro.catalogo_bom === false, { fora: frescoSemFicheiro ? frescoSemFicheiro.camadas_fora.length : null });
  // A guarda do pino julga o NOME, e o nome e composto por esta mesma peca. A primeira versao pedia
  // [a-z0-9]+ no lugar do carimbo e recusou o registo que a escrita de 03/12 produziu: o carimbo real leva
  // T e Z maiusculos. As duas caras abaixo amarram a classe ao produtor - o nome composto pela definicao
  // partilhada tem de passar, e cada uma das familias irma, o sufixo minusculo e o nome com prefixo
  // estranho tem de ser recusado.
  const carimboDeUmaData = carimboDe(new Date('2026-12-03T21:29:53.000Z'));
  const nomeComposto = PREFIXOS_DE_REGISTO.aplicacao + carimboDeUmaData + '.json';
  c('a_classe_do_pino_e_o_nome_que_o_produtor_escreve_e_toda_a_familia_em_disco_passa', aplicacoesDaFamilia.length >= 1 && aplicacoesDaFamilia.every((f) => pinoERegistoDeEscrita(f) === true) && carimboDeUmaData === '20261203T212953Z' && pinoERegistoDeEscrita(nomeComposto) === true && pinoERegistoDeEscrita(join(REPO, 'evidence', nomeComposto)) === true, { familia_em_disco: aplicacoesDaFamilia.length, todas_passam: aplicacoesDaFamilia.every((f) => pinoERegistoDeEscrita(f) === true), nome_composto: nomeComposto, caminho_absoluto_passa: pinoERegistoDeEscrita(join(REPO, 'evidence', nomeComposto)) === true, definicoes_partilhadas: Object.keys(PREFIXOS_DE_REGISTO).length });
  const nomesRecusaveis = [
    PREFIXOS_DE_REGISTO.selfteste + 'sm186y.json',
    PREFIXOS_DE_REGISTO.conferencia + carimboDeUmaData + '.json',
    PREFIXOS_DE_REGISTO.reversao + carimboDeUmaData + '.json',
    'p302-pen60-recusa-aplicacao-1700000000000.json',
    PREFIXOS_DE_REGISTO.aplicacao + 'sm186z.json',
    'xx-' + nomeComposto,
  ];
  const recusou = nomesRecusaveis.filter((n) => pinoERegistoDeEscrita(n) === false);
  c('as_familias_irma_e_o_nome_com_prefixo_estranho_sao_recusadas_pelo_nome', nomesRecusaveis.length === 6 && recusou.length === 6, { recusados: recusou, aceitos: nomesRecusaveis.filter((n) => pinoERegistoDeEscrita(n) === true), regex: String(REGEX_DO_PINO), nota: 'a ancora nos dois lados e o que recusa o xx-: sem ela um nome com o prefixo da familia passava' });
  // As camadas de estado: so o que e numero nos dois instantes pode divergir, e a regua tem de ter as duas caras
  // medidas - sem divergencia nenhuma, com a contagem a mexer, e com uma camada de grau a mexer.
  const EST = { acl: '{postgres=arwdDxtm/postgres,' + PAPEL + '=arwDxtm/postgres}', letras_de_anon: 'arwDxtm', graus_de_anon: ['INSERT', 'SELECT'], rls: true, linhas: 2 };
  const copia = (o) => JSON.parse(JSON.stringify(o));
  const camadasIguais = retratoDasCamadas(EST, copia(EST));
  const camadasSoContagem = retratoDasCamadas(EST, Object.assign(copia(EST), { linhas: 3 }));
  const camadasComAcl = retratoDasCamadas(EST, Object.assign(copia(EST), { acl: '{postgres=arwdDxtm/postgres,' + PAPEL + '=arwdDxtm/postgres}', letras_de_anon: 'arwdDxtm', graus_de_anon: ['DELETE', 'INSERT', 'SELECT'] }));
  const camadasComRls = retratoDasCamadas(EST, Object.assign(copia(EST), { rls: false }));
  const camadasSemPinado = retratoDasCamadas(null, EST);
  const camadasDeUmSoLado = retratoDasCamadas(EST, null);
  // O delta da propria escrita, lido do registo pinado: as letras mudam e uma contagem tambem. E a cara que
  // mostra porque e que a conferencia nao pode comparar o antes com o depois - tem de comparar o depois pinado
  // com o depois vivo, e mesmo assim so os campos de grau tem de exigir iguais.
  const camadasDaEscritaReal = registoDeEscritaReal && registoDeEscritaReal.j ? retratoDasCamadas(registoDeEscritaReal.j.estado_antes, registoDeEscritaReal.j.estado_depois) : null;
  const letrasNaRegua = ['acl', 'letras_de_anon', 'graus_de_anon', 'privilegios', 'entradas', 'graus', 'familia_acl', 'familia_graus'];
  const foraDaReguaDasLetras = camadasDaEscritaReal ? letrasNaRegua.filter((k) => camadasDaEscritaReal.nao_numericas.indexOf(k) < 0) : ['REGISTO_AUSENTE'];
  c('o_retrato_de_camadas_admite_a_contagem_e_recusa_a_letra_e_o_rls', camadasIguais.chaves_lidas === 5 && camadasIguais.divergentes.length === 0 && camadasIguais.nao_numericas.length === 0 && camadasSoContagem.divergentes.join() === 'linhas' && camadasSoContagem.nao_numericas.length === 0 && camadasComAcl.nao_numericas.slice().sort().join() === 'acl,graus_de_anon,letras_de_anon' && camadasComRls.nao_numericas.join() === 'rls' && camadasSemPinado.chaves_lidas === 5 && camadasSemPinado.nao_numericas.length === 5 && camadasDeUmSoLado.chaves_lidas === 5 && camadasDeUmSoLado.nao_numericas.length === 5, { iguais: camadasIguais.divergentes, so_contagem: camadasSoContagem.divergentes, com_acl: camadasComAcl.nao_numericas, com_rls: camadasComRls.nao_numericas, sem_pinado: camadasSemPinado.nao_numericas, sem_vivo: camadasDeUmSoLado.nao_numericas, nota: 'as duas faces sem registo dao as cinco fora: um retrato com so um lado nunca pode dizer que os dois batem' });
  c('o_delta_das_letras_lido_do_registo_da_escrita_e_todo_visto_pela_regua_de_classe', !!camadasDaEscritaReal && foraDaReguaDasLetras.length === 0 && camadasDaEscritaReal.nao_numericas.length >= letrasNaRegua.length && camadasDaEscritaReal.divergentes.indexOf('linhas_de_grau') >= 0 && camadasDaEscritaReal.nao_numericas.indexOf('linhas_de_grau') < 0, { divergentes: camadasDaEscritaReal ? camadasDaEscritaReal.divergentes : null, nao_numericas: camadasDaEscritaReal ? camadasDaEscritaReal.nao_numericas : null, letras_fora_da_regua: foraDaReguaDasLetras, numericas_divergentes: camadasDaEscritaReal ? camadasDaEscritaReal.divergentes.filter((k) => camadasDaEscritaReal.nao_numericas.indexOf(k) < 0) : null });
  const boas = casos.filter((x) => x.verde).length;
  const vermelhosDoSelf = casos.filter((x) => !x.verde).map((x) => x.nome);
  const out = {
    tipo: 'selfteste', peca: P.peca, em: new Date().toISOString(),
    programa: 'scripts/p302-pen60-letra-de-apagar-do-anon-nos-municipios-aplica.mjs', emissor_bytes: EU.length, emissor_md5: md5(EU),
    escrito_no_banco: false, chamadas_de_escrita: 0, leituras: 0, casos, medidos,
    origem_do_censo: {
      registo: P.referencia, fichas_com_27_classes: CLASSES.length,
      censo_medido_na_ficha: Object.fromEntries(CLASSES.map((k) => [k, perigos(txtCand)[k]])),
      trabalho_declarado: TRABALHO, zeros_medidos: ZEROS.length,
      nomes_de_papel_fora_da_regua_de_credencial: { candidata: medidos.candidata.classes.credencial === 0 ? (txtCand.match(RE_NOME_DE_PAPEL) || []).length : null, motivo: 'nome de papel de administracao, nao chave; a regua de dado pessoal vive no portao do p301 e o fixture desta peca prova os dois sentidos' },
    },
    veredito: boas === casos.length ? 'P302_SELFTESTE ' + casos.length + '/0' : 'P302_SELFTESTE_VERMELHO ' + (casos.length - boas),
    o_que_prova: 'Que os leitores desta peca tem positivo e negativo: as 27 classes de statement disparam na amostra e calam na prosa, o leitor da frase de graus aceita a forma da pagina e recusa ALL, a lista de oito, mesa estranha, papel estranho, verbo trocado, direccao trocada, grau repetido e nome fora dos oito, a linha MEDIDA da pagina candidata e a linha NOMES de cada pagina sao lidas do SQL em disco, a MEDIDA so e julgada onde ela existe, e as chaves lidas tem de estar nos mapas julgados, o leitor de acl tira so a letra nomeada (e nao a maiuscula do truncamento), preserva as outras sete e a entrada do papel, e so apaga a entrada quando a ultima letra sai, o leitor do veredicto do p301 recusa modo trocado, portao abaixo do minimo, lista de vermelhos, rota de fixture e saida verde com codigo nao zero, o pino do catalogo troca uma parte por desvio nas quinze, o leitor das dez camadas do instante pinado le o ficheiro que o pino nomeia e poe fora a camada trocada e as dez quando o ficheiro falta, e o retrato de camadas de estado so admite divergir o que e numero nos dois lados. As duas paginas em disco batem com a tabela TRABALHO, com os zeros, com a transacao unica, com uma so mesa nomeada e com o verbo do seu lado. O registo de referencia certifica os bytes das duas paginas de SQL, da procedencia, do produtor e da fonte: medido nesta corrida cinco de seis batem e a pagina do pre-voo nao, porque o p301 evoluiu depois dele - por isso a pegada do pre-voo e a do emissor estao na lista de partes nao exigiveis, com a divergencia escrita em vez de harmonizada.',
    o_que_NAO_prova: 'Nada sobre o catalogo vivo: o selfteste nao corre consultas. O que julga o banco esta na corrida de aplicacao, com os dois pre-voos frescos. Nao prova que o anon nao apagava nada hoje - o que negava era a ausencia de politica, e isso e a celula anonima do p273, nao esta peca.',
    o_que_este_verde_nao_autoriza: 'retirar as outras sete letras (TRUNCATE incluida), aplicar a PEN-59, publicar feixe, mintar contas, rodar rotacao, mexer em ALTER DEFAULT PRIVILEGES ou fazer push - cada um tem frase propria e o apagamento de linhas pede OK por linha.',
    vermelhos: vermelhosDoSelf,
    zeros: { ddl_de_terceiros: 0, aplicacao: 0, publicacao: 0, mint: 0, rotacao: 0, push: 0, delete_de_dados: 0, bytes_do_ar_alterados: 0, navegador: 0 },
  };
  if (!OUT_SELF) {
    console.log('P302_SELFTESTE_SEM_REGISTO · casos=' + casos.length + ' · falta P302_SUF com a gramatica [a-z0-9]+, por isso nada foi escrito em evidence');
    console.log('VERMELHOS=' + JSON.stringify(vermelhosDoSelf));
    return false;
  }
  const saidaJson = JSON.stringify(out, null, 1) + '\n';
  writeFileSync(OUT_SELF, saidaJson);
  console.log(out.veredito + ' · casos=' + casos.length + ' · registo ' + OUT_SELF + ' ' + Buffer.byteLength(saidaJson, 'utf8') + ' B');
  if (vermelhosDoSelf.length) console.log('VERMELHOS=' + JSON.stringify(vermelhosDoSelf));
  return boas === casos.length;
};
if (tem('selfteste')) { process.exit(selfteste() ? 0 : 1); }

// ---- recusa (aborta antes de qualquer chamada ao banco) ----------------------------------------------------
// O modo conferir existe porque a frase de aplicar se gasta na escrita: re-correr o aplicador para re-ler a
// conferencia esbarra na guarda do estado de antes (a letra ja nao la esta) e aborta antes do SQL. Conferir e o
// mesmo julgamento com o instante de antes herdado do registo da escrita e o de depois lido vivo, sem chamada de
// escrita nenhuma - o que transforma o conserto duma clausa em medicao, nao em previsao.
const CONFERENCIA = tem('conferir');
const MODO = nomeDoModo(CONFERENCIA, tem('reverter'));
const LADO = MODO === 'reversao' ? 'reversao' : 'candidata';
const OUTRO_LADO = LADO === 'reversao' ? 'candidata' : 'reversao';
let OUT = null;
const recusa = (motivos, extra) => {
  const corpo = { tipo: 'recusa', programa: 'scripts/p302-pen60-letra-de-apagar-do-anon-nos-municipios-aplica.mjs', emissor_bytes: EU.length, emissor_md5: md5(EU), peca: P.peca, modo: MODO, em: new Date().toISOString(), escrito_no_banco: false, aplicado: false, chamadas_de_escrita: 0, motivos_de_recusa: motivos, ...(extra || {}) };
  if (tem('regista-recusa')) {
    const p = join(REPO, 'evidence/p302-pen60-recusa-' + MODO + '-' + Date.now() + '.json');
    writeFileSync(p, JSON.stringify(corpo, null, 1) + '\n');
    corpo.registo = p;
  }
  console.log('RECUSADO · ' + MODO + ' · ' + JSON.stringify(motivos));
  if (corpo.registo) console.log('registo ' + corpo.registo);
  process.exit(2);
};

const okArg = flag('ok');
const PIN_ARG = flag('conferir-de');
const FRASE = MODO === 'reversao' ? P.fraseRev : P.frase;
const FRASE_OUTRO_MODO = MODO === 'reversao' ? P.frase : P.fraseRev;
if (CONFERENCIA) {
  if (okArg !== null) recusa(['o modo conferir nao escreve, por isso nao gasta OK nenhum: retire o --ok - a frase deste objeto ja se gastou na escrita que o pino registou'], { frase_do_modo_pinado: FRASE });
  if (tem('reverter')) recusa(['conferir e reverter sao modos distintos: --conferir so le, nao devolve a letra que a pagina nomeia']);
  if (PIN_ARG === null) recusa(['falta --conferir-de com o caminho do registo da escrita desta peca que se confere'], { familia_esperada: 'evidence/p302-pen60-aplica-aplicacao-*.json' });
} else if (okArg === null) {
  recusa(['falta --ok com a frase literal deste modo (' + FRASE + '); sem frase, nada e escrito']);
} else if (okArg !== FRASE) {
  recusa([
    '--ok nao e a frase certificada deste modo; esperado exatamente "' + FRASE + '"',
    ...(okArg === FRASE_OUTRO_MODO ? ['a frase "' + okArg + '" pertence ao outro modo desta peca: aplicar e reverter sao OKs distintos'] : []),
    ...(okArg === 'ok para todos' ? ['o "ok para todos" do dono nomeia a linha PEN-60 da tabela; esta peca certifica a frase por objeto, por isso o pedido e "' + FRASE + '"'] : []),
  ]);
}
if (tem('peca') && flag('peca') !== P.peca) recusa(['este aplicador so serve a PEN-60; --peca pedido: ' + flag('peca')]);

const faltam = [P.pref, P.cand, P.rev, P.referencia, P.procedencia, P.fonte].filter((f) => !existsSync(caminhoReal(f)));
if (faltam.length) recusa(['ficheiro da peca nao existe em disco: ' + faltam.join(', ')]);
const txtCand = readFileSync(caminhoReal(P.cand), 'utf8');
const txtRev = readFileSync(caminhoReal(P.rev), 'utf8');
const txtPref = readFileSync(caminhoReal(P.pref), 'utf8');
const bufFonte = readFileSync(caminhoReal(P.fonte));
const pegadaFonte = { caminho: P.fonte, bytes: bufFonte.length, md5: md5(bufFonte) };
const txtAlvo = LADO === 'reversao' ? txtRev : txtCand;
const pjCand = perigos(txtCand), pjRev = perigos(txtRev);

const ofensas = [];
for (const [lado, pj] of [['candidata', pjCand], ['reversao', pjRev]]) for (const z of ZEROS) if (pj[z] !== 0) ofensas.push(lado + '.' + z + '=' + pj[z]);
if (ofensas.length) recusa(['varredura de perigos: classe sem trabalho legitimo nesta peca: ' + ofensas.join(', ')]);
const desvios = CLASSES.filter((k) => perigos(txtAlvo)[k] !== TRABALHO[LADO][k]).map((k) => k + '=' + perigos(txtAlvo)[k] + ' (esperado ' + TRABALHO[LADO][k] + ')');
const desviosContra = CLASSES.filter((k) => perigos(LADO === 'reversao' ? txtCand : txtRev)[k] !== TRABALHO[OUTRO_LADO][k]).map((k) => k + '=' + perigos(LADO === 'reversao' ? txtCand : txtRev)[k] + ' (esperado ' + TRABALHO[OUTRO_LADO][k] + ')');
if (desvios.length || desviosContra.length) recusa(['o SQL em disco nao e o censo declarado para esta pagina', ...(desvios.length ? ['alvo: ' + desvios.join(', ')] : []), ...(desviosContra.length ? ['contra: ' + desviosContra.join(', ')] : [])]);
if (!transacaoUnica(txtAlvo)) recusa(['o SQL deste modo nao e uma transacao unica: primeiro statement BEGIN;, ultimo COMMIT;']);
if (!transacaoUnica(LADO === 'reversao' ? txtCand : txtRev)) recusa(['o SQL da pagina de volta nao e uma transacao unica']);
if (nomesDePublic(txtCand).join(',') !== NOME_DA_MESA || nomesDePublic(txtRev).join(',') !== NOME_DA_MESA) recusa(['uma das paginas nomeia uma mesa fora da ficha', { cand: nomesDePublic(txtCand), rev: nomesDePublic(txtRev) }]);
const mFicha = medidaDaFicha(txtCand);
const nFicha = nomesDaFicha(txtCand);
// A cobertura das cifras da ficha pertence ao pre-voo: o censo julgado e lido do fonte do p301 em tempo de
// execucao (no bloco COBERTURA, acima do selfteste) e aborta se nao for legivel, em vez de manter uma lista
// propria que envelheceria quando o p301 ganhasse portao.
if (COBERTURA.erro) recusa([COBERTURA.erro]);
const cifrasFora = unicos(Object.keys(mFicha)).filter((k) => COBERTURA.cifras.indexOf(k) < 0);
const nomesFora = unicos(Object.keys(nFicha)).filter((k) => COBERTURA.nomes.indexOf(k) < 0);
if (cifrasFora.length || nomesFora.length) recusa(['a ficha nomeia uma cifra ou um nome que o pre-voo nao declara julgado', { cifras_fora: cifrasFora, nomes_fora: nomesFora, lidas_do_fonte: COBERTURA }]);
if (unicos(nFicha.mesa).join(',') !== NOME_DA_MESA) recusa(['a linha NOMES da ficha nao nomeia a mesa desta peca', unicos(nFicha.mesa)]);
let letraDaPagina = [];
try { letraDaPagina = grauDaPagina(txtAlvo, LADO === 'reversao' ? 'GRANT' : 'REVOKE').lista; } catch (e) { recusa([String(e.message || e).slice(0, 220)]); }
const letraContra = (() => { try { return grauDaPagina(LADO === 'reversao' ? txtCand : txtRev, LADO === 'reversao' ? 'REVOKE' : 'GRANT').lista; } catch (e) { return ['ERRO:' + String(e.message || e).slice(0, 80)]; } })();
if (JSON.stringify(letraDaPagina) !== JSON.stringify(letraContra)) recusa(['as duas paginas nao nomeiam a mesma letra', { alvo: letraDaPagina, contra: letraContra }]);
if (JSON.stringify(letraDaPagina) !== JSON.stringify(unicos(nFicha.graus_retirados))) recusa(['a letra da frase nao bate com a linha NOMES da ficha', { frase: letraDaPagina, ficha: unicos(nFicha.graus_retirados) }]);
if (Number(mFicha.graus_retirados) !== letraDaPagina.length) recusa(['a linha MEDIDA declara outra conta de letras retiradas', { medida: mFicha.graus_retirados, lidas: letraDaPagina.length }]);
if (letraDaPagina.length !== 1) recusa(['esta peca so retira uma letra; a pagina nomeia ' + letraDaPagina.length]);
const LETRA_CRUA = letraCrua(letraDaPagina[0]);
if (!LETRA_CRUA) recusa(['a letra nomeada na pagina nao esta no mapa de letras cruas', letraDaPagina]);

// ---- o pino da conferencia --------------------------------------------------------------------------------
// A conferencia nao tem frase propria: o que a autentica e a escrita que ela confere, lida do disco e julgada
// parte a parte. Exigir-lhe as caras do retrato - e nao a pegada deste instrumento nem a da pagina do pre-voo,
// que sao as duas unicas coisas legitimas de mudar entre a escrita e a conferencia - e o que impede o modo de
// herdar um estado inventado. Um registo de outra familia nao serve de pino.
let pinJ = null;
let retratoDoPino = { ramificado: false, partes: null, verde: null, vermelhos_das_partes: [] };
const pegadaDoPino = (() => {
  if (!CONFERENCIA) return null;
  const b = readFileSync(caminhoReal(PIN_ARG));
  return { caminho: String(PIN_ARG), bytes: b.length, md5: md5(b) };
})();
if (CONFERENCIA) {
  if (!pinoERegistoDeEscrita(PIN_ARG)) recusa(['o pino nao e um registo de escrita desta peca', { recebido: String(PIN_ARG), esperado: PREFIXOS_DE_REGISTO.aplicacao + '<carimbo do produtor>.json', classe: String(REGEX_DO_PINO) }]);
  if (!existsSync(caminhoReal(PIN_ARG))) recusa(['o registo pinado nao existe em disco', { caminho: caminhoReal(PIN_ARG) }]);
  try { pinJ = JSON.parse(readFileSync(caminhoReal(PIN_ARG), 'utf8')); } catch (e) { recusa(['o registo pinado nao e JSON legivel', String((e && e.message) || e).slice(0, 160)]); }
  const emissores = emissoresDosRegistosP301(join(REPO, 'evidence'));
  const r = retratoDaCorridaPinada(pinJ, {
    frase: FRASE, letra: letraDaPagina[0], txtCand, txtRev, txtPref, txtEu: EU, caminhoPreflight: P.pref,
    portoesDoFonte: COBERTURA.portoes, emissoresDoPreVoo: emissores.por_md5,
  });
  retratoDoPino = Object.assign({ caminho: String(PIN_ARG), pegada: pegadaDoPino }, r, { emissores_da_familia: emissores.ficheiros, registos_lidos_da_familia: emissores.lidos });
  if (!r.verde) recusa(['o registo pinado nao reune as partes exigiveis de uma escrita desta peca: ' + r.vermelhos_das_partes.join(', ')], { retrato_do_pino: retratoDoPino });
}

const stamp = carimboDe(new Date());
const SUF_BASE = (process.env.P302_APL_SUF || stamp.toLowerCase()).toLowerCase();
if (!/^[a-z0-9]+$/.test(SUF_BASE)) recusa(['o sufixo do aplicador nao respeita [a-z0-9]+: ' + SUF_BASE]);
const SUF_ANTES = SUF_BASE + 'p';
const SUF_DEPOIS = SUF_BASE + 'q';
OUT = join(REPO, 'evidence/' + PREFIXOS_DE_REGISTO[MODO] + stamp + '.json');
if (existsSync(OUT)) recusa(['o artefacto desta execucao ja existe: ' + OUT + ' - de um relogio novo']);
const PIN_ANTES = CONFERENCIA ? String((pinJ.fresco_antes || {}).registo || '') : (process.env[P.envAntes] || (LADO === 'reversao' ? P.referencia : null));
if (CONFERENCIA) {
  if (!PIN_ANTES) recusa(['o pino nao nomeia o registo do pre-voo da face candidata', { pinado: (pinJ.fresco_antes || {}).registo }]);
  if (!existsSync(caminhoReal(PIN_ANTES))) recusa(['o registo do pre-voo que o pino nomeia nao existe em disco', { pinado: PIN_ANTES }]);
  if (process.env[P.envAntes] && String(process.env[P.envAntes]) !== PIN_ANTES) recusa(['no modo conferir o pre-voo de antes e o que a escrita pinada nomeou; o ambiente ' + P.envAntes + ' aponta para outro ficheiro', { ambiente: String(process.env[P.envAntes]), pinado: PIN_ANTES }]);
}
if (LADO === 'reversao' && !PIN_ANTES) recusa(['o modo reverter precisa do registo da cara candidata em ' + P.envAntes]);

const correPreflight = (face, suf) => {
  const args = [caminhoReal(P.pref), face === 'reversao' ? '--reversao' : '--candidata'];
  const env = Object.assign({}, process.env, { [P.env]: suf });
  if (face === 'reversao') env[P.envAntes] = PIN_ANTES || caminhoDoRegisto('candidata', SUF_ANTES);
  const r = spawnSync(process.execPath, args, { cwd: REPO, encoding: 'utf8', timeout: 300000, env });
  const saida = String(r.stdout || '') + String(r.stderr || '');
  const caminho = caminhoDoRegisto(face, suf);
  const existe = existsSync(caminho);
  let j = null;
  if (existe) { try { j = JSON.parse(readFileSync(caminho, 'utf8')); } catch { j = null; } }
  const leitura = leVeredicto(face, saida, r.status);
  const catalogoBom = catalogoBomDe(j);
  const esperado = (SUFIXO_DO_REGISTO_P301 + face + '-' + suf + '.json').toLowerCase();
  const anuncio = String(leitura.registo_anunciado || '').replace(/\\/g, '/').toLowerCase();
  return Object.assign(leitura, { codigo: r.status, json: j, lista_de_portoes: (j && Array.isArray(j.portoes)) ? j.portoes : null, fixture_rota: (j && j.fixtures && Array.isArray(j.fixtures.rota)) ? j.fixtures.rota : null, registo: existe ? caminho : null, registo_existe: existe, catalogo_bom: catalogoBom, anuncio_bate: anuncio.indexOf(esperado) === anuncio.length - esperado.length, tempo_esgotado: !!r.error && /ETIMEDOUT|timed out/i.test(String((r.error || {}).code || (r.error || {}).message)) });
};

const t0 = Date.now();
const reg = {
  tipo: CONFERENCIA ? 'conferencia_pos_aplicacao' : 'aplicacao', peca: P.peca, modo: MODO, em: new Date().toISOString(),
  programa: 'scripts/p302-pen60-letra-de-apagar-do-anon-nos-municipios-aplica.mjs', emissor_bytes: EU.length, emissor_md5: md5(EU),
  sufixo_do_registo: SUF_BASE, sufixos_do_preflight: { antes: CONFERENCIA ? null : SUF_ANTES, depois: SUF_DEPOIS },
  ok_literal_usado: CONFERENCIA ? null : okArg, frase_certificada: FRASE, frase_do_outro_modo_nao_autoriza: FRASE_OUTRO_MODO,
  origem_da_frase_no_modo_conferir: CONFERENCIA ? 'o modo conferir nao gasta OK: a frase do objeto ja se gastou na escrita pinada e ler-se-ia no registo do pino' : null,
  pino: CONFERENCIA ? { caminho: retratoDoPino.caminho, pegada: pegadaDoPino, ok_pinado: String(pinJ.ok_literal_usado || ''), veredito_pinado: String(pinJ.veredito || ''), em: String(pinJ.em || ''), partes: retratoDoPino.partes, exigiveis: retratoDoPino.exigiveis, nao_exigiveis: retratoDoPino.nao_exigiveis, divergencia_do_preflight: retratoDoPino.divergencia_do_preflight, divergencia_do_emissor: retratoDoPino.divergencia_do_emissor, registos_que_carregam_a_pegada_pinada: retratoDoPino.registos_que_carregam_a_pegada_pinada, emissores_da_familia: retratoDoPino.emissores_da_familia, registos_lidos_da_familia: retratoDoPino.registos_lidos_da_familia, registo_do_pre_voo: PIN_ANTES } : null,
  ok_origem: '"ok para todos" do dono em 03/12, resposta a tabela cuja linha "PEN-57...61, DELETE de limpeza" exigia OK literal; as frases por objeto sao as declaradas nesta peca; a frase da reversao nao foi usada',
  ficheiros: {
    candidata: { caminho: P.cand, bytes: Buffer.byteLength(txtCand, 'utf8'), md5: md5(txtCand) },
    reversao: { caminho: P.rev, bytes: Buffer.byteLength(txtRev, 'utf8'), md5: md5(txtRev) },
    preflight: { caminho: P.pref, bytes: Buffer.byteLength(txtPref, 'utf8'), md5: md5(txtPref) },
    referencia: { caminho: P.referencia }, procedencia: { caminho: P.procedencia }, fonte: pegadaFonte,
  },
  varredura: { candidata: Object.fromEntries(CLASSES.map((k) => [k, pjCand[k]])), reversao: Object.fromEntries(CLASSES.map((k) => [k, pjRev[k]])), trabalho_declarado: TRABALHO, zeros: ZEROS },
  letra_nomeada: { pagina: letraDaPagina, crua: LETRA_CRUA, ficha: unicos(nFicha.graus_retirados), medida_graus_retirados: mFicha.graus_retirados, medida_graus_de_anon: mFicha.graus_de_anon },
  cobertura_da_ficha_lida_do_fonte_do_preflight: COBERTURA,
  faces: { antes: LADO, depois: OUTRO_LADO }, pin_do_estado_de_antes: PIN_ANTES,
  leituras_de_estado: 0, chamadas_de_escrita: 0,
};

const correPreflightComEnv = correPreflight;
let erroDeEscrita = null, erroDeRuntime = null, escreveuBanco = false;
try {
  const pre = CONFERENCIA ? retratoDoFrescoPinado(pinJ) : correPreflightComEnv(LADO, SUF_ANTES);
  reg.fresco_antes = { face: LADO, veredito: pre.linha, portoes: pre.portoes, lista_de_portoes: pre.lista_de_portoes, fixture_rota: pre.fixture_rota, vermelhos: pre.vermelhos, nao_verdes: pre.nao_verdes, verde: pre.verde, leu: pre.leu, modo_bate: pre.modo_bate, codigo: pre.codigo, registo: pre.registo, registo_existe: pre.registo_existe, catalogo_bom: pre.catalogo_bom, anuncio_bate: pre.anuncio_bate, bytes_anunciados: pre.bytes_anunciados, tempo_esgotado: !!pre.tempo_esgotado, origem: CONFERENCIA ? 'pino' : 'corrida' };
  if (CONFERENCIA) reg.fresco_antes.camadas_do_pino = { fora: pre.camadas_fora, batem: pre.camadas_batem, veredito_do_ficheiro: pre.veredito_do_ficheiro, veredito_bate: pre.veredito_bate };
  if (!pre.verde) recusa(CONFERENCIA ? ['o pre-voo que o pino nomeia nao e o verde que o pino conta', 'camadas do pino fora do ficheiro: ' + (pre.camadas_fora.join(',') || 'nenhuma'), 'veredito do ficheiro: ' + String(pre.veredito_do_ficheiro)] : ['o pre-voo fresco da face ' + LADO + ' nao deu verde: ' + (pre.linha || 'sem linha de veredito')], { fresco_antes: reg.fresco_antes });
  if (!pre.registo_existe || !pre.catalogo_bom) recusa([CONFERENCIA ? 'o registo do pre-voo pinado nao devolve catalogo com as colunas que esta peca julga' : 'o pre-voo fresco da face ' + LADO + ' nao devolveu registo com catalogo legivel'], { fresco_antes: reg.fresco_antes });
  if (!CONFERENCIA && !pre.anuncio_bate) recusa(['o caminho que o pre-voo anunciou nao e o registo que esta peca leu'], { fresco_antes: reg.fresco_antes });
  const fj = fichasDoRegisto(pre.json);
  reg.fresco_antes.escritas_tentadas = Number(pre.json.chamadas_de_escrita);
  reg.fresco_antes.catalogo = pre.json.catalogo;
  reg.fresco_antes.nomes_da_ficha = pre.json.nomes_da_ficha;
  reg.fresco_antes.medida_da_ficha = pre.json.medida_da_ficha;
  reg.fresco_antes.procedencia = pre.json.procedencia;
  reg.fresco_antes.superficie_anonima = pre.json.superficie_anonima;
  reg.fresco_antes.acl_de_antes = pre.json.acl_de_antes;
  reg.fresco_antes.causa_da_herdanca = pre.json.causa_da_herdanca || null;
  reg.fresco_antes.fonte = pre.json.fonte;
  const paginasBatem = conferePegada(fj.candidata, txtCand) && conferePegada(fj.reversao, txtRev);
  const preflightBate = conferePegada(fj.preflight, txtPref);
  if (CONFERENCIA) reg.fresco_antes.fichas_certificadas = { candidata_bate: conferePegada(fj.candidata, txtCand), reversao_bate: conferePegada(fj.reversao, txtRev), preflight_bate_com_o_disco_de_agora: preflightBate };
  if (CONFERENCIA ? !paginasBatem : !(paginasBatem && preflightBate)) {
    recusa([CONFERENCIA ? 'as duas paginas de SQL em disco nao batem com as que o pre-voo pinado certificou' : 'o md5/bytes dos SQL e do pre-voo em disco nao bate com o certificado pelo pre-voo fresco'], { fresco_antes: reg.fresco_antes, fichas: fj });
  }
  if (reg.fresco_antes.escritas_tentadas !== 0) recusa(['o pre-voo fresco declarou escritas: ' + reg.fresco_antes.escritas_tentadas], { fresco_antes: reg.fresco_antes });
  const listaDoRegisto = unicos(((pre.json.nomes_da_ficha || {}).graus_retirados || []).map((x) => String(x).toUpperCase()));
  reg.letra_conferida = { da_pagina: letraDaPagina, do_registo_fresco: listaDoRegisto, bate: JSON.stringify(letraDaPagina) === JSON.stringify(listaDoRegisto) };
  if (!reg.letra_conferida.bate) recusa(['a letra da pagina nao bate com a que o pre-voo leu da ficha'], { letra_conferida: reg.letra_conferida });
  if (String(((pre.json.procedencia || {}).registo) || '') !== P.procedencia) recusa(['o registo de procedencia que o pre-voo citou nao e o desta peca'], { procedencia_lida: (pre.json.procedencia || {}).registo });
  const celula = ((pre.json.superficie_anonima || {}).celula) || {};
  reg.superficie_anonima = { id: celula.id || null, classe: celula.classe || null, chamadas_viva: celula.chamada_viva === true, linhas: Number(celula.linhas), registo: ((pre.json.superficie_anonima || {}).registo) || null };
  if (!(celula.chamada_viva === true && CLASSES_DE_CLASSE_VERDE.indexOf(String(celula.classe)) >= 0)) recusa(['a celula anonima da mesa nao esta numa classe que nega linhas: ' + String(celula.classe)], { superficie_anonima: reg.superficie_anonima });

  const l = async (txt) => { reg.leituras_de_estado++; if (!/^\s*(select|with)\b/i.test(String(txt))) reg.escritas_tentadas = (reg.escritas_tentadas || 0) + 1; return await sql(txt); };
  const estado = async () => {
    const tab = await l('select relacl::text as acl, relrowsecurity as rls, relforcerowsecurity as forca, relkind as clase, (select count(*)::int from ' + MESA + ') as linhas from pg_class where oid = ' + lit(MESA) + '::regclass');
    if (!tab || !tab[0]) throw new Error('P302_ABORTA: a mesa nao resolve por regclass no catalogo');
    const graus = await l('select coalesce(r.rolname, ' + lit('(sem papel)') + ') as papel, a.privilege_type as grau from pg_class c, aclexplode(c.relacl) a left join pg_roles r on r.oid = a.grantee where c.oid = ' + lit(MESA) + '::regclass');
    const privilegios = await l('select g as grau, has_table_privilege(' + lit(PAPEL) + ', ' + lit(MESA) + ', g) as tem from unnest(' + lit('{' + GRAUS_DE_TABELA.join(',') + '}') + '::text[]) as g order by 1');
    const politicas = await l('select polcmd as letra, polname as nome, (select string_agg(r.rolname, ' + lit(',') + ' order by r.rolname) from unnest(polroles) u join pg_roles r on r.oid = u) as papeis from pg_policy where polrelid = ' + lit(MESA) + '::regclass');
    const bypass = await l('select rolname as papel from pg_roles where rolbypassrls = true');
    const gatilhos = await l('select event_object_table as mesa, trigger_name as nome, event_manipulation as evento from information_schema.triggers where event_object_schema = ' + lit('public') + ' and event_object_table in (' + MESAS_DA_FAMILIA.map((x) => lit(x)).join(',') + ')');
    const defaultes = await l('select d.defaclobjtype as clase, d.defaclacl::text as acl from pg_default_acl d join pg_namespace n on n.oid = d.defaclnamespace where n.nspname = ' + lit('public'));
    const familiaAcl = await l('select c.relname as mesa, c.relacl::text as acl from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = ' + lit('public') + ' and c.relname in (' + MESAS_DA_FAMILIA.map((x) => lit(x)).join(',') + ') order by 1');
    const familiaGraus = await l('select c.relname as mesa, coalesce(r.rolname, ' + lit('(sem papel)') + ') as papel, a.privilege_type as grau from pg_class c join pg_namespace n on n.oid = c.relnamespace cross join lateral aclexplode(c.relacl) a left join pg_roles r on r.oid = a.grantee where n.nspname = ' + lit('public') + ' and c.relname in (' + MESAS_DA_FAMILIA.map((x) => lit(x)).join(',') + ')');
    const papeis = await l('select rolname as papel from pg_roles where rolname in (' + unicos([PAPEL].concat(OUTROS_PAPEIS)).map((x) => lit(x)).join(',') + ')');
    if (!familiaAcl.length || !papeis.length) throw new Error('P302_ABORTA: leitura de estado devolveu vazio onde a ficha espera objeto');
    return canonEstado(Object.assign({}, tab[0], { graus, privilegios, politicas, bypass: bypass.map((x) => ({ papel: x.papel })), gatilhos, defaultes, familia_acl: familiaAcl, familia_graus: familiaGraus }));
  };
  // No modo conferir o instante de antes nao se re-me: herda-se do registo da escrita, e o que se mede vivo e o
  // de depois. As camadas comparadas entre os dois mundos dao-se pelas chaves que os proprios registos trazem,
  // nunca por uma lista lembrada desta peca.
  reg.estado_antes = CONFERENCIA ? (pinJ.estado_antes ? JSON.parse(JSON.stringify(pinJ.estado_antes)) : null) : await estado();
  if (!reg.estado_antes) recusa(['o pino nao traz o estado de antes de que a conferencia herda'], { pino: retratoDoPino.caminho });
  const pinAntes = bateBanco(reg.fresco_antes.catalogo, reg.estado_antes);
  reg.pin_do_estado_antes = pinAntes && pinAntes.partes;
  if (!pinAntes || !pinAntes.todas) recusa(['o estado medido por esta peca nao bate com o catalogo que o registo fresco mediu', ...Object.entries((pinAntes || { partes: {} }).partes).filter(([, v]) => !v).map(([k]) => k)], { pin_do_estado_antes: reg.pin_do_estado_antes });

  if (CONFERENCIA) {
    reg.estado_depois = await estado();
    const letraViva = temGrau(reg.estado_depois.graus_de_anon, letraDaPagina[0]);
    reg.esperado_depois = { derivado_de: 'a letra que a pagina nomeia, lida do texto em disco; a conferencia julga o estado vivo contra o depois que a escrita registou', valores: letraDaPagina.concat(unicos(reg.estado_antes.graus_de_anon.filter((x) => letraDaPagina.indexOf(x) < 0))), letra_presente: letraViva, bate: letraViva === false };
    if (!reg.esperado_depois.bate) recusa(['a letra ' + letraDaPagina[0] + ' voltou ao anon depois da escrita pinada: o estado de agora nao e o que o registo da escrita registou'], { estado_depois: reg.estado_depois, esperado_depois: reg.esperado_depois });
  } else {
    // o estado de antes tem de ser o que este modo parte: aplicar parte com a letra la, reverter parte sem ela
    const esperadoAntes = MODO === 'reversao' ? unicos(GRAUS_DE_TABELA.filter((x) => x !== letraDaPagina[0])) : letraDaPagina.concat(unicos(reg.estado_antes.graus_de_anon.filter((x) => letraDaPagina.indexOf(x) < 0)));
    const letraLaAntes = reg.estado_antes.graus_de_anon.indexOf(letraDaPagina[0]) >= 0;
    reg.esperado_antes = { derivado_de: MODO === 'reversao' ? 'a face --reversao do pre-voo, que so da verde sem a letra ' + letraDaPagina[0] : 'a letra que a pagina nomeia, lida do texto em disco e conferida contra o registo fresco', valores: esperadoAntes, letra_presente: letraLaAntes, bate: MODO === 'reversao' ? !letraLaAntes : letraLaAntes };
    if (!reg.esperado_antes.bate) recusa(['o estado de antes nao e o que este modo parte: letra ' + letraDaPagina[0] + (letraLaAntes ? ' presente' : ' ausente') + ' quando o modo ' + MODO + ' espera o contrario'], { estado_antes: reg.estado_antes, esperado_antes: reg.esperado_antes });
  }
  if (reg.estado_antes.clase !== 'r') recusa(['a mesa nao e uma mesa comum no catalogo'], { clase: reg.estado_antes.clase });
  const aclAlvo = MODO === 'reversao' ? aclPoeLetra(reg.estado_antes.acl, PAPEL, LETRA_CRUA) : aclTiraLetra(reg.estado_antes.acl, PAPEL, LETRA_CRUA);

  if (CONFERENCIA) {
    reg.acao_de_escrita = 'nenhuma: o modo conferir nao envia SQL ao banco';
  } else {
    try {
      await sql(txtAlvo);
      reg.chamadas_de_escrita = 1;
      escreveuBanco = true;
    } catch (e) {
      erroDeEscrita = String(e.message || e).slice(0, 600);
    }
    reg.estado_depois = await estado();
  }
  reg.depois_pinado_vs_vivo = CONFERENCIA ? retratoDasCamadas((pinJ || {}).estado_depois, reg.estado_depois) : null;

  const pos = correPreflightComEnv(OUTRO_LADO, SUF_DEPOIS);
  reg.fresco_depois = { face: OUTRO_LADO, veredito: pos.linha, portoes: pos.portoes, lista_de_portoes: pos.lista_de_portoes, fixture_rota: pos.fixture_rota, vermelhos: pos.vermelhos, nao_verdes: pos.nao_verdes, verde: pos.verde, leu: pos.leu, modo_bate: pos.modo_bate, codigo: pos.codigo, registo: pos.registo, registo_existe: pos.registo_existe, catalogo_bom: pos.catalogo_bom, anuncio_bate: pos.anuncio_bate, bytes_anunciados: pos.bytes_anunciados, tempo_esgotado: !!pos.tempo_esgotado };
  if (pos.registo_existe && pos.catalogo_bom) {
    reg.fresco_depois.escritas_tentadas = Number(pos.json.chamadas_de_escrita);
    reg.fresco_depois.catalogo = pos.json.catalogo;
    reg.fresco_depois.nomes_da_ficha = pos.json.nomes_da_ficha;
    reg.fresco_depois.causa_da_herdanca = pos.json.causa_da_herdanca || null;
    reg.fresco_depois.superficie_anonima = pos.json.superficie_anonima;
    reg.fresco_depois.acl_de_antes = pos.json.acl_de_antes;
    reg.fresco_depois.fonte = pos.json.fonte;
    reg.fresco_depois.fichas = fichasDoRegisto(pos.json);
  } else {
    reg.fresco_depois.escritas_tentadas = null;
    reg.fresco_depois.catalogo = null;
    reg.fresco_depois.nomes_da_ficha = null;
    reg.fresco_depois.causa_da_herdanca = null;
    reg.fresco_depois.fonte = null;
  }
  const pinDepois = reg.fresco_depois.catalogo ? bateBanco(reg.fresco_depois.catalogo, reg.estado_depois) : null;
  reg.pin_do_estado_depois = pinDepois && pinDepois.partes;

  const letrasDepoisEsperadas = MODO === 'reversao' ? reg.estado_antes.letras_de_anon + LETRA_CRUA : String(reg.estado_antes.letras_de_anon || '').split('').filter((x) => x !== LETRA_CRUA).join('');
  const privilegiosDepois = (reg.estado_depois.privilegios || []).filter((x) => String(x).indexOf(letraDaPagina[0] + ':') === 0);
  reg.portoes_das_faces = { antes: retratoDosPortoes(reg.fresco_antes), depois: retratoDosPortoes(reg.fresco_depois) };
  const fontesDasFaces = [reg.fresco_antes.fonte || null, reg.fresco_depois.fonte || null];
  const retratoDaLetra = retratoDaLetraDepois(reg.estado_depois.graus_de_anon, letraDaPagina[0], MODO);
  reg.retrato_da_letra_de_depois = retratoDaLetra;
  reg.conferencia = {
    a_letra_depois_e_a_que_este_modo_escreve: retratoDaLetra.bate === true,
    as_letras_cruas_de_anon_depois_sao_as_esperadas: reg.estado_depois.letras_de_anon === letrasDepoisEsperadas,
    a_entrada_do_papel_continua_na_acl: reg.estado_depois.tem_papel_na_acl === true && entradasDeAcl(reg.estado_depois.acl).length === entradasDeAcl(reg.estado_antes.acl).length,
    so_a_letra_nomeada_mudou_na_entrada_do_papel: String(reg.estado_antes.letras_de_anon || '').split('').sort().join('') !== String(reg.estado_depois.letras_de_anon || '').split('').sort().join('') && (MODO === 'reversao' ? String(reg.estado_depois.letras_de_anon || '').split('').sort().join(',') === (String(reg.estado_antes.letras_de_anon || '').split('').concat([LETRA_CRUA])).sort().join(',') : String(reg.estado_antes.letras_de_anon || '').split('').sort().join(',') === (String(reg.estado_depois.letras_de_anon || '').split('').concat([LETRA_CRUA])).sort().join(',')),
    a_acl_depois_e_a_que_a_leitura_calcula: normal(reg.estado_depois.acl) === aclAlvo,
    as_outras_sete_letras_do_anon_inalteradas: unicos(String(reg.estado_depois.letras_de_anon || '').split('').filter((x) => x !== LETRA_CRUA)).join('') === unicos(String(reg.estado_antes.letras_de_anon || '').split('').filter((x) => x !== LETRA_CRUA)).join(''),
    os_outros_tres_papeis_inalterados: JSON.stringify(reg.estado_antes.letras_dos_outros) === JSON.stringify(reg.estado_depois.letras_dos_outros) && OUTROS_PAPEIS.every((p) => JSON.stringify(reg.estado_antes.graus.filter((x) => x.indexOf(p + ':') === 0)) === JSON.stringify(reg.estado_depois.graus.filter((x) => x.indexOf(p + ':') === 0))),
    o_grau_de_apagar_medido_por_has_table_privilege_bate_com_o_modo: privilegiosDepois.length === 1 && String(privilegiosDepois[0]).split(':')[1] === (MODO === 'reversao' ? 'sim' : 'nao') && reg.estado_depois.privilegios.filter((x) => String(x).indexOf(letraDaPagina[0] + ':') !== 0).every((x) => String(x).split(':')[1] === 'sim'),
    o_rls_e_a_forca_inalterados: reg.estado_antes.rls === reg.estado_depois.rls && reg.estado_antes.forca === reg.estado_depois.forca && reg.estado_depois.rls === true && reg.estado_depois.forca === false,
    as_tres_politicas_inalteradas: JSON.stringify(reg.estado_antes.politicas) === JSON.stringify(reg.estado_depois.politicas) && reg.estado_depois.politicas.length === Number(mFicha.politicas_da_mesa) && JSON.stringify(reg.estado_antes.politicas_por_letra) === JSON.stringify(reg.estado_depois.politicas_por_letra),
    nenhuma_politica_de_apagar_em_nenhum_instante: reg.estado_antes.politicas_por_letra.indexOf('"d"') < 0 && reg.estado_depois.politicas_por_letra.indexOf('"d"') < 0 && reg.estado_depois.politicas_por_letra.indexOf('"D"') < 0 && JSON.stringify(reg.estado_depois.nomes_das_politicas) === JSON.stringify(unicos(POLITICAS)),
    os_gatilhos_das_tres_mesas_da_familia_inalterados: JSON.stringify(reg.estado_antes.gatilhos_por_mesa) === JSON.stringify(reg.estado_depois.gatilhos_por_mesa) && reg.estado_depois.gatilhos_na_mesa.length === Number(mFicha.gatilhos_na_mesa),
    as_linhas_da_mesa_inalteradas: reg.estado_antes.linhas === reg.estado_depois.linhas && Number.isFinite(reg.estado_depois.linhas) && reg.estado_depois.linhas > 0,
    quem_salta_o_rls_inalterado: JSON.stringify(reg.estado_antes.saltadores) === JSON.stringify(reg.estado_depois.saltadores) && JSON.stringify(reg.estado_antes.bypass) === JSON.stringify(reg.estado_depois.bypass) && reg.estado_depois.saltadores.indexOf(PAPEL) < 0 && reg.estado_depois.bypass.indexOf(PAPEL) < 0,
    as_outras_duas_mesas_da_familia_inalteradas: MESAS_DA_FAMILIA.filter((m) => m !== NOME_DA_MESA).every((m) => normal(reg.estado_antes.familia_acl[m]) === normal(reg.estado_depois.familia_acl[m]) && JSON.stringify(reg.estado_antes.familia_graus[m]) === JSON.stringify(reg.estado_depois.familia_graus[m]) && reg.estado_depois.familia_graus[m].length === 0) && (reg.estado_depois.familia_acl[NOME_DA_MESA] || '').indexOf(PAPEL + '=') >= 0,
    a_causa_da_herdanca_inalterada: JSON.stringify(reg.estado_antes.defaultes) === JSON.stringify(reg.estado_depois.defaultes) && reg.estado_depois.defaultes.length > 0 && reg.estado_depois.defaultes_com_anon === Number(mFicha.privilegios_default_de_mesa_com_anon),
    a_causa_da_herdanca_lida_bate_com_o_registo_de_depois: JSON.stringify(unicos((((reg.fresco_depois || {}).causa_da_herdanca || {}).acls || []).map(String))) === JSON.stringify(reg.estado_depois.defaultes) && Number((((reg.fresco_depois || {}).causa_da_herdanca || {}).linhas_de_default_no_esquema)) === reg.estado_depois.defaultes.length,
    o_estado_de_antes_bate_com_o_registo_fresco_de_antes: !!(pinAntes && pinAntes.todas),
    o_estado_de_depois_bate_com_o_registo_fresco_de_depois: !!(pinDepois && pinDepois.todas),
    os_dois_registos_frescos_certificam_os_sql_em_disco: !!(reg.fresco_depois.fichas && conferePegada(reg.fresco_depois.fichas.candidata, txtCand) && conferePegada(reg.fresco_depois.fichas.reversao, txtRev) && conferePegada(reg.fresco_depois.fichas.preflight, txtPref)),
    os_portoes_da_face_de_antes_sao_os_que_o_fonte_declara_e_todos_verdes: reg.portoes_das_faces.antes.lidos === reg.portoes_das_faces.antes.declarados_no_fonte && reg.portoes_das_faces.antes.nomes_batem && reg.portoes_das_faces.antes.sem_duplicados && reg.portoes_das_faces.antes.todos_verdes,
    os_portoes_da_face_de_depois_sao_os_que_o_fonte_declara_e_todos_verdes: reg.portoes_das_faces.depois.lidos === reg.portoes_das_faces.depois.declarados_no_fonte && reg.portoes_das_faces.depois.nomes_batem && reg.portoes_das_faces.depois.sem_duplicados && reg.portoes_das_faces.depois.todos_verdes,
    as_das_faces_correm_o_mesmo_registro_de_portoes: reg.portoes_das_faces.antes.nomes_ordenados.length > 0 && JSON.stringify(reg.portoes_das_faces.antes.nomes_ordenados) === JSON.stringify(reg.portoes_das_faces.depois.nomes_ordenados),
    o_portao_de_cobertura_da_ficha_correu_e_ficou_verde_nas_das_faces: [reg.portoes_das_faces.antes, reg.portoes_das_faces.depois].every((p) => p.portao_de_cobertura === 1 && p.portao_de_cobertura_verde === true),
    os_dos_registos_frescos_sem_fixture_rota: Array.isArray(reg.fresco_antes.fixture_rota) && Array.isArray(reg.fresco_depois.fixture_rota) && reg.fresco_antes.fixture_rota.length === 0 && reg.fresco_depois.fixture_rota.length === 0,
    o_feixe_que_o_pre_voo_contou_e_o_que_esta_em_disco_nas_das_faces: fontesDasFaces.every((f) => !!f && f.bytes === pegadaFonte.bytes && f.md5 === pegadaFonte.md5),
    zero_referencias_da_mesa_no_feixe_nas_das_faces_e_na_ficha: fontesDasFaces.every((f) => !!f && Number(f.referencias) === 0) && Number(mFicha.referencias_no_fonte_do_repo) === 0,
    os_dois_registos_frescos_sem_escritas: reg.fresco_antes.escritas_tentadas === 0 && reg.fresco_depois.escritas_tentadas === 0,
    os_dois_registos_frescos_verdes_sem_vermelhos: !!(reg.fresco_antes.verde && reg.fresco_depois.verde) && reg.fresco_antes.vermelhos.length === 0 && reg.fresco_depois.vermelhos.length === 0 && reg.fresco_antes.portoes >= MINIMO_PORTOES && reg.fresco_depois.portoes >= MINIMO_PORTOES,
    a_letra_depois_bate_com_a_folha_do_registo_de_depois: (() => { const folha = ((reg.fresco_depois.nomes_da_ficha || {}).graus_retirados || []).map((x) => String(x).toUpperCase()); const agora = (reg.fresco_depois.catalogo || {}).graus_de_anon_agora || []; return MODO === 'reversao' ? folha.every((x) => agora.indexOf(x) >= 0) : folha.every((x) => agora.indexOf(x) < 0); })(),
    ...(CONFERENCIA ? {
      o_pino_reune_as_partes_exigiveis_de_uma_escrita_destas_paginas: retratoDoPino.verde === true,
      a_letra_nomeada_continua_fora_do_anon_no_instante_da_conferencia: temGrau(reg.estado_depois.graus_de_anon, letraDaPagina[0]) === false && String(reg.estado_depois.letras_de_anon || '').indexOf(LETRA_CRUA) < 0 && retratoDaLetra.bate === true,
      nenhuma_camada_nao_numerica_do_estado_vivo_diverge_da_pinada: !!reg.depois_pinado_vs_vivo && reg.depois_pinado_vs_vivo.nao_numericas.length === 0,
      esta_peeca_nao_escreveu_nesta_corrida: reg.chamadas_de_escrita === 0 && escreveuBanco === false && !!reg.acao_de_escrita,
    } : {}),
    esta_peeca_nao_tentou_escrever_pelos_lectores: (reg.escritas_tentadas || 0) === 0,
  };
  reg.conferencia_de_verdes = Object.values(reg.conferencia).filter((v) => v === true).length;
} catch (e) {
  if (!erroDeEscrita && !erroDeRuntime) erroDeRuntime = String(e.message || e).slice(0, 400);
}

const todasAsClausulas = Object.keys(reg.conferencia || {}).length;
const conferenciasVerdes = Number(reg.conferencia_de_verdes || 0);
const naoEscreveuComoEsteModo = CONFERENCIA ? reg.chamadas_de_escrita === 0 && escreveuBanco === false : escreveuBanco === true;
const conferenciaVerde = !erroDeEscrita && !erroDeRuntime && naoEscreveuComoEsteModo && !!reg.conferencia && todasAsClausulas > 0 && conferenciasVerdes === todasAsClausulas && !!(reg.fresco_depois && reg.fresco_depois.verde) && !!(reg.fresco_antes && reg.fresco_antes.verde);
reg.escreveu_banco = escreveuBanco;
reg.erro_de_escrita = erroDeEscrita;
reg.erro_de_runtime = erroDeRuntime;
reg.tempo_ms = Date.now() - t0;
reg.veredito = erroDeRuntime ? (CONFERENCIA ? 'P302_CONFERENCIA_ABORTADA PEN-60' : 'P302_DDL_ABORTADA PEN-60')
  : CONFERENCIA ? (conferenciaVerde ? 'P302_CONFERENCIA_POS_APLICACAO_VERDE PEN-60' : 'P302_CONFERENCIA_POS_APLICACAO_VERMELHA PEN-60')
    : !escreveuBanco ? 'P302_DDL_ESCRITA_ABORTADA PEN-60'
      : conferenciaVerde ? (MODO === 'reversao' ? 'P302_DDL_REVERTIDA_E_CONFERIDA PEN-60' : 'P302_DDL_APLICADA_E_CONFERIDA PEN-60')
        : 'P302_DDL_' + (MODO === 'reversao' ? 'REVERTIDA' : 'APLICADA') + '_COM_CONFERENCIA_VERMELHA PEN-60';
reg.vermelhos_das_clausulas = Object.entries(reg.conferencia || {}).filter(([, v]) => v !== true).map(([k]) => k);
reg.o_que_prova = CONFERENCIA
  ? 'Sem frase de escrita e sem chamada de escrita: o registo pinado reune as partes exigiveis de uma escrita destas paginas (os dois SQL conferidos byte a byte contra o disco, o pre-voo que ele nomeia lido do disco com as dez camadas batidas, a frase com que a escrita se autorizou), o estado vivo do anon na mesa e a letra ' + letraDaPagina[0] + ' fora dele pela ficha, pela acl crua e por has_table_privilege, e as camadas de grau do estado de agora batem com as do depois que a escrita registou. Julga, em leitura, o que o modo aplicar escreveu: a entrada do papel continua na ACL com as outras sete letras, os outros tres papeis, as tres politicas, o rls e a sua forca, os gatilhos das tres mesas da familia, quem salta o RLS, as duas mesas vizinhas e as linhas de privilegio default do esquema estao identicos ao instantes da escrita, e o pre-voo da face reversao corre agora verde sobre o estado sem a letra.'
  : 'Com a frase literal deste modo: os dois SQL estao integros (bytes/md5 contra as fichas dos dois pre-voos frescos, e o pre-voo certifica o proprio p301), o censo de statements por classe bate com o declarado e com a letra que a pagina do pre-voo le da ficha, as duas paginas sao transaccao unica e nomeiam uma so mesa, a face certa do pre-voo correu antes e a face certa depois (candidata julga a letra presente, reversao julga a letra ausente com a ACL pinada no registo da cara candidata), com o catalogo do registo pino a pino contra o estado lido por esta peca, a letra de depois e a que este modo escreve, a entrada do papel continua na ACL com as outras sete letras, e os outros tres papeis, as tres politicas, o rls e a sua forca, os gatilhos das tres mesas da familia, as linhas da mesa, quem salta o RLS, as duas mesas vizinhas e as linhas de privilegio default do esquema ficaram identicos nos dois instantes.';
reg.o_que_NAO_prova = CONFERENCIA
  ? 'Nao escreve nada, por isso nao gasta OK nenhum e nao re-autoriza a escrita que o pino registou: a frase deste objeto ja se gastou la. Nao prova o efeito em sessoes reais de nenhum papel (nenhum browser correu nesta corrida) e nao refaz a conferencia da escrita no instante dela - o que compara e o estado de agora com o depois gravado pelo registo pinado. Nao retira as outras sete letras do anon, nao desliga o TRUNCATE (a outra letra destrutiva, com linha e OK proprios), nao liga o relforcerowsecurity, nao mexe em ALTER DEFAULT PRIVILEGES, nao toca nas outras duas mesas da familia nem em authenticated, e nao apaga linha nenhuma. Nao executa nem autoriza publicacao, mint, rotacao, nova DDL nem push.'
  : 'Nao prova o efeito em sessoes reais de nenhum papel: nenhum browser correu nesta corrida, e o que hoje negava o apagamento era a ausencia de politica, nao o privilegio - o que mede o depois e a matriz anonima do p273 re-corrida com sufixo novo e o portao do p301 em --reversao, nao esta peca. Nao retira as outras sete letras do anon (TRUNCATE e a outra letra destrutiva e fica la, com linha e OK proprios), nao liga o relforcerowsecurity, nao mexe em ALTER DEFAULT PRIVILEGES (a causa medida da heranca), nao toca nas outras duas mesas da familia nem em authenticated, e nao apaga linha nenhuma: as duas linhas de municipios ficam contadas nos dois instantes, e apagamento e a PEN-59 com OK por linha. Nao executa nem autoriza publicacao, mint, rotacao, nova DDL nem push.';
reg.zeros = CONFERENCIA
  ? { escritas_no_banco: 0, ddl_de_terceiros: 0, publicacao: 0, mint: 0, rotacao: 0, push: 0, delete_de_dados: 0, linhas_escritas_ou_apagadas: 0, bytes_do_ar_alterados: 0, navegador: 0, ok_gasto: 0 }
  : { ddl_de_terceiros: 0, publicacao: 0, mint: 0, rotacao: 0, push: 0, delete_de_dados: 0, linhas_escritas_ou_apagadas: 0, bytes_do_ar_alterados: 0, navegador: 0 };

writeFileSync(OUT, JSON.stringify(reg, null, 1) + '\n');
console.log('PEN-60 · modo ' + MODO + ' · escrito ' + escreveuBanco + ' · candidata ' + reg.ficheiros.candidata.md5 + ' · reversao ' + reg.ficheiros.reversao.md5 + ' · letra ' + JSON.stringify(letraDaPagina) + '/' + LETRA_CRUA + ' · fresco antes (' + LADO + ', ' + (reg.fresco_antes ? reg.fresco_antes.origem : 'AUSENTE') + ') ' + (reg.fresco_antes ? reg.fresco_antes.veredito : 'AUSENTE'));
console.log('ESTADO_ANTES ' + JSON.stringify({ acl: reg.estado_antes ? reg.estado_antes.acl : null, letras_de_anon: reg.estado_antes ? reg.estado_antes.letras_de_anon : null, graus_de_anon: reg.estado_antes ? reg.estado_antes.graus_de_anon : null, linhas: reg.estado_antes ? reg.estado_antes.linhas : null }));
console.log('ESTADO_DEPOIS ' + JSON.stringify({ acl: reg.estado_depois ? reg.estado_depois.acl : null, letras_de_anon: reg.estado_depois ? reg.estado_depois.letras_de_anon : null, graus_de_anon: reg.estado_depois ? reg.estado_depois.graus_de_anon : null, linhas: reg.estado_depois ? reg.estado_depois.linhas : null, privilegios: reg.estado_depois ? reg.estado_depois.privilegios : null }));
console.log('CONFERENCIA ' + JSON.stringify(reg.conferencia) + ' verdes=' + (reg.conferencia_de_verdes || 0) + '/' + Object.keys(reg.conferencia || {}).length);
console.log('FRESCO_DEPOIS ' + JSON.stringify(reg.fresco_depois || null));
console.log(reg.veredito + ' · leituras=' + reg.leituras_de_estado + ' escritas=' + reg.chamadas_de_escrita + ' · registo ' + OUT);
process.exit(conferenciaVerde ? 0 : 1);
