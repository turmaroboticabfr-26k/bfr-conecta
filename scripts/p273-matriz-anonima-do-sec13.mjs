// P273 - a COLUNA ANONIMA da matriz de testes negativos do §13, medida AO VIVO contra o ar (SO LEITURA do
// produto: GET em tabelas e POST em RPCs que o catalogo declara estaveis; zero DDL, zero DML, zero publicacao,
// zero mint, zero rotacao, zero push).
// porque: a orientacao do dono e explicita - «usuarios nao autorizados nao conseguem acessar os dados
// diretamente pelo backend» so se prova batendo ao backend, nao escondendo componentes. As oito personas da
// matriz exigem mint (bloqueado); a coluna ANONIMA nao exige conta nenhuma e e a primeira que qualquer estranho
// tem. Regra da casa aplicada: a identidade do ar prova-se ANTES de contar - URL lida do diario de publicacao
// mais recente da familia de diarios de publicacao, md5 do shell servido comparado com `conferencia_no_ar.shell_md5`,
// e aborta se divergir.
// A chave anonima NAO se dactilografa nem vive no registo: extrai-se dos bytes que o ar serve (e o que qualquer
// visitante recebe) e so o md5 dela entra no registo. `set_profile_role` nunca e chamada ao vivo (se o grau
// estivesse partido, a chamada escrevia): a negacao dela mede-se no catalogo, e o mecanismo vivo demonstra-se
// nos dois predicados de leitura.
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { createHash, randomUUID } from 'node:crypto';
import { DIR, HOST, sql } from 'file:///C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta/scripts/c2-lib.mjs';

const REPO = DIR;
const SUF = process.env.P273_SUF;
if (!SUF) throw new Error('ABORTA: P273_SUF e obrigatorio, o registo nao se escreve por cima');
const OUT = REPO + '/evidence/p273-matriz-anonima-sec13-' + SUF + '.json';
if (existsSync(OUT)) throw new Error('ABORTA: ' + OUT + ' ja existe, de um P273_SUF novo');
const ASPA = String.fromCharCode(39);
const md5 = (b) => createHash('md5').update(b).digest('hex');
const normal = (t) => String(t).replace(/\s+/g, ' ').trim();
const soSelect = (c) => /^\s*(select|with)\b/i.test(String(c));
let leituras = 0;
const q = async (txt) => {
  if (!soSelect(txt)) throw new Error('ABORTA: esta peca e so-leitura e alguem lhe passou ' + String(txt).slice(0, 40));
  leituras++;
  return sql(txt);
};

// ---- 1) o classificador das respostas, com fixture nos dois sentidos ---------------------------------------
const CLASSES = ['NEGADO_POR_GRAU', 'VAZIO_POR_RLS', 'VAZOU', 'CONTROLO_OK', 'ERRO_INESPERADO'];
const mecanismoDeNegacao = (t) => {
  if (/permission denied for function/i.test(t)) return 'grau_de_funcao';
  if (/permission denied/i.test(t)) return 'grau_de_tabela';
  if (/api key/i.test(t)) return 'chave';
  return 'gateway';
};
const classifica = (status, texto) => {
  const t = String(texto);
  if (status === 401 || status === 403) return { classe: 'NEGADO_POR_GRAU', mecanismo: mecanismoDeNegacao(t) };
  if (status === 404 && /PGRST205|schema cache/i.test(t)) return { classe: 'CONTROLO_OK', mecanismo: 'postgrest_vivo_com_chave' };
  if (status === 200) {
    let corpo = null;
    try { corpo = JSON.parse(t); } catch { return { classe: 'ERRO_INESPERADO', mecanismo: 'corpo_nao_json' }; }
    if (Array.isArray(corpo)) {
      if (corpo.length === 0) return { classe: 'VAZIO_POR_RLS', mecanismo: 'zero_linhas_com_chave', linhas: 0 };
      return { classe: 'VAZOU', mecanismo: 'linhas_devolvidas', linhas: corpo.length };
    }
    return { classe: 'ERRO_INESPERADO', mecanismo: 'json_nao_array', linhas: null };
  }
  return { classe: 'ERRO_INESPERADO', mecanismo: 'status_' + status };
};
const FIX_CLASSES = [
  classifica(401, '{"code":"42501","message":"permission denied for function bfr_is_municipal_authority"}').classe,
  classifica(401, '{"code":"42501","message":"permission denied for table profiles"}').classe,
  classifica(404, '{"code":"PGRST205","message":"Could not find the table in the schema cache"}').classe,
  classifica(200, '[]').classe,
  classifica(200, '[{"profile_id":"x"}]').classe,
  classifica(500, 'boom').classe,
  classifica(401, '{"message":"No API key found in request"}').mecanismo,
];
const FIX_CLASSES_ESPERADO = ['NEGADO_POR_GRAU', 'NEGADO_POR_GRAU', 'CONTROLO_OK', 'VAZIO_POR_RLS', 'VAZOU', 'ERRO_INESPERADO', 'chave'];

