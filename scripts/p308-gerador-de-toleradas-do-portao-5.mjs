// P308 — gerador das declaracoes `--tolerada` a partir do registo vermelho do `p170`.
//
// Porque existe: a lista de folhas divergentes de uma re-corrida e pequena e eu tendia a re-dactilografa-la na
// linha de comando, o que faz da declaracao uma memoria e nao uma medida. Esta peça le o portao_5 do proprio
// registo vermelho e reimprime os pares; o `p170` e que julga, a peça apenas transporta.
//
// O que NAO prova: que as folhas sejam de facto de corrida (o criterio e do `p170`), nem que a re-corrida com as
// declaracoes seja equivalente noutra coisa qualquer para alem das grandezas medidas.
//
// Uso:
//   node scripts/p308-gerador-de-toleradas-do-portao-5.mjs --selfteste
//   node scripts/p308-gerador-de-toleradas-do-portao-5.mjs evidence/<registo-VERMELHO.json>

import { readFileSync } from 'node:fs';

const nomesDasFolhasDoPortao5 = (registo) => {
  const portoes = Array.isArray(registo.portoes) ? registo.portoes : [];
  const portao = portoes.find((p) => String(p && p.portao).indexOf('portao_5') === 0);
  if (!portao) throw new Error('ABORTA: o registo nao tem portao_5, os nomes sao ' + JSON.stringify(portoes.map((p) => p && p.portao)));
  const folhas = Array.isArray(portao.valor) ? portao.valor : [];
  if (folhas.length === 0) throw new Error('ABORTA: portao_5 sem folhas - nao ha nada para declarar');
  return folhas;
};

if (process.argv.indexOf('--selfteste') !== -1) {
  const casos = [
    [{ portoes: [{ portao: 'portao_5_nenhuma_grandeza_diverge_sem_declaracao', valor: ['p285=a:g1:p0', 'p285=b:g2:p1'] }] }, 2],
    [{ portoes: [{ portao: 'portao_1_forma', valor: [] }, { portao: 'portao_5_nenhuma_grandeza_diverge_sem_declaracao', valor: ['x'] }] }, 1],
    [{ portoes: [{ portao: 'portao_4_carimbo', valor: ['a'] }] }, 'sem_portao_5'],
    [{ portoes: [{ portao: 'portao_5_nenhuma_grandeza_diverge_sem_declaracao', valor: [] }] }, 'lista_vazia'],
  ];
  let vermes = 0;
  for (const [registo, esperado] of casos) {
    let obtido;
    try {
      obtido = nomesDasFolhasDoPortao5(registo).length;
    } catch (e) {
      obtido = /portao_5/.test(String(e.message)) ? (/sem folhas/.test(String(e.message)) ? 'lista_vazia' : 'sem_portao_5') : 'outro:' + e.message;
    }
    const bate = String(obtido) === String(esperado);
    if (!bate) vermes++;
    console.log((bate ? 'VERDE   ' : 'VERMELHO') + ' selfteste obtido=' + JSON.stringify(obtido) + ' esperado=' + JSON.stringify(esperado));
  }
  console.log('P308_SELFTESTE ' + (casos.length - vermes) + '/' + vermes + ' vermes=' + (vermes ? 'X' : '[]'));
  if (vermes) throw new Error('ABORTA: selfteste vermelho');
  process.exit(0);
}

const alvo = process.argv[2];
if (!alvo) throw new Error('ABORTA: passe o caminho do registo vermelho do p170 (sem default, para nao apontar para um registo velho)');
process.stdout.write(nomesDasFolhasDoPortao5(JSON.parse(readFileSync(alvo, 'utf8'))).map((f) => '--tolerada ' + f).join(' ') + '\n');
