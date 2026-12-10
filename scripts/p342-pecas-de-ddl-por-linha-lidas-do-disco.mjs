// P342 (SOMENTE LEITURA) -- Pecas de DDL por linha do grupo, lidas do disco e nao de uma tabela.
//
// porque: a cifra «7 linhas com peca» sai do p226, cujo unico leitor e a tabela PECAS de UM aplicador (o p73).
// As candidatas escritas nos ciclos seguintes (p312, p331, p336, p338) vivem em outros fontes e em SQL
// versionado que nenhum desses leitores nomeia. Uma porta de escopo contada por um leitor parcial da o
// custo errado ao dono, pelo que a conta passa a vir do feixe: para cada linha do grupo, os caminhos
// versionados no indice (a arvore inteira, medida: 36 dos 117 .sql caem fora de scripts/) que a nomeiam,
// o aplicador que os le, o registo de pre-voo mais recente e o sinal de aplicacao mais recente.
//
// Regras lidas dos produtores (aborta se nao as ler, nunca re-dactilografadas): o predicado do grupo e a
// lista de marcadores veem do fonte do p226; o conjunto de linhas veem do registo do p133 dado em argv.
//
// Nao consulta o banco. Nao escreve fora de evidence/. A peca recusa sobrescrever o proprio registo.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';

const REPO = 'C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta';
const EU = fileURLToPath(import.meta.url);
const FONTES = { p226: 'scripts/p226-diferenca-do-grupo-ddl.mjs' };
const TOKENS_CANDIDATA = ['-ddl-candidata.sql', '-candidata.sql'];
// Segunda grafia de candidata, medida no indice: cinco caminhos acabam em -ddl.sql e dois deles nomeiam
// linhas do grupo. A arvore alargada ja apanhava a reversao da linha PEN-62 (sufixo -reversao.sql) e nao
// a candidata dela, pelo que o cego era o vocabulario e nao o directorio. A familia fica declarada no
// registo a parte, para que a saida diga qual das duas deu a peca.
const TOKENS_CANDIDATA_ALT = ['-ddl.sql'];
const TOKENS_REVERSAO = ['-ddl-reversao.sql', '-reversao.sql', '-restauracao.sql'];
const TOKENS_PREVOO = ['preflight', 'pre-voo', 'prevoo'];
const CLASSES = [
  'CEGA_SEM_NUMERO',
  'COM_PECA_E_PREVOO_FRESCO',
  'COM_PECA_E_PREVOO_VELHO',
  'COM_PECA_SEM_PREVOO',
  'SEM_PECA_COM_SINAL_DE_APLICACAO',
  'SEM_PECA_SEM_SINAL',
];

const pos = process.argv.slice(2);
const valorDe = (nome) => (pos.includes(nome) ? pos[pos.indexOf(nome) + 1] : null);
const SAIDA = valorDe('--saida');
const P226 = valorDe('--p226');
const consumidos = new Set(['--saida', SAIDA, '--p226', P226, '--selfteste'].filter(Boolean));
const REGISTO = pos.filter((a) => !consumidos.has(a) && !a.startsWith('--'))[0] || null;
// As guardas do nome vale para as duas saidas possiveis (selfteste e corpus): um registo nunca se pisa.
if (SAIDA && !SAIDA.includes('evidence/')) throw new Error('ABORTA: --saida tem de cair dentro de evidence/ — recebido ' + SAIDA);
if (SAIDA && SAIDA.endsWith('-')) throw new Error('ABORTA: --saida parece um prefixo cortado — de o nome completo com sufixo');
if (SAIDA && fs.existsSync(SAIDA)) throw new Error('ABORTA: o registo ja existe, nao sobrescrevo — de um sufixo novo: ' + SAIDA);

function lerPredicadoDoProdutor() {
  const fonte = fs.readFileSync(path.join(REPO, FONTES.p226), 'utf8');
  const alvo = fonte.match(/const ALVO = '([^']+)'/);
  const marc = fonte.match(/const MARCADORES = \[([^\]]+)\]/);
  if (!alvo) throw new Error('ABORTA: o fonte do p226 nao declara a constante ALVO — a regua do grupo nao pode ser lida');
  if (!marc) throw new Error('ABORTA: o fonte do p226 nao declara a constante MARCADORES — a regua do sinal nao pode ser lida');
  const marcadores = marc[1].split(',').map((s) => s.trim().replace(/^'|'$/g, '')).filter(Boolean);
  if (!marcadores.length) throw new Error('ABORTA: MARCADORES lido vazio — o leitor estaria cego por construcao');
  const grafia = fonte.match(/const GRAFIA_DO_ID = '([^']+)'/);
  if (!grafia) throw new Error('ABORTA: o fonte do p226 nao declara a constante GRAFIA_DO_ID — a grafia do id no nome de ficheiro nao pode ser lida');
  return { alvo: alvo[1], marcadores, grafia: grafia[1] };
}

function numeroDoId(id) {
  const m = String(id).match(/(\d+)\s*$/);
  return m ? Number(m[1]) : null;
}

// A grafia vive no produtor (p226) e le-se de la: re-dactilografa-la aqui faria deste consumidor a quarta
// instancia da mesma cegueira, com dois leitores a divergir sem que nenhum se queixasse.
let GRAFIA_DO_ID_LIDA = null;

function regexDaLinha(num) {
  if (!GRAFIA_DO_ID_LIDA) throw new Error('ABORTA: regexDaLinha chamada antes de a grafia ter sido lida do fonte do p226 - nenhuma janela se re-dactilografa aqui');
  return new RegExp(GRAFIA_DO_ID_LIDA.replace('<NUM>', String(num)), 'i');
}

function classifica(temCandidata, temPrevoo, temSinal, horaPrevoo, horaCandidata) {
  if (!temCandidata && temSinal) return 'SEM_PECA_COM_SINAL_DE_APLICACAO';
  if (!temCandidata) return 'SEM_PECA_SEM_SINAL';
  if (!temPrevoo) return 'COM_PECA_SEM_PREVOO';
  return horaPrevoo >= horaCandidata ? 'COM_PECA_E_PREVOO_FRESCO' : 'COM_PECA_E_PREVOO_VELHO';
}

// Uma so porta de entrada para as seis classes: o numero inexistente julga-se no mesmo caminho que as
// outras cinco, senao o fixture da classe CEGA afirma uma coisa que a funcao nunca devolve.
function classePorId(id, temCandidata, temPrevoo, temSinal, horaPrevoo, horaCandidata) {
  if (numeroDoId(id) === null) return 'CEGA_SEM_NUMERO';
  return classifica(temCandidata, temPrevoo, temSinal, horaPrevoo, horaCandidata);
}

