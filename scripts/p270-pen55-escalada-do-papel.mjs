// P270-PEN-55 - a superficie de escalada do proprio papel, medida no catalogo vivo (SO LEITURA).
// porque: o p269 mediu que `authenticated` tem grau de UPDATE sobre a coluna `role` da mesa das contas e que nenhuma
// das duas politicas de UPDATE cita essa coluna. Isso e uma alegacao grave num relatorio de seguranca, por isso nao
// basta o grau: ha de se ler tudo o que a poderia travar - gatilhos, restricoes, a forma de cada rotina sancionada e
// o conjuntos de colunas escreviveis - e classifier cada achado por texto lido, nunca por memoria.
// as rotinas podem citar enderecos de pessoas: nada de corpo e copiado para o registo, so bytes, pegada, contagens
// e predicas. a peca nao tenta escalar: uma tentativa seria uma escrita, e escrita de banco exige OK literal do dono.
// 0 DDL, 0 escrita no banco, 0 publicacao, 0 mint, 0 rotacao, 0 push.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { DIR, sql } from 'file:///C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta/scripts/c2-lib.mjs';

const REPO = DIR;
const SUF = process.env.P270_SUF;
if (!SUF) throw new Error('ABORTA: P270_SUF e obrigatorio, o registo nao se escreve por cima');
const ASPA = String.fromCharCode(39);
const ESQUEMA = 'public';
const PERFIS_Q = ESQUEMA + '.profiles';
const COLUNAS_VIGIADAS = ['id', 'role', 'email', 'created_at'];
const NOME_DA_PECA = REPO + '/scripts/p270-pen55-escalada-do-papel.mjs';
const OUT = REPO + '/evidence/p270-pen55-escalada-do-papel-' + SUF + '.json';
const md5 = (b) => createHash('md5').update(b).digest('hex');
const normal = (t) => String(t).replace(/\s+/g, ' ').trim();
const soSelect = (c) => /^\s*(select|with)\b/i.test(String(c));
const le_verdadeiro = (v) => v === true || String(v) === 't';
const unicos = (l) => [...new Set(l)].sort();
const PADROES_DE_PESSOAL = [
  /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/,
  /\b\d{11}\b/,
  /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/,
  /(?:password|senha|apikey|api_key)\s*[:=]\s*['"][^'"]{6,}['"]/i,
];
const contaPessoal = (texto) => PADROES_DE_PESSOAL.map((p) => (String(texto).match(new RegExp(p.source, 'g')) || []).length).reduce((a, b) => a + b, 0);
const LETRAS_DE_RESTRICAO = ['c', 'f', 'p', 'u', 't', 'x'];
const LETRAS_DE_ESTADO = ['O', 'D', 'A', 'R'];
// tres classes possiveis para uma restricao que cita a coluna do papel, e uma quarta para o que nao sei classifier:
// `trava_quem_escreve` exige que a expressao fale de quem chama, `so_limita_valores` e a lista de valores legitimos,
// `nada_a_ver_com_o_papel` e o resto. um portao que aceitasse tudo como uma so classe nao teria vermelho possivel.
const classe_da_restricao = (def, nome) => {
  const t = normal(def);
  const cita_a_coluna = /(^|[^a-z0-9_])role([^a-z0-9_]|$)/i.test(t);
  if (!cita_a_coluna) return 'nada_a_ver_com_o_papel';
  if (/(auth\.uid|current_user|session_user|bfr_is_|is_developer|current_role)/i.test(t)) return 'trava_quem_escreve';
  if (/account_role|= any|in \(/i.test(t)) return 'so_limita_valores';
  return 'SEM_CLASSE';
};
// o que conta como "confere quem chama" dentro duma rotina: chamar um predicado de autoridade ou ler o proprio uid
// e comparar. uma rotina que so faz `update ... where id = auth.uid()` nao confere autoridade, confere propriedade.
const confere_quem_chama = (corpo) => {
  const t = normal(corpo);
  return {
    autoridade: /(bfr_is_platform_admin|bfr_is_municipal_authority|is_developer|current_role\s*\(\s*\)\s*(=|<>|!=)|public\.current_role)/i.test(t),
    propriedade: /(id\s*=\s*auth\.uid|auth\.uid\s*\(\s*\)\s*=\s*id)/i.test(t),
    escreve_a_coluna_role: /\bset\b[^;]*?(^|[, (])role\s*=/i.test(t),
    mesa_de_concessoes: /bfr_municipal_access_grants/i.test(t),
  };
};

const fixtures = [];
const fx = (nome, dispara, naoDispara) => fixtures.push({ nome, dispara: !!dispara, nao_dispara: !!naoDispara });
fx('a_classe_da_restricao_separa_o_que_trava_quem_escreve_do_que_so_limita_valores',
  classe_da_restricao('CHECK ((role = ANY (ARRAY[\'developer\'::account_role])))', 'profiles_role_allowed') === 'so_limita_valores' &&
    classe_da_restricao('CHECK ((public.bfr_is_platform_admin() OR role <> new.role))', 'x') === 'trava_quem_escreve',
  classe_da_restricao('CHECK ((photo_path IS NULL))', 'y') === 'nada_a_ver_com_o_papel' &&
    classe_da_restricao('CHECK ((role ~ \'zzz\'))', 'z') === 'SEM_CLASSE' && classe_da_restricao('', 'vazio') === 'nada_a_ver_com_o_papel');
fx('o_confere_quem_chama_nao_confunde_propriedade_com_autoridade',
  confere_quem_chama('if not public.is_developer() then raise exception \'x\' end if; update public.profiles set role = target_role').autoridade === true,
  confere_quem_chama('update public.profiles set full_name = t where id = auth.uid()').autoridade === false &&
    confere_quem_chama('update public.profiles set full_name = t where id = auth.uid()').propriedade === true &&
    confere_quem_chama('update public.profiles set full_name = t').escreve_a_coluna_role === false);
fx('a_letra_de_restricao_e_de_seis_e_a_de_estado_e_de_quatro',
  LETRAS_DE_RESTRICAO.includes('c') === true && LETRAS_DE_ESTADO.includes('O') === true && LETRAS_DE_ESTADO.includes('R') === true,
  LETRAS_DE_RESTRICAO.includes('z') === false && LETRAS_DE_ESTADO.includes('z') === false && LETRAS_DE_ESTADO.includes('E') === false);
fx('so_select_aceita_com_e_recusa_update',
  soSelect('select 1') === true && soSelect('with x as (select 1) select * from x') === true,
  soSelect('update t set a = 1') === false && soSelect('') === false);
fx('a_verdade_do_catalogo_le_booleano_e_letra_e_recusa_null_e_falsa',
  le_verdadeiro(true) === true && le_verdadeiro('t') === true,
  le_verdadeiro(false) === false && le_verdadeiro('f') === false && le_verdadeiro(null) === false);
fx('varredura_de_pessoal_dispara_num_email_e_nao_num_nome_de_mesa',
  contaPessoal('amostra' + String.fromCharCode(64) + 'exemplo.test') > 0,
  contaPessoal('profiles bfr_municipal_access_grants') === 0);

const semCara = fixtures.filter((f) => !f.dispara || !f.nao_dispara).map((f) => f.nome);
const caras_mortas = fixtures.filter((f) => !f.dispara || !f.nao_dispara).map((f) => ({ nome: f.nome, dispara: f.dispara, nao_dispara: f.nao_dispara }));
if (process.argv.includes('--selfteste')) {
  if (existsSync(OUT)) throw new Error('ABORTA: ' + OUT + ' ja existe, de um P270_SUF novo');
  const reg = {
    tipo: 'selfteste',
    veredito: semCara.length ? 'P270_SELFTESTE VERMELHO ' + semCara.length + '/' + fixtures.length : 'P270_SELFTESTE ' + fixtures.length + '/0',
    sem_as_duas_caras: semCara, caras_mortas, fixtures: fixtures.length, banco: 0, em: new Date().toISOString(),
  };
  writeFileSync(OUT, JSON.stringify(reg, null, 2));
  console.log(reg.veredito + ' P270_ESCRITO ' + OUT);
  if (semCara.length) { console.log(JSON.stringify(caras_mortas)); process.exit(1); }
  process.exit(0);
}
if (semCara.length) throw new Error('ABORTA: fixtures sem as duas caras antes de correr: ' + JSON.stringify(caras_mortas));
if (!existsSync(NOME_DA_PECA)) throw new Error('ABORTA: a peca nao se encontra em ' + NOME_DA_PECA + ', a pegada do emissor nao seria prova');
const eu = readFileSync(NOME_DA_PECA);

// a alegacao que esta peca vem confirmar nao se re-dactilografa: le-se do registo do p269, e o emissor dele e
// conferido contra o disco. sem as duas guardas, um p269 alterado passaria a autorizar o meu veredito.
const REGISTO_P269 = REPO + '/evidence/p269-pen53-cadeia-de-administracao-sm140h.json';
const PECA_P269 = REPO + '/scripts/p269-pen53-cadeia-de-administracao.mjs';
const VEREDICTO_P269 = 'P269_CADEIA_MEDIDA 7/0';
if (!existsSync(REGISTO_P269)) throw new Error('ABORTA: nao ha registo do p269 em ' + REGISTO_P269 + ' - a escalada nao se cita de memoria');
if (!existsSync(PECA_P269)) throw new Error('ABORTA: nao ha fonte do p269 em ' + PECA_P269 + ' - a pegada do registo nao se pode conferir');
const p269 = JSON.parse(readFileSync(REGISTO_P269, 'utf8'));
const p269_peca = readFileSync(PECA_P269);
if (p269.veredito !== VEREDICTO_P269) throw new Error('ABORTA: o registo do p269 diz ' + JSON.stringify(p269.veredito) + ', nao ' + JSON.stringify(VEREDICTO_P269));
if (p269.emissor_md5 !== md5(p269_peca)) throw new Error('ABORTA: o fonte do p269 mudou no disco (' + p269.emissor_md5 + ' contra ' + md5(p269_peca) + ') e a citacao deixa de ser prova');
const escala_lida = p269.escalada_por_papel_de_conta;
if (!escala_lida || typeof escala_lida.authenticated_escreve_a_coluna_role !== 'boolean') throw new Error('ABORTA: o registo do p269 nao traz o campo authenticated_escreve_a_coluna_role como booleano, veio ' + JSON.stringify(escala_lida));

let leituras = 0;
let escritasTentadas = 0;
const vivo = async (consulta) => {
  leituras++;
  if (!soSelect(consulta)) escritasTentadas++;
  return sql(consulta);
};

const gatilhos = await vivo('select tg.tgname as nome, tg.tgenabled as estado,' +
  ' (select proname from pg_proc p where p.oid = tg.tgfoid) as funcao,' +
  ' tg.tgconstraint::int as constraint_oid, tg.tgdeferrable as adiada, tg.tginitdeferred as adiada_no_inicio' +
  ' from pg_trigger tg where tg.tgrelid = ' + ASPA + PERFIS_Q + ASPA + '::regclass and tg.tgisinternal = false order by tg.tgname');
const restricoes = await vivo('select conname as nome, contype as tipo, coalesce(pg_get_constraintdef(oid), ' + ASPA + ASPA + ') as definicao' +
  ' from pg_constraint where conrelid = ' + ASPA + PERFIS_Q + ASPA + '::regclass order by contype, conname');
const nomes_das_colunas = await vivo('select attname as nome from pg_attribute where attrelid = ' + ASPA + PERFIS_Q + ASPA + '::regclass' +
  ' and attnum > 0 and not attisdropped order by attnum');
const colunas = await vivo('select attname as nome,' +
  ' has_column_privilege(' + ASPA + 'authenticated' + ASPA + ',' + ASPA + PERFIS_Q + ASPA + ',attname,' + ASPA + 'UPDATE' + ASPA + ') as escreve,' +
  ' has_column_privilege(' + ASPA + 'anon' + ASPA + ',' + ASPA + PERFIS_Q + ASPA + ',attname,' + ASPA + 'UPDATE' + ASPA + ') as escreve_anon' +
  ' from pg_attribute where attrelid = ' + ASPA + PERFIS_Q + ASPA + '::regclass and attnum > 0 and not attisdropped order by attnum');
const rotinas = await vivo('select p.proname as nome, p.prosrc as corpo, p.prosecdef as definidor,' +
  ' pg_get_userbyid(p.proowner) as dono,' +
  ' coalesce(string_agg(distinct r.rolname, ' + ASPA + ',' + ASPA + '), ' + ASPA + '-' + ASPA + ') as graus' +
  ' from pg_proc p join pg_namespace n on n.oid = p.pronamespace' +
  ' left join aclexplode(p.proacl) a on true left join pg_roles r on r.oid = a.grantee' +
  ' where n.nspname = ' + ASPA + ESQUEMA + ASPA + ' and p.prokind = ' + ASPA + 'f' + ASPA +
  ' and p.prosrc ilike ' + ASPA + '%update%profiles%' + ASPA + ' group by p.oid, p.proname, p.prosrc, p.prosecdef, p.proowner order by p.proname');
const valores_do_enum = await vivo('select count(*)::int as valores from pg_type t join pg_enum e on e.enumtypid = t.oid' +
  ' where t.typname = ' + ASPA + 'account_role' + ASPA);

const restricoes_classificadas = restricoes.map((r) => ({
  nome: String(r.nome), tipo: String(r.tipo), classe: classe_da_restricao(String(r.definicao), String(r.nome)),
  bytes: String(r.definicao).length, md5: md5(String(r.definicao)),
}));
const rotinas_classificadas = rotinas.map((r) => {
  const corpo = String(r.corpo);
  const c = confere_quem_chama(corpo);
  return {
    nome: String(r.nome), bytes: Buffer.byteLength(corpo, 'utf8'), md5: md5(corpo),
    definidor: le_verdadeiro(r.definidor), dono: String(r.dono), graus: unicos(String(r.graus).split(',')),
    autoridade: c.autoridade, propriedade: c.propriedade, escreve_a_coluna_role: c.escreve_a_coluna_role,
    mesa_de_concessoes: c.mesa_de_concessoes, enderecos_no_corpo: contaPessoal(corpo),
  };
});
const escrevem_role = rotinas_classificadas.filter((r) => r.escreve_a_coluna_role === true);
const sem_predicado_de_autoridade = escrevem_role.filter((r) => r.autoridade === false);
const graus_por_coluna = colunas.map((c) => ({ nome: String(c.nome), authenticated: le_verdadeiro(c.escreve), anon: le_verdadeiro(c.escreve_anon) }));
const podem_escrever = unicos(graus_por_coluna.filter((c) => c.authenticated === true).map((c) => c.nome));
const gatilhos_lidos = gatilhos.map((t) => ({ nome: String(t.nome), estado: String(t.estado), funcao: String(t.funcao || ''), adiada: le_verdadeiro(t.adiada) }));

const portoes = [];
const g = (nome, verde, detalhe) => {
  if (detalhe === undefined) throw new Error('ABORTA: portao sem causa detalhada: ' + nome);
  portoes.push({ nome, verde: !!verde, detalhe });
  return !!verde;
};

g('a_alegacao_que_esta_peca_confirma_vem_dum_registo_lido_do_disco_com_emissor_conferido',
  p269.veredito === VEREDICTO_P269 && p269.emissor_md5 === md5(p269_peca) && Number(p269.emissor_bytes) === p269_peca.length && typeof escala_lida.authenticated_escreve_a_coluna_role === 'boolean',
  { registo_lido: 'evidence/p269-pen53-cadeia-de-administracao-sm140h.json', veredito_lido: p269.veredito, emissor_md5_lido: p269.emissor_md5, emissor_md5_disco: md5(p269_peca), emissor_bytes_lido: p269.emissor_bytes, emissor_bytes_disco: p269_peca.length, campo_lido: escala_lida.authenticated_escreve_a_coluna_role, atualizacoes_lidas: (escala_lida.updates_de_perfil || []).length });

g('os_gatilhos_da_mesa_das_contas_sao_lidos_por_nome_e_a_letra_de_estado_e_das_quatro',
  gatilhos_lidos.every((t) => String(t.nome).length > 0 && LETRAS_DE_ESTADO.includes(t.estado) === true) && gatilhos.length === gatilhos_lidos.length,
  { letras_legitimas: LETRAS_DE_ESTADO, lidos: gatilhos_lidos.length, lista: gatilhos_lidos });

g('toda_restricao_cai_numa_das_tres_classes_e_a_classe_morta_imprime_se',
  restricoes_classificadas.length > 0 && restricoes_classificadas.every((r) => ['trava_quem_escreve', 'so_limita_valores', 'nada_a_ver_com_o_papel'].includes(r.classe) === true && LETRAS_DE_RESTRICAO.includes(r.tipo) === true),
  { lidas: restricoes_classificadas.length, por_classe: restricoes_classificadas.reduce((acc, r) => { acc[r.classe] = (acc[r.classe] || 0) + 1; return acc; }, {}), lista: restricoes_classificadas, sem_classe: restricoes_classificadas.filter((r) => r.classe === 'SEM_CLASSE').map((r) => r.nome) });

g('o_grau_de_escrita_e_lido_coluna_a_coluna_e_o_vigilado_tem_nome_na_lista',
  graus_por_coluna.length === nomes_das_colunas.length && graus_por_coluna.every((c) => typeof c.authenticated === 'boolean' && typeof c.anon === 'boolean') &&
    COLUNAS_VIGIADAS.every((n) => graus_por_coluna.some((c) => c.nome === n) === true),
  { colunas_na_mesa: nomes_das_colunas.length, vigiladas_por_nome: COLUNAS_VIGIADAS, podem_escrever_authenticado: podem_escrever, contam: { podem: podem_escrever.length, nao_podem: nomes_das_colunas.length - podem_escrever.length }, anon_escreve_alguma: unicos(graus_por_coluna.filter((c) => c.anon === true).map((c) => c.nome)) });

g('as_rotinas_que_escrevem_o_papel_sao_contadas_por_corpo_lido_e_o_corpo_nao_vai_para_o_registo',
  rotinas_classificadas.every((r) => r.bytes > 0 && /^[0-9a-f]{32}$/.test(r.md5) === true && typeof r.autoridade === 'boolean' && typeof r.escreve_a_coluna_role === 'boolean') &&
    escrevem_role.every((r) => typeof r.autoridade === 'boolean') && rotinas_classificadas.reduce((a, r) => a + r.enderecos_no_corpo, 0) >= 0,
  { rotinas_que_escrevem_a_mesa: rotinas_classificadas.length, que_escrevem_o_papel: escrevem_role.map((r) => r.nome + ':' + (r.autoridade ? 'confere_autoridade' : 'so_confere_propriedade') + ':' + r.bytes + 'B'), sem_predicado_de_autoridade: sem_predicado_de_autoridade.map((r) => r.nome), corpo_copiado_no_registo: false, enderecos_contados_em_todos_os_corpos: rotinas_classificadas.reduce((a, r) => a + r.enderecos_no_corpo, 0) });

g('nenhum_dado_pessoal_entraria_no_registo',
  contaPessoal(JSON.stringify({ gatilhos_lidos, restricoes_classificadas, graus_por_coluna, rotinas_classificadas, podem_escrever })) === 0,
  { padroes_contados: PADROES_DE_PESSOAL.length, varrido: 'os cinco blocos que vao para o registo, mais o corpo das rotinas nunca copiado' });

g('nenhuma_escrita_tentada_e_o_enum_do_papel_tem_valores_no_catalogo',
  escritasTentadas === 0 && Number(valores_do_enum[0] ? valores_do_enum[0].valores : 0) > 0,
  { consultas_de_leitura: leituras, chamadas_de_escrita: escritasTentadas, valores_de_account_role: valores_do_enum[0] ? valores_do_enum[0].valores : null, emissor_bytes_disco: eu.length });

const vermelhos = portoes.filter((p) => !p.verde).map((p) => p.nome);
const veredito = vermelhos.length ? 'P270_VERMELHO_portoes=' + JSON.stringify(vermelhos) : 'P270_ESCALADA_MEDIDA ' + portoes.length + '/0';
const registo = {
  tipo: 'medida',
  veredito,
  escalada_lida_do_p269: { registo: 'evidence/p269-pen53-cadeia-de-administracao-sm140h.json', veredito: p269.veredito, emissor_md5: p269.emissor_md5, authenticated_escreve_a_coluna_role: escala_lida.authenticated_escreve_a_coluna_role, atualizacoes_sem_verificacao_do_papel: (escala_lida.updates_de_perfil || []).filter((u) => u.menciona_o_papel === false).map((u) => u.nome) },
  gatilhos_na_mesa_das_contas: gatilhos_lidos,
  restricoes_classificadas,
  graus_de_escrita_por_coluna: { total: graus_por_coluna.length, podem_escrever_authenticado: podem_escrever, nao_podem_escrever: unicos(graus_por_coluna.filter((c) => c.authenticated === false).map((c) => c.nome)), anon_escreve_alguma: unicos(graus_por_coluna.filter((c) => c.anon === true).map((c) => c.nome)) },
  rotinas_que_escrevem_o_papel: escrevem_role.map((r) => ({ nome: r.nome, bytes: r.bytes, md5: r.md5, definidor: r.definidor, dono: r.dono, graus: r.graus, confere_autoridade: r.autoridade, confere_propriedade: r.propriedade, cita_a_mesa_das_concessoes: r.mesa_de_concessoes, enderecos_no_corpo: r.enderecos_no_corpo })),
  rotinas_que_escrevem_a_mesa_sem_o_papel: rotinas_classificadas.filter((r) => r.escreve_a_coluna_role === false).map((r) => r.nome + ':' + r.bytes + 'B'),
  o_que_prova: 'que a mesa das contas tem N gatilhos nao internos (a lista imprime-se mesmo vazia), que cada restricao cai numa das tres classes e quantas apenas limitam o conjunto de valores, que colunas o papel authenticated pode escrever por nome, e que as rotinas que escrevem a coluna do papel conferem ou nao a autoridade de quem chama - tudo por corpo lido e resumido em bytes e pegada, sem copiar o corpo nem os enderecos que ele cita.',
  o_que_NAO_prova: 'que uma conta consiga de facto escrever o proprio papel pela API: isso exige uma tentativa autenticada, que e uma escrita no banco e nao foi feita nem autorizada; que a RLS deixe ou nao passe - as politicas de UPDATE foram lidas pelo p269, aqui so se leu o que poderia travar alem delas; o efeito da PEN-51, da PEN-52 ou da PEN-53, porque nenhuma foi aplicada nem publicada.',
  o_que_este_verde_nao_autoriza: ['escrever no banco', 'tentar escalar em navegacao ou por HTTP', 'aplicar DDL', 'publicar', 'mint ou rotacao de credenciais', 'push'],
  instrumento: 'scripts/p270-pen55-escalada-do-papel.mjs',
  emissor_bytes: eu.length,
  emissor_md5: md5(eu),
  sufixo: SUF,
  consultas_de_leitura: leituras,
  chamadas_de_escrita: escritasTentadas,
  portoes: portoes.length,
  portoes_lidos: portoes,
  vermelhos,
  fixtures: fixtures.length,
  em: new Date().toISOString(),
};
if (existsSync(OUT)) throw new Error('ABORTA: ' + OUT + ' ja existe, de um P270_SUF novo');
writeFileSync(OUT, JSON.stringify(registo, null, 2));
console.log(veredito + ' registo=' + OUT);
console.log('gatilhos=' + gatilhos_lidos.length + ' JSON=' + JSON.stringify(gatilhos_lidos.map((t) => t.nome + ':' + t.estado)));
console.log('restricoes=' + JSON.stringify(restricoes_classificadas.map((r) => r.nome + ':' + r.tipo + ':' + r.classe)));
console.log('podem_escrever=' + JSON.stringify(podem_escrever) + ' de ' + graus_por_coluna.length + ' colunas');
console.log('rotinas_com_role=' + JSON.stringify(escrevem_role.map((r) => r.nome + ':' + (r.autoridade ? 'confere_autoridade' : 'so_propriedade'))) + ' sem_autoridade=' + JSON.stringify(sem_predicado_de_autoridade.map((r) => r.nome)));
console.log('leituras=' + leituras + ' escritas=' + escritasTentadas);
if (vermelhos.length) process.exit(1);
