#!/usr/bin/env node
// P337 (SOMENTE LEITURA): para cada nome que HOJE tem EXECUTE a `anon` no censo vivo, medir QUAL e o
// motivo do grant. A regua vem do sm10 e do PEN-37: tirar `EXECUTE` de cima de um predicado parte a
// RLS, therefore um pacote de REVOKE so se escreve para um nome provado SUPERFICIE em todas as vias.
// Vias medidas: (a) `pg_policy` de `public` por DUAS reguas que tem de bater (strpos em SQL sobre
// pg_get_expr e includes em JS sobre o texto ja baixado); (b) `pg_get_viewdef` de todas as views;
// (c) corpo das outras funcoes (`pg_proc.prosrc`) - um nome chamado de dentro de um predicado e
// predicado por heranca; (d) `pg_trigger` e o tipo de retorno (funcao de gatilho nao e chamada pelo
// papel que dispara); (e) `.rpc(` do bundle SERVIDO, com a casca conferida contra o diario da v154.
// NAO se faz nenhum GET /rpc desta vez: `bfr_log_municipal_grant_change` tem `insert` no nome e no
// corpo, por que chamar-lhe anonymous pode escrever no banco. A escrita no corpo e medida no catalogo.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { sql } from './c2-lib.mjs';

const REPO = 'C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta';
const ENTRADAS = {
  censo_hoje: 'evidence/fin2-higiene-rm62-06-12-sm253a.json',
  diario_ar: 'evidence/p335-diario-de-publicacao-da-v154-sm238d.json',
};
const OUT = join(REPO, 'evidence/p337-motivo-do-grant-anon-das-tres-nomes-de-hoje-sm253b.json');
if (existsSync(OUT)) throw new Error('ABORTA: ' + OUT + ' existe - correr com outro nome, nao por cima');

function le(rel, chaves) {
  const p = join(REPO, rel);
  if (!existsSync(p)) throw new Error('ABORTA: falta a entrada ' + rel);
  const j = JSON.parse(readFileSync(p, 'utf8'));
  for (const k of chaves) {
    const v = k.split('.').reduce((o, s) => (o == null ? o : o[s]), j);
    if (v == null || v === '') throw new Error('ABORTA: ' + rel + ' nao traz a chave ' + k);
  }
  return j;
}

const censo = le(ENTRADAS.censo_hoje, ['pen22.nomes_com_execute_anon']);
const NOMES = censo.pen22.nomes_com_execute_anon;
if (!Array.isArray(NOMES) || !NOMES.length) throw new Error('ABORTA: o censo nao traz nomes - nada a contar');
if (new Set(NOMES).size !== NOMES.length) throw new Error('ABORTA: nomes repetidos no censo');

const diario = le(ENTRADAS.diario_ar, ['deploy.url', 'conferencia_no_ar.shell_md5', 'conferencia_no_ar.shell_bytes', 'version']);
const ALVO = diario.deploy.url;
const portoes = [];
const gate = (id, medido, esperado) => portoes.push({ id, ok: medido === esperado, medido, esperado });

// (a) policies de `public` - as duas vias do molde sm22, predicates identicos
const policies = await sql(`select pol.polname as politica, cast(pol.polrelid as regclass)::text as tabela,
  pol.polcmd as comando, coalesce(pg_get_expr(pol.polqual, pol.polrelid), '') as usando,
  coalesce(pg_get_expr(pol.polwithcheck, pol.polrelid), '') as controle
  from pg_policy pol join pg_class c on c.oid = pol.polrelid join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' order by 2, 1`);
if (!policies.length) throw new Error('ABORTA: zero policies em `public` - nenhuma recomendacao de REVOKE sai daqui');
const textoPolicy = (p) => p.usando + ' ' + p.controle;

const NOMES_CONTADOS = NOMES.concat(['bfr_rls_session_role', 'bfr_rls_is_developer', 'bfr_rls_director_manages_student',
  'bfr_is_municipal_authority', 'nome_inexistente_para_controlo_negativo_zzz']);
