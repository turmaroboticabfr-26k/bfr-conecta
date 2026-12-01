// P254 -- LEITURA. O que uma pessoa sem sessao recebe, pelo HTTP do ar, de cada uma das doze mesas que as
// linhas PEN-47 e PEN-17 nomeiam, confrontado com o grau que o catalogo declara.
// Existe porque nenhuma das duas candidatas abaixo pode escrever "isto nao muda o que alguem ve" sem medir:
// o p253 prova o privilegio e a policy, e so o HTTP do ar prova o resultado. Os nomes das mesas dao lidos do
// registo do p253 (argv[2]), nunca dactilografados aqui - a lista e o produto, nao a memoria.
// 0 escrita: SELECT no catalogo + GET no PostgREST com a chave publishable lida dos bytes duma shell
// versionada. A chave nunca entra no registo nem no stdout.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import crypto from 'node:crypto';
import { HOST, sql } from './c2-lib.mjs';

const DIR = 'C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta';
const REG_P253 = process.argv[2];
const SUF = process.argv[3];
const SHELL = process.argv[4];
if (!REG_P253 || !SUF || !SHELL) throw new Error('ABORTA: uso node scripts/p254-...mjs <registo-p253.json> <sufixo> <shell-com-chave-publishable> - os tres sao obrigatorios');
if (!existsSync(REG_P253)) throw new Error('ABORTA: o registo do p253 nao existe no disco: ' + REG_P253);
if (!existsSync(SHELL)) throw new Error('ABORTA: a shell lida para a chave nao existe: ' + SHELL);
const OUT = DIR + '/evidence/p254-exposicao-anonima-das-doze-01-12-' + SUF + '.json';
if (existsSync(OUT)) throw new Error('ABORTA: o registo ' + OUT + ' ja existe; de-lhe nome novo, nao o sobrescreva');

const reg = JSON.parse(readFileSync(REG_P253, 'utf8'));
if (reg.instrumento !== 'scripts/p253-colunas-politicas-e-graus-dos-alvos-01-12.mjs') {
  throw new Error('ABORTA: o ficheiro dado nao e o registo do p253 (instrumento=' + String(reg.instrumento) + ')');
}
if (!Array.isArray(reg.mesas) || reg.mesas.length !== 12) throw new Error('ABORTA: esperava doze mesas no registo, li ' + (reg.mesas ? reg.mesas.length : 'nada'));
// a segunda rota de politica so existe se o registo trouxer o detalhe com papeis; sem ela a comparacao das duas
// rotas seria uma contagem contra si mesma, pelo que aborta em vez de dar verde.
if (reg.mesas.some((m) => (m.politicas || 0) > 0 && !Array.isArray(m.detalhe_das_politicas))) {
  throw new Error('ABORTA: alguma mesa com politicas no registo nao traz detalhe_das_politicas - nao ha segunda rota para confrontar');
}
const MESAS = reg.mesas.map((m) => ({ linha: m.linha, tabela: m.tabela, rls: m.rls, politicas: m.politicas, detalhe: m.detalhe_das_politicas || [] }));

// a chave publishable e lida dos bytes da shell, pela mesma predica da peca versionada que a usou antes
const shellTxt = readFileSync(SHELL, 'utf8');
const chave = (/SUPABASE_PUBLISHABLE_KEY\s*=\s*['"]([^'"]+)['"]/.exec(shellTxt) || [])[1];
if (!chave) throw new Error('ABORTA: a shell dada nao declara SUPABASE_PUBLISHABLE_KEY - nao vou adivinhar a chave');

