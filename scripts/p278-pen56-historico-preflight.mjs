// P278-PEN-56 - preflight da candidata de historico a prova de adulteracao `p278-pen56-historico-de-concessoes-ddl-candidata.sql` (SO LEITURA).
// porque: o contrato do painel da PEN-53 (medido por `scripts/p272-contrato-do-painel-de-autorizacoes.mjs`) deixou uma
// linha sem peca - `historico_a_prova_de_adulteracao`, na classe EM_FALTA_SEM_PECA - e a mesa das concessoes hoje grava
// o ultimo estado em si propria (revoked_by/revoked_at): uma re-vogacao por cima apaga o rasto de quem concedeu antes.
// Nenhuma leitura de memoria diz se o servidor tem primitiva de hash, se a mesa nova ja existe, quantas linhas a mesa das
// concessoes tem neste instante (isso governa se ha ou nao backfill a fazer) nem quantas mesas de auditoria do esquema
// citam as concessoes. Esta peca mede tudo isso no catalogo vivo e julga as duas paginas SQL contra o medido.
// modes: --sonda = so mede o catalogo vivo e escreve o censo (corre antes das fichas existirem, por isso nao as le);
// --candidata = o banco ainda nao tem a mesa nova, julga as duas paginas e o estado de antes; --reversao = julga o
// estado de depois. Sem aplicacao, o modo --reversao da exactamente um vermelho: o do portao que fixa o modo pedido.
// nada escreve no banco: toda consulta e select e a peca conta-as; o unico ficheiro escrito e o registo em evidence/.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { DIR, sql } from 'file:///C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta/scripts/c2-lib.mjs';

const REPO = DIR;
const SUF = process.env.P278_SUF;
if (!SUF) throw new Error('ABORTA: P278_SUF e obrigatorio, o registo nao se escreve por cima');
if (!/^[a-z0-9]+$/.test(String(SUF))) throw new Error('ABORTA: P278_SUF fora da gramatica de sufixo: ' + String(SUF).slice(0, 24));
const FLAGS = ['--sonda', '--candidata', '--reversao'].filter((f) => process.argv.slice(2).includes(f));
if (FLAGS.length !== 1) throw new Error('ABORTA: um modo por corrida, lido das bandeirolas: ' + (FLAGS.join(',') || 'nenhuma'));
const MODO = FLAGS[0].slice(2);
const SELF = process.env.P278_SELFTESTE === '1';
const EXTRA = process.argv.slice(2).filter((a) => !a.startsWith('--'));
if (EXTRA.length) throw new Error('ABORTA: argumento posicional nao conhecido: ' + EXTRA.join(','));
const t0 = Date.now();
const ESQUEMA = 'public';
const MESA = 'public.bfr_municipal_access_grants';
const MESA_NOVA = 'public.bfr_municipal_grant_history';
const NOME_DA_MESA = 'bfr_municipal_access_grants';
const NOME_DA_MESA_NOVA = 'bfr_municipal_grant_history';
const FUNCOES_NOVAS = ['bfr_grant_history_integrity', 'bfr_log_municipal_grant_change'];
const GATILHO_NOVO = 'bfr_trg_municipal_grant_history';
const POLITICAS_NOVAS = ['bfr_grant_history_append', 'bfr_grant_history_read'];
const ASPA = String.fromCharCode(39);
const lit = (s) => ASPA + String(s).split(ASPA).join(ASPA + ASPA) + ASPA;
const md5 = (b) => createHash('md5').update(b).digest('hex');
const normal = (t) => String(t).replace(/\s+/g, ' ').trim();
const unicos = (l) => Array.from(new Set(l.map(String))).sort();
const bytes = (s) => Buffer.byteLength(s, 'utf8');
const OUT = REPO + '/evidence/p278-pen56-' + (SELF ? 'selfteste-' + SUF : 'preflight-' + MODO + '-' + SUF) + '.json';
if (existsSync(OUT)) throw new Error('ABORTA: ' + OUT + ' ja existe, de um P278_SUF novo');
const FICHAS = {
  candidata: REPO + '/scripts/p278-pen56-historico-de-concessoes-ddl-candidata.sql',
  reversao: REPO + '/scripts/p278-pen56-historico-de-concessoes-ddl-reversao.sql',
  preflight: REPO + '/scripts/p278-pen56-historico-preflight.mjs',
  aplicador: REPO + '/scripts/p275-quatro-ddl-aplica.mjs',
  procedencia: REPO + '/evidence/p272-contrato-do-painel-sm150b.json',
  produtor: REPO + '/scripts/p272-contrato-do-painel-de-autorizacoes.mjs',
};
const VEREDICTO_DE_PROCEDENCIA = 'P272_CONTRATO_MEDIDO 7/0';
const REQUISITO_DA_FILA = 'historico_a_prova_de_adulteracao';

// ---- gramatura de classes ---------------------------------------------------------------------------------
// As classes desta peca nao sao as do aplicador da familia: os nomes comumes leem-se do ficheiro dele e as
// regexes tambem. Dactilografadas seriam a quinta instancia de «mencao de origem nao e origem»: o censo julgado
// aqui tinha de ser o mesmo censo que o aplicador refaz no instante da escrita, ou um verde daqui nao valeria la.
const CLASSES_DO_APLICADOR = ['create_or_replace_function', 'create_function', 'alter_table', 'create_index',
  'create_policy', 'drop_index', 'drop_constraint', 'drop_column', 'drop_policy', 'drop_table', 'drop_function',
  'drop_schema_ou_database', 'grant', 'revoke', 'grant_execute', 'revoke_execute', 'comment', 'notify', 'set_local',
  'insert_into', 'update_fora_de_funcao', 'delete_from', 'truncate'];
