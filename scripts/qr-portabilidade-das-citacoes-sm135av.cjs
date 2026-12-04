// Peça de portabilidade das citações do §SM.135: copia artefactos de sessão para o repo,
// prova a identidade por cmp (mesmos bytes e mesma pegada) e re-escreve as citações nuas
// com o prefixo do destino. Corre em dois modos: --censo só relata, --aplica escreve.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const REPO = 'C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta/';
const SESSAO = 'C:/Users/pcmac/Documents/Qoder/2026-11-15/2e9c4296/';
const MODO = process.argv[2];
if (MODO !== '--censo' && MODO !== '--aplica') {
  console.log('ABORTA: modo obrigatorio, --censo ou --aplica');
  process.exit(2);
}
const DESTINOS = [
  ['evidence/', 'p170-sm135f-vs-sm135x-VERMELHO.json'], ['evidence/', 'p170-sm135x-vs-sm135z.json'],
  ['evidence/', 'p311-selfteste-sm135u.txt'], ['evidence/', 'p311-selfteste-sm135v.txt'],
  ['evidence/', 'qr-alcance-do-renome-sm135ak.json'], ['evidence/', 'qr-causa-das-duas-perdas-sm135al.json'],
  ['evidence/', 'qr-fonte-de-leitura-sm135af.json'], ['evidence/', 'qr-gate-do-ar-sm135ah.json'],
  ['evidence/', 'qr-nome-consultado-sm135ag.json'], ['evidence/', 'qr-parser-de-statements-sm135s.json'],
  ['evidence/', 'qr-portao-vivo-sm135ae.json'], ['evidence/', 'qr-sonda-estado-das-contas-sm135n.txt'],
  ['evidence/', 'sessao-censo-das-cadeias-sm135i.txt'], ['evidence/', 'sessao-login-porteiro-monitor-sm135k.txt'],
  ['evidence/', 'varredura-portao-v152-sm135f.txt'], ['evidence/', 'verifica-glifos-v152-sm135d.txt'],
  ['scripts/', 'qr-alcance-do-renome-sm135ak.mjs'], ['scripts/', 'qr-causa-das-duas-perdas-sm135al.mjs'],
  ['scripts/', 'qr-inseridor-das-duas-pen-sm135ao.mjs'],
];
function md5(buf) { return crypto.createHash('md5').update(buf).digest('hex'); }
function pegar(caminho) { const b = fs.readFileSync(caminho); return { bytes: Buffer.byteLength(b, 'utf8'), md5: md5(b) }; }

// (A) toda citação com prefixo de directorio nas tres linhas tem de resolver em disco
const LINHAS = [625, 626, 814];
const ledger = fs.readFileSync(REPO + 'docs/roadmap-master.md', 'utf8').split('\n');
const cit = new RegExp('((?:scripts|evidence|sql|app|docs|bfr-candidata[A-Za-z0-9_.\\-]*)/[A-Za-z0-9_.\\-À-ÿ]+)([*\\u2026<]?)', 'g');
const faltam = [];
const vistas = new Set();
const families = [];
for (const n of LINHAS) {
  for (const m of (ledger[n - 1] || '').matchAll(cit)) {
    if (m[2]) { families.push(m[1] + m[2]); continue; }
    vistas.add(m[1]);
  }
}
console.log('prefixos_de_familia_na_prosa=' + families.length + ' ' + [...new Set(families)].join(', '));
for (const c of [...vistas].sort()) {
  const existe = fs.existsSync(REPO + c);
  if (!existe) faltam.push(c);
}
console.log('citacoes_com_prefixo=' + vistas.size + ' ausentes=' + faltam.length + (faltam.length ? ' ' + faltam.join(', ') : ''));
if (faltam.length) { console.log('ABORTA: citação sem ficheiro em disco'); process.exit(2); }