// As duas grafias de candidata julgam-se por predicado nomeado, para o fixture poder provar a positiva e a
// negativa de cada familia no mesmo caminho que o corpus usa. As duas familias sao disjointas por forma:
// o sufixo canónico tem uma palavra entre os dois tracos, o alternativo nao.
function ehCandidata(p) {
  const l = p.toLowerCase();
  return TOKENS_CANDIDATA.some((t) => l.includes(t));
}
function ehCandidataAlt(p) {
  const l = p.toLowerCase();
  return !ehCandidata(p) && TOKENS_CANDIDATA_ALT.some((t) => l.includes(t));
}
function ehReversao(p) {
  const l = p.toLowerCase();
  return TOKENS_REVERSAO.some((t) => l.includes(t));
}

// Terceira rota, medida neste folego: a celula do ledger nomeia o caminho do .sql dentro da propria linha.
// O leitor antigo era-lhe cego porque so julgava o nome de ficheiro contra o numero da linha, pelo que uma
// peca com nome de programa e nao de linha (ah2-ddl-calendario-candidata.sql) nunca aparecia.
const RX_CAMINHO_SQL = /[A-Za-z0-9_.\/-]+\.sql/g;
const ROTA_DA_PECA = ['nome', 'celula', 'nome_e_celula', 'nenhuma'];
// De onde o pre-voo mais recente foi lido: `numero` e a rota antiga (o nome do registo traz o numero da
// linha), `pagina` e a rota nova (o nome traz a frente da peca, que e a grafia com que os registos desta
// familia foram baptizados) e `nenhuma` e o vermelho honesto. A lista declara-se aqui para o portao r14
// poder julgar uma rota fora dela, o que e o unico modo de a construicao se partir em silencio.
const ROTA_DO_PREVOO = ['numero', 'pagina', 'nenhuma'];

// Separa por forma, nao por lista lembrada: as tres familias de token ja declaram-se acima e sao as mesmas
// que o corpus julga, pelo que o fixture prova a positiva e a negativa no caminho que a corrida percorre.
function pecasCitadasNaCelula(texto) {
  const vistos = new Set(String(texto).matchAll(RX_CAMINHO_SQL).map((m) => m[0]));
  const todas = [...vistos];
  return {
    candidatas: todas.filter((p) => ehCandidata(p) || ehCandidataAlt(p)).sort(),
    reversoes: todas.filter((p) => ehReversao(p)).sort(),
    outras: todas.filter((p) => !ehCandidata(p) && !ehCandidataAlt(p) && !ehReversao(p)).sort(),
  };
}

// A linha do ledger julga-se pela primeira celula: uma celula de corpo que cite o id de outra linha nao e
// essa linha. E a mesma raiz do juiz de gatilho do ciclo anterior, apanhada antes de chegar ao portao.
function casaLinhaDoLedger(linha, re) {
  if (!linha.startsWith('|')) return false;
  return re.test((linha.split('|')[1] || '').trim());
}

function rotaDaPeca(porNome, porCelula) {
  if (porNome && porCelula) return 'nome_e_celula';
  if (porNome) return 'nome';
  if (porCelula) return 'celula';
  return 'nenhuma';
}

// O que o ledger nomeia so conta como peca se o indice o versiona: a separacao e funcao propria para o
// fixture poder provar os dois sentidos, e nao um if solto dentro do corpo do ciclo.
function soNoIndice(caminhos, indice) {
  return { no_indice: caminhos.filter((p) => indice.has(p)), fora: caminhos.filter((p) => !indice.has(p)) };
}

// A chave de pagina e a frente do nome da candidata: `p278-pen56-...` da pagina p278, linha PEN-56. Le-se
// sempre do nome de uma peca ja medida, nunca do id da linha - e por isso uma linha sem candidata fica sem
// chave e sem rota de pagina, o que o fixture negativo canta. A frente sem numero de programa (o nome de
// balde `ah2-...`) nao inventa chave nenhuma.
const RX_CHAVE_DA_PAGINA = /^(p\d+(?:-pen\d+)?)-/i;

function chavesDaPagina(caminhos) {
  const chaves = new Set();
  for (const p of caminhos) {
    const m = RX_CHAVE_DA_PAGINA.exec(path.basename(p));
    if (m) chaves.add(m[1].toLowerCase());
  }
  return [...chaves].sort();
}

// Casa por prefixo seguido de traco, nao por includes: `p27` tem de ser falso contra `p278-...`, senao a
// rota nova passava a emprestar o pre-voo de outra pagina. O token continua obrigatorio - a chave diz de que
// pagina o registo e, o que o torna pre-voo e a palavra do proprio nome.
function casaChaveDaPagina(nome, chaves, tokens) {
  const n = String(nome).toLowerCase();
  if (!chaves.some((c) => n.startsWith(c + '-'))) return false;
  return tokens.some((t) => n.includes(t));
}

// Um histograma de rotas so pode conter uma chave fora da lista declarada se uma edicao minha escrever essa
// chave, e por isso o portao de forma nao tem vermelho vinda do disco. Vive como funcao para que o ramo
// vermelho tenha positivo demonstravel em fixture: aplicada a um mapa com uma chave inventada, devolve-a.
function chavesForaDaDeclaracao(contagem, declaradas) {
  return Object.keys(contagem).filter((k) => !declaradas.includes(k));
}

