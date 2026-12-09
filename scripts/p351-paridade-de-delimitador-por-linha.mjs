#!/usr/bin/env node
// P351 — paridade do delimitador de codigo, por linha, num ficheiro lido do disco.
//
// porque esta peca existe: a varredura de adjacencia (p173) e a do bloco (p169) partilham uma
//   limpeza que retira cada span de delimitador do texto. Ela emparelha de tras para a frente sobre
//   o conteudo INTEIRO: um delimitador a mais em qualquer ponto inverte o pareamento de tudo o que
//   vem depois, e a contagem passa a medir o desalinhamento em vez de medir a prosa. Medido no
//   ledger: com o desvio, CANDIDATOS_ADJACENCIA=5809 sobre 79% das linhas invisiveis; reparado,
//   1036 sobre o corpo inteiro. O p173 publica a paridade do ficheiro mas nao lhe porta guarda, e
//   nao diz ONDE o delimitador sobra. Esta peca diz: conta por linha e nomea as linhas impares.
// o que faz: le argv[2] como alvo (recusa directorio), le a regua do produtor scripts/p169-*.mjs e
//   ABORTA se nao a ler (mencao de origem nao e origem), conta os delimitadores por linha e no
//   todo, e emite a lista das linhas impares com a coluna da primeira ocorrencia.
// so leitura: nao abre ligacao, nao escreve no alvo; a unica escrita e este registo em evidence/.
// o que NAO prova: que a prosa de uma linha par esteja correcta; que um span legitimo nao atravesse
//   duas linhas (aqui um span cortado por quebra conta como dois impares, nao como um par global);
//   nem o estado das celulas do ledger, que e medido por outras pecas.
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';

const REPO = 'C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta';
const SUF = (process.env.P351_SUF || '').trim();
if (!/^sm\d+[a-z]$/.test(SUF)) throw new Error('ABORTA: P351_SUF tem de ter a forma sm<numero><letra> — sobrescrever o registo apaga o instante anterior');

const ALVO = (process.argv[2] || '').trim();
if (!ALVO) throw new Error('ABORTA: argv[2] e o caminho do ficheiro a varrer (a peca nao lembra caminhos de ronda)');
if (!existsSync(ALVO)) throw new Error('ABORTA: argv[2] nao existe: ' + ALVO);
if (statSync(ALVO).isDirectory()) throw new Error('ABORTA: argv[2] e um directorio, nao um ficheiro: ' + ALVO);

const PECA = join(REPO, 'scripts/p351-paridade-de-delimitador-por-linha.mjs');
const PRODUTOR = join(REPO, 'scripts/p169-varredura-letra-digito-do-bloco.mjs');
if (!existsSync(PECA)) throw new Error('ABORTA: a peca nao esta em disco — a identidade declarada tem de resolver');
if (!existsSync(PRODUTOR)) throw new Error('ABORTA: o produtor da regua nao esta em disco: ' + PRODUTOR);

const fonte = readFileSync(PRODUTOR, 'utf8');
const LINHA_REGUA = fonte.split('\n').findIndex((l) => l.includes('=> t.replace(') && l.trimStart().startsWith('const limpa'));
if (LINHA_REGUA < 0) throw new Error('ABORTA: nao li a regua `limpa` no produtor — a contagem seria minha, nao dele');
const CRASE = '`';

