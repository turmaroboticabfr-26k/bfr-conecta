// Alvo de DDL por polaridade: das linhas abertas que o p133 agrupa em "OK de aplicacao de DDL", quantas
// devem a familia a uma ocorrencia NEGADA do gatilho. So leitura: le o registo do p133, o fonte do produtor
// (de onde tira a regex do gatilho, em vez de a re-dactilografar) e o ledger que o proprio registo nomeia.
// Nenhuma escrita no banco, nenhuma candidata escrita ou aplicada.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { resolve as resolvePath } from 'node:path';

const REPO = 'C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta';
const SELF = process.argv.includes('--selfteste');
const SUF = process.env.P349_SUF;
if (!SELF && !SUF) throw new Error('ABORTA: P349_SUF e obrigatorio (nome do registo nesta corrida)');
const OUT = SUF ? REPO + '/evidence/p349-polaridade-do-gatilho-de-ddl-' + SUF + '.json' : null;
if (OUT && existsSync(OUT)) throw new Error('ABORTA: o registo ja existe, nao me sobrescrevo: ' + OUT);

const REG = process.argv.find((a) => a.endsWith('.json'));
if (!REG) throw new Error('ABORTA: argv = caminho do registo do p133 (.json); sem default para que a cifra citada tenha sempre uma fonte nomeada');
const REG_ABS = REG.replace(/\\/g, '/').startsWith(REPO) ? REG.replace(/\\/g, '/') : REPO + '/' + REG.replace(/\\/g, '/');
if (!existsSync(REG_ABS)) throw new Error('ABORTA: o registo nomeado nao existe em disco: ' + REG_ABS);
const p133 = JSON.parse(readFileSync(REG_ABS, 'utf8'));

// Proveniencia: o caminho do produtor e o do ledger leem-se do registo, nunca de memoria.
if (!p133.peca) throw new Error('ABORTA: o registo nao traz o campo peca; nao sei de que fonte ler o gatilho');
if (!p133.fontes || !p133.fontes.ledger) throw new Error('ABORTA: o registo nao traz fontes.ledger');
// O campo `peca` do registo do p133 traz o nome base sem diretorio, e o campo `fontes.ledger` traz um caminho
// relativo. Resolve-se por tentativa medida: exatamente um candidato tem de existir, senao aborta com a lista.
const resolver = (declarado, onde) => {
  const base = declarado.replace(/\\/g, '/').split('/').pop();
  const candidatos = [declarado.replace(/\\/g, '/'), REPO + '/' + declarado.replace(/\\/g, '/'), REPO + '/scripts/' + base, REPO + '/docs/' + base];
  const unicos = [...new Set(candidatos.map((c) => resolvePath(c)))];
  const vivos = unicos.filter((c) => existsSync(c));
  if (vivos.length !== 1) throw new Error('ABORTA: ' + onde + ' declarado como "' + declarado + '" resolve em ' + vivos.length + ' caminhos (esperava 1): ' + JSON.stringify(unicos));
  return vivos[0].replace(/\\/g, '/');
};
const FONTE = resolver(p133.peca, 'a fonte do produtor');
const LEDGER = resolver(p133.fontes.ledger, 'o ledger');

// A regex do gatilho tira-se da linha do produtor que declara a familia, e compila-se: se o produtor mudar a
// regex, esta peca passa a medir com a regex nova sem que ninguem a tenha re-dactilografado.
const ALVO = 'OK de aplicacao de DDL';
const fonteTxt = readFileSync(FONTE, 'utf8');
const linhaDoGatilho = fonteTxt.split('\n').find((l) => l.includes("'" + ALVO + "'") && l.includes('/'));
if (!linhaDoGatilho) throw new Error('ABORTA: nao achei a declaracao da familia ' + ALVO + ' na fonte ' + FONTE);
const m = /\[('OK de aplicacao de DDL'),\s*\/(.+)\/([a-z]*)\]/.exec(linhaDoGatilho);
if (!m) throw new Error('ABORTA: nao consegui ler a regex do gatilho da linha: ' + linhaDoGatilho.trim());
const GATILHO = new RegExp(m[2], m[3] + 'g');
const GATILHO_LIDO = { linha_na_fonte: fonteTxt.split('\n').indexOf(linhaDoGatilho) + 1, regex: m[2], flags: m[3] };