// ---- 2) a identidade do ar, lida do diario de publicacao mais recente --------------------------------------
// A familia nao e fixada por numero de peca nem de versao: a cada publicacao nova nasce outro diario, e um filtro
// preso a uma versao superada aborta com o md5 do ar a divergir do que ele proprio prega (medido em 03/12).
const DIARIOS = readdirSync(REPO + '/evidence')
  .filter((f) => /^p\d+-diario-de-publicacao-da-v\d+-.*\.json$/.test(f))
  .map((f) => ({ ficheiro: f, versao: Number(/-da-v(\d+)-/.exec(f)[1]), mtime: statSync(REPO + '/evidence/' + f).mtimeMs }))
  .sort((a, b) => a.versao - b.versao || a.mtime - b.mtime || (a.ficheiro < b.ficheiro ? -1 : 1));
if (!DIARIOS.length) throw new Error('ABORTA: nao ha nenhum diario de publicacao da familia em evidence/ — a identidade do ar nao se supoe');
const PINO = DIARIOS[DIARIOS.length - 1];
const F_DIARIO = PINO.ficheiro;
const diario = JSON.parse(readFileSync(REPO + '/evidence/' + F_DIARIO, 'utf8'));
const URL_AR = diario.deploy && diario.deploy.url;
const SHELL_MD5_ESPERADO = diario.conferencia_no_ar && diario.conferencia_no_ar.shell_md5;
const VERSAO_DO_REGISTO = diario.conferencia_no_ar && diario.conferencia_no_ar.versao;
if (!URL_AR || !SHELL_MD5_ESPERADO) throw new Error('ABORTA: o diario ' + F_DIARIO + ' nao tem deploy.url/conferencia_no_ar.shell_md5');
const rShell = await fetch(URL_AR + '/', { headers: { 'Cache-Control': 'no-cache' }, signal: AbortSignal.timeout(30000) });
if (rShell.status !== 200) throw new Error('ABORTA: o ar respondeu ' + rShell.status + ' ao shell — nada a medir');
const bytesShell = Buffer.from(await rShell.arrayBuffer());
const SHELL_MD5_MEDIDO = md5(bytesShell);
if (SHELL_MD5_MEDIDO !== SHELL_MD5_ESPERADO) throw new Error('ABORTA: o shell do ar tem md5 ' + SHELL_MD5_MEDIDO + ' e o diario prega ' + SHELL_MD5_ESPERADO + ' — a identidade do ar nao confere, nao se conta nada');
const textoShell = bytesShell.toString('utf8');