// grau declarado pelo catalogo, por mesa e por papel, e o conjunto de policies que se aplicam a anon:
// polroles = '{0}' significa PUBLIC (todos os papeis, anon incluido), polroles contendo o oid do anon idem.
const lista = MESAS.map((m) => "'" + m.tabela + "'").join(',');
// o texto cru do ACL (relacl) entra no registo porque e dele que a reversao das duas candidatas sae: escrever
// "GRANT ... TO anon" de memoria seria inventar um privilegio que o banco pode nunca ter tido. relrowsecurity e
// relforcerowsecurity dao a face que diz a quem a policy binda - sem FORCE, o dono da mesa (postgres, dono das
// funcoes SECURITY DEFINER) nao e julgado por policy nenhuma.
const cat = await sql('select c.relname as mesa, pg_get_userbyid(c.relowner)::text as dono, ' +
  'c.relacl::text as acl_texto, c.relrowsecurity::text as rls_on, c.relforcerowsecurity::text as rls_forca, ' +
  'has_table_privilege(\'anon\'::regrole, c.oid, \'SELECT\')::text as anon_le, ' +
  'has_table_privilege(\'anon\'::regrole, c.oid, \'INSERT\')::text as anon_escreve, ' +
  'has_table_privilege(\'authenticated\'::regrole, c.oid, \'SELECT\')::text as auth_le, ' +
  '(select count(*) from pg_policy po where po.polrelid = c.oid)::int as politicas_total, ' +
  '(select count(*) from pg_policy po where po.polrelid = c.oid and (po.polroles = \'{0}\' or po.polroles @> array[(select oid from pg_roles where rolname=\'anon\')]::oid[]))::int as politicas_p_anon ' +
  "from pg_class c join pg_namespace n on n.oid = c.relnamespace " +
  "where n.nspname='public' and c.relkind='r' and c.relname in (" + lista + ') order by 1');
if (cat.length !== 12) throw new Error('ABORTA: o catalogo devolveu ' + cat.length + ' das doze mesas');
const porMesa = Object.fromEntries(cat.map((r) => [r.mesa, r]));
// bypassrls e superuser por papel: e o que autoriza a frase "a policy nao binda este caminho". medido, nao sabido.
const papeis = await sql("select rolname, rolsuper::text as super, rolbypassrls::text as bypass from pg_roles " +
  "where rolname in ('anon','authenticated','service_role','postgres','public') order by 1");

const REAL_UUID_RE = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
const contem_identificador = (texto) => ({ uuid: REAL_UUID_RE.test(texto), coluna_id: /"(?:[a-z_]*_id|id|school_id)"\s*:/.test(texto) });
const conta_linhas = (texto) => {
  let j = null;
  try { j = JSON.parse(texto); } catch { return null; }
  return Array.isArray(j) ? j.length : null;
};
// has_table_privilege ::text chega deste driver como "true"/"false", e nao como 't'. Comparar com 't' da uma
// particao degenerada (classe vazia) e o portao da classe vazia fica verde sem medir nada - por isso a regua
// aceita as tres formas e o portao exige que as duas classes sejam nao vazias na mesma corrida.
const sim = (v) => v === true || v === 'true' || v === 't';
// a causa duma recusa le-se no corpo devolvido pelo ar, nunca se infere do codigo de estado: sao familias
// diferentes (mesa nao exposta, JWT ausente, privilegio negado) e o numero de bytes ja mostra que aqui ha duas.
const causaDe = (texto, chave) => {
  let j = null;
  try { j = JSON.parse(texto); } catch { return { mensagem: texto.slice(0, 160), code: null, hint: null }; }
  const s = (x) => (x === undefined || x === null ? null : String(x).slice(0, 160).split(chave).join('<CHAVE>'));
  return { mensagem: s(j && j.message), code: s(j && j.code), hint: s(j && j.hint) };
};

