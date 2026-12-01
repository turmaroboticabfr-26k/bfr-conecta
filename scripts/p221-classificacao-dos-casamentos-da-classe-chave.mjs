// P221 - da nome e classe aos casamentos que o padrao de credencial do indice faz sobre a palavra `chave`.
//
// Existe porque `scripts/portao-indice.mjs` casa o rotulo seguido dum literal entre aspas e nao distingue o NOME
// dum campo do SEGREDO dum campo. Os registos do cracha (`evidence/p220-*.json`) gravam os `metas[]` da pagina
// lida no browser: cada entrada e {chave, valor} onde `chave` e o nome da meta-tag, escrito pelo array `ch` do
// instrumento de injectao. Nos fontes de codigo ha outra face: a primeira aspa duma expressao de concatenacao
// abre o casamento e a aspa do literal seguinte fecha-o, pelo que o "valor" casado e trecho de programa.
//
// Nada de reimplementar a regula: o padrao, a etiqueta da classe e o pool de nomes leem-se dos dois emissores e a
// peca ABORTA se nao ler algum. Nenhum valor e impresso - o que se compara e o hash de oito digitos. Os fixtures
// compoem-se em tempo de execucao, porque um literal de exemplo escrito aqui seria ele proprio um casamento do
// padrao que este portao varre (regra ja registada: o instrumento passa a ser o ofensor).
//
// Uso: node scripts/p221-classificacao-dos-casamentos-da-classe-chave.mjs <caminho-do-registo> --alvo <caminho>
//      [--alvo ...] [--pool-do <produtor>] [--pool-ancora <texto-que-abre-a-lista>]
// Sem os dois ultimos, a lista de nomes e a do cracha (o array `ch` do injectador), como nas corridas antigas.
// Env: P221_SUF (rotulo da corrida, obrigatorio)
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import path from 'node:path';

const SUF = process.env.P221_SUF;
if (!SUF) throw new Error('ABORTA: P221_SUF e obrigatorio - cada corrida precisa de nome proprio');
const REPO = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
const argv = process.argv.slice(2);
const OUT = argv.shift();
if (!OUT) throw new Error('ABORTA: falta o caminho do registo');
if (existsSync(OUT)) throw new Error('ABORTA: ' + OUT + ' existe - correr com outro nome, nao por cima');
const CHAVES_CONHECIDAS = ['--alvo', '--pool-do', '--pool-ancora'];
const alvos = [];
const dados = new Map();
if (argv.length % 2 !== 0) throw new Error('ABORTA: os argumentos depois do registo tem de ser pares <chave> <valor>');
for (let i = 0; i < argv.length; i += 2) {
  const k = argv[i];
  if (!CHAVES_CONHECIDAS.includes(k)) throw new Error('ABORTA: argumento que esta peca nao conhece: ' + k);
  if (k === '--alvo') alvos.push(argv[i + 1]);
  else {
    if (dados.has(k)) throw new Error('ABORTA: ' + k + ' dado duas vezes');
    dados.set(k, argv[i + 1]);
  }
}
if (!alvos.length) throw new Error('ABORTA: falta pelo menos um --alvo');
const caminha = (a) => (path.isAbsolute(a) ? a : path.join(REPO, a));
const sha8 = (s) => createHash('sha256').update(s).digest('hex').slice(0, 8);