// (B) copiar com guarda de não sobrescrita e prova byte a byte
const copias = [];
for (const [dir, nome] of DESTINOS) {
  const orig = SESSAO + nome;
  const dest = REPO + dir + nome;
  if (!fs.existsSync(orig)) { console.log('ABORTA: origem ausente ' + nome); process.exit(2); }
  if (fs.existsSync(dest)) { console.log('ABORTA: destino ja existe ' + dir + nome); process.exit(2); }
  const antes = pegar(orig);
  if (MODO === '--aplica') {
    fs.copyFileSync(orig, dest);
    const depois = pegar(dest);
    if (depois.bytes !== antes.bytes || depois.md5 !== antes.md5) {
      console.log('ABORTA: copia divergente de ' + nome);
      process.exit(2);
    }
    copias.push({ caminho: dir + nome, bytes: depois.bytes, md5: depois.md5 });
  } else {
    copias.push({ caminho: dir + nome, bytes: antes.bytes, md5: antes.md5, ainda: 'por-copiar' });
  }
}
console.log('copias=' + copias.length + (MODO === '--aplica' ? ' identidade=byte-a-byte' : ' (simulacao)'));

// (C) re-escrever as citações nuas com o prefixo, com guardas de occurrences e de forma
const MAPA = new Map(DESTINOS.map(([d, n]) => [n, d + n]));
const celulasEsperadas = { 625: 7, 626: 7, 814: 4 };
let trocas = 0;
const linhasNovas = ledger.slice();
for (const n of LINHAS) {
  let l = linhasNovas[n - 1];
  for (const [nu, comPrefixo] of MAPA) {
    const padr = '`' + nu + '`';
    let contar = 0, i = l.indexOf(padr);
    while (i !== -1) { contar++; i = l.indexOf(padr, i + padr.length); }
    if (contar === 0) continue;
    if (contar !== 1) { console.log('ABORTA: ' + nu + ' aparece ' + contar + ' vezes na linha ' + n); process.exit(2); }
    l = l.split(padr).join('`' + comPrefixo + '`');
    trocas += contar;
  }
  const cel = l.split('|').length;
  if (cel !== celulasEsperadas[n]) { console.log('ABORTA: linha ' + n + ' da ' + cel + ' celulas, nao ' + celulasEsperadas[n]); process.exit(2); }
  linhasNovas[n - 1] = l;
}
console.log('trocas=' + trocas);
const antesLedger = pegar(REPO + 'docs/roadmap-master.md');
const saida = {
  peca: 'qr-portabilidade-das-citacoes-sm135av.cjs', modo: MODO, em: new Date().toISOString(),
  citacoes_com_prefixo: vistas.size, ausentes: faltam.length,
  copias, trocas_nuas_para_prefixadas: trocas,
  ledger_antes: antesLedger,
};
if (MODO === '--aplica') {
  const novo = linhasNovas.join('\n');
  const buffer = Buffer.from(novo, 'utf8');
  fs.writeFileSync(REPO + 'docs/roadmap-master.md', novo, 'utf8');
  saida.ledger_depois = pegar(REPO + 'docs/roadmap-master.md');
  saida.delta_bytes = saida.ledger_depois.bytes - antesLedger.bytes;
  saida.soma_dos_prefixos = trocas === 0 ? 0 : null;
  const relido = fs.readFileSync(REPO + 'docs/roadmap-master.md', 'utf8').split('\n');
  saida.pos_fixacao = LINHAS.map((n) => ({ linha: n, celulas: relido[n - 1].split('|').length }));
  saida.nuas_restantes = LINHAS.map((n) => [...MAPA.keys()].filter((k) => relido[n - 1].includes('`' + k + '`'))).flat();
}
fs.writeFileSync(SESSAO + 'qr-portabilidade-das-citacoes-sm135av-register.json', JSON.stringify(saida, null, 1), 'utf8');
console.log('REGISTO ' + SESSAO + 'qr-portabilidade-das-citacoes-sm135av-register.json');
console.log(JSON.stringify({ trocas, delta_bytes: saida.delta_bytes, pos_fixacao: saida.pos_fixacao, nuas_restantes: saida.nuas_restantes }));
