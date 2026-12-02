// P272-PEN-53 - o CONTRATO do painel de autorizacoes (§7 do briefing), campo a campo, contra o catalogo vivo
// (SO LEITURA). O §SM.120 deixou a PEN-53 sem objecto medido: «o painel ainda nao tem objecto». Esta peca mede o
// objecto que o painel exige e o que o banco pode servir HOJE: para cada requisito de uma linha do painel
// (e-mail do servidor, papel, municipio e o seu nome, estado ativo/suspenso/revogado, quem/quando concedeu,
// quem/quando removeu, historico a prova de adulteracao), a classe e a fonte lida do catalogo ou a peca
// versionada que a acrescenta (ADD COLUMN lido dos ficheiros -ddl-candidata.sql, nunca dactilografado aqui).
// 0 DDL, 0 DML, 0 publicacao, 0 mint, 0 rotacao, 0 push. Todas as consultas sao SELECT e a peca conta-as.
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { DIR, sql } from 'file:///C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta/scripts/c2-lib.mjs';

const REPO = DIR;
const SUF = process.env.P272_SUF;
if (!SUF) throw new Error('ABORTA: P272_SUF e obrigatorio, o registo nao se escreve por cima');
const ASPA = String.fromCharCode(39);
const ESQUEMA = 'public';
const MESA = 'bfr_municipal_access_grants';
const CONTAS = 'profiles';
const OUT = REPO + '/evidence/p272-contrato-do-painel-' + SUF + '.json';
if (existsSync(OUT)) throw new Error('ABORTA: ' + OUT + ' ja existe, de um P272_SUF novo');
const md5 = (b) => createHash('md5').update(b).digest('hex');
const normal = (t) => String(t).replace(/\s+/g, ' ').trim();
const soSelect = (c) => /^\s*(select|with)\b/i.test(String(c));
let leituras = 0;
let escritasTentadas = 0;
const q = async (txt) => {
  if (!soSelect(txt)) { escritasTentadas++; throw new Error('ABORTA: esta peca e so-leitura e alguem lhe passou ' + String(txt).slice(0, 40)); }
  leituras++;
  return sql(txt);
};

// ---- 1) as quatro classes e o classificador, com fixture nos dois sentidos --------------------------------
const CLASSES = ['DISPONIVEL_NA_MESA', 'DISPONIVEL_POR_JUNCAO', 'EM_FALTA_COM_PECA', 'EM_FALTA_SEM_PECA'];
const classifica = (req, fontes) => {
  const acha = (lista, re) => (lista || []).find((c) => re.test(String(c))) || null;
  if (req.alvo === 'mesa') {
    const c = acha(fontes.mesa, req.re);
    if (c) return { classe: 'DISPONIVEL_NA_MESA', fonte: 'mesa.' + c };
  }
  if (req.alvo === 'contas') {
    const c = acha(fontes.contas, req.re);
    if (c) return { classe: 'DISPONIVEL_POR_JUNCAO', fonte: 'contas.' + c };
  }
  if (req.alvo === 'municipios') {
    for (const [tabela, cols] of Object.entries(fontes.municipios || {})) {
      const c = (cols || []).find((x) => req.re.test(String(x)));
      if (c) return { classe: 'DISPONIVEL_POR_JUNCAO', fonte: 'municipios.' + tabela + '.' + c };
    }
  }
  if (req.peca) {
    const p = (fontes.pecas || []).find((x) => String(x.tabela) === MESA && req.peca.test(String(x.coluna)));
    if (p) return { classe: 'EM_FALTA_COM_PECA', fonte: p.ficheiro + ' coluna=' + p.coluna };
  }
  return { classe: 'EM_FALTA_SEM_PECA', fonte: null };
};
const FIX_FONTES = {
  mesa: ['id', 'municipal_role', 'municipality_id', 'granted_by', 'granted_at', 'revoked_by', 'revoked_at'],
  contas: ['id', 'email'],
  municipios: { bfr_municipalities: ['id', 'nome'] },
  pecas: [{ tabela: MESA, coluna: 'status', ficheiro: 'fix.sql' }],
};
const FIX_CLASSES = [
  classifica({ alvo: 'mesa', re: /role/i }, FIX_FONTES).classe,
  classifica({ alvo: 'contas', re: /email/i }, FIX_FONTES).classe,
  classifica({ alvo: 'municipios', re: /nome/i }, FIX_FONTES).classe,
  classifica({ alvo: 'mesa', re: /^status$/, peca: /^status$/i }, FIX_FONTES).classe,
  classifica({ alvo: 'mesa', re: /^nada_disso$/ }, FIX_FONTES).classe,
  classifica({ alvo: 'mesa', re: /^status$/, peca: /^status$/i }, { ...FIX_FONTES, mesa: [...FIX_FONTES.mesa, 'status'] }).classe,
];
const FIX_CLASSES_ESPERADO = ['DISPONIVEL_NA_MESA', 'DISPONIVEL_POR_JUNCAO', 'DISPONIVEL_POR_JUNCAO', 'EM_FALTA_COM_PECA', 'EM_FALTA_SEM_PECA', 'DISPONIVEL_NA_MESA'];

