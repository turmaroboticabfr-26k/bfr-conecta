// Resumo medido dos registos do ciclo: bytes, pegada e os campos de cima, sem despejar o corpo todo.
// argv[2] = caminho do repo. argv[3], se dado, e o nome de um ficheiro de saida fora do repo.
// A lista de abaixo e um sub-conjunto escolhido a mao, transcrito do inventario do ciclo
// (`evidence/inventario-ciclo-sm135ba.txt`, cuja saida do gerador e `INVENTARIO_FEITO fichas=39`) no momento da
// escrita da pieza; correr a pieza nao re-le o inventario, por isso um nome que saia de lista ou mude de classe
// entre dois instantes so se ve por `AUSENTE` nesta saida. O numero de fichas desta lista imprime-se no fim.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const REPO = process.argv[2];
const SAIDA = process.argv[3] || null;
if (!REPO) {
  console.log('ABORTA: falta o caminho do repo em argv[2]');
  process.exit(2);
}
const FICHEIROS = [
  'evidence/inventario-ciclo-sm135ba.txt',
  'evidence/p178-portao-da-portaria-sm135a.json',
  'evidence/p310-derivador-da-v152-sm135b.json',
  'evidence/p310-derivador-da-v152-sm135c.json',
  'evidence/p310-derivador-da-v152-sm135d.json',
  'evidence/p311-gerador-da-candidata-pen62-sm135e.json',
  'evidence/p311-gerador-da-candidata-pen62-sm135f.json',
  'evidence/p311-gerador-da-candidata-pen62-sm135x.json',
  'evidence/p311-gerador-da-candidata-pen62-sm135z.json',
  'evidence/p311-selfteste-sm135u.txt',
  'evidence/p311-selfteste-sm135v.txt',
  'evidence/p125-portadores-fora-do-indice-21-11-sm135aw.json',
  'evidence/p170-sm135f-vs-sm135x-VERMELHO.json',
  'evidence/p170-sm135x-vs-sm135z.json',
  'evidence/p73-entrar-por-senha-cadeias-20-11e-sm135k-VERMELHO.json',
  'evidence/qr-parser-de-statements-sm135s.json',
  'evidence/qr-portao-vivo-sm135ae.json',
  'evidence/qr-fonte-de-leitura-sm135af.json',
  'evidence/qr-nome-consultado-sm135ag.json',
  'evidence/qr-gate-do-ar-sm135ah.json',
  'evidence/qr-alcance-do-renome-sm135ak.json',
  'evidence/qr-causa-das-duas-perdas-sm135al.json',
  'evidence/qr-sonda-estado-das-contas-sm135n-REDIGIDO.txt',
  'evidence/sessao-censo-das-cadeias-sm135i.txt',
  'evidence/sessao-login-porteiro-monitor-sm135k.txt',
  'evidence/verifica-glifos-v152-sm135d.txt',
  'evidence/varredura-portao-v152-sm135f.txt',
  'evidence/qr-portao-do-ciclo-sm135bf-VERMELHO.json',
  'evidence/qr-portao-do-ciclo-sm135bg.json',
  'evidence/qr-portao-do-ciclo-sm135bh.json',
];
const LINHAS = [];
const di = (s) => { LINHAS.push(s); };
const log = (s) => { di(s); console.log(s); };

const cur = (v, n) => {
  const s = typeof v === 'string' ? v : JSON.stringify(v);
  return s.length > n ? s.slice(0, n) + '…' : s;
};

let ausentes = 0;
for (const rel of FICHEIROS) {
  const abs = path.join(REPO, rel);
  if (!fs.existsSync(abs)) {
    log('AUSENTE ' + rel);
    ausentes++;
    continue;
  }
  const corpo = fs.readFileSync(abs);
  const texto = corpo.toString('utf8');
  log('=== ' + rel + ' bytes=' + corpo.length + ' md5=' + crypto.createHash('md5').update(corpo).digest('hex'));
  if (rel.endsWith('.json')) {
    let j;
    try {
      j = JSON.parse(texto);
    } catch (e) {
      log('  NAO_E_JSON ' + e.message.slice(0, 80));
      continue;
    }
    for (const k of Object.keys(j)) {
      const v = j[k];
      if (v === null || typeof v !== 'object') {
        log('  ' + k + ' = ' + cur(v, 150));
      } else if (Array.isArray(v)) {
        log('  ' + k + ' = Array(' + v.length + ') ' + cur(v.slice(0, 2), 190));
      } else {
        log('  ' + k + ' = {' + Object.keys(v).join(', ') + '} ' + cur(v, 190));
      }
    }
  } else {
    const ls = texto.split('\n').filter((l) => l.trim().length);
    log('  linhas_nao_vazias=' + ls.length);
    log('  primeira=' + cur(ls[0], 190));
    for (const l of ls.slice(-4)) log('  ultimas=| ' + cur(l, 190));
  }
}
log('DIGESTER_FEITO ficheiros=' + FICHEIROS.length + ' ausentes=' + ausentes);

// A captura vai para fora do repo: staging-a dentro do repo faria o portao do indice varrer-se a si mesmo.
if (SAIDA) {
  const absSaida = path.resolve(SAIDA);
  const repoAbs = path.resolve(REPO);
  if (absSaida === repoAbs || absSaida.startsWith(repoAbs + path.sep)) {
    log('ABORTA: a saida tem de ficar fora do repo: ' + absSaida);
    process.exit(2);
  }
  if (fs.existsSync(absSaida)) {
    log('ABORTA: a captura ja existe ' + absSaida);
    process.exit(2);
  }
  const corpoSaida = LINHAS.join('\n') + '\n';
  fs.writeFileSync(absSaida, corpoSaida, 'utf8');
  const buf = Buffer.from(corpoSaida, 'utf8');
  console.log('ESCRITO ' + absSaida + ' linhas=' + LINHAS.length + ' bytes=' + buf.length + ' md5=' + crypto.createHash('md5').update(buf).digest('hex'));
}