// Uma linha de cerca (``` sozinha) e um delimitador impar LEGITIMO: a cerca fecha-se na linha
//   seguinte do par, nao na propria. Contada como desalinhamento, a regua proibiria uma classe
//   legitima e daria verde por proibicao em vez de por medida. Fica eixo proprio, com guarda.
const CERCA = /^\s*`{3,}\s*$/;

function impares(texto) {
  const linhas = texto.split('\n');
  const fora = [];
  const cercas = [];
  let total = 0;
  linhas.forEach((l, i) => {
    const n = l.split(CRASE).length - 1;
    total += n;
    if (CERCA.test(l)) cercas.push(i + 1);
    else if (n % 2 === 1) fora.push({ linha: i + 1, delimitadores: n, coluna_da_primeira: l.indexOf(CRASE) + 1 });
  });
  return { total, linhas: linhas.length, cercas, fora };
}

const FIX_POSITIVO = 'a frase tem ' + CRASE + 'um span e sobra um ' + CRASE + CRASE;
const FIX_NEGATIVO = 'a frase tem ' + CRASE + 'um span' + CRASE + ' e ' + CRASE + 'outro' + CRASE;
const FIX_CERCA_PAR = 'prosa ' + CRASE + 'inline' + CRASE + '\n' + CRASE.repeat(3) + '\ncodigo\n' + CRASE.repeat(3) + '\nprosa depois';
const FIX_CERCA_IMPAR = 'prosa ' + CRASE + 'inline' + CRASE + '\n' + CRASE.repeat(3) + '\ncodigo sem fechar';
const selfFixPos = impares(FIX_POSITIVO);
const selfFixNeg = impares(FIX_NEGATIVO);
const selfCercaPar = impares(FIX_CERCA_PAR);
const selfCercaImpar = impares(FIX_CERCA_IMPAR);
const selfteste = {
  passa:
    selfFixPos.fora.length === 1 && selfFixPos.fora[0].linha === 1 &&
    selfFixNeg.fora.length === 0 &&
    selfCercaPar.fora.length === 0 && selfCercaPar.cercas.length === 2 && selfCercaPar.cercas.length % 2 === 0 &&
    selfCercaImpar.fora.length === 0 && selfCercaImpar.cercas.length === 1 && selfCercaImpar.cercas.length % 2 === 1,
  positivo_desalinhamento: { esperado: 1, medido: selfFixPos.fora.length },
  negativo_prosa_em_par: { esperado: 0, medido: selfFixNeg.fora.length },
  cerca_par_fora_das_cercas: { esperado: 0, medido: selfCercaPar.fora.length },
  cerca_impar_guarda: { esperado: 1, medido: selfCercaImpar.cercas.length % 2 },
};
if (!selfteste.passa) throw new Error('ABORTA: selfteste do verificador falhou — ' + JSON.stringify(selfteste));

const bruto = readFileSync(ALVO, 'utf8');
const med = impares(bruto);
const bytes = Buffer.byteLength(bruto, 'utf8');
const md5 = createHash('md5').update(bruto, 'utf8').digest('hex');
const emissorBruto = readFileSync(PECA, 'utf8');

const OUT = join(REPO, `evidence/p351-paridade-de-delimitador-por-linha-${SUF}.json`);
if (existsSync(OUT)) throw new Error('ABORTA: ' + OUT + ' existe — correr com P351_SUF=novo, nunca por cima');

const registo = {
  tipo: 'p351-paridade-de-delimitador-por-linha',
  em: new Date().toISOString(),
  sufixo: SUF,
  peca: 'scripts/p351-paridade-de-delimitador-por-linha.mjs',
  emissor_bytes: Buffer.byteLength(emissorBruto, 'utf8'),
  emissor_md5: createHash('md5').update(emissorBruto, 'utf8').digest('hex'),
  origem_da_regua: 'scripts/p169-varredura-letra-digito-do-bloco.mjs',
  linha_da_regua_no_produtor: LINHA_REGUA + 1,
  regua_lida: fonte.split('\n')[LINHA_REGUA].trim(),
  selfteste,
  alvo: ALVO,
  alvo_bytes: bytes,
  alvo_md5: md5,
  linhas_no_bruto: med.linhas,
  delimitadores_no_bruto: med.total,
  paridade_global: med.total % 2 === 0 ? 'PAR' : 'IMPAR',
  cercas: med.cercas.length,
  cercas_em_par: med.cercas.length % 2 === 0,
  linhas_impares_fora_das_cercas: med.fora.length,
  lista_das_linhas_impares: med.fora,
};

writeFileSync(OUT, JSON.stringify(registo, null, 2) + '\n', 'utf8');
process.stdout.write('P351_ALVO ' + registo.alvo + ' bytes=' + registo.alvo_bytes + ' md5=' + registo.alvo_md5.slice(0, 8) + '\n');
process.stdout.write('P351_REGUA linha=' + registo.linha_da_regua_no_produtor + ' literal_lida=' + registo.regua_lida + '\n');
process.stdout.write('P351_SELFTESTE ' + (selfteste.passa ? 'OK' : 'VERMELHO') + ' ' + JSON.stringify(selfteste).slice(0, 260) + '\n');
process.stdout.write('P351_PARIDADE ' + registo.paridade_global + ' delimitadores=' + registo.delimitadores_no_bruto + ' de_linhas=' + registo.linhas_no_bruto + '\n');
process.stdout.write('P351_CERCAS=' + registo.cercas + ' em_par=' + registo.cercas_em_par + '\n');
process.stdout.write('P351_LINHAS_IMPARS_FORA_DAS_CERCAS=' + registo.linhas_impares_fora_das_cercas + '\n');
for (const f of registo.lista_das_linhas_impares) process.stdout.write('  impar linha=' + f.linha + ' delimitadores=' + f.delimitadores + ' coluna=' + f.coluna_da_primeira + '\n');
process.stdout.write('P351_REGISTO ' + OUT + '\n');
