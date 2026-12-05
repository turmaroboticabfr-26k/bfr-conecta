// P312 — aplicador da PEN-62 (registro de entrada por QR pelo perfil Monitor, pelo papel), com preflight
// pinned, conferencia separada e reversao de frase propria.
//
// O que esta peca e: a unica via escrita para `sql/pen-62-monitor-registro-qr-ddl.sql` e para a sua reversao.
// Nada e re-dactilografado aqui: os dois digestos do alvo, o md5 do corpo vivo e o do corpo candidato leem-se
// do registo do gerador que o comando nomeia (--pin), e a peca aborta se nao os ler. O corpo em si nunca foi
// escrito a mao: vem do catalogo pelo p311, que prova no mesmo registo que a reversao devolve byte a byte o
// corpo lido.
//
// Porque a candidata foi re-emitida antes de ser aplicada: a primeira versao pedia ao Monitor um vinculo em
// `staff_schools`. Medido contra o catalogo (qr-escopo-vivo-sm136i.txt, 2026-12-05T01:15:48.660Z, 4 033 B /
// e3efce0bb5e99b29db9d1adc87049df3; qr-escopo-monitor-sm136j.txt, 2026-12-05T01:16:38.740Z, 6 893 B /
// 79d9a7ce0c2e0c0ef0b1b22c5e009388) os quatro profissionais de portaria tem zero vinculos, a CHECK
// staff_schools_role_check so aceita director/coordinator/secretary/education_supervisor e o feixe servido nao
// insere nada nessa mesa: a clausula nao teria como ser satisfeita por nenhum Monitor existente. Aplicar a
// versao antiga seria autorizar o papel para o recusar logo a seguir, o que nao resolve a linha do brief. A
// correcao e por desenho e esta registada no cabecalho do p311.
//
// Modos:
//   P312_SUF=smNNNa node scripts/p312-aplicador-da-pen62-pelo-papel.mjs --selfteste
//   P312_SUF=smNNNb node scripts/p312-aplicador-da-pen62-pelo-papel.mjs --preflight-live --pin evidence/<registo p311>
//   P312_SUF=smNNNc node scripts/p312-aplicador-da-pen62-pelo-papel.mjs --aplicar --pin <registo p311> --preflight <registo do preflight> --ok "<frase>"
//   P312_SUF=smNNNd node scripts/p312-aplicador-da-pen62-pelo-papel.mjs --conferir --conferir-de <registo de aplicacao> --pin <registo p311>
//   P312_SUF=smNNNe node scripts/p312-aplicador-da-pen62-pelo-papel.mjs --reverter --pin <registo p311> --preflight <registo> --ok "<frase>"
//
// Frases exigidas, por modo, literais e nao intercambiaveis. O OK que autorizou esta corrida e o
// "resolva todas, tem o meu ok" do dono em 04/12, resposta a tabela de portas do §SM.135 cuja linha (I) e,
// literal, "o OK para aplicar a candidata PEN-62"; as frases por objeto sao as declaradas nesta peca.
// Publicacao, mint, rotacao e push tem OK proprio e nenhum deles passa por aqui.
const FRASES = {
  aplicar: 'aplicar PEN-62 pelo papel sem vinculo de escola',
  reverter: 'reverter PEN-62 e devolver o corpo do porteiro',
};

import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { DIR, sql } from 'file:///C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta/scripts/c2-lib.mjs';

const REPO = DIR;
const EU = readFileSync(new URL(import.meta.url), 'utf8');
const md5 = (t) => createHash('md5').update(t).digest('hex');
const PEGADA = { bytes: Buffer.byteLength(EU), md5: md5(EU) };
const FECHO = '$' + 'function' + '$';

const SUF = process.env.P312_SUF;
if (!SUF) { console.log('ABORTA: falta P312_SUF (o nome do registo nunca e deduzido)'); process.exit(2); }
if (!/^sm\d+[a-z]$/.test(SUF)) { console.log('ABORTA: P312_SUF tem de ser smNNN com letra, lido do molde do comando'); process.exit(2); }

const argv = process.argv.slice(2);
const tem = (f) => argv.indexOf(f) !== -1;
const flag = (f) => { const i = argv.indexOf(f); return i === -1 ? null : argv[i + 1]; };
const SELFTESTE = tem('--selfteste');
const PREFLIGHT = tem('--preflight-live');
const APLICAR = tem('--aplicar');
const CONFERENCIA = tem('--conferir');
const REVERTER = tem('--reverter');

const F_DDL = 'sql/pen-62-monitor-registro-qr-ddl.sql';
const F_REV = 'sql/pen-62-monitor-registro-qr-reversao.sql';
const PREDICADO = 'can_register_gate_entry';
const POLITICA_NOVA = 'gate_checkins_monitor_read';
const RPC = 'register_gate_checkin';

// O vocabulario do polcmd nao se assume: le-se do catalogo. A peca scripts/p313-vocabulario-de-polcmd-no-catalogo.mjs
// (evidence/p313-polcmd-sm136z.json, 2 892 B / 8134bf7227e9) conta 551 politicas e da as letras r=248 a=89
// w=68 d=32 *=114; a politica que a nossa DDL criou a FOR SELECT devolve r. A tabela abaixo e a unica fonte
// onde uma letra vira palavra: o CASE anterior escrevia os rotulos mas deixava o ELSE com o tipo "char" do
// polcmd, o PostgreSQL resolvia o CASE em "char" e cortava SELECT em S - foi o vermelho da conferencia
// (evidence/p312-pen62-conferir-sm136y.json, 2 846 B / d87b1e4644d6), nao do banco.
const LETRAS = { r: 'SELECT', w: 'UPDATE', a: 'INSERT', d: 'DELETE', '*': 'ALL' };
const LETRA_SELECT = 'r';
const CASE_COMANDO = 'case pol.polcmd::text ' + Object.keys(LETRAS).map((l) => "when '" + l + "' then '" + LETRAS[l] + "'").join(' ') + " else pol.polcmd::text end";

