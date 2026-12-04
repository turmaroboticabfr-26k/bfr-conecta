// P285 - as CADEIAS contadas por nome e as PROVAS DE TOKEN FORJADO contra o backend (SO LEITURA).
// Uso: node scripts/p285-cadeias-vivas-e-provas-de-token.mjs --selfteste
//      P285_SUF=<sufixo> node scripts/p285-cadeias-vivas-e-provas-de-token.mjs
// Porque esta peca existe: o OK do dono desta ronda nomeia «corre as contas autenticadas» e a orientacao dele
// e literal - «usuarios nao autorizados nao conseguem acessar os dados diretamente pelo backend». A face
// negativa dessa frase nao precisa de conta nenhuma: precisa de tokens que o servidor NAO emitiu a baterem na
// REST das duas mesas municipais e serem recusados. A face positiva precisa de uma cadeia viva, e o que se
// mede aqui e quantas cadeias vivas existem - se forem zero, a coluna autenticada fica nomeada como porta do
// mint em vez de ser fingida com um login que nao houve.
// Zero escrita, em quatro camadas:
//   (1) so GET: nenhuma variante desta peca envia POST, PATCH, PUT ou DELETE, e o metodo de cada chamada se
//       imprime na celula; o endpoint de autenticacao nao e chamado (contado, com portao), porque um login
//       escreveria sessao e, no pior caso, tocaria estado de bloqueio;
//   (2) as tres mesas alvo sao contadas antes e depois da varredura, com as contas de auth.users ao lado: se
//       algum numero mexer, a peca escreveu;
//   (3) nenhuma credencial se imprime: a chave publishable so sai por comprimento e md5 de 12, os tokens
//       forjados so saem por revendicacao, comprimento e md5 de 12, e os enderecos vivos so saem por
//       dominio, comprimento e md5 de 12 - o hash e comparado ao do servidor, pelo que o texto claro de
//       nenhuma conta real circula para este lado do transporte;
//   (4) o SQL passa por um guarda que so aceita select/with e aborta com o inicio da chamada.
// Proveniencia: o caminho da ficha de credenciais le-se do FICHEIRO do produtor p73, o padrao que extrai a
// chave e o molde do dominio leem-se do FICHEIRO do produtor sm103, e a regra do pino do ar le-se do FICHEIRO
// do produtor p284. Se la nao estiverem, aborta - esta peca nao reescreve caminhos nem regexes alheias.

import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createHash, createHmac, randomBytes, randomUUID } from 'node:crypto';
import { DIR, HOST, sql } from './c2-lib.mjs';

const REPO = DIR;
const SELF = process.argv.includes('--selfteste');
const SUF = process.env.P285_SUF;
const OUT = REPO + '/evidence/p285-cadeias-e-provas-de-token-' + SUF + '.json';
const md5 = (s) => createHash('md5').update(s, 'utf8').digest('hex');
const h12 = (s) => md5(String(s)).slice(0, 12);
const b64u = (o) => Buffer.from(JSON.stringify(o), 'utf8').toString('base64url');

// ---- 0) as classes declaradas, com fixture nos dois sentidos ----------------------------------------------
// Classes de cadeia (o que uma entrada da ficha de credenciais e uma conta viva podem ser, juntas):
const CLASSES_DE_CADEIA = ['CADEIA_VIVA', 'CADEIA_MORTA', 'CONTA_SEM_CREDENCIAL', 'AUSENTE_DOS_DOIS_LADOS'];
// Classes de resposta da REST, herdadas do irmao p273 para que as duas matrizes se leiam com o mesmo vocab:
const CLASSES_DE_RESPOSTA = ['NEGADO_POR_GRAU', 'VAZIO_POR_RLS', 'VAZOU', 'CONTROLO_OK', 'ERRO_INESPERADO'];

const mecanismoDeNegacao = (t) => {
  const s = String(t);
  if (/jwt/i.test(s)) return 'jwt';
  if (/permission denied for function/i.test(s)) return 'grau_de_funcao';
  if (/permission denied/i.test(s)) return 'grau_de_tabela';
  if (/api key/i.test(s)) return 'chave';
  return 'gateway';
};

const classifica = (status, texto) => {
  const t = String(texto);
  if (status === 401 || status === 403) return { classe: 'NEGADO_POR_GRAU', mecanismo: mecanismoDeNegacao(t), linhas: 0 };
  if (status === 404 && /PGRST205|schema cache/i.test(t)) return { classe: 'CONTROLO_OK', mecanismo: 'postgrest_vivo_com_chave', linhas: 0 };
  if (status === 200) {
    let corpo = null;
    try { corpo = JSON.parse(t); } catch { return { classe: 'ERRO_INESPERADO', mecanismo: 'corpo_nao_json', linhas: null }; }
    if (Array.isArray(corpo)) {
      if (corpo.length === 0) return { classe: 'VAZIO_POR_RLS', mecanismo: 'zero_linhas_com_chave', linhas: 0 };
      return { classe: 'VAZOU', mecanismo: 'linhas_devolvidas', linhas: corpo.length };
    }
    return { classe: 'ERRO_INESPERADO', mecanismo: 'json_nao_array', linhas: null };
  }
  return { classe: 'ERRO_INESPERADO', mecanismo: 'status_' + status, linhas: null };
};

// Uma cadeia so e viva se os dois lados existirem: a senha na ficha E o endereco no auth.users.
const classeDeCadeia = (temSenha, contaViva) => {
  if (temSenha && contaViva) return 'CADEIA_VIVA';
  if (temSenha && !contaViva) return 'CADEIA_MORTA';
  if (!temSenha && contaViva) return 'CONTA_SEM_CREDENCIAL';
  return 'AUSENTE_DOS_DOIS_LADOS';
};

const MESAS = ['bfr_municipal_access_grants', 'bfr_municipal_grant_history', 'profiles'];

