import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';

// Corre os quatro ramos da guarda do anexo de adendo ao diario, cada um contra copias de trabalho, e declara em
// cada caso ONDE abortou e se o disco ficou igual. A face que isto paga e a da volta 18: uma guarda de
// nao-duplicacao sem objeto nao e guarda, e um ramo sem fixture que o faca doer e um ramo que eu posso ter
// escrito errado sem nunca o ver. O caso verde e o controlo que discrimina: e o mesmo bloco, a mesma agulha e a
// mesma base do anexo real, pelo que reproduzir os bytes daquele anexo e o que autoriza dizer que a peca versionada
// e a mesma regua da peca de sessao que escreveu o diario.
// Uso: node p215-fixture-da-guarda-do-anexo-do-diario.mjs <dir-de-trabalho-novo> <peca-anexo> <bloco> <diario-base> <captura-varredura> <prova> <diario-com-a-marca>
const [WORK, ANEXO, BLOCO, BASE, CAPTURAS, PROVA, POSDIARIO] = process.argv.slice(2, 9);
function fail(m) { console.log('ABORTA: ' + m); process.exit(1); }
if (!WORK || !ANEXO || !BLOCO || !BASE || !CAPTURAS || !PROVA || !POSDIARIO) fail('faltam argumentos: work anexo bloco base captura prova diario-com-marca');
for (const p of [WORK, ANEXO, BLOCO, BASE, CAPTURAS, PROVA, POSDIARIO]) if (!path.isAbsolute(p)) fail('caminho nao absoluto: ' + p);
for (const p of [ANEXO, BLOCO, BASE, CAPTURAS, PROVA, POSDIARIO]) if (!fs.existsSync(p)) fail('nao existe ' + p);
if (fs.existsSync(WORK)) fail('diretorio de trabalho ja existe ' + WORK);
fs.mkdirSync(WORK, { recursive: true });

const blocoTxt = fs.readFileSync(BLOCO, 'utf8');
const md5 = (s) => crypto.createHash('md5').update(s).digest('hex').slice(0, 8);
const MARCA = 'marca_ocorrencias_depois=0';
const AUSENTE = 'zz_agulha_que_nao_existe_neste_bloco_zz';
const REPETIDA = 'bloco';
const contagem = (t, a) => t.split(a).length - 1;

const casos = [
  { id: 'a_agulha_fora_do_bloco', agulha: AUSENTE, base: 'pre', esperaAbortoEm: 'a agulha nao aparece no bloco', saidaEsperada: 1 },
  { id: 'b_agulha_repetida_no_bloco', agulha: REPETIDA, base: 'pre', esperaAbortoEm: 'vezes no bloco, esperava 1', saidaEsperada: 1 },
  { id: 'c_diario_que_ja_tem_a_marca_recusa', agulha: MARCA, base: 'pos', esperaAbortoEm: 'ja existe no diario', saidaEsperada: 1 },
  { id: 'd_verde_na_base_sem_marca', agulha: MARCA, base: 'pre', esperaAbortoEm: null, saidaEsperada: 0 },
];

const medidos = [];
for (const c of casos) {
  const dir = path.join(WORK, c.id);
  fs.mkdirSync(dir, { recursive: true });
  const diario = path.join(dir, 'diario.md');
  // O diario do ramo 'pos' e uma copia dum ficheiro que a peca ja anexou uma vez, nunca uma escrita minha a mao:
  // o que o ramo julga e a recusa sobre o chao real, nao sobre o chao que eu imaginei dele.
  const src = c.base === 'pre' ? BASE : POSDIARIO;
  fs.copyFileSync(src, diario);
  const backup = path.join(dir, 'backup.bak');
  const antes = fs.readFileSync(diario, 'utf8');
  const sp = spawnSync(process.execPath, [ANEXO, '--bloco', BLOCO, '--diario', diario, '--backup', backup,
    '--agulha', c.agulha, '--varredura', CAPTURAS, '--prova', PROVA], { encoding: 'utf8' });
  const stdout = String(sp.stdout || '');
  const stderr = String(sp.stderr || '');
  const saida = stdout + stderr;
  const depois = fs.readFileSync(diario, 'utf8');
  const m = {
    id: c.id,
    agulha: c.agulha,
    agulha_no_bloco: contagem(blocoTxt, c.agulha),
    exit: sp.status,
    aborta_nomeado: c.esperaAbortoEm === null ? null : saida.indexOf(c.esperaAbortoEm) !== -1,
    stderr_bytes: Buffer.byteLength(stderr, 'utf8'),
    stdout_bytes: Buffer.byteLength(stdout, 'utf8'),
    saida_do_filho_vazia: stdout.length === 0 && stderr.length === 0,
    disco_inalterado: md5(antes) === md5(depois),
    bytes_diario: Buffer.byteLength(depois, 'utf8'),
    md5_diario_depois: md5(depois),
    primeira_linha_de_veredicto: stdout.split('\n').filter((l) => l.indexOf('=') !== -1)[0] || '',
  };
  m.bate = m.exit === c.saidaEsperada
    && (c.esperaAbortoEm === null ? m.aborta_nomeado === null : m.aborta_nomeado === true)
    && (c.esperaAbortoEm === null ? true : m.disco_inalterado)
    && !m.saida_do_filho_vazia;
  medidos.push(m);
}

