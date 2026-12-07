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
const CENSO_ARG = (() => {
  const a = process.argv;
  return a.includes('--censo') ? a[a.indexOf('--censo') + 1] : null;
})();
if (!CENSO_ARG) throw new Error('ABORTA: falta --censo <registo do p342.json>; a peca nao mede contra um nome lembrado');
const CENSO = CENSO_ARG.replace(/\\/g, '/').startsWith(REPO) ? CENSO_ARG.replace(/\\/g, '/') : REPO + '/' + CENSO_ARG;
if (!existsSync(CENSO)) throw new Error('ABORTA: o censo nomeado nao existe em disco: ' + CENSO);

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
// As posicoes sao sempre da LINHA DO LEDGER inteira (o texto cru), nunca dum texto recortado: e o mesmo
// quadro que o registo declara em campo_varrido_pelas_agulhas, e um indice de outro quadro nao e localizavel.
const dentroDe = (spans, p) => spans.some(([a, b]) => p >= a && p < b);
// Fena de codigo inline: abre e fecha com o mesmo numero de backticks. Uma fena sem par fica registada
// como tal, porque o contador de spans so e confiavel se o texto estiver bem formado.
const spansDeCodigo = (txt) => {
  const spans = []; let i = 0; let semPar = 0;
  while (i < txt.length) {
    if (txt[i] !== '`') { i++; continue; }
    let j = i; while (j < txt.length && txt[j] === '`') j++;
    const fence = txt.slice(i, j);
    const close = txt.indexOf(fence, j);
    if (close === -1) { semPar++; i = j; continue; }
    spans.push([i, close + fence.length]);
    i = close + fence.length;
  }
  return { spans, semPar };
};
const todasOcorrencias = (re, txt) => {
  const g = new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g');
  const out = []; let m;
  while ((m = g.exec(txt)) !== null) { if (!m[0]) { g.lastIndex++; continue; } out.push({ pos: m.index, texto: m[0] }); }
  return out;
};
// Uma ocorrencia por posicao, cada uma com o quadro declarado (em codigo ou em prosa). A primeira posicao
// nao representa as outras: foi assim que uma agulha dentro dum nome de ficheiro contou como classe.
const agulhasCasadas = (linha, excluir) => {
  const { spans: codigo } = spansDeCodigo(linha);
  const achadas = [];
  for (const a of AGULHAS) {
    const oc = todasOcorrencias(a.re, linha).filter((o) => !dentroDe(excluir, o.pos));
    if (!oc.length) continue;
    const marcadas = oc.map((o) => ({ pos: o.pos, texto: o.texto, em_codigo: dentroDe(codigo, o.pos) }));
    achadas.push({
      classe: a.classe, agulha: marcadas[0].texto,
      ocorrencias: marcadas.length,
      em_codigo: marcadas.filter((c) => c.em_codigo).length,
      fora_do_codigo: marcadas.filter((c) => !c.em_codigo).length,
      posicoes: marcadas.map((c) => c.pos),
    });
  }
  return achadas;
};
// Uma so agulha da classe; mais de uma e dito como multiplo, nunca resolvido por ordem de tabela: a ordem
// seria a minha preferencia, nao uma propriedade da celula.
const classeDasAgulhas = (achadas) => {
  if (achadas.length === 0) return 'SEM_DECLARACAO';
  const classes = [...new Set(achadas.map((a) => a.classe))];
  return classes.length === 1 ? classes[0] : 'AGULHAS_MULTIPLAS';
};
// --- a marca de direccao -----------------------------------------------------------------------------------
// A celula que carrega mais de uma familia nao se resolve por preferencia minha nem por afinar a agulha
// (isso e alargar a regula para caber o achado). Resolve-se por direccao registada, datada e assinada pelo
// ciclo, dentro dum span que a propria peca retira antes de casar as agulhas: a marca nunca se apoia em si.
const MARCA_RE = /\*\*\[Direc\u00e7\u00e3o (\d{2}\/\d{2}) \u00a7SM\.(\d+): ([A-Z][A-Z_]+)([^\]]*)\]\*\*/g;
const CLASSOS = new Set(AGULHAS.map((a) => a.classe));
const lerMarcas = (linha) => [...linha.matchAll(MARCA_RE)].map((m) => ({
  data: m[1], sm: Number(m[2]), classe: m[3], justificacao: m[4].trim().slice(0, 400),
  pos_na_linha: m.index, comprimento: m[0].length,
}));
const spansDe = (re, txt) => { const s = []; for (const m of txt.matchAll(re)) s.push([m.index, m.index + m[0].length]); return s; };
// Suporte = a familia casada por agulha fora da marca E fora do codigo. Uma familia que so vive dentro dum
// nome de ficheiro nao e declaracao da celula, e uma marca sem suporte e a peca a abortar, nao a passar.
const decisaoDaMarca = (marcas, achadas) => {
  if (!marcas.length) return { classe: classeDasAgulhas(achadas), marca: null, alerta: null };
  const marca = marcas[marcas.length - 1];
  if (!CLASSOS.has(marca.classe)) return { classe: null, marca, alerta: 'FAMILIA_INEXISTENTE' };
  if (!achadas.some((a) => a.classe === marca.classe && a.fora_do_codigo > 0)) {
    return { classe: null, marca, alerta: 'SEM_SUFORTE_FORA_DA_MARCA' };
  }
  return { classe: marca.classe, marca, alerta: null };
};
// A coluna do Estado le-se do cabecalho declarado, nao dum indice lembrado: as celulas desta tabela carregam
// pipes na prosa, pelo que uma linha pode ter mais colunas do que o cabecalho e o indice fixo cair no Tipo.
// Quando a linha nao bate com o cabecalho, a cauda recuperada pode trazer fragmentos das colunas de antes:
// e o que mede o campo alinhado, e por isso a marca de direccao se varre na linha inteira, nao na cauda.
const estadoDaLinha = (linha, idxEstado, colunasDoCabecalho) => {
  const celulas = linha.split('|').map((s) => s.trim());
  const estado = celulas.slice(idxEstado, Math.max(idxEstado, celulas.length - 1)).join('|');
  return { estado, colunas_na_linha: celulas.length, alinhado: celulas.length === colunasDoCabecalho };
};
// O ledger tem mais tabelas cuja primeira coluna se chama ID. Uma tabela so e a das pendencias quando declara
// uma coluna Estado e quando a primeira linha de dados por baixo dela comeca por PEN-: nenhuma coluna e
// assumida por posicao no ficheiro.
const resolverTabela = (rows) => {
  const out = [];
  rows.forEach((l, i) => {
    if (!/^\|\s*ID\s*\|/.test(l)) return;
    const cols = l.split('|').map((s) => s.trim());
    if (!cols.includes('Estado')) return;
    const seguinte = rows.slice(i + 1, i + 5).find((x) => /^\|\s/.test(x));
    if (!seguinte || !seguinte.startsWith('| PEN-')) return;
    out.push({ linha: i, colunas: cols, idx: cols.indexOf('Estado') });
  });
  return out;
};

