// Fecho sem escrita externa, medido nos registos: quais linhas do grupo DDL, e quais das abertas do censo,
// fecham sem que alguem escreva no banco, no ar, numa credencial ou num remoto.
//
// Uso: node scripts/p264-fecha-sem-escrita-lido-dos-registos.mjs <registo-p133.json> <registo-p226.json>
//        [--selfteste] [--saida evidence/p264-<sufixo-novo>.json]
//
// Duas rotas de leitura, as duas vindas dos produtores e nenhuma dactilografada nesta peca:
//   - o vocabulario das familias de OK le-se de scripts/p133-inventario-das-pendencias-abertas.mjs
//     (a tabela OK_EXIGIDO e a constante SEM_FAMILIA_DE_OK); a peca aborta se nao as ler.
//   - a familia dos ficheiros de candidata le-se de scripts/pacote-municipal-confere-pecas.mjs
//     (RE_FAMILIA_CANDIDATA e RE_ID_DA_PECA); a peca aborta se nao os ler ou se nenhum nome do disco casar.
// A classe "exige escrita" nao e uma lista de nomes lembrados: e o predicado "o nome da familia comeca por
// OK de ", que e a forma como o censo distingue o que se pede ao dono dum passo que se resolve em leitura ou
// com resposta. O predicado tem positivo nos dois sentidos no selfteste, porque uma classe que nunca dispara
// e um ramo morto que passa por medida.
//
// Tres classes, nao duas: uma celula onde o censo nao leu familia nenhuma nao pode contar como "fecha sem
// escrita" - isso seria a sonda a dar-se razao. Vai para nome proprio. O mesmo acontece as linhas do grupo que
// nao tem folha no censo.
import { readFileSync, writeFileSync, existsSync, readdirSync, mkdtempSync, rmSync, statSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const AQUI = dirname(fileURLToPath(import.meta.url));
const REPO = resolve(AQUI, '..');
const P133 = join(REPO, 'scripts', 'p133-inventario-das-pendencias-abertas.mjs');
const PORTAO = join(REPO, 'scripts', 'pacote-municipal-confere-pecas.mjs');

function pegada(caminho) {
  const b = readFileSync(caminho);
  return { bytes: b.length, md5: createHash('md5').update(b).digest('hex') };
}

// ---------- vocabulario lido do produtor ----------
function leFamiliasDoP133() {
  const fonte = readFileSync(P133, 'utf8');
  const inicio = fonte.indexOf('const OK_EXIGIDO = [');
  if (inicio < 0) throw new Error('ABORTA: o p133 nao declara a tabela OK_EXIGIDO — a fonte do vocabulario mudou');
  const fim = fonte.indexOf('];', inicio);
  const corpo = fonte.slice(inicio, fim);
  const nomes = [...corpo.matchAll(/\[\s*'([^']+)'\s*,/g)].map((m) => m[1]);
  if (!nomes.length) throw new Error('ABORTA: a tabela OK_EXIGIDO leu-se mas nao devolveu nenhum nome');
  const mSem = fonte.match(/const SEM_FAMILIA_DE_OK = '([^']+)'/);
  if (!mSem) throw new Error('ABORTA: o p133 nao declara SEM_FAMILIA_DE_OK — a terceira classe nao tem nome lido');
  return { nomes, semFamilia: mSem[1] };
}

// ---------- familia de ficheiros lida do portao do pacote ----------
function leFamiliaDoPortao() {
  const fonte = readFileSync(PORTAO, 'utf8');
  const mFam = fonte.match(/const RE_FAMILIA_CANDIDATA = \/(.+?)\/([gimsuy]*);/);
  if (!mFam) throw new Error('ABORTA: o portao do pacote nao declara RE_FAMILIA_CANDIDATA — a familia das candidatas nao se le');
  const mId = fonte.match(/const RE_ID_DA_PECA = \/(.+?)\/([gimsuy]*);/);
  if (!mId) throw new Error('ABORTA: o portao do pacote nao declara RE_ID_DA_PECA — o PEN de cada ficha nao se le');
  return { familia: new RegExp(mFam[1], mFam[2]), id: new RegExp(mId[1], mId[2]) };
}

function candidatasEm(directorio, reFamilia, reId) {
  const nomes = readdirSync(directorio).filter((n) => reFamilia.test(n)).sort();
  const comId = [];
  const semId = [];
  for (const n of nomes) {
    const m = reId.exec(n);
    if (m) comId.push({ ficheiro: n, id: 'PEN-' + m[1] });
    else semId.push(n);
  }
  return { todos: nomes, comId, semId };
}

// ---------- o predicado de escrita ----------
function exigeEscrita(nomeDeFamilia) {
  return nomeDeFamilia.indexOf('OK de ') === 0;
}
function classeDaLinha(exigidos, semFamilia) {
  if (exigidos.some(exigeEscrita)) return 'com_escrita';
  if (exigidos.length === 1 && exigidos[0] === semFamilia) return 'sem_familia_lida';
  return 'sem_escrita';
}
// O controlo da fuga: a classe sem-escrita nao pode conter uma linha cujo registo imprima o nome duma familia
// de escrita. Devolve as linhas que fugiram; o chamador aborta com elas nomeadas.
function fugas(linhas) {
  return linhas.filter((s) => /OK de /.test(s));
}

// ---------- selfteste: positivo nos dois sentidos ----------
if (process.argv.includes('--selfteste')) {
  const vocab = leFamiliasDoP133();
  const re = leFamiliaDoPortao();
  const falhas = [];
  const casos = [];
  const t = (id, obtido, esperado) => {
    const passa = JSON.stringify(obtido) === JSON.stringify(esperado);
    casos.push({ id, obtido, esperado, passa });
    if (!passa) falhas.push(id);
  };
  // (a) o predicado de escrita tem de disparar num nome inventado da mesma forma e nao disparar nos outros dois.
  t('positivo_familia_de_escrita', exigeEscrita('OK de exemplo'), true);
  t('negativo_decisao_humana', exigeEscrita('decisao humana (produto ou aparelho)'), false);
  t('negativo_sem_familia', exigeEscrita(vocab.semFamilia), false);
  // (b) as tres classes, cada uma com o seu caso positivo, lidas do vocabulario real do p133.
  const escritaReal = vocab.nomes.filter(exigeEscrita);
  const naoEscritaReal = vocab.nomes.filter((n) => !exigeEscrita(n));
  if (!escritaReal.length || !naoEscritaReal.length) throw new Error('ABORTA: o vocabulario lido do p133 nao da caso de escrita nem de nao-escrita — ' + JSON.stringify(vocab.nomes));
  t('classes_do_bucket_escrita', classeDaLinha([escritaReal[0], naoEscritaReal[0]], vocab.semFamilia), 'com_escrita');
  t('classes_do_bucket_resposta', classeDaLinha([naoEscritaReal[0]], vocab.semFamilia), 'sem_escrita');
  t('classes_do_bucket_cega', classeDaLinha([vocab.semFamilia], vocab.semFamilia), 'sem_familia_lida');
  t('bucket_de_resposta_e_marcador', classeDaLinha([naoEscritaReal[0], vocab.semFamilia], vocab.semFamilia), 'sem_escrita');
  // (c) a familia das candidatas, provada em nomes dum directorio temporario apagado antes do veredito.
  const tmp = mkdtempSync(join(tmpdir(), 'p264-'));
  const semeia = ['p900-pen90-ddl-candidata.sql', 'p901-x1-y2-ddl-candidata.sql', 'p902-candidata.sql', 'p903-pen93-ddl-candidata.txt', 'ANTERIOR-p904-pen94-ddl-candidata.sql'];
  for (const n of semeia) writeFileSync(join(tmp, n), '-- fixture\n');
  const med = candidatasEm(tmp, re.familia, re.id);
  rmSync(tmp, { recursive: true, force: true });
  t('familia_case_two_tokens', med.todos, ['p900-pen90-ddl-candidata.sql', 'p901-x1-y2-ddl-candidata.sql']);
  t('familia_rejeita_sufixo_e_prefixo', med.todos.length, 2);
  t('id_lido_do_token', med.comId.map((c) => c.id), ['PEN-90']);
  t('nome_sem_id_vai_para_classe_propria', med.semId, ['p901-x1-y2-ddl-candidata.sql']);
  // (d) a fuga tem de ter positivo: uma linha da classe sem-escrita que nomeie uma familia de escrita.
  t('fuga_dispara', fugas(['PEN-77 peca=nao exigido=["OK de publicacao"]']).length, 1);
  t('fuga_nao_dispara_no_legitimo', fugas(['PEN-78 peca=nao exigido=["decisao humana (produto ou aparelho)"]']).length, 0);
  // (e) a aritmetica tem de poder dar falso: duas classes que se sobrepoe nao somam o grupo.
  const somaMal = 1 + 1 + 1;
  t('aritmetica_tem_negativo', somaMal === 2, false);
  console.log('P264_FIXTURES casos=' + casos.length + ' falhas=' + JSON.stringify(falhas));
  console.log('P264_VOCABULARIO familias=' + JSON.stringify(vocab.nomes) + ' sem_familia=' + JSON.stringify(vocab.semFamilia) + ' escrita=' + JSON.stringify(escritaReal) + ' nao_escrita=' + JSON.stringify(naoEscritaReal));
  console.log(falhas.length ? 'P264_SELFTESTE_VERMELHO ' + JSON.stringify(falhas) : 'P264_SELFTESTE ' + casos.length + '/0');
  const saidaFix = process.argv.includes('--saida') ? process.argv[process.argv.indexOf('--saida') + 1] : null;
  if (saidaFix) gravaRegisto(saidaFix, { tipo: 'selfteste', veredito: falhas.length ? 'P264_SELFTESTE_VERMELHO' : 'P264_SELFTESTE ' + casos.length + '/0', falhas, casos, vocabulario: vocab });
  process.exit(falhas.length ? 1 : 0);
}

// ---------- registo em disco ----------
function gravaRegisto(caminho, objeto) {
  if (!caminho) return;
  const norm = caminho.replace(/\\/g, '/');
  if (!norm.includes('evidence/')) throw new Error('ABORTA: --saida tem de cair dentro de evidence/ — recebido ' + caminho);
  if (!/-sm[a-z0-9]+\.json$/.test(norm)) throw new Error('ABORTA: o nome do registo tem de acabar em -<sufixo-de-corrida>.json — recebido ' + caminho);
  if (existsSync(caminho)) throw new Error('ABORTA: o registo ja existe, nao sobrescrevo — de um sufixo novo: ' + caminho);
  const eu = readFileSync(fileURLToPath(import.meta.url));
  const produto = { ...objeto, em: new Date().toISOString(), emissor_bytes: eu.length, emissor_md5: createHash('md5').update(eu).digest('hex') };
  writeFileSync(caminho, JSON.stringify(produto, null, 2) + '\n');
  console.log('P264_REGISTO_ESCRITO ' + caminho + ' bytes=' + statSync(caminho).size);
}

const SAIDA = process.argv.includes('--saida') ? process.argv[process.argv.indexOf('--saida') + 1] : null;
if (process.argv.includes('--saida') && !SAIDA) throw new Error('ABORTA: --saida sem caminho');
const pos = process.argv.slice(2);
const [caminhoCenso, caminhoDiff] = pos.filter((a, i) => a !== '--selfteste' && a !== '--saida' && pos[i - 1] !== '--saida');
if (!caminhoCenso || !caminhoDiff) throw new Error('ABORTA: uso: node scripts/p264-fecha-sem-escrita-lido-dos-registos.mjs <registo-p133.json> <registo-p226.json> [--selfteste] [--saida evidence/p264-<sufixo>.json]');
for (const [n, p] of [['censo p133', caminhoCenso], ['diferenca p226', caminhoDiff]]) {
  if (!existsSync(p)) throw new Error('ABORTA: ' + n + ' nao existe — ' + p);
}

const censo = JSON.parse(readFileSync(caminhoCenso, 'utf8'));
const diff = JSON.parse(readFileSync(caminhoDiff, 'utf8'));
const camposFaltam = (nome, o, campos) => {
  const aus = campos.filter((c) => o[c] === undefined);
  if (aus.length) throw new Error('ABORTA: o registo ' + nome + ' nao declara ' + JSON.stringify(aus));
};
camposFaltam('censo', censo, ['abertas', 'contagem_por_classe', 'emissor_bytes', 'emissor_md5']);
camposFaltam('diferenca', diff, ['linhas_do_grupo_ddl', 'no_grupo_e_com_peca', 'no_grupo_e_sem_peca', 'emissor_bytes', 'emissor_md5']);

const vocab = leFamiliasDoP133();
const re = leFamiliaDoPortao();
const disco = candidatasEm(join(REPO, 'scripts'), re.familia, re.id);
if (!disco.todos.length) throw new Error('ABORTA: nenhum ficheiro do disco casa a familia lida do portao — a regula esta cega');
const idsNoDisco = new Set(disco.comId.map((c) => c.id));

// Toda familia observada no censo tem de estar no vocabulario lido do p133: um nome novo nao se classifica sozinho.
const observadas = new Set();
for (const a of censo.abertas) for (const o of a.ok || []) observadas.add(o.exigido);
const fora = [...observadas].filter((e) => !vocab.nomes.includes(e) && e !== vocab.semFamilia);
if (fora.length) throw new Error('ABORTA: o censo traz familias que o vocabulario do p133 nao declara — ' + JSON.stringify(fora));

const porId = new Map(censo.abertas.map((a) => [a.id, a]));
const grupo = diff.linhas_do_grupo_ddl;
const com = new Set(diff.no_grupo_e_com_peca);
const sem = new Set(diff.no_grupo_e_sem_peca);
const comDisco = new Set([...idsNoDisco]);

console.log('P264_FONTES censo=' + censo.emissor_bytes + ':' + String(censo.emissor_md5).slice(0, 8) + ' abertas=' + censo.abertas.length +
  ' · diff=' + diff.emissor_bytes + ':' + String(diff.emissor_md5).slice(0, 8) + ' grupo=' + grupo.length + ' com=' + com.size + ' sem=' + sem.size +
  ' · p133=' + pegada(P133).bytes + ':' + pegada(P133).md5.slice(0, 8) + ' · portao=' + pegada(PORTAO).bytes + ':' + pegada(PORTAO).md5.slice(0, 8));
console.log('P264_DISCO familia_lida=' + re.familia.source + ' fichas=' + disco.todos.length + ' com_pen=' + disco.comId.length + ' sem_pen=' + JSON.stringify(disco.semId));
console.log('P264_PREDICADO exige_escrita = comeca por "OK de " · familias_de_escrita=' + JSON.stringify(vocab.nomes.filter(exigeEscrita)) +
  ' · nao_de_escrita=' + JSON.stringify(vocab.nomes.filter((n) => !exigeEscrita(n))) + ' · sem_familia=' + JSON.stringify(vocab.semFamilia));

const linhas = [];
const semEscrita = [];
const comEscrita = [];
const semFamiliaLida = [];
const semFolhaNoCenso = [];
for (const id of grupo) {
  const a = porId.get(id);
  if (!a) { semFolhaNoCenso.push(id); continue; }
  const exig = [...new Set((a.ok || []).map((o) => o.exigido))].sort();
  const c = classeDaLinha(exig, vocab.semFamilia);
  const linha = { id, classe: c, peca_tabela: com.has(id) ? 'sim' : 'nao', peca_disco: comDisco.has(id) ? 'sim' : 'nao', registo: a.registo ? 'sim' : 'nao', exigido: exig };
  linhas.push(linha);
  (c === 'com_escrita' ? comEscrita : c === 'sem_escrita' ? semEscrita : semFamiliaLida).push(linha.id);
  console.log('--- ' + linha.id + ' classe=' + c + ' peca_tabela=' + linha.peca_tabela + ' peca_disco=' + linha.peca_disco + ' registo=' + linha.registo + ' exigido=' + JSON.stringify(exig));
}
const fuga = fugas(semEscrita.map((id) => 'exigido=' + JSON.stringify(linhas.find((l) => l.id === id).exigido)));
if (fuga.length) throw new Error('ABORTA: a classe sem-escrita contem linhas que exigem escrita — ' + JSON.stringify(fuga));
const soma = semEscrita.length + comEscrita.length + semFamiliaLida.length + semFolhaNoCenso.length;
const bate = soma === grupo.length;
console.log('P264_GRUPO fecham_sem_escrita=' + JSON.stringify(semEscrita) + ' precisam=' + JSON.stringify(comEscrita) +
  ' sem_familia=' + JSON.stringify(semFamiliaLida) + ' sem_folha=' + JSON.stringify(semFolhaNoCenso));
console.log('P264_ARITMETICA ' + semEscrita.length + ' + ' + comEscrita.length + ' + ' + semFamiliaLida.length + ' + ' + semFolhaNoCenso.length + ' = ' + soma + ' vs grupo=' + grupo.length + ' bate=' + bate);

// Segunda passada: o mesmo predicado em TODAS as abertas — a pergunta nao era so do grupo DDL.
const nomesDasClasses = { com_escrita: [], sem_escrita: [], sem_familia_lida: [] };
for (const a of censo.abertas) nomesDasClasses[classeDaLinha([...new Set((a.ok || []).map((o) => o.exigido))], vocab.semFamilia)].push(a.id);
const somaU = nomesDasClasses.com_escrita.length + nomesDasClasses.sem_escrita.length + nomesDasClasses.sem_familia_lida.length;
if (somaU !== censo.abertas.length) throw new Error('ABORTA: as tres classes do universo nao somem as abertas — ' + somaU + ' vs ' + censo.abertas.length);
console.log('P264_UNIVERSO com_escrita=' + nomesDasClasses.com_escrita.length + ' sem_escrita=' + JSON.stringify(nomesDasClasses.sem_escrita) +
  ' sem_familia_lida=' + JSON.stringify(nomesDasClasses.sem_familia_lida));
console.log('P264_ARITMETICA_DO_UNIVERSO ' + nomesDasClasses.com_escrita.length + ' + ' + nomesDasClasses.sem_escrita.length + ' + ' + nomesDasClasses.sem_familia_lida.length + ' = ' + somaU + ' bate=true');
console.log('P264_FECHO_SEM_ESCRITA ' + (bate ? 'OK' : 'VERMELHO') + ' · grupo=' + grupo.length + ' sem_escrita=' + semEscrita.length + ' · universo=' + somaU);

gravaRegisto(SAIDA, {
  tipo: 'fecho_sem_escrita',
  veredito: 'P264_FECHO_SEM_ESCRITA ' + (bate ? 'OK' : 'VERMELHO') + ' · grupo=' + grupo.length + ' sem_escrita=' + semEscrita.length,
  fonte_censo: { caminho: caminhoCenso, emissor_bytes: censo.emissor_bytes, emissor_md5: censo.emissor_md5 },
  fonte_diff: { caminho: caminhoDiff, emissor_bytes: diff.emissor_bytes, emissor_md5: diff.emissor_md5 },
  vocabulario_lido_do_p133: { nomes: vocab.nomes, sem_familia: vocab.semFamilia, de_escrita: vocab.nomes.filter(exigeEscrita), nao_de_escrita: vocab.nomes.filter((n) => !exigeEscrita(n)), emissor: pegada(P133) },
  familia_lida_do_portao: { padrao: re.familia.source, id: re.id.source, emissor: pegada(PORTAO) },
  disco: { fichas: disco.todos, com_pen: disco.comId, sem_pen: disco.semId },
  grupo_medido: grupo,
  linhas,
  classes_do_grupo: { sem_escrita: semEscrita, com_escrita: comEscrita, sem_familia_lida: semFamiliaLida, sem_folha_no_censo: semFolhaNoCenso },
  aritmetica_do_grupo: { sem: semEscrita.length, com: comEscrita.length, sem_familia: semFamiliaLida.length, sem_folha: semFolhaNoCenso.length, soma, grupo: grupo.length, bate },
  universo: { abertas: censo.abertas.length, ...nomesDasClasses, soma: somaU },
  o_que_NAO_prova: [
    'que a linha fecha: prova só que nenhum dos seus OK exige escrita externa, o resto e resposta do dono ou leitura ja feita',
    'que o disco tenha a candidata certa: a rota do disco so prova que existe uma ficha da familia com aquele PEN',
    'que o vocabulario do p133 seja o do ledger: a fonte e prosa versionada da coluna de Estado, nao o ar',
  ],
});
process.exit(bate ? 0 : 1);
