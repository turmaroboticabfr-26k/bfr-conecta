// P280 - a CONFERENCIA POS-APLICACAO da PEN-56, medida no instante do fecho (SO LEITURA: select no catalogo e GET
// no REST; zero DDL, zero DML, zero publicacao, zero mint, zero rotacao, zero push, zero byte do ar alterado).
// porque: a corrida que aplicou a candidata (evidence/p279-pen56-aplica-aplicacao-20261202T172139Z.json) fechou com
// os dez campos da conferencia verdes mas com o veredito `..._COM_CONFERENCIA_VERMELHA`, porque o pre-voo da
// reversao que ela gerou trazia um vermelho de instrumento: a contagem de terceiros varria pg_attribute sem
// declarar a classe do pg_class, por isso o INDICE que a propria candidata cria entrou como mesa. O conserto do
// leitor e posterior a escrita, e isso tambem se prova aqui em vez de se afirmar. Faltava a face que o dono exige
// por escrito: `usuarios nao autorizados nao conseguem acessar os dados diretamente pelo backend` - isso bate-se
// ao backend com a chave que o ar serve, nao escondendo componentes.
// nomes, fingerprints e o pino da procedencia vem do registo do produtor lido do disco nesta corrida (regra do
// §SM.35: re-dactilografar a janela do produtor e a quarta instancia de `mencao de origem nao e origem`).
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { createHash, randomUUID } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { DIR, HOST, sql } from 'file:///C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta/scripts/c2-lib.mjs';

const REPO = DIR;
const SUF = process.env.P280_SUF;
if (!SUF) throw new Error('ABORTA: P280_SUF e obrigatorio, o registo nao se escreve por cima');
if (!/^[a-z0-9]+$/.test(String(SUF))) throw new Error('ABORTA: P280_SUF fora da gramatica de sufixo: ' + String(SUF).slice(0, 24));
const EXTRA = process.argv.slice(2).filter((a) => !a.startsWith('--'));
if (EXTRA.length) throw new Error('ABORTA: argumento posicional nao conhecido: ' + EXTRA.join(','));
const OUT = REPO + '/evidence/p280-pen56-conferencia-pos-aplicacao-' + SUF + '.json';
if (existsSync(OUT)) throw new Error('ABORTA: ' + OUT + ' ja existe, de um P280_SUF novo');
const EU = readFileSync(REPO + '/scripts/p280-pen56-conferencia-pos-aplicacao.mjs', 'utf8');
const ASPA = String.fromCharCode(39);
const md5 = (b) => createHash('md5').update(b).digest('hex');
const bytes = (s) => Buffer.byteLength(s, 'utf8');
const unicos = (l) => Array.from(new Set((l || []).map(String))).sort();
const normal = (t) => String(t).replace(/\s+/g, ' ').trim();
const mesmaLista = (a, b) => unicos(a).join(',') === unicos(b).join(',');
const soSelect = (c) => /^\s*(select|with)\b/i.test(String(c));
const nomeSeguro = (n) => /^[a-z_][a-z0-9_]*$/i.test(String(n));
// Limiares medidos, nao lembrados: o pre-voo do p278 emite 15 portoes hoje; o piso fica abaixo do medido e acima
// de zero para um registo sem portao nenhum nunca passar por verde (mesma clausula do p279).
const MINIMO_PORTOES = 5;
// O selfteste desta peca exige duas caras em cada leitor; o piso fica abaixo do medido na corrida.
const MINIMO_FIXTURES = 6;
const t0 = Date.now();
let leituras = 0;
const q = async (txt) => {
  if (!soSelect(txt)) throw new Error('ABORTA: esta peca e so-leitura e alguem lhe passou ' + String(txt).slice(0, 60));
  leituras++;
  return sql(txt);
};

// ---- 1) os leitores com fixture nos dois sentidos ----------------------------------------------------------
const fixtures = [];
const fx = (nome, dispara, naoDispara) => fixtures.push({ nome, dispara: !!dispara, nao_dispara: !!naoDispara });
fx('o_leitor_de_estado_recusa_o_que_nao_e_select_e_aceita_o_with',
  soSelect('update public.t set a=1') === false && soSelect('delete from public.t') === false && soSelect('insert into public.t values(1)') === false,
  soSelect('select 1') === true && soSelect('  with x as (select 1) select * from x') === true);
fx('o_nome_da_mesa_so_passa_pela_gramatica_de_identificador',
  nomeSeguro('bfr_municipal_grant_history; drop table x') === false && nomeSeguro('') === false && nomeSeguro('1abc') === false,
  nomeSeguro('bfr_municipal_grant_history') === true && nomeSeguro('bfr_municipal_access_grants') === true);
fx('a_lista_se_compara_por_conjunto_medido_e_nao_por_ordem_relembrada',
  mesmaLista(['a', 'b'], ['a']) === false && mesmaLista(['a', 'b'], ['b', 'c']) === false && mesmaLista([], ['a']) === false,
  mesmaLista(['b', 'a'], ['a', 'b']) === true && mesmaLista([], []) === true);
const bateFicha = (medido, esperado) => Number(medido.bytes) === Number(esperado.bytes) && String(medido.md5) === String(esperado.md5);
fx('a_pegada_da_ficha_exige_os_dos_campos_e_recusa_a_falta_de_um',
  bateFicha({ bytes: 8476, md5: 'ab' }, { bytes: 8476, md5: 'cd' }) === false && bateFicha({ bytes: 1, md5: 'ab' }, { bytes: 2, md5: 'ab' }) === false && bateFicha({}, { bytes: 2, md5: 'ab' }) === false,
  bateFicha({ bytes: 8476, md5: 'ab' }, { bytes: 8476, md5: 'ab' }) === true);
