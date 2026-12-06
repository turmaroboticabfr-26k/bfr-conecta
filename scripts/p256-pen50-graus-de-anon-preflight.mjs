// P256-PEN-50 - preflight da candidata `p256-pen50-graus-de-anon-ddl-candidata.sql` (SO LEITURA).
// porque: a linha PEN-50 nasceu desta ronda - o p254 mediu doze mesas e seis dao graus nominais ao anon. Esta peca
// re-meude o estado de antes, o raio de impacto (funcoes, ganchos, vistas que citam as seis) e a forma das duas
// paginas, e recusa a candidata se algo tiver mudado desde a corrida que a justifica. Nada escreve no banco.
// modos: (default) = candidata antes de aplicar; --reversao = confere que o banco ja esta no estado da candidata,
// para que a pagina de reversao seja a inversa medida e nao uma reconstrucao lembrada. Nos dois modos a expectativa de
// grau sai do modo (funcoes puras logo depois do censo vivo): no candidata o vivo contem o anon, no reversao nao.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { HOST, sql } from 'file:///C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta/scripts/c2-lib.mjs';

const REPO = 'C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta';
const MODO = process.argv.includes('--reversao') ? 'reversao' : 'candidata';
const SUF = process.env.P256_SUF ? '-' + process.env.P256_SUF : '';
const REGISTO_254 = REPO + '/evidence/p254-exposicao-anonima-das-doze-01-12-sm117g.json';
const REGISTO_256 = REPO + '/evidence/p256-geracao-das-duas-paginas-sm118h.json';
const FICHEIROS = {
  candidata: REPO + '/scripts/p256-pen50-graus-de-anon-ddl-candidata.sql',
  reversao: REPO + '/scripts/p256-pen50-graus-de-anon-ddl-reversao.sql',
};
const OUT = REPO + '/evidence/p256-pen50-preflight-' + MODO + SUF + '.json';
const EU = REPO + '/scripts/p256-pen50-graus-de-anon-preflight.mjs';

const md5 = (b) => createHash('md5').update(b).digest('hex');
const sim = (v) => v === true || v === 'true';
const nao = (v) => v === false || v === 'false';
const ler = (nome) => {
  if (!existsSync(nome)) throw new Error('ABORTA: sem ficheiro em ' + nome);
  const buf = readFileSync(nome);
  return { texto: buf.toString('utf8'), bytes: buf.length, md5: md5(buf) };
};
const semComentarios = (texto) => String(texto).split('\n').filter((x) => !/^\s*--/.test(x)).join('\n');
const frases = (texto) => semComentarios(texto).split(';').map((s) => s.replace(/\s+/g, ' ').trim()).filter((s) => s.length > 0);
const REVOCA = /^REVOKE ALL ON TABLE public\.([a-z0-9_]+) FROM ([a-z_]+)$/i;
const OUTORGA = /^GRANT ([A-Za-z, ]+) ON TABLE public\.([a-z0-9_]+) TO ([a-z_]+)$/i;
const LICITOS = /^(BEGIN|COMMIT|ROLLBACK|SET LOCAL|REVOKE|GRANT)\b/i;
const ordem = (a) => a.slice().sort().join(',');
const palavrasDe = (texto) => String(texto).split(',').map((x) => x.trim().toUpperCase()).filter((x) => x.length > 0).sort();

const parsesRevogacoes = (texto) => frases(texto).filter((s) => /^REVOKE/i.test(s)).map((s) => REVOCA.exec(s)).filter(Boolean)
  .map((m) => ({ mesa: m[1], papel: m[2].toLowerCase() }));
const parsesOutorgas = (texto) => frases(texto).filter((s) => /^GRANT/i.test(s)).map((s) => OUTORGA.exec(s)).filter(Boolean)
  .map((m) => ({ mesa: m[2], papel: m[3].toLowerCase(), palavras: palavrasDe(m[1]) }));
const foraDosLicitos = (texto) => frases(texto).filter((s) => !LICITOS.test(s));
const mesasMencionadas = (texto) => [...semComentarios(texto).matchAll(/public\.([a-z0-9_]+)/gi)].map((x) => x[1]);
const papeisNasFrases = (texto) => frases(texto).filter((s) => /^(GRANT|REVOKE)/i.test(s)).map((s) => {
  const m = (s.match(/\bTO\s+([a-z_]+)/i) || s.match(/\bFROM\s+([a-z_]+)/i) || [])[1];
  return m ? m.toLowerCase() : null;
}).filter((x) => x !== null && x !== 'public' && x !== 'anon');
const paginaValida = (texto) => {
  const s = semComentarios(texto);
  const st = /SET LOCAL statement_timeout = '(\d+)s'/.exec(s);
  const lk = /SET LOCAL lock_timeout = '(\d+)s'/.exec(s);
  return {
    comeca_em_begin: /^\s*BEGIN\s*;/i.test(s.trim()),
    begins: (s.match(/\bBEGIN\b/gi) || []).length,
    commits: (s.match(/\bCOMMIT\b/gi) || []).length,
    statement_timeout_s: st ? Number(st[1]) : null,
    lock_timeout_s: lk ? Number(lk[1]) : null,
  };
};
const PADROES_DE_PESSOAL = [
  /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+\.[A-Za-z]{2,}/g,
  /\b\d{11}\b/g,
  /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{6,}\b/g,
  /\b(palavra[-_ ]?passe|senha|apikey|access[_-]?token|service[_-]?key)\s*[:=]/gi,
];
const contaPessoal = (texto) => PADROES_DE_PESSOAL.map((p) => (String(texto).match(p) || []).length).reduce((a, b) => a + b, 0);

