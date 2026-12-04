// Copia redigida da sonda: o endereco que nunca esteve no indice sai, o resto fica byte a byte igual.
// argv[2] = caminho do repo. A agulha le-se do artefacto de origem, nunca dactilografada aqui.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');

const REPO = process.argv[2];
if (!REPO) {
  console.log('ABORTA: falta o caminho do repo em argv[2]');
  process.exit(2);
}
const ORIGEM_SESSAO = 'C:/Users/pcmac/Documents/Qoder/2026-11-15/2e9c4296/qr-sonda-estado-das-contas-sm135n.txt';
const DESTINO = path.join(REPO, 'evidence/qr-sonda-estado-das-contas-sm135n-REDIGIDO.txt');
const PLANO = path.join(REPO, 'evidence/qr-sonda-estado-das-contas-sm135n.txt');

const fonte = fs.readFileSync(ORIGEM_SESSAO, 'utf8');

// A agulha e o local-part do endereco cujo nome NAO esta em nenhum ficheiro rastreado.
const mails = [...fonte.matchAll(/email=([^\s]+)/g)].map((m) => m[1]);
console.log('emails_lidos_da_origem=' + mails.length + ' ' + mails.map((e) => e.split('@')[0] + '@…').join(', '));
const rastreio = mails.map((e) => {
  const local = e.split('@')[0];
  let n = 0;
  try {
    n = execFileSync('git', ['grep', '-l', local, '--', '.'], { cwd: REPO, encoding: 'utf8' }).split('\n').filter(Boolean).length;
  } catch (err) {
    n = 0;
  }
  return { local, ficheiros_rastreados: n };
});
for (const r of rastreio) console.log('RASTREADO ' + r.local + ' = ' + r.ficheiros_rastreados);

const aRedigir = rastreio.filter((r) => r.ficheiros_rastreados === 0).map((r) => r.local);
if (aRedigir.length === 0) {
  console.log('ABORTA: nenhum endereco novo para redigir (todos ja rastreados) — a peca nao e para este estado');
  process.exit(2);
}
const FIXO = '[redigido-fora-do-indice]';
let saida = fonte;
for (const local of aRedigir) {
  const antes = (saida.match(new RegExp(local, 'g')) || []).length;
  if (antes === 0) {
    console.log('ABORTA: a agulha ' + local + ' nao casa nada — a redaccao seria falsa');
    process.exit(2);
  }
  saida = saida.split(local).join(FIXO);
  console.log('REDIGIDO ' + local + ' ocorrencias=' + antes);
}
for (const local of aRedigir) {
  if (saida.includes(local)) {
    console.log('ABORTA: a agulha ainda aparece na saida');
    process.exit(2);
  }
}
const sobram = [...saida.matchAll(/email=([^\s]+)/g)].map((m) => m[1]);
console.log('emails_na_saida=' + sobram.length + ' ' + sobram.map((e) => e.split('@')[0] + '@…').join(', '));

if (fs.existsSync(DESTINO)) {
  console.log('ABORTA: destino ja existe ' + DESTINO);
  process.exit(2);
}
fs.writeFileSync(DESTINO, saida, 'utf8');
const buf = fs.readFileSync(DESTINO);
console.log('destino=' + DESTINO);
console.log('origem bytes=' + Buffer.byteLength(fonte, 'utf8') + ' md5=' + crypto.createHash('md5').update(fonte, 'utf8').digest('hex'));
console.log('saida  bytes=' + buf.length + ' md5=' + crypto.createHash('md5').update(buf).digest('hex'));

// Linhas que diferem: tem de ser exactamente as que carregavam o endereco redigido.
const la = fonte.split('\n');
const lb = saida.split('\n');
let diferem = 0;
for (let i = 0; i < Math.max(la.length, lb.length); i++) {
  if (la[i] !== lb[i]) {
    diferem++;
    console.log('DIFERE linha=' + (i + 1));
  }
}
console.log('linhas_origem=' + la.length + ' linhas_saida=' + lb.length + ' linhas_que_diferem=' + diferem);

// O registo plano (copia nao redigida) que a peca de portabilidade fez para evidence/ sai do repo.
if (fs.existsSync(PLANO)) {
  const pb = fs.readFileSync(PLANO);
  console.log('plano_no_repo bytes=' + pb.length + ' md5=' + crypto.createHash('md5').update(pb).digest('hex') + ' igual_a_origem=' + (pb.toString('utf8') === fonte));
}
console.log('REDACCAO_FEITA');
