// P258-PEN-08 - preflight da candidata `p258-pen08-correccao-de-portaria-ddl-candidata.sql` (SO LEITURA).
// porque: a linha PEN-08 pede o corpo de uma RPC que o bundle chama sem corpo, e uma mesa de historico. O censo
// `p257` mediu o que a peca precisava de saber; esta peca confere que o que ficou escrito nas duas paginas e o que
// o censo leu e o que o catalogo vivo ainda e, e recusa a candidata se algo tiver mudado. Nada escreve no banco.
// modos: (default) = candidata antes de aplicar, com a premissa dos zeros; --reversao = confere que o banco ja esta
// no estado da candidata, para que a pagina de reversao seja a inversa medida e nao uma reconstrucao lembrada.
// forma do leitor: o corpo plpgsql das duas paginas tem ponto e virgula dentro, por isso as frases so se contam
// depois de o corpo se trocar por marcador - sem isto o classificador de licitos chumbava a propria pagina.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { HOST, sql } from 'file:///C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta/scripts/c2-lib.mjs';

const REPO = 'C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta';
const MODO = process.argv.includes('--reversao') ? 'reversao' : 'candidata';
const SUF = process.env.P258_SUF ? '-' + process.env.P258_SUF : '';
const REGISTO_257 = REPO + '/evidence/p257-pen08-o-que-a-peca-precisa-saber-sm119o.json';
const FICHEIROS = {
  candidata: REPO + '/scripts/p258-pen08-correccao-de-portaria-ddl-candidata.sql',
  reversao: REPO + '/scripts/p258-pen08-correccao-de-portaria-ddl-reversao.sql',
};
const OUT = REPO + '/evidence/p258-pen08-preflight-' + MODO + SUF + '.json';
const EU = REPO + '/scripts/p258-pen08-correccao-de-portaria-preflight.mjs';
const BANDAS = { statement_timeout_s: [5, 300], lock_timeout_s: [1, 120] };
const MARCADOR = '$fn$CORPO$fn$';

