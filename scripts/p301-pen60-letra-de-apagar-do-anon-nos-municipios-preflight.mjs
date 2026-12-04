// P301-PEN-60 - preflight da candidata `p300-pen60-letra-de-apagar-do-anon-nos-municipios-ddl-candidata.sql` (SO LEITURA).
// porque: a linha PEN-60 foi separada em duas metades - o historico, que a PEN-57 ja fechou com a pagina p297, e a
// mesa dos municipios, que e o que esta pagina julga. Nenhuma leitura de memoria diz se o estado de agora ainda e o
// medido em 02/12 pelo campo `camadas_de_fecho` do registo da PEN-59, por isso esta peca confere cinco coisas:
// (i) que a procedencia citada pela ficha vive no registo do p291 e que o produtor dela no disco tem a mesma pegada,
// e que e aquele registo que mede `anon_com_grau=true` com `anon_pode_apagar=false` na mesa dos municipios;
// (ii) que a outra metade ja se fechou por peca - o registo do aplicador p299 e as duas mesas da familia sem grau
// nenhum de `anon` na leitura de hoje - e que os dois instantes ficam escritos sem serem harmonizados;
// (iii) que o catalogo vivo de agora tem a ACL crua, os graus por papel, as tres politicas, os saltadores e os zero
// gatilhos que a ficha cita, julgado por modo (candidata = a letra `d` presente entre as oito; reversao = a letra
// retirada e as outras sete intactas), com a ACL de antes lida da pagina de reversao e nao dactilografada aqui;
// (iv) que a mesa esta hoje ao alcance duma requisicao anonima ao ar - a celula viva do registo mais recente da
// matriz anonima - porque e isso que torna o privilegio relevante; e que a peca nao lhe toca no SELECT, pelo que a
// conferncia depois de aplicar tem de dar a mesma classe de resposta;
// (v) de onde vem o grau (as linhas de `pg_default_acl` do esquema com `anon=`) e que esta pagina nao toca nesse
// default, nem nas outras sete letras, nem em nenhuma outra mesa.
// modos: --candidata (default) = o banco ainda da a letra de apagamento ao anon; --reversao = a candidata ja foi
// aplicada e precisa de P301_ESTADO_ANTES com o caminho do registo da cara candidata, para a ACL de antes ser
// pinada por artefacto e nao por memoria. Sem aplicacao, o modo --reversao rebate com um vermelho legivel.
// nada escreve no banco: toda consulta e select e a peca conta-as; o unico ficheiro escrito e o registo em evidence/.
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { DIR, sql } from 'file:///C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta/scripts/c2-lib.mjs';

