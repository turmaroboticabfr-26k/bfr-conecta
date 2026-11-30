import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

// Anexa uma linha de adendo ao fim do diario, com a guarda de nao-duplicacao a morder em objeto medido.
// A face que esta peca carrega vem do p212: a volta 18 anexou o bloco do verbete com uma marca que eu
// dactilografei partida ao meio da palavra acentuada, pelo que a guarda comparava a marca com o verbete
// de antes e nunca mordeia nada -- um segundo anexo nao seria recusado. Aqui a agulha tem de aparecer
// UMA vez no BLOCO (_aborto com a contagem medida, nao com a minha expectativa) e zero vezes no diario.
// A forma do adendo e lida do bloco em disco, nunca da linha de comando, porque as palavras do titulo
// levam acentos e um glifo dactilografado no argv pode nao casar nada.
// Uso: node anexar-adendo-diario-volta18.mjs --bloco B --diario D --backup K --agulha A --varredura V --prova P
const A = {};
for (let i = 2; i < process.argv.length; i += 2) A[process.argv[i].replace(/^--/, '')] = process.argv[i + 1];
const { bloco, diario, backup, agulha, varredura, prova } = A;
for (const k of ['bloco', 'diario', 'backup', 'agulha', 'varredura', 'prova']) {
  if (!A[k]) fail('falta --' + k);
}
function fail(m) { console.log('ABORTA: ' + m); process.exit(1); }

// path.isAbsolute e nao lista de prefixos: em Windows o separador legitimo e a barra invertida e uma
// guarda que recusa o output do proprio node:path e um ramo morto que so produz falsos.
for (const p of [diario, bloco, backup, varredura, prova]) {
  if (!path.isAbsolute(p)) fail('caminho nao absoluto: ' + p);
}
for (const p of [diario, bloco, varredura, prova]) if (!fs.existsSync(p)) fail('nao existe ' + p);
if (fs.existsSync(backup)) fail('backup ja existe ' + backup);

const corpo = fs.readFileSync(diario, 'utf8');
const bloco_txt = fs.readFileSync(bloco, 'utf8');
const VAR = fs.readFileSync(varredura, 'utf8');
const PROVA = fs.readFileSync(prova, 'utf8');

if (!corpo.endsWith('\n')) fail('diario nao termina em salto de linha');
if (bloco_txt.trim().length === 0) fail('bloco vazio');
const FORMA_DE_ADENDO = /^- Adendo \(\d{1,2}\/\d{1,2}(?:,[^)]*)?\): \*\*/;
const mForma = bloco_txt.match(FORMA_DE_ADENDO);
if (!mForma) fail('o bloco nao comeca pela forma de adendo - a guarda velha era um literal datado do dia em que a peca nasceu e recusava as duas formas que o proprio diario usa (virgula de volta e outra data)');
if (!bloco_txt.endsWith('\n')) fail('o bloco nao termina em salto de linha');
const conteudo = bloco_txt.split('\n').filter((s) => s.trim() !== '');
if (conteudo.length !== 1) fail('o bloco nao e uma linha de conteudo, tem ' + conteudo.length);

const occBloco = bloco_txt.split(agulha).length - 1;
if (occBloco === 0) fail('a agulha nao aparece no bloco, logo a guarda de nao-duplicacao nao morderia nada: [' + agulha + ']');
if (occBloco !== 1) fail('a agulha aparece ' + occBloco + ' vezes no bloco, esperava 1: [' + agulha + ']');
const occDiarioAntes = corpo.split(agulha).length - 1;
if (occDiarioAntes !== 0) fail('a agulha ja existe no diario ' + occDiarioAntes + ' vezes, o adendo desta volta ja foi anexado');

const BT = String.fromCharCode(96);
if ((bloco_txt.split(BT).length - 1) % 2 !== 0) fail('backticks impares no bloco');

