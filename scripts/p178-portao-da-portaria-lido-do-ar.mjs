// O que a Portaria ve, avaliado pelo predicado do proprio ar — nao por mim re-dactilografado.
// Pergunta: por que «Nenhum turno ativo agora» as 15:19 de uma quarta-feira com aula a decorrer?
// Le (1) o registo de publicacao que pinou o alvo — resolvido por FAMILIA e pelo carimbo `em` mais novo
// entre os verdes, nunca por um nome de variante lembrado, (2) o shell servido, (3) as linhas vivas de
// turnos e do calendario, (4) as funcoes schoolClock/activeSchoolShift e o mapa weekdays EXTRAIDOS dos
// bytes do ar, corridos em vm contra relogio fixo. As etiquetas de veredicto tem positiva em cada classe
// (--selfteste).
// SO LEITURA: nenhum INSERT/UPDATE/DDL/grant. PAT lido de ficheiro proprio, nunca impresso.
// Uso: P178_SUF=<sufixo> node scripts/p178-portao-da-portaria-lido-do-ar.mjs [--selfteste]
//      P178_INSTANTE=YYYY-MM-DDThh:mm:ssZ (ou +hh:mm) re-avalia um instante passado; sem essa variavel a
//      peca avalia o relogio de agora e so pode responder a perguntas de hoje.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const REPO = 'C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta';
const REF = 'yyzqoxlkcvqpessypfjo';
const SUF = process.env.P178_SUF;
const SELFTESTE = process.argv.includes('--selfteste');
if (!SUF) throw new Error('ABORTA: P178_SUF e obrigatorio — cada corrida precisa de nome proprio');
const OUT = join(REPO, 'evidence', 'p178-portao-da-portaria' + (SELFTESTE ? '-selfteste' : '') + '-' + SUF + '.json');
if (existsSync(OUT)) throw new Error('ABORTA: ' + OUT + ' ja existe — use outro P178_SUF');
const EMISSOR = fileURLToPath(import.meta.url);
const emissorTxt = readFileSync(EMISSOR, 'utf8');
const pegada = (t) => ({ bytes: Buffer.byteLength(t, 'utf8'), md5: createHash('md5').update(t).digest('hex') });

// ---- extracao: as constantes do produtor leem-se dos bytes, nunca da memoria ---------------------------
// `function schoolClock(` ocorre 2 vezes no shell: a do runtime central e a do bloco da Portaria. A que
// `activeSchoolShift` chama e a mais proxima ANTES dela (mesmo IIFE), nao a primeira do ficheiro — por isso
// ancora-se no anchor. A 1.ª versao desta peca apanhou a primeira e o vm rebateu em ReferenceError de
// `schoolTimeZone`: foi o instrumento a falar, nao o ar.
const ocorrenciasDe = (html, nome) => {
  const agulha = 'function ' + nome + '(';
  const pos = [];
  for (let i = html.indexOf(agulha); i >= 0; i = html.indexOf(agulha, i + 1)) pos.push(i);
  return pos;
};
const linhaDe = (html, idx) => html.slice(0, idx).split('\n').length;
const corpoAte = (html, inicio) => {
  const abre = html.indexOf('{', inicio);
  let fundo = -1, nivel = 0;
  for (let i = abre; i < html.length; i++) {
    const c = html[i];
    if (c === '{') nivel++;
    else if (c === '}') { nivel--; if (nivel === 0) { fundo = i; break; } }
  }
  if (fundo < 0) throw new Error('ABORTA: corpo aberto em ' + inicio + ' nao fecha');
  return html.slice(inicio, fundo + 1);
};
const mapaDeDias = (html) => {
  const m = /const weekdays=\{([^}]*)\}/.exec(html);
  if (!m) throw new Error('ABORTA: o mapa weekdays nao se leu dos bytes servidos');
  const mapa = {};
  for (const par of m[1].split(',')) {
    const [k, v] = par.split(':');
    if (k && v) mapa[k.trim()] = Number(v.trim());
  }
  if (Object.keys(mapa).length !== 7) throw new Error('ABORTA: weekdays lido com ' + Object.keys(mapa).length + ' chaves, esperado 7');
  return mapa;
};

const gradeDoAr = (html, turno) => {
  const ini = html.indexOf('schedule.periods.' + turno + ' = {');
  if (ini < 0) throw new Error('ABORTA: a grade «' + turno + '» nao esta nos bytes servidos');
  const corpo = corpoAte(html, ini + 'schedule.periods.'.length).replace(/^\w+\s*=\s*/, '');
  const dias = vm.runInContext('(' + corpo + ')', vm.createContext({}));
  const minutos = (hhmm) => Number(String(hhmm).slice(0, 2)) * 60 + Number(String(hhmm).slice(3, 5));
  const porDia = {};
  const aberturas = [], fechamentos = [];
  for (const [dia, aulas] of Object.entries(dias)) {
    if (!Array.isArray(aulas) || !aulas.length) continue;
    porDia[dia] = { aulas: aulas.length, abre: aulas[0][0], fecha: aulas[aulas.length - 1][1] };
    aberturas.push(minutos(aulas[0][0]));
    fechamentos.push(minutos(aulas[aulas.length - 1][1]));
  }
  if (!aberturas.length) throw new Error('ABORTA: a grade «' + turno + '» nao tem nenhum dia com aulas');
  return { dias: porDia, envelope: { mais_cedo: aberturas.sort((a, b) => a - b)[0], mais_tarde: fechamentos.sort((a, b) => b - a)[0] } };
};

// ---- cruzamento: os dias publicados no shell contra os active_weekdays da linha do banco ------------------
// A mesa vive na peca porque a prosa do ledger alegava, desde 24/11, que o sabado nao aparecia na grade
// medida. Quem conta os dias da grade e o envelope desta extraccao, por isso o numero passou a ser impresso.
// A ponte PT→numero nao e minha: os bytes tem duas mesas — `weekdays` (ingles, 1..7) e a mesa por indice de
// `getDay()` (ingles + portugues, domingo a 0). O numero ISO de cada nome portugues e o numero do nome
// ingles que partilha com ele o valor na segunda mesa. Nada aqui conta nem desloca indices.
let BRIDGE = null;
const constroiPonteDeDias = (html) => {
  const vistas = [...html.matchAll(/return \(\{([^}]*)\}\[key\] \?\? null\)/g)].map((m) => m[1]);
  if (!vistas.length) throw new Error('ABORTA: nenhuma mesa de dias por indice de getDay() nos bytes servidos');
  const distintas = [...new Set(vistas)];
  if (distintas.length !== 1) throw new Error('ABORTA: ' + vistas.length + ' mesas de getDay do shell dao ' + distintas.length + ' textos diferentes — a ponte nao e univoca');
  const js = {};
  for (const par of distintas[0].split(',')) { const [k, v] = par.split(':'); if (k && v) js[k.trim()] = Number(v.trim()); }
  const ponte = {};
  for (const nome of Object.keys(js)) {
    const ingles = Object.keys(DIAS).find((e) => js[e.toLowerCase()] === js[nome]);
    if (!ingles) throw new Error('ABORTA: o dia «' + nome + '» da mesa getDay nao tem par no mapa weekdays lido dos bytes');
    ponte[nome] = DIAS[ingles];
  }
  for (const preciso of ['sabado', 'domingo']) if (!(preciso in ponte)) throw new Error('ABORTA: a ponte nao resolve «' + preciso + '»');
  BRIDGE = ponte;
  return { mesas_getday_lidas: vistas.length, mesas_distintas: distintas.length, nomes_resolvidos: Object.keys(ponte).length, ponte, iso_do_mapa_weekdays: DIAS };
};
const diasNumeros = (nomes) => nomes.map((n) => {
  if (!BRIDGE) throw new Error('ABORTA: a ponte de dias nao foi construida antes de contar');
  if (!(n in BRIDGE)) throw new Error('ABORTA: o dia «' + n + '» da grade nao esta na mesa de dias lida dos bytes');
  return BRIDGE[n];
}).sort((x, y) => x - y);