// ---- 2) o leitor de ADD COLUMN das candidatas, com fixture nos dois sentidos -------------------------------
const RE_ADD_COLUNA = /ALTER\s+TABLE\s+(?:IF\s+EXISTS\s+)?(?:public\.)?([a-z_0-9]+)\s+ADD\s+COLUMN\s+(?:IF\s+NOT\s+EXISTS\s+)?([a-z_0-9]+)/gi;
const leAddColuna = (texto, ficheiro) => {
  const achados = [];
  for (const m of String(texto).matchAll(RE_ADD_COLUNA)) achados.push({ tabela: m[1], coluna: m[2], ficheiro });
  return achados;
};
const FIX_SQL_COM = 'ALTER TABLE public.' + MESA + '\n  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT ' + ASPA + 'ativo' + ASPA + ';';
const FIX_SQL_SEM = 'ALTER TABLE ' + MESA + ' ALTER COLUMN granted_at SET NOT NULL;';
const FIX_ADD = [leAddColuna(FIX_SQL_COM, 'fix.sql').map((x) => x.coluna), leAddColuna(FIX_SQL_SEM, 'fix.sql').length];

// ---- 3) os requisitos do painel (a linha que o §7 pede), cada um com a sua fonte candidata -----------------
const REQUISITOS = [
  { id: 'email_do_servidor', alvo: 'contas', re: /email/i },
  { id: 'papel_municipal', alvo: 'mesa', re: /role/i },
  { id: 'municipio', alvo: 'mesa', re: /municipalit/i },
  { id: 'municipio_legivel', alvo: 'municipios', re: /^(nome|name)$/i },
  { id: 'estado_ativo_suspenso_revogado', alvo: 'mesa', re: /^status$/i, peca: /^status$/i },
  { id: 'quem_concedeu', alvo: 'mesa', re: /granted_by/i },
  { id: 'quando_concedeu', alvo: 'mesa', re: /granted_at/i },
  { id: 'quem_removeu', alvo: 'mesa', re: /revoked_by/i },
  { id: 'quando_removeu', alvo: 'mesa', re: /revoked_at/i },
  { id: 'historico_a_prova_de_adulteracao', alvo: 'gatilhos', re: null },
];