const eixoAdj = (VAR.match(/^CANDIDATOS_ADJACENCIA=(\d+)/m) || [])[1];
const eixoLatino = (VAR.match(/^FORA_DO_LATINO=(\d+)/m) || [])[1];
if (eixoAdj !== '0') fail('a varredura do bloco nao deu zero de adjacencia, deu ' + String(eixoAdj));
if (eixoLatino !== '0') fail('a varredura do bloco nao deu zero de nao-Latino, deu ' + String(eixoLatino));
const fixBloco = VAR.split('\n').filter((l) => l.startsWith('PROVA_FIXTURE')).length;
if (fixBloco === 0) fail('a varredura do bloco nao imprimiu nenhuma linha PROVA_FIXTURE');

const semFixture = (PROVA.match(/capturas_sem_fixture=(\d+)/) || [])[1];
if (semFixture === undefined) fail('a prova nao imprimiu capturas_sem_fixture, logo nao conta nada');
if (semFixture !== '0') fail('a captura do bloco tem ' + semFixture + ' linha(s) de fixture a zero: um zero de varredura sem fixture nao e falsificavel');

const texto = '\n' + bloco_txt;
const L = corpo.split('\n');
fs.writeFileSync(backup, corpo, 'utf8');
fs.writeFileSync(diario, corpo + texto, 'utf8');

const relido = fs.readFileSync(diario, 'utf8');
const R = relido.split('\n');
// R[R.length-1] e o artefacto do split dum ficheiro terminado em salto de linha, nao uma linha: a primeira
// corrida desta peca imprimiu chars_da_linha_nova=0 com o adendo la escrito, o que e leitura errada do
// quadro, nao ausencia de prova. Guarda-se o indice de onde se le e diz-se se o ficheiro acaba em terminador.
const idxNova = R[R.length - 1] === '' ? R.length - 1 : R.length;
const nova = R[idxNova - 1];
console.log('diario=' + diario);
console.log('bytes_antes=' + Buffer.byteLength(corpo, 'utf8') + ' bytes_bloco_ficheiro=' + Buffer.byteLength(bloco_txt, 'utf8') + ' bytes_texto_inserido=' + Buffer.byteLength(texto, 'utf8') + ' bytes_depois=' + Buffer.byteLength(relido, 'utf8'));
console.log('linhas_split_antes=' + L.length + ' linhas_split_depois=' + R.length);
console.log('prefixo_inalterado=' + String(relido.slice(0, corpo.length) === corpo));
console.log('sufixo_inserido_so_no_fim=' + String(relido.slice(corpo.length) === texto));
console.log('agulha=' + agulha);
console.log('data_do_adendo_lida_pela_guarda=[' + mForma[0].replace(/^- Adendo \(/, '').replace(/\): \*\*$/, '') + ']');
console.log('agulha_no_bloco=' + occBloco + ' agulha_no_diario_antes=' + occDiarioAntes + ' agulha_no_diario_depois=' + (relido.split(agulha).length - 1));
console.log('agulha_acrescentou_uma=' + String(relido.split(agulha).length - corpo.split(agulha).length === 1));
console.log('linha_nova_precedida_de_branco=' + String(relido[corpo.length] === '\n' && corpo.endsWith('\n')));
console.log('md5_antes=' + crypto.createHash('md5').update(corpo).digest('hex').slice(0, 8) + ' md5_depois=' + crypto.createHash('md5').update(relido).digest('hex').slice(0, 8));
console.log('diario_termina_em_salto_depois=' + String(relido.endsWith('\n')) + ' ultimo_elemento_do_split_vazio=' + String(R[R.length - 1] === ''));
console.log('linha_nova_numero=' + idxNova + ' chars_da_linha_nova=' + nova.length);
console.log('comeco_da_linha_nova=[' + nova.slice(0, 64) + ']');
console.log('fim_da_linha_nova=[' + nova.slice(-48) + ']');