const mecanismoDeNegacao = (t) => {
  if (/permission denied for function/i.test(t)) return 'grau_de_funcao';
  if (/permission denied/i.test(t)) return 'grau_de_tabela';
  if (/api key/i.test(t)) return 'sem_chave';
  return 'gateway';
};
const classifica = (status, texto) => {
  const t = String(texto);
  if (status === 401 || status === 403) return { classe: 'NEGADO_POR_GRAU', mecanismo: mecanismoDeNegacao(t) };
  if (status === 404 && /PGRST205|schema cache/i.test(t)) return { classe: 'CONTROLO_OK', mecanismo: 'postgrest_vivo_com_chave' };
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
fx('o_classificador_de_respostas_separa_o_que_vazou_do_que_a_rls_calou',
  classifica(200, '[{"seq":1}]').classe === 'VAZOU' && classifica(401, '{"message":"No API key found in request"}').mecanismo === 'sem_chave' && classifica(500, 'boom').classe === 'ERRO_INESPERADO' && classifica(200, 'nao e json').mecanismo === 'corpo_nao_json',
  classifica(200, '[]').classe === 'VAZIO_POR_RLS' && classifica(401, '{"code":"42501","message":"permission denied for table bfr_municipal_grant_history"}').classe === 'NEGADO_POR_GRAU' && classifica(404, '{"code":"PGRST205","message":"Could not find the table in the schema cache"}').classe === 'CONTROLO_OK');
// A regua do §SM.66 aplicada a esta peca: contar colunas dum pg_class sem declarar a classe faz do INDICE uma
// mesa - foi exatamente o vermelho que a corrida de 02/12 apanhou no pre-voo.
const careceDaClasseDeMesa = (txt) => /from pg_attribute a/i.test(txt) && /relname as (mesa|coluna)/i.test(txt) && !/c\.relkind\s*=\s*'r'/i.test(txt);
fx('o_filtro_de_classe_do_pg_class_tem_positivo_e_negativo',
  careceDaClasseDeMesa('select c.relname as mesa, a.attname as coluna from pg_attribute a join pg_class c on c.oid=a.attrelid where a.attnum > 0') === true,
  careceDaClasseDeMesa('select c.relname as mesa, a.attname as coluna from pg_attribute a join pg_class c on c.oid=a.attrelid where a.attnum > 0 and c.relkind = ' + ASPA + 'r' + ASPA) === false && careceDaClasseDeMesa('select 1') === false);
// O censo de indices da mesa nova nao se lembra nem se deduz do numero de portoes: le-se da pagina SQL que o
// aplicador executou. A linha CENSO da propria pagina nomeia `create index` como classe, por isso o comentario
// e retirado antes de casar - sem esse passo o contador daria tres onde a pagina declara dois.
const indicesDaPagina = (pagina) => unicos(Array.from(String(pagina)
  .replace(/--[^\n]*/g, '')
  .matchAll(/create\s+(?:unique\s+)?index\s+(?:if\s+not\s+exists\s+)?([a-z_][a-z0-9_]*)/gi))
  .map((m) => String(m[1]).toLowerCase()));
fx('o_leitor_de_indices_da_pagina_pega_os_comandos_e_recusa_o_comentario_e_o_drop',
  indicesDaPagina('-- create index indice_falso_dum_comentario on t (a);\nCREATE INDEX idx_a ON public.t (a);\ncreate unique index if not exists idx_b on public.t (b);').join(',') === 'idx_a,idx_b',
  indicesDaPagina('drop index idx_a;\nalter table public.t add primary key (id);').length === 0 && indicesDaPagina('').length === 0);
// Face do segredo: o registo so pode levar a pegada da chave, nunca a chave. O fixture prova que dispara.
const contemSegredo = (saida, segredos) => segredos.filter((s) => s && saida.indexOf(s) !== -1).length;
fx('a_guarda_da_chave_dispara_onde_a_chave_aparece_inteira',
  contemSegredo('{"x":"eyJhbGciOiJIUzI1NiIseyJ1c2VyX2lkfQ.abc"}', ['eyJhbGciOiJIUzI1NiIseyJ1c2VyX2lkfQ.abc']) === 1,
  contemSegredo('{"md5":"0123456789abcdef0123456789abcdef","comprimento":40}', ['eyJhbGciOiJIUzI1NiIseyJ1c2VyX2lkfQ.abc']) === 0);

// ---- 2) a identidade do ar provada antes de contar (diario de publicacao mais recente, por mtime) ----------
const diarios = readdirSync(REPO + '/evidence').filter((f) => /-diario-de-publicacao-.*\.json$/.test(f) && /^p2\d\d-/.test(f))
  .map((f) => ({ f, m: statSync(REPO + '/evidence/' + f).mtimeMs })).sort((a, b) => a.m - b.m).map((x) => x.f);
const diario = diarios[diarios.length - 1] || null;
if (!diario) throw new Error('ABORTA: nao ha diario de publicacao em evidence/ - a identidade do ar nao se supoe');
const dj = JSON.parse(readFileSync(REPO + '/evidence/' + diario, 'utf8'));
const URL_AR = (dj.deploy && dj.deploy.url) || null;
const SHELL_MD5_REGISTRADO = (dj.conferencia_no_ar && dj.conferencia_no_ar.shell_md5) || null;
const VERSAO_REGISTRADA = (dj.conferencia_no_ar && (dj.conferencia_no_ar.versao || dj.conferencia_no_ar.versao_no_ar)) || null;
if (!URL_AR || !SHELL_MD5_REGISTRADO) throw new Error('ABORTA: o diario ' + diario + ' nao tem deploy.url/conferencia_no_ar.shell_md5');
const rShell = await fetch(URL_AR + '/', { headers: { 'Cache-Control': 'no-cache' }, signal: AbortSignal.timeout(30000) });
if (rShell.status !== 200) throw new Error('ABORTA: o ar respondeu ' + rShell.status + ' ao shell - nada a medir');
const bytesShell = Buffer.from(await rShell.arrayBuffer());
const shellMd5Medido = md5(bytesShell);
const textoShell = bytesShell.toString('utf8');
const achaChave = (t) => {
  const m1 = /SUPABASE_(?:ANON|PUBLISHABLE)_KEY\s*=\s*'([^']{40,})'/.exec(t);
  if (m1) return m1[1];
  const m2 = /eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/.exec(t);
  return m2 ? m2[0] : null;
};
const chaveAnon = achaChave(textoShell);
if (!chaveAnon) throw new Error('ABORTA: nao li a chave anonima nos bytes que o ar serve - a sonda REST ficaria sem a chave que qualquer visitante tem');
const mHost = /https:\/\/([a-z0-9]+)\.supabase\.co/.exec(textoShell);
if (!mHost) throw new Error('ABORTA: nao li o host supabase nos bytes do ar');
const HOST_DOS_BYTES = 'https://' + mHost[1] + '.supabase.co';
if (HOST_DOS_BYTES !== HOST) throw new Error('ABORTA: o ar aponta para ' + HOST_DOS_BYTES + ' e o c2-lib para ' + HOST + ' - a sonda bateria ao projeto errado');
const cabecalhos = (comChave) => (comChave ? { apikey: chaveAnon, Authorization: 'Bearer ' + chaveAnon, 'Cache-Control': 'no-cache' } : { 'Cache-Control': 'no-cache' });
const sondaTabela = async (caminho, comChave) => {
  const r = await fetch(HOST + caminho, { headers: cabecalhos(comChave), signal: AbortSignal.timeout(30000) });
  const texto = await r.text();
  return { status: r.status, texto, content_range: r.headers.get('content-range') || null };
};

