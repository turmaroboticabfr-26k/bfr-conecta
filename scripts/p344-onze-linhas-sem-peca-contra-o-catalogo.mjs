// Ok-B em leitura: das linhas que o censo p342 conta SEM_PECA, o que mede o catalogo vivo sobre o objeto que a
// propria celula nomeia, e a classe do objeto tirada por agulhas medidas no texto do ledger. So SELECT: a peca
// conta as consultas e aborta se alguma nao for SELECT. Nenhuma escrita no banco, nenhuma candidata aplicada.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { sql } from './c2-lib.mjs';

const REPO = 'C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta';
const SUF = process.env.P344_SUF;
if (!SUF) throw new Error('ABORTA: P344_SUF e obrigatorio (nome do registo nesta corrida)');
if (process.argv[2] !== 'CORRO') throw new Error('ABORTA: passe CORRO, a peca escreve evidence/p344-*');
const OUT = REPO + '/evidence/p344-onze-linhas-sem-peca-contra-o-catalogo-' + SUF + '.json';
if (existsSync(OUT)) throw new Error('ABORTA: o registo ja existe, nao me sobrescrevo: ' + OUT);
const CENSO = REPO + '/evidence/p342-pecas-de-ddl-por-linha-sm276d.json';

const PECAS_DE_TESTE = [];
const T = (nome, dado, esperado) => {
  PECAS_DE_TESTE.push({ nome, dado, ok: JSON.stringify(dado) === JSON.stringify(esperado), esperado });
};

// --- regras puras, dirigidas por lista de casos, cada uma com o positivo provado --------------------------
// O numero da linha le-se do nome do caminho como token inteiro (pen-NN ou penNN), nunca por substring:
// 'pen5' e substring de 'pen52' e de 'p205-', o que fabrica um "tenho peca" a partir de linhas vizinhas.
const tokenCasa = (caminho, alvo) => {
  const m = /(?:^|[^a-z0-9])pen-?0*(\d+)(?![0-9])/i.exec(caminho);
  return !!m && Number(m[1]) === Number(alvo);
};
// A predica de invoker e a mesma para as duas classes; uma regex que nunca casa nada tambem da lista vazia.
const temInvoker = (opcoes) => /security_invoker=true/.test(String(opcoes));
// As classes de "esta linha nao tem objeto de banco" vem das palavras da propria celula, nao do meu
// vocabulario: cada agulha e provada a casar no corpus, e a celula sem agulha fica SEM_DECLARACAO honesta.
const AGULHAS = [
  { classe: 'OBJETO_E_O_FEIXE', re: /n[aã]o escreve no banco/i, fixture: 'a ferramenta nao escreve no banco' },
  { classe: 'OBJETO_E_O_FEIXE', re: /n[aã]o precisa de DDL/i, fixture: 'nao precisa de DDL nenhum' },
  { classe: 'OBJETO_E_O_FEIXE', re: /bundle/i, fixture: 'o bundle da candidata' },
  { classe: 'OBJETO_E_O_FEIXE', re: /no ar/i, fixture: 'a medida no ar da pagina' },
  { classe: 'BLOQUEADA_POR_DECISAO', re: /decis[aã]o do dono/i, fixture: 'a decisao do dono' },
  { classe: 'BLOQUEADA_POR_DECISAO', re: /sem essa decis[aã]o/i, fixture: 'sem essa decisao nada se executa' },
  { classe: 'DUAS_VIAS_ESCOLHA_DO_DONO', re: /escolher qual/i, fixture: 'cabe ao dono escolher qual via' },
  { classe: 'DUAS_VIAS_ESCOLHA_DO_DONO', re: /as duas continuam/i, fixture: 'as duas continuam em aberto' },
  { classe: 'BLOQUEADA_POR_PROVA_NO_NAVEGADOR', re: /no navegador/i, fixture: 'falta a prova no navegador' },
  { classe: 'BLOQUEADA_POR_PROVA_NO_NAVEGADOR', re: /testes negativos/i, fixture: 'e os testes negativos' },
  { classe: 'FECHADA_POR_CADEIA_MORTA', re: /cadeia/i, fixture: 'a cadeia desta conta esta queimada' },
  { classe: 'FECHADA_POR_CADEIA_MORTA', re: /login/i, fixture: 're-login necessario' },
];
// Uma agulha so e rama viva se casa no corpus OU no seu fixture; a que nao casa em parte nenhuma e vocabulario
// meu sem medida, e a peca aborta em vez de a deixar contar como classe possivel.
const agulhasCasadas = (celula) => {
  const achadas = [];
  for (const a of AGULHAS) { const m = a.re.exec(celula); if (m) achadas.push({ classe: a.classe, agulha: m[0] }); }
  return achadas;
};
// Uma so agulha da classe; mais de uma e dito como multiplo, nunca resolvido por ordem de tabela: a ordem
// seria a minha preferencia, nao uma propriedade da celula.
const classeDasAgulhas = (achadas) => {
  if (achadas.length === 0) return 'SEM_DECLARACAO';
  const classes = [...new Set(achadas.map((a) => a.classe))];
  return classes.length === 1 ? classes[0] : 'AGULHAS_MULTIPLAS';
};

