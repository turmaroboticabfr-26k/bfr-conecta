#!/usr/bin/env node
// P279-PEN56-HISTORICO-APLICA - o aplicador proprio da PEN-56 (a mesa de historico das concessoes, p278).
//
// Porque nao o p275: a gramatura lida do produtor no registo p278-pen56-preflight-candidata-sm158c.json declara
// que este par precisa de aplicador proprio - sete classes ficam fora das licitas e dos zeros daquele aplicador
// (create_table, create_trigger, drop_trigger, set_local de um lado; create_policy, drop_function, drop_table do
// outro). Alargar a tabela do p275 teria mudado o emissor que os quatro registos verdes de 02/12 citam, e um
// aplicador novo e o caminho que nao apagava nenhuma prova ja assinada. As quatro classes destrutivas continuam
// aqui com valor declarado por pagina: a candidata poe o que a reversao tira, e o contrario tem de bater zero.
//
// O OK que autorizou esta corrida e a frase literal do dono de 02/12 «aplica a PEN-56». A reversao tem frase
// propria e nao foi usada. Publicacao, mint, rotacao e push tem OK proprio.
//
// Uso:
//   node scripts/p279-pen56-historico-aplica.mjs --selfteste
//   node scripts/p279-pen56-historico-aplica.mjs --ok "aplica a PEN-56"
//   node scripts/p279-pen56-historico-aplica.mjs --reverter --ok "reverte a PEN-56"
//   P279_APL_SUF=novo distingue corridas do registo; sem sufixo o nome deriva do relogio. --regista-recusa grava
//   a recusa pre-banco. O sufixo de cada pre-voo e derivado do relogio em minusculas (o p278 exige [a-z0-9]+).
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sql } from './c2-lib.mjs';

const AQUI = dirname(fileURLToPath(import.meta.url));
const REPO = dirname(AQUI);
const EU = readFileSync(fileURLToPath(import.meta.url));
const md5 = (b) => createHash('md5').update(b).digest('hex');
const argv = process.argv.slice(2);
const flag = (nome) => { const i = argv.indexOf('--' + nome); return i === -1 ? null : argv[i + 1]; };
const tem = (nome) => argv.includes('--' + nome);
const caminhoReal = (p) => (isAbsolute(p) ? p : join(REPO, p));

const P = {
  peca: 'PEN-56',
  cand: 'scripts/p278-pen56-historico-de-concessoes-ddl-candidata.sql',
  rev: 'scripts/p278-pen56-historico-de-concessoes-ddl-reversao.sql',
  pref: 'scripts/p278-pen56-historico-preflight.mjs',
  env: 'P278_SUF',
  prefixo: 'P278_PREFLIGHT',
  token: 'P278',
  frase: 'aplica a PEN-56',
  fraseRev: 'reverte a PEN-56',
  referencia: 'evidence/p278-pen56-preflight-candidata-sm158c.json',
};

// O censo declarado por pagina e por classe, medido sobre os bytes em disco no --selfteste. O valor esperado
// vem desta tabela; o que o disco contem e medido pela varredura daqui e ainda conferido contra o censo que o
// pre-voo fresco publica - duas instancias independentes da mesma grandeza, nunca uma lembranca.
const CLASSES = ['create_table', 'create_or_replace_function', 'alter_table', 'create_index', 'create_policy', 'create_trigger', 'grant', 'comment', 'notify', 'set_local', 'drop_table', 'drop_function', 'drop_trigger'];
const TRABALHO = {
  candidata: { create_table: 1, create_or_replace_function: 2, alter_table: 1, create_index: 2, create_policy: 2, create_trigger: 1, grant: 1, comment: 2, notify: 1, set_local: 2, drop_table: 0, drop_function: 0, drop_trigger: 0 },
  reversao: { create_table: 0, create_or_replace_function: 0, alter_table: 0, create_index: 0, create_policy: 0, create_trigger: 0, grant: 0, comment: 0, notify: 1, set_local: 2, drop_table: 1, drop_function: 2, drop_trigger: 1 },
};
// Nenhuma destas tem trabalho legitimo em nenhuma das duas paginas: se aparecerem, a recusa e o registo.
const ZEROS = ['truncate', 'insert_into', 'delete_from', 'update_fora_de_funcao', 'drop_schema_ou_database', 'create_function', 'drop_policy', 'drop_column', 'drop_constraint', 'drop_index', 'grant_execute', 'revoke_execute', 'revoke', 'credencial'];
// O pre-voo do p278 emite 15 portoes nas duas paginas; o limiar fica abaixo do medido e acima de zero, para um
// registo de zero portoes nunca passar por verde. O numero e medicao do instante e vai ao registo.
const MINIMO_PORTOES = 5;

const so_codigo = (t) => t
  .split('\n')
  .map((l) => (l.trim().startsWith('--') ? '' : l))
  .join('\n')
  .replace(/\$[a-z0-9_]*\$[\s\S]*?\$[a-z0-9_]*\$/g, ' CORPO_DE_FUNCAO ');
