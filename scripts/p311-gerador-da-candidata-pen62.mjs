// PEN-62 — gerador da candidata de DDL que abre ao MONITOR o registo de entrada por QR, sem aplicar.
// Uso: node scripts/p311-gerador-da-candidata-pen62.mjs --selfteste
//      node scripts/p311-gerador-da-candidata-pen62.mjs --escreve P311_SUF=<sufixo>
//
// Porque esta peca existe: o brief da portaria exige que Porteiro E Monitor registrem entrada por QR
// independentemente do turno. A causa de frontend fecha-se na candidata v152; a do Monitor e no banco e
// esta medida (registos qr-caminho-de-escrever-sm135p.json, de 2026-12-04T19:10:11.936Z, 7 201 B,
// emissor 3 860 B / 5112e03c9b0ab37b51ecee36b79183fc; e qr-corpo-do-v2-sm135q.json, 1 926 B, def
// 1 096 B / ba88c31bf48a5a7f1de6d62ce5434576): o register_gate_checkin_v2 e um wrapper de seis
// argumentos sobre register_gate_checkin, logo o guard vivo e o do corpo v1 -
// "if not public.is_gatekeeper()" - e is_gatekeeper() le current_role() in ('gatekeeper','developer'),
// que NAO inclui 'monitor'. gate_checkins tem quatro politicas, todas de SELECT, e zero de escrita.
//
// Porque o corpo NAO se dactilografa: a definicao viva tem 3 873 B (md5 f43e20be8633b52a1d29cf130eddd2d8)
// e reescreve-la a mao e por-la errada sem que nenhum portao dê conta. Aqui o corpo le-se do catalogo,
// substitui-se a ancora do guard, com ocorrencia declarada e contada pela peca, e a reversao devolve os
// bytes exactos lidos - a
// igualdade md5 antes/depois e portao, nao promessa.
//
// Additivo por desenho, porque o brief diz "Nao remover mecanismos de seguridad e existentes":
//   (1) is_gatekeeper() NAO se mexe - e usada por gate_badges_gatekeeper_read e
//       gate_entry_alerts_gatekeeper_read, e alarga-la silenciaria a leitura de crachas e alertas;
//   (2) nasce can_register_gate_entry() = is_gatekeeper() OR is_monitor(), com GRANT EXECUTE a
//       authenticated (precedente: o GRANT dos predicados de escopo, sem o qual a RLS rebate);
//   (3) o guard do RPC passa a usar o predicado novo;
//   (4) a perna do monitor e de PAPEL, nao de vinculo de escola. O desenho primeiro pedia um
//       staff_schools pelo molde de gate_badges_staff_manage, e foi medido contra o catalogo (captura
//       qr-escopo-vivo-sm136i.txt, de 2026-12-05T01:15:48.660Z, 4 033 B / e3efce0bb5e99b29db9d1adc87049df3,
//       e qr-escopo-monitor-sm136j.txt, de 2026-12-05T01:16:38.740Z, 6 893 B / 79d9a7ce0c2e0c0ef0b1b22c5e009388):
//       os quatro profissionais de portaria tem zero vinculos, a CHECK staff_schools_role_check so aceita
//       director, coordinator, secretary e education_supervisor, e o feixe servido nao contem nenhuma
//       insercao nessa mesa - a clausula nao teria como ser satisfeita por nenhum Monitor existente, e a
//       DDL autorizaria o papel para o recusar logo a seguir. As 14 politicas vivas que citam o Monitor sao
//       todas de papel (students_monitor_read, classes_monitor_read, gate_entry_alerts_monitor_read), e a
//       leitura de gate_checkins pelo Porteiro tambem e: gate_checkins_gatekeeper_read USING is_gatekeeper().
//       O escopo por escola do Monitor passa a linha propria do ledger, com o custo escrito, e nao se
//       resolve por DDL que se auto-recusa;
//   (5) politica nova gate_checkins_monitor_read, PERMISSIVE, ao lado das quatro existentes, pelo molde da
//       do Porteiro.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const REPO = dirname(dirname(fileURLToPath(import.meta.url)));
const SQL_DIR = join(REPO, 'sql');
const EV_DIR = join(REPO, 'evidence');
const SELFTESTE = process.argv.includes('--selfteste');
const ESCREVE = process.argv.includes('--escreve');
const SUF = process.env.P311_SUF;
const REF = 'yyzqoxlkcvqpessypfjo';

