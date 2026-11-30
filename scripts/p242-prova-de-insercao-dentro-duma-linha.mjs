// p242 - prova de INSERCAO DENTRO DUMA LINHA, a quinta classe que faltava ao p168.
// Porque nasceu: no ciclo SM.108 corrigi uma celula do ledger sem acrescentar nem uma linha. O p168 abortou com
// "portao_T5_a_frase_substituida_e_unica_no_head nao se cumpre, obtido=38" - a agulha dele era o delimitador da
// tabela, que vive em 38 linhas de HEAD, logo a classe "linha tocada sem acrescimo" nao tem positivo para
// insercao pura dentro duma linha. O p222 julga insercao de LINHAS (hunk de linhas novas), o p240 julga a
// preservacao de conteudo dum bloco substituido, o p168 julga as quatro formas dele. Nenhum julgava esta.
// Quatro eixos, cada um com o seu caso de falha nos fixtures:
//   E1 o numero de linhas do ficheiro nao mudou;
//   E2 a unica linha que diverge e a linha alvo;
//   E3 a classe medida (miolo da partida vazio = insercao) e a classe declarada em --espera;
//   E4 a linha alvo muda de verdade (sem isto, um no-op daria verde a todos os eixos).
// O que NAO e portao: a igualdade do prefixo e do sufixo comuns e a nao sobreposicao das duas pontas sao
// invariantes da construcao - escritas como portao nao teriam corrida legitima em que mudassem, que e o defeito
// do "ramo sem positivo". Falhar uma delas e instrumento partido: aborta, e o fixture G cobre a parte que pode
// mesmo partir-se (a coluna contada por unidade UTF-16 na presenca dum par suplente).
// Os bytes sao MEDICAO impressa, nao eixo: a diferenca de bytes do ficheiro contra a da linha so pode divergir
// quando outra linha mudou, e isso ja e o eixo E2.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

const CAMINHO_DESTE_FICHEIRO = new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const RAIZ = execFileSync('git', ['rev-parse', '--show-toplevel'], {
  cwd: dirname(CAMINHO_DESTE_FICHEIRO),
  encoding: 'utf8',
}).trim().replace(/\\/g, '/');
const md5 = (s) => createHash('md5').update(s, 'utf8').digest('hex');
const bytes = (s) => Buffer.byteLength(s, 'utf8');
const MARCA = 'P242_INSERCAO_NA_LINHA_MEDIDO';
const ESPERAS = ['insercao', 'substituicao'];
const alta = (s, i) => { const c = s.charCodeAt(i); return c >= 0xD800 && c <= 0xDBFF; };
const baixa = (s, i) => { const c = s.charCodeAt(i); return c >= 0xDC00 && c <= 0xDFFF; };
// Um corte e mau quando cai ENTRE os dois lados dum par suplente: unidade alta logo antes, baixa logo depois.
const cortaPar = (s, i) => i > 0 && i < s.length && alta(s, i - 1) && baixa(s, i);

