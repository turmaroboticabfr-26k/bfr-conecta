// p222 - prova de insercao no meio de um ficheiro, a forma que o p168 nao tem classe para julgar.
// O p168 cobre: substituicao de uma linha, acrescimo no fim, acrescimo no fim com uma linha tocada, linha tocada sem
// acrescimo. Um bloco inserido a meio de um documento ja versionado (o runbook do cracha) nao e nenhuma delas: com
// `git diff -U0` a dizer `-1577,0 +1578,20`, nenhuma linha de HEAD e substituida, portanto nao ha linha tocada, e o
// acrescimo nao esta no fim. Esta pega julga essa forma com um predicado por eixo:
//   1 o cabecalho de cada hunk declara insercao pura (contagem de linhas de HEAD = 0);
//   2 o que precede cada hunk e byte identico entre as duas versoes;
//   3 o que segue cada hunk e byte identico;
//   4 o excedente de linhas bate com a coluna de adicionadas do numstat e a de apagadas e zero.
// Os tres fixtures compoem-se em tempo de execucao fora do repo, porque um fixture versionado seria varrido pelo
// portao do indice. Um fixture por ramo: insercao limpa, apagamento disfarcado, substituicao a meio.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const CAMINHO_DESTE_FICHEIRO = new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const RAIZ = execFileSync('git', ['rev-parse', '--show-toplevel'], {
  cwd: dirname(CAMINHO_DESTE_FICHEIRO),
  encoding: 'utf8',
}).trim().replace(/\\/g, '/');
const md5 = (s) => createHash('md5').update(s, 'utf8').digest('hex');
const bytes = (s) => Buffer.byteLength(s, 'utf8');
const sufixo = (process.env.P222_SUF || '').trim();

const cabecalhos = (diffTexto) =>
  [...diffTexto.matchAll(/^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/gm)].map((m) => ({
    a: Number(m[1]),
    b: m[2] === undefined ? 1 : Number(m[2]),
    c: Number(m[3]),
    d: m[4] === undefined ? 1 : Number(m[4]),
  }));

const julga = (rotulo, headTexto, discoTexto, hunks) => {
  const H = headTexto.split('\n');
  const W = discoTexto.split('\n');
  const portoes = [];
  const chk = (nome, ok, obtido) => portoes.push({ nome, ok: !!ok, obtido });
  const limpos = hunks.filter((h) => h.b === 0);
  chk('p1_hunks_existem_e_sao_todos_insercoes_puras', hunks.length > 0 && limpos.length === hunks.length, {
    hunks: hunks.length,
    insercoes_puras: limpos.length,
    cabecalhos: hunks.map((h) => `-${h.a},${h.b} +${h.c},${h.d}`),
  });
  let vizinhosIguais = hunks.length > 0;
  const vizinhos = [];
  for (const h of hunks) {
    // Medido no fixture: com b=0 o git nomeia a linha de HEAD ANTES do bloco (`@@ -5,0 +6,3 @@` para inserir depois
    // da linha 5), enquanto com b>0 `a` e a primeira linha substituida. Tratar os dois igual deu vermelho ao ramo
    // limpo, que e o defeito de regua sem positivo.
    const inicioHead = h.b === 0 ? h.a : h.a - 1;
    const antesIguais = H.slice(0, inicioHead).join('\n') === W.slice(0, h.c - 1).join('\n');
    const depoisIguais = H.slice(inicioHead + h.b).join('\n') === W.slice(h.c - 1 + h.d).join('\n');
    if (!antesIguais || !depoisIguais) vizinhosIguais = false;
    vizinhos.push({ cabecalho: `-${h.a},${h.b} +${h.c},${h.d}`, antes_igual: antesIguais, depois_igual: depoisIguais, linhas_no_bloco: h.d - h.b });
  }
  chk('p2_o_que_envolve_cada_hunk_byte_identico', vizinhosIguais, vizinhos);
  const excedente = W.length - H.length;
  const somaBlocos = vizinhos.reduce((t, v) => t + v.linhas_no_bloco, 0);
  chk('p3_o_excedente_de_linhas_bate_com_a_soma_dos_blocos', excedente === somaBlocos, { excedente, somaBlocos });
  let ponteiro = 0;
  for (const linha of W) {
    if (linha === H[ponteiro]) ponteiro += 1;
  }
  // Nome diferente de proposito: o campo de topo head_linhas conta linhas (H.length - 1, o ultimo elemento do
  // split e a cauda depois do \n final); este conta unidades do split, que e a grandeza do laco acima.
  chk('p4_toda_linha_de_head_aparece_no_disco_na_ordem', ponteiro === H.length, { emparelhadas: ponteiro, head_split_comprimento: H.length });
  const vermelhos = portoes.filter((p) => !p.ok);
  return {
    rotulo,
    head_bytes: bytes(headTexto),
    head_md5: md5(headTexto),
    head_linhas: H.length - 1,
    disco_bytes: bytes(discoTexto),
    disco_md5: md5(discoTexto),
    disco_linhas: W.length - 1,
    portoes,
    portoes_verdes: portoes.length - vermelhos.length,
    portoes_total: portoes.length,
    veredicto: vermelhos.length === 0 ? 'OK' : 'VERMELHO',
    vermelhos: vermelhos.map((p) => p.nome),
  };
};

