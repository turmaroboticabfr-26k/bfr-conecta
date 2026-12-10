// Conferencia de DUAS corridas dos mesmos registos de portao: o que diverge e carimbo de corrida, espelho da outra
// ronda, tempo da corrida, ou grandeza medida? So a quarta classe precisa de declaracao, e a declaracao e vigiada
// nos dois sentidos. A causa (portao 7) tem duas faces medidas: se alguma folha numerica de grandeza medida divergiu,
// a causa tem de ser declarada e bater por contagem; se nenhuma divergiu, exigir causa nao tem positivo e o portao
// julga o zero medido.
// O tempo da corrida (portao 8) e a classe que faltava: 333 dos registos versionados de `evidence/` trazem um campo
// de duracao da propria corrida, e as quatro familias que o comparador ja confrontara (p125, p133, p204, p206) nao
// traziam nenhum, pelo que a classe nunca foi exercida ate ao p217. Os nomes dela, como os dos selos, leem-se da
// fonte do produtor; a ausencia de chaves de duracao e uma face legitima e imprimida com a lista, nunca proibida.
// A atribuicao (portao 9) e o eixo que faltava: uma grandeza que diverge entre duas rondas so pode ser atribuida a
// regua ou ao mundo se a pegada do emissor estiver declarada nos dois registos do par, e o par que nao a declara e
// nomeado no vermelho. O delta do p211 entre sm109z e sm109za (3->2) nao se podia atribuir sem reler os dois
// ficheiros a mao, que e o que este portao passou a medir. A identidade do EMISSOR le-se em `programa` ou `peca`,
// ou deriva-se do id lido do nome do registo; o caminho tem de resolver em disco, e a pegada de hoje imprime-se ao
// lado da declarada porque editar a pieza depois duma ronda e legitimo e nao aborta a comparacao.
// Uso: node scripts/p170-conferencia-de-duas-corridas.mjs <sufixoA> <sufixoB> [--tolerada p125/contagens.no_indice] [--causa p125/contagens.no_indice] [--captura <caminho>]
//      node scripts/p170-conferencia-de-duas-corridas.mjs --fixtures
// Os nomes dos campos de carimbo sao lidos da fonte do produtor; a pieza aborta se nao os ler.
import { readFileSync, writeFileSync, existsSync, readdirSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const NL = String.fromCharCode(10);
const TAB = String.fromCharCode(9);
const DIGITOS = '0123456789';
const LETRAS = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ_';
const MARCA_DE_SELO = 'new Date().toISOString()';

function argvPara() {
  const out = { toleradas: [], causa: null, raiz: null, sufixoA: null, sufixoB: null, captura: null, familias: [], fixtures: false };
  const a = process.argv.slice(2);
  for (let i = 0; i < a.length; i++) {
    const t = a[i];
    if (t === '--fixtures') out.fixtures = true;
    else if (t === '--tolerada') out.toleradas.push(a[++i]);
    else if (t === '--causa') out.causa = a[++i];
    else if (t === '--raiz') out.raiz = a[++i];
    else if (t === '--familia') out.familias.push(a[++i]);
    else if (t === '--captura') out.captura = a[++i];
    else if (t.indexOf('-') !== 0 && !out.sufixoA) out.sufixoA = t;
    else if (t.indexOf('-') !== 0 && !out.sufixoB) out.sufixoB = t;
    else throw new Error('ABORTA: argumento nao entendido -- ' + t);
  }
  return out;
}

function eDigitos(s) {
  return s.length > 0 && [...s].every((c) => DIGITOS.includes(c));
}

// p125-portadores-fora-do-indice-21-11-sm56d.json -> { id: '125', sufixo: 'sm56d' }
// A outra forma, `pacote-municipal-pecas-20-11-sm99z9jlb.json`, nao tem id numerico: so entra numa ronda quando o
// primeiro segmento e declarado com --familia. Medido a 29/11 no corpus: 1 087 de 2 214 nomes JSON sao da forma
// numerica e 1 127 ficaram de fora, em 107 primeiros segmentos distintos — alargar a gramatica a todos daria a
// cada ronda centenas de ficheiros sem par na outra, pelo que o alargamento e por familia nomeada, nunca por classe.
function interpretarNome(n, familias) {
  const fam = familias instanceof Set ? familias : new Set(familias || []);
  if (!n.endsWith('.json')) return null;
  const semExtensao = n.slice(0, n.length - 5);
  const partes = semExtensao.split('-');
  const primeiro = partes[0];
  const ehNumero = primeiro.length >= 2 && primeiro[0] === 'p' && eDigitos(primeiro.slice(1));
  if (!ehNumero && !fam.has(primeiro)) return null;
  const sufixo = partes[partes.length - 1];
  if (sufixosImpossiveis(sufixo)) return null;
  if (!ehNumero && sufixo === primeiro) return null;
  return { id: ehNumero ? primeiro.slice(1) : primeiro, sufixo: sufixo, nome: n };
}
// A ordem dos pares e parte da prova: o registo escrito e comparado byte a byte entre corridas, e uma ordem que nao
// se reproduz faria duas corridas da mesma ronda parecerem divergentes. Um id de familia nao e numero (Number() daria
// NaN), por isso a forma reconhece-se pelo prefixo `p` mais digitos e cada forma tem a sua regra.
function ehIdDeParNumerico(id) {
  const s = String(id);
  return s.length > 1 && s[0] === 'p' && eDigitos(s.slice(1));
}
function compararIdsDePar(a, b) {
  const na = ehIdDeParNumerico(a);
  const nb = ehIdDeParNumerico(b);
  if (na !== nb) return na ? -1 : 1;
  if (na) return Number(String(a).slice(1)) - Number(String(b).slice(1));
  return String(a).localeCompare(String(b));
}
function sufixosImpossiveis(s) {
  if (s.length === 0) return true;
  const primeiro = s[0];
  const ehLetra = LETRAS.indexOf(primeiro.toLowerCase()) >= 0 && primeiro === primeiro.toLowerCase();
  return !ehLetra;
}

function folhasDe(obj, prefixo, mapa) {
  if (obj !== null && typeof obj === 'object') {
    if (Array.isArray(obj)) {
      obj.forEach((v, i) => folhasDe(v, prefixo + '[' + i + ']', mapa));
      return mapa;
    }
    for (const k of Object.keys(obj)) folhasDe(obj[k], prefixo === '' ? k : prefixo + '.' + k, mapa);
    return mapa;
  }
  mapa.set(prefixo, obj);
  return mapa;
}

function chaveDaFolha(folha) {
  let k = folha;
  const colchete = k.indexOf('[');
  if (colchete >= 0) k = k.slice(0, colchete);
  const ponto = k.lastIndexOf('.');
  return ponto >= 0 ? k.slice(ponto + 1) : k;
}

function ehSeloIso(s) {
  if (typeof s !== 'string') return false;
  return s.length === 24 && s[10] === 'T' && s[23] === 'Z' && s[4] === '-' && s[7] === '-' && !Number.isNaN(Date.parse(s));
}

function ehCharDeIdentificador(c) {
  return LETRAS.indexOf(c) >= 0 || DIGITOS.indexOf(c) >= 0;
}

// A chave que governa cada ocorrencia do selo: a mais proxima que aparece antes dela na mesma linha.
// O conjunto de operadores e um argumento porque as duas gramaticas do produtor diferem: o selo vive dum `:`,
// a duracao pode viver dum `=` (`registo.ms = Date.now() - inicio`) como dum `:` (`duracao_ms: Date.now() - t0`).
function chaveAntesDoSelo(antes, operadores) {
  const ops = operadores || ':';
  let j = antes.length;
  while (j > 0 && (antes[j - 1] === ' ' || antes[j - 1] === TAB)) j -= 1;
  if (j === 0 || ops.indexOf(antes[j - 1]) < 0) return null;
  let ini = j - 1;
  // A chave pode estar separada do operador por espaco (`registo.ms = Date.now() - inicio`), e o operador das duas
  // gramaticas e diferente: o selo vive dum `:`, a duracao tambem dum `=`. Sem este passo a forma com espaco nao
  // tinha chave nenhuma e o portao 3 diria que o produtor nao declara nada.
  while (ini > 0 && (antes[ini - 1] === ' ' || antes[ini - 1] === TAB)) ini -= 1;
  const fim = ini;
  while (ini > 0 && ehCharDeIdentificador(antes[ini - 1])) ini -= 1;
  if (ini === fim) return null;
  const nome = antes.slice(ini, fim);
  return LETRAS.indexOf(nome[0]) >= 0 ? nome : null;
}

// Nomes de campo de carimbo lidos da fonte do produtor, sem dactilografar nada.
function carimbosDoFonte(texto) {
  const nomes = new Set();
  for (const linha of texto.split(NL)) {
    let pos = 0;
    while (true) {
      const i = linha.indexOf(MARCA_DE_SELO, pos);
      if (i < 0) break;
      const nome = chaveAntesDoSelo(linha.slice(0, i));
      if (nome) nomes.add(nome);
      pos = i + MARCA_DE_SELO.length;
    }
  }
  return nomes;
}

// Nomes de campo de duracao da propria corrida, lidos da fonte do produtor: a chave mais proxima antes duma
// diferanca de relogio (o instante actual menos um instante anterior), com o operador `:` ou `=`. Medido no corpus
// de `scripts/` antes de alargar a regua: 14 chaves distintas em 734 ficheiros, `duracao_ms` 95 e `ms` 22.
// Nada e lembrado nem dactilografado aqui.
function duracoesDoFonte(texto) {
  const nomes = new Set();
  for (const linha of texto.split(NL)) {
    const re = /Date\.now\(\)\s*-\s*[A-Za-z_$][A-Za-z0-9_$]*/g;
    let m;
    while ((m = re.exec(linha)) !== null) {
      const nome = chaveAntesDoSelo(linha.slice(0, m.index), ':=');
      if (nome) nomes.add(nome);
    }
  }
  return nomes;
}

function classifica(folha, va, vb, carimbos, selosDasRondas, sufixoA, sufixoB, duracoes, folhasDePegada) {
  const chave = chaveDaFolha(folha);
  const doisSaoSelos = ehSeloIso(va) && ehSeloIso(vb);
  if (folha === chave && carimbos.has(chave) && doisSaoSelos) return 'carimbo_de_corrida';
  if (folha === chave && duracoes && duracoes.has(chave)) return 'tempo_da_corrida';
  // A pegada do emissor e metadata da regua, nao medida do mundo varrido: pedir-lhe declaracao (portao 5) ou causa
  // (portao 7) seria obrigar a prosa a justificar uma edicao de fuente, que e exactamente o que o portao 9 atribui.
  if (folhasDePegada && folhasDePegada.has(folha)) return 'pegada_do_emissor';
  // Medido no par do p175: as folhas `sufixo` e `portoes[12].obtido.sufixo_da_peca` davam `grandeza_medida` porque o
  // produtor grava a etiqueta SEM o hifen (SUF.replace('-','')), e a regia antiga so via a etiqueta dentro dum nome de
  // ficheiro. Uma string igual ao sufixo da propria ronda nao e medida do mundo varrido -- e o nome da corrida.
  const espelho = (s) => typeof s === 'string' && (
    s.indexOf('-' + sufixoA) >= 0 || s.indexOf('-' + sufixoB) >= 0 || s === sufixoA || s === sufixoB || selosDasRondas.has(s));
  if (espelho(va) && espelho(vb)) return 'espelho_da_ronda';
  return 'grandeza_medida';
}

// Predicado puro da causa: o crescimento do denominador do indice igual ao numero de registos da ronda A ja no indice.
function causaDoDelta(delta, caminhosDoIndice, sufixoA) {
  const daA = caminhosDoIndice.filter((c) => c.indexOf('-' + sufixoA) >= 0).sort();
  return { delta: delta, registos_a_no_indice: daA.length, lista: daA, bate: delta === daA.length };
}

// O corpo vermelho e o que fica em disco quando a ronda chumba, pelo que tem de carregar o achado: a causa medida
// (null quando nada foi declarado, para a chave existir sempre) e a pegada da pieza que produziu o registo.
// A cara da atribuicao, uma vez escrita: e a mesma funcao que o stdout usa, pelo que o registo e a saida nao podem
// divergir por retipagem minha. Os md5 vao truncados a oito -- o que identifica e o par (bytes, md5_8), e o registo
// completo do lado verde ja leva a pegada inteira.
function pegadasResumidas(mapa) {
  if (!mapa) return 'sem_pegada';
  return Object.keys(mapa).sort().map((k) => k + '=' + mapa[k].bytes + ':' + String(mapa[k].md5).slice(0, 8)
    + '@' + (mapa[k].caminho_lido || 'sem_caminho') + ':bate_com_o_disco=' + (typeof mapa[k].bate_com_o_disco === 'boolean' ? mapa[k].bate_com_o_disco
      : (mapa[k].bate_com_o_disco == null ? 'n_dado' : mapa[k].bate_com_o_disco))).join(' ');
}
function emissorResumido(lado) {
  if (!lado) return 'sem_emissor';
  return lado.chave + ' ' + lado.caminho + ' no_disco=' + lado.no_disco.bytes + ':' + String(lado.no_disco.md5).slice(0, 8);
}
function atribuicaoDoPar(p) {
  const pl = p.produtor_lido || {};
  return { id: p.id, emissor_a: emissorResumido(pl.a), emissor_b: emissorResumido(pl.b),
    mesmo_caminho: pl.mesmo_caminho === undefined ? 'n_dado' : pl.mesmo_caminho,
    pegadas_a: pegadasResumidas(p.pegadas ? p.pegadas.a : null), pegadas_b: pegadasResumidas(p.pegadas ? p.pegadas.b : null) };
}
// O corpo do vermelho era so os portoes vermelhos, e por isso a ronda sm109z/sm109za -- cujo achado era justamente
// o VERDE do nono portao, a atribuicao do delta do p211 a reescricao da pieza e nao ao mundo -- ficou gravada sem o
// achado: a atribuicao existia apenas na redireccao de shell, que nao e artefacto comitado. Passa a levar os verdes
// nomeados com o valor e a atribuicao de cada par, medida pelos mesmos campos que o stdout imprime.
function corpoVermelho(corpo, em) {
  const vermelhos = corpo.portoes.filter((p) => !p.verde);
  const verdes = corpo.portoes.filter((p) => p.verde).map((p) => { return { portao: p.portao, verde: true, valor: p.valor }; });
  return { modo: corpo.modo, em: em, veredicto: corpo.veredicto, emissor_bytes: corpo.emissor_bytes, emissor_md5: corpo.emissor_md5,
    causa: corpo.causa === undefined ? null : corpo.causa, portoes: vermelhos, portoes_verdes: verdes,
    atribuicao_dos_pares: (corpo.pares || []).map(atribuicaoDoPar) };
}

// Quem EMITIU um registo declara-se, nos registos versionados deste repo, por duas grafias medidas nesta volta:
// `programa` com um caminho (p125) e `peca` com um caminho (p211). Nem `produtor` nem `emissor` sao o emissor, e
// confundi-los foi o que abortou a primeira corrida com «o produtor nao declara nenhum campo de carimbo»: o
// `produtor` do p196 aponta para o p169, cujas regras o p196 le sem que ele o tenha escrito, e o `emissor` do p125
// aponta para scripts/portao-indice.mjs. Os carimbos vivem na pieza que escreve o registo, nao na que lhe define a
// regua. Onde nenhuma das duas grafias aparece -- o caso do p196, que so declara a propria pegada -- o caminho
// deriva-se do id numerico ja lido do NOME do registo e exige correspondencia unica em scripts/: zero ou dois
// candidatos abortam com a lista impressa, porque escolher um prefixo por conveniencia e o nome lembrado.
const CHAVES_DE_IDENTIDADE = ['programa', 'peca'];
function leIdentidadeDoRegisto(reg, nome, id, caminhoPeloNome) {
  const presentes = CHAVES_DE_IDENTIDADE.filter((c) => typeof reg[c] === 'string' && reg[c].length > 0);
  if (presentes.length > 0) return { chave_lida: presentes[0], caminho: reg[presentes[0]], pegada: null, grafias_presentes: presentes };
  if (typeof caminhoPeloNome === 'function') return { chave_lida: 'nome_do_registo', caminho: caminhoPeloNome(id, nome), pegada: null, grafias_presentes: [] };
  throw new Error('ABORTA: ' + nome + ' -- nenhuma das grafias ' + CHAVES_DE_IDENTIDADE.join('/') + ' aparece e nao foi dada deriva pelo nome; chaves lidas do registo: ' + Object.keys(reg).join(','));
}
function caminhoDaPecePeloNome(raiz, id, nome) {
  if (!eDigitos(String(id))) throw new Error('ABORTA: ' + nome + ' -- o id lido do nome nao e numerico (familia) e o registo nao declara ' + CHAVES_DE_IDENTIDADE.join('/') + ', pelo que nao ha de onde derivar la pieza');
  const pasta = raiz + '/scripts';
  const prefixo = 'p' + id + '-';
  const fich = readdirSync(pasta).filter((f) => f.indexOf(prefixo) === 0 && (f.slice(-4) === '.mjs' || f.slice(-4) === '.cjs')).sort();
  if (fich.length !== 1) throw new Error('ABORTA: o id ' + id + ' de ' + nome + ' nao resolve numa unica pieza em scripts/ -- candidatos lidos: ' + (fich.length === 0 ? 'nenhum' : fich.join('+')));
  return pasta + '/' + fich[0];
}
// As duas formas com que um registo carrega uma pegada, medidas nos registos desta ronda: um par de chaves
// `<x>_bytes` / `<x>_md5` (p211) ou um objecto `<x>` com `bytes` e `md5` (p125, p196). O nome de cada achado e
// impresso, para que a atribuicao de um delta entre duas rondas se leia no registo e nao na memoria. O `caminho_lido`
// e a outra metade da verdade: uma pegada pode ser a da pieza que escreveu o registo ou a doutro ficheiro que ela le
// -- medido: `emissor` no p211 e a propia pieza, `emissor` no p125 e scripts/portao-indice.mjs, `produtor` no p196 e
// o p169 -- e sem o caminho nao se pode dizer de quem e a cifra que se esta a confrontar.
function lePegadasDoRegisto(reg, caminhoDoEmissor) {
  const chaves = Object.keys(reg);
  const saida = {};
  const ou = (a, b) => (typeof a === 'string' && a.length > 0 ? a : (typeof b === 'string' && b.length > 0 ? b : null));
  for (const k of chaves) {
    const base = k.length > 6 && k.slice(-6) === '_bytes' ? k.slice(0, -6) : null;
    if (base && typeof reg[k] === 'number' && typeof reg[base + '_md5'] === 'string') {
      saida[base] = { bytes: reg[k], md5: reg[base + '_md5'], grafia: 'par',
        caminho_lido: ou(reg[base + '_caminho'], ou(reg[base + '_arquivo'], caminhoDoEmissor)) };
    } else if (reg[k] && typeof reg[k] === 'object' && typeof reg[k].bytes === 'number' && typeof reg[k].md5 === 'string') {
      saida[k] = { bytes: reg[k].bytes, md5: reg[k].md5, grafia: 'objecto',
        caminho_lido: ou(reg[k].caminho, ou(reg[k].arquivo, caminhoDoEmissor)) };
    }
  }
  // Um mapa de pegadas tambem pode viver dentro dum objecto de topo: uma peca que registra as fichas que le escreve
  // `fichas: {candidata: {caminho,bytes,md5}, preflight: {…}}`, e a copia do emissor nesse mapa e o mesmo metadado
  // da regua que o par de topo ja isenta -- medida a 02/12 na comparacao das duas voltas do p271, em que o portao 7
  // pedia causa para os bytes da propria pieza. A descoberta e por forma (o filho tem bytes numerico e md5 string),
  // nunca por nome lembrado; um objecto de topo que ja e pegada nao e explorado, para a medida do mundo que mora
  // dentro dele continuar a pedir declaracao, e um filho sem essa forma tambem fica medida.
  // As ocasioes de pegada que vivem ANINHADAS dentro dum objecto de topo sao medidas pelo censo versionado
  // `scripts/p293-censo-das-grafias-da-pegada.mjs`, cuja corrida mais recente fica em `evidence/` com o pino dos bytes
  // deste leitor. Este comentario nao replica os totais dessa corrida: cada registo que o censo escreve no directorio
  // que ele varre muda-lhes um digito, e uma cifra envelhecida ja nao e medida. O que o censo lista, e que se mantem,
  // e a existencia das duas formas aninhadas -- vistas nos objectos `instrumento`, `premissa`, `emissor`, `fonte_censo`,
  // `fonte_diff`, `portao_do_pre_voo` e `reguas` -- e sao essas duas formas que os dois ciclos abaixo procuram: o par
  // `<base>_bytes` cujo irmao `<base>_md5` e string, e o filho `{bytes,md5}` dum objecto que ele proprio nao e pegada.
  // Nenhuma das duas se descobre pelo nome do objecto; sem elas a folha caia em `grandeza_medida`, pelo que o portao 5
  // pedia declaracao e o portao 7 pedia causa para os bytes da propria peca que escreve o registo.
  for (const k of chaves) {
    const v = reg[k];
    if (!v || typeof v !== 'object' || Array.isArray(v) || (typeof v.bytes === 'number' && typeof v.md5 === 'string')) continue;
    for (const sk of Object.keys(v)) {
      const base = sk.length > 6 && sk.slice(-6) === '_bytes' ? sk.slice(0, -6) : null;
      if (base && typeof v[sk] === 'number' && typeof v[base + '_md5'] === 'string') {
        saida[k + '.' + base] = { bytes: v[sk], md5: v[base + '_md5'], grafia: 'par',
          caminho_lido: ou(v[base + '_caminho'], ou(v[base + '_arquivo'], caminhoDoEmissor)) };
      }
    }
  }
  for (const k of chaves) {
    const v = reg[k];
    if (!v || typeof v !== 'object' || (typeof v.bytes === 'number' && typeof v.md5 === 'string')) continue;
    for (const sub of Object.keys(v)) {
      const s = v[sub];
      if (s && typeof s === 'object' && typeof s.bytes === 'number' && typeof s.md5 === 'string') {
        saida[k + '.' + sub] = { bytes: s.bytes, md5: s.md5, grafia: 'objecto', caminho_lido: ou(s.caminho, s.arquivo) };
      }
    }
  }
  return saida;
}
function serializaPegadas(map) {
  return Object.keys(map).sort().map((k) => k + ':' + map[k].bytes + ':' + map[k].md5).join('+');
}
// As folhas exatas que cada grafia de pegada ocupa na folha achatada: o par de chaves e as quatro chaves conhecidas
// dum objecto. Nao e a arvore inteira do nome, para que uma medida do mundo alojada num objecto que tambem carrega
// bytes e md5 nao saia da jurisdicao dos portoes 5 e 7 por causa dum vizinho.
function folhasDaPegada(map) {
  const set = new Set();
  for (const k of Object.keys(map)) {
    if (map[k].grafia === 'par') { set.add(k + '_bytes'); set.add(k + '_md5'); set.add(k + '_caminho'); set.add(k + '_arquivo'); }
    else { set.add(k + '.bytes'); set.add(k + '.md5'); set.add(k + '.caminho'); set.add(k + '.arquivo'); }
  }
  return set;
}
// O caminho declarado tem de resolver em disco -- identidade que nao resolve nao e identidade -- mas a pegada
// declarada e a do dia em que o registo foi escrito, e nao a de hoje: comparar duas rondas depois de a pieza ter
// sido editada e o caso legitimo que o portao 9 existe para ler. Por isso o confronto com o disco mede-se e
// imprime-se por lado, nunca aborta (abortar negaria o verde na unica ronda em que a atribuicao faz falta).
function caminhoAbsoluto(raiz, caminho) {
  if (/^([A-Za-z]:)?[\\/]/.test(caminho)) return caminho;
  return raiz + '/' + (caminho.indexOf('/') >= 0 ? caminho : 'scripts/' + caminho);
}
function resolveFonte(raiz, caminho, nome) {
  const absoluto = caminhoAbsoluto(raiz, caminho);
  if (!existsSync(absoluto)) throw new Error('ABORTA: o caminho declarado nao resolve em disco -- ' + nome + ' ' + caminho);
  const texto = readFileSync(absoluto, 'utf8');
  return { texto: texto, absoluto: absoluto, no_disco: { bytes: Buffer.byteLength(texto, 'utf8'), md5: createHash('md5').update(texto).digest('hex') } };
}
// Cada pegada declarada e confrontada com o ficheiro que ela mesma nomeia: `emissor` pode ser la pieza (p211) ou um
// fonte que ela le (p125), e dizer «a declaracao esta velha» sem saber de quem e a cifra seria inventar a causa.
// Tres veredictos e nao dois: uma pieza que declare so um prefixo do digesto (o p133 ate ao §SM.131) fazia o
// `false` acusar de fonte mudado o que era apenas declaracao mais curta, e esse predicado nao tinha positivo.
function confrontaPegadasNoDisco(raiz, mapa, nome) {
  for (const k of Object.keys(mapa)) {
    const e = mapa[k];
    if (!e.caminho_lido) { e.bate_com_o_disco = null; continue; }
    const f = resolveFonte(raiz, e.caminho_lido, nome + ' pegada ' + k);
    e.caminho_resolvido = f.absoluto;
    e.no_disco = f.no_disco;
    const bytesBatem = f.no_disco.bytes === e.bytes;
    const declarada = typeof e.md5 === 'string' ? e.md5 : '';
    e.bate_com_o_disco = bytesBatem && f.no_disco.md5 === declarada ? true
      : bytesBatem && declarada !== '' && f.no_disco.md5.startsWith(declarada)
        ? 'so_prefixo_de_' + declarada.length
        : false;
  }
  return mapa;
}
// A mesma funcao de confronto, corrida contra o ficheiro desta pieza para que as tres caras do veredicto tenham
// fixture. `inteira` declara o digesto todo, `prefixo` so as oito primeiras letras, `estranho` um digesto alheio e
// `bytes` o digesto certo com os bytes trocados. O caminho absoluto nao passa por `raiz` porque e o ficheiro da
// propia pieza, e um caminho absoluto ja resolve tal como esta declarado.
function caraDaPegadaNoDisco(cara) {
  const aqui = fileURLToPath(import.meta.url);
  const t = readFileSync(aqui, 'utf8');
  const bytes = Buffer.byteLength(t, 'utf8');
  const inteiro = createHash('md5').update(t).digest('hex');
  const md5 = cara === 'prefixo' ? inteiro.slice(0, 8)
    : cara === 'estranho' ? createHash('md5').update('pegada-de-outro-ficheiro').digest('hex') : inteiro;
  const mapa = confrontaPegadasNoDisco('.', { emissor: { caminho_lido: aqui, bytes: cara === 'bytes' ? bytes - 1 : bytes, md5: md5 } }, 'fixture');
  return String(mapa.emissor.bate_com_o_disco);
}
function compararPar(id, nomeA, regA, nomeB, regB, opts, carimbos, selos, duracoes, emitentes) {
  if (carimbos.size === 0) {
    throw new Error('ABORTA: p' + id + ' -- la pieza que emite o registo nao declara nenhum campo de carimbo, pelo que nenhum zero desta pieza seria medida');
  }
  const dur = duracoes || new Set();
  const pegA = lePegadasDoRegisto(regA, emitentes ? emitentes.a : null);
  const pegB = lePegadasDoRegisto(regB, emitentes ? emitentes.b : null);
  const folhasPegada = new Set([...folhasDaPegada(pegA), ...folhasDaPegada(pegB)]);
  const fa = folhasDe(regA, '', new Map());
  const fb = folhasDe(regB, '', new Map());
  const uniao = new Set([...fa.keys(), ...fb.keys()]);
  const soEmA = [];
  const soEmB = [];
  const divergentes = [];
  for (const k of [...uniao].sort()) {
    const temA = fa.has(k);
    const temB = fb.has(k);
    if (temA && !temB) { soEmA.push(k); continue; }
    if (!temA && temB) { soEmB.push(k); continue; }
    const va = fa.get(k);
    const vb = fb.get(k);
    if (va === vb) continue;
    divergentes.push({ folha: k, classe: classifica(k, va, vb, carimbos, selos, opts.sufixoA, opts.sufixoB, dur, folhasPegada), a: va, b: vb });
  }
  const porClasse = { carimbo_de_corrida: 0, espelho_da_ronda: 0, tempo_da_corrida: 0, pegada_do_emissor: 0, grandeza_medida: 0 };
  for (const d of divergentes) porClasse[d.classe] += 1;
  const textoA = serializaPegadas(pegA);
  const textoB = serializaPegadas(pegB);
  return {
    // O rotulo numerico e `p125` porque e assim que as declaracoes (--tolerada, --causa) sao escritas e medidas nos
    // fixtures; uma familia nao tem `p` para juntar, senao a folha chamaria-se `ppacote/...` e ninguem a saberia declarar.
    id: eDigitos(String(id)) ? 'p' + id : String(id), caminho_a: nomeA, caminho_b: nomeB,
    folhas_a: fa.size, folhas_b: fb.size, uniao_de_folhas: uniao.size,
    so_em_a: soEmA, so_em_b: soEmB, divergentes: divergentes.length, por_classe: porClasse,
    lista: divergentes, carimbos_lidos_do_produtor: [...carimbos].sort(), duracoes_lidas_do_produtor: [...dur].sort(),
    // A pegada do emissor de cada lado, lida do proprio registo (nunca do disco no instante da comparacao): e o
    // campo que permite dizer se a divergencia de uma grandeza vem do mundo varrido ou da regua que o produziu.
    pegadas: {
      a: pegA, b: pegB, texto_a: textoA, texto_b: textoB,
      folhas_em_exame: [...folhasPegada].sort(),
      declaradas_dos_lados: Object.keys(pegA).length > 0 && Object.keys(pegB).length > 0,
      igual: Object.keys(pegA).length > 0 && Object.keys(pegB).length > 0 ? textoA === textoB : null,
    },
  };
}

function portoes(res, opts) {
  const saida = [];
  const chk = (nome, verde, valor) => saida.push({ portao: nome, verde: !!verde, valor: valor });
  const pares = res.pares;
  const grandezas = [];
  for (const p of pares) for (const d of p.lista) if (d.classe === 'grandeza_medida') grandezas.push(p.id + '/' + d.folha);
  const naoDeclaradas = grandezas.filter((g) => !opts.toleradas.includes(g));
  const declaradasQueNaoDivergiram = opts.toleradas.filter((g) => !grandezas.includes(g));
  const foraDasClasses = [];
  for (const p of pares) {
    for (const d of p.lista) {
      if (d.classe === 'carimbo_de_corrida' || d.classe === 'espelho_da_ronda' || d.classe === 'tempo_da_corrida' || d.classe === 'pegada_do_emissor') continue;
      if (d.classe === 'grandeza_medida' && opts.toleradas.includes(p.id + '/' + d.folha)) continue;
      foraDasClasses.push(p.id + '/' + d.folha);
    }
  }
  chk('portao_1_as_duas_rondas_teem_os_mesmos_numeros_de_peca',
    pares.length > 0 && pares.every((p) => p.caminho_a.indexOf('-' + opts.sufixoA) >= 0 && p.caminho_b.indexOf('-' + opts.sufixoB) >= 0),
    { pares: pares.length, sufixo_a: opts.sufixoA, sufixo_b: opts.sufixoB });
  chk('portao_2_cada_folha_tem_par_na_outra_ronda',
    pares.every((p) => p.so_em_a.length === 0 && p.so_em_b.length === 0),
    { so_em_a: pares.reduce((n, p) => n + p.so_em_a.length, 0), so_em_b: pares.reduce((n, p) => n + p.so_em_b.length, 0) });
  chk('portao_3_os_carimbos_foram_lidos_do_produtor',
    pares.every((p) => p.carimbos_lidos_do_produtor.length > 0),
    pares.map((p) => p.id + '=' + p.carimbos_lidos_do_produtor.join('+')).sort());
  chk('portao_4_todo_carimbo_de_corrida_e_selo_iso',
    pares.every((p) => p.lista.every((d) => d.classe !== 'carimbo_de_corrida' || (ehSeloIso(d.a) && ehSeloIso(d.b)))),
    { carimbos_divergentes: pares.reduce((n, p) => n + p.por_classe.carimbo_de_corrida, 0), sem_selo: foraDasClasses.length });
  chk('portao_5_nenhuma_grandeza_diverge_sem_declaracao', naoDeclaradas.length === 0, naoDeclaradas);
  chk('portao_6_nenhuma_grandeza_declarada_que_nao_divergiu', declaradasQueNaoDivergiram.length === 0, declaradasQueNaoDivergiram);
  // Duas faces, uma por eixo: quando ha uma folha numerica de grandeza medida que divergiu, a causa e obrigatoria e
  // tem de bater; quando nao ha nenhuma, exigir causa nao tem positivo nenhum -- o ramo velho chumbava para sempre
  // a ronda limpia (medido a 25/11 na comparacao sm63a/sm66a, em que so o selo divergiu e o portao 7 deu 1/7).
  const divergentesNumericas = [];
  for (const p of pares) for (const d of p.lista) if (d.classe === 'grandeza_medida' && typeof d.a === 'number' && typeof d.b === 'number') divergentesNumericas.push(p.id + '/' + d.folha);
  chk('portao_7_a_causa_declarada_bate_ou_nao_ha_causa_declaravel',
    opts.causa !== null ? (!!res.causa && res.causa.bate === true) : divergentesNumericas.length === 0,
    opts.causa !== null
      ? (res.causa ? { ramo: 'causa_declarada', folha: res.causa.folha, delta: res.causa.delta, registos_a_no_indice: res.causa.registos_a_no_indice, bate: res.causa.bate } : { ramo: 'causa_declarada_sem_causa_medida' })
      : { ramo: divergentesNumericas.length === 0 ? 'nenhuma_folha_numeric_de_grandeza_medida_divergiu' : 'causa_por_declarar', folhas_numericas_divergentes: divergentesNumericas.length, lista: divergentesNumericas });
  // Portao 8, o eixo do tempo da propria corrida: uma chave que o produtor preenche com uma diferenca de relogio
  // nao e medida do mundo varrido, por isso nao pede declaracao (portao 5) nem causa (portao 7). A classe so vale
  // para quem o produtor declara, e a ausencia dela e legitima -- o valor imprime as chaves lidas e a lista das
  // folhas mesmo quando vazias, nunca um booleano nu. O vermelho tem ramo real: uma dessas chaves a guardar algo
  // que nao e um numero finito, ficando o produtor a declarar como duracao o que o registo nao escreve assim.
  const folhasDeTempo = [];
  const tempoNaoNumerico = [];
  for (const p of pares) {
    for (const d of p.lista) {
      if (d.classe !== 'tempo_da_corrida') continue;
      folhasDeTempo.push(p.id + '/' + d.folha + '=' + JSON.stringify(d.a) + '->' + JSON.stringify(d.b));
      if (typeof d.a !== 'number' || typeof d.b !== 'number' || !Number.isFinite(d.a) || !Number.isFinite(d.b)) tempoNaoNumerico.push(p.id + '/' + d.folha);
    }
  }
  chk('portao_8_todo_tempo_de_corrida_divergente_e_numero', tempoNaoNumerico.length === 0,
    { chaves_lidas_dos_produtores: pares.reduce((n, p) => n + p.duracoes_lidas_do_produtor.length, 0), folhas_de_tempo_divergentes: folhasDeTempo.length, lista: folhasDeTempo, nao_numericas: tempoNaoNumerico });
  // Portao 9, o eixo da atribuicao: uma divergencia -- de grandeza medida ou da propria pegada do emissor -- so pode
  // ser atribuida (a regua ou o mundo varrido) se a pegada estiver declarada nos dois registos do par. Sem ela o
  // delta e ilegivel, e foi o caso medido na ronda sm109z/sm109za do p211, em que a pieza que emite mudou de bytes
  // entre as duas corridas e nada no registo o dizia. O verde nao proibe classe legitima nenhuma: um par sem
  // divergencia nenhuma nao entra na lista, e a conta de folhas no total imprime-se mesmo quando zero.
  const semPegadaComDivergencia = [];
  const comGrandezas = [];
  for (const p of pares) {
    const pc = p.por_classe || {};
    const folhasPegadaDivergentes = p.lista.filter((d) => d.classe === 'pegada_do_emissor').map((d) => d.folha);
    if (((pc.grandeza_medida || 0) + folhasPegadaDivergentes.length) === 0) continue;
    const pg = p.pegadas || {};
    if (pg.declaradas_dos_lados !== true) { semPegadaComDivergencia.push(p.id); continue; }
    // Um eixo por sufixo da etiqueta: `g` conta as grandezas do mundo varrido e `p` nomeia as folhas da pegada que
    // divergiram. Uma contagem sozinha nao localizaria, e e o nome das folhas que prova que a isencao do portao 5
    // foi dada a metadata da regua e nao a uma medida alojada por acaso no mesmo objecto.
    comGrandezas.push(p.id + '=' + (pg.igual ? 'emissor_igual' : 'emissor_diverge') + ':g' + (pc.grandeza_medida || 0)
      + ':p' + folhasPegadaDivergentes.length + (folhasPegadaDivergentes.length > 0 ? '(' + folhasPegadaDivergentes.sort().join('+') + ')' : ''));
  }
  chk('portao_9_toda_divergencia_de_grandeza_ou_de_pegada_pede_a_pegada_do_emissor_dos_dois_lados', semPegadaComDivergencia.length === 0,
    { pares_com_grandezas_divergentes: comGrandezas.length, lista: comGrandezas, sem_pegada: semPegadaComDivergencia,
      folhas_de_grandeza_no_total: grandezas.length });
  return saida;
}

function listarIndice(raiz) {
  return execFileSync('git', ['-c', 'core.quotePath=false', 'ls-files'], { cwd: raiz, encoding: 'utf8' }).split(NL).filter(Boolean);
}

function medir(opts) {
  const raiz = opts.raiz || execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
  const nomes = readdirSync(raiz + '/evidence');
  const fam = new Set(opts.familias || []);
  const a = [];
  const b = [];
  for (const n of nomes) {
    const m = interpretarNome(n, fam);
    if (!m) continue;
    if (m.sufixo === opts.sufixoA) a.push(m);
    else if (m.sufixo === opts.sufixoB) b.push(m);
  }
  if (a.length === 0 || b.length === 0) throw new Error('ABORTA: uma das rondas nao tem registos JSON -- a=' + a.length + ' b=' + b.length);
  const carregados = new Map();
  const selos = new Set();
  for (const m of [...a, ...b]) {
    const caminho = 'evidence/' + m.nome;
    const reg = JSON.parse(readFileSync(raiz + '/' + caminho, 'utf8'));
    if (ehSeloIso(reg.em)) selos.add(reg.em);
    carregados.set(caminho, reg);
  }
  const pares = [];
  for (const ma of a) {
    const mb = b.find((x) => x.id === ma.id);
    if (!mb) throw new Error('ABORTA: a ronda ' + opts.sufixoB + ' nao tem registo do par de ' + ma.nome);
    const nomeA = 'evidence/' + ma.nome;
    const nomeB = 'evidence/' + mb.nome;
    const regA = carregados.get(nomeA);
    const regB = carregados.get(nomeB);
    const identidade = leIdentidadeDoRegisto(regA, nomeA, ma.id, (i, n) => caminhoDaPecePeloNome(raiz, i, n));
    const identidadeB = leIdentidadeDoRegisto(regB, nomeB, mb.id, (i, n) => caminhoDaPecePeloNome(raiz, i, n));
    const prA = resolveFonte(raiz, identidade.caminho, nomeA);
    const prB = resolveFonte(raiz, identidadeB.caminho, nomeB);
    const carimbos = carimbosDoFonte(prA.texto);
    const duracoes = duracoesDoFonte(prA.texto);
    const par = compararPar(ma.id, nomeA, regA, nomeB, regB, opts, carimbos, selos, duracoes, { a: prA.absoluto, b: prB.absoluto });
    confrontaPegadasNoDisco(raiz, par.pegadas.a, nomeA);
    confrontaPegadasNoDisco(raiz, par.pegadas.b, nomeB);
    // A grafia pela qual cada lado se declarou e o fonte resolvido com a pegada de hoje: a proveniencia le-se no
    // artefacto, nao no meu comentario. O `false` duma pegada nao e um erro -- e o registo de que o ficheiro foi
    // editado entre a ronda em que o registo se escreveu e esta comparacao, que e justamente o que o portao 9 le.
    par.produtor_lido = {
      a: { chave: identidade.chave_lida, caminho: prA.absoluto, no_disco: prA.no_disco },
      b: { chave: identidadeB.chave_lida, caminho: prB.absoluto, no_disco: prB.no_disco },
      mesmo_caminho: prA.absoluto === prB.absoluto,
    };
    pares.push(par);
  }
  // Ordenado pela regra de modulo: os numericos por valor, as familias por nome, e as familias depois dos numericos.
  pares.sort((x, y) => compararIdsDePar(x.id, y.id));
  // As duas formas contam-se no id BRUTO (o do nome), nao no rotulo do par: `125` e numerico, `pacote` e familia.
  const ehBrutoNumero = (m) => eDigitos(String(m.id));
  const res = { modo: 'medida', sufixo_a: opts.sufixoA, sufixo_b: opts.sufixoB, selos_iso_contados: selos.size, pares: pares, declaradas: opts.toleradas, causa: null, raiz: raiz,
    familias_declaradas: [...fam].sort(), nomes_da_forma_numerica: a.filter(ehBrutoNumero).length, nomes_da_forma_de_familia: a.filter((m) => !ehBrutoNumero(m)).length };
  if (opts.causa) {
    const barra = opts.causa.indexOf('/');
    if (barra < 0) throw new Error('ABORTA: a causa declara-se como p<id>/<caminho-da-folha> -- ' + opts.causa);
    const alvoId = opts.causa.slice(0, barra);
    const alvoFolha = opts.causa.slice(barra + 1);
    const par = pares.find((p) => p.id === alvoId);
    const d = par ? par.lista.find((x) => x.folha === alvoFolha) : undefined;
    if (!d) throw new Error('ABORTA: a causa declarada nao esta entre as folhas divergentes dessa peca -- ' + opts.causa);
    if (d.classe !== 'grandeza_medida') throw new Error('ABORTA: a causa foi declarada sobre uma folha que nao e grandeza medida (' + d.classe + ') -- ' + opts.causa);
    if (typeof d.a !== 'number' || typeof d.b !== 'number') throw new Error('ABORTA: a causa so se mede sobre numeros -- ' + opts.causa);
    const c = causaDoDelta(d.b - d.a, listarIndice(raiz), opts.sufixoA);
    c.folha = opts.causa;
    c.de_a = d.a;
    c.para_b = d.b;
    res.causa = c;
  }
  res.portoes = portoes(res, opts);
  const vermelhos = res.portoes.filter((p) => !p.verde);
  res.vermelhos = vermelhos.map((p) => p.portao);
  res.veredicto = vermelhos.length === 0
    ? 'P170_CONFERENCIA_DE_DUAS_CORRIDAS_OK ' + res.portoes.length + '/0 · ' + pares.length + ' pares · ' + grandezasDe(res) + ' grandezas divergentes declaradas'
    : 'P170_VERMELHO ' + vermelhos.length + '/' + res.portoes.length;
  return res;
}

function grandezasDe(res) {
  let n = 0;
  for (const p of res.pares) for (const d of p.lista) if (d.classe === 'grandeza_medida') n += 1;
  return n;
}

function fixtures() {
  const casos = [];
  const ok = (nome, esperado, obtido) => casos.push({ nome: nome, esperado: esperado, obtido: obtido, bate: esperado === obtido });
  const opts = { sufixoA: 'xa', sufixoB: 'xb', toleradas: [] };
  const carimbos = new Set(['em']);
  const selos = new Set(['2026-01-01T00:00:00.000Z', '2026-01-02T00:00:00.000Z']);
  const A = { em: '2026-01-01T00:00:00.000Z', metodo: 'm', contagens: { no_indice: 10, lidos: 10 }, emissor_bytes: 100, emissor_md5: 'aaaa' };
  const B = { em: '2026-01-02T00:00:00.000Z', metodo: 'm', contagens: { no_indice: 10, lidos: 10 }, emissor_bytes: 100, emissor_md5: 'aaaa' };
  const p1 = compararPar(1, 'evidence/p1-r-xa.json', A, 'evidence/p1-r-xb.json', B, opts, carimbos, selos);
  ok('positivo_diverge_apenas_o_selo', 1, p1.divergentes);
  ok('positivo_o_selo_e_classe_carimbo', 'carimbo_de_corrida', p1.lista[0].classe);
  ok('positivo_uma_grandeza_de_zero', 0, p1.por_classe.grandeza_medida);
  const BA = { em: '2026-01-01T00:00:00.000Z', fontes: { registo: 'evidence/p9-r-xa.json', em: '2026-01-01T00:00:00.000Z' }, o_que_prova: ['x', 'bate com p9-r-xa.json'] };
  const BB = { em: '2026-01-02T00:00:00.000Z', fontes: { registo: 'evidence/p9-r-xb.json', em: '2026-01-02T00:00:00.000Z' }, o_que_prova: ['x', 'bate com p9-r-xb.json'] };
  const p2 = compararPar(2, 'evidence/p2-r-xa.json', BA, 'evidence/p2-r-xb.json', BB, opts, carimbos, selos);
  const classe = (f) => (p2.lista.find((d) => d.folha === f) || {}).classe;
  ok('positivo_o_caminho_do_par_e_espelho', 'espelho_da_ronda', classe('fontes.registo'));
  ok('positivo_o_selo_alheio_e_espelho', 'espelho_da_ronda', classe('fontes.em'));
  ok('positivo_a_prosa_que_nomeia_a_ronda_e_espelho', 'espelho_da_ronda', classe('o_que_prova[1]'));
  ok('positivo_zero_grandezas_no_espelho', 0, p2.por_classe.grandeza_medida);
  // As duas faces da etiqueta nua, classe que o par do p175 mostrou em falta: `sufixo` e `portoes[].obtido.sufixo_da_peca`
  // guardam o sufixo SEM hyfen, e a regia do hyfen dentro do nome de ficheiro nao os via -- o portao 5 chumbava duas
  // folhas que sao, por construcao, o nome da propria ronda. O negativo e o dente: um lado com a etiqueta da ronda e o
  // outro com texto do mundo varrido tem de continuar a contar como grandeza medida e a meter vermelho no cinco.
  const EA = { em: '2026-01-01T00:00:00.000Z', sufixo: 'xa', portoes: [{ obtido: { sufixo_da_peca: 'xa' } }] };
  const EB = { em: '2026-01-02T00:00:00.000Z', sufixo: 'xb', portoes: [{ obtido: { sufixo_da_peca: 'xb' } }] };
  const p20 = compararPar(20, 'evidence/p20-r-xa.json', EA, 'evidence/p20-r-xb.json', EB, opts, carimbos, selos);
  const classe20 = (f) => (p20.lista.find((d) => d.folha === f) || {}).classe;
  ok('positivo_sufixo_nuo_na_raiz_e_espelho', 'espelho_da_ronda', classe20('sufixo'));
  ok('positivo_sufixo_nuo_em_folha_aninhada_e_espelho', 'espelho_da_ronda', classe20('portoes[0].obtido.sufixo_da_peca'));
  ok('positivo_zero_grandezas_no_sufixo_nuo', 0, p20.por_classe.grandeza_medida);
  const FA = { em: '2026-01-01T00:00:00.000Z', sufixo: 'xa' };
  const FB = { em: '2026-01-02T00:00:00.000Z', sufixo: 'yb' };
  const p21 = compararPar(21, 'evidence/p21-r-xa.json', FA, 'evidence/p21-r-xb.json', FB, opts, carimbos, selos);
  const v21 = portoes({ pares: [p21], causa: null }, opts);
  ok('negativo_um_lado_fora_da_ronda_continua_grandeza', 'grandeza_medida', (p21.lista.find((d) => d.folha === 'sufixo') || {}).classe);
  ok('negativo_o_par_fora_da_ronda_chumba_o_cinco', false, (v21.find((p) => p.portao === 'portao_5_nenhuma_grandeza_diverge_sem_declaracao') || {}).verde);
  const CB = { em: '2026-01-02T00:00:00.000Z', metodo: 'm', contagens: { no_indice: 15, lidos: 10 }, emissor_bytes: 100, emissor_md5: 'aaaa' };
  const p3 = compararPar(3, 'evidence/p3-r-xa.json', A, 'evidence/p3-r-xb.json', CB, { sufixoA: 'xa', sufixoB: 'xb', toleradas: ['p3/contagens.no_indice'] }, carimbos, selos);
  ok('positivo_grandeza_declarada_diverge_uma', 1, p3.por_classe.grandeza_medida);
  const res3 = { pares: [p3], causa: causaDoDelta(5, ['evidence/p3-r-xa.json', 'a-xa', 'b-xa', 'c-xa', 'd-xa'], 'xa') };
  res3.causa.folha = 'p3/contagens.no_indice';
  const v3 = portoes(res3, { sufixoA: 'xa', sufixoB: 'xb', toleradas: ['p3/contagens.no_indice'], causa: 'p3/contagens.no_indice' });
  ok('positivo_os_nove_portoes_verdes_neste_par', '9/9', v3.filter((p) => p.verde).length + '/' + v3.length);
  const v3m = portoes(res3, { sufixoA: 'xa', sufixoB: 'xb', toleradas: [], causa: 'p3/contagens.no_indice' });
  ok('negativo_grandeza_sem_declaracao_chumba_o_cinco', false, (v3m.find((p) => p.portao === 'portao_5_nenhuma_grandeza_diverge_sem_declaracao') || {}).verde);
  const v3d = portoes(res3, { sufixoA: 'xa', sufixoB: 'xb', toleradas: ['p3/contagens.outra'], causa: 'p3/contagens.no_indice' });
  ok('negativo_declaracao_que_nao_divergiu_chumba_o_seis', false, (v3d.find((p) => p.portao === 'portao_6_nenhuma_grandeza_declarada_que_nao_divergiu') || {}).verde);
  // As duas faces da AUSENCIA de causa: o ramo novo so tem direito a existir se o velho continuar a morder. p1 e o
  // par em que apenas o selo diverge (nenhuma folha numerica de grandeza medida); p3 e o par em que `contagens.no_indice`
  // divergiu e a causa nao foi declarada -- esse tem de continuar VERMELHO, senao o afrouxamento nao teria dente.
  const NOME7 = 'portao_7_a_causa_declarada_bate_ou_nao_ha_causa_declaravel';
  const v7semNada = portoes({ pares: [p1], causa: null }, { sufixoA: 'xa', sufixoB: 'xb', toleradas: [], causa: null });
  ok('positivo_ronda_sem_folha_numeric_divergente_nao_exige_causa', true, (v7semNada.find((p) => p.portao === NOME7) || {}).verde);
  ok('positivo_o_ramo_de_zero_folhas_e_impresso_com_a_lista', 0, (v7semNada.find((p) => p.portao === NOME7) || {}).valor.folhas_numericas_divergentes);
  const v7semCausa = portoes({ pares: [p3], causa: null }, { sufixoA: 'xa', sufixoB: 'xb', toleradas: ['p3/contagens.no_indice'], causa: null });
  ok('negativo_folha_numeric_divergente_sem_causa_chumba_o_sete', false, (v7semCausa.find((p) => p.portao === NOME7) || {}).verde);
  ok('negativo_o_ramo_de_causa_por_declarar_nomeia_a_folha', 'p3/contagens.no_indice',
    ((v7semCausa.find((p) => p.portao === NOME7) || {}).valor.lista || []).join('+'));
  const RA = { em: '2026-01-01T00:00:00.000Z', metodo: 'm', extra: 1 };
  const p4 = compararPar(4, 'evidence/p4-r-xa.json', RA, 'evidence/p4-r-xb.json', B, opts, carimbos, selos);
  ok('negativo_folha_so_num_lado_chumba_o_dois', 1, p4.so_em_a.length);
  let abortou = '';
  try { compararPar(5, 'evidence/p5-r-xa.json', A, 'evidence/p5-r-xb.json', B, opts, new Set(), selos); } catch (e) { abortou = String(e.message); }
  ok('negativo_produtor_sem_carimbo_aborta', true, abortou.indexOf('nao declara nenhum campo') >= 0);
  const semSelos = compararPar(6, 'evidence/p6-r-xa.json', A, 'evidence/p6-r-xb.json', { em: 'nao e selo', metodo: 'm', contagens: { no_indice: 10, lidos: 10 } }, opts, carimbos, new Set());
  ok('negativo_valor_nao_iso_nao_e_carimbo', 'grandeza_medida', semSelos.lista[0].classe);
  ok('positivo_causa_bate_contagem_igual', true, causaDoDelta(5, ['evidence/a-xa.json', 'b-xa', 'c-xa', 'd-xa', 'e-xa'], 'xa').bate);
  ok('negativo_causa_com_outro_sufixo_nao_bate', false, causaDoDelta(5, ['evidence/a-xb.json', 'b-xb', 'c-xb', 'd-xb', 'e-xb'], 'xa').bate);
  ok('negativo_causa_contagem_menor_nao_bate', false, causaDoDelta(5, ['evidence/a-xa.json', 'b-xa'], 'xa').bate);
  ok('negativo_causa_contagem_maior_nao_bate', false, causaDoDelta(2, ['evidence/a-xa.json', 'b-xa', 'c-xa'], 'xa').bate);
  ok('positivo_leitura_de_carimbo_da_fonte', 'em', [...carimbosDoFonte('  em: ' + MARCA_DE_SELO + ',')].join('+'));
  ok('positivo_duas_chaves_na_mesma_linha_fica_a_do_selo', 'em',
    [...carimbosDoFonte('  programa: ' + String.fromCharCode(39) + 'scripts/x.mjs' + String.fromCharCode(39) + ', em: ' + MARCA_DE_SELO + ',')].join('+'));
  ok('negativo_linha_sem_chave_antes_do_selo_nao_inventa', 0, carimbosDoFonte('  const selo = ' + MARCA_DE_SELO + ';').size);
  ok('negativo_fonte_sem_carimbo_da_conjunto_vazio', 0, carimbosDoFonte('  peca: x,').size);
  ok('positivo_nome_de_registo_interpretado', '125|sm56d', (() => { const m = interpretarNome('p125-portadores-fora-do-indice-21-11-sm56d.json'); return m.id + '|' + m.sufixo; })());
  ok('negativo_txt_nao_e_registo', null, interpretarNome('p168-prova-da-edicao-sem-corte-sm56d.txt'));
  // As quatro faces da forma de familia: entra quando e declarada, fica fora quando nao e, e a declaracao nao
  // afrouxa as duas guardas que ja existiam (sufixo impossivel e nome sem sufixo de corrida).
  ok('positivo_nome_de_familia_declarada_e_pareado', 'pacote|sm56d', (() => { const m = interpretarNome('pacote-municipal-pecas-20-11-sm56d.json', new Set(['pacote'])); return m.id + '|' + m.sufixo; })());
  ok('negativo_familia_nao_declarada_deixa_o_nome_fora_da_ronda', null, interpretarNome('pacote-municipal-pecas-20-11-sm56d.json'));
  ok('negativo_familia_declarada_com_sufixo_impossivel_nao_entra', null, interpretarNome('pacote-municipal-pecas-20-11-20.json', new Set(['pacote'])));
  ok('negativo_nome_so_com_a_familia_nao_pareia_consigo', null, interpretarNome('pacote.json', new Set(['pacote'])));
  // A ordem dos pares e escrita no registo, por isso tambem precisa de positivo e negativo medidos: a regla
  // lexicografica (a que alguem poria por omissao) parte a ordem dos numericos, e so a compara por valor a conserva.
  ok('positivo_ordem_dos_ids_numericos_e_por_valor', 'p9,p10,p125', ['p125', 'p9', 'p10'].sort(compararIdsDePar).join(','));
  ok('positivo_ordem_das_familias_e_por_nome_depois_dos_numericos', 'p9,p10,pacote', ['pacote', 'p10', 'p9'].sort(compararIdsDePar).join(','));
  ok('negativo_a_regra_lexicografica_nao_e_a_dos_numericos', 'diferem', (() => {
    const lexic = ['p125', 'p9', 'p10'].sort((x, y) => String(x).localeCompare(String(y))).join(',');
    const regra = ['p125', 'p9', 'p10'].sort(compararIdsDePar).join(',');
    return regra === lexic ? 'igual' : 'diferem';
  })());
  // O tempo da propria corrida, a quarta classe, nasceu duma divergencia que nenhuma das tres tinha ramo para
  // receber: medido no p217, `ms` valeu 3 numa corrida e 2 na seguinte com a arvore parada, e o portao 5 chumbava
  // a ronda limpia enquanto o portao 7 nao tinha causa declaravel (o predicado dele modela o indice a crescer).
  // A classe so vale para a chave que o PRODUTOR declara, e e isso que o negativo de baixo falsifica.
  const NOME8 = 'portao_8_todo_tempo_de_corrida_divergente_e_numero';
  const DA = { em: '2026-01-01T00:00:00.000Z', metodo: 'm', contagens: { no_indice: 10, lidos: 10 }, ms: 3 };
  const DB = { em: '2026-01-02T00:00:00.000Z', metodo: 'm', contagens: { no_indice: 10, lidos: 10 }, ms: 2 };
  const DUR = new Set(['ms']);
  const p8 = compararPar(8, 'evidence/p8-r-xa.json', DA, 'evidence/p8-r-xb.json', DB, opts, carimbos, selos, DUR);
  const v8 = portoes({ pares: [p8], causa: null }, { sufixoA: 'xa', sufixoB: 'xb', toleradas: [], causa: null });
  ok('positivo_o_tempo_divergente_nao_e_grandeza_medida', 'tempo_da_corrida', (p8.lista.find((d) => d.folha === 'ms') || {}).classe);
  ok('positivo_zero_grandezas_no_tempo_da_corrida', 0, p8.por_classe.grandeza_medida);
  ok('positivo_o_tempo_da_corrida_nao_exige_declaracao_nem_causa', '9/9', v8.filter((p) => p.verde).length + '/' + v8.length);
  ok('positivo_o_portao_oito_imprime_a_folha_e_os_dois_valores', 'p8/ms=3->2',
    ((v8.find((p) => p.portao === NOME8) || {}).valor.lista || []).join('+'));
  const p8s = compararPar(9, 'evidence/p9-r-xa.json', { em: DA.em, metodo: 'm', contagens: DA.contagens, ms: '3' },
    'evidence/p9-r-xb.json', { em: DB.em, metodo: 'm', contagens: DB.contagens, ms: '2' }, opts, carimbos, selos, DUR);
  const v8s = portoes({ pares: [p8s], causa: null }, { sufixoA: 'xa', sufixoB: 'xb', toleradas: [], causa: null });
  ok('negativo_duracao_que_nao_e_numero_chumba_o_oito', false, (v8s.find((p) => p.portao === NOME8) || {}).verde);
  // Uma lista comparada por identidade nunca bate, pelo que a assercao seria morta: junta-se em string, que e o que
  // o `ok` sabe comparar e o que a saida imprime como lista dos vermelhos desse par.
  ok('negativo_o_portao_oito_e_o_unico_vermelho_desse_par', 'portao_8_todo_tempo_de_corrida_divergente_e_numero',
    v8s.filter((p) => !p.verde).map((p) => p.portao).sort().join('+'));
  const p8d = compararPar(10, 'evidence/p10-r-xa.json', DA, 'evidence/p10-r-xb.json', DB, opts, carimbos, selos, new Set());
  ok('negativo_duracao_que_o_produtor_nao_declara_vira_grandeza', 'grandeza_medida', (p8d.lista.find((d) => d.folha === 'ms') || {}).classe);
  const v8d = portoes({ pares: [p8d], causa: null }, { sufixoA: 'xa', sufixoB: 'xb', toleradas: [], causa: null });
  ok('negativo_duracao_nao_declarada_pelo_produtor_chumba_o_cinco', false,
    (v8d.find((p) => p.portao === 'portao_5_nenhuma_grandeza_diverge_sem_declaracao') || {}).verde);
  // O leitor da gramatica da duracao, nas duas formas que o corpus mede (734 ficheiros, `duracao_ms` 95 vezes,
  // `ms` 22) e com os tres negativos que impedem que ele invente uma classe para o que nao e diferenca de relogio.
  ok('positivo_duracao_da_fonte_lida_com_dois_pontos', 'duracao_ms', [...duracoesDoFonte('  duracao_ms: Date.now() - t0,')].join('+'));
  ok('positivo_duracao_da_fonte_lida_com_atribuicao', 'ms', [...duracoesDoFonte('  registo.ms = Date.now() - inicio;')].join('+'));
  ok('positivo_duracao_da_fonte_lida_com_espaco_antes_do_operador', 'ms', [...duracoesDoFonte('  ms : Date.now() - t0,')].join('+'));
  ok('negativo_relogio_sem_subtracao_nao_e_duracao', 0, duracoesDoFonte('  const t = Date.now();').size);
  ok('negativo_chamada_de_relogio_sem_chave_antes_nao_inventa', 0, duracoesDoFonte('  console.log(Date.now() - t0);').size);
  ok('negativo_o_carimbo_iso_nao_e_lido_como_duracao', 0, duracoesDoFonte('  em: ' + MARCA_DE_SELO + ',').size);
  // O corpo do vermelho e a unica coisa que fica em disco quando a ronda chumba, por isso o achado tem de la
  // viver: a primeira ronda vermelha do sm107t contra o sm107v imprimiu a causa no stdout e gravou quatro chaves,
  // logo o registo comitado nao dizia a que pieza pertencia nem qual fora o delta medido. As tres faces positivas
  // (causa, pegada, so os vermelhos) e a face de nada-haver-a-explicar (a chave existe e vale null) estao medidas.
  const CORPOCOMCAUSA = { modo: 'medida', veredicto: 'P170_VERMELHO 1/8', emissor_bytes: 39604, emissor_md5: 'ec225e',
    causa: { folha: 'p241/emissor_bytes', de_a: 32776, para_b: 34230, delta: 1454, registos_a_no_indice: 1, bate: false, lista: ['evidence/p241-a-sm107t.json'] },
    portoes: [{ portao: 'portao_7', verde: false, valor: 1 }, { portao: 'portao_1', verde: true, valor: 0 }] };
  const RV = corpoVermelho(CORPOCOMCAUSA, '2026-01-03T00:00:00.000Z');
  ok('positivo_o_corpo_vermelho_carrega_a_causa_medida', 'p241/emissor_bytes|1454|1|false',
    RV.causa.folha + '|' + RV.causa.delta + '|' + RV.causa.registos_a_no_indice + '|' + RV.causa.bate);
  ok('positivo_o_corpo_vermelho_carrega_a_pegada_do_emissor', '39604|ec225e', RV.emissor_bytes + '|' + RV.emissor_md5);
  ok('positivo_o_corpo_vermelho_so_persiste_os_portoes_vermelhos', 'portao_7', RV.portoes.map((p) => p.portao).join('+'));
  const RVSEM = corpoVermelho({ modo: 'medida', veredicto: 'P170_VERMELHO 2/8', emissor_bytes: 9, emissor_md5: 'cd',
    portoes: [{ portao: 'portao_1', verde: false, valor: 0 }, { portao: 'portao_2', verde: false, valor: 0 }] }, '2026-01-04T00:00:00.000Z');
  ok('negativo_causa_por_declarar_e_null_e_a_chave_nao_desaparece', 'null|2', (RVSEM.causa === null ? 'null' : typeof RVSEM.causa) + '|' + RVSEM.portoes.length);
  // O nono portao e o eixo da atribuicao, e as quatro faces medem-se aqui: com pegada dos dois lados e igual, com
  // pegada dos dois lados e divergente, sem pegada dum lado (o vermelho real) e a classe de zero folhas. A ronda que
  // fez a pieza existir (sm109z contra sm109za, no p211) tinha divergencia de grandeza sem nenhuma dessas faces
  // registada, pelo que o delta nao se podia atribuir a regua nem ao mundo sem reler os dois ficheiros a mao.
  const NOME9 = 'portao_9_toda_divergencia_de_grandeza_ou_de_pegada_pede_a_pegada_do_emissor_dos_dois_lados';
  const OP = { sufixoA: 'xa', sufixoB: 'xb', toleradas: ['p11/contagens.no_indice', 'p12/contagens.no_indice', 'p13/contagens.no_indice'], causa: null };
  const PA = { em: '2026-01-01T00:00:00.000Z', metodo: 'm', contagens: { no_indice: 10, lidos: 10 }, emissor: { bytes: 100, md5: 'aa' } };
  const PB = { em: '2026-01-02T00:00:00.000Z', metodo: 'm', contagens: { no_indice: 15, lidos: 10 }, emissor: { bytes: 100, md5: 'aa' } };
  const p11 = compararPar(11, 'evidence/p11-r-xa.json', PA, 'evidence/p11-r-xb.json', PB, OP, carimbos, selos);
  const v9ok = portoes({ pares: [p11], causa: null }, OP);
  ok('positivo_a_divergencia_com_pegada_igual_e_atribuida_a_regua_nao_ao_mundo', 'p11=emissor_igual:g1:p0',
    ((v9ok.find((p) => p.portao === NOME9) || {}).valor.lista || []).join('+'));
  const PBSEM = { em: '2026-01-02T00:00:00.000Z', metodo: 'm', contagens: { no_indice: 15, lidos: 10 } };
  const p12 = compararPar(12, 'evidence/p12-r-xa.json', PA, 'evidence/p12-r-xb.json', PBSEM, OP, carimbos, selos);
  const v9sem = portoes({ pares: [p12], causa: null }, OP);
  ok('negativo_pegada_faltante_de_um_lado_chumba_o_nove', false, (v9sem.find((p) => p.portao === NOME9) || {}).verde);
  ok('negativo_o_sem_pegada_nomeia_o_par', 'p12', ((v9sem.find((p) => p.portao === NOME9) || {}).valor.sem_pegada || []).join('+'));
  const PBDIV = { em: '2026-01-02T00:00:00.000Z', metodo: 'm', contagens: { no_indice: 15, lidos: 10 }, emissor: { bytes: 140, md5: 'bb' } };
  const p13 = compararPar(13, 'evidence/p13-r-xa.json', PA, 'evidence/p13-r-xb.json', PBDIV, OP, carimbos, selos);
  const v9div = portoes({ pares: [p13], causa: null }, OP);
  ok('positivo_o_emissor_divergente_e_nomeado_na_lista', 'p13=emissor_diverge:g1:p2(emissor.bytes+emissor.md5)',
    ((v9div.find((p) => p.portao === NOME9) || {}).valor.lista || []).join('+'));
  // A isencao tem de ter as duas faces medidas: a folha da pegada nao pede declaracao (o contrario obrigaria a prosa
  // a justificar uma edicao de fuente), e uma medida do mundo que more dentro do mesmo objecto continua a pedir.
  ok('positivo_a_pegada_divergente_nao_pede_declaracao', 'true|2',
    (v9div.find((p) => p.portao === 'portao_5_nenhuma_grandeza_diverge_sem_declaracao') || {}).verde + '|' + p13.por_classe.pegada_do_emissor);
  const PAL = { em: '2026-01-01T00:00:00.000Z', metodo: 'm', contagens: { no_indice: 10, lidos: 10 }, emissor: { bytes: 100, md5: 'aa', registas: 4 } };
  const PBL = { em: '2026-01-02T00:00:00.000Z', metodo: 'm', contagens: { no_indice: 10, lidos: 10 }, emissor: { bytes: 100, md5: 'aa', registas: 9 } };
  const p14 = compararPar(14, 'evidence/p14-r-xa.json', PAL, 'evidence/p14-r-xb.json', PBL, { sufixoA: 'xa', sufixoB: 'xb', toleradas: [], causa: null }, carimbos, selos);
  ok('negativo_uma_medida_dentro_do_objecto_da_pegada_nao_fica_isenta', 'grandeza_medida', (p14.lista.find((d) => d.folha === 'emissor.registas') || {}).classe);
  const v14 = portoes({ pares: [p14], causa: null }, { sufixoA: 'xa', sufixoB: 'xb', toleradas: [], causa: null });
  ok('negativo_a_medida_do_objecto_da_pegada_chumba_o_cinco_e_nomeia_a_folha', 'p14/emissor.registas',
    ((v14.find((p) => p.portao === 'portao_5_nenhuma_grandeza_diverge_sem_declaracao') || {}).valor || []).join('+'));
  ok('negativo_o_portao_nove_ve_a_mesma_folha_como_grandeza', 'p14=emissor_igual:g1:p0',
    ((v14.find((p) => p.portao === NOME9) || {}).valor.lista || []).join('+'));
  // O mapa de pegadas dentro dum objecto de topo, medido nos dois sentidos. A face existe por causa da ronda das duas
  // voltas do p271 (r20261202062447 contra r20261202052727): a peca grava a propria pegada duas vezes -- no par de
  // topo e dentro de `fichas.preflight` -- e so uma delas era isenta, pelo que o portao 7 pedia causa para os bytes
  // da pieza que emite, o que nao tem positivo nenhum no predicado dele (modelo: o indice a crescer). Um filho sem a
  // forma de pegada, aqui `fichas.contagens.lidos`, tem de continuar medida do mundo a pedir declaracao e causa.
  const FICHA_A = { em: '2026-01-01T00:00:00.000Z', metodo: 'm', emissor_bytes: 100, emissor_md5: 'aa',
    fichas: { preflight: { caminho: 'scripts/p9-x.mjs', bytes: 100, md5: 'aa' }, candidata: { caminho: 'scripts/p9-y.mjs', bytes: 50, md5: 'bb' }, contagens: { lidos: 7 } } };
  const FICHA_B = { em: '2026-01-02T00:00:00.000Z', metodo: 'm', emissor_bytes: 140, emissor_md5: 'cc',
    fichas: { preflight: { caminho: 'scripts/p9-x.mjs', bytes: 140, md5: 'cc' }, candidata: { caminho: 'scripts/p9-y.mjs', bytes: 50, md5: 'bb' }, contagens: { lidos: 9 } } };
  const OP15 = { sufixoA: 'xa', sufixoB: 'xb', toleradas: [], causa: null };
  const p15 = compararPar(15, 'evidence/p15-r-xa.json', FICHA_A, 'evidence/p15-r-xb.json', FICHA_B, OP15, carimbos, selos);
  const v15 = portoes({ pares: [p15], causa: null }, OP15);
  const nome5 = 'portao_5_nenhuma_grandeza_diverge_sem_declaracao';
  const nome7 = 'portao_7_a_causa_declarada_bate_ou_nao_ha_causa_declaravel';
  ok('positivo_as_folhas_do_mapa_de_pegadas_nao_sao_grandezas', '4|1', p15.por_classe.pegada_do_emissor + '|' + p15.por_classe.grandeza_medida);
  ok('positivo_o_mapa_de_pegadas_e_nomeado_na_lista_do_nove', 'p15=emissor_diverge:g1:p4(emissor_bytes+emissor_md5+fichas.preflight.bytes+fichas.preflight.md5)',
    ((v15.find((p) => p.portao === NOME9) || {}).valor.lista || []).join('+'));
  ok('negativo_a_folha_do_mundo_dentro_do_mesmo_mapa_chumba_o_cinco', 'p15/fichas.contagens.lidos',
    ((v15.find((p) => p.portao === nome5) || {}).valor || []).join('+'));
  ok('negativo_a_folha_do_mundo_dentro_do_mesmo_mapa_pede_causa_no_sete', 'p15/fichas.contagens.lidos',
    ((((v15.find((p) => p.portao === nome7) || {}).valor) || {}).lista || []).join('+'));
  const v9zero = portoes({ pares: [p1], causa: null }, { sufixoA: 'xa', sufixoB: 'xb', toleradas: [], causa: null });
  ok('positivo_a_classe_de_zero_folhas_e_impressa_com_a_contagem', '0|0',
    (v9zero.find((p) => p.portao === NOME9) || {}).valor.pares_com_grandezas_divergentes + '|' + (v9zero.find((p) => p.portao === NOME9) || {}).valor.folhas_de_grandeza_no_total);
  // As tres faces que faltavam no corpo do vermelho, medidas contra a ronda sm109z/sm109za: o nono portao estava
  // VERDE -- era justamente o achado -- e nao entrou no registo porque o corpo so guardava os vermelhos. A pares com
  // emissor lido e pegadas confrontadas, a pares sem emissor lido (o caso dos fixtures, que nunca vem do disco) e a
  // lista dos portoes verdes. As expectativas sao literais: se o formatador mudar de forma, o caso chumba.
  const PARATR = { id: 211, produtor_lido: {
      a: { chave: 'peca', caminho: 'scripts/p211-x.mjs', no_disco: { bytes: 19711, md5: 'f229006a1111' } },
      b: { chave: 'peca', caminho: 'scripts/p211-x.mjs', no_disco: { bytes: 23838, md5: 'fce2c8d52222' } },
      mesmo_caminho: true },
    pegadas: {
      a: { emissor: { bytes: 19711, md5: 'f229006a1111', caminho_lido: 'scripts/p211-x.mjs', bate_com_o_disco: false } },
      b: { emissor: { bytes: 23838, md5: 'fce2c8d52222', caminho_lido: 'scripts/p211-x.mjs', bate_com_o_disco: true } } } };
  const RVATR = corpoVermelho({ modo: 'medida', veredicto: 'P170_VERMELHO 3/9', emissor_bytes: 9, emissor_md5: 'cd', causa: null,
    portoes: [{ portao: 'portao_2', verde: false, valor: 1 }, { portao: NOME9, verde: true, valor: { lista: ['p211=emissor_diverge:g9:p2'] } }],
    pares: [PARATR] }, '2026-01-05T00:00:00.000Z');
  const ATR0 = RVATR.atribuicao_dos_pares[0];
  ok('positivo_a_atribuicao_do_par_vive_no_registo_vermelho',
    'peca scripts/p211-x.mjs no_disco=19711:f229006a|peca scripts/p211-x.mjs no_disco=23838:fce2c8d5|true'
      + '|emissor=19711:f229006a@scripts/p211-x.mjs:bate_com_o_disco=false|emissor=23838:fce2c8d5@scripts/p211-x.mjs:bate_com_o_disco=true',
    ATR0.emissor_a + '|' + ATR0.emissor_b + '|' + ATR0.mesmo_caminho + '|' + ATR0.pegadas_a + '|' + ATR0.pegadas_b);
  ok('positivo_o_corpo_vermelho_nomeia_os_portoes_verdes', NOME9, RVATR.portoes_verdes.map((p) => p.portao).join('+'));
  ok('negativo_o_portao_verde_nao_se_mistura_com_os_vermelhos', 'portao_2', RVATR.portoes.map((p) => p.portao).join('+'));
  const RVSEMATR = corpoVermelho({ modo: 'medida', veredicto: 'P170_VERMELHO 1/9', emissor_bytes: 9, emissor_md5: 'cd', causa: null,
    portoes: [{ portao: 'portao_2', verde: false, valor: 1 }], pares: [p13] }, '2026-01-06T00:00:00.000Z');
  ok('negativo_o_par_sem_emissor_lido_declara_o_que_nao_ha',
    'sem_emissor|n_dado|emissor=100:aa@sem_caminho:bate_com_o_disco=n_dado',
    RVSEMATR.atribuicao_dos_pares[0].emissor_a + '|' + RVSEMATR.atribuicao_dos_pares[0].mesmo_caminho
      + '|' + RVSEMATR.atribuicao_dos_pares[0].pegadas_a);
  // As duas grafias com que um registo declara quem o emitiu, a terceira via derivada do nome, e os dois abortos que
  // impedem que um campo de regras seja lido como campo de emissao. O caso do p196 e o que a regua velha nao tinha:
  // ele declara `produtor` (o p169, de que le as regras) sem `programa` nem `peca`, e identidade la nao esta em
  // lugar nenhum -- esta no id do nome do registo.
  ok('positivo_as_duas_grafias_de_identidade_sao_lidas', 'programa+peca',
    [leIdentidadeDoRegisto({ programa: 'scripts/x.mjs' }, 'a', '1', () => 'scripts/p1-x.mjs').chave_lida,
      leIdentidadeDoRegisto({ peca: 'scripts/y.mjs' }, 'b', '2', () => 'scripts/p2-x.mjs').chave_lida].join('+'));
  ok('positivo_a_terceira_via_e_o_id_lido_do_nome_do_registo', 'nome_do_registo+scripts/p196-x.mjs', (() => {
    const i = leIdentidadeDoRegisto({ emissor: { bytes: 1, md5: 'a' } }, 'evidence/p196-corpus-xx.mjs', '196', () => 'scripts/p196-x.mjs');
    return i.chave_lida + '+' + i.caminho;
  })());
  ok('negativo_um_objecto_de_produtor_nao_e_tomado_como_emissor', 'scripts/p196-x.mjs',
    leIdentidadeDoRegisto({ produtor: { caminho: 'C:/p169.mjs', bytes: 1, md5: 'a' } }, 'evidence/p196-corpus-xx.mjs', '196', () => 'scripts/p196-x.mjs').caminho);
  let abId = '';
  try { leIdentidadeDoRegisto({ em: '2026-01-01T00:00:00.000Z', portoes: {} }, 'evidence/r-xa.json', '9'); } catch (e) { abId = String(e.message); }
  ok('negativo_registo_sem_grafia_de_produtor_aborta_com_as_chaves', 'aborda', abId.indexOf('ABORTA') === 0 && abId.indexOf('portoes') >= 0 ? 'aborda' : 'nao');
  let abCam = '';
  try { leIdentidadeDoRegisto({ peca: { caminho: 'C:/z.mjs' } }, 'evidence/r-xb.json', '9'); } catch (e) { abCam = String(e.message); }
  ok('negativo_identidade_que_nao_e_texto_nao_e_lida_como_caminho', 'aborda', abCam.indexOf('ABORTA') === 0 && abCam.indexOf('peca') >= 0 ? 'aborda' : 'nao');
  // A derivacao pelo nome mede-se no disco deste repo, com o id desta propia pieza (positivo) e com um id que nao
  // existe (aborta) e um que tem varios candidatos (aborta tambem) -- sem os tres, a via nova seria fe por suposicao.
  const raizFix = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
  ok('positivo_a_derivacao_do_nome_resolve_neste_repo', true, caminhoDaPecePeloNome(raizFix, '170', 'evidence/p170-x.json').indexOf('p170-conferencia-de-duas-corridas.mjs') > 0);
  let abDeriva = '';
  try { caminhoDaPecePeloNome(raizFix, '999999', 'evidence/p999999-x.json'); } catch (e) { abDeriva = String(e.message); }
  ok('negativo_id_sem_peza_aborta_com_a_lista', 'aborda', abDeriva.indexOf('nenhum') >= 0 ? 'aborda' : 'nao');
  let abFamilia = '';
  try { caminhoDaPecePeloNome(raizFix, 'pacote', 'evidence/pacote-x.json'); } catch (e) { abFamilia = String(e.message); }
  ok('negativo_familia_sem_id_numerico_aborta_em_vez_de_adivinhar', 'aborda', abFamilia.indexOf('ABORTA') === 0 ? 'aborda' : 'nao');
  // O leitor da pegada, nas duas grafias medidas e com o negativo que o impede de inventar uma pegada a partir duma
  // chave solta (`emissor_bytes` sem `emissor_md5` nao e pegada nenhuma). O caminho que cada pegada nomeia e a
  // metade que diz DE QUEM e a cifra: um registo pode declarar a pegada doutro ficheiro que le, e la a regua do
  // portao 9 nao pode chamar-lhe «a pieza mudou».
  ok('positivo_a_pegada_em_par_de_chaves_e_lida', 'emissor:100:aa/par', (() => {
    const m = lePegadasDoRegisto({ emissor_bytes: 100, emissor_md5: 'aa' });
    return serializaPegadas(m) + '/' + m.emissor.grafia;
  })());
  ok('positivo_a_pegada_em_objecto_e_lida', 'emissor:100:aa/objecto', (() => {
    const m = lePegadasDoRegisto({ emissor: { arquivo: 'scripts/portao-indice.mjs', bytes: 100, md5: 'aa' } });
    return serializaPegadas(m) + '/' + m.emissor.grafia;
  })());
  ok('negativo_par_incompleto_de_pegada_nao_inventa', '', serializaPegadas(lePegadasDoRegisto({ emissor_bytes: 100, emissor_md5: 7 })));
  ok('positivo_a_pegada_em_par_dentro_dum_objecto_e_lida', 'instrumento.emissor:100:aa/par', (() => {
    const m = lePegadasDoRegisto({ instrumento: { emissor_bytes: 100, emissor_md5: 'aa' } });
    return serializaPegadas(m) + '/' + m['instrumento.emissor'].grafia;
  })());
  ok('positivo_o_par_dentro_dum_objecto_nomeia_as_quatro_folhas_chatadas',
    'instrumento.emissor_arquivo|instrumento.emissor_bytes|instrumento.emissor_caminho|instrumento.emissor_md5',
    [...folhasDaPegada(lePegadasDoRegisto({ instrumento: { emissor_bytes: 100, emissor_md5: 'aa' } }))].sort().join('|'));
  ok('positivo_o_objecto_de_bytes_md5_dentro_dum_objecto_e_lida', 'emissor.produto:100:aa/objecto', (() => {
    const m = lePegadasDoRegisto({ emissor: { produto: { bytes: 100, md5: 'aa' } } });
    return serializaPegadas(m) + '/' + m['emissor.produto'].grafia;
  })());
  ok('negativo_par_incompleto_dentro_dum_objecto_nao_inventa', '',
    serializaPegadas(lePegadasDoRegisto({ instrumento: { emissor_bytes: 100 } })));
  ok('positivo_a_pegada_objecto_nomeia_o_ficheiro_que_declara', 'scripts/portao-indice.mjs',
    lePegadasDoRegisto({ emissor: { arquivo: 'scripts/portao-indice.mjs', bytes: 100, md5: 'aa' } }, 'C:/repo/scripts/p125-x.mjs').emissor.caminho_lido);
  ok('positivo_a_pegada_de_par_sem_caminho_recaiu_no_emissor', 'C:/repo/scripts/p211-x.mjs',
    lePegadasDoRegisto({ emissor_bytes: 100, emissor_md5: 'aa' }, 'C:/repo/scripts/p211-x.mjs').emissor.caminho_lido);
  ok('negativo_a_pegada_sem_caminho_e_sem_emissor_nao_inventa', 'null+null',
    lePegadasDoRegisto({ emissor_bytes: 100, emissor_md5: 'aa', produtor: { caminho: 'C:/p169.mjs', bytes: 5, md5: 'b' } }).emissor.caminho_lido + '+' +
      (lePegadasDoRegisto({ emissor_bytes: 100, emissor_md5: 'aa' }).produtor || 'null'));
  // As tres caras de `bate_com_o_disco`, medidas no ficheiro desta propia pieza. A do meio e a que o p133 produzia:
  // oito letras certas num campo chamado emissor_md5. Devolver `false` para ela nao tinha positivo possivel --
  // nenhuma declaracao truncada poderia jamais bater com o digesto inteiro -- e acusava de fonte mudado o que era
  // apenas declaracao mais curta. As letras declaradas passam a dizer-se na cara, e o `false` fica só para o
  // digesto que nao e o do ficheiro nomeado ou para os bytes que nao batem.
  ok('positivo_a_pegada_declarada_inteira_bate_com_o_disco', 'true', caraDaPegadaNoDisco('inteira'));
  ok('positivo_a_pegada_declarada_so_em_prefixo_e_nomeia_as_letras', 'so_prefixo_de_8', caraDaPegadaNoDisco('prefixo'));
  ok('negativo_a_pegada_que_nao_e_o_fonte_nomeado_devolve_false', 'false', caraDaPegadaNoDisco('estranho'));
  ok('negativo_os_bytes_que_nao_batem_devolve_false_mesmo_com_digesto_bom', 'false', caraDaPegadaNoDisco('bytes'));
  return casos;
}

function portoesDeFixtures(casos) {
  const saida = [];
  const chk = (nome, verde, valor) => saida.push({ portao: nome, verde: !!verde, valor: valor });
  const maus = casos.filter((c) => !c.bate).map((c) => c.nome);
  const positivos = casos.filter((c) => c.nome.indexOf('positivo') === 0);
  const negativos = casos.filter((c) => c.nome.indexOf('negativo') === 0);
  chk('fixture_todos_os_casos_batiram', maus.length === 0, { corridos: casos.length, batidas: casos.length - maus.length, maus: maus });
  chk('fixture_ha_positivos_e_negativos', positivos.length > 0 && negativos.length > 0, { positivos: positivos.length, negativos: negativos.length });
  chk('fixture_as_quatro_faces_da_causa_estao_las', ['positivo_causa_bate_contagem_igual', 'negativo_causa_com_outro_sufixo_nao_bate',
    'negativo_causa_contagem_menor_nao_bate', 'negativo_causa_contagem_maior_nao_bate'].every((n) => casos.find((c) => c.nome === n).bate), 4);
  // O rotulo dizia oito portoes e o valor imprimia cinco: o predicado julga cinco casos nomeados, nao oito
  // portoes. Um nome que promete mais do que a clausula mede e a face ja registada noutros ciclos, pelo que e o
  // rotulo que se troca pelo que a clausula efetivamente conta, e o valor continua a ser o numero de casos.
  chk('fixture_os_cinco_casos_das_faces_dos_portoes_estao_las',
    ['positivo_os_nove_portoes_verdes_neste_par', 'negativo_grandeza_sem_declaracao_chumba_o_cinco',
      'negativo_declaracao_que_nao_divergiu_chumba_o_seis', 'negativo_folha_so_num_lado_chumba_o_dois',
      'negativo_produtor_sem_carimbo_aborta'].every((n) => casos.find((c) => c.nome === n).bate), 5);
  // A quarta classe tem de ter as duas faces medida cada uma: o verde de quem declara a chave e a usa, e os tres
  // vermelhos que a regua nao pode deixar passar (duracao que nao e numero, chave nao declarada, leitor que inventa).
  chk('fixture_o_tempo_da_corrida_tem_positivo_e_negativo',
    ['positivo_o_tempo_divergente_nao_e_grandeza_medida', 'positivo_zero_grandezas_no_tempo_da_corrida',
      'positivo_o_tempo_da_corrida_nao_exige_declaracao_nem_causa', 'positivo_o_portao_oito_imprime_a_folha_e_os_dois_valores',
      'negativo_duracao_que_nao_e_numero_chumba_o_oito', 'negativo_o_portao_oito_e_o_unico_vermelho_desse_par',
      'negativo_duracao_nao_declarada_pelo_produtor_chumba_o_cinco', 'positivo_duracao_da_fonte_lida_com_dois_pontos',
      'positivo_duracao_da_fonte_lida_com_atribuicao', 'positivo_duracao_da_fonte_lida_com_espaco_antes_do_operador',
      'negativo_relogio_sem_subtracao_nao_e_duracao', 'negativo_chamada_de_relogio_sem_chave_antes_nao_inventa',
      'negativo_o_carimbo_iso_nao_e_lido_como_duracao']
      .every((n) => casos.find((c) => c.nome === n).bate), 13);
  chk('fixture_a_ausencia_de_causa_tem_as_duas_faces',
    ['positivo_ronda_sem_folha_numeric_divergente_nao_exige_causa', 'positivo_o_ramo_de_zero_folhas_e_impresso_com_a_lista',
      'negativo_folha_numeric_divergente_sem_causa_chumba_o_sete', 'negativo_o_ramo_de_causa_por_declarar_nomeia_a_folha']
      .every((n) => casos.find((c) => c.nome === n).bate), 4);
  // A familia do corpo vermelho, com o faltante nomeado em vez dum numero: um chk cujo valor so conta casos nao
  // localiza qual deles caiu, e foi assim que o registo vermelho ficou mudo durante trinta e um ciclos.
  const NOMESDOCORPO = ['positivo_o_corpo_vermelho_carrega_a_causa_medida', 'positivo_o_corpo_vermelho_carrega_a_pegada_do_emissor',
    'positivo_o_corpo_vermelho_so_persiste_os_portoes_vermelhos', 'negativo_causa_por_declarar_e_null_e_a_chave_nao_desaparece',
    'positivo_a_atribuicao_do_par_vive_no_registo_vermelho', 'positivo_o_corpo_vermelho_nomeia_os_portoes_verdes',
    'negativo_o_portao_verde_nao_se_mistura_com_os_vermelhos', 'negativo_o_par_sem_emissor_lido_declara_o_que_nao_ha'];
  const semCorpo = NOMESDOCORPO.filter((n) => { const c = casos.find((x) => x.nome === n); return !c || !c.bate; });
  chk('fixture_o_corpo_vermelho_persiste_o_achado', semCorpo.length === 0, { casos: NOMESDOCORPO.length, faltam: semCorpo });
  chk('fixture_a_leitura_da_fonte_e_o_nome_do_registo_disparam',
    ['positivo_leitura_de_carimbo_da_fonte', 'positivo_duas_chaves_na_mesma_linha_fica_a_do_selo',
      'negativo_linha_sem_chave_antes_do_selo_nao_inventa', 'negativo_fonte_sem_carimbo_da_conjunto_vazio',
      'positivo_nome_de_registo_interpretado', 'negativo_txt_nao_e_registo',
      'positivo_nome_de_familia_declarada_e_pareado', 'negativo_familia_nao_declarada_deixa_o_nome_fora_da_ronda',
      'negativo_familia_declarada_com_sufixo_impossivel_nao_entra', 'negativo_nome_so_com_a_familia_nao_pareia_consigo']
      .every((n) => casos.find((c) => c.nome === n).bate), 10);
  chk('fixture_a_ordem_dos_pares_tem_positivo_e_negativo',
    ['positivo_ordem_dos_ids_numericos_e_por_valor', 'positivo_ordem_das_familias_e_por_nome_depois_dos_numericos',
      'negativo_a_regra_lexicografica_nao_e_a_dos_numericos']
      .every((n) => casos.find((c) => c.nome === n).bate), 3);
  // A familia do nono portao e da leitura da identidade, com o faltante nomeado em vez dum numero: o numero de
  // casos so se le no valor do chk (a lista nomeada e a fonte dele), nunca num digito dactilografado aqui. As faces
  // sao as do portao (igual, divergente, sem pegada dum lado, zero folhas) e as do leitor (a cada grafia da pegada o
  // seu caso positivo, a via derivada do nome, os quatro abortos que a cercam e as tres grafias de caminho de pegada).
  const NOMESDONOVE = ['positivo_a_divergencia_com_pegada_igual_e_atribuida_a_regua_nao_ao_mundo',
    'negativo_pegada_faltante_de_um_lado_chumba_o_nove', 'negativo_o_sem_pegada_nomeia_o_par',
    'positivo_o_emissor_divergente_e_nomeado_na_lista', 'positivo_a_pegada_divergente_nao_pede_declaracao',
    'negativo_uma_medida_dentro_do_objecto_da_pegada_nao_fica_isenta',
    'negativo_a_medida_do_objecto_da_pegada_chumba_o_cinco_e_nomeia_a_folha',
    'negativo_o_portao_nove_ve_a_mesma_folha_como_grandeza',
    'positivo_a_classe_de_zero_folhas_e_impressa_com_a_contagem',
    'positivo_as_duas_grafias_de_identidade_sao_lidas', 'positivo_a_terceira_via_e_o_id_lido_do_nome_do_registo',
    'negativo_um_objecto_de_produtor_nao_e_tomado_como_emissor',
    'negativo_registo_sem_grafia_de_produtor_aborta_com_as_chaves',
    'negativo_identidade_que_nao_e_texto_nao_e_lida_como_caminho', 'positivo_a_derivacao_do_nome_resolve_neste_repo',
    'negativo_id_sem_peza_aborta_com_a_lista', 'negativo_familia_sem_id_numerico_aborta_em_vez_de_adivinhar',
    'positivo_a_pegada_em_par_de_chaves_e_lida', 'positivo_a_pegada_em_objecto_e_lida',
    'negativo_par_incompleto_de_pegada_nao_inventa', 'positivo_o_objecto_de_bytes_md5_dentro_dum_objecto_e_lida',
    'positivo_a_pegada_objecto_nomeia_o_ficheiro_que_declara',
    'positivo_a_pegada_de_par_sem_caminho_recaiu_no_emissor', 'negativo_a_pegada_sem_caminho_e_sem_emissor_nao_inventa'];
  const semNove = NOMESDONOVE.filter((n) => { const c = casos.find((x) => x.nome === n); return !c || !c.bate; });
  chk('fixture_a_atribuicao_por_emissor_tem_as_faces_e_o_leitor_las', semNove.length === 0,
    { casos: NOMESDONOVE.length, faltam: semNove });
  // Familia do espelho da ronda, com as quatro faces antigas e as tres novas da etiqueta nua: sem lista nomeada, o
  // vermelho de um caso caido so se via no agregado de todos os casos, e o digito do chk diria «quantos», nao «qual».
  const NOMESDOESPELHO = ['positivo_o_caminho_do_par_e_espelho', 'positivo_o_selo_alheio_e_espelho',
    'positivo_a_prosa_que_nomeia_a_ronda_e_espelho', 'positivo_zero_grandezas_no_espelho',
    'positivo_sufixo_nuo_na_raiz_e_espelho', 'positivo_sufixo_nuo_em_folha_aninhada_e_espelho',
    'positivo_zero_grandezas_no_sufixo_nuo', 'negativo_um_lado_fora_da_ronda_continua_grandeza',
    'negativo_o_par_fora_da_ronda_chumba_o_cinco'];
  const semEspelho = NOMESDOESPELHO.filter((n) => { const c = casos.find((x) => x.nome === n); return !c || !c.bate; });
  chk('fixture_o_espelho_da_ronda_tem_as_faces_do_caminho_e_da_etiqueta_nua', semEspelho.length === 0,
    { casos: NOMESDOESPELHO.length, faltam: semEspelho });
  return saida;
}

const opts = argvPara();
const capt = [];
const say = (s) => { capt.push(s); console.log(s); };
const eu = readFileSync(fileURLToPath(import.meta.url), 'utf8');
const corpoPatch = { emissor_bytes: Buffer.byteLength(eu, 'utf8'), emissor_md5: createHash('md5').update(eu).digest('hex') };
say('emissor_bytes=' + corpoPatch.emissor_bytes + ' emissor_md5=' + corpoPatch.emissor_md5);
let corpo;
if (opts.fixtures) {
  const casos = fixtures();
  const ps = portoesDeFixtures(casos);
  corpo = { modo: 'fixtures', casos: casos, portoes: ps };
  const vermelhos = ps.filter((p) => !p.verde);
  corpo.veredicto = vermelhos.length === 0 ? 'P170_FIXTURES_OK ' + ps.length + '/0 · ' + casos.length + ' casos' : 'P170_FIXTURES_VERMELHO ' + vermelhos.length + '/' + ps.length;
  for (const c of casos) say('  ' + c.nome + ' esperado=' + JSON.stringify(c.esperado) + ' obtido=' + JSON.stringify(c.obtido) + ' bate=' + c.bate);
  for (const p of ps) say('PORTAO ' + p.portao + ' = ' + (p.verde ? 'VERDE' : 'VERMELHO') + ' ' + JSON.stringify(p.valor));
} else {
  if (!opts.sufixoA || !opts.sufixoB) throw new Error('ABORTA: passe os dois sufixos de ronda');
  opts.raiz = opts.raiz || execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
  corpo = medir(opts);
  for (const p of corpo.pares) {
    say(p.id + ' a=' + p.caminho_a + ' b=' + p.caminho_b + ' folhas=' + p.folhas_a + '/' + p.folhas_b + ' uniao=' + p.uniao_de_folhas +
      ' divergentes=' + p.divergentes + ' carimbo=' + p.por_classe.carimbo_de_corrida + ' espelho=' + p.por_classe.espelho_da_ronda +
      ' tempo=' + p.por_classe.tempo_da_corrida + ' pegada=' + p.por_classe.pegada_do_emissor + ' grandeza=' + p.por_classe.grandeza_medida + ' sem_par=' + (p.so_em_a.length + p.so_em_b.length) +
      ' carimbos_do_produtor=' + p.carimbos_lidos_do_produtor.join('+') + ' duracoes_do_produtor=' + p.duracoes_lidas_do_produtor.join('+'));
    for (const d of p.lista) say('   ' + d.classe + ' ' + d.folha + ' :: ' + JSON.stringify(d.a) + ' -> ' + JSON.stringify(d.b));
    // A atribuicao le-se aqui, nao na minha memoria: que fonte emitiu cada lado e se a pegada que cada registo
    // declara ainda e a do ficheiro que ele nomeia. `bate_com_o_disco=false` significa que o fonte mudou depois de
    // o registo se ter escrito -- o caso legitimo dum par medido antes e depois dum reparo da regua.
    const at = atribuicaoDoPar(p);
    say('   EMISSOR ' + at.id + ' a=' + at.emissor_a + ' b=' + at.emissor_b + ' mesmo_caminho=' + at.mesmo_caminho);
    say('   PEGADAS ' + at.id + ' a[' + at.pegadas_a + '] b[' + at.pegadas_b + ']');
  }
  if (corpo.causa) {
    say('causa folha=' + corpo.causa.folha + ' de=' + corpo.causa.de_a + ' para=' + corpo.causa.para_b + ' delta=' + corpo.causa.delta +
      ' registos_a_no_indice=' + corpo.causa.registos_a_no_indice + ' bate=' + corpo.causa.bate);
    for (const c of corpo.causa.lista) say('   no_indice: ' + c);
  }
  for (const p of corpo.portoes) say('PORTAO ' + p.portao + ' = ' + (p.verde ? 'VERDE' : 'VERMELHO') + ' ' + JSON.stringify(p.valor));
}
corpo.emissor_bytes = corpoPatch.emissor_bytes;
corpo.emissor_md5 = corpoPatch.emissor_md5;
say('VEREDICTO ' + corpo.veredicto);
const vermelhos = corpo.portoes.filter((p) => !p.verde);
if (vermelhos.length > 0) {
  if (!opts.captura) throw new Error('ABORTA: toda corrida precisa de --captura, senao o vermelho fica sem nome proprio -- ' + corpo.veredicto);
  const destino = opts.captura + '-VERMELHO.json';
  if (existsSync(destino)) throw new Error('ABORTA: o registo vermelho desta modalidade ja existe, passe --captura com nome novo -- ' + destino);
  writeFileSync(destino, JSON.stringify(corpoVermelho(corpo, new Date().toISOString()), null, 1), 'utf8');
  throw new Error('ABORTA: ' + corpo.veredicto + ' -- registo vermelho em ' + destino);
}
if (!opts.captura) throw new Error('ABORTA: toda corrida precisa de --captura, senao o veredicto fica so no stdout');
if (existsSync(opts.captura)) throw new Error('ABORTA: a captura ja existe, use sufixo novo -- ' + opts.captura);
corpo.em = new Date().toISOString();
const partes = opts.captura.split('/');
const dir = partes.slice(0, partes.length - 1).join('/');
if (dir && !existsSync(dir)) mkdirSync(dir, { recursive: true });
writeFileSync(opts.captura, JSON.stringify(corpo, null, 1), 'utf8');
say('registro_guardado=' + opts.captura);
