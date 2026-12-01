// P257 -- LEITURA. O que a peca de DDL da PEN-08 tem de saber antes de existir.
// Existe porque a linha diz que falta o corpo de `correct_gate_attendance`, mas o corpo nao se inventa: tem de casar
// com a assinatura que o bundle chama, com o vocabulario de estado que o markup oferece, com as colunas que a mesa
// `attendance` realmente tem e com a regra de quem pode escrever. Tudo aqui e SELECT sobre pg_catalog,
// information_schema e um ficheiro do disco. Nada escreve no banco.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import crypto from 'node:crypto';
import { sql } from './c2-lib.mjs';

const DIR = 'C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta';
const SUF = process.argv[2];
if (!SUF) throw new Error('ABORTA: falta o sufixo da corrida (nome novo por volta, nunca o mesmo duas vezes)');
const OUT = DIR + '/evidence/p257-pen08-o-que-a-peca-precisa-saber-' + SUF + '.json';
if (existsSync(OUT)) throw new Error('ABORTA: o registo ' + OUT + ' ja existe; de-lhe nome novo, nao o sobrescreva');
const BUNDLE = DIR + '/app/index.html';
if (!existsSync(BUNDLE)) throw new Error('ABORTA: o bundle declarado nao resolve em disco: ' + BUNDLE);

const NOME_DA_FUNCAO = 'correct_gate_attendance';
const MESA_DA_CORRECCAO = 'uniesco_gate_attendance_corrections';
const FUNCAO_FALSA = 'bfr_p257_controlo_negativo_inexistente';
const RPC_FALSO = 'bfr_p257_rpc_de_controlo_negativo';
const ARGUMENTOS = ['target_student', 'target_date', 'target_status', 'correction_reason'];
const AJUDAS_ESPERADAS = ['bfr_staff_can_manage_student_scope', 'bfr_rls_session_role', 'uid', 'gen_random_uuid'];
const md5 = (b) => crypto.createHash('md5').update(b).digest('hex');
// o bundle e em portugues com acentos e a minha fonte e ASCII: a agulha compara-se sem diacriticos e em minusculas,
// por isso nenhum glifo precisa de entrar neste ficheiro.
const semAcentos = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const portoes = [];
const vermelhos = [];
function g(nome, ok, detalhe) {
  if (detalhe === undefined || detalhe === null) throw new Error('ABORTA: o portao ' + nome + ' foi declarado sem detalhe');
  portoes.push({ nome, verde: ok === true, detalhe });
  if (ok !== true) vermelhos.push(nome);
}
const fixtures = [];
function fx(nome, esperado, obtido) {
  const bate = esperado === obtido;
  fixtures.push({ nome, esperado, obtido, bate });
  if (!bate) throw new Error('ABORTA: o fixture ' + nome + ' nao bate (' + JSON.stringify(esperado) + ' vs ' + JSON.stringify(obtido) + ')');
}
const unicos = (l) => [...new Set(l)].sort();
// uma rota de contagem so devolve uma linha: se nao devolver, o registo nao pode nascer com campos undefined
const uma = (rows, rota) => {
  if (!Array.isArray(rows) || rows.length !== 1) throw new Error('ABORTA: a rota ' + rota + ' devolve ' + (Array.isArray(rows) ? rows.length : 'n/a') + ' linhas, nao uma');
  return rows[0];
};

// --- 1 a premissa: a funcao chamada nao tem corpo, e a mesma pregunta sabe dizer que outra tem ---
// o controlo positivo nao pode ser um nome lembrado por mim: e lido do catalogo na mesma corrida, pelo que a
// pergunta de existencia fica provada nos dois sentidos com objetos que o servidor conhece.
const umaReal = await sql("select p.proname as nome, pg_get_function_identity_arguments(p.oid) as argumentos from pg_proc p " +
  "join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname ~ '^bfr_' order by 1 limit 1");
if (!Array.isArray(umaReal) || umaReal.length !== 1 || !umaReal[0].nome) throw new Error('ABORTA: o catalogo nao devolve uma funcao real para controlo positivo');
const NOME_REAL = String(umaReal[0].nome);
const ARGUMENTOS_REAIS = String(umaReal[0].argumentos || '');
const funcoesRows = await sql("select p.proname as nome, count(*)::int as n from pg_proc p join pg_namespace n on n.oid = p.pronamespace " +
  "where n.nspname = 'public' and p.proname in ('" + NOME_DA_FUNCAO + "', '" + FUNCAO_FALSA + "', '" + NOME_REAL + "') group by 1");
const nDe = (nome) => Number((funcoesRows.find((r) => r.nome === nome) || { n: 0 }).n);
const nAlvo = nDe(NOME_DA_FUNCAO);
const nControloPositivo = nDe(NOME_REAL);
const nControloNegativo = nDe(FUNCAO_FALSA);
fx('a_pregunta_de_existencia_da_positivo_para_uma_funcao_lida_do_catalogo', true, nControloPositivo > 0);
fx('a_pregunta_de_existencia_da_zero_para_nome_inventado', 0, nControloNegativo);
g('a_funcao_chamada_nao_tem_corpo_no_catalogo', nAlvo === 0 && nControloPositivo > 0 && nControloNegativo === 0,
  { nome: NOME_DA_FUNCAO, ocorrencias: nAlvo, controlo_positivo: { nome: NOME_REAL, ocorrencias: nControloPositivo }, controlo_negativo: { nome: FUNCAO_FALSA, ocorrencias: nControloNegativo } });