const vermes = medidos.filter((m) => !m.bate).length;
const REGISTO = process.argv[9];
if (REGISTO) {
  if (!path.isAbsolute(REGISTO)) fail('registo tem de ser caminho absoluto');
  if (fs.existsSync(REGISTO)) fail('o registo ja existe, use sufixo novo: ' + REGISTO);
  const reg = {
    o_que_prova: 'os quatro ramos da guarda do anexo de adendo ao diario doem o que a peca declara, e o ramo verde reproduz o anexo real byte a byte',
    o_que_NAO_prova: 'nao julga o texto do adendo, so a maquina que o anexa; os verdes valem no instante em que foram tirados',
    emissor: {
      peca_bytes: fs.statSync(ANEXO).size, peca_md5: md5(fs.readFileSync(ANEXO, 'utf8')),
      fixture_bytes: fs.statSync(process.argv[1]).size, fixture_md5: md5(fs.readFileSync(process.argv[1], 'utf8')),
      bloco_bytes: Buffer.byteLength(blocoTxt, 'utf8'), bloco_md5: md5(blocoTxt),
      base_bytes: fs.statSync(BASE).size, base_md5: md5(fs.readFileSync(BASE, 'utf8')),
      posdiario_bytes: fs.statSync(POSDIARIO).size, posdiario_md5: md5(fs.readFileSync(POSDIARIO, 'utf8')),
    },
    contagem_das_agulhas_no_bloco: { ausente: contagem(blocoTxt, AUSENTE), repetida: contagem(blocoTxt, REPETIDA), marca: contagem(blocoTxt, MARCA) },
    casos: medidos,
    vermes,
    bate: medidos.length - vermes + '/' + vermes,
  };
  fs.writeFileSync(REGISTO, JSON.stringify(reg, null, 2) + '\n', 'utf8');
}
console.log('anexo=' + ANEXO + ' anexo_bytes=' + fs.statSync(ANEXO).size + ' anexo_md5=' + md5(fs.readFileSync(ANEXO, 'utf8')));
console.log('bloco=' + BLOCO + ' bloco_bytes=' + Buffer.byteLength(blocoTxt, 'utf8') + ' bloco_md5=' + md5(blocoTxt));
console.log('base=' + BASE + ' base_bytes=' + fs.statSync(BASE).size + ' base_md5=' + md5(fs.readFileSync(BASE, 'utf8')));
console.log('posdiario=' + POSDIARIO + ' posdiario_bytes=' + fs.statSync(POSDIARIO).size + ' posdiario_md5=' + md5(fs.readFileSync(POSDIARIO, 'utf8')));
console.log('contagem_das_agulhas_no_bloco ausente=' + contagem(blocoTxt, AUSENTE) + ' repetida=' + contagem(blocoTxt, REPETIDA) + ' marca=' + contagem(blocoTxt, MARCA));
for (const m of medidos) {
  console.log('caso=' + m.id + ' bate=' + String(m.bate) + ' exit=' + m.exit + ' aborta_nomeado=' + String(m.aborta_nomeado)
    + ' disco_inalterado=' + String(m.disco_inalterado) + ' stderr_bytes=' + m.stderr_bytes + ' stdout_bytes=' + m.stdout_bytes
    + ' saida_do_filho_vazia=' + String(m.saida_do_filho_vazia) + ' bytes_diario=' + m.bytes_diario + ' md5_diario=' + m.md5_diario_depois);
  console.log('  primeira_linha_de_veredicto=' + m.primeira_linha_de_veredicto);
}
console.log('P215_GUARDA ' + (medidos.length - vermes) + '/' + vermes);
if (vermes !== 0) process.exit(1);
