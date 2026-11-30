// p240 - preservacao de conteudo numa SUBSTITUICAO a meio, a classe de edicao que o p168 e o p222 nao julgam.
// O p222 mede insercao pura; numa substituicao o seu ponteiro do p4 para na primeira linha reescrita e o numero dele
// nao e uma conta de linhas perdidas. O p168 da classes a substituicao de uma linha e ao acrescimo no fim.
// Aqui medem-se duas réguas, cada uma com o seu eixo e o seu controlo negativo:
//   1 linha inteira: quantas linhas do bloco de partida se leram iguais no ficheiro de chegada;
//   2 fragmento: frases do bloco de partida (ponto + espaco + maiuscula) com os brancos colapsados dos dois lados.
// A linha inteira e cega a re-quebra: um bloco re-quebrado em linhas novas da 0 por linha e 12 por frase. Regua com
// positivo possivel, portanto por fragmento. Nada e dactilografado de memoria: os fragmentos nascem do ficheiro de
// partida, pelo que nao posso escolher so os que sei que sobreviveram.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

const CAMINHO_DESTE_FICHEIRO = new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const RAIZ = execFileSync('git', ['rev-parse', '--show-toplevel'], {
  cwd: dirname(CAMINHO_DESTE_FICHEIRO),
  encoding: 'utf8',
}).trim().replace(/\\/g, '/');
const md5 = (s) => createHash('md5').update(s, 'utf8').digest('hex');
const bytes = (s) => Buffer.byteLength(s, 'utf8');
const colapsa = (s) => s.replace(/\s+/g, ' ').trim();

// O controlo negativo e uma frase inventada: tem de dar ausencia nas duas réguas, senao a régua aceita tudo.
const FRASE_INVENTADA = 'este fragmento nao existe em nenhum dos dois lados da comparacao proposta';
const MIN_CARACTERES = 24;

const argv = process.argv.slice(2);
const uso = 'uso: p240 --alvo <caminho-no-repo> --de <ref> --ini <n> --fim <n> [--ate <ref>] --captura <fora-do-repo>';
const opcao = (nome) => {
  const i = argv.indexOf(nome);
  if (i === -1) throw new Error('ABORTA: falta ' + nome + '. ' + uso);
  if (i + 1 >= argv.length) throw new Error('ABORTA: ' + nome + ' sem valor. ' + uso);
  return argv[i + 1];
};
const ALVO = opcao('--alvo');
const DE = opcao('--de');
// ':INDEX' e o sentinel do indice (o que esta staged); qualquer outro valor e uma ref git.
const ATE = argv.includes('--ate') ? opcao('--ate') : ':INDEX';
const INI = Number(opcao('--ini'));
const FIM = Number(opcao('--fim'));
const SAI = opcao('--captura');
if (!argv.includes('--alvo')) throw new Error('ABORTA: ' + uso);
if (!Number.isInteger(INI) || !Number.isInteger(FIM) || INI < 1 || FIM < INI) {
  throw new Error('ABORTA: bloco invalido ini=' + INI + ' fim=' + FIM);
}
const capturaFora = resolve(SAI).replace(/\\/g, '/');
if (capturaFora.startsWith(RAIZ + '/')) throw new Error('ABORTA: a captura tem de ficar fora do repo, senao o portao do indice varre-se a si mesmo');
if (existsSync(capturaFora)) throw new Error('ABORTA: a captura ' + capturaFora + ' ja existe, nao sobrescrevo uma prova');

