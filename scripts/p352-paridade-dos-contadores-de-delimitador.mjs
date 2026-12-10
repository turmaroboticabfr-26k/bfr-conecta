#!/usr/bin/env node
// P352 — os dois contadores do mesmo delimitador, no mesmo ficheiro, no mesmo instante.
//
// porque esta peca existe: o p173 publica `backticks_no_bruto` e o p351 publica um campo do registo cujo valor
//   e `med.total`; os dois contam os mesmos bytes pela mesma expressao. Cada um fica verde sozinho e nenhum mira
//   o outro: mudando um deles de limpeza ou de expressao, os dois vereditos continuam verdes e a igualdade que o
//   diario cita passa a ser fala minha, nao medida.
// o que faz: corre as duas pecas e le os NUMEROS delas (re-contar aqui seria a terceira instancia da regua);
//   le o rotulo do p173 e o campo do p351 das linhas dos proprios fontes e ABORTA se nao os ler; exige que os
//   tres digestos do alvo, os dois codigos de saida e os dois numeros batam. O veredicto e nomeado por classe de
//   falha e cada classe tem positivo em fixture, para o vermelho se ler e nao apenas ouvir.
// o que NAO prova: que a contagem esteja certa — prova que as duas pecas concordam neste instante sobre estes
//   bytes; nem que o alvo e o ficheiro que o ciclo queria varrer (nomeio-o e meco-lhe os bytes); nem que a
//   regua do p169 nao mude amanha — o que muda e que a divergencia passa a ter nome e codigo de saida.
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';

const REPO = 'C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta';
const EU = join(REPO, 'scripts/p352-paridade-dos-contadores-de-delimitador.mjs');
const PECA_173 = join(REPO, 'scripts/p173-varredura-duma-escrita-fora-do-repo.mjs');
const PECA_351 = join(REPO, 'scripts/p351-paridade-de-delimitador-por-linha.mjs');
const SHAPE = '.split(CRASE).length - 1';
const CLASSES = ['P352_ALVO_MUDOU_ENTRE_AS_LEITURAS', 'P352_PECA_MORREU', 'P352_CONTADOR_NAO_LIDO', 'P352_CONTADORES_DIVERGENTES', 'P352_REGUAS_DIVERGENTES', 'P352_PARIDADE_OK'];

// Os nomes que vou procurar na saida nao sao meus: sao lidos das linhas onde cada peca os escreve. Uma peca que
// mude de rotulo faz esta porta abortar em vez de contar zero e dar verde.
function leitura173() {
  const linha = readFileSync(PECA_173, 'utf8').split('\n').find((l) => l.includes(SHAPE));
  const m = linha ? /'\s*([a-z_0-9]+)='\s*\+\s*\([^)]*\.split\(CRASE\)/.exec(linha) : null;
  if (!m) throw new Error('ABORTA: nao li no p173 o rotulo do contador que conta pelo split do delimitador — a igualdade seria minha, nao dele');
  return { linha: linha.trim(), rotulo: m[1] };
}
function leitura351() {
  const fonte = readFileSync(PECA_351, 'utf8').split('\n');
  const linhaCampo = fonte.find((l) => /^  \w+: med\.total,$/.test(l));
  const linhaConta = fonte.find((l) => l.includes(SHAPE));
  if (!linhaCampo) throw new Error('ABORTA: nao li no p351 o campo do registo cujo valor e med.total — a igualdade seria minha, nao dele');
  if (!linhaConta) throw new Error('ABORTA: nao li no p351 a linha que conta pelo split do delimitador — a igualdade seria minha, nao dele');
  return { linha_campo: linhaCampo.trim(), linha_conta: linhaConta.trim(), campo: /^  (\w+): med\.total,$/.exec(linhaCampo)[1] };
}

// A classe do veredicto e funcao pura para cada ramo ter positivo: a divergencia so se veria numa corrida que ja
// nao existisse, e um portao sem vermelho provado e enfeite. A ordem importa — um alvo que mudou invalida tudo o
// que as pecas contaram, pelo que e a primeira coisa que se ouve.
function classeDe(o) {
  if (o.digestos.length < 3 || o.digestos.some((d) => d !== o.digestos[0])) return 'P352_ALVO_MUDOU_ENTRE_AS_LEITURAS';
  if (o.codigos.some((c) => c !== 0)) return 'P352_PECA_MORREU';
  if (o.numeros.some((n) => typeof n !== 'number')) return 'P352_CONTADOR_NAO_LIDO';
  if (new Set(o.numeros).size !== 1) return 'P352_CONTADORES_DIVERGENTES';
  if (!o.regras_iguais) return 'P352_REGUAS_DIVERGENTES';
  return 'P352_PARIDADE_OK';
}