const portoes = [];
const g = (nome, verde, detalhe) => { portoes.push({ nome, verde: !!verde, detalhe }); };
const fixtures = [];
const fx = (nome, disparou, naoDisparou) => { fixtures.push({ nome, dispara: !!disparou, nao_dispara: !!naoDisparou }); };

// 1) as pecas resolvidas em disco e os dois produtores conferidos pela pegada, nao pela memoria
const bytes254 = readFileSync(REGISTO_254);
const reg254 = JSON.parse(bytes254.toString('utf8'));
const bytes256 = readFileSync(REGISTO_256);
const reg256 = JSON.parse(bytes256.toString('utf8'));
const cand = ler(FICHEIROS.candidata);
const rev = ler(FICHEIROS.reversao);
const eu = ler(EU);
const pegada = (reg, chave) => {
  const nome = REPO + '/' + String(reg.instrumento);
  if (!existsSync(nome)) return { nome: String(reg.instrumento), resolve: false, bate: false };
  const b = readFileSync(nome);
  return { nome: String(reg.instrumento), resolve: true, bytes: b.length, bate: b.length === reg.emissor_bytes && md5(b) === reg.emissor_md5 };
};
const peg254 = pegada(reg254);
const peg256 = pegada(reg256);
let leituraRebate = false;
try { ler(REPO + '/scripts/p256-pec-a-que-nao-existe-' + process.pid + '.sql'); } catch (e) { leituraRebate = /ABORTA/.test(String(e.message)); }
fx('ler_pec_a_inexistente_rebate_alto_e_as_quatro_necessarias_existem', leituraRebate === true,
  existsSync(FICHEIROS.candidata) && existsSync(FICHEIROS.reversao) && existsSync(REGISTO_254) && existsSync(REGISTO_256));
g('pecas_lidas_e_emissores_dos_produtores_fixados_em_disco', peg254.bate && peg256.bate, {
  registo_254: { nome: REGISTO_254.slice(REPO.length + 1), bytes: bytes254.length, md5: md5(bytes254).slice(0, 12), em: reg254.em, produtor: peg254 },
  registo_256: { nome: REGISTO_256.slice(REPO.length + 1), bytes: bytes256.length, md5: md5(bytes256).slice(0, 12), em: reg256.em, produtor: peg256 },
  candidata: { nome: FICHEIROS.candidata.slice(REPO.length + 1), bytes: cand.bytes, md5: cand.md5.slice(0, 12) },
  reversao: { nome: FICHEIROS.reversao.slice(REPO.length + 1), bytes: rev.bytes, md5: rev.md5.slice(0, 12) },
  preflight: { bytes: eu.bytes, md5: eu.md5.slice(0, 12) },
});

