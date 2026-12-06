// P255-PEN-47 - preflight da candidata `p255-pen47-politicas-de-negacao-ddl-candidata.sql` (SO LEITURA).
// porque: a linha PEN-47 diz que seis mesas tem RLS activa e zero policies, e que o que as protege e a ausencia
// de privilegio. Esta peca mede as duas coisas no vivo e recusa a candidata se o estado tiver mudado desde a
// corrida que a justifica. Nada aqui escreve no banco nem aplica DDL: a saida e um registo em `evidence/`.
// modos: (default) = candidata antes de aplicar; --reversao = confere que o que esta no banco e o que a
// candidata descreve, para que a pagina de reversao seja a inversa medida e nao uma reconstrucao lembrada.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { HOST, sql } from 'file:///C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta/scripts/c2-lib.mjs';

const REPO = 'C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta';
const MODO = process.argv.includes('--reversao') ? 'reversao' : 'candidata';
const SUF = process.env.P255_SUF ? '-' + process.env.P255_SUF : '';
const REGISTO = REPO + '/evidence/p254-exposicao-anonima-das-doze-01-12-sm117g.json';
const FICHEIROS = {
  candidata: REPO + '/scripts/p255-pen47-politicas-de-negacao-ddl-candidata.sql',
  reversao: REPO + '/scripts/p255-pen47-politicas-de-negacao-ddl-reversao.sql',
};
const OUT = REPO + '/evidence/p255-pen47-preflight-' + MODO + SUF + '.json';
const EU = REPO + '/scripts/p255-pen47-politicas-de-negacao-preflight.mjs';

const md5 = (b) => createHash('md5').update(b).digest('hex');
// o produtor (p254) grava os booleans como texto, porque vem de `::text` no SQL: a comparacao tem de ser por
// classe de valor medida, nunca por `=== true`, que nao tem positivo possivel sobre o registo que existe.
const sim = (v) => v === true || v === 'true';
const nao = (v) => v === false || v === 'false';
const ler = (nome) => {
  if (!existsSync(nome)) throw new Error('ABORTA: sem ficheiro em ' + nome);
  const buf = readFileSync(nome);
  return { texto: buf.toString('utf8'), bytes: buf.length, md5: md5(buf) };
};
const semComentarios = (texto) => String(texto).split('\n').filter((x) => !/^\s*--/.test(x)).join('\n');
const frases = (texto) => semComentarios(texto).split(';').map((s) => s.replace(/\s+/g, ' ').trim()).filter((s) => s.length > 0);
const CRIA = /^CREATE POLICY (\S+) ON public\.([a-z0-9_]+) FOR ([A-Z]+) TO ([a-z_]+) USING \((.*)\) WITH CHECK \((.*)\)$/i;
const APAGA = /^DROP POLICY IF EXISTS (\S+) ON public\.([a-z0-9_]+)$/i;
const LICITOS = /^(BEGIN|COMMIT|ROLLBACK|CREATE POLICY|DROP POLICY|SET LOCAL)\b/i;

// --- predicados nomeados: os portoes e os fixtures usam o mesmo codigo, nunca duas copias ---
const foraDosLicitos = (texto) => frases(texto).filter((s) => !LICITOS.test(s));
const mesasMencionadas = (texto) => [...semComentarios(texto).matchAll(/public\.([a-z0-9_]+)/gi)].map((x) => x[1]);
const papeisMencionados = (texto) => [...semComentarios(texto).matchAll(/\bTO\s+([a-z0-9_]+)/gi)].map((x) => x[1]);
const formaExigida = (p) => p.papel === 'anon' && p.comando === 'ALL' && p.using === 'false' && p.withcheck === 'false';
const parsesCandidata = (texto) => frases(texto).filter((s) => /CREATE POLICY/i.test(s)).map((s) => CRIA.exec(s)).filter(Boolean)
  .map((m) => ({ nome: m[1], mesa: m[2], comando: m[3].toUpperCase(), papel: m[4].toLowerCase(), using: m[5].trim(), withcheck: m[6].trim() }));