const porSql = await sql('select ' + NOMES_CONTADOS.map((n, i) =>
  `(select count(*)::int from pg_policy pol join pg_class c on c.oid = pol.polrelid join pg_namespace ns on ns.oid = c.relnamespace
     where ns.nspname = 'public' and strpos(coalesce(pg_get_expr(pol.polqual, pol.polrelid), '') || ' ' || coalesce(pg_get_expr(pol.polwithcheck, pol.polrelid), ''), '${n}(') > 0) as n${i}`).join(', ') + ', 1 as um');
const porJs = NOMES_CONTADOS.map((n) => policies.filter((p) => textoPolicy(p).includes(n + '(')).length);
const emPolicies = {};
NOMES_CONTADOS.forEach((n, i) => {
  emPolicies[n] = {
    policies_que_citam_na_via_js: porJs[i],
    policies_que_citam_na_via_sql: porSql[0]['n' + i],
    ocorrencias_no_texto_das_policies: policies.reduce((s, p) => s + ((textoPolicy(p).match(new RegExp(n + '\\(', 'g')) || []).length), 0),
    tabelas_onde_cita: [...new Set(policies.filter((p) => textoPolicy(p).includes(n + '(')).map((p) => p.tabela))],
  };
});
const nomesReais = NOMES_CONTADOS.filter((n) => !n.endsWith('_zzz'));
gate('a_duas_reguas_de_policy_batem_por_nome',
  nomesReais.filter((n) => emPolicies[n].policies_que_citam_na_via_js !== emPolicies[n].policies_que_citam_na_via_sql).length, 0);
const cegos = ['bfr_rls_session_role', 'bfr_rls_is_developer', 'bfr_rls_director_manages_student', 'bfr_is_municipal_authority']
  .filter((n) => emPolicies[n].ocorrencias_no_texto_das_policies === 0);
gate('b_fixture_de_predicado_nao_da_zero', cegos.length, 0);
gate('c_controlo_negativo_da_regua', emPolicies['nome_inexistente_para_controlo_negativo_zzz'].ocorrencias_no_texto_das_policies, 0);

// (b) definicoes de views
const views = await sql(`select c.relname as nome, pg_get_viewdef(c.oid, true) as definicao
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind = 'v' order by 1`);
if (!views.length) throw new Error('ABORTA: zero views em `public` - a via das definicoes nao pode ser contada');
const nasViews = {};
for (const n of NOMES) {
  const q = views.filter((v) => (v.definicao || '').includes(n + '('));
  nasViews[n] = { views_que_citam: q.length, nomes: q.map((v) => v.nome) };
}
gate('d_as_definicoes_de_view_tem_corpo', views.filter((v) => (v.definicao || '').length > 0).length, views.length);

// (c) corpo das outras funcoes + (d) gatilhos + tipo de retorno + prosecdef
const funcs = await sql(`select p.proname as nome, n.nspname as esquema, pg_get_function_arguments(p.oid) as argumentos,
  p.prorettype::regtype::text as retorno, p.prosecdef as security_definer, coalesce(p.prosrc, '') as corpo,
  r.rolname as dono,
  (select count(*)::int from pg_trigger t where t.tgfoid = p.oid) as gatilhos,
  (select string_agg(distinct cast(et.relname as text), ', ') from pg_trigger t join pg_class et on et.oid = t.tgrelid where t.tgfoid = p.oid) as mesas_de_gatilho
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace join pg_roles r on r.oid = p.proowner
  where n.nspname = 'public' and p.proname = any(array[${NOMES.map((n) => "'" + n + "'").join(',')}])`);