// ---- 4) leituras do catalogo vivo (todas SELECT) ----------------------------------------------------------
const METADE = (t) => ASPA + String(t).replace(/'/g, ASPA + ASPA) + ASPA;
const colunasDe = async (tabela) => (await q('select column_name as nome, data_type as tipo, is_nullable as nula from information_schema.columns where table_schema = ' + METADE(ESQUEMA) + ' and table_name = ' + METADE(tabela) + ' order by ordinal_position')).map((r) => String(r.nome));
const colunasMesa = await colunasDe(MESA);
const colunasContas = await colunasDe(CONTAS);
const relacoesMunicipais = (await q('select c.relname as nome, c.relkind as tipo from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = ' + METADE(ESQUEMA) + ' and c.relkind in (' + METADE('r') + ',' + METADE('v') + ',' + METADE('m') + ',' + METADE('p') + ') and c.relname ~* ' + METADE('municip') + ' order by 1'))
  .map((r) => ({ nome: String(r.nome), tipo: String(r.tipo) }));
// A tabela dos municipios NAO e a primeira relacao da familia: a leitura por ordem de chegada pegou, na corrida
// sm150a, a propria mesa das concessoes (alfabeticamente antes de bfr_municipalities) e deu um falso EM_FALTA.
// Por isso a coluna de rotulo procura-se em TODAS as relacoes-base da familia, e a lista sai impressa inteira.
const colunasPorRelacao = {};
for (const rel of relacoesMunicipais.filter((r) => r.tipo === 'r')) colunasPorRelacao[rel.nome] = await colunasDe(rel.nome);
const gatilhos = (await q('select tgname as nome from pg_trigger where not tgisinternal and tgrelid = (' + METADE(ESQUEMA + '.' + MESA) + ')::regclass order by 1')).map((r) => String(r.nome));
const politicas = await q('select pol.polname as nome, pol.polcmd as comando, coalesce((select string_agg(case when r = 0 then ' + METADE('public') + ' else pg_get_userbyid(r) end, ' + METADE(',') + ' order by 1) from unnest(pol.polroles) r), ' + METADE('') + ') as papeis, coalesce(pg_get_expr(pol.polqual, pol.polrelid), ' + METADE('') + ') as qual, coalesce(pg_get_expr(pol.polwithcheck, pol.polrelid), ' + METADE('') + ') as verificacao from pg_policy pol join pg_class c on c.oid = pol.polrelid join pg_namespace n on n.oid = c.relnamespace where n.nspname = ' + METADE(ESQUEMA) + ' and c.relname = ' + METADE(MESA) + ' order by 1');
const indices = await q('select indexname as nome, indexdef as definicao from pg_indexes where schemaname = ' + METADE(ESQUEMA) + ' and tablename = ' + METADE(MESA) + ' order by 1');
const rls = (await q('select c.relrowsecurity as rls, c.relforcerowsecurity as forcar from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = ' + METADE(ESQUEMA) + ' and c.relname = ' + METADE(MESA)))[0] || {};
const colunaRevogacao = colunasMesa.find((c) => /revoked_at/i.test(c)) || null;
const ficha = (await q('select count(*)::int as linhas' + (colunaRevogacao ? ', count(*) filter (where ' + colunaRevogacao + ' is not null)::int as revogadas' : '') + ' from ' + ESQUEMA + '.' + MESA))[0] || {};
const auditoriaLike = (await q('select c.relname as nome, c.relkind as tipo from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = ' + METADE(ESQUEMA) + ' and c.relkind in (' + METADE('r') + ',' + METADE('v') + ',' + METADE('m') + ',' + METADE('p') + ') and c.relname ~* ' + METADE('audit|histori|evento') + ' order by 1'))
  .map((r) => ({ nome: String(r.nome), tipo: String(r.tipo) }));
// O historico do painel nao se declara em falta por nao haver gatilho: mede-se tambem se alguma tabela de
// auditoria existente tem coluna capaz de CITAR a concessao, e quantas linhas carrega. Sem isso, «falta» e opiniao.
const colunasDeAuditoria = {};
for (const a of auditoriaLike.filter((x) => x.tipo === 'r')) colunasDeAuditoria[a.nome] = await colunasDe(a.nome);
const auditoriaQueCita = Object.entries(colunasDeAuditoria).filter(([, cols]) => cols.some((c) => /grant|concess|tabela|relacao|alvo|target/i.test(c))).map(([t]) => t);
const linhasDeAuditoria = {};
for (const t of Object.keys(colunasDeAuditoria)) linhasDeAuditoria[t] = (await q('select count(*)::int as n from ' + ESQUEMA + '.' + t))[0].n;

// ---- 5) as pecas candidatas do disco, lidas pela familia (nunca por nome dactilografado) -------------------
const DIR_SCRIPTS = REPO + '/scripts';
const PECAS_DDL = readdirSync(DIR_SCRIPTS).filter((f) => /-ddl-candidata\.sql$/.test(f)).sort();
const pecas = [];
for (const f of PECAS_DDL) for (const a of leAddColuna(readFileSync(DIR_SCRIPTS + '/' + f, 'utf8'), f)) pecas.push(a);

// ---- 6) o contrato medido ----------------------------------------------------------------------------------
const fontes = { mesa: colunasMesa, contas: colunasContas, municipios: colunasPorRelacao, pecas };
const requisitos = REQUISITOS.map((req) => {
  if (req.alvo === 'gatilhos') {
    const classe = gatilhos.length > 0 ? 'DISPONIVEL_NA_MESA' : 'EM_FALTA_SEM_PECA';
    return { id: req.id, classe, fonte: gatilhos.length ? 'gatilhos=' + gatilhos.join(',') : null, detalhe: 'gatilhos_na_mesa=' + gatilhos.length + ' tabelas_de_auditoria=' + auditoriaLike.map((a) => a.nome).join(',') + ' citam_concessoes=' + (auditoriaQueCita.join(',') || 'nenhuma') + ' linhas=' + JSON.stringify(linhasDeAuditoria) };
  }
  const c = classifica(req, fontes);
  const detalhe = req.id === 'estado_ativo_suspenso_revogado' && c.classe !== 'DISPONIVEL_NA_MESA'
    ? 'hoje so ha duas faces (' + String(colunaRevogacao || 'sem_coluna_de_revogacao') + ' nulo/nao nulo); os tres valores exigem a peca'
    : null;
  return { id: req.id, ...c, detalhe };
});
const porClasse = Object.fromEntries(CLASSES.map((k) => [k, requisitos.filter((r) => r.classe === k).map((r) => r.id)]));

// ---- 7) portoes e veredicto --------------------------------------------------------------------------------
const falhas = [];
const gate = (nome, obtido, esperado, detalhe) => {
  const verde = JSON.stringify(obtido) === JSON.stringify(esperado);
  if (!verde) falhas.push(nome);
  return { nome, verde, obtido, esperado, detalhe };
};
const somaClasses = CLASSES.reduce((a, k) => a + porClasse[k].length, 0);
const portoes = [
  gate('o_classificador_dispara_nos_dois_sentidos_do_fixture', FIX_CLASSES, FIX_CLASSES_ESPERADO, { primeiras_quatro: 'uma por classe', quinta: 'negativo sem fonte', sexta: 'a coluna presente na mesa vence a peca' }),
  gate('o_leitor_de_add_column_dispara_nos_dois_sentidos', FIX_ADD, [['status'], 0], { com: FIX_SQL_COM, sem: FIX_SQL_SEM }),
  gate('todos_os_requisitos_tem_veredicto_numa_das_quatro_classes', [requisitos.length, requisitos.every((r) => CLASSES.includes(r.classe)), requisitos.every((r) => typeof r.id === 'string' && r.id.length > 0)], [REQUISITOS.length, true, true], { requisitos: REQUISITOS.map((r) => r.id) }),
  gate('a_aritmetica_das_quatro_classes_fecha', somaClasses, REQUISITOS.length, { por_classe: Object.fromEntries(CLASSES.map((k) => [k, porClasse[k].length])), nota: 'imprime-se mesmo quando uma classe fica vazia' }),
  gate('as_politicas_da_mesa_saem_impressas_com_comando_legitimo', [Array.isArray(politicas), politicas.every((p) => ['r', 'a', 'w', 'd', '*'].includes(String(p.comando)))], [true, true], { lidas: politicas.length, nomes: politicas.map((p) => p.nome + ':' + p.comando) }),
  gate('a_ficha_do_mundo_fecha_revogadas_dentro_das_linhas', [Number(ficha.linhas), Number(ficha.revogadas || 0) <= Number(ficha.linhas)], [Number(ficha.linhas), true], { linhas: ficha.linhas, revogadas: ficha.revogadas === undefined ? null : ficha.revogadas, nota: 'sem coluna de revogacao o campo le-se null com nome, nao se re-escreve a consulta' }),
  gate('zero_escrita_nesta_peca', escritasTentadas, 0, { consultas_de_leitura: leituras }),
];
const em = new Date().toISOString();
const eu = readFileSync(new URL(import.meta.url), 'utf8');
const registo = {
  tipo: 'contrato_do_painel_de_autorizacoes',
  peca: 'scripts/p272-contrato-do-painel-de-autorizacoes.mjs',
  veredito: falhas.length ? 'P272_CONTRATO_VERMELHO ' + falhas.length + '/' + portoes.length + ' falhas=' + falhas.join(',') : 'P272_CONTRATO_MEDIDO ' + portoes.length + '/0',
  requisitos, por_classe: Object.fromEntries(CLASSES.map((k) => [k, porClasse[k]])),
  fontes: { mesa: colunasMesa, contas: colunasContas, municipios: { relacoes: relacoesMunicipais, colunas_por_tabela: colunasPorRelacao }, pecas: PECAS_DDL.map((f) => ({ ficheiro: f, add_colunas: pecas.filter((p) => p.ficheiro === f).map((p) => p.tabela + '.' + p.coluna) })) },
  mesa: { nome: MESA, rls_ligado: rls.rls === true || String(rls.rls) === 't', forcar_rls: rls.forcar === true || String(rls.forcar) === 't', gatilhos, politicas, indices, linhas: Number(ficha.linhas), revogadas: ficha.revogadas === undefined ? null : Number(ficha.revogadas) },
  auditoria_like_no_esquema: auditoriaLike,
  o_que_prova: 'cada requisito do painel tem uma classe e uma fonte lida do catalogo ou duma peca versionada, e o mundo de hoje cabe na aritmetica das quatro classes',
  o_que_NAO_prova: 'que o painel renderiza, que os tres estados (ativo/suspenso/revogado) existem vivos (nao existem: so a peca os acrescenta), que o historico e a prova de adulteracao (nao ha gatilho nem relacao de auditoria ligada a esta mesa)',
  o_que_este_verde_nao_autoriza: ['aplicar DDL', 'publicar', 'mint ou rotacao de credenciais', 'git push', 'escrever no banco'],
  instrumento: { ficheiro: 'scripts/p272-contrato-do-painel-de-autorizacoes.mjs', emissor_bytes: Buffer.byteLength(eu), emissor_md5: md5(Buffer.from(eu)) },
  sufixo: SUF,
  consultas_de_leitura: leituras,
  chamadas_de_escrita: escritasTentadas,
  fixtures: { classes: FIX_CLASSES, add_column: FIX_ADD },
  portoes, vermelhos: falhas, em,
};
writeFileSync(OUT, JSON.stringify(registo, null, 2));
console.log(registo.veredito + ' · requisitos=' + REQUISITOS.length + ' · na_mesa=' + porClasse.DISPONIVEL_NA_MESA.length + ' por_juncao=' + porClasse.DISPONIVEL_POR_JUNCAO.length + ' com_peca=' + porClasse.EM_FALTA_COM_PECA.length + ' sem_peca=' + porClasse.EM_FALTA_SEM_PECA.length);
if (falhas.length) process.exitCode = 1;
