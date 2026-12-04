// QR-T7: as duas perdas contadas pelo derivador p310 deixam de ser um campo do registo e passam a
// ter nome, linha e clausula. Porque esta peca existe: o registo p310-sm135d imprime
// perdas_contadas com intake_source 6->5 e exception_reason 5->4, e um "-1" sem localizacao nao
// prova que a perda e a clausa de bloqueio que a operacao diz ter tirado - pode ser uma escrita
// que se perdeu por engano. A conta so vale se cada ocorrencia tiver linha e contexto dos dois lados.
// So leitura: dois ficheiros do repo e um JSON do evidence. Nenhuma escrita alem do registo.
import fs from 'node:fs';
import crypto from 'node:crypto';

const REPO = 'C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta';
const A = REPO + '/bfr-candidata-v151-autorizacao-so-por-email/index.html';
const B = REPO + '/bfr-candidata-v152-portaria-sem-turno/index.html';
const REG = REPO + '/evidence/p310-derivador-da-v152-sm135d.json';
const TOKENS = ['intake_source', 'exception_reason'];
const SUF = process.argv[2];
if (!SUF) throw new Error('ABORTA: sufixo obrigatorio - sobrescrever a captura apaga o instante anterior');
const OUT = 'qr-causa-das-duas-perdas-' + SUF + '.json';
if (fs.existsSync(OUT)) throw new Error('ABORTA: ' + OUT + ' ja existe');
const md5 = (s) => crypto.createHash('md5').update(s, 'utf8').digest('hex');

const reg = JSON.parse(fs.readFileSync(REG, 'utf8'));
if (reg.veredito !== 'CANDIDATA_ESCRITA') throw new Error('ABORTA: o registo pinado nao e da candidata: ' + reg.veredito);
const esperado = new Map(reg.perdas_contadas.map((p) => [p[0], { antes: p[1], depois: p[2], perda: p[3] }]));
if (esperado.size !== TOKENS.length) throw new Error('ABORTA: o registo nao nomeia os dois tokens desta peca: ' + [...esperado.keys()]);

function ocorrencias(texto) {
  const linhas = texto.split('\n');
  const porLinha = [];
  let acum = 0;
  for (const l of linhas) { porLinha.push(acum); acum += Buffer.byteLength(l, 'utf8') + 1; }
  const byteToLine = (byte) => { let i = 0; while (i + 1 < porLinha.length && porLinha[i + 1] <= byte) i++; return i + 1; };
  const out = new Map();
  for (const t of TOKENS) {
    const lista = [];
    for (const m of texto.matchAll(new RegExp('\\b' + t + '\\b', 'g'))) {
      const linha = byteToLine(Buffer.byteLength(texto.slice(0, m.index), 'utf8'));
      lista.push({ linha, contexto: linhas[linha - 1].trim().slice(0, 150) });
    }
    out.set(t, lista);
  }
  return out;
}

const ta = fs.readFileSync(A, 'utf8');
const tb = fs.readFileSync(B, 'utf8');
const oa = ocorrencias(ta);
const ob = ocorrencias(tb);

const itens = TOKENS.map((t) => {
  const la = oa.get(t);
  const lb = ob.get(t);
  const chavesB = new Map(lb.map((o) => [o.contexto, o]));
  const soEmA = la.filter((o) => !chavesB.has(o.contexto));
  const e = esperado.get(t);
  return {
    token: t,
    antes_medido: la.length, depois_medido: lb.length, perda_medida: la.length - lb.length,
    antes_do_registo: e.antes, depois_do_registo: e.depois, perda_do_registo: e.perda,
    bate: la.length === e.antes && lb.length === e.depois && (la.length - lb.length) === e.perda,
    so_no_antes: soEmA,
  };
});

const out = {
  em: new Date().toISOString(),
  peca: 'qr-causa-das-duas-perdas-' + SUF + '.mjs',
  pinado: { registo: REG, bytes: fs.statSync(REG).size, md5: md5(fs.readFileSync(REG, 'utf8')), em_do_registo: reg.em },
  a: { ficheiro: A, bytes: Buffer.byteLength(ta, 'utf8'), md5: md5(ta) },
  b: { ficheiro: B, bytes: Buffer.byteLength(tb, 'utf8'), md5: md5(tb) },
  itens,
  resumo: {
    tokens: TOKENS.length,
    batem: itens.filter((i) => i.bate).length,
    ocorrencias_soltas: itens.reduce((s, i) => s + i.so_no_antes.length, 0),
  },
};
const meuFonte = fs.readFileSync('qr-causa-das-duas-perdas-' + SUF + '.mjs', 'utf8');
out.emissor_bytes = Buffer.byteLength(meuFonte, 'utf8');
out.emissor_md5 = md5(meuFonte);
fs.writeFileSync(OUT, JSON.stringify(out, null, 1) + '\n');
console.log('ESCRITO ' + OUT + ' bytes=' + fs.statSync(OUT).size + ' emissor=' + out.emissor_bytes + '/' + out.emissor_md5.slice(0, 12));
console.log('A ' + out.a.bytes + '/' + out.a.md5.slice(0, 12) + ' B ' + out.b.bytes + '/' + out.b.md5.slice(0, 12));
console.log('RESUMO ' + JSON.stringify(out.resumo));
for (const i of itens) {
  console.log('  ' + i.token + ' medido=' + i.antes_medido + '->' + i.depois_medido + ' registo=' + i.antes_do_registo + '->' + i.depois_do_registo + ' bate=' + i.bate);
  for (const o of i.so_no_antes) console.log('    SOLTA linha=' + o.linha + ' :: ' + o.contexto);
}