const cruzamentoGradeComLinha = (grade, linhas) => {
  const sem = (a, b) => a.filter((x) => b.indexOf(x) < 0);
  const por_turno = Object.keys(grade).map((turno) => {
    const nomes = Object.keys(grade[turno].dias);
    const numsGrade = diasNumeros(nomes);
    const candidates = linhas.filter((i) => i.shift === turno);
    if (candidates.length > 1) throw new Error('ABORTA: ' + candidates.length + ' linhas para o turno «' + turno + '», esperado 0 ou 1');
    const numsLinha = candidates.length ? [...(candidates[0].active_weekdays || [])].sort((x, y) => x - y) : null;
    return {
      turno,
      dias_na_grade: nomes,
      numeros_na_grade: numsGrade,
      linha_no_banco: candidates.length === 1,
      linha_confirmada: candidates.length === 1 ? !!candidates[0].confirmed_at : null,
      numeros_da_linha: numsLinha,
      so_na_grade: numsLinha ? sem(numsGrade, numsLinha) : numsGrade,
      so_na_linha: numsLinha ? sem(numsLinha, numsGrade) : [],
    };
  });
  const turnosDasLinhas = [...new Set(linhas.map((i) => i.shift))];
  return { por_turno, linhas_sem_grade_no_shell: turnosDasLinhas.filter((t) => !(t in grade)) };
};

// ---- veredicto: uma etiqueta por eixo, cada uma com positiva possivel ----------------------------------
// O eixo do calendario esteve partido ate ao SM.99: `!diaLetivo` dava uma so etiqueta
// (FECHADO_CALENDARIO_NAO_CONFIRMADO) para tres causas medidas e diferentes — o dia nao ter linha, a linha
// estar por confirmar, e a linha CONFIRMADA dizer `no_school` (sabado, feriado). Num sabado, a etiqueta
// acusava o calendario de estar por confirmar quando ele estava confirmado e a dizer «sem aula». Agora ha
// uma etiqueta por causa, cada uma com fixture.
const diaLetivoDe = (cal) => !!cal && cal.status === 'school_day' && cal.fonte === 'confirmed';
const classifica = (correspondencias, comConfirmacao, comDia, naJanela, cal) => {
  if (!cal || !cal.linha_no_banco) return 'FECHADO_CALENDARIO_SEM_LINHA_DO_DIA';
  if (cal.fonte !== 'confirmed') return 'FECHADO_CALENDARIO_NAO_CONFIRMADO';
  if (cal.status !== 'school_day') return 'FECHADO_DIA_NAO_LECTIVO_CONFIRMADO';
  if (correspondencias === 1) return 'ABERTO';
  if (correspondencias > 1) return 'FECHADO_TURNOS_SOBPOSTOS';
  if (comConfirmacao === 0) return 'FECHADO_NENHUMA_LINHA_CONFIRMADA';
  if (comDia === 0) return 'FECHADO_DIA_DA_SEMANA_FORA_DO_TURNO';
  if (naJanela === 0) return 'FECHADO_HORA_FORA_DA_JANELA_CONFIRMADA';
  return 'FECHADO_CORRESPONDENCIAS_ZERO_SEM_CLASSE_UNICA';
};

// ---- o instante medido pode ser declarado ---------------------------------------------------------------
// Porque isto existe: a queixa original («Nenhum turno ativo agora», quarta 15:19) e uma pergunta sobre um
// instante passado, e a peca so sabia avaliar o relogio de agora — o que sobra e profecia, nao medicao.
// `P178_INSTANTE` da o instante; a forma e exigida com zona explicita porque sem ela o fuso entra por
// suposicao. Futuro rebate: a peca nao profetiza.
// O pressuposto do replay — as linhas de hoje eram as de entao — NAO e meu: as duas tabelas tem `updated_at`
// e `confereHistorico` exige que o mais novo deles seja anterior ao instante declarado. Se o banco mexeu
// depois, a peca aborta em vez de re-contar o presente com o rotulo do passado.
const FORMA_DO_INSTANTE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?(Z|[+-]\d{2}:\d{2})$/;
const FORMA_DO_CARIMBO = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}(:?\d{2})?)$/;
function instanteDe(txt, agora) {
  if (txt === null || txt === undefined || txt === '') return { modo: 'relogio_do_instante', declarado: null, ms: agora.getTime(), rejeicao: null };
  const t = String(txt);
  if (!FORMA_DO_INSTANTE.test(t)) return { modo: null, declarado: t, ms: null, rejeicao: 'forma_ilegitima' };
  const ms = Date.parse(t);
  if (Number.isNaN(ms)) return { modo: null, declarado: t, ms: null, rejeicao: 'data_nao_resolvivel' };
  if (ms > agora.getTime()) return { modo: null, declarado: t, ms: null, rejeicao: 'instante_futuro' };
  return { modo: 'instante_declarado', declarado: t, ms, rejeicao: null };
}
function carimboDe(txt) {
  if (txt === null || txt === undefined) return null;
  const t = String(txt);
  if (!FORMA_DO_CARIMBO.test(t)) throw new Error('ABORTA: o carimbo «' + t.slice(0, 40) + '» nao tem a forma de timestamp do postgres (YYYY-MM-DD hh:mm:ss.n+zz) — contalo por relogio proprio seria a minha suposicao');
  const ms = Date.parse(t.replace(' ', 'T').replace(/([+-]\d{2})(\d{2})$/, '$1:$2').replace(/([+-]\d{2})$/, '$1:00'));
  if (Number.isNaN(ms)) throw new Error('ABORTA: o carimbo «' + t.slice(0, 40) + '» tem a forma mas nao resolve — nenhum dos dois e medicao');
  return ms;
}
function confereHistorico(linhasDeTurno, linhaDoDia, ms, modo) {
  const lidos = [];
  for (const l of linhasDeTurno) for (const campo of ['updated_at', 'confirmed_at']) {
    const v = l[campo];
    if (v === null || v === undefined) { lidos.push({ origem: 'shift.' + l.shift + '.' + campo, carimbo: null, ms: null }); continue; }
    lidos.push({ origem: 'shift.' + l.shift + '.' + campo, carimbo: String(v), ms: carimboDe(v) });
  }
  if (linhaDoDia) for (const campo of ['updated_at', 'confirmed_at']) {
    const v = linhaDoDia[campo];
    if (v === null || v === undefined) { lidos.push({ origem: 'calendar.' + campo, carimbo: null, ms: null }); continue; }
    lidos.push({ origem: 'calendar.' + campo, carimbo: String(v), ms: carimboDe(v) });
  }
  const comCarimbo = lidos.filter((x) => x.ms !== null);
  const maisNovo = comCarimbo.length ? comCarimbo.reduce((a, b) => (b.ms > a.ms ? b : a)) : null;
  // o reduce fica pelo LIDO primeiro em caso de empate (e o que me rebateu no fixture h1, onde o postgres
  // poe updated_at e confirmed_at iguais na mesma transaccao). O nomeio como `empates_no_maximo` para que
  // quem leia o registo veja que a origem escolhida nao e a unica maxima.
  const empates = maisNovo === null ? 0 : comCarimbo.filter((x) => x.ms === maisNovo.ms).length;
  const anterior = maisNovo === null ? null : maisNovo.ms <= ms;
  return {
    modo, lidos: lidos.length, sem_carimbo: lidos.length - comCarimbo.length, empates_no_maximo: empates,
    mais_novo: maisNovo ? { origem: maisNovo.origem, carimbo: maisNovo.carimbo } : null,
    posterior_ao_instante: anterior === null ? null : !anterior,
    pressuposto_do_replay: modo === 'instante_declarado'
      ? (anterior === null ? 'nenhuma_linha_com_carimbo' : anterior ? 'verificado_por_updated_at' : 'invalido_o_banco_mexeu_depois')
      : 'nao_necessario_relogio_de_agora',
  };
}