// O acento compoe-se por codepoint: a palavra vai para o ficheiro SQL gerado, e o varredor de escrita
// deste repo nao perdoaria um glifo injectado pela minha propria edicao.
const CRASE = String.fromCharCode(0xE0); // a com crase da preposicao, composto e nao dactilografado
const GUARD_ANTES = "if not public.is_gatekeeper() then raise exception 'Acesso restrito ao porteiro'; end if;";
const GUARD_DEPOIS = "if not public.can_register_gate_entry() then raise exception 'Acesso restrito " + CRASE + " Portaria (Porteiro ou Monitor)'; end if;";

const md5 = (s) => createHash('md5').update(s, 'utf8').digest('hex');
const PREDS = [
  { id: 'guard', antes: GUARD_ANTES, depois: GUARD_DEPOIS },
];

function deriva(corpo) {
  let saida = corpo;
  for (const p of PREDS) {
    const partes = saida.split(p.antes);
    if (partes.length - 1 !== 1) {
      throw new Error('ABORTA: ANCORA ' + p.id + ' ocorrencias=' + (partes.length - 1) + ' declarado=1 - o corpo lido do catalogo ja nao e o que a peca sabe');
    }
    saida = partes.join(p.depois);
  }
  return saida;
}
const inverte = (corpo) => {
  let saida = corpo;
  for (const p of PREDS.slice().reverse()) {
    const partes = saida.split(p.depois);
    if (partes.length - 1 !== 1) throw new Error('ABORTA: INVERSAO ' + p.id + ' ocorrencias=' + (partes.length - 1));
    saida = partes.join(p.antes);
  }
  return saida;
};

const CAB = [
  '-- PEN-62 candidata: registro de entrada por QR pelo perfil Monitor, pelo papel, sem pedir turno.',
  '-- NAO APLICADA: gerada por scripts/p311-gerador-da-candidata-pen62.mjs. Apply exige OK literal do dono.',
  '-- Additivo: nenhuma politica existente se apaga, nenhum grant se retira, is_gatekeeper() nao se mexe.',
  '',
].join('\n');

function ddlDoCorpo(corpoNovo) {
  const corpoNovoTerminado = termina(corpoNovo);
  return CAB +
    '-- (1) predicado novo, para nao alargar is_gatekeeper(), que tambem governa crachas e alertas.\n' +
    "CREATE OR REPLACE FUNCTION public.can_register_gate_entry()\n" +
    ' RETURNS boolean\n LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO \'\' AS $function$\n' +
    "  select coalesce(public.is_gatekeeper() or public.is_monitor(), false)\n" +
    '$function$;\n\n' +
    '-- (2) sem este grant a RLS e o RPC rebentam para authenticated (precedente: GRANT dos predicados de escopo).\n' +
    'GRANT EXECUTE ON FUNCTION public.can_register_gate_entry() TO authenticated;\n\n' +
    '-- (3) o caminho de escrita passa a aceitar o Monitor; os demais guardas do corpo ficam como estao.\n' +
    corpoNovoTerminado + '\n\n' +
    '-- (4) leitura do proprio registro para o Monitor, pelo molde de gate_checkins_gatekeeper_read.\n' +
    'CREATE POLICY gate_checkins_monitor_read ON public.gate_checkins\n' +
    ' FOR SELECT TO authenticated USING (public.is_monitor());\n';
}

