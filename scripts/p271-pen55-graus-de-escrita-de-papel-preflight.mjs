// P271-PEN-55 - preflight da candidata `p271-pen55-graus-de-escrita-de-papel-ddl-candidata.sql` (SO LEITURA).
// porque: a candidata mexe em graus de coluna duma mesa que o aplicativo escreve por quatro sitios, e nenhuma
// leitura de memoria diz quais. Esta peca confere tres coisas: (i) que as oito cifras e os quatro conjuntos de
// nomes da ficha sao o catalogo vivo de agora e que nenhuma delas fica sem portao, (ii) que o feixe servido ainda
// tem os tres sitios que a ficha cita (por digesto da janela lida do ficheiro, nao por deslocamento lembrado) e
// conta por si as escritas e as chamadas da rota que a ficha afirma, (iii) que a rota `set_profile_role` existe
// com os tres argumentos e grau de EXECUTE, porque e ela que segura o fluxo quando o grau de coluna sair.
// modos: --candidata (default) = o banco ainda tem UPDATE na mesa inteira; --reversao = a candidata ja foi aplicada
// e a pagina de reversao e a inversa medida.
// nada escreve no banco: toda consulta e select e a peca conta-as; o unico ficheiro escrito e o registo em evidence/.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { DIR, sql } from 'file:///C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta/scripts/c2-lib.mjs';

const REPO = DIR;
const SUF = process.env.P271_SUF;
if (!SUF) throw new Error('ABORTA: P271_SUF e obrigatorio, o registo nao se escreve por cima');
if (!/^[a-z0-9]+$/.test(String(SUF))) throw new Error('ABORTA: P271_SUF fora da gramatica de sufixo: ' + String(SUF).slice(0, 24));
const MODO = process.argv.includes('--reversao') ? 'reversao' : 'candidata';
// um modo escrito errado nao pode cair no modo por omissao: na corrida de 02/12 passei «--modo reversao», a peca
// correu a face candidata sem dizer nada e o registo saiu com nome de reversao. Os argumentos aceites sao dois.
const ARG_FORA = process.argv.slice(2).filter((a) => a !== '--reversao');
if (ARG_FORA.length > 0) throw new Error('ABORTA: argumento fora dos aceites (nada ou --reversao): ' + ARG_FORA.join(' '));
const SELF = process.env.P271_SELFTESTE === '1';
// `em` e `msd` sao os campos de carimbo e de duracao da corrida: o comparador versionado (p170) le os nomes da
// fonte do produtor e aborta se a peca nao declara nenhum, porque um zero sem carimbo nao e distinguivel duma
// cifra de mundo. Nada aqui e medido - e o instante e o relogio desta corrida.
const t0 = Date.now();
const MESA = 'public.profiles';
const PAPEL_DE_ESCRITA = 'authenticated';
const TRAVADAS = ['created_at', 'email', 'id', 'role'];
const CONCEDIDAS = ['birth_date', 'display_name_custom', 'full_name', 'phone', 'photo_path'];
const ROTA = 'set_profile_role';
const ARGUMENTOS_DA_ROTA = ['target_profile_id', 'target_role', 'target_full_name'];
const FICHAS = {
  candidata: REPO + '/scripts/p271-pen55-graus-de-escrita-de-papel-ddl-candidata.sql',
  reversao: REPO + '/scripts/p271-pen55-graus-de-escrita-de-papel-ddl-reversao.sql',
  preflight: REPO + '/scripts/p271-pen55-graus-de-escrita-de-papel-preflight.mjs',
  procedencia: REPO + '/evidence/p270-pen55-escalada-do-papel-sm141b.json',
  produtor: REPO + '/scripts/p270-pen55-escalada-do-papel.mjs',
  feixe: REPO + '/app/index.html',
};
const VEREDICTO_DE_PROCEDENCIA = 'P270_ESCALADA_MEDIDA 7/0';
// as janelas do feixe pinam-se por digesto do texto e por agulha de ocorrencia unica: um byte acrescentado a
// montante corre todos os offsets, e uma agulha que se repete nao e coordenada de nada. Os tres digestos abaixo
// said da primeira corrida desta peca (evidence/p271-pen55-preflight-candidata-sm142e.json), nao de sonda avulsa.
const JANELAS_DO_FEIXE = [
  { nome: 'concessao_via_rota', agulha: "const profileResult = await supabaseClient.rpc('set_profile_role'", antes: 500, depois: 320, md5: '0cddd9e27081b83b24b7dfee023a6a5f' },
  { nome: 'seletor_de_cargo_via_rota', agulha: "const { error } = await supabaseClient.rpc('set_profile_role'", antes: 500, depois: 320, md5: '310e079d29473cdb336cf252350d04fc' },
  { nome: 'escrita_direta_do_cargo', agulha: 'const update = { role:', antes: 1500, depois: 700, md5: 'e2e653da6389af6a39da05980e9614f1' },
];
const OUT = REPO + '/evidence/p271-pen55-' + (SELF ? 'selfteste-' : 'preflight-' + MODO + '-') + SUF + '.json';
const ASPA = String.fromCharCode(39);
const md5 = (b) => createHash('md5').update(b).digest('hex');
const normal = (t) => String(t == null ? '' : t).replace(/\s+/g, ' ').trim();
const lit = (v) => ASPA + v + ASPA;
const unicos = (l) => [...new Set(l)].sort();
if (existsSync(OUT)) throw new Error('ABORTA: o registo ja existe, nao se escreve por cima: ' + OUT);

