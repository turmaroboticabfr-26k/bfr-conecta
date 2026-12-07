#!/usr/bin/env node
// P338 (SOMENTE LEITURA): pre-voo da candidata `scripts/p338-pen22-oraculo-da-portaria-fechar-anon-ddl-candidata.sql`,
// que fecha o `EXECUTE` de `anon` ao oraculo de papel da Portaria (PEN-22). A regua vem do sm10 e do PEN-37: um
// REVOKE so se escreve para um nome provado SUPERFICIE por todas as vias medidas, porque um nome citado dentro de
// um predicado de policy passa a ser avaliado pelo papel que consulta - tirar-lhe o grau parte a RLS.
// Vias medidas aqui, todas em catalogo ou no feixe ja certificado: (a) `pg_policy` de `public` por DUAS reguas que
// tem de bater; (b) `pg_get_viewdef`; (c) corpo das outras funcoes do esquema (heranca); (d) os graus vivos dos
// chamadores e o molde da casa; (e) as chamadas `.rpc(` do feixe servido, com a casca conferida contra o diario da
// v154 ANTES de contar. Nenhum GET /rpc desta vez: a superficie anon-alvo e um oraculo, e o caminho legtimo passa
// por duas funcoes SECURITY DEFINER - a prova de que o feixe as chama vem dos bytes, nao de uma chamada.
// A pagina aborta se qualquer statement seu nao comecar por `select`: zero escrita e medido na propria corrida.
// Uso: P338_SUF=smNNNa node scripts/p338-pen22-oraculo-da-portaria-preflight.mjs — o nome do registo vem do
// ambiente e nunca do instante, porque um pre-voo e regua do momento da aplicacao e a corrida de 06/12 (sm253c)
// tem de continuar legivel como foi tirada.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { sql } from './c2-lib.mjs';

const REPO = 'C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta';
const PECAS = {
  candidata: 'scripts/p338-pen22-oraculo-da-portaria-fechar-anon-ddl-candidata.sql',
  restauracao: 'scripts/p338-pen22-oraculo-da-portaria-fechar-anon-ddl-restauracao.sql',
};
const ENTRADAS = {
  censo_hoje: 'evidence/fin2-higiene-rm62-06-12-sm253a.json',
  motivo_por_nome: 'evidence/p337-motivo-do-grant-anon-das-tres-nomes-de-hoje-sm253b.json',
  diario_ar: 'evidence/p335-diario-de-publicacao-da-v154-sm238d.json',
};
const SUF = process.env.P338_SUF;
if (!SUF) throw new Error('ABORTA: falta P338_SUF - o nome do registo nunca se deduz do instante (a corrida de 06/12 ficou em sm253c)');
if (!/^sm\d+[a-z]$/.test(SUF)) throw new Error('ABORTA: P338_SUF tem de ser smNNN com letra, nao ' + SUF);
const OUT = join(REPO, 'evidence/p338-pen22-oraculo-da-portaria-preflight-' + SUF + '.json');
if (existsSync(OUT)) throw new Error('ABORTA: ' + OUT + ' existe - correr com outro nome, nao por cima');
const MOLDE = ['is_gatekeeper'];

function leRelatorio(rel, chaves) {
  const p = join(REPO, rel);
  if (!existsSync(p)) throw new Error('ABORTA: falta a entrada ' + rel);
  const j = JSON.parse(readFileSync(p, 'utf8'));
  for (const k of chaves) {
    const v = k.split('.').reduce((o, s) => (o == null ? o : o[s]), j);
    if (v == null || v === '') throw new Error('ABORTA: ' + rel + ' nao traz a chave ' + k);
  }
  return j;
}
const pegada = (txt) => createHash('md5').update(txt).digest('hex');
const bytes = (txt) => Buffer.byteLength(txt, 'utf8');
const emissorTxt = readFileSync(join(REPO, 'scripts/p338-pen22-oraculo-da-portaria-preflight.mjs'), 'utf8');