const chamadas = [];
for (const m of MESAS) {
  const c = { mesa: m.tabela, linha: m.linha };
  let r = null, texto = '';
  try {
    r = await fetch(HOST + '/rest/v1/' + m.tabela + '?select=*&limit=3', {
      method: 'GET',
      headers: { apikey: chave, Authorization: 'Bearer ' + chave },
    });
    texto = await r.text();
  } catch (e) { c.erro = String((e && e.message) || e).slice(0, 120); }
  const idents = contem_identificador(texto);
  c.status = r ? r.status : null;
  c.bytes = texto.length;
  c.linhas = conta_linhas(texto);
  c.corpo_vazio = texto.trim() === '[]';
  c.tem_uuid = idents.uuid;
  c.tem_coluna_id = idents.coluna_id;
  c.grau = { anon_le: porMesa[m.tabela].anon_le, anon_escreve: porMesa[m.tabela].anon_escreve, auth_le: porMesa[m.tabela].auth_le,
    politicas_p_anon: porMesa[m.tabela].politicas_p_anon };
  c.recusa = c.status !== null && c.status >= 400;
  c.causa = c.recusa ? causaDe(texto, chave) : null;
  chamadas.push(c);
}

const linhas = [];
const vermelhos = [];
function portao(nome, ok, detalhe) {
  linhas.push((ok ? 'OK   ' : 'VERM ') + nome + ' ' + detalhe);
  if (!ok) vermelhos.push(nome);
}

// os dois sentidos da regua de identificador, provados na corrida com corpus que nao e o medido
const FIX_MAL = JSON.stringify([{ id: '3f2a1b04-7c11-4a52-9f3a-1c0d2e6b8a91', student_id: '3f2a1b04-7c11-4a52-9f3a-1c0d2e6b8a91' }]);
const FIX_BEM = JSON.stringify([{ escolas_sem_municipio_na_rede: 6, concessoes_ativas_na_rede: 4 }]);
const fxMal = contem_identificador(FIX_MAL);
const fxBem = contem_identificador(FIX_BEM);
portao('a_regua_de_identificador_dispara_no_fixture_e_nao_no_corpus_seguro',
  fxMal.uuid === true && fxMal.coluna_id === true && fxBem.uuid === false && fxBem.coluna_id === false,
  'mal_uuid=' + fxMal.uuid + ' mal_coluna_id=' + fxMal.coluna_id + ' bem_uuid=' + fxBem.uuid + ' bem_coluna_id=' + fxBem.coluna_id);

// o detector de fuga da chave tem de disparar: planta-se uma chave falsa no texto que seria gravado e exige-se
// que a predica a veja. Sem isto, "zero ocorrencias da chave" e uma palavra sem regua.
const FALSA = 'eyJhbGciOiJIUzI1NiJ9.plantada.para-provar-o-detector';
const deteta = (t, k) => t.split(k).length - 1;
const fxChaveDispara = deteta('chave=' + FALSA, FALSA) === 1;
const fxChaveNaoDisparaQuandoAusente = deteta('nada daqui', FALSA) === 0;

const corpoRegisto = JSON.stringify({ MESAS, cat, chamadas }, null, 1);
const ocorrenciasDaChave = deteta(corpoRegisto, chave);
portao('a_predica_de_ocorrencias_da_chave_dispara_na_falsa_e_nao_no_registo',
  fxChaveDispara && fxChaveNaoDisparaQuandoAusente && ocorrenciasDaChave === 0,
  'falsa=' + deteta('chave=' + FALSA, FALSA) + ' ausente=' + deteta('nada daqui', FALSA) + ' no_corpo=' + ocorrenciasDaChave);

const semGrau = cat.filter((r) => !sim(r.anon_le));
const comGrau = cat.filter((r) => sim(r.anon_le));
portao('a_rota_de_grau_devolve_as_doze_e_as_duas_classes_sao_ambas_nao_vazias',
  cat.length === 12 && comGrau.length + semGrau.length === 12 && comGrau.length >= 1 && semGrau.length >= 1,
  'com_grau=' + comGrau.length + ' sem_grau=' + semGrau.length + ' nomes_com_grau=' + JSON.stringify(comGrau.map((r) => r.mesa)));