T('token_casa_pen52_em_pen52', tokenCasa('scripts/p267-pen52-x.sql', 52), true);
T('token_nao_casa_pen5_em_pen52', tokenCasa('scripts/p205-pen52-y.sql', 5), false);
T('token_casa_pen05_com_zeros', tokenCasa('evidence/p300-pen-05-z-ddl.sql', 5), true);
T('invoker_positivo_na_forma_medida', temInvoker('security_invoker=true'), true);
T('invoker_positivo_na_forma_com_chaves', temInvoker('{security_invoker=true}'), true);
T('invoker_negativo_no_sentinela', temInvoker('(nulo)'), false);
T('invoker_negativo_com_outra_opcao', temInvoker('security_invoker=false'), false);
T('agulha_unica_da_classe', classeDasAgulhas(agulhasCasadas('o bundle da candidata')), 'OBJETO_E_O_FEIXE');
T('nenhuma_agulha_dai_sem_declaracao', classeDasAgulhas(agulhasCasadas('adicionar coluna x')), 'SEM_DECLARACAO');
T('tres_agulhas_dao_multiplo', classeDasAgulhas(agulhasCasadas('a decisao do dono e o bundle no ar')), 'AGULHAS_MULTIPLAS');
for (const a of AGULHAS) T('fixture_da_agulha_' + a.re.source, a.re.test(a.fixture), true);

// --- classifica por medicao do catalogo quando ela existe ------------------------------------------------
// O gap e medido por um predicado por linha, declarado aqui com a grandeza que julga, para o ramo de zero
// ter positivo: uma lista vazia so significa FECHADA se a mesma regex casa o exemplo de dentro da classe.
const PREDICADOS_DE_GAP = {
  'PEN-23': (m) => m.sem_security_invoker.length,
  'PEN-29': (m) => m.relclasses.filter((r) => r.regclass === 'NULL').length,
  'PEN-37': (m) => m.funcoes.filter((f) => f.graus.some((g) => g.rolname === 'anon' && g.graus !== '(nenhum)')).length,
  'PEN-53': (m) => m.cobertura_do_contrato.filter((c) => !c.na_mesa).length + m.requisitos_em_falta_no_contrato.length,
};
T('gap_positivo_pen23', PREDICADOS_DE_GAP['PEN-23']({ sem_security_invoker: ['v_a', 'v_b'] }), 2);
T('gap_zero_pen23', PREDICADOS_DE_GAP['PEN-23']({ sem_security_invoker: [] }), 0);
T('gap_positivo_pen29', PREDICADOS_DE_GAP['PEN-29']({ relclasses: [{ regclass: 'NULL' }, { regclass: 'x' }] }), 1);
T('gap_positivo_pen37', PREDICADOS_DE_GAP['PEN-37']({ funcoes: [{ graus: [{ rolname: 'anon', graus: 'EXECUTE' }] }] }), 1);
T('gap_positivo_pen53', PREDICADOS_DE_GAP['PEN-53']({ cobertura_do_contrato: [{ na_mesa: false }], requisitos_em_falta_no_contrato: [] }), 1);

// --- leituras --------------------------------------------------------------------------------------------
const censo = JSON.parse(readFileSync(CENSO, 'utf8'));
const ids = censo.linhas.filter((l) => l.caminhos_das_candidatas.length === 0 && l.caminhos_das_candidatas_alt.length === 0).map((l) => l.id);
const ledger = readFileSync(REPO + '/docs/roadmap-master.md', 'utf8').split('\n');
const arquivos = execFileSync('git', ['ls-files'], { cwd: REPO, encoding: 'utf8' }).split('\n').filter(Boolean);

let leituras = 0;
const q = async (txt) => {
  if (!/^\s*(select|with)\b/i.test(txt)) throw new Error('ABORTA: nao e SELECT: ' + txt.slice(0, 40));
  leituras++;
  return sql(txt);
};