const leTxt = (rel) => {
  const p = /^[A-Za-z]:[\\/]/.test(rel) ? rel : join(REPO, rel);
  if (!existsSync(p)) throw new Error('ABORTA: nao ha ficheiro em ' + rel);
  return readFileSync(p, 'utf8');
};
const pegaTxt = (rel, txt) => ({ caminho: rel, bytes: Buffer.byteLength(txt, 'utf8'), md5: md5(txt) });
const leJson = (rel) => JSON.parse(leTxt(rel));

// --- o alvo nunca se lembra: le-se do registo do gerador. A guarda e a mesma que o selfteste julga, para
// que o fixture nao esteja a testar uma copia do que a corrida viva usa.
function lePin(rel) {
  if (!rel) throw new Error('ABORTA: --pin e obrigatorio, os digestos do alvo nao se digitam aqui');
  const j = leJson(rel);
  validarPinObj(j, rel);
  return {
    origem: rel,
    em: j.em,
    vivo_md5: j.corpo_vivo.md5,
    vivo_bytes: Number(j.corpo_vivo.bytes),
    candidato_md5: j.corpo_candidato.md5,
    ddl_md5: j.ficheiros.ddl_md5,
    ddl_bytes: Number(j.ficheiros.ddl_bytes),
    reversao_md5: j.ficheiros.reversao_md5,
    reversao_bytes: Number(j.ficheiros.reversao_bytes),
    emissor_do_pin: { bytes: j.emissor.bytes, md5: j.emissor.md5 },
  };
}

// --- o corpo de funcao nao e julgado como frase: so o que esta fora dos blocos dollar-quoted conta
function foraDosBlocos(txt) {
  const partes = txt.split(FECHO);
  if (partes.length % 2 === 0) throw new Error('ABORTA: FECHO_IMPAR ocorrencias=' + (partes.length - 1) + ' - o texto nao tem blocos dollar equilibrados');
  let fora = '';
  for (let k = 0; k < partes.length; k += 2) fora += partes[k];
  return fora;
}
function semComentarios(txt) {
  return txt.split('\n').filter((l) => !l.trim().startsWith('--')).join('\n');
}
// O nome dos dois objectos novos nao se dactilografa na expressao: vem das mesmas constantes que o resto
// da peca julga, senao a regua ficaria a falar dum nome que nenhuma outra linha desta peca conhece.
const RE_DROP_VIVO = new RegExp('\\bdrop\\s+(function|policy)\\s+(?!(?:if\\s+exists\\s+)?(?:public\\.)?(?:' + PREDICADO + '|' + POLITICA_NOVA + ')\\b)', 'gi');
function perigos(txt) {
  const corpo = semComentarios(txt);
  const fora = semComentarios(foraDosBlocos(corpo));
  const conta = (re) => { const m = fora.match(re); return m ? m.length : 0; };
  return {
    delete_fora: conta(/\bdelete\s+from\b/gi),
    update_fora: conta(/\bupdate\s+\w/gi),
    insert_fora: conta(/\binsert\s+into\b/gi),
    drop_de_objecto_vivo: conta(RE_DROP_VIVO),
    begin: conta(/^\s*BEGIN\s*;/gim),
    commit: conta(/^\s*COMMIT\s*;/gim),
    ocorrencias_do_fecho: corpo.split(FECHO).length - 1,
  };
}
function transacaoUnica(txt) {
  const p = perigos(txt);
  return p.begin === 1 && p.commit === 1;
}
// O ficheiro da candidata nao traz BEGIN/COMMIT: o envio acrescenta o par, e a peca declara os dois digestos.
function montaEnvio(txtFicheiro) {
  const p = perigos(txtFicheiro);
  if (p.begin || p.commit) throw new Error('ABORTA: o ficheiro ja traz BEGIN/COMMIT (begin=' + p.begin + ' commit=' + p.commit + ') - o par seria duplicado e a transacao deixa de ser unica');
  const envio = 'BEGIN;\n' + txtFicheiro.replace(/\s+$/, '') + '\nCOMMIT;\n';
  const pe = perigos(envio);
  if (pe.begin !== 1 || pe.commit !== 1) throw new Error('ABORTA: o envio nao ficou em transacao unica begin=' + pe.begin + ' commit=' + pe.commit);
  return envio;
}
function aceitaFrase(modo, dada) {
  const pedida = FRASES[modo];
  if (!pedida) return { ok: false, causa: 'modo sem frase declarada nesta peca: ' + modo };
  if (dada === null) return { ok: false, causa: 'nenhuma frase recebida', pedida: pedida.length };
  return dada === pedida ? { ok: true } : { ok: false, causa: 'frase recebida difere da declarada para este modo', pedida: pedida.length, dada: String(dada).length };
}
// Esperado de cada face, emfuncao do modo: o preflight julga o antes, o aplicar julga o depois, o reverter
// exige o depois e julga o antes. Uma clausula por eixo, nunca um booleano unico.
function espera(modo) {
  const antes = { predicado: 0, politica_nova: false };
  const depois = { predicado: 1, politica_nova: true };
  return modo === 'aplicar' ? antes : modo === 'reverter' ? depois : antes;
}
function difereEstado(alvo, esperado) {
  const d = [];
  if (alvo.predicado !== esperado.predicado) d.push('predicado=' + alvo.predicado + ' esperado=' + esperado.predicado);
  if (alvo.politica_nova !== esperado.politica_nova) d.push('politica_nova=' + alvo.politica_nova + ' esperado=' + esperado.politica_nova);
  return d;
}
function mesmoCenso(a, b) {
  if (!a || !b) return ['censo em falta'];
  const d = [];
  for (const k of Object.keys(a)) if (Number(a[k]) !== Number(b[k])) d.push(k + ' ' + a[k] + '->' + b[k]);
  return d;
}
// A esperanca das politicas e um conjunto de nomes, nunca uma string com replace: se a politica nova for a
// primeira por ordem alfabetica, a virgula que o replace procura nao existe e a regua daria vermelho dela,
// nao do banco.
function esperaPoliticas(nomesAntes, modo) {
  return modo === 'aplicar' ? nomesAntes.concat(POLITICA_NOVA) : nomesAntes.filter((n) => n !== POLITICA_NOVA);
}
function ordenaNomes(a) { return a.slice().sort().join(','); }