// ---- 3) o registo da escrito lido do disco e as constantes do aplicador lidas do fonte ----------------------
const aplica = readdirSync(REPO + '/evidence').filter((f) => /^p279-pen56-aplica-aplicacao-.*\.json$/.test(f) && !/VERMELHO/.test(f)).sort().pop() || null;
if (!aplica) throw new Error('ABORTA: nao ha registo de aplicacao do p279 em evidence/ - nao se confere o que nao se escreveu');
const txtAplica = readFileSync(REPO + '/evidence/' + aplica, 'utf8');
const aj = JSON.parse(txtAplica);
const fonteAplicador = readFileSync(REPO + '/scripts/p279-pen56-historico-aplica.mjs', 'utf8');
const leConstantesDoAplicador = (txt) => {
  const bloco = /const P = \{([\s\S]*?)\n\};/.exec(txt);
  if (!bloco) throw new Error('ABORTA: nao li o bloco `const P` no fonte do aplicador - a procedencia nao se supoe');
  const campo = (k) => {
    const m = new RegExp(k + ":\\s*'([^']+)'").exec(bloco[1]);
    if (!m) throw new Error('ABORTA: o aplicador nao declara ' + k + ' no bloco P');
    return m[1];
  };
  return { cand: campo('cand'), rev: campo('rev'), pref: campo('pref'), env: campo('env'), token: campo('token') };
};
const PC = leConstantesDoAplicador(fonteAplicador);
if (!/^P\d+$/.test(PC.token) || !/^[A-Z0-9_]+$/.test(PC.env)) throw new Error('ABORTA: o bloco P do aplicador tem token/env fora da gramatica: ' + PC.token + '/' + PC.env);
const pegadaDisco = (caminho) => {
  if (!existsSync(REPO + '/' + caminho)) throw new Error('ABORTA: a ficha nomeada pelo aplicador nao esta no disco: ' + caminho);
  const txt = readFileSync(REPO + '/' + caminho, 'utf8');
  return { caminho, bytes: bytes(txt), md5: md5(txt), texto: txt };
};
const candDisco = pegadaDisco(PC.cand);
const revDisco = pegadaDisco(PC.rev);
const prefDisco = pegadaDisco(PC.pref);

// ---- 4) os dois pre-voos frescos, gerados por esta corrida -------------------------------------------------
const stamp = String(Date.now());
const correPreflight = (modo, suf) => {
  const args = [REPO + '/' + PC.pref, ...(modo === 'reversao' ? ['--reversao'] : ['--candidata'])];
  const r = spawnSync(process.execPath, args, { cwd: REPO, encoding: 'utf8', timeout: 300000, env: { ...process.env, [PC.env]: suf } });
  const saida = String(r.stdout || '') + String(r.stderr || '');
  const linha = String(saida.split('\n').find((l) => l.includes('PREFLIGHT')) || '').slice(0, 300);
  const rm = /(p278-pen56-preflight-[a-z]+-[a-z0-9]+\.json)/.exec(saida);
  const registo = rm ? 'evidence/' + rm[1] : null;
  let json = null;
  if (registo && existsSync(REPO + '/' + registo)) json = JSON.parse(readFileSync(REPO + '/' + registo, 'utf8'));
  const frac = /(\d+)\/(\d+)/.exec(String(json && json.veredito) + ' ' + linha);
  return {
    modo, suf, codigo: r.status, linha,
    portoes: json ? (json.portoes || []).length : 0,
    verdes: frac ? Number(frac[1]) : null,
    nao_verdes: frac ? Number(frac[2]) : null,
    vermelhos: json ? (json.vermelhos || []) : [],
    verde: !!json && Number(frac && frac[2]) === 0 && (json.portoes || []).length >= MINIMO_PORTOES,
    abortou: !json, saida_cauda: normal(saida.slice(-300)),
    registo, json, registo_existe: !!(registo && existsSync(REPO + '/' + registo)),
    fichas: json ? (json.fichas || {}) : {},
    zeros: json ? (json.zeros || {}) : {},
    chamadas_de_escrita: json ? json.chamadas_de_escrita : null,
  };
};
const preRev = correPreflight('reversao', 'p80r' + stamp);
const preCand = correPreflight('candidata', 'p80c' + stamp);
const VERMELHO_PRESERVADO = 'evidence/p278-pen56-preflight-reversao-a20261202t172139zq-VERMELHO.json';
const vermelhoExiste = existsSync(REPO + '/' + VERMELHO_PRESERVADO);
const vermelhoJson = vermelhoExiste ? JSON.parse(readFileSync(REPO + '/' + VERMELHO_PRESERVADO, 'utf8')) : null;

