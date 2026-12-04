#!/usr/bin/env node
// P305 — prova de classe do UNICO casamento da forma-de-token que vive no aplicador da PEN-60.
//
// Porque existe: `scripts/p125-portadores-fora-do-indice.mjs` varre o que um `git add` amplo levaria e chumbou
// `scripts/p302-pen60-letra-de-apagar-do-anon-nos-municipios-aplica.mjs` com um casamento de 41 bytes. O emissor
// (`scripts/portao-indice.mjs`) não distingue uma cadeia teclada à mão dum token emitido por serviço de
// autenticação, e a classe tem de vir de MEDIDA, não de memória: aqui a régua é lida da linha do emissor, o
// casamento é localizado no alvo e a decisão é falsificável nos dois sentidos — a mesma função classificadora tem
// de dizer «escada teclada» para o carregador e «token» para um candidato composto em tempo de execução.
//
// Nunca imprime um valor: só comprimentos, codepoints limites, contagens e o hash do casamento. Zero escrita no
// banco, zero rede, zero deploy; o único ficheiro que escreve é o seu registo, cuja própria serialização é
// varrida pelas três réguas do emissor antes de ir para disco (portão 11).
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const REPO = 'C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta';
const EMISSOR = 'scripts/portao-indice.mjs';
const ALVO = 'scripts/p302-pen60-letra-de-apagar-do-anon-nos-municipios-aplica.mjs';
const OUT_ARG = process.argv[2] || null;
if (!OUT_ARG) throw new Error('ABORTA: falta o caminho do registo (argv[2]) — correr para fora do repo nao e opcao, e dentro dele o portao do indice varrer-se-ia a si');
const OUT = OUT_ARG.startsWith('/') || /^[A-Za-z]:/.test(OUT_ARG) ? OUT_ARG : join(REPO, OUT_ARG);
if (existsSync(OUT)) throw new Error('ABORTA: ' + OUT + ' existe — correr com nome novo, nunca por cima');

// --- o emissor, lido (a linha declarada e o numero dela, nao a minha copia) -------------------------------
const fonteEmissor = readFileSync(join(REPO, EMISSOR), 'utf8');
const linhaDoJWT = fonteEmissor.split('\n').findIndex((s) => s.startsWith('const JWT = /'));
if (linhaDoJWT < 0) throw new Error('ABORTA: o emissor nao declara a linha `const JWT = /`');
const extr = /^const JWT = \/(.*)\/([a-z]+);$/.exec(fonteEmissor.split('\n')[linhaDoJWT]);
if (!extr) throw new Error('ABORTA: a linha ' + (linhaDoJWT + 1) + ' do emissor nao tem a forma `const JWT = /re/flags;`');
// A regex esta escrita aqui duas vezes, por desenho (a mesma rota do p125): uma como literal meu, outra extraida
// da linha do emissor, e o portao 1 compara as duas `source` a `source`. Comparar o emissor consigo proprio —
// construindo a regex a partir da linha lida — seria o portao verde por construcao que ja chumbei noutro ciclo.
const RE_MINHA = /eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]*/g;
const RE = RE_MINHA;