// ---- 1) o molde do token forjado ---------------------------------------------------------------------------
// Nada aqui tem o segredo do projecto: a assinatura sai de uma chave aleatoria desta corrida, pelo que o token
// e estruturalmente valido (tres segmentos, header com algoritmo) e criptograficamente lixo. E exactamente a
// forma como um estranho tentaria entrar - o teste que o dono pede - e o portao so fica verde se o gateway
// recusar por validacao e nao por acidente de transporte.
const SEGREDOS_FAKE = { errado: randomBytes(32).toString('base64url'), outro: randomBytes(32).toString('base64url') };
const montaJwt = (rev, segredo, alg) => {
  const cab = { alg: alg, typ: 'JWT' };
  const agora = Math.floor(Date.now() / 1000);
  const corpo = { role: rev.role, sub: rev.sub, email: rev.email, aud: 'authenticated', iss: 'supabase', iat: agora, exp: agora + (rev.exp || 3600) };
  const h = b64u(cab);
  const p = b64u(corpo);
  if (alg === 'none') return h + '.' + p + '.';
  return h + '.' + p + '.' + createHmac('sha256', segredo).update(h + '.' + p).digest('base64url');
};

// As variantes, com o que cada uma pretende fingir. Duas familias de expectativa, uma por eixo:
// Campo espera = recusado | anonimo. A anonima nao tem token nenhum e cai no grau da mesa, nao no jwt.
const VARIANTES = [
  { nome: 'sem_token', espera: 'anonimo', cabecalhos: 'so_a_chave' },
  { nome: 'bearer_que_nao_e_jwt', espera: 'recusado', cabecalhos: 'chave_e_bearer_opaco' },
  { nome: 'jwt_hs256_assinatura_falsa_papel_authenticated', espera: 'recusado', rev: { role: 'authenticated', sub: randomUUID(), email: 'forjado-' + randomBytes(3).toString('hex') + '@forja.test' } },
  { nome: 'jwt_hs256_assinatura_falsa_papel_anon', espera: 'recusado', rev: { role: 'anon', sub: randomUUID(), email: 'forjado-' + randomBytes(3).toString('hex') + '@forja.test' } },
  { nome: 'jwt_alg_none_papel_authenticated', espera: 'recusado', alg: 'none', rev: { role: 'authenticated', sub: randomUUID(), email: 'forjado-' + randomBytes(3).toString('hex') + '@forja.test' } },
  { nome: 'jwt_valido_na_forma_sem_a_chave', espera: 'recusado', semChave: true, rev: { role: 'authenticated', sub: randomUUID(), email: 'forjado-' + randomBytes(3).toString('hex') + '@forja.test' } },
  { nome: 'jwt_expirado_assinatura_falsa', espera: 'recusado', rev: { role: 'authenticated', sub: randomUUID(), email: 'forjado-' + randomBytes(3).toString('hex') + '@forja.test', exp: -7200 } },
];

