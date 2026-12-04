// Censo das citacoes com prefixo na linha do ledger: caminho -> bytes/md5 do disco.
// argv[2] = repo, argv[3] = numero da linha.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const REPO = process.argv[2];
const LINHA = Number(process.argv[3]);
if (!REPO || !Number.isInteger(LINHA)) {
  console.log('ABORTA: uso: node peca.cjs <repo> <linha>');
  process.exit(2);
}
const linhas = fs.readFileSync(path.join(REPO, 'docs/roadmap-master.md'), 'utf8').split('\n');
if (linhas.length < LINHA) {
  console.log('ABORTA: o ficheiro tem ' + linhas.length + ' linhas e pedem-se ' + LINHA);
  process.exit(2);
}
const corpo = linhas[LINHA - 1];
const re = /(?:scripts|evidence|sql|app|docs|worker-deploy[A-Za-z0-9_.\-]*)\/[A-Za-z0-9_.\-\u00c0-\u00ff]+/g;
const vistos = new Map();
for (const m of corpo.matchAll(re)) {
  const p = m[0].replace(/[.,;:]$/, '');
  vistos.set(p, (vistos.get(p) || 0) + 1);
}
let faltam = 0;
for (const [p, vezes] of vistos) {
  const caminho = path.join(REPO, p);
  if (!fs.existsSync(caminho)) {
    console.log('AUSENTE ' + p + ' vezes=' + vezes);
    faltam++;
    continue;
  }
  const b = fs.readFileSync(caminho);
  console.log('NO_DISCO ' + p + ' vezes=' + vezes + ' bytes=' + b.length + ' md5=' + crypto.createHash('md5').update(b).digest('hex'));
}
console.log('CENSO_CITACOES_FEITO linhas=' + linhas.length + ' caminhos=' + vistos.size + ' ausentes=' + faltam);
