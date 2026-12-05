// P326 — INSERIDOR DA LINHA PEN-64 NO LEDGER (so o ledger, uma linha, nada mais). 05/12.
// Porque: a linha nova tem de entrar depois da PEN-63 e nao pode nascer de edicao manual duma tabela de 870 linhas.
// Toda a coordenada e lida no instante: aborta se a PEN-64 ja existir, se a linha seguinte a PEN-63 nao for branca,
// se a linha nao der 7 celulas, se a prioridade nao for A/M/B, e se os bytes das duas pecas SQL que a linha cita
// nao baterem com o que a linha diz - a cifra da ficha e conferida contra o disco, nao contra a memoria de quem a
// escreveu.
// Uso: node scripts/p326-inseridor-da-linha-pen64.mjs
import fs from 'node:fs';
import crypto from 'node:crypto';

const REPO = 'C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta';
const SESSAO = 'C:/Users/pcmac/Documents/Qoder/2026-11-15/2e9c4296';
const LEDGER = REPO + '/docs/roadmap-master.md';
const LINHA = SESSAO + '/qr-linha-pen64-sm137f.txt';
const PECAS = [
  'scripts/p325-pen64-porteiro-leitura-do-proprio-registro-ddl-candidata.sql',
  'scripts/p325-pen64-porteiro-leitura-do-proprio-registro-ddl-reversao.sql',
];

const id = (b) => crypto.createHash('md5').update(b).digest('hex');
const lido = (p) => { const b = fs.readFileSync(p); return { texto: b.toString('utf8'), bytes: b.length, md5: id(b) }; };
const com_milhar = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

const antes = lido(LEDGER);
const linhas = antes.texto.split('\n');
const saida = { em: new Date().toISOString(), peca: 'scripts/p326-inseridor-da-linha-pen64.mjs' };
saida.ledger_antes = { bytes: antes.bytes, md5: antes.md5, linhas: linhas.length };

if (linhas.some((l) => l.startsWith('| PEN-64 |'))) throw new Error('ABORTA: a PEN-64 ja existe no ledger');

let pino = -1;
for (let i = 0; i < linhas.length; i++) if (linhas[i].startsWith('| PEN-63 |')) pino = i;
if (pino === -1) throw new Error('ABORTA: nenhuma linha comeca por | PEN-63 |');
if (linhas[pino + 1].trim() !== '') throw new Error('ABORTA: a linha depois da PEN-63 nao e branca: ' + JSON.stringify(linhas[pino + 1].slice(0, 60)));
saida.pino = { linha_pen63: pino + 1, linha_branca: pino + 2 };

const f = lido(LINHA);
const texto = f.texto.endsWith('\n') ? f.texto.replace(/\n$/, '') : f.texto;
const celulas = texto.split('|');
if (celulas.length !== 7) throw new Error('ABORTA: a linha da ' + celulas.length + ' celulas, nao 7');
if (celulas[1].trim() !== 'PEN-64') throw new Error('ABORTA: a primeira celula e ' + JSON.stringify(celulas[1].trim()));
if (celulas[6] !== '') throw new Error('ABORTA: a linha nao termina em celula vazia');
const prioridade = celulas[4].trim();
if (!['A', 'M', 'B'].includes(prioridade)) throw new Error('ABORTA: prioridade ' + JSON.stringify(prioridade));

const pegas = PECAS.map((p) => {
  const b = fs.readFileSync(REPO + '/' + p);
  const milhar = com_milhar(b.length);
  if (!texto.includes(milhar)) throw new Error('ABORTA: a linha nao cita ' + milhar + ' B, que e o que o disco da para ' + p);
  return { ficheiro: p, bytes: b.length, milhar, citada_na_linha: true, md5: id(b) };
});
saida.pecas_citadas = pegas;
saida.linha = {
  bytes_do_ficheiro: f.bytes, md5_do_ficheiro: f.md5,
  bytes_da_linha: Buffer.byteLength(texto, 'utf8'), md5_da_linha: id(Buffer.from(texto, 'utf8')),
  celulas: celulas.length, area: celulas[3].trim(), prioridade, chars: texto.length,
};

const depois = linhas.slice();
depois.splice(pino + 1, 0, texto);
const novoTexto = depois.join('\n');
saida.ledger_depois = { bytes: Buffer.byteLength(novoTexto, 'utf8'), md5: id(Buffer.from(novoTexto, 'utf8')), linhas: depois.length };
saida.delta = {
  bytes: saida.ledger_depois.bytes - antes.bytes,
  linhas: depois.length - linhas.length,
  bytes_da_linha_mais_salto: Buffer.byteLength(texto, 'utf8') + 1,
};
saida.verificacao_da_vizinhaca = {
  linha_apos_pino: depois[pino + 1].slice(0, 14),
  linha_seguinte: depois[pino + 2].slice(0, 14),
};

fs.writeFileSync(LEDGER, novoTexto, 'utf8');
const relido = lido(LEDGER);
saida.relido_no_disco = { bytes: relido.bytes, md5: relido.md5, confere: relido.md5 === saida.ledger_depois.md5 };
saida.posicionamento_no_disco = relido.texto.split('\n').findIndex((l) => l.startsWith('| PEN-64 |')) + 1;
const emissor = lido(REPO + '/scripts/p326-inseridor-da-linha-pen64.mjs');
saida.emissor = { bytes: emissor.bytes, md5: emissor.md5 };
saida.escritas_fora_do_ledger = 0;

const destino = SESSAO + '/qr-inseridor-da-linha-pen64-sm137f.json';
fs.writeFileSync(destino, JSON.stringify(saida, null, 1) + '\n', 'utf8');
console.log('ESCRITO ' + destino.replace(SESSAO + '/', ''));
for (const k of Object.keys(saida)) console.log('  ' + k + '=' + JSON.stringify(saida[k]));
process.exit(saida.relido_no_disco.confere ? 0 : 1);