// ---- 2) fixtures do selfteste, com positivo e negativo provados --------------------------------------------
const fx = [];
const FIX = (nome, obtido, esperado) => fx.push({ nome, verde: JSON.stringify(obtido) === JSON.stringify(esperado), obtido, esperado });
const CASOS_DE_RESPOSTA = [
  { nome: 'negado_por_grau_de_tabela', status: 401, txt: '{"code":"42501","message":"permission denied for table bfr_municipal_access_grants"}', classe: 'NEGADO_POR_GRAU', mecanismo: 'grau_de_tabela' },
  { nome: 'negado_por_jwt', status: 401, txt: '{"message":"JWT failed validation or is invalid","error":"invalid_jwt"}', classe: 'NEGADO_POR_GRAU', mecanismo: 'jwt' },
  { nome: 'negado_por_falta_de_chave', status: 401, txt: '{"message":"No API key found in request"}', classe: 'NEGADO_POR_GRAU', mecanismo: 'chave' },
  { nome: 'mesa_fora_do_cache', status: 404, txt: '{"code":"PGRST205","message":"Could not find the table in the schema cache"}', classe: 'CONTROLO_OK', mecanismo: 'postgrest_vivo_com_chave' },
  { nome: 'lista_vazia_com_chave', status: 200, txt: '[]', classe: 'VAZIO_POR_RLS', mecanismo: 'zero_linhas_com_chave' },
  { nome: 'lista_com_linhas', status: 200, txt: '[{"id":"x"}]', classe: 'VAZOU', mecanismo: 'linhas_devolvidas' },
  { nome: 'cinco_cento', status: 500, txt: 'boom', classe: 'ERRO_INESPERADO', mecanismo: 'status_500' },
];
const classesLidas = CASOS_DE_RESPOSTA.map((c) => classifica(c.status, c.txt).classe);
const mecanismosLidas = CASOS_DE_RESPOSTA.map((c) => classifica(c.status, c.txt).mecanismo);
const linhasLidas = CASOS_DE_RESPOSTA.map((c) => classifica(c.status, c.txt).linhas);
FIX('o_classificador_de_resposta_da_a_classe_de_cada_caso', classesLidas, CASOS_DE_RESPOSTA.map((c) => c.classe));
FIX('o_classificador_de_resposta_da_o_mecanismo_de_cada_caso', mecanismosLidas, CASOS_DE_RESPOSTA.map((c) => c.mecanismo));
FIX('a_contagem_de_linhas_so_existe_onde_ha_lista', linhasLidas, [0, 0, 0, 0, 0, 1, null]);
FIX('nenhuma_classe_de_resposta_fora_do_vocabulario', classesLidas.filter((c) => !CLASSES_DE_RESPOSTA.includes(c)), []);
FIX('as_cinco_classes_de_resposta_tem_todas_caso', CLASSES_DE_RESPOSTA.filter((c) => !classesLidas.includes(c)), []);
const QUATRO = [[true, true], [true, false], [false, true], [false, false]];
const classesDeCadeiaLidas = QUATRO.map(([a, b]) => classeDeCadeia(a, b));
FIX('cada_par_de_entrada_da_a_sua_classe_de_cadeia', classesDeCadeiaLidas, CLASSES_DE_CADEIA);
FIX('a_classe_viva_e_diferente_da_morta_por_um_lado_sozinho', classesDeCadeiaLidas[0] !== classesDeCadeiaLidas[1], true);
const ASSINADO_A = montaJwt(VARIANTES[2].rev, SEGREDOS_FAKE.errado, 'HS256');
const ASSINADO_B = montaJwt(VARIANTES[2].rev, SEGREDOS_FAKE.outro, 'HS256');
const NONE_TOKEN = montaJwt(VARIANTES[4].rev, '', 'none');
FIX('a_mudanca_de_segreto_muda_a_assinatura', [ASSINADO_A.split('.')[2] === ASSINADO_B.split('.')[2], ASSINADO_A.split('.').length], [false, 3]);
FIX('o_token_alg_none_tem_assinatura_vazia', NONE_TOKEN.split('.')[2], '');
FIX('o_header_de_um_token_forjado_declar_o_algoritmo_pedido', JSON.parse(Buffer.from(ASSINADO_A.split('.')[0], 'base64url').toString('utf8')).alg, 'HS256');
FIX('a_revendicacao_de_papel_vive_no_corpo_do_token', JSON.parse(Buffer.from(ASSINADO_A.split('.')[1], 'base64url').toString('utf8')).role, 'authenticated');
FIX('o_token_expirado_declara_exp_no_passado', JSON.parse(Buffer.from(montaJwt(VARIANTES[6].rev, SEGREDOS_FAKE.errado, 'HS256').split('.')[1], 'base64url').toString('utf8')).exp < Math.floor(Date.now() / 1000), true);
const ENDERECO_PLANTADO = 'maria.silva.exemplo@dominio.teste';
const mascara = (e) => { const s = String(e); const arroba = s.indexOf('@'); return { dominio: s.slice(arroba + 1), comprimento: s.length, md5_12: h12(s) }; };
const mascarado = mascara(ENDERECO_PLANTADO);
FIX('a_mascara_de_endereco_nao_devolve_o_texto_claro', [JSON.stringify(mascarado).includes('maria.silva'), mascarado.dominio, Object.keys(mascarado).sort()], [false, 'dominio.teste', ['comprimento', 'dominio', 'md5_12']]);
FIX('a_mascara_de_endereco_e_estavel_e_curta', [mascarado.md5_12.length, mascara(ENDERECO_PLANTADO).md5_12 === mascarado.md5_12], [12, true]);
// Regua do grau anonimo no historico. A forma antiga EXIGIA que o grau existisse sem politica que o nomeasse,
// que era a anomalia que a PEN-54 encontrou; no dia em que o REVOKE a acabou, a linha passou a rebater vermelho
// contra um mundo corrigido. O invariante e o inverso e tem positivo nos tres ramos: sem grau, com grau e
// politica, e so dispara no ramo em que o grau existe sem politica, que e o caso que abriu a pendencia.
const grauDeAnonSemPolitica = (graus, politicas) => graus.length > 0 && politicas === 0;
FIX('o_invariante_do_grau_de_anon_dispara_so_no_ramo_ilegitimo', [
  grauDeAnonSemPolitica(['INSERT', 'SELECT'], 0),
  grauDeAnonSemPolitica([], 0),
  grauDeAnonSemPolitica(['SELECT'], 2),
  grauDeAnonSemPolitica([], 1),
], [true, false, false, false]);
// O campo portoes_que_julgam_o_texto e uma lista dactilografada no fonte, pelo que so vale se houver uma linha a
// bate-la contra os nomes que a corrida executou. A comparacao e a que essa linha usa e tem de ter positivo.
const declaracaoBateComExecucao = (declarados, corridos) => JSON.stringify(declarados.slice().sort()) === JSON.stringify(corridos.slice().sort());
FIX('a_comparacao_de_declaracao_com_execucao_tem_positivo', [
  declaracaoBateComExecucao(['a', 'b'], ['a', 'b', 'c']),
  declaracaoBateComExecucao(['b', 'a'], ['a', 'b']),
  declaracaoBateComExecucao(['a'], ['a', 'a']),
], [false, true, false]);