// Janela: no corpus da familia do alvo toda negacao contada COBRE o token (as frases de negacao dizem a
// palavra que negam), por isso a sua distancia medida e zero e a janela abaixo nao e o que as decide. Ela
// governa a outra forma, a negacao que acaba antes do gatilho. A peca procura ate JANELA_LONGA e da
// VERMELHO se alguma cair entre as duas; o fixture negacao_longe e o que da positivo a essa classe.
const JANELA = 80;
const JANELA_LONGA = 400;
const NEGACOES = [
  { padrao: 'nao precisa de DDL', re: /n[aã]o precisa de DDL/i, fixture: 'e nao precisa de DDL nenhuma' },
  { padrao: 'nem precisa de DDL', re: /nem precisa de DDL/i, fixture: 'nao escreve no banco nem precisa de DDL' },
  { padrao: 'nao escreve no banco', re: /n[aã]o escreve no banco/i, fixture: 'a ferramenta nao escreve no banco' },
  { padrao: '0 DDL', re: /0 DDL/, fixture: 'nada mudou: 0 DDL, 0 deploy' },
  { padrao: 'nada nesta linha e DDL', re: /Nada nesta linha [ée] DDL/i, fixture: 'Nada nesta linha é DDL pendente' },
];

// Presenca de vocabulario e outra prédica de «esta negacao foi a mais proxima duma ocorrencia»: um padrao
// pode viver na celula sem nunca ser a mais proxima. O portao so julga a primeira; a segunda e um campo.
const padroesNaCelula = (texto) => NEGACOES.filter((n) => new RegExp(n.re.source, n.re.flags).test(deplica(texto))).map((n) => n.padrao);

const linhas = (p133.abertas || []).filter((a) => (a.ok || []).some((o) => o.exigido === ALVO)).map((a) => a.id);
const ledgerLinhas = readFileSync(LEDGER, 'utf8').split('\n');
// O ledger tem mais do que uma tabela, e em duas delas a primeira celula comeca pelo mesmo id: a linha de
// detalhe `| PEN-22 (higiene de grant) |` e a linha composta `| PEN-29 x PEN-31 |`. Uma vara por prefixo do
// id apanhava as duas e a peca abortava. A forma da linha do produtor e lida da fonte, tal como o gatilho:
// a predicado que escolhe as linhas, o numero de colunas exigido e o escape das plicas.
const linhaDasRows = fonteTxt.split('\n').find((l) => l.trim().startsWith('const rows = linhas.filter'));
if (!linhaDasRows) throw new Error('ABORTA: nao li do produtor o filtro das linhas do ledger');
const mr = /=> (\/.*\/)\.test/.exec(linhaDasRows);
if (!mr) throw new Error('ABORTA: nao consegui extrair a regex do filtro de linhas: ' + linhaDasRows.trim());
const ROWS = new RegExp(mr[1].slice(1, -1));
const linhaDasColunas = fonteTxt.split('\n').find((l) => l.includes('if (c.length !== '));
const mc = /c\.length !== (\d+)/.exec(linhaDasColunas || '');
if (!mc) throw new Error('ABORTA: nao li do produtor o numero de colunas exigido a uma linha do ledger');
const COLUNAS = Number(mc[1]);
const linhaDoEscape = fonteTxt.split('\n').find((l) => l.includes('const ESCAPADO ='));
const mes = /const ESCAPADO =\s*(.+);/.exec(linhaDoEscape || '');
if (!mes) throw new Error('ABORTA: nao li do produtor a definicao de ESCAPADO');
// ESCAPADO e uma STRING no produtor (a plica escapada), nao um regex: split(string). O codigo do traco e o
// texto sao lidos da expressao da fonte; se a forma mudar, a peca aborta em vez de reimprimir o valor a mao.
const me = /String\.fromCharCode\((\d+)\)\s*\+\s*'([^']*)'/.exec(mes[1]);
if (!me) throw new Error('ABORTA: a definicao de ESCAPADO nao tem a forma que a peca sabe ler: ' + mes[1]);
const ESCAP = String.fromCharCode(Number(me[1])) + me[2];
const celulas = (t) => t.split(ESCAP).join('@@').split('|');
GATILHO_LIDO.filtro_de_linhas_lido_do_produtor = { regex: mr[1], colunas_exigidas: COLUNAS, escape_na_fonte: me[0], codepoint: Number(me[1]) };
const celulaDe = (id) => {
  const hits = ledgerLinhas.map((t, i) => ({ t, i }))
    .filter((x) => ROWS.test(x.t) && celulas(x.t).length === COLUNAS && celulas(x.t)[1].trim() === id);
  if (hits.length !== 1) throw new Error('ABORTA: ' + id + ' tem ' + hits.length + ' linhas na tabela do produtor, esperava exatamente 1');
  // O produtor julga a celula do Estado (c[5]) e nao a linha toda: julgar a linha contava o titulo e os
  // caminhos citados, que e o dobro do que a familia do p133 ve. Medido: PEN-37 dava 22 ocorrencias na linha
  // e da 5 na celula.
  return { texto: celulas(hits[0].t)[5].trim().replace(/\s+/g, ' '), linha: hits[0].i + 1 };
};
GATILHO_LIDO.celula_julgada = 'a quinta celula (c[5]), igual ao produtor';

