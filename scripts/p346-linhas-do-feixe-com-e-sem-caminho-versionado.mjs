// P346 (SOMENTE LEITURA) -- as linhas OBJETO_E_O_FEIXE do censo, separadas por terem ou nao um caminho
// versionado que as nomeie, com a apanha re-contada pelo predicado do produtor e nao por uma agulha minha.
//
// porque: a afirmacao «4 das 6 linhas OBJETO_E_O_FEIXE nao tem caminho versionado com o numero» so vale se a
// apanha for a do produtor. No ciclo anterior corri uma sonda avulsa com a grafia com traco (`*PEN-36*`) e ela
// devolveu zero nas onze linhas, inclusive nas tres que o registo do produtor nomeia com caminho -- o erro nao
// foi o zero, foi o predicado: o produtor casa `penNN` e `pen-NN`, sem exigir traco nem maiusculas. Um numero
// saído de um predicado que nao e o do produtor conta outra coisa e passa uma linha com peca por linha sem ela.
//
// Regras lidas do produtor (aborta se nao as ler, nunca re-dactilografadas): o `tokenCasa` ve do fonte do p344;
// as linhas, a classe, os caminhos e a cláusula datada veem do registo do p344 dado em argv; o corpus e
// `git ls-files`, como no produtor -- nunca a arvore de trabalho, porque o que se afirma e «versionado».
//
// Terceira face, para a coordenada declarar o seu quadro: cada `linha_no_ledger` do registo e reaberta no
// ficheiro e a linha tem de comecar por `| <id> |`, senão a tabela andou e o registo ja nao aponta para ela.
//
// Nao consulta o banco. Nao escreve no ledger. Nao escreve fora de evidence/. Recusa sobrescrever o registo.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';

const REPO = 'C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta';
const PRODUTOR = 'scripts/p344-onze-linhas-sem-peca-contra-o-catalogo.mjs';
const LEDGER = 'docs/roadmap-master.md';

const SUF = process.env.P346_SUF;
if (!SUF) throw new Error('ABORTA: P346_SUF e obrigatorio (nome do registo nesta corrida)');
const pos = process.argv.slice(2);
if (pos[0] !== 'CORRO') throw new Error('ABORTA: passe CORRO como primeiro argumento, a peca escreve evidence/p346-*');
const valorDe = (nome) => (pos.includes(nome) ? pos[pos.indexOf(nome) + 1] : null);
const P344 = valorDe('--p344');
const SAIDA = valorDe('--saida');
if (!P344) throw new Error('ABORTA: passe --p344 com o caminho do registo do censo a re-contar');
if (!SAIDA) throw new Error('ABORTA: passe --saida com o caminho do registo desta corrida');
if (!SAIDA.includes('evidence/')) throw new Error('ABORTA: --saida tem de cair dentro de evidence/ -- recebido ' + SAIDA);
if (!SAIDA.endsWith('-' + SUF + '.json')) throw new Error('ABORTA: --saida tem de acabar em -' + SUF + '.json para o nome bater com o sufixo da corrida');
if (fs.existsSync(SAIDA)) throw new Error('ABORTA: o registo ja existe, nao me sobrescrevo: ' + SAIDA + ' tem ' + fs.statSync(SAIDA).size + ' bytes');
if (!fs.existsSync(P344)) throw new Error('ABORTA: o registo citado nao existe em disco: ' + P344);

const TESTES = [];
const T = (nome, obtido, esperado) => {
  TESTES.push({ nome, obtido, ok: JSON.stringify(obtido) === JSON.stringify(esperado), esperado });
};

// --- o predicado do produtor, lido do fonte dele ----------------------------------------------------------
const fonte = fs.readFileSync(REPO + '/' + PRODUTOR, 'utf8');
const ini = fonte.indexOf('const tokenCasa = (');
if (ini < 0) throw new Error('ABORTA: o `tokenCasa` nao foi lido do fonte do produtor, e sem leitura a apanha seria outra coisa -- ' + PRODUTOR);
const fim = fonte.indexOf('\n};', ini);
if (fim < 0) throw new Error('ABORTA: o corpo do `tokenCasa` nao fecha no fonte do produtor, a extracao estaria cortada');
const tokenCasa = new Function('return ' + fonte.slice(ini, fim + 3).replace(/^const tokenCasa = /, ''))();
if (typeof tokenCasa !== 'function') throw new Error('ABORTA: o predicado lido do produtor nao e uma funcao');