// pg_get_functiondef devolve o corpo sem ';' no fim do bloco. Manda-lo num script com mais frases a
// seguir rebate em 42601 (medido em qr-parser-de-statements-sm135s.json: a mesma forma sem ';' da
// erro na linha seguinte; com ';' da 201). A guarda conta os fechos, nao confia na memoria.
const FECHO = '$' + 'function' + '$';
function faltamTerminador(s) {
  const faltam = [];
  let i = -1;
  let n = 0;
  while ((i = s.indexOf(FECHO, i + 1)) !== -1) {
    n++;
    if (n % 2 === 0 && s[i + FECHO.length] !== ';') faltam.push(n / 2);
  }
  if (n % 2 !== 0) faltam.push('IMPARES');
  return faltam;
}
function termina(s) {
  let out = '';
  let i = 0;
  let n = 0;
  for (;;) {
    const j = s.indexOf(FECHO, i);
    if (j === -1) { out += s.slice(i); break; }
    out += s.slice(i, j + FECHO.length);
    n++;
    if (n % 2 === 0 && s[j + FECHO.length] !== ';') out += ';';
    i = j + FECHO.length;
  }
  return out;
}

function reversaoDoCorpo(corpoVivo) {
  return CAB +
    '-- Reversao: devolve o corpo vivo lido no pre-vo, apaga a politica e o predicado novos.\n' +
    'DROP POLICY IF EXISTS gate_checkins_monitor_read ON public.gate_checkins;\n\n' +
    termina(corpoVivo) + '\n\n' +
    'REVOKE EXECUTE ON FUNCTION public.can_register_gate_entry() FROM authenticated;\n' +
    'DROP FUNCTION IF EXISTS public.can_register_gate_entry();\n';
}

// A familia proibida define-se por faixas, nunca por lista de glifos lembrados: foi assim que um
// codepoint de CJK entrou num comentario meu e me passou verde pelo varredor anterior.
const FAIXAS_PROIBIDAS = [[0x3000, 0x9FFF], [0xAC00, 0xD7AF], [0x0400, 0x04FF], [0x0600, 0x06FF], [0x0E00, 0x0E7F]];
function glifosProibidos(s) {
  const out = [];
  for (const ch of s) {
    const cp = ch.codePointAt(0);
    if (FAIXAS_PROIBIDAS.some(([a, b]) => cp >= a && cp <= b)) out.push(cp.toString(16).toUpperCase());
  }
  return out;
}
function acentosDe(s, codepoint) {
  let n = 0;
  for (const ch of s) if (ch.codePointAt(0) === codepoint) n++;
  return n;
}