let FONTE = '';
let DIAS = null;
let PROVENIENCIA = null;
const instalaPredicadoDoAr = (html) => {
  const turnos = ocorrenciasDe(html, 'activeSchoolShift');
  if (turnos.length !== 1) throw new Error('ABORTA: «activeSchoolShift» com ' + turnos.length + ' ocorrencias, esperado 1');
  const anchor = turnos[0];
  const relogios = ocorrenciasDe(html, 'schoolClock').filter((i) => i < anchor);
  if (!relogios.length) throw new Error('ABORTA: nenhum «schoolClock» antes do anchor');
  const relogio = relogios[relogios.length - 1];
  const corpoRelogio = corpoAte(html, relogio);
  const corpoTurnos = corpoAte(html, anchor);
  if (corpoRelogio.includes('schoolTimeZone')) throw new Error('ABORTA: o relogio ancorado depende de schoolTimeZone — a ancora apanhou o bloco errado');
  FONTE = corpoRelogio + '\n' + corpoTurnos;
  DIAS = mapaDeDias(corpoTurnos);
  PROVENIENCIA = {
    ocorrencias_de_schoolClock: ocorrenciasDe(html, 'schoolClock').map((i) => linhaDe(html, i)),
    relogio_escolhido_linha: linhaDe(html, relogio),
    activeSchoolShift_linha: linhaDe(html, anchor),
    corpo_relogio: pegada(corpoRelogio),
    corpo_turnos: pegada(corpoTurnos),
  };
};

const avalia = (linhas, instante, cal) => {
  const RelogioReal = Date;
  const ms = instante.getTime();
  class RelogioFixo extends RelogioReal {
    constructor(...a) { if (a.length === 0) super(ms); else super(...a); }
    static now() { return ms; }
  }
  const ctx = vm.createContext({ Intl, Date: RelogioFixo, state: { shiftSettings: linhas } });
  vm.runInContext('var resultado; (function(){ ' + FONTE + '\nresultado = { relogio: schoolClock(), turno: activeSchoolShift() }; })();', ctx);
  const relogio = ctx.resultado.relogio;
  const numero = DIAS[relogio.weekday];
  const abre = (i) => Number(String(i.entry_opens_at).slice(0, 2)) * 60 + Number(String(i.entry_opens_at).slice(3, 5));
  const fecha = (i) => Number(String(i.shift_closes_at).slice(0, 2)) * 60 + Number(String(i.shift_closes_at).slice(3, 5));
  const comConfirmacao = linhas.filter((i) => !!i.confirmed_at).length;
  const comDia = linhas.filter((i) => (i.active_weekdays || [1, 2, 3, 4, 5]).includes(numero)).length;
  const naJanela = linhas.filter((i) => relogio.minutes >= abre(i) && relogio.minutes <= fecha(i)).length;
  const cobre = (i) => !!i.confirmed_at && (i.active_weekdays || [1, 2, 3, 4, 5]).includes(numero) && relogio.minutes >= abre(i) && relogio.minutes <= fecha(i);
  const conformes = linhas.filter(cobre);
  const correspondencias = conformes.length;
  const produtorDeuTurno = ctx.resultado.turno ? ctx.resultado.turno.shift : null;
  const esperado = correspondencias === 1 ? conformes[0].shift : null;
  return {
    minutos_locais: relogio.minutes, dia_da_semana: relogio.weekday, numero_do_dia: numero,
    linhas_de_turno: linhas.length, com_confirmacao: comConfirmacao, com_dia_da_semana: comDia, na_janela: naJanela,
    correspondencias, turno_ativo_do_ar: produtorDeuTurno, turno_esperado_pela_regua: esperado,
    bate_com_o_produtor: produtorDeuTurno === esperado,
    veredito: classifica(correspondencias, comConfirmacao, comDia, naJanela, cal),
  };
};

const saida = { peca: 'p178-portao-da-portaria-lido-do-ar.mjs', emissor: pegada(emissorTxt), em: new Date().toISOString(), selfteste: SELFTESTE };