// --- fixtures das regras puras -----------------------------------------------------------------------------
const marca = (classe, resto) => '**[Direc\u00e7\u00e3o 07/12 \u00a7SM.153: ' + classe + (resto ? ' -- ' + resto : '') + ']**';
const comMarca = (prosa, classe, resto) => prosa + ' ' + marca(classe, resto);
const decide = (linha) => decisaoDaMarca(lerMarcas(linha), agulhasCasadas(linha, spansDe(MARCA_RE, linha)));
T('span_de_codigo_positivo', JSON.stringify(spansDeCodigo('a `x` e y').spans), JSON.stringify([[2, 5]]));
T('span_de_codigo_duplo_backtick', JSON.stringify(spansDeCodigo('a ``x | y`` e').spans), JSON.stringify([[2, 11]]));
T('span_de_codigo_negativo', JSON.stringify(spansDeCodigo('sem fena aqui').spans), JSON.stringify([]));
T('fena_sem_par_registada', spansDeCodigo('aberta ` sem fechar').semPar, 1);
T('ocorrencias_por_posicao_todas', todasOcorrencias(/no ar/i, 'no ar um no ar dois').map((o) => o.pos), [0, 9]);
T('agulha_agrega_ocorrencias_so_um_registro_por_classe', agulhasCasadas('no ar e no ar', []).map((a) => [a.classe, a.ocorrencias, a.posicoes]), [['OBJETO_E_O_FEIXE', 2, [0, 8]]]);
T('agulha_dentro_de_codigo_fica_marcada', agulhasCasadas('ler `o bundle da candidata` ja', []).map((a) => [a.ocorrencias, a.em_codigo, a.fora_do_codigo]), [[1, 1, 0]]);
T('marca_positiva_com_suporte_em_prosa', decide(comMarca('o bundle e real', 'OBJETO_E_O_FEIXE', 'sem objeto de banco')).classe, 'OBJETO_E_O_FEIXE');
T('marca_nao_apoia_a_propria_agulha', agulhasCasadas(marca('OBJETO_E_O_FEIXE', 'o bundle'), spansDe(MARCA_RE, marca('OBJETO_E_O_FEIXE', 'o bundle'))).length, 0);
T('marca_sem_suporte_aborta', decide(comMarca('nada de agulha aqui', 'BLOQUEADA_POR_DECISAO', 'x')).alerta, 'SEM_SUFORTE_FORA_DA_MARCA');
T('marca_de_familia_inexistente_aborta', decide(comMarca('o bundle', 'CLASSE_FORA_DA_TABELA', 'x')).alerta, 'FAMILIA_INEXISTENTE');
T('marca_so_apoiada_em_codigo_aborta', decide(comMarca('ler `o bundle`', 'OBJETO_E_O_FEIXE', 'x')).alerta, 'SEM_SUFORTE_FORA_DA_MARCA');
T('sem_marca_preserva_o_multiplo', decisaoDaMarca([], agulhasCasadas('a decisao do dono e o bundle no ar', [])).classe, 'AGULHAS_MULTIPLAS');
T('estado_lido_do_cabecalho', estadoDaLinha('| PEN-99 | item | Tipo | M | o estado |', 5, 7).estado, 'o estado');
T('estado_lido_do_cabecalho_bate_na_posicao', estadoDaLinha('| PEN-99 | item | Tipo | M | o estado |', 5, 7).alinhado, true);
T('estado_recuperado_com_pipes_na_prosa', estadoDaLinha('| PEN-99 | a|b|c | Tipo | M | o estado |', 5, 7).estado, 'Tipo|M|o estado');
T('desalinhamento_medido_nao_ignorado', estadoDaLinha('| PEN-99 | a|b | Tipo | M | estado |', 5, 7).alinhado, false);
const TABELA_PEN = ['| ID | Item | Tipo | Prioridade | Estado |', '|---|---|---|---|---|', '| PEN-01 | coisa | DDL | A | aberto |'];
const TABELA_IRMA = ['| ID | Funcionalidade | Status | Evidence | Observacoes |', '|---|---|---|---|---|', '| F-01 | aba | ok | x | y |'];
const TABELA_ESTADO_SEM_PEN = ['| ID | Item | Estado |', '|---|---|---|', '| RM-1 | coisa | aberto |'];
T('tabela_resolvida_por_estado_e_por_linhas_pen', resolverTabela(TABELA_IRMA.concat(TABELA_PEN)), [{ linha: 3, colunas: ['', 'ID', 'Item', 'Tipo', 'Prioridade', 'Estado', ''], idx: 5 }]);
T('tabela_sem_coluna_estado_nao_e_candidata', resolverTabela(TABELA_IRMA).length, 0);
T('tabela_com_estado_mas_sem_linhas_pen_nao_e_candidata', resolverTabela(TABELA_ESTADO_SEM_PEN).length, 0);
T('cabecalho_irma_antes_da_pen_nao_desloca_a_coluna', resolverTabela(TABELA_IRMA.concat(TABELA_PEN))[0].idx, 5);