// =====================================================================
// O selfteste e uma funcao chamada no despacho final, nao um bloco no meio do ficheiro: as predices leem o
// texto das frases vivas (Q) e essas constantes so existem mais abaixo - no bloco inline acertariam na zona
// de inicializacao e a corrida morria com ReferenceError em vez de julgar seja o que for.
function runSelfteste() {
  const casos = [];
  const g = (nome, dado, esperado) => casos.push([nome, dado, esperado]);
  const DDL_FALSA = 'CREATE POLICY p ON public.t FOR SELECT TO authenticated USING (true);\nDELETE FROM public.gate_checkins;\n';
  g('a_regua_de_dml_tem_positivo', perigos(DDL_FALSA).delete_fora, 1);
  g('a_regua_de_dml_nao_ve_dml_dentro_do_corpo', perigos('CREATE OR REPLACE FUNCTION f() RETURNS void AS ' + FECHO + ' begin insert into public.gate_checkins(a) values (1); delete from public.t; end; ' + FECHO + ' LANGUAGE plpgsql;').insert_fora, 0);
  g('a_fecho_impar_aborta_na_regua', (() => { try { perigos('a ' + FECHO + ' b'); return 'NAO_ABORTOU'; } catch (e) { return /^ABORTA: FECHO_IMPAR/.test(e.message) ? 'aborta' : 'OUTRO:' + e.message.slice(0, 40); } })(), 'aborta');
  g('o_drop_de_objecto_vivo_tem_positivo', perigos('DROP FUNCTION public.registrar_algo();\nDROP POLICY outra_coisa ON public.t;\n').drop_de_objecto_vivo, 2);
  // A forma com IF EXISTS e a que a reversao usa, por isso e a que precisa do seu proprio positivo: sem
  // este caso o predicao podia estar a perdoar qualquer DROP so por trazer a palavra no sitio errado.
  g('o_drop_if_exists_de_outra_mesa_rebenta', perigos('DROP POLICY IF EXISTS outra_coisa ON public.gate_checkins;\nDROP FUNCTION IF EXISTS public.registrar_algo();\n').drop_de_objecto_vivo, 2);
  g('o_drop_dos_dois_objectos_novos_nao_e_contado', perigos('DROP POLICY IF EXISTS ' + POLITICA_NOVA + ' ON public.gate_checkins;\nREVOKE EXECUTE ON FUNCTION public.' + PREDICADO + '() FROM authenticated;\nDROP FUNCTION IF EXISTS public.' + PREDICADO + '();\n').drop_de_objecto_vivo, 0);
  g('a_montagem_do_envio_acrescenta_o_par', transacaoUnica(montaEnvio('SELECT 1;')), true);
  g('o_ficheiro_com_begin_nao_se_monta', (() => { try { montaEnvio('BEGIN;\nSELECT 1;\nCOMMIT;'); return 'NAO_ABORTOU'; } catch (e) { return /^ABORTA: o ficheiro ja traz/.test(e.message) ? 'aborta' : 'OUTRO:' + e.message.slice(0, 40); } })(), 'aborta');
  g('a_frase_exata_passa', aceitaFrase('aplicar', FRASES.aplicar).ok, true);
  g('a_frase_do_outro_modo_rebenta', aceitaFrase('aplicar', FRASES.reverter).ok, false);
  g('a_frase_vazia_rebenta', aceitaFrase('aplicar', null).ok, false);
  g('as_duas_frases_sao_diferentes', FRASES.aplicar !== FRASES.reverter, true);
  g('as_duas_faces_julgam_estados_opostos', JSON.stringify(espera('aplicar')) !== JSON.stringify(espera('reverter')), true);
  g('a_diferenca_de_estado_tem_positivo', difereEstado({ predicado: 1, politica_nova: true }, espera('aplicar')).length, 2);
  g('a_diferenca_de_estado_calada_no_estado_cierto', difereEstado({ predicado: 0, politica_nova: false }, espera('aplicar')).length, 0);
  g('o_censo_diferente_tem_positivo', mesmoCenso({ registros: 272 }, { registros: 273 }).length, 1);
  g('o_censo_igual_nao_inventa_diferenca', mesmoCenso({ registros: 272, alertas: 5 }, { registros: 272, alertas: 5 }), []);
  g('o_pin_incompleto_aborta', (() => { try { return validarPinObj({ corpo_vivo: { md5: 'x' } }); } catch (e) { return /^ABORTA: O_PIN_FALTA/.test(e.message) ? 'aborta' : 'OUTRO:' + e.message.slice(0, 40); } })(), 'aborta');
  g('o_pin_sem_a_prova_da_reversao_aborta', (() => { try { return validarPinObj(pinCompl(true)); } catch (e) { return /^ABORTA:/.test(e.message) ? 'aborta' : 'OUTRO:' + e.message.slice(0, 40); } })(), 'aborta');
  g('o_pin_completo_passa', (() => { try { validarPinObj(pinCompl(false)); return 'passa'; } catch (e) { return 'ERRO:' + e.message.slice(0, 40); } })(), 'passa');
  // A cara do comando vem duma tabela medida e o CASE tem de contar o polcmd como texto: com o ELSE em "char"
  // o PostgreSQL corta cada rotulo numa letra, que e o defeito que deu o vermelho da conferencia sm136y.
  g('a_leitura_das_politicas_nao_deixa_o_polcmd_sem_cast', (Q.politicas.match(/pol\.polcmd(?!::text)/g) || []).length, 0);
  g('cada_letra_medida_no_catalogo_tem_rotulo', ['r', 'w', 'a', 'd', '*'].every((l) => Boolean(LETRAS[l])), true);
  g('os_rotulos_sao_palavras_e_nao_a_letra_cortada', Object.keys(LETRAS).every((l) => LETRAS[l].length > 1 && LETRAS[l] !== l), true);
  // A esperanca das politicas e por conjunto, nunca por replace de string: se a politica nova for a primeira
  // por ordem alfabetica, a virgula que o replace procura nao existe e o vermelho seria da regua, nao do banco.
  g('a_esperanca_da_aplicacao_acrescenta_so_a_nova', ordenaNomes(esperaPoliticas(['aaaa', 'zzzz'], 'aplicar')), ordenaNomes(['aaaa', 'zzzz', POLITICA_NOVA]));
  g('a_esperanca_da_reversao_tira_so_a_nova', ordenaNomes(esperaPoliticas(['aaaa', POLITICA_NOVA, 'zzzz'], 'reverter')), 'aaaa,zzzz');
  g('a_politica_primeira_por_ordem_nao_parte_a_regra', ordenaNomes(esperaPoliticas([POLITICA_NOVA, 'zzzz'], 'reverter')), 'zzzz');
  g('a_perda_duma_politica_legitima_rebenta_na_regua', ordenaNomes(['aaaa']) !== ordenaNomes(esperaPoliticas(['aaaa', 'zzzz'], 'aplicar')), true);
  let vermelhos = 0;
  for (const [n, d, e] of casos) {
    const ok = JSON.stringify(d) === JSON.stringify(e);
    if (!ok) vermelhos++;
    console.log((ok ? 'VERDE   ' : 'VERMELHO ') + n + ' = ' + JSON.stringify(d));
  }
  console.log('P312_SELFTESTE ' + casos.length + '/' + vermelhos + ' · maus=' + JSON.stringify(casos.filter((c) => JSON.stringify(c[1]) !== JSON.stringify(c[2])).map((c) => c[0])));
  const wSelf = escreveRegisto('selfteste', {
    modo: 'selfteste', em: new Date().toISOString(), sufixo: SUF,
    casos: casos.map((c) => ({ nome: c[0], dado: c[1], esperado: c[2], verde: JSON.stringify(c[1]) === JSON.stringify(c[2]) })),
    contagem: { casos: casos.length, vermelhos },
    veredito: vermelhos ? 'SELFTESTE_VERMELHO' : 'SELFTESTE_VERDE',
    o_que_prova: 'as ' + casos.length + ' predicoes desta peca foram corridas com os fixtures delas; o registo guarda o dado e o esperado de cada uma, por isso a cifra do print nao e lembrada.',
    o_que_NAO_prova: 'nada do banco: o selfteste nao envia frase nenhuma nem le estado vivo, e nao prova que a candidata funcione.',
  });
  console.log('P312_REGISTO ' + wSelf.caminho + ' ' + wSelf.bytes + 'B/' + wSelf.md5.slice(0, 12));
  process.exit(vermelhos ? 1 : 0);
}

