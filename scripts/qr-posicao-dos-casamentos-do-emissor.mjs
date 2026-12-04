// Localiza os casamentos da regua de rotulo de credencial do emissor dentro duma peca, por linha, coluna,
// classe e comprimento. O valor casado nunca se imprime: a prosa que reproduz o padrao passa a ser portadora
// dele, e foi por isso que este instrumento existe (04/12, §SM.135). A regua le-se da linha de definicao do
// fonte do emissor, nunca redactilografada, e a peca aborta se nao a ler ou se ela mudar de forma.
// Uso: node scripts/qr-posicao-dos-casamentos-do-emissor.mjs <caminho-da-peca>
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';

const REPO = 'C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta';
const EMISSOR = REPO + '/scripts/portao-indice.mjs';
const NOME_DA_LINHA = 'SENHA';
const PREFIXO_DA_LINHA = 'const ' + NOME_DA_LINHA + ' = ';

const alvo = process.argv[2];
if (!alvo) throw new Error('ABORTA: passe o caminho da peca');
if (!existsSync(alvo)) throw new Error('ABORTA: nao ha peca em ' + alvo);
if (!existsSync(EMISSOR)) throw new Error('ABORTA: nao ha emissor em ' + EMISSOR);

const md5 = (b) => createHash('md5').update(b).digest('hex');
const emissorBuf = readFileSync(EMISSOR);
const linha = emissorBuf.toString('utf8').split('\n').find((l) => l.startsWith(PREFIXO_DA_LINHA));
if (!linha) throw new Error('ABORTA: nao li a linha da regua no fonte do emissor');
const PADRAO = new Function('return ' + linha.slice(PREFIXO_DA_LINHA.length).replace(/;\s*$/, ''))();
if (typeof PADRAO.source !== 'string' || !PADRAO.source.includes('{6,24}')) {
  throw new Error('ABORTA: a regua lida do emissor nao traz a faixa de seis a vinte e quatro, a peca deixou de medir o que diz');
}

const alvoBuf = readFileSync(alvo);
const texto = alvoBuf.toString('utf8');
const inicioDeLinha = [0];
for (const l of texto.split('\n')) inicioDeLinha.push(inicioDeLinha[inicioDeLinha.length - 1] + l.length + 1);

console.log('POSICAO_FEITA em=' + new Date().toISOString() +
  ' emissor_bytes=' + emissorBuf.length + ' emissor_md5=' + md5(emissorBuf) +
  ' flags=' + PADRAO.flags + ' linha_da_regua=' + (emissorBuf.toString('utf8').split('\n').indexOf(linha) + 1));
console.log('alvo=' + alvo + ' alvo_bytes=' + alvoBuf.length + ' alvo_md5=' + md5(alvoBuf));

const re = new RegExp(PADRAO.source, PADRAO.flags);
let m, n = 0;
while ((m = re.exec(texto)) !== null) {
  n++;
  const i = inicioDeLinha.findIndex((p) => p > m.index) - 1;
  console.log('CASAMENTO_' + n + ' linha=' + (i + 1) + ' coluna=' + (m.index - inicioDeLinha[i] + 1) +
    ' classe=' + m[1] + ' comp=' + m[2].length + ' abrange_quebras=' + String(m[0].includes('\n')));
  if (m.index === re.lastIndex) re.lastIndex++;
}
console.log('TOTAL_CASAMENTOS=' + n + ' valores_impressos=0');