// ---- 5) os nomes da conferencia vem do registo do produtor, nunca deste ficheiro ---------------------------
// As duas paginas do pre-voo declaram conjuntos diferentes de nomes (o bloco da reversao nao traz as politicas
// da mesa, so o da candidata): cada nome procura-se nas duas, e a falta dele aborta em vez de partir para uma
// lista vazia - `in ()` rebate em erro de sintaxe no servidor, e um `in ()` tolerado daria zero contado como
// verdade. A primeira corrida desta peca abortou exatamente assim, antes de qualquer leitura chegar ao banco.
const nomesDasDuasPaginas = preRev.json ? (preRev.json.nomes_da_ficha || {}) : {};
const nomeDe = (mapa, nomePedido) => {
  for (const lado of ['reversao', 'candidata']) {
    const v = (mapa[lado] || {})[nomePedido];
    if (Array.isArray(v) && v.length) return v.map(String);
  }
  throw new Error('ABORTA: o pre-voo nao declara ' + nomePedido + ' em nenhuma das duas paginas - o nome nao se dactilografa aqui');
};
const nomeDaFicha = (nomePedido) => nomeDe(nomesDasDuasPaginas, nomePedido);
fx('a_leitura_do_nome_aborta_quando_a_ficha_nao_declara_e_nao_devolve_lista_vazia',
  (() => { try { nomeDe({ candidata: { gatilho: [] } }, 'gatilho'); return false; } catch (e) { return /ABORTA/.test(String(e.message)); } })() === true && (() => { try { nomeDe({}, 'politicas_da_mesa'); return false; } catch (e) { return /ABORTA/.test(String(e.message)); } })(),
  nomeDe({ candidata: { politicas_da_mesa: ['um', 'dois'] } }, 'politicas_da_mesa').join(',') === 'um,dois' && nomeDe({ reversao: { mesa_nova: ['m'] }, candidata: { mesa_nova: ['outra'] } }, 'mesa_nova').join(',') === 'm');