const parsesReversao = (texto) => frases(texto).filter((s) => /DROP POLICY/i.test(s)).map((s) => APAGA.exec(s)).filter(Boolean)
  .map((m) => ({ nome: m[1], mesa: m[2] }));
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

// 1) as tres pecas resolvidas em disco, com a pegada do emissor que as certifica
const bytesDoRegisto = readFileSync(REGISTO);
const reg254 = JSON.parse(bytesDoRegisto.toString('utf8'));
const cand = ler(FICHEIROS.candidata);
const rev = ler(FICHEIROS.reversao);
const eu = ler(EU);
const produtor = REPO + '/' + String(reg254.instrumento);
const pegadaOk = existsSync(produtor) && (() => { const b = readFileSync(produtor); return b.length === reg254.emissor_bytes && md5(b) === reg254.emissor_md5; })();
let leituraRebate = false;
try { ler(REPO + '/scripts/p255-pec-a-que-nao-existe-' + process.pid + '.sql'); } catch (e) { leituraRebate = /ABORTA/.test(String(e.message)); }
fx('ler_pec_a_inexistente_rebate_alto_e_as_tres_necessarias_existem', leituraRebate === true, existsSync(FICHEIROS.candidata) && existsSync(FICHEIROS.reversao) && existsSync(REGISTO));
g('pecas_lidas_e_emissor_do_produtor_fixado_em_disco', pegadaOk, {
  registo: REGISTO.slice(REPO.length + 1), registo_bytes: bytesDoRegisto.length, registo_md5: md5(bytesDoRegisto).slice(0, 12),
  candidata: { nome: FICHEIROS.candidata.slice(REPO.length + 1), bytes: cand.bytes, md5: cand.md5.slice(0, 12) },
  reversao: { nome: FICHEIROS.reversao.slice(REPO.length + 1), bytes: rev.bytes, md5: rev.md5.slice(0, 12) },
  preflight: { bytes: eu.bytes, md5: eu.md5.slice(0, 12) },
  produtor: String(reg254.instrumento), produtor_resolve_em_disco: existsSync(produtor),
  emissor_bytes: reg254.emissor_bytes, emissor_md5: String(reg254.emissor_md5).slice(0, 12),
  origem_dos_nomes_do_produtor: String(reg254.origem_dos_nomes),
});

// 2) os seis nomes vem do registo (nunca dactilografados) e as duas rotas do registo e o vivo dao o mesmo conjunto
const SEIS = Array.isArray(reg254.zero_politicas_por_duas_rotas) ? reg254.zero_politicas_por_duas_rotas : [];
const SEIS_DO_CATALOGO = (reg254.catalogo || []).filter((r) => r.politicas_total === 0 && r.politicas_p_anon === 0).map((r) => r.mesa);
if (SEIS.length !== 6) throw new Error('ABORTA: zero_politicas_por_duas_rotas com comprimento ' + SEIS.length);
const ordem = (a) => a.slice().sort().join(',');
if (ordem(SEIS_DO_CATALOGO) !== ordem(SEIS)) throw new Error('ABORTA: as duas rotas do registo dao conjuntos diferentes: ' + ordem(SEIS_DO_CATALOGO) + ' vs ' + ordem(SEIS));
const asList = SEIS.map((m) => "'" + m + "'").join(', ');
const polVivo = await sql(
  'select c.oid, c.relname as mesa, c.relkind, c.relrowsecurity::text as rls_on, c.relforcerowsecurity::text as rls_forca, ' +
    'p.polname as politica, p.polcmd::text as comando, p.polpermissive::text as permissiva, p.polqual::text as qual, ' +
    'p.polwithcheck::text as with_check, ' +
    "coalesce((select string_agg(r.rolname, ',' order by r.rolname) from unnest(p.polroles) ro join pg_roles r on r.oid = ro), '(todos)') as papeis " +
    'from pg_class c join pg_namespace n on n.oid = c.relnamespace ' +
    'left join pg_policy p on p.polrelid = c.oid ' +
    "where n.nspname = 'public' and c.relname in (" + asList + ') order by 2, 6');