// A palavra e os prefixos sensiveis compoem-se em tempo de execucao: escritos inteiros, este ficheiro passaria a
// ser ele proprio um portador para a peneira de portadores.
const PALAVRA_SENSIVEL = ['service', 'role'].join('_');
const RE_CREDENCIAL = new RegExp('ey' + 'J[\\w-]{10,}|' + 'postgres' + ':' + "[^'\"\\s]{6,}|" + PALAVRA_SENSIVEL, 'gi');
const perigos = (t) => {
  const fora = so_codigo(t);
  const c = (re) => (fora.match(re) || []).length;
  return {
    create_table: c(/^\s*CREATE\s+TABLE/gim),
    create_or_replace_function: c(/^\s*CREATE\s+OR\s+REPLACE\s+FUNCTION/gim),
    create_function: c(/^\s*CREATE\s+FUNCTION/gim),
    alter_table: c(/^\s*ALTER\s+TABLE/gim),
    create_index: c(/^\s*CREATE\s+(UNIQUE\s+)?INDEX/gim),
    create_policy: c(/^\s*CREATE\s+POLICY/gim),
    create_trigger: c(/^\s*CREATE\s+TRIGGER/gim),
    grant: c(/^\s*GRANT\s+/gim),
    comment: c(/^\s*COMMENT\s+ON/gim),
    notify: c(/^NOTIFY pgrst, 'reload schema';$/gm),
    set_local: c(/^\s*SET\s+LOCAL/gim),
    drop_table: c(/^\s*DROP\s+TABLE/gim),
    drop_function: c(/^\s*DROP\s+FUNCTION/gim),
    drop_trigger: c(/^\s*DROP\s+TRIGGER/gim),
    drop_policy: c(/^\s*DROP\s+POLICY/gim),
    drop_column: c(/\bDROP\s+COLUMN\b/gi),
    drop_constraint: c(/\bDROP\s+CONSTRAINT\b/gi),
    drop_index: c(/^\s*DROP\s+INDEX/gim),
    drop_schema_ou_database: c(/^\s*DROP\s+(DATABASE|SCHEMA)/gim),
    grant_execute: c(/^\s*GRANT\s+EXECUTE/gim),
    revoke_execute: c(/^\s*REVOKE\s+EXECUTE/gim),
    revoke: c(/^\s*REVOKE\s+/gim),
    truncate: c(/^\s*TRUNCATE/gim),
    insert_into: c(/^\s*INSERT\s+INTO/gim),
    delete_from: c(/^\s*DELETE\s+FROM/gim),
    update_fora_de_funcao: c(/^\s*UPDATE\s+/gim),
    credencial: (fora.match(RE_CREDENCIAL) || []).length,
  };
};
const linhasDeCodigo = (t) => t.split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('--'));
const transacaoUnica = (t) => { const L = linhasDeCodigo(t); return L.length >= 2 && L[0] === 'BEGIN;' && L[L.length - 1] === 'COMMIT;' && L.filter((l) => l === 'BEGIN;').length === 1 && L.filter((l) => l === 'COMMIT;').length === 1; };
// O alcance mede-se pelos nomes: quais mesas o SQL toca. Os corpos de funcao ficam DENTRO desta varredura, porque
// e neles que uma mesa fora do alvo poderia aparecer. Os nomes autorizados nao se dactilografam aqui - vem do
// registo de pre-voo fresco (nomes_da_ficha) e a mesa das concessoes e lida do catalogo pelo dono das politicas.
const nomesDePublic = (t) => [...new Set((so_codigo(t).match(/\bpublic\s*\.\s*[a-z_][a-z0-9_]*/gi) || []).map((s) => s.toLowerCase().replace(/public\s*\.\s*/, '')))].sort();
const nomeSeguro = (n) => /^[a-z][a-z0-9_]*$/.test(String(n || ''));

// ---- leitura da saida do p278 -------------------------------------------------------------------------------
const leVeredicto = (modo, saida) => {
  const L = String(saida || '').split('\n');
  const pega = (re) => { for (const l of L) { const m = re.exec(l); if (m) return { m, l }; } return null; };
  const etiqueta = modo === 'reversao' ? 'REVERSAO' : 'CANDIDATA';
  const hv = pega(new RegExp('^' + P.prefixo + '_(CANDIDATA|REVERSAO) (\\d+)/(\\d+)\\b'));
  const hr = pega(new RegExp('^' + P.token + '_REGISTO_ESCRITO (\\S+\\.json) \\d+ B\\s*$'));
  const hm = pega(/^VERMELHOS=(\[.*\])\s*$/);
  let vermelhos = [];
  if (hm) { try { const v = JSON.parse(hm.m[1]); if (Array.isArray(v)) vermelhos = v.map(String); } catch { vermelhos = []; } }
  const linha = String((hv ? hv.l : L.find((l) => l.includes(P.prefixo))) || '').slice(0, 300);
  if (!hv || !hr) return { verde: false, leu: false, portoes: hv ? Number(hv.m[2]) : null, nao_verdes: hv ? Number(hv.m[3]) : null, vermelhos, registo: hr ? hr.m[1] : null, linha, modo_bate: !!hv && hv.m[1] === etiqueta };
  return {
    verde: hv.m[1] === etiqueta && Number(hv.m[3]) === 0 && Number(hv.m[2]) >= MINIMO_PORTOES && vermelhos.length === 0,
    leu: true, portoes: Number(hv.m[2]), nao_verdes: Number(hv.m[3]), vermelhos, registo: hr.m[1], linha, modo_bate: hv.m[1] === etiqueta,
  };
};
const fichasDoRegisto = (j) => {
  const f = (j && j.fichas) || {};
  const um = (k) => (f[k] ? { bytes: Number(f[k].bytes), md5: String(f[k].md5 || '') } : null);
  return { candidata: um('candidata'), reversao: um('reversao') };
};
const conferePegada = (ficha, texto) => !!ficha && ficha.md5 === md5(texto) && ficha.bytes === Buffer.byteLength(texto, 'utf8');