T('token_casa_pen52_em_pen52', tokenCasa('scripts/p267-pen52-x.sql', 52), true);
T('token_nao_casa_pen5_em_pen52', tokenCasa('scripts/p205-pen52-y.sql', 5), false);
T('token_casa_pen05_com_zeros', tokenCasa('evidence/p300-pen-05-z-ddl.sql', 5), true);
T('invoker_positivo_na_forma_medida', temInvoker('security_invoker=true'), true);
T('invoker_positivo_na_forma_com_chaves', temInvoker('{security_invoker=true}'), true);
T('invoker_negativo_no_sentinela', temInvoker('(nulo)'), false);
T('invoker_negativo_com_outra_opcao', temInvoker('security_invoker=false'), false);
T('agulha_unica_da_classe', classeDasAgulhas(agulhasCasadas('o bundle da candidata', [])), 'OBJETO_E_O_FEIXE');
T('nenhuma_agulha_dai_sem_declaracao', classeDasAgulhas(agulhasCasadas('adicionar coluna x', [])), 'SEM_DECLARACAO');
T('tres_agulhas_dao_multiplo', classeDasAgulhas(agulhasCasadas('a decisao do dono e o bundle no ar', [])), 'AGULHAS_MULTIPLAS');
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

const CABECALHOS_ID = ledger.reduce((n, l) => n + (/^\|\s*ID\s*\|/.test(l) ? 1 : 0), 0);
const CANDIDATAS = resolverTabela(ledger);
if (CANDIDATAS.length !== 1) {
  throw new Error('ABORTA: ' + CANDIDATAS.length + ' tabelas do ledger declaram Estado sobre linhas PEN - a peca nao assume a primeira por posicao: ' + JSON.stringify(CANDIDATAS.map((c) => c.linha + 1)));
}
const CAB = CANDIDATAS[0].linha;
const colCab = CANDIDATAS[0].colunas;
const IDX_ESTADO = CANDIDATAS[0].idx;