function pinCompl(semProva) {
  return {
    origem: 'fixture', em: 'x', corpo_vivo: { md5: 'a', bytes: 1 }, ainda_vivo_igual_ao_lido: !semProva,
    corpo_candidato: { md5: 'b' }, ficheiros: { ddl_md5: 'c', ddl_bytes: 1, reversao_md5: 'd', reversao_bytes: 1 },
    emissor: { bytes: 1, md5: 'e' },
  };
}
function validarPinObj(j, rel) {
  const falta = [];
  for (const [k, v] of [
    ['corpo_vivo.md5', j.corpo_vivo && j.corpo_vivo.md5],
    ['corpo_candidato.md5', j.corpo_candidato && j.corpo_candidato.md5],
    ['ficheiros.ddl_md5', j.ficheiros && j.ficheiros.ddl_md5],
    ['ficheiros.reversao_md5', j.ficheiros && j.ficheiros.reversao_md5],
  ]) if (!v) falta.push(k);
  if (falta.length) throw new Error('ABORTA: O_PIN_FALTA ' + falta.join(',') + ' em ' + (rel || 'fixture'));
  if (j.ainda_vivo_igual_ao_lido !== true) throw new Error('ABORTA: O_PIN_NAO_CERTIFICA_A_REVERSAO');
  return true;
}

// =====================================================================
// --- leitura viva: so frases SELECT/WITH, com contador que prova que nenhuma escrita foi tentada
function fazLeitor(reg) {
  return async function le(q, rotulo) {
    if (!/^\s*(select|with)\b/i.test(q)) { reg.escritas_tentadas++; throw new Error('ABORTA: o modo de leitura pediu uma frase que nao e SELECT (' + rotulo + ')'); }
    const r = await sql(q);
    const linhas = Array.isArray(r) ? r : (r && Array.isArray(r.result) ? r.result : null);
    if (linhas === null) throw new Error('ABORTA: forma de saida inesperada em ' + rotulo + ': ' + JSON.stringify(r).slice(0, 160));
    reg.leituras_de_estado++;
    return { linhas, rotulo };
  };
}