// A agulha nao e dactilografada: o miolo sai da coluna onde os dois lados deixam de coincidir.
// Comparo por charCodeAt (indice UTF-16) e nao por codePointAt, porque slice tambem e por indice UTF-16:
// num par suplente as duas contagens deixariam de falar da mesma posicao.
function mede(textoPartida, textoChegada, linhaAlvo) {
  const P = textoPartida.split('\n');
  const C = textoChegada.split('\n');
  const linha = linhaAlvo - 1;
  const existe = linha >= 0 && linha < P.length && linha < C.length;
  const antiga = existe ? P[linha] : '';
  const nova = existe ? C[linha] : '';
  const menor = Math.min(antiga.length, nova.length);
  let pref = 0;
  while (pref < menor && antiga.charCodeAt(pref) === nova.charCodeAt(pref)) pref += 1;
  let sufi = 0;
  while (sufi < menor - pref && antiga.charCodeAt(antiga.length - 1 - sufi) === nova.charCodeAt(nova.length - 1 - sufi)) sufi += 1;
  const fimOld = antiga.length - sufi;
  const fimNew = nova.length - sufi;
  const mioloOld = antiga.slice(pref, fimOld);
  const mioloNew = nova.slice(pref, fimNew);
  const outrasRuins = [];
  for (let i = 0; i < Math.max(P.length, C.length); i++) {
    if (i === linha) continue;
    if (P[i] !== C[i]) outrasRuins.push(i + 1);
  }
  const invariantes = {
    sufixo_nao_sobrepoe_o_prefixo: pref + sufi <= menor,
    prefixo_identico_dos_dois_lados: antiga.slice(0, pref) === nova.slice(0, pref),
    sufixo_identico_dos_dois_lados: sufi === 0 || antiga.slice(fimOld) === nova.slice(fimNew),
    nenhum_corte_corta_um_par_suplente: !cortaPar(antiga, pref) && !cortaPar(antiga, fimOld) && !cortaPar(nova, pref) && !cortaPar(nova, fimNew),
  };
  const quebrados = Object.keys(invariantes).filter((k) => invariantes[k] !== true);
  if (quebrados.length) throw new Error('ABORTA: a construcao da coluna de divergencia partiu-se: ' + JSON.stringify(quebrados) + ' - pref=' + pref + ' sufi=' + sufi + ' menor=' + menor);
  return {
    linhas_partida: P.length,
    linhas_chegada: C.length,
    linha_alvo_existe_dos_dois_lados: existe,
    outras_linhas_identicas: outrasRuins.length === 0,
    outras_linhas_divergentes: outrasRuins,
    coluna_de_divergencia: pref,
    sufixo_comum_chars: sufi,
    miolo_old_chars: mioloOld.length,
    miolo_new_chars: mioloNew.length,
    miolo_old_bytes: bytes(mioloOld),
    miolo_new_bytes: bytes(mioloNew),
    delta_chars_da_linha: nova.length - antiga.length,
    delta_bytes_da_linha: bytes(nova) - bytes(antiga),
    delta_bytes_do_texto: bytes(textoChegada) - bytes(textoPartida),
    invariantes,
    miolo_old: mioloOld.slice(0, 60),
    miolo_new: mioloNew.slice(0, 60),
  };
}

function portoes(m, espera) {
  const pura = m.miolo_old_chars === 0;
  const esperada = espera === 'insercao';
  const muda = m.delta_chars_da_linha !== 0 || m.miolo_old_chars !== 0;
  return [
    { nome: 'E1_o_numero_de_linhas_bate_dos_dois_lados', ok: m.linhas_partida === m.linhas_chegada, obtido: [m.linhas_partida, m.linhas_chegada] },
    { nome: 'E2_a_unica_linha_que_diverge_e_a_linha_alvo', ok: m.linha_alvo_existe_dos_dois_lados && m.outras_linhas_identicas, obtido: { existe: m.linha_alvo_existe_dos_dois_lados, divergentes: m.outras_linhas_divergentes } },
    { nome: 'E3_a_classe_medida_e_a_classe_declarada', ok: pura === esperada, obtido: { miolo_old_chars: m.miolo_old_chars, medida: pura ? 'insercao' : 'substituicao', declarada: espera } },
    { nome: 'E4_a_linha_alvo_muda_de_verdade', ok: muda, obtido: { delta_chars: m.delta_chars_da_linha, miolo_new_chars: m.miolo_new_chars } },
  ];
}

const NOME_DOS_EIXOS = ['E1_o_numero_de_linhas_bate_dos_dois_lados', 'E2_a_unica_linha_que_diverge_e_a_linha_alvo',
  'E3_a_classe_medida_e_a_classe_declarada', 'E4_a_linha_alvo_muda_de_verdade'];