if (pos.includes('--selfteste')) {
  const T0 = Date.parse('2026-12-01T00:00:00Z');
  const casos = [
    { nome: 'id_sem_numero', esperado: 'CEGA_SEM_NUMERO', dado: classePorId('PEN-XY', true, true, true, T0, T0) },
    { nome: 'fresco', esperado: 'COM_PECA_E_PREVOO_FRESCO', dado: classePorId('PEN-90', true, true, false, T0 + 2000, T0 + 1000) },
    { nome: 'velho', esperado: 'COM_PECA_E_PREVOO_VELHO', dado: classePorId('PEN-91', true, true, false, T0 + 1000, T0 + 2000) },
    { nome: 'sem_prevoo', esperado: 'COM_PECA_SEM_PREVOO', dado: classePorId('PEN-92', true, false, false, null, T0) },
    { nome: 'sem_peca_com_sinal', esperado: 'SEM_PECA_COM_SINAL_DE_APLICACAO', dado: classePorId('PEN-93', false, false, true, null, 0) },
    { nome: 'sem_peca_sem_sinal', esperado: 'SEM_PECA_SEM_SINAL', dado: classePorId('PEN-94', false, false, false, null, 0) },
  ];
  const grafias = [
    { nome: 'candidata_canonica', deve: true, obtido: ehCandidata('scripts/p338-pen22-oraculo-ddl-candidata.sql') },
    { nome: 'candidata_alternativa', deve: true, obtido: ehCandidataAlt('sql/pen-62-monitor-registro-qr-ddl.sql') },
    { nome: 'alternativa_nao_reclama_a_canonica', deve: false, obtido: ehCandidataAlt('scripts/p338-pen22-oraculo-ddl-candidata.sql') },
    { nome: 'reversao_nao_e_candidata', deve: false, obtido: ehCandidata('sql/pen-62-monitor-registro-qr-reversao.sql') },
    { nome: 'reversao_e_reversao', deve: true, obtido: ehReversao('sql/pen-62-monitor-registro-qr-reversao.sql') },
  ];
  // A rota da celula julga-se nos dois sentidos e pela mesma porta que o corpus percorre. A grafia le-se do
  // produtor tambem aqui: um fixture que a re-dactilografasse provaria uma janela inventada por mim.
  GRAFIA_DO_ID_LIDA = lerPredicadoDoProdutor().grafia;
  const INDICE_SELF = new Set(['scripts/ah2-ddl-calendario-candidata.sql', 'scripts/p338-pen22-oraculo-ddl-reversao.sql']);
  const celulaCheia = pecasCitadasNaCelula('| PEN-29 | ver `scripts/ah2-ddl-calendario-candidata.sql` e `scripts/nao-versionada-candidata.sql` e `scripts/p338-pen22-oraculo-ddl-reversao.sql` e docs/nota.md |');
  const celulaSoReversao = pecasCitadasNaCelula('| PEN-23 | a reversao e `scripts/p227-pen23-reversao.sql` |');
  const celulaVazia = pecasCitadasNaCelula('| PEN-02 | nada nomeado aqui |');
  const resol = soNoIndice(celulaCheia.candidatas, INDICE_SELF);
  const celulas = [
    { nome: 'extrai_os_sql_da_celula', deve: 3, obtido: celulaCheia.candidatas.length + celulaCheia.reversoes.length },
    { nome: 'caminho_fora_do_indice_nao_vira_peca', deve: ['scripts/ah2-ddl-calendario-candidata.sql'], obtido: resol.no_indice },
    { nome: 'caminho_fora_do_indice_fica_publicado', deve: ['scripts/nao-versionada-candidata.sql'], obtido: resol.fora },
    { nome: 'reversao_da_celula_nao_e_candidata', deve: [], obtido: celulaSoReversao.candidatas },
    { nome: 'celula_sem_caminho_nao_inventa_peca', deve: 0, obtido: celulaVazia.candidatas.length + celulaVazia.reversoes.length + celulaVazia.outras.length },
    { nome: 'linha_reconhece_se_pela_primeira_celula', deve: false, obtido: casaLinhaDoLedger('| PEN-29 | o corpo cita PEN-8 de passagem |', regexDaLinha(8)) },
    { nome: 'linha_reconhece_se_por_id_proprio', deve: true, obtido: casaLinhaDoLedger('| PEN-8 | corpo |', regexDaLinha(8)) },
    { nome: 'linha_fora_de_tabela_nao_casa', deve: false, obtido: casaLinhaDoLedger('PEN-8 solto sem tracos de tabela', regexDaLinha(8)) },
    { nome: 'rota_so_nome', deve: 'nome', obtido: rotaDaPeca(true, false) },
    { nome: 'rota_so_celula', deve: 'celula', obtido: rotaDaPeca(false, true) },
    { nome: 'rota_ambas', deve: 'nome_e_celula', obtido: rotaDaPeca(true, true) },
    { nome: 'rota_nenhuma', deve: 'nenhuma', obtido: rotaDaPeca(false, false) },
  ];
  // A rota do pre-voo pela pagina da peca julga-se nos dois sentidos: a positiva e o resgate do nome de
  // registo que a grafia do numero nao ve (medido no corpus: os tres COM_PECA_SEM_PREVOO tem a frente da
  // peca no nome), e as negativas sao o que impede a rota de virar emprestimo - prefixo parcial, chave
  // alheia, nome sem token, e a linha sem peca que nao tem pagina de onde tirar chave.
  const CHAVAS_SELF = chavesDaPagina(['scripts/p278-pen56-historico-de-concessoes-ddl-candidata.sql']);
  const paginas = [
    { nome: 'positivo_chave_de_peca_com_linha', sentido: 'positivo', deve: ['p278-pen56'], obtido: CHAVAS_SELF },
    { nome: 'positivo_chave_de_programa_sem_linha', sentido: 'positivo', deve: ['p145'], obtido: chavesDaPagina(['scripts/p145-a1-confirma-calendario-ddl-candidata.sql']) },
    { nome: 'positivo_duas_pecas_dao_duas_chaves', sentido: 'positivo', deve: ['p145', 'p338-pen22'], obtido: chavesDaPagina(['scripts/p338-pen22-oraculo-ddl-candidata.sql', 'scripts/p145-a1-confirma-calendario-ddl-candidata.sql']) },
    { nome: 'negativo_nome_de_balde_nao_inventa_chave', sentido: 'negativo', deve: [], obtido: chavesDaPagina(['scripts/ah2-ddl-calendario-candidata.sql']) },
    { nome: 'negativo_sem_candidata_nao_ha_pagina', sentido: 'negativo', deve: [], obtido: chavesDaPagina([]) },
    { nome: 'positivo_o_registro_da_pagina_casa', sentido: 'positivo', deve: true, obtido: casaChaveDaPagina('p278-pen56-preflight-candidata-sm167a.json', CHAVAS_SELF, TOKENS_PREVOO) },
    { nome: 'negativo_prefixo_parcial_nao_casa', sentido: 'negativo', deve: false, obtido: casaChaveDaPagina('p27-pen56-preflight-candidata.json', CHAVAS_SELF, TOKENS_PREVOO) },
    // A outra face do mesmo risco, com a chave curta: p145 nao pode reclamar o registo do programa p1450.
    { nome: 'negativo_chave_curta_nao_casa_programa_maior', sentido: 'negativo', deve: false, obtido: casaChaveDaPagina('p1450-preflight-candidata.json', ['p145'], TOKENS_PREVOO) },
    { nome: 'negativo_chave_alheia_nao_casa', sentido: 'negativo', deve: false, obtido: casaChaveDaPagina('p258-pen08-preflight-candidata.json', CHAVAS_SELF, TOKENS_PREVOO) },
    { nome: 'negativo_nome_sem_token_de_prevoo_nao_casa', sentido: 'negativo', deve: false, obtido: casaChaveDaPagina('p278-pen56-registro-do-censo.json', CHAVAS_SELF, TOKENS_PREVOO) },
    { nome: 'negativo_a_chave_nua_nao_casa_o_proprio_nome', sentido: 'negativo', deve: false, obtido: casaChaveDaPagina('p278-pen56', CHAVAS_SELF, TOKENS_PREVOO) },
    // O resgate muda a existencia do pre-voo, nunca a idade: um registo mais velho que a candidata continua
    // VELHO pela mesma porta classePorId que o corpus usa, pelo que a rota nova nao pode fingir frescura.
    { nome: 'negativo_prevoo_da_pagina_velho_nao_vira_fresco', sentido: 'negativo', deve: 'COM_PECA_E_PREVOO_VELHO', obtido: classePorId('PEN-53', true, true, false, T0 + 1000, T0 + 2000) },
    { nome: 'positivo_prevoo_da_pagina_fresco_bate', sentido: 'positivo', deve: 'COM_PECA_E_PREVOO_FRESCO', obtido: classePorId('PEN-53', true, true, false, T0 + 2000, T0 + 1000) },
  ];
  // O sentido tem outra face nesta lista: positivo = a guarda aponta a chave inventada (o ramo vermelho dos
  // portoes r12/r14 existe), negativo = o mapa honesto a tres rotas cala. Sem o positivo, r12 e r14 seriam
  // verdadeiros por construcao e nenhuma corrida os podia desmentir.
  const guardas = [
    { nome: 'positivo_rota_inventada_e_apontada', sentido: 'positivo', deve: ['conteudo'], obtido: chavesForaDaDeclaracao({ numero: 1, conteudo: 1 }, ROTA_DO_PREVOO) },
    { nome: 'negativo_mapa_declarado_nao_aponta', sentido: 'negativo', deve: [], obtido: chavesForaDaDeclaracao({ numero: 18, pagina: 2, nenhuma: 9 }, ROTA_DO_PREVOO) },
  ];
  const falhas = [];
  const obtidos = {};
  for (const c of casos) {
    obtidos[c.nome] = c.dado;
    if (c.dado !== c.esperado) falhas.push('fixture ' + c.nome + ' deu ' + c.dado + ', esperado ' + c.esperado);
  }
  if (new Set(Object.values(obtidos)).size !== casos.length) falhas.push('as classes nao tiveram todas um positivo distincto: ' + JSON.stringify([...new Set(Object.values(obtidos))]));
  const obtidosG = {};
  for (const g of grafias) {
    obtidosG[g.nome] = g.obtido;
    if (g.obtido !== g.deve) falhas.push('fixture de grafia ' + g.nome + ' deu ' + String(g.obtido) + ', esperado ' + String(g.deve));
  }
  const iguais = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const obtidosC = {};
  for (const c of celulas) {
    obtidosC[c.nome] = c.obtido;
    if (!iguais(c.obtido, c.deve)) falhas.push('fixture de celula ' + c.nome + ' deu ' + JSON.stringify(c.obtido) + ', esperado ' + JSON.stringify(c.deve));
  }
  if (new Set(Object.values(obtidosC).filter((v) => typeof v === 'string')).size !== 4) {
    falhas.push('as quatro rotas nao tiveram todas um positivo distincto: ' + JSON.stringify(Object.values(obtidosC).filter((v) => typeof v === 'string')));
  }
  // Os dois sentidos sao contados da lista, nunca dum digito meu: uma familia so de positivos passa a ser
  // vermelha aqui, que e justamente o modo como a rota de pagina se pode partir em silencio.
  const obtidosP = {};
  for (const c of paginas) {
    obtidosP[c.nome] = c.obtido;
    if (!iguais(c.obtido, c.deve)) falhas.push('fixture de pagina ' + c.nome + ' deu ' + JSON.stringify(c.obtido) + ', esperado ' + JSON.stringify(c.deve));
  }
  const semSentido = paginas.filter((c) => !['positivo', 'negativo'].includes(c.sentido)).map((c) => c.nome);
  if (semSentido.length) falhas.push('fixtures de pagina sem sentido declarado: ' + JSON.stringify(semSentido));
  const sentidos = { positivo: paginas.filter((c) => c.sentido === 'positivo').length, negativo: paginas.filter((c) => c.sentido === 'negativo').length };
  if (!sentidos.positivo || !sentidos.negativo) falhas.push('a familia da pagina precisa das duas caras: ' + JSON.stringify(sentidos));
  const obtidosR = {};
  for (const g of guardas) {
    obtidosR[g.nome] = g.obtido;
    if (!iguais(g.obtido, g.deve)) falhas.push('fixture de guarda ' + g.nome + ' deu ' + JSON.stringify(g.obtido) + ', esperado ' + JSON.stringify(g.deve));
  }
  if (new Set(guardas.map((g) => g.nome)).size !== guardas.length) falhas.push('nomes de guarda repetidos: ' + JSON.stringify(guardas.map((g) => g.nome)));
  const sentidosR = { aponta: guardas.filter((g) => g.sentido === 'positivo').length, cala: guardas.filter((g) => g.sentido === 'negativo').length };
  if (!sentidosR.aponta || !sentidosR.cala) falhas.push('a guarda precisa das duas caras: ' + JSON.stringify(sentidosR));
  // As listas vivem num objeto para que a conta de fixtures e o seu total saiam do codigo, nunca dum digito
  // meu: acrescentar uma lista nao exige re-dactilografar nenhuma cifra, e e isso que impede a prosa de
  // prometer quatro listas quando ha cinco.
  const listas = { casos, grafias, celulas, paginas, guardas };
  const total = Object.values(listas).reduce((s, l) => s + l.length, 0);
  const veredito = falhas.length ? 'P342_SELFTESTE_VERMELHO' : 'P342_SELFTESTE ' + total + '/' + falhas.length;
  console.log(veredito + ' fixtures=' + JSON.stringify(obtidos) + ' grafias=' + JSON.stringify(obtidosG) + ' celulas=' + JSON.stringify(obtidosC) + ' paginas=' + JSON.stringify(obtidosP) + ' guardas=' + JSON.stringify(obtidosR));
  console.log('falhas=' + JSON.stringify(falhas));
  console.log('fixtures_contados_das_listas ' + Object.entries(listas).map(([k, l]) => k + '=' + l.length).join(' ') + ' listas=' + Object.keys(listas).length + ' total=' + total);
  console.log('ROTA_DA_PAGINA ' + JSON.stringify(sentidos) + ' chaves_lidas=' + JSON.stringify(CHAVAS_SELF) + ' tokens=' + JSON.stringify(TOKENS_PREVOO) + ' rotas=' + JSON.stringify(ROTA_DO_PREVOO));
  console.log('GUARDA_DA_ROTA ' + JSON.stringify(sentidosR) + ' declaracoes_julgadas=' + JSON.stringify(['ROTA_DA_PECA', 'ROTA_DO_PREVOO']));
  console.log('o_que_NAO_prova=os valores das listas de fixture vivem em memoria; os portoes r4/r5/r9/r10/r11/r16 do corpus e que medem o disco.');
  if (SAIDA) {
    const self = fs.readFileSync(EU);
    fs.writeFileSync(SAIDA, JSON.stringify({
      tipo: 'selfteste',
      veredito,
      falhas,
      classes: CLASSES,
      fixtures: obtidos,
      rotas: ROTA_DA_PECA,
      fixtures_celula: obtidosC,
      fixtures_pagina: obtidosP,
      sentidos_da_rota_da_pagina: sentidos,
      fixtures_guarda: obtidosR,
      sentidos_da_guarda_da_rota: sentidosR,
      rotas_de_prevoo: ROTA_DO_PREVOO,
      grafia_lida_do_p226: GRAFIA_DO_ID_LIDA,
      tokens: { candidata: TOKENS_CANDIDATA, candidata_alternativa: TOKENS_CANDIDATA_ALT, reversao: TOKENS_REVERSAO, prevoo: TOKENS_PREVOO },
      o_que_NAO_prova: 'que o corpus case as seis classes; os seis valores saem de datas em memoria. O portao r4/r5 do corpus e que mede o disco.',
      emissor_bytes: self.length,
      emissor_md5: createHash('md5').update(self).digest('hex'),
      em: new Date().toISOString(),
    }, null, 1) + '\n');
    console.log('P342_REGISTO_ESCRITO ' + SAIDA + ' bytes=' + fs.statSync(SAIDA).size);
  }
  process.exit(falhas.length ? 1 : 0);
}