if (SELFTESTE) {
  const FALSO = GUARD_ANTES + "\n" + "-- resto do corpo tal como o catalogo o devolve\n";
  const casos = [];
  const g = (nome, dado, esperado) => { casos.push([nome, dado, esperado]); };
  g('a_deriva_troca_o_guard', deriva(FALSO).includes(GUARD_DEPOIS), true);
  g('a_deriva_nao_duplica_o_guard', deriva(FALSO).split(GUARD_DEPOIS).length - 1, 1);
  g('a_inversao_devolve_os_bytes', inverte(deriva(FALSO)) === FALSO, true);
  g('a_ilha_do_guard_nao_tem_positivo_vivo', (() => { try { deriva('select 1;'); return 'NAO_ABORTOU'; } catch (e) { return /^ABORTA: ANCORA guard/.test(e.message) ? 'aborta' : 'OUTRO:' + e.message.slice(0, 40); } })(), 'aborta');
  g('a_mensagem_fala_dos_dois_papeis', GUARD_DEPOIS.includes('Porteiro') && GUARD_DEPOIS.includes('Monitor'), true);
  // A perna de vinculo de escola foi retirada do desenho (ver (4) no cabecalho). A regua que a nao-
  // existencia julga tem de ter positivo, senao e a assercao vazia de sempre. O positivo vem de um
  // fixture escrito aqui, nao do produto: dar-lhe o produto como positivo era prometer que ele ainda
  // contem a mesa, que e exactamente o que as duas assercoes abaixo negam.
  const FIXTURE_COM_MESA = ddlDoCorpo(deriva(FALSO)) + "\n  insert into public.staff_schools (profile_id, school_id, role) values ('p','s','monitor');\n";
  const contemMesa = (t) => t.split('\n').filter((l) => !l.trim().startsWith('--')).some((l) => l.includes('staff_schools'));
  g('a_regua_de_vinculo_tem_positivo_no_fixture', contemMesa(FIXTURE_COM_MESA), true);
  g('nenhuma_frase_da_ddl_pede_staff_schools', contemMesa(ddlDoCorpo(deriva(FALSO))), false);
  g('nenhuma_frase_da_reversao_pede_staff_schools', contemMesa(reversaoDoCorpo(FALSO)), false);
  // Sem indice lembrado: o que se mede e o numero de ocorrencias do codepoint, com o controlo
  // negativo escrito no mesmo folego - senao a assercao nao teria positivo possivel.
  g('a_crase_da_mensagem_ocorre_uma_vez', acentosDe(GUARD_DEPOIS, 0xE0), 1);
  g('a_falta_da_crase_dispara_na_regua', acentosDe('Acesso restrito a Portaria (Porteiro ou Monitor)', 0xE0), 0);
  g('nenhum_glifo_proibido_na_ddl', glifosProibidos(ddlDoCorpo(deriva(FALSO))), []);
  g('nenhum_glifo_proibido_na_reversao', glifosProibidos(reversaoDoCorpo(FALSO)), []);
  g('a_regua_de_glifos_tem_positivo', glifosProibidos('x' + String.fromCharCode(0x957F) + 'y'), ['957F']);
  // Os quatro casos abaixo nasceram da corrida sm135e: o corpo lido do cataloga vem sem ';' e a
  // API de query recusa a frase seguinte (42601), portanto o apply rebentaria no meio do ficheiro.
  g('a_ddl_nao_deixa_fecho_sem_ponto_e_virgula', faltamTerminador(ddlDoCorpo(deriva(FALSO))), []);
  g('a_reversao_nao_deixa_fecho_sem_ponto_e_virgula', faltamTerminador(reversaoDoCorpo(FALSO)), []);
  g('a_regua_de_terminadores_tem_positivo', faltamTerminador('a ' + FECHO + ' b ' + FECHO + ' c'), [1]);
  g('a_regua_nao_ve_o_que_ja_esta_terminado', faltamTerminador('a ' + FECHO + ' b ' + FECHO + '; c'), []);
  g('o_termina_e_idempotente', termina(termina('a ' + FECHO + ' b ' + FECHO)), 'a ' + FECHO + ' b ' + FECHO + ';');
  g('o_ddl_declara_o_predicado_novo', ddlDoCorpo('CORPO').includes('can_register_gate_entry'), true);
  g('o_ddl_declara_o_grant', ddlDoCorpo('CORPO').includes('GRANT EXECUTE ON FUNCTION public.can_register_gate_entry() TO authenticated'), true);
  g('a_politica_nova_e_de_papel_pelo_molde_do_porteiro', /CREATE POLICY gate_checkins_monitor_read[\s\S]*USING \(public\.is_monitor\(\)\);/.test(ddlDoCorpo('CORPO')), true);
  g('a_reversao_apaga_a_politica', reversaoDoCorpo('CORPO').includes('DROP POLICY IF EXISTS gate_checkins_monitor_read'), true);
  g('nenhum_objecto_existente_se_apaga', /DROP FUNCTION IF EXISTS public\.register_gate_checkin|DROP POLICY.*gate_checkins_gatekeeper_read/.test(ddlDoCorpo('CORPO')), false);
  // Replay do vermelho sm135e: o wrapper do catalogo abre em $function$ e fecha sem ';', e ha frase a
  // seguir. Sem a tag real no fixture a guarda conta zero blocos e nao tem o que julgar - foi o que me
  // deu verde num caso que nao reproduzia nada. A conta e exacta, nao '> 0'.
  const corpoBruto = 'AS ' + FECHO + '\n' + deriva(FALSO) + '\n' + FECHO + '\n';
  g('a_montagem_bruta_do_sm135e_dispara_na_guarda', faltamTerminador(CAB + '-- x\n' + corpoBruto + '-- (5)\nCREATE POLICY p ON t;\n').length, 1);
  g('a_mesma_montagem_com_termina_nao_dispara', faltamTerminador(CAB + '-- x\n' + termina(corpoBruto) + '-- (5)\nCREATE POLICY p ON t;\n'), []);
  g('o_conta_de_tags_e_por_ocorrencia_nao_por_linha', (CAB + corpoBruto).split(FECHO).length - 1, 2);
  g('o_tag_impar_aborta_na_guarda', faltamTerminador('a ' + FECHO + ' b'), ['IMPARES']);
  let vermes = 0;
  for (const [n, d, e] of casos) { const ok = JSON.stringify(d) === JSON.stringify(e); if (!ok) vermes++; console.log((ok ? 'VERDE   ' : 'VERMELHO ') + n + ' = ' + JSON.stringify(d)); }
  console.log('P311_SELFTESTE ' + casos.length + '/' + vermes + ' vermes=' + JSON.stringify(casos.filter(c => JSON.stringify(c[1]) !== JSON.stringify(c[2])).map(c => c[0])));
  process.exit(vermes ? 1 : 0);
}