const VISTAS = await q("select relname, coalesce(array_to_string(reloptions,','),'(nulo)') as reloptions from pg_class where relnamespace = 'public'::regnamespace and relkind in ('v','m') order by relname");
const NOMES_PEN29 = ['bfr_school_shift_settings', 'bfr_school_calendar_days', 'bfr_school_calendar_month_targets'];
const PEN29_REAL = [];
for (const n of NOMES_PEN29) PEN29_REAL.push({ nome: n, regclass: (await q("select coalesce(to_regclass('public." + n + "')::text,'NULL') as r"))[0].r });
const FUNCOES_PEN37 = ['bfr_municipal_network_totals', 'bfr_has_municipal_grant'];
const PEN37 = [];
for (const f of FUNCOES_PEN37) {
  // regprocedure exige a assinatura; o nome solto rebenta com «expected a left parenthesis». Leio a ACL da
  // funcao por aclexplode, que e o que o catalogo devolve sem eu ter de saber os argumentos.
  const rr = await q("select r.rolname, coalesce((select string_agg(a.privilege_type,',') from aclexplode(p.proacl) a where a.grantee = r.oid), '(nenhum)') as graus from pg_proc p join pg_namespace n on n.oid = p.pronamespace and n.nspname = 'public' join pg_roles r on r.rolname in ('anon','authenticated','service_role') where p.proname = '" + f + "' order by p.oid, r.rolname");
  PEN37.push({ func: f, graus: rr });
}
const MESA = 'bfr_municipal_access_grants';
const PEN53 = await q("select column_name, data_type from information_schema.columns where table_schema='public' and table_name='" + MESA + "' order by column_name");
const contrato = JSON.parse(readFileSync(REPO + '/evidence/p272-contrato-do-painel-sm163a.json', 'utf8'));
const colunasDaMesa = contrato.fontes[MESA] || contrato.fontes.mesa || [];
const cobertura = colunasDaMesa.map((c) => ({ coluna_contrato: c, na_mesa: PEN53.some((r) => r.column_name === c) }));

const MEDICOES = {
  'PEN-23': {
    vistas_public: VISTAS.length,
    sem_security_invoker: VISTAS.filter((v) => !temInvoker(v.reloptions)).map((v) => v.relname),
    detalhe: VISTAS.map((v) => ({ relname: v.relname, reloptions: String(v.reloptions), com_invoker: temInvoker(v.reloptions) })),
  },
  'PEN-29': { relclasses: PEN29_REAL },
  'PEN-37': { funcoes: PEN37 },
  'PEN-53': {
    colunas_da_mesa: PEN53.map((r) => r.column_name),
    cobertura_do_contrato: cobertura,
    requisitos_em_falta_no_contrato: contrato.por_classe.EM_FALTA_SEM_PECA.concat(contrato.por_classe.EM_FALTA_COM_PECA),
  },
};

const linhas = [];
for (const a of AGULHAS) a._corpus = 0;
for (const id of ids) {
  const i = ledger.findIndex((l) => l.startsWith('| ' + id + ' '));
  const celula = ledger[i] || '';
  const celulas = celula.split('|').map((s) => s.trim());
  const estado = celulas[5] || '';
  const ultimos = [...estado.matchAll(/\*\*(\[[^\]]+\])/g)].map((m) => m[1]);
  const medicao = MEDICOES[id] || null;
  const achadas = agulhasCasadas(celula);
  for (const a of AGULHAS) if (a.re.test(celula)) a._corpus++;
  const classe = medicao ? (PREDICADOS_DE_GAP[id](medicao) > 0 ? 'DDL_PENDENTE_MEDIDO' : 'FECHADA_POR_MEDICAO') : classeDasAgulhas(achadas);
  linhas.push({
    id,
    linha_no_ledger: i + 1,
    caminhos_que_carregam_o_numero: arquivos.filter((f) => tokenCasa(f, id.split('-')[1])),
    ultima_clausula_datada_da_celula: ultimos.length ? ultimos[ultimos.length - 1].slice(0, 220) : null,
    agulhas_da_celula: achadas,
    medicao,
    classe_do_objeto: classe,
  });
}
const porClasse = {};
for (const l of linhas) porClasse[l.classe_do_objeto] = (porClasse[l.classe_do_objeto] || 0) + 1;
// Cada agulha tem de casar no corpus ou no seu fixture: uma que nao casa em parte nenhuma e vocabulario meu
// sem medida, e fica registada como ramo morto com aborto em vez de contar como classe possivel.
const celulasPorAgulha = AGULHAS.map((a) => ({
  agulha: String(a.re), classe: a.classe,
  linhas_do_corpus: (a._corpus || 0),
  dispara_no_fixture: a.re.test(a.fixture),
}));
const mortas = celulasPorAgulha.filter((a) => a.linhas_do_corpus === 0 && !a.dispara_no_fixture);
if (mortas.length) throw new Error('ABORTA: agulhas sem corpus e sem fixture: ' + mortas.map((a) => a.agulha).join(','));
const familiasSemOcorrencia = [...new Set(AGULHAS.map((a) => a.classe))].filter((c) => !linhas.some((l) => l.agulhas_da_celula.some((a) => a.classe === c)));
const caminhosReais = linhas.reduce((s, l) => s + l.caminhos_que_carregam_o_numero.length, 0);
const comProva = linhas.filter((l) => l.medicao).map((l) => l.id);
if (comProva.length !== Object.keys(PREDICADOS_DE_GAP).length) throw new Error('ABORTA: um predicado de gap nao tem medicao nesta corrida: ' + comProva.join(','));
if (caminhosReais === 0) throw new Error('ABORTA: o apanhador de token nao apanou nenhum caminho real, pelo que os zeros de caminhos nao tem leitura');