if (!REGISTO) throw new Error('ABORTA: argv = caminho do registo do p133; sem default para que a cifra citada tenha sempre uma fonte nomeada');
if (!fs.existsSync(REGISTO)) throw new Error('ABORTA: o registo nomeado nao existe em disco: ' + REGISTO);
if (!P226) throw new Error('ABORTA: falta --p226 <registo do p226.json>; a porta de contencao nao pode julgar contra um digito lembrado');
if (!fs.existsSync(P226)) throw new Error('ABORTA: o registo do p226 nomeado nao existe em disco: ' + P226);
const r226 = JSON.parse(fs.readFileSync(P226, 'utf8'));
const pecas226 = r226.pecas_na_tabela_do_aplicador;
if (!Array.isArray(pecas226) || !pecas226.length) throw new Error('ABORTA: o registo do p226 nao traz a lista pecas_na_tabela_do_aplicador — nada a confrontar: ' + P226);

const { alvo, marcadores, grafia } = lerPredicadoDoProdutor();
GRAFIA_DO_ID_LIDA = grafia;
const r = JSON.parse(fs.readFileSync(REGISTO, 'utf8'));
const linhasDoRegisto = r.linhas || r.abertas || r.pen || r.inventario;
if (!Array.isArray(linhasDoRegisto)) throw new Error('ABORTA: o registo nao tem array de linhas nas chaves tentadas: ' + JSON.stringify(Object.keys(r)));
const ids = [...new Set(linhasDoRegisto.filter((l) => JSON.stringify(l).includes(alvo)).map((l) => l.id))].filter(Boolean).sort();
if (!ids.length) throw new Error('ABORTA: nenhuma linha casa o alvo lido do produtor — o registo nao e o esperado');