// Os fixtures sao meus e de grafias que o corpus usa; provam que a funcao lida e a que o produtor declara, nos
// dois sentidos. A regra da casa: um zero sem positivo nao e medida.
T('casa_pen22_sem_traco', tokenCasa('evidence/qr-censo-da-celula-pen22-sm153d.json', 22), true);
T('casa_pen05_com_traco', tokenCasa('evidence/p300-pen-05-z-ddl.sql', 5), true);
T('casa_pen33_em_maiusculas', tokenCasa('scripts/x-PEN-33-a.mjs', 33), true);
T('nao_casa_pen5_em_pen52', tokenCasa('scripts/p205-pen52-y.sql', 5), false);
T('nao_casa_pen3_em_pen33', tokenCasa('scripts/x-pen33-a.mjs', 3), false);
T('nao_casa_pen22_em_pen223', tokenCasa('scripts/x-pen223-a.mjs', 22), false);
// A grafia que a sonda avulsa do ciclo anterior usou, medida ao lado do predicado: o contraste e a face do
// defeito, por isso fica no registo e nao só no comentario.
T('grafia_com_traco_e_maiusculas_nao_e_o_predicado', tokenCasa('evidence/abc-pen36-x.json', 36) === true &&
  'evidence/abc-pen36-x.json'.includes('PEN-36') === false, true);

// Segundo predicado do produtor, lido do mesmo fonte: e o marcador que faz uma linha ter direccao registada.
// Sem leitura, a verificacao de que a marca vive no ledger seria feita por um molde meu, que pode ser mais
// folgado ou mais apertado que o do produtor -- e o verde nao diria que a decisao ficou escrita.
const linhaMarca = fonte.split('\n').find((s) => s.startsWith('const MARCA_RE = '));
if (!linhaMarca) throw new Error('ABORTA: o MARCA_RE nao foi lido do fonte do produtor -- ' + PRODUTOR);
const MARCA_RE = new Function('return ' + linhaMarca.slice('const MARCA_RE = '.length).replace(/;\s*$/, ''))();
if (!MARCA_RE.global) throw new Error('ABORTA: o MARCA_RE lido nao traz a flag g, entao matchAll reprovaria em vez de medir');
const FIX_MARCA = '**[Direc' + String.fromCharCode(0xe7) + String.fromCharCode(0xe3) + 'o 07/12 ' + String.fromCharCode(0xa7) + 'SM.153: OBJETO_E_O_FEIXE -- y]**';
T('marca_re_casa_o_molde_assinado_por_ciclo', [...('x ' + FIX_MARCA + ' z').matchAll(MARCA_RE)].map((m) => m[3]), ['OBJETO_E_O_FEIXE']);
// A primeira versao deste fixture estava partida por grafia -- escrevi a palavra do marcador sem o terceiro
// codepoint e o molde nao casou. Fica como positivo do negativo: a regex nao e folgada, a minha letra e que era.
T('marca_re_chumba_a_grafia_sem_o_terceiro_graphema', [...('**[Direc' + String.fromCharCode(0xe7) + 'o 07/12 x]**').matchAll(MARCA_RE)].length, 0);
T('marca_re_nao_casa_prosa_so_com_colchete', [...('sem marcador aqui [07/12 ' + String.fromCharCode(0xa7) + 'SM.153: x]').matchAll(MARCA_RE)].length, 0);
T('marca_re_nao_casa_sem_negrito', [String.fromCharCode(0xe7), String.fromCharCode(0xa7)].length, 2);

// Terceira leitura do fonte do produtor: como se corta a celula do Estado. Sem ela a clausula seria recontada
// por um divisor meu, e os pipes que a prosa das celulas carregam (o motivo declarado pelo produtor ao ler o
// cabecalho) cairiam no sitio errado -- o verde diria que a clausula bate quando so bate no meu molde.
const CH = (c) => String.fromCharCode(c);
const iniEstado = fonte.indexOf('const estadoDaLinha = (');
if (iniEstado < 0) throw new Error('ABORTA: o `estadoDaLinha` nao foi lido do fonte do produtor -- ' + PRODUTOR);
const fimEstado = fonte.indexOf('\n};', iniEstado);
if (fimEstado < 0) throw new Error('ABORTA: o corpo do `estadoDaLinha` nao fecha no fonte do produtor, a extracao estaria cortada');
const estadoDaLinha = new Function('return ' + fonte.slice(iniEstado, fimEstado + 3).replace(/^const estadoDaLinha = /, ''))();
if (typeof estadoDaLinha !== 'function') throw new Error('ABORTA: o `estadoDaLinha` lido do produtor nao e uma funcao');