const censo = leRelatorio(ENTRADAS.censo_hoje, ['pen22.nomes_com_execute_anon', 'pen22.total_funcoes', 'pen22.com_execute_anon']);
const motivo = leRelatorio(ENTRADAS.motivo_por_nome, ['nomes_do_censo', 'por_nome', 'default_acl_funcoes_public']);
const diario = leRelatorio(ENTRADAS.diario_ar, ['deploy.url', 'conferencia_no_ar.shell_md5', 'conferencia_no_ar.shell_bytes', 'version']);
const NOMES_CENSO = censo.pen22.nomes_com_execute_anon;
const NOMES_MOTIVO = motivo.nomes_do_censo;
if (JSON.stringify(NOMES_CENSO) !== JSON.stringify(NOMES_MOTIVO)) {
  throw new Error('ABORTA: o censo e o registo de motivo nomeiam conjuntos diferentes - ' + JSON.stringify(NOMES_CENSO) + ' vs ' + JSON.stringify(NOMES_MOTIVO));
}

// A pagina, nao a memoria: extrai o nome e a assinatura do texto da candidata e da reversao.
const candTxt = readFileSync(join(REPO, PECAS.candidata), 'utf8');
const revTxt = readFileSync(join(REPO, PECAS.restauracao), 'utf8');
const REVOKE_RE = /^REVOKE EXECUTE ON FUNCTION public\.([a-z_][a-z0-9_]*)\(([^)]*)\) FROM PUBLIC, anon;/gm;
const GRANT_RE = /^GRANT EXECUTE ON FUNCTION public\.([a-z_][a-z0-9_]*)\(([^)]*)\) TO PUBLIC, anon;/gm;
const revokeRows = [...candTxt.matchAll(REVOKE_RE)];
const grantRows = [...revTxt.matchAll(GRANT_RE)];
if (revokeRows.length !== 1) throw new Error('ABORTA: a candidata tem ' + revokeRows.length + ' frases de REVOKE, nao 1 - a pagina nao e uma ficha de um so nome');
if (grantRows.length !== 1) throw new Error('ABORTA: a reversao tem ' + grantRows.length + ' frases de GRANT, nao 1');
const ALVO = revokeRows[0][1];
const ASSINATURA = revokeRows[0][2];
const EXCLUIDOS = NOMES_CENSO.filter((n) => n !== ALVO);

const portoes = [];
const gate = (id, medido, esperado) => portoes.push({ id, ok: medido === esperado, medido, esperado });

const statements = [];
async function le(q) {
  const t = q.trim().toLowerCase();
  if (!t.startsWith('select') && !t.startsWith('with')) throw new Error('ABORTA: statement nao e leitura: ' + t.slice(0, 40));
  statements.push(t.slice(0, 24));
  return sql(q);
}