const md5 = (b) => createHash('md5').update(b).digest('hex');
const sim = (v) => v === true || v === 'true';
const unicos = (l) => [...new Set(l)].sort();
const normal = (t) => String(t).replace(/\s+/g, ' ').trim();
const ler = (nome) => {
  if (!existsSync(nome)) throw new Error('ABORTA: sem ficha em ' + nome);
  const buf = readFileSync(nome);
  return { texto: buf.toString('utf8'), bytes: buf.length, md5: md5(buf) };
};
const guarda = (nome, classe) => {
  if (!/^[a-z_][a-z0-9_]*$/.test(String(nome))) throw new Error('ABORTA: ' + classe + ' fora da gramatica, nada de interpolar: ' + String(nome).slice(0, 40));
  return String(nome);
};
const lista = (nomes, classe) => nomes.map((n) => "'" + guarda(n, classe) + "'").join(', ');
const semComentarios = (texto) => String(texto).split('\n').filter((x) => !/^\s*--/.test(x)).join('\n');
const semCorpos = (texto) => semComentarios(texto).replace(/\$fn\$[\s\S]*?\$fn\$/g, MARCADOR);
const frases = (texto) => semCorpos(texto).split(';').map((s) => normal(s)).filter((s) => s.length > 0);
const LICITOS = /^(BEGIN|COMMIT|ROLLBACK|SET LOCAL|CREATE TABLE|CREATE INDEX|CREATE OR REPLACE FUNCTION|ALTER TABLE|COMMENT ON|GRANT|REVOKE|NOTIFY|DROP FUNCTION|DROP TABLE)\b/i;
const foraDosLicitos = (texto) => frases(texto).filter((s) => !LICITOS.test(s));
const PROIBIDOS = /\b(OWNER TO|ALTER ROLE|CREATE ROLE|DROP ROLE|TRUNCATE|INSERT INTO|DELETE FROM|COPY|ALTER SYSTEM|GRANT\s+ALL\s+ON\s+DATABASE)\b/i;
const verbosProibidos = (texto) => frases(texto).filter((s) => PROIBIDOS.test(s));
const familiaDaFrase = (s) => {
  const m = /^(BEGIN|COMMIT|ROLLBACK|SET LOCAL|CREATE OR REPLACE FUNCTION|CREATE TABLE|CREATE INDEX|ALTER TABLE|COMMENT ON|GRANT|REVOKE|NOTIFY|DROP FUNCTION|DROP TABLE)\b/i.exec(String(s));
  return m ? String(m[1]).toUpperCase() : 'FORA';
};
const familiasNaPagina = (texto) => {
  const h = {};
  frases(texto).forEach((s) => { const f = familiaDaFrase(s); h[f] = (h[f] || 0) + 1; });
  return h;
};
const cabecalhoDaFuncao = (texto, funcao) => {
  const m = new RegExp('(CREATE OR REPLACE FUNCTION (?:public\\.)?' + guarda(funcao, 'nome de funcao') + '[\\s\\S]*?)\\$fn\\$', 'i').exec(semComentarios(texto));
  return m ? normal(m[1]) : '';
};
const corpo = (texto) => {
  const i = String(texto).indexOf('$fn$');
  const j = String(texto).lastIndexOf('$fn$');
  return i >= 0 && j > i ? String(texto).slice(i + 4, j) : '';
};
const paginaValida = (texto) => {
  const daPagina = frases(texto);
  const st = /SET LOCAL statement_timeout = '(\d+)s'/i.exec(texto);
  const lt = /SET LOCAL lock_timeout = '(\d+)s'/i.exec(texto);
  return {
    begins: daPagina.filter((s) => /^BEGIN$/i.test(s)).length,
    commits: daPagina.filter((s) => /^COMMIT$/i.test(s)).length,
    comeca_em_begin: /^BEGIN$/i.test(String(daPagina[0] || '')),
    statement_timeout_s: st ? Number(st[1]) : null,
    lock_timeout_s: lt ? Number(lt[1]) : null,
    frases: daPagina.length,
  };
};
const mesasCriadas = (texto) => unicos([...semCorpos(texto).matchAll(/CREATE TABLE (?:IF NOT EXISTS )?(?:public\.)?([a-z0-9_]+)/gi)].map((m) => m[1].toLowerCase()));
const mesasAlteradas = (texto) => unicos([...semCorpos(texto).matchAll(/ALTER TABLE (?:IF EXISTS )?(?:public\.)?([a-z0-9_]+)/gi)].map((m) => m[1].toLowerCase()));
const mesasAbandonadas = (texto) => unicos([...semCorpos(texto).matchAll(/DROP TABLE (?:IF EXISTS )?(?:public\.)?([a-z0-9_]+)/gi)].map((m) => m[1].toLowerCase()));
const funcoesCriadas = (texto) => unicos([...semCorpos(texto).matchAll(/CREATE OR REPLACE FUNCTION (?:public\.)?([a-z0-9_]+)/gi)].map((m) => m[1].toLowerCase()));
const funcoesAbandonadas = (texto) => unicos([...semCorpos(texto).matchAll(/DROP FUNCTION (?:IF EXISTS )?(?:public\.)?([a-z0-9_]+)/gi)].map((m) => m[1].toLowerCase()));
const alvosDeChave = (texto) => unicos([...semCorpos(texto).matchAll(/REFERENCES (?:public\.)?([a-z0-9_]+)/gi)].map((m) => m[1].toLowerCase()));
const colunasDaMesaNaPagina = (texto, mesa) => {
  const m = new RegExp('CREATE TABLE (?:public\\.)?' + guarda(mesa, 'nome de mesa') + '\\s*\\(([\\s\\S]*?)\\n\\)', 'i').exec(String(texto));
  if (!m) return [];
  return unicos(m[1].split('\n').map((l) => normal(l)).filter((l) => l.length > 0 && !/^(CHECK|PRIMARY KEY|UNIQUE|FOREIGN KEY|CONSTRAINT)\b/i.test(l))
    .map((l) => String(l).split(/\s+/)[0].toLowerCase()));
};
const rotulosDeCheck = (texto) => {
  const out = [];
  const re = /CHECK \(([a-z_]+) IN \(([^)]*)\)\)/gi;
  let m;
  while ((m = re.exec(String(texto))) !== null) out.push(m[1] + '=' + unicos([...m[2].matchAll(/'([^']+)'/g)].map((x) => x[1])).join(','));
  return out.sort();
};
const rotulosDeArray = (texto) => {
  const out = [];
  const re = /([a-z_]+) = ANY \(ARRAY\[([^\]]*)\]/gi;
  let m;
  while ((m = re.exec(String(texto))) !== null) out.push(m[1] + '=' + unicos([...m[2].matchAll(/'([^']+)'/g)].map((x) => x[1])).join(','));
  return out.sort();
};
const limitesDeMotivo = (texto) => {
  const m = /length\(btrim\(([a-z_]+)\)\) BETWEEN (\d+) AND (\d+)/i.exec(String(texto));
  return m ? { coluna: m[1], minimo: Number(m[2]), maximo: Number(m[3]) } : null;
};
const assinaturaDaPagina = (texto, nomeDaFuncao) => {
  const m = new RegExp('CREATE OR REPLACE FUNCTION (?:public\\.)?' + guarda(nomeDaFuncao, 'nome de funcao') + '\\(([^)]*)\\)', 'i').exec(String(texto));
  if (!m) return { argumentos: [], lida: false };
  return { argumentos: m[1].split(',').map((a) => String(a).trim().split(/\s+/)[0]).filter((a) => a.length > 0), lida: true };
};
const beneficiarios = (frase) => {
  const m = /(?:TO|FROM)\s+([a-z_,\s]+)$/i.exec(frase);
  return m ? m[1].split(',').map((x) => x.trim().toLowerCase()).filter((x) => x.length > 0 && x !== 'public') : [];
};
const papeisNasFrases = (texto) => unicos(frases(texto).filter((s) => /^(GRANT|REVOKE)/i.test(s)).flatMap((s) => beneficiarios(s)));
const papeisRevogadosDaFuncao = (texto, funcao) => unicos(frases(texto)
  .filter((s) => /^REVOKE/i.test(s) && new RegExp('FUNCTION (?:public\\.)?' + guarda(funcao, 'nome de funcao'), 'i').test(s))
  .flatMap((s) => beneficiarios(s)));
// Os graus tem dois eixos -- a funcao e a mesa -- e cada um e julgado pela lista que a pagina declara para ELE. A
// primeira versao emprestava a lista da funcao ao eixo da mesa, o que nenhuma pagina desta familia pode satisfazer:
// a candidata nao outorga leitura da mesa porque o bundle so chama a RPC (comentario na propria pagina).
const papeisDaMesaNaPagina = (texto, mesa, verbo) => unicos(frases(texto)
  .filter((s) => new RegExp('^' + verbo + '\\s', 'i').test(s) && /\bON\s+TABLE\b/i.test(s)
    && new RegExp('\\b' + guarda(mesa, 'nome de mesa') + '\\b', 'i').test(s))
  .flatMap((s) => beneficiarios(s)));
const eixoDeGrausBate = (medidos, outorgados, papeis, prefixo) => papeis.every((p) => sim(medidos[prefixo + p]) === (outorgados.indexOf(p) !== -1));
const mesaDaPortariaPelaCheck = (nomeDaRestricao) => {
  const m = /^(.*)_status_check$/i.exec(String(nomeDaRestricao));
  return m ? m[1].toLowerCase() : '';
};
const papelExcluidoDaPoliticaViva = (qual) => {
  const m = /::text <>\s*'([a-z_]+)'::text/i.exec(String(qual));
  return m ? m[1] : '';
};
const chamadaComArgumentos = (texto, nomeDaAjuda) => {
  const re = new RegExp(guarda(nomeDaAjuda, 'nome de ajuda') + '\\(([^)]*)\\)', 'gi');
  let m;
  const aridades = [];
  while ((m = re.exec(String(texto))) !== null) aridades.push(m[1].split(',').filter((p) => normal(p).length > 0).length);
  return unicos(aridades.map(String));
};
const soSelect = (consulta) => /^\s*select\b/i.test(String(consulta));
const PADROES_DE_PESSOAL = [
  /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/,
  /\b\d{11}\b/,
  /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/,
  /(?:password|senha|apikey|api_key)\s*[:=]\s*['"][^'"]{6,}['"]/i,
];
const contaPessoal = (texto) => PADROES_DE_PESSOAL.map((p) => (String(texto).match(new RegExp(p.source, 'g')) || []).length).reduce((a, b) => a + b, 0);

let consultasDeLeitura = 0;
let escritasTentadas = 0;
const vivo = async (consulta) => {
  consultasDeLeitura++;
  if (!soSelect(consulta)) escritasTentadas++;
  return sql(consulta);
};

const portoes = [];
const fixtures = [];
const g = (nome, verde, detalhe) => {
  if (detalhe === undefined || detalhe === null) throw new Error('ABORTA: portao sem causa detalhada: ' + nome);
  portoes.push({ nome, verde: !!verde, detalhe });
};
const fx = (nome, dispara, naoDispara) => {
  fixtures.push({ nome, dispara: !!dispara, nao_dispara: !!naoDispara });
};

// --- 0 os leitores provam-se em execucao, com o negativo e o positivo da mesma frase ---
fx('mesas_criadas_le_uma_e_ignora_o_comentario', mesasCriadas('CREATE TABLE public.bfr_x (\n  id uuid\n);').length === 1, mesasCriadas('-- CREATE TABLE public.bfr_x\nSELECT 1;').length === 0);
fx('mesas_alteradas_le_a_mesa_do_alter', mesasAlteradas('ALTER TABLE public.bfr_y ENABLE ROW LEVEL SECURITY;').length === 1, mesasAlteradas('CREATE TABLE public.bfr_y (id uuid);').length === 0);
fx('mesas_e_funcoes_abandonadas_leem_o_drop', mesasAbandonadas('DROP TABLE IF EXISTS public.bfr_y;').length === 1 && funcoesAbandonadas('DROP FUNCTION IF EXISTS public.f_a(uuid);').length === 1, mesasAbandonadas('CREATE TABLE public.bfr_y (id uuid);').length === 0 && funcoesAbandonadas('CREATE OR REPLACE FUNCTION public.f_a()').length === 0);
fx('funcoes_criadas_le_um_nome', funcoesCriadas('CREATE OR REPLACE FUNCTION public.f_a(a uuid)\nRETURNS bigint').length === 1, funcoesCriadas('SELECT 1;').length === 0);
fx('alvos_de_chave_le_os_alvos_e_nao_a_mesa', alvosDeChave('student_id uuid REFERENCES public.students(id) ON DELETE CASCADE,\n  by uuid REFERENCES profiles(id)').join(',') === 'profiles,students', alvosDeChave('CREATE TABLE public.students (id uuid)').length === 0);
fx('colunas_da_mesa_le_a_lista_e_salta_as_restricoes', colunasDaMesaNaPagina("CREATE TABLE public.bfr_t (\n  id uuid,\n  reason text,\n  CHECK (id IS NOT NULL)\n);", 'bfr_t').join(',') === 'id,reason', colunasDaMesaNaPagina('SELECT 1;', 'bfr_t').length === 0);
fx('rotulos_de_check_le_a_lista_do_in', rotulosDeCheck("status_after text NOT NULL CHECK (status_after IN ('a','b','c'))").length === 1 && /a,b,c/.test(rotulosDeCheck("CHECK (status_after IN ('a','b','c'))")[0]), rotulosDeCheck('CHECK (length(btrim(reason)) BETWEEN 8 AND 500)').length === 0);
fx('rotulos_de_array_le_a_lista_do_any', rotulosDeArray("NOT (target_status = ANY (ARRAY['a'::text, 'b'::text]))").length === 1, rotulosDeArray('SELECT 1;').length === 0);
fx('limites_do_motivo_le_os_dois_numeros', limitesDeMotivo('CHECK (length(btrim(reason)) BETWEEN 8 AND 500)').maximo === 500, limitesDeMotivo('CHECK (length(reason) > 3)') === null);
fx('assinatura_da_pagina_le_os_nomes_dos_argumentos', assinaturaDaPagina('CREATE OR REPLACE FUNCTION public.f_a(t_x uuid, t_y date)', 'f_a').argumentos.join(',') === 't_x,t_y', assinaturaDaPagina('SELECT 1;', 'f_a').lida === false);
fx('papeis_nas_frases_le_os_beneficiarios_e_deixa_public', papeisNasFrases('GRANT EXECUTE ON FUNCTION public.f_a(uuid) TO authenticated;').join(',') === 'authenticated', papeisNasFrases('SELECT 1;').length === 0 && papeisNasFrases('REVOKE ALL ON TABLE public.t FROM PUBLIC;').length === 0);
fx('papeis_revogados_da_funcao_so_le_os_dessa_funcao', papeisRevogadosDaFuncao('REVOKE ALL ON FUNCTION public.f_a(uuid) FROM anon, service_role;\nGRANT EXECUTE ON FUNCTION public.f_b() TO anon;', 'f_a').join(',') === 'anon,service_role', papeisRevogadosDaFuncao('REVOKE ALL ON FUNCTION public.f_b() FROM anon;', 'f_a').length === 0);
fx('papeis_da_mesa_le_a_mesa_e_nao_a_funcao_de_mesmo_nome', papeisDaMesaNaPagina('REVOKE ALL ON TABLE public.bfr_m FROM anon, authenticated;\nGRANT EXECUTE ON FUNCTION public.bfr_m(uuid) TO anon;', 'bfr_m', 'REVOKE').join(',') === 'anon,authenticated', papeisDaMesaNaPagina('GRANT EXECUTE ON FUNCTION public.bfr_m(uuid) TO service_role;', 'bfr_m', 'REVOKE').length === 0);
fx('papeis_da_mesa_separa_as_duas_margens', papeisDaMesaNaPagina('GRANT SELECT ON TABLE public.bfr_m TO anon;\nREVOKE ALL ON TABLE public.bfr_m FROM authenticated;', 'bfr_m', 'GRANT').join(',') === 'anon', papeisDaMesaNaPagina('GRANT SELECT ON TABLE public.bfr_m TO anon;', 'bfr_m', 'REVOKE').length === 0);
fx('o_eixo_de_graus_compara_a_margem_que_lhe_pertence', eixoDeGrausBate({ anon: false, authenticated: false }, [], ['anon', 'authenticated'], 't_') === true, eixoDeGrausBate({ anon: false, authenticated: false }, ['authenticated'], ['anon', 'authenticated'], 't_') === false);
fx('o_eixo_da_funcao_bate_com_a_lista_da_funcao', eixoDeGrausBate({ anon: false, authenticated: true }, ['authenticated'], ['anon', 'authenticated'], '') === true, eixoDeGrausBate({ anon: true, authenticated: true }, ['authenticated'], ['anon', 'authenticated'], '') === false);
fx('mesa_da_portaria_deriva_do_nome_da_restricao', mesaDaPortariaPelaCheck('bfr_aula_status_check') === 'bfr_aula', mesaDaPortariaPelaCheck('bfr_aula_key_check') === '');
fx('papel_excluido_le_da_clausura_viva', papelExcluidoDaPoliticaViva("(fn(a) AND ((b())::text <> 'secretary'::text))") === 'secretary', papelExcluidoDaPoliticaViva('(fn(a))') === '');
fx('aridade_da_chamada_le_um_e_dois', chamadaComArgumentos('IF NOT fn(a) THEN;\nIF fn(a, b) THEN;', 'fn').join(',') === '1,2', chamadaComArgumentos('SELECT 1;', 'fn').length === 0);
fx('o_corpo_da_funcao_nao_fraseado_como_sql', foraDosLicitos("CREATE OR REPLACE FUNCTION public.f_a()\nRETURNS bigint AS $fn$\nBEGIN\n  UPDATE t SET x = 1;\n  RETURN 1;\nEND\n$fn$;\nCOMMIT;").length === 0, foraDosLicitos("CREATE OR REPLACE FUNCTION public.f_a()\nRETURNS bigint AS $fn$\nBEGIN\n  RETURN 1;\nEND\n$fn$;\nTRUNCATE TABLE public.t;\nCOMMIT;").length === 1);
fx('frase_fora_dos_licitos_dispara', foraDosLicitos('BEGIN;\nTRUNCATE TABLE public.t;\nCOMMIT;').length === 1, foraDosLicitos("BEGIN;\nSET LOCAL lock_timeout = '10s';\nCOMMIT;").length === 0);
fx('verbo_proibido_le_a_mudanca_de_donos', verbosProibidos('ALTER TABLE public.t OWNER TO anon;').length === 1, verbosProibidos('ALTER TABLE public.t ENABLE ROW LEVEL SECURITY;').length === 0);
fx('o_cabecalho_le_os_atributos_fora_do_corpo', /SECURITY DEFINER/i.test(cabecalhoDaFuncao('CREATE OR REPLACE FUNCTION public.f_a(a uuid)\nRETURNS bigint\nLANGUAGE plpgsql\nSECURITY DEFINER\nAS $fn$\nBEGIN\n  RETURN 1;\nEND\n$fn$;', 'f_a')) && /UPDATE/i.test(corpo('CREATE OR REPLACE FUNCTION public.f_a(a uuid)\nRETURNS bigint\nLANGUAGE plpgsql\nSECURITY DEFINER\nAS $fn$\nBEGIN\n  UPDATE t SET x = 1;\n  RETURN 1;\nEND\n$fn$;')), cabecalhoDaFuncao('SELECT 1;', 'f_a') === '');
fx('familia_da_frase_nomeia_o_verbo_e_o_fora', familiaDaFrase('CREATE INDEX i_t ON public.t (a)') === 'CREATE INDEX' && familiaDaFrase('VACUUM public.t') === 'FORA', familiaDaFrase('ALTER TABLE public.t ENABLE ROW LEVEL SECURITY') === 'ALTER TABLE' && familiaDaFrase('GRANT EXECUTE ON FUNCTION public.f_a() TO authenticated') === 'GRANT');
fx('pagina_sem_commit_chumba', paginaValida('BEGIN;\nSET LOCAL statement_timeout = \'120s\';\nSELECT 1;').commits === 0, paginaValida('BEGIN;\nSELECT 1;\nCOMMIT;').commits === 1);
fx('a_guarda_de_leitura_passa_um_select_e_recusa_um_update', soSelect('select 1') === true, soSelect('update t set x = 1') === false && soSelect('  INSERT into t values (1)') === false);
fx('varredura_de_pessoal_dispara_no_email_e_nao_num_nome_de_ficheiro', contaPessoal('amostra' + String.fromCharCode(64) + 'exemplo.test') > 0, contaPessoal('p258-pen08-correccao-de-portaria-ddl-candidata.sql') === 0);
fx('varredura_de_pessoal_dispara_no_documento_de_onze_digitos', contaPessoal('1234567890' + '1') > 0, contaPessoal('123456789') === 0);
fx('varredura_de_pessoal_dispara_num_jwt_de_forma_completa', contaPessoal('eyJhbGciOiJIUzI1NiJ9.' + 'A'.repeat(24) + '.' + 'B'.repeat(28)) > 0, contaPessoal('eyJhbGciOiJIUzI1NiJ9') === 0);
let altoSemFicha = false;
try { ler(REPO + '/scripts/p258-pec-a-que-nao-existe-' + process.pid + '.sql'); } catch (e) { altoSemFicha = /ABORTA/.test(String(e.message)); }
let leSemAlto = false;
try { ler(REGISTO_257); leSemAlto = true; } catch (e) { leSemAlto = false; }
fx('ler_rebate_alto_so_com_a_ficha_ausente', altoSemFicha, leSemAlto);
let altoNaGramatica = false;
try { lista(['boa', 'ma(); DROP'], 'nome de mesa'); } catch (e) { altoNaGramatica = /ABORTA/.test(String(e.message)); }
let passaNaGramatica = false;
try { passaNaGramatica = lista(['bfr_boa'], 'nome de mesa') === "'bfr_boa'"; } catch (e) { passaNaGramatica = false; }
fx('a_gramatica_recusa_nome_com_ponto_e_virgula', altoNaGramatica, passaNaGramatica);

// --- 1 o censo e o emissor do seu produtor conferidos em disco, nao na memoria ---
if (!existsSync(REGISTO_257)) throw new Error('ABORTA: sem censo em ' + REGISTO_257);
const bytes257 = readFileSync(REGISTO_257);
const reg = JSON.parse(bytes257.toString('utf8'));
const cand = ler(FICHEIROS.candidata);
const rev = ler(FICHEIROS.reversao);
const eu = ler(EU);
const fonte257 = REPO + '/' + String(reg.instrumento || '');
const peg257 = existsSync(fonte257) ? (() => { const b = readFileSync(fonte257); return { resolve: true, bytes: b.length, bate: b.length === reg.emissor_bytes && md5(b) === reg.emissor_md5 }; })() : { resolve: false, bytes: 0, bate: false };
const vermelhosDoCenso = Number((reg.vermelhos || []).length);
g('censo_lido_e_emissor_do_produtores_fixado_em_disco', peg257.bate && vermelhosDoCenso === 0 && reg.escrita_no_banco === false && Number(reg.chamadas_de_escrita) === 0, {
  registo: REGISTO_257.slice(REPO.length + 1), em_censo: reg.em, portoes_censo: (reg.portoes || []).length,
  vermelho_censo: vermelhosDoCenso, escrita_no_banco: reg.escrita_no_banco, chamadas_de_escrita: reg.chamadas_de_escrita,
  emissor_declarado: reg.emissor_bytes + '/' + String(reg.emissor_md5).slice(0, 8),
  emissor_no_disco: peg257.bytes + '/' + (peg257.resolve ? md5(readFileSync(fonte257)).slice(0, 8) : 'sem fonte'), bate: peg257.bate,
});

// --- 2 os dois nomes vem do censo e a premissa ainda vale no vivo ---
const FUNCAO = guarda(String(reg.premissa.funcao), 'nome de funcao');
const MESA = guarda(String(reg.premissa.mesa_de_historico), 'nome de mesa');
const AUDITO = guarda(String(reg.auditoria_da_casa.mesa_lida_do_escritor), 'nome de mesa');
const DONO_DA_CASA = guarda(String((reg.ajudas.find((a) => String(a.esquema) === 'public') || {}).dueno || ''), 'nome de papel');
const vivo0 = await vivo("select (select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = '" + FUNCAO + "') as ocorrencias_da_funcao, " +
  "(select count(*)::int from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relname = '" + MESA + "') as linhas_da_mesa, " +
  "(select count(*)::int from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relname = '" + AUDITO + "') as linhas_da_auditoria");
const ocorrencias = Number(vivo0[0].ocorrencias_da_funcao);
const mesaExiste = Number(vivo0[0].linhas_da_mesa) > 0;
if (Number(vivo0[0].linhas_da_auditoria) !== 1) throw new Error('ABORTA: a mesa de auditoria que o censo leu do escritor nao resolve no catalogo: ' + AUDITO);
const nomesDaPagina = { funcoes_criadas: funcoesCriadas(cand.texto), mesas_criadas: mesasCriadas(cand.texto),
  abandonadas_na_reversao: unicos(mesasAbandonadas(rev.texto).concat(funcoesAbandonadas(rev.texto))),
  criadas_na_reversao: unicos(mesasCriadas(rev.texto).concat(funcoesCriadas(rev.texto))),
  abandonadas_na_candidata: unicos(mesasAbandonadas(cand.texto).concat(funcoesAbandonadas(cand.texto))) };
g('a_pagina_cria_os_dois_objetos_do_censo_e_a_reversao_abandana_os_mesmos_dois', nomesDaPagina.funcoes_criadas.join(',') === FUNCAO && nomesDaPagina.mesas_criadas.join(',') === MESA &&
  nomesDaPagina.abandonadas_na_reversao.join(',') === unicos([FUNCAO, MESA]).join(',') && nomesDaPagina.criadas_na_reversao.length === 0 && nomesDaPagina.abandonadas_na_candidata.length === 0,
  { pagina: nomesDaPagina, censo: { funcao: FUNCAO, mesa: MESA } });
if (MODO === 'candidata') {
  g('a_premissa_do_censo_o_objeto_nao_existe_no_vivo', ocorrencias === 0 && mesaExiste === false && Number(reg.premissa.ocorrencias_no_catalogo) === 0 && Number(reg.premissa.ja_existe) === 0,
    { vivo: { ocorrencias_da_funcao: ocorrencias, mesa_existe: mesaExiste }, censo: reg.premissa });
} else {
  g('a_premissa_invertida_o_objeto_ja_existe_no_vivo', ocorrencias === 1 && mesaExiste === true,
    { vivo: { ocorrencias_da_funcao: ocorrencias, mesa_existe: mesaExiste }, censo: reg.premissa });
}

// --- 3 a assinatura e o contrato lido do bundle pelo censo ---
const assPagina = assinaturaDaPagina(cand.texto, FUNCAO);
const esperados = (reg.contrato_lido_do_bundle.argumentos_esperados || []).map((a) => String(a));
g('a_assinatura_da_pagina_e_a_que_o_bundle_chama', assPagina.lida && assPagina.argumentos.join(',') === esperados.join(','), {
  pagina: assPagina.argumentos, bundle_pelo_censo: esperados, assinatura_no_bundle: reg.contrato_lido_do_bundle.assinatura,
});

// --- 4 o vocabulario de estado da pagina e o do check vivo, lido pelo censo ---
const rotulosCenso = unicos((reg.check_no_status.rotulos_admitidos || []).map((r) => String(r)));
const PORTARIA = mesaDaPortariaPelaCheck(String((reg.restricoes_de_attendance.find((r) => String(r.classe) === 'CHECK') || {}).nome || ''));
if (PORTARIA.length === 0) throw new Error('ABORTA: o censo nao traz a restricao de estado de que a mesa da portaria deriva');
const checkViva = await vivo("select k.conname as nome, pg_get_constraintdef(k.oid) as definicao from pg_constraint k join pg_class c on c.oid = k.conrelid join pg_namespace n on n.oid = c.relnamespace " +
  "where n.nspname = 'public' and c.relname = '" + PORTARIA + "' and k.contype = 'c' order by 1");
const checkDeEstado = checkViva.find((r) => /_status_check$/i.test(String(r.nome))) || null;
const rotulosVivos = checkDeEstado ? unicos([...String(checkDeEstado.definicao).matchAll(/'([^']+)'/g)].map((m) => m[1])) : [];
const listasDaPagina = rotulosDeCheck(semCorpos(cand.texto)).map((x) => { const p = String(x).split('='); return { coluna: p[0], rotulos: p[1].split(',') }; });
const colunasComLista = unicos(listasDaPagina.map((c) => c.coluna));
const rotulosDaPaginaMesa = unicos(listasDaPagina.flatMap((c) => c.rotulos));
const rotulosDaPaginaCorpo = unicos(rotulosDeArray(corpo(cand.texto)).flatMap((x) => String(x).split('=')[1].split(',')));
const rotulosDaPagina = { mesa: rotulosDaPaginaMesa, corpo: rotulosDaPaginaCorpo, colunas: colunasComLista,
  pares: unicos([...cand.texto.matchAll(/([a-z_]+) IS DISTINCT FROM ([a-z_]+)/gi)].flatMap((m) => [m[1].toLowerCase(), m[2].toLowerCase()])) };
g('os_rotulos_que_a_pagina_escreve_sao_os_do_check_vivo_da_portaria', colunasComLista.length === 2 &&
  listasDaPagina.every((c) => c.rotulos.join(',') === rotulosCenso.join(',')) && rotulosDaPagina.corpo.join(',') === rotulosCenso.join(',') &&
  rotulosCenso.join(',') === rotulosVivos.join(',') && Number(reg.check_no_status.markup_fora_do_check) === 0, {
  censo: rotulosCenso, pagina_colunas_com_lista: colunasComLista, pagina_mesa: rotulosDaPagina.mesa,
  pagina_corpo: rotulosDaPagina.corpo, vivo: rotulosVivos,
  mesa_da_portaria_derivada: PORTARIA, restricao_viva_lida: (checkDeEstado || {}).nome || '<nenhuma>',
});

// --- 5 os limites do motivo e o carimbo, lidos do bundle e das mesas vivas ---
const limPagina = limitesDeMotivo(cand.texto);
const limCenso = { minimo: Number(reg.contrato_lido_do_bundle.minimo_motivo), maximo: Number(reg.contrato_lido_do_bundle.maximo_motivo) };
const tipoVivo = String(reg.carimbos_da_casa.tipo_escolhido);
g('os_limites_do_motivo_e_o_carimbo_da_pagina_sao_os_que_foram_medidos', limPagina !== null && limPagina.minimo === limCenso.minimo && limPagina.maximo === limCenso.maximo &&
  cand.texto.indexOf(tipoVivo) !== -1 && /created_at[^,\n]*DEFAULT now\(\)/i.test(cand.texto) && colunasComLista.indexOf(limPagina.coluna) === -1 &&
  rotulosDaPagina.pares.length === 2 && rotulosDaPagina.pares.join(',') === colunasComLista.join(','),
  { pagina: limPagina, censo_bundle: limCenso, tipo_lido_do_censo: tipoVivo, tipos_medidos: reg.carimbos_da_casa.tipos_medidos,
    colunas_de_carimbo_lidas: reg.carimbos_da_casa.colunas_lidas, padroes_medidos: reg.carimbos_da_casa.padroes_medidos,
    colunas_com_lista_de_rotulos: colunasComLista, colunas_do_par_distinto: rotulosDaPagina.pares });

// --- 6 as chaves estrangeiras da mesa nova apontam para onde a portaria ja aponta ---
const alvosDaPagina = alvosDeChave(cand.texto);
const alvosDoCenso = unicos((reg.chaves_estrangeiras_de_attendance || []).map((k) => String(k.referencia).toLowerCase()));
const cascataDaPagina = unicos([...cand.texto.matchAll(/REFERENCES (?:public\.)?([a-z0-9_]+)\([^)]*\)\s+(ON DELETE [A-Z ]+)/gi)].map((m) => m[1] + ' ' + normal(m[2])));
g('as_chaves_da_mesa_nova_apontam_para_o_que_a_portaria_ja_aponta', alvosDaPagina.length === alvosDoCenso.length &&
  alvosDaPagina.every((a) => alvosDoCenso.indexOf(a) !== -1) && cascataDaPagina.join('|').indexOf('students ON DELETE CASCADE') !== -1 &&
  alvosDaPagina.indexOf('profiles') !== -1,
  { pagina_alvos: alvosDaPagina, censo_alvos: alvosDoCenso, pagina_cascata: cascataDaPagina,
    censo_cascata: (reg.chaves_estrangeiras_de_attendance || []).map((k) => String(k.referencia) + ' ' + String(k.ao_apagar)) });

// --- 7 a porta dentro do corpo: as duas ajudas vivas e a exclusao lida da politica ---
const politicaViva = (reg.politicas_vivas_de_attendance || []).find((p) => String(p.nome) === PORTARIA + '_staff_update') || {};
const exclusao = papelExcluidoDaPoliticaViva(String(politicaViva.verificacao || politicaViva.qual || ''));
const escopo = guarda((reg.assinatura_da_ajuda_de_escopo[0] || {}).nome || '', 'nome de ajuda');
const ajudaDoPapel = guarda((reg.ajudas.find((a) => String(a.nome) !== escopo && String(a.esquema) === 'public') || {}).nome || '', 'nome de ajuda');
const cb = corpo(cand.texto);
g('a_porta_dentro_do_corpo_repete_a_politica_viva_da_portaria', exclusao.length > 0 && cb.length > 0 &&
  cb.indexOf(escopo) !== -1 && cb.indexOf(ajudaDoPapel) !== -1 && cb.indexOf("'" + exclusao + "'") !== -1 &&
  chamadaComArgumentos(cb, escopo).join(',') === '1' && /auth\.uid\(\)/i.test(cb) &&
  normal(String(reg.assinatura_da_ajuda_de_escopo[0].argumentos)).split(',').length === 2 && reg.chamada_de_um_argumento_legitima === true,
  { politica_viva_lida: politicaViva.nome, verificacao_viva: String(politicaViva.verificacao || '').slice(0, 160), papel_excluido: exclusao,
    ajuda_de_escopo: escopo, aridades_lidas_na_pagina: chamadaComArgumentos(cb, escopo), ajuda_do_papel: ajudaDoPapel,
    assinatura_da_ajuda: reg.assinatura_da_ajuda_de_escopo[0].argumentos, chamada_de_um_argumento_legitima: reg.chamada_de_um_argumento_legitima });

// --- 8 as ajudas citadas existem no catalogo com o esquema que o censo leu ---
const nomesDasAjudas = unicos((reg.ajudas || []).map((a) => String(a.nome)).filter((n) => n !== 'uid'));
if (nomesDasAjudas.length === 0) throw new Error('ABORTA: o censo nao traz ajudas para conferir no catalogo');
const ajudasVivas = await vivo('select p.proname as nome, n.nspname as esquema, pg_get_userbyid(p.proowner) as dono, p.prosecdef as definer, pg_get_function_arguments(p.oid) as argumentos from pg_proc p ' +
  "join pg_namespace n on n.oid = p.pronamespace where n.nspname in ('public','extensions','pg_catalog','auth') and p.proname in (" + lista(nomesDasAjudas, 'nome de ajuda') + ') order by 1, 2');
const citadasNoCorpo = nomesDasAjudas.filter((n) => cb.indexOf(n) !== -1);
const lidasNoCenso = (reg.ajudas || []).map((a) => String(a.nome) + '/' + String(a.esquema) + '/' + String(a.dueno));
const vivasNoCatalogo = ajudasVivas.map((a) => String(a.nome) + '/' + String(a.esquema) + '/' + String(a.dono));
g('as_ajudas_citadas_na_pagina_existem_no_catalogo_com_o_esquema_lido', citadasNoCorpo.length > 0 && citadasNoCorpo.every((n) => vivasNoCatalogo.some((x) => x.indexOf(n + '/') === 0)) &&
  citadasNoCorpo.every((n) => lidasNoCenso.some((x) => x.indexOf(n + '/') === 0)),
  { citadas_no_corpo: citadasNoCorpo, censo: lidasNoCenso, vivo: vivasNoCatalogo, aridades_no_corpo: { [escopo]: chamadaComArgumentos(cb, escopo) } });

// --- 9 a forma do RLS da mesa nova e a forma das mesas que a peca toca ---
const irmas = unicos(Object.keys(reg.volumes).concat([AUDITO]));
const rlsCasa = await vivo("select c.relname as mesa, c.relrowsecurity as rls, c.relforcerowsecurity as forca, pg_get_userbyid(c.relowner) as dono from pg_class c " +
  'join pg_namespace n on n.oid = c.relnamespace where n.nspname = ' + "'public' and c.relname in (" + lista(irmas, 'nome de mesa') + ') order by 1');
const casaUniforme = rlsCasa.length === irmas.length && rlsCasa.every((r) => sim(r.rls) && !sim(r.forca) && String(r.dono) === DONO_DA_CASA);
const habilitaNaPagina = new RegExp('ALTER TABLE (?:public\\.)?' + MESA + ' ENABLE ROW LEVEL SECURITY', 'i').test(normal(cand.texto));
const forcaNaPagina = /FORCE ROW LEVEL SECURITY/i.test(cand.texto);
const politicaNaPagina = /CREATE POLICY/i.test(cand.texto);
g('a_forma_do_rls_da_mesa_nova_e_a_forma_das_mesas_da_casa', casaUniforme && habilitaNaPagina && forcaNaPagina === false && politicaNaPagina === false,
  { mesas_da_casa: rlsCasa.map((r) => String(r.mesa) + '{rls=' + r.rls + ',forca=' + r.forca + ',dono=' + r.dono + '}'),
    habilita_a_mesa_nova: habilitaNaPagina, forca_escrita_na_pagina: forcaNaPagina, politica_escrita_na_pagina: politicaNaPagina });

// --- 10 a porta dentro do corpo e necessaria porque o dono da funcao bypassa o RLS ---
const papeisDaPagina = unicos(papeisNasFrases(cand.texto).concat(papeisNasFrases(rev.texto)));
const DONO_DA_FUNCAO = String((reg.ajudas.find((a) => String(a.nome) === escopo) || {}).dueno || '');
if (DONO_DA_FUNCAO.length === 0) throw new Error('ABORTA: o censo nao traz o dono da ajuda de escopo, a porta do corpo nao tem premissa medida');
const bypassVivo = await vivo('select rolname as papel, rolbypassrls as bypass from pg_roles where rolname in (' + lista(unicos(papeisDaPagina.concat([DONO_DA_FUNCAO])), 'nome de papel') + ') order by 1');
if (bypassVivo.length === 0) throw new Error('ABORTA: nenhum papel citado na pagina resolve em pg_roles');
const donoBypassa = sim((bypassVivo.find((r) => String(r.papel) === DONO_DA_FUNCAO) || {}).bypass);
const cabecalho = cabecalhoDaFuncao(cand.texto, FUNCAO);
const definidorNaPagina = /SECURITY DEFINER/i.test(cabecalho);
const caminhoFixado = /SET\s+search_path\s*=/i.test(cabecalho);
const ajudaPublicaDefine = (reg.ajudas || []).filter((a) => String(a.esquema) === 'public').every((a) => sim(a.definer));
g('o_dono_da_funcao_bypassa_o_rls_medido_por_isso_a_porta_vai_no_corpo', donoBypassa && definidorNaPagina && caminhoFixado && ajudaPublicaDefine &&
  papeisDaPagina.every((p) => bypassVivo.some((r) => String(r.papel) === p)),
  { papeis_citados_na_pagina: papeisDaPagina, bypass_vivo: bypassVivo.map((r) => String(r.papel) + '=' + r.bypass),
    dono_lido_da_ajuda_do_censo: DONO_DA_FUNCAO, cabecalho_lido: cabecalho.slice(0, 220),
    corpo_declara_security_definer: definidorNaPagina, search_path_fixado_no_cabecalho: caminhoFixado,
    ajudas_publicas_definer_pelo_censo: ajudaPublicaDefine });

// --- 11 o grau do anon: nada se outorga, tudo se revoga por nome, porque o default entrega ---
const grantsDeAnon = frases(cand.texto).filter((s) => /^GRANT/i.test(s) && /\banon\b/i.test(s));
const revogaAnon = frases(cand.texto).filter((s) => /^REVOKE/i.test(s) && /\banon\b/i.test(s));
const revogadosDaFuncao = papeisRevogadosDaFuncao(cand.texto, FUNCAO);
const outorgadosDaFuncao = unicos(frases(cand.texto).filter((s) => /^GRANT/i.test(s) && s.indexOf(FUNCAO) !== -1).flatMap((s) => beneficiarios(s)));
const defaultDaFuncao = (reg.default_acl.graus_para_o_anon || []).indexOf('postgres/f/EXECUTE') !== -1;
const defaultDaMesa = (reg.default_acl.graus_para_o_anon || []).some((x) => /^postgres\/r\//.test(String(x)));
g('nenhum_grau_para_o_anon_e_as_revogacoes_por_nome_pagam_o_default_medido', grantsDeAnon.length === 0 && revogaAnon.length >= 2 && defaultDaFuncao && defaultDaMesa &&
  revogadosDaFuncao.indexOf('anon') !== -1 && outorgadosDaFuncao.join(',') === 'authenticated' &&
  Number(reg.grau_de_anon_em_funcoes.com_execute_anon) === 0 && Number(reg.default_acl.graus_para_public) === 0,
  { grants_que_citam_anon: grantsDeAnon, revogacoes_que_citam_anon: revogaAnon, revogados_da_funcao: revogadosDaFuncao,
    outorgados_da_funcao: outorgadosDaFuncao, default_para_anon_lido: (reg.default_acl.graus_para_o_anon || []).length,
    anon_executa_funcoes_no_censo: reg.grau_de_anon_em_funcoes.com_execute_anon, funcoes_no_censo: reg.grau_de_anon_em_funcoes.funcoes });

// --- 12 nada fora do pedido: licitos, objetos e nomes citados ---
const foraC = foraDosLicitos(cand.texto);
const foraR = foraDosLicitos(rev.texto);
const alvosFora = alvosDaPagina.filter((a) => alvosDoCenso.indexOf(a) === -1);
const proibidosC = verbosProibidos(cand.texto);
const proibidosR = verbosProibidos(rev.texto);
const familiasC = familiasNaPagina(cand.texto);
const familiasR = familiasNaPagina(rev.texto);
g('nada_fora_dos_dois_objetos_nem_de_frase_fora_dos_licitos', foraC.length === 0 && foraR.length === 0 && alvosFora.length === 0 &&
  proibidosC.length === 0 && proibidosR.length === 0 && Number(familiasC.FORA || 0) === 0 && Number(familiasR.FORA || 0) === 0 &&
  Number(reg.citacoes_no_catalogo) === 0,
  { frases_fora_na_candidata: foraC, frases_fora_na_reversao: foraR, verbos_proibidos_na_candidata: proibidosC,
    verbos_proibidos_na_reversao: proibidosR, alvos_de_chave_fora_dos_lidos: alvosFora,
    familias_na_candidata: familiasC, familias_na_reversao: familiasR,
    citacoes_no_catalogo_pelo_censo: reg.citacoes_no_catalogo });

// --- 13 transacao e prazos nas duas paginas ---
const fc = paginaValida(cand.texto);
const fr = paginaValida(rev.texto);
const naBanda = (v, min, max) => v !== null && v >= min && v <= max;
const paginasBatem = fc.statement_timeout_s === fr.statement_timeout_s && fc.lock_timeout_s === fr.lock_timeout_s;
g('transacao_e_prazos_nas_duas_paginas', [fc, fr].every((f) => f.begins === 1 && f.commits === 1 && f.comeca_em_begin &&
  naBanda(f.statement_timeout_s, BANDAS.statement_timeout_s[0], BANDAS.statement_timeout_s[1]) &&
  naBanda(f.lock_timeout_s, BANDAS.lock_timeout_s[0], BANDAS.lock_timeout_s[1])) && paginasBatem,
  { candidata: fc, reversao: fr, valores_iguais_nas_duas: paginasBatem, bandas: BANDAS });

// --- 14 o que o vivo diz no modo reversao: nomes e graus lidos da pagina, nao digitados aqui ---
let formaViva = null;
if (MODO === 'reversao') {
  const fn = await vivo("select p.oid as oid, pg_get_function_arguments(p.oid) as argumentos, p.prosecdef as definer, p.provolatile as volatilidade, n.nspname as esquema from pg_proc p " +
    "join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = '" + FUNCAO + "'");
  if (fn.length > 1) throw new Error('ABORTA: a funcao lida tem mais de uma assinatura no catalogo, a conferencia nao e por nome: ' + FUNCAO);
  const tb = await vivo("select c.relname as mesa, c.relrowsecurity as rls, c.relforcerowsecurity as forca, pg_get_userbyid(c.relowner) as dono from pg_class c " +
    "join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relname = '" + MESA + "'");
  const politicas = await vivo('select q.polname as nome from pg_policy q join pg_class c on c.oid = q.polrelid join pg_namespace n on n.oid = c.relnamespace ' +
    "where n.nspname = 'public' and c.relname = '" + MESA + "' order by 1");
  const colunasVivas = await vivo('select column_name as coluna, is_nullable as anula, data_type as tipo, coalesce(column_default, \'sem padrao\') as padrao from information_schema.columns ' +
    "where table_schema = 'public' and table_name = '" + MESA + "' order by ordinal_position");
  const colunasDaPagina = colunasDaMesaNaPagina(cand.texto, MESA);
  const outorgadosDaMesa = papeisDaMesaNaPagina(cand.texto, MESA, 'GRANT');
  const revogadosDaMesa = papeisDaMesaNaPagina(cand.texto, MESA, 'REVOKE');
  const grausPedidos = unicos(revogadosDaFuncao.concat(outorgadosDaFuncao, revogadosDaMesa, outorgadosDaMesa));
  const pode = (grausPedidos.length === 0 || fn.length !== 1) ? [] : await vivo('select ' + grausPedidos.map((p) =>
    "has_function_privilege('" + guarda(p, 'nome de papel') + "', " + fn[0].oid + ", 'EXECUTE') as " + guarda(p, 'nome de papel')).join(', ') +
    ", " + grausPedidos.map((p) => "has_table_privilege('" + guarda(p, 'nome de papel') + "', '" + MESA + "', 'SELECT') as t_" + guarda(p, 'nome de papel')).join(', '));
  const eixoFuncaoBate = fn.length === 1 && pode.length === 1 && eixoDeGrausBate(pode[0] || {}, outorgadosDaFuncao, grausPedidos, '');
  const eixoMesaBate = fn.length === 1 && pode.length === 1 && eixoDeGrausBate(pode[0] || {}, outorgadosDaMesa, grausPedidos, 't_');
  formaViva = { funcao: fn, tabela: tb[0] || null, politicas_da_mesa: politicas.map((p) => String(p.nome)),
    colunas_vivas: colunasVivas.map((c) => String(c.coluna) + ':' + c.tipo + '/' + c.anula + '/' + c.padrao),
    colunas_da_pagina: colunasDaPagina, graus: pode[0] || null, papeis_conferidos: grausPedidos,
    outorgados_da_funcao_lidos_da_pagina: outorgadosDaFuncao, revogados_da_funcao_lidos_da_pagina: revogadosDaFuncao,
    outorgados_da_mesa_lidos_da_pagina: outorgadosDaMesa, revogados_da_mesa_lidos_da_pagina: revogadosDaMesa,
    eixo_funcao_bate: eixoFuncaoBate, eixo_mesa_bate: eixoMesaBate,
    graus_conferidos_porque_a_funcao_resolve: fn.length === 1 };
  const grausBatem = eixoFuncaoBate && eixoMesaBate;
  g('a_funcao_viva_tem_a_assinatura_os_graus_e_a_mesa_que_a_pagina_declara', fn.length === 1 &&
    esperados.every((a) => String(fn[0].argumentos).indexOf(a) !== -1) && sim(fn[0].definer) && grausBatem &&
    sim((tb[0] || {}).rls) === true && sim((tb[0] || {}).forca) === false && politicas.length === 0 &&
    colunasDaPagina.length > 0 && colunasDaPagina.join(',') === unicos(colunasVivas.map((c) => String(c.coluna))).join(','),
    { forma: formaViva, esperados_do_bundle: esperados, outorgados_pela_pagina: outorgadosDaFuncao,
      revogados_pela_pagina: revogadosDaFuncao, outorgados_da_mesa_pela_pagina: outorgadosDaMesa,
      eixo_funcao_bate: eixoFuncaoBate, eixo_mesa_bate: eixoMesaBate,
      argumentos_vivos: String((fn[0] || {}).argumentos || '') });
}

// --- 15 varredura de pessoal em tudo o que esta peca le e escre ---
const achados = { censo: contaPessoal(JSON.stringify(reg)), candidata: contaPessoal(cand.texto), reversao: contaPessoal(rev.texto), preflight: contaPessoal(eu.texto) };
g('nenhum_dado_pessoal_no_censo_nas_paginas_e_no_preflight', achados.censo === 0 && achados.candidata === 0 && achados.reversao === 0 && achados.preflight === 0,
  { por_documento: achados, padroes_contados: PADROES_DE_PESSOAL.length });

const fixturesSemCara = fixtures.filter((f) => !f.dispara || !f.nao_dispara).map((f) => f.nome);
g('cada_fixture_tem_positivo_e_negativo_na_mesma_corrida', fixturesSemCara.length === 0 && fixtures.length > 0,
  { fixtures: fixtures.length, sem_as_duas_caras: fixturesSemCara });

const vermelhos = portoes.filter((p) => !p.verde).map((p) => p.nome);
const verde = vermelhos.length === 0;
const saida = {
  em: new Date().toISOString(),
  instrumento: 'scripts/p258-pen08-correccao-de-portaria-preflight.mjs',
  emissor_bytes: eu.bytes, emissor_md5: eu.md5,
  modo: MODO, sufixo: SUF || '<sem sufixo>', host_prefixo: String(HOST).slice(0, 8),
  escrita_no_banco: escritasTentadas === 0, chamadas_de_escrita: escritasTentadas, consultas_de_leitura: consultasDeLeitura,
  premissa: { registo_257: REGISTO_257.slice(REPO.length + 1), em_257: reg.em, emissor_257: reg.emissor_bytes + '/' + String(reg.emissor_md5).slice(0, 12),
    bundle_lido_pelo_censo: reg.bundle.nome + ' ' + reg.bundle.bytes + '/' + String(reg.bundle.md5).slice(0, 12) },
  ficheiros: { candidata: FICHEIROS.candidata.slice(REPO.length + 1), reversao: FICHEIROS.reversao.slice(REPO.length + 1) },
  identidade_das_fichas: { candidata: cand.bytes + '/' + cand.md5.slice(0, 12), reversao: rev.bytes + '/' + rev.md5.slice(0, 12), censo: bytes257.length + '/' + md5(bytes257).slice(0, 12) },
  objetos: { funcao: FUNCAO, mesa: MESA, mesa_da_portaria: PORTARIA, mesa_da_auditoria_da_casa: AUDITO, vivo: vivo0[0] },
  contrato: { pagina: assPagina, bundle: esperados, limites_pagina: limPagina, limites_bundle: limCenso,
    rotulos_pagina_mesa: rotulosDaPagina.mesa, rotulos_pagina_corpo: rotulosDaPagina.corpo, rotulos_censo: rotulosCenso,
    rotulos_vivos: rotulosVivos, restricao_viva: (checkDeEstado || {}).nome || '<nenhuma>', carimbo: tipoVivo },
  porta_do_corpo: { politica_viva: politicaViva.nome, papel_excluido: exclusao, ajuda_de_escopo: escopo,
    ajuda_do_papel: ajudaDoPapel, aridades: chamadaComArgumentos(cb, escopo), bypass_dos_papeis: bypassVivo.map((r) => String(r.papel) + '=' + r.bypass) },
  forma_da_casa: { rls_das_mesas: rlsCasa.map((r) => String(r.mesa) + '{rls=' + r.rls + ',forca=' + r.forca + ',dono=' + r.dono + '}'),
    politica_escrita: politicaNaPagina, forca_escrita: forcaNaPagina },
  graus: { grants_que_citam_anon: grantsDeAnon, revogados_da_funcao: revogadosDaFuncao, outorgados_da_funcao: outorgadosDaFuncao,
    anon_executa_no_censo: reg.grau_de_anon_em_funcoes.com_execute_anon },
  forma_viva: formaViva,
  esperado_depois_de_aplicar: { ocorrencias_da_funcao: 1, mesa_existe: true, politicas_da_mesa: 0, anon_a_executar_a_funcao: false,
    natureza: 'previsao derivada da pagina, nao medicao - a conferencia re-corre esta peca em modo --reversao com nome novo' },
  portoes: portoes.length, portoes_lidos: portoes, falhas: vermelhos.length, vermelhos, fixtures,
  o_que_prova: 'a candidata cria exactamente os dois objetos que o censo declarou inexistentes, com a assinatura que o bundle chama, o vocabulario do check vivo, os limites do markup e o carimbo das mesas vivas; a porta do corpo e o predicado vivo da politica de update, com a ajuda de escopo chamada de um argumento e as duas ajudas existentes no esquema lido; a forma do RLS e a das mesas tocadas; o dono da funcao bypassa o RLS, por isso a porta nao pode ser so politica; nenhum grau sai para o anon e as revogacoes por nome pagam o default medido; no modo reversao os graus do vivo batem em dois eixos separados, cada um julgado pela lista que a pagina declara para o seu objeto (a funcao e a mesa), e as duas listas sao persistidas com o veredicto de cada eixo; a reversao abandona os mesmos dois objetos e nao cria nada; as duas paginas tem transacao, prazos e nenhuma frase fora das familias; nenhum dado pessoal em nenhum dos quatro documentos; nenhuma chamada de escrita sai desta peca.',
  o_que_NAO_prova: 'que o banco esteja assim no instante de aplicar - a premissa e do momento desta corrida; o que o produto quer quando nao ha linha de frequencia no dia nem quando o estado ja e o pedido (as duas recusas sao escolha minha, nomeadas na pagina); o efeito no browser, que e o criterio de fecho da linha; nem a decisao de expor o historico a leitura, que nao tem caminho no bundle e por isso nao tem politica.',
  o_que_este_verde_nao_autoriza: ['aplicar este DDL', 'publicar', 'escrever no banco', 'mint ou rotacao de credenciais', 'git push'],
  conclusao: verde ? 'P258_PEN08_PREFLIGHT_VERDE_' + MODO.toUpperCase() + ' ' + portoes.length + '/0'
    : 'P258_PEN08_PREFLIGHT_VERMELHO_' + vermelhos.length + '_' + MODO.toUpperCase(),
};
const texto = JSON.stringify(saida, null, 2);
const vermelhosSemCausa = portoes.filter((p) => !p.verde && (p.detalhe === undefined || p.detalhe === null)).map((p) => p.nome);
if (!verde && vermelhosSemCausa.length > 0) throw new Error('ABORTA: vermelho sem causa persistida: ' + vermelhosSemCausa.join(','));
if (existsSync(OUT)) throw new Error('ABORTA: o registo ja existe, nao se escreve por cima: ' + OUT + '. De um P258_SUF novo.');
writeFileSync(OUT, texto);
if (!verde) {
  const VER = OUT.replace(/\.json$/, '-VERMELHO.json');
  if (existsSync(VER)) throw new Error('ABORTA: a copia VERMELHO ja existe em ' + VER);
  writeFileSync(VER, texto);
  console.log('P258_VERMELHO_portoes=' + JSON.stringify(vermelhos));
  console.log(saida.conclusao + ' registo=' + OUT);
  process.exit(1);
}
console.log(saida.conclusao + ' portoes=' + portoes.length + ' falhas=0 fixtures=' + fixtures.length + ' leitura=' + consultasDeLeitura + ' escrita=' + escritasTentadas + ' registo=' + OUT);
console.log('objetos=' + FUNCAO + '/' + MESA + ' portaria=' + PORTARIA + ' vivo=' + JSON.stringify(vivo0[0]));
console.log('rotulos_pagina=' + rotulosDaPagina.mesa.join(',') + '/' + rotulosDaPagina.corpo.join(',') + ' vivo=' + rotulosVivos.join(',') + ' limites=' + JSON.stringify(limPagina));
console.log('porta=' + escopo + '(' + chamadaComArgumentos(cb, escopo).join(',') + ') + ' + ajudaDoPapel + ' exclui=' + exclusao + ' bypass=' + bypassVivo.map((r) => String(r.papel) + ':' + r.bypass).join(','));
console.log('rls_da_casa=' + rlsCasa.map((r) => String(r.mesa) + ':' + r.rls + '/' + r.forca).join(' ') + ' grants_anon=' + grantsDeAnon.length + ' revogados=' + revogadosDaFuncao.join(','));
process.exit(0);