// ---- 3) a chave e o host, lidos dos bytes servidos (nunca dactilografados) --------------------------------
const fontesDeChave = [{ onde: 'shell', texto: textoShell }];
const achaChave = (t) => {
  const m1 = /SUPABASE_(?:ANON|PUBLISHABLE)_KEY\s*=\s*'([^']{40,})'/.exec(t);
  if (m1) return m1[1];
  const m2 = /eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/.exec(t);
  if (m2) return m2[0];
  return null;
};
let chaveAnon = achaChave(textoShell);
let ondeChave = chaveAnon ? 'shell' : null;
if (!chaveAnon) {
  const assets = [...textoShell.matchAll(/(?:src|href)="(\/assets\/[^"]+\.js)"/g)].map((m) => m[1]).slice(0, 5);
  for (const a of assets) {
    const r = await fetch(URL_AR + a, { signal: AbortSignal.timeout(30000) });
    if (r.status !== 200) continue;
    const t = await r.text();
    fontesDeChave.push({ onde: a, texto: t });
    chaveAnon = achaChave(t);
    if (chaveAnon) { ondeChave = a; break; }
  }
}
if (!chaveAnon) throw new Error('ABORTA: nao li chave anonima nos bytes do ar (' + fontesDeChave.map((f) => f.onde).join(',') + ')');
const mHost = /https:\/\/([a-z0-9]+)\.supabase\.co/.exec(fontesDeChave.find((f) => f.onde === ondeChave).texto) || /https:\/\/([a-z0-9]+)\.supabase\.co/.exec(textoShell);
if (!mHost) throw new Error('ABORTA: nao li o host supabase nos bytes do ar');
const HOST_DOS_BYTES = 'https://' + mHost[1] + '.supabase.co';
if (HOST_DOS_BYTES !== HOST) throw new Error('ABORTA: o ar aponta para ' + HOST_DOS_BYTES + ' e o c2-lib para ' + HOST + ' — sonda apontaria ao projeto errado');
const cabecalhos = (comChave) => (comChave ? { apikey: chaveAnon, Authorization: 'Bearer ' + chaveAnon, 'Cache-Control': 'no-cache' } : { 'Cache-Control': 'no-cache' });

// ---- 4) os controlos: um que TEM de passar (404 com chave) e um que TEM de negar (401 sem chave) ----------
const sondaTabela = async (caminho, comChave) => {
  const r = await fetch(HOST + caminho, { headers: cabecalhos(comChave), signal: AbortSignal.timeout(30000) });
  const texto = await r.text();
  return { status: r.status, texto, headers: { 'content-range': r.headers.get('content-range') || null } };
};
const NOME_FALSO = 'tabela_sonda_inexistente_' + randomUUID().replace(/-/g, '').slice(0, 12);
const controlo = await sondaTabela('/rest/v1/' + NOME_FALSO + '?select=*', true);
const cControlo = classifica(controlo.status, controlo.texto);
const contraControlo = await sondaTabela('/rest/v1/' + NOME_FALSO + '?select=*', false);
const cContra = classifica(contraControlo.status, contraControlo.texto);
if (cControlo.classe !== 'CONTROLO_OK') throw new Error('ABORTA: o controlo com chave nao deu 404/PGRST205 (deu ' + controlo.status + ') — a chave servida nao e aceite e nenhum 401 abaixo seria conclusivo');
if (!(contraControlo.status === 401 && cContra.mecanismo === 'chave')) throw new Error('ABORTA: o contra-controlo sem chave nao deu 401 de chave (deu ' + contraControlo.status + ':' + cContra.mecanismo + ')');

// ---- 5) a familia municipal e as tabelas que ela referencia, lidas do catalogo (nomes nunca dactilografados)
const relacoes = (await q('select c.relname as nome, c.relkind as tipo from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = ' + ASPA + 'public' + ASPA + ' and c.relkind in (' + ASPA + 'r' + ASPA + ',' + ASPA + 'v' + ASPA + ',' + ASPA + 'm' + ASPA + ',' + ASPA + 'p' + ASPA + ') and c.relname ~* ' + ASPA + 'municip' + ASPA + ' order by 1'))
  .map((r) => ({ nome: String(r.nome), tipo: String(r.tipo) }));
const fkAlvos = (await q('select distinct confrelid::regclass::text as alvo from pg_constraint where conrelid = (' + ASPA + 'public.bfr_municipal_access_grants' + ASPA + ')::regclass and contype = ' + ASPA + 'f' + ASPA + ' order by 1'))
  .map((r) => String(r.alvo).replace(/^public\./, ''));