const COUNTS = "select count(*)::int as funcoes, (select count(*)::int from pg_proc q join pg_namespace m on m.oid = q.pronamespace where m.nspname = 'public' and has_function_privilege('anon', q.oid, 'execute')) as com_anon from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public'";
const inicio = (await le(COUNTS))[0];
gate('a_o_nome_da_pagina_esta_no_censo_de_hoje', NOMES_CENSO.includes(ALVO) ? 1 : 0, 1);
gate('b_a_reversao_devolve_o_mesmo_nome_e_assinatura', grantRows[0][1] === ALVO && grantRows[0][2] === ASSINATURA ? 1 : 0, 1);
const causaExcluidos = {};
for (const n of EXCLUIDOS) {
  const m = motivo.por_nome[n];
  if (!m) throw new Error('ABORTA: o registo de motivo nao traz ' + n);
  causaExcluidos[n] = {
    classe: m.classe, gatilhos: m.gatilhos, mesas_de_gatilho: m.mesas_de_gatilho, retorno: m.retorno,
    citacoes_em_policies: m.em_policies.ocorrencias_no_texto_das_policies,
    chamadores_no_esquema: m.chamado_de_dentro_de_funcao.funcoes_que_chamam,
    escrita_no_corpo: m.linguagem_do_corpo,
    porque_fica_fora: m.linguagem_do_corpo.insert + m.linguagem_do_corpo.update + m.linguagem_do_corpo.del > 0
      ? 'corpo do nome escreve e a cadeia esta viva no historico de concessoes'
      : 'o nome e chamado por outro nome desta mesma lista, que tambem fica fora',
  };
}
gate('c_cada_nome_fora_do_alvo_tem_causa_medida_no_registo', EXCLUIDOS.filter((n) => {
  const d = causaExcluidos[n];
  const escreve = d.escrita_no_corpo.insert + d.escrita_no_corpo.update + d.escrita_no_corpo.del > 0;
  const chamadorComGatilho = d.chamadores_no_esquema.some((c) => motivo.por_nome[c] && motivo.por_nome[c].gatilhos > 0);
  return escreve || d.gatilhos > 0 || chamadorComGatilho;
}).length, EXCLUIDOS.length);
gate('d_a_pagina_nao_toca_nenhum_nome_excluido', EXCLUIDOS.filter((n) => candTxt.includes('FUNCTION public.' + n)).length, 0);

// (e) o alvo no catalogo: o nome e lido do catalogo, a assinatura e a da pagina, e so uma linha as bate
const alvoQ = await le("select p.oid::text, pg_get_function_identity_arguments(p.oid) as argumentos, p.prorettype::regtype::text as retorno, p.prosecdef as definer, r.rolname as dono, has_function_privilege('anon', p.oid, 'execute') as anon_x, has_function_privilege('authenticated', p.oid, 'execute') as auth_x, has_function_privilege('service_role', p.oid, 'execute') as srv_x, has_function_privilege('public', p.oid, 'execute') as public_x, coalesce(p.prosrc,'') as corpo from pg_proc p join pg_namespace n on n.oid = p.pronamespace join pg_roles r on r.oid = p.proowner where n.nspname = 'public' and p.proname = '" + ALVO + "'");
if (!alvoQ.length) throw new Error('ABORTA: nenhum nome ' + ALVO + ' no esquema public - a pagina julga um nome que nao existe');
gate('e_o_nome_e_a_assinatura_da_pagina_resolvem_num_so_nome', alvoQ.filter((r) => r.argumentos === ASSINATURA).length, 1);
if (alvoQ.length !== 1) throw new Error('ABORTA: o nome da pagina tem ' + alvoQ.length + ' sobrecargas no catalogo - a frase nao nomeia uma funcao');
const alvo = alvoQ[0];
gate('f_o_buraco_do_anon_esta_vivo_no_instante', alvo.anon_x, true);
gate('g_o_buraco_do_public_esta_vivo_no_instante', alvo.public_x, true);
const moldeQ = await le("select p.oid::text, has_function_privilege('anon', p.oid, 'execute') as anon_x, r.rolname as dono from pg_proc p join pg_namespace n on n.oid = p.pronamespace join pg_roles r on r.oid = p.proowner where n.nspname = 'public' and p.proname = any(array[" + MOLDE.map((m) => "'" + m + "'").join(',') + "])");
if (moldeQ.length !== 1) throw new Error('ABORTA: o molde da casa devolve ' + moldeQ.length + ' linhas - a regua de grau nao pode ser calibrada');
const molde = moldeQ[0];
gate('h_a_regua_de_grau_discerne_um_nome_ja_fechado', molde.anon_x, false);
gate('i_o_molde_da_casa_fechado_ao_anon_e_do_dono_postgres', molde.dono, 'postgres');