const linhas = [];
const alarmes = [];
let fenasSemParTotal = 0;
for (const a of AGULHAS) a._corpus = 0;
for (const id of ids) {
  const i = ledger.findIndex((l) => l.startsWith('| ' + id + ' '));
  const linha = ledger[i] || '';
  const spansDaMarca = spansDe(MARCA_RE, linha);
  const marcas = lerMarcas(linha);
  const lida = estadoDaLinha(linha, IDX_ESTADO, colCab.length);
  const ultimos = [...lida.estado.matchAll(/\*\*(\[[^\]]+\])/g)].map((m) => m[1]);
  const medicao = MEDICOES[id] || null;
  const achadas = agulhasCasadas(linha, spansDaMarca);
  fenasSemParTotal += spansDeCodigo(linha).semPar;
  const linhaSemMarca = linha.replace(MARCA_RE, ' ');
  for (const a of AGULHAS) if (a.re.test(linhaSemMarca)) a._corpus++;
  const decisao = decisaoDaMarca(marcas, achadas);
  if (decisao.alerta) {
    alarmes.push({
      id, linha_no_ledger: i + 1, alerta: decisao.alerta,
      classe_declarada: decisao.marca ? decisao.marca.classe : null,
      familias_fora_da_marca_fora_do_codigo: achadas.filter((a) => a.fora_do_codigo > 0).map((a) => a.classe),
    });
  }
  const classe = medicao ? (PREDICADOS_DE_GAP[id](medicao) > 0 ? 'DDL_PENDENTE_MEDIDO' : 'FECHADA_POR_MEDICAO') : decisao.classe;
  linhas.push({
    id,
    linha_no_ledger: i + 1,
    colunas_na_linha: lida.colunas_na_linha,
    colunas_do_cabecalho: colCab.length,
    estado_alinhado_com_o_cabecalho: lida.alinhado,
    caminhos_que_carregam_o_numero: arquivos.filter((f) => tokenCasa(f, id.split('-')[1])),
    ultima_clausula_datada_da_celula: ultimos.length ? ultimos[ultimos.length - 1].slice(0, 220) : null,
    agulhas_da_celula: achadas,
    marca_de_direccao: decisao.marca,
    medicao,
    classe_do_objeto: classe,
  });
}
if (alarmes.length) throw new Error('ABORTA: marca de direccao sem suporte medido: ' + JSON.stringify(alarmes));
const porClasse = {};
for (const l of linhas) porClasse[l.classe_do_objeto] = (porClasse[l.classe_do_objeto] || 0) + 1;
if (Object.values(porClasse).reduce((a, b) => a + b, 0) !== linhas.length) {
  throw new Error('ABORTA: a soma das classes nao bate com o numero de linhas: ' + JSON.stringify(porClasse) + ' vs ' + linhas.length);
}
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
  cabecalho_lido_da_linha: CAB + 1,
  cabecalhos_id_no_ficheiro: CABECALHOS_ID,
  tabelas_que_passam_na_regra: CANDIDATAS.map((c) => c.linha + 1),
  indice_da_coluna_estado: IDX_ESTADO,
  linhas_desalinhadas_com_o_cabecalho: linhas.filter((l) => !l.estado_alinhado_com_o_cabecalho).map((l) => l.id),
  fenas_de_codigo_sem_par: fenasSemParTotal,
  marcas_de_direccao: linhas.filter((l) => l.marca_de_direccao).map((l) => ({
    id: l.id, classe: l.marca_de_direccao.classe, data: l.marca_de_direccao.data, sm: l.marca_de_direccao.sm,
    pos_na_linha: l.marca_de_direccao.pos_na_linha, suporte: l.agulhas_da_celula.filter((a) => a.classe === l.marca_de_direccao.classe && a.fora_do_codigo > 0).map((a) => a.classe + ':' + a.ocorrencias + 'oc/' + a.fora_do_codigo + 'prosa@' + a.posicoes.join('+')),
  })),
  campo_varrido_pelas_agulhas: 'linha_do_ledger_inteira, com as posicoes no mesmo quadro; os spans da marca de direccao sao retirados antes de casar, e cada ocorrencia traz o quadro codigo/prosa',
  agulhas_por_familia: Object.fromEntries([...new Set(AGULHAS.map((a) => a.classe))].map((c) => [c, linhas.filter((l) => l.agulhas_da_celula.some((a) => a.classe === c)).length])),
  celulas_por_agulha: celulasPorAgulha,
  familias_sem_ocorrencia_no_corpus: familiasSemOcorrencia,
  caminhos_reais_no_corpus: caminhosReais,
  selftestes: { pecas: PECAS_DE_TESTE.length, falhas: PECAS_DE_TESTE.filter((p) => !p.ok).map((p) => p.nome) },
  o_que_prova: 'o estado vivo do catalogo para os quatro objetos nomeados por celula, o numero de caminhos versionados cujo nome carrega o token exato da linha, as familias de agulha que casam na linha do ledger com cada posicao e o seu quadro, que toda a marca de direccao tem familia existente e agulha fora da marca e fora do codigo, e que a tabela das linhas e escolhida por declarar Estado sobre linhas PEN em vez de ser a primeira tabela do ficheiro',
  o_que_NAO_prova: 'que as linhas sem prova de catalogo nao precisem de DDL, que alguma candidata tenha sido escrita ou aplicada, o que a AGULHAS_MULTIPLAS nao decide entre as familias que casam na mesma linha sem marca, e o conteudo numerico da justificacao duma marca - essa cifra pertence ao registo que ela nomeia, nao a esta peca',
};
writeFileSync(OUT, JSON.stringify(reg, null, 2) + '\n');

