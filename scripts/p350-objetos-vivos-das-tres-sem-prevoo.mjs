#!/usr/bin/env node
// P350 — o que ja existe no banco dos objectos que as tres linhas COM_PECA_SEM_PREVOO nomeiam.
//
// porque esta peca existe: o censo p342 resgata a candidata destas tres linhas pela celula do ledger
//   (rota_da_peca = celula) e as tres paginas que apanha trazem na grafia o id de OUTRA linha
//   (ah2-calendario, p278-pen56, p258-pen08), sem preflight, sem aplicador e sem reversao ligada.
//   Antes de haver porta de DDL a pedir, tem de se saber se o objecto daquelas paginas ja vive no
//   catalogo: o cabecalho de scripts/p73-rm52-estado-calendario.mjs alega que as tres mesas do
//   calendario foram criadas a 18/11, o que faria da linha PEN-29 uma celula sem sinal datado e nao
//   uma DDL por aplicar. Nao se decide por prosa: decide-se por SELECT.
// o que faz: le o registo p342 (caminho em argv, nunca lembrado), filtra as linhas da classe, extrai
//   de cada .sql os nomes que as proprias instrucoes CREATE declaram, conta as instrucoes e as
//   extraccoes e ABORTA se diferem (um verbo sem nome e a sonda cega, nao o ficheiro), pergunta o
//   existirem a pg_catalog e pg_policies e emite por linha o veredicto.
// so leitura: SELECTs de pg_catalog e pg_policies; a unica escrita e este registo. Zero DDL, zero DML.
// o que NAO prova: que a pagina resolva a linha (existir nao e suficiencia); o conteudo das mesas;
//   o estado das outras 26 linhas do grupo; nem a frescura do preflight da PEN-64, que e outra peca.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { sql } from './c2-lib.mjs';

const REPO = 'C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta';
const SUF = (process.env.P350_SUF || '').trim();
if (!/^sm\d+[a-z]$/.test(SUF)) throw new Error('ABORTA: P350_SUF tem de ter a forma sm<numero><letra> — sobrescrever o registo apaga o instante anterior');
const OUT = join(REPO, `evidence/p350-objetos-vivos-das-tres-sem-prevoo-${SUF}.json`);
if (existsSync(OUT)) throw new Error('ABORTA: ' + OUT + ' existe — correr com P350_SUF=novo, nunca por cima');

const CAMINHO_P342 = (process.argv[2] || '').trim();
if (!CAMINHO_P342) throw new Error('ABORTA: argv[2] e o caminho do registo do p342 (a peca nao lembra nomes de ronda)');
if (!existsSync(CAMINHO_P342)) throw new Error('ABORTA: ' + CAMINHO_P342 + ' nao existe em disco');

const CLASSE = 'COM_PECA_SEM_PREVOO';

