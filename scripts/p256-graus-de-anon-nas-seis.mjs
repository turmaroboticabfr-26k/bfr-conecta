// P256-PEN-50 - gerador da candidata e da reversao de DDL sobre os graus de mesa do papel anon (SO LEITURA).
// porque: a linha PEN-50 nasce desta ronda - o p254 mediu doze mesas e seis delas tem entrada nominal `anon=` no
// ACL, duas delas com DML completo. Nomes e palavras vem do catalogo vivo e do registo do p254, nunca datilografados:
// a reversao tem de devolver as palavras que o catalogo lista, porque a ordem e o vocabulario sao do servidor.
// o que esta peca NAO faz: nao aplica nada, nao escreve no banco, nao toca em policies, grants de outras mesas,
// funcoes, dados, nem no pg_default_acl (objectos futuros herdam graus do anon - isso e outra linha e outro OK).
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { HOST, sql } from 'file:///C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta/scripts/c2-lib.mjs';

const REPO = 'C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta';
const SUF = process.env.P256_SUF ? '-' + process.env.P256_SUF : '';
const REGISTO_254 = REPO + '/evidence/p254-exposicao-anonima-das-doze-01-12-sm117g.json';
const CANDIDATA = REPO + '/scripts/p256-pen50-graus-de-anon-ddl-candidata.sql';
const REVERSAO = REPO + '/scripts/p256-pen50-graus-de-anon-ddl-reversao.sql';
const OUT = REPO + '/evidence/p256-geracao-das-duas-paginas' + SUF + '.json';
const EU = REPO + '/scripts/p256-graus-de-anon-nas-seis.mjs';
const md5 = (b) => createHash('md5').update(b).digest('hex');
const sim = (v) => v === true || v === 'true';
const nao = (v) => v === false || v === 'false';