const REPO = DIR;
const SUF = process.env.P301_SUF;
if (!SUF) throw new Error('ABORTA: P301_SUF e obrigatorio, o registo nao se escreve por cima');
if (!/^[a-z0-9]+$/.test(String(SUF))) throw new Error('ABORTA: P301_SUF fora da gramatica de sufixo: ' + String(SUF).slice(0, 24));
const MODO = process.argv.includes('--reversao') ? 'reversao' : 'candidata';
const SELF = process.env.P301_SELFTESTE === '1';
const F_ESTADO_ANTES = process.env.P301_ESTADO_ANTES || null;
const t0 = Date.now();
const MESA = 'public.bfr_municipalities';
const NOME_DA_MESA = 'bfr_municipalities';
const MESA_DA_CONCESSAO = 'bfr_municipal_access_grants';
const MESA_DO_HISTORICO = 'bfr_municipal_grant_history';
const MESAS_DA_FAMILIA = [MESA_DA_CONCESSAO, MESA_DO_HISTORICO, NOME_DA_MESA];
const PAPEL = 'anon';
const GRAUS = ['DELETE', 'INSERT', 'MAINTAIN', 'REFERENCES', 'SELECT', 'TRIGGER', 'TRUNCATE', 'UPDATE'];
const LETRA_DE_APAGAR = 'DELETE';
const LETRA_CRUA_DE_APAGAR = 'd';
const LETRA_DE_TRUNCAR = 'D';
const CRUAS = { SELECT: 'r', UPDATE: 'w', INSERT: 'a', DELETE: 'd', TRUNCATE: 'D', REFERENCES: 'x', TRIGGER: 't', MAINTAIN: 'm' };
const RESTANTES = GRAUS.filter((x) => x !== LETRA_DE_APAGAR);
const POLITICAS = ['bfr_municipalities_insert', 'bfr_municipalities_read', 'bfr_municipalities_update'];
const SALTADORES_NA_MESA = ['postgres', 'service_role'];
const PAPEIS_COM_GRAUS = ['anon', 'authenticated', 'postgres', 'service_role'];
const FICHAS = {
  candidata: REPO + '/scripts/p300-pen60-letra-de-apagar-do-anon-nos-municipios-ddl-candidata.sql',
  reversao: REPO + '/scripts/p300-pen60-letra-de-apagar-do-anon-nos-municipios-ddl-reversao.sql',
  preflight: REPO + '/scripts/p301-pen60-letra-de-apagar-do-anon-nos-municipios-preflight.mjs',
  procedencia: REPO + '/evidence/p291-pen59-limpeza-preflight-sm176a.json',
  produtor: REPO + '/scripts/p291-pen59-limpeza-preflight.mjs',
  fonte: REPO + '/app/index.html',
};
const VEREDICTO_DE_PROCEDENCIA = '19/0';
const VEREDICTO_DA_METADE = /^P299_DDL_APLICADA_E_CONFERIDA PEN-57$/;
const PADRAO_DA_METADE = /^p299-pen57-aplica-aplicacao-.*\.json$/;
const PADRAO_DA_MATRIZ = /^p273-matriz-anonima-sec13-.*\.json$/;
const PADRAO_DO_VERDE = / \d+\/0$/;
const OUT = REPO + '/evidence/p301-pen60-' + (SELF ? 'selfteste-' : 'preflight-' + MODO + '-') + SUF + '.json';
const ASPA = String.fromCharCode(39);
const md5 = (b) => createHash('md5').update(b).digest('hex');
const leVerdadeiro = (v) => v === true || String(v) === 't';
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
const LICITOS = /^(BEGIN|COMMIT|SET LOCAL|REVOKE|GRANT|NOTIFY)\b/i;
const PROIBIDOS = /\b(ALTER TABLE|CREATE TABLE|DROP |INSERT INTO|UPDATE\s+\w+\s+SET\b|DELETE FROM|TRUNCATE\s+["a-z0-9_]|ALTER ROLE|ALTER DEFAULT|OWNER TO|RESET\b)/i;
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
const ordemDosGraus = (texto) => {
  const re = /^\s*(REVOKE|GRANT)\b/gim;
  const vistos = [];
  let m;
  while ((m = re.exec(String(texto)))) vistos.push(m[1].toUpperCase());
  return vistos;
};
const grausDaFrase = (texto, verbo) => {
  const alvo = frases(texto).filter((s) => new RegExp('^' + verbo + '\\b', 'i').test(s));
  if (alvo.length !== 1) return { frases: alvo.length, graus: [], tabela: null, papel: null };
  const m = /^(REVOKE|GRANT)\s+([a-z, ]+?)\s+ON\s+([a-z0-9_.]+)\s+(FROM|TO)\s+([a-z_]+)$/i.exec(alvo[0]);
  if (!m) return { frases: 1, graus: [], tabela: null, papel: null };
  return { frases: 1, graus: m[2].split(',').map((x) => normal(x).toUpperCase()).sort(), tabela: m[3], papel: m[5] };
};
const PADROES_DE_PESSOAL = [
  /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/,
  /\b\d{11}\b/,
  /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/,
  /(?:password|senha|apikey|api_key)\s*[:=]\s*['"][^'"]{6,}['"]/i,
];
const contaPessoal = (texto) => PADROES_DE_PESSOAL.map((p) => (String(texto).match(new RegExp(p.source, 'g')) || []).length).reduce((a, b) => a + b, 0);
function posicoesDe(texto, agulha) {
  const t = String(texto);
  const out = [];
  for (let i = t.indexOf(agulha); i >= 0; i = t.indexOf(agulha, i + agulha.length)) out.push(i);
  return out;
}
const aclSemPapel = (acl, papel) => '{' + String(acl).slice(1, -1).split(',').filter((x) => !x.startsWith(papel + '=')).join(',') + '}';
// os tres leitores novos desta peca sao funcoes puras, com fixture dos dois sentidos: mapear grau para letra crua,
// subtrair letras e reescrever a entrada dum papel sem a letra. O ponto que tem de ser provado e que apagamento
// (minuscula) e truncamento (maiuscula) nao se confundem, porque a letra da ficha e uma so.
const letraCrua = (grau) => {
  const c = CRUAS[String(grau).toUpperCase()];
  return c === undefined ? null : c;
};
const letrasRestantes = (todas, retiradas) => (todas || []).filter((x) => (retiradas || []).indexOf(x) < 0);
const aclTiraLetra = (acl, papel, letra) => '{' + String(acl).slice(1, -1).split(',').map((entrada) => {
  if (!entrada.startsWith(papel + '=')) return entrada;
  const m = /^([a-z_0-9]+)=([a-zA-Z]*)\/(.+)$/.exec(entrada);
  if (!m) return entrada;
  const cruas = m[2].split('').filter((c) => c !== letra);
  return cruas.length ? m[1] + '=' + cruas.join('') + '/' + m[3] : null;
}).filter((x) => x !== null).join(',') + '}';
const defaultComPapel = (linhas, papel) => (linhas || []).filter((l) => String(l.clase) === 'r' && String(l.acl || '').indexOf(papel + '=') >= 0);
const filtraSaltadores = (papeis, bypass) => (papeis || []).filter((p) => (bypass || []).indexOf(p) >= 0).sort();
const gatilhosDaMesa = (linhas, mesa) => unicos((linhas || []).filter((t) => String(t.mesa) === mesa).map((t) => t.nome + '=' + t.evento));
const grausDePapelPorMesa = (linhas, papel) => {
  const acc = {};
  for (const m of MESAS_DA_FAMILIA) acc[m] = [];
  for (const l of linhas || []) {
    const mesa = String(l.mesa);
    if (!(mesa in acc)) continue;
    if (String(l.papel) !== papel) continue;
    if (acc[mesa].indexOf(String(l.grau)) < 0) acc[mesa].push(String(l.grau));
  }
  for (const m of MESAS_DA_FAMILIA) acc[m].sort();
  return acc;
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
// --- o registo pinado da face de antes, julgado parte a parte ---
// A face reversao nao inventa a ACL de antes: herda-a do registo verde da cara candidata. A identidade do emissor
// nao pode exigir "bate com os bytes de agora", porque uma pagina de leitura evolui e o instante anterior fica
// registado com a pegada do instrumento que o mediu (o verde de um portao vale no instante em que e tirado). O que
// torna duas corridas comparaveis e medido aqui por partes: a familia do nome, o modo, o veredito verde sem
// vermelhos nem fixture rota, zero escritas, o emissor que o proprio registo declara, as duas paginas de SQL ainda
// intactas e o mesmo conjunto de portoes que esta pagina declara no seu fonte. A divergencia de bytes do emissor
// escreve-se no registo em vez de se harmonizar.
const FAMILIA_DO_PIN = /^p301-pen60-preflight-candidata-[a-z0-9]+\.json$/;
const nomesDosPortoesDoFonte = (texto) => {
  const l = unicos(String(texto).split('\n').filter((x) => /^\s*g\('/.test(x)).map((x) => String(/^\s*g\('([A-Za-z0-9_]+)'/.exec(x)[1])));
  if (l.length === 0) throw new Error('ABORTA: esta pagina nao declara os seus portoes por nome no fonte');
  return l;
};
const pinoDeAntes = (reg, caminhoPinado, emissorNoDisco, fichasNoDisco, portoesDoFonte) => {
  if (!reg || typeof reg !== 'object' || !caminhoPinado) return { ramificado: false, partes: { registo_ausente: true }, verde: false };
  const nome = String(caminhoPinado).replace(/\\/g, '/').split('/').pop();
  const fichas = reg.fichas || {};
  const partes = {
    nome_na_familia_da_candidata: FAMILIA_DO_PIN.test(nome),
    modo_bate: String(reg.modo) === 'candidata',
    veredito_verde_da_candidata: String(reg.veredito || '').indexOf('P301_PREFLIGHT_CANDIDATA ') === 0 && PADRAO_DO_VERDE.test(String(reg.veredito)),
    sem_vermelhos: Array.isArray(reg.vermelhos) && reg.vermelhos.length === 0,
    sem_fixture_rota: !!(reg.fixtures && Array.isArray(reg.fixtures.rota) && reg.fixtures.rota.length === 0),
    escritas_zero: Number(reg.chamadas_de_escrita) === 0,
    emissor_autodeclarado_bate: String(reg.emissor_md5) === String((fichas.preflight || {}).md5) && Number(reg.emissor_bytes) === Number((fichas.preflight || {}).bytes),
    paginas_de_sql_batem_com_o_disco: ['candidata', 'reversao'].every((k) => String((fichas[k] || {}).md5) === String((fichasNoDisco[k] || {}).md5) && Number((fichas[k] || {}).bytes) === Number((fichasNoDisco[k] || {}).bytes)),
    portoes_comparaveis_com_esta_pagina: JSON.stringify(unicos((reg.portoes || []).map((p) => String(p.nome)))) === JSON.stringify(unicos(portoesDoFonte)),
    catalogo_com_acl: !!(reg.catalogo && typeof reg.catalogo.acl_crua === 'string'),
    emissor_bate_com_o_disco: String(reg.emissor_md5) === String((emissorNoDisco || {}).md5) && Number(reg.emissor_bytes) === Number((emissorNoDisco || {}).bytes),
  };
  const exigiveis = Object.keys(partes).filter((k) => k !== 'emissor_bate_com_o_disco');
  return { ramificado: true, partes, exigiveis, verde: exigiveis.every((k) => partes[k] === true), vermelhos_das_partes: exigiveis.filter((k) => partes[k] !== true), emissor_no_disco: { caminho: (emissorNoDisco || {}).caminho, md5: (emissorNoDisco || {}).md5, bytes: (emissorNoDisco || {}).bytes }, emissor_no_registro: { md5: reg.emissor_md5, bytes: reg.emissor_bytes }, divergencia_do_emissor: partes.emissor_bate_com_o_disco === false };
};

const fixtures = [];
const g = (nome, verde, detalhe) => {
  if (detalhe === undefined) throw new Error('ABORTA: portao sem causa detalhada: ' + nome);
  portoes.push({ nome, verde: !!verde, detalhe });
};
const fx = (nome, dispara, naoDispara) => fixtures.push({ nome, dispara: !!dispara, nao_dispara: !!naoDispara });

// --- os leitores provam-se em execucao, com a cara positiva e a negativa na mesma corrida ---
const AMOSTRA = [
  '-- x',
  '-- MEDIDA: mesas_alvo=1 graus_de_anon=8 graus_retirados=1',
  '-- NOMES: graus_retirados=DELETE saltadores=postgres',
  'BEGIN;',
  'SET LOCAL statement_timeout = ' + lit('120s') + ';',
  'REVOKE DELETE ON ' + MESA + ' FROM anon;',
  'NOTIFY pgrst, ' + lit('reload schema') + ';',
  'COMMIT;',
].join('\n');
const ACL_AMOSTRA = '{postgres=arwdDxtm/postgres,anon=arwdDxtm/postgres,authenticated=arwdDxtm/postgres,service_role=arwdDxtm/postgres}';
fx('a_ficha_le_as_cifras_e_recusa_valor_que_nao_e_inteiro',
  (() => { try { medidaDaFicha('-- MEDIDA: a=quatro'); return false; } catch (e) { return /ABORTA/.test(String(e.message)); } })(),
  medidaDaFicha(AMOSTRA).mesas_alvo === 1 && medidaDaFicha(AMOSTRA).graus_retirados === 1);
fx('os_nomes_partem_se_mantem_as_listas_ordenadas',
  nomesDaFicha(AMOSTRA).graus_retirados.join(',') === 'DELETE',
  nomesDaFicha(AMOSTRA).saltadores.join(',') === 'postgres');
fx('o_corte_de_frases_nao_parte_no_ponto_e_virgula_que_vive_dentro_de_aspas',
  frases(AMOSTRA).length === 5,
  frases('COMMENT ON COLUMN public.profiles.role IS ' + lit('a;b') + ';').length === 1);
fx('os_verbos_proibidos_pegam_o_comando_truncate_e_nao_o_grau_truncate_da_revogacao',
  verbosProibidos('TRUNCATE ' + MESA + ';').length === 1 && verbosProibidos('ALTER TABLE ' + MESA + ' OWNER TO postgres;').length === 1,
  verbosProibidos('REVOKE DELETE, TRUNCATE, UPDATE ON ' + MESA + ' FROM anon;').length === 0);
fx('a_lista_de_licitos_recusa_um_create_function_e_aceita_a_amostra',
  foraDosLicitos('CREATE OR REPLACE FUNCTION public.f() RETURNS int AS $fn$ SELECT 1 $fn$;').length === 1,
  foraDosLicitos(AMOSTRA).length === 0);
fx('a_ordem_dos_graus_chumba_a_pagina_que_da_o_grau_antes_de_o_retirar',
  ordemDosGraus('GRANT DELETE ON ' + MESA + ' TO anon;\nREVOKE DELETE ON ' + MESA + ' FROM anon;').join(',') !== 'REVOKE',
  ordemDosGraus('REVOKE DELETE ON ' + MESA + ' FROM anon;').join(',') === 'REVOKE');
fx('a_frase_de_graus_le_lista_alvo_e_papel_e_chumba_verbo_ou_mesa_trocada',
  (() => { const r = grausDaFrase('REVOKE DELETE ON ' + MESA + ' FROM anon;', 'REVOKE'); return r.frases === 1 && r.graus.join(',') === 'DELETE' && r.tabela === MESA && r.papel === 'anon'; })(),
  grausDaFrase('REVOKE DELETE ON public.outra_mesa FROM anon;', 'REVOKE').tabela !== MESA && grausDaFrase('REVOKE DELETE ON ' + MESA + ' TO anon;', 'GRANT').frases === 0);
fx('o_mapa_de_letras_nao_confunde_apagamento_com_truncamento',
  letraCrua('DELETE') === LETRA_CRUA_DE_APAGAR && letraCrua('TRUNCATE') === LETRA_DE_TRUNCAR,
  letraCrua('APAGAR') === null && letraCrua('') === null);
fx('a_subtraccao_de_letras_tira_somente_a_nomeada_e_preserva_as_outras_sete',
  letrasRestantes(GRAUS, [LETRA_DE_APAGAR]).join(',') === RESTANTES.join(',') && letrasRestantes(GRAUS, [LETRA_DE_APAGAR]).length === 7,
  letrasRestantes(GRAUS, GRAUS).length === 0 && letrasRestantes(GRAUS, []).length === 8);
fx('a_acl_nova_e_a_entrada_do_papel_sem_a_letra_minuscula_e_o_resto_intacto',
  aclTiraLetra(ACL_AMOSTRA, PAPEL, LETRA_CRUA_DE_APAGAR) === '{postgres=arwdDxtm/postgres,anon=arwDxtm/postgres,authenticated=arwdDxtm/postgres,service_role=arwdDxtm/postgres}',
  aclTiraLetra(ACL_AMOSTRA, PAPEL, LETRA_DE_TRUNCAR) !== aclTiraLetra(ACL_AMOSTRA, PAPEL, LETRA_CRUA_DE_APAGAR) &&
    aclTiraLetra(ACL_AMOSTRA, 'service_role', LETRA_CRUA_DE_APAGAR) !== ACL_AMOSTRA &&
    aclSemPapel(ACL_AMOSTRA, PAPEL).indexOf(PAPEL + '=') < 0);
fx('o_contador_de_default_pega_a_classe_r_com_o_papel_e_recusa_as_outras_classes',
  defaultComPapel([{ clase: 'r', acl: '{anon=a/postgres}' }, { clase: 'f', acl: '{anon=X/postgres}' }, { clase: 'S', acl: '{anon=r/postgres}' }], PAPEL).length === 1,
  defaultComPapel([{ clase: 'r', acl: '{authenticated=a/postgres}' }, { clase: 'r', acl: '{postgres=a/postgres}' }], PAPEL).length === 0);
fx('a_interseccao_dos_saltadores_nunca_inventa_um_papel_fora_da_lista',
  filtraSaltadores(['service_role', 'postgres', 'authenticated'], ['postgres', 'service_role', 'supabase_admin']).join(',') === 'postgres,service_role',
  filtraSaltadores(['anon', 'authenticated'], ['postgres', 'service_role']).length === 0);
fx('o_gatilho_le_so_por_mesa_e_nao_confunde_a_mesa_dos_graus_com_a_das_concessoes',
  gatilhosDaMesa([{ mesa: MESA_DA_CONCESSAO, nome: 'bfr_trg_municipal_grant_history', evento: 'DELETE' }, { mesa: NOME_DA_MESA, nome: 'outro', evento: 'INSERT' }], NOME_DA_MESA).join(',') === 'outro=INSERT',
  gatilhosDaMesa([{ mesa: MESA_DA_CONCESSAO, nome: 'bfr_trg_municipal_grant_history', evento: 'DELETE' }], NOME_DA_MESA).length === 0);
fx('o_censo_da_familia_devolve_as_tres_mesas_mesmo_quando_um_papel_nao_tem_grau',
  (() => { const r = grausDePapelPorMesa([{ mesa: NOME_DA_MESA, papel: PAPEL, grau: 'DELETE' }, { mesa: NOME_DA_MESA, papel: PAPEL, grau: 'SELECT' }], PAPEL); return Object.keys(r).length === 3 && r[NOME_DA_MESA].join(',') === 'DELETE,SELECT' && r[MESA_DO_HISTORICO].length === 0; })(),
  grausDePapelPorMesa([{ mesa: 'outra_tabela', papel: PAPEL, grau: 'SELECT' }], PAPEL)[NOME_DA_MESA].length === 0);

// --- o pino da face de antes prova-se nos dois mundos em que ele e legitimo: o do aplicador, em que o ---
// --- instrumento em disco e o mesmo que escreveu o registo pinado, e o da conferencia re-tirada depois de ---
// --- esta pagina ter mudado, em que a pegada diverge mas o conjunto de portoes e o das fichas nao ---
const PaginaDoFonte = ler(FICHAS.preflight);
const PORTOES_AMOSTRA = nomesDosPortoesDoFonte(PaginaDoFonte.texto);
const FICHAS_AMOSTRA = { candidata: { md5: 'c'.repeat(32), bytes: 6457 }, reversao: { md5: 'v'.repeat(32), bytes: 1956 } };
const EMISSOR_AMOSTRA = { caminho: FICHAS.preflight, md5: 'e'.repeat(32), bytes: PaginaDoFonte.bytes };
const pinoAmostra = (mu) => Object.assign({
  modo: 'candidata', veredito: 'P301_PREFLIGHT_CANDIDATA 17/0', vermelhos: [], fixtures: { total: 14, rota: [] },
  chamadas_de_escrita: 0, emissor_md5: EMISSOR_AMOSTRA.md5, emissor_bytes: EMISSOR_AMOSTRA.bytes,
  portoes: PORTOES_AMOSTRA.map((nome) => ({ nome, verde: true })), catalogo: { acl_crua: ACL_AMOSTRA },
  fichas: {
    preflight: { caminho: EMISSOR_AMOSTRA.caminho, md5: EMISSOR_AMOSTRA.md5, bytes: EMISSOR_AMOSTRA.bytes },
    candidata: { caminho: FICHAS.candidata, md5: FICHAS_AMOSTRA.candidata.md5, bytes: FICHAS_AMOSTRA.candidata.bytes },
    reversao: { caminho: FICHAS.reversao, md5: FICHAS_AMOSTRA.reversao.md5, bytes: FICHAS_AMOSTRA.reversao.bytes },
  },
}, mu || {});
const pinoDeEmissorAnterior = () => {
  const r = pinoAmostra();
  r.emissor_md5 = 'o'.repeat(32);
  r.emissor_bytes = 44000;
  r.fichas.preflight = { caminho: r.fichas.preflight.caminho, md5: 'o'.repeat(32), bytes: 44000 };
  return r;
};
const correPino = (reg, caminho) => pinoDeAntes(reg === undefined ? pinoAmostra() : reg, caminho === undefined ? 'evidence/p301-pen60-preflight-candidata-abc1.json' : caminho, EMISSOR_AMOSTRA, FICHAS_AMOSTRA, PORTOES_AMOSTRA);
fx('o_pino_da_face_de_antes_pega_o_registro_verde_e_recusa_as_caras_trocadas',
  correPino().verde === true && correPino().ramificado === true && correPino().vermelhos_das_partes.length === 0,
  [Object.assign(pinoAmostra(), { modo: 'reversao' }), Object.assign(pinoAmostra(), { veredito: 'P301_PREFLIGHT_CANDIDATA 17/1', vermelhos: ['um_portao'] }), Object.assign(pinoAmostra(), { chamadas_de_escrita: 1 }), Object.assign(pinoAmostra(), { fixtures: { total: 14, rota: ['um_leitor'] } })].every((r) => correPino(r).verde === false) &&
    correPino(pinoAmostra(), 'evidence/p301-pen60-preflight-reversao-abc1.json').verde === false &&
    correPino(null).verde === false && correPino(pinoAmostra(), null).verde === false);
fx('o_pino_de_um_emissor_anterior_e_verde_com_a_divergencia_escrita',
  correPino(pinoDeEmissorAnterior()).verde === true && correPino(pinoDeEmissorAnterior()).partes.emissor_bate_com_o_disco === false && correPino(pinoDeEmissorAnterior()).divergencia_do_emissor === true,
  correPino(Object.assign(pinoAmostra(), { emissor_md5: 'x'.repeat(32) })).verde === false &&
    correPino(Object.assign(pinoAmostra(), { portoes: PORTOES_AMOSTRA.slice(0, PORTOES_AMOSTRA.length - 1).map((nome) => ({ nome, verde: true })) })).verde === false &&
    correPino(Object.assign(pinoAmostra(), { fichas: Object.assign({}, pinoAmostra().fichas, { candidata: { caminho: FICHAS.candidata, md5: 'z'.repeat(32), bytes: 6457 } }) })).verde === false &&
    correPino(Object.assign(pinoAmostra(), { catalogo: {} })).verde === false);
fx('o_padrao_do_verde_bate_na_cifra_do_portao_e_chumba_na_volta_vermelha',
  PADRAO_DO_VERDE.test('P301_PREFLIGHT_CANDIDATA 17/0') === true && PADRAO_DO_VERDE.test('P301_PREFLIGHT_REVERSAO 18/0') === true,
  PADRAO_DO_VERDE.test('P301_PREFLIGHT_REVERSAO 17/1') === false && PADRAO_DO_VERDE.test('P301_PREFLIGHT_CANDIDATA') === false && / 0$/.test('P301_PREFLIGHT_CANDIDATA 17/0') === false);
fx('o_leitor_de_portoes_do_fonte_ve_caixa_alta_recusa_fonte_sem_portoes',
  nomesDosPortoesDoFonte("g('a_mesa_fica_no_SELECT',\n  true, {});\ng('outro_portao',\n  true, {});\n").join(',') === 'a_mesa_fica_no_SELECT,outro_portao' && PORTOES_AMOSTRA.length >= 10 && new Set(PORTOES_AMOSTRA).size === PORTOES_AMOSTRA.length,
  (() => { try { nomesDosPortoesDoFonte('const x = 1;\nSELECT 1;\n'); return false; } catch (e) { return /ABORTA/.test(String(e.message)); } })());

// o selfteste e a cara dos leitores: corre sem banco e sem catalogo, por isso rebate antes das consultas.
if (SELF) {
  const rotaFx = fixtures.filter((f) => !f.dispara || !f.nao_dispara).map((f) => f.nome);
  const aqui = readFileSync(FICHAS.preflight);
  const reg = {
    tipo: 'selfteste',
    veredito: 'P301_SELFTESTE ' + fixtures.length + '/' + rotaFx.length,
    em: new Date().toISOString(),
    msd: Date.now() - t0,
    emissor_bytes: aqui.length,
    emissor_md5: md5(aqui),
    o_que_prova: 'que cada leitor da ficha (MEDIDA, NOMES, corte de frases por aspa, verbos licitos e proibidos com o grau TRUNCATE dentro da REVOKE e o ALTER DEFAULT proibido, a frase de grau com lista de uma letra, mesa e papel, o mapa grau-letra crua, a subtraccao de letras, a ACL sem a letra e sem o papel, o contador de default por classe, a interseccao dos saltadores, o gatilho por mesa e o censo da familia com lista vazia) tem cara positiva e negativa na mesma corrida',
    o_que_NAO_prova: 'nada sobre o catalogo vivo nem sobre o fonte do repo: o selfteste nao corre consultas, e o portao que julga o banco e o modo esta na corrida de medida',
    fixtures,
    rota: rotaFx,
  };
  writeFileSync(OUT, JSON.stringify(reg, null, 1) + '\n', 'utf8');
  console.log(reg.veredito + (rotaFx.length ? ' [' + rotaFx.join(',') + ']' : ''));
  console.log('P301_REGISTO_ESCRITO ' + OUT + ' ' + Buffer.byteLength(JSON.stringify(reg, null, 1) + '\n', 'utf8') + ' B');
  process.exit(rotaFx.length ? 1 : 0);
}

// --- a procedencia: a cifra citada tem de viver no artefacto que a produz ---
const reg291 = JSON.parse(ler(FICHAS.procedencia).texto);
const produtor = ler(FICHAS.produtor);
const camadas = Array.isArray(reg291.banco && reg291.banco.camadas_de_fecho) ? reg291.banco.camadas_de_fecho : null;
if (!camadas) throw new Error('ABORTA: o registo da procedencia nao tem banco.camadas_de_fecho - a lacuna nao se supoe');
const camadaDaMesa = camadas.find((x) => String(x.mesa) === NOME_DA_MESA) || null;
const camadaDoHistorico = camadas.find((x) => String(x.mesa) === MESA_DO_HISTORICO) || null;
const camadaDasConcessoes = camadas.find((x) => String(x.mesa) === MESA_DA_CONCESSAO) || null;
if (!camadaDaMesa || !camadaDoHistorico || !camadaDasConcessoes) throw new Error('ABORTA: as tres mesas da familia nao estao todas na procedencia de 02/12');
const reg299familia = readdirSync(REPO + '/evidence').filter((f) => PADRAO_DA_METADE.test(f))
  .map((f) => ({ ficheiro: f, mtime: statSync(REPO + '/evidence/' + f).mtimeMs }))
  .sort((a, b) => a.mtime - b.mtime || (a.ficheiro < b.ficheiro ? -1 : 1));
if (!reg299familia.length) throw new Error('ABORTA: nao ha registo do aplicador da PEN-57 em evidence/ - a metade fechada nao se supoe');
const reg299escolhido = reg299familia[reg299familia.length - 1];
const reg299 = JSON.parse(ler(REPO + '/evidence/' + reg299escolhido.ficheiro).texto);
if (!reg299.programa || !existsSync(REPO + '/' + reg299.programa)) throw new Error('ABORTA: o registo da metade nao declara um programa legivel em disco: ' + String(reg299.programa));
const produtorDaMetade = ler(REPO + '/' + reg299.programa);
const p273familia = readdirSync(REPO + '/evidence').filter((f) => PADRAO_DA_MATRIZ.test(f))
  .map((f) => ({ ficheiro: f, mtime: statSync(REPO + '/evidence/' + f).mtimeMs }))
  .sort((a, b) => a.mtime - b.mtime || (a.ficheiro < b.ficheiro ? -1 : 1));
if (!p273familia.length) throw new Error('ABORTA: nao ha nenhum registo da matriz anonima em evidence/ - a superficie do ar nao se supoe');
const p273escolhido = p273familia[p273familia.length - 1];
const reg273 = JSON.parse(ler(REPO + '/evidence/' + p273escolhido.ficheiro).texto);
const celulaDaMesa = (reg273.celulas || []).find((c) => String(c.id) === 'tabela:' + NOME_DA_MESA) || null;
if (!reg273.instrumento || !reg273.instrumento.ficheiro || !existsSync(REPO + '/' + reg273.instrumento.ficheiro)) throw new Error('ABORTA: o registo da matriz nao declara um instrumento legivel em disco');
const produtorDaMatriz = ler(REPO + '/' + reg273.instrumento.ficheiro);

// --- a ACL de antes, lida da pagina de reversao (constante vive no artefacto, nao aqui) ---
const paginaDeReversao = ler(FICHAS.reversao);
const mACL = /\{postgres=[a-zA-Z]*\/postgres,anon=[a-zA-Z]*\/postgres,authenticated=[a-zA-Z]*\/postgres,service_role=[a-zA-Z]*\/postgres\}/.exec(paginaDeReversao.texto);
if (!mACL) throw new Error('ABORTA: a pagina de reversao nao declara a ACL crua de antes - a expectativa do modo nao tem origem');
const ACL_DA_PAGINA = mACL[0];
let estadoAntes = null;
let aclDeAntes = ACL_DA_PAGINA;
if (MODO === 'reversao') {
  if (!F_ESTADO_ANTES) throw new Error('ABORTA: o modo reversao precisa de P301_ESTADO_ANTES com o caminho do registo da cara candidata');
  if (!existsSync(F_ESTADO_ANTES)) throw new Error('ABORTA: P301_ESTADO_ANTES aponta para ficheiro inexistente: ' + F_ESTADO_ANTES);
  estadoAntes = JSON.parse(readFileSync(F_ESTADO_ANTES, 'utf8'));
  if (!estadoAntes.catalogo || typeof estadoAntes.catalogo.acl_crua !== 'string') throw new Error('ABORTA: o registo pinado nao tem catalogo.acl_crua');
  aclDeAntes = estadoAntes.catalogo.acl_crua;
}

// --- o catalogo vivo ---
const tabela = await vivo('select relname as mesa, relkind as clase, relrowsecurity as rls, relforcerowsecurity as forca, relacl::text as acl,' +
  ' (select count(*)::int from ' + MESA + ') as linhas' +
  ' from pg_class where oid = ' + lit(MESA) + '::regclass');
const mesasComONome = await vivo('select relname as mesa, relkind as clase from pg_class' +
  ' where relname = ' + lit(NOME_DA_MESA) + ' and relnamespace = ' + lit('public') + '::regnamespace');
const familiaAcl = await vivo('select c.relname as mesa, c.relacl::text as acl from pg_class c' +
  ' join pg_namespace n on n.oid = c.relnamespace where n.nspname = ' + lit('public') +
  ' and c.relname in (' + MESAS_DA_FAMILIA.map((x) => lit(x)).join(',') + ') order by 1');
const familiaGraus = await vivo('select c.relname as mesa, coalesce(r.rolname, ' + lit('(sem papel)') + ') as papel, a.privilege_type as grau' +
  ' from pg_class c join pg_namespace n on n.oid = c.relnamespace' +
  ' cross join lateral aclexplode(c.relacl) a left join pg_roles r on r.oid = a.grantee' +
  ' where n.nspname = ' + lit('public') + ' and c.relname in (' + MESAS_DA_FAMILIA.map((x) => lit(x)).join(',') + ')');
const privilegios = await vivo('select g as grau, has_table_privilege(' + lit(PAPEL) + ', ' + lit(MESA) + ', g) as tem' +
  ' from unnest(array[' + GRAUS.map((x) => lit(x)).join(',') + ']) as g');
const politicas = await vivo('select polcmd as letra, polname as nome,' +
  ' (select string_agg(r.rolname, ' + lit(',') + ' order by r.rolname) from unnest(polroles) u join pg_roles r on r.oid = u) as papeis' +
  ' from pg_policy where polrelid = ' + lit(MESA) + '::regclass order by polcmd, polname');
const papeisExistentes = await vivo('select rolname as papel, rolbypassrls as salta from pg_roles' +
  ' where rolname in (' + PAPEIS_COM_GRAUS.map((x) => lit(x)).join(',') + ') order by 1');
const saltosDoCluster = await vivo('select rolname as papel from pg_roles where rolbypassrls = true order by rolname');
const gatilhos = await vivo('select event_object_table as mesa, trigger_name as nome, event_manipulation as evento' +
  ' from information_schema.triggers where event_object_schema = ' + lit('public') + ' and event_object_table = ' + lit(NOME_DA_MESA) + ' order by 1,2,3');
const defaultes = await vivo('select d.defaclobjtype as clase, d.defaclacl::text as acl from pg_default_acl d' +
  ' join pg_namespace n on n.oid = d.defaclnamespace where n.nspname = ' + lit('public'));

const linhasDaMesa = familiaGraus.filter((x) => String(x.mesa) === NOME_DA_MESA);
const grausDeAnon = unicos(linhasDaMesa.filter((x) => x.papel === PAPEL).map((x) => String(x.grau)));
const papeisAgora = unicos(linhasDaMesa.map((x) => String(x.papel)));
const grausPorMesa = grausDePapelPorMesa(familiaGraus, PAPEL);
const aclPorMesa = Object.fromEntries(familiaAcl.map((x) => [String(x.mesa), String(x.acl)]));
const anonNaAcl = Object.fromEntries(familiaAcl.map((x) => [String(x.mesa), String(x.acl || '').indexOf(PAPEL + '=') >= 0]));
const porLetra = {};
for (const p of politicas) porLetra[p.letra] = (porLetra[p.letra] || 0) + 1;
const nomesDePolitica = unicos(politicas.map((p) => p.nome));
const papeisDasPoliticas = unicos(politicas.flatMap((p) => String(p.papeis || '').split(',').map((x) => normal(x)).filter((x) => x.length > 0)));
const bypassDoCluster = unicos(saltosDoCluster.map((s) => s.papel));
const saltadoresMedidos = filtraSaltadores(papeisAgora, bypassDoCluster);
const gatilhosNaMesa = gatilhosDaMesa(gatilhos, NOME_DA_MESA);
const defaultComAnon = defaultComPapel(defaultes, PAPEL);
const fonte = ler(FICHAS.fonte);
const referenciasNoFonte = posicoesDe(fonte.texto, NOME_DA_MESA).length;
const aclEsperadaNoModo = MODO === 'candidata' ? aclDeAntes : aclTiraLetra(aclDeAntes, PAPEL, LETRA_CRUA_DE_APAGAR);
const letrasEsperadasDeAnon = MODO === 'candidata' ? GRAUS.slice().sort() : RESTANTES.slice().sort();

// --- os portoes ---
// as cifras e os nomes julgados sao lidos das duas paginas de DDL: uma chave nova na linha MEDIDA tem de aparecer
// num portao, senao o mapa e a ficha divergem e o portao do fim chumba.
const m = medidaDaFicha(ler(FICHAS.candidata).texto);
const n = nomesDaFicha(ler(FICHAS.candidata).texto);
const rev_nomes = nomesDaFicha(paginaDeReversao.texto);
g('procedencia_da_lacuna_lida_do_registo_e_nao_da_memoria',
  reg291.veredito === VEREDICTO_DE_PROCEDENCIA && (reg291.emissor || {}).md5 === produtor.md5 && Number((reg291.emissor || {}).bytes) === produtor.bytes &&
  camadas.length === MESAS_DA_FAMILIA.length && camadaDaMesa.anon_com_grau === true && camadaDaMesa.anon_pode_apagar === false &&
  camadaDaMesa.politicas_de_delete === false && camadaDaMesa.forca === false && camadaDaMesa.rls === true &&
  (camadaDaMesa.papeis_com_grau_de_apagar || []).length === PAPEIS_COM_GRAUS.length && (camadaDaMesa.papeis_com_grau_de_apagar || []).indexOf(PAPEL) >= 0,
  { veredito_lido: reg291.veredito, esperado: VEREDICTO_DE_PROCEDENCIA, emissor_md5_bate: (reg291.emissor || {}).md5 === produtor.md5, emissor_bytes_do_registo: (reg291.emissor || {}).bytes, produtor_bytes_no_disco: produtor.bytes, entradas_de_camadas: camadas.length, camada_da_mesa: camadaDaMesa });
g('a_metade_do_historico_fecha_por_peca_e_os_dois_instantes_ficam_escritos',
  VEREDICTO_DA_METADE.test(String(reg299.veredito)) && reg299.emissor_md5 === produtorDaMetade.md5 && Number(reg299.emissor_bytes) === produtorDaMetade.bytes && reg299.escreveu_banco === true &&
  camadaDoHistorico.anon_com_grau === true && grausPorMesa[MESA_DO_HISTORICO].length === 0 && anonNaAcl[MESA_DO_HISTORICO] === false &&
  grausPorMesa[MESA_DA_CONCESSAO].length === 0 && anonNaAcl[MESA_DA_CONCESSAO] === false && grausPorMesa[NOME_DA_MESA].length === grausDeAnon.length,
  { registo_da_metade: 'evidence/' + reg299escolhido.ficheiro, familia_de_registos_da_metade: reg299familia.map((x) => x.ficheiro), veredito_lido: reg299.veredito, emissor_md5_bate: reg299.emissor_md5 === produtorDaMetade.md5, escreveu_banco: reg299.escreveu_banco,
    historico_em_02_de_12: camadaDoHistorico.anon_com_grau, historico_hoje: grausPorMesa[MESA_DO_HISTORICO], concessoes_hoje: grausPorMesa[MESA_DA_CONCESSAO], municipios_hoje: grausPorMesa[NOME_DA_MESA],
    nota: 'os dois instantes de 02/12 e de hoje ficam ambos no registo: a leitura de ontem nao se reescreve' });
g('a_mesa_resolve_por_classe_e_o_rls_do_catalogo_e_o_do_registo',
  tabela.length === 1 && mesasComONome.length === 1 && mesasComONome.every((x) => String(x.clase) === 'r') &&
  leVerdadeiro(tabela[0].rls) === true && leVerdadeiro(tabela[0].forca) === false &&
  camadaDaMesa.rls === leVerdadeiro(tabela[0].rls) && camadaDaMesa.forca === leVerdadeiro(tabela[0].forca),
  { linhas_lidas: tabela.length, objetos_com_o_nome: mesasComONome, rls: tabela[0].rls, forca: tabela[0].forca, rls_da_procedencia: { rls: camadaDaMesa.rls, forca: camadaDaMesa.forca }, linhas_da_mesa: tabela[0].linhas });
g('o_estado_do_banco_e_o_do_modo_pedido',
  grausDeAnon.slice().sort().join(',') === letrasEsperadasDeAnon.join(',') &&
  privilegios.every((x) => leVerdadeiro(x.tem) === (String(x.grau) === LETRA_DE_APAGAR ? MODO === 'candidata' : true)) &&
  tabela[0].acl === aclEsperadaNoModo &&
  posicoesDe(tabela[0].acl, PAPEL + '=').length === 1,
  { modo: MODO, graus_de_anon_agora: grausDeAnon, letras_esperadas_no_modo: letrasEsperadasDeAnon, acl_agora: tabela[0].acl, acl_esperada_no_modo: aclEsperadaNoModo,
    privilegios_por_grau: privilegios.map((x) => x.grau + ':' + (leVerdadeiro(x.tem) === true ? 'sim' : 'nao')),
    fonte_da_acl_de_antes: MODO === 'candidata' ? 'pagina de reversao (literal lido do ficheiro)' : F_ESTADO_ANTES.replace(REPO + '/', ''),
    tem_a_letra_de_apagar_agora: grausDeAnon.indexOf(LETRA_DE_APAGAR) >= 0 });
const emissorNoDisco = ler(FICHAS.preflight);
const pino = pinoDeAntes(estadoAntes, F_ESTADO_ANTES, emissorNoDisco, { candidata: ler(FICHAS.candidata), reversao: paginaDeReversao }, PORTOES_AMOSTRA);
const aclComparadaDeAntes = MODO === 'candidata' ? tabela[0].acl : aclDeAntes;
g('a_acl_de_antes_bate_entre_a_pagina_e_a_leitura_do_modo',
  ACL_DA_PAGINA === aclComparadaDeAntes && posicoesDe(paginaDeReversao.texto, ACL_DA_PAGINA).length === 1 && (MODO !== 'reversao' || pino.verde === true),
  { modo: MODO, literal_da_pagina: ACL_DA_PAGINA, acl_comparada_neste_modo: aclComparadaDeAntes, origem_da_acl_comparada: MODO === 'candidata' ? 'leitura do catalogo de agora' : 'catalogo.acl_crua do registo pinado', acl_lida_agora: tabela[0].acl,
    parte_da_acl_bate: ACL_DA_PAGINA === aclComparadaDeAntes, parte_da_pagina_ocorre_uma_vece: posicoesDe(paginaDeReversao.texto, ACL_DA_PAGINA).length === 1,
    ramo: MODO === 'reversao' ? 'pino do registo de antes julgado parte a parte' : 'a face candidata nao pina registo de antes: a ACL de antes e a leitura de agora',
    pino: MODO === 'reversao' ? pino : null });
g('as_tres_politicas_existem_por_nome_so_para_authenticated_e_nenhuma_de_delete',
  politicas.length === m.politicas_da_mesa && nomesDePolitica.join(',') === POLITICAS.slice().sort().join(',') &&
  (porLetra.d || 0) === 0 && (porLetra.D || 0) === 0 && Object.keys(porLetra).every((k) => k !== 'd' && k !== 'D') &&
  unicos(n.politicas).join(',') === POLITICAS.slice().sort().join(',') && papeisDasPoliticas.length === 1 && papeisDasPoliticas[0] === 'authenticated',
  { politicas_lidas: politicas.length, nomes: nomesDePolitica, nomes_da_ficha: n.politicas, por_comando: porLetra, papeis: papeisDasPoliticas });
g('os_quatro_papeis_tem_oito_letras_cada_um_e_a_conta_de_linhas_bate_no_modo',
  papeisExistentes.length === PAPEIS_COM_GRAUS.length && papeisAgora.join(',') === PAPEIS_COM_GRAUS.slice().sort().join(',') &&
  unicos(n.papeis_com_graus).join(',') === PAPEIS_COM_GRAUS.slice().sort().join(',') && m.papeis_com_graus === PAPEIS_COM_GRAUS.length &&
  papeisAgora.every((x) => PAPEIS_COM_GRAUS.includes(x)) &&
  unicos(linhasDaMesa.filter((x) => x.papel !== PAPEL).map((x) => x.papel + ':' + x.grau)).length === (papeisAgora.length - 1) * GRAUS.length &&
  linhasDaMesa.length === (MODO === 'candidata' ? m.linhas_de_grau : m.linhas_de_grau - m.graus_retirados),
  { papeis_existentes_no_catalogo: papeisExistentes, papeis_agora: papeisAgora, papeis_da_ficha: n.papeis_com_graus, linhas_de_grau_agora: linhasDaMesa.length,
    linhas_esperadas: MODO === 'candidata' ? m.linhas_de_grau : m.linhas_de_grau - m.graus_retirados, graus_por_papel_fora_do_anon: (papeisAgora.length - 1) * GRAUS.length });
g('quem_salta_o_rls_na_mesa_e_no_cluster_sao_os_da_ficha_e_os_dois_papeis_de_navegador_nao',
  saltadoresMedidos.join(',') === SALTADORES_NA_MESA.slice().sort().join(',') && unicos(n.saltadores).join(',') === SALTADORES_NA_MESA.slice().sort().join(',') &&
  bypassDoCluster.length === m.saltadores_no_cluster && saltadoresMedidos.length === m.saltadores_na_mesa &&
  !saltadoresMedidos.includes(PAPEL) && !saltadoresMedidos.includes('authenticated') && !bypassDoCluster.includes(PAPEL) && !bypassDoCluster.includes('authenticated') &&
  papeisExistentes.every((x) => x.papel === PAPEL || x.papel === 'authenticated' ? leVerdadeiro(x.salta) === false : true),
  { saltadores_na_mesa_medidos: saltadoresMedidos, saltadores_da_ficha: n.saltadores, cifra_da_mesa: m.saltadores_na_mesa, bypass_no_cluster: bypassDoCluster, cifra_do_cluster: m.saltadores_no_cluster });
g('nenhum_gatilho_na_mesa_e_zero_referencias_no_fonte_do_feixe',
  gatilhosNaMesa.length === m.gatilhos_na_mesa && m.gatilhos_na_mesa === 0 && referenciasNoFonte === m.referencias_no_fonte_do_repo && m.referencias_no_fonte_do_repo === 0 &&
  fonte.bytes > 0 && posicoesDe(fonte.texto, MESA).length === 0,
  { gatilhos_na_mesa: gatilhosNaMesa, linhas_lidas_de_gatilhos: gatilhos.length, referencias_no_fonte: referenciasNoFonte, fonte_bytes: fonte.bytes, fonte_md5: fonte.md5 });
g('a_mesa_esta_hoje_ao_alcance_duma_requisicao_anonima_e_a_peca_nao_lhe_toca_no_SELECT',
  celulaDaMesa !== null && celulaDaMesa.chamada_viva === true && ['VAZIO_POR_RLS', 'NEGADO_POR_GRAU'].indexOf(String(celulaDaMesa.classe)) >= 0 &&
  /^P273_MATRIZ_ANONIMA/.test(String(reg273.veredito)) && PADRAO_DO_VERDE.test(String(reg273.veredito)) && (reg273.instrumento || {}).emissor_md5 === produtorDaMatriz.md5 &&
  Number((reg273.instrumento || {}).emissor_bytes) === produtorDaMatriz.bytes && reg273.ar && reg273.ar.shell_md5_medido === reg273.ar.shell_md5_esperado &&
  grausDeAnon.indexOf('SELECT') >= 0 && RESTANTES.indexOf('SELECT') >= 0,
  { registo_escolhido: 'evidence/' + p273escolhido.ficheiro, familia_de_registos: p273familia.map((x) => x.ficheiro), celula: celulaDaMesa ? { classe: celulaDaMesa.classe, status: celulaDaMesa.status, linhas: celulaDaMesa.linhas, chamada_viva: celulaDaMesa.chamada_viva } : null, veredito_da_matriz: reg273.veredito, emissor_md5_bate: (reg273.instrumento || {}).emissor_md5 === produtorDaMatriz.md5, shell_md5_medido: reg273.ar ? reg273.ar.shell_md5_medido : null, graus_de_anon_hoje: grausDeAnon });
g('a_ficha_retira_a_letra_de_apagar_e_a_reversao_a_devolve',
  (() => {
    const cand = grausDaFrase(ler(FICHAS.candidata).texto, 'REVOKE');
    const rev = grausDaFrase(paginaDeReversao.texto, 'GRANT');
    return cand.frases === 1 && cand.graus.join(',') === LETRA_DE_APAGAR && cand.tabela === MESA && cand.papel === PAPEL &&
      rev.frases === 1 && rev.graus.join(',') === LETRA_DE_APAGAR && rev.tabela === MESA && rev.papel === PAPEL &&
      unicos(n.mesa).join(',') === NOME_DA_MESA && unicos(n.graus_retirados).join(',') === LETRA_DE_APAGAR && unicos(rev_nomes.graus_retirados).join(',') === LETRA_DE_APAGAR;
  })(),
  { candidata: grausDaFrase(ler(FICHAS.candidata).texto, 'REVOKE'), reversao: grausDaFrase(paginaDeReversao.texto, 'GRANT'), nomes_da_candidata: n, nomes_da_reversao: rev_nomes, letra_esperada: LETRA_DE_APAGAR, mesa_esperada: MESA });
g('a_letra_nomeada_e_a_unica_retirada_e_as_sete_restantes_ficam_no_registo',
  m.graus_retirados === 1 && m.graus_de_anon === GRAUS.length && unicos(n.graus_de_anon).join(',') === GRAUS.slice().sort().join(',') &&
  letrasRestantes(grausDeAnon, [LETRA_DE_APAGAR]).join(',') === RESTANTES.join(',') && RESTANTES.length === m.graus_de_anon - m.graus_retirados &&
  grausDaFrase(ler(FICHAS.candidata).texto, 'REVOKE').graus.indexOf('TRUNCATE') < 0 && grausDaFrase(ler(FICHAS.candidata).texto, 'REVOKE').graus.indexOf('SELECT') < 0,
  { graus_de_anon_da_ficha: n.graus_de_anon, letra_de_apagar: LETRA_DE_APAGAR, letras_restantes_de_anon: letrasRestantes(grausDeAnon, [LETRA_DE_APAGAR]), cifra_da_ficha: m.graus_de_anon, retiradas_da_ficha: m.graus_retirados });
g('a_ficha_nao_tem_verbo_fora_dos_licitos_nem_proibido',
  foraDosLicitos(ler(FICHAS.candidata).texto).length === 0 && foraDosLicitos(paginaDeReversao.texto).length === 0 &&
  verbosProibidos(ler(FICHAS.candidata).texto).length === 0 && verbosProibidos(paginaDeReversao.texto).length === 0 &&
  ordemDosGraus(ler(FICHAS.candidata).texto).join(',') === 'REVOKE' && ordemDosGraus(paginaDeReversao.texto).join(',') === 'GRANT',
  { fora_da_candidata: foraDosLicitos(ler(FICHAS.candidata).texto), fora_da_reversao: foraDosLicitos(paginaDeReversao.texto), proibidos_da_candidata: verbosProibidos(ler(FICHAS.candidata).texto), proibidos_da_reversao: verbosProibidos(paginaDeReversao.texto), ordem_candidata: ordemDosGraus(ler(FICHAS.candidata).texto), ordem_reversao: ordemDosGraus(paginaDeReversao.texto) });
g('nenhuma_escrita_tentada_e_as_cifras_de_conta_batem',
  escritasTentadas === 0 && leituras >= 10 && Number(tabela[0].linhas) === m.linhas_na_mesa &&
  familiaAcl.length === MESAS_DA_FAMILIA.length && privilegios.length === GRAUS.length,
  { leituras: leituras, escritas_tentadas: escritasTentadas, linhas_da_mesa_agora: tabela[0].linhas, linhas_da_ficha: m.linhas_na_mesa, mesas_da_familia_lidas: familiaAcl.length, graus_consultados: privilegios.length });
g('a_causa_da_herdanca_e_medida_e_esta_pagina_nao_a_toca',
  defaultComAnon.length === m.privilegios_default_de_mesa_com_anon && defaultes.length >= m.privilegios_default_de_mesa_com_anon &&
  defaultComAnon.every((x) => String(x.acl).indexOf(PAPEL + '=arwdDxtm') >= 0) &&
  semComentarios(ler(FICHAS.candidata).texto).toUpperCase().indexOf('ALTER DEFAULT') < 0 &&
  semComentarios(paginaDeReversao.texto).toUpperCase().indexOf('ALTER DEFAULT') < 0,
  { linhas_de_default_no_esquema: defaultes.length, com_grau_de_anon_na_classe_r: defaultComAnon.length, cifra_da_ficha: m.privilegios_default_de_mesa_com_anon, acls: defaultes.map((x) => x.clase + ':' + x.acl) });
g('nenhum_dado_pessoal_entra_no_registo',
  contaPessoal(ler(FICHAS.candidata).texto) === 0 && contaPessoal(paginaDeReversao.texto) === 0 &&
  contaPessoal(JSON.stringify(portoes.map((p) => p.nome))) === 0,
  { padroes_variados: PADROES_DE_PESSOAL.length, fichas_varridas: 2, achados_nas_fichas: contaPessoal(ler(FICHAS.candidata).texto) + contaPessoal(paginaDeReversao.texto) });

// nenhuma cifra ou nome da ficha pode ficar sem portao: a lista declara-se por nome e o portao chumba se o
// mapa e a ficha lida divergirem, porque uma chave nova na linha MEDIDA nao tem de passar muda.
const CIFRA_JULGADA = {
  mesas_alvo: 'a_mesa_resolve_por_classe_e_o_rls_do_catalogo_e_o_do_registo',
  papeis_com_graus: 'os_quatro_papeis_tem_oito_letras_cada_um_e_a_conta_de_linhas_bate_no_modo',
  graus_de_anon: 'a_letra_nomeada_e_a_unica_retirada_e_as_sete_restantes_ficam_no_registo',
  graus_retirados: 'a_letra_nomeada_e_a_unica_retirada_e_as_sete_restantes_ficam_no_registo',
  linhas_de_grau: 'os_quatro_papeis_tem_oito_letras_cada_um_e_a_conta_de_linhas_bate_no_modo',
  politicas_da_mesa: 'as_tres_politicas_existem_por_nome_so_para_authenticated_e_nenhuma_de_delete',
  policy_de_delete: 'as_tres_politicas_existem_por_nome_so_para_authenticated_e_nenhuma_de_delete',
  saltadores_na_mesa: 'quem_salta_o_rls_na_mesa_e_no_cluster_sao_os_da_ficha_e_os_dois_papeis_de_navegador_nao',
  saltadores_no_cluster: 'quem_salta_o_rls_na_mesa_e_no_cluster_sao_os_da_ficha_e_os_dois_papeis_de_navegador_nao',
  referencias_no_fonte_do_repo: 'nenhum_gatilho_na_mesa_e_zero_referencias_no_fonte_do_feixe',
  linhas_na_mesa: 'nenhuma_escrita_tentada_e_as_cifras_de_conta_batem',
  gatilhos_na_mesa: 'nenhum_gatilho_na_mesa_e_zero_referencias_no_fonte_do_feixe',
  privilegios_default_de_mesa_com_anon: 'a_causa_da_herdanca_e_medida_e_esta_pagina_nao_a_toca',
};
const NOME_JULGADO = {
  mesa: 'a_ficha_retira_a_letra_de_apagar_e_a_reversao_a_devolve',
  graus_retirados: 'a_ficha_retira_a_letra_de_apagar_e_a_reversao_a_devolve',
  graus_de_anon: 'a_letra_nomeada_e_a_unica_retirada_e_as_sete_restantes_ficam_no_registo',
  papeis_com_graus: 'os_quatro_papeis_tem_oito_letras_cada_um_e_a_conta_de_linhas_bate_no_modo',
  politicas: 'as_tres_politicas_existem_por_nome_so_para_authenticated_e_nenhuma_de_delete',
  saltadores: 'quem_salta_o_rls_na_mesa_e_no_cluster_sao_os_da_ficha_e_os_dois_papeis_de_navegador_nao',
};
const nomesDosPortoes = portoes.map((p) => p.nome);
g('nenhuma_cifra_ou_nome_da_ficha_fica_sem_portao',
  unicos(Object.keys(m)).join('|') === unicos(Object.keys(CIFRA_JULGADA)).join('|') &&
  unicos(Object.keys(n)).join('|') === unicos(Object.keys(NOME_JULGADO)).join('|') &&
  Object.values(CIFRA_JULGADA).concat(Object.values(NOME_JULGADO)).every((nome) => nomesDosPortoes.includes(nome)),
  { cifras_da_ficha: unicos(Object.keys(m)), cifras_fora_do_mapa: unicos(Object.keys(m)).filter((k) => !(k in CIFRA_JULGADA)), mapa_fora_das_cifras: unicos(Object.keys(CIFRA_JULGADA)).filter((k) => !(k in m)), nomes_da_ficha: unicos(Object.keys(n)), nomes_fora_do_mapa: unicos(Object.keys(n)).filter((k) => !(k in NOME_JULGADO)), mapa_fora_dos_nomes: unicos(Object.keys(NOME_JULGADO)).filter((k) => !(k in n)), portoes_nao_corridos: Object.values(CIFRA_JULGADA).concat(Object.values(NOME_JULGADO)).filter((nome) => !nomesDosPortoes.includes(nome)) });

const vermelhos = portoes.filter((p) => !p.verde).map((p) => p.nome);
const fixtures_rota = fixtures.filter((f) => !f.dispara || !f.nao_dispara).map((f) => f.nome);
const veredito = (MODO === 'candidata' ? 'P301_PREFLIGHT_CANDIDATA ' : 'P301_PREFLIGHT_REVERSAO ') + portoes.length + '/' + vermelhos.length;

const registo = {
  tipo: 'preflight',
  modo: MODO,
  veredito,
  em: new Date().toISOString(),
  msd: Date.now() - t0,
  o_que_prova: 'que o catalogo vivo de agora fixa a mesa ' + NOME_DA_MESA + ' com o RLS ligado e a forca desligada, que o papel ' + PAPEL + ' tem neste modo as letras que a ficha nomeia (' + grausDeAnon.join(',') + '), que a letra de apagamento ' + LETRA_DE_APAGAR + ' ' + (MODO === 'candidata' ? 'esta la e has_table_privilege devolve true' : 'ja nao esta la e as outras sete ficam') + ', que as tres politicas existem por nome e so para authenticated com zero de DELETE, que os dois papeis de navegador nao saltam o RLS (na mesa e no cluster), que a familia tem ' + grausPorMesa[MESA_DA_CONCESSAO].length + ' graus de anon na mesa das concessoes e ' + grausPorMesa[MESA_DO_HISTORICO].length + ' no historico contra ' + grausPorMesa[NOME_DA_MESA].length + ' nesta, que a mesa esta ao alcance dum pedido anonimo no ar pelo registo ' + p273escolhido.ficheiro + ' com a classe ' + (celulaDaMesa ? celulaDaMesa.classe : 'ausente') + ', que a frase da ficha revoga (e a da reversao devolve) a mesma letra com a mesa e o papel certos, que nada no fonte do repo nomeia a mesa e que ela tem zero gatilhos, de onde vem o grau (as linhas de default do esquema com ' + PAPEL + '=) e que esta pagina nao toca nesse default',
  o_que_NAO_prova: 'que o anon hoje apague um byte - o que nega hoje e a ausencia de politica, e esta peca so le o catalogo; que nenhum cliente fora do repo use a mesa com o anon; o efeito de aplicar (mede-se na conferencia do aplicador depois); que as outras sete letras estao inofensivas (TRUNCATE e a outra letra destrutiva e fica escrita em letras_restantes_de_anon para linha propria); que o grau nao volte por outra mesa nova, porque o default do esquema fica como esta; e que o registo pinado da face de antes tenha sido escrito pelos bytes de agora desta pagina - o que se exige e a comparabilidade (mesmo modo, veredito verde sem vermelhos nem fixture rota, zero escritas, emissor autodeclarado, fichas de SQL intactas e o mesmo conjunto de portoes), e a divergencia de bytes do emissor fica escrita em acl_de_antes.pino_do_registro.partes.emissor_bate_com_o_disco',
  o_que_este_verde_nao_autoriza: 'aplicar a candidata, publicar feixe, mintar contas, rodar rotacao, aplicar a PEN-59, mexer em ALTER DEFAULT PRIVILEGES ou retirar as outras sete letras - a pagina de DDL so corre com o OK literal do dono nomeando o caminho dela',
  emissor_bytes: ler(FICHAS.preflight).bytes,
  emissor_md5: ler(FICHAS.preflight).md5,
  fichas: Object.keys(FICHAS).reduce((acc, k) => { acc[k] = { caminho: FICHAS[k].replace(REPO + '/', ''), bytes: ler(FICHAS[k]).bytes, md5: ler(FICHAS[k]).md5 }; return acc; }, {}),
  procedencia: { registo: FICHAS.procedencia.replace(REPO + '/', ''), veredito: reg291.veredito, emissor_md5: (reg291.emissor || {}).md5, produtor_no_disco: produtor.md5, camada_da_mesa: camadaDaMesa, camada_do_historico_em_02_de_12: camadaDoHistorico.anon_com_grau },
  metade_do_historico: { registo: 'evidence/' + reg299escolhido.ficheiro, familia_de_registos: reg299familia.map((x) => x.ficheiro), veredito: reg299.veredito, emissor_md5: reg299.emissor_md5, produtor_no_disco: produtorDaMetade.md5, escreveu_banco: reg299.escreveu_banco },
  superficie_anonima: { registo: 'evidence/' + p273escolhido.ficheiro, veredito: reg273.veredito, emissor_md5: (reg273.instrumento || {}).emissor_md5, produtor_no_disco: produtorDaMatriz.md5, celula: celulaDaMesa, familia_de_registos: p273familia.map((x) => x.ficheiro) },
  acl_de_antes: { literal_na_pagina_de_reversao: ACL_DA_PAGINA, usado_neste_modo: aclDeAntes, comparada_no_portao: aclComparadaDeAntes, origem: MODO === 'candidata' ? 'pagina de reversao' : F_ESTADO_ANTES.replace(REPO + '/', ''), esperada_depois: aclEsperadaNoModo, pino_do_registro: MODO === 'reversao' ? pino : null },
  catalogo: {
    acl_crua: tabela[0].acl,
    graus_de_anon_agora: grausDeAnon,
    letras_restantes_de_anon: letrasRestantes(grausDeAnon, [LETRA_DE_APAGAR]),
    papeis_com_graus: papeisAgora,
    linhas_de_grau: linhasDaMesa.length,
    graus_por_papel: unicos(linhasDaMesa.map((x) => x.papel + ':' + x.grau)),
    graus_de_anon_por_mesa_da_familia: grausPorMesa,
    acl_por_mesa_da_familia: aclPorMesa,
    anon_na_acl_por_mesa: anonNaAcl,
    politicas_por_letra: porLetra,
    papeis_das_politicas: papeisDasPoliticas,
    saltadores_na_mesa: saltadoresMedidos,
    bypass_no_cluster: bypassDoCluster,
    gatilhos_na_mesa: gatilhosNaMesa,
    linhas_da_mesa: tabela[0].linhas,
  },
  causa_da_herdanca: { linhas_de_default_no_esquema: defaultes.length, com_grau_de_anon_na_classe_r: defaultComAnon.length, acls: defaultes.map((x) => x.clase + ':' + x.acl) },
  fonte: { caminho: FICHAS.fonte.replace(REPO + '/', ''), bytes: fonte.bytes, md5: fonte.md5, referencias: referenciasNoFonte },
  medida_da_ficha: m,
  nomes_da_ficha: n,
  portoes,
  vermelhos,
  fixtures: { total: fixtures.length, rota: fixtures_rota },
  leituras_de_catalogo: leituras,
  chamadas_de_escrita: escritasTentadas,
  zeros: { ddl_aplicado: 0, publicacao: 0, mint: 0, rotacao: 0, push: 0, delete_de_dados: 0, bytes_do_ar_alterados: 0 },
};
const saida = JSON.stringify(registo, null, 1) + '\n';
if (vermelhos.length) console.log('VERMELHOS=' + JSON.stringify(vermelhos));
if (fixtures_rota.length) console.log('FIXTURES_ROTA=' + JSON.stringify(fixtures_rota));
writeFileSync(OUT, saida, 'utf8');
console.log(veredito + ' · leituras=' + leituras + ' escritas=' + escritasTentadas + ' · fixtures=' + fixtures.length + '/' + fixtures_rota.length);
console.log('P301_REGISTO_ESCRITO ' + OUT + ' ' + Buffer.byteLength(saida, 'utf8') + ' B');
if (vermelhos.length + fixtures_rota.length) process.exit(1);