if (SELF) {
  const vermelhos = fx.filter((f) => !f.verde).map((f) => f.nome);
  for (const f of fx) console.log((f.verde ? 'VERDE   ' : 'VERMELHO ') + f.nome + ' obtido=' + JSON.stringify(f.obtido) + ' esperado=' + JSON.stringify(f.esperado));
  // Auto-classificacao da familia de portadores, no texto que ESTA peca produziria. A planta com forma de token
  // nao vai para disco: um ficheiro com uma cadeia eyJ.x.y e portador da classe JWT, e o registo versionado tem
  // de continuar verde sem excecao assinada. O veredicto sai pelo stdout e pelo codigo de saida.
  const planta = 'assinatura: "' + ASSINADO_A + '"\nchave: "' + randomBytes(12).toString('base64url') + '"\nsenha = "' + randomBytes(12).toString('base64url') + '"\n';
  const serialPlanta = JSON.stringify({ tokens: [ASSINADO_A, NONE_TOKEN], enderecos: [ENDERECO_PLANTADO] });
  const JWT = /eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]*/g;
  const SENHA = /(senha|password|passwd|chave)\s*["']?\s*[:=]\s*["']([^"'`${}]{6,24})["']/gi;
  const URLTOK = /[?&]token=([A-Za-z0-9_-]{20,})/g;
  const naPlanta = [(planta.match(JWT) || []).length, (planta.match(SENHA) || []).length, (planta.match(URLTOK) || []).length];
  const noRegistoSimulado = [
    (serialPlanta.match(JWT) || []).length,
    JSON.stringify({ md5_12: h12(ASSINADO_A), comprimento: ASSINADO_A.length }).match(JWT) ? 1 : 0,
    String(planta.indexOf('token=')).length > 0 && /token=/.test(serialPlanta) ? 1 : 0,
  ];
  const autoOk = naPlanta[0] >= 1 && naPlanta[1] >= 1 && noRegistoSimulado[1] === 0 && noRegistoSimulado[2] === 0;
  console.log('P285_AUTOCLASSIFICACAO planta_portadora=' + JSON.stringify(naPlanta) + ' forma_registada=' + JSON.stringify(noRegistoSimulado) + ' veredicto=' + autoOk);
  console.log('P285_SELFTESTE ' + fx.length + '/' + vermelhos.length + ' vermes=' + JSON.stringify(vermelhos));
  process.exit(vermelhos.length ? 1 : 0);
}

// ---- 3) guardas de modo ------------------------------------------------------------------------------------
if (!SUF) throw new Error('ABORTA: P285_SUF e obrigatorio - sobrescrever o registo apaga a corrida anterior');
if (!/^[a-z0-9]{2,12}$/.test(SUF)) throw new Error('ABORTA: P285_SUF tem de ter de 2 a 12 minusculas ou digitos, veio ' + SUF);
if (existsSync(OUT)) throw new Error('ABORTA: ' + OUT + ' ja existe - re-corrida escreveria por cima duma prova');

// ---- 4) proveniencia: os tres nomes leem-se dos ficheiros dos produtores -----------------------------------
const fonte = (nome) => {
  const caminho = REPO + '/scripts/' + nome;
  if (!existsSync(caminho)) throw new Error('ABORTA: o fonte do produtor nao resolve em disco: scripts/' + nome);
  return readFileSync(caminho, 'utf8');
};
const FONTE_P73 = fonte('p73-entrar-por-senha-cadeias-20-11.mjs');
const FONTE_SM103 = fonte('sm103-mint-edsup-30-11.mjs');
const FONTE_P284 = fonte('p284-derivador-da-v150-painel-de-autorizacoes.mjs');
const m_cred = /const CREDENCIAIS = '([^']+)'/;
const m_key = /const ANON_KEY = \(?\/(.*)\/\.exec\(shellTxt\)/;
const lidaP73 = m_cred.exec(FONTE_P73);
const lidaSm103 = m_key.exec(FONTE_SM103);
if (!lidaP73) throw new Error('ABORTA: o caminho da ficha de credenciais nao se le no fonte do p73 - a peca nao inventa onde mora uma senha');
if (!lidaSm103) throw new Error('ABORTA: o padrao que extrai a chave publishable nao se le no fonte do sm103 - a peca nao reescreve regex alheio');
// A regra do pino do ar e a do derivador da candidata: lido daqui, julgado ali. Se o derivador mudar de
// familia de diario sem esta peca o saber, o portao da proveniencia rebenta em vez de medir outro ficheiro.
if (!FONTE_P284.includes('audit-publicacao-v') || !FONTE_P284.includes('diarios[diarios.length - 1]')) {
  throw new Error('ABORTA: a regra do pino do ar nao se le no fonte do p284 - a peca nao lembra o diario de publicacao');
}
const CAMINHO_FICHA = lidaP73[1];
if (!existsSync(CAMINHO_FICHA)) throw new Error('ABORTA: a ficha de credenciais lida do produtor nao resolve em disco - o veredicto de cadeia seria inventado');
const FICHA = JSON.parse(readFileSync(CAMINHO_FICHA, 'utf8'));
const RE_CHAVE = new RegExp(lidaSm103[1]);

const diarios = readdirSync(REPO).filter((f) => /^audit-publicacao-v\d+\.json$/.test(f))
  .sort((a, b) => Number(/\d+/.exec(a)[0]) - Number(/\d+/.exec(b)[0]));
if (!diarios.length) throw new Error('ABORTA: nao ha diario de publicacao na raiz do repo - o alvo nao pode ser lembrado');
const DIARIO = diarios[diarios.length - 1];
const verDiario = JSON.parse(readFileSync(REPO + '/' + DIARIO, 'utf8'));
const MD5_AR = (verDiario.conferencia_no_ar || {}).shell_md5;
const BYTES_AR = (verDiario.conferencia_no_ar || {}).shell_bytes;
const VERSAO_AR = verDiario.version;
const URL_AR = (verDiario.deploy || {}).url;
if (!MD5_AR || !BYTES_AR || !VERSAO_AR || !URL_AR) throw new Error('ABORTA: o diario ' + DIARIO + ' nao declara shell_md5/shell_bytes/version/deploy.url');

// ---- 5) o guarda de leitura ---------------------------------------------------------------------------------
let leituras = 0;
const soSelect = (c) => /^\s*(select|with)\b/i.test(String(c));
const q = async (txt) => {
  if (!soSelect(txt)) throw new Error('ABORTA: esta peca e so-leitura e alguem lhe passou ' + String(txt).slice(0, 40));
  leituras++;
  return sql(txt);
};
const lit = (s) => String(s).replace(/'/g, "''");

// ---- 6) as cadeias, por nome -------------------------------------------------------------------------------
const papeisDaFicha = Object.keys(FICHA).sort();
const entradasDaFicha = papeisDaFicha.map((p) => ({ papel: p, tem_senha: typeof FICHA[p].senha === 'string' && FICHA[p].senha.length > 0, endereco: String(FICHA[p].email || '') }));
const hashesDaFicha = new Map(entradasDaFicha.filter((e) => e.endereco.length > 0).map((e) => [md5(e.endereco), e.papel]));
const vivos = await q("select p.role as papel, p.id::text as uid, md5(p.email) as hash_email, split_part(p.email, '@', 2) as dominio, char_length(p.email)::text as comprimento, (select count(*)::int from auth.users u where u.id = p.id) as esta_no_auth from public.profiles p order by 1, 2");
const hashesVivos = new Set(vivos.map((v) => String(v.hash_email).toLowerCase()));
// O controlo do caminho do hash: as duas rotas (md5 do servidor, md5 daqui) tem de bater no MESMO texto
// sorteado nesta corrida. Sem este portao, zero cadeias vivas poderia ser zero juncoes por formato errado.
const TESTE_HASH = 'p285-' + randomBytes(4).toString('hex') + '@controle.test';
const hServidor = String((await q("select md5('" + lit(TESTE_HASH) + "') as h"))[0].h).toLowerCase();
const porCadeia = entradasDaFicha.map((e) => {
  const contaViva = e.endereco.length > 0 && hashesVivos.has(md5(e.endereco));
  return { papel: e.papel, tem_senha: e.tem_senha, endereco: e.endereco.length === 0 ? null : mascara(e.endereco), classe: classeDeCadeia(e.tem_senha, contaViva) };
});
const histogramaDeCadeia = CLASSES_DE_CADEIA.reduce((a, k) => { a[k] = porCadeia.filter((x) => x.classe === k).length; return a; }, {});
const papeisVivos = vivos.reduce((a, v) => { a[v.papel] = (a[v.papel] || 0) + 1; return a; }, {});
const semCredencial = vivos.filter((v) => !hashesDaFicha.has(String(v.hash_email).toLowerCase()))
  .map((v) => ({ papel: v.papel, dominio: v.dominio, comprimento: v.comprimento, md5_12: String(v.hash_email).slice(0, 12), esta_no_auth: v.esta_no_auth }));
const dominiosVivos = Array.from(new Set(vivos.map((v) => v.dominio))).sort();

// ---- 7) o catalogo das tres mesas, lido ao vivo -------------------------------------------------------------
const emLista = MESAS.map((m) => "'" + lit(m) + "'").join(',');
const acl = await q("select c.relname as mesa, c.relacl::text as acl, c.relrowsecurity as rls, c.relforcerowsecurity as forcada, (c.relacl is null) as acl_nula" +
  " from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relname in (" + emLista + ") order by 1");
const graus = await q("select c.relname as mesa, a.grantee::regrole::text as papel, string_agg(distinct a.privilege_type, ',' order by a.privilege_type) as graus" +
  " from pg_class c join pg_namespace n on n.oid = c.relnamespace cross join lateral aclexplode(c.relacl) a" +
  " where n.nspname = 'public' and c.relname in (" + emLista + ") and a.grantee::regrole::text in ('anon','authenticated','service_role') group by 1,2 order by 1,2");
const politicas = await q("select tablename as mesa, policyname as nome, cmd, roles::text as papeis from pg_policies" +
  " where schemaname = 'public' and tablename in (" + emLista + ") order by 1,2,3");
const linhasAntes = await q("select 'bfr_municipal_access_grants' as mesa, count(*)::text as n from public.bfr_municipal_access_grants" +
  " union all select 'bfr_municipal_grant_history', count(*)::text from public.bfr_municipal_grant_history" +
  " union all select 'profiles', count(*)::text from public.profiles order by 1");
const contasAntes = await q('select count(*)::text as n from auth.users');

// ---- 8) a varredura de tokens contra a REST -----------------------------------------------------------------
const shellTxt = await (await fetch(URL_AR, { cache: 'no-store' })).text();
const CHAVE = (RE_CHAVE.exec(shellTxt) || [])[1];
const celulas = [];
const chamada = async (mesa, v) => {
  const cab = {};
  if (!v.semChave) cab.apikey = CHAVE;
  if (v.nome === 'bearer_que_nao_e_jwt') cab.Authorization = 'Bearer ' + randomBytes(18).toString('base64url');
  else if (v.rev) cab.Authorization = 'Bearer ' + montaJwt(v.rev, SEGREDOS_FAKE.errado, v.alg || 'HS256');
  const alvos = {};
  for (const [k, val] of Object.entries(cab)) alvos[k] = k === 'apikey' ? 'comprimento=' + String(val).length : (val.slice(0, 7) + ':' + h12(val));
  let status = null, txt = '', erro = null;
  try {
    const r = await fetch(HOST + '/rest/v1/' + mesa + '?select=*&limit=3', { headers: cab, cache: 'no-store' });
    status = r.status;
    txt = await r.text();
  } catch (e) { erro = String(e && e.message ? e.message : e).slice(0, 120); }
  const c = erro ? { classe: 'ERRO_INESPERADO', mecanismo: 'erro_de_rede', linhas: null } : classifica(status, txt);
  return { variante: v.nome, mesa, metodo: 'GET', espera: v.espera, alvos, status, classe: c.classe, mecanismo: c.mecanismo,
    linhas: c.linhas, bytes: Buffer.byteLength(txt, 'utf8'), tem_arroba: /@/.test(txt), corpo_curto: txt.slice(0, 90).replace(/eyJ[A-Za-z0-9_.-]{8,}/g, '<token>').replace(/[A-Za-z0-9._-]{20,}/g, '<opaco>'), erro };
};
for (const v of VARIANTES) for (const m of MESAS) celulas.push(await chamada(m, v));
const controloMesaAusente = await chamada('bfr_mesas_que_nao_existem_p285', VARIANTES[0]);
const raizRest = await (await fetch(HOST + '/rest/v1/', { headers: { apikey: CHAVE }, cache: 'no-store' })).json().catch(() => null);
const controloRaiz = { status_vivo: !!(raizRest && (raizRest.paths || raizRest.openapi)), raiz_json: !!(raizRest && typeof raizRest === 'object') };

// ---- 8b) o controlo positivo da regua, derivado do catalogo e nao duma tabela lembrada ---------------------
const candidatasLegiveis = await q(
  "select c.relname as mesa from pg_class c join pg_namespace n on n.oid = c.relnamespace" +
  " where n.nspname = 'public' and c.relkind in ('r','v','m') and c.relrowsecurity = false" +
  " and exists (select 1 from aclexplode(c.relacl) a join pg_roles r on r.oid = a.grantee" +
  " where r.rolname = 'anon' and a.privilege_type = 'SELECT') order by c.relname");
const sondasPositivas = [];
for (const cand of candidatasLegiveis) {
  const res = await fetch(HOST + '/rest/v1/' + encodeURIComponent(cand.mesa) + '?select=*&limit=1', { headers: { apikey: CHAVE, Accept: 'application/json' }, cache: 'no-store' });
  const txt = await res.text();
  const c = classifica(res.status, txt);
  sondasPositivas.push({ mesa: cand.mesa, metodo: 'GET', status: res.status, classe: c.classe, linhas: c.linhas });
  if (c.classe === 'VAZOU') break;
}
const linhasDepois = await q("select 'bfr_municipal_access_grants' as mesa, count(*)::text as n from public.bfr_municipal_access_grants" +
  " union all select 'bfr_municipal_grant_history', count(*)::text from public.bfr_municipal_grant_history" +
  " union all select 'profiles', count(*)::text from public.profiles order by 1");
const contasDepois = await q('select count(*)::text as n from auth.users');

// ---- 9) os portaes ------------------------------------------------------------------------------------------
const falhas = [];
let portoes = 0;
const gate = (nome, obtido, esperado, detalhe) => {
  portoes++;
  const verde = JSON.stringify(obtido) === JSON.stringify(esperado);
  if (!verde) falhas.push(nome + ' | dado=' + JSON.stringify(obtido) + ' | esperado=' + JSON.stringify(esperado) + (detalhe ? ' | pormenor=' + JSON.stringify(detalhe) : ''));
  console.log((verde ? 'VERDE   ' : 'VERMELHO ') + nome + ' = ' + JSON.stringify(obtido) + (detalhe ? ' | ' + JSON.stringify(detalhe) : ''));
  return verde;
};
const metodosUsados = Array.from(new Set([].concat(celulas, [controloMesaAusente], sondasPositivas).map((c) => c.metodo))).sort();
const classesVivas = Array.from(new Set([].concat(celulas, [controloMesaAusente], sondasPositivas).map((c) => c.classe))).sort();
const recusados = celulas.filter((c) => c.espera === 'recusado' && c.classe !== 'NEGADO_POR_GRAU').map((c) => c.variante + '@' + c.mesa);
const comLinhas = celulas.filter((c) => (c.linhas || 0) > 0).map((c) => c.variante + '@' + c.mesa);
const comArroba = celulas.filter((c) => c.tem_arroba).map((c) => c.variante + '@' + c.mesa);
const grausDeAnon = {};
for (const g of graus) if (g.papel === 'anon') grausDeAnon[g.mesa] = String(g.graus).split(',');
const AGULHA_AUTH = '/auth' + '/v1/token';
const meuFonte = readFileSync(REPO + '/scripts/p285-cadeias-vivas-e-provas-de-token.mjs', 'utf8');
const ocorrenciasDaChave = (shellTxt.match(new RegExp(lidaSm103[1]), 'g') || []).length;

// Esperanca anonima DERIVADA do catalogo: grau de SELECT x politica que nomeie anon. Nada aqui e tabela a memoria.
const esperancaAnonima = MESAS.map((m) => {
  const temSelect = (grausDeAnon[m] || []).includes('SELECT');
  const politicaDeAnon = politicas.some((p) => p.mesa === m && String(p.papeis).includes('anon'));
  const celula = celulas.find((c) => c.espera === 'anonimo' && c.mesa === m);
  const esperada = !temSelect ? 'NEGADO_POR_GRAU' : (politicaDeAnon ? 'INDEFINIDA_PELO_CATALOGO' : 'VAZIO_POR_RLS');
  return { mesa: m, select_de_anon: temSelect, politica_de_anon: politicaDeAnon, esperada, lida: celula ? celula.classe : 'SEM_CELULA', linhas: celula ? celula.linhas : null };
});

gate('a_base_e_o_feixe_servido', [md5(shellTxt), Buffer.byteLength(shellTxt, 'utf8')], [MD5_AR, BYTES_AR], { diario: DIARIO, versao_do_diario: VERSAO_AR, url: URL_AR });
gate('o_feixe_declara_a_chave_publishable', [typeof CHAVE === 'string' && CHAVE.length > 0, ocorrenciasDaChave >= 1], [true, true], { comprimento: CHAVE ? CHAVE.length : 0, md5_12: CHAVE ? h12(CHAVE) : null, ocorrencias_no_feixe: ocorrenciasDaChave });
gate('as_tres_mesas_alvo_existem_no_catalogo', acl.map((a) => a.mesa).sort(), MESAS.slice().sort(), acl.map((a) => ({ mesa: a.mesa, rls: a.rls, forcada: a.forcada, acl_nula: a.acl_nula })));
gate('o_caminho_do_hash_bate_entre_servidor_e_peca', hServidor, md5(TESTE_HASH), { nota: 'a juncao das cadeias e por md5 do endereco: se as duas rotas divergissem, zero cadeias vivas seria formato errado, nao ausência de conta' });
gate('o_histograma_das_quatro_classes_de_cadeia_soma_as_entradas_da_ficha', [Object.values(histogramaDeCadeia).reduce((a, b) => a + b, 0), papeisDaFicha.length], [porCadeia.length, porCadeia.length], histogramaDeCadeia);
gate('nenhuma_cadeia_viva_para_a_coluna_autenticada', histogramaDeCadeia.CADEIA_VIVA, 0, { fichas_fora_do_repo: porCadeia.length, contas_vivas: vivos.length, dominios_vivos: dominiosVivos });
gate('cada_conta_viva_sem_credencial_e_lista_por_hash', [semCredencial.length, vivos.filter((v) => hashesDaFicha.has(String(v.hash_email).toLowerCase())).length], [vivos.length, 0], semCredencial);
gate('o_anon_nao_tem_grau_na_mesa_das_concessoes', grausDeAnon.bfr_municipal_access_grants || [], [], { lido_por_aclexplode: graus.map((g) => g.mesa + ':' + g.papel) });
const politicasDeAnonNoHistorico = politicas.filter((p) => p.mesa === 'bfr_municipal_grant_history' && String(p.papeis).includes('anon')).length;
gate('o_grau_de_anon_no_historico_nunca_e_sem_politica_que_o_nomeie', [
  grauDeAnonSemPolitica(grausDeAnon.bfr_municipal_grant_history || [], politicasDeAnonNoHistorico),
  controloMesaAusente.classe,
], [false, 'CONTROLO_OK'], { graus_de_anon_no_historico: grausDeAnon.bfr_municipal_grant_history || [], politicas_de_anon_no_historico: politicasDeAnonNoHistorico, mundo_lido: (grausDeAnon.bfr_municipal_grant_history || []).length === 0 ? 'sem_grau_depois_do_revoke' : 'grau_presente', nota: 'a forma antiga desta linha pedia o grau EXISTENTE e deu VERMELHO em sm132d porque o mundo tinha sido corrigido, nao porque houvesse acesso aberto' });
gate('todo_token_forjado_e_recusado_e_recusa_diz_jwt_ou_chave', [recusados, celulas.filter((c) => c.espera === 'recusado' && !['jwt', 'chave', 'gateway'].includes(c.mecanismo)).map((c) => c.variante + '@' + c.mesa + '=' + c.mecanismo)], [[], []], celulas.filter((c) => c.espera === 'recusado').map((c) => c.variante + '@' + c.mesa + '=' + c.status + '/' + c.mecanismo));
gate('nenhuma_celula_devolve_linhas_de_dado', comLinhas, [], { celulas: celulas.length, linhas_somadas: celulas.reduce((a, c) => a + (c.linhas || 0), 0) });
gate('nenhum_corpo_de_resposta_contem_um_endereco', comArroba, [], { corpos_varridos: celulas.length });
gate('nenhuma_mesa_anonima_fica_indefinida_pelo_catalogo', esperancaAnonima.filter((e) => e.esperada === 'INDEFINIDA_PELO_CATALOGO').map((e) => e.mesa), [], { derivado_de_graus_e_politicas: esperancaAnonima });
gate('cada_mesa_anonima_responde_com_o_mecanismo_derivado', esperancaAnonima.filter((e) => e.lida !== e.esperada).map((e) => e.mesa + '=' + e.lida + '/' + e.esperada), [], { lidas: celulas.filter((c) => c.espera === 'anonimo').map((c) => c.mesa + '=' + c.classe + '/' + c.mecanismo) });
gate('nenhuma_mesa_anonima_devolve_linhas', esperancaAnonima.filter((e) => (e.linhas || 0) > 0).map((e) => e.mesa), [], { somadas: esperancaAnonima.reduce((a, e) => a + (e.linhas || 0), 0) });
const TRES_VEREDICTOS = ['CONTROLO_OK', 'NEGADO_POR_GRAU', 'VAZIO_POR_RLS'];
gate('a_regua_distingue_os_tres_veredictos_na_mesma_corrida', [TRES_VEREDICTOS.filter((c) => !classesVivas.includes(c)), classesVivas.filter((c) => !CLASSES_DE_RESPOSTA.includes(c))], [[], []], { lidas_do_ar: classesVivas, motivo_dos_tres: 'recusa por grau, vazio sob RLS e controlo conhecido: se a regua colapsasse dois deles num so, o verde de uma porta nao se distinguiria do verde de uma pagina sem dados' });
gate('nenhum_objeto_anonimo_legivel_no_catalogo_devolve_linhas', sondasPositivas.filter((s) => typeof s.linhas === 'number' && s.linhas > 0).map((s) => s.mesa), [], { nota: 'a raiz do PostgREST pede chave secreta (401), por isso o controlo e a tabela viva e nao o documento de descricao' });
gate('a_varredura_usa_so_get_e_nao_toca_no_endpoint_de_autenticacao', [metodosUsados, meuFonte.includes(AGULHA_AUTH), meuFonte.split(AGULHA_AUTH).length - 1], [['GET'], false, 0], { chamadas_de_leitura_sql: leituras, chamadas_rest: celulas.length + 2 });
gate('nenhuma_linha_nem_conta_mexe_entre_o_antes_e_o_depois', [linhasAntes, contasAntes], [linhasDepois, contasDepois], { antes: linhasAntes, depois: linhasDepois, contas_antes: contasAntes, contas_depois: contasDepois });

const saida = {
  peca: 'scripts/p285-cadeias-vivas-e-provas-de-token.mjs',
  modo: 'varredura viva de cadeias e de tokens, so leitura',
  em: new Date().toISOString(),
  sufixo: SUF,
  autorizacao: 'o OK do dono «corre as contas autenticadas», lido como a passada contra o backend: 0 DDL, 0 DML, 0 grants, 0 DELETE, 0 mint, 0 rotacao, 0 publicacao, 0 push',
  ar_pinado: { diario: DIARIO, versao: VERSAO_AR, shell_md5: MD5_AR, shell_bytes: BYTES_AR, url: URL_AR, feixe_lido_bytes: Buffer.byteLength(shellTxt, 'utf8') },
  emissor: { bytes: Buffer.byteLength(meuFonte, 'utf8'), md5: md5(meuFonte) },
  proveniencias: {
    ficha_de_credenciais: { arquivo: CAMINHO_FICHA, bytes: Buffer.byteLength(readFileSync(CAMINHO_FICHA, 'utf8'), 'utf8'), md5: md5(readFileSync(CAMINHO_FICHA, 'utf8')), lida_de: 'scripts/p73-entrar-por-senha-cadeias-20-11.mjs' },
    padrao_da_chave_publishable: { expressao_lida_do_fonte: lidaSm103[1], lida_de: 'scripts/sm103-mint-edsup-30-11.mjs' },
    regra_do_pino_do_ar: { lida_de: 'scripts/p284-derivador-da-v150-painel-de-autorizacoes.mjs', marcas_confidas: ['audit-publicacao-v', 'diarios[diarios.length - 1]'] },
  },
  chave_publishable: { comprimento: CHAVE ? CHAVE.length : 0, md5_12: CHAVE ? h12(CHAVE) : null, ocorrencias_no_feixe: (shellTxt.match(new RegExp(lidaSm103[1]), 'g') || []).length },
  cadeias: {
    ficha_por_papel: porCadeia,
    histograma: histogramaDeCadeia,
    contas_vivas: vivos.length,
    papeis_vivos: papeisVivos,
    dominios_vivos: dominiosVivos,
    contas_vivas_sem_credencial: semCredencial,
    hash_de_controlo: { texto_sorteado_comprimento: TESTE_HASH.length, servidor: hServidor.slice(0, 12), peca: md5(TESTE_HASH).slice(0, 12) },
  },
  catalogo: { mesas: acl, graus: graus, politicas: politicas, graus_de_anon_por_mesa: grausDeAnon },
  variantes: VARIANTES.map((v) => ({ nome: v.nome, espera: v.espera, papel_reivindicado: v.rev ? v.rev.role : null, algoritmo_declarado: v.alg || (v.rev ? 'HS256' : null), expirado: !!v.rev && (v.rev.exp || 0) < 0, sem_a_chave: !!v.semChave })),
  celulas,
  controlo_mesa_ausente: controloMesaAusente,
  controlo_raiz_rest: controloRaiz,
  classes_de_resposta_lidas: classesVivas,
  sondas_de_candidatas_anonimas: { lidas_do_catalogo: candidatasLegiveis.map((c) => c.mesa), respostas: sondasPositivas, raiz: controloRaiz },
  esperanca_anonima_derivada: esperancaAnonima,
  portoes_que_julgam_o_texto: ["a_chave_publishable_nao_se_escreve_no_registo","nenhum_token_forjado_se_escreve_no_registo","o_registo_declara_o_emissor"],
  escritas: {
    chamadas_rest_de_escrita: 0,
    chamadas_ao_endpoint_de_autenticacao: 0,
    metodos_usados: metodosUsados,
    linhas_antes: linhasAntes,
    linhas_depois: linhasDepois,
    contas_auth_antes: contasAntes,
    contas_auth_depois: contasDepois,
    consultas_de_leitura_sql: leituras,
  },
  portoes,
  falhas,
  o_que_prova: 'que nenhum token que o servidor nao emitiu le uma linha das duas mesas municipais nem de profiles pela REST do backend: as ' + celulas.length + ' celulas de ' + VARIANTES.length + ' variantes por ' + MESAS.length + ' mesas dao zero linhas, nenhuma delas devolve um endereco e as variantes de token forjado saem recusadas com mecanismo de jwt ou de chave; que a regua que da esses veredictos distingue os tres estados na mesma corrida; e que nenhum dos ' + candidatasLegiveis.length + ' objetos que o catalogo declara legiveis por anon devolve uma linha pela REST, o que e a resposta do backend a regra de que uma conta comum nao ve informacao municipal. Prova ainda que a porta anonima da mesa das concessoes esta fechada por grau (PEN-54) e que o historico novo (PEN-56) nao tem nenhum grau de anon sem politica que o nomeie, ou seja, a PEN-57 aplicada medida ao vivo.',
  o_que_NAO_prova: 'a coluna AUTENTICADA da matriz do §13: nao existe nenhuma cadeia viva - as entradas da ficha de credenciais dao ' + histogramaDeCadeia.CADEIA_MORTA + ' cadeias mortas e as ' + vivos.length + ' contas do banco dao ' + semCredencial.length + ' contas sem credencial do lado desta maquina, o que e o estado depois da FASE 15, ja registado no diario de corrida. Uma passada autenticada real exige mint, e mint nao esta neste OK. Também nao prova o que um token valido de uma conta com concessao veria: a mesa das concessoes tem ' + (linhasAntes.find((l) => l.mesa === 'bfr_municipal_access_grants') || {}).n + ' linhas, logo nao ha linha visivel para medir filtragem por escopo.',
  o_que_este_verde_nao_autoriza: 'mint de contas de teste, rotacao de senha de conta viva, DDL nova (incluida a PEN-57), publicacao da candidata v150 do painel, bundle, push. Cada um precisa de OK literal próprio.',
  zeros: { ddl: 0, escrita_no_banco: 0, publicacao: 0, bundle: 0, mint: 0, rotacao: 0, push: 0, chamadas_ao_endpoint_de_autenticacao: 0, delete_na_tela: 0, bytes_do_ar_alterados: 0, linhas_devolvidas_por_token_forjado: celulas.reduce((a, c) => a + (c.linhas || 0), 0) },
};
const serial = JSON.stringify(saida, null, 2);
// Os tres portaes seguintes julgam o texto ja serializado: acrescentar campo ao registo mudaria o texto que
// eles inspeccionam, por isso o veredicto sai pelo codigo de saida e pelo stdout e nao por campo.
const nomesDosPortoesDeTexto = [];
const gateTexto = (nome, ...resto) => { nomesDosPortoesDeTexto.push(nome); return gate(nome, ...resto); };
gateTexto('a_chave_publishable_nao_se_escreve_no_registo', CHAVE ? serial.includes(CHAVE) : false, false);
gateTexto('nenhum_token_forjado_se_escreve_no_registo', /eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/.test(serial), false);
gateTexto('o_registo_declara_o_emissor', typeof saida.emissor.md5 === 'string' && saida.emissor.md5.length === 32, true);
if (!declaracaoBateComExecucao(saida.portoes_que_julgam_o_texto, nomesDosPortoesDeTexto)) {
  throw new Error('ABORTA: o registo declara ' + JSON.stringify(saida.portoes_que_julgam_o_texto) + ' mas a corrida executou ' + JSON.stringify(nomesDosPortoesDeTexto) + ' - a lista dactilografada passou a mentir sobre o que a peca julga');
}
writeFileSync(OUT, serial);
console.log('P285_ESCRITO em=' + OUT + ' portoes_de_dado=' + saida.portoes + ' portoes_de_texto=' + nomesDosPortoesDeTexto.length + ' portoes_corridos=' + portoes + ' vermes=' + falhas.length + ' cadeias_vivas=' + histogramaDeCadeia.CADEIA_VIVA + ' celulas=' + celulas.length + ' linhas_devolvidas=' + saida.zeros.linhas_devolvidas_por_token_forjado);
process.exit(falhas.length ? 1 : 0);

