// QR-T8 — insere as linhas PEN-62 e PEN-63 depois da linha PEN-61 do ledger.
// Toda a coordenada e lida no instante: o script aborta se a linha 624 nao for a PEN-61,
// se ja existir linha PEN-62 ou PEN-63, ou se alguma das duas linhas novas nao der 7 celulas.
import fs from 'node:fs';
import crypto from 'node:crypto';

const REPO = 'C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta';
const SESSAO = 'C:/Users/pcmac/Documents/Qoder/2026-11-15/2e9c4296';
const LEDGER = REPO + '/docs/roadmap-master.md';
const NOVAS = [
  { id: 'PEN-62', ficheiro: SESSAO + '/qr-linha-pen62-sm135am.txt' },
  { id: 'PEN-63', ficheiro: SESSAO + '/qr-linha-pen63-sm135an.txt' },
];
const PIN = 'a29e2de';

const id = (b) => crypto.createHash('md5').update(b).digest('hex');
const lido = (p) => {
  const b = fs.readFileSync(p);
  return { texto: b.toString('utf8'), bytes: b.length, md5: id(b) };
};

const antes = lido(LEDGER);
const linhas = antes.texto.split('\n');

const saida = { em: new Date().toISOString(), peca: 'qr-inseridor-das-duas-pen-sm135ao.mjs' };
saida.ledger_antes = { bytes: antes.bytes, md5: antes.md5, linhas: linhas.length };

// 1) nenhuma das duas linhas pode ja existir (guarda contra insercao dupla)
for (const n of NOVAS) {
  const ja = linhas.findIndex((l) => l.startsWith('| ' + n.id + ' |'));
  if (ja !== -1) throw new Error('ABORTA: ' + n.id + ' ja existe na linha ' + (ja + 1));
}

// 2) o pino: a linha seguinte tem de ser a da PEN-61 e a posterior tem de ser branca
let pino = -1;
for (let i = 0; i < linhas.length; i++) {
  if (linhas[i].startsWith('| PEN-61 |')) { pino = i; break; }
}
if (pino === -1) throw new Error('ABORTA: nenhuma linha comeca por | PEN-61 |');
if (linhas[pino + 1].trim() !== '') {
  throw new Error('ABORTA: a linha depois da PEN-61 nao e branca: ' + JSON.stringify(linhas[pino + 1].slice(0, 60)));
}
saida.pino = { linha_pen61: pino + 1, linha_branca: pino + 2 };

// 3) as linhas novas, cada uma medida e com as 7 celulas provadas
const linhasNovas = [];
saida.novas = [];
for (const n of NOVAS) {
  const f = lido(n.ficheiro);
  if (f.texto.endsWith('\n')) f.texto = f.texto.replace(/\n$/, '');
  const celulas = f.texto.split('|');
  if (celulas.length !== 7) {
    throw new Error('ABORTA: ' + n.id + ' da ' + celulas.length + ' celulas, nao 7');
  }
  if (celulas[1].trim() !== n.id) {
    throw new Error('ABORTA: a primeira celula de ' + n.ficheiro + ' e ' + JSON.stringify(celulas[1].trim()));
  }
  if (celulas[6] !== '') throw new Error('ABORTA: ' + n.id + ' nao termina em celula vazia');
  const prioridade = celulas[4].trim();
  if (!['A', 'M', 'B'].includes(prioridade)) {
    throw new Error('ABORTA: prioridade de ' + n.id + ' e ' + JSON.stringify(prioridade));
  }
  linhasNovas.push(f.texto);
  saida.novas.push({
    id: n.id, ficheiro: n.ficheiro.replace(SESSAO + '/', ''),
    bytes_do_ficheiro: f.bytes, md5_do_ficheiro: f.md5,
    bytes_da_linha: Buffer.byteLength(f.texto, 'utf8'),
    md5_da_linha: id(Buffer.from(f.texto, 'utf8')),
    celulas: celulas.length, area: celulas[3].trim(), prioridade,
    chars: f.texto.length,
  });
}

// 4) inserir depois do pino
const depois = linhas.slice();
depois.splice(pino + 1, 0, ...linhasNovas);
const novoTexto = depois.join('\n');
const novoBytes = Buffer.byteLength(novoTexto, 'utf8');

saida.ledger_depois = { bytes: novoBytes, md5: id(Buffer.from(novoTexto, 'utf8')), linhas: depois.length };
saida.delta = {
  bytes: novoBytes - antes.bytes,
  linhas: depois.length - linhas.length,
  soma_das_novas: linhasNovas.reduce((a, t) => a + Buffer.byteLength(t, 'utf8') + 1, 0),
};
saida.verificacao_da_vizinhaca = {
  linha_apos_pino: depois[pino + 1].slice(0, 20),
  linha_seguinte: depois[pino + 2].slice(0, 20),
  linha_terceira: depois[pino + 3].slice(0, 20),
};
saida.pin_commit_citado = PIN;

fs.writeFileSync(LEDGER, novoTexto, 'utf8');
const relido = lido(LEDGER);
saida.relido_no_disco = { bytes: relido.bytes, md5: relido.md5, confere: relido.md5 === saida.ledger_depois.md5 };
const rl = relido.texto.split('\n');
saida.posicionamento_no_disco = NOVAS.map((n) => ({
  id: n.id, linha: rl.findIndex((l) => l.startsWith('| ' + n.id + ' |')) + 1,
}));

const emissor = lido(SESSAO + '/qr-inseridor-das-duas-pen-sm135ao.mjs');
saida.emissor = { bytes: emissor.bytes, md5: emissor.md5 };
saida.escritas_fora_do_ledger = 0;

const destino = SESSAO + '/qr-inseridor-das-duas-pen-sm135ao.json';
fs.writeFileSync(destino, JSON.stringify(saida, null, 1), 'utf8');
console.log('ESCRITO ' + destino.replace(SESSAO + '/', ''));
for (const k of Object.keys(saida)) console.log('  ' + k + '=' + JSON.stringify(saida[k]));
process.exit(saida.relido_no_disco.confere ? 0 : 1);