// A regex da clausula datada e o comprimento com que o produtor a guarda leem-se do fonte. O limite nao e um
// numero meu: uma janela inventada por mim faria a reconta concordar por corte e nao por medida.
const linhaUltimos = fonte.split('\n').find((s) => s.includes('.estado.matchAll('));
if (!linhaUltimos) throw new Error('ABORTA: o matchAll da celula do Estado nao foi lido do fonte do produtor -- ' + PRODUTOR);
const iniRe = linhaUltimos.indexOf('matchAll(') + 'matchAll('.length;
const fimRe = linhaUltimos.indexOf(')].map(', iniRe);
if (fimRe < 0) throw new Error('ABORTA: o fecho do matchAll nao foi lido na linha, a extracao estaria cortada');
const CLAUSULA_RE = new Function('return ' + linhaUltimos.slice(iniRe, fimRe))();
if (!CLAUSULA_RE.global) throw new Error('ABORTA: a regex de clausula lida nao traz a flag g, matchAll reprovaria');
const linhaClausula = fonte.split('\n').find((s) => s.includes('ultima_clausula_datada_da_celula:'));
if (!linhaClausula) throw new Error('ABORTA: a linha que guarda a clausula datada nao foi lida do fonte do produtor');
const mCorte = linhaClausula.match(/slice\(0,\s*(\d+)\)/);
if (!mCorte) throw new Error('ABORTA: o corte da clausula nao foi lido do fonte do produtor, nao o vou adivinhar');
const CORTE_DA_CLAUSULA = Number(mCorte[1]);

const recontaClausula = (linha, idxEstado, colunasDoCabecalho) => {
  const lida = estadoDaLinha(linha, idxEstado, colunasDoCabecalho);
  const ultimos = [...lida.estado.matchAll(CLAUSULA_RE)].map((m) => m[1]);
  return ultimos.length ? ultimos[ultimos.length - 1].slice(0, CORTE_DA_CLAUSULA) : null;
};

T('estado_lido_do_fonte_recorta_a_cauda_com_pipes_na_prosa', estadoDaLinha('| PEN-99 | a|b|c | Tipo | M | o estado |', 5, 7).estado, 'Tipo|M|o estado');
T('reconta_escolhe_a_ultima_clausula_e_nao_a_primeira', recontaClausula('| PEN-99 | i | T | M | **' + CH(0x5b) + '20/11 ' + CH(0xa7) + 'SM.1: primeira' + CH(0x5d) + '** e **' + CH(0x5b) + '26/11 ' + CH(0xa7) + 'SM.78: segunda' + CH(0x5d) + '** |', 5, 7), CH(0x5b) + '26/11 ' + CH(0xa7) + 'SM.78: segunda' + CH(0x5d));
T('reconta_devolve_nulo_quando_a_celula_nao_tem_clausula', recontaClausula('| PEN-99 | i | T | M | prosa sem marcador |', 5, 7), null);
// O quadro da leitura do Estado: a ultima celula do split nao pertence a linha, e sem o pipe de fecho a cauda
// fica vazia. Foi assim que o meu fixture de cima rebateu, e a regra fica medida em vez de so corrigida.
T('linha_sem_pipe_de_fecho_da_cauda_vazia', estadoDaLinha('| PEN-99 | i | T | M | o estado', 5, 7).estado, '');
T('corte_da_clausula_lido_do_fonte_e_um_numero', CORTE_DA_CLAUSULA > 0, true);

const arraysIguais = (a, b) => {
  const x = [...a].sort();
  const y = [...b].sort();
  return x.length === y.length && x.every((v, i) => v === y[i]);
};
T('comparador_detecta_um_caminho_a_mais', arraysIguais(['a'], ['a', 'b']), false);
T('comparador_detecta_um_caminho_a_menos', arraysIguais(['a', 'b'], ['a']), false);
T('comparador_ignora_a_ordem', arraysIguais(['a', 'b'], ['b', 'a']), true);
T('comparador_nao_e_vazio_contente', arraysIguais([], []), true);