// 0) O pino do alvo por FAMILIA de publicacao. Porque isto existe: ate ao SM.98 o alvo lia-se so na familia
//    p160-pos-deploy, que e a v144c. Publicada a v145, a identidade do ar passou a viver na familia
//    p206-activos-do-ar-por-http (rota `shell.md5`), e o p178 continuou a apontar para a variante superada:
//    o aborto «ar nao bate com o registo» era a guarda a funcionar, nao um defeito do ar.
//    A regra da casa aplicada aqui: cada familia resolve-se pelo carimbo `em` mais novo ENTRE OS VERDES, a
//    rota le-se na forma do proprio produtor (nunca dactilografada de memoria), e um registo recusado
//    aparece em `registos_lidos` com o motivo medido — exigir carimbo a um vermelho deixaria a peca cega
//    à sua propria prova.
const VEREDEITO_VERDE = /^(.*_OK)\s+(\d+)\/(\d+)$/;
const FAMILIAS_DO_ALVO = [
  { nome: 'p160-pos-deploy', re: /^p160-pos-deploy-.*\.json$/, url: (j) => j.url,
    shell: (j) => { const b1 = Object.keys(j.portoes || {}).filter((k) => k.indexOf('B1_shell') === 0).map((k) => j.portoes[k])[0]; return b1 && b1.medido ? b1.medido : null; } },
  { nome: 'p206-activos-do-ar-por-http', re: /^p206-activos-do-ar-por-http-.*\.json$/, url: (j) => j.url, shell: (j) => j.shell },
];
const familiaDe = (nome) => FAMILIAS_DO_ALVO.find((f) => f.re.test(nome)) || null;
function recusaDe(f, j) {
  if (!f) return 'familia_desconhecida';
  const m = VEREDEITO_VERDE.exec(String((j && j.veredito) || ''));
  if (!m) return 'veredito_nao_e_verde';
  if (Number(m[3]) !== 0) return 'verde_com_falhas';
  if (!(j && j.em)) return 'sem_carimbo_em';
  if (!f.url(j)) return 'sem_url';
  const sh = f.shell(j);
  if (!(sh && sh.md5)) return 'sem_pegada_do_shell';
  return null;
}
function escolheAlvoDasFamilias(candidatos) {
  const lidos = [];
  let alvo = null;
  for (const c of candidatos) {
    const f = familiaDe(c.nome);
    const motivo = recusaDe(f, c.j);
    lidos.push({ ficheiro: c.ficheiro, familia: f ? f.nome : null, em: (c.j && c.j.em) || null, veredito: (c.j && c.j.veredito) || null, recusa: motivo });
    if (motivo) continue;
    const sh = f.shell(c.j);
    const m = VEREDEITO_VERDE.exec(String(c.j.veredito));
    if (alvo && c.j.em === alvo.em && sh.md5 !== alvo.md5) throw new Error('ABORTA: dois registos verdes com o mesmo carimbo ' + c.j.em + ' e pegadas diferentes (' + alvo.ficheiro + ' vs ' + c.ficheiro + ') — o alvo nao e decidivel');
    if (!alvo || c.j.em > alvo.em) alvo = { ficheiro: c.ficheiro, familia: f.nome, em: c.j.em, url: f.url(c.j), md5: sh.md5, bytes: sh.bytes, veredito: c.j.veredito, rotulo_do_veredito: m[1], passadas: Number(m[2]) };
  }
  return { alvo, lidos };
}
// Um candidato duma familia declarada pode ter o nome certo e o conteudo partido — o corpus ja tem um `.json`
// que e texto de consola. O varrimento dos nomes e feito antes de abrir o conteudo (so as familias declaradas
// se lem) e uma leitura que falhe sai listada com o erro, porque um guarda que rebenta com o ofensor certo
// nao mede nada: impede a peca de escolher, mas nao diz o que estava errado.
function resolveCandidatosDaDirectoria(textos) {
  const candidatos = [], nao_liveis = [];
  for (const c of textos) {
    if (!familiaDe(c.nome)) continue;
    try { candidatos.push({ nome: c.nome, ficheiro: 'evidence/' + c.nome, j: JSON.parse(c.texto) }); }
    catch (e) { nao_liveis.push({ ficheiro: 'evidence/' + c.nome, erro: String(e.message).slice(0, 60) }); }
  }
  return { candidatos, nao_liveis };
}

