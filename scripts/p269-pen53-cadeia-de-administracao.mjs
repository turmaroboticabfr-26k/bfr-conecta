// P269-PEN-53 - a cadeia de administracao de concessoes, medida no catalogo vivo (SO LEITURA).
// porque: o p268 mediu que o papel `authenticated` PODE inserir e actualizar bfr_municipal_access_grants, mas so
// sob `bfr_is_platform_admin()`. Isso decide o desenho do painel: sem DDL novo, escrever concessoes e possivel para
// quem o predicado reconhecer. Antes de afirmar isso, a peca mede tres eixos separados e nomeia o que cada um vale:
//   (i) o que o predicado de plataforma e: corpo lido, definidor de seguranca ou nao, e a forma da lista (emails
//       completos, dominios, papel de conta) - contada, nunca copiada, porque o corpo pode citar pessoas;
//   (ii) se um utilizador normal consegue escrever o proprio papel: graus de coluna e politicas de UPDATE da mesa
//       das contas, com a verificacao de cada politica lida por nome;
//   (iii) se os graus de execucao do predicado estao onde o painel precisa (authenticated sim, anon nao).
// a peca conclui por campos nomeados, nao por um booleano comodo: os tres eixos imprimem-se mesmo quando vazios.
// 0 DDL, 0 escrita no banco, 0 publicacao, 0 mint, 0 rotacao, 0 push.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { DIR, sql } from 'file:///C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta/scripts/c2-lib.mjs';

const REPO = DIR;
const SUF = process.env.P269_SUF;
if (!SUF) throw new Error('ABORTA: P269_SUF e obrigatorio, o registo nao se escreve por cima');
const ASPA = String.fromCharCode(39);
const ESQUEMA = 'public';
const MESA = 'bfr_municipal_access_grants';
const PERFIS_Q = ESQUEMA + '.profiles';
const PREDICADOS = ['bfr_is_platform_admin', 'bfr_is_municipal_authority'];
const OUT = REPO + '/evidence/p269-pen53-cadeia-de-administracao-' + SUF + '.json';
const NOME_DA_PECA = REPO + '/scripts/p269-pen53-cadeia-de-administracao.mjs';
const md5 = (b) => createHash('md5').update(b).digest('hex');
const normal = (t) => String(t).replace(/\s+/g, ' ').trim();
const soSelect = (c) => /^\s*(select|with)\b/i.test(String(c));
// `anon` e `authenticated` sao entradas de acl, nao letras dum nome: uma regex sem fronteira contaria os nomes
// das mesas e dos indices como grau. Os papeis virem de constantes desta peca, nunca de texto lido do catalogo.
const PAPEIS_DA_ROTA = ['anon', 'authenticated'];
const LETRAS_DE_COMANDO = ['*', 'a', 'd', 'r', 'w'];
const tem_papel_de_acl = (acl, papel) => new RegExp('(^|[{,])' + papel + '\\s*=', 'i').test(String(acl));
const unicos = (l) => [...new Set(l)].sort();
const le_verdadeiro = (v) => v === true || String(v) === 't';
const PADROES_DE_PESSOAL = [
  /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/,
  /\b\d{11}\b/,
  /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/,
  /(?:password|senha|apikey|api_key)\s*[:=]\s*['"][^'"]{6,}['"]/i,
];
const contaPessoal = (texto) => PADROES_DE_PESSOAL.map((p) => (String(texto).match(new RegExp(p.source, 'g')) || []).length).reduce((a, b) => a + b, 0);
// forma do predicado, contada sem copiar o corpo: um lista de emails completos e o que o briefing §1 pede,
// um dominio sozinho e o que ele proibe, um papel de conta e o ramo que a PEN-51 trata.
// os campos declaram o tipo: uma regex ou um nome trocado no fonte tem de rebentar no portao, porque uma cláusula
// que cai num campo inexistente por `??` passa a nao ter vermelho possivel (e foi exatamente o defeito desta peca).
const CAMPOS_DA_FORMA = {
  bytes: 'number', md5: 'string', enderecos_contados: 'number', usa_ilike: 'boolean', usa_parte_do_dominio: 'boolean',
  usa_lista_exata: 'boolean', compara_papel: 'boolean', compara_uid: 'boolean', le_a_mesa_das_contas: 'boolean',
};
const forma_completa = (forma) => (forma === null || typeof forma !== 'object' ? false
  : Object.keys(CAMPOS_DA_FORMA).every((k) => (CAMPOS_DA_FORMA[k] === 'number' ? Number.isInteger(forma[k]) : typeof forma[k] === CAMPOS_DA_FORMA[k])));
