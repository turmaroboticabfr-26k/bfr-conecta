// P286 - O CENSO DAS OPCOES DE AREA: o que o ar serve hoje, o que a base de origem tinha, e o que o banco guarda
// por tras de cada opcao (SO LEITURA, zero escrita).
//
// Existe porque o dono mandou corrigir a selecao de usuarios e permissoes: as quatro opcoes de area criadas no
// ciclo anterior, os rotulos com nome de cidade e o registro de teste nao fazem parte do pedido, e os cargos
// originais tem de ficar intactos. Antes de escrever a correcao, esta peca mede o alvo:
//   * as palavras que ela procura NAO sao dactilografadas aqui: vem do texto do `p277`, o produtor do feixe, e a
//     peca aborta se nao as ler (mencao de origem nao e origem);
//   * o separador da etiqueta composta e lido da linha do produtor, porque um glifo copiado a mao na linha de
//     contagem ja foi o defeito duma volta anterior;
//   * a identidade do ar e provada contra o diario de publicacao mais novo ANTES de contar seja o que for;
//   * o numero de cargos nao vem de um digito lembrado: a lista do feixe confere com o dominio do banco, dois
//     corpus independentes;
//   * as linhas vivas dao-se por leitura do catalogo, com o endereco eletronico mascarado em dominio +
//     comprimento + pegada, nunca o valor inteiro;
//   * 0 DDL, 0 DML, 0 publicacao, 0 mint, 0 rotacao, 0 push, 0 byte do ar tocado.
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { DIR, sql } from 'file:///C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta/scripts/c2-lib.mjs';

const REPO = DIR;
const SUF = process.env.P286_SUF;
if (!SUF) throw new Error('ABORTA: P286_SUF e obrigatorio, o registo nao se escreve por cima');
const OUT = REPO + '/evidence/p286-censo-das-opcoes-' + SUF + '.json';
if (existsSync(OUT)) throw new Error('ABORTA: ' + OUT + ' ja existe, de um P286_SUF novo');
const md5 = (b) => createHash('md5').update(b).digest('hex');
const aspasSimples = (t) => "'" + String(t).replace(/'/g, "''") + "'";
const soSelect = (c) => /^\s*(select|with)\b/i.test(String(c));
let leituras = 0;
let escritasTentadas = 0;
const q = async (txt) => {
  if (!soSelect(txt)) { escritasTentadas++; throw new Error('ABORTA: esta peca e so-leitura e alguem lhe passou ' + String(txt).slice(0, 40)); }
  leituras++;
  return sql(txt);
};
const mascara = (t) => String(t).replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, (m) => '{dominio=' + m.split('@')[1] + ',md5=' + md5(m).slice(0, 12) + '}');

// ---- 1) o produtor: as quatro opcoes, os marcadores e a etiqueta composta, lidos do ficheiro que os escreveu --
const F_PRODUTOR = 'scripts/p277-derivador-da-v149-area-do-email.mjs';
if (!existsSync(REPO + '/' + F_PRODUTOR)) throw new Error('ABORTA: o produtor ' + F_PRODUTOR + ' nao esta no disco, as agulhas nao se supoem');
const textoProdutor = readFileSync(REPO + '/' + F_PRODUTOR, 'utf8');
const lePares = (txt, ancora) => {
  const inicio = txt.indexOf(ancora);
  if (inicio < 0) return [];
  const fim = txt.indexOf('];', inicio);
  if (fim < 0) return [];
  const pares = [];
  for (const linha of txt.slice(inicio, fim).split('\n')) {
    const m = linha.match(/\[\s*'([^']+)'\s*,\s*'([^']+)'\s*\]/);
    if (m) pares.push({ codigo: m[1], rotulo: m[2] });
  }
  return pares;
};
const SINTETICAS = lePares(textoProdutor, 'const FRAGMENTO_OPCOES = [');
if (SINTETICAS.length !== 4) throw new Error('ABORTA: o produtor devolve ' + SINTETICAS.length + ' pares, se nao sao quatro a leitura falhou');
const FIX_PARES_PARTIDOS = lePares("const FRAGMENTO_OPCOES = [\n  ['um','Um'],\n  ['dois', ],\n];\n", 'const FRAGMENTO_OPCOES = [');
if (FIX_PARES_PARTIDOS.length !== 1) throw new Error('ABORTA: o leitor de pares nao discrimina um par partido, devolve ' + FIX_PARES_PARTIDOS.length);
const linhaMolde = textoProdutor.split('\n').find((l) => l.includes('pares.push('));
const moldeLido = linhaMolde ? linhaMolde.match(/(\w+)\.name\s*\+\s*'([^']*)'\s*\+\s*item\[1\]/) : null;
if (!moldeLido) throw new Error('ABORTA: a linha do molde composta nao se leu do produtor — o separador nao se digita a mao');
const SEPARADOR = moldeLido[2];
const MOLDE_AGULHA = moldeLido[0];
const MARCADORES = ['AREA-BLOCO-INICIO', 'AREA-BLOCO-FIM'].filter((m) => textoProdutor.includes(m));
if (MARCADORES.length !== 2) throw new Error('ABORTA: os marcadores do bloco injetado nao foram lidos do produtor');
const ANCORA_CARGOS = 'const profileRoleOptions = [';
if (!textoProdutor.includes(ANCORA_CARGOS)) throw new Error('ABORTA: a ancora da lista de cargos nao esta citada no produtor');
const F_HISTORICO_DDL = 'scripts/p278-pen56-historico-de-concessoes-ddl-candidata.sql';
if (!existsSync(REPO + '/' + F_HISTORICO_DDL)) throw new Error('ABORTA: a DDL do historico ' + F_HISTORICO_DDL + ' nao esta no disco');
const MESA_HISTORICO = (readFileSync(REPO + '/' + F_HISTORICO_DDL, 'utf8').match(/create table(?: if not exists)?\s+(?:public\.)?([a-z_]+)/i) || [])[1];
if (!MESA_HISTORICO) throw new Error('ABORTA: o nome da mesa de historico nao se leu da DDL que a cria');