const REGRAS = [
  ['table', /create\s+table\s+(?:if\s+not\s+exists\s+)?(?:[\w]+\.)?"?([a-z_][a-z0-9_]*)"?\s*\(/gi],
  ['function', /create\s+(?:or\s+replace\s+)?function\s+(?:[\w]+\.)?"?([a-z_][a-z0-9_]*)"?\s*\(/gi],
  ['policy', /create\s+policy\s+(?:if\s+not\s+exists\s+)?"?([a-z_][a-z0-9_]*)"?\s+on\s+(?:[\w]+\.)?"?([a-z_][a-z0-9_]*)"?/gi],
  ['trigger', /create\s+(?:or\s+replace\s+)?(?:constraint\s+)?trigger\s+(?:if\s+not\s+exists\s+)?"?([a-z_][a-z0-9_]*)"?\s+(?:before|after|instead\s+of)\s+([\w\s]+?)\s+on\s+(?:[\w]+\.)?"?([a-z_][a-z0-9_]*)"?/gi],
  ['index', /create\s+(?:unique\s+)?index\s+(?:if\s+not\s+exists\s+)?(?:[\w]+\.)?"?([a-z_][a-z0-9_]*)"?\s+on\s+(?:[\w]+\.)?"?([a-z_][a-z0-9_]*)"?/gi],
];
// os verbos contados a parte, para a extraccao ter de bater com o que a pagina escreve
const CONTADOR = /create\s+(?:or\s+replace\s+)?(?:table|function|policy|trigger|index)\b/gi;

function extrai(texto) {
  const saida = [];
  for (const [classe, re] of REGRAS) {
    for (const m of texto.matchAll(re)) saida.push({ classe, nome: m[1], alvo: m[2] || null });
  }
  return saida;
}

// ---- selfteste: a extraccao tem de ter positivo e o aborto tambem ----
const FIXTURE_OK = `
create table if not exists public.faro_fixture (id bigint primary key);
create or replace function public.faro_func_fixture() returns trigger as $$ begin return new; end $$ language plpgsql;
create policy faro_pol_fixture on public.faro_fixture for select using (true);
create trigger faro_tri_fixture after insert on public.faro_fixture for each row execute function public.faro_func_fixture();
create index faro_idx_fixture on public.faro_fixture (id);
`;
const FIXTURE_CEGA = `create table public.faro_fora_da_forma (id int);
create policy "Policy Com Espacos" on public.faro_fora_da_forma for all using (true);`;
const selfteste = (() => {
  const bons = extrai(FIXTURE_OK);
  const verbosBons = (FIXTURE_OK.match(CONTADOR) || []).length;
  const cegos = extrai(FIXTURE_CEGA);
  const verbosCegos = (FIXTURE_CEGA.match(CONTADOR) || []).length;
  const classesVistas = [...new Set(bons.map((b) => b.classe))].sort();
  return {
    fixture_completo: { nomes: bons.map((b) => b.nome), verbos_contados: verbosBons, extraccoes: bons.length, classes: classesVistas },
    fixture_que_de_abortar: { verbos_contados: verbosCegos, extraccoes: cegos.length, divergem: verbosCegos !== cegos.length },
    passa: verbosBons === bons.length && bons.length === 5 && classesVistas.length === 5 && verbosCegos !== cegos.length,
  };
})();
if (!selfteste.passa) throw new Error('ABORTA: selfteste do extractor partido — ' + JSON.stringify(selfteste));

// ---- o que o catalogo pergunta, uma consulta por classe de objecto ----
const IDENT = /^[a-z_][a-z0-9_]*$/;
const PERGUNTAS = {
  table: (n) => `select count(*)::int as n from pg_class c join pg_namespace ns on ns.oid = c.relnamespace
    where ns.nspname = 'public' and c.relkind in ('r','p','v','m') and c.relname = '${n}'`,
  function: (n) => `select count(*)::int as n from pg_proc p join pg_namespace ns on ns.oid = p.pronamespace
    where ns.nspname = 'public' and p.proname = '${n}'`,
  policy: (n) => `select count(*)::int as n from pg_policies where schemaname = 'public' and policyname = '${n}'`,
  trigger: (n) => `select count(*)::int as n from pg_trigger t join pg_class c on c.oid = t.tgrelid
    join pg_namespace ns on ns.oid = c.relnamespace where not t.tgisinternal and ns.nspname = 'public' and t.tgname = '${n}'`,
  index: (n) => `select count(*)::int as n from pg_index i join pg_class c on c.oid = i.indexrelid
    join pg_namespace ns on ns.oid = c.relnamespace where ns.nspname = 'public' and c.relname = '${n}'`,
};

const origem = JSON.parse(readFileSync(CAMINHO_P342, 'utf8'));
const esperadas = origem.por_classe?.[CLASSE];
if (typeof esperadas !== 'number') throw new Error('ABORTA: o registo lido nao tem por_classe.' + CLASSE);
const linhas = (origem.linhas || []).filter((r) => r.classe === CLASSE);
if (linhas.length !== esperadas) throw new Error(`ABORTA: por_classe diz ${esperadas} e a lista devolve ${linhas.length} — o agregado e a lista divergem`);

const emissorFicheiro = 'scripts/p350-objetos-vivos-das-tres-sem-prevoo.mjs';
const emissorBytes = readFileSync(join(REPO, emissorFicheiro)).length;
const emissorMd5 = createHash('md5').update(readFileSync(join(REPO, emissorFicheiro))).digest('hex');

const medidas = [];
for (const linha of linhas) {
  const caminhos = linha.caminhos_das_candidatas_da_celula || [];
  if (!caminhos.length) throw new Error('ABORTA: ' + linha.id + ' esta na classe sem caminho de candidata — a peca nao inventa o ficheiro');
  const porPagina = [];
  for (const rel of caminhos) {
    const absoluto = join(REPO, rel);
    if (!existsSync(absoluto)) throw new Error('ABORTA: ' + rel + ' citado pelo p342 nao existe em disco');
    const cru = readFileSync(absoluto, 'utf8');
    const verbos = (cru.match(CONTADOR) || []).length;
    const nomes = extrai(cru);
    if (verbos !== nomes.length) throw new Error('ABORTA: ' + rel + ' tem ' + verbos + ' instrucoes CREATE e a extraccao le ' + nomes.length + ' nomes — a sonda estaria cega');
    const reversaoPorNome = rel.replace('candidata', 'reversao');
    const objetos = [];
    for (const o of nomes) {
      if (!IDENT.test(o.nome)) throw new Error('ABORTA: o nome ' + o.nome + ' nao cabe no identificador — nao se interpola as cegas');
      const r = await sql(PERGUNTAS[o.classe](o.nome));
      objetos.push({ classe: o.classe, nome: o.nome, alvo: o.alvo, no_catalogo: Number(r[0].n) });
    }
    porPagina.push({
      pagina: rel,
      bytes: Buffer.byteLength(cru, 'utf8'),
      md5: createHash('md5').update(cru).digest('hex'),
      instrucoes_create: verbos,
      reversao_pelo_nome_da_pagina: { caminho: reversaoPorNome, existe: existsSync(join(REPO, reversaoPorNome)) },
      objetos,
      existentes: objetos.filter((o) => o.no_catalogo > 0).length,
      em_falta: objetos.filter((o) => o.no_catalogo === 0).length,
    });
  }
  const total = porPagina.reduce((a, p) => a + p.objetos.length, 0);
  const viv = porPagina.reduce((a, p) => a + p.existentes, 0);
  medidas.push({
    id: linha.id,
    rota_da_peca: linha.rota_da_peca,
    linhas_do_ledger_que_casam: linha.linhas_do_ledger_que_casam,
    mtime_da_candidata: linha.mtime_da_candidata,
    veredicto: total === 0 ? 'SEM_OBJETO_EXTRAVEL' : viv === total ? 'OBJETO_JA_EXISTE_NO_AR' : viv === 0 ? 'OBJETO_NAO_EXISTE_NO_AR' : 'EXISTENCIA_PARCIAL',
    objetos_no_total: total,
    objetos_vivos: viv,
    paginas: porPagina,
  });
}

const registo = {
  tipo: 'objetos_vivos_das_linhas_sem_prevoo',
  em: new Date().toISOString(),
  sufixo: SUF,
  peca: emissorFicheiro,
  emissor_bytes: emissorBytes,
  emissor_md5: emissorMd5,
  registo_lido: CAMINHO_P342.replace(REPO + '/', ''),
  origem_em: origem.em,
  classe_julgada: CLASSE,
  agregado_do_origem: esperadas,
  metodo: 'nomes lidos dos CREATE da propria pagina; existencia perguntada a pg_class/pg_proc/pg_policies/pg_trigger/pg_index por nome exato no esquema public; zero escrita; zero DDL',
  selfteste,
  linhas: medidas,
};
writeFileSync(OUT, JSON.stringify(registo, null, 2) + '\n');
for (const m of medidas) {
  console.log(`${m.id} [${m.veredicto}] ${m.objetos_vivos}/${m.objetos_no_total} objetos vivos no catalogo`);
  for (const p of m.paginas) {
    console.log(`  pagina ${p.pagina} (${p.bytes} B / ${p.md5}) CREATE=${p.instrucoes_create} reversao_por_nome_existe=${p.reversao_pelo_nome_da_pagina.existe}`);
    console.log('  ' + p.objetos.map((o) => `${o.classe}:${o.nome}=${o.no_catalogo}`).join(' '));
  }
}
console.log('P350_OBJETOS_MEDIDOS ' + medidas.length + '/0 · registo ' + OUT.replace(REPO + '/', ''));
