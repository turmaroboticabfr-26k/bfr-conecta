// Diferenca medida: linhas do grupo DDL (registo p133) menos as pecas registadas no aplicador (fonte do p73).
import { readFileSync } from 'node:fs';

const [p133, aplicador] = process.argv.slice(2);
if (!p133 || !aplicador) throw new Error('ABORTA: uso: node diferenca-ddl.mjs <registo-p133.json> <p73-municipal-aplica-ddl.mjs>');

const r = JSON.parse(readFileSync(p133, 'utf8'));
const linhas = r.linhas || r.abertas || r.pen || r.inventario;
if (!Array.isArray(linhas)) throw new Error('ABORTA: o registo nao tem array de linhas nas chaves tentadas: ' + JSON.stringify(Object.keys(r)));
const alvo = 'OK de aplicacao de DDL';
const nomesDasLinhasDDL = [...new Set(linhas.filter((l) => JSON.stringify(l).includes(alvo)).map((l) => l.id))].sort();

const fonte = readFileSync(aplicador, 'utf8');
const chaves = [...fonte.matchAll(/'(PEN-\d+)':\s*\{/g)].map((m) => m[1]);
const pecas = [...new Set(chaves)].sort();
if (!pecas.length) throw new Error('ABORTA: a regex da tabela PECAS nao casou nenhum nome — a fonte nao e a esperada');

const com = nomesDasLinhasDDL.filter((n) => pecas.includes(n));
const sem = nomesDasLinhasDDL.filter((n) => !pecas.includes(n));
const foraDoGrupo = pecas.filter((n) => !nomesDasLinhasDDL.includes(n));

console.log('linhas_do_grupo_ddl=' + nomesDasLinhasDDL.length + ' ' + JSON.stringify(nomesDasLinhasDDL));
console.log('pecas_na_tabela_do_aplicador=' + pecas.length + ' ' + JSON.stringify(pecas));
console.log('no_grupo_e_com_peca=' + com.length + ' ' + JSON.stringify(com));
console.log('no_grupo_e_sem_peca=' + sem.length + ' ' + JSON.stringify(sem));
console.log('peca_fora_do_grupo_ddl=' + foraDoGrupo.length + ' ' + JSON.stringify(foraDoGrupo));