// ---- 1b) o dominio esperado depois da PEN-58, lido da candidata versionada (nunca dactilografado) -------------
const F_PEN58_DDL = 'scripts/p287-pen58-marcador-de-area-ddl-candidata.sql';
if (!existsSync(REPO + '/' + F_PEN58_DDL)) throw new Error('ABORTA: a candidata da PEN-58 ' + F_PEN58_DDL + ' nao esta no disco, o dominio esperado nao se supoe');
const textoPen58 = readFileSync(REPO + '/' + F_PEN58_DDL, 'utf8');
const linhaNomesPen58 = textoPen58.split('\n').find((l) => l.startsWith('-- NOMES:'));
if (!linhaNomesPen58) throw new Error('ABORTA: a candidata da PEN-58 nao tem a linha NOMES, o marcador e os legados nao se leem');
const leCampoNomes = (chave) => {
  const m = linhaNomesPen58.match(new RegExp('(?:^| )' + chave + '=([^ ]+)'));
  return m ? m[1] : null;
};
const MARCADOR_PEN58 = leCampoNomes('marcador_novo');
const LEGADOS_PEN58 = String(leCampoNomes('valores_legados_mantidos') || '').split(',').filter(Boolean);
if (!MARCADOR_PEN58 || LEGADOS_PEN58.length !== 4) throw new Error('ABORTA: a linha NOMES da PEN-58 devolve marcador=' + MARCADOR_PEN58 + ' legados=' + LEGADOS_PEN58.length + ' — a leitura falhou');
const DOMINIO_ESPERADO = [MARCADOR_PEN58].concat(LEGADOS_PEN58);
const arrayDaRestricao = (textoPen58.match(/ADD CONSTRAINT bfr_municipal_access_grants_municipal_role_check\s+CHECK \(\(municipal_role = ANY \(ARRAY\[([^\]]+)\]\)\)\)/) || [])[1];
if (!arrayDaRestricao) throw new Error('ABORTA: o ADD CONSTRAINT vivo nao se leu da candidata da PEN-58');
const DOMINIO_LIDO_DA_DDL = (arrayDaRestricao.match(/'([^']+)'/g) || []).map((s) => s.slice(1, -1));
if (!DOMINIO_LIDO_DA_DDL.length) throw new Error('ABORTA: o ARRAY da restricao da PEN-58 nao devolveu valor nenhum');
// fixtures dos dois leitores novos: cada um tem de discriminar a entrada a que falta o campo que le
const FIX_NOMES_SEM_MARCADOR = ('-- NOMES: valores_legados_mantidos=a,b,c,d restricao=r mesa=m ordem_viva=o').match(/(?:^| )marcador_novo=([^ ]+)/);
const FIX_ARRAY_SEM_ADD_CONSTRAINT = String("  CHECK ((municipal_role = ANY (ARRAY['a'::text])));").match(/ADD CONSTRAINT bfr_municipal_access_grants_municipal_role_check\s+CHECK \(\(municipal_role = ANY \(ARRAY\[([^\]]+)\]\)\)\)/);
if (FIX_NOMES_SEM_MARCADOR !== null || FIX_ARRAY_SEM_ADD_CONSTRAINT !== null) throw new Error('ABORTA: os leitores da candidata da PEN-58 nao discriminam uma entrada sem o campo que leem');

