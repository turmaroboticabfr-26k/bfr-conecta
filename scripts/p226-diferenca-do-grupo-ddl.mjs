// Diferenca medida: linhas do grupo DDL (registo p133) menos as pecas registadas no aplicador (fonte do p73).
// ClauSULA DE PENDENCIA (fecho da ponta dita no SM.109): a mencao da familia de OK na celula nao prova
// que falte DDL — o sinal mais recente da linha pode ser um registo de aplicacao ja escrito no disco.
// O sinal le-se por lista do directorio de evidence e por mtime, nunca por conjunto lembrado; as classes
// imprimem-se mesmo quando vazias, porque um verde que proibe nao mede.
import { readFileSync, readdirSync, statSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { tmpdir } from 'node:os';

// Marcadores: nomes de ficheiro que, num registo, dizem que houve escrita no banco. A lista e constante
// desta peca e o seu positivo prova-se em fixture e no corpus (aborta se nada no corpus casar).
const MARCADORES = ['aplicacao', 'aplica-', 'aplicado', 'revoke', 'grant'];

const [p133, aplicador] = process.argv.slice(2).filter((a) => a !== '--selfteste');
if (process.argv.includes('--selfteste')) {
  const tmp = mkdtempSync(join(tmpdir(), 'p226-'));
  writeFileSync(join(tmp, 'p73-municipal-aplicacao-PEN-90-20261130T000000Z.json'), '{}');
  writeFileSync(join(tmp, 'p73-municipal-candidata-PEN-91.json'), '{}');
  const lidos = readdirSync(tmp);
  const positivo = sinalMaisRecenteEm(tmp, lidos, 'PEN-90');
  const negativa = sinalMaisRecenteEm(tmp, lidos, 'PEN-91');
  const idAusente = sinalMaisRecenteEm(tmp, lidos, 'PEN-77');
  rmSync(tmp, { recursive: true, force: true });
  console.log('P226_FIXTURE positivo=' + JSON.stringify(positivo) + ' negativa=' + JSON.stringify(negativa) + ' id_ausente=' + JSON.stringify(idAusente));
  const falhas = [];
  if (!positivo || !positivo.ficheiro.includes('PEN-90')) falhas.push('o marcador de aplicacao nao casou o ficheiro que o nomeia');
  if (negativa) falhas.push('uma candidata foi contada como aplicacao');
  if (idAusente) falhas.push('um id sem ficheiro devolveu sinal');
  console.log(falhas.length ? 'P226_SELFTESTE_VERMELHO ' + JSON.stringify(falhas) : 'P226_SELFTESTE 3/0');
  process.exit(falhas.length ? 1 : 0);
}
if (!p133 || !aplicador) throw new Error('ABORTA: uso: node p226-diferenca-do-grupo-ddl.mjs <registo-p133.json> <p73-municipal-aplica-ddl.mjs> [--selfteste]');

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
    .filter((f) => f.includes(id) && MARCADORES.some((m) => f.toLowerCase().includes(m)))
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
console.log('diretorio_de_sinal=' + DIR_EVIDENCE + ' ficheiros_lidos=' + arquivos.length + ' marcadores=' + JSON.stringify(MARCADORES) + ' corpus_que_casa=' + corpusQueCasam);
console.log('aplicadas_por_sinal_no_disco=' + comSinalDDL.length + ' ' + JSON.stringify(comSinalDDL.map((id) => [id, sinais.get(id)])));
console.log('sem_sinal_de_aplicacao=' + semSinalDDL.length + ' ' + JSON.stringify(semSinalDDL));
console.log('armadilha_das_ja_aplicadas_dentro_das_sem_peca=' + armadilha.length + ' ' + JSON.stringify(armadilha));
console.log('pendente_de_ddl_por_sinal=' + semSinalDDL.length + ' ' + JSON.stringify(semSinalDDL));
console.log('o_que_NAO_prova=que o sinal no disco descreva o estado do banco; prova so que existe um ficheiro com o nome da linha e um marcador de aplicacao, e o mtime desse ficheiro');
