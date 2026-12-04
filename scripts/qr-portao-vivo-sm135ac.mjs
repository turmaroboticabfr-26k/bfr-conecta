// QR-T2: o portao do turno julgado com a regra LIDA DO PRODUTOR, no instante, sem escrever em nada.
// Porque esta peca existe: a linha 25562 do app filtra state.shiftSettings por quatro clausulas, e a
// pergunta do brief e "que condicao bloqueia a leitura quando nao ha turno ativo". Responder por
// memória era re-dactilografar a janela do produtor - regra ja paga noutro ciclo - por isso a regex,
// o fuso e o mapa de dias vem do ficheiro do app e a peca ABORTA se nao os ler.
// So SELECT no banco; o unico ficheiro escrito e o registo em disco.
import fs from 'node:fs';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const REF = 'yyzqoxlkcvqpessypfjo';
const PAT = fs.readFileSync('C:/Users/pcmac/.supabase-pat', 'utf8').trim();
const APP = 'C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta/app/index.html';
const SUF = process.argv[2];
if (!SUF) throw new Error('ABORTA: sufixo obrigatorio - sobrescrever a captura apaga o instante anterior');
const OUT = 'qr-portao-vivo-' + SUF + '.json';
if (fs.existsSync(OUT)) throw new Error('ABORTA: ' + OUT + ' ja existe');
const md5 = (s) => crypto.createHash('md5').update(s, 'utf8').digest('hex');

async function qs(sql) {
  const r = await fetch('https://api.supabase.com/v1/projects/' + REF + '/database/query', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + PAT, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: sql }),
  });
  const t = await r.text();
  if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + t.slice(0, 300));
  return JSON.parse(t);
}

// --- A regra, lida do produtor -------------------------------------------------------------
const fonte = fs.readFileSync(APP, 'utf8');
const linhas = fonte.split('\n');
const iGate = linhas.findIndex((l) => l.includes('function activeSchoolShift()'));
const iClock = linhas.findIndex((l) => l.includes('function schoolClock()'));
if (iGate < 0 || iClock < 0) throw new Error('ABORTA: nao li as duas linhas do produtor gate=' + iGate + ' clock=' + iClock);
const LINHA_GATE = linhas[iGate];
const LINHA_CLOCK = linhas[iClock];
const FUSO = (LINHA_CLOCK.match(/timeZone:\s*'([^']+)'/) || [])[1];
if (!FUSO) throw new Error('ABORTA: o fuso nao foi lido da linha do produtor');
const MAPA = {};
for (const m of (LINHA_CLOCK + LINHA_GATE).matchAll(/\b(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday):(\d)/g)) {
  if (!(m[1] in MAPA)) MAPA[m[1]] = Number(m[2]);
}
if (Object.keys(MAPA).length !== 7) throw new Error('ABORTA: o mapa de dias resolveu em ' + Object.keys(MAPA).length + ' - ' + JSON.stringify(MAPA));
const CLAUSULAS = ['confirmed_at', 'active_weekdays', 'entry_opens_at', 'shift_closes_at'];
const clausulas_lidas = CLAUSULAS.filter((c) => LINHA_GATE.includes(c));
if (clausulas_lidas.length !== CLAUSULAS.length) throw new Error('ABORTA: clausulas nao lidas do produtor: ' + JSON.stringify(CLAUSULAS.filter((c) => !clausulas_lidas.includes(c))));

const minhaFontePath = fileURLToPath(import.meta.url);
const minhaFonte = fs.readFileSync(minhaFontePath, 'utf8');
const out = {
  em: new Date().toISOString(), peca: minhaFontePath,
  emissor_bytes: Buffer.byteLength(minhaFonte, 'utf8'), emissor_md5: md5(minhaFonte),
  produtor: { ficheiro: APP, bytes: Buffer.byteLength(fonte, 'utf8'), md5: md5(fonte), linha_activeSchoolShift: iGate + 1, linha_schoolClock: iClock + 1 },
  regra_lida: { fuso: FUSO, mapa_de_dias: MAPA, clausulas_do_filtro: clausulas_lidas, match_exige_um_so: LINHA_GATE.includes('matches.length===1') },
};