// --- o registo certifica a premissa: as doze mesas com a sua ACL lida no vivo ---
if (!existsSync(REGISTO_254)) throw new Error('ABORTA: sem registo do produtor em ' + REGISTO_254);
const bytes254 = readFileSync(REGISTO_254);
const reg254 = JSON.parse(bytes254.toString('utf8'));
const produtor = REPO + '/' + String(reg254.instrumento);
if (!existsSync(produtor)) throw new Error('ABORTA: o instrumento declarado no registo nao resolve em disco: ' + reg254.instrumento);
const pb = readFileSync(produtor);
if (pb.length !== reg254.emissor_bytes || md5(pb) !== reg254.emissor_md5) {
  throw new Error('ABORTA: o produtor do registo mudou desde a corrida (' + pb.length + '/' + md5(pb) + ' vs ' + reg254.emissor_bytes + '/' + reg254.emissor_md5 + ')');
}
const temAnonNoAcl = (texto) => /(?:^|[{,])anon=([a-zA-Z*]+)/.exec(String(texto || ''));
const doze = Array.isArray(reg254.catalogo) ? reg254.catalogo : [];
if (doze.length !== 12) throw new Error('ABORTA: o catalogo do p254 traz ' + doze.length + ' linhas, nao doze');
const SEIS = doze.filter((r) => temAnonNoAcl(r.acl_texto) !== null).map((r) => r.mesa).sort();
if (SEIS.length !== 6) throw new Error('ABORTA: a predica do grau do anon da ' + SEIS.length + ' mesas, nao seis: ' + SEIS.join(','));
const SOZE = doze.filter((r) => temAnonNoAcl(r.acl_texto) === null).map((r) => r.mesa).sort();
if (new Set(SEIS).size !== 6 || new Set(SOZE).size !== 6) throw new Error('ABORTA: as duas classes nao particionam as doze');

// --- o vivo: palavras por mesa (aclexplode) e o texto da ACL, lidos na mesma corrida ---
const asList = SEIS.map((m) => "'" + m + "'").join(', ');
const vivo = await sql(
  'select c.relname as mesa, c.relacl::text as acl_texto, ' +
    "coalesce(string_agg(distinct a.privilege_type, ',' order by a.privilege_type), '') as palavras, " +
    "coalesce(string_agg(distinct pg_get_userbyid(a.grantor), ',' order by pg_get_userbyid(a.grantor)), '') as outorgantes, " +
    "coalesce(bool_or(a.is_grantable), false)::text as algum_grant_option " +
    'from pg_class c join pg_namespace n on n.oid = c.relnamespace ' +
    "left join lateral aclexplode(c.relacl) a on a.grantee = (select oid from pg_roles where rolname = 'anon') " +
    "where n.nspname = 'public' and c.relname in (" + asList + ") and c.relkind = 'r' group by 1, 2 order by 1");
if (vivo.length !== 6) throw new Error('ABORTA: o vivo devolve ' + vivo.length + ' das seis mesas');
const palavrasDaAcl = (texto) => { const m = temAnonNoAcl(texto); return m ? m[1] : ''; };
const contemPublic = (texto) => /(?:^|[{,])=[a-zA-Z*]+\//.test(String(texto || ''));
const porMesa = {};
for (const v of vivo) {
  const palavras = String(v.palavras).split(',').filter((x) => x.length > 0).sort();
  porMesa[v.mesa] = {
    mesa: v.mesa,
    acl_texto: v.acl_texto,
    letras: palavrasDaAcl(v.acl_texto),
    letras_contadas: palavrasDaAcl(v.acl_texto).length,
    palavras,
    palavras_contadas: palavras.length,
    outorgantes: String(v.outorgantes),
    grant_option: v.algum_grant_option === 'true',
    entrada_de_public: contemPublic(v.acl_texto),
  };
}
for (const m of SEIS) if (!porMesa[m]) throw new Error('ABORTA: sem linha viva para a mesa ' + m);
const bateLetrasPalavras = SEIS.every((m) => porMesa[m].letras_contadas === porMesa[m].palavras_contadas);
if (!bateLetrasPalavras) throw new Error('ABORTA: letras e palavras nao batem por mesa, a leitura nao e a mesma');
if (SEIS.some((m) => porMesa[m].entrada_de_public)) throw new Error('ABORTA: ha entrada de PUBLIC onde a peca so trata anon - a peca teria de ser outra');
if (SEIS.some((m) => porMesa[m].grant_option)) throw new Error('ABORTA: algum grau do anon e grantable: a reversao precisaria de GRANT OPTION e a candidata de CASCADE');

// --- cada palavra tem de ser reconhecida pelo executor, senao a reversao rebate ao aplicar ---
const reconhecidas = {};
const naoReconhecidas = [];
for (const m of SEIS) {
  for (const p of porMesa[m].palavras) {
    try {
      const r = await sql('select has_table_privilege(\'anon\', \'public.' + m + '\', \'' + p + '\')::text as pode');
      reconhecidas[m + '.' + p] = String(r[0].pode);
    } catch (e) {
      naoReconhecidas.push({ mesa: m, palavra: p, erro: String(e.message).slice(0, 90) });
    }
  }
}
let enganoRebate = '';
try { await sql("select has_table_privilege('anon', 'public." + SEIS[0] + "', 'NAOEXISTE')::text as pode"); } catch (e) { enganoRebate = String(e.message).slice(0, 60); }
if (naoReconhecidas.length > 0) throw new Error('ABORTA: palavras que o executor nao reconhece: ' + JSON.stringify(naoReconhecidas));
if (enganoRebate === '') throw new Error('ABORTA: a sonda de reconhecimento nao rebate num nome inventado, logo nao prova nada');
const soAnonPode = Object.values(reconhecidas);
if (soAnonPode.some((v) => v !== 'true')) throw new Error('ABORTA: o catalogo lista um grau que o executor nega ao anon: ' + JSON.stringify(reconhecidas));

// --- o censo largo, lido na mesma corrida: as seis sao uma fracao medida, nao a porta toda ---
const censo = await sql(
  "select (select count(*)::int from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r') as mesas_no_publico, " +
    "(select count(distinct c.oid)::int from pg_class c join pg_namespace n on n.oid = c.relnamespace cross join lateral aclexplode(c.relacl) a " +
    "join pg_roles r on r.oid = a.grantee where n.nspname = 'public' and c.relkind = 'r' and r.rolname = 'anon') as mesas_com_grau_de_anon, " +
    "(select count(*)::int from pg_class c join pg_namespace n on n.oid = c.relnamespace cross join lateral aclexplode(c.relacl) a " +
    "join pg_roles r on r.oid = a.grantee where n.nspname = 'public' and c.relkind = 'r' and r.rolname = 'anon') as graus_de_anon_em_mesas");
if (censo.length !== 1) throw new Error('ABORTA: o censo largo nao devolve uma linha');
if (Number(censo[0].mesas_com_grau_de_anon) < 6) throw new Error('ABORTA: o censo diz ' + censo[0].mesas_com_grau_de_anon + ' mesas com grau de anon, menos do que as seis desta peca');

// --- as duas paginas, com a premissa, o que nao toca e a forma de execucao no cabecalho ---
const em = new Date().toISOString();
const euBuf = readFileSync(EU);
const cabecalho = (titulo, fecha, linhasDeRodape) => [
  '-- ' + titulo,
  '-- GERADA por scripts/p256-graus-de-anon-nas-seis.mjs a partir do catalogo vivo (' + em + '); NAO EDITAR A MAO.',
  '-- Premissa medida: evidence/p254-exposicao-anonima-das-doze-01-12-sm117g.json (' + reg254.em + '), instrumento ' +
    reg254.instrumento + ', emissor ' + reg254.emissor_bytes + ' B / md5 ' + String(reg254.emissor_md5).slice(0, 12) + '.',
  '-- NAO APLICAR SEM FRASE LITERAL DO UTILIZADOR. O que esta medido: ' + fecha,
  '-- O que nao toca: authenticated, service_role, postgres, policies (essa e a peca p255 da PEN-47, linha e OK proprios),',
  '--   grants de funcoes (p143, ja aplicada), vistas, dados, e o mecanismo pg_default_acl, que continua a dar grau do',
  '--   anon a mesas novas - essa e outra decisao, fora desta peca.',
  '-- Alcance com conta lida nesta corrida, nao estimativa: o censo do publico da ' +
    censo[0].mesas_com_grau_de_anon + ' mesas com grau nominal do anon, num total de ' + censo[0].mesas_no_publico +
    ' mesas e ' + censo[0].graus_de_anon_em_mesas + ' graus. Esta peca trata as ' + SEIS.length +
    ' do censo das doze; as outras ' + (Number(censo[0].mesas_com_grau_de_anon) - SEIS.length) + ' ficam por tratar e pedem linha propria.',
  '-- Forma de execucao: uma so transaccao, com as duas marcas nos bytes crus (/^BEGIN;/m e /^COMMIT;/m), que e a regua do',
  '--   aplicador. ' + linhasDeRodape,
  '',
  "BEGIN;",
  "SET LOCAL statement_timeout = '120s';",
  "SET LOCAL lock_timeout = '10s';",
  '',
].join('\n');
const rodape = '\nCOMMIT;\n';
const resumoDasSeis = SEIS.map((m) => m + ' (' + porMesa[m].letras + ')').join(', ');
const candTexto = cabecalho(
  'P256 candidata (PEN-50) - revoga todos os graus de mesa do papel anon nas seis mesas onde o anon tem entrada nominal no ACL.',
  'seis mesas com entrada nominal de anon: ' + resumoDasSeis + '. Nenhuma das seis da ao anon o grau de escrita a (INSERT),',
  'meia peca aplicada deixaria o anon com graus a meio e sem caminho de volta simetrico, e e isso que a transaccao impede.') +
  SEIS.map((m) => 'REVOKE ALL ON TABLE public.' + m + ' FROM anon;').join('\n') + rodape;
const revTexto = cabecalho(
  'P256 reversao (PEN-50) - devolve ao anon exactamente as palavras de grau que a candidata revogou, mesa por mesa.',
  'as palavras vem de aclexplode, nao da memoria: ' + SEIS.map((m) => m + '={' + porMesa[m].palavras.join(' ') + '}').join('; ') + '.',
  'a reversao devolve a lista medida do catalogo e nao uma reconstrucao lembrada, e por isso o vocabulario e a ordem do servidor.') +
  SEIS.map((m) => 'GRANT ' + porMesa[m].palavras.join(', ') + ' ON TABLE public.' + m + ' TO anon;').join('\n') + rodape;

const escreve = (nome, texto) => {
  const buf = Buffer.from(texto, 'utf8');
  if (existsSync(nome)) {
    const antigo = readFileSync(nome);
    if (md5(antigo) === md5(buf)) return { nome: nome.slice(REPO.length + 1), bytes: antigo.length, md5: md5(antigo).slice(0, 12), escrito: false, motivo: 'identico_ao_existente' };
    throw new Error('ABORTA: a pagina existe com bytes diferentes, nao se escreve por cima: ' + nome + ' (' + antigo.length + '/' + md5(antigo).slice(0, 12) + ' vs ' + buf.length + '/' + md5(buf).slice(0, 12) + ')');
  }
  writeFileSync(nome, buf);
  return { nome: nome.slice(REPO.length + 1), bytes: buf.length, md5: md5(buf).slice(0, 12), escrito: true, motivo: 'criado_nesta_corrida' };
};
const cand = escreve(CANDIDATA, candTexto);
const rev = escreve(REVERSAO, revTexto);

const saida = {
  em,
  instrumento: 'scripts/p256-graus-de-anon-nas-seis.mjs',
  emissor_bytes: euBuf.length,
  emissor_md5: md5(euBuf),
  host_prefixo: String(HOST).slice(0, 8),
  escrita_no_banco: false,
  chamadas_de_escrita: 0,
  premissa: { registo: REGISTO_254.slice(REPO.length + 1), em: reg254.em, instrumento: reg254.instrumento, emissor_bytes: reg254.emissor_bytes, emissor_md5: reg254.emissor_md5 },
  origem_dos_nomes: 'catalogo do registo p254, filtrado pela predica "o texto da ACL tem entrada nominal anon="',
  seis_mesas: SEIS,
  outras_seis_sem_grau_de_anon: SOZE,
  censo_alargado: censo[0],
  esta_peca_cobre: SEIS.length,
  estado_antes_por_mesa: SEIS.map((m) => porMesa[m]),
  letras_e_palavras_batem: bateLetrasPalavras,
  palavras_reconhecidas_pelo_executor: reconhecidas,
  sonda_de_reconhecimento_rebate_em_nome_inventado: enganoRebate,
  pagina_candidata: cand,
  pagina_reversao: rev,
  o_que_prova: 'as seis mesas existem no vivo com entrada nominal de anon, as palavras da reversao sao as do catalogo por duas rotas (aclexplode e a contagem de letras do ACL), nenhuma e grantable, nenhuma mesa tem entrada de PUBLIC, e cada palavra e reconhecida pelo executor.',
  o_que_NAO_prova: 'que o banco esteja assim no instante de aplicar - o preflight volta a medir antes de cada execucao; nem que o produto nao chame nenhuma destas seis mesas como anonimo - isso e a conferencia no browser; nem o efeito sobre objectos futuros criados com o default_acl.',
  o_que_este_verde_nao_autoriza: ['aplicar este DDL', 'publicar', 'escrever no banco', 'mint ou rotacao de credenciais', 'git push'],
};
const textoSaida = JSON.stringify(saida, null, 2);
if (existsSync(OUT)) throw new Error('ABORTA: o registo ja existe, de um P256_SUF novo: ' + OUT);
writeFileSync(OUT, textoSaida);
console.log('P256_GERACAO_OK registo=' + OUT);
console.log('seis=' + SEIS.join(' '));
for (const m of SEIS) console.log('  ' + m + ' letras=' + porMesa[m].letras + ' palavras=' + porMesa[m].palavras.join(','));
console.log('candidata=' + cand.nome + ' ' + cand.bytes + 'B ' + cand.md5 + ' escrito=' + cand.escrito);
console.log('reversao =' + rev.nome + ' ' + rev.bytes + 'B ' + rev.md5 + ' escrito=' + rev.escrito);