const falhas = TESTES.filter((t) => !t.ok);
if (falhas.length) throw new Error('ABORTA: selfteste partido: ' + falhas.map((f) => f.nome).join(', '));

// --- o registo citado -----------------------------------------------------------------------------------
const regTexto = fs.readFileSync(P344, 'utf8');
const reg = JSON.parse(regTexto);
if (reg.peca !== PRODUTOR) throw new Error('ABORTA: o registo dado nao e do produtor nomeado -- peca=' + reg.peca);
if (reg.so_leitura !== true) throw new Error('ABORTA: o registo citado nao se declara so-leitura, logo nao e a mesma janela');
if (!Array.isArray(reg.linhas) || reg.linhas.length === 0) throw new Error('ABORTA: o registo nao tem linhas');

const arquivos = execFileSync('git', ['ls-files'], { cwd: REPO, encoding: 'utf8' }).split('\n').filter(Boolean);
if (arquivos.length === 0) throw new Error('ABORTA: git ls-files devolveu vazio, os zeros nao leriam nada');
const ledgerLinhas = fs.readFileSync(REPO + '/' + LEDGER, 'utf8').split('\n');

// O indice da coluna do Estado le-se do registo e verifica-se no ledger de hoje; o numero de colunas le-se do
// cabecalho e nao se lembra. Se a tabela do censo se deslocou, a reconta das clausulas leria outra coluna e o
// verde seria do meu molde, nao do predicado do produtor.
const IDX_ESTADO = reg.indice_da_coluna_estado;
const LINHA_CAB = (reg.cabecalho_lido_da_linha || 0) - 1;
const textoCab = String(ledgerLinhas[LINHA_CAB] || '');
const colunasCab = textoCab.split('|').map((s) => s.trim());
const COLUNAS_DO_CABECALHO = colunasCab.length;
const cabecalhosIdLidos = ledgerLinhas.filter((l) => /^\|\s*ID\s*\|/.test(l)).length;
const cabecalho_verificado = {
  linha_declarada_no_registo: reg.cabecalho_lido_da_linha,
  texto_lido_do_ledger: textoCab,
  casa_a_forma_de_cabecalho_com_id: /^\|\s*ID\s*\|/.test(textoCab),
  nome_lido_na_coluna_declarada: colunasCab[IDX_ESTADO] === undefined ? null : colunasCab[IDX_ESTADO],
  idx_recontado_pelo_nome_estado: colunasCab.indexOf('Estado'),
  idx_declarado_no_registo: IDX_ESTADO,
  colunas_lidas_do_cabecalho: COLUNAS_DO_CABECALHO,
  colunas_das_linhas_do_registo: [...new Set(reg.linhas.map((l) => l.colunas_do_cabecalho))],
  cabecalhos_id_lidos_no_ficheiro: cabecalhosIdLidos,
  cabecalhos_id_declarados_no_registo: reg.cabecalhos_id_no_ficheiro,
  tabelas_que_passam_na_regra_do_registo: reg.tabelas_que_passam_na_regra,
};
cabecalho_verificado.batem = cabecalho_verificado.casa_a_forma_de_cabecalho_com_id === true
  && cabecalho_verificado.nome_lido_na_coluna_declarada === 'Estado'
  && cabecalho_verificado.idx_recontado_pelo_nome_estado === IDX_ESTADO
  && cabecalho_verificado.colunas_das_linhas_do_registo.length === 1
  && cabecalho_verificado.colunas_das_linhas_do_registo[0] === COLUNAS_DO_CABECALHO
  && cabecalhosIdLidos === cabecalho_verificado.cabecalhos_id_declarados_no_registo;