const porMesa = {};
for (const r of polVivo) {
  const m = (porMesa[r.mesa] = porMesa[r.mesa] || { rls_on: r.rls_on, rls_forca: r.rls_forca, relkind: r.relkind, politicas: 0, p_anon: 0, nomes: [] });
  if (r.politica) { m.politicas += 1; m.nomes.push(r.politica); if (String(r.papeis).split(',').includes('anon')) m.p_anon += 1; }
}
for (const m of SEIS) if (!porMesa[m]) porMesa[m] = { rls_on: '<mesa ausente>', rls_forca: '<mesa ausente>', relkind: '<ausente>', politicas: -1, p_anon: -1, nomes: [] };
const nomesVivos = Object.keys(porMesa).sort();
// A contagem zero e medida pelo censo de 01/12 e vale no mundo em que a candidata ainda nao foi aplicada. No modo
// reversao a decima primeira regra exige seis policies, pelo que as duas regras nunca podiam dar verde na mesma
// corrida: depois da escrita a regra do zero nao tinha positivo possivel. O que e estavel nos dois modos e a
// identidade e o tipo das seis mesas; a contagem por mesa passa a esperar o que a pagina declara no modo em que a
// peca ja vive.
const criadas = parsesCandidata(cand.texto);
const MOCK_DECL = [{ mesa: 'mesa_a', nome: 'bfr_negar_anon_mesa_a' }, { mesa: 'mesa_b', nome: 'bfr_negar_anon_mesa_b' }];
const esperaDePorMesa = (declaradas, mesa, modo) => (modo === 'candidata' ? 0 : declaradas.filter((p) => p.mesa === mesa).length);
fx('espera_de_policies_por_mesa_nao_empresta_o_zero_do_modo_oposto',
  esperaDePorMesa(MOCK_DECL, 'mesa_a', 'reversao') === 1 && esperaDePorMesa(MOCK_DECL, 'mesa_b', 'reversao') === 1,
  esperaDePorMesa(MOCK_DECL, 'mesa_a', 'candidata') === 0 && esperaDePorMesa(MOCK_DECL, 'mesa_fora', 'reversao') === 0 &&
    esperaDePorMesa([], 'mesa_a', 'reversao') === 0);
g('as_seis_mesas_do_registo_existem_no_vivo_com_as_policies_do_modo',
  nomesVivos.length === 6 && ordem(nomesVivos) === ordem(SEIS) && SEIS.every((m) => porMesa[m].relkind === 'r') &&
    SEIS.every((m) => porMesa[m].politicas === esperaDePorMesa(criadas, m, MODO)),
  { modo: MODO, espera_por_mesa: Object.fromEntries(SEIS.map((m) => [m, esperaDePorMesa(criadas, m, MODO)])),
    rota_do_registo: ordem(SEIS), rota_do_catalogo: ordem(SEIS_DO_CATALOGO), rota_do_vivo: ordem(nomesVivos),
    politicas_por_mesa_no_vivo: Object.fromEntries(SEIS.map((m) => [m, porMesa[m].politicas])),
    politicas_por_mesa_no_registo: Object.fromEntries(SEIS.map((m) => [m, ((reg254.catalogo || []).find((x) => x.mesa === m) || {}).politicas_total])) });