// ---- selfteste offline (0 chamadas ao banco) ---------------------------------------------------------------
const selfteste = () => {
  const casos = [];
  const c = (nome, ok, detalhe) => casos.push({ nome, verde: !!ok, ...(detalhe ? { detalhe } : {}) });
  c('frases_sao-duas_distintas_e_nenhuma_e_ok_solto', [P.frase, P.fraseRev].every((f) => typeof f === 'string' && f.length > 0 && f !== 'ok') && new Set([P.frase, P.fraseRev]).size === 2 && P.frase === 'aplica a PEN-56' && P.fraseRev !== P.frase);
  c('todos_os_ficheiros_existem_em_disco', [P.cand, P.rev, P.pref, P.referencia, './scripts/c2-lib.mjs'].every((f) => existsSync(caminhoReal(f))));
  // as sete classes que atam este aplicador ao p275 precisam de positivo provado, uma a uma;
  c('create_table_conta_e_nao_conta_em_prosa', perigos('CREATE TABLE public.t (a int);').create_table === 1 && perigos('-- CREATE TABLE public.t;\nSELECT 1;').create_table === 0);
  c('create_trigger_conta', perigos('CREATE TRIGGER trg AFTER INSERT ON public.t FOR EACH ROW EXECUTE FUNCTION public.f();').create_trigger === 1);
  c('drop_trigger_conta_e_nao_e_drop_table', perigos('DROP TRIGGER trg ON public.t;').drop_trigger === 1 && perigos('DROP TRIGGER trg ON public.t;').drop_table === 0);
  c('create_policy_conta', perigos('CREATE POLICY p ON public.t FOR SELECT TO authenticated USING (true);').create_policy === 1);
  c('drop_policy_conta', perigos('DROP POLICY p ON public.t;').drop_policy === 1);
  c('drop_table_e_drop_function_contam_juntas', perigos('DROP TABLE public.t;\nDROP FUNCTION public.f();\nDROP FUNCTION public.g(a int);').drop_table === 1 && perigos('DROP TABLE public.t;\nDROP FUNCTION public.f();').drop_function === 1);
  c('set_local_conta', perigos("SET LOCAL statement_timeout = '120s';\nSET LOCAL lock_timeout = '10s';").set_local === 2);
  c('corpo_de_funcao_fora_da_contagem_de_statements', perigos('CREATE OR REPLACE FUNCTION f() RETURNS trigger AS $fn$ BEGIN INSERT INTO public.t VALUES (1); UPDATE public.u SET a = 1; CREATE TABLE public.v (a int); END; $fn$ LANGUAGE plpgsql;').insert_into === 0);
  c('alter_table_nao_e_drop_column', perigos('ALTER TABLE public.t ENABLE ROW LEVEL SECURITY;').alter_table === 1 && perigos('ALTER TABLE public.t ENABLE ROW LEVEL SECURITY;').drop_column === 0);
  c('credencial_fora_de_comentario_conta', perigos("select '" + PALAVRA_SENSIVEL + "'").credencial === 1);
  c('credencial_em_comentario_nao_conta', perigos('-- ' + PALAVRA_SENSIVEL + '\nSELECT 1;').credencial === 0);
  c('transacao_unica_mede_posicao_e_unicidade', transacaoUnica('BEGIN;\nSELECT 1;\nCOMMIT;\n-- prosa final\n') === true && transacaoUnica('BEGIN;\nCOMMIT;\nSELECT 1;\nCOMMIT;') === false && transacaoUnica('SELECT 1;\nBEGIN;\nCOMMIT;') === false);
  // os dois ficheiros em disco batem com a tabela TRABALHO, com os zeros e com um alcance de nomes fechado
  const medidos = {};
  for (const lado of ['candidata', 'reversao']) {
    const caminho = lado === 'candidata' ? P.cand : P.rev;
    const t = readFileSync(caminhoReal(caminho), 'utf8');
    const pj = perigos(t);
    const nomes = nomesDePublic(t);
    medidos[lado] = { caminho, bytes: Buffer.byteLength(t, 'utf8'), md5: md5(t), classes: Object.fromEntries(CLASSES.map((k) => [k, pj[k]])), zeros_fora: Object.fromEntries(ZEROS.filter((k) => pj[k] !== 0).map((k) => [k, pj[k]])), nomes, transacao_unica: transacaoUnica(t) };
    c('trabalho_declara_o_disco_' + lado, CLASSES.every((k) => pj[k] === TRABALHO[lado][k]), Object.fromEntries(CLASSES.map((k) => [k, pj[k] + '/' + TRABALHO[lado][k]])));
    c('zeros_sem_trabalho_' + lado, ZEROS.every((k) => pj[k] === 0), medidos[lado].zeros_fora);
    c('pagina_tem_transacao_unica_' + lado, transacaoUnica(t) === true && pj.set_local >= 1);
    c('extrator_de_nomes_apanha_mesa_e_funcao', JSON.stringify(nomesDePublic('CREATE TABLE public.aa (a int);\nSELECT public.ff();\nDROP TABLE public.bb;')) === JSON.stringify(['aa', 'bb', 'ff']));
    c('pagina_em_disco_so_tem_nomes_de_identificador_' + lado, nomes.every(nomeSeguro) && nomes.length === 4, nomes);
  }
  // fixtures do leitor de veredicto, na forma que o p278 emite e nas quatro falhas que tem de apanhar
  const g = leVeredicto('candidata', 'P278_PREFLIGHT_CANDIDATA 15/0 · leituras=12 escritas=0 · fixtures=18/0\nP278_REGISTO_ESCRITO C:/repo/evidence/p278-pen56-preflight-candidata-sm158c.json 27746 B\n');
  c('leitor_verde_le_portoes_e_registo', g.verde === true && g.portoes === 15 && g.nao_verdes === 0 && g.registo === 'C:/repo/evidence/p278-pen56-preflight-candidata-sm158c.json', g);
  const r = leVeredicto('reversao', 'VERMELHOS=["o_estado_do_banco_e_o_do_modo_pedido"]\nP278_PREFLIGHT_REVERSAO 15/1 · leituras=12 escritas=0 · fixtures=18/0\nP278_REGISTO_ESCRITO C:/repo/evidence/p278-pen56-preflight-reversao-sm158d.json 27786 B\n');
  c('leitor_vermelho_le_a_lista_e_o_registo', r.verde === false && r.leu === true && r.nao_verdes === 1 && r.vermelhos.length === 1 && r.vermelhos[0].startsWith('o_estado') && r.registo.endsWith('reversao-sm158d.json'), r);
  const mt = leVeredicto('reversao', 'P278_PREFLIGHT_CANDIDATA 15/0\nP278_REGISTO_ESCRITO C:/repo/evidence/x.json 10 B\n');
  c('leitor_modo_trocado_nao_passa', mt.verde === false && mt.modo_bate === false);
  const sr = leVeredicto('candidata', 'P278_PREFLIGHT_CANDIDATA 15/0 · leituras=12 escritas=0\n');
  c('leitor_sem_linha_de_registo_nao_passa', sr.verde === false && sr.leu === false && sr.registo === null);
  const pm = leVeredicto('candidata', 'P278_PREFLIGHT_CANDIDATA 4/0\nP278_REGISTO_ESCRITO C:/repo/evidence/x.json 10 B\n');
  c('portoes_abaixo_do_minimo_nao_passam', pm.verde === false && pm.portoes === 4);
  const vf = leVeredicto('candidata', 'P278_PREFLIGHT_CANDIDATA 15/0\nVERMELHOS=["um_portao_sem_marca"]\nP278_REGISTO_ESCRITO C:/repo/evidence/x.json 10 B\n');
  c('lista_de_vermelhos_ima_verde_falso', vf.verde === false && vf.vermelhos.length === 1);
  // o pino do origem: o registo versionado tem de certificar os bytes que estao em disco
  const ref = JSON.parse(readFileSync(caminhoReal(P.referencia), 'utf8'));
  const fichasRef = fichasDoRegisto(ref);
  c('registo_de_referencia_certifica_os_bytes_em_disco', conferePegada(fichasRef.candidata, readFileSync(caminhoReal(P.cand), 'utf8')) && conferePegada(fichasRef.reversao, readFileSync(caminhoReal(P.rev), 'utf8')), fichasRef);
  c('registo_de_referencia_e_verde_em_candidata_com_escritas_zero', ref.veredito === 'P278_PREFLIGHT_CANDIDATA 15/0' && ref.portoes.length === 15 && ref.vermelhos.length === 0 && ref.chamadas_de_escrita === 0, { veredito: ref.veredito, escritas: ref.chamadas_de_escrita });
  // os quatro nomes em disco tem de ser os que a ficha do origem nomeia, mais a mesa das concessoes - que so o
  // catalogo pode identificar, por isso fica para o portao de alcance em tempo de execucao
  const fichaRef = ((ref.nomes_da_ficha || {}).candidata) || {};
  const esperaRef = [...(fichaRef.mesa_nova || []), ...(fichaRef.funcoes || [])];
  c('os_nomes_da_ficha_de_referencia_estao_dentro_dos_quatro_de_disco', esperaRef.length === 3 && esperaRef.every((n) => medidos.candidata.nomes.includes(n) && medidos.reversao.nomes.includes(n)), { ficha: esperaRef, disco: medidos.candidata.nomes });
  c('o_quarto_nome_em_disco_e_a_mesa_das_concessoes_e_fica_fora_da_ficha', medidos.candidata.nomes.filter((n) => !esperaRef.includes(n)).length === 1 && medidos.reversao.nomes.filter((n) => !esperaRef.includes(n)).length === 1, { so_em_disco: medidos.candidata.nomes.filter((n) => !esperaRef.includes(n)) });
  c('o_minimo_de_portoes_fica_abaixo_do_medido_no_origem', MINIMO_PORTOES <= ref.portoes.length, { minimo: MINIMO_PORTOES, medido: ref.portoes.length });
  // Face do instrumento que rebateu alto na corrida abortada de 02/12 (registo p279-pen56-aplica-aplicacao-
  // 20261202T170822Z.json, erro_de_runtime 42703): a vista pg_policies expoe um nome de coluna e o catalogo
  // pg_policy expoe outro. A varredura e por linha de leitura: as duas tentativas anteriores varriam spans de
  // backtick e depois linhas quaisquer, e contaram como leitura uma linha de filtro e uma de comentario.
  // Toda linha que declara esta regua leva o MARCADOR e fica fora do varrido; o fixture e a linha do 42703.
  const MARCADOR_DA_REGUA = 'REGUA_DA_VISTA';
  const linhaDeLeitura = (ls) => /await l\(/.test(ls) && /from pg_policies/.test(ls) && !ls.includes(MARCADOR_DA_REGUA);
  const agulhaNaLeitura = (ls) => linhaDeLeitura(ls) && /\bpolname\b/.test(ls);
  const linhasDoFonte = EU.toString('utf8').split('\n');
  const leiturasDaVista = linhasDoFonte.filter(linhaDeLeitura);
  const agulhasFora = linhasDoFonte.filter(agulhaNaLeitura);
  c('REGUA_DA_VISTA_as_tres_leituras_estao_no_sitio', leiturasDaVista.length === 3 && leiturasDaVista.every((ls) => /policyname/.test(ls)), { lidas: leiturasDaVista.length });
  c('REGUA_DA_VISTA_nenhuma_leitura_carrega_agulha', agulhasFora.length === 0, { agulhas: agulhasFora.length });
  c('REGUA_DA_VISTA_dispara_na_linha_que_abortou_a_corrida', agulhaNaLeitura('const pol = await l(`select polname from pg_policies where tablename=$1 order by polname`);') === true);
  c('REGUA_DA_VISTA_nao_dispara_na_forma_certaNemForaDeLeitura', agulhaNaLeitura('const pol = await l(`select policyname from pg_policies where tablename=$1`);') === false && linhaDeLeitura('select polname from pg_policy where polrelid = 1') === false && linhaDeLeitura('// a vista pg_policies expoe policyname') === false);
  // Segunda face da mesma corrida abortada (registo p279-pen56-aplica-aplicacao-20261202T171458Z.json, erro_de_runtime
  // 42P01): contar linhas da mesa nova antes de a candidata a criar, e indexar [0] numa leitura de catalogo que
  // ainda nao tem o que devolver. A regua e em dois eixos, cada um com o seu fixture lido da linha que abortou.
  const MARCADOR_DA_MESA = 'REGUA_DA_MESA_NOVA';
  const linhaDeContagem = (ls) => /await l\(/.test(ls) && /from public\.\$\{/.test(ls) && !ls.includes(MARCADOR_DA_MESA);
  const guardaPelaExiste = (ls) => /^\s*const \w+ = (existeMesaNova|mesaConcessoes) \? await l\(/.test(ls);
  const disparaNaContagem = (ls) => linhaDeContagem(ls) && !guardaPelaExiste(ls);
  const contagensDeMesa = linhasDoFonte.filter(linhaDeContagem);
  const disparosDeContagem = linhasDoFonte.filter(disparaNaContagem);
  c('REGUA_DA_MESA_NOVA_as_duas_contagens_estao_guardadas_pela_existencia', contagensDeMesa.length === 2 && disparosDeContagem.length === 0, { contagens: contagensDeMesa.length, sem_guarda: disparosDeContagem.length });
  c('REGUA_DA_MESA_NOVA_dispara_na_linha_que_abortou_a_corrida', disparaNaContagem('const linhas = mesaNova ? await l(`select count(*)::int as n from public.${mesaNova}`) : [{ n: 0 }];') === true);
  c('REGUA_DA_MESA_NOVA_nao_dispara_na_forma_certaNemForaDeLeitura', disparaNaContagem('const linhas = existeMesaNova ? await l(`select count(*)::int as n from public.${mesaNova}`) : null;') === false && disparaNaContagem('// contar de public.x fora de await l() nao e leitura') === false);
  // Eixo 2: o varrido e o objecto devolvido por estado(), delimitado por ancora lida do proprio fonte. Se a ancora
  // mudar de nome, a regua diz que nao a le em vez de contar zero e dar verde vazio.
  const ancoraEstado = linhasDoFonte.findIndex((ls) => /^\s*const estado = async \(\) => \{$/.test(ls));
  const ancoraRetorno = ancoraEstado === -1 ? -1 : linhasDoFonte.findIndex((ls, i) => i > ancoraEstado && /^\s+return \{$/.test(ls));
  const fimRetorno = ancoraRetorno === -1 ? -1 : linhasDoFonte.findIndex((ls, i) => i > ancoraRetorno && /^\s+\};$/.test(ls));
  const corpoDoRetorno = fimRetorno === -1 ? [] : linhasDoFonte.slice(ancoraRetorno + 1, fimRetorno);
  const agregadosSolteiros = new Set(linhasDoFonte.filter((ls) => !ls.includes(MARCADOR_DA_MESA) && /^\s*const \w+ = await l\(.select count\(\*\)::int as n/.test(ls)).map((ls) => (ls.match(/^\s*const (\w+) =/) || [])[1]));
  const variavelIndexada = (ls) => (ls.match(/\b([A-Za-z_]\w*)\[0\]\./) || [])[1] || null;
  const indiceProtegido = (ls) => { const v = variavelIndexada(ls); if (!v) return true; return new RegExp('\\b' + v + '\\s*\\?').test(ls) || agregadosSolteiros.has(v); };
  const indicesDoRetorno = corpoDoRetorno.filter((ls) => variavelIndexada(ls) !== null && !ls.includes(MARCADOR_DA_MESA));
  const indicesSemGuarda = indicesDoRetorno.filter((ls) => !indiceProtegido(ls));
  c('REGUA_DA_MESA_NOVA_a_ancora_do_estado_le_se_e_o_retorno_tem_linhas', ancoraEstado !== -1 && ancoraRetorno !== -1 && fimRetorno !== -1 && corpoDoRetorno.length >= 5, { ancora_estado: ancoraEstado, ancora_retorno: ancoraRetorno, linhas_no_retorno: corpoDoRetorno.length });
  c('REGUA_DA_MESA_NOVA_todo_indice_do_retorno_tem_guarda_ou_e_agregado', indicesSemGuarda.length === 0 && indicesDoRetorno.length >= 6, { indexadas: indicesDoRetorno.length, sem_guarda: indicesSemGuarda.length, agregados: agregadosSolteiros.size });
  c('REGUA_DA_MESA_NOVA_dispara_no_indice_que_deu_TypeError', indiceProtegido('      linhas_da_mesa_nova: linhas[0].n,') === false);
  c('REGUA_DA_MESA_NOVA_nao_dispara_no_agregado_nem_no_indice_guardado', indiceProtegido('      mesa_nova_existe: mes[0].n,') === true && indiceProtegido('      linhas_da_mesa_nova: linhas ? linhas[0].n : null,') === true && variavelIndexada('    // contar linhas nao e indexar') === null);
  const boas = casos.filter((x) => x.verde).length;
  const out = {
    programa: 'scripts/p279-pen56-historico-aplica.mjs', selfteste: true, em: new Date().toISOString(), emissor_bytes: EU.length, emissor_md5: md5(EU),
    escrito_no_banco: false, chamadas_de_escrita: 0, leituras: 0, casos, medidos,
    origem_das_classes_fora_da_gramatura_do_p275: { registo: P.referencia, campo: 'precisa_de_aplicador_proprio', lidas: (ref.precisa_de_aplicador_proprio || []).length, nomes: ref.precisa_de_aplicador_proprio },
    veredito: boas === casos.length ? `P279_SELFTESTE ${casos.length}/0` : `P279_SELFTESTE_VERMELHO ${casos.length - boas}`,
  };
  console.log(JSON.stringify(out, null, 1));
  return boas === casos.length;
};
if (tem('selfteste')) { process.exit(selfteste() ? 0 : 1); }

// ---- recusa (aborta antes de qualquer chamada ao banco) ----------------------------------------------------
const MODO = tem('reverter') ? 'reversao' : 'aplicacao';
const LADO = MODO === 'reversao' ? 'reversao' : 'candidata';
const LADO_CONTRA = MODO === 'reversao' ? 'candidata' : 'reversao';
let OUT = null;
const recusa = (motivos, extra) => {
  const corpo = { programa: 'scripts/p279-pen56-historico-aplica.mjs', emissor_bytes: EU.length, emissor_md5: md5(EU), peca: P.peca, modo: MODO, em: new Date().toISOString(), escrito_no_banco: false, aplicado: false, chamadas_de_escrita: 0, motivos_de_recusa: motivos, ...(extra || {}) };
  if (tem('regista-recusa')) {
    const p = join(REPO, `evidence/p279-pen56-recusa-${MODO}-${Date.now()}.json`);
    writeFileSync(p, JSON.stringify(corpo, null, 2) + '\n');
    corpo.registo = p;
  }
  console.log('RECUSADO · ' + MODO + ' · ' + JSON.stringify(motivos));
  if (corpo.registo) console.log('registo ' + corpo.registo);
  process.exit(2);
};

const okArg = flag('ok');
const FRASE = MODO === 'reversao' ? P.fraseRev : P.frase;
const FRASE_OUTRO_MODO = MODO === 'reversao' ? P.frase : P.fraseRev;
if (okArg === null) recusa([`falta --ok com a frase literal deste modo (${FRASE}); sem frase, nada e escrito`]);
if (okArg !== FRASE) recusa([
  `--ok nao e a frase certificada deste modo; esperado exatamente "${FRASE}"`,
  ...(okArg === FRASE_OUTRO_MODO ? [`a frase "${okArg}" pertence ao outro modo desta peca: aplicar e reverter sao OKs distintos`] : []),
]);
if (tem('peca') && flag('peca') !== P.peca) recusa(['este aplicador so serve a PEN-56; --peca pedido: ' + flag('peca')]);

const faltam = [P.pref, P.cand, P.rev, P.referencia].filter((f) => !existsSync(caminhoReal(f)));
if (faltam.length) recusa(['ficheiro da peca nao existe em disco: ' + faltam.join(', ')]);
const txtCand = readFileSync(caminhoReal(P.cand), 'utf8');
const txtRev = readFileSync(caminhoReal(P.rev), 'utf8');
const txtAlvo = LADO === 'reversao' ? txtRev : txtCand;
const pjCand = perigos(txtCand), pjRev = perigos(txtRev);
const pjAlvo = LADO === 'reversao' ? pjRev : pjCand;

const ofensas = [];
for (const [lado, pj] of [['candidata', pjCand], ['reversao', pjRev]]) for (const z of ZEROS) if (pj[z] !== 0) ofensas.push(lado + '.' + z + '=' + pj[z]);
if (ofensas.length) recusa(['varredura de perigos: classe sem trabalho legitimo nesta peca: ' + ofensas.join(', ')]);
const desvios = CLASSES.filter((k) => pjAlvo[k] !== TRABALHO[LADO][k]).map((k) => `${k}=${pjAlvo[k]} (esperado ${TRABALHO[LADO][k]})`);
const desviosContra = CLASSES.filter((k) => (LADO_CONTRA === 'reversao' ? pjRev : pjCand)[k] !== TRABALHO[LADO_CONTRA][k]).map((k) => `${k}=${(LADO_CONTRA === 'reversao' ? pjRev : pjCand)[k]} (esperado ${TRABALHO[LADO_CONTRA][k]})`);
if (desvios.length || desviosContra.length) recusa(['o SQL em disco nao e o censo declarado para esta pagina', ...(desvios.length ? ['alvo: ' + desvios.join(', ')] : []), ...(desviosContra.length ? ['contra: ' + desviosContra.join(', ')] : [])]);
if (!transacaoUnica(txtAlvo)) recusa(['o SQL deste modo nao e uma transacao unica: primeiro statement BEGIN;, ultimo COMMIT;']);
if (!transacaoUnica(LADO_CONTRA === 'reversao' ? txtRev : txtCand)) recusa(['o SQL da pagina de volta nao e uma transacao unica']);

const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
OUT = join(REPO, `evidence/p279-pen56-aplica-${MODO}-${stamp}.json`);
const SUF = (MODO === 'reversao' ? 'r' : 'a') + stamp.toLowerCase();
if (existsSync(OUT)) recusa(['o artefacto desta execucao ja existe: ' + OUT + ' - de um relogio novo']);
if (!/^[a-z0-9]+$/.test(SUF)) recusa(['o sufixo derivado do relogio nao respeita [a-z0-9]+: ' + SUF]);

// ---- pre-voo fresco (le o registo que o p278 escreve) ------------------------------------------------------
const correPreflight = (modo, suf) => {
  const args = [caminhoReal(P.pref), ...(modo === 'reversao' ? ['--reversao'] : ['--candidata'])];
  const r = spawnSync(process.execPath, args, { cwd: REPO, encoding: 'utf8', timeout: 300000, env: { ...process.env, [P.env]: suf } });
  const saida = String(r.stdout || '') + String(r.stderr || '');
  const leitura = leVeredicto(modo, saida);
  if (r.error && /ETIMEDOUT|timed out/i.test(String(r.error.code || r.error.message))) return { ...leitura, tempo_esgotado: true };
  let j = null;
  if (leitura.registo && existsSync(caminhoReal(leitura.registo))) j = JSON.parse(readFileSync(caminhoReal(leitura.registo), 'utf8'));
  return { ...leitura, codigo: r.status, json: j, registo_existe: !!(leitura.registo && existsSync(caminhoReal(leitura.registo))) };
};

const t0 = Date.now();
const reg = {
  programa: 'scripts/p279-pen56-historico-aplica.mjs', emissor_bytes: EU.length, emissor_md5: md5(EU),
  peca: P.peca, modo: MODO, em: new Date().toISOString(), sufixo_do_registo: SUF,
  ok_literal_usado: okArg, frase_certificada: FRASE, frase_do_outro_modo_nao_autoriza: FRASE_OUTRO_MODO,
  ok_origem: 'frase literal do dono em 02/12: «aplica a PEN-56», uma das cinco portas abertas nesse dia; a frase da reversao nao foi usada',
  ficheiros: {
    candidata: { caminho: P.cand, bytes: Buffer.byteLength(txtCand, 'utf8'), md5: md5(txtCand) },
    reversao: { caminho: P.rev, bytes: Buffer.byteLength(txtRev, 'utf8'), md5: md5(txtRev) },
    preflight: { caminho: P.pref, bytes: Buffer.byteLength(readFileSync(caminhoReal(P.pref), 'utf8'), 'utf8') },
    referencia: { caminho: P.referencia },
  },
  varredura: { [LADO]: Object.fromEntries(CLASSES.map((k) => [k, pjAlvo[k]])), trabalho_declarado: TRABALHO[LADO], zeros: ZEROS },
  leituras_de_estado: 0, chamadas_de_escrita: 0,
};

let erroDeEscrita = null, erroDeRuntime = null, escreveuBanco = false;
try {
  const pre = correPreflight(LADO, SUF + 'p');
  reg.preflight_antes = { modo: LADO, veredito: pre.linha, portoes: pre.portoes, nao_verdes: pre.nao_verdes, vermelhos: pre.vermelhos, verde: pre.verde, registo: pre.registo, tempo_esgotado: !!pre.tempo_esgotado };
  if (!pre.verde) recusa(['o pre-voo fresco em modo ' + LADO + ' nao deu verde: ' + (pre.linha || 'sem linha de veredito')], { preflight_antes: reg.preflight_antes });
  if (!pre.registo_existe) recusa(['o pre-voo fresco em modo ' + LADO + ' nao devolveu registo legivel'], { preflight_antes: reg.preflight_antes });
  const fj = fichasDoRegisto(pre.json);
  reg.preflight_antes.fichas = fj;
  if (!conferePegada(fj.candidata, txtCand) || !conferePegada(fj.reversao, txtRev)) {
    recusa(['o md5/bytes dos SQL em disco nao bate com o certificado pelo pre-voo fresco'], { preflight_antes: reg.preflight_antes });
  }
  if (pre.json.chamadas_de_escrita !== 0) recusa(['o pre-voo fresco declarou escritas: ' + pre.json.chamadas_de_escrita], { preflight_antes: reg.preflight_antes });
  // o censo que a pagina do pre-voo le e a mesma grandeza que a varredura daqui conta - duas instancias, nao uma lembranca
  const censoRef = (pre.json.censo_varrido || {})[LADO] || {};
  const desvioDoOrigem = CLASSES.concat(ZEROS).filter((k) => Number(censoRef[k]) !== Number(pjAlvo[k])).map((k) => `${k}: preflight=${censoRef[k]} aplicador=${pjAlvo[k]}`);
  reg.censo_conferido_com_o_preflight = { classes: CLASSES.length, zeros: ZEROS.length, desvios: desvioDoOrigem };
  if (desvioDoOrigem.length) recusa(['as duas varreduras divergem: ' + desvioDoOrigem.join(', ')], { preflight_antes: reg.preflight_antes });
  // os nomes com que a conferencia e medida vem do registo fresco, nunca deste ficheiro
  const nomes = ((pre.json.nomes_da_ficha || {})[LADO]) || {};
  const mesaNova = (nomes.mesa_nova || [])[0];
  const gatilho = (nomes.gatilho || [])[0];
  const funcoes = nomes.funcoes || [];
  reg.nomens = { mesaNova, gatilho, funcoes, politicas_novas: nomes.politicas_novas || [], politicas_da_mesa: nomes.politicas_da_mesa || [] };
  if (!nomeSeguro(mesaNova) || !funcoes.every(nomeSeguro) || !(nomes.politicas_novas || []).every(nomeSeguro)) recusa(['nomes da ficha fora da gramatica de identificador'], { nomes: reg.nomens });

  const lista = (a) => a.map((n) => `'${n}'`).join(', ');
  const nomesAlvo = nomesDePublic(txtAlvo);
  const l = async (txt) => { reg.leituras_de_estado++; return await sql(txt); };
  const estado = async () => {
    const tab = await l(`select c.relname as nome from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind='r' and c.relname in (${lista(nomesAlvo)}) order by c.relname`);
    // tablename lido do catalogo e ainda assim um valor que entra na string SQL seguinte: so passa um nome da
    // gramatica de identificador, senao a mesa das concessoes fica null e o portao depois da leitura recusa.
    const dono = await l(`select tablename as mesa from pg_policies where policyname in (${lista(nomes.politicas_da_mesa || [])}) group by tablename`);
    const mesaConcessoes = dono.filter((x) => nomeSeguro(x.mesa)).length === 1 ? dono.filter((x) => nomeSeguro(x.mesa))[0].mesa : null;
    const col = await l(`select count(*)::int as n from information_schema.columns where table_schema='public' and table_name='${mesaNova}'`);
    const mes = await l(`select count(*)::int as n from information_schema.tables where table_schema='public' and table_name='${mesaNova}'`);
    const trg = await l(`select tgname from pg_trigger t join pg_class c on c.oid=t.tgrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and t.tgname='${gatilho}' and not t.tgisinternal`);
    const pol = await l(`select policyname from pg_policies where tablename='${mesaNova}' order by policyname`);
    const fn = await l(`select p.proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in (${lista(funcoes)}) order by p.proname`);
    // REGUA_DA_MESA_NOVA: contar linhas duma mesa que ainda nao existe rebate em 42P01 (abortou a corrida de
    // 02/12), e o [0] do acl na mesma situacao daria TypeError. A guarda e a existencia medida nesta mesma volta
    // (a contagem de information_schema.tables), nao o nome ter forma de identificador: o [{ n: 0 }] de antes
    // era o zero falso que a linha seguinte descreve, so que noutro campo.
    const existeMesaNova = mes[0].n === 1;
    const linhas = existeMesaNova ? await l(`select count(*)::int as n from public.${mesaNova}`) : null;
    const graus = existeMesaNova ? await l(`select coalesce(relacl::text,'(sem acl)') as acl from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relname='${mesaNova}'`) : null;
    // Sem a mesa das concessoes identificada pelo catalogo, estas tres leituras nao tem o que medir: em vez de
    // interpolar 'null' e obter zero falso, ficam null e o portao a seguir ao estado_antes recusa a corrida. Aqui
    // a guarda pelo nome chega, porque um nome vindo de pg_policies traz a existencia junto: politica sem mesa
    // nao sobrevive no catalogo.
    const politicasDaConcessao = mesaConcessoes ? await l(`select policyname from pg_policies where tablename='${mesaConcessoes}' order by policyname`) : null;
    const linhasConcessao = mesaConcessoes ? await l(`select count(*)::int as n from public.${mesaConcessoes}`) : null;
    const grausConcessao = mesaConcessoes ? await l(`select coalesce(relacl::text,'(sem acl)') as acl from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relname='${mesaConcessoes}'`) : null;
    return {
      mesa_das_concessoes_lida_do_catalogo: mesaConcessoes,
      mesas_da_pagina_no_catalogo: tab.map((x) => x.nome).sort(),
      mesa_nova_existe: mes[0].n,
      colunas_da_mesa_nova: col[0].n,
      gatilho_da_mesa_nova_na_mesa_das_concessoes: trg.length,
      gatilhos_por_nome: trg.map((x) => x.tgname),
      politicas_da_mesa_nova: pol.map((x) => x.policyname),
      funcoes_da_ficha_vivas: fn.map((x) => x.proname),
      linhas_da_mesa_nova: linhas ? linhas[0].n : null,
      acl_da_mesa_nova: graus ? graus[0].acl : null,
      politicas_da_mesa_das_concessoes: politicasDaConcessao ? politicasDaConcessao.map((x) => x.policyname) : null,
      linhas_da_mesa_das_concessoes: linhasConcessao ? linhasConcessao[0].n : null,
      acl_da_mesa_das_concessoes: grausConcessao ? grausConcessao[0].acl : null,
    };
  };
  reg.estado_antes = await estado();
  // Sem a mesa das concessoes identificada pelo catalogo com nome de identificador, as tres leituras de concessao
  // ficam null e a conferencia nao teria com que bater: a corrida rebate aqui, antes de qualquer escrita.
  if (!nomeSeguro(reg.estado_antes.mesa_das_concessoes_lida_do_catalogo)) recusa(['o catalogo nao identificou a mesa das concessoes pelo dono das politicas da ficha'], { estado_antes: reg.estado_antes });

  // Portao de alcance: cada nome que a pagina escreve tem de estar declarado - a mesa nova e as funcoes vem da
  // ficha do pre-voo fresco, a mesa das concessoes vem do catalogo pelo dono das politicas da ficha. Um nome a
  // mais rebate aqui, antes de qualquer escrita; um nome dos da ficha que a pagina nao escreve tambem rebate.
  const concessaoLida = reg.estado_antes.mesa_das_concessoes_lida_do_catalogo;
  const declarados = [mesaNova, ...funcoes, ...(concessaoLida ? [concessaoLida] : [])];
  const fns = await l(`select p.proname as nome from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in (${lista(nomesAlvo)})`);
  reg.alcance = {
    nomes_na_pagina: nomesAlvo,
    declarados_pela_ficha_e_pelo_catalogo: declarados.slice().sort(),
    funcoes_ja_vivas_na_pagina: fns.map((x) => x.nome).sort(),
    nomes_da_pagina_fora_do_que_a_ficha_declara: nomesAlvo.filter((n) => !declarados.includes(n)),
    nomes_da_ficha_que_a_pagina_nao_escreve: declarados.filter((n) => n !== concessaoLida && !nomesAlvo.includes(n)),
  };
  if (reg.alcance.nomes_da_pagina_fora_do_que_a_ficha_declara.length) recusa(['a pagina nomeia um objeto fora da ficha: ' + reg.alcance.nomes_da_pagina_fora_do_que_a_ficha_declara.join(', ')], { alcance: reg.alcance });
  if (reg.alcance.nomes_da_ficha_que_a_pagina_nao_escreve.length) recusa(['a pagina nao escreve um objeto que a ficha declara: ' + reg.alcance.nomes_da_ficha_que_a_pagina_nao_escreve.join(', ')], { alcance: reg.alcance });

  try {
    await sql(txtAlvo);
    reg.chamadas_de_escrita = 1;
    escreveuBanco = true;
  } catch (e) {
    erroDeEscrita = String(e.message || e).slice(0, 600);
  }
  reg.estado_depois = await estado();

  const pos = correPreflight(LADO_CONTRA, SUF + 'q');
  reg.preflight_depois = { modo: LADO_CONTRA, veredito: pos.linha, portoes: pos.portoes, nao_verdes: pos.nao_verdes, vermelhos: pos.vermelhos, verde: pos.verde, registo: pos.registo };
  if (pos.registo_existe) { const fp = fichasDoRegisto(pos.json); reg.preflight_depois.fichas = fp; reg.fichas_batem_depois = conferePegada(fp.candidata, txtCand) && conferePegada(fp.reversao, txtRev); }
  else reg.fichas_batem_depois = false;

  // A conferencia do estado esperado: na aplicacao, os numeros vem do registo fresco do pre-voo
  // (medida_da_ficha.candidata); na reversao, o esperado e o vazio - a pagina de volta desfaz o que a
  // candidata poe, e o portao do modo em --reversao e o que julga o estado de depois. Na linha das linhas, o
  // vazio honesto e null (mesa devolvida nao tem o que contar), equipara-lo a zero daria verde a uma leitura
  // que nao houve: fica null de um lado e null do outro, e uma mesa que sobrou com zero linhas rebate.
  const esperado = MODO === 'reversao'
    ? { mesa_nova_existe: 0, colunas: 0, gatilhos: 0, politicas_novas: 0, funcoes: 0, linhas: null, derivado_de: 'a reversao devolve por classe o que a candidata poe (portao a_reversao_devolve_por_classe_o_que_a_candidata_poe)' }
    : (() => { const m = ((pre.json.medida_da_ficha || {}).candidata) || {}; return { mesa_nova_existe: 1, colunas: m.colunas_novas, gatilhos: m.gatilhos_da_mesa_apos, politicas_novas: m.politicas_novas, funcoes: m.funcoes_novas, linhas: m.linhas_da_mesa, derivado_de: 'medida_da_ficha.candidata do registo fresco ' + (pre.registo || '') }; })();
  reg.esperado_depois = esperado;
  const novasLidas = reg.estado_depois.politicas_da_mesa_nova.filter((n) => (nomes.politicas_novas || []).includes(n));
  reg.conferencia = {
    mesa_nova_existe: esperado.mesa_nova_existe === reg.estado_depois.mesa_nova_existe,
    colunas: esperado.colunas === reg.estado_depois.colunas_da_mesa_nova,
    gatilhos: esperado.gatilhos === reg.estado_depois.gatilho_da_mesa_nova_na_mesa_das_concessoes,
    politicas_novas: esperado.politicas_novas === novasLidas.length,
    funcoes: esperado.funcoes === reg.estado_depois.funcoes_da_ficha_vivas.length,
    linhas: esperado.linhas === reg.estado_depois.linhas_da_mesa_nova,
    nomes_das_politicas_novas_sao_os_da_ficha: JSON.stringify(novasLidas) === JSON.stringify([...(nomes.politicas_novas || [])].sort()),
    mesas_da_pagina_no_catalogo_sao_as_esperadas: reg.estado_depois.mesas_da_pagina_no_catalogo.length === (MODO === 'reversao' ? 1 : 2) && reg.estado_depois.mesas_da_pagina_no_catalogo.includes(reg.estado_antes.mesa_das_concessoes_lida_do_catalogo),
    politicas_da_mesa_das_concessoes_inalteradas: JSON.stringify(reg.estado_antes.politicas_da_mesa_das_concessoes) === JSON.stringify(reg.estado_depois.politicas_da_mesa_das_concessoes),
    linhas_da_mesa_das_concessoes_inalteradas: reg.estado_antes.linhas_da_mesa_das_concessoes === reg.estado_depois.linhas_da_mesa_das_concessoes,
  };
  reg.conferencia_de_verdes = Object.values(reg.conferencia).filter((v) => v === true).length;
} catch (e) {
  if (!erroDeEscrita && !erroDeRuntime) erroDeRuntime = String(e.message || e).slice(0, 400);
}

const conferenciaVerde = !erroDeEscrita && !erroDeRuntime && escreveuBanco && reg.conferencia_de_verdes === Object.keys(reg.conferencia || {}).length && !!(reg.preflight_depois && reg.preflight_depois.verde) && reg.fichas_batem_depois === true;
reg.escreveu_banco = escreveuBanco;
reg.erro_de_escrita = erroDeEscrita;
reg.erro_de_runtime = erroDeRuntime;
reg.tempo_ms = Date.now() - t0;
reg.veredito = erroDeRuntime ? 'P279_DDL_ABORTADA PEN-56'
  : !escreveuBanco ? 'P279_DDL_ESCRITA_ABORTADA PEN-56'
    : conferenciaVerde ? 'P279_DDL_APLICADA_E_CONFERIDA PEN-56'
      : `P279_DDL_${MODO === 'reversao' ? 'REVERTIDA' : 'APLICADA'}_COM_CONFERENCIA_VERMELHA PEN-56`;
reg.o_que_prova = 'Com a frase literal do modo: os dois SQL estao integros (bytes/md5 contra as fichas do pre-voo fresco, nas duas voltas), o censo de statements por classe bate com o declarado e com a varredura do pre-voo (duas instancias independentes), as duas paginas sao transaccao unica, os nomes tocados sao os da ficha, a primeira pagina passou no pre-voo do seu modo antes da escrita, a conferencia do estado depois da escrita bate com a medida declarada pelo pre-voo, e as concessoes vivas da mesa das concessoes ficaram identicas em linhas e em politicas.';
reg.o_que_NAO_prova = 'Nao prova o gatilho em funcionamento: a mesa nova tem zero linhas e nenhum INSERT/UPDATE/DELETE de teste foi feito, porque escrever dados nao esta na frase do dono - a cadeia de hash fica por exercitar. Nao prova o efeito em sessoes reais de nenhum papel (nenhum browser correu aqui). Nao prova o painel da PEN-53 nem a candidata v149: nada no feixe chama estas paginas ainda. Nao executa nem autoriza a reversao, a publicacao, o mint, a rotacao ou o push - cada um tem frase propria.';
reg.zeros = { ddl_de_terceiros: 0, publicacao: 0, mint: 0, rotacao: 0, push: 0, delete_de_dados: 0, bytes_do_ar_alterados: 0, escrita_na_mesa_das_concessoes: 0 };

writeFileSync(OUT, JSON.stringify(reg, null, 2) + '\n');
console.log(`PEN-56 · modo ${MODO} · escrito ${escreveuBanco} · candidata ${reg.ficheiros.candidata.md5} · preflight antes ${reg.preflight_antes ? reg.preflight_antes.veredito : 'AUSENTE'}`);
console.log('ESTADO_DEPOIS ' + JSON.stringify(reg.estado_depois));
console.log('CONFERENCIA ' + JSON.stringify(reg.conferencia) + ' verdes=' + (reg.conferencia_de_verdes || 0) + '/' + Object.keys(reg.conferencia || {}).length);
console.log('PREFLIGHT_DEPOIS ' + JSON.stringify(reg.preflight_depois || null));
console.log(reg.veredito + ' · leituras=' + reg.leituras_de_estado + ' escritas=' + reg.chamadas_de_escrita + ' · registo ' + OUT);
process.exit(conferenciaVerde ? 0 : 1);