const Q = {
  corpo: "select pg_get_functiondef(p.oid) as def from pg_proc p join pg_namespace o on o.oid=p.pronamespace where o.nspname='public' and p.proname='" + RPC + "';",
  predicado: "select count(*)::int as n from pg_proc p join pg_namespace o on o.oid=p.pronamespace where o.nspname='public' and p.proname='" + PREDICADO + "';",
  politicas: "select pol.polname as nome, pol.polcmd::text as letra, " + CASE_COMANDO + " as comando, coalesce(pg_get_expr(pol.polqual, pol.polrelid),'') as qual from pg_policy pol join pg_class c on c.oid=pol.polrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relname='gate_checkins' order by pol.polname;",
  censo: "select (select count(*)::int from public.gate_checkins) as registros, (select count(*)::int from public.gate_entry_alerts) as alertas, (select count(*)::int from public.profiles) as perfis, (select count(*)::int from public.gate_badges where active=true) as crachas_vivos;",
  grants: "select c.relrowsecurity as rls, c.relforcerowsecurity as forca, coalesce((select string_agg(distinct r.rolname, ',' order by r.rolname) from pg_proc p join pg_namespace n on n.oid=p.pronamespace join aclexplode(p.proacl) a on true join pg_roles r on r.oid=a.grantee where n.nspname='public' and p.proname='" + RPC + "' and a.privilege_type='EXECUTE'),'') as execute_no_rpc, coalesce((select string_agg(distinct r.rolname, ',' order by r.rolname) from pg_proc p join pg_namespace n on n.oid=p.pronamespace join aclexplode(p.proacl) a on true join pg_roles r on r.oid=a.grantee where n.nspname='public' and p.proname='" + PREDICADO + "' and a.privilege_type='EXECUTE'),'') as execute_no_predicado from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relname='gate_checkins';",
  wrapper: "select count(*)::int as n from pg_proc p join pg_namespace o on o.oid=p.pronamespace where o.nspname='public' and p.proname='" + RPC + "_v2';",
};

async function leEstado(le) {
  const corpo = (await le(Q.corpo, 'corpo')).linhas;
  if (corpo.length !== 1) throw new Error('ABORTA: ' + RPC + ' resolve em ' + corpo.length + ' linhas - o alvo nao pode ser ambiguo');
  const def = corpo[0].def;
  const pred = (await le(Q.predicado, 'predicado')).linhas[0].n;
  const pols = (await le(Q.politicas, 'politicas')).linhas;
  const cen = (await le(Q.censo, 'censo')).linhas[0];
  const gr = (await le(Q.grants, 'grants')).linhas[0];
  const wr = (await le(Q.wrapper, 'wrapper')).linhas[0].n;
  return {
    corpo: { bytes: Buffer.byteLength(def, 'utf8'), md5: md5(def) },
    alvo: { predicado: Number(pred), politica_nova: pols.some((p) => p.nome === POLITICA_NOVA) },
    politicas: pols.map((p) => ({ nome: p.nome, letra: p.letra, comando: p.comando, qual: p.qual })),
    censo: { registros: Number(cen.registros), alertas: Number(cen.alertas), perfis: Number(cen.perfis), crachas_vivos: Number(cen.crachas_vivos) },
    grants: { rls: gr.rls, forca: gr.forca, execute_no_rpc: gr.execute_no_rpc, execute_no_predicado: gr.execute_no_predicado },
    wrapper_v2: Number(wr),
  };
}

function nomeiaPoliticas(est) {
  return est.politicas.map((p) => p.nome + '[' + p.comando.toLowerCase() + ']').join(' ');
}
function nomesDasPoliticas(est) { return est.politicas.map((p) => p.nome); }

// --- portoes comuns a todas as faces vivas; cada um declara o que julga e porque existe
function portoesDaCandidata(txt, pin, modo) {
  const ficha = modo === 'reverter' ? { caminho: F_REV, md5: pin.reversao_md5, bytes: pin.reversao_bytes } : { caminho: F_DDL, md5: pin.ddl_md5, bytes: pin.ddl_bytes };
  const p = pegaTxt(ficha.caminho, txt);
  const per = perigos(txt);
  const r = [];
  const g = (nome, verde, detalhe) => r.push({ nome, verde, detalhe });
  g('a_ficha_bate_com_o_pin', p.md5 === ficha.md5 && p.bytes === ficha.bytes, p.md5.slice(0, 12) + '/' + p.bytes + ' vs pin ' + ficha.md5.slice(0, 12) + '/' + ficha.bytes);
  g('nenhuma_escrita_de_linha_fora_dos_blocos', per.delete_fora === 0 && per.update_fora === 0 && per.insert_fora === 0, JSON.stringify(per));
  g('nenhum_objecto_vivo_se_apaga', per.drop_de_objecto_vivo === 0, 'drop_de_objecto_vivo=' + per.drop_de_objecto_vivo);
  g('os_blocos_dollar_estao_equilibrados', per.ocorrencias_do_fecho % 2 === 0, 'ocorrencias_do_fecho=' + per.ocorrencias_do_fecho);
  return { vermelhos: r.filter((x) => !x.verde).map((x) => x.nome + ' :: ' + x.detalhe), portoes: r };
}

function escreveRegisto(modo, obj) {
  const p = join(REPO, 'evidence', 'p312-pen62-' + modo + '-' + SUF + '.json');
  if (existsSync(p)) throw new Error('ABORTA: a captura ja existe - ' + p + ' tem ' + statSync(p).size + ' bytes; sobrescreve-la apagaria a corrida que os portoes citam');
  obj.emissor = PEGADA;
  obj.peca = 'scripts/p312-aplicador-da-pen62-pelo-papel.mjs';
  writeFileSync(p, JSON.stringify(obj, null, 1) + '\n');
  return { caminho: 'evidence/p312-pen62-' + modo + '-' + SUF + '.json', bytes: statSync(p).size, md5: md5(readFileSync(p, 'utf8')) };
}

