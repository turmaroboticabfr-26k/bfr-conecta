// P343 — aplicador da candidata `scripts/p338-pen22-oraculo-da-portaria-fechar-anon-ddl-candidata.sql` (PEN-22).
//
// Pergunta desta peca: o unico `REVOKE` da pagina fecha o oraculo da Portaria ao `anon` e ao `PUBLIC` sem mover
// uma linha, sem tocar numa politica, sem mexer no `pg_default_acl` e sem alterar o grau de mais nenhuma funcao?
//
// Nada se lembra aqui:
//   * o nome e a assinatura vem da pagina (`matchAll` do seu proprio texto) e a pagina e conferida contra o
//     comite (`git show HEAD:<caminho>`), pelo que o que se aplica e o que esta no indice e nao uma edicao solta;
//   * os tres nomes da familia, o molde da casa, os chamadores e a baseline do censo vem do registo do pre-voo
//     (`--prevoo <registo>`), lidos do catalogo pelo `p338` e nao desta peca;
//   * o pre-voo tem de ser do instante: a sua pega de emissor bate com o fonte em disco e o `em` do registo e
//     posterior ao mtime das tres pecas que julga — um pre-voo arquivado e certidao, nao regua (licao do SM.148);
//   * a igualdade do resto do esquema e medida por cinco digestos de catalogo (funcoes fora do alvo, graus de
//     mesa, politicas, gatilhos, default_acl) e por uma contagem exacta de linhas mesa a mesa, com a lista das
//     mesas lida do catalogo e nao dactilografada: um digesto de zero linhas seria um verde sem positivo, por
//     isso cada digesto traz a sua contagem e a contagem tem de ser maior que zero.
//
// Faces que os portoes tem de ter (uma clausula por eixo, cada uma com fixture que dispara no --selfteste):
//   * `o_buraco_do_alvo_esta_vivo_no_instante` tem positivo porque o `anon` tem EXECUTE do alvo (medido no
//     pre-voo) e vermelho se a pagina for aplicada duas vezes;
//   * `a_regua_de_grau_discerne_o_molde_da_casa` e o par do anterior: `is_gatekeeper`, lido do mesmo catalogo, da
//     `false` — sem ele o predicado de grau nunca teria caso negativo;
//   * `o_censo_da_familia_mexe_so_de_um` e uma comparacao entre dois instantes da mesma corrida, nao uma constante.
//
// Modos:
//   P343_SUF=smNNNa node scripts/p343-pen22-oraculo-da-portaria-aplica.mjs --selfteste
//   P343_SUF=smNNNb node scripts/p343-pen22-oraculo-da-portaria-aplica.mjs --preflight-live
//   P343_SUF=smNNNc node scripts/p343-pen22-oraculo-da-portaria-aplica.mjs --aplicar --prevoo <registo p338> --ok "<frase>"
//   P343_SUF=smNNNd node scripts/p343-pen22-oraculo-da-portaria-aplica.mjs --conferir --conferir-de <registo de aplicacao>
//   P343_SUF=smNNNe node scripts/p343-pen22-oraculo-da-portaria-aplica.mjs --reverter --prevoo <registo> --ok "<frase>"
// Dois modos na mesma corrida rebentam antes de qualquer leitura.
//
// As frases sao literais e nao intercambiaveis. O OK que autorizou esta escrita e a linha 1 da tabela de portas
// respondida pelo dono em 06/12 — «Aplicar a DDL da PEN-2», resolvida por medida para a PEN-22, que e a unica
// linha do ledger com pagina de DDL pendente (`scripts/p342-...mjs`): a PEN-02 nao tem peca de DDL nenhuma.
// Publicacao, mint, rotacao e push tem OK proprio; esta peca nao publica e nao mintar.
const FRASES = {
  aplicar: 'aplicar PEN-22 fechando o oraculo da Portaria ao anon e ao PUBLIC',
  reverter: 'reverter PEN-22 devolvendo o oraculo da Portaria ao anon e ao PUBLIC',
};
const OK_DO_DONO = 'Aplicar a DDL da PEN-2 (06/12, linha 1 da tabela de portas do SM.151)';

