// Inventario medido do ciclo: nomes, bytes, pegadas, relogio e estado de rastreamento.
// argv[2] = caminho do repo. Filtragem por families de nome, lidas das constantes abaixo.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');

const REPO = process.argv[2];
if (!REPO || !fs.existsSync(REPO)) {
  console.log('ABORTA: falta o caminho do repo em argv[2] (ou nao existe)');
  process.exit(2);
}
const AGULHAS = ['sm135', 'pen-62', 'pen62', 'v152', 'qr-'];
const DIRETORIOS = ['evidence', 'scripts', 'sql', 'app', 'docs', 'bfr-candidata-v152-portaria-sem-turno'];

const rastreados = new Set(
  execFileSync('git', ['ls-files'], { cwd: REPO, encoding: 'utf8' }).split('\n').filter(Boolean)
);

const linhas = [];
let visitados = 0;
for (const d of DIRETORIOS) {
  const abs = path.join(REPO, d);
  if (!fs.existsSync(abs)) {
    linhas.push('DIRETORIO_AUSENTE ' + d);
    continue;
  }
  const st = fs.statSync(abs);
  if (!st.isDirectory()) {
    linhas.push('DIRETORIO_É_FICHEIRO ' + d);
    continue;
  }
  for (const nome of fs.readdirSync(abs)) {
    const cam = path.join(abs, nome);
    const cs = fs.statSync(cam);
    if (!cs.isFile()) continue;
    visitados++;
    const minus = nome.toLowerCase();
    if (!AGULHAS.some((a) => minus.includes(a))) continue;
    const corpo = fs.readFileSync(cam);
    const rel = (d + '/' + nome).replace(/\\/g, '/');
    linhas.push(
      rel +
        ' | bytes=' + corpo.length +
        ' | md5=' + crypto.createHash('md5').update(corpo).digest('hex') +
        ' | mtime=' + cs.mtime.toISOString() +
        ' | ' + (rastreados.has(rel) ? 'NO_INDICE' : 'SOLTO')
    );
  }
}
linhas.sort();
for (const l of linhas) console.log(l);
const noIndice = linhas.filter((l) => l.includes('NO_INDICE')).length;
const solto = linhas.filter((l) => l.includes('SOLTO')).length;
console.log(
  'INVENTARIO_FEITO fichas=' + linhas.length + ' no_indice=' + noIndice + ' solto=' + solto + ' visitados=' + visitados
);