async function faceViva(modo) {
  const reg = { modo, em: new Date().toISOString(), leituras_de_estado: 0, escritas_tentadas: 0 };
  const le = fazLeitor(reg);
  const pin = lePin(flag('--pin'));
  const txtFicheiro = leTxt(modo === 'reverter' ? F_REV : F_DDL);
  const cand = portoesDaCandidata(txtFicheiro, pin, modo);
  const estadoAntes = await leEstado(le);
  const frase = aceitaFrase(modo === 'aplicar' ? 'aplicar' : 'reverter', flag('--ok'));
  const vermelhos = cand.vermelhos.slice();

  // o preflight do comando tem de ser desta mesma candidata e deste mesmo estado
  const pfRel = flag('--preflight');
  let pf = null;
  if (!pfRel) vermelhos.push('falta_o_preflight :: o modo exige --preflight <registo do preflight-live>');
  else {
    pf = leJson(pfRel);
    if (pf.modo !== 'preflight-live') vermelhos.push('preflight_da_face_errada :: modo=' + pf.modo);
    if (!pf.estado) vermelhos.push('preflight_sem_estado :: o registo nao declara o estado lido');
    else if (JSON.stringify(pf.estado.corpo) !== JSON.stringify(estadoAntes.corpo)) vermelhos.push('o_corpo_mudou_desde_o_preflight :: ' + JSON.stringify(pf.estado.corpo) + ' vs ' + JSON.stringify(estadoAntes.corpo));
    else if (JSON.stringify(pf.estado.censo) !== JSON.stringify(estadoAntes.censo)) vermelhos.push('o_censo_mudou_desde_o_preflight :: ' + JSON.stringify(pf.estado.censo) + ' vs ' + JSON.stringify(estadoAntes.censo));
    if (pf.pino && pf.pino.ddl_md5 !== pin.ddl_md5) vermelhos.push('o_preflight_pino_outra_candidata :: ' + String(pf.pino.ddl_md5).slice(0, 12) + ' vs ' + pin.ddl_md5.slice(0, 12));
  }
  if (!frase.ok) vermelhos.push('frase :: ' + (frase.causa || '') + ' pedida=' + (frase.pedida || 0) + ' dada=' + (frase.dada === undefined ? 'null' : frase.dada));
  const dif = difereEstado(estadoAntes.alvo, espera(modo));
  if (dif.length) vermelhos.push('estado_alvo :: ' + dif.join(' | '));

  const envio = vermelhos.length ? null : montaEnvio(txtFicheiro);
  let resposta = null;
  if (envio) {
    const r = await sql(envio);
    resposta = { http_ok: true, forma: Array.isArray(r) ? 'array' : typeof r, bytes_enviados: Buffer.byteLength(envio, 'utf8'), md5_enviado: md5(envio) };
  }
  const estadoDepois = await leEstado(le);
  const difDepois = difereEstado(estadoDepois.alvo, espera(modo === 'aplicar' ? 'reverter' : 'aplicar'));
  if (envio && difDepois.length) vermelhos.push('estado_depois :: ' + difDepois.join(' | '));
  const deltaCenso = mesmoCenso(estadoAntes.censo, estadoDepois.censo);
  if (envio && deltaCenso.length) vermelhos.push('linhas_movidas :: ' + deltaCenso.join(' | '));
  if (envio) {
    const corpoCierto = modo === 'aplicar' ? estadoDepois.corpo.md5 === pin.candidato_md5 : estadoDepois.corpo.md5 === pin.vivo_md5;
    if (!corpoCierto) vermelhos.push('o_corpo_nao_bate :: ' + JSON.stringify(estadoDepois.corpo) + ' esperado ' + (modo === 'aplicar' ? pin.candidato_md5 : pin.vivo_md5));
    const nomesAntes = nomesDasPoliticas(estadoAntes);
    const nomesDepois = nomesDasPoliticas(estadoDepois);
    const esperados = esperaPoliticas(nomesAntes, modo);
    if (ordenaNomes(nomesDepois) !== ordenaNomes(esperados)) vermelhos.push('as_politicas_mudaram_fora_do_esperado :: depois=' + ordenaNomes(nomesDepois) + ' esperado=' + ordenaNomes(esperados));
    if (modo === 'aplicar' && !estadoDepois.grants.execute_no_predicado.split(',').includes('authenticated')) vermelhos.push('o_grant_falta :: execute_no_predicado=' + estadoDepois.grants.execute_no_predicado);
    if (modo === 'reverter' && estadoDepois.alvo.predicado !== 0) vermelhos.push('o_predicado_sobreviveu :: ' + estadoDepois.grants.execute_no_predicado);
    if (estadoDepois.wrapper_v2 !== estadoAntes.wrapper_v2) vermelhos.push('o_wrapper_mudou :: ' + estadoAntes.wrapper_v2 + ' -> ' + estadoDepois.wrapper_v2);
  }

  const verde = vermelhos.length === 0;
  const obj = {
    modo, em: reg.em, sufixo: SUF, pino: pin, preflight: pfRel ? { caminho: pfRel, bytes: Buffer.byteLength(leTxt(pfRel)), md5: md5(leTxt(pfRel)) } : null,
    frase: { declarada: FRASES[modo === 'aplicar' ? 'aplicar' : 'reverter'], recebida: flag('--ok') || null, igual: frase.ok, origem_da_autorizacao: 'o "resolva todas, tem o meu ok" do dono em 04/12, resposta a porta (I) da tabela do §SM.135'},
    ficha: modo === 'reverter' ? pegaTxt(F_REV, txtFicheiro) : pegaTxt(F_DDL, txtFicheiro),
    envio: envio ? { bytes: Buffer.byteLength(envio, 'utf8'), md5: md5(envio), wrapper: 'BEGIN; … COMMIT; acrescentado por esta peca, nao presente na ficha' } : null,
    resposta,
    estado_antes: estadoAntes, estado_depois: estadoDepois,
    delta_censo: deltaCenso,
    portoes: cand.portoes, vermelhos,
    veredito: verde ? (modo === 'aplicar' ? 'PEN62_APLICADA' : 'PEN62_REVERTIDA') : (modo === 'aplicar' ? 'PEN62_NAO_APLICADA_VERMELHO' : 'PEN62_NAO_REVERTIDA_VERMELHO'),
    leituras_de_estado: reg.leituras_de_estado, escritas_tentadas: reg.escritas_tentadas,
    escreveu_banco: Boolean(envio),
    o_que_prova: verde
      ? (modo === 'aplicar'
        ? 'a candidata foi enviada como uma transacao unica, o corpo vivo passou a bate com o md5 candidato do pino e o censo das linhas nao se moveu; as politicas de antes continuam todas la, mais a nova.'
        : 'o corpo vivo voltou a bate com o md5 do pre-vo do p311, o predicado e a politica novos nao existem, as outras politicas estao todas la e o censo nao se moveu.')
      : 'nada: a corrida ficou vermelha e o banco nao foi tocado.',
    o_que_NAO_prova: verde
      ? 'nao prova que um Monitor registe no aplicativo - isso e a passada de navegador do ciclo, nem que a candidata v152/v153 esteja no ar.'
      : 'nada foi executado.',
  };
  const w = escreveRegisto(modo, obj);
  console.log('P312_' + modo.toUpperCase() + ' ' + obj.veredito + ' · portoes_da_ficha=' + cand.portoes.length + '/' + (cand.portoes.length - cand.vermelhos.length) + ' · vermelhos_da_corrida=' + vermelhos.length + ' ' + JSON.stringify(vermelhos) + ' · escreveu_banco=' + obj.escreveu_banco + ' · leituras=' + obj.leituras_de_estado + ' · escritas_tentadas=' + reg.escritas_tentadas);
  console.log('P312_ESTADO antes=' + JSON.stringify(estadoAntes.alvo) + ' depois=' + JSON.stringify(estadoDepois.alvo) + ' corpo_antes=' + estadoAntes.corpo.md5.slice(0, 12) + ' corpo_depois=' + estadoDepois.corpo.md5.slice(0, 12) + ' censo=' + JSON.stringify(estadoDepois.censo));
  console.log('P312_REGISTO ' + w.caminho + ' ' + w.bytes + 'B/' + w.md5.slice(0, 12));
  process.exit(vermelhos.length ? 1 : 0);
}