const pos = process.argv.slice(2);
const valor = (flag) => { const i = pos.indexOf(flag); return i >= 0 ? (pos[i + 1] || '') : ''; };
const digestoDe = (caminho) => createHash('md5').update(readFileSync(caminho)).digest('hex');
const digestoDaString = (t) => createHash('md5').update(t, 'utf8').digest('hex');
// A primeira linha dum stderr de abortamento e o cabecalho do stack (um caminho e um numero), nao a razao: a razao
//   vem duas linhas depois, comecada por ABORTA. Medido na corrida sm169i, em que o registo vermelho guardava o
//   caminho do p351 em vez do motivo pelo qual o p351 morrera. A razao, quando existe, e o que se le do artefacto.
const razaoDaSaida = (t) => {
  const ls = String(t).split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  return ls.find((l) => l.includes('ABORTA')) || ls[0] || '';
};

if (pos.includes('--selfteste')) {
  const D = 'mesmo-digesto';
  const casos = [
    { nome: 'verde_com_tudo_a_bater', esperado: 'P352_PARIDADE_OK', dado: { digestos: [D, D, D], codigos: [0, 0], numeros: [766, 766], regras_iguais: true } },
    { nome: 'vermelho_do_alvo_que_muda', esperado: 'P352_ALVO_MUDOU_ENTRE_AS_LEITURAS', dado: { digestos: [D, 'outro', D], codigos: [0, 0], numeros: [766, 766], regras_iguais: true } },
    { nome: 'vermelho_da_peca_que_morre', esperado: 'P352_PECA_MORREU', dado: { digestos: [D, D, D], codigos: [0, 1], numeros: [766, 766], regras_iguais: true } },
    { nome: 'vermelho_do_contador_que_nao_leio', esperado: 'P352_CONTADOR_NAO_LIDO', dado: { digestos: [D, D, D], codigos: [0, 0], numeros: [766, null], regras_iguais: true } },
    { nome: 'vermelho_dos_contadores_que_divergem', esperado: 'P352_CONTADORES_DIVERGENTES', dado: { digestos: [D, D, D], codigos: [0, 0], numeros: [766, 765], regras_iguais: true } },
    { nome: 'vermelho_das_reguas_de_forma_diferente', esperado: 'P352_REGUAS_DIVERGENTES', dado: { digestos: [D, D, D], codigos: [0, 0], numeros: [766, 766], regras_iguais: false } },
  ];
  const obtidos = {};
  const falhas = [];
  for (const c of casos) {
    const o = classeDe(c.dado);
    obtidos[c.nome] = o;
    if (o !== c.esperado) falhas.push('fixture ' + c.nome + ' deu ' + o + ', esperado ' + c.esperado);
  }
  const vistas = [...new Set(Object.values(obtidos))];
  if (vistas.length !== casos.length) falhas.push('os casos nao deram um veredicto distinto cada um: ' + JSON.stringify(vistas));
  const semPositivo = CLASSES.filter((c) => !vistas.includes(c));
  if (semPositivo.length) falhas.push('ramos sem positivo: ' + JSON.stringify(semPositivo));
  const razaoFixo = razaoDaSaida('file:///repo/scripts/x.mjs:24\nError: ABORTA: o sufixo tem de ter a forma\n    at ModuleJob.run (node:internal/x:1:1)');
  const razaoVazia = razaoDaSaida('');
  const soStack = razaoDaSaida('file:///repo/scripts/x.mjs:24\nTypeError: nada\n    at x');
  if (!razaoFixo.includes('ABORTA')) falhas.push('a razao dum abortamento nao chegou ao registo, ficou o cabecalho do stack');
  if (soStack !== 'file:///repo/scripts/x.mjs:24') falhas.push('sem ABORTA a funcao inventou uma razao em vez de devolver a primeira linha');
  if (razaoVazia !== '') falhas.push('a saida limpa nao deu string vazia');
  console.log('P352_SELFTESTE ' + (falhas.length ? 'VERMELHO ' + falhas.length : casos.length + '/0') + ' ramos_cobertos=' + vistas.length + ' ramos_declarados=' + CLASSES.length);
  console.log('vereditos=' + JSON.stringify(obtidos));
  console.log('falhas=' + JSON.stringify(falhas));
  console.log('PROVA_FIXTURE_RAZAO com_aborta=' + JSON.stringify(razaoFixo) + ' so_stack=' + JSON.stringify(soStack) + ' saida_limpa=' + JSON.stringify(razaoVazia));
  console.log('rotulo_lido_p173=' + leitura173().rotulo + ' campo_lido_p351=' + leitura351().campo);
  process.exit(falhas.length ? 1 : 0);
}