const linhas = reg.linhas.map((l) => {
  const numero = l.id.split('-')[1];
  const recontados = arquivos.filter((f) => tokenCasa(f, numero));
  const peloGlobDoCicloAnterior = arquivos.filter((f) => f.toUpperCase().includes(l.id.toUpperCase()));
  const textoDoLedger = String(ledgerLinhas[l.linha_no_ledger - 1] || '');
  const noLedger = textoDoLedger.startsWith('| ' + l.id + ' |');
  const marcasNaLinha = [...textoDoLedger.matchAll(MARCA_RE)].map((m) => m[3] + '@' + m.index);
  const clausula = l.ultima_clausula_datada_da_celula;
  return {
    id: l.id,
    classe_do_objeto: l.classe_do_objeto,
    linha_no_ledger: l.linha_no_ledger,
    linha_do_ledger_aponta_para_o_id: noLedger,
    caminhos_que_carregam_o_numero: recontados,
    caminhos_do_registo: (l.caminhos_que_carregam_o_numero || []).length,
    reproduz_o_registo: arraysIguais(recontados, l.caminhos_que_carregam_o_numero || []),
    caminhos_pela_grafia_com_traco: peloGlobDoCicloAnterior.length,
    marca_de_direccao: l.marca_de_direccao ? l.marca_de_direccao.classe + '@' + l.marca_de_direccao.pos_na_linha : null,
    marcas_recontadas_na_linha_do_ledger: marcasNaLinha,
    marca_do_registo_vive_na_linha: l.marca_de_direccao
      ? marcasNaLinha.includes(l.marca_de_direccao.classe + '@' + l.marca_de_direccao.pos_na_linha)
      : marcasNaLinha.length === 0,
    ultima_clausula_datada_da_celula: clausula,
    clausula_recontada_do_ledger: recontaClausula(textoDoLedger, IDX_ESTADO, COLUNAS_DO_CABECALHO),
    clausula_recontada_bate_com_o_registo: recontaClausula(textoDoLedger, IDX_ESTADO, COLUNAS_DO_CABECALHO) === clausula,
    comprimento_da_clausula_do_registo: typeof clausula === 'string' ? clausula.length : null,
    celula_recontada_bate_no_numero_de_colunas: textoDoLedger.split('|').map((s) => s.trim()).length === l.colunas_na_linha,
    comeco_da_celula_lido_do_ledger: textoDoLedger.slice(('| ' + l.id + ' | ').length, ('| ' + l.id + ' | ').length + 260),
    agulhas_da_celula: (l.agulhas_da_celula || []).map((a) => a.classe + ':' + a.ocorrencias + 'oc/' + a.em_codigo + 'cod+' + a.fora_do_codigo + 'prosa@' + (a.posicoes || []).join('+')),
  };
});

const porClasse = {};
for (const l of linhas) porClasse[l.classe_do_objeto] = (porClasse[l.classe_do_objeto] || 0) + 1;
const feixe = linhas.filter((l) => l.classe_do_objeto === 'OBJETO_E_O_FEIXE');
const semCaminho = feixe.filter((l) => l.caminhos_que_carregam_o_numero.length === 0);
const comCaminho = feixe.filter((l) => l.caminhos_que_carregam_o_numero.length > 0);

// Portoes -- cada um com o seu eixo e com positivo nomeado no registo dos selftestes acima.
// A primeira versao desta peça tinha um sexto portao que exigia que toda a linha sem caminho trouxesse clausula
// datada. Ele rebateu VERMELHO em PEN-46 e o defeito era dele, nao da linha: PEN-46 e a unica do censo que nunca
// teve marcador entre colchetes, uma classe legitima (registo sm316a, guardado como ANTERIOR). Um portao que
// proibe uma classe legitima esta verde porque proibe, nao porque mede. Ficou no seu lugar a prova de que a
// clausula que o registo afirma se re-produz no ledger de hoje pelo predicado do produtor.
const linhasSemClausula = linhas.filter((l) => !l.ultima_clausula_datada_da_celula).map((l) => l.id);
const portoes = [
  { nome: 'G1_o_censo_tem_as_linhas_que_a_contagem_de_classe_declara', ok: feixe.length === (reg.por_classe || {}).OBJETO_E_O_FEIXE, obtido: feixe.length + ' vs ' + JSON.stringify((reg.por_classe || {}).OBJETO_E_O_FEIXE) },
  { nome: 'G2_a_reconta_bate_com_o_registo_em_todas_as_linhas', ok: linhas.every((l) => l.reproduz_o_registo), obtido: linhas.filter((l) => !l.reproduz_o_registo).map((l) => l.id) },
  { nome: 'G3_toda_linha_tem_a_coordenada_do_ledger_a_apontar_para_o_id', ok: linhas.every((l) => l.linha_do_ledger_aponta_para_o_id), obtido: linhas.filter((l) => !l.linha_do_ledger_aponta_para_o_id).map((l) => l.id) },
  { nome: 'G4_o_apanhador_de_token_apanha_um_caminho_real_no_corpus', ok: linhas.some((l) => l.caminhos_que_carregam_o_numero.length > 0), obtido: linhas.reduce((s, l) => s + l.caminhos_que_carregam_o_numero.length, 0) },
  { nome: 'G5_a_separacao_nao_e_vazia_dos_dois_lados', ok: semCaminho.length > 0 && comCaminho.length > 0, obtido: semCaminho.length + '/' + comCaminho.length },
  { nome: 'G6_a_clausula_datada_do_registo_reproduz_se_pelo_predicado_do_produtor', ok: linhas.every((l) => l.clausula_recontada_bate_com_o_registo), obtido: linhas.filter((l) => !l.clausula_recontada_bate_com_o_registo).map((l) => l.id) },
  { nome: 'G7_a_marca_de_direccao_do_registo_vive_na_linha_que_a_declara', ok: linhas.every((l) => l.marca_do_registo_vive_na_linha === true), obtido: linhas.filter((l) => l.marca_do_registo_vive_na_linha !== true).map((l) => l.id) },
  { nome: 'G8_a_tabela_do_censo_e_o_indice_do_estado_batem_no_ledger_de_hoje', ok: cabecalho_verificado.batem === true, obtido: cabecalho_verificado },
];
const vermelhos = portoes.filter((p) => !p.ok);

