// Varredura da linha do painel que acabou de ser re-escrita: forma, escrita e cifras.
// Precisa de argv: caminho do ficheiro do painel. Sai 2 se a agulha da linha nao for encontrada.
const fs = require('node:fs');
const crypto = require('node:crypto');

const alvo = process.argv[2];
if (!alvo) {
  console.log('ABORTA: falta o caminho do painel em argv[2]');
  process.exit(2);
}
const texto = fs.readFileSync(alvo, 'utf8');
const linhas = texto.split('\n');

const PROIBIDAS = [
  ['cirilico', [0x0400, 0x04ff]],
  ['grego', [0x0370, 0x03ff]],
  ['CJK', [0x4e00, 0x9fff]],
  ['arabe', [0x0600, 0x06ff]],
  ['hebraico', [0x0590, 0x05ff]],
  ['devanagari', [0x0900, 0x097f]],
];

function varre(rotulo, corpo) {
  const semSpans = corpo.replace(/<code>[^<]*<\/code>/g, ' ');
  const adj = [];
  const re = /[A-Za-z\u00c0-\u00ff][0-9]|[0-9][A-Za-z\u00c0-\u00ff]/g;
  for (const m of semSpans.matchAll(re)) {
    adj.push({ pos: m.index, ctx: semSpans.slice(Math.max(0, m.index - 14), m.index + 15) });
  }
  const forasteiras = [];
  for (let i = 0; i < semSpans.length; i++) {
    const cp = semSpans.codePointAt(i);
    for (const [nome, [a, b]] of PROIBIDAS) {
      if (cp >= a && cp <= b) forasteiras.push({ nome, cp: cp.toString(16), pos: i });
    }
  }
  const spans = (corpo.match(/<code>/g) || []).length;
  const spansFecho = (corpo.match(/<\/code>/g) || []).length;
  console.log(
    rotulo +
      ' celulas_por_pipe=' + (corpo.split('|').length - 1) +
      ' spans_abre=' + spans + ' spans_fecha=' + spansFecho +
      ' adjacencia_fora_dos_spans=' + adj.length +
      ' nao_latina_fora_dos_spans=' + forasteiras.length
  );
  for (const a of adj.slice(0, 12)) console.log('  ADJ pos=' + a.pos + ' [' + a.ctx + ']');
  for (const f of forasteiras.slice(0, 12)) console.log('  GLIFO ' + f.nome + ' U+' + f.cp + ' pos=' + f.pos);
  return { adj: adj.length, glifos: forasteiras.length };
}

// Fixtures: provam que as duas reguas disparam antes de qualquer zero ser assinado.
const fx = varre('FIXTURE_adj', 'o token abc123 fica aqui e 9vezes tambem');
const alvoFix = varre('FIXTURE_glifo_real', 'x\u5ddd y');
if (fx.adj < 1) {
  console.log('ABORTA: a regua de adjacencia nao disparou no fixture');
  process.exit(2);
}
if (alvoFix.glifos < 1) {
  console.log('ABORTA: a regua de escrita nao latina nao disparou no fixture');
  process.exit(2);
}

let achadas = 0;
linhas.forEach((l, i) => {
  if (l.indexOf('<h2>Pend\u00eancias (') === -1) return;
  achadas++;
  const linha = i + 1;
  const bytes = Buffer.byteLength(l, 'utf8');
  const md5 = crypto.createHash('md5').update(l, 'utf8').digest('hex');
  console.log('LINHA=' + linha + ' bytes=' + bytes + ' md5=' + md5);
  console.log('  comeca=' + JSON.stringify(l.slice(0, 78)));
  varre('  FORMA', l);
  const seisTrinta = (l.match(/63 itens/g) || []).length;
  const sessentaUm = (l.match(/61 itens/g) || []).length;
  const pen63 = (l.match(/PEN-63/g) || []).length;
  const conta63 = (l.match(/conta-pen-do-ledger-04-12-conta-63\.txt/g) || []).length;
  const soma63 = (l.match(/soma 63/g) || []).length;
  console.log('  contagens "63 itens"=' + seisTrinta + ' "61 itens"=' + sessentaUm + ' "PEN-63"=' + pen63 + ' "captura 63"=' + conta63 + ' "soma 63"=' + soma63);
});
if (achadas !== 1) {
  console.log('ABORTA: linhas de Pendencias encontradas = ' + achadas + ' (esperava 1)');
  process.exit(2);
}
console.log('bytes_ficheiro=' + Buffer.byteLength(texto, 'utf8') + ' md5_ficheiro=' + crypto.createHash('md5').update(texto, 'utf8').digest('hex') + ' linhas=' + linhas.length);
console.log('VARREDURA_FEITA');
