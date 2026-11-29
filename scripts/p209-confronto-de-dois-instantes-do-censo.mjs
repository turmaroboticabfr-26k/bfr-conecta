#!/usr/bin/env node
// P209 — dois instantes do censo de nao-versionados confrontados por NOMES, e nao por duas contagens.
//
// Existe porque o §SM.98 T6 deixou um residuo sem causa: duas corridas do `p125` e uma conta minha feita a maos
// deram numeros que nenhum dos lados sabia attribuir, e a conclusao registada foi que `git ls-files --others`
// conta linhas do instante e nao e reconstructavel depois. A reconstructao passou a ser possivel no momento em
// que o produtor gravou o conjunto (bloco `conjunto_varrido`), nao so a sua contagem. Esta peca e o outro meio
// do par: le dois registos, recompro o digest a partir da lista gravada e devolvo a diferenca como lista de
// caminhos por directoria.
//
// Regua contra a tautologia agregada (o §SM.98 mostrou que a soma das categorias nunca localiza): a prédica
// central e POR DIRECTORIA — para cada directoria, o numero de nomes que so estao num lado tem de bater com o
// delta do histograma dessa directoria. Uma troca com um caminho a menos numa directoria e um a mais noutra da
// delta global zero e continua a ter nomes; um agregado sozinho chamaria a isso «nada mudou».
//
// Zero escrita no banco, zero rede, zero deploy. O unico ficheiro que escreve e o seu registo, e recusa-se a
// sobrescrever.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const AQUI = dirname(fileURLToPath(import.meta.url));
const REPO = execFileSync('git', ['rev-parse', '--show-toplevel'], { cwd: AQUI, encoding: 'utf8' }).trim().replace(/\\/g, '/');
const EU = readFileSync(fileURLToPath(import.meta.url), 'utf8');
const PRODUTOR = 'scripts/p125-portadores-fora-do-indice.mjs';
const CAMPO = 'conjunto_varrido';
const md5 = (b) => createHash('md5').update(b).digest('hex');

