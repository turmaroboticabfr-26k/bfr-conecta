#!/usr/bin/env node
// P231a — SERVIDOR LOCAL DA PROVA DA v147 (30/11). Le a shell do embed do worker NO BUNDLE (nao do candidato:
// a prova e sobre o artefacto que se publicaria) e serve public/ ao lado, registando cada pedido num jsonl.
// O sw-v4.js e virtual do worker (nao existe como ficheiro): localmente da 404 e essa classe e NOMEADA no
// conferidor — nunca confundida com falha. Uso: P231_SUF=<suf> node scripts/p231-serve-v147-local.mjs
import { readFileSync, writeFileSync, appendFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';

const DIR = 'C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta';
const BUNDLE = DIR + '/worker-deploy-v147-renome-uniesco';
const PUBLIC = BUNDLE + '/public';
const SUF = String(process.env.P231_SUF || '').trim();
if (!/^[a-z0-9]{2,12}$/.test(SUF)) throw new Error('ABORTA: P231_SUF em falta ou com forma inesperada');
const PORTA = Number(process.env.P231_PORTA || 8788);
const LOG = DIR + '/evidence/p231-pedidos-v147-' + SUF + '.jsonl';
const REG = DIR + '/evidence/p231-servidor-v147-' + SUF + '.json';
if (existsSync(LOG) || existsSync(REG)) throw new Error('ABORTA: ' + LOG + ' ou ' + REG + ' ja existe — use outro sufixo');
for (const f of [BUNDLE + '/worker.mjs', PUBLIC]) if (!existsSync(f)) throw new Error('ABORTA: falta ' + f.replace(DIR + '/', ''));

const PECA = fileURLToPath(import.meta.url);
const PECA_TXT = readFileSync(PECA, 'utf8');
const workerTxt = readFileSync(BUNDLE + '/worker.mjs', 'utf8');
const extrai = (src, marcador) => {
  const j = src.indexOf(marcador);
  if (j < 0) return null;
  const q = src.indexOf('"', j + marcador.length);
  if (q < 0) return null;
  let k = q + 1;
  for (;;) {
    const c = src.indexOf('"', k);
    if (c < 0) return null;
    let bs = 0, i = c - 1;
    while (src[i] === '\\') { bs++; i--; }
    if (bs % 2 === 0) return { ini: q, fim: c + 1, corpo: JSON.parse(src.slice(q, c + 1)) };
    k = c + 1;
  }
};
const eHtml = extrai(workerTxt, 'const HTML = ');
if (!eHtml) throw new Error('ABORTA: o embed HTML nao e extraivel do worker do bundle');

const tipos = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml', '.pdf': 'application/pdf' };
const tipo = (p) => tipos[p.slice(p.lastIndexOf('.'))] || 'application/octet-stream';
const pedidos = [];
const servidor = createServer((req, res) => {
  const em = new Date().toISOString();
  const caminho = String(req.url || '/');
  const so = caminho.split('?')[0].split('#')[0];
  let corpo = null, status = 200, alvo = null;
  if (so === '/' || so === '/index.html') {
    corpo = Buffer.from(eHtml.corpo, 'utf8'); alvo = '(embed HTML do worker)';
  } else {
    const nome = decodeURIComponent(so).replace(/^\/+/, '');
    const destino = PUBLIC + '/' + nome;
    if (!nome || nome.indexOf('..') >= 0 || !existsSync(destino) || !statSync(destino).isFile()) {
      status = 404; corpo = Buffer.from('nao encontrado', 'utf8'); alvo = '(inexistente no public local)';
    } else { corpo = readFileSync(destino); alvo = nome; }
  }
  res.writeHead(status, { 'content-type': status === 200 ? tipo(so === '/' ? 'x.html' : so) : 'text/plain; charset=utf-8', 'cache-control': 'no-store', 'content-length': corpo.length });
  res.end(corpo);
  const linha = { em, metodo: req.method, caminho, status, bytes: corpo.length, alvo };
  pedidos.push(linha);
  appendFileSync(LOG, JSON.stringify(linha) + '\n');
});
servidor.listen(PORTA, '127.0.0.1', () => {
  writeFileSync(REG, JSON.stringify({
    veredito: 'P231_SERVIDOR_OK', programa: 'scripts/p231-serve-v147-local.mjs', sufixo: SUF,
    em: new Date().toISOString(), emissor_bytes: Buffer.byteLength(PECA_TXT), emissor_md5: createHash('md5').update(PECA_TXT).digest('hex'),
    url: 'http://127.0.0.1:' + PORTA + '/', bundle: BUNDLE.replace(DIR + '/', ''),
    html_servido: { bytes: Buffer.byteLength(eHtml.corpo), md5: createHash('md5').update(eHtml.corpo).digest('hex') },
    public_lista: readdirSync(PUBLIC).sort(), log: LOG.replace(DIR + '/', ''),
  }, null, 2) + '\n');
  console.log('P231_SERVIDOR_OK http://127.0.0.1:' + PORTA + '/ — log=' + LOG.replace(DIR + '/', ''));
});
process.on('SIGINT', () => servidor.close(() => process.exit(0)));