// Sete casos, todos a partir do MESMO texto, cada um a esperar o conjunto EXACTO de eixos vermelhos.
// Sem o conjunto nomeado, um fixture que falhasse por outro eixo passaria por bom.
const ESCOLA = String.fromCharCode(0xD83C, 0xDFEB);
const BASE = ['linha um', 'alpha bravo charlie', 'linha tres'].join('\n');
function fixtures() {
  const caso = (nome, partida, chegada, linha, espera, esperados) => {
    const m = mede(partida, chegada, linha);
    const ps = portoes(m, espera);
    const ruins = ps.filter((p) => !p.ok).map((p) => p.nome).sort();
    const wanted = esperados.slice().sort();
    return {
      nome, espera, esperados: wanted, obtidos: ruins, bate: JSON.stringify(ruins) === JSON.stringify(wanted),
      portoes_verdes: ps.length - ruins.length, portoes_total: ps.length,
      miolo_old_chars: m.miolo_old_chars, miolo_new_chars: m.miolo_new_chars, delta_bytes_do_texto: m.delta_bytes_do_texto,
      coluna: m.coluna_de_divergencia,
    };
  };
  const dito = BASE;
  const saida = [
    caso('A_insercao_pura_dentro_da_linha', dito, ['linha um', 'alpha [novo] bravo charlie', 'linha tres'].join('\n'), 2, 'insercao', []),
    caso('B_substituicao_dentro_da_linha', dito, ['linha um', 'alpha BRAVO charlie', 'linha tres'].join('\n'), 2, 'substituicao', []),
    caso('C_outra_linha_tocada', dito, ['linha UM', 'alpha [novo] bravo charlie', 'linha tres'].join('\n'), 2, 'insercao', ['E2_a_unica_linha_que_diverge_e_a_linha_alvo']),
    caso('D_substituicao_declarada_insercao', dito, ['linha um', 'alpha BRAVO charlie', 'linha tres'].join('\n'), 2, 'insercao', ['E3_a_classe_medida_e_a_classe_declarada']),
    caso('E_no_op', dito, dito, 2, 'insercao', ['E4_a_linha_alvo_muda_de_verdade']),
    caso('F_linha_a_mais', dito, ['linha um', 'alpha [novo] bravo charlie', 'linha tres', 'linha quatro'].join('\n'), 2, 'insercao', ['E1_o_numero_de_linhas_bate_dos_dois_lados', 'E2_a_unica_linha_que_diverge_e_a_linha_alvo']),
    caso('G_insercao_antes_dum_par_suplente', ['linha um', 'alpha ' + ESCOLA + ' bravo', 'linha tres'].join('\n'), ['linha um', 'alpha [novo] ' + ESCOLA + ' bravo', 'linha tres'].join('\n'), 2, 'insercao', []),
  ];
  if (saida.some((s) => s.esperados.length > NOME_DOS_EIXOS.length)) throw new Error('ABORTA: um fixture espera mais vermelhos do que eixos existem');
  const semPositivo = NOME_DOS_EIXOS.filter((e) => !saida.some((s) => s.obtidos.includes(e)));
  if (semPositivo.length) throw new Error('ABORTA: um eixo nunca fica vermelho em nenhum fixture, logo nao mede nada: ' + JSON.stringify(semPositivo));
  const maus = saida.filter((s) => !s.bate);
  if (maus.length) throw new Error('ABORTA: o fixture falhou ' + JSON.stringify(maus.map((s) => s.nome + ' obtidos=' + JSON.stringify(s.obtidos) + ' esperados=' + JSON.stringify(s.esperados))));
  console.log('P242_FIXTURES_OK casos=' + saida.length + ' eixos=' + NOME_DOS_EIXOS.length + ' cada_eixo_tem_positivo=true');
  for (const s of saida) console.log('  ' + s.nome + ' espera=' + s.espera + ' portoes=' + s.portoes_verdes + '/' + s.portoes_total + ' vermelhos=' + JSON.stringify(s.obtidos) + ' coluna=' + s.coluna + ' miolo_old=' + s.miolo_old_chars + ' miolo_new=' + s.miolo_new_chars);
  return saida;
}

const argv = process.argv.slice(2);
const opcao = (nome) => {
  const i = argv.indexOf(nome);
  if (i === -1) throw new Error('ABORTA: falta ' + nome + '. uso: p242 (--fixtures | --alvo <caminho> --linha <n> --de <ref> --ate <ref>) --espera <insercao|substituicao> --captura <fora-do-repo>');
  if (i + 1 >= argv.length) throw new Error('ABORTA: ' + nome + ' sem valor');
  return argv[i + 1];
};
const emissor = readFileSync(CAMINHO_DESTE_FICHEIRO, 'utf8');
const SAI = opcao('--captura');
const capturaFora = resolve(SAI).replace(/\\/g, '/');
if (capturaFora.startsWith(RAIZ + '/')) throw new Error('ABORTA: a captura tem de ficar fora do repo, senao o portao do indice varre-se a si mesmo');
if (existsSync(capturaFora)) throw new Error('ABORTA: a captura ' + capturaFora + ' ja existe, nao sobrescrevo uma prova');

