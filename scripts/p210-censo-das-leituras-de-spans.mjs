import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import path from 'node:path';

// A regua de adjacencia de letra com cifra retira antes os spans de backtick. Onde ela retira depende de como os
// delimitadores se emparelham, e o emparelhamento por ordem de aparecimento em todo o ficheiro desloca-se com um
// unico paragrafo de numero impar: a partir dai a limpa ja nao retira spans, retira a prosa que o deslocamento
// escolheu. Esta peca mede o emparelhamento e da a mesma regua sob as tres leituras possiveis, para que qualquer
// cifra de adjacencia se cite com a leitura que a produziu.
// A regua (RE, faixas e limpa) le-se do fonte do produtor; aborta se nao a ler, porque re-dactilogafa-la seria
// uma quarta instancia de mencao de origem que nao e origem.
const REPO = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
const PRODUTOR = path.join(REPO, 'scripts/p169-varredura-letra-digito-do-bloco.mjs');
const alvos = process.argv.slice(2);
if (!alvos.length) throw new Error('ABORTA: passe um ou mais caminhos absolutos como argumentos');
const fonte = readFileSync(PRODUTOR, 'utf8');
const linhaRE = fonte.split('\n').find((l) => l.startsWith('const RE = '));
const linhaLimpa = fonte.split('\n').find((l) => l.startsWith('const limpa = '));
if (!linhaRE || !linhaLimpa) throw new Error('ABORTA: a regua do produtor nao foi lida do fonte');
const RE = new Function('return ' + linhaRE.slice('const RE = '.length).replace(/;\s*$/, ''))();
const limpaWhole = new Function('return ' + linhaLimpa.slice('const limpa = '.length).replace(/;\s*$/, ''))();
const REg = new RegExp(RE.source, RE.flags.indexOf('g') >= 0 ? RE.flags : RE.flags + 'g');
const CRASE = String.fromCharCode(0x60);
const QUEBRA = String.fromCharCode(10);
const TAB = String.fromCharCode(9);
const RE_BRANCO = new RegExp(QUEBRA + '[ ' + TAB + ']*' + QUEBRA);
const RE_CR = new RegExp(String.fromCharCode(13), 'g');

function limpaPorLinha(t) {
  return t.split(QUEBRA).map((L) => limpaWhole(L)).join(QUEBRA);
}
function limpaPorParagrafo(t) {
  const saida = [];
  let buf = [];
  for (const L of t.split(QUEBRA)) {
    if (L.trim() === '') { if (buf.length) { saida.push(limpaWhole(buf.join(QUEBRA))); buf = []; } saida.push(''); }
    else buf.push(L);
  }
  if (buf.length) saida.push(limpaWhole(buf.join(QUEBRA)));
  return saida.join(QUEBRA);
}
function emparelhamento(t) {
  const marcas = [];
  for (let i = 0; i < t.length; i++) if (t[i] === CRASE) marcas.push(i);
  let mesmaLinha = 0, dentroDoParagrafo = 0, cruzaParagrafo = 0, charsCruzando = 0;
  for (let k = 0; k + 1 < marcas.length; k += 2) {
    const meio = t.slice(marcas[k], marcas[k + 1] + 1);
    const nl = (meio.match(new RegExp(QUEBRA, 'g')) || []).length;
    if (nl === 0) mesmaLinha += 1;
    else if (RE_BRANCO.test(meio)) { cruzaParagrafo += 1; charsCruzando += meio.length; }
    else dentroDoParagrafo += 1;
  }
  return { backticks: marcas.length, pares: mesmaLinha + dentroDoParagrafo + cruzaParagrafo,
    delimitador_sem_par: marcas.length % 2, pares_na_mesma_linha: mesmaLinha,
    pares_dentro_do_paragrafo: dentroDoParagrafo, pares_cruzando_paragrafo: cruzaParagrafo,
    chars_em_pares_que_cruzam_paragrafo: charsCruzando };
}
function mede(t) {
  const semCR = t.replace(RE_CR, '');
  const e = emparelhamento(semCR);
  const adj = (x) => (x.match(REg) || []).length;
  return Object.assign({ chars: semCR.length, bytes: Buffer.byteLength(t, 'utf8') }, e,
    { adj_bruto: adj(semCR), adj_whole: adj(limpaWhole(semCR)), adj_linha: adj(limpaPorLinha(semCR)), adj_paragrafo: adj(limpaPorParagrafo(semCR)) });
}
// O controlo tem de discriminar: um fixture em que as tres leituras coincidem nao prova a existencia das tres
// classes de par. Composto por codepoint, porque um fonte que denuncia uma familia nao lhe pode pertencer.
const FIX = ['a1', CRASE, 'b2', CRASE, QUEBRA + QUEBRA, 'c3', CRASE, 'd4', QUEBRA, 'e5', CRASE,
  QUEBRA + QUEBRA, 'f6', CRASE, 'g7', QUEBRA + QUEBRA, 'h8', CRASE, 'i9', CRASE].join('');
const fm = mede(FIX);
const classesDistintas = (fm.pares_na_mesma_linha > 0 ? 1 : 0) + (fm.pares_dentro_do_paragrafo > 0 ? 1 : 0) + (fm.pares_cruzando_paragrafo > 0 ? 1 : 0);
console.log('CONTROLO_FIXTURE ' + JSON.stringify(fm) + ' classes_de_par=' + classesDistintas);
if (classesDistintas !== 3) throw new Error('ABORTA: o fixture nao produziu as tres classes de par, deu ' + classesDistintas);
if (fm.adj_whole === fm.adj_linha && fm.adj_linha === fm.adj_paragrafo) throw new Error('ABORTA: as tres leituras coincidem no fixture, o controlo nao discrimina nada: ' + fm.adj_whole);
if (fm.delimitador_sem_par !== 1) throw new Error('ABORTA: o fixture perdeu o caso de delimitador impar, deu ' + fm.delimitador_sem_par);
console.log('PRODUTOR ' + PRODUTOR + ' bytes=' + Buffer.byteLength(fonte, 'utf8') + ' md5=' + createHash('md5').update(fonte).digest('hex').slice(0, 8));
for (const alvo of alvos) {
  const t = readFileSync(alvo, 'utf8');
  console.log('ALVO=' + path.basename(alvo) + ' ' + JSON.stringify(mede(t)));
}
