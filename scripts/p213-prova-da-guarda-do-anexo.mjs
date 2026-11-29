import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

// Prova da guarda de nao-duplicacao do anexo p212, corrida na mesma volta em que a guarda foi escrita.
// O caso verdadeiro: a volta 18 annexou com uma MARCA partida a meio duma palavra acentuada, por isso a
// guarda antiga (`a marca ja existe no verbete`) nao tinha objeto e o anexo ficou sem recusa possivel. Uma
// guarda cujo agulha pode nao existir nao e guarda. Aqui cada ramo novo e corrido contra um bloco real e um
// verbete real (copia de trabalho), e o que se exige e o par invariante: aborto com bytes iguais, verde com
// bytes diferentes. Um caso que so troca a saida e nao o disco nao prova a guarda, prova o print.
// O agulha do ramo repetido e escolhida dentro do proprio bloco (`comite`, seis vezes) e nao num bloco
// sintético, porque a captura de higiene que o p212 exige diz respeito ao bloco verdadeiro.
// Uso: node scripts/p213-prova-da-guarda-do-anexo.mjs <dir-trabalho> <verbete-base> <bloco> <captura-p173> <prova-contador> [<saida-json>]
const [DIR, VERBETE_BASE, BLOCO, CAPTURAS, PROVA, SAIDA] = process.argv.slice(2, 8);
if (!DIR || !VERBETE_BASE || !BLOCO || !CAPTURAS || !PROVA) {
  throw new Error('ABORTA: faltam argumentos: dir-trabalho, verbete-base, bloco, captura-p173, prova-contador [, saida-json]');
}
const AUSENTE = 'Volta dezoito, o comite das duas re';
const UNICA = 'Volta dezoito, o comite das duas ';
const REPETIDA = 'comite';

function fail(m) {
  console.log('ABORTA: ' + m);
  process.exit(1);
}
const RAIZ = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
const ANEXO = path.join(RAIZ, 'scripts', 'p212-anexar-bloco-ao-verbete.mjs');
if (!fs.existsSync(ANEXO)) fail('nao existe ' + ANEXO);
for (const p of [VERBETE_BASE, BLOCO, CAPTURAS, PROVA]) if (!fs.existsSync(p)) fail('nao existe ' + p);
if (SAIDA && fs.existsSync(SAIDA)) fail('a saida ja existe ' + SAIDA + ' -- corra com sufixo novo, nao por cima');

const base = fs.readFileSync(VERBETE_BASE, 'utf8');
const blocoTxt = fs.readFileSync(BLOCO, 'utf8');
const contagens = {
  ausente_no_bloco: blocoTxt.split(AUSENTE).length - 1,
  unica_no_bloco: blocoTxt.split(UNICA).length - 1,
  repetida_no_bloco: blocoTxt.split(REPETIDA).length - 1,
  unica_no_verbete_base: base.split(UNICA).length - 1,
};
if (contagens.ausente_no_bloco !== 0) fail('a marca ausente nao esta ausente do bloco: ' + contagens.ausente_no_bloco);
if (contagens.unica_no_bloco !== 1) fail('a marca unica nao esta unica no bloco: ' + contagens.unica_no_bloco);
if (contagens.repetida_no_bloco < 2) fail('a marca repetida nao esta repetida no bloco: ' + contagens.repetida_no_bloco);
if (contagens.unica_no_verbete_base !== 0) fail('a marca unica ja existe na base do verbete: ' + contagens.unica_no_verbete_base);

fs.mkdirSync(DIR, { recursive: true });
const SCRATCH_B = path.join(DIR, 'scratch-verbete-b.md');
if (fs.existsSync(SCRATCH_B)) fail('o riscossumo desta corrida ja existe ' + SCRATCH_B + ' -- passe um dir novo');
const scratchA = path.join(DIR, 'scratch-verbete-a.md');
const scratchD = path.join(DIR, 'scratch-verbete-d.md');
fs.writeFileSync(scratchA, base, 'utf8');
fs.writeFileSync(scratchD, base, 'utf8');
fs.writeFileSync(SCRATCH_B, base, 'utf8');

const md5 = (s) => crypto.createHash('md5').update(s).digest('hex').slice(0, 8);
const md5File = (p) => md5(fs.readFileSync(p, 'utf8'));