function arquivosDoIndice() {
  // Indice inteiro, nao so scripts/: medido neste folego, 117 caminhos .sql versionados dao 36 fora de
  // scripts/ e dois deles nomeiam uma linha do grupo que o leitor antigo contava como sem peca.
  return execFileSync('git', ['-C', REPO, 'ls-files'], { encoding: 'utf8' }).split(/\r?\n/).filter(Boolean);
}
const tudo = arquivosDoIndice();
const sqlVersionados = tudo.filter((p) => p.endsWith('.sql'));
const mjsVersionados = tudo.filter((p) => p.endsWith('.mjs'));
const conteudos = new Map(mjsVersionados.map((p) => [p, fs.readFileSync(path.join(REPO, p), 'utf8')]));
const dirEvidence = path.dirname(path.resolve(REGISTO));
const arquivosEvidence = fs.readdirSync(dirEvidence);

function maisRecenteEm(re, tokens) {
  const cand = arquivosEvidence
    .filter((f) => re.test(f) && tokens.some((t) => f.toLowerCase().includes(t)))
    .map((f) => ({ f, t: fs.statSync(path.join(dirEvidence, f)).mtimeMs }))
    .sort((a, b) => b.t - a.t);
  if (!cand.length) return null;
  return { ficheiro: cand[0].f, mtime: new Date(cand[0].t).toISOString(), hora: cand[0].t, candidatos: cand.length };
}

// Mesma porta de idade, outra porta de nomeacao: o pre-voo pode ser baptizado pela peca (p278-pen56-
// preflight-candidata) e nao pela linha, e a regex do numero e-lhe estruturalmente cega. So se chama quando
// a rota do numero nao devolveu nada, pelo que nenhuma linha perde o pre-voo que ja tinha.
function maisRecentePorChaves(chaves, tokens) {
  if (!chaves.length) return null;
  const cand = arquivosEvidence
    .filter((f) => casaChaveDaPagina(f, chaves, tokens))
    .map((f) => ({ f, t: fs.statSync(path.join(dirEvidence, f)).mtimeMs }))
    .sort((a, b) => b.t - a.t);
  if (!cand.length) return null;
  return { ficheiro: cand[0].f, mtime: new Date(cand[0].t).toISOString(), hora: cand[0].t, candidatos: cand.length };
}

function instanteDe(caminho) {
  const st = fs.statSync(caminho);
  return { caminho: path.basename(caminho), bytes: st.size, mtime: new Date(st.mtimeMs).toISOString(), mtime_ms: st.mtimeMs };
}
const instP133 = instanteDe(REGISTO);
const instP226 = instanteDe(P226);

// O caminho do ledger le-se do registo do p133, nunca duma string lembrada: se o p133 mudar de fonte, esta
// rota passa a abortar em vez de julgar um ficheiro velho.
const LEDGER = (r.fontes && r.fontes.ledger) || null;
if (!LEDGER) throw new Error('ABORTA: o registo do p133 nao declara fontes.ledger - a rota da celula nao pode ser lida');
const caminhoDoLedger = path.join(REPO, LEDGER);
if (!fs.existsSync(caminhoDoLedger)) throw new Error('ABORTA: o ledger declarado no registo nao existe em disco: ' + LEDGER);
const linhasDoLedger = fs.readFileSync(caminhoDoLedger, 'utf8').split(/\r?\n/);
const conjuntoDoIndice = new Set(tudo);
const instLedger = instanteDe(caminhoDoLedger);