// 2) os seis nomes vem do registo do produtor e o vivo confirma a mesma classe por duas rotas
const SEIS = Array.isArray(reg256.seis_mesas) ? reg256.seis_mesas.slice().sort() : [];
if (SEIS.length !== 6) throw new Error('ABORTA: o registo do gerador traz ' + SEIS.length + ' mesas');
if (!SEIS.every((m) => /^[a-z_][a-z0-9_]*$/.test(m))) throw new Error('ABORTA: nome de mesa fora da gramatica, nada de interpolar: ' + SEIS.join(','));
const doze = Array.isArray(reg254.catalogo) ? reg254.catalogo : [];
const temAnonNoAcl = (texto) => /(?:^|[{,])anon=([a-zA-Z*]+)/.exec(String(texto || ''));
const seisDoRegisto254 = doze.filter((r) => temAnonNoAcl(r.acl_texto) !== null).map((r) => r.mesa).sort();
const asList = SEIS.map((m) => "'" + m + "'").join(', ');
// uma so construcao de padrao, usada tal e qual nas duas engines: a SQL (via ~*) e a JS (via RegExp). Fronteiras
// escritas como classe de caracteres, porque o escape de palavra difere entre as duas e a divergencia e silenciosa.
const padraoDe = (nome) => "(^|[^a-z0-9_])" + nome + "([^a-z0-9_]|$)";
const PADRAO_UNIAO = "(^|[^a-z0-9_])(" + SEIS.join('|') + ")([^a-z0-9_]|$)";
const regexDe = (padrao) => new RegExp(padrao, 'i');
const vivo = await sql(
  'select c.relname as mesa, c.relacl::text as acl_texto, c.relrowsecurity::text as rls_on, ' +
    "coalesce(string_agg(distinct a.privilege_type, ',' order by a.privilege_type), '') as palavras, " +
    "coalesce(bool_or(a.is_grantable), false)::text as grantable, " +
    "coalesce(bool_or((a.privilege_type = 'INSERT')), false)::text as pode_inserir " +
    'from pg_class c join pg_namespace n on n.oid = c.relnamespace ' +
    "left join lateral aclexplode(c.relacl) a on a.grantee = (select oid from pg_roles where rolname = 'anon') " +
    "where n.nspname = 'public' and c.relname in (" + asList + ") and c.relkind = 'r' group by 1, 2, 3 order by 1");
if (vivo.length !== 6) throw new Error('ABORTA: o vivo devolve ' + vivo.length + ' das seis mesas');
const porMesa = {};
for (const v of vivo) {
  porMesa[v.mesa] = {
    letras: (temAnonNoAcl(v.acl_texto) || [null, ''])[1],
    letras_contadas: (temAnonNoAcl(v.acl_texto) || [null, ''])[1].length,
    palavras: palavrasDe(v.palavras),
    rls_on: v.rls_on,
    grantable: sim(v.grantable),
    pode_inserir: sim(v.pode_inserir),
    entrada_de_public: /(?:^|[{,])=[a-zA-Z*]+\//.test(String(v.acl_texto)),
  };
}
const rotasBatem = ordem(SEIS) === ordem(seisDoRegisto254) && ordem(SEIS) === ordem(Object.keys(porMesa).sort());
// Quatro portoes desta peca comparam o vivo com a pagina, e no modo candidata o vivo e exactamente o estado de antes
// que a pagina descreve. Depois da escrita o anon nao tem nenhuma entrada nas seis, pelo que uma expectativa
// emprestada do censo de 01/12 deixa de ter positivo possivel: foi isso que deu os quatro vermelhos do q50, com o
// portao 11 (o unico que ja sabia o modo) verde na mesma corrida. As expectativas passam a sair do modo por funcoes
// puras, que os fixtures exercitam nas duas faces sem depender do mundo; o que e estavel nos dois modos fica sendo a
// identidade das seis mesas, a classe de cada grau, a RLS e a forma das duas paginas.
const letrasEsperadas = (antes, revogada, modo) => (modo === 'candidata' || !revogada ? String(antes || '') : '');
const palavrasEsperadasNaPagina = (antes, vivo, modo) => (modo === 'candidata' ? vivo : antes);
const mesasComInsercaoEsperadas = (listaDoRegisto, modo) => (modo === 'candidata' ? listaDoRegisto.slice() : []);
const somaDeListas = (listas) => listas.reduce((a, p) => a + p.length, 0);
const somaDePalavrasEsperadas = (listasDoVivo, listasDoRegisto, modo) => somaDeListas(modo === 'candidata' ? listasDoVivo : listasDoRegisto);
const antesDoRegisto = (mesa) => {
  const e = (Array.isArray(reg256.estado_antes_por_mesa) ? reg256.estado_antes_por_mesa : []).find((x) => x.mesa === mesa) || {};
  return { letras: String(e.letras || ''), palavras: Array.isArray(e.palavras) ? e.palavras.slice().sort() : [] };
};
const revogacoes = parsesRevogacoes(cand.texto);
const revogadasPorAnon = revogacoes.filter((r) => r.papel === 'anon').map((r) => r.mesa);
fx('letras_de_anon_esperadas_em_reversao_nao_emprestam_o_censo_de_antes',
  letrasEsperadas('arwdDxtm', true, 'reversao') === '' && letrasEsperadas('arwdDxtm', false, 'reversao') === 'arwdDxtm',
  letrasEsperadas('arwdDxtm', true, 'candidata') === 'arwdDxtm' && letrasEsperadas('', true, 'candidata') === '');
fx('palavras_esperadas_na_pagina_em_reversao_vem_do_registo_e_nao_do_vivo_sem_grau',
  palavrasEsperadasNaPagina(['MAINTAIN', 'SELECT'], [], 'reversao').join('|') === 'MAINTAIN|SELECT',
  palavrasEsperadasNaPagina(['MAINTAIN', 'SELECT'], ['DELETE'], 'candidata').join('|') === 'DELETE');
fx('mesas_com_insercao_esperadas_em_reversao_sao_zero_e_no_candidata_as_do_registo',
  mesasComInsercaoEsperadas(['attendance', 'grades'], 'reversao').length === 0,
  mesasComInsercaoEsperadas(['attendance', 'grades'], 'candidata').join(',') === 'attendance,grades');
fx('soma_de_palavras_em_reversao_nao_leva_o_zero_do_vivo',
  somaDePalavrasEsperadas([[], []], [['MAINTAIN', 'SELECT'], ['MAINTAIN', 'SELECT']], 'reversao') === 4,
  somaDePalavrasEsperadas([['MAINTAIN', 'SELECT']], [['MAINTAIN', 'SELECT'], ['MAINTAIN', 'SELECT']], 'candidata') === 2 &&
    somaDePalavrasEsperadas([[], []], [['MAINTAIN', 'SELECT']], 'candidata') === 0);
const letrasDoModo = Object.fromEntries(SEIS.map((m) => [m, letrasEsperadas(antesDoRegisto(m).letras, revogadasPorAnon.includes(m), MODO)]));
const letrasBatem = SEIS.every((m) => porMesa[m].letras === letrasDoModo[m]);
g('as_seis_sao_as_mesas_por_tres_rotas_registo_vivo_paginas',
  rotasBatem && letrasBatem && ordem(SEIS) === ordem(mesasMencionadas(cand.texto).filter((m) => SEIS.includes(m))) &&
  doze.length === 12 && Array.isArray(reg256.outras_seis_sem_grau_de_anon) && reg256.outras_seis_sem_grau_de_anon.length === 6,
  { modo: MODO, do_registo_254: seisDoRegisto254, do_registo_256: SEIS, do_vivo: ordem(Object.keys(porMesa).sort()),
    letras_do_vivo: Object.fromEntries(SEIS.map((m) => [m, porMesa[m].letras])),
    letras_esperadas_no_modo: letrasDoModo,
    letras_do_gerador: Object.fromEntries(SEIS.map((m) => [m, antesDoRegisto(m).letras])),
    revogadas_na_pagina: ordem(revogadasPorAnon),
    mesas_fora_das_seis_nas_paginas: [...new Set(mesasMencionadas(cand.texto).concat(mesasMencionadas(rev.texto)))].filter((m) => !SEIS.includes(m)) });

// 3) a reversao devolve as palavras do catalogo, letra a letra, e nenhuma lista sai da memoria. A referencia e do modo:
//    no candidata e o vivo (que ainda contem o grau), no reversao e o registo do gerador, porque a pagina nao pode
//    ser conferida contra um grau que a peca acabou de apagar. Que o vivo esta sem grau e a clausula do portao 11.
const outorgas = parsesOutorgas(rev.texto);
const referenciaDe = (mesa) => palavrasEsperadasNaPagina(antesDoRegisto(mesa).palavras, porMesa[mesa] ? porMesa[mesa].palavras : [], MODO);
const letrasDeReferencia = (mesa) => (MODO === 'candidata' ? (porMesa[mesa] ? porMesa[mesa].letras_contadas : -1) : antesDoRegisto(mesa).letras.length);
const palavrasDivergem = outorgas.map((o) => {
  const esperadas = referenciaDe(o.mesa);
  const daPagina = o.palavras;
  const letras = letrasDeReferencia(o.mesa);
  return daPagina.join('|') === esperadas.join('|') && daPagina.length === letras
    ? null : o.mesa + ': pagina={' + daPagina.join(',') + '} esperado={' + esperadas.join(',') + '} vivo={' + (porMesa[o.mesa] ? porMesa[o.mesa].palavras.join(',') : '') + '} letras=' + letras;
}).filter((x) => x !== null);
fx('palavras_a_mais_na_pagina_chumbam_neste_predicado',
  parsesOutorgas('GRANT SELECT, INSERT ON TABLE public.' + SEIS[0] + ' TO anon;').some((o) => o.palavras.join('|') !== referenciaDe(o.mesa).join('|')),
  outorgas.every((o) => o.palavras.join('|') === referenciaDe(o.mesa).join('|')));
g('reversao_devolve_as_palavras_medidas_por_aclexplode',
  outorgas.length === 6 && palavrasDivergem.length === 0 && ordem(outorgas.map((o) => o.mesa)) === ordem(SEIS) &&
  outorgas.every((o) => o.papel === 'anon') && frases(rev.texto).filter((s) => /^REVOKE/i.test(s)).length === 0,
  { modo: MODO,
    por_mesa: Object.fromEntries(outorgas.map((o) => [o.mesa, o.palavras.join(',') + ' (' + o.palavras.length + '/' + letrasDeReferencia(o.mesa) + ')'])),
    esperadas_por_mesa: Object.fromEntries(outorgas.map((o) => [o.mesa, referenciaDe(o.mesa).join(',')])),
    vivas_por_mesa: Object.fromEntries(outorgas.map((o) => [o.mesa, (porMesa[o.mesa] ? porMesa[o.mesa].palavras : []).join(',')])),
    divergem: palavrasDivergem, revoke_na_reversao: frases(rev.texto).filter((s) => /^REVOKE/i.test(s)) });

// 4) o que o anon pode fazer hoje, medido por classe: no mundo de antes as quatro mesas rm nao dao INSERT, so
//    attendance e grades dao; no mundo de depois da escrita nenhuma das seis da, e e isso que a candidata promete.
const comInsercao = SEIS.filter((m) => porMesa[m].pode_inserir);
const semInsercao = SEIS.filter((m) => !porMesa[m].pode_inserir);
const letrasDoRegisto = (r) => { const m = temAnonNoAcl(r.acl_texto); return m ? m[1] : ''; };
const comInsercaoNoRegisto = doze.filter((r) => SEIS.includes(r.mesa) && /a/.test(letrasDoRegisto(r))).map((r) => r.mesa).sort();
const grantables = SEIS.filter((m) => porMesa[m].grantable);
const publicas = SEIS.filter((m) => porMesa[m].entrada_de_public);
const palavrasNoVivo = SEIS.map((m) => porMesa[m].palavras);
const palavrasNoRegisto = SEIS.map((m) => antesDoRegisto(m).palavras);
const insercaoEsperada = mesasComInsercaoEsperadas(comInsercaoNoRegisto, MODO);
const palavrasEsperadas = somaDePalavrasEsperadas(palavrasNoVivo, palavrasNoRegisto, MODO);
const reconhecidas = reg256.palavras_reconhecidas_pelo_executor || {};
fx('letra_de_insercao_dispara_no_texto_da_acl_e_nao_no_rm', /a/.test('arwdDxtm') === true, /a/.test('rm') === false);
fx('normalizador_de_booleans_do_registo_aceita_texto_e_recusa_o_contrario', sim('true') === true && nao('false') === true && nao('true') === false, sim('false') === false && nao('1') === false);
g('graus_de_escrita_e_de_opcao_lidos_por_classe_nao_por_lista',
  ordem(comInsercao) === ordem(insercaoEsperada) && comInsercaoNoRegisto.length === 2 &&
  semInsercao.length === SEIS.length - insercaoEsperada.length &&
  grantables.length === 0 && publicas.length === 0 &&
  SEIS.every((m) => sim(porMesa[m].rls_on)) && Object.keys(reconhecidas).length === palavrasEsperadas &&
  Object.values(reconhecidas).every((v) => v === 'true') && String(reg256.sonda_de_reconhecimento_rebate_em_nome_inventado).length > 0,
  { modo: MODO, com_insert_no_vivo: comInsercao, com_insert_esperada_no_modo: insercaoEsperada, com_insert_no_registo: comInsercaoNoRegisto, sem_insert: semInsercao,
    grant_option_em_alguma: grantables, entradas_de_public: publicas,
    rls_por_mesa: Object.fromEntries(SEIS.map((m) => [m, porMesa[m].rls_on])),
    palavras_esperadas_pela_soma: palavrasEsperadas, soma_no_vivo: somaDeListas(palavrasNoVivo), soma_no_registo: somaDeListas(palavrasNoRegisto),
    palavras_reconhecidas_no_gerador: Object.keys(reconhecidas).length,
    todas_verdadeiras: Object.values(reconhecidas).every((v) => v === 'true'),
    sonda_de_reconhecimento_rebate: String(reg256.sonda_de_reconhecimento_rebate_em_nome_inventado).slice(0, 40) });

// 5) raio de impacto nas funcoes: quem cita as seis e o que o anon pode executar la
//    a uniao (no WHERE) e as seis predicados por mesa (no SELECT) sao a mesma construcao de padrao: se uma linha
//    casar pela uniao e por nenhuma mesa, a leitura nao e a mesma e o portao chumba.
const colunasDeCita = SEIS.map((m) => "(p.prosrc ~* '" + padraoDe(m) + "')::text as cita_" + m).join(', ');
const funcs = await sql(
  'select p.oid, p.proname::text as nome, pg_get_function_identity_arguments(p.oid)::text as args, ' +
    "p.prosecdef::text as definer, pg_get_userbyid(p.proowner)::text as dono, " +
    "has_function_privilege('anon', p.oid, 'EXECUTE')::text as anon_executa, " + colunasDeCita + ' ' +
    "from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.prosrc ~* '" + PADRAO_UNIAO + "' order by 2");
const anonPodeExecutar = funcs.filter((f) => sim(f.anon_executa)).map((f) => f.nome + '(' + f.args + ')');
const funcoesSemCita = funcs.filter((f) => !SEIS.some((m) => sim(f['cita_' + m]))).map((f) => f.nome);
fx('padrao_de_citacao_case_na_fronteira_e_recuse_a_palavra_colada',
  regexDe(padraoDe('attendance')).test("from('attendance')") === true,
  regexDe(padraoDe('attendance')).test('bfr_audit_lesson_attendance_change') === false);
fx('padrao_de_citacao_recusa_grades_colado_em_upgrades',
  regexDe(padraoDe('grades')).test('select * from public.grades where 1=1') === true,
  regexDe(padraoDe('grades')).test('audit_upgrades_table') === false);
g('raio_de_impacto_funcoes_lido_no_catalogo',
  funcs.length > 0 && anonPodeExecutar.length === 0 && funcoesSemCita.length === 0,
  { citam_as_seis: funcs.length, definidoras: funcs.filter((f) => sim(f.definer)).length,
    donos: [...new Set(funcs.map((f) => f.dono))].sort(), anon_pode_executar: anonPodeExecutar, sem_cita_lida: funcoesSemCita,
    citadas_por_mesas: Object.fromEntries(SEIS.map((m) => [m, funcs.filter((f) => sim(f['cita_' + m])).length])),
    amostra: funcs.slice(0, 6).map((f) => f.nome + '(' + f.args + ') definer=' + f.definer + ' anon=' + f.anon_executa) });

// 6) ganchos e vistas sobre as seis: um ganho com dono que nao bypassa RLS seria quebra invisivel desta peca
const ganchos = await sql(
  "select t.tgname::text as gancho, c.relname::text as mesa, p.proname::text as funcao, p.prosecdef::text as definer, " +
    "pg_get_userbyid(p.proowner)::text as dono from pg_trigger t join pg_class c on c.oid = t.tgrelid " +
    "join pg_namespace n on n.oid = c.relnamespace join pg_proc p on p.oid = t.tgfoid " +
    "where n.nspname = 'public' and c.relname in (" + asList + ") and not t.tgisinternal order by 2, 1");
const vistas = await sql(
  "select c.relname::text as vista, c.relacl::text as acl, pg_get_viewdef(c.oid, true)::text as def " +
    "from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'v' order by 1");
const vistasQueCitam = vistas.filter((v) => regexDe(PADRAO_UNIAO).test(String(v.def))).map((v) => v.vista);
const ganchosForaDoDono = ganchos.filter((x) => nao(x.definer) || x.dono !== 'postgres').map((x) => [x.mesa, x.gancho, x.funcao, x.definer, x.dono].join(':'));
g('ganchos_e_vistas_sobre_as_seis_lidos_no_vivo',
  ganchos.length > 0 && ganchosForaDoDono.length === 0 && vistasQueCitam.length === 0,
  { ganchos: ganchos.map((x) => x.mesa + '.' + x.gancho + ' -> ' + x.funcao + ' definer=' + x.definer + ' dono=' + x.dono),
    ganchos_fora_da_forma_segura: ganchosForaDoDono, vistas_publicas: vistas.length, vistas_que_citam_as_seis: vistasQueCitam });

// 7) a conferencia de aplicacao tem de vir do registo, nao de uma frase: o que cada uma das seis devolve hoje. As duas
//    listas comparadas sao ambas lidas de discos anteriores a esta corrida (as chamadas do p254 e a classe de INSERT do
//    p254), porque esta portao se declara lido do registo: preso ao vivo, ele deixava de ter positivo depois da escrita.
const chamadas = (reg254.chamadas || []).filter((c) => SEIS.includes(c.mesa));
const recusadas = chamadas.filter((c) => c.recusa === true).map((c) => c.mesa);
const vazias200 = chamadas.filter((c) => c.recusa === false && c.status === 200 && c.corpo_vazio === true && c.bytes === 2).map((c) => c.mesa);
const esperaDiverge = chamadas.filter((c) => !(c.status === 401 || (c.status === 200 && c.corpo_vazio === true))).map((c) => c.mesa + '=' + c.status);
const conferenciaBate = ordem(recusadas) === ordem(comInsercaoNoRegisto);
fx('conferencia_de_aplicacao_compara_registo_com_registo_e_nao_com_o_vivo',
  ordem(['grades', 'attendance']) !== ordem(mesasComInsercaoEsperadas(['attendance', 'grades'], 'reversao')),
  conferenciaBate === true && ordem(recusadas) === ordem(comInsercaoNoRegisto));
g('conferencia_de_aplicacao_lida_do_registo_do_p254',
  chamadas.length === 6 && conferenciaBate && recusadas.length === 2 && vazias200.length === 4 && esperaDiverge.length === 0 &&
  (reg254.chamadas || []).length === 12,
  { lidas: chamadas.length, das_doze: (reg254.chamadas || []).length, ja_recusadas_hoje: recusadas, corpo_vazio_a_200_hoje: vazias200,
    classe_de_insercao_do_registo: comInsercaoNoRegisto, vivas_com_insert_no_modo: comInsercao, modo: MODO,
    por_mesas: Object.fromEntries(chamadas.map((c) => [c.mesa, 'http=' + c.status + ' bytes=' + c.bytes + ' recusa=' + c.recusa + ' causa=' + (c.causa ? String(c.causa.code) + '/' + String(c.causa.mensagem).slice(0, 44) : 'null')])),
    formas_fora_do_esperado: esperaDiverge });

// 8) a candidata: exactamente seis revogacoes, so o papel anon, nenhum grant dentro dela
const grantsNaCandidata = frases(cand.texto).filter((s) => /^GRANT/i.test(s));
g('candidata_tem_as_seis_revogacoes_na_forma_exigida',
  revogacoes.length === 6 && ordem(revogacoes.map((r) => r.mesa)) === ordem(SEIS) && revogacoes.every((r) => r.papel === 'anon') &&
  grantsNaCandidata.length === 0 && new Set(revogacoes.map((r) => r.mesa)).size === 6,
  { lidas: revogacoes.length, papeis: [...new Set(revogacoes.map((r) => r.papel))].sort(), grant_na_candidata: grantsNaCandidata,
    mesas: revogacoes.map((r) => r.mesa) });

// 9) nada fora do pedido nas duas paginas
const foraC = foraDosLicitos(cand.texto);
const foraR = foraDosLicitos(rev.texto);
const papeisForaC = papeisNasFrases(cand.texto);
const papeisForaR = papeisNasFrases(rev.texto);
fx('papel_fora_do_anon_dispara_neste_predicado', papeisNasFrases('GRANT SELECT ON TABLE public.grades TO authenticated;').includes('authenticated') === true,
  papeisNasFrases('REVOKE ALL ON TABLE public.grades FROM anon;').length === 0);
fx('frase_fora_dos_licitos_dispara_neste_predicado', foraDosLicitos('BEGIN;\nALTER TABLE public.grades OWNER TO anon;\nCOMMIT;').length === 1,
  foraDosLicitos('BEGIN;\nSET LOCAL lock_timeout = \'10s\';\nCOMMIT;').length === 0);
g('nada_fora_das_seis_mesas_dos_licitos_nem_de_outro_papel',
  foraC.length === 0 && foraR.length === 0 && papeisForaC.length === 0 && papeisForaR.length === 0 &&
  [...new Set(mesasMencionadas(cand.texto).concat(mesasMencionadas(rev.texto)))].filter((m) => !SEIS.includes(m)).length === 0,
  { frases_fora_na_candidata: foraC, frases_fora_na_reversao: foraR, papeis_fora_do_anon_na_candidata: papeisForaC,
    papeis_fora_do_anon_na_reversao: papeisForaR, frases_lidas: { candidata: frases(cand.texto).length, reversao: frases(rev.texto).length } });

// 10) transaccao e prazos nas duas paginas
const fc = paginaValida(cand.texto);
const fr = paginaValida(rev.texto);
const naBanda = (v, min, max) => v !== null && v >= min && v <= max;
const paginasBatem = fc.statement_timeout_s === fr.statement_timeout_s && fc.lock_timeout_s === fr.lock_timeout_s;
fx('pagina_sem_commit_chumba_neste_predicado', paginaValida('BEGIN;\nSET LOCAL statement_timeout = \'120s\';\nREVOKE ALL ON TABLE public.grades FROM anon;').commits === 0, fc.commits === 1);
g('transacao_e_prazos_nas_duas_paginas',
  [fc, fr].every((f) => f.begins === 1 && f.commits === 1 && f.comeca_em_begin && naBanda(f.statement_timeout_s, 5, 300) && naBanda(f.lock_timeout_s, 1, 120)) && paginasBatem,
  { candidata: fc, reversao: fr, valores_iguais_nas_duas: paginasBatem, bandas: { statement_timeout_s: [5, 300], lock_timeout_s: [1, 120] } });

// 11) o objeto: o anon ainda tem graus (candidata) / ja nao tem nenhum (reversao)
const grausRestantes = SEIS.filter((m) => porMesa[m].palavras.length > 0);
if (MODO === 'candidata') {
  g('o_anon_tem_graus_nas_seis_no_vivo_a_peca_muda_algo',
    grausRestantes.length === 6 && SEIS.every((m) => porMesa[m].letras.length > 0),
    { graus_por_mesa: Object.fromEntries(SEIS.map((m) => [m, porMesa[m].letras + ' -> ' + porMesa[m].palavras.join(',')])), sem_grau: SEIS.filter((m) => porMesa[m].palavras.length === 0) });
} else {
  g('o_anon_nao_tem_graus_nas_seis_no_vivo_a_peca_foi_aplicada',
    grausRestantes.length === 0 && SEIS.every((m) => porMesa[m].letras === ''),
    { graus_por_mesa: Object.fromEntries(SEIS.map((m) => [m, porMesa[m].letras + ' -> ' + porMesa[m].palavras.join(',')])), ainda_com_grau: grausRestantes });
}

// 12) varredura de pessoal nos dois registos, nas duas paginas e no meu fonte, com positivo composto em execucao
const fxPosMail = 'amostra' + String.fromCharCode(64) + 'exemplo.test';
const fxPosToken = 'eyJhbGciOiJIUzI1NiJ9.' + 'A'.repeat(24) + '.' + 'B'.repeat(28);
fx('varredura_de_pessoal_dispara_no_email_e_nao_num_nome_de_ficheiro', contaPessoal(fxPosMail) > 0, contaPessoal('p256-pen50-graus-de-anon-ddl-candidata.sql') === 0);
fx('varredura_de_pessoal_dispara_no_digesto_de_onze_digitos_e_nao_noutro', contaPessoal('1234567890' + '1') > 0, contaPessoal('123456789') === 0);
fx('varredura_de_pessoal_dispara_num_jwt_de_forma_completa', contaPessoal(fxPosToken) > 0, contaPessoal('eyJhbGciOiJIUzI1NiJ9') === 0);
const achados = { registo_254: contaPessoal(JSON.stringify(reg254)), registo_256: contaPessoal(JSON.stringify(reg256)), candidata: contaPessoal(cand.texto), reversao: contaPessoal(rev.texto), preflight: contaPessoal(eu.texto) };
g('nenhum_dado_pessoal_no_registo_nas_paginas_e_no_preflight',
  achados.registo_254 === 0 && achados.registo_256 === 0 && achados.candidata === 0 && achados.reversao === 0 && achados.preflight === 0,
  { por_documento: achados, padroes_contados: PADROES_DE_PESSOAL.length });

// 13) o vivo em numeros agregados, para a linha do ledger nao citar conta de nenhum
const kpi = await sql(
  "select (select count(*)::int from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r') as tabelas, " +
    "(select count(distinct c.oid)::int from pg_class c join pg_namespace n on n.oid = c.relnamespace cross join lateral aclexplode(c.relacl) a " +
    "join pg_roles r on r.oid = a.grantee where n.nspname = 'public' and c.relkind = 'r' and r.rolname = 'anon') as mesas_com_grau_de_anon, " +
    "(select count(*)::int from pg_class c join pg_namespace n on n.oid = c.relnamespace cross join lateral aclexplode(c.relacl) a " +
    "join pg_roles r on r.oid = a.grantee where n.nspname = 'public' and c.relkind = 'r' and r.rolname = 'anon') as graus_de_anon_em_mesas, " +
    "(select count(*)::int from pg_default_acl) as linhas_de_default_acl");
const portoesLidos = portoes;
const vermelhos = portoesLidos.filter((p) => !p.verde).map((p) => p.nome);
const verde = vermelhos.length === 0;
const saida = {
  em: new Date().toISOString(),
  instrumento: 'scripts/p256-pen50-graus-de-anon-preflight.mjs',
  emissor_bytes: eu.bytes, emissor_md5: eu.md5,
  modo: MODO, sufixo: SUF || '<sem sufixo>', host_prefixo: String(HOST).slice(0, 8),
  escrita_no_banco: false, chamadas_de_escrita: 0,
  premissa: { registo_254: REGISTO_254.slice(REPO.length + 1), registo_256: REGISTO_256.slice(REPO.length + 1), em_254: reg254.em, em_256: reg256.em },
  ficheiros: { candidata: FICHEIROS.candidata.slice(REPO.length + 1), reversao: FICHEIROS.reversao.slice(REPO.length + 1) },
  seis_mesas_lidas_do_registo: SEIS,
  estado_antes: Object.fromEntries(SEIS.map((m) => [m, { letras: porMesa[m].letras, palavras: porMesa[m].palavras, rls_on: porMesa[m].rls_on }])),
  kpi_no_vivo: kpi[0],
  deltas: {
    graus_de_anon_em_mesas_antes: kpi[0].graus_de_anon_em_mesas,
    mesas_com_grau_de_anon_antes: kpi[0].mesas_com_grau_de_anon,
    esperado_depois_de_aplicar: { graus_de_anon_nas_seis: 0, mesas_com_grau_de_anon: kpi[0].mesas_com_grau_de_anon - 6 },
    natureza_do_esperado: 'previsao derivada da pagina, nao medicao - a conferencia re-corre esta peca em modo --reversao e o p254 com nome novo',
  },
  portoes: portoesLidos.length, portoes_lidos: portoesLidos, falhas: vermelhos.length, vermelhos, fixtures,
  o_que_prova: 'as seis mesas sao as mesmas por tres rotas, a reversao devolve exactamente as palavras que o catalogo lista e nenhuma mais, nenhuma entrada e grantable nem de PUBLIC, nenhuma funcao que cita as seis pode ser executada pelo anon, os ganchos das seis sao todos DEFINER de postgres, nenhuma vista publica as cita, e as duas paginas tem a forma e os prazos declarados. A referencia de grau e do modo: no candidata e a lista viva (que ainda contem o anon), no reversao e a lista que o registo do gerador mediu antes da escrita, porque depois de aplicar nao ha grau vivo com que conferir.',
  o_que_NAO_prova: 'que o produto nao le estas mesas como anonimo - o que esta medido e o HTTP de uma chamada minha (quatro devolvem lista vazia a 200 e duas sao recusadas a 401); depois de aplicar, as quatro passam a recusar tambem, o que e mudanca visivel de codigo de estado e e isso que a conferencia tem de registar; nem objectos futuros, que o default_acl continua a entregar ao anon; nem authenticated nem service_role; nem que um caminho novo do app criado depois desta corrida nao venha a precisar de um destes graus.',
  o_que_este_verde_nao_autoriza: ['aplicar este DDL', 'publicar', 'escrever no banco', 'mint ou rotacao de credenciais', 'git push'],
  conclusao: verde ? 'P256_PEN50_PREFLIGHT_VERDE_' + MODO.toUpperCase() + ' ' + portoesLidos.length + '/0'
    : 'P256_PEN50_PREFLIGHT_VERMELHO_' + vermelhos.length + '_' + MODO.toUpperCase(),
};
const texto = JSON.stringify(saida, null, 2);
const vermelhosSemCausa = portoesLidos.filter((p) => !p.verde && (p.detalhe === undefined || p.detalhe === null)).map((p) => p.nome);
if (!verde && vermelhosSemCausa.length > 0) throw new Error('ABORTA: vermelho sem causa persistida no registo: ' + vermelhosSemCausa.join(',') + ' - nenhum portao chumba sem detalhe.');
if (existsSync(OUT)) throw new Error('ABORTA: o registo ja existe, nao se escreve por cima: ' + OUT + '. De um P256_SUF novo.');
writeFileSync(OUT, texto);
if (!verde) {
  const VER = OUT.replace(/\.json$/, '-VERMELHO.json');
  if (existsSync(VER)) throw new Error('ABORTA: a copia VERMELHO ja existe em ' + VER);
  writeFileSync(VER, texto);
  console.log('P256_VERMELHO_portoes=' + JSON.stringify(vermelhos));
  console.log(saida.conclusao + ' registo=' + OUT);
  process.exit(1);
}
console.log(saida.conclusao + ' portoes=' + portoesLidos.length + ' falhas=0 fixtures=' + fixtures.length + ' registo=' + OUT);
console.log('seis=' + SEIS.join(' ') + ' letras=' + JSON.stringify(Object.fromEntries(SEIS.map((m) => [m, porMesa[m].letras]))));
console.log('raio_funcoes=' + funcs.length + ' anon_executa=' + anonPodeExecutar.length + ' ganchos=' + ganchos.length + ' vistas_que_citam=' + vistasQueCitam.length);
console.log('conferencia_antes=' + JSON.stringify(Object.fromEntries(chamadas.map((c) => [c.mesa, c.status]))) + ' kpi=' + JSON.stringify(kpi[0]));