// ---- 2) a identidade do ar, lida do diario de publicacao mais recente --------------------------------------
const diarios = readdirSync(REPO + '/evidence')
  .filter((f) => /^p\d+-diario-de-publicacao-.*\.json$/.test(f))
  .map((f) => ({ f, m: statSync(REPO + '/evidence/' + f).mtimeMs }))
  .sort((a, b) => b.m - a.m);
if (!diarios.length) throw new Error('ABORTA: nao ha diario de publicacao em evidence/ — a identidade do ar nao se supoe');
const F_DIARIO = diarios[0].f;
const diario = JSON.parse(readFileSync(REPO + '/evidence/' + F_DIARIO, 'utf8'));
const URL_AR = diario.deploy && diario.deploy.url;
const ESPERA = diario.conferencia_no_ar || {};
if (!URL_AR || !ESPERA.shell_md5) throw new Error('ABORTA: o diario ' + F_DIARIO + ' nao tem deploy.url/conferencia_no_ar.shell_md5');
const rShell = await fetch(URL_AR + '/', { headers: { 'Cache-Control': 'no-cache' }, signal: AbortSignal.timeout(30000) });
if (rShell.status !== 200) throw new Error('ABORTA: o ar respondeu ' + rShell.status + ' ao shell — nada a medir');
const bytesAr = Buffer.from(await rShell.arrayBuffer());
const MD5_AR = md5(bytesAr);
if (MD5_AR !== ESPERA.shell_md5) throw new Error('ABORTA: o ar tem md5 ' + MD5_AR + ' e o diario ' + F_DIARIO + ' prega ' + ESPERA.shell_md5 + ' — nao se conta nada sobre um ar que nao e o registado');