// 3) RLS activa e sem forcamento nas seis - o forcamento mudaria o comportamento do dono, o que nao foi pedido
const rlsVivoOk = SEIS.every((m) => sim(porMesa[m].rls_on) && nao(porMesa[m].rls_forca));
const rlsDoRegisto = (reg254.catalogo || []).filter((r) => SEIS.includes(r.mesa));
g('rls_activa_e_sem_forca_nas_seis_por_duas_rotas',
  rlsVivoOk && rlsDoRegisto.length === 6 && rlsDoRegisto.every((r) => sim(r.rls_on) && nao(r.rls_forca)) &&
  Array.isArray(reg254.rls_sem_activar) && reg254.rls_sem_activar.length === 0 && Array.isArray(reg254.rls_com_forca) && reg254.rls_com_forca.length === 0,
  { vivo: Object.fromEntries(SEIS.map((m) => [m, 'rls=' + porMesa[m].rls_on + ' forca=' + porMesa[m].rls_forca])),
    registo: Object.fromEntries(rlsDoRegisto.map((r) => [r.mesa, 'rls=' + r.rls_on + ' forca=' + r.rls_forca])),
    tipos_lidos_no_registo: Object.fromEntries(SEIS.map((m) => [m, typeof ((reg254.catalogo || []).find((x) => x.mesa === m) || {}).rls_on])),
    rls_sem_activar: reg254.rls_sem_activar, rls_com_forca: reg254.rls_com_forca });

// 4) o anon nao tem grau nenhuma destas seis, medido por duas rotas: aclexplode e o texto do ACL
const grauAnon = await sql(
  'select c.relname as mesa, string_agg(a.privilege_type::text, \',\' order by a.privilege_type) as palavras ' +
    'from pg_class c join pg_namespace n on n.oid = c.relnamespace cross join lateral aclexplode(c.relacl) a ' +
    'join pg_roles r on r.oid = a.grantee ' +
    "where n.nspname = 'public' and c.relname in (" + asList + ") and r.rolname = 'anon' group by 1");