async function runPreflight() {
  const reg = { modo: 'preflight-live', em: new Date().toISOString(), leituras_de_estado: 0, escritas_tentadas: 0 };
  const le = fazLeitor(reg);
  const pin = lePin(flag('--pin'));
  const estado = await leEstado(le);
  const vermelhos = [];
  if (estado.corpo.md5 !== pin.vivo_md5 && estado.corpo.md5 !== pin.candidato_md5) vermelhos.push('o_corpo_vivo_nao_e_nem_o_do_pin_nem_o_da_candidata :: ' + JSON.stringify(estado.corpo) + ' pin_vivo=' + pin.vivo_md5.slice(0, 12) + ' pin_candidato=' + pin.candidato_md5.slice(0, 12));
  const dif = difereEstado(estado.alvo, espera('aplicar'));
  const ja_aplicada = estado.corpo.md5 === pin.candidato_md5 || estado.alvo.predicado === 1 || estado.alvo.politica_nova;
  const ddl = leTxt(F_DDL);
  const cand = portoesDaCandidata(ddl, pin, 'aplicar');
  vermelhos.push.apply(vermelhos, cand.vermelhos);
  if (ja_aplicada) vermelhos.push('a_candidata_ja_esta_aplicada :: nada a fazer, e este preflight nao e a via de re-aplicacao');
  else if (dif.length) vermelhos.push('estado_alvo :: ' + dif.join(' | '));
  const verde = vermelhos.length === 0;
  const obj = {
    modo: 'preflight-live', em: reg.em, sufixo: SUF, pino: { origem: pin.origem, em: pin.em, vivo_md5: pin.vivo_md5, candidato_md5: pin.candidato_md5, ddl_md5: pin.ddl_md5, reversao_md5: pin.reversao_md5 },
    pino_de_ficha: { ddl: pegaTxt(F_DDL, ddl), reversao: pegaTxt(F_REV, leTxt(F_REV)) },
    estado, politicas_por_nome: nomeiaPoliticas(estado),
    frases_declaradas: FRASES, origem_da_autorizacao: 'porta (I) da tabela do §SM.135, resolvida pelo "resolva todas, tem o meu ok" do dono',
    portoes: cand.portoes, vermelhos,
    veredito: verde ? 'PREFLIGHT_VERDE' : 'PREFLIGHT_VERMELHO',
    leituras_de_estado: reg.leituras_de_estado, escritas_tentadas: reg.escritas_tentadas, escreveu_banco: false,
    o_que_prova: 'o estado vivo deste instante: corpo, politicas, grants, censo, e as duas fichas de SQL bate com os digestos do registo do gerador nomeado no comando.',
    o_que_NAO_prova: 'nao aplica nada: o aplicar re-lee o estado e exige que ele seja igual ao deste registo, linha a linha.',
  };
  const w = escreveRegisto('preflight-live', obj);
  console.log('P312_PREFLIGHT ' + obj.veredito + ' · portoes_da_ficha=' + cand.portoes.length + '/' + (cand.portoes.length - cand.vermelhos.length) + ' · vermelhos_da_corrida=' + vermelhos.length + ' ' + JSON.stringify(vermelhos) + ' · escreveu_banco=false · leituras=' + reg.leituras_de_estado + ' · escritas_tentadas=' + reg.escritas_tentadas);
  console.log('P312_ESTADO corpo=' + JSON.stringify(estado.corpo) + ' alvo=' + JSON.stringify(estado.alvo) + ' censo=' + JSON.stringify(estado.censo) + ' grants=' + JSON.stringify(estado.grants));
  console.log('P312_POLITICAS ' + obj.politicas_por_nome);
  console.log('P312_REGISTO ' + w.caminho + ' ' + w.bytes + 'B/' + w.md5.slice(0, 12));
  process.exit(vermelhos.length ? 1 : 0);
}