// (j) os chamadores medidos no catalogo, com os graus e a via definer
const chamadores = await le("select p.proname as nome, pg_get_function_arguments(p.oid) as argumentos, p.prosecdef as definer, r.rolname as dono, has_function_privilege('anon', p.oid, 'execute') as anon_x, has_function_privilege('authenticated', p.oid, 'execute') as auth_x from pg_proc p join pg_namespace n on n.oid = p.pronamespace join pg_roles r on r.oid = p.proowner where n.nspname = 'public' and p.proname <> '" + ALVO + "' and coalesce(p.prosrc,'') like '%" + ALVO + "(%' order by 1");
if (!chamadores.length) throw new Error('ABORTA: nenhum chamador do alvo no esquema - a via definer nao pode ser julgada');
const viaFechada = chamadores.filter((c) => c.anon_x === false).length;
const viaDefiner = chamadores.filter((c) => c.definer === true && c.dono === alvo.dono).length;
const viaAutenticada = chamadores.filter((c) => c.auth_x === true).length;
gate('j_os_chamadores_do_alvo_ja_estao_fechados_ao_anon', viaFechada, chamadores.length);
gate('k_a_via_definer_dos_chamadores_nao_depende_do_grau_retirado', viaDefiner, chamadores.length);
gate('l_o_papel_legitimo_continua_a_alcanca_los', viaAutenticada, chamadores.length);

// (m) a via das policies, pelas duas reguas, sobre o alvo e sobre os outros nomes
const policies = await le("select pol.polname as politica, cast(pol.polrelid as regclass)::text as tabela, pol.polcmd as comando, coalesce(pg_get_expr(pol.polqual, pol.polrelid),'') as usando, coalesce(pg_get_expr(pol.polwithcheck, pol.polrelid),'') as controle from pg_policy pol join pg_class c on c.oid = pol.polrelid join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' order by 2, 1");
if (!policies.length) throw new Error('ABORTA: zero policies em public - nenhuma recomendacao de REVOKE sai daqui');
const texto = (p) => p.usando + ' ' + p.controle;
const lista = [ALVO].concat(EXCLUIDOS);
const porSql = await le('select ' + lista.map((n, i) => "(select count(*)::int from pg_policy pol join pg_class c on c.oid = pol.polrelid join pg_namespace ns on ns.oid = c.relnamespace where ns.nspname = 'public' and strpos(coalesce(pg_get_expr(pol.polqual, pol.polrelid),'') || ' ' || coalesce(pg_get_expr(pol.polwithcheck, pol.polrelid),''), '" + n + "(') > 0) as n" + i).join(', ') + ', 1 as um');
const emPolicies = lista.map((n, i) => ({
  nome: n, via_js: policies.filter((p) => texto(p).includes(n + '(')).length, via_sql: porSql[0]['n' + i],
}));
gate('m_as_duas_reguas_de_policy_batem_em_todos_os_nomes', emPolicies.filter((e) => e.via_js !== e.via_sql).length, 0);
gate('n_nenhuma_policy_cita_o_alvo', (emPolicies.find((e) => e.nome === ALVO) || {}).via_js, 0);
const fixture = await le("select count(*)::int as n from pg_policy pol join pg_class c on c.oid = pol.polrelid join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and strpos(coalesce(pg_get_expr(pol.polqual, pol.polrelid),''), 'is_gatekeeper(') > 0");
gate('o_a_regua_da_policy_da_positivo_num_predicado_de_verdade', fixture[0].n > 0, true);

// (p) as views
const views = await le("select c.relname as nome, pg_get_viewdef(c.oid, true) as definicao from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'v' order by 1");
if (!views.length) throw new Error('ABORTA: zero views em public - a via das definicoes nao pode ser contada');
gate('p_as_definicoes_de_view_tem_corpo', views.filter((v) => (v.definicao || '').length > 0).length, views.length);
gate('q_nenhuma_view_cita_o_alvo', views.filter((v) => (v.definicao || '').includes(ALVO + '(')).length, 0);