if (SELFTESTE) {
  const htmlLocal = readFileSync(join(REPO, 'bfr-candidata-v144c-uniesco', 'index.html'), 'utf8');
  instalaPredicadoDoAr(htmlLocal);
  saida.ponte_de_dias = constroiPonteDeDias(htmlLocal);
  saida.fonte_da_extracao = { origem: 'copia_em_disco_da_candidata_v144c', caminho: 'bfr-candidata-v144c-uniesco/index.html', pegada: pegada(htmlLocal), prova: PROVENIENCIA };
  const instante = new Date('2026-11-25T18:00:00Z');
  const CONF = { confirmed_at: '2026-11-20T10:00:00Z' };
  // as tres causas do eixo do calendario, cada uma com a sua etiqueta: o fixture nao pode deixar duas delas
  // resolverse pela mesma palavra so porque o dia nao deixa abrir a porta.
  const LETIVO = { linha_no_banco: true, status: 'school_day', fonte: 'confirmed' };
  const FIX = [
    { id: 'f1_nenhuma_linha_confirmada', cal: LETIVO, linhas: [{ shift: 'matutino', confirmed_at: null, entry_opens_at: '07:00:00', shift_closes_at: '11:30:00', active_weekdays: [1, 2, 3, 4, 5] }], espera: 'FECHADO_NENHUMA_LINHA_CONFIRMADA' },
    { id: 'f2_confirmado_fora_da_janela', cal: LETIVO, linhas: [{ shift: 'matutino', entry_opens_at: '07:00:00', shift_closes_at: '11:30:00', active_weekdays: [1, 2, 3, 4, 5], ...CONF }], espera: 'FECHADO_HORA_FORA_DA_JANELA_CONFIRMADA' },
    { id: 'f3_vespertino_casa', cal: LETIVO, linhas: [{ shift: 'matutino', entry_opens_at: '07:00:00', shift_closes_at: '11:30:00', active_weekdays: [1, 2, 3, 4, 5], ...CONF }, { shift: 'vespertino', entry_opens_at: '13:00:00', shift_closes_at: '17:30:00', active_weekdays: [1, 2, 3, 4, 5], ...CONF }], espera: 'ABERTO' },
    { id: 'f4_sobpostos', cal: LETIVO, linhas: [{ shift: 'vespertino', entry_opens_at: '13:00:00', shift_closes_at: '17:30:00', active_weekdays: [1, 2, 3, 4, 5], ...CONF }, { shift: 'extra', entry_opens_at: '15:00:00', shift_closes_at: '16:00:00', active_weekdays: [1, 2, 3, 4, 5], ...CONF }], espera: 'FECHADO_TURNOS_SOBPOSTOS' },
    { id: 'f5_so_sabado', cal: LETIVO, linhas: [{ shift: 'sabatino', entry_opens_at: '13:00:00', shift_closes_at: '17:30:00', active_weekdays: [6], ...CONF }], espera: 'FECHADO_DIA_DA_SEMANA_FORA_DO_TURNO' },
    { id: 'f6_calendario_por_confirmar', cal: { linha_no_banco: true, status: 'school_day', fonte: 'pending' }, linhas: [{ shift: 'vespertino', entry_opens_at: '13:00:00', shift_closes_at: '17:30:00', active_weekdays: [1, 2, 3, 4, 5], ...CONF }], espera: 'FECHADO_CALENDARIO_NAO_CONFIRMADO' },
    { id: 'f7_janela_viva_sem_confirmacao', cal: LETIVO, linhas: [{ shift: 'matutino', entry_opens_at: '07:00:00', shift_closes_at: '11:30:00', active_weekdays: [1, 2, 3, 4, 5], ...CONF }, { shift: 'vespertino', confirmed_at: null, entry_opens_at: '13:00:00', shift_closes_at: '17:30:00', active_weekdays: [1, 2, 3, 4, 5] }], espera: 'FECHADO_CORRESPONDENCIAS_ZERO_SEM_CLASSE_UNICA' },
    { id: 'f8_dia_sem_linha_no_calendario', cal: { linha_no_banco: false, status: null, fonte: null }, linhas: [{ shift: 'vespertino', entry_opens_at: '13:00:00', shift_closes_at: '17:30:00', active_weekdays: [1, 2, 3, 4, 5], ...CONF }], espera: 'FECHADO_CALENDARIO_SEM_LINHA_DO_DIA' },
    { id: 'f9_sabado_confirmado_sem_aula', cal: { linha_no_banco: true, status: 'no_school', fonte: 'confirmed' }, linhas: [{ shift: 'vespertino', entry_opens_at: '13:00:00', shift_closes_at: '17:30:00', active_weekdays: [1, 2, 3, 4, 5], ...CONF }], espera: 'FECHADO_DIA_NAO_LECTIVO_CONFIRMADO' },
  ];
  const vereditoCruzamento = (() => {
    const G = (nomes) => ({ dias: Object.fromEntries(nomes.map((n) => [n, {}])) });
    const L = (shift, wd, conf) => ({ shift, active_weekdays: wd, confirmed_at: conf ? 'x' : null });
    const X = [
      { id: 'x1_grade_tem_domingo_linha_nao', grade: { matutino: G(['segunda', 'terca', 'quarta', 'quinta', 'sexta', 'domingo']) }, linhas: [L('matutino', [1, 2, 3, 4, 5], true)],
        espera: (r) => r.por_turno[0].so_na_grade.join() === '7' && r.por_turno[0].so_na_linha.join() === '' },
      { id: 'x2_linha_tem_domingo_grade_nao', grade: { matutino: G(['segunda', 'terca', 'quarta', 'quinta', 'sexta']) }, linhas: [L('matutino', [1, 2, 3, 4, 5, 7], true)],
        espera: (r) => r.por_turno[0].so_na_linha.join() === '7' && r.por_turno[0].so_na_grade.join() === '' },
      { id: 'x3_turno_sem_linha_no_banco', grade: { vespertino: G(['segunda', 'terca', 'quarta', 'quinta', 'sexta']) }, linhas: [],
        espera: (r) => r.por_turno[0].linha_no_banco === false && r.por_turno[0].numeros_da_linha === null && r.por_turno[0].so_na_grade.join() === '1,2,3,4,5' },
      { id: 'x4_linha_sem_grade_no_shell', grade: { matutino: G(['segunda']) }, linhas: [L('noturno', [1], true)],
        espera: (r) => r.linhas_sem_grade_no_shell.join() === 'noturno' },
      { id: 'x5_sabado_existe_na_grade_e_nao_na_linha', grade: { matutino: G(['segunda', 'sabado']) }, linhas: [L('matutino', [1], true)], espera: (r) => r.por_turno[0].so_na_grade.join() === '6' },
      { id: 'x6_dia_fora_do_mapa_lido_dos_bytes_aborta', grade: { matutino: G(['feriado']) }, linhas: [], aborta: true },
      { id: 'x7_duas_linhas_para_o_mesmo_turno_aborta', grade: { matutino: G(['segunda']) }, linhas: [L('matutino', [1], true), L('matutino', [1], true)], aborta: true },
    ];
    return X.map((f) => {
      let obtido = null, abortou = false;
      try { obtido = f.espera(cruzamentoGradeComLinha(f.grade, f.linhas)); } catch (e) { abortou = true; obtido = e.message.slice(0, 60); }
      const bate = f.aborta ? abortou : abortou === false && obtido === true;
      return { id: f.id, espera: f.aborta ? 'aborta' : 'verdadeiro', obtido, bate };
    });
  })();
  const etiquetas = new Set();  const casos = FIX.map((f) => {
    const a = avalia(f.linhas, instante, f.cal);
    etiquetas.add(a.veredito);
    return { id: f.id, espera: f.espera, obtido: a.veredito, bate: f.espera === a.veredito, bate_o_produtor: a.bate_com_o_produtor, correspondencias: a.correspondencias };
  });
  const vereditoEscolha = (() => {
    const U = 'https://bfr-conecta.turmaroboticabfr.workers.dev';
    const P = 'evidence/';
    const N160 = 'p160-pos-deploy-v144c-24-11-b.json', N206 = 'p206-activos-do-ar-por-http-sm98e.json';
    const R160 = (em, md5, ver) => ({ nome: N160, ficheiro: P + N160, j: { em, url: U, veredito: ver, portoes: { B1_shell_v144c: { medido: { md5: md5, bytes: 3557197 } } } } });
    const R206 = (em, md5, ver) => ({ nome: N206, ficheiro: P + N206, j: { em, url: U, veredito: ver, shell: { md5: md5, bytes: 3557248 } } });
    const E160 = '2026-11-24T20:00:00.000Z', E206 = '2026-11-29T00:15:23.137Z';
    const nomeDoRegisto = (ficheiro) => ficheiro.split('/').pop();
    const recusa = (r, nome) => { const x = r.lidos.filter((y) => nomeDoRegisto(y.ficheiro) === nome)[0]; return x ? x.recusa : 'nao_lido'; };
    const FIX_ESCOLHA = [
      { id: 'e1_a_familia_com_o_carimbo_mais_novo_ganha', c: [R160(E160, 'a1', 'P160_POS_DEPLOY_OK 6/0'), R206(E206, 'a2', 'P206_AR_OK 9/0')],
        espera: (r) => r.alvo !== null && r.alvo.familia === 'p206-activos-do-ar-por-http' && r.alvo.md5 === 'a2' && r.alvo.url === U && r.lidos.filter((x) => x.recusa !== null).length === 0 },
      { id: 'e2_vermelho_mais_novo_nao_desloca_o_verde', c: [R160(E160, 'a1', 'P160_POS_DEPLOY_OK 6/0'), R206(E206, 'a2', 'P206_AR_VERMELHO 3/4')],
        espera: (r) => r.alvo !== null && r.alvo.familia === 'p160-pos-deploy' && recusa(r, N206) === 'veredito_nao_e_verde' },
      { id: 'e3_verde_com_falhas_recusado_e_nao_escolhido', c: [R206(E206, 'a2', 'P206_AR_OK 9/1')],
        espera: (r) => r.alvo === null && recusa(r, N206) === 'verde_com_falhas' },
      { id: 'e4_verde_sem_carimbo_recusado', c: [Object.assign(R206(E206, 'a2', 'P206_AR_OK 9/0'), { j: Object.assign({}, R206(E206, 'a2', 'P206_AR_OK 9/0').j, { em: undefined }) })],
        espera: (r) => r.alvo === null && recusa(r, N206) === 'sem_carimbo_em' },
      { id: 'e5_verde_sem_url_recusado', c: [Object.assign(R160(E160, 'a1', 'P160_POS_DEPLOY_OK 6/0'), { j: Object.assign({}, R160(E160, 'a1', 'P160_POS_DEPLOY_OK 6/0').j, { url: undefined }) })],
        espera: (r) => r.alvo === null && recusa(r, N160) === 'sem_url' },
      { id: 'e6_verde_sem_pegada_do_shell_recusado', c: [{ nome: N206, ficheiro: P + N206, j: { em: E206, url: U, veredito: 'P206_AR_OK 9/0' } }],
        espera: (r) => r.alvo === null && recusa(r, N206) === 'sem_pegada_do_shell' },
      { id: 'e7_mesmo_carimbo_com_pegadas_diferentes_aborta', c: [R160(E206, 'a1', 'P160_POS_DEPLOY_OK 6/0'), R206(E206, 'a2', 'P206_AR_OK 9/0')], aborta: true },
      { id: 'e8_mesmo_carimbo_com_a_mesma_pegada_nao_aborta', c: [R160(E206, 'a1', 'P160_POS_DEPLOY_OK 6/0'), R206(E206, 'a1', 'P206_AR_OK 9/0')],
        espera: (r) => r.alvo !== null && r.alvo.md5 === 'a1' },
      { id: 'e9_nome_fora_das_familias_recusado_pelo_escolhedor', c: [{ nome: 'p161-diario-de-publicacao-v144c-24-11.json', ficheiro: P + 'p161-diario-de-publicacao-v144c-24-11.json', j: { em: E206, url: U, veredito: 'P161_DIARIO_OK 5/0' } }, R206(E206, 'a2', 'P206_AR_OK 9/0')],
        espera: (r) => r.alvo !== null && r.alvo.familia === 'p206-activos-do-ar-por-http' && recusa(r, 'p161-diario-de-publicacao-v144c-24-11.json') === 'familia_desconhecida' && familiaDe('p161-diario-de-publicacao-v144c-24-11.json') === null && familiaDe('p133-inventario-das-pendencias-abertas-22-11-sm99a.json') === null && familiaDe(N160) !== null && familiaDe(N206) !== null },
      { id: 'e10_registo_partido_nao_escolhido_mas_nomeado',
        textos: [{ nome: N206, texto: '--------- texto de consola, nao json --------' }, { nome: N160, texto: JSON.stringify({ em: E160, url: U, veredito: 'P160_POS_DEPLOY_OK 6/0', portoes: { B1_shell_v144c: { medido: { md5: 'a1', bytes: 3557197 } } } }) }],
        espera: (r, leitura) => r.alvo !== null && r.alvo.familia === 'p160-pos-deploy' && leitura.nao_liveis.length === 1 && nomeDoRegisto(leitura.nao_liveis[0].ficheiro) === N206 && leitura.candidatos.length === 1 },
      { id: 'e11_todos_partidos_nao_deixam_alvo',
        textos: [{ nome: N206, texto: 'nao e json' }],
        espera: (r, leitura) => r.alvo === null && leitura.nao_liveis.length === 1 && leitura.candidatos.length === 0 },
    ];
    return FIX_ESCOLHA.map((f) => {
      let r = null, abortou = false, msg = '';
      const leitura = f.textos ? resolveCandidatosDaDirectoria(f.textos) : { candidatos: f.c, nao_liveis: [] };
      try { r = escolheAlvoDasFamilias(leitura.candidatos); } catch (e) { abortou = true; msg = e.message.slice(0, 72); }
      const obtido = f.aborta ? msg : ((r.alvo ? 'alvo=' + r.alvo.familia : 'alvo=null') + ' ' + r.lidos.map((x) => nomeDoRegisto(x.ficheiro).replace(/\.json$/, '') + ':' + (x.recusa || 'verde')).join(' ') + (leitura.nao_liveis.length ? ' nao_liveis=' + leitura.nao_liveis.length : ''));
      const bate = f.aborta ? abortou : abortou === false && f.espera(r, leitura) === true;
      return { id: f.id, espera: f.aborta ? 'aborta' : 'verdadeiro', obtido: obtido, bate: bate };
    });
  })();
  const vereditoInstante = (() => {
    const AGORA = new Date('2026-11-28T14:00:00Z');
    const I = (txt) => instanteDe(txt, AGORA);
    const LINHA = (upd, conf) => ({ shift: 'matutino', updated_at: upd, confirmed_at: conf });
    const DIA = (upd, conf) => ({ updated_at: upd, confirmed_at: conf });
    const MS = Date.parse('2026-11-25T18:19:00Z');
    // Cada caso e um thunk: o que rebenta tem de aparecer como obtido medido, nao como a corrida inteira a
    // morrer antes de escrever o registo (aprendi isto na primeira versao destes fixtures).
    const X = [
      { id: 'i1_sem_declaracao_e_o_relogio_de_agora', d: () => I(null), espera: (x) => x.modo === 'relogio_do_instante' && x.ms === AGORA.getTime() && x.rejeicao === null && x.declarado === null },
      { id: 'i2_com_zeta_aceite', d: () => I('2026-11-25T18:19:00Z'), espera: (x) => x.modo === 'instante_declarado' && x.ms === MS && x.rejeicao === null },
      { id: 'i3_a_mesma_hora_em_fuso_diferente_resolve_no_mesmo_ms', d: () => [I('2026-11-25T15:19:00-03:00'), I('2026-11-25T18:19:00Z')], espera: ([x, y]) => x.modo === 'instante_declarado' && x.ms === y.ms && x.ms === MS },
      { id: 'i4_sem_zona_rebenta_porque_o_fuso_nao_e_minha_suposicao', d: () => I('2026-11-25T18:19:00'), espera: (x) => x.modo === null && x.ms === null && x.rejeicao === 'forma_ilegitima' },
      { id: 'i5_data_soltada_em_texto_rebenta', d: () => I('25/11/2026 15:19'), espera: (x) => x.modo === null && x.rejeicao === 'forma_ilegitima' },
      { id: 'i6_instante_do_futuro_rebenta_a_peca_nao_profetiza', d: () => I('2030-01-01T00:00:00Z'), espera: (x) => x.modo === null && x.ms === null && x.rejeicao === 'instante_futuro' },
      { id: 'c1_carimbo_do_postgres_resolve_como_data', d: () => carimboDe('2026-11-24 04:15:37.305122+00'), espera: (ms) => ms === Date.parse('2026-11-24T04:15:37.305122+00:00') },
      { id: 'c2_nulo_da_linha_por_confirmar_e_null_nao_e_erro', d: () => carimboDe(null), espera: (ms) => ms === null },
      { id: 'c3_texto_sem_forma_aborta_em_vez_de_contar_por_relogio_alheio', d: () => carimboDe('ontem a tarde'), aborta: true },
      { id: 'c4_as_tres_gramas_de_fuso_do_postgres_dao_a_mesma_hora', d: () => [carimboDe('2026-11-24 04:15:37.305122+00'), carimboDe('2026-11-24T04:15:37.305122Z'), carimboDe('2026-11-24 04:15:37+0530')],
        espera: ([a, b, c]) => a === b && b === Date.parse('2026-11-24T04:15:37.305122Z') && c === Date.parse('2026-11-24T04:15:37+05:30') && c !== a },
      { id: 'h1_banco_parado_antes_do_instante_pressuposto_verificado', d: () => confereHistorico([LINHA('2026-11-24 04:15:37.305122+00', null)], DIA('2026-11-24 06:17:05.388728+00', '2026-11-24 06:17:05.388728+00'), MS, 'instante_declarado'),
        espera: (x) => x.pressuposto_do_replay === 'verificado_por_updated_at' && x.posterior_ao_instante === false && x.mais_novo.origem === 'calendar.updated_at' && x.empates_no_maximo === 2 && x.sem_carimbo === 1 && x.lidos === 4 },
      { id: 'h2_o_banco_mexeu_depois_do_instante_o_replay_aborta', d: () => confereHistorico([LINHA('2026-11-26 09:00:00+00', null)], DIA('2026-11-24 06:17:05+00', null), MS, 'instante_declarado'),
        espera: (x) => x.pressuposto_do_replay === 'invalido_o_banco_mexeu_depois' && x.posterior_ao_instante === true && x.mais_novo.origem === 'shift.matutino.updated_at' && x.empates_no_maximo === 1 },
      { id: 'h3_nenhuma_linha_com_carimbo_nao_prova_o_pressuposto', d: () => confereHistorico([LINHA(null, null)], DIA(null, null), MS, 'instante_declarado'),
        espera: (x) => x.mais_novo === null && x.empates_no_maximo === 0 && x.pressuposto_do_replay === 'nenhuma_linha_com_carimbo' && x.posterior_ao_instante === null && x.sem_carimbo === 4 },
      { id: 'h4_no_relogio_de_agora_o_pressuposto_nao_e_pedido', d: () => confereHistorico([LINHA('2026-11-24 09:00:00+00', null)], null, AGORA.getTime(), 'relogio_do_instante'),
        espera: (x) => x.pressuposto_do_replay === 'nao_necessario_relogio_de_agora' && x.posterior_ao_instante === false && x.lidos === 2 && x.empates_no_maximo === 1 },
    ];
    return X.map((f) => {
      let obtido = null, abortou = false;
      try { obtido = f.espera(f.d()) === true; } catch (e) { abortou = true; obtido = e.message.slice(0, 52); }
      const bate = f.aborta ? abortou : abortou === false && obtido === true;
      return { id: f.id, espera: f.aborta ? 'aborta' : 'verdadeiro', obtido: obtido === true ? 'verdadeiro' : String(obtido), bate };
    });
  })();
  const vermelhosI = vereditoInstante.filter((c) => !c.bate);
  const vermelhosX = vereditoCruzamento.filter((c) => !c.bate);
  const vermelhosE = vereditoEscolha.filter((c) => !c.bate);
  const veredito = casos.every((c) => c.bate && c.bate_o_produtor) && etiquetas.size === FIX.length && vermelhosX.length === 0 && vermelhosE.length === 0 && vermelhosI.length === 0 ? 'P178_SELFTESTE_OK' : 'P178_SELFTESTE_VERMELHO';
  Object.assign(saida, { casos, etiquetas_distintas: etiquetas.size, cruzamento: vereditoCruzamento, escolha_do_alvo: vereditoEscolha, instante: vereditoInstante, instantaneo: '2026-11-25T18:00:00Z', veredito });
  writeFileSync(OUT, JSON.stringify(saida, null, 1), 'utf8');
  console.log(veredito + ' casos=' + casos.length + ' etiquetas_distintas=' + etiquetas.size + ' cruzamento=' + vereditoCruzamento.length + '/' + vermelhosX.length + ' escolha=' + vereditoEscolha.length + '/' + vermelhosE.length + ' instante=' + vereditoInstante.length + '/' + vermelhosI.length);
  for (const c of casos) console.log('  ' + c.id + ' espera=' + c.espera + ' obtido=' + c.obtido + ' bate=' + c.bate + ' produtor=' + c.bate_o_produtor);
  for (const c of vereditoCruzamento) console.log('  ' + c.id + ' espera=' + c.espera + ' obtido=' + JSON.stringify(c.obtido) + ' bate=' + c.bate);
  for (const c of vereditoEscolha) console.log('  ' + c.id + ' espera=' + c.espera + ' obtido=' + c.obtido + ' bate=' + c.bate);
  for (const c of vereditoInstante) console.log('  ' + c.id + ' espera=' + c.espera + ' obtido=' + JSON.stringify(c.obtido) + ' bate=' + c.bate);
  process.exit(veredito === 'P178_SELFTESTE_OK' ? 0 : 1);
}