// as candidatas precisam de citar o privilegio por texto, nao por boleano: a reversao de um REVOKE e o GRANT
// exatamente igual ao que estava la, e isso so se escreve a partir do relacl lido no instante. O grau lido do
// ACL e a segunda rota do has_table_privilege - se divergirem, o achado e do instrumento, nao do banco.
const grauDoAcl = (texto, papel) => {
  const m = new RegExp('(?:^|[,{])' + papel + '=([a-zA-Z*]+)').exec(String(texto || ''));
  return m ? m[1] : null;
};
const fxAcl = grauDoAcl('{postgres=arwdDxtm/postgres,anon=rm/postgres}', 'anon') === 'rm' &&
  grauDoAcl('{postgres=arwdDxtm/postgres}', 'anon') === null &&
  grauDoAcl('{anon=arwdDxtm/postgres}', 'anon').includes('r') === true &&
  grauDoAcl('{anon=rm/postgres}', 'anon').includes('a') === false;
portao('a_leitura_do_acl_por_texto_tem_positivo_e_negativo_provados_na_corrida', fxAcl,
  'rm=' + grauDoAcl('{postgres=arwdDxtm/postgres,anon=rm/postgres}', 'anon') + ' ausente=' + String(grauDoAcl('{postgres=arwdDxtm/postgres}', 'anon')));
const semAcl = cat.filter((r) => typeof r.acl_texto !== 'string' || r.acl_texto.length === 0).map((r) => r.mesa);
const divergemGrau = cat.filter((r) => ((grauDoAcl(r.acl_texto, 'anon') || '').includes('r') === true) !== sim(r.anon_le)).map((r) => r.mesa);
portao('o_acl_traz_o_texto_do_grau_e_bate_com_a_rota_de_boleano_para_as_doze',
  semAcl.length === 0 && divergemGrau.length === 0,
  'sem_acl=' + JSON.stringify(semAcl) + ' divergentes=' + JSON.stringify(divergemGrau) +
  ' anon_por_texto=' + JSON.stringify(Object.fromEntries(cat.map((r) => [r.mesa, grauDoAcl(r.acl_texto, 'anon') || '<nenhum>']))));
const semRls = cat.filter((r) => !sim(r.rls_on)).map((r) => r.mesa);
const comForca = cat.filter((r) => sim(r.rls_forca)).map((r) => r.mesa);
// o pressuposto da PEN-47 tem de ser medido, nao citado: "oito mesas com RLS e zero policies" so vale se as duas
// rotas (o pg_policy desta corrida e a lista gravada no registo do p253) derem o mesmo conjunto de seis.
const zeroPorRotas = cat.filter((r) => {
  const m = MESAS.find((x) => x.tabela === r.mesa);
  return Number(r.politicas_total) === 0 && Number(m ? m.politicas : -1) === 0;
}).map((r) => r.mesa);
const totalDoRegisto = (mesa) => Number((MESAS.find((x) => x.tabela === mesa) || {}).politicas);
const totalDivergente = cat.filter((r) => Number(r.politicas_total) !== totalDoRegisto(r.mesa))
  .map((r) => r.mesa + ':catalogo=' + r.politicas_total + '|registo=' + totalDoRegisto(r.mesa));
portao('o_pressuposto_da_pen_47_e_medido_na_corrida_tem_rls_activa_e_zero_policies_por_duas_rotas',
  semRls.length === 0 && totalDivergente.length === 0 && zeroPorRotas.length === 6,
  'sem_rls=' + JSON.stringify(semRls) + ' com_forca=' + JSON.stringify(comForca) +
  ' total_divergente=' + JSON.stringify(totalDivergente) + ' zero_politicas=' + JSON.stringify(zeroPorRotas));
portao('os_papeis_tem_super_e_bypass_lidos_e_a_via_definer_e_declarada',
  papeis.length >= 4 && papeis.some((p) => p.rolname === 'anon' && !sim(p.bypass) && !sim(p.super)),
  'lidos=' + JSON.stringify(Object.fromEntries(papeis.map((p) => [p.rolname, 'super=' + p.super + ' bypass=' + p.bypass]))));

