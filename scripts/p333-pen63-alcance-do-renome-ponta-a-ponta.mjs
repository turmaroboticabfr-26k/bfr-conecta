// PEN-63: o alcance do renome da a29e2de medido ponta a ponta, com o instrumento dentro do indice.
// Porque esta peca existe: a peca de 04/12 (scripts/qr-alcance-do-renome-sm135ak.mjs, versionada) contava
// por_uso sobre TODOS os itens e nao sobre os quebrados, e nenhuma das suas cifras de celula tinha registo
// que as reproduzisse no indice. Esta acrescenta o blob do indice, os dois lados do comite, a candidata
// v154 pendente, o ar pinado no diario e um backup solto que apanhei na arvore de trabalho.
// As cifras de ficheiros da celula (44/36/1) tem registo proprio: scripts/qr-censo-por-comite-da-celula-pen63.mjs.
// Os blobs do git leem-se por spawnSync com argv em array: por shell, o `^` de a29e2de^:ficheiro e o
// caractere de escape do cmd.exe e a frase devolve o blob de DEPOIS do renome a dizer que e o de antes.
// So leitura: ficheiros do repo, blobs do git, GET do shell, SELECTs no catalogo. A unica escrita e o registo.
import fs from 'node:fs';
import cp from 'node:child_process';
import crypto from 'node:crypto';
import { sql } from './c2-lib.mjs';

const REPO = 'C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta';
const CAMINHO_DA_PECA = 'scripts/p333-pen63-alcance-do-renome-ponta-a-ponta.mjs';
const SUF = process.env.P333_SUF;
if (!SUF || !/^sm\d+[a-z]$/.test(SUF)) throw new Error('ABORTA: P333_SUF tem de ter a forma sm<numero><letra> — sobrescrever o registo apaga o instante anterior');
const OUT = REPO + '/evidence/p333-alcance-do-renome-' + SUF + '.json';
if (fs.existsSync(OUT)) throw new Error('ABORTA: ' + OUT + ' ja existe');
const md5 = (b) => crypto.createHash('md5').update(b).digest('hex');