if (argv.includes('--fixtures')) {
  const casos = fixtures();
  writeFileSync(capturaFora, JSON.stringify({
    programa: 'scripts/p242-prova-de-insercao-dentro-duma-linha.mjs',
    em: new Date().toISOString(),
    modo: 'fixtures',
    emissor_bytes: bytes(emissor),
    emissor_md5: md5(emissor),
    eixos: NOME_DOS_EIXOS,
    casos,
    veredicto: 'P242_FIXTURES_OK',
  }, null, 1) + '\n', 'utf8');
  console.log('  emissor=' + bytes(emissor) + 'B/' + md5(emissor).slice(0, 8) + ' captura=' + capturaFora);
  process.exit(0);
}

const ALVO = opcao('--alvo');
const LINHA = Number(opcao('--linha'));
const DE = opcao('--de');
const ATE = opcao('--ate');
const ESPERA = opcao('--espera');
if (!ESPERAS.includes(ESPERA)) throw new Error('ABORTA: --espera tem de ser um de ' + JSON.stringify(ESPERAS) + ', nao um valor lembrado');
if (!Number.isInteger(LINHA) || LINHA < 1) throw new Error('ABORTA: --linha tem de ser inteiro >= 1, obtido=' + LINHA);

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
const m = mede(partida, chegada, LINHA);
const ps = portoes(m, ESPERA);
const ruins = ps.filter((p) => !p.ok).map((p) => p.nome);
const fix = fixtures();
const registro = {
  programa: 'scripts/p242-prova-de-insercao-dentro-duma-linha.mjs',
  em: new Date().toISOString(),
  modo: 'alvo',
  alvo: ALVO,
  linha: LINHA,
  de: DE,
  ate: ATE,
  espera: ESPERA,
  partida_bytes: bytes(partida),
  partida_md5: md5(partida),
  chegada_bytes: bytes(chegada),
  chegada_md5: md5(chegada),
  emissor_bytes: bytes(emissor),
  emissor_md5: md5(emissor),
  medida: m,
  portoes: ps,
  portoes_verdes: ps.length - ruins.length,
  portoes_total: ps.length,
  vermelhos: ruins,
  fixtures: fix.map((s) => ({ nome: s.nome, bate: s.bate, vermelhos: s.obtidos })),
  o_que_prova: 'que a unica linha que diverge e a linha alvo, que a classe declarada bate com a medida do miolo e que a linha mudou de facto; a coluna de divergencia e o miolo de cada lado ficam medidos no registo',
  o_que_NAO_prova: 'que a insercao esta semanticamente certa, nem que o resto do repo esta limpo; a preservacao do conteudo dum bloco pertence ao p240 e o estado do indice ao portao do indice',
  veredicto: ruins.length === 0 ? 'P242_VERDE' : 'P242_VERMELHO',
};
writeFileSync(capturaFora, JSON.stringify(registro, null, 1) + '\n', 'utf8');
console.log(MARCA + ' alvo=' + ALVO + ' linha=' + LINHA + ' de=' + DE + ' ate=' + ATE + ' espera=' + ESPERA);
console.log('  coluna_de_divergencia=' + m.coluna_de_divergencia + ' sufixo_comum_chars=' + m.sufixo_comum_chars + ' miolo_old_chars=' + m.miolo_old_chars + ' miolo_new_chars=' + m.miolo_new_chars);
console.log('  miolo_new_bytes=' + m.miolo_new_bytes + ' miolo_old_bytes=' + m.miolo_old_bytes + ' delta_linha=' + m.delta_bytes_da_linha + ' delta_texto=' + m.delta_bytes_do_texto + ' linhas=' + m.linhas_partida + '/' + m.linhas_chegada + ' outras_divergentes=' + JSON.stringify(m.outras_linhas_divergentes));
console.log('  invariantes=' + JSON.stringify(m.invariantes));
console.log('  portoes=' + registro.portoes_verdes + '/' + ps.length + ' vermelhos=' + JSON.stringify(ruins) + ' fixtures_ok=' + fix.every((s) => s.bate));
console.log('  partida=' + registro.partida_bytes + 'B/' + registro.partida_md5.slice(0, 8) + ' chegada=' + registro.chegada_bytes + 'B/' + registro.chegada_md5.slice(0, 8) + ' emissor=' + registro.emissor_bytes + 'B/' + registro.emissor_md5.slice(0, 8));
console.log('  captura=' + capturaFora);
if (ruins.length) {
  console.log('P242_VERMELHO ' + JSON.stringify(ruins));
  process.exit(1);
}
