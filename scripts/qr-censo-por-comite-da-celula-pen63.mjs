// PEN-63: em que comite de 04/12 o censo citado na celula (44 html, 36 com o nome velho, 1 com o novo) foi verdade.
// Porque existe: o scripts/p333-pen63-alcance-do-renome-ponta-a-ponta.mjs mediu 45/37/1 no ultimo comite antes de
// 05/12 e 47/39/1 no HEAD de agora, pelo que o par de cifras da celula nao bate com nenhum dos dois instantaneos.
// Procurar o comite onde bate e medicao; harmonizar o digito por releitura nao e.
// Duas rotas de contagem conferem no mesmo comite: esta conta por git grep -l, o p333 conta por git show do blob.
// So leitura: git log, git ls-tree, git grep e git diff-tree em commits. A unica escrita e o registo em evidence/.
import fs from 'node:fs';
import cp from 'node:child_process';
import crypto from 'node:crypto';

const REPO = 'C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta';
const PECA = REPO + '/scripts/qr-censo-por-comite-da-celula-pen63.mjs';
const SUF = process.argv[2];
if (!SUF || !/^sm\d+[a-z]$/.test(SUF)) throw new Error('ABORTA: argv[2] tem de ter a forma sm<numero><letra> - sobrescrever o registo apaga o instante anterior');
const OUT = REPO + '/evidence/qr-censo-por-comite-da-celula-pen63-' + SUF + '.json';
if (fs.existsSync(OUT)) throw new Error('ABORTA: ' + OUT + ' ja existe');
const md5 = (s) => crypto.createHash('md5').update(s, 'utf8').digest('hex');

function git(args) {
  const r = cp.spawnSync('git', args, { cwd: REPO, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  return r.status === 0 ? r.stdout : null;
}
function contar(ref) {
  const todos = (git(['ls-tree', '-r', '--name-only', ref]) || '').trim().split('\n').filter((f) => f.endsWith('.html'));
  const g = (padrao) => {
    const out = git(['grep', '-l', '-e', padrao, ref, '--', '*.html']);
    if (out === null) return [];
    return out.trim().split('\n').filter(Boolean).map((l) => l.slice(l.indexOf(':') + 1));
  };
  return { ref, curto: ref.slice(0, 7), html: todos.length, com_velho: g('bfr_school_shift_settings').length, com_novo: g('uniesco_school_shift_settings').length };
}

const log = (git(['log', '--format=%H %cI', '--since=2026-12-04T00:00:00', '--until=2026-12-05T00:30:00', 'HEAD']) || '').trim().split('\n').filter(Boolean).reverse();
const linhas = log.map((l) => contar(l.split(' ')[0]));
// Onde a serie vira, o comite que virou e nomeado por ficheiro: sem o nome, "envelheceu" nao tem causa medida.
const viragens = [];
for (let i = 1; i < linhas.length; i++) {
  if (linhas[i].html !== linhas[i - 1].html || linhas[i].com_velho !== linhas[i - 1].com_velho || linhas[i].com_novo !== linhas[i - 1].com_novo) {
    const tocados = (git(['diff-tree', '-r', '--name-only', '--no-commit-id', log[i].split(' ')[0]]) || '').trim().split('\n').filter((f) => f.endsWith('.html'));
    viragens.push({ de: linhas[i - 1].curto + ' ' + linhas[i - 1].html + '/' + linhas[i - 1].com_velho + '/' + linhas[i - 1].com_novo, para: linhas[i].curto + ' ' + linhas[i].html + '/' + linhas[i].com_velho + '/' + linhas[i].com_novo, html_tocados_nesse_comite: tocados });
  }
}
const alvos = linhas.filter((r) => r.html === 44 && r.com_velho === 36 && r.com_novo === 1);
const meuFonte = fs.readFileSync(PECA, 'utf8');
const out = {
  em: new Date().toISOString(), peca: 'scripts/qr-censo-por-comite-da-celula-pen63.mjs', modo: 'so_leitura',
  emissor_bytes: Buffer.byteLength(meuFonte, 'utf8'), emissor_md5: md5(meuFonte),
  celula_cita: { html: 44, com_velho: 36, com_novo: 1 },
  comites_de_04_12: linhas.length, corridos: linhas.length,
  onde_bate: alvos,
  viragens: viragens,
  o_que_prova: 'em que comites de 04-12 o par de cifras citado na celula da PEN-63 e a verdade medida no indice, e em que comite ele deixa de ser.',
  o_que_NAO_prova: 'nada sobre quantos nomes uniesco_* cada um desses html contem nem sobre o catalogo vivo; a conta e de ficheiros com a agulha presente no blob, nao de chamadas.',
  primeiro: linhas[0] || null, ultimo: linhas[linhas.length - 1] || null,
  series: linhas,
};
fs.writeFileSync(OUT, JSON.stringify(out, null, 1) + '\n');
// O digesto impresso e o do FICHEIRO escrito, nao o do objecto em memoria: um registo citado por md5 so pode
// ser conferido com md5sum, e o objecto serializado sem indentacao nao e o que esta no disco.
console.log('ESCRITO ' + OUT + ' bytes=' + fs.statSync(OUT).size + ' md5_do_ficheiro=' + md5(fs.readFileSync(OUT, 'utf8')));
console.log('SONDA ' + (alvos.length ? 'ONDE_BATE=' + JSON.stringify(alvos.map((a) => a.curto + ' ' + a.html + '/' + a.com_velho + '/' + a.com_novo)) : 'ONDE_BATE=NENHUM_COMITE_DE_04_12') + ' comites=' + linhas.length);
console.log('VIRAGENS ' + JSON.stringify(viragens));
for (const r of linhas) console.log('  ' + r.curto + ' ' + r.html + '/' + r.com_velho + '/' + r.com_novo);