// --- Estado vivo ---------------------------------------------------------------------------
const pDegrau = (s) => { if (!/^[a-z_][a-z0-9_]*$/.test(s)) throw new Error('ABORTA: identificador fora da gramatica: ' + s); return s; };
// Duas classes de objeto, duas reguas: a gramatica de identificador recusa 'America/Maceio' (barra e
// maiusculas sao legitimos no fuso, ilegitimicos num nome de tabela). Uma regua so de forma daria
// aborto da sonda, nao do dado.
const fusoSeguro = (s) => { if (!/^[A-Za-z]+(?:\/[A-Za-z0-9_+-]+)+$/.test(s)) throw new Error('ABORTA: fuso fora da gramatica IANA: ' + JSON.stringify(s)); return s; };
const FUSO_SQL = fusoSeguro(FUSO);
// Os nomes de tabela e de coluna nao se dactilografam: foram lidos do catalogo na corrida sm135ab e
// conferidos AQUI contra o catalogo desta corrida - se divergir, a peca aborta em vez de contar zero.
const NOMES = (await qs("select table_name from information_schema.tables where table_schema='public' and (table_name ilike '%shift%' or table_name ilike '%calendar%') order by 1;")).map((r) => r.table_name);
const COL_TURNO = (await qs("select column_name from information_schema.columns where table_schema='public' and table_name='bfr_school_shift_settings';")).map((r) => r.column_name);
const COL_CAL = (await qs("select column_name from information_schema.columns where table_schema='public' and table_name='bfr_school_calendar_days';")).map((r) => r.column_name);
out.catalogo = { nomes_lidos: NOMES, alvo_shift: 'bfr_school_shift_settings', alvo_calendario: 'bfr_school_calendar_days', colunas_usadas: { turno: COL_TURNO, calendario: COL_CAL } };
for (const t of ['bfr_school_shift_settings', 'bfr_school_calendar_days']) if (!NOMES.includes(t)) throw new Error('ABORTA: ' + t + ' nao esta no catalogo desta corrida - nomes=' + JSON.stringify(NOMES));
for (const c of CLAUSULAS.concat(['shift'])) if (!COL_TURNO.includes(c)) throw new Error('ABORTA: a coluna ' + c + ' nao esta no catalogo desta corrida');
if (!COL_CAL.includes('school_date')) throw new Error('ABORTA: school_date nao esta no catalogo desta corrida - colunas=' + JSON.stringify(COL_CAL));
out.turnos = await qs("select school_year, shift, entry_opens_at::text, class_starts_at::text, shift_closes_at::text, active_weekdays, late_grace_minutes, confirmed_by, confirmed_at, updated_at from public.bfr_school_shift_settings order by school_year, shift;");
// O lado direito tem de ser DATE: com '::text' o Postgres recusa (operator does not exist: date = text)
// e o vermelho fica registado. A sm135ab passava um literal de texto sem coercao, que o Postgres resolve.
out.calendario_hoje = await qs("select school_year, school_date::text, calendar_status, source_status, confirmed_at from public.bfr_school_calendar_days where school_date = ((now() at time zone '" + FUSO_SQL + "')::date);");
out.relogios = (await qs("select (now() at time zone 'UTC')::text as utc, (now() at time zone '" + FUSO_SQL + "')::text as escolar, current_setting('TimeZone') as tz_do_banco;"))[0];

// O relogio do dispositivo, medido do lado de ca do tubo.
const agora = new Date();
const partes = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: FUSO, weekday: 'long', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(agora).map((p) => [p.type, p.value]));
const minutos_escolares = Number(partes.hour === '24' ? 0 : partes.hour) * 60 + Number(partes.minute || 0);
out.relogio_do_dispositivo = {
  tz_do_sistema: Intl.DateTimeFormat().resolvedOptions().timeZone,
  horas_do_sistema: agora.getHours() + ':' + String(agora.getMinutes()).padStart(2, '0'),
  minuto_do_dia_local: agora.getHours() * 60 + agora.getMinutes(),
  fuso_escolar: FUSO,
  dia_da_semana_escolar: partes.weekday,
  minuto_do_dia_escolar: minutos_escolares,
  coincide: (agora.getHours() * 60 + agora.getMinutes()) === minutos_escolares,
};