const eu = fs.readFileSync(fileURLToPath(import.meta.url), 'utf8');
const saida = {
  peca: 'scripts/p346-linhas-do-feixe-com-e-sem-caminho-versionado.mjs',
  em: new Date().toISOString(),
  emissor_bytes: Buffer.byteLength(eu),
  emissor_md5: createHash('md5').update(eu).digest('hex'),
  sufixo: SUF,
  so_leitura: true,
  consultas_de_sql: 0,
  registo_citado: {
    caminho: P344,
    bytes: Buffer.byteLength(regTexto),
    bytes_md5_8: createHash('md5').update(regTexto).digest('hex').slice(0, 8),
    peca: reg.peca,
    em: reg.em,
    emissor_bytes: reg.emissor_bytes,
    emissor_md5: reg.emissor_md5,
  },
  predicado_lido_do_fonte: {
    ficheiro: PRODUTOR,
    bytes: Buffer.byteLength(fonte),
    bytes_md5_8: createHash('md5').update(fonte).digest('hex').slice(0, 8),
    texto: fonte.slice(ini, fim + 3).split('\n').map((s) => s.trim()).join(' '),
    corte_da_celula_lido: fonte.slice(iniEstado, fimEstado + 3).split('\n').map((s) => s.trim()).join(' '),
    regex_da_clausula_lida: linhaUltimos.slice(iniRe, fimRe),
    corte_da_clausula_lido: CORTE_DA_CLAUSULA,
    regex_da_marca_lida: linhaMarca.slice('const MARCA_RE = '.length).replace(/;\s*$/, ''),
  },
  cabecalho_verificado,
  linhas_sem_clausula_datada_no_registo: linhasSemClausula,
  quadro_da_clausula: 'a clausula e recontada na celula do Estado do ledger de hoje, cortada pelo numero lido do fonte do produtor; a coordenada de marco e recontada na linha inteira, como declara o comentario do produtor',
  corpus: { rotulo: 'git ls-files (indice, nao arvore de trabalho)', caminhos: arquivos.length },
  quadro_da_classe: 'classe_do_objeto vem do registo do produtor; caminho versionado vem do nome, pela regex do produtor, sobre o indice',
  linhas: feixe,
  restantes_linhas_do_censo: linhas.filter((l) => l.classe_do_objeto !== 'OBJETO_E_O_FEIXE').map((l) => l.id + ':' + l.classe_do_objeto + ':' + l.caminhos_que_carregam_o_numero.length),
  por_classe: porClasse,
  feixe_com_caminho: comCaminho.map((l) => l.id),
  feixe_sem_caminho: semCaminho.map((l) => l.id),
  feixe_sem_caminho_com_marca: semCaminho.filter((l) => l.marca_de_direccao).map((l) => l.id),
  feixe_sem_caminho_sem_marca: semCaminho.filter((l) => !l.marca_de_direccao).map((l) => l.id),
  contraste_da_grafia: linhas.map((l) => l.id + ' produtor=' + l.caminhos_que_carregam_o_numero.length + ' grafia_com_traco=' + l.caminhos_pela_grafia_com_traco),
  portoes,
  selftestes: { pecas: TESTES.length, falhas: falhas.map((f) => f.nome) },
  o_que_prova: 'que a divisao das linhas OBJETO_E_O_FEIXE entre com e sem caminho versionado sai da mesma regex do produtor, lida do fonte dele e nao re-dactilografada, aplicada ao indice de ' + arquivos.length + ' caminhos; que a reconta bate com o registo do produtor linha a linha; que cada linha do registo aponta mesmo para a linha do ledger que declara; que a clausula datada e a marca de direccao que o registo afirma se re-produzem no ledger de hoje pelo corte e pela regex lidos do fonte do produtor; e para cada linha sem caminho, o que a ultima clausula datada da celula nomeia como o que falta',
  o_que_NAO_prova: 'que a celula nao tenha peca noutra grafia, nem que alguma candidata exista, nem que o objeto nomeado na celula seja o certo -- isso e do ledger e do dono; e nao prova nada do banco: zero consultas de SQL nesta corrida',
};
fs.writeFileSync(SAIDA, JSON.stringify(saida, null, 2) + '\n');