// As rotas do produtor leem-se do fonte dele e nao da memoria: um prefixo de nome dactilografado aqui é a
// quarta instancia do erro que ja me apanhou no p203 e no p178.
function rotasDoProdutor() {
  const fonte = readFileSync(join(REPO, PRODUTOR), 'utf8');
  const out = fonte.match(/const OUT = join\(REPO, `([^`]*)\$\{SUF\}\.json`\)/);
  const env = fonte.match(/const SUF = process\.env\.([A-Z0-9_]+)/);
  const campo = fonte.match(/const saida = \{[\s\S]*?(\w*_varrido):/);
  if (!out) throw new Error('ABORTA: nao li o prefixo do nome do registo em ' + PRODUTOR + ' — o confrontador nao pode inventa-lo');
  if (!env) throw new Error('ABORTA: nao li a variavel de sufixo em ' + PRODUTOR);
  if (!campo) throw new Error('ABORTA: nao li o nome do bloco do conjunto em ' + PRODUTOR + ' — a campo lida aqui (' + CAMPO + ') tem de ser a que ele escreve');
  if (campo[1] !== CAMPO) throw new Error('ABORTA: o produtor escreve o conjunto no bloco «' + campo[1] + '» e esta peca lê «' + CAMPO + '»');
  return { prefixo: out[1], variavel: env[1] };
}

const ordenado = (l) => l.slice().sort();
const directoriaDe = (c) => (c.includes('/') ? c.split('/')[0] : '(raiz)');
const digestDoConjunto = (l) => md5(Buffer.from(ordenado(l).join('\n') + '\n'));
const histograma = (l) => {
  const h = new Map();
  for (const c of l) { const d = directoriaDe(c); h.set(d, (h.get(d) || 0) + 1); }
  return h;
};
const unicos = (l) => new Set(l).size === l.length;

function confronta(A, B) {
  const sa = new Set(A), sb = new Set(B);
  const soNoA = ordenado(A.filter((c) => !sb.has(c)));
  const soNoB = ordenado(B.filter((c) => !sa.has(c)));
  const ha = histograma(A), hb = histograma(B);
  const directorias = ordenado([...new Set([...ha.keys(), ...hb.keys()])]);
  const delta = directorias.map((d) => [d, (hb.get(d) || 0) - (ha.get(d) || 0)]);
  const soPorDirectoria = (lista) => {
    const m = new Map();
    for (const c of lista) m.set(directoriaDe(c), (m.get(directoriaDe(c)) || 0) + 1);
    return m;
  };
  const na = soPorDirectoria(soNoA), nb = soPorDirectoria(soNoB);
  const por_directoria = directorias.map((d) => {
    const espera = (nb.get(d) || 0) - (na.get(d) || 0);
    const obtido = delta.find(([x]) => x === d)[1];
    return { directoria: d, n_a: ha.get(d) || 0, n_b: hb.get(d) || 0, delta: obtido, nomes_so_no_a: na.get(d) || 0, nomes_so_no_b: nb.get(d) || 0, bate: espera === obtido };
  });
  return {
    n_a: A.length, n_b: B.length, hash_a: digestDoConjunto(A), hash_b: digestDoConjunto(B),
    conjuntos_iguais: digestDoConjunto(A) === digestDoConjunto(B),
    so_no_a: soNoA, so_no_b: soNoB,
    interseccao_da_diferenca: soNoA.filter((c) => soNoB.includes(c)),
    delta_da_contagem: B.length - A.length,
    diferenca_de_memoria: soNoB.length - soNoA.length,
    memoria_explica_a_contagem: soNoB.length - soNoA.length === B.length - A.length && unicos(A) && unicos(B),
    por_directoria,
    todas_as_directorias_batem: por_directoria.every((r) => r.bate),
  };
}

function leRegisto(prefixo, suf, variavel) {
  const caminhoRel = prefixo + '-' + suf + '.json';
  const caminho = join(REPO, caminhoRel);
  if (!existsSync(caminho)) throw new Error('ABORTA: ' + caminhoRel + ' nao existe — os sufixos valem-se pela variavel ' + variavel + ' do produtor, nao por nome lembrado');
  const j = JSON.parse(readFileSync(caminho, 'utf8'));
  const bloco = j[CAMPO];
  if (!bloco || !Array.isArray(bloco.caminhos)) {
    throw new Error('ABORTA: ' + caminhoRel + ' nao declara ' + CAMPO + '.caminhos — e um registo de antes de o conjunto se persistir (a familia do §SM.98). Entre dois destes a diferenca nao tem como ser atribuida por nomes, e diz-lo por medida e o que esta peca faz: nao ha confronto possivel.');
  }
  return { caminho_rel: caminhoRel, registo: j, lista: bloco.caminhos, bloco };
}

// ---- fixtures: as predicas tem de ter positivo e negativo sem tocar no git
function selfteste() {
  const BASE = ['evidence/aa.json', 'evidence/bb.json', 'scripts/xx.mjs', 'zz-no-topo.txt'];
  const casos = [
    { id: 's1_dois_instantes_iguais_nao_tem_nomes', f: () => { const r = confronta(BASE, BASE.slice()); return r.conjuntos_iguais && r.so_no_a.length === 0 && r.so_no_b.length === 0 && r.todas_as_directorias_batem; } },
    { id: 's2_um_acrescentado_aparece_por_nome', f: () => { const B = BASE.concat(['evidence/novo.json']); const r = confronta(BASE, B); return r.so_no_b.length === 1 && r.so_no_b[0] === 'evidence/novo.json' && r.delta_da_contagem === 1 && r.memoria_explica_a_contagem && r.por_directoria.find((x) => x.directoria === 'evidence').delta === 1; } },
    { id: 's3_um_removido_aparece_por_nome', f: () => { const A = BASE.concat(['evidence/vai-sair.json']); const r = confronta(A, BASE); return r.so_no_a.length === 1 && r.so_no_a[0] === 'evidence/vai-sair.json' && r.delta_da_contagem === -1 && r.todas_as_directorias_batem; } },
    { id: 's4_troca_com_delta_global_zero_tem_nomes_e_localiza', f: () => { const A = BASE; const B = BASE.filter((c) => c !== 'evidence/aa.json').concat(['scripts/novo.mjs']); const r = confronta(A, B); return r.delta_da_contagem === 0 && r.conjuntos_iguais === false && r.so_no_a.length === 1 && r.so_no_b.length === 1 && r.todas_as_directorias_batem && r.memoria_explica_a_contagem === true; } },
    { id: 's5_lista_com_repetido_a_contagem_deixa_de_ter_explicacao', f: () => { const A = BASE; const B = BASE.concat(['evidence/aa.json']); const r = confronta(B, A); return r.so_no_a.length === 0 && r.so_no_b.length === 0 && r.memoria_explica_a_contagem === false; } },
    { id: 's6_o_digest_nao_se_move_com_a_ordem', f: () => digestDoConjunto(BASE) === digestDoConjunto(BASE.slice().reverse()) },
    { id: 's7_o_digest_move_se_a_membresia', f: () => digestDoConjunto(BASE) !== digestDoConjunto(BASE.slice(0, -1)) },
    { id: 's8_um_caminho_truncado_e_membro_novo_e_nao_prefixo', f: () => { const B = BASE.map((c) => (c === 'evidence/aa.json' ? 'evidence/aa.js' : c)); const r = confronta(BASE, B); return r.so_no_a[0] === 'evidence/aa.json' && r.so_no_b[0] === 'evidence/aa.js' && r.por_directoria.every((x) => x.directoria !== 'evidence' || x.delta === 0); } },
    { id: 's9_a_raiz_tem_directoria_propria_e_o_nome_fica_no_lado_que_o_perdeu', f: () => { const r = confronta(BASE, BASE.filter((c) => c !== 'zz-no-topo.txt')); return r.por_directoria.some((x) => x.directoria === '(raiz)' && x.n_a === 1 && x.n_b === 0 && x.delta === -1) && r.so_no_a.length === 1 && r.so_no_a[0] === 'zz-no-topo.txt' && r.so_no_b.length === 0 && r.todas_as_directorias_batem; } },
    { id: 's10_o_histograma_soma_a_lista_e_nao_ao_conjunto', f: () => { const A = BASE.concat(['evidence/aa.json']); const h = histograma(A); const soma = [...h.values()].reduce((a, v) => a + v, 0); return soma === A.length && unicos(A) === false && unicos(BASE) === true; } },
    { id: 's11_negativo_a_diferenca_nao_pode_ser_vazia_com_hashes_diferentes', f: () => { const r = confronta(BASE, BASE.concat(['evidence/novo.json'])); return r.conjuntos_iguais === false && (r.so_no_a.length + r.so_no_b.length) > 0; } },
    { id: 's12_a_interseccao_das_duas_listas_e_sempre_vazia', f: () => confronta(BASE, BASE.filter((c) => c !== 'scripts/xx.mjs').concat(['scripts/yy.mjs'])).interseccao_da_diferenca.length === 0 },
  ];
  const maus = [];
  for (const c of casos) {
    let obtido;
    try { obtido = c.f() === true; } catch (e) { obtido = 'ABORTOU ' + e.message.slice(0, 60); }
    if (obtido !== true) maus.push({ id: c.id, obtido: String(obtido) });
  }
  if (maus.length) {
    for (const m of maus) console.log('  FIXTURE_MAU ' + m.id + ' obtido=' + m.obtido);
    throw new Error('ABORTA: ' + maus.length + ' de ' + casos.length + ' fixtures nao bateram');
  }
  return { casos: casos.length, maus: maus.length };
}

const argv = process.argv.slice(2);
const pos = argv.filter((a) => !a.startsWith('--'));
if (pos.length > 2) throw new Error('ABORTA: argumentos a mais (' + JSON.stringify(pos) + ') — a forma e <sufixoA> <sufixoB>, dois registos do produtor, ou nenhum para corridas so de fixtures');
const SUF = pos.length === 2 ? pos[0] + '-' + pos[1] : (process.env.P209_SUF ? 'fixtures-' + process.env.P209_SUF : 'fixtures');
const OUT = join(REPO, 'evidence/p209-confronto-de-dois-instantes-do-censo-' + SUF + '.json');
if (existsSync(OUT)) throw new Error('ABORTA: ' + OUT + ' existe — correr com P209_SUF=novo (ou outro par de sufixos), nao por cima');

const rotas = rotasDoProdutor();
const fx = selfteste();
const falhas = [];
const portoes = [];
const gate = (nome, obtido, esperado) => { portoes.push(nome); const o = JSON.stringify(obtido), e = JSON.stringify(esperado); if (o !== e) falhas.push({ portao: nome, obtido: o, esperado: e }); };
let medida = null;
if (pos.length === 2) {
  const A = leRegisto(rotas.prefixo, pos[0], rotas.variavel);
  const B = leRegisto(rotas.prefixo, pos[1], rotas.variavel);
  const r = confronta(A.lista, B.lista);
  gate('o_digest_persistido_reproduz_se_a_partir_da_lista_gravada',
    [digestDoConjunto(A.lista) === A.bloco.hash, digestDoConjunto(B.lista) === B.bloco.hash], [true, true]);
  gate('a_contagem_declarada_bate_com_a_lista_de_caminhos',
    [A.bloco.n === A.lista.length && A.registo.contagens.varridos === A.bloco.n,
      B.bloco.n === B.lista.length && B.registo.contagens.varridos === B.bloco.n], [true, true]);
  gate('a_diferenca_de_memoria_explica_a_diferenca_de_contagem',
    [r.memoria_explica_a_contagem, r.interseccao_da_diferenca.length, r.delta_da_contagem === r.diferenca_de_memoria], [true, 0, true]);
  gate('cada_directoria_e_localizada_pelos_seus_nomes', [
    r.todas_as_directorias_batem,
    r.so_no_b.length === r.por_directoria.reduce((a, x) => a + x.nomes_so_no_b, 0),
    r.so_no_a.length === r.por_directoria.reduce((a, x) => a + x.nomes_so_no_a, 0),
    r.n_a === r.por_directoria.reduce((a, x) => a + x.n_a, 0),
    r.n_b === r.por_directoria.reduce((a, x) => a + x.n_b, 0),
  ], [true, true, true, true, true]);
  medida = { sufixo_a: pos[0], sufixo_b: pos[1], registo_a: A.caminho_rel, registo_b: B.caminho_rel, ...r, por_directoria_delta: Object.fromEntries(r.por_directoria.map((x) => [x.directoria, x.delta])) };
} else {
  console.log('USO: node scripts/p209-confronto-de-dois-instantes-do-censo.mjs <sufixoA> <sufixoB>  (dois registos do p125, resolvidos pelo prefixo lido do fonte do produtor)');
}

const saida = {
  peca: 'scripts/p209-confronto-de-dois-instantes-do-censo.mjs', sufixo: SUF, em: new Date().toISOString(),
  emissor_bytes: Buffer.byteLength(EU), emissor_md5: md5(Buffer.from(EU)),
  pergunta: 'o que mudou entre dois instantes do censo de nao-versionados, por nomes e por directoria — e nao pela diferanca de dois numeros',
  origem_das_reguas: { productor: PRODUTOR, bloco_lido: CAMPO, prefixo_do_registo: rotas.prefixo, variavel_do_sufixo: rotas.variavel },
  fixtures: { casos: fx.casos, maus: fx.maus },
  medida,
  o_que_NAO_prova: 'Confronta dois registos, nao dois instantes do mundo: o que cada lista diz e o que o git respondeu no instante em que o produtor correu. Se um dos registos for de antes de o conjunto se persistir, a peca aborta em vez de inventar a diferenca — e essa e a face do residuo do §SM.98, que continua fechada como limitacao nomeada e nao como numero.',
};
if (medida) {
  const verde = falhas.length === 0;
  saida.portoes = portoes;
  saida.veredito = verde
    ? 'P209_CONFRONTO_DO_CENSO_OK ' + (portoes.length - falhas.length) + '/' + falhas.length + ' · ' + medida.n_a + ' -> ' + medida.n_b + ' · so_no_a=' + medida.so_no_a.length + ' so_no_b=' + medida.so_no_b.length + ' · directorias=' + medida.por_directoria.length + ' · iguais=' + medida.conjuntos_iguais
    : 'P209_CONFRONTO_DO_CENSO_VERMELHO ' + falhas.length + ' de ' + portoes.length + ' portoes';
  saida.falhas = falhas;
} else {
  saida.veredito = 'P209_SELFTESTE_FIXTURES_OK ' + fx.casos + '/0 (sem confronto: faltam dois sufixos)';
}
writeFileSync(OUT, JSON.stringify(saida, null, 2) + '\n');
if (medida) {
  console.log('CONFRONTO ' + medida.sufixo_a + ' x ' + medida.sufixo_b + ' · n ' + medida.n_a + ' -> ' + medida.n_b + ' (delta ' + medida.delta_da_contagem + ') · iguais=' + medida.conjuntos_iguais);
  console.log('  hash_a=' + medida.hash_a + '\n  hash_b=' + medida.hash_b);
  for (const c of medida.so_no_a) console.log('  SO_NO_A ' + c);
  for (const c of medida.so_no_b) console.log('  SO_NO_B ' + c);
  for (const x of medida.por_directoria) console.log('  DIRECTORIA ' + x.directoria + ' a=' + x.n_a + ' b=' + x.n_b + ' delta=' + x.delta + ' nomes_a=' + x.nomes_so_no_a + ' nomes_b=' + x.nomes_so_no_b + ' bate=' + x.bate);
  if (falhas.length) console.log('FALHAS ' + JSON.stringify(falhas));
}
console.log(saida.veredito + ' · registo ' + OUT);
process.exit(saida.veredito.indexOf('VERMELHO') >= 0 ? 1 : 0);
