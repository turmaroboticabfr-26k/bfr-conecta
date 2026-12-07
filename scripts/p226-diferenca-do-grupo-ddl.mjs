// Diferenca medida: linhas do grupo DDL (registo p133) menos as pecas registadas no aplicador (fonte do p73).
// ClauSULA DE PENDENCIA (fecho da ponta dita no SM.109): a mencao da familia de OK na celula nao prova
// que falte DDL — o sinal mais recente da linha pode ser um registo de aplicacao ja escrito no disco.
// O sinal le-se por lista do directorio de evidence e por mtime, nunca por conjunto lembrado; as classes
// imprimem-se mesmo quando vazias, porque um verde que proibe nao mede.
import { readFileSync, readdirSync, statSync, mkdtempSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

// Registo em disco: o que se imprimiu tambem se grava, para a cifra citada no diario ter uma fonte
// versionada. O caminho e sempre dentro de evidence/ e a peca recusa sobrescrever — um nome por corrida.
function gravaRegisto(caminho, objeto) {
  if (!caminho) return;
  const norm = caminho.replace(/\\/g, '/');
  if (!norm.includes('evidence/')) throw new Error('ABORTA: --saida tem de cair dentro de evidence/ — recebido ' + caminho);
  if (norm.endsWith('-')) throw new Error('ABORTA: --saida parece um prefixo cortado — de o nome completo com sufixo');
  if (existsSync(caminho)) throw new Error('ABORTA: o registo ja existe, nao sobrescrevo — de um sufixo novo: ' + caminho);
  const eu = readFileSync(fileURLToPath(import.meta.url));
  const produto = { ...objeto, emissor_bytes: eu.length, emissor_md5: createHash('md5').update(eu).digest('hex') };
  writeFileSync(caminho, JSON.stringify(produto, null, 2) + '\n');
  console.log('P226_REGISTO_ESCRITO ' + caminho + ' bytes=' + statSync(caminho).size);
}
const SAIDA = process.argv.includes('--saida') ? process.argv[process.argv.indexOf('--saida') + 1] : null;
if (process.argv.includes('--saida') && !SAIDA) throw new Error('ABORTA: --saida sem caminho');


// Marcadores: nomes de ficheiro que, num registo, dizem que houve escrita no banco. A lista e constante
// desta peca e o seu positivo prova-se em fixture e no corpus (aborta se nada no corpus casar).
// A forma infinitiva entrou medida: o censo p342 da corrida sm265b deu a linha PEN-64 sem sinal de
// aplicacao enquanto a pasta tem o registo do dia em que ela foi aplicada, com o verbo no infinitivo.
const MARCADORES = ['aplicacao', 'aplica-', 'aplicar', 'aplicado', 'revoke', 'grant'];

// Grafia do identificador DENTRO de um nome de ficheiro. A lista de linhas vem do registo do p133 em grafia
// canonica (`PEN-22`), mas os nomes gravados desde a primeira ronda de aplicadores escrevem o id minusculo e
// sem separador (`p343-pen22-aplicar-sm274c.json`). Um `includes(id)` nunca ve esses: o censo p342 da corrida
// sm275f mede `sinais_fora_da_grafia_do_id=7`, e entre eles esta a linha PEN-22, aplicada e provada. A fronteira
// `(?:$|[^0-9])` e o que impede o id 2 de casar pen22; o produtor desta grafia e o p342, que a le daqui.
const GRAFIA_DO_ID = 'pen[-_]?0*<NUM>(?:$|[^0-9])';
function regexDaLinha(id) {
  const num = /^PEN-(\d+)$/.exec(String(id));
  if (!num) throw new Error('ABORTA: o identificador nao esta na grafia PEN-<numero> - a regex nao pode ser construida: ' + String(id));
  return new RegExp(GRAFIA_DO_ID.replace('<NUM>', num[1].replace(/^0+/, '')), 'i');
}
const casaId = (nome, id) => regexDaLinha(id).test(String(nome));

const pos = process.argv.slice(2);
const [p133, aplicador] = pos.filter((a, i) => a !== '--selfteste' && a !== '--saida' && pos[i - 1] !== '--saida');
if (process.argv.includes('--selfteste')) {
  const tmp = mkdtempSync(join(tmpdir(), 'p226-'));
  writeFileSync(join(tmp, 'p73-municipal-aplicacao-PEN-90-20261130T000000Z.json'), '{}');
  writeFileSync(join(tmp, 'p73-municipal-aplicar-PEN-92.json'), '{}');
  writeFileSync(join(tmp, 'p73-municipal-candidata-PEN-91.json'), '{}');
  writeFileSync(join(tmp, 'p343-pen22-aplicar-sm000a.json'), '{}');
  writeFileSync(join(tmp, 'p343-pen22-candidata-sm000a.json'), '{}');
  writeFileSync(join(tmp, 'p343-pen220-aplicar-sm000b.json'), '{}');
  const lidos = readdirSync(tmp);
  // Os casos vivem numa lista, nao num digito dactilografado no veredicto: a conta do selfteste e o
  // comprimento dos casos, senao adicionar um fixture deixaria o verde afirmar o numero do anterior.
  // A assercao usa a MESMA grafia do leitor: um fixture da familia minuscula nao pode ser julgado por
  // um includes canonico, que e justamente a regra cega que esta troca vem fechar.
  const casos = [
    { nome: 'positivo', id: 'PEN-90', deve: 'casar', obtido: sinalMaisRecenteEm(tmp, lidos, 'PEN-90') },
    { nome: 'positivo_do_infinitivo', id: 'PEN-92', deve: 'casar', obtido: sinalMaisRecenteEm(tmp, lidos, 'PEN-92') },
    { nome: 'negativa', id: 'PEN-91', deve: 'nada', obtido: sinalMaisRecenteEm(tmp, lidos, 'PEN-91') },
    { nome: 'id_ausente', id: 'PEN-77', deve: 'nada', obtido: sinalMaisRecenteEm(tmp, lidos, 'PEN-77') },
    { nome: 'positivo_da_familia_minuscula', id: 'PEN-22', deve: 'casar', obtido: sinalMaisRecenteEm(tmp, lidos, 'PEN-22') },
    { nome: 'o_marcador_continua_a_governar', id: 'PEN-22', deve: 'casar', exige_candidatos: 1, obtido: sinalMaisRecenteEm(tmp, lidos, 'PEN-22') },
    { nome: 'id_prefixo_nao_casa', id: 'PEN-22', deve: 'nada', obtido: sinalMaisRecenteEm(tmp, ['p343-pen220-aplicar-sm000b.json'], 'PEN-22') },
    { nome: 'id_curto_nao_casa_o_comprido', id: 'PEN-2', deve: 'nada', obtido: sinalMaisRecenteEm(tmp, ['p343-pen22-aplicar-sm000a.json'], 'PEN-2') },
  ];
  rmSync(tmp, { recursive: true, force: true });
  console.log('P226_FIXTURE ' + casos.map((c) => c.nome + '=' + JSON.stringify(c.obtido)).join(' '));
  const falhas = [];
  for (const c of casos) {
    if (c.deve === 'casar' && (!c.obtido || !casaId(c.obtido.ficheiro, c.id))) falhas.push('o marcador nao casou o fixture que o nomeia: ' + c.nome);
    if (c.deve === 'nada' && c.obtido) falhas.push('caso contado como sinal de aplicacao sem o ser: ' + c.nome);
    if (c.exige_candidatos && (!c.obtido || c.obtido.candidatos !== c.exige_candidatos)) falhas.push('os nomes que casam o id nao batem com o declarado: ' + c.nome);
  }
  const veredito = 'P226_SELFTESTE ' + casos.length + '/' + falhas.length;
  console.log(falhas.length ? 'P226_SELFTESTE_VERMELHO ' + JSON.stringify(falhas) : veredito);
  gravaRegisto(SAIDA, {
    tipo: 'selfteste',
    veredito: falhas.length ? 'P226_SELFTESTE_VERMELHO' : veredito,
    falhas,
    casos_fixture: casos.length,
    fixtures: Object.fromEntries(casos.map((c) => [c.nome, c.obtido])),
    marcadores: MARCADORES,
    grafia_do_id: GRAFIA_DO_ID,
    o_que_NAO_prova: 'que o corpus do repo case; os nomes do fixture vivem num directorio temporario apagado antes desta linha',
  });
  process.exit(falhas.length ? 1 : 0);
}
if (!p133 || !aplicador) throw new Error('ABORTA: uso: node p226-diferenca-do-grupo-ddl.mjs <registo-p133.json> <p73-municipal-aplica-ddl.mjs> [--selfteste] [--saida evidence/p226-<sufixo-novo>.json]');

const r = JSON.parse(readFileSync(p133, 'utf8'));
const linhas = r.linhas || r.abertas || r.pen || r.inventario;
if (!Array.isArray(linhas)) throw new Error('ABORTA: o registo nao tem array de linhas nas chaves tentadas: ' + JSON.stringify(Object.keys(r)));
const ALVO = 'OK de aplicacao de DDL';
const nomesDasLinhasDDL = [...new Set(linhas.filter((l) => JSON.stringify(l).includes(ALVO)).map((l) => l.id))].sort();
if (!nomesDasLinhasDDL.length) throw new Error('ABORTA: nenhuma linha do grupo DDL no registo — o alvo nao e o esperado');

const fonte = readFileSync(aplicador, 'utf8');
const chaves = [...fonte.matchAll(/'(PEN-\d+)':\s*\{/g)].map((m) => m[1]);
const pecas = [...new Set(chaves)].sort();
if (!pecas.length) throw new Error('ABORTA: a regex da tabela PECAS nao casou nenhum nome — a fonte nao e a esperada');

const com = nomesDasLinhasDDL.filter((n) => pecas.includes(n));
const sem = nomesDasLinhasDDL.filter((n) => !pecas.includes(n));
const foraDoGrupo = pecas.filter((n) => !nomesDasLinhasDDL.includes(n));

function sinalMaisRecenteEm(dir, arquivos, id) {
  const cand = arquivos
    .filter((f) => casaId(f, id) && MARCADORES.some((m) => f.toLowerCase().includes(m)))
    .map((f) => ({ f, t: statSync(join(dir, f)).mtimeMs }))
    .sort((a, b) => b.t - a.t);
  if (!cand.length) return null;
  return { ficheiro: cand[0].f, mtime: new Date(cand[0].t).toISOString(), candidatos: cand.length };
}

const DIR_EVIDENCE = dirname(resolve(p133));
const arquivos = readdirSync(DIR_EVIDENCE);
const sinais = new Map(nomesDasLinhasDDL.map((id) => [id, sinalMaisRecenteEm(DIR_EVIDENCE, arquivos, id)]));
const comSinalDDL = nomesDasLinhasDDL.filter((id) => sinais.get(id));
const semSinalDDL = nomesDasLinhasDDL.filter((id) => !sinais.get(id));
const armadilha = comSinalDDL.filter((id) => sem.includes(id));
const corpusQueCasam = arquivos.filter((f) => MARCADORES.some((m) => f.toLowerCase().includes(m))).length;
if (!corpusQueCasam) throw new Error('ABORTA: nenhum ficheiro do corpus casa os marcadores — a regula estaria cega');

console.log('linhas_do_grupo_ddl=' + nomesDasLinhasDDL.length + ' ' + JSON.stringify(nomesDasLinhasDDL));
console.log('pecas_na_tabela_do_aplicador=' + pecas.length + ' ' + JSON.stringify(pecas));
console.log('no_grupo_e_com_peca=' + com.length + ' ' + JSON.stringify(com));
console.log('no_grupo_e_sem_peca=' + sem.length + ' ' + JSON.stringify(sem));
console.log('peca_fora_do_grupo_ddl=' + foraDoGrupo.length + ' ' + JSON.stringify(foraDoGrupo));
console.log('diretorio_de_sinal=' + DIR_EVIDENCE + ' ficheiros_lidos=' + arquivos.length + ' marcadores=' + JSON.stringify(MARCADORES) + ' grafia_do_id=' + GRAFIA_DO_ID + ' corpus_que_casa=' + corpusQueCasam);
console.log('aplicadas_por_sinal_no_disco=' + comSinalDDL.length + ' ' + JSON.stringify(comSinalDDL.map((id) => [id, sinais.get(id)])));
console.log('sem_sinal_de_aplicacao=' + semSinalDDL.length + ' ' + JSON.stringify(semSinalDDL));
console.log('armadilha_das_ja_aplicadas_dentro_das_sem_peca=' + armadilha.length + ' ' + JSON.stringify(armadilha));
console.log('pendente_de_ddl_por_sinal=' + semSinalDDL.length + ' ' + JSON.stringify(semSinalDDL));
console.log('o_que_NAO_prova=que o sinal no disco descreva o estado do banco; prova so que existe um ficheiro com o nome da linha e um marcador de aplicacao, e o mtime desse ficheiro');
gravaRegisto(SAIDA, {
  tipo: 'diferenca',
  registo_lido: p133,
  aplicador_lido: aplicador,
  alvo_da_celula: ALVO,
  linhas_do_grupo_ddl: nomesDasLinhasDDL,
  pecas_na_tabela_do_aplicador: pecas,
  no_grupo_e_com_peca: com,
  no_grupo_e_sem_peca: sem,
  peca_fora_do_grupo_ddl: foraDoGrupo,
  diretorio_de_sinal: DIR_EVIDENCE,
  ficheiros_de_sinal_lidos: arquivos.length,
  marcadores: MARCADORES,
  grafia_do_id: GRAFIA_DO_ID,
  corpus_que_casa: corpusQueCasam,
  aplicadas_por_sinal_no_disco: nomesDasLinhasDDL.filter((id) => sinais.get(id)).map((id) => ({ id, ...sinais.get(id) })),
  sem_sinal_de_aplicacao: semSinalDDL,
  armadilha_das_ja_aplicadas_dentro_das_sem_peca: armadilha,
  contagens: {
    linhas_do_grupo_ddl: nomesDasLinhasDDL.length,
    pecas_na_tabela_do_aplicador: pecas.length,
    no_grupo_e_com_peca: com.length,
    no_grupo_e_sem_peca: sem.length,
    peca_fora_do_grupo_ddl: foraDoGrupo.length,
    corpus_que_casa: corpusQueCasam,
  },
  o_que_NAO_prova: 'que o sinal no disco descreva o estado do banco; prova so que existe um ficheiro com o nome da linha e um marcador de aplicacao, e o mtime desse ficheiro',
});
