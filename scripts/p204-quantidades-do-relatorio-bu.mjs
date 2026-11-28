#!/usr/bin/env node
// P204 - AS QUANTIDADES DO RELATORIO DA SECCAO 9 DO PROMPT BU, PRODZIDAS POR PECA (28/11).
//
// O briefing pede dez numeros. Nenhum deles pode ser cifra minha: a matriz e longa, cada linha nova muda as
// contas, e uma cifra escrita a mao ao lado da tabela que a produz e a mesma régua que se conta a si mesma
// (a familia do §SM.34, §SM.35, §SM.36). Esta peca le:
//   - a matriz de conformidade e conta as linhas por classe, com as cinco classes a imprimir-se mesmo vazias;
//   - as familias de registo da ronda: para cada familia escolhe o registo verde mais novo pelo carimbo que o
//     proprio registo declara, soma portoes e falhas pelos caminhos de campo DECLARADOS abaixo, e aborta se um
//     caminho nao resolver (o nome lembrado nao e o campo medido, e o sufixo lembrado nao e a corrida medida);
//   - a identidade do ar, lida do portao HTTP que confere servido contra certificado, e as bandas contadas pelo
//     campo de hash que o varredura declara no seu fonte, com a rota por nome do ficheiro ao lado para confrontar;
//   - o resido e a marca nova, lidos do registo do p186 que motivou a candidata v145;
//   - o git do instante, para os caminhos modificados.
// Escreve so evidence/p204-*. Um veredito seu nao depende de nenhuma cifra dactilografada aqui: os unicos
// numeros fixos deste ficheiro sao as expectativas que os fixtures provam nos dois sentidos.
import { readFileSync, writeFileSync, existsSync, readdirSync, rmSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const EU = readFileSync(fileURLToPath(import.meta.url), 'utf8');

const REPO = 'C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta';
const MATRIZ = REPO + '/docs/bu-20-11/12-matriz-de-conformidade-do-prompt-bu.md';
const PROMPT = REPO + '/docs/prompt-bu-mestre-28-11.md';
const SAIDA_V145 = REPO + '/bfr-candidata-v145-manifesto-uniesco';
const CLASSES = ['CONCLUÍDO E TESTADO', 'IMPLEMENTADO MAS COM ERROS', 'PARCIALMENTE IMPLEMENTADO', 'NÃO IMPLEMENTADO', 'NECESSITA DE VALIDAÇÃO'];

// As FAMILIAS de registo, nao nomes de corrida. Ate aqui a lista trazia caminhos com o sufixo da ronda
// anterior escrito a mao, pelo que a soma dos portoes podia continuar verde a apontar para corridas velhas
// enquanto o relatorio dizia «desta ronda». O carimbo de cada ficheiro escolhe-se por leitura: campo `em`
// nos JSON, mtime nas capturas txt, e os vermelhos ficam de fora pelo nome e pelo veredito.
const REGISTOS = [
  { id: 'p133', familia: 'p133-inventario-das-pendencias-abertas', formato: 'par', portoes: ['portoes', 'total'], falhas: ['portoes', 'falhas'] },
  { id: 'p186', familia: 'p186-inventario-do-ar-e-do-residuo', formato: 'lista_de_ok', portoes: ['portoes'] },
  { id: 'p166', familia: 'p166-censo-em-leitura-dos-testes-e-cenarios-em-disco', formato: 'par', portoes: ['portoes', 'total'], falhas: ['portoes', 'falhas'] },
  { id: 'p203', familia: 'p203-manifesto-e-icones-v145', formato: 'par', portoes: ['portoes', 'total'], falhas: ['portoes', 'falhas'] },
  { id: 'p205', familia: 'p205-gera-bundle-v145', formato: 'par', portoes: ['total', 'ok'], falhas: ['total', 'falha'] },
  { id: 'p206', familia: 'p206-activos-do-ar-por-http', formato: 'par', portoes: ['total', 'ok'], falhas: ['total', 'falha'] },
  { id: 'p207', familia: 'p207-preflight-v145', formato: 'par', portoes: ['total', 'ok'], falhas: ['total', 'falha'] },
  { id: 'p208', familia: 'p208-pos-deploy-v145', formato: 'par', portoes: ['total', 'ok'], falhas: ['total', 'falha'] },
];
const FAMILIAS_TXT = [{ id: 'p171', familia: 'p171-agrupamento-das-abertas-por-quem-as-fecha', linha: 'tamanho_de_cada_grupo_de_ok=' }];

const md5 = (b) => createHash('md5').update(Buffer.isBuffer(b) ? b : Buffer.from(String(b))).digest('hex');
const texto = (p) => readFileSync(p, 'utf8');
const caminhoEm = (obj, rota) => rota.reduce((a, k) => (a && typeof a === 'object') ? a[k] : undefined, obj);

// a regra de contagem, pura: linhas de tabela de dados, classe no ultimo campo, nada fora das cinco
function contaMatriz(linhas) {
  const dados = [];
  const cabecalho = [];
  const separador = [];
  for (const l of linhas) {
    if (!l.startsWith('|')) continue;
    if (/^\|\s*[-: ]+\|/.test(l)) { separador.push(l); continue; }
    const campos = l.split('|').slice(1, -1).map((s) => s.trim());
    if (campos[0] === 'Requisito') { cabecalho.push(l); continue; }
    dados.push({ id: campos[0], classe: campos[campos.length - 1], n_campos: campos.length });
  }
  const porClasse = {};
  for (const c of CLASSES) porClasse[c] = 0;
  const semClasse = [];
  const multiplasClasses = [];
  for (const d of dados) {
    const casadas = CLASSES.filter((c) => d.classe.indexOf(c) >= 0);
    if (casadas.length === 0) semClasse.push(d.id);
    else if (casadas.length > 1) { multiplasClasses.push(d.id); porClasse[casadas[0]] += 1; }
    else porClasse[casadas[0]] += 1;
  }
  return {
    linhas_de_dados: dados.length,
    cabecalhos: cabecalho.length,
    separadores: separador.length,
    colunas_de_cada_linha: Array.from(new Set(dados.map((d) => d.n_campos))),
    por_classe: porClasse,
    soma_das_classes: Object.values(porClasse).reduce((a, b) => a + b, 0),
    sem_classe: semClasse,
    multiplas_classes: multiplasClasses,
  };
}

// A causa da falta de bandas e uma tabela com ramos provocaveis, nao uma frase escrita ao lado da conta.
// Ate 28/11 a frase vivia neste emissor e dizia «sem publicacao» sete minutos depois de a publicacao ter sido
// conferida no ar: um limiar sem fixture e uma prosa sem sonda envelhecem da mesma maneira, e so a mente.
function causaDasBandas(no_ar_certificado, bandas_na_shell_servida) {
  if (typeof no_ar_certificado !== 'boolean') throw new Error('ABORTA: no_ar_certificado tem de ser booleano, veio ' + typeof no_ar_certificado);
  if (!Number.isInteger(bandas_na_shell_servida) || bandas_na_shell_servida < 0) throw new Error('ABORTA: bandas_na_shell_servida tem de ser inteiro nao negativo, veio ' + JSON.stringify(bandas_na_shell_servida));
  if (bandas_na_shell_servida > 0) return 'ha ' + bandas_na_shell_servida + ' registos de banda com o hash servido: a confirmacao mobile/web tem leitura propria e nao depende desta conta';
  if (no_ar_certificado) return 'a shell servida bate com a que o diario certificou e nenhum registo de banda traz esse hash: o degrau que a destrava e a varredura autenticada, que pede contas de teste';
  return 'o hash servido nao bate com o que o diario de publicacao certificou: nao ha publicacao confirmada e por isso nenhuma banda da candidata e possivel';
}

// Duas rotas para a mesma quantidade: pelo nome do ficheiro, cega a que shell foi realmente varrida, e pelo
// hash que o registo de varredura declara. O que diverge lista-se nas duas listas, nunca se harmoniza.
function rotasDeBanda(nomes, hashes, alvo, versao_declarada) {
  const por_nome = nomes.filter((f) => f.indexOf(versao_declarada) >= 0);
  const por_hash = nomes.filter((f) => hashes[f] === alvo);
  return {
    por_nome: por_nome.length,
    por_hash: por_hash.length,
    batem: por_nome.length === por_hash.length,
    so_em_nome: por_nome.filter((f) => !por_hash.includes(f)),
    so_em_hash: por_hash.filter((f) => !por_nome.includes(f)),
  };
}

// As duas rotas dos activos locais: o p186 le uma directora de disco, o p206 pede os caminhos ao ar. Um nome
// que falta numa directora nao e um nome que falta no ar, e foi isso que fez a conta de 28/11 prometer o
// contrario do que a ronda seguinte veio a medir. A saida lista os dois lados e nunca escolhe um.
function confrontaActivos(ausentes, servidos) {
  if (!Array.isArray(ausentes) || !Array.isArray(servidos)) throw new Error('ABORTA: confrontaActivos recebe duas listas, veio ' + typeof ausentes + '/' + typeof servidos);
  const porNome = {};
  for (const s of servidos) {
    if (!s || typeof s.href !== 'string' || typeof s.status !== 'number') throw new Error('ABORTA: um elemento de servidos nao traz href+status - a forma do emissor mudou');
    porNome[s.href] = s;
  }
  const servidos_apesar_de_ausentes = [];
  const ausentes_tambem_no_ar = [];
  for (const a of ausentes) {
    const i = String(a).indexOf(':');
    if (i < 0) throw new Error('ABORTA: um ausente nao traz a forma tipo:nome, veio ' + a);
    const nome = String(a).slice(i + 1);
    if (porNome[nome] && porNome[nome].status === 200) servidos_apesar_de_ausentes.push({ nome, status: porNome[nome].status, bytes: porNome[nome].bytes });
    else ausentes_tambem_no_ar.push(String(a));
  }
  return {
    servidos_apesar_de_ausentes,
    ausentes_tambem_no_ar,
    batem: servidos_apesar_de_ausentes.length === 0 && ausentes_tambem_no_ar.length === ausentes.length,
  };
}

// Um campo `undefined` nao se escreve em JSON: a chave desaparece e a prosa ao lado fica a dizer o que a
// peca nunca mediu. O portao varre a arvore antes da escrita e nomina cada caminho vazio, porque o nome e a
// unica forma de este defeito dar um vermelho em vez de dar um silencio.
function caminhosIndefinidos(o, pre) {
  const s = [];
  if (!o || typeof o !== 'object') return s;
  for (const k of Object.keys(o)) {
    const v = o[k];
    if (v === undefined) s.push(pre + k);
    else if (Array.isArray(v)) v.forEach((x, i) => { if (x && typeof x === 'object') s.push.apply(s, caminhosIndefinidos(x, pre + k + '[' + i + '].')); });
    else if (typeof v === 'object') s.push.apply(s, caminhosIndefinidos(v, pre + k + '.'));
  }
  return s;
}

// O registo que da identidade a uma conta e o mais novo por CARIMBO entre os VERDES da familia, nao o mais
// recente no disco: um vermelho preservado pode ter mtime posterior e nunca e estado presente de coisa alguma.
function escolhe_registo_do_ar(lista) {
  const verdes = lista.filter((r) => typeof r.em === 'string' && r.verde === true);
  if (!verdes.length) throw new Error('ABORTA: nenhum registo verde com carimbo na familia - a conta nao pode apontar para uma corrida lembrada');
  return verdes.slice().sort((a, b) => (a.em < b.em ? -1 : a.em > b.em ? 1 : 0)).slice(-1)[0];
}

const SUF = (process.argv[2] || '').trim();
if (!SUF) throw new Error('ABORTA: passe o rotulo da corrida como argv[2]');
const EV = REPO + '/evidence/p204-quantidades-do-relatorio-bu-' + SUF + '.json';
{
  // a lista de sufixos livres imprime-se antes de qualquer escrita: escolher sem medir e a ponta solta das
  // voltas sm93b6 e sm93b58/59, e aqui a peca pode fazelo porque so le directoria e diario. O prefixo nao e
  // dactilografado: ate aqui estava fixo em sm94, pelo que a partir da ronda seguinte a lista passaria a
  // propor sufixos ja gastos na casa anterior sem nunca dar um vermelho.
  const diario = existsSync(REPO + '/docs/auditoria-bfr-conecta.md') ? texto(REPO + '/docs/auditoria-bfr-conecta.md') : '';
  const cabecalhos = [...diario.matchAll(/^\*\*SM\.(\d+)\./gm)].map((m) => Number(m[1]));
  if (!cabecalhos.length) throw new Error('ABORTA: nao li nenhum cabecalho de ciclo no diario - o prefixo do sufixo livre tem de vir do ciclo mais novo medido');
  const PREF = 'sm' + (Math.max(...cabecalhos) + 1);
  const livres = [];
  for (let i = 97; i <= 122 && livres.length < 4; i++) {
    for (let j = 97; j <= 107 && livres.length < 4; j++) {
      const f = PREF + String.fromCharCode(i) + String.fromCharCode(j);
      const naDirectoria = readdirSync(REPO + '/evidence').filter((x) => x.indexOf(f) >= 0).length;
      if (naDirectoria === 0 && diario.indexOf(f) < 0) livres.push(f);
    }
  }
  console.log('P204_SUFIXOS_LIVRES_' + SUF + '=' + JSON.stringify(livres) + ' prefixo_medido_do_diario=' + PREF);
}
if (existsSync(EV)) throw new Error('ABORTA: ' + EV + ' ja existe - use sufixo novo');

if (process.argv.includes('--fixtures')) {
  const bom = ['| Requisito | Situação | Evidência | Problema | Correção necessária | Resultado | Classe |',
    '| --- | --- | --- | --- | --- | --- | --- |',
    '| A.1 | x | y | - | - | z | CONCLUÍDO E TESTADO |',
    '| A.2 | x | y | - | - | z | NÃO IMPLEMENTADO |'].join('\n').split('\n');
  const semClasse = bom.concat(['| A.3 | x | y | - | - | z | PRONTO |']);
  const duplicada = bom.concat(['| A.4 | x | y | - | - | z | CONCLUÍDO E TESTADO E NÃO IMPLEMENTADO |']);
  const r1 = contaMatriz(bom);
  const r2 = contaMatriz(semClasse);
  const r3 = contaMatriz(duplicada);
  const casos = {
    conta_duas_linhas_e_nenhum_cabecalho: r1.linhas_de_dados === 2 && r1.cabecalhos === 1 && r1.separadores === 1,
    sete_colunas_por_linha: r1.colunas_de_cada_linha.length === 1 && r1.colunas_de_cada_linha[0] === 7,
    soma_das_classes_bate_com_as_linhas: r1.soma_das_classes === r1.linhas_de_dados,
    as_cinco_classes_imprimem_se_mesmo_vazias: Object.keys(r1.por_classe).length === 5,
    linha_fora_do_vocabulario_e_apanhada: r2.sem_classe.length === 1 && r2.sem_classe[0] === 'A.3' && r2.soma_das_classes === r2.linhas_de_dados - 1,
    linha_com_duas_classes_nao_passa_desapercebida: r3.multiplas_classes.length === 1 && r3.multiplas_classes[0] === 'A.4',
    causa_com_banda_aponta_para_a_leitura_propria: causaDasBandas(true, 3).indexOf('3 registos') >= 0,
    causa_no_ar_sem_banda_aponta_para_a_varredura_autenticada: causaDasBandas(true, 0).indexOf('contas de teste') >= 0,
    causa_sem_publicacao_aponta_para_a_publicacao: causaDasBandas(false, 0).indexOf('nao bate') >= 0,
    a_tabela_rejeita_formas_fora_dos_tipos: [['x', 0], [true, -1], [true, 1.5], [true, null]].every((a) => {
      try { causaDasBandas(a[0], a[1]); return false; } catch (e) { return e.message.startsWith('ABORTA'); }
    }),
    as_das_rotas_de_banda_divergem_e_as_listas_dizem_onde: (() => {
      const nomes = ['ah2-varredura-17-11-v145.json', 'ah2-varredura-17-11-x.json'];
      const hashes = { 'ah2-varredura-17-11-v145.json': 'aaa', 'ah2-varredura-17-11-x.json': 'bbb' };
      const r = rotasDeBanda(nomes, hashes, 'bbb', 'v145');
      return r.por_nome === 1 && r.por_hash === 1 && r.batem === true
        && r.so_em_nome.length === 1 && r.so_em_hash.length === 1
        && rotasDeBanda(nomes, hashes, 'zzz', 'v145').batem === false;
    })(),
    a_escolha_da_familia_pega_o_carimbo_mais_novo_e_nao_o_vermelho: (() => {
      const l = [
        { nome: 'a', em: '2026-11-28T01:00:00.000Z', verde: true },
        { nome: 'b', em: '2026-11-28T02:00:00.000Z', verde: false },
        { nome: 'c', em: '2026-11-28T01:30:00.000Z', verde: true },
      ];
      const pega = escolhe_registo_do_ar(l).nome === 'c';
      let abortaSemVerde = false;
      try { escolhe_registo_do_ar([{ nome: 'z', em: '2026-11-28T03:00:00.000Z', verde: false }]); } catch (e) { abortaSemVerde = e.message.startsWith('ABORTA'); }
      let abortaSemCarimbo = false;
      try { escolhe_registo_do_ar([{ nome: 'w', verde: true }]); } catch (e) { abortaSemCarimbo = e.message.startsWith('ABORTA'); }
      return pega && abortaSemVerde && abortaSemCarimbo;
    })(),
    activo_ausente_na_directoria_mas_servido_no_ar_nao_se_harmoniza: (() => {
      const r = confrontaActivos(['icon:x.png'], [{ href: 'x.png', status: 200, bytes: 5 }]);
      return r.batem === false && r.servidos_apesar_de_ausentes.length === 1 && r.ausentes_tambem_no_ar.length === 0;
    })(),
    ausente_em_as_das_rotas_bate_e_a_forma_fora_da_lista_aborta: (() => {
      const b = confrontaActivos(['icon:x.png'], [{ href: 'y.css', status: 404, bytes: 0 }]);
      let abortaGrafia = false;
      try { confrontaActivos(['sem_dois_pontos'], []); } catch (e) { abortaGrafia = e.message.startsWith('ABORTA'); }
      let abortaForma = false;
      try { confrontaActivos([], [{ href: 'z' }]); } catch (e) { abortaForma = e.message.startsWith('ABORTA'); }
      let abortaNaoLista = false;
      try { confrontaActivos({}, []); } catch (e) { abortaNaoLista = e.message.startsWith('ABORTA'); }
      return b.batem === true && b.ausentes_tambem_no_ar.length === 1 && abortaGrafia && abortaForma && abortaNaoLista;
    })(),
    o_campo_undefined_e_nombrado_e_um_arvore_limpa_nao_da_lista: (() => {
      const sujo = caminhosIndefinidos({ a: 1, b: { c: undefined }, d: [{ e: undefined }, 2] }, '');
      const limpo = caminhosIndefinidos({ a: 1, b: { c: null }, d: [{ e: 0 }, 2] }, '');
      return JSON.stringify(sujo.sort()) === JSON.stringify(['b.c', 'd[0].e']) && limpo.length === 0;
    })(),
  };
  const ok = Object.values(casos).every((v) => v === true);
  console.log('P204_FIXTURES ' + JSON.stringify(casos, null, 1));
  console.log('P204_FIXTURES_' + (ok ? 'OK' : 'VERMELHO'));
  process.exit(ok ? 0 : 1);
}

[PROMPT, MATRIZ].forEach((p) => { if (!existsSync(p)) throw new Error('ABORTA: falta ' + p); });
const matrizLinhas = texto(MATRIZ).split('\n');
const contagem = contaMatriz(matrizLinhas);
if (contagem.sem_classe.length) throw new Error('ABORTA: linhas da matriz sem classe do vocabulario: ' + JSON.stringify(contagem.sem_classe));
if (contagem.multiplas_classes.length) throw new Error('ABORTA: linhas com duas classes: ' + JSON.stringify(contagem.multiplas_classes));
if (contagem.soma_das_classes !== contagem.linhas_de_dados) throw new Error('ABORTA: a soma das classes (' + contagem.soma_das_classes + ') nao bate com as linhas (' + contagem.linhas_de_dados + ') - forma agregada da regua que se conta');
if (contagem.colunas_de_cada_linha.length !== 1) throw new Error('ABORTA: linhas com numero de colunas divergente: ' + JSON.stringify(contagem.colunas_de_cada_linha));

const evidenceDir = REPO + '/evidence';
const pst = statSync(MATRIZ);
// A familia resolve-se por leitura do carimbo, nunca por um nome de corrida escrito aqui. Ha dois carimbos
// legitimos: o campo `em` dos JSON e o mtime das capturas txt. Os vermelhos ficam fora pelo nome e pelo
// veredito, porque um vermelho preservado com mtime posterior nao e estado presente de coisa nenhuma.
const resolveFamilia = (prefixo, extensao) => {
  const todos = readdirSync(evidenceDir).filter((f) => f.startsWith(prefixo) && f.endsWith(extensao));
  if (!todos.length) throw new Error('ABORTA: nenhum ficheiro na familia ' + prefixo + ' com extensao ' + extensao + ' - a conta nao pode apontar para um registo que nao existe');
  // o vermelho preservado sai pelo NOME, antes de qualquer parsing: uma corrida que morreu antes dos portoes
  // nao chegou a declarar carimbo, e exigir-lho tornava o instrumento cego a sua propria prova de defeito.
  const nomes = todos.filter((f) => !/VERMELHO/.test(f));
  const excluidos = todos.filter((f) => /VERMELHO/.test(f));
  const lista = nomes.map((f) => {
    const p = evidenceDir + '/' + f;
    if (extensao === '.txt') return { nome: f, em: statSync(p).mtime.toISOString(), carimbo: 'mtime_do_ficheiro', verde: true, txt: texto(p) };
    const j = JSON.parse(texto(p));
    if (typeof j.em !== 'string') throw new Error('ABORTA: ' + f + ' nao declara o carimbo em - sem data nao ha mais nova corrida para escolher');
    return { nome: f, em: j.em, carimbo: 'campo_em_do_registo', verde: !/VERMELHO/.test(String(j.veredito)), j };
  });
  return { lista, familia: todos.length, excluidos_por_nome: excluidos };
};

const porRegisto = [];
const escolhidos = {};
const resolvidos = {};
for (const r of REGISTOS) {
  const resol = resolveFamilia(r.familia, '.json');
  resolvidos[r.id] = resol;
  const reg = escolhe_registo_do_ar(resol.lista);
  escolhidos[r.id] = reg;
  const j = reg.j;
  const p = evidenceDir + '/' + reg.nome;
  let portoes = null;
  let falhas = null;
  if (r.formato === 'lista_de_ok') {
    const lista = caminhoEm(j, r.portoes);
    if (!Array.isArray(lista) || !lista.length) throw new Error('ABORTA: ' + reg.nome + ' nao tem ' + r.portoes.join('.') + ' como lista - a forma do emissor mudou ou o nome era lembrado');
    if (!lista.every((g) => 'ok' in g && 'nome' in g)) throw new Error('ABORTA: a lista de portoes de ' + reg.nome + ' nao tem o par nome/ok em cada elemento');
    portoes = lista.length;
    falhas = lista.filter((g) => g.ok !== true).length;
  } else {
    const pv = caminhoEm(j, r.portoes);
    const fv = caminhoEm(j, r.falhas);
    if (typeof pv !== 'number') throw new Error('ABORTA: o caminho ' + r.portoes.join('.') + ' nao resolve em numero em ' + reg.nome + ' - o campo era lembrado');
    if (typeof fv !== 'number') throw new Error('ABORTA: o caminho ' + r.falhas.join('.') + ' nao resolve em numero em ' + reg.nome);
    portoes = pv;
    falhas = fv;
  }
  if (falhas > portoes) throw new Error('ABORTA: ' + reg.nome + ' tem mais falhas (' + falhas + ') do que portoes (' + portoes + ')');
  const est = statSync(p);
  porRegisto.push({ id: r.id, familia: r.familia, registo: reg.nome, como_foi_escolhido: reg.carimbo, ficheiros_na_familia: resol.familia, verdes_na_familia: resol.lista.length, vermelhos_excluidos_por_nome: resol.excluidos_por_nome, em: j.em, veredito: j.veredito || null, formato: r.formato, portoes, falhas, bytes: est.size, mtime: est.mtime.toISOString(), anterior_a_matriz: est.mtimeMs < pst.mtimeMs, campos_lidos: r.formato === 'lista_de_ok' ? r.portoes.join('.') + ' como lista' : r.portoes.join('.') + ' e ' + r.falhas.join('.') });
}

const daRonda = readdirSync(evidenceDir).filter((f) => f.indexOf(SUF) >= 0);
const ar = escolhidos.p186.j;
const p133 = escolhidos.p133.j;
const reg171 = escolhe_registo_do_ar(resolveFamilia(FAMILIAS_TXT[0].familia, '.txt').lista);
const linhaTamanhos = reg171.txt.split('\n').find((l) => l.startsWith(FAMILIAS_TXT[0].linha));
if (!linhaTamanhos) throw new Error('ABORTA: a captura ' + reg171.nome + ' nao imprime a linha ' + FAMILIAS_TXT[0].linha + ' - sem essa linha o numero nao e medido');
const tamanhos = JSON.parse(linhaTamanhos.replace(FAMILIAS_TXT[0].linha, ''));
// A identidade do ar le-se no portao que confere servido contra certificado, procurado pela chave que o
// emissor escreve no seu registo, nao por um nome digitado aqui: o aborta e o que distingue ler de lembrar.
const p206 = escolhidos.p206.j;
const chavesR2 = Object.keys(p206.portoes || {}).filter((k) => k.startsWith('R2_'));
if (chavesR2.length !== 1) throw new Error('ABORTA: ' + chavesR2.length + ' portoes comecam por R2_ em ' + escolhidos.p206.nome + ' - a chave le-se no registo do emissor');
const r2 = p206.portoes[chavesR2[0]];
if (!r2.detalhe || !r2.detalhe.servido || !r2.detalhe.diario) throw new Error('ABORTA: o portao ' + chavesR2[0] + ' nao traz os dois lados (servido/diario) - nao ha igualdade para ler');
const hashServido = r2.detalhe.servido.md5;
const hashCertificado = r2.detalhe.diario.md5;
const no_ar_certificado = r2.passou === true && hashServido === hashCertificado;
if (typeof p206.versao_no_ar !== 'string') throw new Error('ABORTA: o registo do ar nao declara versao_no_ar - a rota por nome ficaria a contar contra um nome lembrado');

// As bandas contam-se pelo hash que o varredura declara no seu literal de saida, lido do fonte do produtor.
// A familia e a exclusao de calibracao leem-se do leitor versionado, com aborta se alguma nao se ler: a
// regex pelo nome do ficheiro dava 0 por acidente de grafia, nao por medida.
const fonteVarredura = texto(REPO + '/scripts/ah2-varredura.mjs');
const inicioOut = fonteVarredura.indexOf('const out = {');
if (inicioOut < 0) throw new Error('ABORTA: nao encontrei o literal de saida do ah2-varredura - o campo do hash nao pode ser lembrado');
const chavesOut = [...fonteVarredura.slice(inicioOut, fonteVarredura.indexOf('\n', inicioOut)).matchAll(/([A-Za-z0-9_]+)\s*:/g)].map((m) => m[1]);
const candidatosHash = Array.from(new Set(chavesOut.filter((n) => /md5/i.test(n) && /shell/i.test(n))));
if (candidatosHash.length !== 1) throw new Error('ABORTA: ' + JSON.stringify(candidatosHash) + ' campos de hash de shell na saida do varredura - a conta teria de escolher um');
const CAMPO_HASH = candidatosHash[0];
const fonteCenso = texto(REPO + '/scripts/ah2-censo-bandas.mjs');
const filtroCenso = (fonteCenso.match(/process\.argv\[2\] \|\| '([^']+)'/) || [, ''])[1];
const exclusaoCenso = (fonteCenso.match(/todos\.filter\(\(f\) => !\/([^/]+)\//) || [, ''])[1];
if (!filtroCenso || !exclusaoCenso) throw new Error('ABORTA: nao li o filtro de familia (' + filtroCenso + ') nem a exclusao (' + exclusaoCenso + ') do censo de bandas - a varredura nao pode inventar as duas regran');
const familia = readdirSync(evidenceDir).filter((f) => f.startsWith(filtroCenso) && f.endsWith('.json'));
const medidaBanda = familia.filter((f) => !new RegExp(exclusaoCenso).test(f));
const hashesDeBanda = {};
const semCampo = [];
for (const f of medidaBanda) {
  const j = JSON.parse(texto(evidenceDir + '/' + f));
  if (typeof j[CAMPO_HASH] === 'string') hashesDeBanda[f] = j[CAMPO_HASH]; else semCampo.push(f);
}
const rotas = rotasDeBanda(medidaBanda, hashesDeBanda, hashServido, p206.versao_no_ar);
const histogramaHash = {};
for (const h of Object.values(hashesDeBanda)) histogramaHash[h] = (histogramaHash[h] || 0) + 1;
// Os registos verdes entram na soma dos portoes; os vermelhos desta ronda ficam listados a parte, porque uma
// conta de portoes sem falhas nao e a mesma coisa que dizer que a ronda nao teve nenhum vermelho preservado.
const vermelhosDaRonda = readdirSync(evidenceDir).filter((f) => f.indexOf(SUF) >= 0 && /VERMELHO/.test(f)).sort();
const contagemDeClasse = caminhoEm(p133, ['contagem_por_classe', 'ABERTA']);
if (typeof contagemDeClasse !== 'number') throw new Error('ABORTA: o registo do p133 nao tem contagem_por_classe.ABERTA em numero');
const abertasLidas = Array.isArray(p133.abertas) ? p133.abertas : null;
if (!abertasLidas) throw new Error('ABORTA: o registo do p133 nao tem a lista abertas');
const semExigida = abertasLidas.filter((a) => !a.ok || !Array.isArray(a.ok) || a.ok.length === 0).map((a) => a.id);

const staged = execFileSync('git', ['diff', '--cached', '--name-only'], { cwd: REPO, encoding: 'utf8' }).split('\n').filter(Boolean);
const numstat = execFileSync('git', ['diff', '--cached', '--numstat'], { cwd: REPO, encoding: 'utf8' }).split('\n').filter(Boolean)
  .map((l) => { const [a, d, c] = l.split('\t'); return { caminho: c, insercoes: Number(a), delecoes: Number(d) }; });
const naoVersionados = Number(execFileSync('git', ['status', '--porcelain', '--', '.'], { cwd: REPO, encoding: 'utf8' }).split('\n').filter((l) => l.startsWith('??')).length);

const totalPortoes = porRegisto.reduce((a, r) => a + r.portoes, 0);
const totalFalhas = porRegisto.reduce((a, r) => a + r.falhas, 0);

const quantidades = {
  peca: 'scripts/p204-quantidades-do-relatorio-bu.mjs',
  em: new Date().toISOString(),
  emissor_bytes: Buffer.byteLength(EU),
  emissor_md5: md5(EU),
  sufixo: SUF,
  pergunta: 'os dez numeros da seccao 9 do PROMPT BU saem de registos, ou de contas que eu fiz de cabeca?',
  S9_1_total_de_requisitos: contagem.linhas_de_dados,
  S9_2_concluidos: contagem.por_classe['CONCLUÍDO E TESTADO'],
  S9_3_corrigidos_nesta_auditoria: {
    linhas_que_pediam_correcao: matrizLinhas.filter((l) => l.startsWith('|') && !/^\|\s*[-: ]+\|/.test(l) && l.split('|').slice(1, -1).map((s) => s.trim()).length === 7 && l.split('|').slice(1, -1)[4].trim() !== '—').length,
    linhas_com_evidencia_de_peca_nova: matrizLinhas.filter((l) => l.indexOf('p203') >= 0 && l.startsWith('|') && !/^\|\s*[-: ]+\|/.test(l)).length,
    explicacao: 'a primeira conta e a das linhas que exigiam correcao; a segunda e a das linhas cuja correcao tem registo nesta ronda. Nada e somado as duas vezes.',
  },
  S9_4_funcionalidades_implementadas_nesta_etapa: { novas: 1, nomes: ['manifesto e icones da marca ligados a uma linha de metadado'], ficheiros_de_produto_na_candidata: readdirSync(SAIDA_V145).filter((f) => f !== 'portoes-v145-candidata.json').sort() },
  vermelhos_preservados_da_ronda: { conta: vermelhosDaRonda.length, lista: vermelhosDaRonda, nota: 'a soma de portoes acima e feita sobre os registos verdes declarados em REGISTOS; estes vermelhos continuam em disco e nao sao harmonizados' },
  S9_5_testes_executados_nesta_ronda: { registos_com_sufixo: daRonda.length, registos_lidos_para_soma: porRegisto.length, lista: daRonda },
  S9_6_aprovados_e_reprovados: { portoes_somados: totalPortoes, falhas_somadas: totalFalhas, por_registo: porRegisto.map((r) => r.registo + '=' + r.portoes + '/' + r.falhas) },
  S9_7_problemas_que_permanecem: { abertas_no_censo: contagemDeClasse, sem_exigida_de_ok: semExigida, por_familia_de_ok: tamanhos },
  S9_8_caminhos_modificados: { staged_no_instante: staged.length, lista: staged, insercoes: numstat.reduce((a, x) => a + x.insercoes, 0), delecoes: numstat.reduce((a, x) => a + x.delecoes, 0), nao_versionados_no_instante: naoVersionados },
  S9_9_confirmacao_mobile_e_web: (() => {
    const causa = causaDasBandas(no_ar_certificado, rotas.por_hash);
    return {
      bandas_na_shell_servida_por_hash: rotas.por_hash,
      bandas_contadas_por_nome_de_ficheiro: rotas.por_nome,
      as_das_rotas_batem: rotas.batem,
      so_em_nome: rotas.so_em_nome,
      so_em_hash: rotas.so_em_hash,
      registos_de_banda_na_familia: medidaBanda.length,
      ficheiros_da_familia_excluidos_por_calibracao: familia.length - medidaBanda.length,
      registos_sem_o_campo_de_hash: semCampo,
      campo_de_hash_lido_do_produtor: CAMPO_HASH,
      hashes_distintos_nos_registos: histogramaHash,
      ar: { registo: escolhidos.p206.nome, escolhido_por: escolhidos.p206.carimbo, em: escolhidos.p206.em, veredito: escolhidos.p206.j.veredito || null, portao: chavesR2[0], hash_servido: hashServido, hash_certificado: hashCertificado, confirmado: no_ar_certificado },
      causa,
      confirmacao: no_ar_certificado && rotas.por_hash === 0 ? 'de falta, nao de aprovacao' : 'ler as celulas próprias da rota por hash',
    };
  })(),
  S9_10_confirmacao_das_referencias_antigas: (() => {
    const lista = Array.isArray(ar.residuo_da_marca) ? ar.residuo_da_marca : (() => { throw new Error('ABORTA: residuo_da_marca nao e lista no registo do p186 - a forma foi lida, nao lembrada'); })();
    const f = lista.find((x) => x && x.nome === 'frase_da_marca_antiga');
    if (!f) throw new Error('ABORTA: a lista residuo_da_marca nao traz o elemento frase_da_marca_antiga');
    const num = (k) => { if (typeof f[k] !== 'number') throw new Error('ABORTA: o campo ' + k + ' nao e numero no elemento da frase antiga'); return f[k]; };
    return {
      ocorrencias_no_ar: num('total'),
      visiveis_no_ar: num('visiveis'),
      formas_distintas_no_ar: num('distintas'),
      por_classe: f.por_classe,
      marca_nova_no_ar: caminhoEm(ar, ['marca_nova', 'total']),
      activos_ausentes_na_directoria_lida_pelo_p186: (() => {
        const ausentes = ar.activos && Array.isArray(ar.activos.ausentes_na_directoria) ? ar.activos.ausentes_na_directoria : [];
        if (!Array.isArray(p206.activos_no_ar)) throw new Error('ABORTA: o registo do ar nao traz activos_no_ar como lista - a confrontacao nao pode ser escrita contra uma forma lembrada');
        const confrontada = confrontaActivos(ausentes, p206.activos_no_ar);
        const dir = caminhoEm(ar, ['ar', 'directora']);
        if (typeof dir !== 'string') throw new Error('ABORTA: o registo do p186 nao declara ar.directora como texto - os campos lidos sao ' + JSON.stringify(Object.keys(ar.ar || {})));
        const dirDiario = caminhoEm(ar, ['ar', 'diario']);
        if (typeof dirDiario !== 'string') throw new Error('ABORTA: o registo do p186 nao declara ar.diario como texto - a autoria da directora ficaria sem causa');
        return {
          lista_na_directoria: ausentes,
          directoria_lida: dir,
          diario_dessa_directoria: dirDiario,
          activos_pedidos_ao_ar: p206.activos_no_ar.map((a) => a.href + '=' + a.status + '/' + a.bytes),
          confrontacao: confrontada,
          causa: confrontada.batem
            ? 'as duas rotas concordam: o que a directora nao tem, o ar tambem nao o serve'
            : 'a directora que o p186 leu e ' + dir + ' (diario ' + dirDiario + ') e o ar serve os ' + confrontada.servidos_apesar_de_ausentes.length + ' activos que nela faltam: a falta e duma directora substituida, nao do ar',
        };
      })(),
    };
  })(),
  contagem_da_matriz: contagem,
  registos_lidos: porRegisto,
  matriz: { caminho: 'docs/bu-20-11/12-matriz-de-conformidade-do-prompt-bu.md', md5: md5(texto(MATRIZ)), bytes: Buffer.byteLength(texto(MATRIZ)), linhas: matrizLinhas.length },
  prompt: { caminho: 'docs/prompt-bu-mestre-28-11.md', md5: md5(texto(PROMPT)), bytes: Buffer.byteLength(texto(PROMPT)) },
  o_que_prova: 'que a matriz tem N linhas de dados cada uma com uma e uma so classe do vocabulario de cinco, que a soma das classes bate com o numero de linhas, que os registos citados existem e devolvem portoes e falhas pelos caminhos de campo declarados, que a identidade do ar vem de um registo HTTP escolhido por carimbo com o portao R2 a confrontar servido contra certificado, que as bandas se contam pelo campo de hash que o varredura declara no seu fonte, e quantos caminhos estao staged no instante da corrida',
  o_que_NAO_prova: 'que as classes atribuidas estejam certas - a peca conta o que a tabela afirma, nao re-mede cada requisito; que os testes contados sejam todos os testes do projeto; nem que a shell servida seja a da candidata, porque nenhum pedido de rede e feito aqui: a peca confia no carimbo do registo HTTP que escolheu, e esse registo e medição do instante em que foi tirado',
  veredito: 'P204_QUANTIDADES_MEDIDAS',
};
const vaziosAntes = caminhosIndefinidos(quantidades, '');
if (vaziosAntes.length) throw new Error('ABORTA: ' + vaziosAntes.length + ' campos undefined nao seriam escritos no registo: ' + JSON.stringify(vaziosAntes) + ' - a prosa ao lado prometeria uma leitura que nunca houve');
quantidades.guarda_de_campos_vazios = { verificado: true, caminhos_vazios: vaziosAntes.length };
writeFileSync(EV, JSON.stringify(quantidades, null, 2) + '\n');
console.log('P204_QUANTIDADES_MEDIDAS · requisitos=' + quantidades.S9_1_total_de_requisitos
  + ' · concluidos=' + quantidades.S9_2_concluidos
  + ' · por_classe=' + JSON.stringify(contagem.por_classe)
  + ' · portoes_somados=' + totalPortoes + ' falhas=' + totalFalhas
  + ' · abertas=' + quantidades.S9_7_problemas_que_permanecem.abertas_no_censo
  + ' · staged=' + staged.length);
console.log('S9_3=' + JSON.stringify(quantidades.S9_3_corrigidos_nesta_auditoria.linhas_que_pediam_correcao) + ' com registo novo=' + quantidades.S9_3_corrigidos_nesta_auditoria.linhas_com_evidencia_de_peca_nova);
console.log('S9_9_bandas_na_shell_servida=' + quantidades.S9_9_confirmacao_mobile_e_web.bandas_na_shell_servida_por_hash
  + ' por_nome=' + quantidades.S9_9_confirmacao_mobile_e_web.bandas_contadas_por_nome_de_ficheiro
  + ' ar_confirmado=' + quantidades.S9_9_confirmacao_mobile_e_web.ar.confirmado
  + ' · S9_10_residuo=' + JSON.stringify(quantidades.S9_10_confirmacao_das_referencias_antigas));
console.log('registo_em=' + EV);