const PAT = readFileSync('C:/Users/pcmac/.supabase-pat', 'utf8').trim();
const q = async (sql) => {
  const r = await fetch('https://api.supabase.com/v1/projects/' + REF + '/database/query', {
    method: 'POST', headers: { Authorization: 'Bearer ' + PAT, 'Content-Type': 'application/json' }, body: JSON.stringify({ query: sql }),
  });
  const t = await r.text();
  if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + t.slice(0, 240));
  return JSON.parse(t);
};

// 1) proveniencia do alvo: por familia de publicacao, lida do produtor, escolhida pelo carimbo `em` mais
//    novo entre os verdes. As tres rotas (URL, pegada do shell, forma do veredito) diferentes por familia
//    estao declaradas em FAMILIAS_DO_ALVO; uma recusa sai com o motivo medido, nunca com o nome lembrado.
const textosDasFamilias = readdirSync(join(REPO, 'evidence'))
  .filter((f) => !!familiaDe(f))
  .map((f) => ({ nome: f, texto: readFileSync(join(REPO, 'evidence', f), 'utf8') }));
const { candidatos, nao_liveis: candidatos_nao_liveis } = resolveCandidatosDaDirectoria(textosDasFamilias);
const { alvo, lidos } = escolheAlvoDasFamilias(candidatos);
saida.candidatos_por_nome = textosDasFamilias.length;
saida.candidatos_nao_liveis = candidatos_nao_liveis;
saida.registos_lidos = lidos;
saida.familias_do_alvo = FAMILIAS_DO_ALVO.map((f) => f.nome);
saida.registo_do_alvo = alvo;
if (!alvo) throw new Error('ABORTA: nenhum registo das familias ' + FAMILIAS_DO_ALVO.map((f) => f.nome).join(' | ') + ' verde com em + url + pegada do shell; os recusados estao em registos_lidos com o motivo medido');

