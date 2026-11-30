// P235 — censo da marca por TOKEN, para reconciliar uma contagem de substring com as classes medidas.
// Porque existe: a varredura do `grep -o` conta a substring em qualquer sitio, por isso o numero de
// ocorrencias nao diz quantos nomes ha. A unidade honesta e o token delimitado onde a agulha cai: cada
// ocorrencia pertence a um token e o registo carrega os nomes de cada familia, porque contagem sem nome
// e o defeito do agregado que mistura "nao ha trabalho" com "nao sei quais sao".
// A regua que discrimina sao DUAS engines de contagem independentes (laco de regex vs split) sobre o mesmo
// texto: a soma das familias NAO e gate, porque cada ocorrencia incrementa um token por construcao, logo
// nunca pode dar vermelho -- e um portao sem positivo e um ramo morto (licao do portao 7 do p170).
// O que nao prova: que os nomes pertencem a uma superficie servida (isso e o p217), nem que uma familia
// classificada esta certa em contexto (a fronteira e sintatica, o idioma nao e julgado aqui).
// A agulha compoe-se em runtime (String.fromCharCode), porque um literal no fonte torna o instrumento
// portador daquilo que varre; as rotas de falha tem fixture que dispara.
// Uso: node scripts/p235-censo-da-marca-por-token.mjs --saida <registro.json> <caminho> [<caminho>...] | --selfteste
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const AGULHA = String.fromCharCode(98, 102, 114);
const DEL = /[A-Za-z0-9_.:/?#&%+=-]/;
const SELFTESTE = process.argv.includes('--selfteste');

function por_split(txt) {
  return txt.toLowerCase().split(AGULHA).length - 1;
}

function enginas_batem(a, b) {
  return a === b;
}

function censo(txt) {
  const tokens = new Map();
  let total = 0;
  const por_caso = { minuscula: 0, maiuscula: 0, misto: 0 };
  const re = new RegExp(AGULHA, 'gi');
  let m;
  while ((m = re.exec(txt)) !== null) {
    total += 1;
    const achado = txt.slice(m.index, m.index + AGULHA.length);
    if (achado === AGULHA) por_caso.minuscula += 1;
    else if (achado === AGULHA.toUpperCase()) por_caso.maiuscula += 1;
    else por_caso.misto += 1;
    let a = m.index;
    let b = m.index + AGULHA.length;
    while (a > 0 && DEL.test(txt[a - 1])) a -= 1;
    while (b < txt.length && DEL.test(txt[b])) b += 1;
    const tok = txt.slice(a, b);
    tokens.set(tok, (tokens.get(tok) || 0) + 1);
  }
  return { total, tokens, split: por_split(txt), por_caso };
}

const FAMILIAS = [
  ['host_de_dominio', (t) => /workers\.dev|turmarobota/i.test(t) || /^https?:\/\//i.test(t)],
  ['slug_do_projecto', (t) => t.toLowerCase().includes(AGULHA + '-conecta')],
  ['nome_de_catalogo', (t) => new RegExp('(^|[^A-Za-z0-9])' + AGULHA + '_', 'i').test(t)],
  ['identificador_js', (t) => new RegExp('(^|[^A-Za-z0-9])' + AGULHA.toUpperCase()).test(t)],
  ['classe_css', (t) => new RegExp('(^|[^A-Za-z0-9])' + AGULHA + '-', 'i').test(t)],
  ['identificador_camel', (t) => new RegExp('[a-z]' + String.fromCharCode(66, 102, 114)).test(t)],
  ['outro', () => true],
];

function familia(tok) {
  for (const [nome, pred] of FAMILIAS) if (pred(tok)) return nome;
  return 'SEM_FAMILIA';
}

if (SELFTESTE) {
  const r = censo('x = "uniesco-' + AGULHA + '-modulo" + https://' + AGULHA + '-conecta.example.dev + ' + AGULHA + '_rpc');
  const soma = [...r.tokens.values()].reduce((s, n) => s + n, 0);
  const g = censo(AGULHA + '-' + AGULHA);
  const do_lado_do_token =
    r.total === 3 && r.tokens.size === 3 && soma === r.total &&
    g.total === 2 && g.tokens.size === 1 && g.tokens.get(AGULHA + '-' + AGULHA) === 2;
  const casos = [
    ['https://' + AGULHA + '-conecta.example.dev', 'host_de_dominio'],
    ['uniesco.' + AGULHA + '.workers.dev', 'host_de_dominio'],
    ['cache-' + AGULHA + '-conecta-v146', 'slug_do_projecto'],
    [AGULHA + '_municipal_audit', 'nome_de_catalogo'],
    ['window.' + AGULHA.toUpperCase() + 'MonitorQr', 'identificador_js'],
    ['uniesco-' + AGULHA + '-modulo', 'classe_css'],
    ['send' + String.fromCharCode(66, 102, 114) + 'Message', 'identificador_camel'],
    ['z' + AGULHA + 'q', 'outro'],
  ];
  const falhas = casos.filter(([t, esb]) => familia(t) !== esb);
  const sem_ramo = FAMILIAS.map(([n]) => n).filter((n) => !casos.some(([, e]) => e === n) && n !== 'SEM_FAMILIA');
  const engines = r.split === r.total && g.split === g.total;
  const controlo_negativo = !enginas_batem(r.total, r.total + 1);
  const colisao_ordem = familia('uniesco-' + AGULHA + '-modulo') === 'classe_css';
  const c = censo(AGULHA + ' ' + AGULHA.toUpperCase() + ' s' + String.fromCharCode(66, 102, 114));
  const casos_ok = c.por_caso.minuscula === 1 && c.por_caso.maiuscula === 1 && c.por_caso.misto === 1 && c.total === 3;
  console.log('SELFTESTE_familias_falham=' + falhas.length + ' familias_sem_fixture=' + JSON.stringify(sem_ramo));
  console.log('SELFTESTE_engines=' + engines + ' controlo_negativo=' + controlo_negativo + ' colisao_de_ordem=' + colisao_ordem + ' casos=' + casos_ok);
  for (const [t, esb] of falhas) console.log('FALHA caso=' + JSON.stringify(t) + ' esperado=' + esb + ' obtido=' + familia(t));
  const ok = falhas.length === 0 && sem_ramo.length === 0 && do_lado_do_token && engines && controlo_negativo && colisao_ordem && casos_ok;
  console.log(ok ? 'P235_SELFTESTE_OK' : 'P235_SELFTESTE_VERMELHO');
  process.exit(ok ? 0 : 1);
}

// Um alvo por registo colidiria no comparador de corridas, que emparelha pelo NUMERO da peca: duas folhas
// da mesma peca na mesma ronda sao lidas como a mesma folha, e a divergencia de alvo parece divergencia de
// corrida. Por isso a peca aceita N caminhos e escreve UM registo com a lista de alvos e a diferenca por nomes.
const saida = String(process.argv[2] === '--saida' ? process.argv[3] || '' : '').trim();
const alvos = process.argv.slice(saida ? 4 : 2).filter((s) => s.indexOf('-') !== 0);
if (!alvos.length) throw new Error('ABORTA: nenhum caminho para varrer -- um nome lembrado nao e medido');
if (!saida) throw new Error('ABORTA: --saida <registro.json> e obrigatorio, porque a folha unica e o contrato do p170');
if (existsSync(saida)) throw new Error('ABORTA: o registro existe, nao se sobrescreve -- ' + saida);

const folhas = [];
for (const alvo of alvos) {
  if (!existsSync(alvo)) throw new Error('ABORTA: o alvo nao resolve em disco -- ' + alvo);
  const txt = readFileSync(alvo, 'utf8');
  const r = censo(txt);
  const lista = [...r.tokens.entries()].sort((x, y) => y[1] - x[1]);
  const soma = lista.reduce((s, [, n]) => s + n, 0);
  const por_familia = {};
  const membros = {};
  for (const [t, n] of lista) {
    const f = familia(t);
    por_familia[f] = (por_familia[f] || 0) + n;
    (membros[f] = membros[f] || []).push([t, n]);
  }
  folhas.push({
    alvo,
    alvo_bytes: Buffer.byteLength(txt, 'utf8'),
    alvo_md5: createHash('md5').update(txt, 'utf8').digest('hex'),
    ocorrencias: r.total,
    por_caso: r.por_caso,
    ocorrencias_por_split: r.split,
    enginas_batem: enginas_batem(r.total, r.split),
    tokens_distintos: r.tokens.size,
    soma_dos_tokens: soma,
    por_familia,
    membros_por_familia: membros,
    tokens: Object.fromEntries(lista),
  });
  console.log('ALVO ' + alvo + ' ocorrencias=' + r.total + ' caso=' + r.por_caso.minuscula + '/' + r.por_caso.maiuscula + '/' + r.por_caso.misto + ' por_split=' + r.split + ' enginas=' + enginas_batem(r.total, r.split) + ' tokens_distintos=' + r.tokens.size + ' md5=' + folhas[folhas.length - 1].alvo_md5.slice(0, 8));
  for (const [f, n] of Object.entries(por_familia).sort((x, y) => y[1] - x[1])) console.log('  FAM ' + f + ' = ' + n + ' nomes=' + membros[f].length);
}

let diferenca = null;
if (folhas.length === 2) {
  const A = folhas[0].tokens;
  const B = folhas[1].tokens;
  const so_no_A = Object.keys(A).filter((t) => !(t in B));
  const so_no_B = Object.keys(B).filter((t) => !(t in A));
  const comuns = Object.keys(A).filter((t) => t in B);
  diferenca = {
    entre: [folhas[0].alvo, folhas[1].alvo],
    identico: folhas[0].alvo_md5 === folhas[1].alvo_md5,
    tokens_so_no_primeiro: so_no_A,
    tokens_so_no_segundo: so_no_B,
    tokens_comuns: comuns.length,
    ocorrencias_so_no_primeiro: so_no_A.reduce((s, t) => s + A[t], 0),
    ocorrencias_so_no_segundo: so_no_B.reduce((s, t) => s + B[t], 0),
    ocorrencias_comuns_no_primeiro: comuns.reduce((s, t) => s + A[t], 0),
  };
  console.log('DIFERENCA identico=' + diferenca.identico + ' comuns=' + diferenca.tokens_comuns + ' so_no_primeiro=' + diferenca.tokens_so_no_primeiro.length + ' so_no_segundo=' + diferenca.tokens_so_no_segundo.length + ' ocorrencias_so_no_primeiro=' + diferenca.ocorrencias_so_no_primeiro + ' ocorrencias_comuns_no_primeiro=' + diferenca.ocorrencias_comuns_no_primeiro);
}

const emissor = readFileSync(fileURLToPath(import.meta.url), 'utf8');
const todas_as_enginas = folhas.every((f) => f.enginas_batem);
const reg = {
  programa: 'scripts/p235-censo-da-marca-por-token.mjs',
  em: new Date().toISOString(),
  emissor_bytes: Buffer.byteLength(emissor, 'utf8'),
  emissor_md5: createHash('md5').update(emissor, 'utf8').digest('hex'),
  folhas: folhas.length,
  enginas_batem: todas_as_enginas,
  alvos: folhas,
  diferenca,
};
writeFileSync(saida, JSON.stringify(reg, null, 2) + '\n', 'utf8');
console.log('P235_ALVOS=' + folhas.length + ' registro=' + saida);
console.log(todas_as_enginas ? 'P235_CENSO_OK' : 'P235_CENSO_VERMELHO');
process.exit(todas_as_enginas ? 0 : 1);