// --- regra pura, com fixture nos dois sentidos -------------------------------------------------------------
// O produtor conta o gatilho na celula com as plicas neutras: um caminho citado entre backticks nao e um
// pedido de DDL. A neutralizacao preserva o comprimento, por isso as distancias continuam as do texto.
const deplica = (t) => t.replace(/`[^`]*`/g, (s) => ' '.repeat(s.length));
const polaridade = (celulaBruta) => {
  const celula = deplica(celulaBruta);
  const spans = ((celulaBruta.match(/`[^`]*`/g) || []).length);
  const g = new RegExp(GATILHO.source, GATILHO.flags);
  let mm;
  const ocorrencias = [];
  while ((mm = g.exec(celula)) !== null) {
    const fim = mm.index + mm[0].length;
    const inicioJanela = Math.max(0, mm.index - JANELA_LONGA);
    const janela = celula.slice(inicioJanela, Math.min(celula.length, mm.index + JANELA_LONGA));
    let maisProxima = null;
    for (const n of NEGACOES) {
      const r2 = new RegExp(n.re.source, n.re.flags.includes('g') ? n.re.flags : n.re.flags + 'g');
      let k;
      while ((k = r2.exec(janela)) !== null) {
        const ini = k.index + inicioJanela;
        const acaba = ini + k[0].length;
        // Duas formas legitimas de negar: a frase da negacao COBRE o token (nao precisa de DDL contem o DDL)
        // ou acaba antes dele, dentro da janela. Uma negacao so depois do gatilho nao nega nada.
        const cobre = ini < fim && acaba > mm.index;
        if (!cobre && acaba > mm.index) continue;
        const distancia = cobre ? 0 : mm.index - ini;
        if (!maisProxima || distancia < maisProxima.distancia) maisProxima = { padrao: n.padrao, distancia, cobre_o_token: cobre };
      }
    }
    ocorrencias.push({
      pos: mm.index,
      trecho: celula.slice(mm.index, mm.index + 40),
      negacao_mais_proxima: maisProxima,
      negada: !!maisProxima && maisProxima.distancia <= JANELA,
      negacao_fora_da_janela: !!maisProxima && maisProxima.distancia > JANELA,
    });
  }
  return {
    spans_neutralizadas: spans,
    ocorrencias: ocorrencias.length,
    negadas: ocorrencias.filter((o) => o.negada).length,
    afirmadas: ocorrencias.filter((o) => !o.negada).length,
    negacoes_fora_da_janela: ocorrencias.filter((o) => o.negacao_fora_da_janela).length,
    distancia_maxima_de_negacao: ocorrencias.filter((o) => o.negada).reduce((s, o) => Math.max(s, o.negacao_mais_proxima.distancia), 0),
    detalhe: ocorrencias,
    classe: ocorrencias.length === 0 ? 'SEM_GATILHO' : ocorrencias.every((o) => o.negada) ? 'SO_NEGACAO_NO_GATILHO' : 'GATILHO_AFFIRMADO_NO_TEXTO',
  };
};