const resposta = await fetch(alvo.url, { headers: { 'cache-control': 'no-cache' } });
if (!resposta.ok) throw new Error('ABORTA: o ar devolveu HTTP ' + resposta.status);
const html = await resposta.text();
const peg = pegada(html);
saida.ar = { url: alvo.url, bytes: peg.bytes, md5: peg.md5, igual_ao_registo: peg.md5 === alvo.md5 && peg.bytes === alvo.bytes };
if (!saida.ar.igual_ao_registo) throw new Error('ABORTA: ar ' + peg.md5 + '/' + peg.bytes + ' nao bate com o registo ' + alvo.md5 + '/' + alvo.bytes);
instalaPredicadoDoAr(html);
const PONTE = constroiPonteDeDias(html);

// 2) o instante medido: o relogio de agora, ou um instante declarado por quem pergunta. Sem o segundo, a
//    peca so pode responder a perguntas de hoje — e a queixa da portaria e de uma quarta-feira passada.
const selInstante = instanteDe(process.env.P178_INSTANTE || null, new Date());
if (selInstante.rejeicao) throw new Error('ABORTA: P178_INSTANTE=' + selInstante.declarado + ' rejeicao=' + selInstante.rejeicao + ' — a forma pedida e YYYY-MM-DDThh:mm:ss com zona (Z ou ±hh:mm) e o instante tem de ser anterior a agora');
const instante = new Date(selInstante.ms);
saida.instante = { modo: selInstante.modo, declarado: selInstante.declarado, iso: new Date(selInstante.ms).toISOString() };