const ALVO = (pos[0] || '').trim();
if (!ALVO) throw new Error('ABORTA: argv[0] e o caminho do ficheiro a parear; a peca nao lembra caminhos de ronda');
if (!existsSync(ALVO)) throw new Error('ABORTA: o alvo nao existe: ' + ALVO);
if (statSync(ALVO).isDirectory()) throw new Error('ABORTA: o alvo e um directorio, nao um ficheiro: ' + ALVO);
if (!existsSync(PECA_173) || !existsSync(PECA_351)) throw new Error('ABORTA: uma das duas pecas nao esta em disco — a identidade declarada tem de resolver');
const SUF = (process.env.P352_SUF || '').trim();
if (!/^sm\d+[a-z]$/.test(SUF)) throw new Error('ABORTA: P352_SUF tem de ter a forma sm<numero><letra> — sobrescrever o registo apaga o instante anterior');
const SUF351 = valor('--p351-suf');
if (!SUF351) throw new Error('ABORTA: --p351-suf nomeia o registo que o p351 vai escrever; a peca nao escolhe o nome por ele');
const CAPT = valor('--captura');
if (CAPT && CAPT.startsWith(REPO)) throw new Error('ABORTA: --captura tem de cair FORA do repo, senao o portao do indice varre-se a si mesmo: ' + CAPT);

const r173 = leitura173();
const r351 = leitura351();
const OUT = join(REPO, 'evidence/p352-paridade-dos-contadores-' + SUF + '.json');
if (existsSync(OUT)) throw new Error('ABORTA: ' + OUT + ' existe — correr com P352_SUF=novo, nunca por cima');
if (CAPT) mkdirSync(CAPT, { recursive: true });
const REG351 = join(REPO, 'evidence/p351-paridade-de-delimitador-por-linha-' + SUF351 + '.json');
if (existsSync(REG351)) throw new Error('ABORTA: ' + REG351 + ' ja existe — o p351 recusaria e o vermelho seria lido como morte alheia');

const corre = (args, env) => {
  // maxBuffer sobe acima do 1 MiB default: o p173 imprime uma linha por candidato e o ledger tem mais de mil,
  //   por isso o estouro apareceria como morte da peca (P352_PECA_MORREU) quando a causa e o meu colectador.
  try {
    // stdio explicito: o default do execFileSync herda o fd 2, por isso o motivo dum abortamento aparecia so na
    //   minha consola e nunca no registo — medido na corrida sm169i.
    return { codigo: 0, stdout: execFileSync('node', args, { cwd: REPO, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 64 * 1024 * 1024, env: { ...process.env, ...(env || {}) } }), stderr: '' };
  } catch (e) {
    return { codigo: typeof e.status === 'number' ? e.status : -1, stdout: String(e.stdout || ''), stderr: String(e.stderr || e.message) };
  }
};

const d0 = digestoDe(ALVO);
const a173 = corre([PECA_173, ALVO, CAPT ? join(CAPT, 'p352-p173-' + SUF + '.txt') : ''].filter(Boolean));
const d1 = digestoDe(ALVO);
const a351 = corre([PECA_351, ALVO], { P351_SUF: SUF351 });
const d2 = digestoDe(ALVO);