const todasRespondidas = chamadas.every((c) => c.status !== null && !c.erro);
portao('as_doze_mesas_foram_chamadas_e_nenhuma_ficou_sem_resposta', todasRespondidas,
  'respondidas=' + chamadas.filter((c) => c.status !== null).length + ' erros=' + chamadas.filter((c) => c.erro).length);

// o eixo que autoriza a frase "a revogacao nao esconde nada de ninguem": a quem nao tem sessao nao chega nenhuma
// linha nem nenhum identificador das doze. Este e o portao da seguranca; os dois abaixo dao vermelho em cenarios
// diferentes (recusa vs lista vazia), por isso cada classe tem o seu, e nenhum pode ser vazio na corrida.
const comLinhas = chamadas.filter((c) => c.linhas !== null && c.linhas > 0).map((c) => c.mesa);
const comIdent = chamadas.filter((c) => c.tem_uuid || c.tem_coluna_id).map((c) => c.mesa);
portao('nenhuma_das_doze_devolve_linhas_ou_identificador_a_quem_nao_tem_sessao',
  comLinhas.length === 0 && comIdent.length === 0 && chamadas.length === 12,
  'com_linhas=' + JSON.stringify(comLinhas) + ' com_identificador=' + JSON.stringify(comIdent) + ' chamadas=' + chamadas.length);

// dentro da classe que tem grau de SELECT ha duas sub-classes medidas por rotas diferentes, e cada uma da um
// veredicto propio: sem policy que valha ao anonimo a mesa responde a lista vazia (e o default-deny da RLS), e
// com policy que lhe vale a recusa aponta para uma FUNCAO - o predicado chama um helper sem EXECUTE a anon, por
// isso o bloqueio nao vem da mesa nem da policy, e e isso que a candidata da PEN-17 tem de dizer com nome.
// o numero vem do count com ::int, mas a classe nao pode depender da grafia do driver: comparo por Number e o
// portao abaixo exige que as duas sub-classes sejam nao vazias, senao a particao volta a ser decorativa.
const pAnon = (r) => Number(r.politicas_p_anon);
const grauSemPolicy = comGrau.filter((r) => pAnon(r) === 0);
const grauComPolicy = comGrau.filter((r) => pAnon(r) > 0);
const vaziasErradas = grauSemPolicy.filter((r) => { const c = chamadas.find((x) => x.mesa === r.mesa); return c.corpo_vazio !== true || c.recusa === true; }).map((r) => r.mesa);
portao('quem_tem_grau_mas_nenhuma_policy_lhe_vale_responde_a_lista_vazia',
  grauSemPolicy.length >= 1 && vaziasErradas.length === 0,
  'classe=' + JSON.stringify(grauSemPolicy.map((r) => r.mesa + ':' + pAnon(r))) + ' vazias=' + grauSemPolicy.filter((r) => chamadas.find((x) => x.mesa === r.mesa).corpo_vazio).length +
  ' erradas=' + JSON.stringify(vaziasErradas));
const apontamFuncao = /permission denied for function/i;
const recusadasSemFuncao = grauComPolicy.filter((r) => { const c = chamadas.find((x) => x.mesa === r.mesa); return !c.recusa || !apontamFuncao.test(String(c.causa && c.causa.mensagem)); }).map((r) => r.mesa);
portao('quem_tem_grau_e_policy_que_lhe_vale_e_bloqueado_por_um_predicado_que_nao_pode_executar',
  grauComPolicy.length >= 1 && recusadasSemFuncao.length === 0,
  'classe=' + JSON.stringify(grauComPolicy.map((r) => r.mesa + ':' + r.politicas_p_anon)) + ' sem_causa_de_funcao=' + JSON.stringify(recusadasSemFuncao) +
  ' funcoes_nomeadas=' + JSON.stringify(grauComPolicy.map((r) => { const c = chamadas.find((x) => x.mesa === r.mesa); const m = /for function ([a-z_.]+)/i.exec(String(c.causa && c.causa.mensagem)); return c.mesa + '=' + (m ? m[1] : '<sem nome>'); })));