console.log('P344_SELFTESTE ' + reg.selftestes.pecas + '/' + reg.selftestes.falhas.length + (reg.selftestes.falhas.length ? ' falhas=' + reg.selftestes.falhas.join(',') : ''));
console.log('consultas=' + leituras + ' ids=' + ids.join(','));
console.log('cabecalho_linha=' + (CAB + 1) + ' idx_estado=' + IDX_ESTADO + ' colunas_do_cabecalho=' + colCab.length +
  ' cabecalhos_id=' + CABECALHOS_ID + ' candidatas=' + JSON.stringify(reg.tabelas_que_passam_na_regra) +
  ' desalinhadas=' + JSON.stringify(reg.linhas_desalinhadas_com_o_cabecalho) + ' fenas_sem_par=' + fenasSemParTotal);
for (const l of linhas) {
  console.log(l.id + ' linha=' + l.linha_no_ledger + ' caminhos=' + l.caminhos_que_carregam_o_numero.length +
    ' classe=' + l.classe_do_objeto + ' col=' + l.colunas_na_linha +
    ' agulhas=' + JSON.stringify(l.agulhas_da_celula.map((a) => a.classe + ':' + a.ocorrencias + 'oc/' + a.em_codigo + 'cod+' + a.fora_do_codigo + 'prosa@' + a.posicoes.join('+'))) +
    ' marca=' + (l.marca_de_direccao ? l.marca_de_direccao.classe + '@' + l.marca_de_direccao.pos_na_linha : '-') +
    ' medido=' + JSON.stringify(l.medicao || {}).slice(0, 200));
}
console.log('por_classe=' + JSON.stringify(porClasse));
console.log('agulhas_por_familia=' + JSON.stringify(reg.agulhas_por_familia) + ' sem_ocorrencia=' + JSON.stringify(familiasSemOcorrencia) + ' caminhos_reais=' + caminhosReais);
console.log('por_agulha=' + celulasPorAgulha.map((a) => a.agulha + '=' + a.linhas_do_corpus + '/fix' + (a.dispara_no_fixture ? '+' : '-')).join(' '));
console.log('escrito_em=' + OUT);