// (r) o feixe servido, com a casca conferida contra o diario ANTES de contar
const resp = await fetch(diario.deploy.url + '/', { headers: { 'cache-control': 'no-cache' } });
const buf = Buffer.from(await resp.arrayBuffer());
const shell = buf.toString('utf8');
const md5 = pegada(buf);
gate('r_a_casca_no_ar_e_a_certificada_pelo_diario', buf.length, diario.conferencia_no_ar.shell_bytes);
gate('s_o_md5_da_casca_bate_com_o_diario', md5, diario.conferencia_no_ar.shell_md5);
const contaRpc = (nome) => (shell.match(new RegExp('\\.rpc\\(\\s*["\x27\x60]' + nome + '["\x27\x60]', 'g')) || []).length;
const nomesRpc = [...new Set((shell.match(/\.rpc\(\s*['"`]([a-z_][a-z0-9_]*)['"`]/g) || []).map((s) => (s.match(/['"`]([a-z_][a-z0-9_]*)['"`]/) || [])[1]).filter(Boolean))];
gate('t_a_regua_do_feixe_da_positivo_no_caminho_legitimo', Math.max(0, ...chamadores.map((c) => contaRpc(c.nome))) > 0, true);
gate('u_zero_chamadas_rpc_do_alvo_no_feixe', contaRpc(ALVO), 0);
gate('v_a_lista_de_rpc_do_feixe_nao_e_vazia', nomesRpc.length > 0, true);

// (w) o catalogo nao se moveu durante a corrida, porque a corrida nao escreve; a baseline do censo fica como dado
const fim = (await le(COUNTS))[0];
gate('w_o_total_de_funcoes_nao_mudou_entre_os_dois_instantes', fim.funcoes, inicio.funcoes);
gate('x_os_nomes_com_grau_de_anon_nao_mudaram_entre_os_dois_instantes', fim.com_anon, inicio.com_anon);
gate('y_a_baseline_do_censo_bate_com_o_instante', inicio.com_anon, censo.pen22.com_execute_anon);
gate('z_o_defeito_da_base_fica_registrado_sem_toque', motivo.default_acl_funcoes_public.filter((d) => (d.acl || '').includes('anon=X')).length, 2);
gate('za_zero_statements_de_escrita_nesta_corrida', statements.filter((s) => !s.startsWith('select') && !s.startsWith('with')).length, 0);