// --- 2 a assinatura: lida do bundle, nao da memoria ---
const bundleBuf = readFileSync(BUNDLE);
const bundleTexto = bundleBuf.toString('utf8');
const bundleSem = semAcentos(bundleTexto);
const padraoRpc = (nome) => new RegExp("\\.rpc\\('" + nome + "'", 'g');
const m = new RegExp("db\\(\\)\\.rpc\\('" + NOME_DA_FUNCAO + "',\\{([^}]*)\\}\\)").exec(bundleTexto);
const sitios = (bundleTexto.match(padraoRpc(NOME_DA_FUNCAO)) || []).length;
// o controlo positivo da contagem e lido do proprio bundle: o rpc mais chamado que nao e o alvo. Assim a peca
// prova que a rota conta, sem que eu tenha de lembrar nenhum nome.
const contagemRpc = {};
for (const x of bundleTexto.matchAll(/\.rpc\('([a-z0-9_]+)'/g)) contagemRpc[x[1]] = (contagemRpc[x[1]] || 0) + 1;
const gmeos = Object.entries(contagemRpc).filter(([n]) => n !== NOME_DA_FUNCAO).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
const gemio = gmeos.length ? gmeos[0] : ['', 0];
const sitiosFalso = (bundleTexto.match(padraoRpc(RPC_FALSO)) || []).length;
fx('a_contagem_de_sitios_da_zero_para_nome_inventado', 0, sitiosFalso);
fx('a_contagem_de_sitios_da_positivo_para_um_rpc_lido_do_bundle', true, gemio[1] > 0 && gemio[0].length > 0 && gemio[0] !== NOME_DA_FUNCAO);
fx('a_tabela_de_contagem_reproduz_a_contagem_direta_do_alvo', sitios, contagemRpc[NOME_DA_FUNCAO] || 0);
const argumentosLidos = m ? ARGUMENTOS.filter((a) => m[1].indexOf(a + ':') !== -1) : [];
g('a_chamada_e_um_sito_com_os_quatro_argumentos_lidos_do_bundle',
  sitios === 1 && m !== null && argumentosLidos.length === ARGUMENTOS.length,
  { ficheiro: 'app/index.html', bytes: bundleBuf.length, md5: md5(bundleBuf), sitios: sitios,
    rpc_gemio: { nome: gemio[0], sitios: gemio[1] }, rpcs_no_bundle: Object.keys(contagemRpc).length,
    miolo: m ? m[1].slice(0, 400) : null, argumentos_lidos: argumentosLidos, argumentos_esperados: ARGUMENTOS });

// --- 3 o vocabulario de estado e os limites do motivo, lidos do markup ---
const janelaIdx = bundleSem.indexOf('data-coord-attendance-correction');
if (janelaIdx === -1) throw new Error('ABORTA: o bundle nao traz o formulario da correccao, a premissa desta peca mudou');
const janela = bundleTexto.slice(janelaIdx, janelaIdx + 2200);
const RE_SELECT = /<select name="status">([\s\S]*?)<\/select>/;
const RE_VALOR = /value="([a-z_]+)"/g;
const RE_LIMITES = /name="reason"[^>]*minlength="(\d+)"[^>]*maxlength="(\d+)"/;
const leEstados = (txt) => { const s = RE_SELECT.exec(txt); return s ? [...s[1].matchAll(RE_VALOR)].map((x) => x[1]) : []; };
const leLimites = (txt) => RE_LIMITES.exec(txt);
// os tres leitores provam-se nos dois sentidos antes de qualquer numero do bundle ser citado: sem isto, um seletor
// envelhecido daria lista vazia e a leitura passaria por verdade
fx('o_lector_de_estados_da_duas_opcoes_no_fixture', 2, leEstados('<select name="status"><option value="aa">a</option><option value="bb">b</option></select>').length);
fx('o_lector_de_estados_da_zero_no_fixture_sem_opcoes', 0, leEstados('<select name="status"></select>').length);
fx('o_lector_de_estados_da_zero_no_fixture_com_outro_nome', 0, leEstados('<select name="estado"><option value="aa">a</option></select>').length);
fx('o_lector_de_limites_da_dois_digitos_no_fixture', '8|500', (leLimites('<textarea name="reason" minlength="8" maxlength="500"></textarea>') || [0, 0, 0]).slice(1).join('|'));
fx('o_lector_de_limites_da_zero_no_fixture_sem_o_campo', 0, leLimites('<textarea name="nota" minlength="8"></textarea>') === null ? 0 : 1);
const valores = leEstados(janela);
const mm = leLimites(janela);
if (!valores.every((v) => /^[a-z_]+$/.test(v))) throw new Error('ABORTA: um valor de estado lido do markup tem caractere fora de a-z_');
g('o_estado_possivel_e_o_comprimento_do_motivo_vem_do_markup_nao_da_memoria', valores.length >= 2 && mm !== null,
  { valores_de_estado: valores, minimo_motivo: mm ? Number(mm[1]) : null, maximo_motivo: mm ? Number(mm[2]) : null,
    select_lido: (RE_SELECT.exec(janela) || ['', ''])[1].replace(/\s+/g, ' ').slice(0, 400) });

// --- 4 a frase do painel, que e o contrato: motivo, historico preservado, autor identificado ---
const promessas = [['motivo', 'exige motivo'], ['historico', 'preserva o historico anterior'], ['autor', 'identifica quem autorizou']]
  .map(([chave, agulha]) => ({ chave, agulha_normalizada: agulha, presente: bundleSem.indexOf(agulha) !== -1 }));
fx('o_normalizador_tira_o_diacritico_do_fixture', 'historia', semAcentos('hist\u00f3ria'));
fx('o_normalizador_nao_devolve_a_forma_acentuada_igual', false, semAcentos('hist\u00f3ria') === 'hist\u00f3ria');
fx('a_rota_de_busca_da_positivo_no_fixture', true, 'a correcao exige motivo, preserva o historico anterior'.indexOf('exige motivo') !== -1);
fx('a_rota_de_busca_da_negativo_no_fixture', true, 'a correcao exige motivo'.indexOf('exige motivo inexistente') === -1);
g('as_tres_promessas_do_painel_estao_no_bundle', promessas.every((p) => p.presente === true),
  { promessas, nota: 'comparacao sem diacriticos e em minusculas, porque a fonte desta peca e ASCII' });

// --- 5 as colunas reais da mesa que a correccao escreve, e se ja ha onde guardar ---
const colRows = await sql("select column_name as nome, data_type as tipo, is_nullable as anula from information_schema.columns " +
  "where table_schema = 'public' and table_name = 'attendance' order by ordinal_position");
const colunas = colRows.map((c) => c.nome + ':' + c.tipo);
const semAuditoria = !colRows.some((c) => /updated_at|corrected|previous|reason|history/i.test(c.nome));
const existeMesaNova = Number(uma(await sql("select count(*)::int as n from pg_class c join pg_namespace n on n.oid = c.relnamespace " +
  "where n.nspname = 'public' and c.relname = '" + MESA_DA_CORRECCAO + "'"), 'existencia_da_mesa_de_correccoes').n);
const mesasDeHistoria = await sql("select c.relname as nome from pg_class c join pg_namespace n on n.oid = c.relnamespace " +
  "where n.nspname = 'public' and c.relkind = 'r' and c.relname ~* '(correction|audit|history|_log)' order by 1");
g('attendance_nao_tem_onde_guardar_a_correccao_e_a_mesa_de_historico_nao_existe',
  colRows.length >= 4 && semAuditoria === true && existeMesaNova === 0,
  { colunas, sem_colunas_de_auditoria: semAuditoria, mesa_nova_ja_existe: existeMesaNova, mesas_parecidas_no_esquema: mesasDeHistoria.map((r) => r.nome) });

// --- 6 o vocabulario que ja esta no dado: um CHECK novo que o viole parte a aplicacao ---
const estadoRows = await sql('select status, count(*)::int as n from public.attendance group by status order by 2 desc, 1');
const valoresNoDado = estadoRows.map((r) => r.status);
const fora = valoresNoDado.filter((v) => valores.indexOf(v) === -1);
fx('a_predica_de_fora_do_markup_da_positivo_com_valor_inventado', 1, ['bfr_estado_inventado'].filter((v) => valores.indexOf(v) === -1).length);
fx('a_predica_de_fora_do_markup_da_zero_com_um_valor_lido_do_markup', 0, [valores[0]].filter((v) => valores.indexOf(v) === -1).length);
g('o_estado_guardado_cabe_no_estado_que_o_painel_oferece', fora.length === 0,
  { distintos_no_dado: estadoRows, valores_fora_do_markup: fora, linhas_no_dado: estadoRows.reduce((a, r) => a + Number(r.n), 0),
    nota: 'se a mesa estiver vazia a assercao e vacua: a cifra de linhas no registo e que o diz' });

// --- 7 quem pode escrever: o predicado de escopo que as policies da mesa usam ---
const polRows = await sql("select polname as nome, case polcmd when 'r' then 'SELECT' when 'a' then 'INSERT' when 'w' then 'UPDATE' " +
  "when 'd' then 'DELETE' else polcmd::text end as cmd, pg_get_expr(polqual, polrelid) as qual, pg_get_expr(polwithcheck, polrelid) as with_check " +
  "from pg_policy where polrelid = 'public.attendance'::regclass order by 1");
const citam = (txt) => /(^|[^a-z0-9_])bfr_staff_can_manage_student_scope([^a-z0-9_]|$)/i.test(String(txt || ''));
const policiesComEscopo = polRows.filter((p) => citam(p.qual) || citam(p.with_check));
const escrevemUpdate = polRows.filter((p) => p.cmd === 'UPDATE');
fx('a_predica_de_escopo_da_positivo_no_fixture', true, citam("((bfr_staff_can_manage_student_scope(uid(), student_id)) AND (bfr_rls_session_role() <> 'secretary'))"));
fx('a_predica_de_escopo_da_negativo_para_nome_com_sufixo', false, citam('select 1 from bfr_staff_can_manage_student_scopeXX(x)'));
fx('a_predica_de_escopo_da_negativo_para_texto_vazio', false, citam(''));
fx('a_predica_de_escopo_da_negativo_para_prefixo_ajudado', false, citam('not_bfr_staff_can_manage_student_scope(x)'));
const primeiraUpdate = escrevemUpdate[0] || { qual: '' };
g('a_via_de_escrita_do_update_e_o_predicado_de_escopo_mais_a_exclusao_da_secretaria',
  policiesComEscopo.length > 0 && escrevemUpdate.length >= 1 && /bfr_rls_session_role/i.test(String(primeiraUpdate.qual)),
  { policies_na_mesa: polRows.length, citam_o_escopo: policiesComEscopo.map((p) => p.nome),
    update: escrevemUpdate.map((p) => ({ nome: p.nome, qual: String(p.qual || '').slice(0, 300) })) });

// --- 8 o que o banco da a objectos NOVOS: o default_acl decide se a mesa nova nasce com grau do anon ---
// o cognome da coluna e lido do catalogo, nao lembrado: a primeira corrida desta peca rebateu em HTTP 400 porque
// eu escrevi `defaclobjecttype`, nome que pg_default_acl nao tem. Os dois sentidos ficam provados na corrida.
const daCols = await sql("select a.attname as nome from pg_attribute a join pg_class c on c.oid = a.attrelid " +
  "join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'pg_catalog' and c.relname = 'pg_default_acl' " +
  'and a.attnum > 0 and not a.attisdropped order by a.attnum');
const daColunas = daCols.map((c) => c.nome);
const DA_CITADAS = ['defaclrole', 'defaclacl', 'defaclobjtype'];
const daFaltam = DA_CITADAS.filter((c) => daColunas.indexOf(c) === -1);
const daColFantasma = daColunas.indexOf('defaclobjecttype') >= 0;
fx('o_filtro_de_colunas_da_um_para_um_cognome_inventado', 1, ['defaclobjecttype'].filter((c) => ['defaclrole', 'defaclobjtype'].indexOf(c) === -1).length);
fx('o_filtro_de_colunas_da_zero_para_um_cognome_lido', 0, ['defaclrole'].filter((c) => daColunas.indexOf(c) === -1).length);
const daExpandido = await sql("select r.rolname as dono, coalesce(grantee.rolname, 'PUBLIC') as beneficiario, " +
  'a.privilege_type as grau, d.defaclobjtype as codigo ' +
  'from pg_default_acl d join pg_roles r on r.oid = d.defaclrole cross join lateral aclexplode(d.defaclacl) a ' +
  'left join pg_roles grantee on grantee.oid = a.grantee order by 1, 2, 3');
// as letras do dominio de defaclobjtype: A access method, r mesa, f funcao, l large object, S sequencia.
// a corrida sm119c deu vermelho porque o meu tradutor nao conhecia o S; os graus medidos para o S sao
// SELECT/UPDATE/USAGE, que sao os graus duma sequencia, pelo que a letra tem correspondencia no catalogo.
const CODIGOS_DE_OBJETO = { A: 'access method', r: 'table', f: 'function', l: 'large object', S: 'sequence' };
const anonNoDefault = daExpandido.filter((x) => x.beneficiario === 'anon');
const publicNoDefault = daExpandido.filter((x) => x.beneficiario === 'PUBLIC');
const codigosPorTraduzir = unicos(daExpandido.map((x) => String(x.codigo))).filter((c) => !CODIGOS_DE_OBJETO[c]);
fx('o_tradutor_de_codigo_da_positivo_no_codigo_da_casa', 'table', CODIGOS_DE_OBJETO['r'] || 'FALTA');
fx('o_tradutor_de_codigo_traduz_a_letra_que_o_banco_de', 'sequence', CODIGOS_DE_OBJETO['S'] || 'FALTA');
fx('o_tradutor_de_codigo_rebate_para_um_codigo_inedito', 1, ['z'].filter((c) => !CODIGOS_DE_OBJETO[c]).length);
g('o_default_acl_expandido_so_da_linhas_com_beneficiario_e_codigo_conhecido',
  daFaltam.length === 0 && daExpandido.every((x) => typeof x.beneficiario === 'string' && x.beneficiario.length > 0) && codigosPorTraduzir.length === 0,
  { linhas: daExpandido.length, colunas_citadas: DA_CITADAS, colunas_no_catalogo: daColunas, colunas_faltantes: daFaltam,
    donos: unicos(daExpandido.map((x) => x.dono)), codigos: unicos(daExpandido.map((x) => String(x.codigo))),
    tipos_traduzidos: unicos(daExpandido.map((x) => String(x.codigo) + '=' + (CODIGOS_DE_OBJETO[x.codigo] || 'INEDITO'))),
    codigos_por_traduzir: codigosPorTraduzir, sem_beneficiario: daExpandido.filter((x) => !x.beneficiario).length,
    graus_para_o_anon: unicos(anonNoDefault.map((x) => x.dono + '/' + x.codigo + '/' + x.grau)),
    graus_para_public: unicos(publicNoDefault.map((x) => x.dono + '/' + x.codigo + '/' + x.grau)),
    tabela_tem_a_coluna_partida: daColFantasma,
    leitura: 'o dono que aplica da grau a objectos novos: a candidata tem de revogar no mesmo bloco o que aqui aparece' });

// --- 9 as ajudas de que o corpo precisa existem mesmo, com a assinatura e o esquema lidos ---
// a corrida sm119c deu vermelho legitimo do instrumento: eu filtrei por ('public','auth') e o gen_random_uuid
// vive no pg_catalog desde o PG13. A pergunta e "existe e onde", nao "existe no public": o filtro alarga-se
// e o esquema lido passa a dizer a candidata onde e preciso qualificar o nome.
const ESQUEMAS_AJUDAS = ['public', 'auth', 'extensions', 'pg_catalog'];
const ajudasRows = await sql('select p.proname as nome, pg_get_function_identity_arguments(p.oid) as argumentos, p.prosecdef as definer, ' +
  'r.rolname as dueno, pg_get_function_result(p.oid) as resultado, n.nspname as esquema from pg_proc p ' +
  'join pg_namespace n on n.oid = p.pronamespace join pg_roles r on r.oid = p.proowner ' +
  "where n.nspname in (" + ESQUEMAS_AJUDAS.map((a) => "'" + a + "'").join(',') + ") and p.proname in (" + AJUDAS_ESPERADAS.map((a) => "'" + a + "'").join(',') + ') order by 1, 2');
const nomesAjudas = unicos(ajudasRows.map((r) => r.nome));
const faltamAjudas = AJUDAS_ESPERADAS.filter((x) => nomesAjudas.indexOf(x) === -1);
const foraDoPublic = ajudasRows.filter((r) => r.esquema !== 'public').map((r) => r.esquema + '.' + r.nome);
const FX_LISTA = ['um', 'dois'];
fx('o_filtro_de_nomes_nao_rebate_para_um_lido_na_lista', 0, ['um'].filter((x) => FX_LISTA.indexOf(x) === -1).length);
fx('o_filtro_de_nomes_da_um_para_um_inventado', 1, ['tres'].filter((x) => FX_LISTA.indexOf(x) === -1).length);
g('as_quatro_ajudas_do_corpo_existem_e_a_assinatura_fica_registada', faltamAjudas.length === 0 && nomesAjudas.length === AJUDAS_ESPERADAS.length,
  { encontradas: ajudasRows, faltam: faltamAjudas, esperadas: AJUDAS_ESPERADAS, esquemas_buscados: ESQUEMAS_AJUDAS,
    fora_do_public: foraDoPublic });

// --- 10 o volume que a peca toca e as citacoes da funcao dentro do catalogo ---
const listaSql = "array[" + valores.map((v) => "'" + v + "'").join(',') + "]::text[]";
// as mesas procura-se por nome mas so se conta as que o catalogo tem: a corrida sm119b rebateu em HTTP 400
// porque eu dactilografei uma mesa de volume que o banco nao tem. A ausencia passa a ser medida, nao erro.
const PROCURADAS = ['attendance', 'gate_checkins', 'students', 'uniesco_lesson_attendance', MESA_DA_CORRECCAO];
const existemes = await sql('select c.relname as nome from pg_class c join pg_namespace n on n.oid = c.relnamespace ' +
  "where n.nspname = 'public' and c.relkind = 'r' and c.relname in (" + PROCURADAS.map((x) => "'" + x + "'").join(',') + ') order by 1');
const nomesExistentes = existemes.map((x) => x.nome);
const ausentes = PROCURADAS.filter((x) => nomesExistentes.indexOf(x) === -1);
const INTERCEPTO = ['um', 'dois'];
fx('o_filtro_de_intersecao_da_zero_para_nome_fora_da_lista', 0, ['tres'].filter((x) => INTERCEPTO.indexOf(x) >= 0).length);
fx('o_filtro_de_intersecao_da_um_para_nome_da_lista', 1, ['um'].filter((x) => INTERCEPTO.indexOf(x) >= 0).length);
const volumes = {};
for (const mesa of nomesExistentes) {
  volumes[mesa] = Number(uma(await sql('select count(*)::int as n from public.' + mesa), 'volume_de_' + mesa).n);
}
const volumesComEstado = Number(uma(await sql('select count(*)::int as n from public.attendance where status = any(' + listaSql + ')'), 'volume_filtrado').n);
const somaPorEstado = estadoRows.reduce((a, r) => a + Number(r.n), 0);
g('as_duas_rotas_de_volume_da_mesa_batem', volumes.attendance === somaPorEstado,
  { por_agregado: volumes.attendance, soma_por_estado: somaPorEstado, filtrada_pelos_estados_do_markup: volumesComEstado,
    mesas_procuradas: PROCURADAS, mesas_no_catalogo: nomesExistentes, ausentes, mesa_da_correccao_ausente: ausentes.indexOf(MESA_DA_CORRECCAO) >= 0 });
const citacoes = Number(uma(await sql("select count(*)::int as n from pg_proc p join pg_namespace n on n.oid = p.pronamespace " +
  "where n.nspname = 'public' and p.prosrc ~* '(^|[^a-z0-9_])" + NOME_DA_FUNCAO + "([^a-z0-9_]|$)'"), 'citacoes_da_funcao').n);
const citacoesFalsas = Number(uma(await sql("select count(*)::int as n from pg_proc p join pg_namespace n on n.oid = p.pronamespace " +
  "where n.nspname = 'public' and p.prosrc ~* '(^|[^a-z0-9_])" + FUNCAO_FALSA + "([^a-z0-9_]|$)'"), 'citacoes_de_nome_inventado').n);
fx('a_predica_de_citacao_dentro_do_codigo_da_zero_para_nome_inventado', 0, citacoesFalsas);
const NECESSARIAS = ['attendance', 'gate_checkins', 'students'];
const faltamNecessarias = NECESSARIAS.filter((x) => nomesExistentes.indexOf(x) === -1);
g('as_mesas_que_a_peca_toca_existem_e_tem_volume', faltamNecessarias.length === 0 && NECESSARIAS.every((x) => volumes[x] > 0),
  { volumes, faltam_necessarias: faltamNecessarias, funcoes_que_citam_a_peca: citacoes, controlo_negativo_de_citacao: citacoesFalsas });

// --- 11 a higiene lida para o objecto novo: quantas funcoes do publico o anon pode executar hoje ---
const higiene = uma(await sql('select (select count(distinct p.oid)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace ' +
  "where n.nspname = 'public') as funcoes, (select count(distinct p.oid)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace " +
  "where n.nspname = 'public' and has_function_privilege('anon', p.oid, 'EXECUTE')) as com_execute_anon"), 'higiene_de_funcoes');
// a mesma cifra por rota independente: uma agrega no servidor, a outra devolve uma linha por funcao e conto aqui
const porLinha = await sql("select p.oid, has_function_privilege('anon', p.oid, 'EXECUTE') as pode from pg_proc p " +
  "join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public'");
const simPorLinha = porLinha.filter((r) => r.pode === true || r.pode === 'true').length;
// o nome inventado nao devolve 'nao': o servidor rebate ao perguntar por uma funcao que nao existe. A sonda so prova
// algo se registrar a cara que da.
let sondaRebate = '';
try {
  await sql("select has_function_privilege('anon', 'public." + FUNCAO_FALSA + "(int)', 'EXECUTE')::text as r");
} catch (e) {
  sondaRebate = String(e.message || e).slice(0, 60);
}
fx('a_conferencia_de_grau_rebate_em_funcao_inventada', true, sondaRebate !== '');
// a mesma sonda tem de dar booleano numa funcao lida do catalogo nesta corrida: sem esta cara, o rebate pode ser
// a rota partida e nao o nome
let sondaDaBooleano = 'ERROU';
try {
  const r = await sql("select has_function_privilege('anon', 'public." + NOME_REAL + "(" + ARGUMENTOS_REAIS + ")', 'EXECUTE')::text as r");
  sondaDaBooleano = String((uma(r, 'sonda_positiva_de_grau') || {}).r);
} catch (e) {
  sondaDaBooleano = 'ERROU: ' + String(e.message || e).slice(0, 40);
}
fx('a_conferencia_de_grau_da_booleano_na_funcao_lida_do_catalogo', 'booleano', /^(true|false)$/.test(sondaDaBooleano) ? 'booleano' : sondaDaBooleano);
g('as_duas_rotas_do_grau_de_anon_em_funcoes_batem',
  Number(higiene.funcoes) > 0 && Number(higiene.com_execute_anon) === simPorLinha && porLinha.length === Number(higiene.funcoes),
  { funcoes: Number(higiene.funcoes), execute_anon_por_agregado: Number(higiene.com_execute_anon), execute_anon_por_linha: simPorLinha,
    linhas_da_rota_por_linha: porLinha.length, sonda_de_nome_inventado: sondaRebate, sonda_da_funcao_lida: NOME_REAL + '=' + sondaDaBooleano });

// --- 13 a predica viva e os rotulos do papel: a candidata copia do catalogo, nao dum ficheiro de aplicacao velha ---
const vivas = await sql("select policyname as nome, cmd, permissive, qual, with_check as verificacao from pg_policies " +
  "where schemaname = 'public' and tablename = 'attendance' order by 1, 2");
const deEscrita = vivas.filter((p) => p.cmd === 'UPDATE' || p.cmd === 'DELETE');
const semPredicado = deEscrita.filter((p) => !citam(p.qual) || String(p.qual || '').indexOf('bfr_rls_session_role') === -1);
fx('a_busca_de_predica_da_positivo_no_fixture', true, citam('x bfr_staff_can_manage_student_scope(y) AND (public.bfr_rls_session_role())::text <> ' + "'secretary'::text"));
fx('a_busca_de_predica_rebate_para_um_fixture_de_outra_funcao', false, citam('bfr_other_helper(student_id)'));
g('as_politicas_de_escrita_do_attendance_citam_as_duas_ajudas_vivas', deEscrita.length > 0 && semPredicado.length === 0,
  { lidas: vivas.map((p) => ({ nome: p.nome, cmd: p.cmd, permissive: p.permissive, tem_qual: !!p.qual, tem_verificacao: !!p.verificacao })),
    texto_update: (vivas.find((p) => p.cmd === 'UPDATE') || {}).qual || null,
    verificacao_update: (vivas.find((p) => p.cmd === 'UPDATE') || {}).verificacao || null,
    sem_predicado_de_escrita: semPredicado.map((p) => p.nome) });
const rotulos = await sql("select n.nspname as esquema, t.typname as tipo, e.enumlabel as rotulo, e.enumsortorder as ordem " +
  'from pg_type t join pg_namespace n on n.oid = t.typnamespace join pg_enum e on e.enumtypid = t.oid ' +
  "where t.typname = 'account_role' order by e.enumsortorder");
const listaDeRotulos = rotulos.map((r) => r.rotulo);
const FX_ROTLOS = ['present', 'secretary'];
fx('o_teste_de_membro_da_positivo_para_um_rotulo_lido', true, FX_ROTLOS.indexOf('secretary') >= 0);
fx('o_teste_de_membro_rebate_para_um_rotulo_inventado', false, FX_ROTLOS.indexOf('diretor') >= 0);
g('os_rotulos_do_papel_ficam_lidos_e_a_exclusao_da_secretaria_e_membro',
  listaDeRotulos.length > 0 && listaDeRotulos.indexOf('secretary') >= 0,
  { esquema: rotulos.length ? rotulos[0].esquema : null, tipo: rotulos.length ? rotulos[0].tipo : null, rotulos: listaDeRotulos });

// --- 14 o par (aluno, dia) e as chaves estrangeiras da mesa: a candidata tem de saber se pode mirar uma linha ---
const duplicados = await sql('select student_id as aluno, attendance_date as dia, count(*)::int as n from public.attendance ' +
  'group by 1, 2 having count(*) > 1 order by 3 desc, 1 limit 12');
const unicidade = uma(await sql('select (count(*)::int) as linhas, (count(distinct (student_id, attendance_date)::text)::int) as pares, ' +
  "(count(*)::int) - (count(distinct (student_id, attendance_date)::text)::int) as diferenca from public.attendance"), 'unicidade_do_par');
const TRADUZ_AO_APAGAR = { a: 'NO ACTION', r: 'RESTRICT', c: 'CASCADE', n: 'SET NULL', d: 'SET DEFAULT' };
const traduzApagar = (codigo) => TRADUZ_AO_APAGAR[codigo] || 'INEDITO';
fx('o_tradutor_de_apagar_da_o_nome_da_casa', 'CASCADE', traduzApagar('c'));
fx('o_tradutor_de_apagar_rebate_para_um_codigo_inedito', 'INEDITO', traduzApagar('z'));
const chavesEstrangeiras = await sql('select k.conname as nome, a.attname as coluna, c.relname as referencia, ' +
  'case k.confdeltype when ' + "'a' then 'NO ACTION' when 'r' then 'RESTRICT' when 'c' then 'CASCADE' " +
  "when 'n' then 'SET NULL' when 'd' then 'SET DEFAULT' else k.confdeltype::text end as ao_apagar " +
  'from pg_constraint k join pg_class c on c.oid = k.confrelid join pg_class t on t.oid = k.conrelid ' +
  "join pg_namespace n on n.oid = t.relnamespace join lateral unnest(k.conkey) as ck(attnum) on true " +
  "join pg_attribute a on a.attrelid = t.oid and a.attnum = ck.attnum " +
  "where n.nspname = 'public' and t.relname = 'attendance' and k.contype = 'f' order by 1");
g('o_par_aluno_dia_da_para_mirar_uma_linha_e_as_chaves_ficam_lidas',
  Number(unicidade.linhas) > 0 && Number(unicidade.diferenca) === 0 && Number(unicidade.linhas) === Number(unicidade.pares),
  { linhas: Number(unicidade.linhas), pares_distintos: Number(unicidade.pares), diferenca: Number(unicidade.diferenca),
    pares_repetidos: duplicados.map((d) => String(d.dia) + ' x' + d.n), chaves_da_mesa: chavesEstrangeiras });

// --- 15 as restricoes e os indices da mesa: um CHECK no status fecha o vocabulario do lado do banco, e a
// ausencia de indice unico sobre o par faz de um UPDATE mirado uma escrita de varias linhas. As duas caras
// mudam o texto da candidata, por isso ficam medidas em vez de lembradas.
const TRADUZ_CLASSE = { c: 'CHECK', p: 'PRIMARIA', f: 'ESTRANGEIRA', u: 'UNICA', n: 'NAO_NULO' };
const traduzClasse = (codigo) => TRADUZ_CLASSE[codigo] || 'INEDITO';
fx('o_tradutor_de_classe_da_o_nome_da_casa', 'CHECK', traduzClasse('c'));
fx('o_tradutor_de_classe_rebate_para_uma_classe_inedita', 'INEDITO', traduzClasse('z'));
const restricoes = await sql("select k.conname as nome, k.contype as codigo, k.convalidated as validada, " +
  'pg_get_constraintdef(k.oid) as definicao from pg_constraint k join pg_class t on t.oid = k.conrelid ' +
  "join pg_namespace n on n.oid = t.relnamespace where n.nspname = 'public' and t.relname = 'attendance' order by 1");
const classesLidas = unicos(restricoes.map((r) => traduzClasse(String(r.codigo))));
const classesIneditas = unicos(restricoes.map((r) => String(r.codigo))).filter((c) => !TRADUZ_CLASSE[c]);
// os rotulos entre aspas simples duma definicao de CHECK: e o vocabulario que o banco admite, lido do catalogo.
// a definicao vem em duas formas (`ARRAY['a'::text, 'b'::text]` e `'{a,b}'::text[]`), por isso a lista entre
// chaves e dividida; as duas formas ficam provadas em fixture, senao o leitor so vale para uma delas.
const rotulosNaDefinicao = (def) => {
  const nus = (String(def || '').match(/'([^']*)'/g) || []).map((s) => s.slice(1, -1).replace(/[{}]/g, ''));
  const listas = nus.filter((s) => /^[a-z0-9_]+(,[a-z0-9_]+)+$/i.test(s));
  const divididos = [];
  for (const s of listas) for (const p of s.split(',')) divididos.push(p);
  return unicos(nus.filter((s) => listas.indexOf(s) === -1).concat(divididos));
};
fx('o_leitor_de_rotulos_da_dois_na_forma_ARRAY', 2,
  rotulosNaDefinicao("CHECK ((status = ANY (ARRAY['present'::text, 'late'::text])))").length);
fx('o_leitor_de_rotulos_da_dois_na_forma_de_chaves', 2, rotulosNaDefinicao("CHECK ((status = ANY ('{present,late}'::text[])))").length);
fx('o_leitor_de_rotulos_da_zero_para_um_fixture_sem_aspas', 0, rotulosNaDefinicao('status <> NULL').length);
fx('o_leitor_de_rotulos_da_um_para_um_rotulo_sozinho', 1, rotulosNaDefinicao("CHECK ((status <> 'justified'::text))").length);
const checksDeStatus = restricoes.filter((r) => r.codigo === 'c' && /\bstatus\b/i.test(String(r.definicao)));
const aceitosPorCheck = checksDeStatus.reduce((set, r) => {
  for (const s of rotulosNaDefinicao(r.definicao)) if (set.indexOf(s) === -1) set.push(s);
  return set;
}, []);
// sem CHECK a classe e legitima: o vocabulario passa a ser so o do painel, e a candidata e que o escreve.
const estadoForaDoCheck = checksDeStatus.length === 0 ? [] : valores.filter((v) => aceitosPorCheck.indexOf(v) === -1);
fx('o_conjunto_de_rotulos_admite_um_valor_lido_do_markup', 0, [valores[0]].filter((v) => valores.indexOf(v) === -1).length);
const indices = await sql('select c.relname as indice, x.indisunique as unico, ' +
  "(select string_agg(a.attname, ',' order by k.ord) from unnest(x.indkey) with ordinality as k(attnum, ord) " +
  "join pg_attribute a on a.attrelid = x.indrelid and a.attnum = k.attnum) as colunas " +
  'from pg_index x join pg_class c on c.oid = x.indexrelid join pg_class t on t.oid = x.indrelid ' +
  "join pg_namespace n on n.oid = t.relnamespace where n.nspname = 'public' and t.relname = 'attendance' order by 1");
const temParUnico = indices.some((i) => String(i.colunas || '').split(',').indexOf('student_id') >= 0
  && String(i.colunas || '').split(',').indexOf('attendance_date') >= 0 && (i.unico === true || i.unico === 'true'));
const temPrimaria = restricoes.some((r) => r.codigo === 'p');
g('as_restricoes_e_os_indices_da_mesa_ficam_lidos_e_a_chave_primaria_existe',
  restricoes.length > 0 && indices.length > 0 && temPrimaria && classesIneditas.length === 0 && estadoForaDoCheck.length === 0,
  { restricoes: restricoes.map((r) => ({ nome: r.nome, classe: traduzClasse(String(r.codigo)), validada: r.validada,
      definicao: String(r.definicao || '').slice(0, 160) })),
    classes_lidas: classesLidas, classes_ineditas: classesIneditas,
    indices: indices.map((i) => ({ nome: i.indice, unico: i.unico === true || i.unico === 'true', colunas: i.colunas })),
    indice_unico_sobre_o_par: temParUnico, check_no_status: checksDeStatus.length,
    rotulos_admitidos_pelo_check: aceitosPorCheck, markup_fora_do_check: estadoForaDoCheck,
    leitura: temParUnico ? 'o par tem indice unico: uma linha por mira'
      : 'o par nao tem indice unico: a candidata tem de contar as linhas que o UPDATE afecta' });

// --- 16 os padroes das colunas e a aridade real da ajuda de escopo ---
// a mesa nova herda a casa: se `attendance.id` nasce de `gen_random_uuid()`, a candidata usa o mesmo nome sem
// qualifier, e e o search_path da funcao que decide qual das duas `gen_random_uuid` medidas resolve. A ajuda de
// escopo e chamada com um argumento pela policy viva, mas o registo do bloco 9 declara dois nomes de argumento:
// ou o segundo tem valor por omissao, ou a candidata tem de o escrever a dois. Isto le-se, nao se infer.
// o cognome do catalogo e lido de uma fonte ja provada em pecas versionadas (`column_default`, usado por nove
// pecas do repo): a primeira tentativa desta volta escreveu `pg_attrdef.bin`, nome que a mesa nao tem, e a
// corrida rebateu em HTTP 400. Fica como a segunda face do `defaclobjecttype` do bloco 8.
const padroes = await sql('select column_name as coluna, column_default as padrao, is_nullable as anula ' +
  "from information_schema.columns where table_schema = 'public' and table_name = 'attendance' order by ordinal_position");
const temPadrao = (p) => String((p && p.padrao) || '').length > 0;
fx('o_leitor_de_padrao_da_positivo_para_um_padrao_lido', true, temPadrao({ padrao: 'gen_random_uuid()' }));
fx('o_leitor_de_padrao_da_negativo_para_coluna_sem_padrao', false, temPadrao({ padrao: null }));
const temIdComPadrao = padroes.some((p) => String(p.coluna) === 'id' && temPadrao(p));
// `proargdefaults` fica de fora: a primeira tentativa correu `unnest(p.proargdefaults)` e o servidor rebateu
// porque a coluna e `pg_node_tree[]`, nao um array de escopo. A assinatura textual de `pg_get_function_arguments`
// traz o `DEFAULT` escrito, e e essa a cara que a regua julga.
const ajudaEscopo = await sql('select p.proname as nome, pg_get_function_arguments(p.oid) as argumentos_com_padrao ' +
  'from pg_proc p join pg_namespace n on n.oid = p.pronamespace ' +
  "where n.nspname = 'public' and p.proname = 'bfr_staff_can_manage_student_scope' order by 1");
const assinaturaComPadrao = ajudaEscopo.length ? String(ajudaEscopo[0].argumentos_com_padrao) : '';
const omissoesNaAssinatura = (assinaturaComPadrao.match(/\bDEFAULT\b/gi) || []).length;
const temOmissao = omissoesNaAssinatura > 0;
const umArgumentoBasta = ajudaEscopo.length === 1 && (temOmissao || assinaturaComPadrao.split(',').length === 1);
fx('a_regua_de_omissao_da_positivo_para_uma_assinatura_com_omissao', 1,
  ((('p_student_id uuid, p_subject text DEFAULT ' + "'x'::text").match(/\bDEFAULT\b/gi)) || []).length);
fx('a_regua_de_omissao_da_zero_para_uma_assinatura_sem_omissao', 0,
  (('p_student_id uuid, p_subject text').match(/\bDEFAULT\b/gi) || []).length);
g('a_chamada_de_um_argumento_da_ajuda_de_escopo_e_legitiva_e_os_padroes_da_mesa_ficam_lidos',
  padroes.length >= 4 && temIdComPadrao && ajudaEscopo.length === 1 && umArgumentoBasta,
  { padroes: padroes.map((p) => ({ coluna: p.coluna, anula: String(p.anula), padrao: String(p.padrao || '').slice(0, 80) })),
    assinatura_da_ajuda_de_escopo: ajudaEscopo.map((h) => ({ nome: h.nome, argumentos: assinaturaComPadrao,
      omissoes_na_assinatura: omissoesNaAssinatura })),
    chamada_de_um_argumento_legitima: umArgumentoBasta });

// --- 17 a casa dos carimbos de tempo: a mesa nova nao inventa um tipo, escolhe o que as mesas vivas ja tem ---
// o tipo lido de todas as colunas de carimbo do esquema; a regua nao e "so ha um tipo" (isso proibiria uma classe
// legitima: a casa pode ter as duas grafias), e "o tipo que a candidata escreve esta entre os medidos".
// Os tres nomes pedidos nao sao lembrados: `updated_at` e `confirmed_at` sao as colunas que a peca versionada
// `scripts/p145-a1-confirmar-calendario-ddl-candidata.sql` escreve, e `created_at` e a coluna da PEN-30.
const CARIMBO = 'timestamp with time zone';
fx('o_tipo_escolhido_cabe_na_lista_medida_do_fixture', true, ['timestamp with time zone', 'date'].indexOf(CARIMBO) >= 0);
fx('o_tipo_escolhido_rebate_para_uma_casa_sem_ele', false, ['date', 'integer'].indexOf(CARIMBO) >= 0);
const carimbos = await sql('select table_name as mesa, column_name as coluna, data_type as tipo, ' +
  "coalesce(column_default, 'sem padrao') as padrao from information_schema.columns " +
  "where table_schema = 'public' and column_name in ('created_at','updated_at','confirmed_at') order by 3, 1, 2");
const tiposDeCarimbo = unicos(carimbos.map((c) => String(c.tipo)));
const padroesDeCarimbo = unicos(carimbos.map((c) => String(c.padrao).slice(0, 40)));
g('o_tipo_de_carimbo_que_a_candidata_escreve_e_um_tipo_que_a_casa_ja_tem',
  carimbos.length > 0 && tiposDeCarimbo.indexOf(CARIMBO) >= 0,
  { linhas_lidas: carimbos.length, mesas_distintas: unicos(carimbos.map((c) => String(c.mesa))).length,
    tipos_medidos: tiposDeCarimbo, tipo_escolhido: CARIMBO,
    padroes_medidos: padroesDeCarimbo,
    colunas_lidas: unicos(carimbos.map((c) => String(c.coluna))) });

// --- 18 a casa ja tem auditoria de frequencia: medir se ela pode receber uma linha de portaria ---
// Face do ciclo: a varredura do bloco 5 usa a agulha `(correction|audit|history|_log)` sobre o NOME da mesa, e a
// mesa da casa chama-se `bfr_lesson_attendance_audit` -- o marcador vem depois da familia de palavras, por isso a
// agulha de nomes nao a mostrou. A rota durable e pelo produtor: leem-se os destinos de INSERT de todas as funcoes
// do esquema, porque uma mesa de auditoria e definida por quem lhe escreve, nao por como se chama.
const extraiDestinos = (corpo) => [...String(corpo || '').matchAll(/insert\s+into\s+(?:public\.)?([a-z0-9_]+)/gi)].map((m) => m[1].toLowerCase());
fx('o_leitor_de_destinos_da_uma_mesa_no_fixture_de_um_corpo', 1, extraiDestinos('insert into public.bfr_x (a) values (1)').length);
fx('o_leitor_de_destinos_da_duas_mesas_no_fixture_de_dois_corpos', 2, unicos(extraiDestinos('insert into bfr_x values (1); insert into public.bfr_y values (2)')).length);
fx('o_leitor_de_destinos_da_zero_para_um_corpo_que_so_le', 0, extraiDestinos('select count(*) from bfr_x').length);
const corposDeFuncoes = await sql('select p.proname as funcao, p.prosrc as corpo from pg_proc p ' +
  'join pg_namespace n on n.oid = p.pronamespace where n.nspname = ' + "'public' order by 1");
const destinosDeEscrita = unicos(corposDeFuncoes.flatMap((f) => extraiDestinos(f.corpo)));
const escritasDeFrequencia = unicos(corposDeFuncoes.filter((f) => /attendance/i.test(f.funcao))
  .flatMap((f) => extraiDestinos(f.corpo)));
const auditadas = escritasDeFrequencia.filter((m) => m !== 'attendance');
const mesaDeAuditoria = auditadas.length === 1 ? auditadas[0] : '';
const escritorasDaAuditoria = corposDeFuncoes.filter((f) => extraiDestinos(f.corpo).indexOf(mesaDeAuditoria) !== -1)
  .map((f) => f.funcao);
const colunasAudito = mesaDeAuditoria.length > 0 ? await sql("select column_name as coluna, is_nullable as anula " +
  'from information_schema.columns where table_schema = ' + "'public' and table_name = '" + mesaDeAuditoria + "' order by ordinal_position") : [];
const restricoesAudito = mesaDeAuditoria.length > 0 ? await sql("select k.contype as codigo, pg_get_constraintdef(k.oid) as definicao " +
  'from pg_constraint k join pg_class t on t.oid = k.conrelid join pg_namespace n on n.oid = t.relnamespace ' +
  'where n.nspname = ' + "'public' and t.relname = '" + mesaDeAuditoria + "' order by 1") : [];
const ganchosDaCasa = await sql('select c.relname as mesa, p.proname as funcao from pg_trigger t ' +
  'join pg_class c on c.oid = t.tgrelid join pg_proc p on p.oid = t.tgfoid join pg_namespace n on n.oid = c.relnamespace ' +
  "where n.nspname = 'public' and not t.tgisinternal order by 1");
const ganchosAudito = ganchosDaCasa.filter((t) => escritorasDaAuditoria.indexOf(String(t.funcao)) !== -1);
const linhasAuditoria = mesaDeAuditoria.length > 0 ? Number(uma(await sql('select count(*)::int as n from public.' + mesaDeAuditoria),
  'linhas_da_auditoria_da_casa').n) : -1;
const obrigatoriasAudito = colunasAudito.filter((c) => String(c.anula) === 'NO').map((c) => String(c.coluna));
const alvosDaAuditoria = unicos(restricoesAudito.filter((r) => String(r.codigo) === 'f')
  .map((r) => String(r.definicao).match(/REFERENCES\s+([a-z0-9_.]+)/i)).filter(Boolean).map((m) => m[1].toLowerCase()));
const nomesDeOrigem = colRows.map((c) => String(c.nome));
const alvosDeOrigem = unicos(chavesEstrangeiras.map((k) => String(k.referencia).toLowerCase()));
const aAuditoriaAdmite = (obrigatorias, disponiveis, alvos, alvosOrigem) => {
  const faltam = unicos(obrigatorias.filter((c) => disponiveis.indexOf(c) === -1 && c !== 'id'));
  return faltam.length === 0 && alvos.filter((a) => alvosOrigem.indexOf(a) === -1).length === 0;
};
fx('a_refutacao_de_reuso_da_positivo_para_duas_mesas_que_se_falam', true,
  aAuditoriaAdmite(['id', 'student_id', 'reason'], ['id', 'student_id', 'reason', 'status'], ['students'], ['students']));
fx('a_refutacao_de_reuso_da_negativo_para_obrigatorias_sem_valor', false,
  aAuditoriaAdmite(['id', 'class_id', 'period'], ['id', 'student_id', 'status'], ['classes'], ['students']));
fx('a_refutacao_de_reuso_da_negativo_solo_pelos_alvos', false,
  aAuditoriaAdmite(['id', 'student_id'], ['id', 'student_id'], ['mesa_a'], ['mesa_b', 'mesa_c']));
const faltamNaPortaria = unicos(obrigatoriasAudito.filter((c) => nomesDeOrigem.indexOf(c) === -1 && c !== 'id'));
const alvosFora = alvosDaAuditoria.filter((a) => alvosDeOrigem.indexOf(a) === -1);
const mesasDosGanchos = unicos(ganchosAudito.map((t) => String(t.mesa)));
const mesaAuditaDiversaDaPortaria = mesasDosGanchos.length > 0 && mesasDosGanchos.indexOf('attendance') === -1;
g('a_auditoria_que_a_casa_ja_tem_nao_pode_receber_uma_linha_de_portaria_e_a_refutacao_vem_de_quem_escreve',
  mesaDeAuditoria.length > 0 && colunasAudito.length > 0 && faltamNaPortaria.length > 0 && alvosFora.length > 0 &&
  mesasDosGanchos.length > 0 && mesaAuditaDiversaDaPortaria && escritorasDaAuditoria.length > 0 &&
  aAuditoriaAdmite(obrigatoriasAudito, nomesDeOrigem, alvosDaAuditoria, alvosDeOrigem) === false,
  { mesa_de_auditoria_lida_do_escritor: mesaDeAuditoria, linhas_na_auditoria: linhasAuditoria,
    funcoes_que_escrevem_auditoria: escritorasDaAuditoria, ganchos_a_escrevem: ganchosAudito,
    mesa_onde_o_gancho_esta_preso: mesasDosGanchos,
    escritas_das_funcoes_de_frequencia: escritasDeFrequencia,
    destinos_de_escrita_no_esquema: destinosDeEscrita.length,
    colunas: colunasAudito.length, obrigatorias: obrigatoriasAudito.length,
    obrigatorias_que_a_portaria_nao_tem: faltamNaPortaria, alvos_das_chaves_da_auditoria: alvosDaAuditoria,
    alvos_fora_dos_que_a_portaria_aponta: alvosFora, agulha_de_nomes_do_bloco_cinco_mostrou: mesasDeHistoria.map((r) => r.nome) });

const agora = new Date().toISOString();
const eu = readFileSync(new URL(import.meta.url));
const saida = {
  em: agora,
  instrumento: 'scripts/p257-pen08-o-que-a-peca-precisa-saber.mjs',
  emissor_bytes: eu.length,
  emissor_md5: md5(eu),
  escrita_no_banco: false,
  chamadas_de_escrita: 0,
  bundle: { nome: 'app/index.html', bytes: bundleBuf.length, md5: md5(bundleBuf) },
  premissa: { funcao: NOME_DA_FUNCAO, ocorrencias_no_catalogo: nAlvo, mesa_de_historico: MESA_DA_CORRECCAO, ja_existe: existeMesaNova },
  contrato_lido_do_bundle: {
    assinatura: m ? m[1] : null,
    argumentos_esperados: ARGUMENTOS,
    valores_de_estado: valores,
    minimo_motivo: mm ? Number(mm[1]) : null,
    maximo_motivo: mm ? Number(mm[2]) : null,
    promessas,
  },
  attendance: { colunas, policies: polRows.map((p) => ({ nome: p.nome, cmd: p.cmd, cita_escopo: citam(p.qual) || citam(p.with_check) })) },
  estado_no_dado: estadoRows,
  valores_de_estado_fora_do_markup: fora,
  default_acl: { linhas: daExpandido.length, graus_para_o_anon: unicos(anonNoDefault.map((x) => x.dono + '/' + x.codigo + '/' + x.grau)),
    graus_para_public: unicos(publicNoDefault.map((x) => x.dono + '/' + x.codigo + '/' + x.grau)),
    tipos_traduzidos: unicos(daExpandido.map((x) => String(x.codigo) + '=' + (CODIGOS_DE_OBJETO[x.codigo] || 'INEDITO'))) },
  ajudas: ajudasRows,
  politicas_vivas_de_attendance: vivas,
  rotulos_do_papel: { esquema: rotulos.length ? rotulos[0].esquema : null, tipo: rotulos.length ? rotulos[0].tipo : null, lista: listaDeRotulos },
  unicidade_do_par: { linhas: Number(unicidade.linhas), pares_distintos: Number(unicidade.pares), diferenca: Number(unicidade.diferenca),
    pares_repetidos: duplicados.map((d) => ({ dia: String(d.dia), n: Number(d.n) })) },
  chaves_estrangeiras_de_attendance: chavesEstrangeiras,
  restricoes_de_attendance: restricoes.map((r) => ({ nome: r.nome, classe: traduzClasse(String(r.codigo)),
    validada: r.validada, definicao: String(r.definicao || '').slice(0, 160) })),
  indices_de_attendance: indices.map((i) => ({ nome: i.indice, unico: i.unico === true || i.unico === 'true', colunas: i.colunas })),
  indice_unico_sobre_o_par: temParUnico,
  check_no_status: { lidas: checksDeStatus.length, rotulos_admitidos: aceitosPorCheck, markup_fora_do_check: estadoForaDoCheck },
  padroes_de_attendance: padroes.map((p) => ({ coluna: p.coluna, anula: String(p.anula),
    padrao: String(p.padrao || '').slice(0, 80) })),
  assinatura_da_ajuda_de_escopo: ajudaEscopo.map((h) => ({ nome: h.nome, argumentos: String(h.argumentos_com_padrao),
    omissoes_na_assinatura: omissoesNaAssinatura })),
  chamada_de_um_argumento_legitima: umArgumentoBasta,
  carimbos_da_casa: { linhas_lidas: carimbos.length, tipos_medidos: tiposDeCarimbo,
    tipo_escolhido: CARIMBO, padroes_medidos: padroesDeCarimbo,
    colunas_lidas: unicos(carimbos.map((c) => String(c.coluna))) },
  auditoria_da_casa: { mesa_lida_do_escritor: mesaDeAuditoria, linhas: linhasAuditoria,
    funcoes_escritoras: escritorasDaAuditoria, ganchos: ganchosAudito, mesa_onde_o_gancho_esta_preso: mesasDosGanchos,
    colunas: colunasAudito.length, obrigatorias: obrigatoriasAudito,
    obrigatorias_que_a_portaria_nao_tem: faltamNaPortaria,
    alvos_das_chaves: alvosDaAuditoria, alvos_fora_dos_da_portaria: alvosFora,
    escritas_das_funcoes_de_frequencia: escritasDeFrequencia,
    destinos_de_escrita_no_esquema: destinosDeEscrita,
    vista_pela_agulha_de_nomes_do_bloco_cinco: mesasDeHistoria.map((r) => r.nome) },
  volumes,
  citacoes_no_catalogo: citacoes,
  grau_de_anon_em_funcoes: { funcoes: Number(higiene.funcoes), com_execute_anon: Number(higiene.com_execute_anon), rota_por_linha: simPorLinha },
  o_que_prova: 'a funcao nao tem corpo; a assinatura, o vocabulario de estado, os limites do motivo e as tres promessas do painel estao lidos do bundle; attendance nao tem coluna de auditoria e nao ha mesa de correccoes; o caminho de escrita do UPDATE e o predicado de escopo com a exclusao da secretaria; o default_acl expandido e a regra que a candidata tem de vencer; as quatro ajudas do corpo existem com o esquema onde vivem; o volume da mesa e o grau do anon sobre as funcoes do publico ficam medidos por duas rotas; a predica viva das politicas de escrita e a lista de rotulos do papel sao lidas do catalogo; as restricoes e os indices da mesa dizem se ha CHECK no estado e se o par tem indice unico; os padroes das colunas e a aridade real da ajuda de escopo dizem o que a candidata pode escrever sem qualifier e com quantos argumentos; os tipos de carimbo das mesas vivas dao a grafia que a mesa nova tem de reusar em vez de inventar; a auditoria de frequencia que a casa ja tem e lida por quem lhe escreve (destinos de INSERT), e a refutacao de reuso vem das colunas obrigatorias e dos alvos das suas chaves, nao do nome da mesa.',
  o_que_NAO_prova: 'que o banco esteja assim no instante de aplicar; nem o que a equipa de produto quer que aconteca quando nao existe linha de frequencia nesse dia (a candidata tera de escolher e dizer); nem o efeito no browser.',
  o_que_este_verde_nao_autoriza: ['criar a mesa', 'criar a funcao', 'publicar', 'escrever no banco', 'mint ou rotacao de credenciais', 'git push'],
  portoes,
  vermelhos,
  fixtures,
};
const texto = JSON.stringify(saida, null, 2);
const sinaisSuspeitos = {
  emails: (texto.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+/g) || []).length,
  digitos_longos: (texto.match(/\b\d{9,}\b/g) || []).length,
  blocos_de_token: (texto.match(/[A-Za-z0-9+/]{40,}/g) || []).length,
};
const portador = Object.entries(sinaisSuspeitos).filter(([, n]) => Number(n) > 0).map(([k]) => k);
if (portador.length > 0) throw new Error('ABORTA: o registo traz sinais de dado pessoal por classe: ' + portador.join(',') + ' contagens=' + JSON.stringify(sinaisSuspeitos));
writeFileSync(OUT, texto);
const veredicto = vermelhos.length === 0 ? 'P257_PEN08_CENSO_VERDE ' + portoes.length + '/0' : 'P257_PEN08_CENSO_VERMELHO_' + vermelhos.length;
console.log(veredicto + ' registo=' + OUT + ' portoes=' + portoes.length + ' falhas=' + vermelhos.length + ' fixtures=' + fixtures.length);
console.log('vermelhos=' + JSON.stringify(vermelhos));
console.log('estados_markup=' + valores.join(',') + ' estados_dado=' + valoresNoDado.join(',') + ' linhas=' + volumes.attendance);
console.log('default_acl_linhas=' + daExpandido.length + ' anon_no_default=' + anonNoDefault.length + ' funcoes=' + higiene.funcoes + ' execute_anon=' + higiene.com_execute_anon + ' por_linha=' + simPorLinha);
console.log('restricoes=' + restricoes.length + ' indices=' + indices.length + ' par_unico=' + temParUnico + ' check_status=' + checksDeStatus.length + ' rotulos_admitidos=' + aceitosPorCheck.join(',') + ' markup_fora=' + estadoForaDoCheck.join(','));
console.log('padroes=' + padroes.length + ' id_com_padrao=' + temIdComPadrao + ' ajuda=' + assinaturaComPadrao + ' um_argumento=' + umArgumentoBasta);
console.log('carimbos_lidos=' + carimbos.length + ' mesas=' + unicos(carimbos.map((c) => String(c.mesa))).length + ' tipos=' + tiposDeCarimbo.join(',') + ' escolhido=' + CARIMBO);
console.log('auditoria_lida=' + (mesaDeAuditoria.length > 0 ? mesaDeAuditoria : 'NINGUMA') + ' escritores=' + escritorasDaAuditoria.length + ' ganchos_em=' + mesasDosGanchos.join(',') + ' linhas=' + linhasAuditoria + ' faltam=' + faltamNaPortaria.length + ' alvos_fora=' + alvosFora.join(','));
if (vermelhos.length > 0) process.exit(1);
