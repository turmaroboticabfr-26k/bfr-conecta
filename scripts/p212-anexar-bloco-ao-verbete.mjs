import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

// Annexo guarded dum bloco de paragrafos dentro duma seccao do verbete, com os eixos passados por argv para nao
// nascer um ficheiro por volta. A versao de sessao que annexou a volta 18 tinha uma guarda de nao-duplicacao que
// nunca mordia: ela procurava a MARCA no VERBETE de antes, mas a MARCA que lhe dei nao estava no BLOCO (partira-se
// a meio da palavra `reguas` porque o `e` leva acento), por isso a recusa do segundo anexo ficava dependente dum
// dactilografado meu. A guarda passa a exigir que a MARCA viva UMA vez no bloco -- uma guarda cujo objeto pode nao
// existir nao e guarda, e o seu exito nao distingue o verde do caso em que nada foi julgado.
// O VERBETE e argv e nao uma constante congelada: assim a peca e testavel contra uma copia de trabalho e o
// fixture discrimina as duas guardas sem escrever no original.
// Uso: node scripts/p212-anexar-bloco-ao-verbete.mjs <verbete> <bloco> <captura-p173> <prova-contador> <marca> <backup> [ancora]
const [VERBETE, BLOCO, CAPTURAS, PROVA, MARCA, BACKUP] = process.argv.slice(2, 8);
const ANCHOR = process.argv[8] || '**Limites desta volta.**';
const MARCADOR_FIXTURE = 'PROVA_FIXTURE';

if (!VERBETE || !BLOCO || !CAPTURAS || !PROVA || !MARCA || !BACKUP) {
  throw new Error('ABORTA: faltam argumentos: verbete, bloco, captura, prova, marca, backup [-- ancora opcional]');
}
for (const p of [VERBETE, BLOCO, CAPTURAS, PROVA, BACKUP]) {
  // path.isAbsolute e nao uma lista de prefixos: em Windows o separador legitimo e a barra invertida, e uma
  // guarda que recusa o que o proprio `path.join` produz nao e guarda de caminho nenhum -- e um ramo morto
  // que so produz falsos.
  if (!path.isAbsolute(p)) fail('caminho nao absoluto: ' + p);
}
function fail(m) {
  console.log('ABORTA: ' + m);
  process.exit(1);
}
for (const p of [VERBETE, BLOCO, CAPTURAS, PROVA]) if (!fs.existsSync(p)) fail('nao existe ' + p);
if (fs.existsSync(BACKUP)) fail('backup ja existe ' + BACKUP);

const corpo = fs.readFileSync(VERBETE, 'utf8');
if (!corpo.endsWith('\n')) fail('verbete nao termina em salto de linha');
const bloco = fs.readFileSync(BLOCO, 'utf8');
if (bloco.trim().length === 0) fail('bloco vazio');
if (!bloco.endsWith('\n')) fail('bloco nao termina em salto de linha');

const occBloco = bloco.split(MARCA).length - 1;
if (occBloco === 0) fail('a marca nao aparece no bloco, logo a guarda de nao-duplicacao nao morderia nada: [' + MARCA + ']');
if (occBloco !== 1) fail('a marca aparece ' + occBloco + ' vezes no bloco, esperava 1: [' + MARCA + ']');
if (corpo.indexOf(MARCA) !== -1) fail('a marca desta volta ja existe no verbete');

if (bloco.indexOf(ANCHOR) !== -1) fail('o bloco reproduz a ancora e partiria a unicidade dela');
const nAnc = corpo.split(ANCHOR).length - 1;
if (nAnc !== 1) fail('ancora nao unica: ' + nAnc + ' ocorrencias');
const idx = corpo.indexOf(ANCHOR);
if (corpo[idx - 1] !== '\n' || corpo[idx - 2] !== '\n') fail('a ancora nao vem depois de uma linha em branco');
const BT = String.fromCharCode(96);
if ((bloco.split(BT).length - 1) % 2 !== 0) fail('backticks impares no bloco');

const varredura = fs.readFileSync(CAPTURAS, 'utf8');
const cand = varredura.match(/^CANDIDATOS_ADJACENCIA=(\d+)/m);
if (!cand) fail('a varredura do bloco nao imprime CANDIDATOS_ADJACENCIA');
if (cand[1] !== '0') fail('o bloco traz ' + cand[1] + ' candidatos de letra-colada-a-digito');
const latino = varredura.match(/^FORA_DO_LATINO=(\d+)/m);
if (!latino) fail('a varredura do bloco nao imprime FORA_DO_LATINO');
if (latino[1] !== '0') fail('o bloco traz ' + latino[1] + ' glifos fora do latino');
const linhasFix = varredura.split('\n').filter((l) => l.startsWith(MARCADOR_FIXTURE)).length;
if (linhasFix === 0) fail('a captura do bloco nao imprimiu nenhuma linha de ' + MARCADOR_FIXTURE);
const provaTxt = fs.readFileSync(PROVA, 'utf8');
const semFix = (provaTxt.match(/capturas_sem_fixture=(\d+)/) || [])[1];
if (semFix !== '0') fail('a prova do contador nao deu capturas_sem_fixture=0, deu ' + String(semFix));

const titulos = bloco.split('\n').filter((s) => s.startsWith('#')).length;
if (titulos !== 0) fail('o bloco tem ' + titulos + ' titulos, esperava 0 porque e inserido dentro duma seccao');
const paragrafos = bloco.split('\n').filter((s) => s.startsWith('**')).length;
if (paragrafos < 1) fail('o bloco nao tem nenhum paragrafo em negrito');

const texto_inserido = bloco.endsWith('\n\n') ? bloco : bloco + '\n';
const saida = corpo.slice(0, idx) + texto_inserido + corpo.slice(idx);
fs.writeFileSync(BACKUP, corpo, 'utf8');
fs.writeFileSync(VERBETE, saida, 'utf8');

const relido = fs.readFileSync(VERBETE, 'utf8');
const occAntes = corpo.split(MARCA).length - 1;
const occDepois = relido.split(MARCA).length - 1;
console.log('verbete=' + VERBETE);
console.log('ancora=' + ANCHOR + ' marca=' + MARCA);
console.log('marca_ocorrencias_no_bloco=' + occBloco + ' marca_antes=' + occAntes + ' marca_depois=' + occDepois);
console.log('marca_acrescentou_uma=' + String(occDepois - occAntes === 1));
console.log('bytes_antes=' + Buffer.byteLength(corpo, 'utf8') + ' bytes_bloco=' + Buffer.byteLength(texto_inserido, 'utf8') + ' bytes_depois=' + Buffer.byteLength(relido, 'utf8'));
console.log('linhas_antes=' + corpo.split('\n').length + ' linhas_depois=' + relido.split('\n').length);
console.log('titulos_no_bloco=' + titulos + ' paragrafos_em_negrito_no_bloco=' + paragrafos + ' linhas_de_fixture_na_capture_do_bloco=' + linhasFix);
console.log('ancora_ocorrencias_depois=' + (relido.split(ANCHOR).length - 1));
console.log('prefixa_inalterada=' + String(relido.slice(0, idx) === corpo.slice(0, idx)));
console.log('sufixa_inalterada=' + String(relido.slice(idx + texto_inserido.length) === corpo.slice(idx)));
console.log('backticks_pares_depois=' + String((relido.split(BT).length - 1) % 2 === 0));
console.log('md5_antes=' + crypto.createHash('md5').update(corpo).digest('hex').slice(0, 8));
console.log('md5_depois=' + crypto.createHash('md5').update(relido).digest('hex').slice(0, 8));