const semGrauRecusada = semGrau.length >= 1 && semGrau.every((r) => chamadas.find((x) => x.mesa === r.mesa).recusa === true);
portao('quem_nao_tem_grau_de_select_e_recusado', semGrauRecusada,
  'sem_grau=' + semGrau.length + ' recusadas=' + semGrau.filter((r) => chamadas.find((x) => x.mesa === r.mesa).recusa).length +
  ' estatus=' + JSON.stringify(semGrau.map((r) => r.mesa + ':' + chamadas.find((x) => x.mesa === r.mesa).status)));

// a causa duma recusa le-se no corpo que o ar devolve: o codigo de estado sozinho nao distingue "mesa fora da
// lista exposta" de "JWT em falta", e as duas familias de bytes ja mostram que aqui ha mais de uma causa.
const recusadas = chamadas.filter((c) => c.recusa);
const familiasDeRecusa = {};
for (const c of recusadas) {
  const k = (c.causa && c.causa.code) || (c.causa && c.causa.mensagem ? c.causa.mensagem.slice(0, 40) : '<sem corpo>');
  familiasDeRecusa[k] = (familiasDeRecusa[k] || []).concat(c.mesa);
}
const semMensagemLida = recusadas.filter((c) => !c.causa || typeof c.causa.mensagem !== 'string' || c.causa.mensagem.length === 0).map((c) => c.mesa);
portao('a_causa_de_cada_recusa_e_lida_no_corpo_devolvido_pelo_ar',
  recusadas.length > 0 && semMensagemLida.length === 0,
  'recusadas=' + recusadas.length + ' sem_mensagem=' + JSON.stringify(semMensagemLida) + ' familias=' + JSON.stringify(familiasDeRecusa));

// o conserto da particao so vale se a regua tiver positivo provado na mesma corrida: as quatro formas que o
// driver e o catalogo dao, e as grafias de papeis que uma policy pode ter. Sem fixture, "as duas classes
// nao vazias" e uma frase que so se veria a falhar depois de alguem dar um GRANT.
// duas rotas, duas grafias: o catalogo vivo da esta corrida conta policies por polroles (PUBLIC gravado como o
// array vazio de oid's), a view pg_policies do registo do p253 escreve o nome do papel. Public e anon tem de
// casar nas duas, senao a comparacao divide uma mesa legitima em duas classes por motivo de grafia.
const nomeia_anon_ou_publico = (papeis) => /(^|[{,])(0|public|anon)([,}]|$)/.test(String(papeis || ''));
const fxBool = sim('true') === true && sim('t') === true && sim(true) === true && sim('false') === false && sim(false) === false;
const fxPapeis = nomeia_anon_ou_publico('{0}') === true && nomeia_anon_ou_publico('{anon}') === true &&
  nomeia_anon_ou_publico('{public}') === true && nomeia_anon_ou_publico('{authenticated,anon}') === true &&
  nomeia_anon_ou_publico('{authenticated}') === false && nomeia_anon_ou_publico('{service_role}') === false;
portao('as_duas_reguas_novas_tem_positivo_e_negativo_provados_no_fixture', fxBool && fxPapeis,
  'bool_positivo=' + sim('true') + ' bool_negativo=' + sim('false') + ' public=' + nomeia_anon_ou_publico('{public}') +
  ' anon=' + nomeia_anon_ou_publico('{anon}') + ' auth=' + nomeia_anon_ou_publico('{authenticated}') + ' service=' + nomeia_anon_ou_publico('{service_role}') +
  ' no_corpus=' + JSON.stringify(Object.entries(cat.reduce((a, r) => { a[String(r.politicas_p_anon)] = (a[String(r.politicas_p_anon)] || 0) + 1; return a; }, {}))));