const forma_do_predicado = (corpo) => {
  const t = String(corpo);
  return {
    bytes: t.length,
    md5: md5(t),
    enderecos_contados: contaPessoal(t),
    usa_ilike: /\bilike\b/i.test(t),
    usa_parte_do_dominio: /split_part\s*\([^,]+,\s*['"]@['"]\s*,\s*2\s*\)/i.test(t),
    usa_lista_exata: /\bin\s*\(/i.test(t) && t.includes(String.fromCharCode(64)),
    compara_papel: /\brole\b/i.test(t),
    compara_uid: /auth\.uid\s*\(\s*\)/i.test(t),
    le_a_mesa_das_contas: /\bprofiles\b/i.test(t),
  };
};
// uma politica de UPDATE so e perigosa se deixar escrever o campo do papel: a verificacao e por nome de coluna na
// expressao lida, e o verde de «existe politica propria» nao decide sozinho.
const update_de_perfil = (politicas) => politicas
  .filter((p) => String(p.comando) === 'w')
  .map((p) => {
    const texto = String(p.qual || '') + ' ' + String(p.verificacao || '');
    return {
      nome: String(p.nome),
      papeis: String(p.papeis || ''),
      casa_auth_uid: /auth\.uid\s*\(\s*\)/i.test(texto),
      menciona_o_papel: /(^|[^a-z0-9_])role([^a-z0-9_]|$)/i.test(texto),
      sem_verificacao: normal(p.verificacao || '').length === 0,
    };
  });

const fixtures = [];
const fx = (nome, dispara, naoDispara) => fixtures.push({ nome, dispara: !!dispara, nao_dispara: !!naoDispara });
const CORPO_LISTA = "SELECT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND email IN ('a" + String.fromCharCode(64) + "x.test','b" + String.fromCharCode(64) + "y.test'))";
const CORPO_DOMINIO = "SELECT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND split_part(email, '@', 2) ILIKE 'x.test')";
const CORPO_PAPEL = "SELECT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'developer'::account_role)";
fx('a_forma_do_predicado_ve_lista_exata_e_papel_sem_confundir_as_tres',
  forma_do_predicado(CORPO_LISTA).usa_lista_exata === true && forma_do_predicado(CORPO_PAPEL).compara_papel === true && forma_do_predicado(CORPO_LISTA).enderecos_contados === 2,
  forma_do_predicado(CORPO_LISTA).usa_parte_do_dominio === false && forma_do_predicado(CORPO_DOMINIO).usa_parte_do_dominio === true &&
    forma_do_predicado(CORPO_PAPEL).usa_lista_exata === false && forma_do_predicado('select 1').enderecos_contados === 0);
fx('o_update_de_perfil_nomeia_a_coluna_do_papel_e_a_falta_de_verificacao',
  update_de_perfil([{ nome: 'p1', comando: 'w', papeis: 'authenticated', qual: '(id = auth.uid())', verificacao: '(role = new.role)' }])[0].menciona_o_papel === true &&
    update_de_perfil([{ nome: 'p2', comando: 'w', papeis: 'authenticated', qual: '(id = auth.uid())', verificacao: '' }])[0].sem_verificacao === true,
  update_de_perfil([{ nome: 'p3', comando: 'w', papeis: 'authenticated', qual: '(id = auth.uid())', verificacao: '(municipality_id = new.municipality_id)' }])[0].menciona_o_papel === false &&
    update_de_perfil([{ nome: 'p4', comando: 'r', papeis: 'authenticated', qual: 'true', verificacao: '' }]).length === 0 &&
    update_de_perfil([]).length === 0);
fx('a_mascara_de_role_nao_casa_control_role_nem_rolename_e_casa_a_coluna_qualificada',
  update_de_perfil([{ nome: 'p5', comando: 'w', papeis: 'authenticated', qual: '', verificacao: '(control_role = 1)' }])[0].menciona_o_papel === false &&
    update_de_perfil([{ nome: 'p6', comando: 'w', papeis: 'authenticated', qual: '', verificacao: '(profiles.role = new.role)' }])[0].menciona_o_papel === true,
  update_de_perfil([{ nome: 'p7', comando: 'w', papeis: 'authenticated', qual: '', verificacao: '(rolename = 1)' }])[0].menciona_o_papel === false);
fx('a_regua_da_forma_rebenta_num_objecto_com_o_campo_do_contador_trocado_ou_faltante',
  forma_completa(forma_do_predicado(CORPO_LISTA)) === true && forma_completa(forma_do_predicado('select 1')) === true,
  forma_completa({ bytes: 10, md5: 'x', enderecos_contas: 2, usa_ilike: true, usa_parte_do_dominio: false, usa_lista_exata: true, compara_papel: false, compara_uid: true, le_a_mesa_das_contas: true }) === false &&
    forma_completa({}) === false && forma_completa(null) === false);
fx('a_verdade_do_catalogo_le_booleano_e_letra_e_recusa_null_e_falsa',
  le_verdadeiro(true) === true && le_verdadeiro('t') === true,
  le_verdadeiro(false) === false && le_verdadeiro('f') === false && le_verdadeiro(null) === false);
fx('so_select_aceita_com_e_recusa_update',
  soSelect('select 1') === true && soSelect('with x as (select 1) select * from x') === true,
  soSelect('update t set a = 1') === false && soSelect('') === false);
fx('varredura_de_pessoal_dispara_num_email_e_nao_num_nome_de_mesa',
  contaPessoal('amostra' + String.fromCharCode(64) + 'exemplo.test') > 0,
  contaPessoal(MESA + ' profiles') === 0);

const semCara = fixtures.filter((f) => !f.dispara || !f.nao_dispara).map((f) => f.nome);
const caras_mortas = fixtures.filter((f) => !f.dispara || !f.nao_dispara).map((f) => ({ nome: f.nome, dispara: f.dispara, nao_dispara: f.nao_dispara }));
if (process.argv.includes('--selfteste')) {
  if (existsSync(OUT)) throw new Error('ABORTA: ' + OUT + ' ja existe, de um P269_SUF novo');
  const reg = {
    tipo: 'selfteste',
    veredito: semCara.length ? 'P269_SELFTESTE VERMELHO ' + semCara.length + '/' + fixtures.length : 'P269_SELFTESTE ' + fixtures.length + '/0',
    sem_as_duas_caras: semCara, caras_mortas, fixtures: fixtures.length, banco: 0, em: new Date().toISOString(),
  };
  writeFileSync(OUT, JSON.stringify(reg, null, 2));
  console.log(reg.veredito + ' P269_ESCRITO ' + OUT);
  if (semCara.length) { console.log(JSON.stringify(caras_mortas)); process.exit(1); }
  process.exit(0);
}
if (semCara.length) throw new Error('ABORTA: fixtures sem as duas caras antes de correr: ' + JSON.stringify(caras_mortas));
if (!existsSync(NOME_DA_PECA)) throw new Error('ABORTA: a peca nao se encontra em ' + NOME_DA_PECA + ', a pegada do emissor nao seria prova');
const eu = readFileSync(NOME_DA_PECA);

// a superficie de escrita que esta peca cita nao se dactilografa de memoria: le-se do registo do p268 e confere-se
// o emissor desse registo contra o disco, senao a frase «o painel nao precisa de DDL» passa a ser a minha suposicao.
const REGISTO_P268 = REPO + '/evidence/p268-pen53-superficie-de-escrita-sm140f.json';
const PECA_P268 = REPO + '/scripts/p268-pen53-quem-pode-escrever-concessoes.mjs';
const VEREDICTO_P268 = 'P268_ESCRITA_MEDIDA 8/0';
if (!existsSync(REGISTO_P268)) throw new Error('ABORTA: nao ha registo do p268 em ' + REGISTO_P268 + ' - a superficie de escrita nao se cita de memoria');
if (!existsSync(PECA_P268)) throw new Error('ABORTA: nao ha fonte do p268 em ' + PECA_P268 + ' - a pegada do registo nao se pode conferir');
const p268 = JSON.parse(readFileSync(REGISTO_P268, 'utf8'));
const p268_peca = readFileSync(PECA_P268);
if (p268.veredito !== VEREDICTO_P268) throw new Error('ABORTA: o registo do p268 diz ' + JSON.stringify(p268.veredito) + ', nao ' + JSON.stringify(VEREDICTO_P268));
if (p268.emissor_md5 !== md5(p268_peca)) throw new Error('ABORTA: o fonte do p268 mudou no disco (' + p268.emissor_md5 + ' contra ' + md5(p268_peca) + ') e a citacao deixa de ser prova');
const escrevem_navegador = Array.isArray(p268.navegadores_que_escrevem) ? p268.navegadores_que_escrevem.slice().sort() : [];

let leituras = 0;
let escritasTentadas = 0;
const vivo = async (consulta) => {
  leituras++;
  if (!soSelect(consulta)) escritasTentadas++;
  return sql(consulta);
};
const lista_de = (l) => '(' + l.map((x) => ASPA + x + ASPA).join(',') + ')';

const funcoes = await vivo('select p.proname as nome, p.prosrc as corpo, p.prosecdef as definidor, p.pronargs::int as argumentos,' +
  ' coalesce(p.proacl::text, ' + ASPA + '(sem acl)' + ASPA + ') as graus' +
  ' from pg_proc p join pg_namespace n on n.oid = p.pronamespace' +
  ' where n.nspname = ' + ASPA + ESQUEMA + ASPA + ' and p.proname in ' + lista_de(PREDICADOS) + ' order by p.proname');
const politicas_perfis = await vivo('select p.polname as nome, p.polcmd as comando,' +
  ' (select string_agg(r.rolname, ' + ASPA + ',' + ASPA + ' order by r.rolname) from unnest(p.polroles) u join pg_roles r on r.oid = u) as papeis,' +
  ' coalesce(pg_get_expr(p.polqual, p.polrelid), ' + ASPA + ASPA + ') as qual,' +
  ' coalesce(pg_get_expr(p.polwithcheck, p.polrelid), ' + ASPA + ASPA + ') as verificacao' +
  ' from pg_policy p where p.polrelid = ' + ASPA + PERFIS_Q + ASPA + '::regclass order by p.polname');
const graus_perfis = await vivo('select coalesce(r.rolname, ' + ASPA + '(sem papel)' + ASPA + ') as papel, a.privilege_type as grau' +
  ' from pg_class c, aclexplode(c.relacl) a left join pg_roles r on r.oid = a.grantee' +
  ' where c.oid = ' + ASPA + PERFIS_Q + ASPA + '::regclass order by papel, grau');
const colunas = await vivo('select has_column_privilege(' + ASPA + 'authenticated' + ASPA + ',' + ASPA + PERFIS_Q + ASPA + ',' + ASPA + 'role' + ASPA + ',' + ASPA + 'UPDATE' + ASPA + ') as papel_escrevivel,' +
  ' has_column_privilege(' + ASPA + 'authenticated' + ASPA + ',' + ASPA + PERFIS_Q + ASPA + ',' + ASPA + 'email' + ASPA + ',' + ASPA + 'UPDATE' + ASPA + ') as email_escrevivel,' +
  ' has_table_privilege(' + ASPA + 'anon' + ASPA + ',' + ASPA + PERFIS_Q + ASPA + ',' + ASPA + 'UPDATE' + ASPA + ') as anon_escreve');
const rls_perfis = await vivo('select relrowsecurity as rls, relforcerowsecurity as forcar from pg_class where oid = ' + ASPA + PERFIS_Q + ASPA + '::regclass');

const formas = funcoes.map((f) => ({ nome: String(f.nome), definidor: f.definidor, argumentos: Number(f.argumentos), graus: String(f.graus), forma: forma_do_predicado(f.corpo) }));
const updates = update_de_perfil(politicas_perfis);
const graus_autenticado = unicos(graus_perfis.filter((x) => String(x.papel) === 'authenticated').map((x) => String(x.grau)));

const portoes = [];
const g = (nome, verde, detalhe) => {
  if (detalhe === undefined) throw new Error('ABORTA: portao sem causa detalhada: ' + nome);
  portoes.push({ nome, verde: !!verde, detalhe });
  return !!verde;
};

g('os_dois_predicados_miramados_existem_e_o_corpo_lido_com_bytes_e_pegada',
  formas.length === PREDICADOS.length && formas.every((f) => f.forma.bytes > 0 && /^[0-9a-f]{32}$/.test(f.forma.md5) === true),
  { pedidos: PREDICADOS.length, lidos: formas.length, ausentes: PREDICADOS.filter((p) => !formas.some((f) => f.nome === p)), formas });

g('a_forma_da_lista_de_autorizacao_e_contada_sem_se_copiar_o_corpo',
  formas.length === PREDICADOS.length && formas.every((f) => forma_completa(f.forma) === true),
  { campos_declarados: Object.keys(CAMPOS_DA_FORMA), por_predicado: formas.map((f) => ({ nome: f.nome, enderecos_contados: f.forma.enderecos_contados, usa_lista_exata: f.forma.usa_lista_exata, usa_parte_do_dominio: f.forma.usa_parte_do_dominio, usa_ilike: f.forma.usa_ilike, compara_papel: f.forma.compara_papel, compara_uid: f.forma.compara_uid, le_a_mesa_das_contas: f.forma.le_a_mesa_das_contas })), corpo_copiado_no_registo: false });

g('as_politicas_de_update_das_contas_sao_nomeadas_e_a_letra_de_comando_e_das_cinco_legitimas',
  politicas_perfis.every((p) => LETRAS_DE_COMANDO.includes(String(p.comando)) === true) && updates.every((u) => typeof u.menciona_o_papel === 'boolean' && typeof u.sem_verificacao === 'boolean' && String(u.nome).length > 0 && String(u.papeis).length > 0),
  { letras_legitimas: LETRAS_DE_COMANDO, politicas_lidas: politicas_perfis.length, letras_lidas: unicos(politicas_perfis.map((p) => String(p.comando))), updates_de_perfil: updates, rls_ligado: rls_perfis[0] ? rls_perfis[0].rls : null, forcar_rls: rls_perfis[0] ? rls_perfis[0].forcar : null });

g('os_graus_de_coluna_das_contas_sao_lidos_por_nome_e_a_lista_de_grau_imprime_se',
  colunas.length === 1 && [colunas[0].papel_escrevivel, colunas[0].email_escrevivel, colunas[0].anon_escreve].every((v) => v === true || v === false || v === 't' || v === 'f'),
  { authenticated_pode_escrever_role: colunas[0] ? colunas[0].papel_escrevivel : null, authenticated_pode_escrever_email: colunas[0] ? colunas[0].email_escrevivel : null, anon_pode_escrever_a_mesa: colunas[0] ? colunas[0].anon_escreve : null, graus_de_authenticado_na_mesa_das_contas: graus_autenticado });

g('os_graus_de_execucao_dos_predicados_dao_o_painel_sem_darem_a_rota_ao_anonimo',
  formas.every((f) => tem_papel_de_acl(f.graus, 'authenticated') === true && tem_papel_de_acl(f.graus, 'anon') === false),
  { papeis_procurados: PAPEIS_DA_ROTA, execucao_por_predicado: formas.map((f) => ({ nome: f.nome, authenticated_tem_execute: tem_papel_de_acl(f.graus, 'authenticated'), anon_tem_execute: tem_papel_de_acl(f.graus, 'anon'), graus: f.graus })) });

g('a_superficie_de_escrita_que_o_painel_usa_vem_dum_registo_lido_do_disco_e_nao_da_memoria',
  p268.veredito === VEREDICTO_P268 && p268.emissor_md5 === md5(p268_peca) && Number(p268.emissor_bytes) === p268_peca.length &&
    escrevem_navegador.length > 0 && escrevem_navegador.every((x) => /^[a-z_]+:(INSERT|UPDATE|DELETE)$/.test(x) === true),
  { registo_lido: 'evidence/p268-pen53-superficie-de-escrita-sm140f.json', veredito_lido: p268.veredito, emissor_md5_lido: p268.emissor_md5, emissor_md5_disco: md5(p268_peca), emissor_bytes_lido: p268.emissor_bytes, emissor_bytes_disco: p268_peca.length, navegadores_que_escrevem: escrevem_navegador, rls_lido_no_p268: p268.rls, linhas_da_mesa_lidas_no_p268: p268.linhas_da_mesa });

g('nenhuma_escrita_tentada_e_nenhuma_credencial_na_peca',
  escritasTentadas === 0 && contaPessoal(eu.toString('utf8')) === 0,
  { consultas_de_leitura: leituras, chamadas_de_escrita: escritasTentadas, padroes_contados: PADROES_DE_PESSOAL.length });

const vermelhos = portoes.filter((p) => !p.verde).map((p) => p.nome);
const veredito = vermelhos.length ? 'P269_VERMELHO_portoes=' + JSON.stringify(vermelhos) : 'P269_CADEIA_MEDIDA ' + portoes.length + '/0';
const registo = {
  tipo: 'medida',
  veredito,
  superficie_de_escrita_vinda_do_p268: { registo: 'evidence/p268-pen53-superficie-de-escrita-sm140f.json', veredito: p268.veredito, emissor_md5: p268.emissor_md5, navegadores_que_escrevem: escrevem_navegador, rls: p268.rls },
  painel_precisa_de_ddl_novo: escrevem_navegador.length > 0 ? { resposta: 'nao', porque: 'o registo do p268 mediu ' + escrevem_navegador.length + ' caminhos de escrita por navegador na mesa das concessoes e os dois predicados tem EXECUTE a authenticated', lido_de: 'evidence/p268-pen53-superficie-de-escrita-sm140f.json' } : { resposta: 'indeciso', porque: 'o registo lido nao lista escritores por navegador' },
  forma_da_lista_de_autorizacao: formas.map((f) => ({ nome: f.nome, enderecos_contados: f.forma.enderecos_contados, usa_lista_exata: f.forma.usa_lista_exata, usa_parte_do_dominio: f.forma.usa_parte_do_dominio, compara_papel: f.forma.compara_papel, bytes: f.forma.bytes, md5: f.forma.md5 })),
  escalada_por_papel_de_conta: { authenticated_escreve_a_coluna_role: colunas[0] ? colunas[0].papel_escrevivel : null, updates_com_verificacao_sobre_o_papel: updates.filter((u) => u.menciona_o_papel === true).map((u) => u.nome), updates_de_perfil: updates },
  execucao_dos_predicados: formas.map((f) => ({ nome: f.nome, definidor: f.definidor, authenticated_tem_execute: tem_papel_de_acl(f.graus, 'authenticated'), anon_tem_execute: tem_papel_de_acl(f.graus, 'anon') })),
  rls_das_contas: rls_perfis[0] ? { ligado: rls_perfis[0].rls, forcar: rls_perfis[0].forcar } : null,
  o_que_prova: 'que os dois predicados de autoridade existem, sao ou nao SECURITY DEFINER, quantos enderecos completos ou dominios o corpo deles cita (contados, nunca copiados) e se comparam papel de conta; que a mesa das contas tem N politicas de UPDATE e que cada uma cita ou nao a coluna do papel; se o papel authenticated tem grau de coluna para escrever o proprio papel ou o proprio email; se os dois predicados dao EXECUTE a authenticated e negam-na a anon; e que a superficie de escrita citada aqui foi lida do registo do p268 com o emissor dele conferido contra o disco.',
  o_que_NAO_prova: 'que uma conta de teste consiga de facto escalar - nada foi tentado por HTTP nem por navegador nesta peca, so se leu o catalogo; que o painel exista; o que a PEN-51 ou a PEN-52 mudariam, porque nenhuma foi aplicada.',
  o_que_este_verde_nao_autoriza: ['escrever no banco', 'aplicar DDL', 'publicar', 'mint ou rotacao de credenciais', 'tentar escalar em navegacao'],
  instrumento: 'scripts/p269-pen53-cadeia-de-administracao.mjs',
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
if (existsSync(OUT)) throw new Error('ABORTA: ' + OUT + ' ja existe, de um P269_SUF novo');
writeFileSync(OUT, JSON.stringify(registo, null, 2));
console.log(veredito + ' registo=' + OUT);
for (const f of formas) console.log('PREDICADO ' + f.nome + ' definidor=' + f.definidor + ' enderecos=' + f.forma.enderecos_contados + ' lista_exata=' + f.forma.usa_lista_exata + ' dominio=' + f.forma.usa_parte_do_dominio + ' papel=' + f.forma.compara_papel);
console.log('updates_de_perfil=' + JSON.stringify(updates.map((u) => u.nome + ':' + (u.menciona_o_papel ? 'cita_papel' : 'nao_cita_papel') + ':' + (u.sem_verificacao ? 'sem_verificacao' : 'com_verificacao'))));
console.log('colunas=' + JSON.stringify(colunas[0] || null) + ' graus_authenticado=' + JSON.stringify(graus_autenticado) + ' leituras=' + leituras);
if (vermelhos.length) process.exit(1);