import { createHash } from 'node:crypto';
import { existsSync, readFileSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { DIR, sql } from 'file:///C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta/scripts/c2-lib.mjs';

const REPO = DIR;
const EU = readFileSync(new URL(import.meta.url), 'utf8');
const md5 = (t) => createHash('md5').update(t).digest('hex');
const PEGADA = { bytes: Buffer.byteLength(EU), md5: md5(EU) };

const SUF = process.env.P343_SUF;
if (!SUF) { console.log('ABORTA: falta P343_SUF (o nome do registo nunca e deduzido)'); process.exit(2); }
if (!/^sm\d+[a-z]$/.test(SUF)) { console.log('ABORTA: P343_SUF tem de ser smNNN com letra'); process.exit(2); }

const CAND = 'scripts/p338-pen22-oraculo-da-portaria-fechar-anon-ddl-candidata.sql';
const REV = 'scripts/p338-pen22-oraculo-da-portaria-fechar-anon-ddl-restauracao.sql';
const PREV = 'scripts/p338-pen22-oraculo-da-portaria-preflight.mjs';

const argv = process.argv.slice(2);
const tem = (f) => argv.indexOf(f) !== -1;
const flag = (f) => { const i = argv.indexOf(f); return i === -1 ? null : argv[i + 1]; };
const MODOS = ['--selfteste', '--preflight-live', '--aplicar', '--conferir', '--reverter'];
const pedidos = MODOS.filter(tem);
if (pedidos.length > 1) { console.log('ABORTA: dois modos pedidos na mesma corrida: ' + pedidos.join(' ')); process.exit(2); }
if (pedidos.length === 0) { console.log('ABORTA: nenhum modo pedido (' + MODOS.join(' | ') + ')'); process.exit(2); }
const MODO = pedidos[0].replace(/^--/, '');

const leTxt = (rel) => {
  const p = /^[A-Za-z]:[\\/]/.test(rel) ? rel : join(REPO, rel);
  if (!existsSync(p)) throw new Error('ABORTA: nao ha ficheiro em ' + rel);
  return readFileSync(p, 'utf8');
};
const leJson = (rel) => JSON.parse(leTxt(rel));
const mtimeMs = (rel) => statSync(/^[A-Za-z]:/.test(rel) ? rel : join(REPO, rel)).mtimeMs;
const colapsa = (t) => String(t).replace(/\s+/g, ' ').trim();

const RE_REVOKED = /^REVOKE EXECUTE ON FUNCTION public\.([a-z_][a-z0-9_]*)\(([^)]*)\) FROM ([^;]+);/gm;
const RE_GRANTED = /^GRANT EXECUTE ON FUNCTION public\.([a-z_][a-z0-9_]*)\(([^)]*)\) TO ([^;]+);/gm;
function alvosDaPagina(txt, re) {
  return [...txt.matchAll(re)].map((m) => ({ nome: m[1], assinatura: m[2], graus: colapsa(m[3]).split(',').map((x) => x.trim().toLowerCase()).sort() }));
}
function semComentarios(txt) { return txt.split('\n').filter((l) => !l.trim().startsWith('--')).join('\n'); }
function conta(re, txt) { const m = txt.match(re); return m ? m.length : 0; }
function perigos(txt) {
  const fora = semComentarios(txt);
  return {
    revoke_execute: conta(/\brevoke\s+execute\b/gi, fora),
    grant_execute: conta(/\bgrant\s+execute\b/gi, fora),
    insert: conta(/\binsert\s+into\b/gi, fora),
    update: conta(/\bupdate\s+[a-z_."]+\s+set\b/gi, fora),
    delete: conta(/\bdelete\s+from\b/gi, fora),
    truncate: conta(/\btruncate\b/gi, fora),
    copy: conta(/\bcopy\b/gi, fora),
    alter: conta(/\balter\s+(table|function|default\s+privileges)\b/gi, fora),
    create: conta(/\bcreate\s+(or\s+replace\s+)?(policy|function|table|view)\b/gi, fora),
    drop: conta(/\bdrop\s+(policy|function|table|view)\b/gi, fora),
    begin: conta(/\bbegin\b/gi, fora),
    commit: conta(/\bcommit\b/gi, fora),
    notify_reload: conta(/\bnotify\s+pgrst,\s*'reload schema'/gi, fora),
    set_local_statement: conta(/\bset\s+local\s+statement_timeout\b/gi, fora),
    set_local_lock: conta(/\bset\s+local\s+lock_timeout\b/gi, fora),
  };
}
function pinoDoGit(rel) {
  const r = spawnSync('git', ['show', 'HEAD:' + rel], { cwd: REPO, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (r.status !== 0) throw new Error('ABORTA: o git nao devolve ' + rel + ' - ' + String(r.stderr).slice(0, 160));
  return { caminho: rel, comitado_md5: md5(r.stdout), comitado_bytes: Buffer.byteLength(r.stdout, 'utf8') };
}
// O `aclexplode` do gravador nao imprime o nome como eu o digo: para o grantee `0` escreve o pseudo-papel em maiusculas,
// enquanto os nomes reais saem como estao no catalogo. A agulha segue o emissor, nunca a minha dactilografia.
const tokenDoPapel = (papel) => (papel === 'public' ? 'PUBLIC' : papel);
const temExecuteDe = (graus, papel) => (' ' + String(graus) + ' ').indexOf(' ' + tokenDoPapel(papel) + '-EXECUTE ') !== -1;

// =====================================================================
// A) portoes da pagina (offline): o que a ficha faz e o que ela nao pode fazer
function portoesDaPagina(txtCand, txtRev, modo) {
  const r = [];
  const g = (nome, medido, esperado) => r.push({ nome, ok: JSON.stringify(medido) === JSON.stringify(esperado), medido, esperado });
  const pino = pinoDoGit(CAND);
  const pinoRev = pinoDoGit(REV);
  const rev = alvosDaPagina(txtCand, RE_REVOKED);
  const gra = alvosDaPagina(txtRev, RE_GRANTED);
  // No reverter a pagina enviada e a restauracao: a higiene e os graus tem de responder pela pagina que sai, nao pela outra.
  const enviaRestauracao = modo === 'reverter';
  const alvosDoEnvio = enviaRestauracao ? gra : rev;
  const p = perigos(enviaRestauracao ? txtRev : txtCand);
  const pr = perigos(txtRev);
  const pc = perigos(txtCand);
  const nomeDe = (a) => (a.length === 1 ? a[0].nome + '(' + a[0].assinatura + ')' : 'INDEFINIDO');
  const escrever = modo !== 'conferir';
  if (escrever) {
    g('a_pagina_bate_com_a_comitada', [Buffer.byteLength(txtCand, 'utf8'), md5(txtCand)], [pino.comitado_bytes, pino.comitado_md5]);
    g('a_reversao_bate_com_a_comitada', [Buffer.byteLength(txtRev, 'utf8'), md5(txtRev)], [pinoRev.comitado_bytes, pinoRev.comitado_md5]);
    if (enviaRestauracao) {
      g('a_pagina_de_envio_devolve_um_grant_e_zero_revoke', [gra.length, pr.revoke_execute], [1, 0]);
      g('a_candidata_para_onde_a_reversao_devolve', [rev.length, gra.length], [1, 1]);
    } else {
      g('a_pagina_de_envio_retira_um_revoke_e_zero_grant', [rev.length, pc.grant_execute], [1, 0]);
      g('a_reversao_devolve_um_grant_e_zero_revoke', [gra.length, pr.revoke_execute], [1, 0]);
    }
    g('o_alvo_de_envio_e_um_so_nome', alvosDoEnvio.length, 1);
    g('o_alvo_da_pagina_e_o_mesmo_da_reversao', nomeDe(enviaRestauracao ? rev : gra), nomeDe(alvosDoEnvio));
    g('os_graus_da_pagina_sao_anon_e_public', alvosDoEnvio.length === 1 ? alvosDoEnvio[0].graus : ['INDEFINIDO'], ['anon', 'public']);
    g('nenhuma_frase_de_escrita_de_dados_na_pagina', [p.insert, p.update, p.delete, p.truncate, p.copy], [0, 0, 0, 0, 0]);
    g('a_pagina_nao_cria_nem_apaga_objectos', [p.create, p.drop, p.alter], [0, 0, 0]);
    g('nenhuma_frase_de_escrita_de_dados_na_reversao', [pr.insert, pr.update, pr.delete, pr.truncate, pr.copy, pr.create, pr.drop, pr.alter], [0, 0, 0, 0, 0, 0, 0, 0]);
    g('a_pagina_e_transacao_unica', [p.begin, p.commit], [1, 1]);
    g('os_timeouts_locais_estao_na_transacao', [p.set_local_statement, p.set_local_lock], [1, 1]);
    g('a_pagina_avisa_o_postgrest_da_recarga', p.notify_reload, 1);
  }
  return { vermelhos: r.filter((x) => !x.ok).map((x) => x.nome + ' :: medido=' + JSON.stringify(x.medido) + ' esperado=' + JSON.stringify(x.esperado)), portoes: r };
}

// =====================================================================
// B) portoes do pre-voo (offline, do registo do p338)
const CHAVES_PREV = ['conclusao', 'portoes_falhos', 'chamadas_de_escrita', 'natureza', 'em', 'alvo.nome', 'alvo.dono', 'alvo.graus.anon', 'alvo.graus.public', 'alvo.graus.authenticated', 'molde_da_casa.nomes', 'chamadores', 'excluidos_com_causa', 'instantes_do_catalogo.inicio', 'censo.com_execute_anon', 'emissor.caminho', 'emissor.bytes', 'emissor.md5', 'bundle.url'];
// Uma funcao de zero argumentos tem assinatura vazia por direito (medido no registo comitado do p338:
// alvo.assinatura=""), por isso a guarda dela julga a presenca da string e nao o comprimento.
const CHAVES_PREV_PODE_VAZIA = ['alvo.assinatura'];
function lePrevoo(caminho) {
  const j = leJson(caminho);
  const tem = (k) => k.split('.').reduce((o, s) => (o == null ? o : o[s]), j);
  for (const k of CHAVES_PREV) {
    const v = tem(k);
    if (v == null || v === '') throw new Error('ABORTA: o registo do pre-voo nao traz a chave ' + k);
  }
  for (const k of CHAVES_PREV_PODE_VAZIA) {
    if (typeof tem(k) !== 'string') throw new Error('ABORTA: o registo do pre-voo nao traz a chave ' + k);
  }
  return j;
}
function portoesDoPrevoo(pv, txtCand, modo) {
  const r = [];
  const g = (nome, medido, esperado) => r.push({ nome, ok: JSON.stringify(medido) === JSON.stringify(esperado), medido, esperado });
  if (modo === 'preflight-live' || modo === 'aplicar' || modo === 'reverter') {
    g('o_pre_voo_esta_verde', [pv.conclusao, pv.portoes_falhos], ['P338_PREFLIGHT_VERDE', []]);
    g('o_pre_voo_e_de_somente_leitura', [pv.natureza, pv.chamadas_de_escrita], ['somente_leitura', 0]);
    const src = leTxt(PREV);
    g('a_peca_do_pre_voo_em_disco_e_a_que_escreveu_o_registo', [Buffer.byteLength(src, 'utf8'), md5(src)], [pv.emissor.bytes, pv.emissor.md5]);
    const emMs = new Date(pv.em).getTime();
    const pecas = [['candidata', CAND], ['reversao', REV], ['prevoo', PREV]].map(([k, c]) => [k, Math.round(mtimeMs(c))]);
    const velhas = pecas.filter(([, m]) => m > emMs).map(([k]) => k);
    g('o_pre_voo_e_posterior_as_pecas_que_julga', velhas, []);
    const rev = alvosDaPagina(txtCand, RE_REVOKED);
    g('a_pagina_julga_o_mesmo_nome_e_assinatura_do_pre_voo', [rev[0].nome, rev[0].assinatura], [pv.alvo.nome, pv.alvo.assinatura]);
  }
  return { vermelhos: r.filter((x) => !x.ok).map((x) => x.nome + ' :: medido=' + JSON.stringify(x.medido) + ' esperado=' + JSON.stringify(x.esperado)), portoes: r };
}

// =====================================================================
// leitura viva (so SELECT — o leitor aborta antes de mandar qualquer outra forma)
function fazLeitor(reg) {
  return async function le(q, rotulo) {
    if (!/^\s*(select|with)\b/i.test(q)) throw new Error('ABORTA: o modo de leitura pediu uma frase que nao e SELECT (' + rotulo + ')');
    const r = await sql(q);
    const linhas = Array.isArray(r) ? r : (r && Array.isArray(r.result) ? r.result : null);
    if (linhas === null) throw new Error('ABORTA: forma de saida inesperada em ' + rotulo + ': ' + JSON.stringify(r).slice(0, 160));
    reg.leituras_de_estado++;
    return linhas;
  };
}
const qi = (s) => '"' + String(s).replace(/"/g, '""') + '"';
const lista = (v) => v.map((x) => "'" + String(x).replace(/'/g, "''") + "'").join(',');
const GRAUS = "(select string_agg(distinct (coalesce(g.rolname,'PUBLIC') || chr(45) || a.privilege_type), chr(32) order by (coalesce(g.rolname,'PUBLIC') || chr(45) || a.privilege_type)) from aclexplode(p.proacl) a left join pg_roles g on g.oid = a.grantee where a.privilege_type = 'EXECUTE')";

async function leMesas(le) {
  const m = await le("select c.relname as mesa from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind in ('r','m') order by 1", 'mesas');
  return m.map((x) => x.mesa);
}
async function leEstado(le, alvo, mesas) {
  const funcoes = await le("select p.oid::text as oid, p.proname as nome, pg_get_function_identity_arguments(p.oid) as argumentos, p.prosecdef as definer, r.rolname as dono, coalesce(" + GRAUS + ", 'SEM-ACL') as graus from pg_proc p join pg_namespace n on n.oid = p.pronamespace join pg_roles r on r.oid = p.proowner where n.nspname = 'public' order by 2", 'graus-das-funcoes');
  const outro = await le("select coalesce(md5(string_agg(p.oid::text || chr(60) || coalesce(p.proacl::text,'-'), chr(10) order by p.oid)),'VAZIO') as digest, count(*)::int as n from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname <> '" + alvo + "'", 'digest-das-outras-funcoes');
  const mesa = await le("select coalesce(md5(string_agg(c.oid::text || chr(60) || coalesce(c.relacl::text,'-'), chr(10) order by c.oid)),'VAZIO') as digest, count(*)::int as n from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind in ('r','m')", 'digest-dos-graus-de-mesa');
  const pol = await le("select coalesce(md5(string_agg(pol.oid::text || chr(60) || pol.polname || chr(60) || pol.polcmd::text || chr(60) || coalesce(pg_get_expr(pol.polqual, pol.polrelid),'-') || chr(60) || coalesce(pg_get_expr(pol.polwithcheck, pol.polrelid),'-'), chr(10) order by pol.oid)),'VAZIO') as digest, count(*)::int as n from pg_policy pol join pg_class c on c.oid = pol.polrelid join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public'", 'digest-das-politicas');
  const trg = await le("select coalesce(md5(string_agg(t.oid::text || chr(60) || t.tgname || chr(60) || t.tgrelid::regclass::text || chr(60) || t.tgtype::int::text || chr(60) || f.proname, chr(10) order by t.oid)),'VAZIO') as digest, count(*)::int as n from pg_trigger t join pg_class c on c.oid = t.tgrelid join pg_namespace n on n.oid = c.relnamespace join pg_proc f on f.oid = t.tgfoid where n.nspname = 'public' and not t.tgisinternal", 'digest-dos-gatilhos');
  const dflt = await le('select coalesce(md5(string_agg(pg_get_userbyid(d.defaclrole)::text || chr(60) || d.defaclobjtype::text || chr(60) || coalesce(d.defaclacl::text,\'-\'), chr(10) order by d.oid)),\'VAZIO\') as digest, count(*)::int as n from pg_default_acl d', 'digest-do-default-acl');
  const censo = await le("select count(*)::int as funcoes, (select count(*)::int from pg_proc q join pg_namespace m on m.oid = q.pronamespace where m.nspname = 'public' and has_function_privilege('anon', q.oid, 'execute')) as com_anon, (select count(*)::int from pg_proc q join pg_namespace m on m.oid = q.pronamespace where m.nspname = 'public' and has_function_privilege('public', q.oid, 'execute')) as com_public from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public'", 'censo');
  const linhas = mesas.length === 0 ? [] : await le('select ' + mesas.map((m, i) => '(select count(*)::int from public.' + qi(m) + ') as n' + i).join(', ') + ', 1 as um', 'linhas-por-mesa');
  const porMesa = {};
  mesas.forEach((m, i) => { porMesa[m] = Number(linhas[0]['n' + i]); });
  const porNome = {};
  for (const f of funcoes) (porNome[f.nome] = porNome[f.nome] || []).push(f);
  return {
    alvo: (porNome[alvo] || [])[0] || null,
    sobrecargas_do_alvo: (porNome[alvo] || []).length,
    outras_funcoes: { digest: outro[0].digest, n: outro[0].n },
    graus_de_mesa: { digest: mesa[0].digest, n: mesa[0].n },
    politicas: { digest: pol[0].digest, n: pol[0].n },
    gatilhos: { digest: trg[0].digest, n: trg[0].n },
    default_acl: { digest: dflt[0].digest, n: dflt[0].n },
    censo: { funcoes: censo[0].funcoes, com_anon: censo[0].com_anon, com_public: censo[0].com_public },
    mesas_contadas: mesas.length,
    linhas_por_mesa: porMesa,
    linhas_totais: Object.values(porMesa).reduce((a, b) => a + b, 0),
    nomes_vivos: funcoes.map((f) => f.nome),
    graus_por_nome: porNome,
  };
}

// =====================================================================
// C) portoes do estado vivo
function portoesDoEstado(est, pv, face, ctx) {
  const r = [];
  const g = (nome, medido, esperado) => r.push({ nome, ok: JSON.stringify(medido) === JSON.stringify(esperado), medido, esperado });
  const alvo = est.alvo;
  // Um registo so pode ser confrontado com o instantes na cara que ele descreve: o pre-voo do p338
  // descreve o buraco aberto, a captura de aplicacao descreve o estado fechado que deixou. Fora dessa
  // cara a comparacao nao tem veredicto possivel - seria verde ou vermelho por construcao.
  if (!ctx.cara_do_registo) throw new Error('ABORTA: portoesDoEstado nao recebeu a cara que o registo descreve');
  const comparaComRegisto = face === ctx.cara_do_registo;
  if (!alvo) { g('o_nome_da_pagina_existe_no_catalogo', null, 'linha'); return { vermelhos: r.filter((x) => !x.ok).map((x) => x.nome + ' :: medido=' + JSON.stringify(x.medido)), portoes: r }; }
  const graus = alvo.graus;
  g('o_nome_da_pagina_existe_no_catalogo', est.sobrecargas_do_alvo, 1);
  g('a_regua_de_grau_discerne_o_molde_da_casa', (pv.molde_da_casa.nomes || []).map((n) => {
    const m = (est.graus_por_nome[n] || [])[0];
    return n + '=' + (m ? (temExecuteDe(m.graus, 'anon') ? 'aberto' : 'fechado') : 'AUSENTE');
  }), pv.molde_da_casa.nomes.map((n) => n + '=fechado'));
  if (face === 'aberto') {
    g('o_buraco_do_alvo_esta_vivo_no_instante', [temExecuteDe(graus, 'anon'), temExecuteDe(graus, 'public')], [true, true]);
    if (comparaComRegisto) g('o_grau_vivo_do_alvo_bate_com_o_registo', [temExecuteDe(graus, 'anon'), temExecuteDe(graus, 'public'), temExecuteDe(graus, 'authenticated')], [pv.alvo.graus.anon, pv.alvo.graus.public, pv.alvo.graus.authenticated]);
  } else {
    g('o_alvo_ja_esta_no_molde_da_casa', [temExecuteDe(graus, 'anon'), temExecuteDe(graus, 'public')], [false, false]);
    g('o_authenticated_mantem_o_grau_no_alvo', temExecuteDe(graus, 'authenticated'), true);
    if (comparaComRegisto) g('os_graus_da_captura_batem_com_o_instante', [temExecuteDe(graus, 'anon'), temExecuteDe(graus, 'public'), temExecuteDe(graus, 'authenticated')], [pv.alvo.graus.anon, pv.alvo.graus.public, pv.alvo.graus.authenticated]);
  }
  const excl = Object.keys(pv.excluidos_com_causa || {});
  g('cada_nome_excluido_do_pre_voo_continua_aberto', excl.map((n) => {
    const f = (est.graus_por_nome[n] || [])[0];
    return n + '=' + (f ? (temExecuteDe(f.graus, 'anon') ? 'aberto' : 'fechado') : 'AUSENTE');
  }), excl.map((n) => n + '=aberto'));
  const cham = (pv.chamadores || []).map((c) => c.nome);
  g('os_chamadores_do_alvo_estao_fechados_ao_anon', cham.map((n) => {
    const f = (est.graus_por_nome[n] || [])[0];
    return n + '=' + (f ? (temExecuteDe(f.graus, 'anon') ? 'aberto' : 'fechado') : 'AUSENTE');
  }), cham.map((n) => n + '=fechado'));
  g('os_chamadores_sao_definer_do_mesmo_dono_do_alvo', cham.map((n) => {
    const f = (est.graus_por_nome[n] || [])[0];
    return n + '=' + (f ? (f.definer === true && f.dono === alvo.dono ? 'sim' : 'NAO') : 'AUSENTE');
  }), cham.map((n) => n + '=sim'));
  g('o_papel_legitimo_alcanca_os_chamadores', cham.map((n) => {
    const f = (est.graus_por_nome[n] || [])[0];
    return n + '=' + (f ? (temExecuteDe(f.graus, 'authenticated') ? 'sim' : 'NAO') : 'AUSENTE');
  }), cham.map((n) => n + '=sim'));
  if (comparaComRegisto) g('a_baseline_do_censo_bate_com_o_instante', [est.censo.funcoes, est.censo.com_anon], [pv.instantes_do_catalogo.inicio.funcoes, pv.instantes_do_catalogo.inicio.com_anon]);
  g('a_lista_de_mesas_contadas_nao_e_vazia', est.mesas_contadas > 0, true);
  g('os_quatro_digestos_tem_objectos_para_julgar', [est.outras_funcoes.n > 0, est.politicas.n > 0, est.gatilhos.n > 0, est.default_acl.n > 1], [true, true, true, true]);
  g('nenhum_eixo_julgado_esta_vazio', [excl.length > 0, cham.length > 0, (pv.molde_da_casa.nomes || []).length > 0], [true, true, true]);
  return { vermelhos: r.filter((x) => !x.ok).map((x) => x.nome + ' :: medido=' + JSON.stringify(x.medido) + ' esperado=' + JSON.stringify(x.esperado)), portoes: r };
}

// =====================================================================
// D) portoes da mudanca: os cinco digestos e a contagem de linhas, medidos nos dois instantes da mesma corrida
function portoesDaMudanca(antes, depois, modo) {
  const r = [];
  const g = (nome, medido, esperado) => r.push({ nome, ok: JSON.stringify(medido) === JSON.stringify(esperado), medido, esperado });
  const fechar = modo === 'aplicar';
  const passo = fechar ? -1 : 1;
  g('nenhuma_outra_funcao_mudou', [depois.outras_funcoes.digest, depois.outras_funcoes.n], [antes.outras_funcoes.digest, antes.outras_funcoes.n]);
  g('nenhum_grau_de_mesa_mudou', [depois.graus_de_mesa.digest, depois.graus_de_mesa.n], [antes.graus_de_mesa.digest, antes.graus_de_mesa.n]);
  g('nenhuma_politica_mudou', [depois.politicas.digest, depois.politicas.n], [antes.politicas.digest, antes.politicas.n]);
  g('nenhum_gatilho_mudou', [depois.gatilhos.digest, depois.gatilhos.n], [antes.gatilhos.digest, antes.gatilhos.n]);
  g('o_default_acl_nao_se_mexe', [depois.default_acl.digest, depois.default_acl.n], [antes.default_acl.digest, antes.default_acl.n]);
  const mesas = Object.keys(antes.linhas_por_mesa);
  g('nenhuma_linha_se_moveu', mesas.filter((m) => Number(antes.linhas_por_mesa[m]) !== Number(depois.linhas_por_mesa[m])), []);
  g('nenhuma_mesa_desapareceu_do_censo', mesas.filter((m) => !(m in depois.linhas_por_mesa)), []);
  g('o_censo_da_familia_mexe_so_de_um', [depois.censo.funcoes - antes.censo.funcoes, depois.censo.com_anon - antes.censo.com_anon, depois.censo.com_public - antes.censo.com_public], [0, passo, passo]);
  g('o_alvo_mudou_de_classe', [temExecuteDe(depois.alvo.graus, 'anon'), temExecuteDe(depois.alvo.graus, 'public')], fechar ? [false, false] : [true, true]);
  return { vermelhos: r.filter((x) => !x.ok).map((x) => x.nome + ' :: medido=' + JSON.stringify(x.medido) + ' esperado=' + JSON.stringify(x.esperado)), portoes: r };
}

// =====================================================================
// E) portoes da conferencia: o estado lido mais tarde bate com o registo da escrita?
function portoesDaConferencia(est, ap, sonda) {
  const r = [];
  const g = (nome, medido, esperado) => r.push({ nome, ok: JSON.stringify(medido) === JSON.stringify(esperado), medido, esperado });
  const face = ap.face_depois;
  const fechar = face === 'fechado';
  g('o_alvo_continua_na_classe_depois_da_aplicacao', [temExecuteDe(est.alvo.graus, 'anon'), temExecuteDe(est.alvo.graus, 'public')], fechar ? [false, false] : [true, true]);
  g('o_grau_vivo_bate_com_o_registo_de_aplicacao', [est.alvo.graus, est.alvo.dono, est.alvo.definer], [ap.depois.alvo.graus, ap.depois.alvo.dono, ap.depois.alvo.definer]);
  g('nenhuma_outra_funcao_se_mudou_desde_a_aplicacao', [est.outras_funcoes.digest, est.outras_funcoes.n], [ap.depois.outras_funcoes.digest, ap.depois.outras_funcoes.n]);
  g('nenhuma_politica_se_mudou_desde_a_aplicacao', [est.politicas.digest, est.politicas.n], [ap.depois.politicas.digest, ap.depois.politicas.n]);
  g('nenhum_gatilho_se_mudou_desde_a_aplicacao', [est.gatilhos.digest, est.gatilhos.n], [ap.depois.gatilhos.digest, ap.depois.gatilhos.n]);
  g('nenhum_grau_de_mesa_se_mudou_desde_a_aplicacao', [est.graus_de_mesa.digest, est.graus_de_mesa.n], [ap.depois.graus_de_mesa.digest, ap.depois.graus_de_mesa.n]);
  g('o_default_acl_continua_intacto_desde_a_aplicacao', [est.default_acl.digest, est.default_acl.n], [ap.depois.default_acl.digest, ap.depois.default_acl.n]);
  g('o_censo_continua_no_degrau_esperado', [est.censo.com_anon, est.censo.com_public], [ap.depois.censo.com_anon, ap.depois.censo.com_public]);
  g('a_sonda_anonima_do_oraculo_e_recusada', sonda.classe, fechar ? 'recusado' : GUARDA_SEM_SONDA);
  // Um eixo por clausula: a rota conhece o nome, a recusa vem do grau, a superficie sabe aceitar o anon, o par de graus mudou.
  // Os dois controlos (nome inventado, mesa legivel) correm nos dois sentidos: um nunca executa, o outro so le.
  g('a_rota_conhece_o_nome_do_oraculo', [sonda.alvo ? sonda.alvo.code === PGRST_NOME_FORA_DO_CACHE : GUARDA_SEM_SONDA, sonda.nome_fora.code === PGRST_NOME_FORA_DO_CACHE], fechar ? [false, true] : [GUARDA_SEM_SONDA, true]);
  g('a_recusa_do_oraculo_e_de_grau', sonda.alvo ? [sonda.alvo.status, sonda.alvo.code] : [GUARDA_SEM_SONDA, null], fechar ? [401, SQLSTATE_SEM_PRIVILEGIO] : [GUARDA_SEM_SONDA, null]);
  g('a_superficie_do_anon_e_capaz_de_aceite', sonda.leitura_aceite ? sonda.leitura_aceite.status : 'nenhuma_leitura_aceite', 200);
  g('o_par_de_graus_mudou_entre_os_dois_instantes', [ap.anon_public_antes, [temExecuteDe(est.alvo.graus, 'anon'), temExecuteDe(est.alvo.graus, 'public')]], fechar ? [[true, true], [false, false]] : [[false, false], [true, true]]);
  return { vermelhos: r.filter((x) => !x.ok).map((x) => x.nome + ' :: medido=' + JSON.stringify(x.medido) + ' esperado=' + JSON.stringify(x.esperado)), portoes: r };
}

// =====================================================================
// sonda anonima em HTTP: a chave publishable e a base da API leem-se dos bytes servidos, nunca dactilografadas.
// A PostgREST serve as RPCs no host da API com o prefixo /rest/v1/rpc/. A casca do aplicativo devolve 404 para
// qualquer nome nesse caminho, pelo que bater na casca nao mede a face HTTP do oraculo: mede a casca.
const CAMINHO_RPC = '/rest/v1/rpc/';
const PGRST_NOME_FORA_DO_CACHE = 'PGRST202';
const SQLSTATE_SEM_PRIVILEGIO = '42501';
const NOME_FORA_DO_CACHE = 'p343_nome_que_nao_existe_de_todo_zzz';
const GUARDA_SEM_SONDA = 'nao_sondada_por_guarda_de_escrita';
const classeDaSonda = (st) => (st >= 200 && st < 300 ? 'aceite' : (st === 401 || st === 403 || st === 404 ? 'recusado' : 'inouvido'));
// O oraculo e VOLATILE e escreve: uma chamada anonima com o grau vivo executaria um INSERT. So se sonda o HTTP quando o
// catalogo do mesmo instante declara que nem o anon nem o PUBLIC tem EXECUTE - a recusa e entao anterior a execucao.
// A privilegio nao vive no cache do schema (e lido pelo Postgres ao executar), logo o portao nao pode estar envelhecido.
const podeSondarAnonimo = (graus) => !(temExecuteDe(graus, 'anon') || temExecuteDe(graus, 'public'));

async function sondaAnonima(frente, nome, le, sondar) {
  const resp = await fetch(frente + '/', { headers: { 'cache-control': 'no-cache' } });
  const shell = Buffer.from(await resp.arrayBuffer()).toString('utf8');
  const chave = (/SUPABASE_PUBLISHABLE_KEY\s*=\s*['"]([^'"]+)['"]/.exec(shell) || [])[1];
  if (!chave) throw new Error('ABORTA: a chave publishable nao esta nos bytes da casca servida - nada se dactilografa');
  const base = [...new Set(shell.match(/https:\/\/[a-z0-9.-]+/gi) || [])].find((h) => /supabase\.co$/i.test(h));
  if (!base) throw new Error('ABORTA: nenhum host de API nos bytes da casca - a sonda nao tem alvo onde bater');
  const cab = { apikey: chave, authorization: 'Bearer ' + chave, 'content-type': 'application/json', 'cache-control': 'no-cache' };
  const post = async (alvo) => {
    const r = await fetch(base + CAMINHO_RPC + encodeURIComponent(alvo), { method: 'POST', headers: cab, body: JSON.stringify({}) });
    const t = await r.text();
    return { status: r.status, classe: classeDaSonda(r.status), code: (/"code"\s*:\s*"([0-9A-Za-z]+)"/.exec(t) || [])[1] || null, corpo: t.slice(0, 120) };
  };
  const alvo = sondar ? await post(nome) : null;
  // O nome inventado nao existe em nenhun instante, pelo que bater nele nunca executa nada: e o controlo seguro dos dois lados.
  const nomeFora = await post(NOME_FORA_DO_CACHE);
  // O controlo de aceite so le mesas que o catalogo ja declara legiveis pelo anon; nenhuma escrita passa por aqui.
  const mesas = le ? await le("select c.relname as mesa from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind in ('r','v','m','p') and has_table_privilege('anon', ('public.' || c.relname)::regclass, 'select') order by 1 limit 6", 'mesas-que-o-anon-le') : [];
  const recusadas = [];
  let aceite = null;
  for (const m of mesas) {
    const r = await fetch(base + '/rest/v1/' + encodeURIComponent(m.mesa) + '?select=*&limit=1', { headers: { apikey: chave, authorization: 'Bearer ' + chave, accept: 'application/json', 'cache-control': 'no-cache' } });
    const t = await r.text();
    if (r.status === 200) { aceite = { mesa: m.mesa, status: 200, bytes: t.length }; break; }
    recusadas.push({ mesa: m.mesa, status: r.status, code: (/"code"\s*:\s*"([0-9A-Za-z]+)"/.exec(t) || [])[1] || null });
  }
  return {
    url: base + CAMINHO_RPC + nome, base_da_api: base, casca: frente, sondada: !!sondar,
    alvo, nome_fora: nomeFora, leitura_aceite: aceite, leitura_recusadas: recusadas, mesas_legiveis: mesas.length,
    classe: alvo ? alvo.classe : GUARDA_SEM_SONDA, bytes_da_casca: Buffer.byteLength(shell, 'utf8'), md5_da_casca: md5(shell),
  };
}

function aceitaFrase(modo, dada) {
  const pedida = FRASES[modo];
  if (!pedida) return { ok: false, causa: 'modo sem frase declarada: ' + modo };
  if (dada === null) return { ok: false, causa: 'nenhuma frase recebida', pedida: pedida.length };
  return dada === pedida ? { ok: true } : { ok: false, causa: 'a frase recebida difere da declarada', pedida: pedida.length, dada: String(dada).length };
}

function escreveRegisto(modo, obj) {
  const p = join(REPO, 'evidence', 'p343-pen22-' + modo + '-' + SUF + '.json');
  if (existsSync(p)) throw new Error('ABORTA: a captura ja existe - ' + p + ' tem ' + statSync(p).size + ' bytes; sobrescreve-la apagaria a corrida que os portoes citam');
  obj.emissor = PEGADA;
  obj.peca = 'scripts/p343-pen22-oraculo-da-portaria-aplica.mjs';
  writeFileSync(p, JSON.stringify(obj, null, 1) + '\n');
  return { caminho: 'evidence/p343-pen22-' + modo + '-' + SUF + '.json', bytes: statSync(p).size, md5: md5(readFileSync(p, 'utf8')) };
}

// =====================================================================
// E2) portoes da captura de escrita: a conferencia julga a pagina que o registo nomeia, nao a candidata por memoria.
function portoesDaCaptura(ap) {
  const r = [];
  const g = (nome, medido, esperado) => r.push({ nome, ok: JSON.stringify(medido) === JSON.stringify(esperado), medido, esperado });
  const cam = ap.pagina && ap.pagina.caminho ? ap.pagina.caminho : null;
  g('a_captura_nomeia_uma_das_duas_paginas', [CAND, REV].includes(cam), true);
  if (cam && [CAND, REV].includes(cam)) {
    const txt = leTxt(cam);
    g('a_pagina_em_disco_bate_com_a_registada', [Buffer.byteLength(txt, 'utf8'), md5(txt)], [ap.pagina.bytes, ap.pagina.md5]);
    const pi = pinoDoGit(cam);
    g('a_pagina_registada_bate_com_a_comitada', [ap.pino.comitado_bytes, ap.pino.comitado_md5], [pi.comitado_bytes, pi.comitado_md5]);
  } else {
    g('a_pagina_em_disco_bate_com_a_registada', 'sem_caminho', [ap.pagina && ap.pagina.bytes, ap.pagina && ap.pagina.md5]);
    g('a_pagina_registada_bate_com_a_comitada', 'sem_caminho', 'sem_caminho_esperado');
  }
  return { vermelhos: r.filter((x) => !x.ok).map((x) => x.nome + ' :: medido=' + JSON.stringify(x.medido) + ' esperado=' + JSON.stringify(x.esperado)), portoes: r };
}

// F) base da reversao: o pre-voo do p338 julga o buraco aberto, pelo que reverter nao pode usa-lo.
// A base de reverter e o registo desta peca no modo aplicar, lido por nome e julgado por seis clausulas.
function portoesDaBaseDeReversao(ap, alvo) {
  const r = [];
  const g = (nome, medido, esperado) => r.push({ nome, ok: JSON.stringify(medido) === JSON.stringify(esperado), medido, esperado });
  const cam = ap.pagina && ap.pagina.caminho ? ap.pagina.caminho : null;
  const dasDuas = [CAND, REV].includes(cam);
  g('a_captura_e_de_aplicacao', ap.modo, 'aplicar');
  g('a_captura_esta_verde', String(ap.veredito || '').split(' ')[0], 'P343_VERDE');
  g('a_captura_nomeia_uma_das_duas_paginas', dasDuas, true);
  g('a_pagina_registada_bate_com_a_que_o_disco_tem', dasDuas ? md5(leTxt(cam)) : 'sem_caminho', ap.pagina ? ap.pagina.md5 : 'sem_caminho_esperado');
  g('a_captura_nomeia_o_alvo_da_pagina', ap.alvo && ap.alvo.nome, alvo);
  g('a_captura_deixa_o_alvo_fechado', ap.face_depois, 'fechado');
  return { vermelhos: r.filter((x) => !x.ok).map((x) => x.nome + ' :: medido=' + JSON.stringify(x.medido) + ' esperado=' + JSON.stringify(x.esperado)), portoes: r };
}
function pvDeAplicacao(ap) {
  // O registo do p338 descreve o buraco aberto; reverter parte do estado que a propria aplicacao registrou,
  // por isso os graus aqui vem da cara `depois` da captura e na mesma forma de objeto que o portao do estado le.
  const g = ap.depois && ap.depois.alvo ? ap.depois.alvo.graus : '';
  return {
    em: ap.em,
    alvo: {
      nome: ap.alvo.nome, assinatura: ap.alvo.assinatura,
      dono: ap.depois && ap.depois.alvo ? ap.depois.alvo.dono : null,
      graus: { anon: temExecuteDe(g, 'anon'), public: temExecuteDe(g, 'public'), authenticated: temExecuteDe(g, 'authenticated') },
    },
    molde_da_casa: ap.pv_ref.molde_da_casa,
    excluidos_com_causa: ap.pv_ref.excluidos_com_causa,
    chamadores: ap.pv_ref.chamadores,
    instantes_do_catalogo: { inicio: ap.depois.censo },
  };
}

// =====================================================================
// corrida viva
async function corre(modo) {
  const reg = { modo, em: new Date().toISOString(), sufixo: SUF, leituras_de_estado: 0, escritas_enviadas: 0 };
  const le = fazLeitor(reg);
  const txtCand = leTxt(CAND);
  const txtRev = leTxt(REV);
  const alvos = alvosDaPagina(txtCand, RE_REVOKED);
  if (alvos.length !== 1) throw new Error('ABORTA: a candidata nao tem um unico REVOKE - lidos ' + alvos.length);
  const alvo = alvos[0].nome;
  // A pagina do modo: reverter envia a restauracao, pelo que o pino e a pegada tem de ser os da pagina enviada.
  const paginaDoModo = modo === 'reverter' ? REV : CAND;
  const txtPagina = modo === 'reverter' ? txtRev : txtCand;
  reg.alvo = { nome: alvo, assinatura: alvos[0].assinatura, graus: alvos[0].graus };
  const mesas = await leMesas(le);
  let vermelhos = [];
  let portoes = [];
  const push = (o) => { vermelhos = vermelhos.concat(o.vermelhos); portoes = portoes.concat(o.portoes); };

  let pv = null, urlAr = null;
  if (modo === 'aplicar' || modo === 'preflight-live') {
    const rel = flag('--prevoo');
    if (!rel) { console.log('ABORTA: o modo ' + modo + ' exige --prevoo <registo do p338>'); process.exit(2); }
    pv = lePrevoo(rel);
    urlAr = pv.bundle.url;
    reg.prevoo = { caminho: rel, em: pv.em, sufixo: pv.sufixo || null, bytes: statSync(/^[A-Za-z]:/.test(rel) ? rel : join(REPO, rel)).size, md5: md5(readFileSync(/^[A-Za-z]:/.test(rel) ? rel : join(REPO, rel), 'utf8')), peca: pv.emissor };
    push(portoesDaPagina(txtCand, txtRev, modo));
    push(portoesDoPrevoo(pv, txtCand, modo));
  } else if (modo === 'reverter') {
    const rel = flag('--prevoo');
    if (!rel) { console.log('ABORTA: o modo reverter exige --prevoo <registo desta peca no modo aplicar>'); process.exit(2); }
    const ap = leJson(rel);
    reg.base_de_reversao = { caminho: rel, em: ap.em, modo: ap.modo, veredito: ap.veredito };
    urlAr = ap.pv_ref && ap.pv_ref.url_ar ? ap.pv_ref.url_ar : null;
    push(portoesDaPagina(txtCand, txtRev, modo));
    push(portoesDaBaseDeReversao(ap, alvo));
    pv = pvDeAplicacao(ap);
    reg.alvo = ap.alvo;
    reg.anon_public_antes = ap.anon_public_antes;
  } else {
    const rel = flag('--conferir-de');
    if (!rel) { console.log('ABORTA: o modo conferir exige --conferir-de <registo do modo aplicar>'); process.exit(2); }
    const ap = leJson(rel);
    if (!['aplicar', 'reverter'].includes(ap.modo)) { console.log('ABORTA: a captura nao e de uma escrita: modo=' + ap.modo); process.exit(2); }
    if (!ap.depois || !ap.face_depois) { console.log('ABORTA: a captura de escrita nao traz a cara depois'); process.exit(2); }
    urlAr = ap.pv_ref && ap.pv_ref.url_ar ? ap.pv_ref.url_ar : null;
    reg.conferida_com = { caminho: rel, em: ap.em, modo: ap.modo, veredito: ap.veredito, sufixo: ap.sufixo, bytes: statSync(/^[A-Za-z]:/.test(rel) ? rel : join(REPO, rel)).size, md5: md5(readFileSync(/^[A-Za-z]:/.test(rel) ? rel : join(REPO, rel), 'utf8')) };
    reg.alvo = ap.alvo;
    push(portoesDaCaptura(ap));
  }

  const face = modo === 'reverter' ? 'fechado' : (modo === 'aplicar' || modo === 'preflight-live' ? 'aberto' : null);
  const caraDoRegisto = modo === 'reverter' ? 'fechado' : 'aberto';
  const est = await leEstado(le, alvo, mesas);
  if (pv) push(portoesDoEstado(est, pv, face, { alvo: alvo, cara_do_registo: caraDoRegisto }));
  reg.estado = est;

  if (modo === 'conferir') {
    const ap = leJson(flag('--conferir-de'));
    const sAgora = await sondaAnonima(urlAr, alvo, le, podeSondarAnonimo(est.alvo ? est.alvo.graus : ''));
    reg.sonda = { url: sAgora.url, base_da_api: sAgora.base_da_api, sondada: sAgora.sondada, classe: sAgora.classe, alvo: sAgora.alvo, nome_fora: sAgora.nome_fora, leitura_aceite: sAgora.leitura_aceite, leitura_recusadas: sAgora.leitura_recusadas, mesas_legiveis: sAgora.mesas_legiveis, agora: sAgora };
    reg.face_http_do_antes = {
      classe_no_registo_de_aplicacao: ap.sonda ? ap.sonda.classe : null,
      url_no_registo_de_aplicacao: ap.sonda && ap.sonda.url ? ap.sonda.url : null,
      vale_como_medicao: !!(ap.sonda && ap.sonda.url && ap.sonda.url.indexOf(CAMINHO_RPC) !== -1),
      causa: 'a casca do aplicativo nao serve a PostgREST: uma sonda que bata nela obtem 404 para qualquer nome, logo a sua classe nao descreve o oraculo',
    };
    // O campo anon_public_antes pertence ao registo de aplicacao: na conferencia vem copiado dele, e o par lido agora tem nome proprio.
    reg.anon_public_antes = ap.anon_public_antes;
    reg.anon_public_lido_na_conferencia = [temExecuteDe(est.alvo ? est.alvo.graus : '', 'anon'), temExecuteDe(est.alvo ? est.alvo.graus : '', 'public')];
    push(portoesDaConferencia(est, ap, sAgora));
  }

  const M = flag('--ok');
  if (modo === 'aplicar' || modo === 'reverter') {
    if (vermelhos.length === 0) {
      const fr = aceitaFrase(modo, M);
      if (!fr.ok) {
        console.log('RECUSA: ' + JSON.stringify(fr) + ' pedida=' + FRASES[modo].length);
        reg.frase = { ok: false, pedida: FRASES[modo].length, dada: M === null ? null : String(M).length };
        reg.vermelhos = ['frase :: ' + fr.causa];
        reg.veredito = 'P343_RECUSA ' + portoes.length + '/1';
        reg.registo = escreveRegisto(modo, reg);
        console.log(reg.veredito + ' · nada foi enviado ao banco · ' + reg.registo.caminho);
        process.exit(2);
      }
      reg.frase = { ok: true, chars: FRASES[modo].length };
      const sAntes = await sondaAnonima(urlAr, alvo, le, podeSondarAnonimo(est.alvo ? est.alvo.graus : ''));
      reg.sonda = { url: sAntes.url, base_da_api: sAntes.base_da_api, sondada: sAntes.sondada, classe: sAntes.classe, alvo: sAntes.alvo, nome_fora: sAntes.nome_fora, leitura_aceite: sAntes.leitura_aceite, leitura_recusadas: sAntes.leitura_recusadas, antes: sAntes };
      const pagina = txtPagina;
      reg.envio = { pagina: paginaDoModo, bytes: Buffer.byteLength(pagina, 'utf8'), md5: md5(pagina) };
      reg.escritas_enviadas++;
      const resp = await sql(pagina);
      reg.resposta = { forma: Array.isArray(resp) ? 'array' : typeof resp, corpo: JSON.stringify(resp).slice(0, 300) };
      const est2 = await leEstado(le, alvo, mesas);
      reg.depois = est2;
      reg.face_depois = modo === 'aplicar' ? 'fechado' : 'aberto';
      const dep = portoesDoEstado(est2, pv, reg.face_depois, { alvo: alvo, cara_do_registo: caraDoRegisto });
      vermelhos = vermelhos.concat(dep.vermelhos.map((v) => 'depois::' + v));
      portoes = portoes.concat(dep.portoes.map((x) => ({ ...x, nome: 'depois::' + x.nome })));
      const mud = portoesDaMudanca(est, est2, modo);
      push(mud);
      reg.sonda_imediata = await sondaAnonima(urlAr, alvo, le, podeSondarAnonimo(est2.alvo ? est2.alvo.graus : ''));
    } else {
      reg.envio = null;
      reg.nada_enviado = 'portoes vermelhos antes da escrita: ' + vermelhos.length;
    }
  }

  if (modo !== 'conferir') reg.anon_public_antes = [temExecuteDe(est.alvo ? est.alvo.graus : '', 'anon'), temExecuteDe(est.alvo ? est.alvo.graus : '', 'public')];
  reg.pagina = { caminho: paginaDoModo, bytes: Buffer.byteLength(txtPagina, 'utf8'), md5: md5(txtPagina) };
  reg.pino = pinoDoGit(paginaDoModo);
  reg.reversao = { caminho: REV, bytes: Buffer.byteLength(txtRev, 'utf8'), md5: md5(txtRev), pino: pinoDoGit(REV) };
  if (pv && modo !== 'reverter') {
    reg.pv_ref = { url_ar: urlAr, molde_da_casa: pv.molde_da_casa, excluidos_com_causa: pv.excluidos_com_causa, chamadores: pv.chamadores };
    reg.linha_do_ledger = 'docs/roadmap-master.md (PEN-22)';
    reg.ok_do_dono = OK_DO_DONO;
  } else if (modo === 'reverter') {
    reg.linha_do_ledger = 'docs/roadmap-master.md (PEN-22)';
    reg.ok_do_dono = OK_DO_DONO;
  }
  reg.portoes = portoes;
  reg.vermelhos = vermelhos;
  reg.veredito = (vermelhos.length ? 'P343_VERMELHO ' : 'P343_VERDE ') + portoes.length + '/' + vermelhos.length;
  reg.o_que_prova = [
    'que a pagina aplicada e a comitada no indice (bytes e md5 contra git show HEAD) e julga um so nome, com os graus anon e PUBLIC',
    'que o resto do esquema nao se mexe: funcoes fora do alvo, graus de mesa, politicas, gatilhos e default_acl por digesto medido nos dois instantes, mais a contagem exacta de linhas de cada mesa lida do catalogo',
    'que o censo da familia PEN-22 mexe de uma unidade e de mais nenhuma, com a baseline do pre-voo batida no instante',
  ];
  if (reg.sonda) reg.o_que_prova.push('que a chamada anonima ao oraculo e recusada em HTTP no instante lido, com a base da API e a chave publishable tiradas dos bytes servidos, e que os dois controlos da mesma corrida (um nome inventado devolve 404/PGRST202, uma mesa legivel pelo anon devolve 200) provam que a superficie sabe responder aos dois graus');
  reg.o_que_NAO_prova = [
    'que o defeito da base esteja fechado: o pg_default_acl de objeto f em public fica como esta, pelo que a proxima funcao nova nasce outra vez com EXECUTE a anon',
    'que os dois nomes excluidos estejam bem: ficam registados com a causa medida no pre-voo e sem pacote desta corrida',
    'que o PostgREST ja re-leu o schema no instante da escrita: o NOTIFY esta na pagina e a sonda imediata e um dado, nao um portao - a recusa anonima e portao na conferencia',
    'nada do ar publicado: esta peca nao publica, nao mintar e nao rota senha',
  ];
  if (reg.face_http_do_antes) reg.o_que_NAO_prova.push(
    'que o instante antes tenha medicao HTTP: vale_como_medicao=' + String(reg.face_http_do_antes.vale_como_medicao) +
    ' para a url ' + String(reg.face_http_do_antes.url_no_registo_de_aplicacao) +
    '. Quando falso, a unica face antes medida e a do catalogo, e a diferenca de classe entre os dois instantes so se prova no HTTP do instante presente.');
  reg.registo = escreveRegisto(modo, reg);
  console.log(reg.veredito + ' · leituras=' + reg.leituras_de_estado + ' escritas_enviadas=' + reg.escritas_enviadas + ' · ' + reg.registo.caminho);
  for (const x of portoes) console.log('  ' + (x.ok ? 'COBERTO ' : 'VERMELHO ') + x.nome + '  ' + JSON.stringify(x.medido).slice(0, 160) + (x.ok ? '' : ' esperado=' + JSON.stringify(x.esperado).slice(0, 160)));
  for (const v of vermelhos) console.log('  vermelho: ' + v.slice(0, 220));
  if (vermelhos.length) process.exitCode = 1;
}

// =====================================================================
// G) selfteste: cada clausula precisa de um fixture que a ponha verde e outro que a ponha vermelha.
//    Nada aqui fala com o banco nem com o ar: so o indice (git show HEAD) e lido, porque o pino e isso.
function selfteste() {
  let n = 0;
  const falhas = [];
  const caso = (rotulo, medido, esperado) => {
    n++;
    const ok = JSON.stringify(esperado) === JSON.stringify(medido);
    if (!ok) falhas.push(rotulo + ' :: medido=' + JSON.stringify(medido) + ' esperado=' + JSON.stringify(esperado));
    console.log((ok ? 'VERDE   ' : 'VERMELHO ') + rotulo);
  };
  const tem = (o, nome) => o.vermelhos.some((v) => v.indexOf(nome + ' ::') === 0);
  const verde = (o, nome) => { const p = o.portoes.find((x) => x.nome === nome); return !!p && p.ok === true; };
  const naoTem = (o, nome) => !o.portoes.some((p) => p.nome === nome);
  const txtCand = leTxt(CAND);
  const txtRev = leTxt(REV);

  // 1) portoes da pagina
  const pgVerde = portoesDaPagina(txtCand, txtRev, 'aplicar');
  caso('pagina_aplicar_sem_nada_dito_da_o_jogo_verde', [pgVerde.vermelhos.length, pgVerde.portoes.length], [0, 13]);
  caso('pagina_conferir_nao_julga_a_pagina', portoesDaPagina(txtCand, txtRev, 'conferir').portoes.length, 0);
  caso('o_ensaio_vivo_tambem_julga_a_pagina', portoesDaPagina(txtCand, txtRev, 'preflight-live').portoes.length, 13);
  const pgRev = portoesDaPagina(txtCand, txtRev, 'reverter');
  caso('pagina_reverter_troca_a_clausula_do_unico', [verde(pgRev, 'a_pagina_de_envio_devolve_um_grant_e_zero_revoke'), naoTem(pgRev, 'a_pagina_de_envio_retira_um_revoke_e_zero_grant'), naoTem(pgRev, 'a_reversao_devolve_um_grant_e_zero_revoke')], [true, true, true]);
  caso('pagina_reverter_sem_nada_dito_da_o_jogo_verde', [pgRev.vermelhos.length, pgRev.portoes.length], [0, 13]);
  const corta = (txt, re) => txt.replace(re, '');
  caso('pagina_sem_notify_fica_vermelha', tem(portoesDaPagina(corta(txtCand, /NOTIFY pgrst,[^\n]*/), txtRev, 'aplicar'), 'a_pagina_avisa_o_postgrest_da_recarga'), true);
  caso('notify_so_na_candidata_nao_absolve_a_reversao', tem(portoesDaPagina(txtCand, corta(txtRev, /NOTIFY pgrst,[^\n]*/), 'reverter'), 'a_pagina_avisa_o_postgrest_da_recarga'), true);
  caso('pagina_com_escrita_de_dados_fica_vermelha', tem(portoesDaPagina(txtCand + '\nDELETE FROM public.gate_checkins;\n', txtRev, 'aplicar'), 'nenhuma_frase_de_escrita_de_dados_na_pagina'), true);
  caso('so_anon_na_candidata_fica_vermelho', tem(portoesDaPagina(corta(txtCand, /PUBLIC, /), txtRev, 'aplicar'), 'os_graus_da_pagina_sao_anon_e_public'), true);
  caso('so_anon_na_reversao_fica_vermelho', tem(portoesDaPagina(txtCand, corta(txtRev, /PUBLIC, /), 'reverter'), 'os_graus_da_pagina_sao_anon_e_public'), true);
  caso('pagina_com_dois_revoke_fica_vermelha', tem(portoesDaPagina(txtCand + '\n' + (txtCand.match(RE_REVOKED) || [''])[0] + '\n', txtRev, 'aplicar'), 'o_alvo_de_envio_e_um_so_nome'), true);
  caso('pagina_sem_commit_fica_vermelha', tem(portoesDaPagina(corta(txtCand, /^COMMIT;/m), txtRev, 'aplicar'), 'a_pagina_e_transacao_unica'), true);
  caso('pagina_alem_do_que_o_indice_guarda_fica_vermelha', tem(portoesDaPagina(txtCand + '\n-- nota\n', txtRev, 'aplicar'), 'a_pagina_bate_com_a_comitada'), true);
  caso('reversao_com_revoke_fica_vermelha', tem(portoesDaPagina(txtCand, txtRev + '\n' + 'REVOKE EXECUTE ON FUNCTION public.can_register_gate_entry() FROM anon, PUBLIC;\n', 'aplicar'), 'a_reversao_devolve_um_grant_e_zero_revoke'), true);
  caso('reversao_para_outro_nome_fica_vermelha', tem(portoesDaPagina(txtCand, txtRev.replace(/^GRANT EXECUTE ON FUNCTION public\.[a-z_]+/m, 'GRANT EXECUTE ON FUNCTION public.outro_oraculo'), 'aplicar'), 'o_alvo_da_pagina_e_o_mesmo_da_reversao'), true);
  caso('candidata_sem_revoke_fica_vermelha', tem(portoesDaPagina(corta(txtCand, /^REVOKE[^\n]*\n/m), txtRev, 'aplicar'), 'o_alvo_da_pagina_e_o_mesmo_da_reversao'), true);
  caso('a_pagina_em_disco_bate_com_o_indice_agora', [Buffer.byteLength(txtCand, 'utf8'), md5(txtCand)], [pinoDoGit(CAND).comitado_bytes, pinoDoGit(CAND).comitado_md5]);

  // 2) portoes do pre-voo: o emissor do fixture e lido do fonte em disco, porque inventa-lo nao provaria nada
  const srcPrev = leTxt(PREV);
  const alvoPag = alvosDaPagina(txtCand, RE_REVOKED)[0];
  const pvBom = () => ({
    conclusao: 'P338_PREFLIGHT_VERDE', portoes_falhos: [], chamadas_de_escrita: 0, natureza: 'somente_leitura',
    em: new Date(Date.now() + 60000).toISOString(),
    alvo: { nome: alvoPag.nome, assinatura: alvoPag.assinatura, dono: 'postgres', graus: { anon: true, public: true, authenticated: true } },
    molde_da_casa: { nomes: ['is_gatekeeper'] },
    chamadores: [{ nome: 'chamador_um' }, { nome: 'chamador_dois' }],
    excluidos_com_causa: { excluido_um: 'nao passa pela portaria', excluido_dois: 'sem chamada anonima' },
    instantes_do_catalogo: { inicio: { funcoes: 300, com_anon: 12 } },
    censo: { com_execute_anon: 12 },
    emissor: { caminho: PREV, bytes: Buffer.byteLength(srcPrev, 'utf8'), md5: md5(srcPrev) },
    bundle: { url: 'https://exemplo.pages.dev' },
  });
  caso('pre_voo_bom_da_o_jogo_verde', portoesDoPrevoo(pvBom(), txtCand, 'aplicar').vermelhos.length, 0);
  caso('pre_voo_vermelho_fica_vermelho', tem(portoesDoPrevoo({ ...pvBom(), conclusao: 'P338_PREFLIGHT_VERMELHO', portoes_falhos: ['x'] }, txtCand, 'aplicar'), 'o_pre_voo_esta_verde'), true);
  caso('pre_voo_que_escreveu_fica_vermelho', tem(portoesDoPrevoo({ ...pvBom(), natureza: 'com_escrita' }, txtCand, 'aplicar'), 'o_pre_voo_e_de_somente_leitura'), true);
  caso('pre_voo_de_outro_emissor_fica_vermelho', tem(portoesDoPrevoo({ ...pvBom(), emissor: { caminho: PREV, bytes: 1, md5: '0'.repeat(32) } }, txtCand, 'aplicar'), 'a_peca_do_pre_voo_em_disco_e_a_que_escreveu_o_registo'), true);
  caso('pre_voo_arquivado_fica_vermelho', tem(portoesDoPrevoo({ ...pvBom(), em: '2020-01-01T00:00:00.000Z' }, txtCand, 'aplicar'), 'o_pre_voo_e_posterior_as_pecas_que_julga'), true);
  caso('pre_voo_de_outro_nome_fica_vermelho', tem(portoesDoPrevoo({ ...pvBom(), alvo: { ...pvBom().alvo, nome: 'outro_oraculo' } }, txtCand, 'aplicar'), 'a_pagina_julga_o_mesmo_nome_e_assinatura_do_pre_voo'), true);
  caso('pre_voo_nao_julga_a_conferencia', portoesDoPrevoo(pvBom(), txtCand, 'conferir').portoes.length, 0);
  // O fixture vive no repo e morre com a corrida: um caminho absoluto da minha sessao tornaria a peca
  // reproduzivel so nesta maquina, que e exatamente o defeito que o portao de proveniencia procura.
  const FIX = join(REPO, 'evidence', 'p343-pen22-fixture-prevoo-' + SUF + '.json');
  if (existsSync(FIX)) throw new Error('ABORTA: o nome do fixture ja existe em disco: ' + FIX);
  const aborta = (mut) => {
    const j = pvBom();
    mut(j);
    writeFileSync(FIX, JSON.stringify(j));
    try { lePrevoo(FIX); return 'leu_sem_abortar'; } catch (e) { const m = /nao traz a chave (\S+)/.exec(e.message); return m ? 'aborta:' + m[1] : 'outro: ' + e.message.slice(0, 50); }
  };
  caso('registo_sem_o_emissor_aborta', aborta((j) => { delete j.emissor.bytes; }), 'aborta:emissor.bytes');
  caso('registo_sem_o_alvo_aborta', aborta((j) => { delete j.alvo.assinatura; }), 'aborta:alvo.assinatura');
  caso('registo_com_todas_as_chaves_ate_ao_fim', aborta((j) => { j.emissor.bytes = 9; }), 'leu_sem_abortar');
  caso('a_assinatura_nula_aborta', aborta((j) => { j.alvo.assinatura = null; }), 'aborta:alvo.assinatura');
  caso('a_assinatura_vazia_nao_aborta', aborta((j) => { j.alvo.assinatura = ''; }), 'leu_sem_abortar');
  if (existsSync(FIX)) unlinkSync(FIX);
  caso('o_fixture_da_guarda_nao_fica_em_disco', existsSync(FIX), false);
  // A guarda e batida contra o registo que o proprio p338 comitou: inventar um fixture igual nao prova a forma real.
  const REGISTO_REAL = 'evidence/p338-pen22-oraculo-da-portaria-preflight-sm253c.json';
  caso('o_registo_comitado_do_p338_passa_a_guarda', (() => {
    const p = join(REPO, REGISTO_REAL);
    if (!existsSync(p)) throw new Error('ABORTA: o registo comitado do p338 nao esta em disco: ' + REGISTO_REAL);
    const r = lePrevoo(p);
    return [r.alvo.nome, r.alvo.assinatura, typeof r.alvo.assinatura, r.molde_da_casa.nomes.length, r.excluidos_com_causa ? Object.keys(r.excluidos_com_causa).length : 0, r.chamadores.length];
  })(), ['can_register_gate_entry', '', 'string', 1, 2, 1]);

  // 3) portoes do estado vivo: aberto e fechado sao duas caras da mesma leitura, cada uma com o seu vermelho
  const AB = ' anon-EXECUTE  authenticated-EXECUTE  PUBLIC-EXECUTE ';
  const FT = ' authenticated-EXECUTE ';
  const fun = (nome, graus, definer, dono) => ({ nome, argumentos: '', definer: definer !== false, dono: dono || 'postgres', graus });
  const estBom = (fechado) => {
    const porNome = {
      [alvoPag.nome]: [fun(alvoPag.nome, fechado ? FT : AB)],
      is_gatekeeper: [fun('is_gatekeeper', FT, false)],
      chamador_um: [fun('chamador_um', FT)],
      chamador_dois: [fun('chamador_dois', FT)],
      excluido_um: [fun('excluido_um', AB, false)],
      excluido_dois: [fun('excluido_dois', AB, false)],
    };
    return {
      alvo: porNome[alvoPag.nome][0], sobrecargas_do_alvo: 1, graus_por_nome: porNome, nomes_vivos: Object.keys(porNome),
      outras_funcoes: { digest: 'd1', n: 299 }, graus_de_mesa: { digest: 'd2', n: 70 }, politicas: { digest: 'd3', n: 210 },
      gatilhos: { digest: 'd4', n: 40 }, default_acl: { digest: 'd5', n: 3 },
      censo: { funcoes: 300, com_anon: fechado ? 11 : 12, com_public: fechado ? 11 : 12 },
      mesas_contadas: 70, linhas_por_mesa: { gate_checkins: 12, schools: 3 }, linhas_totais: 15,
    };
  };
  const est = (e, pv, face, cara) => portoesDoEstado(e, pv, face, { alvo: alvoPag.nome, cara_do_registo: cara || face });
  caso('buraco_vivo_na_cara_aberta_da_verde', est(estBom(false), pvBom(), 'aberto').vermelhos.length, 0);
  caso('alvo_fechado_na_cara_fechada_da_verde', est(estBom(true), { ...pvBom(), alvo: { ...pvBom().alvo, graus: { anon: false, public: false, authenticated: true } }, instantes_do_catalogo: { inicio: { funcoes: 300, com_anon: 11 } } }, 'fechado').vermelhos.length, 0);
  caso('alvo_ja_fechado_na_cara_aberta_fica_vermelho', tem(est(estBom(true), pvBom(), 'aberto'), 'o_buraco_do_alvo_esta_vivo_no_instante'), true);
  caso('alvo_ainda_aberto_na_cara_fechada_fica_vermelho', tem(est(estBom(false), pvBom(), 'fechado'), 'o_alvo_ja_esta_no_molde_da_casa'), true);
  caso('authenticated_sem_grau_fica_vermelho', tem(est({ ...estBom(true), alvo: fun(alvoPag.nome, ' PUBLIC-EXECUTE ') }, pvBom(), 'fechado'), 'o_authenticated_mantem_o_grau_no_alvo'), true);
  // A agulha nao pode ser batida contra o que eu dactilografia: o token esperado e lido do SQL que o produz.
  const tokenDoGravador = (() => {
    const m = /coalesce\(g\.rolname,'([^']*)'\)/.exec(GRAUS);
    if (!m) throw new Error('ABORTA: o gravador de graus nao declara o pseudo-papel do grantee zero');
    return m[1];
  })();
  caso('a_agulha_bate_com_o_token_do_gravador', [tokenDoGravador, tokenDoPapel('public'), temExecuteDe(' ' + tokenDoGravador + '-EXECUTE ', 'public'), temExecuteDe(' public-EXECUTE ', 'public')], ['PUBLIC', 'PUBLIC', true, false]);
  caso('a_regua_discerne_o_molde_da_casa_na_cara_aberta', tem(est(estBom(false), pvBom(), 'aberto'), 'a_regua_de_grau_discerne_o_molde_da_casa'), false);
  caso('molde_da_casa_aberto_fica_vermelho', tem(est({ ...estBom(false), graus_por_nome: { ...estBom(false).graus_por_nome, is_gatekeeper: fun('is_gatekeeper', AB, false) } }, pvBom(), 'aberto'), 'a_regua_de_grau_discerne_o_molde_da_casa'), true);
  caso('chamador_aberto_fica_vermelho', tem(est({ ...estBom(false), graus_por_nome: { ...estBom(false).graus_por_nome, chamador_um: fun('chamador_um', AB) } }, pvBom(), 'aberto'), 'os_chamadores_do_alvo_estao_fechados_ao_anon'), true);
  caso('chamador_nao_definer_fica_vermelho', tem(est({ ...estBom(false), graus_por_nome: { ...estBom(false).graus_por_nome, chamador_um: fun('chamador_um', FT, false) } }, pvBom(), 'aberto'), 'os_chamadores_sao_definer_do_mesmo_dono_do_alvo'), true);
  caso('chamador_de_outro_dono_fica_vermelho', tem(est({ ...estBom(false), graus_por_nome: { ...estBom(false).graus_por_nome, chamador_um: fun('chamador_um', FT, true, 'postgres2') } }, pvBom(), 'aberto'), 'os_chamadores_sao_definer_do_mesmo_dono_do_alvo'), true);
  caso('chamador_sem_grau_legitimo_fica_vermelho', tem(est({ ...estBom(false), graus_por_nome: { ...estBom(false).graus_por_nome, chamador_um: fun('chamador_um', ' anon-EXECUTE ') } }, pvBom(), 'aberto'), 'o_papel_legitimo_alcanca_os_chamadores'), true);
  caso('excluido_fechado_fica_vermelho', tem(est({ ...estBom(false), graus_por_nome: { ...estBom(false).graus_por_nome, excluido_um: fun('excluido_um', FT, false) } }, pvBom(), 'aberto'), 'cada_nome_excluido_do_pre_voo_continua_aberto'), true);
  caso('excluido_fora_do_catalogo_fica_vermelho', tem(est({ ...estBom(false), graus_por_nome: { ...estBom(false).graus_por_nome, excluido_dois: undefined } }, pvBom(), 'aberto'), 'cada_nome_excluido_do_pre_voo_continua_aberto'), true);
  caso('baseline_do_censo_trocada_fica_vermelha', tem(est(estBom(false), { ...pvBom(), instantes_do_catalogo: { inicio: { funcoes: 300, com_anon: 9 } } }, 'aberto'), 'a_baseline_do_censo_bate_com_o_instante'), true);
  caso('a_baseline_nao_julga_a_cara_que_o_registo_nao_descreve', naoTem(est(estBom(true), pvBom(), 'fechado', 'aberto'), 'a_baseline_do_censo_bate_com_o_instante'), true);
  caso('o_registo_aberto_nao_julga_a_cara_fechada', naoTem(est(estBom(true), pvBom(), 'fechado', 'aberto'), 'os_graus_da_captura_batem_com_o_instante'), true);
  caso('o_registo_aberto_da_o_positivo_na_cara_aberta', tem(est(estBom(false), pvBom(), 'aberto'), 'o_grau_vivo_do_alvo_bate_com_o_registo'), false);
  caso('o_grau_vivo_divergente_da_sua_cara_fica_vermelho', tem(est({ ...estBom(false), alvo: fun(alvoPag.nome, ' anon-EXECUTE  authenticated-EXECUTE ') }, pvBom(), 'aberto'), 'o_grau_vivo_do_alvo_bate_com_o_registo'), true);
  caso('os_graus_da_captura_divergentes_ficam_vermelhos', tem(est(estBom(false), { ...pvBom(), alvo: { ...pvBom().alvo, graus: { anon: false, public: false, authenticated: true } }, instantes_do_catalogo: { inicio: { funcoes: 300, com_anon: 12 } } }, 'fechado'), 'os_graus_da_captura_batem_com_o_instante'), true);
  caso('os_graus_da_captura_na_sua_cara_da_o_positivo', tem(est(estBom(true), { ...pvBom(), alvo: { ...pvBom().alvo, graus: { anon: false, public: false, authenticated: true } }, instantes_do_catalogo: { inicio: { funcoes: 300, com_anon: 11 } } }, 'fechado'), 'os_graus_da_captura_batem_com_o_instante'), false);
  const semCara = (() => {
    try { portoesDoEstado(estBom(false), pvBom(), 'aberto', { alvo: alvoPag.nome }); return 'nao_abortou'; }
    catch (err) { return /^ABORTA: portoesDoEstado nao recebeu a cara/.test(err.message) ? 'aborta' : 'outro:' + err.message.slice(0, 40); }
  })();
  caso('a_falta_da_cara_do_registo_aborta', semCara, 'aborta');
  caso('eixo_julgado_vazio_fica_vermelho', tem(est(estBom(false), { ...pvBom(), excluidos_com_causa: {} }, 'aberto'), 'nenhum_eixo_julgado_esta_vazio'), true);
  caso('digesto_sem_objectos_fica_vermelho', tem(est({ ...estBom(false), default_acl: { digest: 'VAZIO', n: 0 } }, pvBom(), 'aberto'), 'os_quatro_digestos_tem_objectos_para_julgar'), true);
  caso('mesas_contadas_zero_fica_vermelho', tem(est({ ...estBom(false), mesas_contadas: 0 }, pvBom(), 'aberto'), 'a_lista_de_mesas_contadas_nao_e_vazia'), true);
  caso('duas_sobrecargas_ficam_vermelhas', tem(est({ ...estBom(false), sobrecargas_do_alvo: 2 }, pvBom(), 'aberto'), 'o_nome_da_pagina_existe_no_catalogo'), true);
  caso('nome_fora_do_catalogo_aborta_o_resto', est({ ...estBom(false), alvo: null }, pvBom(), 'aberto').portoes.length, 1);

  // 4) portoes da mudanca: dois instantes da mesma corrida, nas duas direcoes
  const antesA = estBom(false), depoisA = estBom(true);
  caso('mudanca_de_uma_unidade_da_verde', portoesDaMudanca(antesA, depoisA, 'aplicar').vermelhos.length, 0);
  caso('mudanca_ao_contrario_da_reversao_da_verde', portoesDaMudanca(depoisA, antesA, 'reverter').vermelhos.length, 0);
  caso('politica_que_mudou_fica_vermelha', tem(portoesDaMudanca(antesA, { ...depoisA, politicas: { digest: 'OUTRO', n: 210 } }, 'aplicar'), 'nenhuma_politica_mudou'), true);
  caso('gatilho_que_mudou_fica_vermelho', tem(portoesDaMudanca(antesA, { ...depoisA, gatilhos: { digest: 'OUTRO', n: 40 } }, 'aplicar'), 'nenhum_gatilho_mudou'), true);
  caso('default_acl_mexido_fica_vermelho', tem(portoesDaMudanca(antesA, { ...depoisA, default_acl: { digest: 'OUTRO', n: 4 } }, 'aplicar'), 'o_default_acl_nao_se_mexe'), true);
  caso('linha_de_mesa_mexida_fica_vermelha', tem(portoesDaMudanca(antesA, { ...depoisA, linhas_por_mesa: { gate_checkins: 13, schools: 3 } }, 'aplicar'), 'nenhuma_linha_se_moveu'), true);
  caso('mesa_que_desapareceu_fica_vermelha', tem(portoesDaMudanca(antesA, { ...depoisA, linhas_por_mesa: { schools: 3 } }, 'aplicar'), 'nenhuma_mesa_desapareceu_do_censo'), true);
  caso('censo_que_mexe_de_dois_fica_vermelho', tem(portoesDaMudanca(antesA, { ...depoisA, censo: { funcoes: 300, com_anon: 10, com_public: 10 } }, 'aplicar'), 'o_censo_da_familia_mexe_so_de_um'), true);
  caso('outra_funcao_mexida_fica_vermelha', tem(portoesDaMudanca(antesA, { ...depoisA, outras_funcoes: { digest: 'OUTRO', n: 299 } }, 'aplicar'), 'nenhuma_outra_funcao_mudou'), true);
  caso('grau_de_mesa_mexido_fica_vermelho', tem(portoesDaMudanca(antesA, { ...depoisA, graus_de_mesa: { digest: 'OUTRO', n: 70 } }, 'aplicar'), 'nenhum_grau_de_mesa_mudou'), true);
  caso('alvo_que_nao_mudou_de_classe_fica_vermelho', tem(portoesDaMudanca(antesA, { ...antesA, censo: depoisA.censo }, 'aplicar'), 'o_alvo_mudou_de_classe'), true);

  // 5) portoes da conferencia e da captura
  // A sonda nova tem quatro eixos: a classe do alvo, o par (o nome existe? um nome inventado nao existe?), o grau da recusa e o aceite da superficie.
  // Na cara aberta o alvo nao e sondado: o oraculo escreve e o anon tem o grau, pelo que a unica classe honesta e a da guarda de escrita.
  const sondaBom = (fechado) => ({
    classe: fechado ? 'recusado' : GUARDA_SEM_SONDA,
    url: 'https://api.exemplo.supabase.co' + CAMINHO_RPC + alvoPag.nome,
    sondada: fechado,
    alvo: fechado ? { status: 401, code: SQLSTATE_SEM_PRIVILEGIO } : null,
    nome_fora: { status: 404, code: PGRST_NOME_FORA_DO_CACHE },
    leitura_aceite: { mesa: 'aee_activities', status: 200 },
  });
  const apBom = (fechado) => ({
    modo: 'aplicar', em: pvBom().em, veredito: 'P343_VERDE 40/0', face_depois: fechado ? 'fechado' : 'aberto',
    alvo: { nome: alvoPag.nome, assinatura: alvoPag.assinatura },
    pagina: { caminho: CAND, bytes: Buffer.byteLength(txtCand, 'utf8'), md5: md5(txtCand) },
    pino: pinoDoGit(CAND),
    depois: estBom(fechado),
    anon_public_antes: fechado ? [true, true] : [false, false],
    pv_ref: { url_ar: 'https://exemplo.pages.dev', molde_da_casa: pvBom().molde_da_casa, excluidos_com_causa: pvBom().excluidos_com_causa, chamadores: pvBom().chamadores },
    sonda: sondaBom(fechado),
  });
  // A base do reverter so e util se os graus dela tiverem a mesma forma que o portao do estado le: tres chaves, nao um par de booleans.
  caso('a_base_de_reverter_tem_os_tres_graus_do_registo', Object.keys(pvDeAplicacao(apBom(true)).alvo.graus).sort(), ['anon', 'authenticated', 'public']);
  caso('a_captura_de_um_fechado_bate_com_o_instante_fechado', tem(est(estBom(true), pvDeAplicacao(apBom(true)), 'fechado'), 'os_graus_da_captura_batem_com_o_instante'), false);
  caso('a_captura_de_um_fechado_divergente_fica_vermelha', tem(est({ ...estBom(true), alvo: fun(alvoPag.nome, AB) }, pvDeAplicacao(apBom(true)), 'fechado'), 'os_graus_da_captura_batem_com_o_instante'), true);
  caso('a_captura_de_um_fechado_nao_julga_a_cara_aberta', naoTem(est(estBom(false), pvDeAplicacao(apBom(true)), 'aberto', 'fechado'), 'o_grau_vivo_do_alvo_bate_com_o_registo'), true);
  caso('a_captura_de_um_fechado_da_o_positivo_na_sua_cara', tem(est(estBom(true), pvDeAplicacao(apBom(true)), 'fechado', 'fechado'), 'os_graus_da_captura_batem_com_o_instante'), false);
  const conf = (e, ap, sonda) => portoesDaConferencia(e, ap, sonda);
  caso('conferencia_de_uma_aplicacao_igual_da_verde', conf(estBom(true), apBom(true), sondaBom(true)).vermelhos.length, 0);
  caso('conferencia_da_reversao_da_verde', conf(estBom(false), { ...apBom(false), modo: 'reverter' }, sondaBom(false)).vermelhos.length, 0);
  caso('grau_divergente_do_registo_fica_vermelho', tem(conf({ ...estBom(true), alvo: fun(alvoPag.nome, AB) }, apBom(true), sondaBom(true)), 'o_grau_vivo_bate_com_o_registo_de_aplicacao'), true);
  caso('classe_nao_mantida_fica_vermelha', tem(conf(estBom(false), apBom(true), sondaBom(true)), 'o_alvo_continua_na_classe_depois_da_aplicacao'), true);
  caso('sonda_ainda_aceite_fica_vermelha', tem(conf(estBom(true), apBom(true), { ...sondaBom(true), classe: 'aceite' }), 'a_sonda_anonima_do_oraculo_e_recusada'), true);
  // A casca do aplicativo devolve 404/PGRST202 para qualquer nome: foi exactamente esta a forma da corrida que se leu como buraco fechado.
  caso('sonda_na_casca_do_aplicativo_fica_vermelha', tem(conf(estBom(true), apBom(true), { ...sondaBom(true), alvo: { status: 404, code: PGRST_NOME_FORA_DO_CACHE } }), 'a_rota_conhece_o_nome_do_oraculo'), true);
  caso('o_controlo_do_nome_fora_do_cache_da_o_positivo', tem(conf(estBom(true), apBom(true), { ...sondaBom(true), nome_fora: { status: 404, code: null } }), 'a_rota_conhece_o_nome_do_oraculo'), true);
  caso('recusa_que_nao_e_de_grau_fica_vermelha', tem(conf(estBom(true), apBom(true), { ...sondaBom(true), alvo: { status: 403, code: 'PGRST301' } }), 'a_recusa_do_oraculo_e_de_grau'), true);
  caso('recusa_de_grau_da_o_positivo_na_cara_fechada', tem(conf(estBom(true), apBom(true), sondaBom(true)), 'a_recusa_do_oraculo_e_de_grau'), false);
  caso('superficie_sem_nenhuma_leitura_aceite_fica_vermelha', tem(conf(estBom(true), apBom(true), { ...sondaBom(true), leitura_aceite: null }), 'a_superficie_do_anon_e_capaz_de_aceite'), true);
  caso('par_de_graus_que_nao_mudou_entre_os_instantes_fica_vermelho', tem(conf(estBom(true), { ...apBom(true), anon_public_antes: [false, false] }, sondaBom(true)), 'o_par_de_graus_mudou_entre_os_dois_instantes'), true);
  caso('o_par_de_graus_mudados_da_o_positivo', tem(conf(estBom(true), apBom(true), sondaBom(true)), 'o_par_de_graus_mudou_entre_os_dois_instantes'), false);
  caso('politica_mexida_desde_a_aplicacao_fica_vermelha', tem(conf({ ...estBom(true), politicas: { digest: 'OUTRO', n: 210 } }, apBom(true), sondaBom(true)), 'nenhuma_politica_se_mudou_desde_a_aplicacao'), true);
  caso('censo_fora_do_degrau_fica_vermelho', tem(conf({ ...estBom(true), censo: { funcoes: 300, com_anon: 12, com_public: 11 } }, apBom(true), sondaBom(true)), 'o_censo_continua_no_degrau_esperado'), true);
  // A guarda de escrita e a face que impede esta peca de escrever na base ao conferir uma reversao: o alvo so se sonda sem grau.
  caso('a_guarda_de_escrita_e_lida_do_catalogo', [podeSondarAnonimo(AB), podeSondarAnonimo(' authenticated-EXECUTE '), podeSondarAnonimo(' anon-EXECUTE '), podeSondarAnonimo(' PUBLIC-EXECUTE '), podeSondarAnonimo('')], [false, true, false, false, true]);
  caso('sonda_feita_na_cara_aberta_fica_vermelha_na_classe', tem(conf(estBom(false), { ...apBom(false), modo: 'reverter' }, { ...sondaBom(false), sondada: true, classe: 'aceite', alvo: { status: 200, code: null } }), 'a_sonda_anonima_do_oraculo_e_recusada'), true);
  caso('sonda_feita_na_cara_aberta_fica_vermelha_no_grau', tem(conf(estBom(false), { ...apBom(false), modo: 'reverter' }, { ...sondaBom(false), sondada: true, classe: 'aceite', alvo: { status: 200, code: null } }), 'a_recusa_do_oraculo_e_de_grau'), true);
  caso('a_cara_aberta_da_o_positivo_na_guarda', tem(conf(estBom(false), { ...apBom(false), modo: 'reverter' }, sondaBom(false)), 'a_recusa_do_oraculo_e_de_grau'), false);
  caso('a_cara_aberta_nao_perde_o_controlo_do_nome_fora', tem(conf(estBom(false), { ...apBom(false), modo: 'reverter' }, { ...sondaBom(false), nome_fora: { status: 404, code: null } }), 'a_rota_conhece_o_nome_do_oraculo'), true);
  caso('captura_da_pagina_comitada_da_verde', portoesDaCaptura(apBom(true)).vermelhos.length, 0);
  caso('captura_de_pagina_fora_do_jogo_fica_vermelha', tem(portoesDaCaptura({ ...apBom(true), pagina: { caminho: 'scripts/nao-existe.sql', bytes: 1, md5: '0' } }), 'a_captura_nomeia_uma_das_duas_paginas'), true);
  caso('captura_de_pagina_editada_fica_vermelha', tem(portoesDaCaptura({ ...apBom(true), pagina: { caminho: CAND, bytes: 999, md5: '0'.repeat(32) } }), 'a_pagina_em_disco_bate_com_a_registada'), true);
  caso('captura_de_pino_trocado_fica_vermelha', tem(portoesDaCaptura({ ...apBom(true), pino: { comitado_bytes: 1, comitado_md5: '0'.repeat(32) } }), 'a_pagina_registada_bate_com_a_comitada'), true);
  caso('base_de_reversao_de_um_registo_verde_da_verde', portoesDaBaseDeReversao(apBom(true), alvoPag.nome).vermelhos, []);
  caso('base_de_reversao_vermelha_fica_vermelha', tem(portoesDaBaseDeReversao({ ...apBom(true), veredito: 'P343_VERMELHO 40/2' }, alvoPag.nome), 'a_captura_esta_verde'), true);
  caso('base_de_reversao_de_uma_leitura_fica_vermelha', tem(portoesDaBaseDeReversao({ ...apBom(true), modo: 'preflight-live' }, alvoPag.nome), 'a_captura_e_de_aplicacao'), true);

  // 6) frases, classes da sonda e a guarda do nome
  caso('a_frase_exata_de_aplicar_e_aceite', aceitaFrase('aplicar', FRASES.aplicar).ok, true);
  caso('a_frase_da_reversao_nao_abre_a_aplicacao', aceitaFrase('aplicar', FRASES.reverter).ok, false);
  caso('nenhuma_frase_nao_abre_nada', aceitaFrase('aplicar', null).causa, 'nenhuma frase recebida');
  caso('frase_com_uma_letra_a_mais_nao_abre', aceitaFrase('aplicar', FRASES.aplicar + ' x').ok, false);
  caso('modo_sem_frase_declara_a_causa', aceitaFrase('conferir', 'x').causa, 'modo sem frase declarada: conferir');
  caso('as_duas_frases_sao_diferentes', FRASES.aplicar === FRASES.reverter, false);
  caso('a_sonda_classifica_o_aceite', classeDaSonda(200), 'aceite');
  caso('a_sonda_classifica_as_tres_recusas', [401, 403, 404].map(classeDaSonda), ['recusado', 'recusado', 'recusado']);
  caso('a_sonda_nao_chama_de_recusa_o_que_nao_e', classeDaSonda(500), 'inouvido');
  caso('a_sonda_nao_chama_de_aceite_o_que_nao_e', classeDaSonda(301), 'inouvido');
  const GUARDA = join(REPO, 'evidence', 'p343-pen22-selfteste-' + SUF + '.json');
  if (existsSync(GUARDA)) throw new Error('ABORTA: o nome da guarda ja existe em disco: ' + GUARDA);
  writeFileSync(GUARDA, '{}\n');
  let guardou = 'escreveu_por_cima';
  try { escreveRegisto('selfteste', { teste: 1 }); } catch (e) { guardou = /ja existe/.test(e.message) ? 'aborta' : 'outro: ' + e.message.slice(0, 60); }
  caso('a_guarda_nao_deixa_escrever_por_cima', guardou, 'aborta');
  const LIVRE = join(REPO, 'evidence', 'p343-pen22-guarda-livre-' + SUF + '.json');
  try {
    const r = escreveRegisto('guarda-livre', { teste: 1 });
    const lido = existsSync(LIVRE);
    unlinkSync(GUARDA);
    unlinkSync(LIVRE);
    caso('a_guarda_deixa_um_nome_novo', [lido, existsSync(GUARDA), existsSync(LIVRE), r.bytes > 0, r.caminho.endsWith(SUF + '.json')], [true, false, false, true, true]);
  } catch (e) { if (existsSync(GUARDA)) unlinkSync(GUARDA); if (existsSync(LIVRE)) unlinkSync(LIVRE); throw e; }

  console.log('P343_SELFTESTE ' + n + '/' + falhas.length + (falhas.length ? ' :: ' + falhas.join(' || ') : ''));
  if (falhas.length) process.exitCode = 1;
}

if (MODO === 'selfteste') selfteste(); else await corre(MODO);