const falhos = portoes.filter((p) => !p.ok).map((p) => p.id);
const out = {
  peca: 'scripts/p338-pen22-oraculo-da-portaria-preflight.mjs',
  sufixo: SUF,
  emissor: { caminho: 'scripts/p338-pen22-oraculo-da-portaria-preflight.mjs', bytes: bytes(emissorTxt), md5: pegada(emissorTxt) },
  em: new Date().toISOString(),
  natureza: 'somente_leitura',
  chamadas_de_escrita: statements.filter((s) => !s.startsWith('select') && !s.startsWith('with')).length,
  statements_lidos: statements.length,
  linha_do_ledger: 'docs/roadmap-master.md:579 (PEN-22)',
  pagina: PECAS,
  entradas: ENTRADAS,
  alvo: { nome: ALVO, assinatura: ASSINATURA, oid: alvo.oid, retorno: alvo.retorno, definer: alvo.definer, dono: alvo.dono, argumentos: alvo.argumentos, bytes_do_corpo: bytes(alvo.corpo), corpo: alvo.corpo.replace(/\s+/g, ' ').trim(), graus: { anon: alvo.anon_x, public: alvo.public_x, authenticated: alvo.auth_x, service_role: alvo.srv_x } },
  molde_da_casa: { nomes: MOLDE, anon_x: molde.anon_x, dono: molde.dono },
  chamadores: chamadores.map((c) => ({ nome: c.nome, definer: c.definer, dono: c.dono, anon_x: c.anon_x, auth_x: c.auth_x, rpc_no_feixe: contaRpc(c.nome) })),
  instantes_do_catalogo: { inicio, fim },
  policies_no_publico: policies.length,
  em_policies: emPolicies,
  views_no_publico: views.length,
  bundle: { url: diario.deploy.url, http: resp.status, bytes: buf.length, md5, md5_certificado: diario.conferencia_no_ar.shell_md5, bytes_certificados: diario.conferencia_no_ar.shell_bytes, versao_certificada: diario.version, nomes_rpc_distintos: nomesRpc.length, rpc_alvo: contaRpc(ALVO) },
  default_acl_funcoes_public: motivo.default_acl_funcoes_public,
  excluidos_com_causa: causaExcluidos,
  censo: { total_funcoes: censo.pen22.total_funcoes, com_execute_anon: censo.pen22.com_execute_anon, lido_em: censo.em || null },
  natureza_do_esperado: 'prevision - o numero abaixo nao e medido nesta corrida: e o que se espera do censo SE a pagina for aplicada com OK proprio',
  esperado_se_aplicada: { com_execute_anon: censo.pen22.com_execute_anon - 1, funcoes_tocadas: 1 },
  portoes,
  portoes_falhos: falhos,
  conclusao: falhos.length === 0 ? 'P338_PREFLIGHT_VERDE' : 'P338_PREFLIGHT_VERMELHO',
  o_que_NAO_prova: [
    'que a chamada anonima ao oraculo nao tenha outro efeito: nao se chamou /rpc desta vez - o grau de superficie vem das vias medidas (policy, view, corpo no esquema, .rpc do feixe) e do catalogo, nao de uma resposta.',
    'que o defeito da base esteja fechado: o `pg_default_acl` de objeto `f` em `public` fica como esta, pelo que a proxima funcao nova nasce outra vez com `EXECUTE` a `anon` e o censo da familia vai subir.',
    'que os dois nomes excluidos estejam bem: ficam registados com a causa medida (cadeia do gatilho do historico e corpo que escreve) e sem pacote desta vez.',
    'que a aplicacao seja segura a meio: o `REVOKE` exige OK literal do dono e pre-voo re-corrido no instante (SM.148), e a conferencia depois e o par `anon_x`/`public_x` em `false` com os outros nomes inalterados.',
  ],
};
writeFileSync(OUT, JSON.stringify(out, null, 1));
console.log(out.conclusao + ' ' + portoes.length + '/' + falhos.length);
console.log('ALVO=' + ALVO + '(' + ASSINATURA + ') retorno=' + alvo.retorno + ' definer=' + alvo.definer + ' dono=' + alvo.dono + ' anon_x=' + alvo.anon_x + ' public_x=' + alvo.public_x + ' auth_x=' + alvo.auth_x + ' corpo=' + alvo.corpo.replace(/\s+/g, ' ').trim());
console.log('CHAMADORES=' + chamadores.map((c) => c.nome + ' definer=' + c.definer + ' anon_x=' + c.anon_x + ' auth_x=' + c.auth_x + ' rpc=' + contaRpc(c.nome)).join(' | '));
console.log('POLICIES=' + JSON.stringify(emPolicies) + ' views=' + views.length + ' rpc_nomes=' + nomesRpc.length);
console.log('FEIXE=' + buf.length + ' ' + md5 + ' igual_ao_diario=' + (md5 === diario.conferencia_no_ar.shell_md5) + ' rpc_alvo=' + contaRpc(ALVO));
console.log('CATALOGO=' + JSON.stringify(inicio) + ' -> ' + JSON.stringify(fim) + ' baseline=' + JSON.stringify({ total_funcoes: censo.pen22.total_funcoes, com_execute_anon: censo.pen22.com_execute_anon }) + ' statements=' + statements.length + ' escrita=' + out.chamadas_de_escrita);
console.log('EXCLUIDOS=' + JSON.stringify(Object.keys(causaExcluidos)));
console.log('portoes_falhos=' + JSON.stringify(falhos));
console.log('EMISSOR=' + out.emissor.bytes + ' ' + out.emissor.md5);
console.log('REGISTO=' + OUT + ' bytes=' + bytes(JSON.stringify(out, null, 1)));
console.log('P338_FIM');