const TESTES = [];
const T = (nome, obtido, esperado) => TESTES.push({ nome, ok: JSON.stringify(obtido) === JSON.stringify(esperado), obtido, esperado });
const FIXTURES = [
  { id: 'so_negacao', texto: '| PEN-99 | x | y | z | w | v | e escrita no produto, logo nao precisa de DDL nenhuma. |', classe: 'SO_NEGACAO_NO_GATILHO', negadas: 1, afirmadas: 0 },
  { id: 'gatilho_affirmado', texto: '| PEN-98 | x | y | z | w | v | o fecho e DDL (`scripts/x-ddl-candidata.sql`) e pede OK. |', classe: 'GATILHO_AFFIRMADO_NO_TEXTO', negadas: 0, afirmadas: 1 },
  { id: 'negacao_longe', texto: '| PEN-97 | x | y | z | w | v | nao precisa de DDL ' + 'z'.repeat(300) + ' e o fecho e DDL. |', classe: 'GATILHO_AFFIRMADO_NO_TEXTO', negadas: 1, afirmadas: 1, fora: 1 },
  { id: 'so_em_plica', texto: '| PEN-95 | x | y | z | w | v | o remendo esta em `scripts/ah2-ddl-candidata.sql` e pede publica. |', classe: 'SEM_GATILHO', negadas: 0, afirmadas: 0, spans: 1 },
  { id: 'sem_gatilho', texto: '| PEN-96 | x | y | z | w | v | so publicacao aqui. |', classe: 'SEM_GATILHO', negadas: 0, afirmadas: 0 },
];
for (const f of FIXTURES) {
  const r = polaridade(f.texto);
  T('fixture_' + f.id + '_classe', r.classe, f.classe);
  T('fixture_' + f.id + '_negadas', r.negadas, f.negadas);
  T('fixture_' + f.id + '_afirmadas', r.afirmadas, f.afirmadas);
  if (f.fora !== undefined) T('fixture_' + f.id + '_fora_da_janela', r.negacoes_fora_da_janela, f.fora);
  if (f.spans !== undefined) T('fixture_' + f.id + '_spans_neutralizadas', r.spans_neutralizadas, f.spans);
}
// Os dois sentidos da prédica de presenca: a vara tem de ver a negacao na celula e ter de a ignorar quando
// ela vive dentro duma plica, senao o portao de vocabulario nao tem negativo possivel.
T('positivo_presenca_na_celula', padroesNaCelula('escreve no produto, logo nao precisa de DDL nenhuma').includes('nao precisa de DDL'), true);
T('negativo_presenca_dentro_da_plica', padroesNaCelula('o caminho esta em `scripts/nao precisa de DDL.sql`').includes('nao precisa de DDL'), false);
T('positivo_presenca_do_zero_ddl', padroesNaCelula('nada mudou: 0 DDL, 0 deploy').includes('0 DDL'), true);
for (const n of NEGACOES) T('fixture_negacao_' + n.padrao.replace(/ /g, '_'), n.re.test(n.fixture), true);

// --- corrida no corpus ------------------------------------------------------------------------------------
const sqlVersionados = execFileSync('git', ['ls-files', '--', '*.sql'], { cwd: REPO, encoding: 'utf8' }).trim().split('\n').filter(Boolean);
const resultados = [];
for (const id of linhas) {
  const c = celulaDe(id);
  const p = polaridade(c.texto);
  const tokenRe = new RegExp('(?:^|[^a-z0-9])pen-?0*' + String(Number(id.split('-')[1])) + '(?![0-9])', 'i');
  const caminhos = sqlVersionados.filter((s) => tokenRe.test(s));
  resultados.push({ id, linha_no_ledger: c.linha, ...p, padroes_na_celula: padroesNaCelula(c.texto), caminhos_sql_que_carregam_o_numero: caminhos });
}
// As tres classes imprimem-se mesmo quando vazias: uma classe vazia e um resultado, nao um ramo morto.
const porClasse = { SEM_GATILHO: 0, SO_NEGACAO_NO_GATILHO: 0, GATILHO_AFFIRMADO_NO_TEXTO: 0 };
for (const r of resultados) porClasse[r.classe]++;

// Cada padrao de negacao tem de ter positivo no corpus: sem ele, e vocabulario meu a contar como classe.
// Medido na celula desplicada (presenca), nao entre as negacoes mais proximas: a vara antiga julgava a
// segunda e dava quatro padroes «sem positivo» em corpus onde as frases se leem.
const padroesSemPositivo = NEGACOES.filter((n) => !resultados.some((r) => r.padroes_na_celula.includes(n.padrao))).map((n) => n.padrao);
const padroesNuncaMaisProxima = NEGACOES.filter((n) => !resultados.some((r) => r.detalhe.some((o) => o.negacao_mais_proxima && o.negacao_mais_proxima.padrao === n.padrao))).map((n) => n.padrao);

const GATES = [];
const gate = (nome, obtido, esperado) => GATES.push({ nome, ok: JSON.stringify(obtido) === JSON.stringify(esperado), obtido, esperado });
const falhasDeTeste = TESTES.filter((t) => !t.ok).map((t) => t.nome);
gate('selftestes_verdes', falhasDeTeste, []);
gate('cada_padrao_de_negacao_tem_positivo_no_corpus', padroesSemPositivo, []);
gate('nenhuma_negacao_ficou_fora_da_janela_sem_ser_contada', resultados.filter((r) => r.negacoes_fora_da_janela > 0).map((r) => r.id), []);
gate('toda_linha_com_so_negacao_tem_a_sua_unica_ocorrencia_negada', resultados.filter((r) => r.classe === 'SO_NEGACAO_NO_GATILHO' && r.negadas !== r.ocorrencias).map((r) => r.id), []);
gate('nenhuma_linha_fica_com_classe_fora_do_conjunto_declarado', resultados.filter((r) => !Object.prototype.hasOwnProperty.call(porClasse, r.classe)).map((r) => r.id + ':' + r.classe), []);