// tres classes de policy, cada uma com nome medido por duas rotas: a contagem do catalogo vivo desta corrida e a
// lista de papeis gravada no registo do p253, no instante dele. Divergencia e achado, nao ruido.
const porRotas = cat.map((r) => {
  const m = MESAS.find((x) => x.tabela === r.mesa);
  const peloRegisto = m.detalhe.filter((p) => nomeia_anon_ou_publico(p.papeis)).length;
  return { mesa: r.mesa, pelo_catalogo: r.politicas_p_anon, pelo_registo: peloRegisto, total_no_registo: m.politicas };
});
const divergem = porRotas.filter((x) => x.pelo_catalogo !== x.pelo_registo);
const classeA = porRotas.filter((x) => x.total_no_registo === 0).map((x) => x.mesa);
const classeC = porRotas.filter((x) => x.pelo_catalogo > 0).map((x) => x.mesa);
portao('a_contagem_de_politicas_que_valem_ao_anonimo_bate_entre_as_duas_rotas_e_as_tres_classes_sao_declaradas',
  divergem.length === 0 && classeA.length >= 1 && classeC.length >= 1 && classeA.length + (12 - classeA.length - classeC.length) + classeC.length === 12,
  'divergentes=' + JSON.stringify(divergem) + ' zero_politicas=' + JSON.stringify(classeA) +
  ' politicas_sem_anon=' + JSON.stringify(porRotas.filter((x) => x.total_no_registo > 0 && x.pelo_catalogo === 0).map((x) => x.mesa)) +
  ' politicas_que_valem_ao_anon=' + JSON.stringify(classeC));