// ---- 3) os dois feixes, escolhidos por md5 e nao por nome lembrado -----------------------------------------
const pastaComMd5DoAr = [];
for (const pasta of readdirSync(REPO)) {
  for (const sub of ['', '/public']) {
    const f = REPO + '/' + pasta + sub + '/index.html';
    if (!/^(bfr-candidata|worker-deploy)/.test(pasta) || !existsSync(f)) continue;
    if (md5(readFileSync(f)) === MD5_AR) pastaComMd5DoAr.push((pasta + sub + '/index.html').replace(/^\//, ''));
  }
}
if (pastaComMd5DoAr.length !== 1) throw new Error('ABORTA: ' + pastaComMd5DoAr.length + ' ficheiros em disco com o md5 do ar — a fonte das linhas tem de ser uma');
const F_AR = pastaComMd5DoAr[0];
const F_BASE = 'app/index.html';
const textoAr = readFileSync(REPO + '/' + F_AR, 'utf8');
const bytesBase = readFileSync(REPO + '/' + F_BASE);
const textoBase = bytesBase.toString('utf8');
const linhasAr = textoAr.split('\n');
const linhasBase = textoBase.split('\n');
if (Buffer.byteLength(textoAr) !== bytesAr.length) throw new Error('ABORTA: o ficheiro do disco citado nao tem os bytes do ar');

const ocorrencias = (texto, agulha) => {
  const pos = [];
  let desde = 0;
  for (;;) {
    const j = texto.indexOf(agulha, desde);
    if (j < 0) break;
    const ate = texto.slice(0, j);
    let linha = 1;
    for (let k = 0; k < ate.length; k++) if (ate[k] === '\n') linha++;
    pos.push({ offset: j, linha, coluna: j - (ate.lastIndexOf('\n') + 1) + 1 });
    desde = j + agulha.length;
  }
  return pos;
};
const cargosAr = lePares(textoAr, ANCORA_CARGOS);
const cargosBase = lePares(textoBase, ANCORA_CARGOS);
if (!cargosAr.length || !cargosBase.length) throw new Error('ABORTA: a lista de cargos nao se leu num dos feixes (ar=' + cargosAr.length + ' base=' + cargosBase.length + ')');
const rotulosAr = cargosAr.map((c) => c.rotulo);
const duplicadosNoAr = rotulosAr.filter((r, i) => rotulosAr.indexOf(r) !== i);

// ---- 4) o banco por tras das opcoes ------------------------------------------------------------------------
const MESA = 'bfr_municipal_access_grants';
const restricoes = await q("select conname as nome, pg_get_constraintdef(oid) as def from pg_constraint where conrelid = " + aspasSimples('public.' + MESA) + "::regclass order by 1");
const restricaoRole = restricoes.find((r) => r.def.includes('municipal_role'));
const dominioDoBanco = restricaoRole ? (String(restricaoRole.def).match(/'([^']+)'/g) || []).map((s) => s.slice(1, -1)).filter((v) => v !== 'text') : [];
const restricaoEstado = restricoes.find((r) => r.def.includes('status'));
const mesasMunicipio = (await q("select tablename as t from pg_tables where schemaname='public' and tablename like '%municipalities%' order by 1")).map((r) => r.t);
if (mesasMunicipio.length !== 1) throw new Error('ABORTA: ' + mesasMunicipio.length + ' mesas de municipios no catalogo — o alvo nao se escolhe por memoria');
const MUN = mesasMunicipio[0];
const temMunicipalidadeNasEscolas = (await q("select column_name as c from information_schema.columns where table_schema='public' and table_name='schools' and column_name='municipality_id'")).length;
const municipios = await q("select m.id, m.name, m.uf, m.created_at, (select count(*)::text from public.schools s where s.municipality_id = m.id) as escolas, (select count(*)::text from public." + MESA + " g where g.municipality_id = m.id) as concessoes from public." + MUN + " m order by m.created_at");
const linhasMesa = Number((await q("select count(*)::text as n from public." + MESA))[0].n);
const concessoes = await q("select g.id, g.profile_id, g.municipality_id, g.municipal_role, g.status, g.granted_at, g.granted_by, (select p.email from public.profiles p where p.id = g.profile_id) as email_recebedor from public." + MESA + " g order by g.granted_at");
const colunasHist = (await q("select column_name as c from information_schema.columns where table_schema='public' and table_name=" + aspasSimples(MESA_HISTORICO) + " order by ordinal_position")).map((r) => r.c);
if (!colunasHist.length) throw new Error('ABORTA: a mesa de historico ' + MESA_HISTORICO + ' lida da DDL nao tem colunas no catalogo — o nome nao bate');
const temLigacao = colunasHist.includes('anterior_hash') && colunasHist.includes('registro_hash');
const historico = temLigacao
  ? await q("select count(*)::text as linhas, count(anterior_hash)::text as com_anterior, count(registro_hash)::text as com_registro, count(distinct profile_id)::text as contas from public." + MESA_HISTORICO)
  : await q("select count(*)::text as linhas, '0' as com_anterior, '0' as com_registro, count(distinct profile_id)::text as contas from public." + MESA_HISTORICO);
const contas = await q("select id, email, role from public.profiles order by created_at");
const porPapel = contas.reduce((a, c) => { a[c.role] = (a[c.role] || 0) + 1; return a; }, {});
const idsDasContas = new Set(contas.map((c) => c.id));
const papeisDoDominio = (await q("select e.enumlabel as r from pg_type t join pg_enum e on e.enumtypid = t.oid join pg_namespace n on n.oid = t.typnamespace where n.nspname='public' and t.typname='account_role' order by e.enumsortorder")).map((r) => r.r);
const col = await q("select grantee, privilege_type, column_name as c from information_schema.column_privileges where table_schema='public' and table_name='profiles' and privilege_type in ('INSERT','UPDATE') order by grantee, privilege_type, c");
const grausPor = {};
for (const r of col) { const k = r.grantee + '/' + r.privilege_type; (grausPor[k] = grausPor[k] || []).push(r.c); }
const COL_SIG = new Map();
for (const k of ['authenticated/UPDATE', 'authenticated/INSERT']) {
  if (!grausPor[k]) throw new Error('ABORTA: o catalogo nao devolveu ' + k + ' — sem lista lida nao ha eixo de escritura a assinar: ' + Object.keys(grausPor).sort().join(','));
  COL_SIG.set(k, grausPor[k].slice().sort());
}
const polProfiles = await q("select policyname as nome, cmd, roles::text as papeis, qual, with_check from pg_policies where schemaname='public' and tablename='profiles' order by cmd,1");
const politicasDeInsert = polProfiles.filter((p) => p.cmd === 'INSERT');
const funcoes = await q("select p.proname as nome, p.prosrc as corpo from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in ('bfr_has_municipal_grant','bfr_is_municipal_authority','bfr_is_platform_admin') order by 1");
const corpoDe = Object.fromEntries(funcoes.map((f) => [f.nome, String(f.corpo)]));
const NECESSARIAS = ['bfr_has_municipal_grant', 'bfr_is_municipal_authority', 'bfr_is_platform_admin'];
const queFaltam = NECESSARIAS.filter((n) => !corpoDe[n]);
if (queFaltam.length) throw new Error('ABORTA: sem corpo lido do catalogo nao ha porta a medir: ' + queFaltam.join(','));
const contaPalavra = (txt, p) => (String(txt).match(new RegExp('\\b' + p + '\\b', 'g')) || []).length;
const pontesEmailConcessao = await q("select p.proname as nome from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.prosrc like '%bfr_municipal_access_grants%' and p.prosrc like '%email%' order by 1");

// ---- 5) as medilhas dos feixes ------------------------------------------------------------------------------
const mede = (agulha) => ({ no_ar: ocorrencias(textoAr, agulha).length, na_base: ocorrencias(textoBase, agulha).length, posicoes: ocorrencias(textoAr, agulha).slice(0, 6) });
const porSintetica = Object.fromEntries(SINTETICAS.map((s) => [s.codigo, { rotulo: mascara(s.rotulo), codigo: mede(s.codigo), rotulo: mede(s.rotulo) }]));
const colidentes = SINTETICAS.map((s) => ({ rotulo: mascara(s.rotulo), na_base: mede(s.rotulo).na_base, no_ar: mede(s.rotulo).no_ar })).filter((r) => r.na_base > 0);
const posDoInicio = ocorrencias(textoAr, MARCADORES[0])[0];
const posDoFim = ocorrencias(textoAr, MARCADORES[1])[0];
const posDoMolde = ocorrencias(textoAr, MOLDE_AGULHA);
const posDoSeparadorSozinho = ocorrencias(textoAr, SEPARADOR).length;
const moldeDentroDaRegiao = posDoMolde.filter((p) => posDoInicio && posDoFim && p.offset > posDoInicio.offset && p.offset < posDoFim.offset).length;

// ---- 6) o corpo do registo, antes dos portoes, para a régua da mascara julgar o texto escrito ---------------
const registo = {
  tipo: 'censo_das_opcoes_de_area',
  peca: 'scripts/p286-censo-das-opcoes-no-ar-e-das-linhas-vivas.mjs',
  veredito: 'a definir pelos portoes',
  pedido_do_dono: 'retirar as opcoes de area inventadas e os registros de teste, manter os cargos originais, autorizar a area municipal por email',
  ar: { url: URL_AR, shell_md5: MD5_AR, shell_bytes: bytesAr.length, linhas: linhasAr.length, fonte_no_disco: F_AR, diario: F_DIARIO, bytes_declados_no_diario: ESPERA.shell_bytes },
  base: { ficheiro: F_BASE, bytes: bytesBase.length, md5: md5(bytesBase), linhas: linhasBase.length },
  produtor: { ficheiro: F_PRODUTOR, md5: md5(Buffer.from(textoProdutor)), pares: SINTETICAS.map((s) => s.codigo), separador_bytes: Buffer.byteLength(SEPARADOR), marcadores: MARCADORES, ddl_do_historico: F_HISTORICO_DDL, mesa_de_historico_lida_da_ddl: MESA_HISTORICO },
  cargos: { no_ar: cargosAr.length, na_base: cargosBase.length, identicos_entre_feixes: JSON.stringify(cargosAr) === JSON.stringify(cargosBase), duplicados_no_ar: duplicadosNoAr, no_dominio_do_banco: papeisDoDominio.length, lista: cargosAr },
  opcoes_sinteticas: porSintetica,
  colisoes_de_rotulo: colidentes,
  etiqueta_composta: { no_ar: posDoMolde.length, na_base: ocorrencias(textoBase, MOLDE_AGULHA).length, dentro_da_regiao_injetada: moldeDentroDaRegiao, posicoes: posDoMolde.slice(0, 6), separador_sozinho_no_ar: posDoSeparadorSozinho, regiao: { inicio: posDoInicio, fim: posDoFim } },
  banco: {
    municipios: municipios.map((m) => ({ id: m.id, nome: mascara(m.name), uf: m.uf, escolas: m.escolas, concessoes: m.concessoes, marcada_para_limpeza: (String(m.name).match(/fixture|apagar|teste|test/gi) || []).length })),
    mesa_das_concessoes: { nome: MESA, linhas: linhasMesa, restricao_de_papel: restricaoRole ? restricaoRole.nome : null, dominio_lido_do_banco: dominioDoBanco, restricao_de_estado: restricaoEstado ? restricaoEstado.nome : null, restricoes_lidas: restricoes.length },
    concessoes: concessoes.map((c) => ({ id: c.id, papel_municipal: c.municipal_role, estado: c.status, municipio: c.municipality_id, conta: c.profile_id, quem_concedeu: c.granted_by, quando: c.granted_at, recebedor: { dominio: String(c.email_recebedor || '').split('@')[1] || null, comprimento: String(c.email_recebedor || '').length, md5_12: c.email_recebedor ? md5(c.email_recebedor).slice(0, 12) : null } })),
    historico: { mesa: MESA_HISTORICO, colunas: colunasHist, linhas: historico[0].linhas, com_ligacao_anterior: historico[0].com_anterior, com_registros: historico[0].com_registro, contas: historico[0].contas, coluna_de_ligacao_viva: temLigacao },
    contas: { total: contas.length, por_papel: porPapel },
    graus_de_escrita_em_contas: grausPor,
    politicas_de_contas: polProfiles.map((p) => ({ nome: p.nome, cmd: p.cmd, papeis: p.papeis })),
    politicas_de_insert_de_contas: politicasDeInsert.length,
    funcoes_da_porta: Object.fromEntries(NECESSARIAS.map((k) => [k, { bytes: corpoDe[k].length, ocorrencias_de_papel: contaPalavra(corpoDe[k], 'role'), ocorrencias_de_email: contaPalavra(corpoDe[k], 'email'), menciona_a_mesa: corpoDe[k].includes(MESA) }])),
    funcoes_que_juntam_email_a_concessao: pontesEmailConcessao.map((f) => f.nome),
    coluna_municipio_nas_escolas: temMunicipalidadeNasEscolas,
  },
  o_que_prova: 'no instante da corrida, sobre o feixe servido cuja identidade foi conferida com o diario antes de contar: os ' + cargosAr.length + ' cargos do ar sao os mesmos ' + cargosBase.length + ' da base e os dois batem com o dominio do banco, as ' + SINTETICAS.length + ' opcoes que o dono recusou valem zero no ar e zero na base, a etiqueta composta nao existe em nenhum dos dois feixes, os marcadores do bloco injetado continuam um no ar e zero na base, o dominio vivo do papel municipal e o do produtor mais o marcador neutro lido da candidata da PEN-58, e a porta de autoridade municipal le a mesa de concessoes sem consultar papel nem endereco eletronico',
  o_que_NAO_prova: 'que a area funciona para uma conta autenticada (zero cadeias vivas nesta ronda), que o RLS recusa a insercao em contas na pratica — medido no catalogo como ' + politicasDeInsert.length + ' politicas de INSERT, sem toque de browser —, nem que o registro marcado para limpeza pode ser apagado sem tocar em dados legítimos: a limpeza e uma DELETE linha a linha e pede OK literal do dono',
  o_que_este_verde_nao_autoriza: ['escrever o feixe corrigido no ar', 'aplicar DDL de dominio', 'DELETE de municipio, concessao ou historico', 'publicar', 'mint ou rotacao de credenciais', 'git push'],
  instrumento: { ficheiro: 'scripts/p286-censo-das-opcoes-no-ar-e-das-linhas-vivas.mjs', emissor_bytes: 0, emissor_md5: 'a definir' },
  sufixo: SUF,
  consultas_de_leitura: leituras,
  chamadas_de_escrita: escritasTentadas,
  portoes: [], vermelhos: [], em: new Date().toISOString(),
};

// ---- 7) os portoes ---------------------------------------------------------------------------------------
const falhas = [];
const gate = (nome, obtido, esperado, detalhe) => {
  const verde = JSON.stringify(obtido) === JSON.stringify(esperado);
  if (!verde) falhas.push(nome);
  return { nome, verde, obtido, esperado, detalhe };
};
const textoSerializado = JSON.stringify(registo);
const portoes = [
  gate('a_identidade_do_ar_confere_com_o_diario_antes_de_contar', [MD5_AR, bytesAr.length], [ESPERA.shell_md5, ESPERA.shell_bytes], { diario: F_DIARIO, url: URL_AR, ficheiro_no_disco: F_AR, linhas: linhasAr.length }),
  gate('as_agulhas_vem_do_produtor_e_o_leitor_discrimina', [SINTETICAS.length, MARCADORES.length, FIX_PARES_PARTIDOS.length], [4, 2, 1], { produtor: F_PRODUTOR, separador_bytes: Buffer.byteLength(SEPARADOR), ancora_cargos: ANCORA_CARGOS }),
  gate('nenhuma_opcao_sintetica_vive_no_ar_nem_na_base', SINTETICAS.map((s) => [porSintetica[s.codigo].codigo.no_ar, porSintetica[s.codigo].codigo.na_base]), SINTETICAS.map(() => [0, 0]), { por_codigo: Object.fromEntries(SINTETICAS.map((s) => [s.codigo, porSintetica[s.codigo].codigo.no_ar])), nota: 'a correcao do dono foi ao ar na v151: as quatro opcoes recusadas sao zero no feixe servido e zero na base, e o positivo deste portao e o feixe anterior (v149), onde cada uma valia 1' }),
  gate('os_cargos_batem_entre_base_ar_e_dominio_do_banco', [cargosAr.length, JSON.stringify(cargosAr.slice().map((c) => c.codigo).sort()) === JSON.stringify(cargosBase.slice().map((c) => c.codigo).sort()), JSON.stringify(cargosAr.map((c) => c.codigo).slice().sort()), duplicadosNoAr.length], [15, true, JSON.stringify(papeisDoDominio.slice().sort()), 0], { ar: cargosAr.length, base: cargosBase.length, dominio: papeisDoDominio.length }),
  gate('os_marcadores_do_bloco_injetado_sao_um_no_ar_e_zero_na_base', MARCADORES.map((m) => [mede(m).no_ar, mede(m).na_base]), [[1, 0], [1, 0]], { marcadores: MARCADORES, excisao_possivel: true }),
  gate('a_etiqueta_composta_nao_existe_no_ar_nem_na_base', [posDoMolde.length, moldeDentroDaRegiao, ocorrencias(textoBase, MOLDE_AGULHA).length], [0, 0, 0], { posicoes: posDoMolde, regiao: [posDoInicio, posDoFim], separador_sozinho_no_ar: posDoSeparadorSozinho, nota: 'a agulha e a expressao inteira lida do produtor, porque o separador a solo vive noutras paginas do app; os marcadores do bloco continuam no ar e tem portao proprio, mas o molde que compunha cargo com area saiu com a v151' }),
  gate('a_colisao_de_rotulo_e_medida_e_a_lista_de_exame_e_completa', [SINTETICAS.length, colidentes.map((r) => [r.na_base > 0, r.no_ar - r.na_base])], [4, [[true, 0]]], { colidentes: colidentes.map((r) => r.rotulo), nota: 'o unico rotulo que ja existia na base volta a ter no ar tantas ocorrencias quantas tem na base — a copia injetada saiu; imprime-se vazio se nao houver colisao' }),
  gate('o_dominio_do_banco_e_o_do_produtor_mais_o_marcador_da_pen58', [dominioDoBanco.slice().sort(), restricaoEstado ? 'sim' : 'nao'], [DOMINIO_ESPERADO.slice().sort(), 'sim'], { restricao: restricaoRole ? restricaoRole.nome : null, banco: dominioDoBanco, produtor: SINTETICAS.map((s) => s.codigo), marcador_lido_da_candidata: MARCADOR_PEN58, candidata: F_PEN58_DDL, nota: 'a PEN-58 foi aplicada com OK literal em 03/12, pelo que o dominio vivo tem os quatro valores legados mais o marcador neutro; o esperado le-se da linha NOMES da candidata versionada, nunca se digita' }),
  gate('a_candidata_da_pen58_e_internamente_coerente', [DOMINIO_LIDO_DA_DDL.slice().sort(), LEGADOS_PEN58.slice().sort()], [DOMINIO_ESPERADO.slice().sort(), SINTETICAS.map((s) => s.codigo).slice().sort()], { linha_nomes: linhaNomesPen58.trim().slice(0, 180), array_da_restricao: DOMINIO_LIDO_DA_DDL, nota: 'dois eixos: o ARRAY do ADD CONSTRAINT tem de ser o conjunto que a propria linha NOMES declara, e os legados que ela mantem tem de ser os quatro pares que o produtor escreve — o positivo de cada eixo e uma candidata editada por metade' }),
  gate('as_linhas_vivas_batem_com_os_censos', [concessoes.length, linhasMesa, Number(historico[0].linhas) >= Number(linhasMesa)], [linhasMesa, linhasMesa, true], { municipios: municipios.length, historico: historico[0].linhas, ligacoes: historico[0].com_ligacao_anterior, registros_hash: historico[0].com_registros }),
  gate('nenhuma_concessao_aponta_para_conta_inexistente', concessoes.filter((c) => !idsDasContas.has(c.profile_id)).map((c) => c.id), [], { contas: contas.length, papeis: porPapel, municipios: municipios.map((m) => mascara(m.name)) }),
  gate('nenhum_endereco_eletronico_cru_sai_no_registo', [/@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/.test(textoSerializado), /\beyJ[A-Za-z0-9_-]{8,}/.test(textoSerializado), pontesEmailConcessao.length], [false, false, 0], { nota: 'nenhuma funcao do esquema junta um endereco eletronico a uma concessao — e exatamente o critério que o dono pede' }),
  gate('a_porta_municipal_decide_por_concessao_e_nao_por_papel', ['role', 'email'].map((p) => contaPalavra(corpoDe['bfr_has_municipal_grant'], p)), [0, 0], { le_a_mesa: corpoDe['bfr_has_municipal_grant'].includes(MESA), autoridade_chama_a_funcao: corpoDe['bfr_is_municipal_authority'].includes('bfr_has_municipal_grant'), ocorrencias_de_papel_no_predicado_admin: contaPalavra(corpoDe['bfr_is_platform_admin'], 'role') }),
  gate('depois_da_pen55_papel_e_endereco_nao_sao_escreviveis_por_authenticated', [COL_SIG.get('authenticated/UPDATE').filter((c) => c === 'role' || c === 'email'), COL_SIG.get('authenticated/UPDATE').length > 0 ? 'sim' : 'nao', COL_SIG.get('authenticated/INSERT').filter((c) => c === 'role' || c === 'email').length, politicasDeInsert.length], [[], 'sim', 2, 0], { update_colunas_lidas: COL_SIG.get('authenticated/UPDATE'), nota: 'eixo 1 = as duas colunas que dariam autoridade por edicao nao estao no UPDATE; o 3 e o controlo de que o mesmo filtro sabe devolver duas, lido do INSERT da mesma consulta; o 4 e o que torna o grau de INSERT inerte. Medido no catalogo, nao testado em vivo.' }),
  gate('zero_escrita_nesta_peca', escritasTentadas, 0, { consultas_de_leitura: leituras, chamadas_http: 1 }),
];
const eu = readFileSync(new URL(import.meta.url), 'utf8');
registo.veredito = falhas.length ? 'P286_CENSO_VERMELHO ' + falhas.length + '/' + portoes.length + ' falhas=' + falhas.join(',') : 'P286_CENSO_MEDIDO ' + portoes.length + '/0';
registo.instrumento = { ficheiro: 'scripts/p286-censo-das-opcoes-no-ar-e-das-linhas-vivas.mjs', emissor_bytes: Buffer.byteLength(eu), emissor_md5: md5(Buffer.from(eu)), produtor_md5: md5(Buffer.from(textoProdutor)) };
registo.portoes = portoes;
registo.vermelhos = falhas;
const serializadoFinal = JSON.stringify(registo, null, 2);
if (/@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/.test(serializadoFinal)) throw new Error('ABORTA: o registo vai sair com um endereco eletronico cru');
writeFileSync(OUT, serializadoFinal);
console.log(registo.veredito + ' · cargos=' + cargosAr.length + '/' + cargosBase.length + '/' + papeisDoDominio.length + ' sinteticas=' + SINTETICAS.length + ' composta_no_ar=' + posDoMolde.length + ' composta_na_base=' + ocorrencias(textoBase, MOLDE_AGULHA).length);
console.log('P286_BANCO municipios=' + municipios.length + ' concessoes=' + linhasMesa + ' historico=' + historico[0].linhas + ' contas=' + contas.length + ' politicas_insert_contas=' + politicasDeInsert.length + ' pontes_email=' + pontesEmailConcessao.length + ' colidentes=' + colidentes.length);
if (falhas.length) process.exitCode = 1;