const linhas = [];
for (const id of ids) {
  const num = numeroDoId(id);
  // Id sem numero nao tem atalho: julga-se pela mesma porta classePorId, com a regex inofensiva.
  const re = num === null ? /(?!)/ : regexDaLinha(num);
  const candidatasRel = sqlVersionados.filter((p) => re.test(path.basename(p)) && ehCandidata(p));
  const candidatasAltRel = sqlVersionados.filter((p) => re.test(path.basename(p)) && ehCandidataAlt(p));
  const linhasDaCelula = num === null ? [] : linhasDoLedger
    .map((L, i) => ({ L, i }))
    .filter(({ L }) => casaLinhaDoLedger(L, re));
  // Rota da celula: so contam caminhos que o indice versiona de facto, e por isso a resolucao e contra o
  // conjunto lido do git - o que o ledger nomeia mas nao esta no indice sai publicado noutra lista.
  const citacoes = { cand: new Set(), rev: new Set(), candFora: new Set() };
  for (const { L } of linhasDaCelula) {
    const c = pecasCitadasNaCelula(L);
    const porIndice = soNoIndice(c.candidatas, conjuntoDoIndice);
    for (const p of porIndice.no_indice) citacoes.cand.add(p);
    for (const p of porIndice.fora) citacoes.candFora.add(p);
    for (const p of soNoIndice(c.reversoes, conjuntoDoIndice).no_indice) citacoes.rev.add(p);
  }
  const caminhosDaCelula = [...citacoes.cand].sort();
  const caminhosDaCelulaFora = [...citacoes.candFora].sort();
  const reversoesDaCelula = [...citacoes.rev].sort();
  const rota = rotaDaPeca(candidatasRel.length + candidatasAltRel.length > 0, caminhosDaCelula.length > 0);
  const todasRel = [...new Set([...candidatasRel, ...candidatasAltRel, ...caminhosDaCelula])];
  const candidatas = todasRel.map((p) => path.basename(p));
  const reversoes = [...new Set([...sqlVersionados
    .filter((p) => re.test(path.basename(p)) && ehReversao(p)), ...reversoesDaCelula])]
    .map((p) => path.basename(p));
  const aplicadores = [];
  for (const [p, txt] of conteudos) {
    if (re.test(path.basename(p)) && candidatas.some((c) => txt.includes(c))) aplicadores.push(path.basename(p));
  }
  const chaves = chavesDaPagina(todasRel);
  let prevoo = maisRecenteEm(re, TOKENS_PREVOO);
  let rotaDoPrevoo = 'numero';
  if (!prevoo) {
    const porPagina = maisRecentePorChaves(chaves, TOKENS_PREVOO);
    if (porPagina) { prevoo = porPagina; rotaDoPrevoo = 'pagina'; } else { rotaDoPrevoo = 'nenhuma'; }
  }
  const sinal = maisRecenteEm(re, marcadores);
  const horaCandidata = todasRel.length
    ? Math.max(...todasRel.map((p) => fs.statSync(path.join(REPO, p)).mtimeMs))
    : 0;
  const classe = classePorId(id, candidatas.length > 0, Boolean(prevoo), Boolean(sinal), prevoo ? prevoo.hora : null, horaCandidata);
  linhas.push({
    id,
    numero: num,
    classe,
    candidatas,
    caminhos_das_candidatas: candidatasRel,
    caminhos_das_candidatas_alt: candidatasAltRel,
    rota_da_peca: rota,
    caminhos_das_candidatas_da_celula: caminhosDaCelula,
    caminhos_da_celula_fora_do_indice: caminhosDaCelulaFora,
    caminhos_das_reversoes_da_celula: reversoesDaCelula,
    linhas_do_ledger_que_casam: linhasDaCelula.map(({ i }) => i + 1),
    reversoes,
    sem_reversao: candidatas.length > 0 && reversoes.length === 0,
    aplicadores_que_nomeiam_a_peca: aplicadores,
    chaves_da_pagina: chaves,
    rota_do_prevoo: rotaDoPrevoo,
    prevoo_mais_recente: prevoo ? { ficheiro: prevoo.ficheiro, mtime: prevoo.mtime, candidatos: prevoo.candidatos } : null,
    sinal_mais_recente: sinal ? { ficheiro: sinal.ficheiro, mtime: sinal.mtime, candidatos: sinal.candidatos } : null,
    mtime_da_candidata: horaCandidata ? new Date(horaCandidata).toISOString() : null,
  });
}

const porClasse = {};
for (const c of CLASSES) porClasse[c] = 0;
for (const l of linhas) porClasse[l.classe] = (porClasse[l.classe] || 0) + 1;
const comPeca = linhas.filter((l) => (l.candidatas || []).length > 0).map((l) => l.id);
const semPeca = linhas.filter((l) => (l.candidatas || []).length === 0).map((l) => l.id);
const semReversao = linhas.filter((l) => l.sem_reversao).map((l) => l.id);
const semAplicador = linhas.filter((l) => (l.candidatas || []).length > 0 && l.aplicadores_que_nomeiam_a_peca.length === 0).map((l) => l.id);
const cegas = linhas.filter((l) => l.classe === 'CEGA_SEM_NUMERO').map((l) => l.id);
// Segundo eixo, lido das linhas e nao da classe: a porta de aplicacao de DDL pergunta o que ainda nao tem
// sinal no disco. Uma linha pode ter candidata sem sinal (falta aplicar) e sinal sem candidata na arvore
// antiga (aplicada por peca noutro caminho) — as duas perguntas tem respostas diferentes.
const comSinal = linhas.filter((l) => l.sinal_mais_recente).map((l) => l.id);
const semSinal = linhas.filter((l) => !l.sinal_mais_recente).map((l) => l.id);
const pecaSemSinal = linhas.filter((l) => l.candidatas.length > 0 && !l.sinal_mais_recente).map((l) => l.id);
const sqlForaDeScripts = sqlVersionados.filter((p) => !p.startsWith('scripts/')).length;
// O resgate da segunda familia, lido das linhas: uma linha so entra aqui se a unica candidata que o numero
// nomeia vem do vocabulario alternativo. E a resposta concreta a pergunta do dono: quantas linhas o leitor
// antigo dava por sem peca e tem-na no indice; sem esta cifra a porta B custa um numero que corrida nenhuma reproduz.
const pecasSoDaFamiliaAlt = linhas
  .filter((l) => l.caminhos_das_candidatas.length === 0 && l.caminhos_das_candidatas_alt.length > 0)
  .map((l) => l.id);
// Terceira rota, lida das linhas: o resgate e a cifra que responde a pergunta do dono (quantas linhas dadas
// por sem peca tem-na nomeada na propria celula do ledger), e o fora-do-indice e a face que so pode dar
// vermelho pelo ledger, nunca pelo indice.
const resgatadasPelaCelula = linhas.filter((l) => l.rota_da_peca === 'celula').map((l) => l.id);
const celulasQueNomeiam = linhas.filter((l) => l.caminhos_das_candidatas_da_celula.length > 0).map((l) => l.id);
const pecasDaCelulaFora = linhas.flatMap((l) => l.caminhos_da_celula_fora_do_indice.map((p) => ({ id: l.id, caminho: p })));
const semLinhaNoLedger = linhas.filter((l) => l.numero !== null && l.linhas_do_ledger_que_casam.length === 0).map((l) => l.id);
const rotasDaPeca = {};
for (const k of ROTA_DA_PECA) rotasDaPeca[k] = 0;
for (const l of linhas) rotasDaPeca[l.rota_da_peca] = (rotasDaPeca[l.rota_da_peca] || 0) + 1;
const somaRotas = ROTA_DA_PECA.reduce((a, k) => a + (rotasDaPeca[k] || 0), 0);
// Idem para a rota do pre-voo: o histograma declara as tres rotas antes de contar, para que uma rota sem
// linhas se leia zero e nao falta. A lista do resgate nomeia a linha, a chave que a abriu e o registo
// encontrado, porque a cifra so e util a quem tem de dizer qual das linhas passou a ter pre-voo.
const rotasDoPrevoo = {};
for (const k of ROTA_DO_PREVOO) rotasDoPrevoo[k] = 0;
for (const l of linhas) rotasDoPrevoo[l.rota_do_prevoo] = (rotasDoPrevoo[l.rota_do_prevoo] || 0) + 1;
const somaRotasPrevoo = ROTA_DO_PREVOO.reduce((a, k) => a + (rotasDoPrevoo[k] || 0), 0);
const resgatadasPelaPagina = linhas.filter((l) => l.rota_do_prevoo === 'pagina')
  .map((l) => ({ id: l.id, chaves: l.chaves_da_pagina, prevoo: l.prevoo_mais_recente.ficheiro, classe: l.classe }));