const emissor = readFileSync(fileURLToPath(import.meta.url), 'utf8');
const reg = {
  peca: 'scripts/p344-onze-linhas-sem-peca-contra-o-catalogo.mjs',
  em: new Date().toISOString(),
  emissor_bytes: Buffer.byteLength(emissor),
  emissor_md5: createHash('md5').update(emissor).digest('hex'),
  censo_lido_de: CENSO.replace(REPO + '/', ''),
  ids_lidas_do_censo: ids,
  consultas_de_leitura: leituras,
  so_leitura: true,
  linhas,
  por_classe: porClasse,
  campo_varrido_pelas_agulhas: 'linha_do_ledger_inteira (coluna da exigencia e coluna do estado juntas)',
  agulhas_por_familia: Object.fromEntries([...new Set(AGULHAS.map((a) => a.classe))].map((c) => [c, linhas.filter((l) => l.agulhas_da_celula.some((a) => a.classe === c)).length])),
  celulas_por_agulha: celulasPorAgulha,
  familias_sem_ocorrencia_no_corpus: familiasSemOcorrencia,
  caminhos_reais_no_corpus: caminhosReais,
  selftestes: { pecas: PECAS_DE_TESTE.length, falhas: PECAS_DE_TESTE.filter((p) => !p.ok).map((p) => p.nome) },
  o_que_prova: 'o estado vivo do catalogo para os quatro objetos nomeados por celula, o numero de caminhos versionados cujo nome carrega o token exato da linha, e as familias de agulha que casam na linha do ledger',
  o_que_NAO_prova: 'que as linhas sem prova de catalogo nao precisem de DDL, que alguma candidata tenha sido escrita ou aplicada, e o que a AGULHAS_MULTIPLAS nao decide entre as familias que casam na mesma linha',
};
writeFileSync(OUT, JSON.stringify(reg, null, 2) + '\n');

console.log('P344_SELFTESTE ' + reg.selftestes.pecas + '/' + reg.selftestes.falhas.length + (reg.selftestes.falhas.length ? ' falhas=' + reg.selftestes.falhas.join(',') : ''));
console.log('consultas=' + leituras + ' ids=' + ids.join(','));
for (const l of linhas) {
  console.log(l.id + ' linha=' + l.linha_no_ledger + ' caminhos=' + l.caminhos_que_carregam_o_numero.length +
    ' classe=' + l.classe_do_objeto + ' agulhas=' + JSON.stringify(l.agulhas_da_celula.map((a) => a.classe + ':' + a.agulha)) +
    ' medido=' + JSON.stringify(l.medicao || {}).slice(0, 240));
}
console.log('por_classe=' + JSON.stringify(porClasse));
console.log('agulhas_por_familia=' + JSON.stringify(reg.agulhas_por_familia) + ' sem_ocorrencia=' + JSON.stringify(familiasSemOcorrencia) + ' caminhos_reais=' + caminhosReais);
console.log('por_agulha=' + celulasPorAgulha.map((a) => a.agulha + '=' + a.linhas_do_corpus + '/fix' + (a.dispara_no_fixture ? '+' : '-')).join(' '));
console.log('escrito_em=' + OUT);