const emissor = readFileSync(process.argv[1], 'utf8');
const reg = {
  peca: 'scripts/p349-polaridade-do-gatilho-de-ddl.mjs',
  em: new Date().toISOString(),
  emissor_bytes: Buffer.byteLength(emissor, 'utf8'),
  emissor_md5: createHash('md5').update(emissor).digest('hex'),
  registo_p133_lido_de: REG_ABS.replace(REPO + '/', ''),
  ledger_lido_de: LEDGER.replace(REPO + '/', ''),
  gatilho_lido_do_produtor: GATILHO_LIDO,
  alvo: ALVO,
  janela_de_negacao: JANELA,
  janela_longa_de_procura: JANELA_LONGA,
  sql_versionados_no_indice: sqlVersionados.length,
  linhas_na_familia: linhas.length,
  por_classe: porClasse,
  padroes_de_negacao: NEGACOES.map((n) => n.padrao),
  padroes_sem_positivo_no_corpus: padroesSemPositivo,
  padroes_que_nunca_sao_a_negacao_mais_proxima: padroesNuncaMaisProxima,
  linhas: resultados.map(({ detalhe, ...r }) => r),
  janelas_por_linha: Object.fromEntries(resultados.map((r) => [r.id, r.detalhe.map((d) => ({ pos: d.pos, negada: d.negada, distancia: d.negacao_mais_proxima ? d.negacao_mais_proxima.distancia : null, padrao: d.negacao_mais_proxima ? d.negacao_mais_proxima.padrao : null }))])),
  selftestes: { pecas: TESTES.length, falhas: falhasDeTeste },
  portoes: GATES,
  o_que_prova: 'para cada linha aberta que o p133 agrupa em "OK de aplicacao de DDL", quantas ocorrencias do gatilho do produtor existem na celula do ledger, quantas tem uma negacao medida a ate ' + JANELA + ' caracteres antes, e quantas ficam sem nenhuma afirmacao; a regex do gatilho e a mesma do produtor porque se le do fonte dele; e o numero de caminhos .sql versionados cujo nome carrega o token inteiro da linha',
  o_que_NAO_prova: 'que um gatilho affirmado no texto signifique DDL pendente: PEN-29 e PEN-37 tem o gatilho affirmado e a DDL ja aplicada, com o catalogo vivo a prova-lo no registo do p344. Tambem nao prova que a familia do p133 esteja errada: o produtor declara que a coluna e a assinatura lexical do texto, e esta peca so mede a polaridade dessa assinatura',
};
const vermelhos = GATES.filter((g) => !g.ok);
reg.veredito = vermelhos.length ? 'P349_VERMELHO ' + GATES.filter((g) => g.ok).length + '/' + vermelhos.length : 'P349_OK ' + GATES.filter((g) => g.ok).length + '/' + vermelhos.length;

if (SELF) {
  for (const t of TESTES) if (!t.ok) console.log('SELFTESTE_FALHOU ' + t.nome + ' obtido=' + JSON.stringify(t.obtido) + ' esperado=' + JSON.stringify(t.esperado));
  console.log('P349_SELFTESTE pecas=' + TESTES.length + ' falhas=' + TESTES.filter((t) => !t.ok).length);
  process.exit(TESTES.some((t) => !t.ok) ? 1 : 0);
}

for (const g of GATES) console.log((g.ok ? 'OK   ' : 'VERM ') + g.nome + ' obtido=' + JSON.stringify(g.obtido).slice(0, 200));
console.log('LINHAS_NA_FAMILIA=' + linhas.length + ' POR_CLASSE=' + JSON.stringify(porClasse));
for (const r of resultados) console.log('  ' + r.id + ' linha=' + r.linha_no_ledger + ' occ=' + r.ocorrencias + ' neg=' + r.negadas + ' aff=' + r.afirmadas + ' classe=' + r.classe + ' sql_com_o_token=' + r.caminhos_sql_que_carregam_o_numero.length);
console.log('PADROES_SEM_POSITIVO=' + JSON.stringify(padroesSemPositivo));
writeFileSync(OUT, JSON.stringify(reg, null, 1));
console.log(reg.veredito);
console.log('REGISTO=' + OUT.replace(REPO + '/', '') + ' bytes=' + Buffer.byteLength(JSON.stringify(reg, null, 1), 'utf8'));
process.exit(vermelhos.length ? 1 : 0);