const m173 = new RegExp(r173.rotulo + '=(\\d+)').exec(a173.stdout);
const n173 = m173 ? Number(m173[1]) : null;
const reg351 = existsSync(REG351) ? JSON.parse(readFileSync(REG351, 'utf8')) : null;
const campo351 = reg351 ? reg351[r351.campo] : null;
const n351 = typeof campo351 === 'number' ? campo351 : null;
const regras_iguais = r173.linha.includes(SHAPE) && r351.linha_conta.includes(SHAPE);
const medicao = { digestos: [d0, d1, d2], codigos: [a173.codigo, a351.codigo], numeros: [n173, n351], regras_iguais };
const veredito = classeDe(medicao);
const portas = [
  { nome: 'g1_os_tres_digestos_do_alvo_batem', medido: new Set([d0, d1, d2]).size, esperado: 1 },
  { nome: 'g2_ambas_as_pecas_sairam_com_zero', medido: medicao.codigos.filter((c) => c !== 0).length, esperado: 0 },
  { nome: 'g3_os_dois_contadores_foram_lidos', medido: [n173, n351].filter((n) => typeof n === 'number').length, esperado: 2 },
  { nome: 'g4_os_dois_contadores_batem', medido: n173 !== null && n351 !== null ? Math.abs(n173 - n351) : -1, esperado: 0 },
  { nome: 'g5_a_expressao_contada_e_a_mesma_dos_fontes', medido: regras_iguais ? 1 : 0, esperado: 1 },
].map((p) => ({ ...p, ok: p.medido === p.esperado }));
const vermelhos = portas.filter((p) => !p.ok).map((p) => p.nome);
const saida = {
  tipo: 'p352-paridade-dos-contadores-de-delimitador',
  veredito,
  em: new Date().toISOString(),
  sufixo: SUF,
  peca: 'scripts/p352-paridade-dos-contadores-de-delimitador.mjs',
  emissor_bytes: statSync(EU).size,
  emissor_md5: digestoDe(EU),
  pecas_pareadas: [PECA_173.replace(REPO + '/', ''), PECA_351.replace(REPO + '/', '')],
  md5_das_pecas: { p173: digestoDe(PECA_173), p351: digestoDe(PECA_351) },
  alvo: ALVO,
  alvo_md5: d0,
  alvo_bytes: statSync(ALVO).size,
  medicao,
  linhas_de_regra_lidas: { p173: r173.linha, p351_conta: r351.linha_conta, p351_campo: r351.linha_campo },
  nomes_lidos: { rotulo_p173: r173.rotulo, campo_p351: r351.campo },
  contadores: { p173: n173, p351: n351 },
  saidas: {
    p173: { codigo: a173.codigo, stdout_bytes: Buffer.byteLength(a173.stdout, 'utf8'), stdout_md5: digestoDaString(a173.stdout), razao_da_saida: razaoDaSaida(a173.stderr) },
    p351: { codigo: a351.codigo, registro: REG351.replace(REPO + '/', ''), stdout_bytes: Buffer.byteLength(a351.stdout, 'utf8'), stdout_md5: digestoDaString(a351.stdout), razao_da_saida: razaoDaSaida(a351.stderr) },
  },
  portoes: portas,
  vermelhos,
  o_que_NAO_prova: 'que a contagem esteja certa; que os dois contadores concordem noutro instante ou noutro ficheiro; que a limpeza do p169 nao mude — o que muda e que a divergencia passa a ter nome, registo e codigo de saida.',
};
writeFileSync(OUT, JSON.stringify(saida, null, 2) + '\n', 'utf8');
if (CAPT) writeFileSync(join(CAPT, 'p352-p351-' + SUF + '.txt'), a351.stdout + a351.stderr, 'utf8');
const g4 = portas.find((p) => p.nome.startsWith('g4_'));
console.log(veredito + ' alvo=' + ALVO + ' bytes=' + saida.alvo_bytes + ' p173=' + n173 + ' p351=' + n351 + ' divergencia=' + g4.medido);
console.log('nomes_lidos=' + JSON.stringify(saida.nomes_lidos) + ' digestos_distintos=' + new Set([d0, d1, d2]).size + ' codigos=' + JSON.stringify([a173.codigo, a351.codigo]));
console.log('regra_p173=' + r173.linha.slice(0, 130));
console.log('regra_p351=' + r351.linha_conta + ' | campo=' + r351.linha_campo);
console.log('vermelhos=' + JSON.stringify(vermelhos) + (CAPT ? ' capturas=' + CAPT : ''));
console.log('P352_REGISTO ' + OUT + ' bytes=' + statSync(OUT).size);
process.exit(veredito === 'P352_PARIDADE_OK' ? 0 : 1);