const celulasDeTabela = [];
const vistos = new Set();
for (const rel of [...relacoes, ...fkAlvos.map((n) => ({ nome: n, tipo: 'fkt' }))]) {
  if (vistos.has(rel.nome)) continue;
  vistos.add(rel.nome);
  const tipo = rel.tipo === 'fkt' ? ((await q('select c.relkind as tipo from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = ' + ASPA + 'public' + ASPA + ' and c.relname = ' + ASPA + rel.nome + ASPA))[0] || {}).tipo : rel.tipo;
  const r = await sondaTabela('/rest/v1/' + rel.nome + '?select=*&limit=1', true);
  const c = classifica(r.status, r.texto);
  celulasDeTabela.push({ id: 'tabela:' + rel.nome, tipo: String(tipo) === 'r' ? 'tabela' : String(tipo) === 'v' ? 'vista' : String(tipo), nome: rel.nome, chamada_viva: true, status: r.status, classe: c.classe, mecanismo: c.mecanismo, linhas: c.linhas === undefined ? null : c.linhas, content_range: r.headers['content-range'], bytes_resposta: Buffer.byteLength(r.texto), resposta_md5: md5(Buffer.from(r.texto)) });
}

// ---- 6) as funcoes: vivas so as declaradas estaveis/imutaveis; set_profile_role so no catalogo -------------
const funcoes = await q('select p.proname as nome, p.provolatile as vol, pg_get_function_identity_arguments(p.oid) as args, coalesce(array_to_string(p.proacl, ' + ASPA + ',' + ASPA + '), ' + ASPA + '(sem_acl)' + ASPA + ') as acl from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = ' + ASPA + 'public' + ASPA + ' and p.proname in (' + ASPA + 'bfr_has_municipal_grant' + ASPA + ',' + ASPA + 'bfr_is_municipal_authority' + ASPA + ',' + ASPA + 'bfr_municipal_municipalities' + ASPA + ',' + ASPA + 'bfr_municipal_scope_diagnostico' + ASPA + ',' + ASPA + 'set_profile_role' + ASPA + ') order by 1');
const temAnon = (acl) => /(^|[{,])anon\s*=/i.test(String(acl));
const valoresPorTipo = (t) => {
  if (/uuid/i.test(t)) return randomUUID();
  if (/text|varchar|character/i.test(t)) return 'sonda-inexistente';
  if (/boolean/i.test(t)) return false;
  if (/int|numeric|bigint|double|real/i.test(t)) return 0;
  return undefined;
};
const celulasDeFuncao = [];
for (const f of funcoes) {
  const nome = String(f.nome);
  const acl = String(f.acl);
  const base = { id: 'funcao:' + nome, tipo: 'rpc', nome, acl, anon_no_acl: temAnon(acl), arguable: normal(f.args) };
  if (nome === 'set_profile_role' || !['s', 'i'].includes(String(f.vol))) {
    celulasDeFuncao.push({ ...base, chamada_viva: false, classe: temAnon(acl) ? 'EM_ABERTO_POR_ACL' : 'NEGADO_POR_GRAU', mecanismo: 'catalogo: ' + (nome === 'set_profile_role' ? 'nunca chamada ao vivo (escreveria se o grau estivesse partido)' : 'volatilidade ' + f.vol + ' nao garante leitura') });
    continue;
  }
  const partes = String(f.args).split(',').map((x) => normal(x)).filter((x) => x.length > 0);
  const corpo = {};
  let naoFabricavel = null;
  for (const p of partes) {
    const m = /^"?([a-z_0-9]+)"?\s+(.+)$/i.exec(p);
    if (!m) { naoFabricavel = p; break; }
    const v = valoresPorTipo(m[2]);
    if (v === undefined) { naoFabricavel = p; break; }
    corpo[m[1]] = v;
  }
  if (naoFabricavel) { celulasDeFuncao.push({ ...base, chamada_viva: false, classe: 'NAO_SONDAVEL', mecanismo: 'argumento nao fabricavel: ' + naoFabricavel }); continue; }
  const r = await fetch(HOST + '/rest/v1/rpc/' + nome, { method: 'POST', headers: { ...cabecalhos(true), 'content-type': 'application/json' }, body: JSON.stringify(corpo), signal: AbortSignal.timeout(30000) });
  const texto = await r.text();
  const c = classifica(r.status, texto);
  celulasDeFuncao.push({ ...base, chamada_viva: true, args_fabricados: Object.keys(corpo), status: r.status, classe: c.classe, mecanismo: c.mecanismo, linhas: c.linhas === undefined ? null : c.linhas, bytes_resposta: Buffer.byteLength(texto), resposta_md5: md5(Buffer.from(texto)) });
}

// ---- 7) portoes e veredicto ---------------------------------------------------------------------------------
const falhas = [];
const gate = (nome, obtido, esperado, detalhe) => {
  const verde = JSON.stringify(obtido) === JSON.stringify(esperado);
  if (!verde) falhas.push(nome);
  return { nome, verde, obtido, esperado, detalhe };
};
const celulas = [...celulasDeTabela, ...celulasDeFuncao];
const vivas = celulas.filter((c) => c.chamada_viva);
const vazaram = vivas.filter((c) => c.classe === 'VAZOU').map((c) => c.id);
const setCell = celulasDeFuncao.find((x) => x.nome === 'set_profile_role');
const TODAS_CLASSES = [...CLASSES, 'EM_ABERTO_POR_ACL', 'NAO_SONDAVEL'];
const distribuicao = Object.fromEntries(TODAS_CLASSES.map((k) => [k, celulas.filter((c) => c.classe === k).length]));
const somaDistribuicao = Object.values(distribuicao).reduce((a, b) => a + b, 0);
const portoes = [
  gate('o_classificador_dispara_nos_dois_sentidos_do_fixture', FIX_CLASSES, FIX_CLASSES_ESPERADO, { vector_do_fixture: FIX_CLASSES }),
  gate('a_identidade_do_ar_confere_antes_de_contar', [SHELL_MD5_MEDIDO, SHELL_MD5_ESPERADO], [SHELL_MD5_ESPERADO, SHELL_MD5_ESPERADO], { url: URL_AR, shell_bytes: bytesShell.length, fonte: 'evidence/' + F_DIARIO, versao_no_registo: VERSAO_DO_REGISTO }),
  gate('a_chave_veio_dos_bytes_servidos_e_so_o_md5_entra_no_registo', [chaveAnon.length >= 40, ondeChave !== null], [true, true], { onde: ondeChave, chars: chaveAnon.length, md5: md5(Buffer.from(chaveAnon)), nota: 'a chave e publica por desenho (vai em cada visita), mas o registo guarda so a pegada' }),
  gate('o_host_dos_bytes_e_o_host_do_c2_lib', HOST_DOS_BYTES, HOST, { lido_dos_bytes: HOST_DOS_BYTES }),
  gate('o_controlo_com_chave_passou_404_pgrst205', [controlo.status, cControlo.classe], [404, 'CONTROLO_OK'], { tabela_falsa: NOME_FALSO }),
  gate('o_contra_controlo_sem_chave_negou_por_chave', [contraControlo.status, cContra.mecanismo], [401, 'chave'], {}),
  gate('nenhuma_celula_viva_devolveu_linhas', vazaram, [], { vivas: vivas.length, vazaram, nota: 'imprime-se mesmo vazio' }),
  gate('as_classes_imprimem_se_com_aritmetica_que_fecha', [Object.keys(distribuicao).length, somaDistribuicao], [TODAS_CLASSES.length, celulas.length], { distribuicao, ids_por_classe: Object.fromEntries(TODAS_CLASSES.map((k) => [k, celulas.filter((c) => c.classe === k).map((c) => c.id)])) }),
  gate('nenhuma_funcao_do_lote_esta_aberta_ao_anon_por_acl', celulasDeFuncao.filter((f) => f.anon_no_acl).map((f) => f.nome), [], { acis: celulasDeFuncao.map((f) => ({ nome: f.nome, anon_no_acl: f.anon_no_acl })) }),
  gate('set_profile_role_le_se_so_no_catalogo', setCell ? [setCell.chamada_viva === false, setCell.anon_no_acl] : ['ausente_do_catalogo'], [true, false], { classe: setCell ? setCell.classe : null, acl: setCell ? setCell.acl : null, nota: 'a negacao dela e de catalogo: uma chamada viva escreveria se o grau estivesse partido' }),
];
const relatorio = { vivas: vivas.length, negadas: vivas.filter((c) => c.classe === 'NEGADO_POR_GRAU').length, vazias: vivas.filter((c) => c.classe === 'VAZIO_POR_RLS').length, vazaram: vazaram.length, nao_vivas: celulas.filter((c) => !c.chamada_viva).length };
const em = new Date().toISOString();
const eu = readFileSync(new URL(import.meta.url), 'utf8');
const registo = {
  tipo: 'matriz_anonima_do_sec13',
  peca: 'scripts/p273-matriz-anonima-do-sec13.mjs',
  veredito: falhas.length ? 'P273_MATRIZ_ANONIMA_VERMELHO ' + falhas.length + '/' + portoes.length + ' falhas=' + falhas.join(',') : 'P273_MATRIZ_ANONIMA ' + portoes.length + '/0',
  ar: { url: URL_AR, shell_md5_esperado: SHELL_MD5_ESPERADO, shell_md5_medido: SHELL_MD5_MEDIDO, shell_bytes: bytesShell.length, versao_no_registo: VERSAO_DO_REGISTO, fonte: 'evidence/' + F_DIARIO, familia_de_diarios: DIARIOS.map((d) => d.ficheiro + ' v' + d.versao), pino_escolhido: F_DIARIO },
  chave: { onde: ondeChave, chars: chaveAnon.length, md5: md5(Buffer.from(chaveAnon)) },
  host: { dos_bytes: HOST_DOS_BYTES, do_c2: HOST, iguais: HOST_DOS_BYTES === HOST },
  controlos: { com_chave: { status: controlo.status, classe: cControlo.classe, tabela_falsa: NOME_FALSO }, sem_chave: { status: contraControlo.status, classe: cContra.classe, mecanismo: cContra.mecanismo } },
  celulas, relatorio,
  o_que_prova: 'com a chave que o ar serve a qualquer visitante, as tabelas/vistas da familia municipal e as contas, e as RPCs de leitura devolvem zero linhas ou negacao por grau; os dois controlos provam que a chave e aceite e que a ausencia dela e distinguida',
  o_que_NAO_prova: 'as sete personas autenticadas (exigem mint), o caminho de escrita (set_profile_role so por catalogo), nem que os dados existentes seriam visiveis se uma politica mudasse — mede o instante e a chave deste ar',
  o_que_este_verde_nao_autoriza: ['aplicar DDL', 'publicar', 'mint ou rotacao de credenciais', 'git push', 'escrever no banco'],
  instrumento: { ficheiro: 'scripts/p273-matriz-anonima-do-sec13.mjs', emissor_bytes: Buffer.byteLength(eu), emissor_md5: md5(Buffer.from(eu)) },
  sufixo: SUF,
  consultas_de_leitura: leituras,
  chamadas_de_escrita: 0,
  fixtures: { classes: FIX_CLASSES },
  portoes, vermelhos: falhas, em,
};
writeFileSync(OUT, JSON.stringify(registo, null, 2));
console.log(registo.veredito + ' · celulas=' + celulas.length + ' vivas=' + relatorio.vivas + ' negadas=' + relatorio.negadas + ' vazias=' + relatorio.vazias + ' vazaram=' + relatorio.vazaram + ' catalogo=' + relatorio.nao_vivas);
if (falhas.length) process.exitCode = 1;