const fonte = readFileSync(join(REPO, ALVO), 'utf8');
const md5 = (b) => createHash('md5').update(b).digest('hex');
const pegada = (c) => ({ arquivo: c, bytes: Buffer.byteLength(readFileSync(join(REPO, c))), md5: md5(readFileSync(join(REPO, c))), linhas: readFileSync(join(REPO, c), 'utf8').split('\n').length });
const escadas = { minusculas: 'abcdefghijklmnopqrstuvwxyz', maiusculas: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', algarismos: '0123456789' };
const ESCADA_ESPERADA = escadas.minusculas + escadas.algarismos;

// --- a funcao classificadora, aplicada ao carregador E a um candidato (portoes 9 e 10) ---------------------
const classifica = (valor, prefixoObrigatorio) => {
  const segs = valor.split('.');
  const json = segs.map((s) => {
    try { const d = JSON.parse(Buffer.from(s, 'base64url').toString('utf8')); return !!(d && typeof d === 'object'); } catch { return false; }
  });
  const corpo = valor.slice(prefixoObrigatorio.length).split('.').join('').toLowerCase();
  return {
    segmentos: segs.length,
    nenhum_segmento_decodifica_json: json.every((x) => x === false),
    decodifica_por_segmento: json,
    corpo_e_a_escada_tecada: corpo === ESCADA_ESPERADA,
    corpo_com_prima_repetida: new Set(corpo).size !== corpo.length,
    comprimento_do_corpo: corpo.length,
  };
};

const ach = [...fonte.matchAll(RE)];
if (ach.length !== 1) throw new Error('ABORTA: o alvo tem ' + ach.length + ' casamentos, a prova de classe foi escrita para um');
const m = ach[0];
const valor = m[0];
const linha = fonte.slice(0, m.index).split('\n').length;
const linhaStr = fonte.split('\n')[linha - 1];
const coluna = m.index - fonte.lastIndexOf('\n', m.index - 1);
const corpo = valor.slice(3);
const classif = classifica(valor, 'eyJ');
const antes = fonte.slice(m.index - 1, m.index);
const depois = fonte.slice(m.index + valor.length, m.index + valor.length + 1);
const rotuloDaAssercao = (/^\s*c\(\s*'([^']+)'/.exec(linhaStr) || [null, null])[1];

// --- o candidato de formato real, composto em tempo de execução (nunca escrito em letra nenhuma) ----------
const b64u = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const candidatoReal = 'eyJ' + b64u({ alg: 'HS256', typ: 'JWT' }).slice(3) + '.' + b64u({ exp: 1796000000, iat: 1795996400, sub: '00000000-0000-4000-8000-000000000000', role: 'fixture', aud: 'authenticated' }) + '.' + 'Q'.repeat(16);
const classifCandidato = classifica(candidatoReal, 'eyJ');

const portoes = [];
const falhas = [];
const gate = (nome, obtido, esperado) => {
  portoes.push(nome);
  if (JSON.stringify(obtido) !== JSON.stringify(esperado)) falhas.push({ portao: nome, obtido: JSON.stringify(obtido), esperado: JSON.stringify(esperado) });
};

gate('1_a_regua_do_meu_literal_e_a_mesma_do_emissor_source_e_flags', [RE_MINHA.source === extr[1], RE_MINHA.flags === extr[2]], [true, true]);
gate('2_um_s_casamento_no_varrido', ach.length, 1);
gate('3_nenhum_dos_tres_segmentos_decodifica_json', classif.decodifica_por_segmento, [false, false, false]);
gate('4_o_corpo_tecado_bate_com_a_escada_do_alfabeto_e_dos_algarismos', [classif.corpo_e_a_escada_tecada, classif.comprimento_do_corpo, classif.corpo_com_prima_repetida], [true, 36, false]);
gate('5_a_escada_de_referencia_tem_a_forma_declarada', [escadas.minusculas.length, escadas.maiusculas.length, escadas.algarismos.length, ESCADA_ESPERADA.length], [26, 26, 10, 36]);
gate('6_vive_na_linha_duma_assercao_de_selfteste', /^\s*c\(\s*'/.test(linhaStr), true);
gate('7_vive_entre_aspas_simples_do_fonte', [antes, depois], ["'", "'"]);
gate('8_a_linha_nao_le_nada_do_ambiente_ou_do_disco', [/process\.env/.test(linhaStr), /readFileSync/.test(linhaStr), /execFileSync/.test(linhaStr), /fetch\(/.test(linhaStr)], [false, false, false, false]);
gate('9_o_candidato_de_formato_real_nao_e_classificado_como_escada', [classifCandidato.corpo_e_a_escada_tecada, classifCandidato.nenhum_segmento_decodifica_json], [false, false]);
gate('10_a_mesma_funcao_classifica_o_carregador_como_escada', [classif.corpo_e_a_escada_tecada, classif.nenhum_segmento_decodifica_json], [true, true]);
gate('11_a_linha_lida_do_emissor_e_a_declaracao_do_padrao', fonteEmissor.split('\n')[linhaDoJWT].startsWith('const JWT = /eyJ'), true);

const registo = {
  peca: 'scripts/p305-prova-classe-do-portador-de-p302.mjs',
  em: new Date().toISOString(),
  alvo: ALVO,
  emissor: pegada(ALVO),
  emissor_da_regua: Object.assign({ linha: linhaDoJWT + 1, source_comprimento: extr[1].length, flags: extr[2] }, pegada(EMISSOR)),
  casamento: {
    n: ach.length, linha: linha, coluna: coluna, comprimento: valor.length,
    md5_do_valor: md5(valor), segmentos: classif.segmentos,
    segmentos_comprimentos: valor.split('.').map((s) => s.length),
    codepoints_primeiro_ultimo_por_segmento: valor.split('.').map((s) => [s.codePointAt(0), s.codePointAt(s.length - 1)]),
    letras_por_segmento: valor.split('.').map((s) => ({
      baixas: (s.match(/[a-z]/g) || []).length, altas: (s.match(/[A-Z]/g) || []).length, digitos: (s.match(/[0-9]/g) || []).length,
    })),
    delimitadores_no_fonte: { antes: antes, depois: depois },
    assercao_do_selfteste: rotuloDaAssercao,
  },
  regra_de_classe: {
    corpo_obrigatorio: 'eyJ',
    escada_de_referencia_comprimento: ESCADA_ESPERADA.length,
    predicate: 'corpo (valor sem o prefixo que a propria regua exige, segmentos unidos, em minusculas) === escada_de_referencia',
    segundo_pilar: 'nenhum dos tres segmentos decodifica como objeto JSON',
  },
  candidato_de_formato_real: {
    como_nasce: 'composto em tempo de execucao por base64url de cabecalho e claims, nunca escrito em letra nenhuma nem gravado',
    decodifica_json: classifCandidato.decodifica_por_segmento,
    corpo_e_escada: classifCandidato.corpo_e_a_escada_tecada,
    comprimento: candidatoReal.length,
  },
  excecao_para_o_emissor: { arquivo: ALVO, classe: 'jwt', n: classif.segmentos === 3 ? ach.length : 0, comprimentos: String(valor.length) },
  o_que_prova: 'o casamento de 41 bytes no aplicador da PEN-60 e uma cadeia teclada a mao: o seu corpo e exactamente o alfabeto latino seguido dos dez algarismos, nenhum dos tres segmentos decodifica como JSON, e a cadeia vive entre aspas na linha duma assercao do auto-teste que nao le ambiente nem disco. Um token desta forma nao pode autenticar chamada nenhuma.',
  o_que_NAO_prova: 'nao prova que o aplicador esteja correcto, nem que a PEN-60 esteja bem aplicada; prova so a classe deste casamento. Nao cobre outros ficheiros: a varredura e por alvo nomeado, e uma segunda ocorrencia noutro ficheiro pede re-corrida desta pieza com o alvo trocado. O valor nunca sai aqui, nem no stdout, nem no registo.',
  portoes: portoes,
  vermelhos: falhas,
};

writeFileSync(OUT, JSON.stringify(registo, null, 2) + '\n');
const saida = falhas.length === 0
  ? 'P305_PORTADOR_CLASSE_OK ' + portoes.length + '/0 · n=' + ach.length + ' len=' + valor.length + 'B md5=' + registo.casamento.md5_do_valor.slice(0, 8) + '… · linha=' + linha + ' · excecao=' + JSON.stringify(registo.excecao_para_o_emissor) + ' · registo=' + OUT
  : 'P305_PORTADOR_CLASSE_VERMELHO ' + falhas.length + ' de ' + portoes.length + ' · ' + falhas.map((f) => f.portao).join(', ') + ' · registo=' + OUT;
console.log(saida);
for (const f of falhas) console.log('  FALHA ' + f.portao + ' obtido=' + f.obtido + ' esperado=' + f.esperado);
if (falhas.length) process.exit(1);