const difBruto = (args) => {
  try {
    return execFileSync('git', args, { cwd: RAIZ, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  } catch (e) {
    if (typeof e.stdout === 'string' && e.stdout.length > 0) return e.stdout;
    throw new Error('ABORTA: git ' + args.join(' ') + ' falhou sem saida de diff: ' + e.message);
  }
};

const fichFix = join(RAIZ, '..', 'p222-fixtures-' + (sufixo || 'sem-sufixo'));
const correrFixtures = () => {
  if (!sufixo) throw new Error('ABORTA: os fixtures exigem P222_SUF, senao a directoria de trabalho nao e assinada');
  if (existsSync(fichFix)) throw new Error('ABORTA: a directoria de fixtures ' + fichFix + ' ja existe, nao sobrescrevo');
  mkdirSync(fichFix, { recursive: true });
  const base = Array.from({ length: 12 }, (_, i) => 'linha ' + (i + 1)).join('\n') + '\n';
  const bloco = (n) => Array.from({ length: n }, (_, i) => 'inserida ' + (i + 1)).join('\n') + '\n';
  const casos = [
    { nome: 'insercao_limpa_a_meio', espera: 'OK', depois: base.split('\n').map((l, i) => (i === 5 ? bloco(3) + l : l)).join('\n') },
    {
      nome: 'apagamento_disfarcado',
      espera: 'VERMELHO',
      depois: base
        .split('\n')
        .filter((l) => l !== 'linha 9')
        .map((l, i) => (i === 5 ? bloco(3) + l : l))
        .join('\n'),
    },
    { nome: 'substituicao_a_meio', espera: 'VERMELHO', depois: base.replace('linha 7', 'linha 7 ALTERADA') + bloco(2) },
  ];
  const fora = [];
  const resultados = casos.map((c) => {
    const a = join(fichFix, c.nome + '.head.txt');
    const b = join(fichFix, c.nome + '.disco.txt');
    writeFileSync(a, base, 'utf8');
    writeFileSync(b, c.depois, 'utf8');
    const r = julga(c.nome, readFileSync(a, 'utf8'), readFileSync(b, 'utf8'), cabecalhos(difBruto(['diff', '--no-index', '-U0', '--', a, b])));
    if (r.veredicto !== c.espera) fora.push({ caso: c.nome, esperado: c.espera, obtido: r.veredicto, vermelhos: r.vermelhos });
    return { caso: c.nome, esperado: c.espera, obtido: r.veredicto, portoes_verdes: r.portoes_verdes, portoes_total: r.portoes_total, vermelhos: r.vermelhos };
  });
  return { directoria: fichFix, resultados, fora_da_expectativa: fora };
};

const lerVersoes = (alvo) => {
  const head = execFileSync('git', ['show', `HEAD:${alvo}`], { cwd: RAIZ, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  const staged = execFileSync('git', ['show', `:${alvo}`], { cwd: RAIZ, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  return { head, staged };
};

const argv = process.argv.slice(2);
const modo = argv[0];
const alvo = argv[1];
if (modo !== '--fixtures' && !alvo) throw new Error('ABORTA: uso p222 --fixtures | p222 --alvo <caminho-no-repo> [<captura>]');
const leituraAlvo = (caminho) => {
  const v = lerVersoes(caminho);
  return [v.head, v.staged, cabecalhos(difBruto(['diff', '--cached', '-U0', '--', caminho]))];
};
const registro = modo === '--fixtures' ? { tipo: 'fixtures', ...correrFixtures() } : { tipo: 'alvo', alvo, ...julga(alvo, ...leituraAlvo(alvo)) };
registro.programa = 'scripts/p222-prova-de-insercao-no-meio.mjs';
registro.em = new Date().toISOString();
const fonte = readFileSync(CAMINHO_DESTE_FICHEIRO, 'utf8');
registro.emissor_bytes = bytes(fonte);
registro.emissor_md5 = md5(fonte).slice(0, 8);
const corpo = JSON.stringify(registro, null, 1) + '\n';
const captura = argv[2];
if (modo !== '--fixtures') {
  if (!captura) throw new Error('ABORTA: o modo --alvo exige o caminho da captura, senao a prova nao fica em disco');
  if (existsSync(captura)) throw new Error('ABORTA: a captura ' + captura + ' ja existe, nao sobrescrevo uma prova');
  mkdirSync(dirname(captura), { recursive: true });
  writeFileSync(captura, corpo, 'utf8');
}
const verde = registro.tipo === 'fixtures' ? registro.fora_da_expectativa.length === 0 && registro.resultados.length === 3 : registro.veredicto === 'OK';
if (registro.tipo === 'fixtures') {
  console.log('P222_FIXTURES ' + (verde ? 'OK' : 'VERMELHO') + ' casos=' + registro.resultados.length + ' fora_da_expectativa=' + registro.fora_da_expectativa.length);
  for (const r of registro.resultados) console.log('  ' + r.caso + ' esperado=' + r.esperado + ' obtido=' + r.obtido + ' portoes=' + r.portoes_verdes + '/' + r.portoes_total + ' vermelhos=' + JSON.stringify(r.vermelhos));
} else {
  console.log('P222_INSERCAO_NO_MEIO ' + (verde ? 'OK' : 'VERMELHO') + ' alvo=' + registro.alvo);
  console.log('head=' + registro.head_bytes + 'B/' + registro.head_md5.slice(0, 8) + ' ' + registro.head_linhas + ' linhas  disco=' + registro.disco_bytes + 'B/' + registro.disco_md5.slice(0, 8) + ' ' + registro.disco_linhas + ' linhas');
  for (const p of registro.portoes) console.log('  ' + (p.ok ? 'VERDE ' : 'VERMELHO ') + p.nome + ' ' + JSON.stringify(p.obtido).slice(0, 260));
  console.log('portoes=' + registro.portoes_verdes + '/' + registro.portoes_total + ' emissor=' + registro.emissor_bytes + 'B/' + registro.emissor_md5 + ' captura=' + captura);
}
process.exit(verde ? 0 : 1);