if (!ESCREVE) throw new Error('ABORTA: nada e escrito sem --escreve; --selfteste nao toca no disco');
if (!SUF) throw new Error('ABORTA: P311_SUF e obrigatorio - sobrescrever o registo apaga a corrida anterior');
const DDL = join(SQL_DIR, 'pen-62-monitor-registro-qr-ddl.sql');
const REV = join(SQL_DIR, 'pen-62-monitor-registro-qr-reversao.sql');
const REG = join(EV_DIR, 'p311-gerador-da-candidata-pen62-' + SUF + '.json');
// As duas fichas de SQL podem ser re-emitidas (foi o que a medicao do escopo pediu), o registo nunca:
// sobrescrever o registo e apagar a corrida que os portoes ja citam.
const SOBRESCREVE = process.argv.includes('--permite-sobrescrever');
for (const f of [DDL, REV]) if (existsSync(f) && !SOBRESCREVE) throw new Error('ABORTA: a ficha ja existe - ' + f + ' tem ' + readFileSync(f).length + ' bytes; re-emiti-la apaga a candidata que um OK pode ja nomear, por isso a peca exige --permite-sobrescrever');
if (existsSync(REG)) throw new Error('ABORTA: a captura ja existe - ' + REG + ' tem ' + readFileSync(REG).length + ' bytes');

const PAT = readFileSync('C:/Users/pcmac/.supabase-pat', 'utf8').trim();
const r = await fetch('https://api.supabase.com/v1/projects/' + REF + '/database/query', {
  method: 'POST',
  headers: { Authorization: 'Bearer ' + PAT, 'Content-Type': 'application/json' },
  body: JSON.stringify({ query: "select pg_get_functiondef(p.oid) as def from pg_proc p join pg_namespace o on o.oid=p.pronamespace where o.nspname='public' and p.proname='register_gate_checkin';" }),
});
const txt = await r.text();
if (!r.ok) throw new Error('ABORTA: o catalogo nao respondeu: HTTP ' + r.status + ' ' + txt.slice(0, 200));
const linhas = JSON.parse(txt);
if (linhas.length !== 1) throw new Error('ABORTA: register_gate_checkin resolve em ' + linhas.length + ' linhas - o alvo nao pode ser ambiguo');
const corpoVivo = linhas[0].def;
const corpoNovo = deriva(corpoVivo);

const textoDdl = ddlDoCorpo(corpoNovo);
const textoRev = reversaoDoCorpo(corpoVivo);
const faltam = { ddl: faltamTerminador(textoDdl), reversao: faltamTerminador(textoRev) };
if (faltam.ddl.length || faltam.reversao.length) {
  throw new Error('ABORTA: fecho de bloco sem ponto e virgula ddl=' + JSON.stringify(faltam.ddl) + ' reversao=' + JSON.stringify(faltam.reversao));
}