function run(r, scratch, marca, esperaAbortoEm) {
  const backup = path.join(DIR, 'backup-' + r + '.bak');
  if (fs.existsSync(backup)) fail('backup do caso ' + r + ' ja existe ' + backup);
  const antes = md5File(scratch);
  const sp = spawnSync(process.execPath, [ANEXO, scratch, BLOCO, CAPTURAS, PROVA, marca, backup], { encoding: 'utf8' });
  const stdout = String(sp.stdout || '');
  const stderr = String(sp.stderr || '');
  const depois = md5File(scratch);
  const linhaAborto = stdout.split('\n').find((l) => l.startsWith('ABORTA:')) || '';
  const medido = {
    caso: r,
    exit: sp.status,
    aborta: linhaAborto,
    // O stderr do filho vai no registo: na 1.ª corrida desta peca os quatro casos sairam vermelhos com
    // stdout vazio, porque o aborto vinha dum `throw` (excecao) e nao do `fail()` (stdout). Sem esta linha o
    // veredicto era mudo e a causa nao se lia no artefacto.
    stderr_bytes: Buffer.byteLength(stderr, 'utf8'),
    stderr_primeira_linha: stderr.split('\n')[0] || '',
    saida_do_filho_vazia: stdout.length === 0 && stderr.length === 0,
    disco_inalterado: antes === depois,
    md5_antes: antes,
    md5_depois: depois,
  };
  if (esperaAbortoEm) {
    const diag = stdout + '\n' + stderr;
    medido.esperava = 'aborto em [' + esperaAbortoEm + '] com disco inalterado';
    medido.bate = sp.status === 1 && diag.indexOf(esperaAbortoEm) !== -1 && medido.disco_inalterado && !medido.saida_do_filho_vazia;
  } else {
    const ocB = (stdout.match(/marca_ocorrencias_no_bloco=(\d+)/) || [])[1];
    const acr = (stdout.match(/marca_acrescentou_uma=(\w+)/) || [])[1];
    const prefixa = (stdout.match(/prefixa_inalterada=(\w+)/) || [])[1];
    const sufixa = (stdout.match(/sufixa_inalterada=(\w+)/) || [])[1];
    medido.marca_ocorrencias_no_bloco = ocB;
    medido.marca_acrescentou_uma = acr;
    medido.prefixa_inalterada = prefixa;
    medido.sufixa_inalterada = sufixa;
    medido.esperava = 'exit 0 com ocorrencia unica, acrescentou uma, prefixo e sufixo intactos, disco alterado';
    medido.bate = sp.status === 0 && ocB === '1' && acr === 'true' && prefixa === 'true' && sufixa === 'true' && !medido.disco_inalterado && !medido.saida_do_filho_vazia;
  }
  console.log('caso=' + r + ' bate=' + medido.bate + ' exit=' + medido.exit + ' disco_inalterado=' + medido.disco_inalterado + ' diag=' + (medido.aborta || medido.stderr_primeira_linha || medido.marca_acrescentou_uma || '(sem saida)'));
  return medido;
}

const casos = [];
casos.push(run('a_marca_fora_do_bloco', scratchA, AUSENTE, 'a marca nao aparece no bloco'));
casos.push(run('d_marca_repetida_no_bloco', scratchD, REPETIDA, 'vezes no bloco, esperava 1'));
casos.push(run('b_verde_na_base_sem_marca', SCRATCH_B, UNICA, null));
casos.push(run('c_replicacao_recusada', SCRATCH_B, UNICA, 'a marca desta volta ja existe no verbete'));
const vermes = casos.filter((c) => !c.bate).length;
const emissor = {
  anexo_bytes: fs.statSync(ANEXO).size,
  anexo_md5: md5File(ANEXO),
  peca_bytes: fs.statSync(fileURLToPath(import.meta.url)).size,
  peca_md5: md5(fs.readFileSync(fileURLToPath(import.meta.url), 'utf8')),
  bloco_bytes: Buffer.byteLength(blocoTxt, 'utf8'),
  verbete_base_bytes: Buffer.byteLength(base, 'utf8'),
};
const saidaObj = {
  o_que_prova: 'os quatro ramos da guarda de marca do p212: ausencia, repeticao, verde, recusa de replicacao',
  o_que_NAO_prova: 'a higiene do bloco (essa e do p173) nem a unicidade da ancora no verbete verdadeiro',
  em: new Date().toISOString(),
  raiz: RAIZ,
  dir: DIR,
  contagens_fixture: contagens,
  emissor,
  casos,
  ok: casos.length - vermes,
  vermes,
};
if (SAIDA) {
  fs.writeFileSync(SAIDA, JSON.stringify(saidaObj, null, 2) + '\n', 'utf8');
  console.log('saida=' + SAIDA + ' bytes=' + fs.statSync(SAIDA).size);
}
console.log('contagens_fixture=' + JSON.stringify(contagens));
console.log('emissor=' + JSON.stringify(emissor));
console.log('casos_' + String(casos.length) + ' vermes=' + vermes);
console.log('P213_GUARDA ' + String(casos.length - vermes) + '/' + vermes);
process.exit(vermes > 0 ? 1 : 0);
