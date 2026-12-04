// Sonda dos dias que aparecem em datas da forma DD/1M no corpus que o p133 le.
// Existe para que a banda de dias do p133 seja medida e nao suposta: publica o
// histograma dos dias, o minimo, o maximo e as ocorrencias por ficheiro.
// Uso: node scripts/p305-sonda-dias-da-banda-de-data.cjs <SUFIXO>
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const SUF = process.argv[2];
if (!SUF) { console.log('P305_ABORTA falta o sufixo como argv[2]'); process.exit(2); }
const REPO = path.resolve(__dirname, '..');
const CORPUS = ['docs/roadmap-master.md', 'docs/auditoria-bfr-conecta.md'];
const OUT = path.join(REPO, 'evidence', 'p305-dias-da-banda-de-data-' + SUF + '.json');
if (fs.existsSync(OUT)) { console.log('P305_ABORTA ' + OUT + ' ja existe, de um sufixo novo'); process.exit(2); }

const RE_DATA = /\b(\d{2})\/(1[12])\b/g;
const porDia = Object.create(null);
const porFicheiro = Object.create(null);
const formas = Object.create(null);
let total = 0;

for (const rel of CORPUS) {
  const abs = path.join(REPO, rel);
  if (!fs.existsSync(abs)) { console.log('P305_ABORTA o corpus nao tem ' + rel); process.exit(2); }
  const texto = fs.readFileSync(abs, 'utf8');
  porFicheiro[rel] = { bytes: Buffer.byteLength(texto), md5_8: crypto.createHash('md5').update(texto).digest('hex').slice(0, 8), ocorrencias: 0 };
  let m;
  RE_DATA.lastIndex = 0;
  while ((m = RE_DATA.exec(texto)) !== null) {
    total += 1;
    porFicheiro[rel].ocorrencias += 1;
    porDia[m[1]] = (porDia[m[1]] || 0) + 1;
    const forma = m[1] + '/' + m[2];
    formas[forma] = (formas[forma] || 0) + 1;
  }
}

const dias = Object.keys(porDia).sort();
const diasNum = dias.map(Number);
const reg = {
  tipo: 'sonda_da_banda_de_dias',
  peca: 'scripts/p305-sonda-dias-da-banda-de-data.cjs',
  sufixo: SUF,
  corpus: porFicheiro,
  banda_atual_do_p133: { dias: '1[0-9]|2[0-9]', meses: '1[12]' },
  total_de_ocorrencias: total,
  dias_presentes: dias,
  minimo: diasNum.length ? Math.min(...diasNum) : null,
  maximo: diasNum.length ? Math.max(...diasNum) : null,
  histograma_por_dia: porDia,
  formas_completas: Object.keys(formas).sort().map((f) => f + '=' + formas[f]),
  dias_fora_da_banda_atual: dias.filter((d) => !(Number(d) >= 10 && Number(d) <= 29)),
  ocorrencias_fora_da_banda_atual: dias.filter((d) => !(Number(d) >= 10 && Number(d) <= 29)).reduce((s, d) => s + porDia[d], 0),
  o_que_prova: 'que dias aparecem em datas DD/1M no corpus lido pelo p133, com a contagem por dia e por ficheiro e a pegada de cada ficheiro',
  o_que_NAO_prova: 'que cada ocorrencia seja uma data de fecho: a sonda conta a forma, nao julga o sentido, e a banda de dias do p133 continua a ser governada pelos seus proprios portoes',
  em: new Date().toISOString()
};
fs.writeFileSync(OUT, JSON.stringify(reg, null, 1), 'utf8');
const buf = fs.readFileSync(OUT);
console.log('P305_DIAS_MEDIDOS total=' + total + ' dias_distintos=' + dias.length + ' min=' + reg.minimo + ' max=' + reg.maximo + ' fora_da_banda_atual=' + reg.dias_fora_da_banda_atual.length + ' ocorrencias_fora=' + reg['ocorrencias_fora_da_banda_atual']);
console.log('P305_REGISTO ' + OUT + ' bytes=' + buf.length + ' md5_8=' + crypto.createHash('md5').update(buf).digest('hex').slice(0, 8));
console.log('P305_HISTOGRAMA ' + dias.map((d) => d + ':' + porDia[d]).join(' '));
console.log('P305_FORA_DA_BANDA ' + JSON.stringify(reg.dias_fora_da_banda_atual));