async function runConferencia() {
  const reg = { modo: 'conferir', em: new Date().toISOString(), leituras_de_estado: 0, escritas_tentadas: 0 };
  const le = fazLeitor(reg);
  const pin = lePin(flag('--pin'));
  const deRel = flag('--conferir-de');
  if (!deRel) throw new Error('ABORTA: --conferir exige --conferir-de <registo de aplicacao>');
  const de = leJson(deRel);
  if (de.modo !== 'aplicar') throw new Error('ABORTA: o registo nomeado e do modo ' + de.modo + ', a conferencia julga uma corrida de aplicacao');
  const estado = await leEstado(le);
  const vermelhos = [];
  const g = (nome, verde, detalhe) => vermelhos.push(verde ? null : nome + ' :: ' + detalhe);
  g('o_corpo_e_o_candidato_do_pin', estado.corpo.md5 === pin.candidato_md5, JSON.stringify(estado.corpo) + ' vs ' + pin.candidato_md5);
  g('o_predicado_vive', estado.alvo.predicado === 1, 'predicado=' + estado.alvo.predicado);
  g('a_politica_nova_vive', estado.alvo.politica_nova === true, 'politica_nova=' + estado.alvo.politica_nova);
  const nova = estado.politicas.filter((p) => p.nome === POLITICA_NOVA);
  g('a_politica_nova_e_de_papel_de_select', nova.length === 1 && nova[0].comando === LETRAS[LETRA_SELECT] && nova[0].letra === LETRA_SELECT && /is_monitor\(\)/.test(nova[0].qual) && !nova[0].qual.includes('staff_schools'), JSON.stringify(nova));
  const deAntes = (de.estado_antes && de.estado_antes.politicas) || [];
  // Igualdade por nome e qual: o rotulo do comando nao se compara com o dum registo feito por um leitor que o
  // cortava em S. O que cada politica e hoje julga-se pela letra, no portao abaixo, e nao pela palavra gravada.
  g('nenhuma_politica_de_antes_se_perdeu', deAntes.length > 0 && deAntes.every((p) => estado.politicas.some((q) => q.nome === p.nome && q.qual === p.qual)), 'de_antes=' + deAntes.length + ' agora=' + estado.politicas.length);
  const outras = estado.politicas.filter((p) => p.nome !== POLITICA_NOVA);
  g('as_politicas_de_antes_sao_todas_de_leitura', outras.length === deAntes.length && outras.every((p) => p.letra === LETRA_SELECT), JSON.stringify(outras.map((p) => p.nome + '=' + p.letra)));
  g('o_censo_nao_se_moveu', mesmoCenso(de.estado_antes.censo, estado.censo).length === 0, JSON.stringify(mesmoCenso(de.estado_antes.censo, estado.censo)));
  g('o_grant_do_predicado_esta_la', estado.grants.execute_no_predicado.split(',').includes('authenticated'), 'execute_no_predicado=' + estado.grants.execute_no_predicado);
  g('o_grant_do_rpc_nao_se_perdeu', estado.grants.execute_no_rpc.includes('authenticated'), 'execute_no_rpc=' + estado.grants.execute_no_rpc);
  g('o_rls_da_mesa_e_o_mesmo', estado.grants.rls === de.estado_antes.grants.rls && estado.grants.forca === de.estado_antes.grants.forca, JSON.stringify(estado.grants) + ' vs ' + JSON.stringify(de.estado_antes.grants));
  g('o_wrapper_v2_intacto', estado.wrapper_v2 === de.estado_depois.wrapper_v2, estado.wrapper_v2 + ' vs ' + de.estado_depois.wrapper_v2);
  // O numero de portoes conta-se do caminho corrido, nunca duma cifra lembrada no print: cada g() acrescenta
  // uma linha (null quando verde), por isso o tamanho antes do filtro e a quantidade julgada.
  const portoes_julgados = vermelhos.length;
  const limpos = vermelhos.filter(Boolean);
  const obj = {
    modo: 'conferir', em: reg.em, sufixo: SUF, pino: pin, conferido_de: { caminho: deRel, bytes: Buffer.byteLength(leTxt(deRel)), md5: md5(leTxt(deRel)) },
    estado, politicas_por_nome: nomeiaPoliticas(estado), portoes_julgados, vermelhos: limpos,
    veredito: limpos.length ? 'CONFERENCIA_VERMELHO' : 'CONFERENCIA_VERDE',
    leituras_de_estado: reg.leituras_de_estado, escritas_tentadas: reg.escritas_tentadas, escreveu_banco: false,
    o_que_prova: 'o estado vivo deste instante bate, campo a campo, com o que a corrida de aplicacao registou e com os digestos do pino.',
    o_que_NAO_prova: 'nao prova a passada de navegador dos dois perfis nem a publicacao de candidata alguma.',
  };
  const w = escreveRegisto('conferir', obj);
  console.log('P312_CONFERENCIA ' + obj.veredito + ' · portoes=' + portoes_julgados + '/' + (portoes_julgados - limpos.length) + ' · vermelhos=' + JSON.stringify(limpos) + ' · escreveu_banco=false · escritas_tentadas=' + reg.escritas_tentadas);
  console.log('P312_ESTADO corpo=' + JSON.stringify(estado.corpo) + ' alvo=' + JSON.stringify(estado.alvo) + ' censo=' + JSON.stringify(estado.censo) + ' pred_grants=' + estado.grants.execute_no_predicado);
  console.log('P312_POLITICAS ' + obj.politicas_por_nome);
  console.log('P312_REGISTO ' + w.caminho + ' ' + w.bytes + 'B/' + w.md5.slice(0, 12));
  process.exit(limpos.length ? 1 : 0);
}

const MODOS = [SELFTESTE, PREFLIGHT, APLICAR, CONFERENCIA, REVERTER].filter(Boolean).length;
if (MODOS !== 1) { console.log('ABORTA: um unico modo por corrida (--selfteste | --preflight-live | --aplicar | --conferir | --reverter)'); process.exit(2); }
if (SELFTESTE) runSelfteste();
if (PREFLIGHT) await runPreflight();
else if (CONFERENCIA) await runConferencia();
else await faceViva(APLICAR ? 'aplicar' : 'reverter');
