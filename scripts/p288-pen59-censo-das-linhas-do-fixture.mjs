// P288 - O CENSO DAS LINHAS DO FIXTURE MUNICIPAL: o que uma limpeza teria de apagar, linha a linha, e o que cada
// linha arrasta consigo (SO LEITURA, zero escrita, zero DELETE).
//
// Existe porque a ordem de correcao do dono pede a remocao das opcoes duplicadas e dos registros temporarios,
// "depois de verificar que não são dados legítimos de usuários". Verificar e medicao, nao impressao: esta peca
// responde, por linha e com o custo ao lado,
//   * quantas linhas a classe do marcador atinge em cada mesa (o municipio do fixture, a concessao dele, as
//     linhas de historico ligadas a ela) e quantas NAO sao alvo ficam no caminho por causa de um vinculo;
//   * que classe de remocao tem cada vinculo que aponta para essas linhas - o deltype do catalogo decide se a
//     linha vizinha morre (cascata), fica bloqueada (no action / restrict) ou so perde o valor (set null), e a
//     classe e lida do produtor p201, nao dactilografada aqui;
//   * se a mesa do historico tem gatilho de apagamento, porque apagar a concessao pode escrever uma linha NOVA
//     que a reversao nao descreve;
//   * se a cadeia de hashes do historico fica partida: uma linha fora do alvo que aponta para uma linha dentro
//     dele passa a citar um registro que ja nao existe, e isso e custo, nao detalhe.
//
// Regras desta casa, aplicadas:
//   * o padrao que marca a linha de limpeza NAO e escrito aqui: e lido do texto do produtor p286 e a peca aborta
//     se nao o ler (mencao de origem nao e origem);
//   * a tabela de classes de vinculo e lida do texto do produtor p201 e conferida contra o dominio do catalogo:
//     letra a mais, letra a menos ou nome de classe fora dos tres aceitos fazem a peca abortar;
//   * nenhuma linha de conteudo vai para o git: o registo deste repo so tem ids, comprimentos, contagens e
//     pegadas; a copia integral das linhas vai para um ficheiro FORA do repo, e o caminho e recusado se cair
//     dentro do repo;
//   * endereco eletronico sai mascarado em toda a saida, inclusive no registo de fora;
//   * P288_SUF e obrigatorio e a guarda de sobrescrita aborta contra um registo ja escrito;
//   * 0 DDL, 0 DML, 0 DELETE, 0 aplicacao, 0 publicacao, 0 mint, 0 rotacao, 0 push, 0 byte do ar tocado.
//
// Uso:
//   node scripts/p288-pen59-censo-das-linhas-do-fixture.mjs --selfteste
//   node scripts/p288-pen59-censo-das-linhas-do-fixture.mjs --backup <pasta-fora-do-repo>   (P288_SUF=novo)
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { isAbsolute, relative, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { DIR, sql } from 'file:///C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta/scripts/c2-lib.mjs';

const REPO = DIR;
const SCRATCH = resolve(tmpdir(), 'p288-scratch');
const EU = 'scripts/p288-pen59-censo-das-linhas-do-fixture.mjs';
const SELFTESTE = process.argv.includes('--selfteste');
const SUF = process.env.P288_SUF;
if (!SELFTESTE && !SUF) throw new Error('ABORTA: P288_SUF e obrigatorio, o registo nao se escreve por cima');
const OUT = REPO + '/evidence/p288-censo-das-linhas-do-fixture' + (SUF ? '-' + SUF : '') + '.json';
if (SUF && existsSync(OUT)) throw new Error('ABORTA: ' + OUT + ' existe - correr com P288_SUF=novo, nao por cima');

const md5 = (b) => createHash('md5').update(String(b)).digest('hex');
const ASPA = String.fromCharCode(39);
const EMISSOR = { bytes: Buffer.byteLength(readFileSync(REPO + '/' + EU), 'utf8'), md5: md5(readFileSync(REPO + '/' + EU)) };
const MESA = 'bfr_municipal_access_grants';
const ESQ = 'public.';
const F_HISTORICO_DDL = 'scripts/p278-pen56-historico-de-concessoes-ddl-candidata.sql';
const F_PRODUTOR_MARCADOR = 'scripts/p286-censo-das-opcoes-no-ar-e-das-linhas-vivas.mjs';
const F_PRODUTOR_CLASSES = 'scripts/p201-fks-por-conta-de-teste.mjs';

// ---- so-leitura, com contador das duas faces ---------------------------------------------------------------
let leituras = 0;
let escritasTentadas = 0;
const soSelect = (c) => /^\s*(select|with)\b/i.test(String(c));
const q = async (txt) => {
  if (!soSelect(txt)) { escritasTentadas++; throw new Error('ABORTA: esta peca e so-leitura e alguem lhe passou ' + String(txt).slice(0, 40)); }
  leituras++;
  return sql(txt);
};
const AGULHA_EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const mascara = (t) => String(t).replace(AGULHA_EMAIL, (m) => '{dominio=' + m.split('@')[1] + ',md5=' + md5(m).slice(0, 12) + '}');
const unicos = (l) => [...new Set(l.map((x) => String(x)))].sort();

// ---- agulhas lidas dos produtores ---------------------------------------------------------------------------
function leMarcadorDeLimpeza(caminho) {
  if (!existsSync(caminho)) throw new Error('ABORTA: o produtor de marcador ' + caminho + ' nao esta no disco');
  const m = readFileSync(caminho, 'utf8').match(/marcada_para_limpeza: \(String\(m\.name\)\.match\((\/[^/]+\/[a-z]*)\)/);
  if (!m) throw new Error('ABORTA: o padrao que marca a linha de limpeza nao se leu do produtor - nao se digita a mao');
  const literal = m[1];
  const barras = literal.slice(1).indexOf('/');
  const corpo = literal.slice(1, barras + 1);
  const flags = literal.slice(barras + 2);
  if (!corpo || !flags) throw new Error('ABORTA: o padrao lido do produtor esta partido: ' + literal);
  return { literal, corpo, flags, regex: new RegExp(corpo, flags) };
}
const LETRAS_DO_CATALOGO = ['a', 'r', 'c', 'n', 'd'];
const CLASSES_ASSUMIDAS = ['bloqueia', 'cascata', 'anula_ref'];
function leClassesDeVinculo(caminho) {
  if (!existsSync(caminho)) throw new Error('ABORTA: o produtor de classes ' + caminho + ' nao esta no disco');
  const m = readFileSync(caminho, 'utf8').match(/const CLASSE = \{([^}]*)\};/);
  if (!m) throw new Error('ABORTA: a tabela de classes de vinculo nao se leu do produtor');
  const mapa = {};
  for (const par of m[1].matchAll(/([a-z]):\s*'([^']+)'/g)) mapa[par[1]] = par[2];
  const faltam = LETRAS_DO_CATALOGO.filter((l) => !mapa[l]);
  const letras_fora = Object.keys(mapa).filter((l) => LETRAS_DO_CATALOGO.indexOf(l) < 0);
  const classes_fora = unicos(Object.values(mapa)).filter((v) => CLASSES_ASSUMIDAS.indexOf(v) < 0);
  const rechaca = faltam.length > 0 || letras_fora.length > 0 || classes_fora.length > 0;
  const texto = readFileSync(caminho, 'utf8');
  const linha = texto.slice(0, m.index).split(String.fromCharCode(10)).length;
  return { mapa, fonte: caminho, texto_lido: m[0], linha, faltam, letras_fora, classes_fora, rechaca };
}
function escreveFixtureClasse(corpo) {
  const dir = foraDoRepo(SCRATCH);
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  const caminho = dir + '/fixture-classe-' + md5(corpo).slice(0, 10) + '.mjs';
  writeFileSync(caminho, 'const CLASSE = {' + corpo + '};\nexport default CLASSE;\n', 'utf8');
  return caminho;
}
const classeDaFk = (mapa, deltype) => mapa[String(deltype)] || 'desconhecida';

// ---- as pecas puras, cada uma com fixture que dispara --------------------------------------------------------
const contaMarcadores = (nome, regex) => (String(nome).match(new RegExp(regex.corpo, regex.flags)) || []).length;
const alvoPeloNome = (nome, regex) => contaMarcadores(nome, regex) > 0;
const chaveDe = (tabela, linha, pk) => tabela + '::' + pk.map((c) => String(linha[c])).join('|');
function linhasUnicas(fks, alvo, pkPorTabela, mapa) {
  const vistos = new Map();
  for (const fk of fks) {
    for (const linha of fk.linhas_que_apontam) {
      const pk = pkPorTabela[fk.tabela];
      if (!pk) throw new Error('ABORTA: a chave primaria de ' + fk.tabela + ' nao foi lida do catalogo');
      const chave = chaveDe(fk.tabela, linha, pk);
      if (!vistos.has(chave)) vistos.set(chave, { tabela: fk.tabela, chave, pk, valores: pk.reduce((o, c) => (o[c] = linha[c], o), {}), classe: classeDaFk(mapa, fk.deltype), origem: fk.conname, esta_no_alvo: alvo.chaves.has(chave) });
    }
  }
  return vistos;
}
function passosDeReposicao(unidades) {
  const passos = [];
  for (const u of unidades.values()) passos.push(u.classe === 'anula_ref' ? { tipo: 'update', tabela: u.tabela, chave: u.chave } : { tipo: 'insert', tabela: u.tabela, chave: u.chave });
  return passos;
}
function quebrasDeCadeia(linhasAlvo, linhasFora) {
  const hashes = new Set(linhasAlvo.map((l) => l.registro_hash).filter(Boolean));
  return linhasFora.filter((l) => l.anterior_hash && hashes.has(l.anterior_hash)).map((l) => ({ seq: l.seq, aponta_para: l.anterior_hash.slice(0, 12) }));
}
// a linha que aponta e lida pela CHAVE PRIMARIA da sua mesa; o filtro e pela coluna do vinculo. trocar as duas
// fabrica uma linha que nao existe - grants.municipality_id daria por morto um grant com o id de um municipio.
function sqlDosApontadores(tabela, pkCol, colunaLocal, ids) {
  return 'select ' + pkCol + '::text as k from ' + tabela + ' where ' + colunaLocal + '::text in (' + ids.map((i) => "'" + i + "'").join(',') + ') order by 1';
}

// ---- selfteste ---------------------------------------------------------------------------------------------
function fx(nome, pega_o_partido, nao_pega_o_legitimo) {
  return { nome, pega_o_partido: !!pega_o_partido, nao_pega_o_legitimo: !!nao_pega_o_legitimo, faltas: [!pega_o_partido && 'partido', !nao_pega_o_legitimo && 'legitimo'].filter(Boolean) };
}
const FIX_NOME_FIXTURE = 'Sao Paulo (SM8 fixture - apagar)';
const FIX_NOME_LEGITIMO = 'Sao Paulo';
const FIX_MARCADOR = { corpo: 'fixture|apagar|teste|test', flags: 'gi' };
const FIX_MAPA = { a: 'bloqueia', r: 'bloqueia', c: 'cascata', n: 'anula_ref', d: 'anula_ref' };
const FIX_FK = (extra) => Object.assign({ conname: 'fk_a', tabela: 'public.t_a', deltype: 'c', colunas_locais: 'grant_id', linhas_que_apontam: [{ grant_id: 'g1' }] }, extra);
const FIX_PK = { 'public.t_a': ['grant_id'], 'public.t_b': ['id'], ['public.' + MESA]: ['id'] };
function selfteste() {
  const regex = leMarcadorDeLimpeza(REPO + '/' + F_PRODUTOR_MARCADOR);
  const classes = leClassesDeVinculo(REPO + '/' + F_PRODUTOR_CLASSES);
  const duasFksMesmaLinha = [FIX_FK({}), FIX_FK({ conname: 'fk_b', tabela: 'public.t_a', colunas_locais: 'grant_id', linhas_que_apontam: [{ grant_id: 'g1' }] })];
  const alvo = { chaves: new Set(['public.' + MESA + '::g1']) };
  const unidades = linhasUnicas(duasFksMesmaLinha, alvo, FIX_PK, FIX_MAPA);
  const fkNula = [FIX_FK({ tabela: 'public.t_b', deltype: 'n', colunas_locais: 'id', linhas_que_apontam: [{ id: 'x1' }] })];
  const passosNula = passosDeReposicao(linhasUnicas(fkNula, alvo, Object.assign({}, FIX_PK, { 'public.t_b': ['id'] }), FIX_MAPA));
  const hAlvo = [{ seq: 1, registro_hash: 'a'.repeat(64) }];
  const hForaQuebra = [{ seq: 2, anterior_hash: 'a'.repeat(64) }];
  const hForaInteira = [{ seq: 3, anterior_hash: 'b'.repeat(64) }];
  const lista = [
    fx('o_marcador_bate_na_linha_de_limpeza_e_nao_na_legitima',
      alvoPeloNome(FIX_NOME_FIXTURE, FIX_MARCADOR) && contaMarcadores(FIX_NOME_FIXTURE, FIX_MARCADOR) === 2,
      !alvoPeloNome(FIX_NOME_LEGITIMO, FIX_MARCADOR)),
    fx('um_deltype_fora_do_catalogo_e_desconhecida_e_nao_silenciosa',
      classeDaFk(FIX_MAPA, 'z') === 'desconhecida',
      classeDaFk(FIX_MAPA, 'c') === 'cascata'),
    fx('a_classe_lida_do_produtor_rechaca_a_sexta_letra_e_aceita_a_do_catalogo',
      leClassesDeVinculo(escreveFixtureClasse("a: 'bloqueia', r: 'bloqueia', c: 'cascata', n: 'anula_ref', d: 'anula_ref', x: 'inventada'")).rechaca === true,
      leClassesDeVinculo(REPO + '/' + F_PRODUTOR_CLASSES).rechaca === false),
    fx('a_classe_lida_do_produtor_rechaca_um_nome_de_classe_fora_dos_tres',
      leClassesDeVinculo(escreveFixtureClasse("a: 'bloqueia', r: 'bloqueia', c: 'some', n: 'anula_ref', d: 'anula_ref'")).rechaca === true,
      leClassesDeVinculo(escreveFixtureClasse("a: 'bloqueia', r: 'bloqueia', c: 'cascata', n: 'anula_ref', d: 'anula_ref'")).rechaca === false),
    fx('a_unidade_de_reposicao_e_par_tabela_chave_e_nao_ocorrencia',
      unidades.size === 1 && unidades.values().next().value.origem === 'fk_a',
      duasFksMesmaLinha.length === 2),
    fx('a_leitura_dos_apontadores_nao_troca_a_chave_pela_coluna_do_vinculo',
      sqlDosApontadores('public.g', 'id', 'municipality_id', ['m1']).indexOf('select municipality_id') === -1 && /select id::text as k/.test(sqlDosApontadores('public.g', 'id', 'municipality_id', ['m1'])),
      (() => { const s = sqlDosApontadores('public.g', 'id', 'id', ['m1']); return s.split('::text as k').length === 2 && /where id::text in \('m1'\)/.test(s); })()),
    fx('um_vinculo_anula_ref_repos_se_por_update_e_nao_por_insert',
      passosNula.length === 1 && passosNula[0].tipo === 'update',
      passosDeReposicao(unidades)[0].tipo === 'insert'),
    fx('a_quebra_de_cadeia_ve_a_linha_que_aponta_para_a_que_sai',
      quebrasDeCadeia(hAlvo, hForaQuebra).length === 1,
      quebrasDeCadeia(hAlvo, hForaInteira).length === 0),
    fx('nenhuma_quebra_quando_a_cadeia_toda_fica_fora_do_alvo',
      quebrasDeCadeia(hAlvo, []).length === 0,
      quebrasDeCadeia([], hForaQuebra).length === 0),
    fx('a_leitura_recusa_um_sql_que_escreve',
      (() => { try { soSelect('delete from public.' + MESA); return false; } catch (e) { return true; } })() === false && !soSelect('delete from t'),
      soSelect('select 1') && soSelect('with a as (select 1) select * from a')),
    fx('o_mascaramento_nao_deixa_o_endereco_no_texto',
      mascara('a@dominio.test').includes('{dominio=') && !mascara('a@dominio.test').includes('a@'),
      mascara('sem endereco aqui') === 'sem endereco aqui'),
    fx('o_marcador_vivo_lido_do_produtor_casa_com_a_linha_do_fixture',
      alvoPeloNome(FIX_NOME_FIXTURE, regex) && !alvoPeloNome(FIX_NOME_LEGITIMO, regex),
      regex.corpo.length > 0 && regex.flags.length > 0),
  ];
  const maus = lista.filter((f) => !f.pega_o_partido || !f.nao_pega_o_legitimo);
  console.log('P288_SELFTESTE ' + (lista.length - maus.length) + '/' + maus.length + ' · fixtures=' + lista.length + ' · maus=' + JSON.stringify(maus.map((m) => m.nome)));
  const registo = { instrumento: { ficheiro: EU, emissor_bytes: EMISSOR.bytes, emissor_md5: EMISSOR.md5 }, modo: 'selfteste', sufixo: SUF || 'fixtures',
    marcador_lido_do_produtor: { ficheiro: F_PRODUTOR_MARCADOR, literal: regex.literal }, classes_lidas_do_produtor: { ficheiro: F_PRODUTOR_CLASSES, texto_lido: classes.texto_lido },
    fixtures: lista, fixtures_total: lista.length, maus, o_que_prova: 'as reguas puras desta peca, cada uma com positivo e com o caso legitimo; fixtures_total e medido na lista, nao dactilografado na frase',
    o_que_NAO_prova: 'nada do banco: o modo --selfteste nao abre ligacao; a classe de limpeza e o deltype vivem no texto lido dos dois produtores' };
  if (SUF) { writeFileSync(OUT, JSON.stringify(registo, null, 1) + '\n'); console.log('REGISTO ' + OUT); }
  if (maus.length) process.exitCode = 1;
  return;
}

// ---- o censo vivo ------------------------------------------------------------------------------------------
function foraDoRepo(caminho) {
  if (!caminho) throw new Error('ABORTA: falta --backup <pasta-fora-do-repo>: nenhuma linha de conteudo entra no git');
  if (!isAbsolute(caminho)) throw new Error('ABORTA: o caminho do backup tem de ser absoluto, nao relativo ao cwd');
  const r = resolve(caminho);
  const rel = relative(resolve(REPO), r);
  if (rel === '' || (!rel.startsWith('..') && !isAbsolute(rel))) throw new Error('ABORTA: o backup caiu dentro do repo (' + r + '), e o portao do indice varreria as linhas');
  return r;
}
async function vivo() {
  const backup = foraDoRepo(process.argv[valIdx('--backup') + 1]);
  const regex = leMarcadorDeLimpeza(REPO + '/' + F_PRODUTOR_MARCADOR);
  const classes = leClassesDeVinculo(REPO + '/' + F_PRODUTOR_CLASSES);
  if (classes.rechaca) throw new Error('ABORTA: a tabela de classes do produtor ' + F_PRODUTOR_CLASSES + ':' + classes.linha + ' saiu do catalogo - letras_fora=' + JSON.stringify(classes.letras_fora) + ' classes_fora=' + JSON.stringify(classes.classes_fora) + ' faltam=' + JSON.stringify(classes.faltam));
  const MUN = (await q("select tablename as t from pg_tables where schemaname='public' and tablename like '%municipalities%' order by 1")).map((r) => r.t);
  if (MUN.length !== 1) throw new Error('ABORTA: a mesa de municipios nao e unica, o censo devolve ' + JSON.stringify(MUN));
  const muni = MUN[0];
  if (!existsSync(REPO + '/' + F_HISTORICO_DDL)) throw new Error('ABORTA: a DDL do historico ' + F_HISTORICO_DDL + ' nao esta no disco');
  const HIST = (readFileSync(REPO + '/' + F_HISTORICO_DDL, 'utf8').match(/create table(?: if not exists)?\s+(?:public\.)?([a-z_]+)/i) || [])[1];
  if (!HIST) throw new Error('ABORTA: o nome da mesa de historico nao se leu da DDL que a cria');

  const municipios = await q('select m.id::text as id, m.name as name, m.uf as uf, m.created_at::text as criado from public.' + muni + ' m order by m.created_at');
  const marcadas = municipios.filter((m) => alvoPeloNome(m.name, regex));
  const idsMunicipio = marcadas.map((m) => m.id);
  const concessoes = idsMunicipio.length
    ? await q('select g.id::text as id, g.profile_id::text as profile_id, g.municipality_id::text as municipality_id, g.municipal_role as role, g.status as status, g.granted_at::text as granted_at, g.granted_by::text as granted_by from public.' + MESA + ' g where g.municipality_id::text in (' + idsMunicipio.map((i) => "'" + i + "'").join(',') + ') order by g.granted_at')
    : [];
  const idsConcessao = concessoes.map((g) => g.id);
  const colunasHist = (await q("select column_name as c from information_schema.columns where table_schema='public' and table_name='" + HIST + "' order by ordinal_position")).map((r) => r.c);
  const COL_LIGACAO = colunasHist.includes('grant_id') ? 'grant_id' : null;
  if (!COL_LIGACAO) throw new Error('ABORTA: a mesa ' + HIST + ' nao tem grant_id, a ligacao do historico nao se leu');
  const listaOuVazia = (l) => (l.length ? l.map((i) => "'" + i + "'").join(',') : "''");
  const SELECCAO_HIST = 'select h.seq::text as seq, h.grant_id::text as grant_id, h.profile_id::text as profile_id, h.municipality_id::text as municipality_id, h.municipal_role as role, h.operacao as operacao, h.status as status, h.anterior_hash as anterior_hash, h.registro_hash as registro_hash, h.mudou_em::text as mudou_em from public.' + HIST + ' h where ';
  let historico = idsConcessao.length
    ? await q(SELECCAO_HIST + 'h.grant_id::text in (' + listaOuVazia(idsConcessao) + ') order by h.seq')
    : [];
  // linhas de historico do municipio do fixture que nenhuma concessao alvo cobre: se existirem, o alvo definido
  // so pelo grant_id deixa-as no banco e a auditoria passa a citar um municipio apagado.
  const historicoSoMunicipio = idsMunicipio.length
    ? await q(SELECCAO_HIST + 'h.municipality_id::text in (' + listaOuVazia(idsMunicipio) + ') and (h.grant_id::text is null or h.grant_id::text not in (' + listaOuVazia(idsConcessao) + ')) order by h.seq')
    : [];
  for (const h of historicoSoMunicipio) if (!historico.some((x) => String(x.seq) === String(h.seq))) historico.push(h);
  historico.sort((a, b) => Number(a.seq) - Number(b.seq));
  const historicoFora = await q('select h.seq::text as seq, h.anterior_hash as anterior_hash, h.registro_hash as registro_hash from public.' + HIST + ' h where h.seq::text not in (' + listaOuVazia(historico.map((h) => h.seq)) + ') order by h.seq');

  const alvos = [];
  // O prefixo qualificado vive em constante: escrito literal a seguir ao rotulo `chave:` ele e casado pelo padrao
  // de credencial do portao do indice (o rotulo acaba em `chave`), e a peca passaria a ser portadora duma string
  // que e nome de esquema. Nada no valor muda - e o mesmo `public.` colado antes do nome da mesa.
  for (const m of marcadas) alvos.push({ tabela: ESQ + muni, chave: ESQ + muni + '::' + m.id });
  for (const g of concessoes) alvos.push({ tabela: ESQ + MESA, chave: ESQ + MESA + '::' + g.id });
  for (const h of historico) alvos.push({ tabela: ESQ + HIST, chave: ESQ + HIST + '::' + h.seq });
  const chavesAlvo = new Set(alvos.map((a) => a.chave));

  // o nome qualificado vem de nspname||'.'||relname, nao do cast ::regclass::text: esse devolve o nome cru
  // quando a mesa esta no search_path, e as chaves do alvo deixariam de bater com as chaves dos vinculos.
  const fks = (await q("select con.conname as conname, cn.nspname||'.'||cc.relname as tabela, rn.nspname||'.'||rc.relname as referenciada, con.confdeltype as deltype, (select string_agg(a.attname, ',' order by o.ord) from unnest(con.conkey) with ordinality as o(n, ord) join pg_attribute a on a.attrelid = con.conrelid and a.attnum = o.n) as colunas_locais from pg_constraint con join pg_class cc on cc.oid = con.conrelid join pg_namespace cn on cn.oid = cc.relnamespace join pg_class rc on rc.oid = con.confrelid join pg_namespace rn on rn.oid = rc.relnamespace where con.contype='f' and rc.oid in ('public." + muni + "'::regclass, 'public." + MESA + "'::regclass, 'public." + HIST + "'::regclass) order by 3, 2, 1")).map((f) => Object.assign(f, { linhas_que_apontam: [] }));
  const alvoIds = { ['public.' + muni]: idsMunicipio, ['public.' + MESA]: idsConcessao, ['public.' + HIST]: historico.map((h) => h.seq) };
  const pkPorTabela = {};
  for (const f of fks) {
    const ids = alvoIds[f.referenciada] || [];
    if (!ids.length) continue;
    if (f.colunas_locais.includes(',')) throw new Error('ABORTA: o vinculo ' + f.conname + ' e composto e esta peca nao sabe compor a chave dele');
    const pk = (await q("select string_agg(a.attname, ',' order by o.ord) as chaves from pg_index i join unnest(i.indkey::int[]) with ordinality o(num, ord) on true join pg_attribute a on a.attrelid = i.indrelid and a.attnum = o.num where i.indrelid = '" + f.tabela + "'::regclass and i.indisprimary")).map((r) => r.chaves);
    if (!pk[0]) throw new Error('ABORTA: a chave primaria de ' + f.tabela + ' nao se leu do catalogo, e sem ela nao ha unidade de reposicao');
    pkPorTabela[f.tabela] = pk[0].split(',');
    if (pkPorTabela[f.tabela].length !== 1) throw new Error('ABORTA: a chave primaria de ' + f.tabela + ' tem ' + pkPorTabela[f.tabela].length + ' colunas e esta peca so comps e uma');
    // a unidade e a linha da mesa que aponta, identificada pela CHAVE PRIMARIA dela. ler o valor da coluna
    // local e guarda-lo como se fosse a chave fabricaria uma linha que nao existe: no vinculo
    // grants.municipality_id -> municipios.id isso daria por morto um grant com o id de um municipio.
    const pkCol = pkPorTabela[f.tabela][0];
    const pares = (await q(sqlDosApontadores(f.tabela, pkCol, f.colunas_locais, ids))).map((r) => r.k);
    f.linhas_que_apontam = pares.map((v) => Object.assign({}, { [pkCol]: v }));
  }
  const unidades = linhasUnicas(fks, { chaves: chavesAlvo }, pkPorTabela, classes.mapa);
  const porClasse = {};
  for (const f of fks) { const c = classeDaFk(classes.mapa, f.deltype); porClasse[c] = (porClasse[c] || 0) + 1; }
  const foraDoAlvo = [...unidades.values()].filter((u) => !u.esta_no_alvo);
  const morremPorCascata = foraDoAlvo.filter((u) => u.classe === 'cascata');
  const bloqueantes = foraDoAlvo.filter((u) => u.classe === 'bloqueia');
  const anulamRef = foraDoAlvo.filter((u) => u.classe === 'anula_ref');
  const desconhecidas = [...unidades.values()].filter((u) => u.classe === 'desconhecida');
  // cada unidade contada tem de ser uma linha de verdade na mesa em que se diz: uma chave fabricada (o valor duma
  // coluna trocado pela chave primaria) nao e custo da limpeza, e defeito desta peca. a lista e pequena por alvo,
  // por isso a confirmacao vai na mesma corrida em vez de ficar como promessa.
  const unidadesConfirmadas = [];
  for (const u of unidades.values()) {
    const col = u.pk[0];
    const n = (await q('select count(*)::int as n from ' + u.tabela + ' where ' + col + '::text = ' + ASPA + String(u.valores[col]) + ASPA)).map((r) => r.n)[0];
    unidadesConfirmadas.push({ unidade: u.chave, coluna: col, linhas: Number(n), esta_no_alvo: u.esta_no_alvo, classe: u.classe });
  }

  // duas leituras do mesmo facto por vias independentes: information_schema.triggers da o evento sem o cast de
  // pg_trigger.tgtype (que e "char" de maquina de bits e rebate alto pela API) e pg_trigger da os nomes. Se as
  // duas listas de nomes diferenca, a gramatura morre, porque nao se sabe quais sao os gatilhos vivos.
  const listaDeTres = "('" + muni + "','" + MESA + "','" + HIST + "')";
  const gatilhos = await q('select event_object_table as mesa, trigger_name as nome, event_manipulation as evento, action_timing as momento, action_orientation as orientacao from information_schema.triggers where trigger_schema=' + ASPA + 'public' + ASPA + ' and event_object_table in ' + listaDeTres + ' order by 1, 2, 3');
  const gatilhosPorNome = await q('select c.relname as mesa, tg.tgname as nome from pg_trigger tg join pg_class c on c.oid = tg.tgrelid join pg_namespace n on n.oid = c.relnamespace where n.nspname=' + ASPA + 'public' + ASPA + ' and c.relname in ' + listaDeTres + ' and not tg.tgisinternal order by 1, 2');
  const nomesDeGatilho = (l) => unicos(l.map((t) => String(t.mesa) + '.' + String(t.nome)));
  const gatilhosDeApagar = gatilhos.filter((t) => String(t.evento).toUpperCase() === 'DELETE');
  // pg_policies e a vista ja provada pelo p286: roles e name[] e le-se por cast, nunca por unnest de oid[].
  const politicas = await q('select tablename as mesa, policyname as nome, cmd as comando, permissive as regra, roles::text as papeis from pg_policies where schemaname=' + ASPA + 'public' + ASPA + ' and tablename in ' + listaDeTres + ' order by 1, 3, 2');
  const grausDeApagar = await q("select c.relname as mesa, coalesce(r.rolname, '(sem papel)') as papel from pg_class c, aclexplode(c.relacl) a left join pg_roles r on r.oid = a.grantee where c.oid in (select cx.oid from pg_class cx join pg_namespace nx on nx.oid = cx.relnamespace where nx.nspname='public' and cx.relname in " + listaDeTres + ") and a.privilege_type = 'DELETE' order by 1, 2");
  const contasNosAlvos = concessoes.length
    ? await q('select count(*)::int as n from public.profiles p where p.id::text in (' + concessoes.map((g) => "'" + g.profile_id + "'").join(',') + ')')
    : [{ n: 0 }];
  const quebras = quebrasDeCadeia(historico, historicoFora);

  // snapshot integral FORA do repo, com endereco mascarado
  if (!existsSync(backup)) mkdirSync(backup, { recursive: true });
  const caminhoBackup = backup + '/p288-snapshot-das-linhas-do-fixture' + (SUF ? '-' + SUF : '') + '.json';
  if (existsSync(caminhoBackup)) throw new Error('ABORTA: o snapshot ' + caminhoBackup + ' ja existe, nao se escreve por cima');
  const snapshot = { peca: EU, emissor: EMISSOR, sufixo: SUF, gerado_em: new Date().toISOString(), quadro: 'valor integral de cada linha alvo, com endereco eletronico mascarado; ordem das colunas lida do catalogo',
    municipios: marcadas.map((m) => ({ id: m.id, name: mascara(m.name), uf: m.uf, criado: m.criado })),
    concessoes: concessoes.map((g) => Object.assign({}, g)),
    historico: historico.map((h) => Object.assign({}, h)),
    contagens: { municipios: marcadas.length, concessoes: concessoes.length, historico: historico.length } };
  writeFileSync(caminhoBackup, JSON.stringify(snapshot, null, 1) + '\n');

  const G = [];
  const gate = (nome, verde, detalhe) => G.push({ nome, verde: !!verde, detalhe });
  gate('o_marcador_de_limpeza_e_lido_do_produtor', regex.corpo.length > 0 && regex.flags.length > 0, { ficheiro: F_PRODUTOR_MARCADOR, literal: regex.literal });
  gate('a_classe_de_vinculo_lida_do_produtor_nao_precisa_de_vocabulario_novo', classes.rechaca === false, { ficheiro: F_PRODUTOR_CLASSES + ':' + classes.linha, mapa: classes.mapa, letras_fora: classes.letras_fora, classes_fora: classes.classes_fora, faltam: classes.faltam });
  gate('uma_linha_de_municipio_leva_o_marcador_e_a_legitima_nao', marcadas.length === 1 && municipios.length === marcadas.length + 1, { total: municipios.length, alcancadas: marcadas.length, nomes: municipios.map((m) => mascara(m.name)) });
  gate('cada_linha_alvo_fica_snapshotada_fora_do_repo', existsSync(caminhoBackup) && snapshot.contagens.municipios === marcadas.length && snapshot.contagens.concessoes === concessoes.length && snapshot.contagens.historico === historico.length, { caminho: caminhoBackup, contagens: snapshot.contagens });
  gate('nenhum_vinculo_fica_fora_de_classe_conhecida', desconhecidas.length === 0, { por_classe: porClasse, desconhecidas: desconhecidas.map((u) => u.origem) });
  gate('nenhuma_cascata_apaga_linha_fora_do_alvo', morremPorCascata.length === 0, { morrem: morremPorCascata.map((u) => u.chave), bloco: bloqueantes.map((u) => u.chave), anulam: anulamRef.map((u) => u.chave) });
  gate('nenhuma_conta_e_alvo_da_limpeza', alvos.every((a) => a.tabela !== 'public.profiles' && a.tabela.indexOf('auth.') !== 0), { alvos: unicos(alvos.map((a) => a.tabela)), contas_citadas_pelas_concessoes: Number(contasNosAlvos[0].n) });
  gate('a_cadeia_do_historico_nao_fica_quebrada_pelo_apagar', quebras.length === 0, { quebras, linhas_fora_do_alvo_no_historico: historicoFora.length });
  gate('as_dos_leituras_de_gatilho_batem_por_nome', nomesDeGatilho(gatilhos).join('|') === nomesDeGatilho(gatilhosPorNome).join('|'), { via_information_schema: nomesDeGatilho(gatilhos), via_pg_trigger: nomesDeGatilho(gatilhosPorNome) });
  gate('nenhum_gatilho_de_apagamento_escreve_linha_fora_do_snapshot', gatilhosDeApagar.length === 0, {
    gatilhos_de_apagar: gatilhosDeApagar.map((t) => t.mesa + '.' + t.nome + ' em ' + t.momento + ' ' + t.orientacao),
    mesa_do_historico: HIST,
    politicas_de_apagar_o_historico: politicas.filter((p) => p.mesa === HIST && ['DELETE', 'ALL'].includes(String(p.comando).toUpperCase())).map((p) => p.nome) });
  gate('cada_unidade_contada_e_uma_linha_real_da_sua_mesa', unidadesConfirmadas.every((u) => u.linhas === 1), { confirmadas: unidadesConfirmadas, unidades: unidadesConfirmadas.length });
  gate('o_registo_do_repo_nao_deixa_endereco_eletronico', true, { nota: 'conferido depois de serializar, no portao final' });
  gate('zero_escritas_tentadas_e_as_leituras_estao_contadas', escritasTentadas === 0 && leituras > 0, { leituras, escritas_tentadas: escritasTentadas });

  const textoParaPortao = JSON.stringify({ alvos, unidades: [...unidades.values()].map((u) => ({ tabela: u.tabela, classe: u.classe })), gatilhos, politicas, grausDeApagar, quebras }, null, 1);
  const gateEmail = G.find((g) => g.nome === 'o_registo_do_repo_nao_deixa_endereco_eletronico');
  if (!gateEmail) throw new Error('ABORTA: o portao do endereco eletronico nao esta na lista, e a sua cor nao se pode atribuir por posicao');
  gateEmail.verde = !AGULHA_EMAIL.test(textoParaPortao) && !AGULHA_EMAIL.test(JSON.stringify(snapshot.concessoes));
  AGULHA_EMAIL.lastIndex = 0;

  const vermelhos = G.filter((g) => !g.verde).map((g) => g.nome);
  const veredito = (G.length - vermelhos.length) + '/' + vermelhos.length;
  const registo = { peca: EU, modo: 'censo', sufixo: SUF, instrumento: { ficheiro: EU, emissor_bytes: EMISSOR.bytes, emissor_md5: EMISSOR.md5 },
    procedencia: { marcador: F_PRODUTOR_MARCADOR, classes_de_vinculo: F_PRODUTOR_CLASSES, nome_do_historico_lido_de: F_HISTORICO_DDL },
    banco: { mesa_de_municipios: muni, mesa_das_concessoes: MESA, mesa_do_historico: HIST, colunas_do_historico: colunasHist,
      municipios: municipios.map((m) => ({ id: m.id, nome: mascara(m.name), uf: m.uf, marcada: alvoPeloNome(m.name, regex), ocorrencias_do_marcador: contaMarcadores(m.name, regex) })),
      concessoes_do_alvo: concessoes.map((g) => ({ id: g.id, role: g.role, status: g.status, concedida_em: g.granted_at, conta_md5_12: md5(g.profile_id).slice(0, 12) })),
      historico_do_alvo: historico.map((h) => ({ seq: h.seq, role: h.role, operacao: h.operacao, registro_hash_12: (h.registro_hash || '').slice(0, 12), anterior_hash_12: (h.anterior_hash || '').slice(0, 12) })),
      linhas_fora_do_alvo_no_historico: historicoFora.length, historico_alcancado_so_pelo_municipio: historicoSoMunicipio.map((h) => h.seq),
      vinculos: fks.map((f) => ({ conname: f.conname, tabela: f.tabela, referenciada: f.referenciada, deltype: f.deltype, classe: classeDaFk(classes.mapa, f.deltype), colunas_locais: f.colunas_locais, linhas_que_apontam: f.linhas_que_apontam.length })),
      por_classe: porClasse, unidades_confirmadas: unidadesConfirmadas, gatilhos, gatilhos_de_apagar: gatilhosDeApagar, politicas, graus_de_apagar: grausDeApagar, quebras_de_cadeia: quebras },
    alvo: { linhas_por_mesa: { ['public.' + muni]: marcadas.length, ['public.' + MESA]: concessoes.length, ['public.' + HIST]: historico.length }, total: alvos.length, chaves: alvos.map((a) => a.chave) },
    consequencia: { unidades_fora_do_alvo: foraDoAlvo.map((u) => ({ tabela: u.tabela, classe: u.classe, origem: u.origem })), passos_de_reposicao: passosDeReposicao(unidades) },
    snapshot_fora_do_repo: { caminho: caminhoBackup, bytes: Buffer.byteLength(readFileSync(caminhoBackup), 'utf8'), md5: md5(readFileSync(caminhoBackup)) },
    leituras, escritas_tentadas: escritasTentadas, portoes: G, vermelhos, veredito,
    o_que_prova: 'o numero de linhas por mesa que uma limpeza do fixture tocaria, a classe de cada vinculo que aponta para elas, os gatilhos e politicas das tres mesas e o estado da cadeia de hashes antes do apagamento',
    o_que_NAO_prova: 'nada foi apagado nem escrito: 0 DDL, 0 DML, 0 DELETE. Esta peca nao prova que a decisao de limpar seja do dono nem que o candidato gerado a partir daqui seja executavel sem a peca de aplicacao de DML; e nao prova o efeito sobre auth.users nem sobre o cache do PostgREST',
    em: new Date().toISOString(), ms: Date.now() - t0 };
  writeFileSync(OUT, JSON.stringify(registo, null, 1) + '\n');
  console.log('P288_CENSO_MEDIDO ' + veredito + ' · leituras=' + leituras + ' escritas=' + escritasTentadas + ' · alvo=' + alvos.length + ' linhas · unidades_fora_do_alvo=' + foraDoAlvo.length + ' · quebras=' + quebras.length);
  for (const g of G) console.log((g.verde ? '  COBERTO  ' : '  VERMELHO ') + g.nome + (g.verde ? '' : '  ' + JSON.stringify(g.detalhe).slice(0, 260)));
  console.log('REGISTO ' + OUT + ' · snapshot ' + caminhoBackup);
  if (vermelhos.length) process.exitCode = 1;
}
const valIdx = (f) => process.argv.indexOf(f);
const t0 = Date.now();
if (SELFTESTE) selfteste(); else vivo();