// O resto do vermelho tem de dizer por que resto fica: com chave e sem registo e a pagina nao ter pre-voo;
// sem chave e o nome da candidata nao ter numero de programa, que e o caso da PEN-29 medido nesta corrida.
const semPrevooComChave = linhas.filter((l) => !l.prevoo_mais_recente && l.chaves_da_pagina.length).map((l) => l.id);
const semPrevooSemChave = linhas.filter((l) => !l.prevoo_mais_recente && !l.chaves_da_pagina.length)
  .map((l) => ({ id: l.id, candidatas: l.candidatas }));
// A contencao le-se dos dois registos, nunca dum digito meu: o p226 so conhece a tabela do aplicador
// que abriu, eu varro a arvore. O delta e a resposta da porta B; o vermelho e o meu leitor cego.
const pecas226DoGrupo = pecas226.filter((n) => ids.includes(n));
const pecas226ForaDoGrupo = pecas226.filter((n) => !ids.includes(n));
const pecasSoDoP342 = comPeca.filter((n) => !pecas226.includes(n));
const pecasQueOFuturoLeitorPerde = pecas226DoGrupo.filter((n) => !comPeca.includes(n));
// Diagnostico, nao portao: as linhas cujo ficheiro de sinal nao traz a grafia canonica literal do id. A
// comparacao e por includes canonico de proposito: e ela que nomeia, em linhas medidas, a familia minuscula
// que um leitor ingenuo nao ve. Os dois leitores partilham agora a grafia lida do fonte do p226.
const sinaisForaDaGrafiaDoId = linhas
  .filter((l) => l.sinal_mais_recente && !l.sinal_mais_recente.ficheiro.includes(l.id))
  .map((l) => ({ id: l.id, ficheiro: l.sinal_mais_recente.ficheiro }));

const portoes = [];
const gate = (nome, medido, esperado) => portoes.push({ nome, ok: medido === esperado, medido, esperado });
const soma = CLASSES.reduce((a, c) => a + (porClasse[c] || 0), 0);
gate('r1_soma_das_classes_bate_com_o_grupo', soma, ids.length);
gate('r2_com_mais_sem_peca_bate_com_o_grupo', comPeca.length + semPeca.length, ids.length);
gate('r8_com_mais_sem_sinal_bate_com_o_grupo', comSinal.length + semSinal.length, ids.length);
gate('r3_classes_fora_da_lista_sao_zero', Object.keys(porClasse).filter((c) => !CLASSES.includes(c)).length, 0);
gate('r4_tokens_de_candidata_tem_positivo_no_corpus', sqlVersionados.filter((p) => TOKENS_CANDIDATA.some((t) => p.toLowerCase().includes(t))).length > 0 ? 1 : 0, 1);
gate('r5_tokens_de_reversao_tem_positivo_no_corpus', sqlVersionados.filter((p) => TOKENS_REVERSAO.some((t) => p.toLowerCase().includes(t))).length > 0 ? 1 : 0, 1);
gate('r9_tokens_de_candidata_alternativa_tem_positivo_no_corpus', sqlVersionados.filter((p) => ehCandidataAlt(p)).length > 0 ? 1 : 0, 1);
gate('r6_a_contencao_contra_o_registo_do_p226_nao_e_vazia', pecas226DoGrupo.length > 0 ? 1 : 0, 1);
gate('r7_o_meu_leitor_perde_alguma_peca_que_o_p226_ve', pecasQueOFuturoLeitorPerde.length, 0);
// Os tres portoes da rota nova, cada um com positivo possivel noutra corrida: r10 mede a fonte (um ledger que
// deixe de nomear caminhos torna a rota cega, e e isso que se quer ouvir), r11 mede o ledger (caminho citado
// e nao versionado), r12/r13 medem a construcao minha (rota fora da lista ou contada duas vezes).
gate('r10_a_celula_do_ledger_nomeia_ao_menos_uma_candidata', celulasQueNomeiam.length > 0 ? 1 : 0, 1);
gate('r11_toda_peca_contada_pela_celula_esta_no_indice', pecasDaCelulaFora.length, 0);
gate('r12_toda_linha_tem_rota_declarada', chavesForaDaDeclaracao(rotasDaPeca, ROTA_DA_PECA).length, 0);
gate('r13_a_soma_das_rotas_bate_com_o_grupo', somaRotas, ids.length);
// r14/r15 medem a construicao minha (rota fora da lista ou contada duas vezes), r16 mede o disco: a rota de
// pagina so tem positivo enquanto existir um registo baptizado pela peca, e perde-lo e o vermelho que se quer
// ouvir - nao e a rota que se cala, e a fonte que mudou sem ninguem dar por isso.
// O vermelho de r12/r14 so pode nascer dum codigo meu, pelo que os dois passam pela mesma funcao da lista de
// fixtures `guardas`, que lhes da positivo provado em memoria; r3 mantem a forma inline e fica como guarda sem
// fixture, registada em vez de escondida.
gate('r14_toda_linha_tem_rota_de_prevoo_declarada', chavesForaDaDeclaracao(rotasDoPrevoo, ROTA_DO_PREVOO).length, 0);
gate('r15_a_soma_das_rotas_de_prevoo_bate_com_o_grupo', somaRotasPrevoo, ids.length);
gate('r16_a_rota_da_pagina_tem_positivo_no_corpus', resgatadasPelaPagina.length > 0 ? 1 : 0, 1);
const falhas = portoes.filter((p) => !p.ok).map((p) => p.nome);