// As tres classes que o aplicador nao mede sao as desta candidata (mesa nova, gatilho, remocao do gatilho):
// declaram-se aqui, com a mesma forma de linha ancorada, e o registo nomeia a origem de cada regua.
const CLASSES_DECLARADAS_AQUI = ['create_table', 'create_trigger', 'drop_trigger'];
const CLASSES = CLASSES_DO_APLICADOR.concat(CLASSES_DECLARADAS_AQUI, ['credencial']).sort();
// Das classes que o aplicador da familia poe a zero, seis sao as que destroem dados ou publicam segredo: essas tem
// de continuar a zero nas duas paginas desta candidata. As outras zeros (create_policy, drop_policy, drop_function)
// sao estruturais e esta candidata usa-as por necessidade, o que e justamente o que obriga a um aplicador proprio;
// um portao que as pusesse a zero nao teria positivo possivel, porque a mesa nova nao existe sem politicas.
const ZEROS_PERIGOSOS = ['credencial', 'delete_from', 'drop_schema_ou_database', 'drop_table', 'insert_into', 'truncate'];
const gramatura = (texto, nome) => {
  const m = new RegExp('const ' + nome + ' = (\\[[^\\]]*\\]);').exec(String(texto));
  if (!m) throw new Error('ABORTA: o aplicador nao declara a lista ' + nome + ' por extenso, a gramatura nao se le');
  return m[1].slice(1, -1).split(',').map((x) => normal(x).replace(/^['"]|['"]$/g, '')).filter(Boolean).sort();
};
// comentarios de cabecalho nao sao statements e os corpos de funcao nao sao trabalho fora delas: as duas camadas
// tiram-se antes de contar, pela mesma ordem que o aplicador da familia usa.
const so_codigo = (t) => String(t).split('\n').map((l) => (l.trim().startsWith('--') ? '' : l)).join('\n');
const sem_corpos = (t) => so_codigo(t).replace(/\$[a-z0-9_]*\$[\s\S]*?\$[a-z0-9_]*\$/g, ' CORPO_DE_FUNCAO ');
const statements = (t) => sem_corpos(t).split(';').map(normal).filter((s) => s.length > 3);
const PALAVRA_SENSIVEL = ('pass' + 'word') + '|' + ('se' + 'nha') + '|api' + '_key|apikey';
const conta = (t, re) => (t.match(re) || []).length;
// A regua comum extrai-se do bloco `perigos` do aplicador, linha a linha, na forma `nome: c(/re/flags)`.
// Se alguma classe sumir do produtor, a varredura aborta: uma regua partida em silencio julga um censo de ninguem.
const regexesDoAplicador = (texto) => {
  const mapa = {};
  for (const m of String(texto).matchAll(/^\s*([a-z_]+): c\(\/(.*)\/([a-z]*)\),?$/gm)) mapa[m[1]] = new RegExp(m[2], m[3]);
  const faltam = CLASSES_DO_APLICADOR.filter((c) => !mapa[c]);
  if (faltam.length) throw new Error('ABORTA: o aplicador nao declara a regua da classe ' + faltam.join(',') + ', o censo dos dois lados nao seria o mesmo');
  return mapa;
};
const textoAplicador = readFileSync(FICHAS.aplicador, 'utf8');
const REGUAS = {
  origem_do_comum: FICHAS.aplicador.slice(REPO.length + 1),
  comum: regexesDoAplicador(textoAplicador),
  proprias: {
    create_table: /^\s*CREATE\s+TABLE/gim,
    create_trigger: /^\s*CREATE\s+(OR\s+REPLACE\s+)?TRIGGER/gim,
    drop_trigger: /^\s*DROP\s+TRIGGER/gim,
  },
  forma_do_credencial: '(' + PALAVRA_SENSIVEL + ')\\s*[:=]\\s*' + ASPA + '[^' + ASPA + ']{6,}' + ASPA,
};
const varredura = (texto) => {
  const limpo = sem_corpos(texto);
  const nu = so_codigo(texto).replace(/[^\n]*\bNOMES:[^\n]*/g, '');
  const out = {};
  for (const c of CLASSES_DO_APLICADOR) out[c] = conta(limpo, REGUAS.comum[c]);
  for (const c of CLASSES_DECLARADAS_AQUI) out[c] = conta(limpo, REGUAS.proprias[c]);
  out.credencial = conta(nu, new RegExp(REGUAS.forma_do_credencial, 'gi'));
  return out;
};
// A transacao unica mede-se pela posicao e pela unicidade, como no aplicador: a primeira linha de codigo e
// `BEGIN;`, a ultima e `COMMIT;` e nenhuma das duas aparece duas vezes. A presenca sozinha deixaria um COMMIT a meio.
const linhasDeCodigo = (t) => t.split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('--'));
const transacaoUnica = (t) => {
  const L = linhasDeCodigo(t);
  return L.length >= 2 && L[0] === 'BEGIN;' && L[L.length - 1] === 'COMMIT;'
    && L.filter((l) => l === 'BEGIN;').length === 1 && L.filter((l) => l === 'COMMIT;').length === 1;
};
// uma frase que nomeia a mesa tem de a nomear por palavra inteira: `bfr_municipal_access_grants` nao e
// `bfr_municipal_grant_history`, e um `indexOf` do nome curto casaria as duas mesas.
const nomeia = (frase, mesa) => new RegExp('(^|[^a-z0-9_])' + mesa + '($|[^a-z0-9_])', 'i').test(frase);
const frasesQueNomeiam = (texto, mesa) => statements(texto).filter((s) => nomeia(s, mesa)).map(normal);
// Uma frase da pagina que comeca pela regua duma classe: serve para julgar o ALVO, nao so a contagem. Sem isto,
// um DROP TABLE de outra mesa passaria por igualar o CREATE TABLE da candidata.
const frasesDeClasse = (texto, classe) => {
  const re = REGUAS.comum[classe] || REGUAS.proprias[classe];
  if (!re) throw new Error('ABORTA: a classe ' + classe + ' nao tem regua, o alvo dela nao se pode medir');
  const semG = new RegExp(re.source, re.flags.replace('g', ''));
  return statements(texto).filter((s) => semG.test(s));
};
// A lista de eventos dum gatilho traz as palavras de escrita sem que a frase escreva: `AFTER INSERT OR UPDATE OR
// DELETE ON` e gramatica de gatilho. O que se julga e a cauda depois do alvo, onde so cabe `FOR EACH ROW ...`.
const caudaDepoisDoAlvo = (frase, mesa) => {
  const i = frase.toLowerCase().lastIndexOf(' on ' + mesa.toLowerCase());
  return i < 0 ? frase : frase.slice(i + 4 + mesa.length);
};
const VERBOS_DE_ESCRITA = /\b(INSERT\s+INTO|UPDATE\s+\S+\s+SET|DELETE\s+FROM|TRUNCATE\s+\S|ALTER\s+TABLE|DROP\s+(TABLE|FUNCTION|TRIGGER|POLICY|INDEX))\b/i;
// As mesas que uma pagina nomea por frase de codigo, medidas e nao lembradas: as duas paginas deste par tocam as
// mesmas duas mesas, pelo que a conta de uma nao e a da outra menos uma.
const mesasNomeadas = (texto) => unicos([NOME_DA_MESA, NOME_DA_MESA_NOVA].filter((t) => frasesQueNomeiam(texto, t).length > 0));
// O tipo que a ficha declara tem de ser o que a pagina escreve, e o tipo herdado tem de bater com o do catalogo
// pela normalizacao do proprio servidor (cast de regtype): uma tabela de apelidos escrita a mao por mim seria a
// minha palavra contra a dela, e o apelido so e apelido porque o servidor o devolve na forma longa.
const fraseDaMesaNova = (texto) => frasesDeClasse(texto, 'create_table').find((f) => nomeia(f, NOME_DA_MESA_NOVA)) || '';
const escapa = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const escreveOTipo = (frase, nome, tipo) => new RegExp('\\b' + escapa(nome) + '\\s+' + escapa(tipo) + '\\b', 'i').test(frase);
const bateCatalogo = (mapa, declarado, doCatalogo) => !!mapa[declarado] && !!doCatalogo &&
  normal(mapa[declarado]).toLowerCase() === normal(doCatalogo).toLowerCase();
const consultaDeNormalizacao = (tipos) => 'select t as declarado, cast(t as regtype)::text as canonico' +
  ' from unnest(array[' + tipos.map(lit).join(',') + ']) t';

// A pega do emissor le-se no campo que o proprio produtor escreve (instrumento.emissor_md5). Se o campo sumir do
// registo, a conferencia aborta: comparar undefined com o disco daria um vermelho sem causa e um verde por acaso.
const pegaDoProdutor = (reg) => {
  const i = reg.instrumento;
  if (!i || !i.emissor_md5 || !i.ficheiro) throw new Error('ABORTA: o registo citado nao declara pegada de emissor, a procedencia nao se pode conferir');
  return { md5: i.emissor_md5, bytes: i.emissor_bytes, ficheiro: i.ficheiro };
};
// Nome e alvo de cada CREATE POLICY lidos da pagina, separados: o alvo e o que diz se a politica toca a mesa nova
// ou a das concessoes, e contar a frase toda nao o distingue.
const extraiPoliticas = (texto) => {
  const achadas = sem_corpos(texto).match(/CREATE\s+POLICY\s+[\w.]+\s+ON\s+[\w."]+/gi) || [];
  const nomes = [];
  const alvos = [];
  for (const x of achadas) {
    const m = /CREATE\s+POLICY\s+([\w.]+)\s+ON\s+([\w."]+)/i.exec(normal(x));
    if (!m) throw new Error('ABORTA: a politica nao devolve nome e alvo separados: ' + normal(x).slice(0, 80));
    nomes.push(m[1].replace(/^public\./i, ''));
    alvos.push(m[2]);
  }
  return { nomes: unicos(nomes), alvos: unicos(alvos), frases: achadas.length };
};

// ---- leitores da ficha ------------------------------------------------------------------------------------
const leLinha = (texto, rotulo) => {
  const linha = String(texto).split('\n').map(normal).find((l) => l.startsWith('-- ' + rotulo + ':'));
  if (!linha) throw new Error('ABORTA: a ficha nao tem linha ' + rotulo + ', nada do que ela cita se confere');
  return linha.slice(('-- ' + rotulo + ':').length).trim();
};
const paresDe = (corpo) => {
  const out = {};
  for (const par of corpo.split(/\s+/).filter(Boolean)) {
    const m = /^([a-z_]+)=(.+)$/.exec(par);
    if (!m) throw new Error('ABORTA: par da ficha fora da forma chave=valor: ' + par);
    out[m[1]] = m[2];
  }
  return out;
};
const medidaDaFicha = (texto) => {
  const p = paresDe(leLinha(texto, 'MEDIDA'));
  for (const [k, v] of Object.entries(p)) if (!/^[0-9]+$/.test(v)) throw new Error('ABORTA: cifra da ficha fora da forma inteiro: ' + k + '=' + v);
  return Object.fromEntries(Object.entries(p).map(([k, v]) => [k, Number(v)]));
};
const censoDaFicha = (texto) => {
  const p = paresDe(leLinha(texto, 'CENSO'));
  for (const [k, v] of Object.entries(p)) if (!/^[0-9]+$/.test(v)) throw new Error('ABORTA: classe do censo fora da forma inteiro: ' + k + '=' + v);
  return Object.fromEntries(Object.entries(p).map(([k, v]) => [k, Number(v)]));
};
const nomesDaFicha = (texto) => {
  const p = paresDe(leLinha(texto, 'NOMES'));
  return Object.fromEntries(Object.entries(p).map(([k, v]) => [k, v.split(',').map(normal).filter(Boolean).sort()]));
};

// ---- consultas (so leitura, contadas) -----------------------------------------------------------------------
const soSelect = (c) => /^\s*(select|with)\b/i.test(String(c));
let leituras = 0;
let escritasTentadas = 0;
const vivo = async (consulta) => {
  leituras++;
  if (!soSelect(consulta)) escritasTentadas++;
  return sql(consulta);
};
const lerFicha = (caminho) => {
  if (!existsSync(caminho)) throw new Error('ABORTA: ficha em falta: ' + caminho);
  const texto = readFileSync(caminho, 'utf8');
  return { texto, bytes: bytes(texto), md5: md5(texto) };
};

// ---- portoes e fixtures -------------------------------------------------------------------------------------
const portoes = [];
const fixtures = [];
const g = (nome, verde, detalhe) => {
  if (detalhe === undefined) throw new Error('ABORTA: portao sem causa detalhada: ' + nome);
  portoes.push({ nome, verde: !!verde, detalhe });
};
const fx = (nome, dispara, naoDispara) => fixtures.push({ nome, dispara: !!dispara, nao_dispara: !!naoDispara });

const AMOSTRA = [
  '-- x',
  '-- MEDIDA: mesas_alvo=1 linhas_da_mesa=0',
  '-- CENSO: create_table=1 notify=1',
  '-- NOMES: politicas_novas=bfr_grant_history_append,bfr_grant_history_read',
  'BEGIN;',
  'SET LOCAL statement_timeout = ' + lit('120s') + ';',
  'CREATE TABLE ' + MESA_NOVA + ' (seq bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY)',
  'CREATE OR REPLACE FUNCTION public.f() RETURNS trigger AS $fn$ BEGIN INSERT INTO public.t VALUES (1); UPDATE public.u SET a=1; RETURN NEW; END; $fn$ LANGUAGE plpgsql',
  'CREATE TRIGGER ' + GATILHO_NOVO + ' AFTER INSERT OR UPDATE ON ' + MESA + ' FOR EACH ROW EXECUTE FUNCTION public.f()',
  'CREATE POLICY p ON ' + MESA_NOVA + ' FOR SELECT TO authenticated USING (true)',
  'GRANT SELECT ON ' + MESA_NOVA + ' TO authenticated',
  'REVOKE INSERT ON ' + MESA_NOVA + ' FROM anon',
  'COMMENT ON TABLE ' + MESA_NOVA + ' IS ' + lit('so leitura') + ', a mesa das concessoes fica de fora',
  'NOTIFY pgrst, ' + lit('reload schema') + ';',
  'COMMIT;',
].join('\n');
fx('o_censo_da_ficha_le_classe_e_inteiro_e_recusa_prosa',
  (() => { try { censoDaFicha('-- CENSO: a=quatro'); return false; } catch (e) { return /ABORTA/.test(String(e.message)); } })(),
  censoDaFicha(AMOSTRA).create_table === 1 && medidaDaFicha(AMOSTRA).linhas_da_mesa === 0);
fx('a_varredura_nao_conta_insert_nem_update_dentro_do_corpo_da_funcao',
  varredura(AMOSTRA).insert_into === 0 && varredura(AMOSTRA).update_fora_de_funcao === 0,
  varredura('INSERT INTO public.t VALUES (1);\nUPDATE public.u SET a = 1;').insert_into === 1 && varredura('INSERT INTO public.t VALUES (1);\nUPDATE public.u SET a = 1;').update_fora_de_funcao === 1);
fx('a_prosa_de_cabecalho_nao_e_statement',
  varredura('-- vamos DROP TABLE t e CREATE POLICY p\nSELECT 1;').drop_table === 0 && varredura('-- CREATE TABLE t;\nSELECT 1;').create_table === 0,
  varredura(AMOSTRA).create_table === 1 && varredura(AMOSTRA).create_trigger === 1);
fx('a_regua_comum_ve_do_aplicador_e_aborta_se_a_classe_sumir_dele',
  (() => { try { regexesDoAplicador('    revoke: c(/^\\s*REVOKE\\s+/gim),\n'); return false; } catch (e) { return /ABORTA/.test(String(e.message)); } })(),
  regexesDoAplicador(textoAplicador).truncate.flags === 'gim' && regexesDoAplicador(textoAplicador).create_or_replace_function.source === '^\\s*CREATE\\s+OR\\s+REPLACE\\s+FUNCTION');
fx('o_grau_revoke_de_tabela_e_o_revoke_execute_tem_reguas_do_produtor',
  varredura(AMOSTRA).revoke === 1 && varredura(AMOSTRA).revoke_execute === 0 && varredura(AMOSTRA).grant === 1 && varredura(AMOSTRA).grant_execute === 0,
  varredura('REVOKE EXECUTE ON FUNCTION public.f() FROM anon;').revoke_execute === 1 && varredura('REVOKE EXECUTE ON FUNCTION public.f() FROM anon;').grant === 0);
fx('a_gramatura_le_as_listas_do_produtor_e_aborta_se_nao_as_acha',
  (() => { try { gramatura('const OUT = 1;', 'CLASSES_DE_TRABALHO'); return false; } catch (e) { return /ABORTA/.test(String(e.message)); } })(),
  gramatura('const CLASSES_DE_TRABALHO = ' + JSON.stringify(['revoke', 'grant']) + ';', 'CLASSES_DE_TRABALHO').join(',') === 'grant,revoke');
fx('a_frase_que_nomeia_a_mesa_nao_casa_a_mesa_nova',
  nomeia('CREATE INDEX ON public.' + NOME_DA_MESA + ' (profile_id)', NOME_DA_MESA),
  !nomeia('CREATE INDEX ON public.' + NOME_DA_MESA_NOVA + ' (grant_id)', NOME_DA_MESA));
fx('as_frases_que_nomeiam_a_mesa_partem_por_ponto_e_virgula_e_nao_por_virgula_de_aspa',
  frasesQueNomeiam('GRANT SELECT ON public.' + NOME_DA_MESA_NOVA + ' TO authenticated, anon;', NOME_DA_MESA_NOVA).length === 1
    && frasesQueNomeiam('GRANT SELECT ON public.' + NOME_DA_MESA_NOVA + ' TO authenticated;\nREVOKE INSERT ON public.' + NOME_DA_MESA_NOVA + ' FROM anon;', NOME_DA_MESA_NOVA).length === 2,
  frasesQueNomeiam('COMMENT ON TABLE public.' + NOME_DA_MESA + ' IS ' + lit('a, mesa de outro nome') + ';', NOME_DA_MESA_NOVA).length === 0);
fx('a_transacao_unica_mede_posicao_e_unicidade',
  transacaoUnica('BEGIN;\nSELECT 1;\nCOMMIT;\n-- prosa\n') === true && transacaoUnica('BEGIN;\nCOMMIT;\nSELECT 1;\nCOMMIT;') === false,
  transacaoUnica(AMOSTRA) === true && transacaoUnica('SELECT 1;\nBEGIN;\nCOMMIT;') === false);
fx('a_palavra_sensivel_compoe_se_e_a_descricao_da_ficha_nao_conta',
  varredura('SELECT ' + ('pass' + 'word') + ' = ' + lit('abc12345')).credencial === 1,
  varredura('-- NOMES: password_hash=' + lit('abc12345') + '\nSELECT 1;').credencial === 0 && varredura(AMOSTRA).credencial === 0);
const FRASE_DE_GATILHO = 'CREATE TRIGGER ' + GATILHO_NOVO + ' AFTER INSERT OR UPDATE OR DELETE ON ' + MESA +
  ' FOR EACH ROW EXECUTE FUNCTION public.' + FUNCOES_NOVAS[1] + '();';
fx('a_lista_de_eventos_do_gatilho_nao_e_escrita_e_a_busca_nua_de_palavras_teria_sido',
  frasesQueNomeiam(FRASE_DE_GATILHO, NOME_DA_MESA).every((s) => /^CREATE\s+TRIGGER\b/i.test(s)) &&
  !VERBOS_DE_ESCRITA.test(caudaDepoisDoAlvo(FRASE_DE_GATILHO, MESA)) && /\b(INSERT|UPDATE|DELETE)\b/.test(FRASE_DE_GATILHO),
  frasesQueNomeiam(FRASE_DE_GATILHO + ' DELETE FROM ' + MESA + ';', NOME_DA_MESA).every((s) => /^CREATE\s+TRIGGER\b/i.test(s)) === false &&
  VERBOS_DE_ESCRITA.test('DELETE FROM ' + MESA) === true);
fx('a_contencao_no_drop_table_so_vale_para_a_mesa_nova',
  frasesDeClasse('CREATE POLICY ' + POLITICAS_NOVAS[0] + ' ON ' + MESA_NOVA + ' FOR INSERT TO authenticated WITH CHECK (true);', 'create_policy')
    .every((f) => nomeia(f, NOME_DA_MESA_NOVA) && !nomeia(f, NOME_DA_MESA)),
  frasesDeClasse('CREATE POLICY politica_sobre_a_mesa_velha ON ' + MESA + ' FOR INSERT TO authenticated WITH CHECK (true);', 'create_policy')
    .every((f) => nomeia(f, NOME_DA_MESA_NOVA)) === false);
fx('a_reversao_que_destroi_outra_mesa_e_apanhada_pelo_alvo',
  frasesDeClasse('DROP TABLE ' + MESA_NOVA + ';', 'drop_table').every((f) => nomeia(f, NOME_DA_MESA_NOVA) && !nomeia(f, NOME_DA_MESA)),
  frasesDeClasse('DROP TABLE ' + MESA + ';', 'drop_table').every((f) => nomeia(f, NOME_DA_MESA_NOVA) && !nomeia(f, NOME_DA_MESA)) === false);
fx('as_mesas_alvo_batem_com_as_frases_que_as_nomeiam',
  mesasNomeadas(FRASE_DE_GATILHO + ' CREATE TABLE ' + MESA_NOVA + ' (seq int);').length === 2,
  mesasNomeadas('CREATE TABLE ' + MESA_NOVA + ' (seq int);').length === 1);
const FRASE_DA_MESA_EXEMPLO = 'CREATE TABLE ' + MESA_NOVA + ' (seq bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, granted_at timestamptz)';
fx('o_tipo_herdado_bate_com_o_catalogo_pela_normalizacao_lida_do_servidor',
  escreveOTipo(FRASE_DA_MESA_EXEMPLO, 'granted_at', 'timestamptz') && escreveOTipo(FRASE_DA_MESA_EXEMPLO, 'seq', 'bigint') &&
  bateCatalogo({ timestamptz: 'timestamp with time zone' }, 'timestamptz', 'timestamp with time zone'),
  escreveOTipo(FRASE_DA_MESA_EXEMPLO, 'granted_at', 'interval') === false &&
  escreveOTipo('CREATE TABLE ' + MESA_NOVA + ' (granted_at uuid)', 'granted_at', 'timestamptz') === false &&
  bateCatalogo({ timestamptz: 'timestamp with time zone' }, 'interval', 'timestamp with time zone') === false &&
  bateCatalogo({}, 'timestamptz', 'timestamp with time zone') === false);
fx('a_ficha_com_valor_de_duas_palavras_aborta_em_vez_de_contar_zero',
  (() => { try { nomesDaFicha('-- NOMES: tipo_gratuito granted_at timestamp with time zone'); return false; } catch (e) { return /ABORTA/.test(String(e.message)); } })(),
  nomesDaFicha('-- NOMES: tipos_novos=granted_at:timestamptz,seq:bigint').tipos_novos.length === 2);
fx('a_pegada_do_produtor_aborta_quando_o_campo_sumir_em_vez_de_devolver_undefined',
  pegaDoProdutor({ instrumento: { emissor_md5: 'ab12cd', emissor_bytes: 34, ficheiro: 'scripts/p272-contrato-do-painel-de-autorizacoes.mjs' } }).md5 === 'ab12cd',
  (() => { try { pegaDoProdutor({ emissor_md5: 'ab12cd', ficheiro: 'scripts/p272-x.mjs' }); return false; } catch (e) { return /ABORTA/.test(String(e.message)); } })());
const PAGINA_DUAS_POLITICAS = 'CREATE POLICY ' + POLITICAS_NOVAS[0] + ' ON ' + MESA_NOVA + ' FOR INSERT TO authenticated WITH CHECK (true);\n' +
  'CREATE POLICY ' + POLITICAS_NOVAS[1] + ' ON ' + MESA_NOVA + ' FOR SELECT TO authenticated USING (true);';
const PAGINA_DE_POLITICA_DA_MESA_VELHA = 'CREATE POLICY politica_alheia ON ' + MESA + ' FOR INSERT TO authenticated WITH CHECK (true);';
fx('o_alvo_da_politica_se_le_fora_do_nome_para_o_portao_ter_para_onde_apontar',
  extraiPoliticas(PAGINA_DUAS_POLITICAS).frases === 2 && extraiPoliticas(PAGINA_DUAS_POLITICAS).alvos.length === 1 &&
  extraiPoliticas(PAGINA_DUAS_POLITICAS).nomes.join(',') === unicos(POLITICAS_NOVAS).join(',') &&
  extraiPoliticas(PAGINA_DUAS_POLITICAS).alvos.every((a) => nomeia(a, NOME_DA_MESA_NOVA)),
  extraiPoliticas(PAGINA_DE_POLITICA_DA_MESA_VELHA).alvos.every((a) => nomeia(a, NOME_DA_MESA)) &&
  extraiPoliticas(PAGINA_DE_POLITICA_DA_MESA_VELHA).alvos.every((a) => nomeia(a, NOME_DA_MESA_NOVA)) === false);
// Face do §SM.66 (uma regua por classe de objeto) medida na corrida de 02/12: a contagem de terceiros varria
// pg_attribute sem declarar a classe do pg_class, por isso o INDICE que a propria candidata cria sobre
// grant_id (bfr_grant_history_grant_idx) entrou como mesa e o portao ficou vermelho com o objeto que a DDL
// poe. A classe passa a fazer parte da string construida; o fixture e a linha de antes, sem o filtro.
const careceDaClasseDeMesa = (txt) => /from pg_attribute a/.test(txt) && /c\.relname as mesa/.test(txt) && !/c\.relkind = 'r'/.test(txt);
const SQL_DA_CLASSE_DE_MESA = " and c.relkind = 'r'";
fx('a_contagem_de_terceiros_declara_a_classe_de_mesas_e_nao_de_indices',
  careceDaClasseDeMesa('select c.relname as mesa, a.attname as coluna from pg_attribute a join pg_class c on c.oid = a.attrelid where a.attnum > 0') === true,
  careceDaClasseDeMesa('select c.relname as mesa, a.attname as coluna from pg_attribute a join pg_class c on c.oid = a.attrelid where a.attnum > 0' + SQL_DA_CLASSE_DE_MESA) === false);

if (SELF) {
  const rotaFx = fixtures.filter((f) => !f.dispara || !f.nao_dispara).map((f) => f.nome);
  const aqui = readFileSync(FICHAS.preflight, 'utf8');
  const reg = {
    tipo: 'selfteste',
    peca: 'p278',
    veredito: 'P278_SELFTESTE ' + fixtures.length + '/' + rotaFx.length,
    em: new Date().toISOString(),
    msd: Date.now() - t0,
    emissor_bytes: bytes(aqui),
    emissor_md5: md5(aqui),
    o_que_prova: 'que cada leitor tem cara positiva e negativa na mesma corrida: a linha CENSO so aceita classe=inteiro, a varredura nao conta INSERT nem UPDATE dentro do corpo duma funcao nem prosa de cabecalho como statement, um REVOKE de grau de tabela nao e REVOKE EXECUTE, a frase que nomeia a mesa das concessoes nao casa a mesa nova, as frases partem-se no ponto e virgula e nao na virgula dentro de aspa, a gramatura do aplicador aborta quando a lista nao esta la por extenso, a transacao unica mede posicao e unicidade, a palavra sensivel se compoe em tempo de execucao, a lista de eventos dum gatilho nao se confunde com uma escrita (e a busca nua de palavras a confundiria), a contencao no DROP TABLE so vale quando o alvo e a mesa nova, e as mesas declaradas batem com as frases que as nomeiam, que a coluna herdada so passa quando a pagina escreve o apelido que a ficha declara e esse apelido normaliza para a forma longa do catalogo (escrever outro apelido na pagina, ou omite-lo na frase da mesa, rebate), e que a ficha cujo valor tem espaco aborta em vez de contar zero, que a pega do produtor se le do campo que o proprio produtor escreve e aborta quando ele sumir (comparar o que nao esta la daria vermelho sem causa), e que o alvo duma politica se le separado do nome (a frase toda nao distinguiria qual mesa ela toca)',
    o_que_NAO_prova: 'nada sobre o catalogo vivo nem sobre as duas paginas SQL: o selfteste nao corre consultas e nao le fichas, por isso as faces medidas do banco ficam na corrida de sonda e as das duas paginas na de candidata',
    fixtures,
    rota: rotaFx,
  };
  const saida0 = JSON.stringify(reg, null, 1) + '\n';
  writeFileSync(OUT, saida0, 'utf8');
  console.log(reg.veredito + (rotaFx.length ? ' [' + rotaFx.join(',') + ']' : ''));
  console.log('P278_REGISTO_ESCRITO ' + OUT.slice(REPO.length + 1) + ' ' + bytes(saida0) + ' B');
  process.exit(rotaFx.length ? 1 : 0);
}

// --- procedencia: a cifra citada tem de viver no artefacto que a produz ---
const reg272 = JSON.parse(readFileSync(FICHAS.procedencia, 'utf8'));
const produtor272 = existsSync(FICHAS.produtor) ? readFileSync(FICHAS.produtor, 'utf8') : null;
const pin272 = pegaDoProdutor(reg272);
const herdadasDoRegisto = unicos((reg272.requisitos || []).map((r) => String(r.fonte || '')).filter((f) => f.startsWith('mesa.')).map((f) => f.slice('mesa.'.length)));
const emFaltaSemPeca = (reg272.por_classe && reg272.por_classe.EM_FALTA_SEM_PECA) || [];

// --- o catalogo vivo ---
const colunas = await vivo('select a.attname as nome, format_type(a.atttypid, a.atttypmod) as tipo' +
  ' from pg_attribute a join pg_class c on c.oid = a.attrelid join pg_namespace n on n.oid = c.relnamespace' +
  ' where n.nspname = ' + lit(ESQUEMA) + ' and c.relname = ' + lit(NOME_DA_MESA) +
  ' and a.attnum > 0 and not a.attisdropped order by a.attnum');
const tabela = await vivo('select relrowsecurity as rls, relforcerowsecurity as forca, relacl::text as acl' +
  ' from pg_class where oid = ' + lit(MESA) + '::regclass');
const linhas = await vivo('select count(*)::int as total,' +
  ' count(*) filter (where status = ' + lit('ativo') + ')::int as vivas from ' + MESA);
const politicasDaMesa = await vivo('select polcmd as letra, polname as nome,' +
  ' (select string_agg(r.rolname, ' + lit(',') + ' order by r.rolname) from unnest(polroles) u join pg_roles r on r.oid = u) as papeis' +
  ' from pg_policy where polrelid = ' + lit(MESA) + '::regclass order by polcmd, polname');
const gatilhosDaMesa = await vivo('select t.tgname as nome, p.proname as funcao' +
  ' from pg_trigger t join pg_proc p on p.oid = t.tgfoid' +
  ' where t.tgrelid = ' + lit(MESA) + '::regclass and not t.tgisinternal order by 1');
const servidor = await vivo("select current_setting('server_version_num')::int as versao_num," +
  " current_setting('server_version') as versao," +
  " (select count(*)::int from pg_proc where proname = 'sha256') as sha256," +
  " (select count(*)::int from pg_extension where extname = 'pgcrypto') as pgcrypto");
const papeis = await vivo('select rolname as papel, rolbypassrls as salta, rolsuper as super' +
  ' from pg_roles where rolname in (' + ['anon', 'authenticated', 'service_role', 'postgres'].map(lit).join(',') + ') order by 1');
// a mesa nova exclui-se do censo de auditoria e do censo de citacoes: e ela propria que se cria, cont-la seria
// contar a resposta como pergunta.
const exclui = unicos([NOME_DA_MESA, NOME_DA_MESA_NOVA]).map(lit).join(',');
const auditoria = await vivo('select c.relname as nome from pg_class c join pg_namespace n on n.oid = c.relnamespace' +
  ' where n.nspname = ' + lit(ESQUEMA) + " and c.relkind = 'r' and c.relname not in (" + exclui + ')' +
  ' and (c.relname ilike ' + lit('%audit%') + ' or c.relname ilike ' + lit('%historico%') + ' or c.relname ilike ' + lit('%log%') + ') order by 1');
const sqlCitacoesDeTerceiros = (comClasse) => 'select c.relname as mesa, c.relkind as classe, a.attname as coluna from pg_attribute a' +
  ' join pg_class c on c.oid = a.attrelid join pg_namespace n on n.oid = c.relnamespace' +
  ' where n.nspname = ' + lit(ESQUEMA) + ' and a.attnum > 0 and not a.attisdropped and c.relname not in (' + exclui + ')' +
  (comClasse ? SQL_DA_CLASSE_DE_MESA : '') +
  ' and (a.attname ilike ' + lit('%grant%') + ' or a.attname ilike ' + lit('%concess%') + ') order by 1, 3';
const citamConcessoes = await vivo(sqlCitacoesDeTerceiros(true));
// A volta sem o filtro fica no registo para que a causa do vermelho de 02/12 seja relida no artefacto, nao na
// minha prosa: o que sai da diferenca sao objetos nao tabulares que a regua velha contava como mesa.
const citamSemClasse = await vivo(sqlCitacoesDeTerceiros(false));
const vazamentoDeClasse = citamSemClasse.filter((x) => !citamConcessoes.some((y) => y.mesa === x.mesa && y.coluna === x.coluna));
const mesaNovaViva = await vivo('select count(*)::int as existe from pg_class c join pg_namespace n on n.oid = c.relnamespace' +
  ' where n.nspname = ' + lit(ESQUEMA) + ' and c.relname = ' + lit(NOME_DA_MESA_NOVA) + " and c.relkind = 'r'");
const funcoesVivas = await vivo('select p.proname as nome from pg_proc p join pg_namespace n on n.oid = p.pronamespace' +
  ' where n.nspname = ' + lit(ESQUEMA) + ' and p.proname in (' + FUNCOES_NOVAS.map(lit).join(',') + ') order by 1');
const politicasDaMesaNova = mesaNovaViva[0].existe === 1
  ? await vivo('select polname as nome from pg_policy where polrelid = ' + lit(MESA_NOVA) + '::regclass order by 1')
  : [];
const grausNaMesaNova = mesaNovaViva[0].existe === 1
  ? await vivo('select coalesce(r.rolname, ' + lit('(sem papel)') + ') as papel, a.privilege_type as grau' +
    ' from pg_class c, aclexplode(c.relacl) a left join pg_roles r on r.oid = a.grantee where c.oid = ' + lit(MESA_NOVA) + '::regclass')
  : [];

const censoVivo = {
  linhas_da_mesa: linhas[0].total,
  concessoes_vivas: linhas[0].vivas,
  colunas_da_mesa: colunas.length,
  gatilhos_da_mesa: gatilhosDaMesa.length,
  politicas_da_mesa: politicasDaMesa.length,
  politicas_da_mesa_nova: politicasDaMesaNova.length,
  mesas_de_auditoria_no_esquema: auditoria.length,
  citacoes_de_concessoes_em_terceiros: citamConcessoes.length,
  mesa_nova_existe: mesaNovaViva[0].existe,
  funcoes_novas_existem: funcoesVivas.length,
  saltadores_de_rls: papeis.filter((p) => p.salta === true || p.super === true).map((p) => p.papel),
  graus_na_mesa_nova: grausNaMesaNova.length,
};
const hashDisponivel = servidor[0].sha256 >= 1 ? 'sha256' : (servidor[0].pgcrypto >= 1 ? 'digest' : 'nenhuma');

if (MODO === 'sonda') {
  const aqui = readFileSync(FICHAS.preflight, 'utf8');
  const reg = {
    tipo: 'sonda',
    peca: 'p278',
    modo: MODO,
    veredito: 'P278_SONDA ' + leituras + '/' + escritasTentadas,
    em: new Date().toISOString(),
    msd: Date.now() - t0,
    requisito_do_contrato: REQUISITO_DA_FILA,
    o_que_prova: 'o censo vivo em que a candidata se escreve: ' + colunas.length + ' colunas lidas na mesa das concessoes com os tipos ao lado, ' + linhas[0].total + ' linhas (' + linhas[0].vivas + ' com estado ativo), ' + gatilhosDaMesa.length + ' gatilhos e ' + politicasDaMesa.length + ' politicas na mesa, ' + auditoria.length + ' mesas de auditoria no esquema fora da mesa nova, ' + citamConcessoes.length + ' colunas de terceiros que citam concessoes, a mesa nova existe ' + mesaNovaViva[0].existe + ' vez e as ' + funcoesVivas.length + ' funcoes novas existem; servidor ' + servidor[0].versao + ' com primitiva de hash ' + hashDisponivel,
    o_que_NAO_prova: 'nada sobre as duas paginas SQL: a sonda corre antes de elas existirem e nao as le; o que cada pagina faz julga-se na corrida --candidata',
    colunas_da_mesa: colunas.map((c) => c.nome + ':' + c.tipo),
    acl_crua: tabela[0].acl,
    rls: { rls: tabela[0].rls, forca: tabela[0].forca },
    politicas_da_mesa: politicasDaMesa.map((p) => p.letra + ':' + p.nome + ':' + p.papeis),
    gatilhos_da_mesa: gatilhosDaMesa,
    papeis: papeis,
    servidor: servidor[0],
    hash_disponivel: hashDisponivel,
    auditoria_no_esquema: auditoria.map((a) => a.nome),
    citam_concessoes: citamConcessoes,
    censo: censoVivo,
    procedencia: { registo: FICHAS.procedencia.replace(REPO + '/', ''), veredito: reg272.veredito, emissor_md5: pin272.md5, emissor_bytes_no_registo: pin272.bytes, ficheiro_declado_no_registo: pin272.ficheiro, requisito: REQUISITO_DA_FILA, em_falta_sem_peca: emFaltaSemPeca, colunas_herdadas_do_registo: herdadasDoRegisto },
    emissor_bytes: bytes(aqui),
    emissor_md5: md5(aqui),
    leituras_de_catalogo: leituras,
    chamadas_de_escrita: escritasTentadas,
    zeros: { ddl_aplicada: 0, publicacao: 0, mint: 0, rotacao: 0, push: 0, bytes_do_ar_alterados: 0 },
  };
  const saida = JSON.stringify(reg, null, 1) + '\n';
  writeFileSync(OUT, saida, 'utf8');
  console.log(reg.veredito + ' · leituras=' + leituras + ' escritas=' + escritasTentadas + ' hash=' + hashDisponivel + ' servidor=' + servidor[0].versao_num);
  console.log('P278_CENSO ' + JSON.stringify(censoVivo));
  console.log('P278_COLUNAS ' + colunas.map((c) => c.nome + ':' + c.tipo).join(' '));
  console.log('P278_AUDITORIA ' + auditoria.map((a) => a.nome).join(','));
  console.log('P278_CITACOES ' + citamConcessoes.map((x) => x.mesa + '.' + x.coluna).join(','));
  console.log('P278_SALTADORES ' + censoVivo.saltadores_de_rls.join(','));
  console.log('P278_REGISTO_ESCRITO ' + OUT.slice(REPO.length + 1) + ' ' + bytes(saida) + ' B');
  process.exit(escritasTentadas ? 1 : 0);
}

// --- as duas paginas SQL ---
const cand = lerFicha(FICHAS.candidata);
const rev = lerFicha(FICHAS.reversao);
const vCand = varredura(cand.texto);
const vRev = varredura(rev.texto);
const mCand = medidaDaFicha(cand.texto);
const mRev = medidaDaFicha(rev.texto);
const cCand = censoDaFicha(cand.texto);
const cRev = censoDaFicha(rev.texto);
const nCand = nomesDaFicha(cand.texto);
const nRev = nomesDaFicha(rev.texto);
const aplicador = readFileSync(FICHAS.aplicador, 'utf8');
const licitasDoAplicador = gramatura(aplicador, 'CLASSES_DE_TRABALHO');
const proibidasPeloAplicador = gramatura(aplicador, 'ZEROS_UNIVERSAIS');
const gramas = (v) => ({
  dentro: CLASSES.filter((k) => v[k] > 0 && licitasDoAplicador.includes(k)),
  fora: CLASSES.filter((k) => v[k] > 0 && !licitasDoAplicador.includes(k) && !proibidasPeloAplicador.includes(k)),
  proibidas: CLASSES.filter((k) => v[k] > 0 && proibidasPeloAplicador.includes(k)),
});
const gmCand = gramas(vCand);
const gmRev = gramas(vRev);
const frasesNaMesa = frasesQueNomeiam(cand.texto, NOME_DA_MESA);
const politicasLidas = extraiPoliticas(cand.texto);
const politicaNomesVivos = unicos(politicasDaMesa.map((p) => p.nome));
const emissorDesta = readFileSync(FICHAS.preflight, 'utf8');
// Os pares nomeados sao os que a reversao tem de desfazer frase a frase: o gatilho vive na mesa das concessoes e as
// duas funcoes nao pertencem a mesa nova, pelo que o DROP TABLE nao as leva.
const paresInversos = [['create_table', 'drop_table'], ['create_trigger', 'drop_trigger'], ['create_or_replace_function', 'drop_function']];
// As cinco classes que a candidata exerce sobre a mesa nova morrem com ela: o RLS ligado, os comentarios, o indice,
// as politicas e os graus. Desfa-los um a um na reversao seria desfazer duas vezes a mesma coisa - e so e licito
// afirmar a contencao quando o alvo de cada uma delas e mesmo a mesa nova, o que se mede abaixo.
const CONTERIDAS_NO_DROP = ['alter_table', 'comment', 'create_index', 'create_policy', 'grant'];
const contidas = Object.fromEntries(CONTERIDAS_NO_DROP.map((k) => {
  const F = frasesDeClasse(cand.texto, k);
  return [k, { lidas: F.length, na_mesa_nova: F.filter((f) => nomeia(f, NOME_DA_MESA_NOVA)).length,
    fora_da_mesa_nova: F.filter((f) => !nomeia(f, NOME_DA_MESA_NOVA)).map((f) => f.slice(0, 140)) }];
}));
const paresJulgados = paresInversos.map(([c, d]) => ({ classe: c, candidata: vCand[c], reversao: vRev[d] }));
const classesDoPar = new Set(paresInversos.flat());
const outrasForaDoPar = CLASSES.filter((k) => !classesDoPar.has(k) && !CONTERIDAS_NO_DROP.includes(k)).filter((k) => vCand[k] !== vRev[k]);
const tipos = Object.fromEntries(colunas.map((c) => [c.nome, c.tipo]));
// A normalizacao dos apelidos de tipo le-se no servidor, nao na minha cabeça: o cast de regtype devolve a forma
// longa que o catalogo usa, e e por ela que o tipo herdado da ficha se confere com o da mesa das concessoes.
const apelidosDeclarados = unicos(nCand.tipos_novos.map((x) => x.slice(x.indexOf(':') + 1)));
const nomesDeclarados = unicos(nCand.tipos_novos.map((x) => x.slice(0, x.indexOf(':'))));
const fraseDaMesa = fraseDaMesaNova(cand.texto);
const tiposForaDaPagina = nCand.tipos_novos.filter((x) => !escreveOTipo(fraseDaMesa, x.slice(0, x.indexOf(':')), x.slice(x.indexOf(':') + 1)));
const nomesSemTipo = nCand.colunas_novas.filter((c) => !nomesDeclarados.includes(c));
let normalizados = {};
let erroDeNormalizacao = null;
try {
  for (const l of await vivo(consultaDeNormalizacao(apelidosDeclarados))) normalizados[l.declarado] = l.canonico;
} catch (e) {
  erroDeNormalizacao = normal(String((e && e.message) || e)).slice(0, 240);
}
const tipoDeclaradoDe = (c) => {
  const par = nCand.tipos_novos.find((x) => x.slice(0, x.indexOf(':')) === c) || '';
  return par.slice(par.indexOf(':') + 1);
};
const herdadasForaDoCatalogo = nCand.colunas_herdadas.filter((c) => !bateCatalogo(normalizados, tipoDeclaradoDe(c), tipos[c]));

// cada cifra e cada nome declarado numa ficha tem de ter o portao que o julga: uma chave nova na linha MEDIDA nao
// pode passar muda.
const CIFRA_JULGADA = {
  mesas_alvo: 'a_candidata_so_toca_a_mesa_das_concessoes_pelo_gatilho',
  colunas_herdadas: 'as_colunas_herdadas_da_ficha_existem_no_catalogo',
  colunas_novas: 'as_colunas_novas_batem_com_a_cifra_e_herdam_os_tipos',
  linhas_da_mesa: 'o_backfill_e_desnecessario_porque_a_mesa_esta_vazia',
  concessoes_vivas: 'o_backfill_e_desnecessario_porque_a_mesa_esta_vazia',
  gatilhos_da_mesa_antes: 'o_estado_do_banco_e_o_do_modo_pedido',
  gatilhos_da_mesa_apos: 'a_reversao_devolve_por_classe_o_que_a_candidata_poe',
  politicas_da_mesa: 'as_politicas_vivas_da_mesa_ficam_de_fora_e_as_novas_sao_as_declaradas',
  politicas_novas: 'as_politicas_vivas_da_mesa_ficam_de_fora_e_as_novas_sao_as_declaradas',
  funcoes_novas: 'o_estado_do_banco_e_o_do_modo_pedido',
  mesas_de_auditoria_no_esquema: 'nenhuma_mesa_de_auditoria_do_esquema_cita_as_concessoes',
  citacoes_de_concessoes_em_terceiros: 'nenhuma_mesa_de_auditoria_do_esquema_cita_as_concessoes',
};
const NOME_JULGADO = {
  colunas_herdadas: 'as_colunas_herdadas_da_ficha_existem_no_catalogo',
  colunas_novas: 'as_colunas_novas_batem_com_a_cifra_e_herdam_os_tipos',
  tipos_novos: 'as_colunas_novas_batem_com_a_cifra_e_herdam_os_tipos',
  funcao_de_hash: 'o_hash_nomeado_na_candidata_e_o_que_o_servidor_tem',
  gatilho: 'a_candidata_so_toca_a_mesa_das_concessoes_pelo_gatilho',
  mesa_nova: 'o_estado_do_banco_e_o_do_modo_pedido',
  politicas_da_mesa: 'as_politicas_vivas_da_mesa_ficam_de_fora_e_as_novas_sao_as_declaradas',
  politicas_novas: 'as_politicas_vivas_da_mesa_ficam_de_fora_e_as_novas_sao_as_declaradas',
  funcoes: 'o_estado_do_banco_e_o_do_modo_pedido',
  classes_fora_da_gramatura: 'as_classes_fora_da_gramatura_sao_as_que_as_fichas_declaram',
  classes_zeradas_pelo_aplicador: 'as_classes_fora_da_gramatura_sao_as_que_as_fichas_declaram',
};
const nomesDaFichaDeAmbas = unicos(Object.keys(nCand).concat(Object.keys(nRev)));
const cifrasDeAmbas = unicos(Object.keys(mCand).concat(Object.keys(mRev)));

g('o_pino_da_procedencia_bate_e_a_fila_nomeia_o_requisito',
  reg272.veredito === VEREDICTO_DE_PROCEDENCIA && !!produtor272 && pin272.md5 === md5(produtor272) &&
  FICHAS.produtor.replace(REPO + '/', '') === pin272.ficheiro && emFaltaSemPeca.includes(REQUISITO_DA_FILA),
  { veredito_do_registo: reg272.veredito, esperado: VEREDICTO_DE_PROCEDENCIA, emissor_do_registo: pin272.md5, emissor_no_disco: produtor272 ? md5(produtor272) : null, bytes_do_registo: pin272.bytes, ficheiro_declado_no_registo: pin272.ficheiro, ficheiro_lido: FICHAS.produtor.replace(REPO + '/', ''), em_falta_sem_peca: emFaltaSemPeca, requisito: REQUISITO_DA_FILA });
g('as_colunas_herdadas_da_ficha_existem_no_catalogo',
  nCand.colunas_herdadas.length > 0 && nCand.colunas_herdadas.every((c) => !!tipos[c]) && unicos(nCand.colunas_herdadas).join(',') === nCand.colunas_herdadas.join(','),
  { da_ficha: nCand.colunas_herdadas, tipos_do_catalogo: nCand.colunas_herdadas.map((c) => c + ':' + (tipos[c] || 'AUSENTE')), fora_do_catalogo: nCand.colunas_herdadas.filter((c) => !tipos[c]), do_registo_p272: herdadasDoRegisto });
g('as_colunas_novas_batem_com_a_cifra_e_herdam_os_tipos',
  nCand.colunas_novas.length === mCand.colunas_novas && nCand.colunas_herdadas.every((c) => nCand.colunas_novas.includes(c)) &&
  nCand.tipos_novos.length === mCand.colunas_novas && nCand.tipos_novos.every((x) => /^[a-z_]+:[a-z0-9_ ()\[\]]+$/.test(x)) &&
  nCand.colunas_herdadas.length === mCand.colunas_herdadas && nCand.colunas_herdadas.length > 0 &&
  nomesSemTipo.length === 0 && fraseDaMesa.length > 0 && tiposForaDaPagina.length === 0 &&
  apelidosDeclarados.every((t) => !!normalizados[t]) && herdadasForaDoCatalogo.length === 0,
  { declaradas: nCand.colunas_novas.length, cifra_da_ficha: mCand.colunas_novas, tipos: nCand.tipos_novos, sem_tipo: nomesSemTipo,
    herdadas_fora_da_lista: nCand.colunas_herdadas.filter((c) => !nCand.colunas_novas.includes(c)), cifra_de_herdadas: [nCand.colunas_herdadas.length, mCand.colunas_herdadas],
    frase_da_mesa_lida: fraseDaMesa.slice(0, 120), tipos_fora_da_pagina: tiposForaDaPagina,
    apelidos_lidos: apelidosDeclarados, normalizacao_do_servidor: normalizados, erro_de_normalizacao: erroDeNormalizacao,
    tipos_do_catalogo: nCand.colunas_herdadas.map((c) => c + ': pagina=' + tipoDeclaradoDe(c) + ' normalizado=' + (normalizados[tipoDeclaradoDe(c)] || 'SEM_LEITURA') + ' catalogo=' + (tipos[c] || 'AUSENTE')),
    herdadas_fora_do_catalogo: herdadasForaDoCatalogo });
g('o_hash_nomeado_na_candidata_e_o_que_o_servidor_tem',
  nCand.funcao_de_hash.length === 1 && hashDisponivel !== 'nenhuma' && nCand.funcao_de_hash[0] === hashDisponivel && conta(cand.texto, new RegExp('\\b' + nCand.funcao_de_hash[0] + '\\s*\\(', 'gi')) >= 2,
  { da_ficha: nCand.funcao_de_hash, do_servidor: hashDisponivel, sha256_no_catalogo: servidor[0].sha256, pgcrypto: servidor[0].pgcrypto, versao: servidor[0].versao, versao_num: servidor[0].versao_num, ocorrencias_na_pagina: conta(cand.texto, new RegExp('\\b' + (nCand.funcao_de_hash[0] || 'nenhuma') + '\\s*\\(', 'gi')) });
g('o_censo_da_ficha_bate_com_a_varredura_nas_duas_paginas',
  CLASSES.every((k) => k in cCand && k in cRev) && CLASSES.every((k) => cCand[k] === vCand[k]) && CLASSES.every((k) => cRev[k] === vRev[k]),
  { candidata: CLASSES.filter((k) => cCand[k] !== vCand[k]).map((k) => k + ': ficha=' + cCand[k] + ' medido=' + vCand[k]), reversao: CLASSES.filter((k) => cRev[k] !== vRev[k]).map((k) => k + ': ficha=' + cRev[k] + ' medido=' + vRev[k]), classes_fora_da_lista: unicos(Object.keys(cCand).concat(Object.keys(cRev)).filter((k) => !CLASSES.includes(k))) });
const ZEROS_DA_REVERSAO = ZEROS_PERIGOSOS.filter((k) => k !== 'drop_table');
g('nenhuma_classe_destrutiva_do_aplicador_entra_nas_duas_paginas',
  ZEROS_PERIGOSOS.every((k) => proibidasPeloAplicador.includes(k)) && ZEROS_PERIGOSOS.every((k) => vCand[k] === 0) && ZEROS_DA_REVERSAO.every((k) => vRev[k] === 0),
  { zeros_na_candidata: ZEROS_PERIGOSOS, zeros_na_reversao: ZEROS_DA_REVERSAO, zeros_lidos_do_aplicador: proibidasPeloAplicador, candidata: Object.fromEntries(ZEROS_PERIGOSOS.map((k) => [k, vCand[k]])), reversao: Object.fromEntries(ZEROS_PERIGOSOS.map((k) => [k, vRev[k]])), dentro_da_gramatura_na_candidata: gmCand.dentro, nota: 'drop_table sai da lista da reversao porque desfazer uma mesa criada e o que a reversao faz; o alvo desse DROP TABLE julga-se no par, nunca aqui' });
const foraDaGramatura = unicos(gmCand.fora.concat(gmRev.fora));
const zeradasPeloAplicador = unicos(gmCand.proibidas.concat(gmRev.proibidas));
g('as_classes_fora_da_gramatura_sao_as_que_as_fichas_declaram',
  licitasDoAplicador.length >= 8 && proibidasPeloAplicador.length >= 8 &&
  unicos(nCand.classes_fora_da_gramatura).join(',') === foraDaGramatura.join(',') &&
  unicos(nRev.classes_fora_da_gramatura).join(',') === foraDaGramatura.join(',') &&
  unicos(nCand.classes_zeradas_pelo_aplicador).join(',') === zeradasPeloAplicador.join(',') &&
  unicos(nRev.classes_zeradas_pelo_aplicador).join(',') === zeradasPeloAplicador.join(',') &&
  foraDaGramatura.length > 0 && zeradasPeloAplicador.length > 0,
  { aplicador_md5: md5(aplicador), licitas_lidas: licitasDoAplicador, proibidas_lidas: proibidasPeloAplicador, candidata_fora: gmCand.fora, reversao_fora: gmRev.fora, declarada_fora: nCand.classes_fora_da_gramatura, declarada_fora_na_reversao: nRev.classes_fora_da_gramatura, candidata_zeradas: gmCand.proibidas, reversao_zeradas: gmRev.proibidas, declarada_zeradas: nCand.classes_zeradas_pelo_aplicador, declarada_zeradas_na_reversao: nRev.classes_zeradas_pelo_aplicador });
g('a_reversao_devolve_por_classe_o_que_a_candidata_poe',
  paresJulgados.every((p) => p.candidata > 0 && p.reversao === p.candidata) && outrasForaDoPar.length === 0 &&
  vCand.notify === vRev.notify && vRev.create_table === 0 && vRev.create_trigger === 0 && vRev.create_policy === 0 && mRev.gatilhos_da_mesa_apos === 0 &&
  CONTERIDAS_NO_DROP.every((k) => vRev[k] === 0 && contidas[k].lidas === contidas[k].na_mesa_nova && contidas[k].fora_da_mesa_nova.length === 0) &&
  CONTERIDAS_NO_DROP.reduce((a, k) => a + contidas[k].lidas, 0) > 0 &&
  frasesDeClasse(rev.texto, 'drop_table').every((f) => nomeia(f, NOME_DA_MESA_NOVA) && !nomeia(f, NOME_DA_MESA)) &&
  frasesDeClasse(rev.texto, 'drop_function').every((f) => FUNCOES_NOVAS.some((n) => nomeia(f, n))) && !frasesDeClasse(rev.texto, 'drop_function').some((f) => nomeia(f, NOME_DA_MESA)) &&
  frasesDeClasse(rev.texto, 'drop_trigger').every((f) => nomeia(f, GATILHO_NOVO) && nomeia(f, NOME_DA_MESA)) &&
  !frasesDeClasse(rev.texto, 'drop_trigger').some((f) => nomeia(f, NOME_DA_MESA_NOVA)),
  { pares: paresJulgados, contidas_no_drop: contidas, alvos_da_reversao: { drop_table: frasesDeClasse(rev.texto, 'drop_table').map((f) => f.slice(0, 120)), drop_function: frasesDeClasse(rev.texto, 'drop_function').map((f) => f.slice(0, 120)), drop_trigger: frasesDeClasse(rev.texto, 'drop_trigger').map((f) => f.slice(0, 120)) }, classes_fora_do_par_que_divergem: outrasForaDoPar, zeradas_na_reversao: Object.fromEntries(CONTERIDAS_NO_DROP.map((k) => [k, vRev[k]])), notify: [vCand.notify, vRev.notify], comentario: [vCand.comment, vRev.comment], set_local: [vCand.set_local, vRev.set_local] });
g('a_candidata_so_toca_a_mesa_das_concessoes_pelo_gatilho',
  frasesNaMesa.length === mCand.mesas_alvo - 1 && nCand.mesa_nova.length > 0 && mCand.mesas_alvo === mesasNomeadas(cand.texto).length &&
  frasesNaMesa.every((s) => /^CREATE\s+TRIGGER\b/i.test(s)) &&
  frasesNaMesa.every((s) => new RegExp('\\b' + GATILHO_NOVO + '\\b').test(s)) &&
  frasesNaMesa.every((s) => !VERBOS_DE_ESCRITA.test(caudaDepoisDoAlvo(s, MESA))),
  { frases_na_mesa_das_concessoes: frasesNaMesa.map((s) => s.slice(0, 160)), cauda_sem_escrita: frasesNaMesa.map((s) => !VERBOS_DE_ESCRITA.test(caudaDepoisDoAlvo(s, MESA))), mesas_lidas_por_frase: mesasNomeadas(cand.texto), declarado: mCand.mesas_alvo, politicas_lidas: politicasLidas, gatilho_novo: GATILHO_NOVO });
g('as_politicas_vivas_da_mesa_ficam_de_fora_e_as_novas_sao_as_declaradas',
  politicaNomesVivos.length === mCand.politicas_da_mesa && politicaNomesVivos.join(',') === unicos(nCand.politicas_da_mesa).join(',') &&
  unicos(nCand.politicas_novas).join(',') === unicos(POLITICAS_NOVAS).join(',') &&
  politicasLidas.nomes.join(',') === unicos(nCand.politicas_novas).join(',') && politicasLidas.frases === cCand.create_policy &&
  politicasLidas.alvos.length === 1 && politicasLidas.alvos.every((a) => nomeia(a, NOME_DA_MESA_NOVA) && !nomeia(a, NOME_DA_MESA)) &&
  !politicasLidas.nomes.some((n) => politicaNomesVivos.includes(n)),
  { vivas: politicaNomesVivos, por_letra: unicos(politicasDaMesa.map((p) => p.letra + ':' + p.nome + ':' + p.papeis)), da_ficha: nCand.politicas_da_mesa, novas_da_ficha: nCand.politicas_novas, nomes_lidos_na_pagina: politicasLidas.nomes, alvos_lidos: politicasLidas.alvos, frases_na_pagina: politicasLidas.frases, create_policy_no_censo: cCand.create_policy });
g('o_backfill_e_desnecessario_porque_a_mesa_esta_vazia',
  MODO === 'candidata'
    ? mCand.linhas_da_mesa === censoVivo.linhas_da_mesa && censoVivo.linhas_da_mesa === 0 && vCand.insert_into === 0 && vCand.update_fora_de_funcao === 0
    : mRev.linhas_da_mesa === mCand.linhas_da_mesa && vCand.insert_into === 0,
  { modo: MODO, declarado_na_ficha: mCand.linhas_da_mesa, linhas_vivas_agora: censoVivo.linhas_da_mesa, vivas_agora: censoVivo.concessoes_vivas, insert_into_na_candidata: vCand.insert_into, update_fora_de_funcao: vCand.update_fora_de_funcao, linhas_da_mesa_nova: censoVivo.graus_na_mesa_nova });
g('nenhuma_mesa_de_auditoria_do_esquema_cita_as_concessoes',
  auditoria.length === mCand.mesas_de_auditoria_no_esquema && citamConcessoes.length === mCand.citacoes_de_concessoes_em_terceiros &&
  citamConcessoes.length === 0 && !!reg272.auditoria_like_no_esquema && reg272.auditoria_like_no_esquema.length > 0 &&
  careceDaClasseDeMesa(sqlCitacoesDeTerceiros(true)) === false && vazamentoDeClasse.every((x) => x.classe !== 'r'),
  { lidas_agora: auditoria.map((a) => a.nome), declaradas: mCand.mesas_de_auditoria_no_esquema, no_registo_p272: (reg272.auditoria_like_no_esquema || []).map((a) => a.nome), citacoes_lidas: citamConcessoes.map((x) => x.mesa + '.' + x.coluna), declaradas_citacoes: mCand.citacoes_de_concessoes_em_terceiros, fora_da_classe_mesa: vazamentoDeClasse.map((x) => x.mesa + ':' + x.classe + '.' + x.coluna) });
g('as_duas_paginas_tem_transacao_unica_e_a_reversao_nao_recria',
  transacaoUnica(cand.texto) === true && transacaoUnica(rev.texto) === true && vCand.set_local >= 1 && vRev.set_local >= 1 &&
  vRev.create_table === 0 && vRev.create_or_replace_function === 0 && vRev.create_trigger === 0 &&
  mRev.mesas_alvo === mesasNomeadas(rev.texto).length && mesasNomeadas(rev.texto).join(',') === mesasNomeadas(cand.texto).join(','),
  { transacao_candidata: transacaoUnica(cand.texto), transacao_reversao: transacaoUnica(rev.texto), set_local: [vCand.set_local, vRev.set_local], create_table_na_reversao: vRev.create_table, mesas_da_candidata: mesasNomeadas(cand.texto), mesas_da_reversao: mesasNomeadas(rev.texto), mesas_alvo_decladas: [mCand.mesas_alvo, mRev.mesas_alvo], fichas: { candidata: cand.bytes + '/' + cand.md5.slice(0, 8), reversao: rev.bytes + '/' + rev.md5.slice(0, 8) } });
g('o_estado_do_banco_e_o_do_modo_pedido',
  nCand.mesa_nova.length === 1 && nCand.mesa_nova[0] === NOME_DA_MESA_NOVA && unicos(nCand.funcoes).join(',') === unicos(FUNCOES_NOVAS).join(',') &&
  nCand.gatilho.length === 1 && nCand.gatilho[0] === GATILHO_NOVO &&
  MODO === 'candidata'
    ? censoVivo.mesa_nova_existe === 0 && censoVivo.funcoes_novas_existem === 0 && gatilhosDaMesa.length === mCand.gatilhos_da_mesa_antes && censoVivo.politicas_da_mesa_nova === 0
    : censoVivo.mesa_nova_existe === 1 && censoVivo.funcoes_novas_existem === mCand.funcoes_novas && gatilhosDaMesa.some((x) => x.nome === GATILHO_NOVO) && censoVivo.politicas_da_mesa_nova === mCand.politicas_novas,
  { modo: MODO, mesa_nova_da_ficha: nCand.mesa_nova, funcoes_da_ficha: nCand.funcoes, gatilho_da_ficha: nCand.gatilho, mesa_nova_existe: censoVivo.mesa_nova_existe, funcoes_lidas: funcoesVivas.map((f) => f.nome), gatilhos_lidos: gatilhosDaMesa.map((x) => x.nome), politicas_da_mesa_nova: unicos(politicasDaMesaNova.map((p) => p.nome)), graus_na_mesa_nova: unicos(grausNaMesaNova.map((x) => x.papel + ':' + x.grau)) });
g('nenhuma_cifra_ou_nome_da_ficha_fica_sem_portao',
  cifrasDeAmbas.every((k) => k in CIFRA_JULGADA) && nomesDaFichaDeAmbas.every((k) => k in NOME_JULGADO) &&
  Object.values(CIFRA_JULGADA).concat(Object.values(NOME_JULGADO)).every((nome) => portoes.some((p) => p.nome === nome)),
  { cifras_fora_do_mapa: cifrasDeAmbas.filter((k) => !(k in CIFRA_JULGADA)), nomes_fora_do_mapa: nomesDaFichaDeAmbas.filter((k) => !(k in NOME_JULGADO)), mapa_fora_das_cifras: Object.keys(CIFRA_JULGADA).filter((k) => !cifrasDeAmbas.includes(k)), mapa_fora_dos_nomes: Object.keys(NOME_JULGADO).filter((k) => !nomesDaFichaDeAmbas.includes(k)), portoes_nao_corridos: Object.values(CIFRA_JULGADA).concat(Object.values(NOME_JULGADO)).filter((nome) => !portoes.some((p) => p.nome === nome)) });

const vermelhos = portoes.filter((p) => !p.verde).map((p) => p.nome);
const fixtures_rota = fixtures.filter((f) => !f.dispara || !f.nao_dispara).map((f) => f.nome);
const veredito = 'P278_PREFLIGHT_' + MODO.toUpperCase() + ' ' + portoes.length + '/' + vermelhos.length;

const registo = {
  tipo: 'preflight',
  peca: 'p278',
  modo: MODO,
  veredito,
  em: new Date().toISOString(),
  msd: Date.now() - t0,
  requisito_do_contrato: REQUISITO_DA_FILA,
  fichas: Object.keys(FICHAS).reduce((acc, k) => {
    const t = readFileSync(FICHAS[k], 'utf8');
    acc[k] = { caminho: FICHAS[k].replace(REPO + '/', ''), bytes: bytes(t), md5: md5(t) };
    return acc;
  }, {}),
  censo_varrido: { candidata: vCand, reversao: vRev },
  regua_da_varredura: {
    origem_do_comum: REGUAS.origem_do_comum,
    comum_lida_do_produtor: CLASSES_DO_APLICADOR,
    declaradas_aqui: CLASSES_DECLARADAS_AQUI,
    contidas_no_drop_table: CONTERIDAS_NO_DROP,
    alvos_das_contidas: contidas,
    proprias: { credencial: REGUAS.forma_do_credencial },
    nota: 'as ' + CLASSES_DO_APLICADOR.length + ' classes comuns usam a regex extraida linha a linha do bloco `perigos` do aplicador, pelo que o censo julgado aqui e o mesmo censo que ele refaz no instante da escrita; `grant` e `grant_execute` sobrepoe-se por definicao do produtor, tal como `revoke` e `revoke_execute`',
  },
  gramatura_do_aplicador: { licitas_lidas_do_ficheiro: licitasDoAplicador, zeros_lidos_do_ficheiro: proibidasPeloAplicador, candidata: gmCand, reversao: gmRev },
  tipos_herdados: {
    declarados_na_ficha: nCand.tipos_novos,
    apelidos_lidos: apelidosDeclarados,
    normalizacao_lida_do_servidor: normalizados,
    erro_de_normalizacao: erroDeNormalizacao,
    consulta_da_normalizacao: consultaDeNormalizacao(apelidosDeclarados),
    catalogo: nCand.colunas_herdadas.map((c) => c + ':' + (tipos[c] || 'AUSENTE')),
    fora_da_pagina: tiposForaDaPagina,
    fora_do_catalogo: herdadasForaDoCatalogo,
    nota: 'a pagina escreve o apelido e o catalogo devolve a forma longa; o que as iguala e o cast de regtype lido do servidor nesta corrida, nao uma tabela de apelidos escrita a mao nesta peca',
  },
  catalogo: {
    ...censoVivo,
    colunas: colunas.map((c) => c.nome + ':' + c.tipo),
    politicas: politicaNomesVivos,
    politicas_da_mesa_nova: unicos(politicasDaMesaNova.map((p) => p.nome)),
    graus_da_mesa_nova: unicos(grausNaMesaNova.map((x) => x.papel + ':' + x.grau)),
    acl_crua: tabela[0].acl,
    rls_ligado: tabela[0].rls,
    forcar_rls: tabela[0].forca,
    hash_disponivel: hashDisponivel,
    servidor: servidor[0].versao,
    versao_num: servidor[0].versao_num,
    gatilhos: gatilhosDaMesa.map((x) => x.nome),
    auditoria_no_esquema: auditoria.map((a) => a.nome),
    citam_concessoes: citamConcessoes.map((x) => x.mesa + '.' + x.coluna),
  },
  medida_da_ficha: { candidata: mCand, reversao: mRev },
  censo_da_ficha: { candidata: cCand, reversao: cRev },
  nomes_da_ficha: { candidata: nCand, reversao: nRev },
  procedencia: { registo: FICHAS.procedencia.replace(REPO + '/', ''), veredito: reg272.veredito, emissor_md5: pin272.md5, emissor_bytes_no_registo: pin272.bytes, ficheiro_declado_no_registo: pin272.ficheiro, requisito: REQUISITO_DA_FILA, em_falta_sem_peca: emFaltaSemPeca },
  o_que_prova: 'que o catalogo vivo de agora tem ' + colunas.length + ' colunas na mesa das concessoes e cada coluna herdada da ficha existe la com o tipo igual depois da normalizacao que o proprio servidor faz do apelido escrito na pagina (o cast de regtype lido nesta corrida, nao uma tabela de apelidos desta peca), que a primitiva de hash ' + hashDisponivel + ' existe no servidor ' + servidor[0].versao + ' que a candidata nomeia, que o censo de statements das duas paginas bate com a varredura classe a classe, que a reversao devolve por classe o que a candidata poe (mesa, gatilho, politicas e funcoes), que a candidata toca a mesa das concessoes uma frase só e é o gatilho, que as ' + politicasDaMesa.length + ' politicas vivas da mesa ficam de fora e as duas novas sao as declaradas, que a mesa esta com ' + censoVivo.linhas_da_mesa + ' linhas pelo que nao ha backfill a fazer, que nenhuma das ' + auditoria.length + ' mesas de auditoria do esquema cita as concessoes por coluna e que as classes fora da gramatura do aplicador sao exactamente as que a ficha declara',
  o_que_NAO_prova: 'que a candidata funciona depois de aplicada - a cadeia de hash so se confere na conferencia, e o portao do modo em --reversao e o que julga o estado de depois; que nenhum cliente fora do repo ja escreva na mesa das concessoes por outra via; que a mesa nova resista a quem e superusuario ou tem BYPASSRLS (medido: ' + censoVivo.saltadores_de_rls.join(',') + ' saltam o RLS, logo a garantia e contra os dois papeis de navegador e nao contra a administracao); e que o painel da candidata v149 chame alguma vez estas paginas',
  o_que_este_verde_nao_autoriza: 'aplicar a candidata, publicar feixe, mintar contas, rodar rotacao ou enviar nada. A pagina de DDL so corre com o OK literal do dono nomeando o caminho dela e depois de existir um aplicador que declare as classes que o p275 nao contem.',
  acoplamento_nomeado: 'o aplicador da familia (' + REGUAS.origem_do_comum + ', emissor ' + md5(aplicador) + ') trata como trabalho licito ' + licitasDoAplicador.length + ' classes e poe a zero ' + proibidasPeloAplicador.length + '; neste par ficam fora das duas listas ' + foraDaGramatura.join(',') + ' e dentro da lista de zero ' + zeradasPeloAplicador.join(',') + ' - nenhuma das duas paginas passa por esse aplicador enquanto um aplicador proprio nao declarar essas ' + unicos(foraDaGramatura.concat(zeradasPeloAplicador)).length + ' classes',
  precisa_de_aplicador_proprio: unicos(foraDaGramatura.concat(zeradasPeloAplicador)),
  portoes,
  vermelhos,
  fixtures: { total: fixtures.length, rota: fixtures_rota },
  leituras_de_catalogo: leituras,
  chamadas_de_escrita: escritasTentadas,
  emissor_bytes: bytes(emissorDesta),
  emissor_md5: md5(emissorDesta),
  zeros: { ddl_aplicada: 0, publicacao: 0, mint: 0, rotacao: 0, push: 0, delete: 0, bytes_do_ar_alterados: 0 },
};
const saida = JSON.stringify(registo, null, 1) + '\n';
if (vermelhos.length) console.log('VERMELHOS=' + JSON.stringify(vermelhos));
if (fixtures_rota.length) console.log('FIXTURES_ROTA=' + JSON.stringify(fixtures_rota));
writeFileSync(OUT, saida, 'utf8');
console.log(veredito + ' · leituras=' + leituras + ' escritas=' + escritasTentadas + ' · fixtures=' + fixtures.length + '/' + fixtures_rota.length);
console.log('P278_CENSO ' + JSON.stringify(censoVivo));
console.log('P278_GRAMATURA ' + JSON.stringify({ candidata_fora: gmCand.fora, candidata_proibidas: gmCand.proibidas, reversao_fora: gmRev.fora, reversao_proibidas: gmRev.proibidas }));
console.log('P278_CENSO_VARRIDO ' + JSON.stringify(vCand) + ' ' + JSON.stringify(vRev));
console.log('P278_REGISTO_ESCRITO ' + OUT.slice(REPO.length + 1) + ' ' + bytes(saida) + ' B');
if (vermelhos.length + fixtures_rota.length + escritasTentadas) process.exit(1);
