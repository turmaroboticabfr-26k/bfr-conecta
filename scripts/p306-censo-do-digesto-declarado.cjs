// Censo da forma como cada peca versionada declara a pegada da sua emissor.
// Existe para que a escolha de ONDE corrigir a acusacao falsa de `bate_com_o_disco=false`
// no p170 seja medida e nao suposta: se a convencao da casa e o digesto inteiro, o ofensor e
// o produtor que publica oito letras; se a convencao e a truncada, o ofensor e o consumidor.
// Uso: node scripts/p306-censo-do-digesto-declarado.cjs <SUFIXO>
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const SUF = process.argv[2];
if (!SUF) { console.log('P306_ABORTA falta o sufixo como argv[2]'); process.exit(2); }
const REPO = path.resolve(__dirname, '..');
const DIR = path.join(REPO, 'scripts');
const OUT = path.join(REPO, 'evidence', 'p306-digesto-declarado-' + SUF + '.json');
if (fs.existsSync(OUT)) { console.log('P306_ABORTA ' + OUT + ' ja existe, de um sufixo novo'); process.exit(2); }

const RE_DECL = /emissor_md5\s*:/;
const RE_SLICE = /\.slice\(\s*0\s*,\s*(\d+)\s*\)/;
const porForma = Object.create(null);
const nomes = Object.create(null);
const declaracoes = [];

const lista = fs.readdirSync(DIR).filter((f) => /\.(mjs|cjs|js)$/.test(f));
for (const f of lista) {
  const src = fs.readFileSync(path.join(DIR, f), 'utf8');
  const linhas = src.split('\n');
  for (let i = 0; i < linhas.length; i += 1) {
    if (!RE_DECL.test(linhas[i])) continue;
    const l = linhas[i];
    const slice = RE_SLICE.exec(l);
    let forma;
    let comprimento;
    if (slice) { forma = 'truncada_por_slice'; comprimento = Number(slice[1]); }
    else if (/'[0-9a-f]{32}'/.test(l)) { forma = 'literal_de_32'; comprimento = 32; }
    else if (/'[0-9a-f]{8}'/.test(l)) { forma = 'literal_de_8'; comprimento = 8; }
    else if (/digest\('hex'\)\s*[,}]/.test(l) || /digest\('hex'\),$/.test(l)) { forma = 'digesto_inteiro'; comprimento = 32; }
    else { forma = 'nao_classificada'; comprimento = null; }
    const chave = forma + '@' + String(comprimento);
    porForma[chave] = (porForma[chave] || 0) + 1;
    nomes[chave] = (nomes[chave] || []).concat([f + ':' + (i + 1)]);
    declaracoes.push({ peca: f, linha: i + 1, forma, comprimento, texto: l.trim().slice(0, 120) });
  }
}

// as duas constantes desta corrida tem de ser lidas dos fontes, senao a conclusao e minha e nao das pecas
const P133 = fs.readFileSync(path.join(DIR, 'p133-inventario-das-pendencias-abertas.mjs'), 'utf8').split('\n');
const P170 = fs.readFileSync(path.join(DIR, 'p170-conferencia-de-duas-corridas.mjs'), 'utf8').split('\n');
const P171 = fs.readFileSync(path.join(DIR, 'p171-agrupamento-das-abertas-por-quem-as-fecha.mjs'), 'utf8').split('\n');
const p133_declara_oito = P133.findIndex((l) => /emissor_md5\s*:/.test(l) && RE_SLICE.test(l));
const p170_compara_inteiro = P170.findIndex((l) => /no_disco\.md5\s*===\s*e\.md5/.test(l));
const p171_exige_oito = P171.findIndex((l) => /registro\.emissor_md5\s*!==\s*vocab\.md5_8/.test(l));
if (p133_declara_oito < 0 || p170_compara_inteiro < 0 || p171_exige_oito < 0) {
  console.log('P306_ABORTA nao li as tres marcas: p133_oito=' + p133_declara_oito + ' p170_inteiro=' + p170_compara_inteiro + ' p171_exige_oito=' + p171_exige_oito);
  process.exit(2);
}

const fixas = declaracoes.filter((d) => d.forma === 'nao_classificada').length;
const registo = {
  tipo: 'censo_da_forma_de_declarar_a_pegada_do_emissor',
  peca: 'scripts/p306-censo-do-digesto-declarado.cjs',
  sufixo: SUF,
  em: new Date().toISOString(),
  directorio_varrido: 'scripts/',
  ficheiros_varridos: lista.length,
  declaracoes_lidas: declaracoes.length,
  por_forma: porForma,
  nomes_por_forma: Object.fromEntries(Object.entries(nomes).map(([k, v]) => [k, v])),
  nao_classificadas: fixas,
  marcas_lidas_dos_tres_fontes: {
    p133_declara_oito_letras_na_linha: p133_declara_oito + 1,
    p170_compara_o_digesto_inteiro_na_linha: p170_compara_inteiro + 1,
    p171_exige_oito_letras_na_linha: p171_exige_oito + 1,
  },
  o_que_prova: 'quantas pecas declaram o digesto inteiro e quantas declaram um truncamento, com a linha de cada declaracao, e que as tres pecas nomeadas tem mesmo as tres formas que a conclusao usa',
  o_que_NAO_prova: 'que o valor declarado bata com o ficheiro em disco (isso mede-se por corrida, nao por censo de fonte), nem que a forma truncada seja suficiente para identificar um fonte',
  declaracoes,
};
const corpo = JSON.stringify(registo, null, 1);
fs.writeFileSync(OUT, corpo, 'utf8');
const emissor = fs.readFileSync(__filename, 'utf8');
console.log('P306_CENSO_MEDIDO declaracoes=' + declaracoes.length + ' fichas=' + lista.length + ' nao_classificadas=' + fixas);
console.log('P306_FORMAS ' + JSON.stringify(porForma));
console.log('P306_MARCAS ' + JSON.stringify(registo.marcas_lidas_dos_tres_fontes));
console.log('P306_REGISTO ' + OUT + ' bytes=' + Buffer.byteLength(corpo) + ' md5_8=' + crypto.createHash('md5').update(corpo).digest('hex').slice(0, 8));
console.log('P306_EMISSOR bytes=' + Buffer.byteLength(emissor) + ' md5_8=' + crypto.createHash('md5').update(emissor).digest('hex').slice(0, 8));
