// Onde cada arvore chama o RPC da portaria e se leva a origem no argumento. So leitura, nunca escrita.
// Versao versionada da peca de sessao do ciclo SM.136: a promocao existe porque o bloco do diario cita
// um caminho scripts/ para provas que so valem se o produtor delas estiver no indice.
// Uso: node scripts/leitor-dos-locais-do-rpc-sm136a.cjs
const fs = require('node:fs');
const { execFileSync } = require('node:child_process');
const { createHash } = require('node:crypto');

const REPO = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
const EU = __filename;
const ALVOS = [
  'app/index.html',
  'bfr-candidata-v152-portaria-sem-turno/index.html',
  'bfr-candidata-v153-monitor-na-portaria/index.html',
  'bfr-candidata-v154-nav-da-portaria-alcancavel/index.html',
];
const AGULHA = "rpc('register_gate_checkin";
process.stdout.write('EMISSOR ' + fs.statSync(EU).size + ' ' + createHash('md5').update(fs.readFileSync(EU, 'utf8')).digest('hex') + '\n');
process.stdout.write('REPO ' + REPO + '\n');
for (const f of ALVOS) {
  let texto;
  try {
    texto = fs.readFileSync(REPO + '/' + f, 'utf8');
  } catch (e) {
    throw new Error('ABORTA: o alvo ' + f + ' nao foi lido em disco (' + e.code + ') -- um caminho lembrado nao e medido');
  }
  const L = texto.split('\n');
  const sites = [];
  L.forEach((s, i) => {
    if (!s.includes(AGULHA)) return;
    sites.push((i + 1) + '{intake=' + s.includes('intake_source') + ',v2=' + s.includes('_v2') + '}');
  });
  const comIntake = L.filter((s) => s.includes('intake_source')).length;
  process.stdout.write(f + ' :: chamadas=' + sites.length + ' ' + sites.join(' ') + ' linhas_com_intake_source=' + comIntake + ' bytes=' + fs.statSync(REPO + '/' + f).size + '\n');
}
process.stdout.write('AGULHA ' + JSON.stringify(AGULHA) + ' alvo_count=' + ALVOS.length + '\n');