const le = (ref) => {
  const espec = ref === ':INDEX' ? ':' + ALVO : ref + ':' + ALVO;
  try {
    return execFileSync('git', ['show', espec], { cwd: RAIZ, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  } catch (e) {
    throw new Error('ABORTA: git show ' + espec + ' falhou: ' + e.message);
  }
};
const partida = le(DE);
const chegada = le(ATE);
const P = partida.split('\n');
const C = chegada.split('\n');
if (P.length === 0 || C.length === 0) throw new Error('ABORTA: uma das duas versoes nao leu');
const bloco = P.slice(INI - 1, FIM);
if (bloco.length !== FIM - INI + 1) throw new Error('ABORTA: o bloco leu ' + bloco.length + ' linhas, esperava ' + (FIM - INI + 1));
const chegadaColapsada = colapsa(chegada);
if (chegadaColapsada.includes(colapsa(FRASE_INVENTADA))) throw new Error('ABORTA: o controlo negativo casou na chegada, a regua aceita tudo');

const linhas = bloco.map((l, i) => {
  const texto = l.trim();
  return {
    linha_de: INI + i,
    caracteres: texto.length,
    comecio: texto.slice(0, 40),
    inteira_na_chegada: texto.length === 0 ? null : C.some((c) => c.includes(texto)),
    presente_por_fragmentos: texto.length === 0 ? null : colapsa(texto).split(/(?<=\.)\s+(?=[A-ZÀ-Ö])/).filter((f) => f.trim().length >= MIN_CARACTERES).every((f) => chegadaColapsada.includes(colapsa(f))),
  };
});
const frases = [];
for (const [i, l] of bloco.entries()) {
  for (const f of colapsa(l).split(/(?<=\.)\s+(?=[A-ZÀ-Ö])/)) {
    const frag = f.trim();
    if (frag.length >= MIN_CARACTERES) frases.push({ linha_de: INI + i, fragmento: frag.slice(0, 70), presente: chegadaColapsada.includes(frag) });
  }
}
const inteiras = linhas.filter((l) => l.inteira_na_chegada === true).length;
const presentes = frases.filter((f) => f.presente).length;
const registro = {
  programa: 'scripts/p240-fragmentos-do-bloco-substituido.mjs',
  em: new Date().toISOString(),
  alvo: ALVO,
  de: DE,
  ate: ATE,
  bloco: `${INI}-${FIM}`,
  regras: `linha inteira (sem colapso) e fragmento (frases com >= ${MIN_CARACTERES} caracteres, brancos colapsados dos dois lados)`,
  controlo_negativo: { frase_inventada_na_chegada: chegadaColapsada.includes(colapsa(FRASE_INVENTADA)) },
  byte_identico_ate_ao_bloco: P.slice(0, INI - 1).join('\n') === C.slice(0, INI - 1).join('\n'),
  partida_bytes: bytes(partida),
  partida_md5: md5(partida),
  chegada_bytes: bytes(chegada),
  chegada_md5: md5(chegada),
  linhas_do_bloco: FIM - INI + 1,
  linhas_inteiras_preservadas: inteiras,
  fragmentos: frases.length,
  fragmentos_presentes: presentes,
  fragmentos_ausentes: frases.filter((f) => !f.presente).map((f) => f.fragmento),
  detalhe_das_linhas: linhas,
  veredicto: 'MEDIDO',
};
const corpo = JSON.stringify(registro, null, 1) + '\n';
writeFileSync(capturaFora, corpo, 'utf8');
console.log('P240_CONTEUDO alvo=' + ALVO + ' bloco=' + INI + '-' + FIM + ' de=' + DE + ' ate=' + ATE);
console.log('  linhas_inteiras=' + inteiras + '/' + (FIM - INI + 1) + ' fragmentos=' + presentes + '/' + frases.length + ' prefixo_identico=' + registro.byte_identico_ate_ao_bloco + ' controlo_dispara=' + (registro.controlo_negativo.frase_inventada_na_chegada === false));
for (const a of registro.fragmentos_ausentes) console.log('  AUSENTE l' + (frases.find((f) => f.fragmento === a) || {}).linha_de + ' ' + a);
console.log('  partida=' + registro.partida_bytes + 'B/' + registro.partida_md5.slice(0, 8) + ' chegada=' + registro.chegada_bytes + 'B/' + registro.chegada_md5.slice(0, 8) + ' emissor=' + bytes(readFileSync(CAMINHO_DESTE_FICHEIRO, 'utf8')) + 'B/' + md5(readFileSync(CAMINHO_DESTE_FICHEIRO, 'utf8')).slice(0, 8));
console.log('  captura=' + capturaFora);