const eu = fs.readFileSync(EU);
const out = {
  tipo: 'censo_de_pecas_por_linha',
  em: new Date().toISOString(),
  registo_lido: path.basename(REGISTO),
  entradas_no_disco: { censo_p133: instP133, diferenca_p226: instP226, ledger: instLedger },
  ledger_lido_do_registo: LEDGER,
  os_dois_instantes_diferem: instP133.mtime_ms !== instP226.mtime_ms,
  alvo_lido_do_p226: alvo,
  grafia_lida_do_p226: grafia,
  marcadores_lidos_do_p226: marcadores,
  total_linhas_no_registo: linhasDoRegisto.length,
  linhas_do_grupo_ddl: ids.length,
  por_classe: porClasse,
  com_peca: comPeca,
  sem_peca: semPeca,
  sem_reversao: semReversao,
  com_peca_sem_aplicador_que_a_nomeie: semAplicador,
  cegas,
  com_sinal_de_aplicacao: comSinal,
  sem_sinal_de_aplicacao: semSinal,
  peca_sem_sinal_de_aplicacao: pecaSemSinal,
  pecas_so_da_familia_alternativa: pecasSoDaFamiliaAlt,
  rota_da_peca: rotasDaPeca,
  rota_do_prevoo: rotasDoPrevoo,
  resgatadas_pela_celula: resgatadasPelaCelula,
  resgatadas_pela_pagina: resgatadasPelaPagina,
  sem_prevoo_com_chave_de_pagina: semPrevooComChave,
  sem_prevoo_sem_chave_de_pagina: semPrevooSemChave,
  celulas_que_nomeiam_candidata: celulasQueNomeiam,
  pecas_da_celula_fora_do_indice: pecasDaCelulaFora,
  linhas_do_grupo_sem_linha_no_ledger: semLinhaNoLedger,
  rotas_declaradas: ROTA_DA_PECA,
  sql_fora_de_scripts_no_indice: sqlForaDeScripts,
  confronto_com_o_p226: {
    registo_lido: path.basename(P226),
    pecas_na_tabela_do_p226: pecas226.length,
    pecas_do_p226_no_grupo: pecas226DoGrupo,
    pecas_do_p226_fora_do_grupo: pecas226ForaDoGrupo,
    pecas_so_do_p342: pecasSoDoP342,
    pecas_do_p226_que_o_p342_nao_ve: pecasQueOFuturoLeitorPerde,
    sinais_fora_da_grafia_do_id: sinaisForaDaGrafiaDoId,
  },
  tokens: { candidata: TOKENS_CANDIDATA, candidata_alternativa: TOKENS_CANDIDATA_ALT, reversao: TOKENS_REVERSAO, prevoo: TOKENS_PREVOO },
  sql_versionados_no_indice: sqlVersionados.length,
  mjs_versionados_no_indice: mjsVersionados.length,
  linhas,
  portoes,
  portoes_falhos: falhas,
  veredito: falhas.length ? 'P342_CENSO_VERMELHO' : 'P342_CENSO_OK',
  o_que_prova: 'que existe no indice um caminho versionado com o numero da linha e um token de candidata de qualquer das duas familias declaradas em tokens, OU um caminho de candidata nomeado na primeira celula da propria linha do ledger e versionado no indice; a idade relativa do registo de pre-voo mais recente contra o mtime mais recente desses caminhos, sendo o pre-voo lido por duas rotas declaradas por linha em rota_do_prevoo - o nome com o numero da linha (numero), ou a frente do nome da propria candidata (pagina, com as chaves em chaves_da_pagina); e que um aplicador versionado nomeia esse caminho',
  o_que_NAO_prova: 'que a candidata casa o estado actual do banco. O sinal de aplicacao e um nome de ficheiro com marcador e mtime, nao uma leitura do catalogo. Uma linha pode ter candidata sem que a DDL esteja aplicada. A familia alternativa admite qualquer caminho versionado terminado no token, inclusive fragmentos guardados fora de scripts/: por isso o registo publica os caminhos por linha em caminhos_das_candidatas_alt e a cifra so_da_familia_alternativa, para que a atribuicao se leia e nao se presuma. A rota da celula prova que o ledger nomeia aquele caminho naquela linha, nao que o conteudo do .sql trate do objeto da linha: a atribuicao e por celula e por forma de nome, e o leitor que precisar de conteudo tem de abrir o ficheiro. Uma linha cujo objeto seja o feixe, o catalogo vivo ou uma medida nao tem peca nomeavel por nenhuma das tres rotas, e isso nao e cegueira do instrumento. A rota de pagina atribui por prefixo do nome ate ao traco, nao por conteudo nem por objeto: um registo de pre-voo da mesma pagina que trate de outra coisa conta como pre-voo desta linha, e o que permite a um leitor discordar e o nome publicado em prevoo_mais_recente. A rota so se chama quando a do numero nao devolveu nada, pelo que nenhuma linha perde o pre-voo que ja tinha.',
  emissor_bytes: eu.length,
  emissor_md5: createHash('md5').update(eu).digest('hex'),
};

console.log(out.veredito + ' ' + portoes.length + '/' + falhas.length);
console.log('portoes_falhos=' + JSON.stringify(falhas));
console.log('linhas_do_grupo=' + ids.length + ' com_peca=' + comPeca.length + ' sem_peca=' + semPeca.length);
console.log('por_classe=' + JSON.stringify(porClasse));
console.log('com_peca=' + JSON.stringify(comPeca));
console.log('sem_peca=' + JSON.stringify(semPeca));
console.log('sem_reversao=' + JSON.stringify(semReversao));
console.log('com_peca_sem_aplicador=' + JSON.stringify(semAplicador));
console.log('cegos=' + JSON.stringify(cegas));
console.log('EIXO_APLICACAO com_sinal=' + comSinal.length + ' sem_sinal=' + semSinal.length + ' peca_sem_sinal=' + JSON.stringify(pecaSemSinal));
console.log('ARVORE_VARRIDA sql_no_indice=' + sqlVersionados.length + ' sql_fora_de_scripts=' + sqlForaDeScripts + ' mjs_no_indice=' + mjsVersionados.length);
console.log('CONFRONTO_P226 tabela=' + pecas226.length + ' no_grupo=' + pecas226DoGrupo.length + ' so_do_p342=' + pecasSoDoP342.length + ' perdidas=' + pecasQueOFuturoLeitorPerde.length + ' ' + JSON.stringify({ so_do_p342: pecasSoDoP342, perdidas: pecasQueOFuturoLeitorPerde }));
console.log('FAMILIA_ALTERNATIVA so_alt=' + pecasSoDaFamiliaAlt.length + ' ' + JSON.stringify(pecasSoDaFamiliaAlt));
console.log('ROTA_DA_CELULA ledger=' + LEDGER + ' celulas_que_nomeiam=' + celulasQueNomeiam.length + ' resgate=' + resgatadasPelaCelula.length + ' ' + JSON.stringify(resgatadasPelaCelula) + ' fora_do_indice=' + pecasDaCelulaFora.length + ' ' + JSON.stringify(pecasDaCelulaFora) + ' sem_linha_no_ledger=' + semLinhaNoLedger.length + ' ' + JSON.stringify(semLinhaNoLedger));
console.log('ROTAS ' + JSON.stringify(rotasDaPeca) + ' soma=' + somaRotas + ' grupo=' + ids.length);
console.log('ROTA_DO_PREVOO ' + JSON.stringify(rotasDoPrevoo) + ' soma=' + somaRotasPrevoo + ' grupo=' + ids.length + ' resgate=' + resgatadasPelaPagina.length + ' ' + JSON.stringify(resgatadasPelaPagina) + ' sem_prevoo_com_chave=' + JSON.stringify(semPrevooComChave) + ' sem_prevoo_sem_chave=' + JSON.stringify(semPrevooSemChave));
console.log('GRAFIA_P226 lida=' + out.grafia_lida_do_p226 + ' sinais_fora=' + sinaisForaDaGrafiaDoId.length + ' ' + JSON.stringify(sinaisForaDaGrafiaDoId));
console.log('emissor_bytes=' + out.emissor_bytes + ' emissor_md5=' + out.emissor_md5);
if (SAIDA) {
  fs.writeFileSync(SAIDA, JSON.stringify(out, null, 1) + '\n');
  console.log('P342_REGISTO_ESCRITO ' + SAIDA + ' bytes=' + fs.statSync(SAIDA).size);
}
process.exit(falhas.length ? 1 : 0);