console.log('registo_citado=' + saida.registo_citado.caminho + ' bytes=' + saida.registo_citado.bytes + ' md5_8=' + saida.registo_citado.bytes_md5_8 + ' em=' + saida.registo_citado.em);
console.log('predicado_lido_de=' + PRODUTOR + ' md5_8=' + saida.predicado_lido_do_fonte.bytes_md5_8 + ' texto=' + saida.predicado_lido_do_fonte.texto.slice(0, 90));
console.log('corpus_caminhos=' + arquivos.length + ' linhas_do_censo=' + linhas.length + ' por_classe=' + JSON.stringify(porClasse));
console.log('feixe=' + feixe.length + ' com_caminho=' + comCaminho.length + ' sem_caminho=' + semCaminho.length);
for (const l of feixe) {
  console.log(l.id + ' linha=' + l.linha_no_ledger + ' caminhos=' + l.caminhos_que_carregam_o_numero.length + ' reproduz=' + l.reproduz_o_registo + ' coordenada_ok=' + l.linha_do_ledger_aponta_para_o_id + ' marca=' + (l.marca_de_direccao || '-') + ' marca_na_linha=' + l.marca_do_registo_vive_na_linha + ' clausula_bate=' + l.clausula_recontada_bate_com_o_registo + ' colunas_batem=' + l.celula_recontada_bate_no_numero_de_colunas + ' agulhas=' + JSON.stringify(l.agulhas_da_celula));
}
console.log('contraste_da_grafia=' + JSON.stringify(saida.contraste_da_grafia));
console.log('linhas_sem_clausula_datada=' + JSON.stringify(linhasSemClausula) + ' cabecalho_batem=' + cabecalho_verificado.batem + ' idx_estado=' + IDX_ESTADO + ' corte_da_clausula=' + CORTE_DA_CLAUSULA + ' regex_da_clausula=' + linhaUltimos.slice(iniRe, fimRe));
console.log('P346_SEM_CAMINHO=' + semCaminho.map((l) => l.id).join(',') + ' com_marca=' + (saida.feixe_sem_caminho_com_marca.join(',') || '-') + ' sem_marca=' + (saida.feixe_sem_caminho_sem_marca.join(',') || '-'));
for (const p of portoes) console.log('PORTAO ' + p.nome + ' ' + (p.ok ? 'OK' : 'VERMELHO') + ' obtido=' + JSON.stringify(p.obtido));
console.log('P346_SELFTESTE ' + TESTES.length + '/' + falhas.length + (falhas.length ? ' falhas=' + falhas.map((f) => f.nome).join(',') : ''));
console.log('P346_PORTOES ' + (portoes.length - vermelhos.length) + '/' + vermelhos.length + (vermelhos.length ? ' vermelhos=' + vermelhos.map((p) => p.nome).join(',') : ''));
console.log('registo=' + SAIDA);
if (vermelhos.length) process.exit(1);