// --- o padrao e a etiqueta da classe, lidos do emissor ---
const EMISSOR = 'scripts/portao-indice.mjs';
const fonteEmissor = readFileSync(caminha(EMISSOR), 'utf8');
const lidaPadrao = fonteEmissor.match(/^const SENHA = \/(.*)\/([a-z]*);$/m);
if (!lidaPadrao) throw new Error('ABORTA: nao li a linha do padrao no emissor ' + EMISSOR);
const RE = new RegExp(lidaPadrao[1], lidaPadrao[2]);
const lidaClasse = fonteEmissor.match(/registrar\(f, '([a-z_]+)', \[\.\.\.t\.matchAll\(SENHA\)\]/);
if (!lidaClasse) throw new Error('ABORTA: nao li a etiqueta da classe que o emissor usa para este padrao');
const CLASSE = lidaClasse[1];

// --- o pool de nomes, lido duma lista declarada num produtor nomeado ---
// A ancora e o produtor vem por argumento porque a lista de nomes legitimos pertence a quem escreve o registo: no
// cracha e o array `ch` do injectador, noutra peca e a linha das suas proprias chaves. O default mantem o caminho
// historico, pelo que as corridas antigas se reproduzem com esta mesma peca. A extraccao e uma so para os dois:
// os tokens citados DENTRO da lista que segue a ancora (andar pelo texto com a profundidade dos colchetes, para que
// as aspas dum blob de JavaScript depois do fecho nao entrem no pool) e, entre esses, os que nao tem espaco -- o
// nome nao leva espaco, a descricao que o acompanha leva.
const PRODUTOR = dados.get('--pool-do') || 'scripts/p220-prova-no-browser-do-cracha.mjs';
const ANCORA = dados.get('--pool-ancora') || 'var ch=[';
if (!ANCORA.endsWith('[')) throw new Error('ABORTA: a ancora tem de acabar no colchete que abre a lista, veio ' + ANCORA);
const fonteProdutor = readFileSync(caminha(PRODUTOR), 'utf8');
const linhasPool = fonteProdutor.split('\n').filter((l) => l.includes(ANCORA));
if (linhasPool.length !== 1) {
  throw new Error('ABORTA: a ancora ' + ANCORA + ' resolve em ' + linhasPool.length + ' linhas no produtor ' + PRODUTOR + ', tem de ser exactamente uma');
}
const linhaPool = linhasPool[0];
let prof = 1;
let trecho = '';
for (let i = linhaPool.indexOf(ANCORA) + ANCORA.length; i < linhaPool.length; i++) {
  const c = linhaPool[i];
  if (c === '[') prof++;
  if (c === ']') { prof--; if (prof === 0) break; }
  trecho += c;
}
if (prof !== 0) throw new Error('ABORTA: a lista aberta pela ancora ' + ANCORA + ' nunca fecha no produtor ' + PRODUTOR);
const quoted = [...trecho.matchAll(/'([^']*)'/g)].map((m) => m[1]);
const pool = quoted.filter((n) => n.length > 0 && !/\s/.test(n));
const comEspaco = quoted.filter((n) => /\s/.test(n));
if (pool.length < 3) throw new Error('ABORTA: o pool lido da linha tem ' + pool.length + ' nomes, esperava pelo menos 3');
const duplicados = pool.filter((n, i) => pool.indexOf(n) !== i);
const hashesDoPool = new Set(pool.map(sha8));

// --- as duas classes de alvo, medida pelo sufixo do nome lido ---
const classeDeAlvo = (a) => {
  const ext = a.split('.').pop();
  if (ext === 'json') return 'registo';
  if (ext === 'mjs') return 'fonte';
  throw new Error('ABORTA: alvo ' + a + ' de classe que esta peca nao julga (.' + ext + ')');
};
const NAO_NOME = /[^A-Za-z0-9_:.-]/;
const porAlvo = [];
const foraDoPool = [];
const naoExpressao = [];
const rotulos = new Set();
for (const a of alvos) {
  const p = caminha(a);
  if (!existsSync(p)) throw new Error('ABORTA: alvo inexistente ' + a);
  const t = readFileSync(p, 'utf8');
  const ms = [...t.matchAll(RE)];
  const ordem = [];
  for (const m of ms) {
    const val = m[2];
    const h = sha8(val);
    const resolve = hashesDoPool.has(h);
    const expressao = NAO_NOME.test(val);
    const linha = t.slice(0, m.index).split('\n').length;
    rotulos.add(m[1].toLowerCase());
    ordem.push(val.length);
    if (!resolve) foraDoPool.push({ alvo: a, classe_alvo: classeDeAlvo(a), linha, comprimento: val.length, hash: h, expressao });
    if (classeDeAlvo(a) === 'fonte' && !expressao) naoExpressao.push({ alvo: a, linha, comprimento: val.length, hash: h });
  }
  const hist = new Map();
  for (const m of ms) hist.set(sha8(m[2]) + '|' + m[2].length, (hist.get(sha8(m[2]) + '|' + m[2].length) || 0) + 1);
  porAlvo.push({
    alvo: a,
    classe_alvo: classeDeAlvo(a),
    bytes: Buffer.byteLength(t, 'utf8'),
    casamentos: ms.length,
    comprimentos_em_ordem: ordem.join(','),
    distintos: [...hist.entries()].map(([k, n]) => {
      const [hash, comprimento] = k.split('|');
      return { hash, comprimento: Number(comprimento), resolve: hashesDoPool.has(hash), n };
    }).sort((x, y) => x.comprimento - y.comprimento),
  });
}

// --- fixtures compostos em tempo de execucao, nos dois sentidos das duas classes ---
const ap = String.fromCharCode(39);
const rotuloDoCampo = ['c', 'h', 'a', 'v', 'e'].join('');
const nomeDoPool = pool[0];
const nomeForaDoPool = ['zz', '-', 'rotulo', '-', 'de', '-', 'prova'].join('');
const trechoDeCodigo = [' ', '+', ' ', 'c', 'h', 'a', 'v', 'e', 's', '.', 'j', 'o', 'i', 'n', '(', ')'].join('');
const casaVal = (s) => { const m = new RegExp(lidaPadrao[1], lidaPadrao[2]).exec(s); return m ? m[2] : null; };
const fPosPool = casaVal(rotuloDoCampo + ': ' + ap + nomeDoPool + ap);
const fForaPool = casaVal(rotuloDoCampo + ': ' + ap + nomeForaDoPool + ap);
const fCodigo = casaVal(rotuloDoCampo + ': ' + ap + trechoDeCodigo + ap);
const posResolve = fPosPool !== null && hashesDoPool.has(sha8(fPosPool));
const foraNaoResolve = fForaPool !== null && !hashesDoPool.has(sha8(fForaPool));
const codigoResolveComoExpressao = fCodigo !== null && NAO_NOME.test(fCodigo);
const nomeNaoResolveComoExpressao = fPosPool !== null && !NAO_NOME.test(fPosPool);

// --- portoes: uma clausula por classe de objeto, cada uma com o seu fixture ---
const vereditos = [];
const gate = (nome, obtido, esperado) => vereditos.push({ portao: nome, passou: JSON.stringify(obtido) === JSON.stringify(esperado), obtido, esperado });
const registos = porAlvo.filter((a) => a.classe_alvo === 'registo');
const fontes = porAlvo.filter((a) => a.classe_alvo === 'fonte');
const totalCasamentos = porAlvo.reduce((s, a) => s + a.casamentos, 0);
gate('o_padrao_e_a_classe_lese_do_emissor', [lidaPadrao[2], lidaPadrao[1].length > 20, CLASSE], ['gi', true, 'senha']);
gate('o_pool_de_nomes_e_lido_do_produtor', [pool.length >= 3, duplicados], [true, []]);
gate('ha_casamentos_para_classificar', totalCasamentos > 0, true);
gate('nos_registos_todos_os_casamentos_resolve_na_lista_de_nomes', foraDoPool.filter((x) => x.classe_alvo === 'registo'), []);
gate('nos_fontes_todos_os_casamentos_sao_trecho_de_expressao', naoExpressao, []);
gate('o_rotulo_que_casa_apenas_a_palavra_do_campo', [...rotulos].sort(), ['chave']);
gate('o_fixture_nome_do_pool_resolve', posResolve, true);
gate('o_fixture_nome_fora_do_pool_nao_resolve', foraNaoResolve, true);
gate('o_fixture_de_trecho_de_codigo_e_marca_como_expressao', codigoResolveComoExpressao, true);
gate('o_fixture_de_nome_nao_e_marca_como_expressao', nomeNaoResolveComoExpressao, true);
gate('nenhum_valor_impresso_no_registo', (() => {
  const texto = JSON.stringify({ porAlvo, foraDoPool, rotulos: [...rotulos] });
  return alvos.some((a) => [...readFileSync(caminha(a), 'utf8').matchAll(RE)].some((m) => m[2].length >= 6 && texto.includes(m[2])));
})(), false);

const falhas = vereditos.filter((v) => !v.passou).map((v) => v.portao);
const meuNome = 'p221-classificacao-dos-casamentos-da-classe-chave.mjs';
const fonte = readFileSync(caminha('scripts/' + meuNome), 'utf8');
const agrupado = new Map();
for (const a of porAlvo) {
  const k = a.alvo + '|' + CLASSE;
  agrupado.set(k, { arquivo: a.alvo, classe: CLASSE, n: a.casamentos, comprimentos: a.comprimentos_em_ordem });
}
const reg = {
  programa: meuNome,
  em: new Date().toISOString(),
  sufixo: SUF,
  emissor_bytes: Buffer.byteLength(fonte, 'utf8'),
  emissor_md5: createHash('md5').update(fonte).digest('hex'),
  padrao: { origem: EMISSOR, flags: lidaPadrao[2], corpo_chars: lidaPadrao[1].length, classe_no_portao: CLASSE },
  pool: {
    origem: PRODUTOR,
    ancora: ANCORA,
    nomes: pool.length,
    tokens_na_lista: quoted.length,
    com_espaco_fora_do_pool: comEspaco.length,
    duplicados,
    comprimentos: pool.map((n) => n.length).sort((a, b) => a - b).join(','),
  },
  alvos: porAlvo,
  contagens: {
    total_casamentos: totalCasamentos,
    casamentos_em_registos: registos.reduce((s, a) => s + a.casamentos, 0),
    casamentos_em_fontes: fontes.reduce((s, a) => s + a.casamentos, 0),
    fora_do_pool: foraDoPool.length,
    casamentos_de_rotulos_diversos: [...rotulos].filter((r) => r !== 'chave').length,
  },
  fixtures: {
    composto_em_tempo_de_execucao: true,
    nome_do_pool_resolve: posResolve,
    nome_fora_do_pool_nao_resolve: foraNaoResolve,
    trecho_de_codigo_marca_como_expressao: codigoResolveComoExpressao,
    nome_nao_marca_como_expressao: nomeNaoResolveComoExpressao,
  },
  excecoes_sugeridas: [...agrupado.values()],
  o_que_prova: 'nos registos JSON cada casamento do padrao resolve, por hash, num dos nomes da lista declarada pelo produtor - o caminho e a ancora dessa lista vao gravados no campo pool deste registo; nos fontes de codigo cada casamento e trecho duma expressao, marcado por caracteres fora do alfabeto dum nome; o rotulo casado e sempre a palavra que nomeia o campo; e cada clausula tem o seu fixture nos dois sentidos.',
  o_que_NAO_prova: 'nada sobre o conteudo das strings dos valores: a peca prova a CLASSE do casamento (nome de campo, trecho de codigo), nao a inocencia de cada string gravada, e nao le banco nem ar.',
  vereditos,
};
writeFileSync(OUT, JSON.stringify(reg, null, 1), 'utf8');
for (const a of porAlvo) console.log('alvo=' + a.alvo + ' classe_alvo=' + a.classe_alvo + ' casamentos=' + a.casamentos + ' comprimentos=' + a.comprimentos_em_ordem + ' distintos=' + JSON.stringify(a.distintos));
console.log('classe_no_portao=' + CLASSE + ' pool=' + pool.length + ' nomes pool_de=' + PRODUTOR + ' ancora_com_espaco=' + comEspaco.length + ' tokens_na_lista=' + quoted.length + ' total_casamentos=' + totalCasamentos + ' rotulos=' + JSON.stringify([...rotulos].sort()));
for (const v of vereditos) console.log('portao_' + v.portao + '=' + (v.passou ? 'OK' : 'VERMELHO') + ' obtido=' + JSON.stringify(v.obtido).slice(0, 300));
console.log('emissor_bytes=' + reg.emissor_bytes + ' emissor_md5=' + reg.emissor_md5);
console.log((falhas.length ? 'P221_CLASSE_CHAVE_VERMELHO ' : 'P221_CLASSE_CHAVE_OK ') + (vereditos.length - falhas.length) + '/' + falhas.length + ' | sufixo=' + SUF + ' | vermes=' + JSON.stringify(falhas));
process.exit(falhas.length ? 1 : 0);