const b = readFileSync(new URL(import.meta.url));
const corpo = {
  em: new Date().toISOString(),
  instrumento: 'scripts/p254-exposicao-anonima-das-doze-01-12.mjs',
  emissor_bytes: b.length, emissor_md5: crypto.createHash('md5').update(b).digest('hex'),
  origem_dos_nomes: REG_P253.replace(DIR + '/', ''),
  p253_em: reg.em, p253_emissor_md5: reg.emissor_md5,
  host: HOST, escrita_no_banco: false, chamadas_de_escrita: 0,
  fonte_da_chave: SHELL.replace(DIR + '/', ''), chave_impressa_no_registo: ocorrenciasDaChave,
  portoes: linhas.length, vermelhos, catalogo: cat, chamadas, por_rotas: porRotas, familias_de_recusa: familiasDeRecusa,
  papeis, zero_politicas_por_duas_rotas: zeroPorRotas, rls_sem_activar: semRls, rls_com_forca: comForca,
  contagens: { mesas: MESAS.length, com_grau_anon: comGrau.length, sem_grau_anon: semGrau.length,
    recusadas: chamadas.filter((c) => c.recusa).length, corpo_vazio: chamadas.filter((c) => c.corpo_vazio).length,
    com_identificador: chamadas.filter((c) => c.tem_uuid || c.tem_coluna_id).map((c) => c.mesa),
    com_grau_mas_recusadas: comGrau.filter((r) => chamadas.find((x) => x.mesa === r.mesa).recusa).map((r) => r.mesa),
    sem_grau_mas_com_resposta_ok: semGrau.filter((r) => !chamadas.find((x) => x.mesa === r.mesa).recusa).map((r) => r.mesa),
    classe_zero_politicas: classeA, classe_politicas_que_valem_ao_anon: classeC,
    grau_sem_policy_responde_vazia: grauSemPolicy.map((r) => r.mesa),
    grau_com_policy_bloqueado_por_funcao: grauComPolicy.map((r) => r.mesa + ':' + pAnon(r)) },
  o_que_prova: 'no instante da corrida, para as doze mesas lidas do registo do p253: o grau declarado a anon e a authenticated (has_table_privilege), o numero de policies cujo polroles nomeia PUBLIC ou anon - contado por duas rotas, o catalogo vivo e a lista de papeis gravada no registo - e o resultado HTTP real duma chamada sem sessao ao PostgREST do ar (estatuto, comprimento do corpo, numero de linhas, se o corpo e a lista vazia, se contem uuid ou coluna de identificador, e a mensagem que o ar devolve em cada recusa). junta-lhe o texto cru do ACL de cada mesa confrontado com a rota booleana do privilegio, o estado de relrowsecurity e relforcerowsecurity e o par super/bypass de cada papel, porque sao esses tres que dao materia prima a reversao duma candidata e a quem a policy binda. cada classe tem portao proprio, e os fixtures (identificador, ocorrencia da chave, boleano do grau e papeis da policy) dao o positivo e o negativo na mesma corrida. O numero de portoes nao se cita aqui: vive no campo portoes deste registo, e a frase que o contasse muda-lo.',
  o_que_NAO_prova: 'que uma sessao autenticada recebe as mesmas linhas que o anonimo - isso e outro eixo e exige cadeia viva. Nem que o LIMIT 3 bastasse para provar volume: a predica e "recebe alguma linha", e uma lista vazia com limite baixo e uma lista vazia com limite alto sao o mesmo veredicto. Nem que a recusa HTTP prove ausencia de acesso: o grau pode existir no ACL e o ar recusar a chamada na mesma, e isso e o que a chave com_grau_mas_recusadas das contagens regista por nome, corrida a corrida; o grau vive no banco e a recusa pode vir do que fica a frente dele. As funcoes SECURITY DEFINER do catalogo continuam a ser o caminho por onde linhas dessas mesas se movem. O que esta peca fecha e o resultado duma chamada anonima pelo HTTP, nao o que qualquer outra via pode fazer com o mesmo grau.',
};
writeFileSync(OUT, JSON.stringify(corpo, null, 1) + '\n');
const txt = linhas.join('\n') + '\n' + cat.map((r) => r.mesa + ' dono=' + r.dono + ' rls=' + r.rls_on + ' forca=' + r.rls_forca + ' anon_le=' + r.anon_le + ' anon_escreve=' + r.anon_escreve + ' auth_le=' + r.auth_le + ' politicas_total=' + r.politicas_total + ' politicas_p_anon=' + r.politicas_p_anon + ' acl=' + r.acl_texto).join('\n') + '\n' +
  'papeis ' + papeis.map((p) => p.rolname + ':super=' + p.super + '/bypass=' + p.bypass).join(' ') + '\n' +
  chamadas.map((c) => 'anon ' + c.mesa + ' status=' + c.status + ' corpo_vazio=' + c.corpo_vazio + ' bytes=' + c.bytes + ' lin=' + c.linhas + ' uuid=' + c.tem_uuid + ' coluna_id=' + c.tem_coluna_id + ' causa=' + JSON.stringify(c.causa)).join('\n') + '\n' +
  'classes_politicas zero=' + JSON.stringify(classeA) + ' so_auth=' + JSON.stringify(porRotas.filter((x) => x.total_no_registo > 0 && x.pelo_catalogo === 0).map((x) => x.mesa)) + ' p_anon=' + JSON.stringify(classeC) + '\n' +
  'classes_grau sem_policy=' + JSON.stringify(corpo.contagens.grau_sem_policy_responde_vazia) + ' com_policy=' + JSON.stringify(corpo.contagens.grau_com_policy_bloqueado_por_funcao) + '\n' +
  'P254_ANON ' + (linhas.length - vermelhos.length) + '/' + vermelhos.length + ' mesas=' + MESAS.length + ' recusadas=' + corpo.contagens.recusadas + ' vazias=' + corpo.contagens.corpo_vazio + '\n' +
  'P254_ESCRITO em=' + OUT + '\n';
writeFileSync(OUT.replace(/\.json$/, '.txt'), txt);
process.stdout.write(txt);
process.exit(vermelhos.length ? 1 : 0);
