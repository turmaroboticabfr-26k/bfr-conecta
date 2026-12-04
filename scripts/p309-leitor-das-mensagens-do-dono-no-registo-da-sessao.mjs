// Leitor das mensagens do dono no registo da sessao, em streaming.
// O registo excede a string maxima do Node (medido: 1 793 432 644 bytes), por isso `readFileSync` morre com
// ERR_STRING_TOO_LONG e a unica via e `createReadStream` + `readline`.
// Nao ha default para nenhum dos dois argumentos: um caminho de registo lembrado aponta para outra sessao e uma
// data lembrada mede outro dia, e nos dois casos o zero sai verde sem medir nada.
// Uso: node scripts/p309-leitor-das-mensagens-do-dono-no-registo-da-sessao.mjs <registo.jsonl> <AAAA-MM-DD>
import fs from 'node:fs';
import readline from 'node:readline';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const CAM = process.argv[2];
const DIA = process.argv[3];
if (!CAM) throw new Error('ABORTA: passe o caminho do registo da sessao como argv[2]');
if (!DIA) throw new Error('ABORTA: passe o dia AAAA-MM-DD como argv[3], senao a data lembrada mede outro dia');
if (!/^\d{4}-\d{2}-\d{2}$/.test(DIA)) throw new Error('ABORTA: o dia tem de ter a forma AAAA-MM-DD, lido do molde — recebido ' + DIA);
if (!fs.existsSync(CAM)) throw new Error('ABORTA: sem registo em ' + CAM);

const EU = fs.readFileSync(fileURLToPath(import.meta.url), 'utf8');
const BYTES_ANTES = fs.statSync(CAM).size;
const rl = readline.createInterface({ input: fs.createReadStream(CAM, { encoding: 'utf8' }), crlfDelay: Infinity });

const correr = async () => {
  const todas = [];
  let leitas = 0, parseadas = 0, naoUsuario = 0, filtradas = 0, semEm = 0;
  for await (const l of rl) {
    leitas++;
    if (!l.trim()) continue;
    let o;
    try { o = JSON.parse(l); parseadas++; } catch (e) { continue; }
    const m = o.message || o;
    if ((o.role || m.role) !== 'user') { naoUsuario++; continue; }
    let c = m.content !== undefined ? m.content : o.content;
    if (Array.isArray(c)) c = c.filter((x) => x && x.type === 'text').map((x) => x.text).join(' ');
    if (typeof c !== 'string' || !c.length) continue;
    if (c.indexOf('<system-reminder>') !== -1 || c.indexOf('tool_use_id') !== -1 || c.indexOf('<command-name>') !== -1) { filtradas++; continue; }
    const em = o.timestamp || o.createdAt || null;
    if (!em) semEm++;
    if (typeof em === 'string' && em.indexOf(DIA) !== 0) continue;
    if (c.indexOf('This session is being continued') === 0) continue;
    todas.push({ em, chars: c.length, texto: c.replace(/\s+/g, ' ') });
  }
  const bytes_depois = fs.statSync(CAM).size;
  console.log('REGISTO bytes_antes=' + BYTES_ANTES + ' bytes_depois=' + bytes_depois + ' cresceu_durante_a_leitura=' + (bytes_depois !== BYTES_ANTES));
  console.log('LINHAS_LIDAS=' + leitas + ' PARSEADAS=' + parseadas + ' NAO_USUARIO=' + naoUsuario + ' FILTRADAS_POR_MARCA=' + filtradas + ' SEM_CARIMBO=' + semEm + ' DIA=' + DIA + ' MENSAGENS=' + todas.length);
  console.log('GUARDA_MENSAGENS_TODAS_COM_CARIMBO=' + (todas.every((t) => t.em !== null)));
  todas.forEach((t, i) => {
    console.log('#' + (i + 1) + ' ' + (t.em || 'sem-em') + ' chars=' + t.chars + ' :: ' + t.texto.slice(0, 300));
  });
  const bytes = Buffer.byteLength(EU);
  console.log('EMISSOR bytes=' + bytes + ' md5=' + createHash('md5').update(EU).digest('hex'));
  rl.close();
};
correr().catch((e) => { console.log('ERRO=' + e.message); process.exit(1); });