writeFileSync(DDL, textoDdl);
writeFileSync(REV, textoRev);
const emissor = readFileSync(join(REPO, 'scripts', 'p311-gerador-da-candidata-pen62.mjs'), 'utf8');
const reg = {
  peca: 'scripts/p311-gerador-da-candidata-pen62.mjs',
  em: new Date().toISOString(),
  sufixo: SUF,
  estado: 'NAO APLICADA — candidata em sql/, zero DDL executado',
  autorizacao: '0 DDL, 0 aplicacao, 0 publicacao, 0 mint, 0 rotacao, 0 push, 0 linha de gate_checkins escrita',
  corpo_vivo: { bytes: Buffer.byteLength(corpoVivo, 'utf8'), md5: md5(corpoVivo) },
  corpo_candidato: { bytes: Buffer.byteLength(corpoNovo, 'utf8'), md5: md5(corpoNovo) },
  ainda_vivo_igual_ao_lido: inverte(corpoNovo) === corpoVivo,
  terminadores: { faltando_ddl: faltam.ddl, faltando_reversao: faltam.reversao, origem_da_regua: 'qr-parser-de-statements-sm135s.json: sem ; entre frases a API devolve 42601' },
  ancora: PREDS.map(p => ({ id: p.id, ocorrencias_no_vivo: corpoVivo.split(p.antes).length - 1, ocorrencias_no_candidato: corpoNovo.split(p.depois).length - 1 })),
  ficheiros: { ddl: 'sql/' + DDL.split(/[\\/]/).pop(), ddl_bytes: readFileSync(DDL).length, ddl_md5: md5(readFileSync(DDL, 'utf8')), reversao: 'sql/' + REV.split(/[\\/]/).pop(), reversao_bytes: readFileSync(REV).length, reversao_md5: md5(readFileSync(REV, 'utf8')) },
  emissor: { bytes: Buffer.byteLength(emissor, 'utf8'), md5: md5(emissor) },
  o_que_prova: 'a candidata substitui ' + PREDS.length + ' ancora (contadas, nao lembradas) dum corpo lido do catalogo neste instante, e a reversao devolve byte a byte o corpo lido (ainda_vivo_igual_ao_lido=true).',
  o_que_NAO_prova: 'nao prova que a DDL funcione: nada foi executado. Nao prova que o Monitor registe com sucesso - isso exige aplicar; a cadeia viva do papel existe desde a captura qr-mint-aplicado-sm136e.txt, mas com ela o RPC hoje rebate no guard is_gatekeeper(). Nao prova quantas linhas do brief isso fecha.',
};
if (!reg.ainda_vivo_igual_ao_lido) throw new Error('ABORTA: a inversao nao devolve o corpo lido - a reversao nao seria confiavel');
mkdirSync(EV_DIR, { recursive: true });
writeFileSync(REG, JSON.stringify(reg, null, 1) + '\n');
console.log('P311_ESCRITO ddl=' + reg.ficheiros.ddl + ' ' + reg.ficheiros.ddl_bytes + 'B/' + reg.ficheiros.ddl_md5.slice(0, 12) +
  ' reversao=' + reg.ficheiros.reversao_bytes + 'B/' + reg.ficheiros.reversao_md5.slice(0, 12) +
  ' vivo=' + reg.corpo_vivo.bytes + 'B/' + reg.corpo_vivo.md5.slice(0, 12) + ' candidato=' + reg.corpo_candidato.bytes + 'B/' + reg.corpo_candidato.md5.slice(0, 12));
console.log('P311_REGISTO ' + SUF + ' ainda_vivo_igual_ao_lido=' + reg.ainda_vivo_igual_ao_lido + ' emissor=' + reg.emissor.bytes + 'B/' + reg.emissor.md5.slice(0, 12));