// 3) as linhas vivas, no ano do instante, avaliadas pelo predicado extraido do ar
const dataLocal = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Maceio', year: 'numeric', month: '2-digit', day: '2-digit' }).format(instante);
if (!/^\d{4}-\d{2}-\d{2}$/.test(dataLocal)) throw new Error('ABORTA: data local ilegitima «' + dataLocal + '»');
const ano = Number(dataLocal.slice(0, 4));
const linhas = await q('select school_year, shift, entry_opens_at, class_starts_at, shift_closes_at, active_weekdays, late_grace_minutes, confirmed_at, updated_at from public.bfr_school_shift_settings where school_year = ' + ano + ' order by shift');
const linhasDoDia = await q("select calendar_status, source_status, confirmed_at, updated_at, label from public.bfr_school_calendar_days where school_year = " + ano + " and school_date = '" + dataLocal + "'");
if (linhasDoDia.length > 1) throw new Error('ABORTA: ' + linhasDoDia.length + ' linhas do calendario para ' + dataLocal + ', esperado 0 ou 1 — a etiqueta do eixo nao teria dono');
const estado = { linha_no_banco: linhasDoDia.length > 0, status: linhasDoDia.length ? linhasDoDia[0].calendar_status : null, fonte: linhasDoDia.length ? linhasDoDia[0].source_status : null };
saida.instante.dia_letivo = diaLetivoDe(estado);
saida.instante.historico = confereHistorico(linhas, linhasDoDia[0] || null, selInstante.ms, selInstante.modo);
if (selInstante.modo === 'instante_declarado') {
  if (saida.instante.historico.pressuposto_do_replay === 'invalido_o_banco_mexeu_depois') throw new Error('ABORTA: replay em ' + selInstante.declarado + ' invalido — o banco mudou depois: ' + saida.instante.historico.mais_novo.origem + ' em ' + saida.instante.historico.mais_novo.carimbo + '. Re-avalio as linhas de hoje com o rotulo de entao e isso nao e medicao.');
  if (saida.instante.historico.pressuposto_do_replay === 'nenhuma_linha_com_carimbo') throw new Error('ABORTA: replay em ' + selInstante.declarado + ' sem nenhuma linha com updated_at/confirmed_at — o pressuposto de que as linhas de entao sao estas nao tem como ser medido');
}
const a = avalia(linhas, instante, estado);

// 4) a grade que o proprio shell serve, extraida dos mesmos bytes: da a janela que o dono tem de digitar
const grade = { matutino: gradeDoAr(html, 'matutino'), vespertino: gradeDoAr(html, 'vespertino') };

// 5) a tarde existe em turmas e alunos? As colunas conferem-se no catalogo antes de contar; se alguma
// faltar a peca aborta em vez de imprimir zero (zero de consulta partida nao e medida nenhuma).
// Ja me enganou: `classes.year` e o ANO ESCOLAR (6.o ao 9.o), nao o ano do calendario — a primeira versao
// filtrava por `year = 2026` e devolvia `[]`, um zero que nenhuma assercao sustenta. Fica sem filtro e
// com a soma conferida contra o total da tabela.
const colunas = await q("select table_name, column_name from information_schema.columns where table_schema='public' and ((table_name='classes' and column_name in ('shift','year')) or (table_name='students' and column_name in ('active','class_id')))");
const tem = (t, c) => colunas.some((x) => x.table_name === t && x.column_name === c);
for (const [t, c] of [['classes', 'shift'], ['students', 'active'], ['students', 'class_id']]) if (!tem(t, c)) throw new Error('ABORTA: ' + t + '.' + c + ' nao esta no catalogo — a contagem por turno nao e fazivel');
const turmas = await q("select coalesce(shift,'(nulo)') as turno, count(*)::int as turmas from public.classes group by 1 order by 2 desc");
const totalTurmas = await q('select count(*)::int as turmas from public.classes');
const alunos = await q("select coalesce(c.shift,'(sem turma)') as turno, count(*)::int as alunos_activos from public.students s left join public.classes c on c.id = s.class_id where s.active group by 1 order by 2 desc");
const somaTurmas = turmas.reduce((s, r) => s + r.turmas, 0);
if (somaTurmas !== totalTurmas[0].turmas) throw new Error('ABORTA: as turmas por turno somam ' + somaTurmas + ' contra ' + totalTurmas[0].turmas + ' da tabela');
const anosEscolaresMedidos = await q('select min(year)::int as menor, max(year)::int as maior from public.classes');

saida.medido = Object.assign(a, {
  fonte_da_extracao: { origem: 'ar_servido', url: alvo.url, pegada: peg, prova: PROVENIENCIA },
  data_local: dataLocal, ano,
  linhas: linhas.map((i) => ({ shift: i.shift, janela: String(i.entry_opens_at).slice(0, 5) + '-' + String(i.shift_closes_at).slice(0, 5), dias: (i.active_weekdays || []).join(','), confirmado: !!i.confirmed_at, updated_at: i.updated_at === undefined ? null : i.updated_at, tolerancia: i.late_grace_minutes })),
  calendario_do_dia: linhasDoDia, estado_do_calendario: estado,
  grade_no_ar: grade, grade_contra_linha: cruzamentoGradeComLinha(grade, linhas), ponte_de_dias: PONTE, turmas_por_turno: turmas, turmas_no_total: totalTurmas[0].turmas, alunos_activos_por_turno: alunos, anos_escolares: anosEscolaresMedidos,
});
saida.veredito = a.veredito;
saida.o_que_NAO_prova = 'Nao prova que a camera abra nem que o QR de um aluno passe: prova so o predicado de sessao do painel, lido dos bytes servidos. Nao prova as horas reais da escola — so diz que nenhuma janela confirmada cobre o instante medido.' + (saida.instante.modo === 'instante_declarado' ? ' No replay: nao ha tabela historica de turnos; o que se prova e que o carimbo updated_at/confirmed_at mais novo das linhas lidas e ANTERIOR ao instante declarado (instante.historico), logo as linhas de hoje sao as de entao. Se algum carimbo for posterior, a peca aborta em vez de re-contar o presente com rotulo do passado.' : '');
writeFileSync(OUT, JSON.stringify(saida, null, 1), 'utf8');
console.log('P178_PORTAO_DA_PORTARIA ' + a.veredito);
console.log(JSON.stringify(saida.medido, null, 1));
console.log('artefacto=' + OUT);