// ---- 1) o predicado de contagem, com fixture nos dois sentidos ------------------------------------------
// A familia legitima do renome de MARCA e `uniesco-` com traco (activos, nomes de ficheiro); a da PEN-63 e
// `uniesco_` com underscore dentro de client.from/.rpc. Uma regex que nao distinguisse as duas daria verde
// ao contar nomes de logo como nomes de mesa partida, e vermelho ao repor a marca.
const RE_TOKEN = /\b(uniesco_[a-z][a-z0-9_]*)\b/g;
function classificar(texto) {
  const ocor = new Map();
  for (const m of texto.matchAll(RE_TOKEN)) {
    if (!/^[a-z][a-z0-9_]*$/.test(m[1])) throw new Error('ABORTA: token fora da gramatica de identificador: ' + JSON.stringify(m[1]));
    const ant = texto.slice(Math.max(0, m.index - 24), m.index);
    const classe = /client\.from\(\s*'$/.test(ant) ? 'from' : /\.rpc\(\s*'$/.test(ant) ? 'rpc' : 'contexto';
    const a = ocor.get(m[1]) || { vezes: 0, classes: [] };
    a.vezes += 1;
    if (!a.classes.includes(classe)) a.classes.push(classe);
    ocor.set(m[1], a);
  }
  const nomes = [...ocor.keys()];
  return {
    nomes, ocorrencias: [...ocor.values()].reduce((s, o) => s + o.vezes, 0), ocor,
    por_uso_de_todos: Object.fromEntries(['from', 'rpc', 'contexto'].map((u) => [u, nomes.filter((n) => ocor.get(n).classes.includes(u)).length])),
  };
}
const FIX_POS = "a.client.from('uniesco_alpha').select('*'); b.rpc('uniesco_beta'); const t = 'uniesco_gamma';";
const FIX_NEG = "const logo = 'uniesco-app-logo.png'; const UP = 'BFR_ESCOLA'; const txt = 'UNIESCO oficial';";
const fixPos = classificar(FIX_POS);
const fixNeg = classificar(FIX_NEG);

// ---- 2) as pontas do disco -----------------------------------------------------------------------------
let LEITURAS_GIT = 0;
function gitShow(ref) {
  LEITURAS_GIT += 1;
  const r = cp.spawnSync('git', ['show', ref], { cwd: REPO, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (r.status !== 0) return null;
  return r.stdout;
}
function medir(rotulo, origem, texto) {
  if (texto === null || texto === undefined) return { ponta: rotulo, origem, ausente: true };
  const c = classificar(texto);
  return {
    ponta: rotulo, origem, bytes: Buffer.byteLength(texto, 'utf8'), md5: md5(texto),
    uniesco_nomes: c.nomes.length, uniesco_ocorrencias: c.ocorrencias, por_uso_de_todos: c.por_uso_de_todos,
    bfr_ocorrencias: (texto.match(/\bbfr_[a-z][a-z0-9_]*\b/g) || []).length,
    client_from: (texto.match(/client\.from\(/g) || []).length,
  };
}
const APONTADOR = 'app/index.html';
const arvore = fs.readFileSync(REPO + '/' + APONTADOR, 'utf8');
const BACKUP = 'app/index.html.backup-bfr';
const haBackup = fs.existsSync(REPO + '/' + BACKUP);
const pontas = [
  medir('arvore_de_trabalho', APONTADOR, arvore),
  medir('indice_HEAD', 'git show HEAD:' + APONTADOR, gitShow('HEAD:' + APONTADOR)),
  medir('antes_do_renome', 'git show a29e2de^:' + APONTADOR, gitShow('a29e2de^:' + APONTADOR)),
  medir('no_comite_do_renome', 'git show a29e2de:' + APONTADOR, gitShow('a29e2de:' + APONTADOR)),
  medir('feixe_publicado_v151', 'worker-deploy-v151-autorizacao-so-por-email/worker.mjs', fs.readFileSync(REPO + '/worker-deploy-v151-autorizacao-so-por-email/worker.mjs', 'utf8')),
  medir('candidata_v154', 'bfr-candidata-v154-nav-da-portaria-alcancavel/index.html', fs.readFileSync(REPO + '/bfr-candidata-v154-nav-da-portaria-alcancavel/index.html', 'utf8')),
  medir('backup_solto_na_arvore', BACKUP + (haBackup ? '' : ' (inexistente)'), haBackup ? fs.readFileSync(REPO + '/' + BACKUP, 'utf8') : null),
];

// ---- 3) o censo por ficheiro versionado, lido do git e nao de uma lista lembrada ------------------------
const htmls = cp.execSync('git ls-files "*.html"', { cwd: REPO, encoding: 'utf8' }).trim().split('\n');
const comAntigo = [];
const comNovo = [];
for (const f of htmls) {
  const t = gitShow('HEAD:' + f);
  if (t === null) continue;
  if (t.includes('bfr_school_shift_settings')) comAntigo.push(f);
  if (t.includes('uniesco_school_shift_settings')) comNovo.push(f);
}

// O mesmo censo no instante em que a celula da PEN-63 foi escrita (a ultima linha do git antes de 05/12):
// sem este segundo corte, o 44 -> 47 nao distingue "a regua mudou" de "o repo cresceu", e so a segunda
// hipotese e a que a celula alega. O ref le-se do git por spawnSync com argv em array, nunca dactilografado.
const ref0412 = (cp.spawnSync('git', ['log', '-1', '--format=%H', '--before=2026-12-05T00:00:00', 'HEAD'], { cwd: REPO, encoding: 'utf8' }).stdout || '').trim();
if (!/^[0-9a-f]{40}$/.test(ref0412)) throw new Error('ABORTA: o git nao devolve um hash de 40 antes de 05/12 — o instante da celula nao e localizavel');
const data0412 = (cp.spawnSync('git', ['show', '-s', '--format=%cI', ref0412], { cwd: REPO, encoding: 'utf8' }).stdout || '').trim();
const htmls0412 = (cp.spawnSync('git', ['ls-tree', '-r', '--name-only', ref0412], { cwd: REPO, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 }).stdout || '').trim().split('\n').filter((f) => f.endsWith('.html'));
const comAntigo0412 = [];
const comNovo0412 = [];
for (const f of htmls0412) {
  LEITURAS_GIT += 1;
  const r = cp.spawnSync('git', ['show', ref0412 + ':' + f], { cwd: REPO, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (r.status !== 0) continue;
  if (r.stdout.includes('bfr_school_shift_settings')) comAntigo0412.push(f);
  if (r.stdout.includes('uniesco_school_shift_settings')) comNovo0412.push(f);
}
const noViva = new Set(htmls);
const perdidosNoIndice = htmls0412.filter((f) => !noViva.has(f));
const ganhos = htmls.filter((f) => !htmls0412.includes(f));
const ganhosComNovo = ganhos.filter((f) => comNovo.includes(f));

// ---- 4) o ar, com a identidade lida do diario de publicacao antes de contar ----------------------------
const diarios = fs.readdirSync(REPO + '/evidence')
  .filter((f) => /^p\d+-diario-de-publicacao-da-v\d+-.*\.json$/.test(f))
  .map((f) => ({ ficheiro: f, versao: Number(/-da-v(\d+)-/.exec(f)[1]), mtime: fs.statSync(REPO + '/evidence/' + f).mtimeMs }))
  .sort((a, b) => a.versao - b.versao || a.mtime - b.mtime || (a.ficheiro < b.ficheiro ? -1 : 1));
if (!diarios.length) throw new Error('ABORTA: nao ha diario de publicacao na familia — a identidade do ar nao se supoe');
const PINO = diarios[diarios.length - 1];
const diario = JSON.parse(fs.readFileSync(REPO + '/evidence/' + PINO.ficheiro, 'utf8'));
const URL_AR = diario.deploy && diario.deploy.url;
const MD5_PINADO = diario.conferencia_no_ar && diario.conferencia_no_ar.shell_md5;
const BYTES_PINADOS = diario.conferencia_no_ar && diario.conferencia_no_ar.shell_bytes;
if (!URL_AR || !MD5_PINADO) throw new Error('ABORTA: o diario ' + PINO.ficheiro + ' nao declara deploy.url com conferencia_no_ar.shell_md5 — a identidade do ar tem de ser lida');
const resp = await fetch(URL_AR + '/', { headers: { 'Cache-Control': 'no-cache' }, signal: AbortSignal.timeout(30000) });
if (resp.status !== 200) throw new Error('ABORTA: o ar respondeu ' + resp.status + ' — nada a medir');
const bytesAr = Buffer.from(await resp.arrayBuffer());
const md5Ar = md5(bytesAr);
pontas.push({
  ponta: 'ar_no_momento', origem: PINO.ficheiro + ' :: deploy.url (nao impressa, por ser o endereco da conta)',
  bytes: bytesAr.length, md5: md5Ar, identidade_pinada_bate: md5Ar === MD5_PINADO && bytesAr.length === BYTES_PINADOS,
  ...(() => { const c = classificar(bytesAr.toString('utf8')); return { uniesco_nomes: c.nomes.length, uniesco_ocorrencias: c.ocorrencias, por_uso_de_todos: c.por_uso_de_todos, bfr_ocorrencias: (bytesAr.toString('utf8').match(/\bbfr_[a-z][a-z0-9_]*\b/g) || []).length, client_from: (bytesAr.toString('utf8').match(/client\.from\(/g) || []).length }; })(),
});

// ---- 5) o catalogo vivo: que nomes existem mesmo, e de que especie --------------------------------------
const todos = [...new Set(classificar(arvore).nomes)];
if (!todos.length) throw new Error('ABORTA: nenhum token uniesco_* na arvore de app/index.html — o renome foi desfeito e a pergunta desta peca mudou de forma');
const pares = [...new Set(todos.concat(todos.map((n) => 'bfr_' + n.slice('uniesco_'.length))))];
if (pares.length > 300) throw new Error('ABORTA: ' + pares.length + ' nomes e lista demais para um IN — a peca precisa de paginaao');
const lista = pares.map((n) => "'" + n + "'").join(',');
const SELECT = "select 'tabela' as especie, c.relname as nome from pg_class c join pg_namespace n on n.oid=c.relnamespace"
  + " where n.nspname='public' and c.relkind in ('r','v','m','p') and c.relname in (" + lista + ')'
  + " union all select 'funcao', p.proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace"
  + " where n.nspname='public' and p.proname in (" + lista + ')'
  + " union all select 'coluna', a.attname from pg_attribute a join pg_class c on c.oid=a.attrelid"
  + " join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and a.attnum>0 and a.attname in (" + lista + ')';
if (!/^\s*(select|with)\b/i.test(SELECT)) throw new Error('ABORTA: a frase nao e SELECT — esta peca nao escreve');
const linhas = await sql(SELECT);
const vivas = new Map();
for (const r of linhas) {
  if (!vivas.has(r.nome)) vivas.set(r.nome, []);
  vivas.get(r.nome).push(r.especie);
}
const ocor = classificar(arvore).ocor;
const itens = todos.map((noivo) => {
  const velho = 'bfr_' + noivo.slice('uniesco_'.length);
  const o = ocor.get(noivo);
  return {
    noivo, velho, ocorrencias: o.vezes, uso: o.classes,
    noivo_vivo: vivas.has(noivo) ? vivas.get(noivo) : false,
    velho_vivo: vivas.has(velho) ? vivas.get(velho) : false,
    quebrado: !vivas.has(noivo) && vivas.has(velho),
  };
});
const quebrados = itens.filter((i) => i.quebrado);
const semParVivo = itens.filter((i) => !i.noivo_vivo && !i.velho_vivo);
const quebradosPorUso = Object.fromEntries(['from', 'rpc', 'contexto'].map((u) => [u, quebrados.filter((i) => i.uso.includes(u)).length]));
// A celula fala em "os 30 objetos": sem a especie de cada par velho, 30 e um nome sem forma de DDL.
const especiesDosPare = {};
for (const i of quebrados) for (const e of new Set(Array.isArray(i.velho_vivo) ? i.velho_vivo : [])) especiesDosPare[e] = (especiesDosPare[e] || 0) + 1;

const PONTA = (nome) => pontas.find((p) => p.ponta === nome);
const AR = PONTA('ar_no_momento');
const FEIXE = PONTA('feixe_publicado_v151');
const V154 = PONTA('candidata_v154');
const INDICE = PONTA('indice_HEAD');
const ANTES = PONTA('antes_do_renome');
const DEPOIS = PONTA('no_comite_do_renome');
const BACKUP_P = PONTA('backup_solto_na_arvore');
const ANCESTRAL = medir('parente_de_04_12', 'git show HEAD:scripts/qr-alcance-do-renome-sm135ak.mjs', gitShow('HEAD:scripts/qr-alcance-do-renome-sm135ak.mjs'));
pontas.push(ANCESTRAL);

// ---- 6) os portoes, cada um com uma clausula por eixo ---------------------------------------------------
const vermelhos = [];
function checa(nome, ok, detalhe) {
  if (!ok) vermelhos.push(nome);
  return { portao: nome, veredicto: ok ? 'VERDE' : 'VERMELHO', detalhe };
}
const portoes = [
  checa('fixture_positivo_bate', fixPos.nomes.length === 3 && fixPos.ocorrencias === 3 && fixPos.por_uso_de_todos.from === 1 && fixPos.por_uso_de_todos.rpc === 1 && fixPos.por_uso_de_todos.contexto === 1, fixPos.por_uso_de_todos),
  checa('fixture_negativo_bate', fixNeg.nomes.length === 0, fixNeg.nomes),
  checa('a_arvore_e_o_indice_sao_o_mesmo_blob', arvore.length > 0 && md5(arvore) === (INDICE.md5 || ''), { arvore: md5(arvore).slice(0, 12), indice: (INDICE.md5 || 'AUSENTE').slice(0, 12) }),
  checa('a_identidade_do_ar_confere_com_o_diario', AR.identidade_pinada_bate === true, { medido: md5Ar.slice(0, 12), pinado: String(MD5_PINADO).slice(0, 12), bytes_medidos: bytesAr.length, bytes_pinados: BYTES_PINADOS }),
  checa('o_ar_e_o_feixe_nao_tem_nenhum_nome_novo', AR.uniesco_ocorrencias === 0 && FEIXE.uniesco_ocorrencias === 0, { ar: AR.uniesco_ocorrencias, feixe: FEIXE.uniesco_ocorrencias }),
  checa('a_candidata_pendente_de_publicacao_nao_carrega_o_renome', V154.uniesco_ocorrencias === 0, { v154_uniesco: V154.uniesco_ocorrencias, v154_bfr: V154.bfr_ocorrencias }),
  checa('so_um_ficheiro_do_indice_tem_o_nome_novo_da_mesa_do_turno', comNovo.length === 1 && comNovo[0] === APONTADOR, { htmls_versionados: htmls.length, com_nome_novo: comNovo.length, com_nome_velho: comAntigo.length, lista: comNovo }),
  checa('os_pare_dos_quebrados_sao_objectos_e_nao_so_colunas', quebrados.every((i) => Array.isArray(i.velho_vivo) && i.velho_vivo.some((e) => e === 'tabela' || e === 'funcao')), { quebrados: quebrados.length, apenas_coluna: quebrados.filter((i) => Array.isArray(i.velho_vivo) && !i.velho_vivo.some((e) => e === 'tabela' || e === 'funcao')).map((i) => i.velho), especies: especiesDosPare }),
  checa('o_delta_do_censo_sao_ficheiros_novos_com_o_nome_velho', comNovo0412.length === comNovo.length && ganhosComNovo.length === 0 && perdidosNoIndice.length === 0 && (htmls.length - htmls0412.length) === (comAntigo.length - comAntigo0412.length), { no_instantaneo_da_celula: htmls0412.length + '/' + comAntigo0412.length + '/' + comNovo0412.length, agora: htmls.length + '/' + comAntigo.length + '/' + comNovo.length, ganhos, perdidos: perdidosNoIndice, ganhos_com_nome_novo: ganhosComNovo }),
  checa('o_comite_do_renome_mudou_o_ficheiro_e_nao_a_derivacao', ANTES.uniesco_ocorrencias === 0 && ANTES.bfr_ocorrencias > 0 && DEPOIS.uniesco_ocorrencias > 0, { antes: ANTES.uniesco_ocorrencias + '/' + ANTES.bfr_ocorrencias, depois: DEPOIS.uniesco_ocorrencias + '/' + DEPOIS.bfr_ocorrencias }),
  checa('o_emissor_resolve_no_indice', gitShow('HEAD:' + CAMINHO_DA_PECA) !== null, { peca: CAMINHO_DA_PECA, no_indice: gitShow('HEAD:' + CAMINHO_DA_PECA) !== null }),
  checa('a_parente_de_04_12_esta_no_indice', ANCESTRAL.ausente !== true, { caminho: 'scripts/qr-alcance-do-renome-sm135ak.mjs', md5_no_indice: ANCESTRAL.md5 || 'AUSENTE', bytes_no_indice: ANCESTRAL.bytes || 0 }),
  checa('o_backup_solto_bate_com_o_blob_antes_do_renome', BACKUP_P.ausente === true || (BACKUP_P.md5 === ANTES.md5 && BACKUP_P.bytes === ANTES.bytes && BACKUP_P.uniesco_ocorrencias === 0), { backup: BACKUP_P.ausente ? 'inexistente' : BACKUP_P.bytes + '/' + BACKUP_P.md5.slice(0, 12), antes_do_renome: ANTES.bytes + '/' + ANTES.md5.slice(0, 12), uniesco_no_backup: BACKUP_P.ausente ? null : BACKUP_P.uniesco_ocorrencias }),
];

const meuFonte = fs.readFileSync(REPO + '/' + CAMINHO_DA_PECA, 'utf8');
const reg = {
  em: new Date().toISOString(), modo: 'so_leitura', peca: CAMINHO_DA_PECA,
  sufixo: SUF, escritas_enviadas: 0, consultas_sql: 1, leituras_de_http: 1,
  leituras_de_git_por_show: LEITURAS_GIT,
  peca_que_introduzi: 'a de 04/12 (scripts/qr-alcance-do-renome-sm135ak.mjs) esta versionada no indice e conta por_uso sobre TODOS os itens; esta e a segunda via, com o portao da ascendencia medido no git em vez de alegado',
  emissor: { bytes: Buffer.byteLength(meuFonte, 'utf8'), md5: md5(meuFonte) },
  portoes, lista_de_vermelhos: vermelhos,
  arvore: { ficheiro: APONTADOR, bytes: Buffer.byteLength(arvore, 'utf8'), md5: md5(arvore) },
  pontas,
  censo_html: { versionados: htmls.length, com_nome_velho: comAntigo.length, com_nome_novo: comNovo.length, lista_com_nome_novo: comNovo },
  censo_no_instantaneo_da_celula: { comite: ref0412, data: data0412, versionados: htmls0412.length, com_nome_velho: comAntigo0412.length, com_nome_novo: comNovo0412.length, ganhos_desde_entao: ganhos, perdidos_desde_entao: perdidosNoIndice, ganhos_com_nome_novo: ganhosComNovo },
  resumo: {
    nomes_unicos_na_arvore: itens.length,
    nomes_quebrados: quebrados.length,
    nomes_sem_par_vivo: semParVivo.map((i) => i.noivo),
    noivos_vivos: itens.filter((i) => i.noivo_vivo).length,
    quebrados_por_uso: quebradosPorUso,
    nomes_quebrados: quebrados.map((i) => i.noivo),
    especies_dos_pare_velhos: especiesDosPare,
  },
  itens_quebrados: quebrados,
  o_que_prova: 'que ' + quebrados.length + ' dos ' + itens.length + ' nomes uniesco_* de app/index.html nao existem no catalogo e os seus pares bfr_* existem; que nenhum deles esta no feixe publicado, na candidata v154 nem no ar; que a troca foi feita no ficheiro pelo a29e2de; que a ascendente de 04/12 esta versionada e que o backup solto ' + (haBackup ? 'bate byte a byte com o blob de antes do renome' : 'nao existe na arvore') + '.',
  o_que_NAO_prova: 'nada sobre qual das duas vias de fecho (criar os objectos novos no banco ou repor os nomes no ficheiro) o dono escolhe, nem sobre o custo de cada uma; a contagem e de nomes e ocorrencias num ficheiro, nao de chamadas em tempo de execucao; e um backup igual ao blob de antes nao e autorizacao para o usar.',
};
fs.writeFileSync(OUT, JSON.stringify(reg, null, 1) + '\n');
console.log('ESCRITO evidence/p333-alcance-do-renome-' + SUF + '.json bytes=' + fs.statSync(OUT).size + ' emissor=' + reg.emissor.bytes + '/' + reg.emissor.md5.slice(0, 12));
console.log(vermelhos.length ? 'P333_VERMELHO ' + portoes.length + '/' + vermelhos.length + ' ' + JSON.stringify(vermelhos) : 'P333_VERDE ' + portoes.length + '/0');
console.log('RESUMO ' + JSON.stringify(reg.resumo));
console.log('CENSO_HTML ' + JSON.stringify(reg.censo_html));
console.log('CENSO_0412 ' + JSON.stringify(reg.censo_no_instantaneo_da_celula));
for (const p of pontas) console.log('PONTA ' + p.ponta + ' ' + (p.ausente ? 'AUSENTE' : p.bytes + '/' + p.md5.slice(0, 12) + ' uniesco=' + p.uniesco_ocorrencias + ' bfr=' + p.bfr_ocorrencias + ' from=' + p.client_from + ' por_uso=' + JSON.stringify(p.por_uso_de_todos)));