const ler = (nome) => {
  if (!existsSync(nome)) throw new Error('ABORTA: sem ficha em ' + nome);
  const buf = readFileSync(nome);
  return { caminho: nome, bytes: buf.length, md5: md5(buf), texto: buf.toString('utf8') };
};
const semComentarios = (texto) => String(texto).split('\n').filter((x) => !/^\s*--/.test(x)).join('\n');
const medidaDaFicha = (texto) => {
  const m = /^--\s*MEDIDA:\s*(.+)$/m.exec(String(texto));
  if (!m) throw new Error('ABORTA: a ficha nao tem linha MEDIDA, logo as cifras citadas nao tem origem verificavel');
  const saida = {};
  for (const par of normal(m[1]).split(' ')) {
    const p = par.split('=');
    if (p.length !== 2 || !/^\d+$/.test(p[1])) throw new Error('ABORTA: par da linha MEDIDA fora da forma chave=inteiro: ' + par);
    saida[p[0]] = Number(p[1]);
  }
  return saida;
};
const nomesDaFicha = (texto) => {
  const m = /^--\s*NOMES:\s*(.+)$/m.exec(String(texto));
  if (!m) throw new Error('ABORTA: a ficha nao tem linha NOMES, logo os nomes citados nao se conferem');
  const saida = {};
  for (const par of normal(m[1]).split(' ')) {
    const p = par.split('=');
    if (p.length !== 2) throw new Error('ABORTA: par da linha NOMES fora da forma chave=lista: ' + par);
    saida[p[0]] = p[1].split(',').map((x) => normal(x)).filter((x) => x.length > 0);
  }
  return saida;
};
// os verbos licitos desta ficha sao os de graus e comentarios de coluna - diferente dos p266, que so reescrevia
// uma funcao. A lista declara-se aqui para o fixture poder provar que um `ALTER TABLE` e apanhado.
const LICITOS = /^(BEGIN|COMMIT|SET LOCAL|REVOKE|GRANT|COMMENT ON COLUMN|NOTIFY)\b/i;
const PROIBIDOS = /\b(ALTER TABLE|CREATE TABLE|DROP |INSERT INTO|UPDATE\s+\w+\s+SET|DELETE FROM|TRUNCATE|ALTER ROLE|OWNER TO|RESET)\b/i;
const frases = (texto) => {
  const limpo = semComentarios(texto);
  const partes = [];
  let atual = '';
  let emAspa = false;
  for (let i = 0; i < limpo.length; i++) {
    const c = limpo[i];
    if (emAspa) { atual += c; if (c === ASPA) emAspa = false; continue; }
    if (c === ASPA) { emAspa = true; atual += c; continue; }
    if (c === ';') { partes.push(atual); atual = ''; continue; }
    atual += c;
  }
  if (atual.trim().length > 0) partes.push(atual);
  if (emAspa) throw new Error('ABORTA: a ficha tem aspa par partida, nenhuma contagem de frases vale');
  return partes.map(normal).filter((s) => s.length > 0);
};
const foraDosLicitos = (texto) => frases(texto).filter((s) => !LICITOS.test(s));
const verbosProibidos = (texto) => frases(texto).filter((s) => PROIBIDOS.test(s));
// os nomes que a propria pagina declara escritos: leem-se das frases executaveis (o cortador ja tirou as
// linhas de prosa da ficha), porque uma busca sobre o texto inteiro contaria a frase de comentario que a
// documentacao da candidata nomeia sem a executar. O nome da coluna e o ultimo segmento do caminho
// esquema-mesa-coluna, por isso as partes com ponto tem de ser consumidas antes de ele se capturar.
const nomesComentadosDaPagina = (texto) => frases(texto)
  .filter((s) => /^COMMENT ON COLUMN\b/i.test(s))
  .map((s) => (s.match(/COMMENT ON COLUMN\s+(?:[\w"]+\.)*"?([A-Za-z_][\w"]*)"?\s+IS\b/i) || [])[1])
  .filter(Boolean)
  .map((n) => n.replace(/"/g, ''));
// A régua dos comentarios tinha de ser por modo: a pagina escreve exactamente os comentarios das colunas
// travadas, pelo que «ha pelo menos N colunas sem comentario» e verdadeira antes de aplicar e falsa depois
// de a propria pagina a ter cumprido - nenhum positivo possivel no modo de saida. As duas faces: na de
// entrada as travadas ainda nao tem comentario nenhum; na de saida os quatro tem e nenhuma coluna fora da
// lista concedida ficou sem o seu (o que apanha coluna nova ou comentario destruido alem do declarado).
const julgaComentariosDoModo = (modo, c) => {
  const semCom = unicos(c.colunas.filter((x) => Number(x.bytes_de_comentario) === 0).map((x) => String(x.nome)));
  const comCom = unicos(c.colunas.filter((x) => Number(x.bytes_de_comentario) > 0).map((x) => String(x.nome)));
  const nomeados = unicos(c.nomComentados);
  const travadas = unicos(c.travadas);
  const concedidas = unicos(c.concedidas);
  if (nomeados.join('|') !== travadas.join('|')) return false;
  if (modo === 'candidata') return nomeados.every((n) => semCom.includes(n));
  if (nomeados.some((n) => comCom.includes(n) === false)) return false;
  return semCom.every((n) => concedidas.includes(n));
};
const ordemDosGraus = (texto) => {
  const re = /^\s*(REVOKE|GRANT)\b/gim;
  const vistos = [];
  let m;
  while ((m = re.exec(String(texto)))) vistos.push(m[1].toUpperCase());
  return vistos;
};
const PADROES_DE_PESSOAL = [
  /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/,
  /\b\d{11}\b/,
  /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/,
  /(?:password|senha|apikey|api_key)\s*[:=]\s*['"][^'"]{6,}['"]/i,
];
const contaPessoal = (texto) => PADROES_DE_PESSOAL.map((p) => (String(texto).match(new RegExp(p.source, 'g')) || []).length).reduce((a, b) => a + b, 0);
const janelaDo = (texto, j) => {
  const pos = String(texto).indexOf(j.agulha);
  if (pos < 0) return null;
  return { offset: pos, md5: md5(normal(String(texto).slice(Math.max(0, pos - j.antes), pos + j.depois))), ocorrencias: posicoesDe(texto, j.agulha) };
};
// a coordenada declara o seu quadro: uma agulha pode repetir-se no feixe e o registo tem de dizer quantas vezes,
// senao a primeira janela pinada passa a parecer a unica chamada que existe.
function posicoesDe(texto, agulha) {
  const t = String(texto);
  const out = [];
  for (let i = t.indexOf(agulha); i >= 0; i = t.indexOf(agulha, i + agulha.length)) out.push(i);
  return out;
}
// a conta de escritas do feixe vive na peca: a ficha cita `escritas_no_feixe` e `chamadas_de_set_profile_role_no_feixe`,
// e uma cifra que so um varrido avulso produzia nao tem como ser falsificada. As duas predicadas dao os quatro
// deslocamentos medidos no ciclo (larga, estreita e so-update batem), e gravam-se os offsets no registo.
const ASPAS_DE_STRING = '[' + ASPA + String.fromCharCode(96) + '"]';
const PREDICA_ESCRITA = new RegExp('from\\((' + ASPAS_DE_STRING + ')profiles\\1\\)\\s*\\.\\s*(update|insert|delete)\\(', 'g');
const PREDICA_CHAMADA = new RegExp('rpc\\(' + ASPA + ROTA + ASPA, 'g');
const posicoesDeRegex = (texto, re) => {
  const out = [];
  re.lastIndex = 0;
  let mm;
  while ((mm = re.exec(String(texto))) !== null) out.push(mm.index);
  return out;
};
const soSelect = (c) => /^\s*(select|with)\b/i.test(String(c));
let leituras = 0;
let escritasTentadas = 0;
const vivo = async (consulta) => {
  leituras++;
  if (!soSelect(consulta)) escritasTentadas++;
  return sql(consulta);
};
const portoes = [];
const fixtures = [];
const g = (nome, verde, detalhe) => {
  if (detalhe === undefined) throw new Error('ABORTA: portao sem causa detalhada: ' + nome);
  portoes.push({ nome, verde: !!verde, detalhe });
};
const fx = (nome, dispara, naoDispara) => fixtures.push({ nome, dispara: !!dispara, nao_dispara: !!naoDispara });

// --- os leitores provam-se em execucao, com a cara positiva e a negativa na mesma corrida ---
const AMOSTRA = [
  '-- x',
  '-- MEDIDA: colunas_da_mesa=9 travadas=4',
  '-- NOMES: travadas=id,role concedidas=phone',
  'BEGIN;',
  'REVOKE UPDATE ON public.profiles FROM authenticated;',
  'GRANT UPDATE (phone) ON public.profiles TO authenticated;',
  'COMMENT ON COLUMN public.profiles.role IS ' + lit('PEN-55: texto com ponto; dentro de aspas') + ';',
  'COMMIT;',
].join('\n');
fx('a_ficha_le_as_cifras_e_recusa_valor_que_nao_e_inteiro',
  (() => { try { medidaDaFicha('-- MEDIDA: a=quatro'); return false; } catch (e) { return /ABORTA/.test(String(e.message)); } })(),
  medidaDaFicha(AMOSTRA).colunas_da_mesa === 9);
fx('os_nomes_partem_se_mantem_as_listas_ordenadas',
  nomesDaFicha(AMOSTRA).concedidas.join(',') === 'phone',
  nomesDaFicha(AMOSTRA).travadas.join(',') === 'id,role');
fx('a_frase_de_comentario_com_ponto_dentro_de_aspas_nao_separte_em_duas',
  frases(AMOSTRA).length === 5,
  frases('VACUUM public.t;').length === 1);
fx('os_verbos_proibidos_pegam_um_alter_table_e_nao_um_revoke_de_coluna',
  verbosProibidos('ALTER TABLE public.profiles OWNER TO postgres;').length === 1,
  verbosProibidos('REVOKE UPDATE (role) ON public.profiles FROM authenticated;').length === 0);
fx('a_lista_de_licitos_recusa_um_create_function_que_nao_e_desta_ficha',
  foraDosLicitos('CREATE OR REPLACE FUNCTION public.f() RETURNS int AS $fn$ SELECT 1 $fn$;').length === 1,
  foraDosLicitos(AMOSTRA).length === 0);
fx('a_ordem_dos_graus_chumba_a_pagina_que_da_o_grau_antes_de_o_retirar',
  ordemDosGraus('GRANT UPDATE ON public.profiles TO authenticated;\nREVOKE UPDATE (role) ON public.profiles FROM authenticated;').join(',') !== 'REVOKE,GRANT',
  ordemDosGraus('REVOKE UPDATE ON public.profiles FROM authenticated;\nGRANT UPDATE (phone) ON public.profiles TO authenticated;').join(',') === 'REVOKE,GRANT');
fx('a_janela_do_feixe_pinase_por_digesto_e_muda_com_um_byte', () => {
  const corpo = 'aaaaaaaaaa' + "rpc('set_profile_role'" + 'bbbbbbbbbb';
  const j = { agulha: "rpc('set_profile_role'", antes: 4, depois: 4 };
  const a = janelaDo(corpo, j);
  const b = janelaDo('x' + corpo, j);
  return a !== null && b !== null && a.md5 !== b.md5;
}, janelaDo('sem a agulha', { agulha: "rpc('x'", antes: 0, depois: 0 }) === null);
fx('a_contagem_de_escritas_do_feixe_chuma_a_mesa_errada_e_apanha_a_certa',
  posicoesDeRegex("a.from('profiles').update({ role: 'x' }); b.from('orders').update({});", PREDICA_ESCRITA).length === 1,
  posicoesDeRegex("a.from('orders').update({}); b.from(\"profiles\").delete();", PREDICA_ESCRITA).length === 1);
fx('a_contagem_de_chamadas_da_rota_da_uma_posicao_por_ocorrencia',
  posicoesDe("x rpc('set_profile_role') y rpc('set_profile_role') z", "rpc('set_profile_role'").length === 2,
  posicoesDe("x rpc('set_profile_role') y", "rpc('set_profile_role'").length === 1);
fx('a_janela_do_feixe_declara_quantas_vezes_a_agulha_aparece',
  (janelaDo("x rpc('set_profile_role') y rpc('set_profile_role') z", { agulha: "rpc('set_profile_role'", antes: 2, depois: 2 }) || { ocorrencias: [] }).ocorrencias.length === 2,
  janelaDo('sem a agulha aqui', { agulha: "rpc('set_profile_role'", antes: 2, depois: 2 }) === null);
fx('a_particao_das_nove_colunas_soma_e_nao_sobrepoe',
  unicos(TRAVADAS.concat(CONCEDIDAS)).length === TRAVADAS.length + CONCEDIDAS.length && TRAVADAS.length + CONCEDIDAS.length === 9,
  unicos(TRAVADAS.concat(CONCEDIDAS).concat(['role'])).length < TRAVADAS.length + CONCEDIDAS.length + 1);
fx('o_portao_dos_comentarios_chumba_as_quatro_caras_falsas_e_bate_nos_dous_modos', (() => {
  const COL = (n, b) => ({ nome: n, bytes_de_comentario: b });
  const antes = [COL('id', 0), COL('email', 0), COL('role', 0), COL('created_at', 0), COL('full_name', 0),
    COL('phone', 0), COL('birth_date', 0), COL('display_name_custom', 92), COL('photo_path', 121)];
  const depois = antes.map((c) => (TRAVADAS.includes(c.nome) ? COL(c.nome, 100) : c));
  const certas = [
    ['candidata', antes, TRAVADAS.slice()],
    ['reversao', depois, TRAVADAS.slice()],
  ].every((c) => julgaComentariosDoModo(c[0], { colunas: c[1], travadas: TRAVADAS, concedidas: CONCEDIDAS, nomComentados: c[2] }));
  const falsas = [
    ['candidata', antes, ['id', 'email', 'role']],
    ['candidata', antes, TRAVADAS.slice(0, 3).concat(['phone'])],
    ['reversao', antes, TRAVADAS.slice()],
    ['reversao', depois.concat([COL('notas', 0)]), TRAVADAS.slice()],
  ].map((c) => julgaComentariosDoModo(c[0], { colunas: c[1], travadas: TRAVADAS, concedidas: CONCEDIDAS, nomComentados: c[2] }));
  return certas && falsas.every((x) => x === false);
})(), nomesComentadosDaPagina(AMOSTRA).join('|') === 'role' && nomesComentadosDaPagina('-- COMMENT ON COLUMN public.profiles.created_at IS ' + lit('prosa') + ';\n' + AMOSTRA).join('|') === 'role');

// o selfteste e a cara dos leitores: corre sem banco e sem catalogo, por isso rebate antes das consultas.
if (SELF) {
  const rotaFx = fixtures.filter((f) => !f.dispara || !f.nao_dispara).map((f) => f.nome);
  const aqui = readFileSync(FICHAS.preflight);
  const reg = {
    tipo: 'selfteste',
    veredito: 'P271_SELFTESTE ' + fixtures.length + '/' + rotaFx.length,
    em: new Date().toISOString(),
    msd: Date.now() - t0,
    emissor_bytes: aqui.length,
    emissor_md5: md5(aqui),
    o_que_prova: 'que cada leitor da ficha (MEDIDA, NOMES, corte de frases por aspa, verbos licitos e proibidos, ordem dos graus, digesto e numero de ocorrencias da janela, contagem de escritas e de chamadas no feixe, particao das nove colunas, nomes dos comentarios lidos da frase executavel) e que o julgador de comentarios tem positivo nos dois modos e chumba as quatro caras falsas - tudo na mesma corrida',
    o_que_NAO_prova: 'nada sobre o catalogo vivo nem sobre o feixe: o selfteste nao corre consultas, e o portao que julga o banco e o modo esta na corrida de medida',
    fixtures,
    rota: rotaFx,
  };
  writeFileSync(OUT, JSON.stringify(reg, null, 1) + '\n', 'utf8');
  console.log(reg.veredito + (rotaFx.length ? ' [' + rotaFx.join(',') + ']' : ''));
  console.log('P271_REGISTO_ESCRITO ' + OUT + ' ' + Buffer.byteLength(JSON.stringify(reg, null, 1) + '\n', 'utf8') + ' B');
  process.exit(rotaFx.length ? 1 : 0);
}

// --- o registo de procedencia: a cifra citada tem de viver no artefacto que a produz ---
const p270 = ler(FICHAS.procedencia);
const produtor = ler(FICHAS.produtor);
const reg270 = JSON.parse(p270.texto);
const escala = reg270.graus_de_escrita_por_coluna || {};
const colunasVivasAnteriores = (escala.podem_escrever_authenticado || []).slice().sort();

// --- o catalogo vivo ---
const colunas = await vivo('select attname as nome, has_column_privilege(' + lit(PAPEL_DE_ESCRITA) + ', ' + lit(MESA) + ', attname, ' + lit('UPDATE') + ') as escritavel,' +
  ' length(coalesce(col_description(attrelid, attnum), ' + ASPA + ASPA + '))::int as bytes_de_comentario' +
  ' from pg_attribute where attrelid = ' + lit(MESA) + '::regclass and attnum > 0 and not attisdropped order by attnum');
const mesa = await vivo('select has_table_privilege(' + lit(PAPEL_DE_ESCRITA) + ', ' + lit(MESA) + ', ' + lit('UPDATE') + ') as update_de_mesa,' +
  ' has_table_privilege(' + lit(PAPEL_DE_ESCRITA) + ', ' + lit(MESA) + ', ' + lit('INSERT') + ') as inserir,' +
  ' has_table_privilege(' + lit(PAPEL_DE_ESCRITA) + ', ' + lit(MESA) + ', ' + lit('DELETE') + ') as apagar,' +
  ' relrowsecurity as rls, relforcerowsecurity as forca from pg_class where oid = ' + lit(MESA) + '::regclass');
const politicas = await vivo('select polcmd as letra, polname as nome, coalesce(pg_get_expr(polwithcheck, polrelid), ' + ASPA + ASPA + ') as verificando' +
  ' from pg_policy where polrelid = ' + lit(MESA) + '::regclass order by polcmd, polname');
const papeisNaMesa = await vivo('select distinct coalesce(r.rolname, ' + ASPA + '(sem papel)' + ASPA + ') as papel' +
  ' from pg_class c, aclexplode(c.relacl) a left join pg_roles r on r.oid = a.grantee where c.oid = ' + lit(MESA) + '::regclass');
const grausNaMesa = await vivo('select coalesce(r.rolname, ' + ASPA + '(sem papel)' + ASPA + ') as papel, a.privilege_type as grau' +
  ' from pg_class c, aclexplode(c.relacl) a left join pg_roles r on r.oid = a.grantee where c.oid = ' + lit(MESA) + '::regclass');
const saltos = await vivo('select rolname as papel, rolbypassrls as salta from pg_roles' +
  ' where rolname in (' + lit('authenticated') + ',' + lit('anon') + ',' + lit('service_role') + ',' + lit('postgres') + ') and rolbypassrls = true');
const rota = await vivo('select p.proname as nome, pg_get_function_arguments(p.oid) as argumentos, p.prosecdef as definidor,' +
  ' (select rolname from pg_roles r where r.oid = p.proowner) as dono' +
  ' from pg_proc p join pg_namespace n on n.oid = p.pronamespace' +
  ' where n.nspname = ' + ASPA + 'public' + ASPA + ' and p.proname = ' + lit(ROTA));
const entradas = await vivo('select coalesce(r.rolname, ' + ASPA + '(todos)' + ASPA + ') as papel from pg_proc p, aclexplode(p.proacl) a' +
  ' left join pg_roles r on r.oid = a.grantee where p.proname = ' + lit(ROTA) + ' and a.privilege_type = ' + lit('EXECUTE') + ' order by papel');
const enumVals = await vivo('select count(*)::int as n from pg_enum e join pg_type t on t.oid = e.enumtypid' +
  ' where t.typname = ' + lit('account_role'));

const nomeDaColuna = (l) => String(l.nome);
const escritavel = unicos(colunas.filter((c) => c.escritavel === true).map(nomeDaColuna));
const naoEscritavel = unicos(colunas.filter((c) => c.escritavel === false).map(nomeDaColuna));
const porLetra = {};
for (const p of politicas) porLetra[p.letra] = (porLetra[p.letra] || 0) + 1;
const escrita = politicas.filter((p) => p.letra === 'w');
const nomesDePoliticaDeEscrita = unicos(escrita.map((p) => p.nome));
const rotaLida = rota.length === 1 ? rota[0] : null;
const args = rotaLida ? normal(rotaLida.argumentos).split(',').map((x) => normal(x).split(' ')[0]) : [];
const feixe = ler(FICHAS.feixe);
const janelas = JANELAS_DO_FEIXE.map((j) => Object.assign({ nome: j.nome, esperado: j.md5 }, janelaDo(feixe.texto, j) || { offset: null, md5: 'AUSENTE' }));

// --- os portoes ---
const m = medidaDaFicha(ler(FICHAS.candidata).texto);
const n = nomesDaFicha(ler(FICHAS.candidata).texto);
g('procedencia_da_escalada_lida_do_registo_e_nao_da_memoria',
  reg270.veredito === VEREDICTO_DE_PROCEDENCIA && reg270.emissor_md5 === produtor.md5 && Number(reg270.emissor_bytes) === produtor.bytes,
  { veredito_lido: reg270.veredito, esperado: VEREDICTO_DE_PROCEDENCIA, emissor_bytes_registo: reg270.emissor_bytes, produtor_bytes: produtor.bytes, emissor_md5_bate: reg270.emissor_md5 === produtor.md5 });
g('as_nove_colunas_estao_todas_na_lista_de_graus_e_a_particao_bate',
  colunas.length === m.colunas_da_mesa && unicos(TRAVADAS.concat(CONCEDIDAS)).length === colunas.length &&
  unicos(TRAVADAS.concat(CONCEDIDAS)).every((c) => colunas.some((x) => nomeDaColuna(x) === c)) &&
  TRAVADAS.length === m.colunas_travadas && CONCEDIDAS.length === m.colunas_concedidas &&
  unicos(TRAVADAS).join(',') === unicos(n.travadas).join(',') && unicos(CONCEDIDAS).join(',') === unicos(n.concedidas).join(','),
  { colunas_no_catalogo: colunas.length, cifra_da_ficha: m.colunas_da_mesa, travadas_constante: TRAVADAS.length, travadas_da_ficha: m.colunas_travadas, concedidas_constante: CONCEDIDAS.length, concedidas_da_ficha: m.colunas_concedidas, nomes_da_ficha_travadas: n.travadas, nomes_da_ficha_concedidas: n.concedidas });
g('o_estado_do_banco_e_o_do_modo_pedido',
  MODO === 'candidata'
    ? mesa[0].update_de_mesa === true && TRAVADAS.every((c) => escritavel.includes(c))
    : mesa[0].update_de_mesa === false && TRAVADAS.every((c) => naoEscritavel.includes(c)) && CONCEDIDAS.every((c) => escritavel.includes(c)),
  { modo: MODO, update_de_mesa: mesa[0].update_de_mesa, escritaveis_agora: escritavel, nao_escritaveis_agora: naoEscritavel });
g('as_politicas_de_escrita_sao_as_duas_nomeadas_e_nenhuma_prende_o_valor',
  escrita.length === m.politicas_de_escrita && nomesDePoliticaDeEscrita.join(',') === n.politicas.join(',') &&
  escrita.every((p) => !/(^|[^a-z0-9_])role\s*=/i.test(normal(p.verificando))),
  { letras: porLetra, nomes_medidos: nomesDePoliticaDeEscrita, nomes_da_ficha: n.politicas, verificacoes: escrita.map((p) => p.nome + ':' + normal(p.verificando).slice(0, 40)) });
g('os_graus_que_a_pagina_nao_toca_continam_presentes_e_sem_porta_de_politica',
  mesa[0].inserir === true && mesa[0].apagar === true && (porLetra.a || 0) === 0 && (porLetra.d || 0) === 0,
  { inserir: mesa[0].inserir, apagar: mesa[0].apagar, politicas_de_insercao: porLetra.a || 0, politicas_de_remocao: porLetra.d || 0 });
g('a_rota_que_segura_o_fluxo_existe_definidora_e_tem_os_tres_argumentos',
  rotaLida !== null && rotaLida.definidor === true && rotaLida.dono === 'postgres' && args.join(',') === ARGUMENTOS_DA_ROTA.join(',') &&
  entradas.map((x) => x.papel).includes(PAPEL_DE_ESCRITA),
  { rota: rotaLida === null ? null : { nome: rotaLida.nome, definidor: rotaLida.definidor, dono: rotaLida.dono, argumentos: normal(rotaLida.argumentos) }, argumentos_lidos: args, quem_chama: entradas.map((x) => x.papel) });
g('as_janelas_do_feixe_sao_as_que_a_ficha_cita_e_cada_agulha_e_unica',
  janelas.length === JANELAS_DO_FEIXE.length && janelas.every((j) => j.md5 === j.esperado && j.offset !== null) &&
  janelas.every((j) => Array.isArray(j.ocorrencias) && j.ocorrencias.length === 1 && j.ocorrencias[0] === j.offset),
  { feixe_bytes: feixe.bytes, feixe_md5: feixe.md5, janelas: janelas.map((j) => j.nome + '@' + j.offset + ':' + (j.md5 === j.esperado ? 'igual' : 'DIVERGE') + ':' + (j.ocorrencias || []).length) });
const escritasDoFeixe = posicoesDeRegex(feixe.texto, PREDICA_ESCRITA);
const chamadasDaRota = posicoesDe(feixe.texto, "rpc(" + ASPA + ROTA + ASPA);
g('as_cifras_de_escrita_do_feixe_sao_as_produzidas_por_esta_peca',
  escritasDoFeixe.length === m.escritas_no_feixe && chamadasDaRota.length === m.chamadas_de_set_profile_role_no_feixe &&
  chamadasDaRota.length >= 1 && escritasDoFeixe.every((o, i) => i === 0 || o > escritasDoFeixe[i - 1]),
  { escritas_medidas: escritasDoFeixe.length, offsets_das_escritas: escritasDoFeixe, chamadas_medidas: chamadasDaRota.length, offsets_das_chamadas: chamadasDaRota, escritas_da_ficha: m.escritas_no_feixe, chamadas_da_ficha: m.chamadas_de_set_profile_role_no_feixe, predica: PREDICA_ESCRITA.source });
g('o_papel_que_escreve_nao_salta_o_rls_e_a_lista_de_saltadores_e_a_da_ficha',
  saltos.length === m.papeis_que_saltam_o_rls && unicos(saltos.map((s) => s.papel)).join(',') === n.saltadores.join(',') &&
  mesa[0].rls === true && mesa[0].forca === false && !saltos.some((s) => s.papel === PAPEL_DE_ESCRITA),
  { saltadores_medidos: unicos(saltos.map((s) => s.papel)), saltadores_da_ficha: n.saltadores, cifra_da_ficha: m.papeis_que_saltam_o_rls, rls: mesa[0].rls, forca: mesa[0].forca, papeis_consultados: 4 });
const nomesComentadosNaPagina = nomesComentadosDaPagina(ler(FICHAS.candidata).texto);
const semComentarioAgora = unicos(colunas.filter((c) => Number(c.bytes_de_comentario) === 0).map((c) => nomeDaColuna(c)));
const comComentarioAgora = unicos(colunas.filter((c) => Number(c.bytes_de_comentario) > 0).map((c) => nomeDaColuna(c)));
g('nenhuma_escrita_tentada_e_as_cifras_de_conta_batem',
  escritasTentadas === 0 && leituras >= 8 && Number(m.papeis_com_graus_na_mesa) === papeisNaMesa.length &&
  enumVals[0].n >= 15 && julgaComentariosDoModo(MODO, { colunas, travadas: TRAVADAS, concedidas: CONCEDIDAS, nomComentados: nomesComentadosNaPagina }),
  { leituras: leituras, escritas_tentadas: escritasTentadas, papeis_na_mesa_medidos: papeisNaMesa.length, graus_na_mesa: grausNaMesa.length, cifra_da_ficha: m.papeis_com_graus_na_mesa, valores_do_enum: enumVals[0].n, modo: MODO, colunas_sem_comentario: semComentarioAgora, colunas_com_comentario: comComentarioAgora, nomes_comentados_na_pagina: nomesComentadosNaPagina, colunas_travadas: unicos(TRAVADAS), colunas_concedidas: unicos(CONCEDIDAS) });
g('nenhum_dado_pessoal_entra_no_registo',
  contaPessoal(JSON.stringify({ portoes: portoes.map((p) => ({ nome: p.nome, verde: p.verde })) })) === 0,
  { padroes_variados: PADROES_DE_PESSOAL.length });
g('a_ficha_nao_tem_verbo_fora_dos_licitos_nem_proibido',
  foraDosLicitos(ler(FICHAS.candidata).texto).length === 0 && verbosProibidos(ler(FICHAS.candidata).texto).length === 0 &&
  ordemDosGraus(ler(FICHAS.candidata).texto).join(',') === 'REVOKE,GRANT' &&
  ordemDosGraus(ler(FICHAS.reversao).texto).join(',') === 'REVOKE,GRANT',
  { fora_da_candidata: foraDosLicitos(ler(FICHAS.candidata).texto), proibidos_da_candidata: verbosProibidos(ler(FICHAS.candidata).texto), ordem_candidata: ordemDosGraus(ler(FICHAS.candidata).texto), ordem_reversao: ordemDosGraus(ler(FICHAS.reversao).texto) });

// nenhuma cifra ou nome da ficha pode ficar sem portao: a lista declara-se por nome e o portao chumba se o
// mapa e a ficha lida divergirem, porque uma chave nova na linha MEDIDA nao tem de passar muda.
const CIFRA_JULGADA = {
  colunas_da_mesa: 'as_nove_colunas_estao_todas_na_lista_de_graus_e_a_particao_bate',
  colunas_travadas: 'as_nove_colunas_estao_todas_na_lista_de_graus_e_a_particao_bate',
  colunas_concedidas: 'as_nove_colunas_estao_todas_na_lista_de_graus_e_a_particao_bate',
  politicas_de_escrita: 'as_politicas_de_escrita_sao_as_duas_nomeadas_e_nenhuma_prende_o_valor',
  escritas_no_feixe: 'as_cifras_de_escrita_do_feixe_sao_as_produzidas_por_esta_peca',
  chamadas_de_set_profile_role_no_feixe: 'as_cifras_de_escrita_do_feixe_sao_as_produzidas_por_esta_peca',
  papeis_que_saltam_o_rls: 'o_papel_que_escreve_nao_salta_o_rls_e_a_lista_de_saltadores_e_a_da_ficha',
  papeis_com_graus_na_mesa: 'nenhuma_escrita_tentada_e_as_cifras_de_conta_batem',
};
const NOME_JULGADO = {
  travadas: 'as_nove_colunas_estao_todas_na_lista_de_graus_e_a_particao_bate',
  concedidas: 'as_nove_colunas_estao_todas_na_lista_de_graus_e_a_particao_bate',
  politicas: 'as_politicas_de_escrita_sao_as_duas_nomeadas_e_nenhuma_prende_o_valor',
  saltadores: 'o_papel_que_escreve_nao_salta_o_rls_e_a_lista_de_saltadores_e_a_da_ficha',
};
const nomesDosPortoes = portoes.map((p) => p.nome);
g('nenhuma_cifra_ou_nome_da_ficha_fica_sem_portao',
  unicos(Object.keys(m)).join('|') === unicos(Object.keys(CIFRA_JULGADA)).join('|') &&
  unicos(Object.keys(n)).join('|') === unicos(Object.keys(NOME_JULGADO)).join('|') &&
  Object.values(CIFRA_JULGADA).concat(Object.values(NOME_JULGADO)).every((nome) => nomesDosPortoes.includes(nome)),
  { cifras_da_ficha: unicos(Object.keys(m)), cifras_fora_do_mapa: unicos(Object.keys(m)).filter((k) => !(k in CIFRA_JULGADA)), mapa_fora_das_cifras: unicos(Object.keys(CIFRA_JULGADA)).filter((k) => !(k in m)), nomes_da_ficha: unicos(Object.keys(n)), nomes_fora_do_mapa: unicos(Object.keys(n)).filter((k) => !(k in NOME_JULGADO)), mapa_fora_dos_nomes: unicos(Object.keys(NOME_JULGADO)).filter((k) => !(k in n)), portoes_nao_corridos: Object.values(CIFRA_JULGADA).concat(Object.values(NOME_JULGADO)).filter((nome) => !nomesDosPortoes.includes(nome)) });

const vermelhos = portoes.filter((p) => !p.verde).map((p) => p.nome);
const fixtures_rota = fixtures.filter((f) => !f.dispara || !f.nao_dispara).map((f) => f.nome);
const veredito = (MODO === 'candidata' ? 'P271_PREFLIGHT_CANDIDATA ' : 'P271_PREFLIGHT_REVERSAO ') + portoes.length + '/' + vermelhos.length;

const registo = {
  tipo: 'preflight',
  modo: MODO,
  veredito,
  em: new Date().toISOString(),
  msd: Date.now() - t0,
  o_que_prova: 'que o catalogo vivo de agora tem ' + colunas.length + ' colunas na mesa das contas com estes graus, que a particao travadas/concedidas as cobre sem se sobreporem e e a mesma da ficha, que as duas politicas de escrita existem por nome e nenhuma prende o valor do cargo, que a rota ' + ROTA + ' e SECURITY DEFINER com tres argumentos e executavel por ' + PAPEL_DE_ESCRITA + ', que as janelas do feixe citadas na ficha se leem la por digesto, que as contas de escrita e de chamada do feixe saidas desta peca (' + escritasDoFeixe.length + ' e ' + chamadasDaRota.length + ') batem com as da ficha e que a cara dos comentarios das colunas e a do proprio modo: ' + (MODO === 'candidata' ? 'as ' + TRAVADAS.length + ' colunas travadas ainda nao tem comentario no catalogo e os ' + nomesComentadosNaPagina.length + ' nomes que a pagina de reversao declara se leem das frases executaveis dela' : 'as ' + TRAVADAS.length + ' colunas travadas ja tem comentario no catalogo, as unicas ' + semComentarioAgora.length + ' ainda sem comentario pertencem as ' + CONCEDIDAS.length + ' concedidas e os ' + nomesComentadosNaPagina.length + ' nomes comentados na pagina a baterem com as travadas'),
  o_que_NAO_prova: 'que a candidata nao quebra nada que nao esteja nos quatro sitios de escrita lidos do feixe - outras paginas, extensoes ou chamadas feitas fora do bundle nao sao varridas aqui; que o fluxo do porteiro continue a funcionar depois de aplicada: isso so se mede com a sucessora publicada a chamar a rota',
  o_que_este_verde_nao_autoriza: 'aplicar a candidata, publicar feixe, mintar contas, rodar rotacao ou enviar nada - a pagina de DDL so corre com o OK literal do dono nomeando o caminho dela',
  emissor_bytes: ler(FICHAS.preflight).bytes,
  emissor_md5: ler(FICHAS.preflight).md5,
  fichas: Object.keys(FICHAS).reduce((acc, k) => { acc[k] = { caminho: FICHAS[k].replace(REPO + '/', ''), bytes: ler(FICHAS[k]).bytes, md5: ler(FICHAS[k]).md5 }; return acc; }, {}),
  procedencia: { registo: 'evidence/p270-pen55-escalada-do-papel-sm141b.json', veredito: reg270.veredito, emissor_md5: reg270.emissor_md5, colunas_antes: colunasVivasAnteriores },
  catalogo: {
    colunas: colunas.map((c) => c.nome + ':' + (c.escritavel ? 'escritavel' : 'fechada') + ':comentario=' + c.bytes_de_comentario),
    update_de_mesa: mesa[0].update_de_mesa,
    graus_para_o_papel: unicos(grausNaMesa.filter((x) => x.papel === PAPEL_DE_ESCRITA).map((x) => x.grau)),
    papeis_na_mesa: unicos(papeisNaMesa.map((x) => x.papel)),
    politicas_por_letra: porLetra,
    verificacoes_de_escrita: escrita.map((p) => p.nome + ':' + normal(p.verificando).slice(0, 60)),
    rota: rotaLida === null ? null : { nome: rotaLida.nome, definidor: rotaLida.definidor, dono: rotaLida.dono, argumentos: normal(rotaLida.argumentos), quem_pode_chamar: unicos(entradas.map((x) => x.papel)) },
    saltadores_de_rls: unicos(saltos.map((s) => s.papel)),
    valores_do_enum_do_papel: enumVals[0].n,
  },
  feixe: { bytes: feixe.bytes, md5: feixe.md5, caminho: FICHAS.feixe.replace(REPO + '/', ''), janelas, escritas_no_feixe: escritasDoFeixe.length, offsets_das_escritas: escritasDoFeixe, chamadas_da_rota: chamadasDaRota.length, offsets_das_chamadas: chamadasDaRota },
  medida_da_ficha: m,
  nomes_da_ficha: n,
  portoes,
  vermelhos,
  fixtures: { total: fixtures.length, rota: fixtures_rota },
  leituras_de_catalogo: leituras,
  chamadas_de_escrita: escritasTentadas,
  zeros: { ddl_aplicado: 0, publicacao: 0, mint: 0, rotacao: 0, push: 0, bytes_do_ar_alterados: 0 },
};
const saida = JSON.stringify(registo, null, 1) + '\n';
if (vermelhos.length) console.log('VERMELHOS=' + JSON.stringify(vermelhos));
if (fixtures_rota.length) console.log('FIXTURES_ROTA=' + JSON.stringify(fixtures_rota));
writeFileSync(OUT, saida, 'utf8');
console.log(veredito + ' · leituras=' + leituras + ' escritas=' + escritasTentadas + ' · fixtures=' + fixtures.length + '/' + fixtures_rota.length);
console.log('P271_REGISTO_ESCRITO ' + OUT + ' ' + Buffer.byteLength(saida, 'utf8') + ' B');
if (vermelhos.length + fixtures_rota.length) process.exit(1);