if (funcs.length !== NOMES.length) throw new Error('ABORTA: o catalogo devolve ' + funcs.length + ' das ' + NOMES.length + ' funcoes - nao ha identidade de corpus');
const corpoDosOutros = await sql(`select p.proname as nome, coalesce(p.prosrc, '') as corpo from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and coalesce(p.prosrc, '') <> ''`);
if (!corpoDosOutros.length) throw new Error('ABORTA: zero corpos de funcao em `public` - a via da heranca nao pode ser contada');
const chamadoDeDentro = {};
for (const n of NOMES) {
  const q = corpoDosOutros.filter((f) => f.nome !== n && (f.corpo || '').includes(n + '('));
  chamadoDeDentro[n] = { funcoes_que_chamam: q.map((f) => f.nome).slice(0, 12), total_no_esquema: q.length };
}
const corpoFala = {};
for (const f of funcs) {
  const c = (f.corpo || '').toLowerCase();
  corpoFala[f.nome] = {
    insert: (c.match(/\binsert\b/g) || []).length,
    update: (c.match(/\bupdate\b/g) || []).length,
    del: (c.match(/\bdelete\b/g) || []).length,
    current_setting_de_papel: (c.match(/current_setting\s*\(\s*'role/g) || []).length,
    bytes_do_corpo: (f.corpo || '').length,
  };
}

// (e) o bundle servido, com a casca conferida contra o diario ANTES de contar
const resp = await fetch(ALVO + '/', { headers: { 'cache-control': 'no-cache' } });
const buf = Buffer.from(await resp.arrayBuffer());
const shell = buf.toString('utf8');
const md5 = createHash('md5').update(buf).digest('hex');
gate('e_o_ar_e_a_casca_certificada_pelo_diario', buf.length, diario.conferencia_no_ar.shell_bytes);
gate('f_md5_da_casca_bate_com_o_diario', md5, diario.conferencia_no_ar.shell_md5);
if (buf.length !== diario.conferencia_no_ar.shell_bytes || md5 !== diario.conferencia_no_ar.shell_md5) {
  console.log('ATENCAO: a casca no ar nao e a certificada pelo diario ' + diario.version + ' - os conteudos do bundle abaixo pertencem a outro instante');
}
const noBundle = {};
for (const n of NOMES) noBundle[n] = (shell.match(new RegExp("\\.rpc\\(\\s*['\"\`]" + n + "['\"\`]", 'g')) || []).length;
const nomesRpcNoBundle = [...new Set((shell.match(/\.rpc\(\s*['"`]([a-z_][a-z0-9_]*)['"`]/g) || []).map((s) => (s.match(/['"`]([a-z_][a-z0-9_]*)['"`]/) || [])[1]).filter(Boolean))];
gate('g_a_regua_do_bundle_sabe_contar_um_rpc', nomesRpcNoBundle.length > 0, true);

// (f) default acl - o grant vem de um ACL padrao ou de um GRANT explicito?
const dacl = await sql(`select d.defaclacl::text as acl, r.rolname as dono from pg_default_acl d
  join pg_roles r on r.oid = d.defaclrole join pg_namespace n on n.oid = d.defaclnamespace
  where d.defaclobjtype = 'f' and n.nspname = 'public'`);

const porNome = {};
for (const n of NOMES) {
  const f = funcs.find((x) => x.nome === n);
  const emUso = emPolicies[n].ocorrencias_no_texto_das_policies;
  const emViews = nasViews[n].views_que_citam;
  const emCorpos = chamadoDeDentro[n].total_no_esquema;
  const ehGatilho = f.gatilhos > 0 || f.retorno === 'trigger';
  porNome[n] = {
    argumentos: f.argumentos, retorno: f.retorno, security_definer: f.security_definer, dono: f.dono,
    gatilhos: f.gatilhos, mesas_de_gatilho: f.mesas_de_gatilho,
    em_policies: emPolicies[n], em_views: nasViews[n], chamado_de_dentro_de_funcao: chamadoDeDentro[n],
    chamadas_rpc_no_bundle: noBundle[n], linguagem_do_corpo: corpoFala[n],
    classe: emUso > 0 || emViews > 0 || emCorpos > 0 ? 'PREDICADO_OUSADO_POR_HERANCA'
      : ehGatilho ? 'FUNCAO_DE_GATILHO'
        : noBundle[n] > 0 ? 'SUPERFICIE_CHAMADA_PELO_APP'
          : 'SEM_CONSUMIDOR_MEDIDO',
  };
}
const classes = {};
for (const [n, v] of Object.entries(porNome)) classes[n] = v.classe;

const out = {
  peca: 'scripts/p337-motivo-do-grant-anon-das-tres-nomes-de-hoje.mjs',
  em: new Date().toISOString(),
  natureza: 'somente_leitura',
  chamadas_de_escrita: 0,
  entradas: ENTRADAS,
  nomes_do_censo: NOMES,
  censo_de_referencia: { total_funcoes: censo.pen22.total_funcoes, com_execute_anon: censo.pen22.com_execute_anon,
    com_execute_public: censo.pen22.com_execute_public },
  policies_no_publico: policies.length,
  views_no_publico: views.length,
  funcoes_no_corpus: funcs.length,
  por_nome: porNome,
  classes,
  fixtures_de_policy: Object.fromEntries(['bfr_rls_session_role', 'bfr_rls_is_developer', 'bfr_rls_director_manages_student', 'bfr_is_municipal_authority'].map((n) => [n, emPolicies[n].ocorrencias_no_texto_das_policies])),
  controlo_negativo: emPolicies['nome_inexistente_para_controlo_negativo_zzz'],
  bundle: { url: ALVO, http: resp.status, bytes: buf.length, caracteres_da_casca: shell.length, md5,
    md5_certificado: diario.conferencia_no_ar.shell_md5, bytes_certificados: diario.conferencia_no_ar.shell_bytes,
    versao_certificada: diario.version, chamadas_rpc_no_bundle: (shell.match(/\.rpc\(\s*['"`]/g) || []).length,
    nomes_rpc_distintos_no_bundle: nomesRpcNoBundle.length },
  default_acl_funcoes_public: dacl,
  portoes,
  conclusao: portoes.every((p) => p.ok) ? 'P337_MOTIVO_MEDIDO' : 'P337_VERMELHO',
  o_que_NAO_prova: [
    'que o REVOKE seja seguro: a classe SEM_CONSUMIDOR_MEDIDO so exclui as vias medidas (policy, view, corpo no esquema, .rpc do bundle); o POST/GET anon por REST e o uso por outros esquemas nao foram chamados desta vez.',
    'que um nome seja superficie: nao se fez nenhum GET /rpc, porque o corpo medido de bfr_log_municipal_grant_change contem insert e chamar-lhe poderia escrever no banco.',
    'que os grants sejam de default acl: pg_default_acl e devolvido como lista, sem decisao.',
  ],
};
writeFileSync(OUT, JSON.stringify(out, null, 1));
console.log(out.conclusao + ' ' + portoes.length + '/' + portoes.filter((p) => !p.ok).length);
for (const n of NOMES) {
  console.log('NOME=' + n + ' classe=' + porNome[n].classe + ' policies=' + porNome[n].em_policies.ocorrencias_no_texto_das_policies
    + ' views=' + porNome[n].em_views.views_que_citam + ' de_funcao=' + porNome[n].chamado_de_dentro_de_funcao.total_no_esquema
    + ' rpc_bundle=' + porNome[n].chamadas_rpc_no_bundle + ' gatilhos=' + porNome[n].gatilhos
    + ' retorno=' + porNome[n].retorno + ' secdef=' + porNome[n].security_definer
    + ' insert=' + porNome[n].linguagem_do_corpo.insert + ' update=' + porNome[n].linguagem_do_corpo.update
    + ' delete=' + porNome[n].linguagem_do_corpo.del);
}
console.log('portoes_falhos=' + JSON.stringify(portoes.filter((p) => !p.ok).map((p) => p.id)));
console.log('fixtures=' + JSON.stringify(out.fixtures_de_policy) + ' negativo=' + out.controlo_negativo.ocorrencias_no_texto_das_policies);
console.log('bundle=' + out.bundle.bytes + ' ' + out.bundle.md5 + ' igual_ao_diario=' + (out.bundle.md5 === out.bundle.md5_certificado) + ' rpc_no_bundle=' + out.bundle.chamadas_rpc_no_bundle);
console.log('REGISTO=' + OUT + ' bytes=' + Buffer.byteLength(JSON.stringify(out, null, 1), 'utf8'));
console.log('P337_FIM');