const temAnonNoAcl = (texto) => /(?:^|[{,])anon=/.test(String(texto || ''));
const temPublicNoAcl = (texto) => /(?:^|[{,])=/.test(String(texto || ''));
const grausVivos = Object.fromEntries(SEIS.map((m) => [m, String((grauAnon.find((x) => x.mesa === m) || {}).palavras || '')]));
const grausRegisto = Object.fromEntries(SEIS.map((m) => [m, temAnonNoAcl(((reg254.catalogo || []).find((x) => x.mesa === m) || {}).acl_texto) ? 'tem' : 'nao_tem']));
const publicasNoAcl = SEIS.filter((m) => temPublicNoAcl(((reg254.catalogo || []).find((x) => x.mesa === m) || {}).acl_texto));
fx('leitura_de_anon_no_acl_dispara_na_forma_com_anon_e_nao_na_sem_anon',
  temAnonNoAcl('{postgres=arwdDxtm/postgres,anon=rm/postgres}') === true, temAnonNoAcl('{postgres=arwdDxtm/postgres,service_role=arwdDxtm/postgres}') === false);
fx('leitura_de_public_no_acl_dispara_na_entrada_sem_papel_e_nao_na_com_papel',
  temPublicNoAcl('{=U/postgres,postgres=arwdDxtm/postgres}') === true, temPublicNoAcl('{postgres=arwdDxtm/postgres}') === false);
fx('normalizador_de_booleans_do_registo_aceita_texto_e_recusa_o_contrario', sim('true') === true && nao('false') === true && nao('true') === false, sim('false') === false && nao('1') === false);
g('anon_sem_grau_nas_seis_por_duas_rotas_e_sem_entrada_de_public',
  grauAnon.length === 0 && SEIS.every((m) => grausVivos[m] === '') && SEIS.every((m) => grausRegisto[m] === 'nao_tem') && publicasNoAcl.length === 0 &&
  SEIS.every((m) => { const r = (reg254.catalogo || []).find((x) => x.mesa === m) || {}; return nao(r.anon_le) && nao(r.anon_escreve); }),
  { aclexplode_por_mesa: grausVivos, anon_no_texto_do_acl: grausRegisto, entradas_de_public: publicasNoAcl, linhas_de_anon_no_vivo: grauAnon.length,
    valores_de_anon_no_registo: Object.fromEntries(SEIS.map((m) => { const r = (reg254.catalogo || []).find((x) => x.mesa === m) || {}; return [m, 'le=' + r.anon_le + '(' + typeof r.anon_le + ') escreve=' + r.anon_escreve]; })) });

// 5) bypass lido no vivo e no registo: e isto que prova que a policy nova nao trava quem escreve nessas mesas
const papeisVivos = await sql("select rolname, rolbypassrls::text as bypass, rolsuper::text as super from pg_roles where rolname in ('anon', 'authenticated', 'service_role', 'postgres') order by 1");
const vivo = Object.fromEntries(papeisVivos.map((r) => [r.rolname, 'bypass=' + r.bypass + ' super=' + r.super]));
const doRegisto = Object.fromEntries((reg254.papeis || []).map((r) => [r.rolname, 'bypass=' + r.bypass + ' super=' + r.super]));
const batem = ordem(Object.keys(vivo)) === ordem(Object.keys(doRegisto)) && Object.keys(vivo).every((k) => vivo[k] === doRegisto[k]);
g('graus_de_bypass_lidos_por_duas_rotas',
  batem && vivo.anon === 'bypass=false super=false' && vivo.authenticated === 'bypass=false super=false' &&
  vivo.service_role === 'bypass=true super=false' && vivo.postgres === 'bypass=true super=false',
  { vivo, registo: doRegisto });

// 6) a razao de ser da peca: o esquema herda graus ao anon por omissao, logo a ausencia de privilegio nao e
//    uma propriedade estavel. Se isto vier vazio, a candidata passa a ser decorativa e o portao chumba.
const dflt = await sql('select pg_get_userbyid(d.defaclrole)::text as papel_alvo, d.defaclobjtype::text as tipo, d.defaclacl::text as graus from pg_default_acl d order by 1, 2');
const letrasDoAnon = (texto) => { const m = /(?:^|[{,])anon=([a-zA-Z*]+)/.exec(String(texto || '')); return m ? m[1] : null; };
const porTipo = {};
for (const d of dflt) { const letra = letrasDoAnon(d.graus); if (letra) porTipo[String(d.tipo)] = [...new Set((porTipo[String(d.tipo)] || []).concat([letra]))].sort(); }
fx('letras_do_anon_no_default_acl_sao_lidas_por_nome_e_nao_por_lista', letrasDoAnon('{anon=arwdDxtm/postgres}') === 'arwdDxtm', letrasDoAnon('{postgres=arwdDxtm/postgres}') === null);
g('default_acl_hera_grau_do_anon_para_objectos_futuros', Object.keys(porTipo).length > 0 && Object.keys(porTipo).includes('r'),
  { linhas: dflt.length, anon_por_tipo: porTipo, tipos_lidos: [...new Set(dflt.map((d) => String(d.tipo)))].sort(),
    papel_alvo_das_linhas_com_anon: [...new Set(dflt.filter((d) => letrasDoAnon(d.graus) !== null).map((d) => d.papel_alvo))].sort() });

// 7) a candidata tem exatamente as seis, na forma exigida, com o nome derivado do nome da mesa
const foraDaForma = criadas.filter((p) => !formaExigida(p)).map((p) => [p.nome, p.papel, p.comando, p.using, p.withcheck].join(':'));
const nomesForaDaRegra = criadas.filter((p) => p.nome !== 'bfr_negar_anon_' + p.mesa).map((p) => p.nome);
const faltam = SEIS.filter((m) => !criadas.some((p) => p.mesa === m));
fx('using_verdadeiro_chumba_na_mesma_funcao_que_a_candidata_passa',
  formaExigida({ papel: 'anon', comando: 'ALL', using: 'true', withcheck: 'false' }) === false,
  formaExigida({ papel: 'anon', comando: 'ALL', using: 'false', withcheck: 'false' }) === true);
fx('policy_para_outro_papel_chumba_na_mesma_funcao',
  formaExigida({ papel: 'authenticated', comando: 'ALL', using: 'false', withcheck: 'false' }) === false,
  formaExigida({ papel: 'anon', comando: 'ALL', using: 'false', withcheck: 'false' }) === true);
g('candidata_tem_as_seis_na_forma_exigida',
  criadas.length === 6 && foraDaForma.length === 0 && nomesForaDaRegra.length === 0 && faltam.length === 0 &&
  new Set(criadas.map((p) => p.nome)).size === 6 && new Set(criadas.map((p) => p.mesa)).size === 6,
  { lidas: criadas.length, nomes: criadas.map((p) => p.nome), fora_da_forma: foraDaForma, nomes_fora_da_regra: nomesForaDaRegra, mesas_faltantes: faltam });

// 8) nada fora do pedido: so as seis mesas, so o papel anon, so as frases licitas
const foraLicitos = foraDosLicitos(cand.texto);
const mesasFora = [...new Set(mesasMencionadas(cand.texto))].filter((m) => !SEIS.includes(m));
const papeisFora = [...new Set(papeisMencionados(cand.texto))].filter((p) => p !== 'anon');
fx('frase_fora_dos_licitos_dispara_neste_predicado', foraDosLicitos('BEGIN;\nGRANT ALL ON TABLE public.student_locations TO anon;\nCOMMIT;').length === 1,
  foraDosLicitos('BEGIN;\nSET LOCAL lock_timeout = \'10s\';\nCOMMIT;').length === 0);
fx('papel_fora_do_anon_dispara_neste_predicado', papeisMencionados('CREATE POLICY a ON public.student_locations FOR ALL TO authenticated USING (false) WITH CHECK (false);').includes('authenticated') === true,
  papeisMencionados('CREATE POLICY a ON public.student_locations FOR ALL TO anon USING (false) WITH CHECK (false);').includes('authenticated') === false);
g('nada_fora_das_seis_mesas_nem_dos_licitos', foraLicitos.length === 0 && mesasFora.length === 0 && papeisFora.length === 0,
  { frases_lidas: frases(cand.texto).length, frases_fora_de_forma: foraLicitos, mesas_fora_das_seis: mesasFora, papeis_fora_do_anon: papeisFora,
    mesas_mencionadas: [...new Set(mesasMencionadas(cand.texto))] });

// 9) a reversao e a inversa por nome e por mesa, nao cria nada e nao tem frases fora das licitas
const apagadas = parsesReversao(rev.texto);
const paresC = criadas.map((p) => p.nome + '@' + p.mesa).sort();
const paresR = apagadas.map((p) => p.nome + '@' + p.mesa).sort();
const criaNaReversao = frases(rev.texto).filter((s) => /^CREATE/i.test(s));
const foraNaReversao = foraDosLicitos(rev.texto);
g('reversao_bate_por_nome_e_mesas_e_nao_cria_nada',
  paresC.length === 6 && paresR.length === 6 && paresC.join('|') === paresR.join('|') && criaNaReversao.length === 0 && foraNaReversao.length === 0,
  { da_candidata: paresC, da_reversao: paresR, parecem_diferentes_em: paresC.filter((x, i) => x !== paresR[i]), cria_na_reversao: criaNaReversao, frases_fora: foraNaReversao });

// 10) transacao e prazos nas duas paginas, com os valores lidos e as bandas declaradas
const fc = paginaValida(cand.texto);
const fr = paginaValida(rev.texto);
const naBanda = (v, min, max) => v !== null && v >= min && v <= max;
const paginasBatem = fc.statement_timeout_s === fr.statement_timeout_s && fc.lock_timeout_s === fr.lock_timeout_s;
fx('pagina_sem_commit_chumba_neste_predicado', paginaValida('BEGIN;\nSET LOCAL statement_timeout = \'120s\';\nCREATE POLICY a ON public.student_locations FOR ALL TO anon USING (false) WITH CHECK (false);').commits === 0,
  fc.commits === 1);
g('transacao_e_prazos_nas_duas_paginas',
  [fc, fr].every((f) => f.begins === 1 && f.commits === 1 && f.comeca_em_begin && naBanda(f.statement_timeout_s, 5, 300) && naBanda(f.lock_timeout_s, 1, 120)) && paginasBatem,
  { candidata: fc, reversao: fr, valores_iguais_nas_duas: paginasBatem, bandas: { statement_timeout_s: [5, 300], lock_timeout_s: [1, 120] } });

// 11) o objeto: ainda nao esta no banco (candidata) / esta exatamente como descrito e nada mais (reversao)
const nomesNoVivo = SEIS.flatMap((m) => porMesa[m].nomes);
const descritos = criadas.map((p) => p.nome);
const totalDePoliciesNoPublico = await sql("select count(*)::int as politicas, count(distinct polrelid)::int as mesas from pg_policy p join pg_class c on c.oid = p.polrelid join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public'");
const tabelasNoPublico = await sql("select count(*)::int as n from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r'");
if (MODO === 'candidata') {
  g('nenhuma_das_seis_policies_ja_existe_no_vivo', nomesNoVivo.length === 0,
    { no_vivo: nomesNoVivo, da_candidata: descritos, em_comum: nomesNoVivo.filter((n) => descritos.includes(n)) });
} else {
  const faltamNoVivo = criadas.filter((p) => !porMesa[p.mesa].nomes.includes(p.nome)).map((p) => p.nome);
  const totalNasSeis = SEIS.reduce((a, m) => a + porMesa[m].politicas, 0);
  g('as_seis_estao_no_banco_com_a_forma_descrita_e_nada_mais',
    faltamNoVivo.length === 0 && totalNasSeis === 6 && ordem(nomesNoVivo) === ordem(descritos),
    { no_vivo: nomesNoVivo.slice().sort(), da_candidata: descritos.slice().sort(), faltam_no_vivo: faltamNoVivo, total_nas_seis: totalNasSeis });
}

// 12) varredura de pessoal no registo, nas duas paginas e no meu fonte, com positivo composto em execucao
const fxPosMail = 'amostra' + String.fromCharCode(64) + 'exemplo.test';
const fxPosToken = 'eyJhbGciOiJIUzI1NiJ9.' + 'A'.repeat(24) + '.' + 'B'.repeat(28);
const fxNeg = 'p255-pen47-politicas-de-negacao-ddl-candidata.sql';
fx('varredura_de_pessoal_dispara_no_email_e_nao_num_nome_de_ficheiro', contaPessoal(fxPosMail) > 0, contaPessoal(fxNeg) === 0);
fx('varredura_de_pessoal_dispara_no_digesto_de_onze_digitos_e_nao_noutro', contaPessoal('1234567890' + '1') > 0, contaPessoal('123456789') === 0);
fx('varredura_de_pessoal_dispara_num_jwt_de_forma_completa', contaPessoal(fxPosToken) > 0, contaPessoal('eyJhbGciOiJIUzI1NiJ9') === 0);
const achados = { registo_254: contaPessoal(JSON.stringify(reg254)), candidata: contaPessoal(cand.texto), reversao: contaPessoal(rev.texto), preflight: contaPessoal(eu.texto) };
g('nenhum_dado_pessoal_no_registo_nas_paginas_e_no_preflight',
  achados.registo_254 === 0 && achados.candidata === 0 && achados.reversao === 0 && achados.preflight === 0,
  { por_documento: achados, padroes_contados: PADROES_DE_PESSOAL.length });

// --- veredicto ---
const vermelhos = portoes.filter((p) => !p.verde).map((p) => p.nome);
const verde = vermelhos.length === 0;
const saida = {
  em: new Date().toISOString(),
  instrumento: 'scripts/p255-pen47-politicas-de-negacao-preflight.mjs',
  emissor_bytes: eu.bytes, emissor_md5: eu.md5,
  modo: MODO, sufixo: SUF || '<sem sufixo>', host_prefixo: String(HOST).slice(0, 8),
  escrita_no_banco: false, chamadas_de_escrita: 0,
  premissa: { registo: REGISTO.slice(REPO.length + 1), em: reg254.em, instrumento: reg254.instrumento, emissor_bytes: reg254.emissor_bytes, emissor_md5: reg254.emissor_md5 },
  ficheiros: { candidata: FICHEIROS.candidata.slice(REPO.length + 1), reversao: FICHEIROS.reversao.slice(REPO.length + 1) },
  seis_mesas_lidas_do_registo: SEIS,
  kpi_no_vivo: { tabelas_no_publico: tabelasNoPublico[0].n, mesas_do_publico_com_policy: totalDePoliciesNoPublico[0].mesas, politicas_no_publico: totalDePoliciesNoPublico[0].politicas },
  deltas: {
    politicas_das_seis_antes: Object.fromEntries(SEIS.map((m) => [m, porMesa[m].politicas])),
    politicas_p_anon_das_seis_antes: Object.fromEntries(SEIS.map((m) => [m, porMesa[m].p_anon])),
    esperado_depois_de_aplicar: Object.fromEntries(SEIS.map((m) => [m, 1])),
    mesas_com_policy_esperado_depois: MODO === 'candidata' ? totalDePoliciesNoPublico[0].mesas + 6 : totalDePoliciesNoPublico[0].mesas - 6,
  },
  portoes: portoes.length, portoes_lidos: portoes, falhas: vermelhos.length, vermelhos, fixtures,
  o_que_prova: 'as seis mesas existem no vivo como tabelas comuns e cada uma com a contagem de policies do modo (zero no candidata, as que a pagina declara no reversao), tem RLS activa sem forcamento, o anon nao tem grau nelas por duas rotas, os papeis com bypass sao os do registo, o default_acl volta a dar grau ao anon em objectos futuros, e as duas paginas tem a forma declarada, batem por nome e nao mencionam mais nada.',
  o_que_NAO_prova: 'que depois de aplicado o HTTP anonimo devolva as mesmas respostas - isso e a conferencia de aplicacao, que re-corre o p254 com nome de corrida novo e exige corpo identico; nem que a ausencia de privilegio seja a unica causa do que hoje se recusa; nem efeito sobre authenticated ou service_role; nem que ninguem tenha criado entretanto uma policy noutra das mesas do publico.',
  o_que_este_verde_nao_autoriza: ['aplicar este DDL', 'publicar', 'escrever no banco', 'mint ou rotacao de credenciais', 'git push'],
  conclusao: verde ? 'P255_PEN47_PREFLIGHT_VERDE_' + MODO.toUpperCase() + ' ' + portoes.length + '/0'
    : 'P255_PEN47_PREFLIGHT_VERMELHO_' + vermelhos.length + '_' + MODO.toUpperCase(),
};
const texto = JSON.stringify(saida, null, 2);
const vermelhosSemCausa = portoes.filter((p) => !p.verde && (p.detalhe === undefined || p.detalhe === null)).map((p) => p.nome);
if (!verde && vermelhosSemCausa.length > 0) throw new Error('ABORTA: vermelho sem causa persistida no registo: ' + vermelhosSemCausa.join(',') + ' - nenhum portao chumba sem detalhe.');
if (existsSync(OUT)) throw new Error('ABORTA: o registo ja existe, nao se escreve por cima: ' + OUT + '. De um P255_SUF novo.');
writeFileSync(OUT, texto);
if (!verde) {
  const VER = OUT.replace(/\.json$/, '-VERMELHO.json');
  if (existsSync(VER)) throw new Error('ABORTA: a copia VERMELHO ja existe em ' + VER);
  writeFileSync(VER, texto);
  console.log('P255_VERMELHO_portoes=' + JSON.stringify(vermelhos));
  console.log(saida.conclusao + ' registo=' + OUT);
  process.exit(1);
}
console.log(saida.conclusao + ' portoes=' + portoes.length + ' falhas=0 fixtures=' + fixtures.length + ' registo=' + OUT);
console.log('seis=' + SEIS.join(' ') + ' politicas_antes=' + JSON.stringify(saida.deltas.politicas_das_seis_antes));
console.log('kpi=' + JSON.stringify(saida.kpi_no_vivo) + ' default_acl_anon_por_tipo=' + JSON.stringify(porTipo));