// --- O portao julgado clausula a clausula --------------------------------------------------
const h_m = (t) => Number(String(t).slice(0, 2)) * 60 + Number(String(t).slice(3, 5));
const dia_escolar = MAPA[partes.weekday];
out.portao_por_linha = out.turnos.map((r) => {
  const c = {
    shift: r.shift,
    confirmado: Boolean(r.confirmed_at),
    dia_na_grade: Array.isArray(r.active_weekdays) ? r.active_weekdays.map(Number).includes(dia_escolar) : null,
    dentro_da_banda: minutos_escolares >= h_m(r.entry_opens_at) && minutos_escolares <= h_m(r.shift_closes_at),
    banda: r.entry_opens_at + '..' + r.shift_closes_at,
    dias: r.active_weekdays,
  };
  c.passa_no_filtro_do_app = c.confirmado && c.dia_na_grade === true && c.dentro_da_banda;
  const falham = Object.entries(c).filter(([, v]) => v === false).map(([k]) => k);
  c.clausulas_que_falham = falham;
  return c;
});
const passam = out.portao_por_linha.filter((c) => c.passa_no_filtro_do_app);
out.veredicto = {
  turnos_no_banco: out.turnos.length,
  turnos_confirmados: out.turnos.filter((r) => r.confirmed_at).length,
  turnos_que_passam_no_filtro_agora: passam.length,
  activeSchoolShift_devolve: passam.length === 1 ? passam[0].shift : null,
  schoolDayConfirmed: out.calendario_hoje.length === 1 && out.calendario_hoje[0].calendar_status === 'school_day' && out.calendario_hoje[0].source_status === 'confirmed',
  gateReady: Boolean(passam.length === 1) && out.calendario_hoje.length === 1 && out.calendario_hoje[0].calendar_status === 'school_day' && out.calendario_hoje[0].source_status === 'confirmed',
  primeiro_bloqueio: passam.length === 0 ? (out.portao_por_linha[0] ? out.portao_por_linha[0].clausulas_que_falham : ['nenhuma_linha_de_turno']) : 'nenhum',
};

// --- Quem pode ler o que o portao usa ------------------------------------------------------
const ALVOS = ['bfr_school_shift_settings', 'bfr_school_calendar_days'];
// information_schema.views expoe VIEWS como tabelas: a coluna chama-se table_name, nao view_name
// (o vermelho desta mesma corrida esta em qr-portao-vivo-sm135ad-vermelho-view-name-inexistente.txt).
const VISTAS = (await qs("select table_name from information_schema.views where table_schema='public' and (table_name ilike '%shift%' or table_name ilike '%calendar%') order by 1;")).map((r) => r.table_name);
out.vistas_de_leitura = VISTAS;
const alvos = [...new Set([...ALVOS, ...VISTAS.map(pDegrau)])];
out.grants = await qs("select table_name, grantee, privilege_type from information_schema.role_table_grants where table_schema='public' and table_name in (" + alvos.map((a) => "'" + a + "'").join(',') + ") and grantee in ('authenticated','anon','service_role') order by 1,2;");
out.politicas = await qs("select tablename, policyname, permissive, cmd, roles::text as roles, qual from pg_policies where schemaname='public' and tablename in (" + alvos.map((a) => "'" + a + "'").join(',') + ") order by 1,2;");

fs.writeFileSync(OUT, JSON.stringify(out, null, 1) + '\n');
console.log('ESCRITO ' + OUT + ' bytes=' + fs.statSync(OUT).size + ' emissor=' + out.emissor_bytes + '/' + out.emissor_md5.slice(0, 12));
console.log('PRODUTOR linha=' + out.produtor.linha_activeSchoolShift + ' fuso=' + FUSO + ' mapa=' + JSON.stringify(MAPA));
console.log('RELOGIOS ' + JSON.stringify(out.relogios) + ' DISPOSITIVO=' + JSON.stringify(out.relogio_do_dispositivo));
for (const c of out.portao_por_linha) console.log('  TURNO ' + JSON.stringify(c));
console.log('VEREDICTO ' + JSON.stringify(out.veredicto));
console.log('CAL ' + JSON.stringify(out.calendario_hoje) + ' VISTAS=' + JSON.stringify(VISTAS));
console.log('GRANTS=' + out.grants.length + ' POLITICAS=' + out.politicas.length);
for (const g of out.grants) console.log('  ' + g.table_name + ' -> ' + g.grantee + ' ' + g.privilege_type);
for (const p of out.politicas) console.log('  POL ' + p.tablename + '/' + p.policyname + ' ' + p.cmd + ' roles=' + p.roles + ' qual=' + p.qual);