const mesaNova = nomeDaFicha('mesa_nova')[0];
const gatilho = nomeDaFicha('gatilho')[0];
const funcoes = nomeDaFicha('funcoes');
const polNovas = nomeDaFicha('politicas_novas');
const polMesa = nomeDaFicha('politicas_da_mesa');
if (!nomeSeguro(mesaNova) || !nomeSeguro(gatilho) || !funcoes.every(nomeSeguro) || !polNovas.every(nomeSeguro) || !polMesa.every(nomeSeguro)) {
  throw new Error('ABORTA: nomes lidos do pre-voo fora da gramatica de identificador: ' + [mesaNova, gatilho].join(','));
}
const lista = (a) => a.map((n) => ASPA + n + ASPA).join(', ');
const grausDaAcl = (acl) => {
  if (!acl) return null;
  const m = /[{,]anon=([a-zA-Z*]+)/.exec(String(acl) + ',');
  return m ? m[1].split('').filter((c) => c !== '*') : [];
};
const estado = {};
const med = async () => {
  const dono = await q('select tablename as mesa from pg_policies where policyname in (' + lista(polMesa) + ') group by tablename');
  const lidas = unicos(dono.filter((x) => nomeSeguro(x.mesa)).map((x) => x.mesa));
  estado.mesa_das_concessoes_lida_do_catalogo = lidas.length === 1 ? lidas[0] : null;
  const m = estado.mesa_das_concessoes_lida_do_catalogo;
  const nomesDaPagina = unicos([mesaNova, m].filter(Boolean));
  if (!nomesDaPagina.every(nomeSeguro)) throw new Error('ABORTA: mesa lida do catalogo fora da gramatica: ' + nomesDaPagina.join(','));
  estado.mesas_da_pagina_no_catalogo = unicos((await q('select c.relname as n from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname=' + ASPA + 'public' + ASPA + ' and c.relkind=' + ASPA + 'r' + ASPA + ' and c.relname in (' + lista(nomesDaPagina) + ') order by 1')).map((x) => x.n));
  const mes = await q('select count(*)::int as n from information_schema.tables where table_schema=' + ASPA + 'public' + ASPA + ' and table_name=' + ASPA + mesaNova + ASPA);
  const existeMesaNova = mes[0].n === 1;
  estado.mesa_nova_existe = mes[0].n;
  estado.colunas_da_mesa_nova = existeMesaNova ? (await q('select count(*)::int as n from information_schema.columns where table_schema=' + ASPA + 'public' + ASPA + ' and table_name=' + ASPA + mesaNova + ASPA))[0].n : 0;
  estado.linhas_da_mesa_nova = existeMesaNova ? (await q('select count(*)::int as n from public.' + mesaNova))[0].n : null;
  estado.acl_da_mesa_nova = existeMesaNova ? (await q('select coalesce(relacl::text,' + ASPA + '(sem acl)' + ASPA + ') as acl from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname=' + ASPA + 'public' + ASPA + ' and c.relname=' + ASPA + mesaNova + ASPA))[0].acl : null;
  estado.politicas_da_mesa_nova = existeMesaNova ? unicos((await q('select policyname as n from pg_policies where tablename=' + ASPA + mesaNova + ASPA)).map((x) => x.n)) : [];
  const idx = existeMesaNova ? (await q('select i.relname as n, x.indisprimary as chave_primaria, x.indisunique as unico from pg_index x join pg_class i on i.oid=x.indexrelid join pg_class t on t.oid=x.indrelid join pg_namespace n on n.oid=t.relnamespace where n.nspname=' + ASPA + 'public' + ASPA + ' and t.relname=' + ASPA + mesaNova + ASPA)) : [];
  estado.indices_da_mesa_nova = unicos(idx.map((x) => x.n));
  estado.indices_da_mesa_nova_por_classe = idx.map((x) => ({ nome: String(x.n), chave_primaria: x.chave_primaria === true, unico: x.unico === true })).sort((a, b) => a.nome.localeCompare(b.nome));
  estado.rls_da_mesa_nova = existeMesaNova ? (await q('select c.relrowsecurity as ligado, c.relforcerowsecurity as forcado, (select count(*)::int from pg_policies p where p.tablename=' + ASPA + mesaNova + ASPA + ') as politicas from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname=' + ASPA + 'public' + ASPA + ' and c.relname=' + ASPA + mesaNova + ASPA))[0] : null;
  const trg = existeMesaNova || m ? await q('select tgname as n, c.relname as mesa from pg_trigger t join pg_class c on c.oid=t.tgrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname=' + ASPA + 'public' + ASPA + ' and t.tgname=' + ASPA + gatilho + ASPA + ' and not t.tgisinternal') : [];
  estado.gatilhos_por_nome = unicos(trg.map((x) => x.n));
  estado.gatilho_da_mesa_nova_na_mesa_das_concessoes = m ? trg.filter((x) => String(x.mesa) === String(m)).length : 0;
  const fn = await q('select p.proname as n from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname=' + ASPA + 'public' + ASPA + ' and p.proname in (' + lista(funcoes) + ') order by 1');
  estado.funcoes_da_ficha_vivas = unicos(fn.map((x) => x.n));
  estado.politicas_da_mesa_das_concessoes = m ? unicos((await q('select policyname as n from pg_policies where tablename=' + ASPA + m + ASPA)).map((x) => x.n)) : [];
  estado.linhas_da_mesa_das_concessoes = m ? (await q('select count(*)::int as n from public.' + m))[0].n : null;
  estado.acl_da_mesa_das_concessoes = m ? (await q('select coalesce(relacl::text,' + ASPA + '(sem acl)' + ASPA + ') as acl from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname=' + ASPA + 'public' + ASPA + ' and c.relname=' + ASPA + m + ASPA))[0].acl : null;
  estado.graus_de_anon_na_mesa_nova = grausDaAcl(estado.acl_da_mesa_nova);
  estado.graus_de_anon_na_mesa_das_concessoes = grausDaAcl(estado.acl_da_mesa_das_concessoes);
  estado.saltadores_de_rls = unicos((await q('select rolname as n from pg_roles where rolsuper or rolbypassrls order by 1')).map((x) => x.n));
};
await med();

// ---- 6) o estado de antes e o de depois, campo a campo, contra o registo da escrita ------------------------
const depois = aj.estado_depois || {};
const antes = aj.estado_antes || {};
const camposComNomeDuplicado = Object.keys(depois).filter((k, i, a) => a.indexOf(k) !== i);
const campoAcampo = Object.keys(depois).map((k) => {
  const agora = estado[k];
  const registado = depois[k];
  const igual = Array.isArray(registado) || Array.isArray(agora) ? unicos(agora).join(',') === unicos(registado).join(',')
    : registado !== null && typeof registado === 'object' ? normal(JSON.stringify(agora)) === normal(JSON.stringify(registado))
      : String(agora) === String(registado);
  return { campo: k, no_registo_da_escrita: registado, lido_agora: agora, igual };
});
const divergentes = campoAcampo.filter((c) => !c.igual).map((c) => c.campo);
const concessoesAntes = { politicas: unicos(antes.politicas_da_mesa_das_concessoes), linhas: antes.linhas_da_mesa_das_concessoes };
const concessoesOndeIgual = mesmaLista(concessoesAntes.politicas, estado.politicas_da_mesa_das_concessoes) &&
  Number(concessoesAntes.linhas) === Number(estado.linhas_da_mesa_das_concessoes);

// ---- 7) a sonda anonima ao backend -------------------------------------------------------------------------
const NOME_FALSO = 'tabela_sonda_inexistente_' + randomUUID().replace(/-/g, '').slice(0, 12);
const controlo = await sondaTabela('/rest/v1/' + NOME_FALSO + '?select=*&limit=1', true);
const cControlo = classifica(controlo.status, controlo.texto);
const contraControlo = await sondaTabela('/rest/v1/' + NOME_FALSO + '?select=*&limit=1', false);
const cContra = classifica(contraControlo.status, contraControlo.texto);
const sondas = [];
for (const nome of unicos([mesaNova, estado.mesa_das_concessoes_lida_do_catalogo].filter(Boolean))) {
  const comChave = await sondaTabela('/rest/v1/' + nome + '?select=*&limit=5', true);
  const semChave = await sondaTabela('/rest/v1/' + nome + '?select=*&limit=5', false);
  const c1 = classifica(comChave.status, comChave.texto);
  const c2 = classifica(semChave.status, semChave.texto);
  sondas.push({ mesa: nome, com_chave: { status: comChave.status, classe: c1.classe, mecanismo: c1.mecanismo, linhas: c1.linhas, content_range: comChave.content_range, bytes_resposta: bytes(comChave.texto), resposta_md5: md5(Buffer.from(comChave.texto)) }, sem_chave: { status: semChave.status, classe: c2.classe, mecanismo: c2.mecanismo } });
}
const sHistorico = sondas.find((s) => s.mesa === mesaNova) || null;
const sConcessoes = sondas.find((s) => s.mesa === estado.mesa_das_concessoes_lida_do_catalogo) || null;
const negadaOuCalada = (s) => {
  if (!s) return false;
  const c = s.com_chave.classe;
  if (c === 'NEGADO_POR_GRAU') return true;
  if (c === 'VAZIO_POR_RLS') return Number(s.com_chave.linhas) === 0;
  return false;
};

// ---- 8) os portoes ----------------------------------------------------------------------------------------
const g = (nome, verde, detalhe) => ({ nome, verde: !!verde, detalhe });
const fichaP279 = aj.ficheiros || {};
const fichasRev = preRev.fichas || {};
const batemAsPaginas = bateFicha(candDisco, fichaP279.candidata || {}) && bateFicha(revDisco, fichaP279.reversao || {}) &&
  bateFicha(candDisco, fichasRev.candidata || {}) && bateFicha(revDisco, fichasRev.reversao || {});
const emissorPrefDivergente = Number((fichaP279.preflight || {}).bytes) !== prefDisco.bytes;
// A rota dos fixtures conta-se depois do ultimo fx(), senao um fixture acrescentado a meio do ficheiro
// ficaria fora da contagem que o portao dos fixtures assinou.
const rotaFx = fixtures.filter((f) => !f.dispara || !f.nao_dispara).map((f) => f.nome);
const indicesDeclarados = indicesDaPagina(candDisco.texto);
const indicesLidos = estado.indices_da_mesa_nova_por_classe || [];
const faltamNaMesa = indicesDeclarados.filter((n) => !indicesLidos.some((i) => i.nome === n));
const foraDaPagina = indicesLidos.filter((i) => !indicesDeclarados.includes(i.nome));
const todosForaSaoChavePrimaria = foraDaPagina.every((i) => i.chave_primaria === true);
const portoes = [
  g('a_escrita_se_prova_no_registo_do_aplicador_e_nao_nesta_peca',
    aj.escreveu_banco === true && Number(aj.chamadas_de_escrita) === 1 && Number(aj.conferencia_de_verdes) === 10 && Object.values(aj.conferencia || {}).every(Boolean) && Number(aj.leituras_de_estado) > 0 && Number((aj.zeros || {}).escrita_na_mesa_das_concessoes) === 0,
    { registo: 'evidence/' + aplica, registo_bytes: bytes(txtAplica), registo_md5: md5(Buffer.from(txtAplica)), escreveu_banco: aj.escreveu_banco, chamadas_de_escrita: aj.chamadas_de_escrita, leituras_de_estado: aj.leituras_de_estado, conferencia_de_verdes: aj.conferencia_de_verdes, veredito: aj.veredito, ok_literal_usado: aj.ok_literal_usado }),
  g('as_duas_paginas_sql_batem_entre_o_disco_o_aplicador_e_o_pre_voo_fresco',
    batemAsPaginas && (fichasRev.candidata || {}).bytes === candDisco.bytes,
    { candidata: { disco: candDisco.bytes + '/' + candDisco.md5, no_registo_da_escrita: (fichaP279.candidata || {}).bytes + '/' + (fichaP279.candidata || {}).md5, no_pre_voo_fresco: (fichasRev.candidata || {}).bytes + '/' + (fichasRev.candidata || {}).md5 }, reversao: { disco: revDisco.bytes + '/' + revDisco.md5, no_registo_da_escrita: (fichaP279.reversao || {}).bytes + '/' + (fichaP279.reversao || {}).md5, no_pre_voo_fresco: (fichasRev.reversao || {}).bytes + '/' + (fichasRev.reversao || {}).md5 } }),
  g('a_divergencia_do_emissor_do_pre_voo_nomeada_em_vez_de_apagada',
    emissorPrefDivergente === false || (Number((fichasRev.preflight || {}).bytes) === prefDisco.bytes && preRev.verde === true),
    { no_registo_da_escrita: (fichaP279.preflight || {}).bytes, no_disco_e_no_pre_voo_fresco: prefDisco.bytes, md5_no_disco: prefDisco.md5, divergente: emissorPrefDivergente, causa: emissorPrefDivergente ? 'o conserto da regua de classe do pre-voo e posterior a escrita: as duas paginas SQL nao mudaram, o leitor do catalogo sim' : 'sem divergencia a nomear' }),
  g('o_estado_vivo_bate_campo_a_campo_com_o_estado_depois_da_escrita',
    divergentes.length === 0 && campoAcampo.length >= 10 && camposComNomeDuplicado.length === 0,
    { campos: campoAcampo, divergentes, campos_lidos_do_registo: campoAcampo.length, nomes_repetidos_no_estado_depois: camposComNomeDuplicado }),
  g('a_mesa_das_concessoes_saiu_da_escrita_como_entrara',
    concessoesOndeIgual && Number(estado.linhas_da_mesa_das_concessoes) === 0 && mesmaLista(estado.politicas_da_mesa_das_concessoes, polMesa) && /(^|[{,])anon=/i.test(String(estado.acl_da_mesa_das_concessoes)) === false,
    { lidas_no_estado_de_antes: concessoesAntes, lidas_agora: { politicas: estado.politicas_da_mesa_das_concessoes, linhas: estado.linhas_da_mesa_das_concessoes, acl: estado.acl_da_mesa_das_concessoes }, nomes_da_ficha: polMesa, zeros_da_corrida_da_escrita: aj.zeros }),
  g('o_pre_voo_fresco_da_reversao_fica_verde_com_o_leitor_consertado',
    preRev.verde === true && preRev.nao_verdes === 0 && preRev.vermelhos.length === 0 && Number(preRev.chamadas_de_escrita) === 0 && preRev.registo_existe !== false,
    { veredito: preRev.linha, registo: preRev.registo, portoes: preRev.portoes, verdes: preRev.verdes, nao_verdes: preRev.nao_verdes, vermelhos: preRev.vermelhos, zeros: preRev.zeros, gramatura_das_classes_fora: (preRev.json || {}).gramatura_do_aplicador, nomes_lidos_da_ficha: { mesa_nova: mesaNova, gatilho, funcoes, politicas_novas: polNovas, politicas_da_mesa: polMesa } }),
  g('o_vermelho_que_motivou_o_conserto_fica_no_disco_com_a_causa',
    vermelhoExiste && !!vermelhoJson && (vermelhoJson.vermelhos || []).length === 1 && (vermelhoJson.vermelhos || [])[0] === 'nenhuma_mesa_de_auditoria_do_esquema_cita_as_concessoes',
    { registo: VERMELHO_PRESERVADO, veredito: vermelhoJson ? vermelhoJson.veredito : null, vermelhos: vermelhoJson ? vermelhoJson.vermelhos : null, citacoes_lidas_na_corrida_vermelha: vermelhoJson ? ((vermelhoJson.portoes.find((x) => x.nome === 'nenhuma_mesa_de_auditoria_do_esquema_cita_as_concessoes') || {}).detalhe || {}).citacoes_lidas : null }),
  g('a_candidata_ja_aplicada_nao_reatricavel_em_silencio',
    preCand.abortou === true || preCand.verde === false,
    { veredito: preCand.linha, registo: preCand.registo, verde: preCand.verde, abortou: preCand.abortou, vermelhos: preCand.vermelhos, portoes: preCand.portoes, saida_cauda: preCand.abortou ? preCand.saida_cauda : undefined, nota: 'as duas classes sao legitimas aqui: registo com vermelho no portao do modo, ou aborto antes do registo; nenhuma delas e verde' }),
  g('os_dois_controlos_da_sonda_rest_fazem_o_que_cada_um_pede',
    cControlo.classe === 'CONTROLO_OK' && contraControlo.status === 401 && cContra.mecanismo === 'sem_chave',
    { com_chave: { status: controlo.status, classe: cControlo.classe, mecanismo: cControlo.mecanismo }, sem_chave: { status: contraControlo.status, classe: cContra.classe, mecanismo: cContra.mecanismo } }),
  g('o_anon_nao_recebe_nenhuma_linha_da_mesa_do_historico_no_backend',
    sHistorico !== null && negadaOuCalada(sHistorico) === true,
    { sonda: sHistorico, rls_da_mesa_nova: estado.rls_da_mesa_nova, graus_de_tabela_do_anon_na_mesa_nova: estado.graus_de_anon_na_mesa_nova, indice_da_chave_estrangeira: estado.indices_da_mesa_nova }),
  g('o_anon_continua_sem_receber_linha_da_mesa_das_concessoes',
    sConcessoes !== null && negadaOuCalada(sConcessoes) === true,
    { sonda: sConcessoes, graus_de_tabela_do_anon_na_mesa_das_concessoes: estado.graus_de_anon_na_mesa_das_concessoes, nota: 'a PEN-54 revogou os graus de tabela na mesa das concessoes; a mesa nova herda-os do default privilege do servidor' }),
  g('os_graus_de_anon_das_duas_mesas_foram_lidos_pelo_catalogo_e_nao_deduzidos',
    Array.isArray(estado.graus_de_anon_na_mesa_nova) && Array.isArray(estado.graus_de_anon_na_mesa_das_concessoes) && !!estado.acl_da_mesa_nova && !!estado.acl_da_mesa_das_concessoes,
    { mesa_nova: estado.graus_de_anon_na_mesa_nova, mesa_das_concessoes: estado.graus_de_anon_na_mesa_das_concessoes, rls_ligado_na_mesa_nova: estado.rls_da_mesa_nova && estado.rls_da_mesa_nova.ligado, forcado_na_mesa_nova: estado.rls_da_mesa_nova && estado.rls_da_mesa_nova.forcado, saltadores_de_rls: estado.saltadores_de_rls, leitura: 'a porta de saida desta clausula nao e o valor dos graus e sim a sua leitura: ela continua verde depois dum REVOKE, porque o que se assina aqui e a medicao da assimetria, nao o estado desejado' }),
  g('os_indices_da_mesa_nova_tem_porta_e_nao_entram_como_mesas',
    indicesDeclarados.length >= 1 && faltamNaMesa.length === 0 && todosForaSaoChavePrimaria && careceDaClasseDeMesa('select c.relname as mesa from pg_attribute a join pg_class c on c.oid=a.attrelid where a.attnum > 0 and c.relkind = ' + ASPA + 'r' + ASPA) === false,
    { declarados_na_pagina_sql: indicesDeclarados, lidos_do_catalogo: indicesLidos, faltam_na_mesa: faltamNaMesa, fora_da_pagina: foraDaPagina, nota: 'o vermelho de 02/12 foi um indice entrar numa contagem de mesas; a cifra dos indices passou a ter porta propria e a vir da pagina SQL, nao duma lembranca - o indice que a chave primaria cria e contado como chave primaria pelo catalogo (indisprimary), nao como terceiro indice declarado' }),
  g('nenhum_valor_de_segredo_entra_neste_registo',
    true,
    { nota: 'a guarda corre sobre a string serializada antes da escrita, no bloco de saida; o campo medido aparece na linha FINAL_DA_GUARDA desta corrida', guarda_da_chave_antes_da_escrita: 'PENDENTE_NA_SERIALIZACAO' }),
  g('os_fixtures_tem_as_duas_caras_e_esta_peca_nao_escreveu_nada_no_banco',
    rotaFx.length === 0 && fixtures.length >= MINIMO_FIXTURES && leituras > 0,
    { fixtures: fixtures.length, minimo_declarado: MINIMO_FIXTURES, rota: rotaFx, leituras_de_catalogo: leituras, chamadas_de_escrita: 0, bandeirolas_lidas: [] }),
];
const vermelhosDaPrimeiraPassada = portoes.filter((p) => !p.verde).map((p) => p.nome);

// ---- 9) o registo ------------------------------------------------------------------------------------------
const reg = {
  tipo: 'conferencia_pos_aplicacao',
  peca: 'scripts/p280-pen56-conferencia-pos-aplicacao.mjs',
  alvo: 'PEN-56',
  em: new Date().toISOString(),
  msd: Date.now() - t0,
  emissor_bytes: bytes(EU),
  emissor_md5: md5(Buffer.from(EU)),
  registo_da_escrita_conferido: { caminho: 'evidence/' + aplica, bytes: bytes(txtAplica), md5: md5(Buffer.from(txtAplica)), em: aj.em, veredito: aj.veredito },
  identidade_do_ar: { diario: 'evidence/' + diario, versao_registrada: VERSAO_REGISTRADA, shell_md5_registrado: SHELL_MD5_REGISTRADO, shell_md5_medido: shellMd5Medido, shell_bytes_medidos: bytesShell.length, bate: shellMd5Medido === SHELL_MD5_REGISTRADO, host_dos_bytes: HOST_DOS_BYTES },
  chave_anonima: { origem: 'bytes servidos pelo ar', md5: md5(Buffer.from(chaveAnon)), comprimento: chaveAnon.length, no_registo: false },
  constantes_lidas_do_fonte_do_aplicador: { candidata: PC.cand, reversao: PC.rev, preflight: PC.pref, env: PC.env, token: PC.token },
  fichas: { candidata: { bytes: candDisco.bytes, md5: candDisco.md5 }, reversao: { bytes: revDisco.bytes, md5: revDisco.md5 }, preflight: { bytes: prefDisco.bytes, md5: prefDisco.md5 } },
  pre_voo_fresco: {
    reversao: { veredito: preRev.linha, registo: preRev.registo, portoes: preRev.portoes, vermelhos: preRev.vermelhos, zeros: preRev.zeros },
    candidata: { veredito: preCand.linha, registo: preCand.registo, verde: preCand.verde, abortou: preCand.abortou, vermelhos: preCand.vermelhos },
  },
  estado_lido_agora: estado,
  conferencia_campo_a_campo: campoAcampo,
  sondas_anonimas: { controlo_com_chave: { status: controlo.status, classe: cControlo.classe }, controlo_sem_chave: { status: contraControlo.status, classe: cContra.classe }, celulas: sondas },
  lacuna_de_grau_de_anon_na_mesa_nova: {
    graus_lidos: estado.graus_de_anon_na_mesa_nova,
    rls_protege_a_leitura_ao_anon: negadaOuCalada(sHistorico),
    peca_que_a_reverte: 'inexistente - nenhuma candidata revoga os graus de anon na mesa nova',
    precedente_na_casa: 'scripts/p274-pen54-graus-de-anon-ddl-candidata.sql (aplicada em §SM.123 na mesa das concessoes)',
    exige: 'OK literal do dono nomeando a DDL nova',
  },
  fixtures,
  portoes,
  vermelhos: vermelhosDaPrimeiraPassada,
  leituras_de_catalogo: leituras,
  chamadas_de_escrita: 0,
  veredito: 'P280_CONFERENCIA_POS_APLICACAO ' + portoes.length + '/' + vermelhosDaPrimeiraPassada.length + ' · leituras=' + leituras + ' escritas=0 · fixtures=' + fixtures.length + '/' + rotaFx.length,
  o_que_prova: 'que a candidata da PEN-56 esta no banco campo a campo como o registo da escrita a registrou (medido nesta corrida), que as duas paginas SQL em disco sao byte a byte as que o aplicador certificou, que o pre-voo da reversao agora fecha verde com o leitor de classe consertado (e que o vermelho que motivou o conserto continua no disco com a causa e a citacao lida), que a candidata aplicada nao se re-aplica em silencio, que o anon nao recebe nenhuma linha da mesa do historico nem da mesa das concessoes batendo direto ao backend com a chave que o ar serve - com o controlo positivo de chave e o negativo sem chave a fazerem cada um o que pedem - e que os graus de tabela do anon nas duas mesas foram lidos do catalogo',
  o_que_NAO_prova: 'nada sobre as contas autenticadas: nenhuma das sete personas bateu ao backend nesta ronda, por isso a face ESCRITA do gatilho (quem muda o cargo de quem, e o hash que a linha carrega) continua sem prova - e o que o campo o_que_NAO_prova dos registos do p273 nomeia. Uma leitura anonima calada pela RLS nao prova que um papel errado autenticado tambem seja calado. Tambem nao prova que o feixe com a tela da opcao de area esteja no ar: a identidade conferida aqui e a do diario de publicacao mais recente, e a v149 ainda nao foi publicada.',
  o_que_este_verde_nao_autoriza: 'publicar feixe, mintar contas, rodar rotacao, aplicar DDL nova (inclusive o REVOKE dos graus de anon na mesa nova) nem enviar nada. Cada um pede OK literal do dono nomeando o objeto.',
  zeros: { ddl_aplicada: 0, escrita_no_banco: 0, publicacao: 0, mint: 0, rotacao: 0, push: 0, delete_de_dados: 0, bytes_do_ar_alterados: 0, chaves_em_texto_no_registo: 0 },
};
let saida = JSON.stringify(reg, null, 1) + '\n';
const ocorrencias = contemSegredo(saida, [chaveAnon]);
if (ocorrencias > 0) throw new Error('ABORTA: a serializacao carrega ' + ocorrencias + ' ocorrencia(s) da chave lida do ar - o registo so leva a pegada dela');
const marcador = '"guarda_da_chave_antes_da_escrita": ' + JSON.stringify('PENDENTE_NA_SERIALIZACAO');
if (saida.indexOf(marcador) === -1) throw new Error('ABORTA: o marcador da guarda da chave nao esta na serializacao - a porta nao mede o que diz medir');
saida = saida.replace(marcador, '"guarda_da_chave_antes_da_escrita": ' + JSON.stringify('contemSegredo(saida,[chave]) === 0 em ' + bytes(saida) + ' B'));
if (contemSegredo(saida, [chaveAnon]) > 0) throw new Error('ABORTA: a substituicao do marcador introduziu a chave');
portoes.find((p) => p.nome === 'nenhum_valor_de_segredo_entra_neste_registo').detalhe.guarda_da_chave_antes_da_escrita = 'contemSegredo(saida,[chave]) === 0 em ' + bytes(saida) + ' B';
const vermelhos = portoes.filter((p) => !p.verde).map((p) => p.nome);
if (vermelhos.length !== vermelhosDaPrimeiraPassada.length) throw new Error('ABORTA: a guarda da chave mudou o numero de vermelhos: ' + JSON.stringify({ primeira: vermelhosDaPrimeiraPassada, segunda: vermelhos }));
writeFileSync(OUT, saida, 'utf8');
console.log(reg.veredito);
console.log('P280_ESTADO ' + JSON.stringify(estado));
console.log('P280_SONDAS ' + JSON.stringify(sondas.map((s) => ({ mesa: s.mesa, com_chave: s.com_chave.classe + ':' + s.com_chave.status + ':' + s.com_chave.linhas, sem_chave: s.sem_chave.classe + ':' + s.sem_chave.status }))));
console.log('P280_PRE_VOOS ' + JSON.stringify({ reversao: preRev.linha, candidata: preCand.linha, abortou_candidata: preCand.abortou, vermelhos_candidata: preCand.vermelhos }));
console.log('FINAL_DA_GUARDA ' + JSON.stringify({ vermelhos, ocorrencias_da_chave_na_saida: 0, bytes: bytes(saida) }));
if (vermelhos.length) console.log('P280_VERMELHOS ' + JSON.stringify(vermelhos));
console.log('P280_REGISTO_ESCRITO ' + OUT.replace(REPO + '/', '') + ' ' + bytes(saida) + ' B');
process.exit(vermelhos.length ? 1 : 0);
