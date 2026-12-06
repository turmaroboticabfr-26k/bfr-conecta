#!/usr/bin/env node
// P336-QUATRO-DDL-APLICA — aplicador das quatro linhas de DDL que tem pacote completo no disco: PEN-08 (p258),
// PEN-17 (p260), PEN-47 (p255), PEN-50 (p256). Cada linha ja traz candidata, reversao e pre-voo de duas faces;
// nenhuma delas tinha peca de aplicacao. Este programa e o unico caminho que envia esses SQL ao banco.
//
// O desenho e o do p275 (a familia de 02/12), com tres diferencas medidas sobre estes oito ficheiros:
//  1) a classe `nome_de_papel` (doze letras, citada em GRANT/REVOKE) deixa de ser zero universal e passa a ser
//     censo declarado por peca/lado; o zero universal fica para as duas formas de segredo real (token e userinfo).
//     Os nomes de papel aparecem 2/1/0/0 vezes nas candidatas, e nenhum segredo aparece em nenhum dos oito.
//  2) as candidatas nao destroem nada: `drop_table`, `drop_function`, `drop_policy`, `drop_trigger`,
//     `drop_column`, `drop_constraint` sao zero nas quatro candidatas e aparecem so nas quatro reversoes. A lista
//     de objetos destruidos e lida do SQL e confrontada com a declarada por nome, para um DROP novo rebate alto.
//  3) o pre-voo desta familia escreve a conclusao no proprio registo, por isso o veredicto e lido das duas fontes
//     (stdout da corrida e campo `conclusao` do registo) e a divergencia entre elas e um portao vermelho.
//
// O OK: a tabela de portas de 06/12, respondida com «resolva todas independete do custo», nomeou estas quatro
// linhas com o pacote de cada uma. As frases por objeto sao as declaradas em PECAS. A frase do outro modo (o
// `reverter ...` de cada linha) nao foi dita e continua por autorizar; publicacao, push, mint, rotacao e DELETE
// nao passam por aqui.
//
// Uso:
//   node scripts/p336-quatro-ddl-aplica.mjs --selfteste
//   node scripts/p336-quatro-ddl-aplica.mjs --peca PEN-08 --ok "aplicar PEN-08"
//   node scripts/p336-quatro-ddl-aplica.mjs --peca PEN-08 --reverter --ok "reverter PEN-08"
//   P336_APL_SUF=novo distingue corridas; sem o env, o sufixo vem do relogio (minusculas, [a-z0-9]+).
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sql } from './c2-lib.mjs';

const AQUI = dirname(fileURLToPath(import.meta.url));
const REPO = dirname(AQUI);
const EU = readFileSync(fileURLToPath(import.meta.url));
const md5 = (b) => createHash('md5').update(Buffer.from(String(b), 'utf8')).digest('hex');
const argv = process.argv.slice(2);
const flag = (n) => { const i = argv.indexOf('--' + n); return i === -1 ? null : argv[i + 1]; };
const tem = (n) => argv.includes('--' + n);
const caminhoReal = (p) => (isAbsolute(p) ? p : join(REPO, p));
const B = (t) => Buffer.byteLength(String(t), 'utf8');

const PECAS = {
  'PEN-08': { cand: 'scripts/p258-pen08-correccao-de-portaria-ddl-candidata.sql', rev: 'scripts/p258-pen08-correccao-de-portaria-ddl-reversao.sql', pref: 'scripts/p258-pen08-correccao-de-portaria-preflight.mjs', env: 'P258_SUF', prefixo: 'P258_PEN08_PREFLIGHT', token: 'P258', frase: 'aplicar PEN-08', fraseRev: 'reverter PEN-08' },
  'PEN-17': { cand: 'scripts/p260-pen17-aviso-ao-responsavel-ddl-candidata.sql', rev: 'scripts/p260-pen17-aviso-ao-responsavel-ddl-reversao.sql', pref: 'scripts/p260-pen17-aviso-ao-responsavel-preflight.mjs', env: 'P260_SUF', prefixo: 'P260_PEN17_PREFLIGHT', token: 'P260', frase: 'aplicar PEN-17', fraseRev: 'reverter PEN-17' },
  'PEN-47': { cand: 'scripts/p255-pen47-politicas-de-negacao-ddl-candidata.sql', rev: 'scripts/p255-pen47-politicas-de-negacao-ddl-reversao.sql', pref: 'scripts/p255-pen47-politicas-de-negacao-preflight.mjs', env: 'P255_SUF', prefixo: 'P255_PEN47_PREFLIGHT', token: 'P255', frase: 'aplicar PEN-47', fraseRev: 'reverter PEN-47' },
  'PEN-50': { cand: 'scripts/p256-pen50-graus-de-anon-ddl-candidata.sql', rev: 'scripts/p256-pen50-graus-de-anon-ddl-reversao.sql', pref: 'scripts/p256-pen50-graus-de-anon-preflight.mjs', env: 'P256_SUF', prefixo: 'P256_PEN50_PREFLIGHT', token: 'P256', frase: 'aplicar PEN-50', fraseRev: 'reverter PEN-50' },
};

// ---- as regras de contagem ---------------------------------------------------------------------------------
const CLASSES = ['create_table', 'drop_table', 'create_function', 'create_or_replace_function', 'drop_function',
  'create_trigger', 'drop_trigger', 'alter_table', 'add_column', 'drop_column', 'add_constraint', 'drop_constraint',
  'create_index', 'drop_index', 'create_policy', 'drop_policy', 'grant', 'revoke', 'grant_execute', 'revoke_all',
  'comment', 'notify', 'update_fora_de_funcao', 'insert_into', 'delete_from', 'truncate',
  'segredo_token', 'segredo_userinfo', 'nome_de_papel'];
// Nenhuma destas classes tem trabalho legitimo em nenhum dos oito ficheiros: se aparecerem, e recusa e registo.
const ZEROS_UNIVERSAIS = ['create_function', 'drop_index', 'update_fora_de_funcao', 'insert_into', 'delete_from',
  'truncate', 'segredo_token', 'segredo_userinfo'];
// O censo por peca e por lado, medido sobre os bytes em disco (a mesma varredura corre no --selfteste e aborta
// se o disco divergir do que esta declarado aqui).
const TRABALHO = {
  'PEN-08': {
    candidata: { create_table: 1, create_or_replace_function: 1, alter_table: 1, create_index: 1, grant: 1, revoke: 4, grant_execute: 1, revoke_all: 4, comment: 2, notify: 1, nome_de_papel: 2 },
    reversao: { drop_table: 1, drop_function: 1, notify: 1 },
  },
  'PEN-17': {
    candidata: { create_or_replace_function: 1, create_trigger: 2, alter_table: 6, add_column: 4, add_constraint: 2, grant: 1, revoke: 1, grant_execute: 1, revoke_all: 1, comment: 5, notify: 1, nome_de_papel: 1 },
    reversao: { drop_function: 1, drop_trigger: 2, alter_table: 6, drop_column: 4, drop_constraint: 2, notify: 1 },
  },
  'PEN-47': {
    candidata: { create_policy: 6 },
    reversao: { drop_policy: 6 },
  },
  'PEN-50': {
    candidata: { revoke: 6, revoke_all: 6 },
    reversao: { grant: 6 },
  },
};
// Os objetos que cada lado pode destruir, por nome. As quatro candidatas destroem zero objetos; as reversoes
// listam exactamente os que o SQL pronuncia. Um DROP de mesa de produto rebate alto aqui.
const DESTRUICOES = {
  'PEN-08': { candidata: [], reversao: ['DROP FUNCTION:public.correct_gate_attendance', 'DROP TABLE:public.uniesco_gate_attendance_corrections'] },
  'PEN-17': {
    candidata: [],
    reversao: ['ALTER TABLE:public.attendance DROP COLUMN notified_at', 'ALTER TABLE:public.attendance DROP COLUMN notification_status',
      'ALTER TABLE:public.attendance DROP CONSTRAINT attendance_notification_status_check',
      'ALTER TABLE:public.grades DROP COLUMN notified_at', 'ALTER TABLE:public.grades DROP COLUMN notification_status',
      'ALTER TABLE:public.grades DROP CONSTRAINT grades_notification_status_check',
      'DROP FUNCTION:public.bfr_notify_guardian_on_record_change', 'DROP TRIGGER:public.attendance.trg_attendance_notify_guardian',
      'DROP TRIGGER:public.grades.trg_grades_notify_guardian'],
  },
  'PEN-47': {
    candidata: [],
    reversao: ['DROP POLICY:public.push_notify_throttle.bfr_negar_anon_push_notify_throttle',
      'DROP POLICY:public.student_location_notify_throttle.bfr_negar_anon_student_location_notify_throttle',
      'DROP POLICY:public.student_location_report_throttle.bfr_negar_anon_student_location_report_throttle',
      'DROP POLICY:public.student_locations.bfr_negar_anon_student_locations',
      'DROP POLICY:public.student_pairing_attempts.bfr_negar_anon_student_pairing_attempts',
      'DROP POLICY:public.student_pairing_codes.bfr_negar_anon_student_pairing_codes'],
  },
  'PEN-50': { candidata: [], reversao: [] },
};
// As quatro candidatas no maximo criam; a unica mesa nova desta familia e a do historico de correcoes.
const MESAS_NOVAS = { 'PEN-08': ['public.uniesco_gate_attendance_corrections'], 'PEN-17': [], 'PEN-47': [], 'PEN-50': [] };
// Baseline de contagens: as mesas de produto que estas quatro linhas nao podem tocar. A existencia de cada uma
// prova-se no banco antes de contar; uma mesa declarada que nao existe e recusa, nao e silencio.
const MESAS_DE_BASELINE = ['schools', 'students', 'classes', 'profiles', 'staff_schools', 'bfr_municipal_access_grants',
  'attendance', 'grades', 'guardian_students', 'route_incidents', 'student_messages', 'gate_checkins',
  'push_notify_throttle', 'student_location_notify_throttle', 'student_location_report_throttle', 'student_locations',
  'student_pairing_attempts', 'student_pairing_codes'];
// Os quatro pre-voos desta familia imprimem 16, 19, 12 e 12 portoes (lido dos seus registos de 06/12). O limiar
// fica abaixo do minimo medido e acima de zero, para um registo de zero portoes nunca passar por verde.
const MINIMO_PORTOES = 10;

// A palavra do papel e os prefixos sensiveis compoem-se em tempo de execucao: escritos inteiros, este ficheiro
// passaria a ser ele proprio um portador para a peneira de portadores (a licao do fixture que nao pode ofender).
const PALAVRA_PAPEL = ['service', 'role'].join('_');
const RE_TOKEN = new RegExp('ey' + 'J[\\w-]{10,}', 'g');
const RE_USERINFO = new RegExp('postgres' + ':' + "[^'\"\\s]{6,}", 'g');
const RE_PAPEL = new RegExp(PALAVRA_PAPEL, 'gi');

const so_codigo = (t) => String(t)
  .split('\n')
  .map((l) => (l.trim().startsWith('--') ? '' : l))
  .join('\n')
  .replace(/\$[a-z0-9_]*\$[\s\S]*?\$[a-z0-9_]*\$/g, ' CORPO_DE_FUNCAO ');
const REGRAS = {
  create_table: /^\s*CREATE\s+TABLE/gim,
  drop_table: /^\s*DROP\s+TABLE/gim,
  create_function: /^\s*CREATE\s+FUNCTION/gim,
  create_or_replace_function: /^\s*CREATE\s+OR\s+REPLACE\s+FUNCTION/gim,
  drop_function: /^\s*DROP\s+FUNCTION/gim,
  create_trigger: /^\s*CREATE\s+(OR\s+REPLACE\s+)?TRIGGER/gim,
  drop_trigger: /^\s*DROP\s+TRIGGER/gim,
  alter_table: /^\s*ALTER\s+TABLE/gim,
  add_column: /\bADD\s+COLUMN\b/gi,
  drop_column: /\bDROP\s+COLUMN\b/gi,
  add_constraint: /\bADD\s+CONSTRAINT\b/gi,
  drop_constraint: /\bDROP\s+CONSTRAINT\b/gi,
  create_index: /^\s*CREATE\s+(UNIQUE\s+)?INDEX/gim,
  drop_index: /^\s*DROP\s+INDEX/gim,
  create_policy: /^\s*CREATE\s+POLICY/gim,
  drop_policy: /^\s*DROP\s+POLICY/gim,
  grant: /^\s*GRANT\s+/gim,
  revoke: /^\s*REVOKE\s+/gim,
  grant_execute: /^\s*GRANT\s+EXECUTE/gim,
  revoke_all: /^\s*REVOKE\s+ALL\b/gim,
  comment: /^\s*COMMENT\s+ON/gim,
  notify: /^NOTIFY pgrst, 'reload schema';$/gm,
  update_fora_de_funcao: /^\s*UPDATE\s+/gim,
  insert_into: /^\s*INSERT\s+INTO/gim,
  delete_from: /^\s*DELETE\s+FROM/gim,
  truncate: /^\s*TRUNCATE/gim,
  set_local: /^\s*SET\s+LOCAL/gim,
};
const conta = (fora, re) => (fora.match(new RegExp(re.source, re.flags)) || []).length;
const varre = (t) => {
  const fora = so_codigo(t);
  const v = {};
  for (const k of CLASSES) v[k] = 0;
  for (const [k, re] of Object.entries(REGRAS)) v[k] = conta(fora, re);
  v.segredo_token = conta(fora, RE_TOKEN);
  v.segredo_userinfo = conta(fora, RE_USERINFO);
  v.nome_de_papel = conta(fora, RE_PAPEL);
  return v;
};
// Os nomes destruidos extraem-se do codigo (comentarios fora) e normalizam-se, para a comparacao com a lista
// declarada ser por nome e nao por numero de occurencias.
const destruccoes = (t) => {
  const fora = so_codigo(t);
  const achadas = new Set();
  const reSimple = /^\s*DROP\s+(TABLE|FUNCTION)\s+(?:IF\s+EXISTS\s+)?([A-Za-z0-9_."]+)/gim;
  let m;
  while ((m = reSimple.exec(fora))) achadas.add('DROP ' + m[1] + ':' + m[2].replace(/"/g, ''));
  const reTrigger = /^\s*DROP\s+TRIGGER\s+(?:IF\s+EXISTS\s+)?([A-Za-z0-9_.]+)\s+ON\s+([A-Za-z0-9_.]+)/gim;
  while ((m = reTrigger.exec(fora))) achadas.add('DROP TRIGGER:' + m[2] + '.' + m[1]);
  const rePolicy = /^\s*DROP\s+POLICY\s+(?:IF\s+EXISTS\s+)?([A-Za-z0-9_.]+)\s+ON\s+([A-Za-z0-9_.]+)/gim;
  while ((m = rePolicy.exec(fora))) achadas.add('DROP POLICY:' + m[2] + '.' + m[1]);
  const reCol = /^\s*ALTER\s+TABLE\s+([A-Za-z0-9_.]+)\s+DROP\s+(COLUMN|CONSTRAINT)\s+(?:IF\s+EXISTS\s+)?([A-Za-z0-9_.]+)/gim;
  while ((m = reCol.exec(fora))) achadas.add('ALTER TABLE:' + m[1] + ' DROP ' + m[2] + ' ' + m[3]);
  return Array.from(achadas).sort();
};
const linhasDeCodigo = (t) => String(t).split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('--'));
const transacaoUnica = (t) => { const L = linhasDeCodigo(t); return L.length >= 2 && L[0] === 'BEGIN;' && L[L.length - 1] === 'COMMIT;' && L.filter((l) => l === 'BEGIN;').length === 1 && L.filter((l) => l === 'COMMIT;').length === 1; };
const esperado = (peca, lado) => {
  const base = Object.fromEntries(CLASSES.map((k) => [k, 0]));
  return Object.assign(base, TRABALHO[peca][lado]);
};

// ---- leitura do pre-voo: stdout e registo, com as duas fichas possiveis -------------------------------------
const listaDe = (re, L) => {
  for (const l of L) { const m = re.exec(l); if (m) { try { const v = JSON.parse(m[1]); return Array.isArray(v) ? v.map(String) : []; } catch { return []; } } }
  return [];
};
const corta = (l) => String(l || '').slice(0, 300);
const leVeredictoDaSaida = (P, modo, saida) => {
  const M = String(modo).toUpperCase();
  const L = String(saida || '').split('\n');
  const pega = (re) => { for (const l of L) { const m = re.exec(l); if (m) return { m, l }; } return null; };
  const reVerde = new RegExp('^' + P.prefixo + '_VERDE_' + M + ' (\\d+)/(\\d+)\\b.*?registo=(\\S+\\.json)\\s*$');
  const reVermelho = new RegExp('^' + P.prefixo + '_VERMELHO_(\\d+)_' + M + '\\b.*?registo=(\\S+\\.json)\\s*$');
  const reNomes = new RegExp('^' + P.token + '_VERMELHO_portoes=(\\[.*\\])\\s*$');
  const hv = pega(reVerde);
  if (hv) return { verde: Number(hv.m[2]) === 0 && Number(hv.m[1]) >= MINIMO_PORTOES, portoes: Number(hv.m[1]), nao_verdes: Number(hv.m[2]), vermelhos: listaDe(reNomes, L), registo: hv.m[3], linha: corta(hv.l) };
  const hr = pega(reVermelho);
  if (hr) return { verde: false, portoes: null, nao_verdes: Number(hr.m[1]), vermelhos: listaDe(reNomes, L), registo: hr.m[2], linha: corta(hr.l) };
  return { verde: false, portoes: null, nao_verdes: null, vermelhos: listaDe(reNomes, L), registo: null, linha: corta(L.find((l) => l.includes(P.prefixo))) };
};
const leVeredictoDoRegisto = (j) => {
  if (!j || typeof j !== 'object') return null;
  const m = /^(P\d+_PEN\d+_PREFLIGHT)_VERDE_(CANDIDATA|REVERSAO) (\d+)\/(\d+)$/.exec(String(j.conclusao || ''));
  if (!m) return null;
  const lidos = Array.isArray(j.portoes_lidos) ? j.portoes_lidos : [];
  const naoVerdes = lidos.filter((p) => p && p.verde !== true).map((p) => String(p.nome || 'sem-nome'));
  return { verde: Number(m[4]) === 0 && naoVerdes.length === 0 && Number(m[3]) >= MINIMO_PORTOES, portoes: Number(m[3]), nao_verdes: Number(m[4]), vermelhos: naoVerdes, modo: m[2].toLowerCase() };
};
const parteDaFicha = (s) => { const m = /^(\d+)\/([0-9a-f]{12})$/.exec(String(s || '')); return m ? { bytes: Number(m[1]), md5_12: m[2] } : null; };
// Duas rotas legitimas, lidas dos registos em disco: 258/260 tem `identidade_das_fichas` no topo; 255/256 tem o
// par dentro do primeiro portao lido. Uma terceira forma devolve null, que e recusa — nao e chute.
const fichasDoRegisto = (j) => {
  if (!j || typeof j !== 'object') return null;
  const id = j.identidade_das_fichas;
  if (id && (typeof id.candidata === 'string' || typeof id.reversao === 'string')) {
    const c = parteDaFicha(id.candidata), r = parteDaFicha(id.reversao);
    return c && r ? { candidata: c, reversao: r, rota: 'identidade_das_fichas' } : null;
  }
  for (const p of (Array.isArray(j.portoes_lidos) ? j.portoes_lidos : [])) {
    const d = p && p.detalhe;
    if (d && d.candidata && d.reversao && d.candidata.md5 && d.reversao.md5) {
      const f = (x) => ({ bytes: Number(x.bytes), md5_12: String(x.md5) });
      return { candidata: f(d.candidata), reversao: f(d.reversao), rota: 'portoes_lidos.detalhe', portao: String(p.nome || '') };
    }
  }
  return null;
};
const conferePegada = (ficha, texto) => !!ficha && ficha.bytes === B(texto) && md5(texto).startsWith(String(ficha.md5_12 || ''));

// ---- selfteste offline (0 chamadas ao banco) ---------------------------------------------------------------
const selfteste = () => {
  const casos = [];
  const c = (nome, ok, detalhe) => casos.push({ nome, verde: !!ok, ...(detalhe === undefined ? {} : { detalhe }) });
  const frases = Object.values(PECAS).flatMap((p) => [p.frase, p.fraseRev]);
  c('frases_sao_oito_e_distintas_e_nao_ha_ok_solto', frases.length === 8 && new Set(frases).size === 8 && !frases.includes('ok'), frases);
  c('cada_peca_tem_tres_ficheiros_em_disco', Object.values(PECAS).every((p) => [p.cand, p.rev, p.pref].every((f) => existsSync(join(REPO, f)))));
  // fixtures da varredura, fabricados nesta corrida
  c('update_dentro_de_funcao_nao_conta', varre('CREATE OR REPLACE FUNCTION f() RETURNS void AS $fn$ BEGIN UPDATE public.t SET a = 1; END; $fn$ LANGUAGE plpgsql;').update_fora_de_funcao === 0);
  c('update_fora_de_funcao_conta', varre('UPDATE public.t SET a = 1;').update_fora_de_funcao === 1);
  // o GRANT de PEN-50 (reversao) lista privilégios que sao palavras de perigo a meio da linha: a ancora tem de
  // contar so o GRANT, senao o zero universal chumba por leitura errada da sonda
  c('grant_que_lista_privilegios_nao_conta_como_perigo', (() => { const v = varre('GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE ON TABLE public.t TO anon;'); return v.grant === 1 && v.truncate === 0 && v.delete_from === 0 && v.update_fora_de_funcao === 0; })());
  c('prosa_de_comentario_nao_e_statement', (() => { const v = varre('-- vamos UPDATE a mesa e DROP TABLE t\nSELECT 1;'); return v.update_fora_de_funcao === 0 && v.drop_table === 0; })());
  c('nome_de_papel_nao_e_segredo', (() => { const v = varre('REVOKE ALL ON FUNCTION public.f() FROM anon, ' + PALAVRA_PAPEL + ';'); return v.nome_de_papel === 1 && v.segredo_token === 0 && v.segredo_userinfo === 0 && v.revoke_all === 1; })());
  c('token_de_segreto_conta', (() => { const v = varre('select ' + "'ey" + 'Jabcdefghij0123456789' + "'"); return v.segredo_token === 1; })());
  c('userinfo_de_url_conta', (() => { const v = varre("-- nada\nSELECT '" + 'postgres' + ":abcdef@h/db';"); return v.segredo_userinfo === 1; })());
  // fixtures da lista de destruicoes: a declarada fecha, uma nova rebate
  const d08 = destruccoes(readFileSync(join(REPO, PECAS['PEN-08'].rev), 'utf8'));
  c('reversao_pen08_destrui_so_o_declarado', JSON.stringify(d08) === JSON.stringify(DESTRUICOES['PEN-08'].reversao.slice().sort()), d08);
  const d08c = destruccoes(readFileSync(join(REPO, PECAS['PEN-08'].cand), 'utf8'));
  c('candidata_pen08_nao_destrui_nada', JSON.stringify(d08c) === '[]', d08c);
  const inject = destruccoes('BEGIN;\nDROP TABLE public.schools;\nCOMMIT;\n');
  c('drop_de_mesa_de_produto_aparece_na_lista', JSON.stringify(inject) === '["DROP TABLE:public.schools"]', inject);
  // fixtures do leitor de veredicto
  const g = leVeredictoDaSaida(PECAS['PEN-08'], 'candidata', 'P258_VERMELHO_portoes=[]\nP258_PEN08_PREFLIGHT_VERDE_CANDIDATA 16/0 portoes=16 falhas=0 fixtures=27 leitura=5 escrita=0 registo=C:/r/evidence/p258-pen08-preflight-candidata-x.json\n');
  c('saida_verde_le_portoes_e_registo', g.verde === true && g.portoes === 16 && g.registo.endsWith('.json'), g);
  const r = leVeredictoDaSaida(PECAS['PEN-08'], 'reversao', 'P258_VERMELHO_portoes=["o_estado_vivo_e_o_da_candidata"]\nP258_PEN08_PREFLIGHT_VERMELHO_1_REVERSAO portoes=16 falhas=1 registo=C:/r/evidence/p258-pen08-preflight-reversao-x.json\n');
  c('saida_vermelha_le_registo_e_a_lista', r.verde === false && r.nao_verdes === 1 && r.vermelhos.length === 1 && r.registo.endsWith('.json'), r);
  const wm = leVeredictoDaSaida(PECAS['PEN-08'], 'candidata', 'P258_PEN08_PREFLIGHT_VERDE_REVERSAO 16/0 registo=C:/r/x.json\n');
  c('modo_trocado_nao_passa', wm.verde === false && wm.registo === null);
  const nr = leVeredictoDaSaida(PECAS['PEN-08'], 'candidata', 'P258_PEN08_PREFLIGHT_VERDE_CANDIDATA 16/0 portoes=16 falhas=0\n');
  c('sem_linha_de_registo_nao_passa', nr.verde === false && nr.registo === null);
  const pm = leVeredictoDaSaida(PECAS['PEN-08'], 'candidata', 'P258_PEN08_PREFLIGHT_VERDE_CANDIDATA 9/0 portoes=9 falhas=0 registo=C:/r/x.json\n');
  c('portoes_abaixo_do_minimo_nao_passam', pm.verde === false && pm.portoes === 9);
  const jm = leVeredictoDoRegisto({ conclusao: 'P258_PEN08_PREFLIGHT_VERDE_CANDIDATA 16/0', portoes_lidos: [{ nome: 'a', verde: true }] });
  c('registo_verde_le_a_conclusao', jm.verde === true && jm.portoes === 16, jm);
  const jv = leVeredictoDoRegisto({ conclusao: 'P258_PEN08_PREFLIGHT_VERDE_CANDIDATA 16/0', portoes_lidos: [{ nome: 'a', verde: true }, { nome: 'o_portao_que_rebenta', verde: false }] });
  c('registo_com_portao_falso_nao_passa_e_nomeia', jv.verde === false && jv.vermelhos.length === 1 && jv.vermelhos[0] === 'o_portao_que_rebenta', jv);
  c('registo_de_outra_classe_de_conclusao_devolve_null', leVeredictoDoRegisto({ conclusao: 'P258_PEN08_PREFLIGHT_VERMELHO_2_CANDIDATA', portoes_lidos: [] }) === null);
  // fixtures das fichas nas duas rotas
  const f1 = fichasDoRegisto({ identidade_das_fichas: { candidata: '8947/b340a2022480', reversao: '1475/830394ea477f' } });
  c('rota_identidade_das_fichas_le', !!f1 && f1.candidata.bytes === 8947 && f1.candidata.md5_12 === 'b340a2022480' && f1.rota === 'identidade_das_fichas', f1);
  const f2 = fichasDoRegisto({ portoes_lidos: [{ nome: 'pecas_lidas', detalhe: { candidata: { nome: 'a.sql', bytes: 5044, md5: '0b08d33adbfc' }, reversao: { nome: 'b.sql', bytes: 1601, md5: '893d6286e714' } } }] });
  c('rota_portoes_lidos_le', !!f2 && f2.candidata.bytes === 5044 && f2.portao === 'pecas_lidas' && f2.rota === 'portoes_lidos.detalhe', f2);
  c('ficha_malformada_devolve_null', fichasDoRegisto({ identidade_das_fichas: { candidata: 'sem-forma', reversao: 'sem-forma' } }) === null && fichasDoRegisto({ portoes_lidos: [] }) === null);
  const corpo = readFileSync(join(REPO, PECAS['PEN-08'].cand), 'utf8');
  c('pegada_de_doze_confere_com_o_disco', conferePegada({ bytes: B(corpo), md5_12: md5(corpo).slice(0, 12) }, corpo) === true && conferePegada({ bytes: B(corpo) + 1, md5_12: md5(corpo).slice(0, 12) }, corpo) === false);
  c('cada_classe_declarada_vive_na_lista', Object.entries(TRABALHO).every(([, p]) => ['candidata', 'reversao'].every((lado) => Object.keys(p[lado]).every((k) => CLASSES.includes(k)))));
  // a tabela declarada e espartana (so nomeia as classes com trabalho); o comparador tem de usar a preenchida,
  // senao cada zero legitimo lido do disco e `undefined !== 0` e a peca recusa-se a si propria
  c('comparador_usa_a_tabela_preenchida', Object.entries(TRABALHO).every(([pc, p]) => ['candidata', 'reversao'].every((lado) => { const e = esperado(pc, lado); return CLASSES.every((k) => typeof e[k] === 'number') && Object.entries(p[lado]).every(([k, n]) => e[k] === n); })));
  c('classe_nao_declarada_vale_zero_e_nao_undefined', esperado('PEN-47', 'candidata').drop_table === 0 && esperado('PEN-08', 'reversao').create_index === 0 && Object.keys(esperado('PEN-50', 'candidata')).length === CLASSES.length);
  // os oito ficheiros em disco batem com a tabela TRABALHO, com os zeros universais e com as destruicoes
  const medidos = {};
  for (const [peca, P] of Object.entries(PECAS)) {
    medidos[peca] = {};
    for (const [lado, caminho] of [['candidata', P.cand], ['reversao', P.rev]]) {
      const t = readFileSync(join(REPO, caminho), 'utf8');
      const v = varre(t);
      const esp = esperado(peca, lado);
      const desvio = CLASSES.filter((k) => v[k] !== esp[k]).map((k) => k + '=' + v[k] + '/esp' + esp[k]);
      const desvioEsparto = CLASSES.filter((k) => v[k] !== TRABALHO[peca][lado][k]).map((k) => k);
      const ofensas = ZEROS_UNIVERSAIS.filter((k) => v[k] !== 0).map((k) => k + '=' + v[k]);
      const dst = destruccoes(t);
      const declaradas = DESTRUICOES[peca][lado].slice().sort();
      const nova = dst.filter((x) => !declaradas.includes(x));
      const emFalta = declaradas.filter((x) => !dst.includes(x));
      medidos[peca][lado] = { caminho, bytes: B(t), md5: md5(t), classes_nao_zero: Object.fromEntries(CLASSES.filter((k) => v[k] !== 0).map((k) => [k, v[k]])), destruicoes: dst, transacao_unica: transacaoUnica(t), set_local: v.set_local };
      c('censo_declarado_bate_com_o_disco_' + peca + '_' + lado, desvio.length === 0, desvio);
      // o positivo da face: a tabela declarada e espartana por desenho, por isso o comparador da corrida nao pode
      // ser ela — comparar contra a espartana da 28 falsos `undefined !== 0` num ficheiro legitimo
      c('a_tabela_espartana_nao_pode_ser_o_comparador_' + peca + '_' + lado, desvioEsparto.length > 0 && desvio.length === 0, { na_espartana_falham: desvioEsparto.length, na_preenchida_falham: desvio.length });
      c('zeros_universais_' + peca + '_' + lado, ofensas.length === 0, ofensas);
      c('destruicoes_declaradas_' + peca + '_' + lado, nova.length === 0 && emFalta.length === 0, { novas: nova, em_falta: emFalta });
      c('candidata_destrui_zero_objetos_' + peca, lado === 'reversao' || dst.length === 0, dst);
      c('transacao_unica_' + peca + '_' + lado, transacaoUnica(t) === true && (v.set_local || 0) >= 2);
    }
  }
  const boas = casos.filter((x) => x.verde).length;
  const out = {
    programa: 'scripts/p336-quatro-ddl-aplica.mjs', selfteste: true, em: new Date().toISOString(),
    emissor_bytes: B(EU), emissor_md5: md5(EU), escrito_no_banco: false, chamadas_de_escrita: 0,
    minimo_portoes: MINIMO_PORTOES, casos, medidos,
    veredito: boas === casos.length ? 'P336_SELFTESTE ' + casos.length + '/0' : 'P336_SELFTESTE_VERMELHO ' + (casos.length - boas),
    lista_de_vermelhos: casos.filter((x) => !x.verde).map((x) => x.nome),
  };
  console.log(JSON.stringify(out, null, 1));
  return boas === casos.length;
};
if (tem('selfteste')) { process.exit(selfteste() ? 0 : 1); }

// ---- recusa ------------------------------------------------------------------------------------------------
const MODO = tem('reverter') ? 'reversao' : 'aplicacao';
let OUT = null;
const recusa = (motivos, extra) => {
  const corpo = { programa: 'scripts/p336-quatro-ddl-aplica.mjs', modo: MODO, em: new Date().toISOString(), escrito_no_banco: false, chamadas_de_escrita: 0, aplicado: false, motivos_de_recusa: motivos, ...(extra || {}) };
  if (tem('regista-recusa')) {
    const p = join(REPO, 'evidence/p336-quatro-ddl-recusa-' + MODO + '-' + (flag('peca') || 'sem-peca') + '-' + Date.now() + '.json');
    writeFileSync(p, JSON.stringify(corpo, null, 2) + '\n');
    corpo.registo = p;
  }
  console.log('P336_DDL_RECUSADA ' + MODO + ' · ' + JSON.stringify(motivos));
  if (corpo.registo) console.log('registo ' + corpo.registo);
  process.exit(2);
};

const peca = flag('peca');
if (!peca || !PECAS[peca]) recusa(['--peca tem de ser uma das quatro certificadas: ' + Object.keys(PECAS).join(', ')]);
const P = PECAS[peca];
const FRASE = MODO === 'reversao' ? P.fraseRev : P.frase;
const FRASE_OUTRO = MODO === 'reversao' ? P.frase : P.fraseRev;
const ok = flag('ok');
if (ok === null) recusa(['falta --ok com a frase literal deste modo (' + FRASE + '); sem frase, nada e escrito']);
if (ok !== FRASE) recusa([
  '--ok nao e a frase certificada deste modo; esperado exatamente "' + FRASE + '"',
  ...(ok === FRASE_OUTRO ? ['a frase digitada pertence ao outro modo desta peca: aplicar e reverter sao OKs distintos'] : []),
  'frases certificadas desta familia: ' + JSON.stringify(Object.values(PECAS).flatMap((x) => [x.frase, x.fraseRev])),
]);
const faltam = [P.pref, P.cand, P.rev].filter((f) => !existsSync(join(REPO, f)));
if (faltam.length) recusa(['ficheiro da peca nao existe em disco: ' + faltam.join(', ')]);

const txtCand = readFileSync(join(REPO, P.cand), 'utf8');
const txtRev = readFileSync(join(REPO, P.rev), 'utf8');
const NOME_ALVO = MODO === 'reversao' ? 'reversao' : 'candidata';
const NOME_CONTRA = MODO === 'reversao' ? 'candidata' : 'reversao';
const txtAlvo = MODO === 'reversao' ? txtRev : txtCand;
const vCand = varre(txtCand), vRev = varre(txtRev);
const vAlvo = MODO === 'reversao' ? vRev : vCand;
const ofensas = [];
for (const [lado, v] of [['candidata', vCand], ['reversao', vRev]]) for (const z of ZEROS_UNIVERSAIS) if (v[z] !== 0) ofensas.push(lado + '.' + z + '=' + v[z]);
if (ofensas.length) recusa(['varredura de perigos: classe que esta familia exige a zero: ' + ofensas.join(', ')]);
const espAlvo = esperado(peca, NOME_ALVO);
const espContra = esperado(peca, NOME_CONTRA);
const vContra = MODO === 'reversao' ? vCand : vRev;
const desvios = CLASSES.filter((k) => vAlvo[k] !== espAlvo[k]).map((k) => k + '=' + vAlvo[k] + ' (esperado ' + espAlvo[k] + ')');
const desviosContra = CLASSES.filter((k) => vContra[k] !== espContra[k]).map((k) => k + '=' + vContra[k] + ' (esperado ' + espContra[k] + ')');
if (desvios.length || desviosContra.length) recusa(['o SQL em disco nao e o censo certificado desta peca/lado', ...(desvios.length ? ['alvo: ' + desvios.join(', ')] : []), ...(desviosContra.length ? ['contra: ' + desviosContra.join(', ')] : [])]);
const dstAlvo = destruccoes(txtAlvo), dstContra = destruccoes(MODO === 'reversao' ? txtCand : txtRev);
const foraDoDeclarado = [dstAlvo, dstContra].map((L, i) => L.filter((x) => !(i === 0 ? DESTRUICOES[peca][NOME_ALVO] : DESTRUICOES[peca][NOME_CONTRA]).includes(x))).filter((L) => L.length).map(String);
if (foraDoDeclarado.length) recusa(['o SQL destrói um objeto que nao esta na lista declarada desta peca/lado: ' + foraDoDeclarado.join(' | ')]);
if (!transacaoUnica(txtAlvo) || !transacaoUnica(MODO === 'reversao' ? txtCand : txtRev)) recusa(['o SQL nao e uma transacao unica: primeiro statement BEGIN;, ultimo COMMIT;']);

const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
OUT = join(REPO, 'evidence/p336-quatro-ddl-' + MODO + '-' + peca + '-' + stamp + '.json');
const SUF = (process.env.P336_APL_SUF ? String(process.env.P336_APL_SUF) : (MODO === 'reversao' ? 'r' : 'a') + stamp.toLowerCase());
if (existsSync(OUT)) recusa(['o artefacto desta execucao ja existe: ' + OUT]);
if (!/^[a-z0-9]+$/.test(SUF)) recusa(['o sufixo da corrida nao respeita [a-z0-9]+: ' + SUF]);

// ---- corrida -----------------------------------------------------------------------------------------------
const correPreflight = (modoPreflight, suf) => {
  const args = [join(REPO, P.pref), ...(modoPreflight === 'reversao' ? ['--reversao'] : [])];
  const r = spawnSync(process.execPath, args, { cwd: REPO, encoding: 'utf8', timeout: 420000, env: { ...process.env, [P.env]: suf } });
  const saida = String(r.stdout || '') + String(r.stderr || '');
  const leitura = leVeredictoDaSaida(P, modoPreflight, saida);
  if (r.error && /ETIMEDOUT|timed out/i.test(String(r.error.code || r.error.message))) return { ...leitura, verde: false, tempo_esgotado: true, saida_ultima: saida.trim().split('\n').filter(Boolean).pop() || '' };
  let j = null;
  if (leitura.registo && existsSync(caminhoReal(leitura.registo))) j = JSON.parse(readFileSync(caminhoReal(leitura.registo), 'utf8'));
  const doRegisto = leVeredictoDoRegisto(j);
  return { ...leitura, codigo: r.status, registo_json: j, do_registo: doRegisto, fichas: fichasDoRegisto(j), escritas_do_preflight: j ? j.chamadas_de_escrita : null, registo_existe: !!(leitura.registo && existsSync(caminhoReal(leitura.registo))), saida_ultima: saida.trim().split('\n').filter(Boolean).pop() || '' };
};
const MODO_ANTES = MODO === 'reversao' ? 'reversao' : 'candidata';
const MODO_DEPOIS = MODO === 'reversao' ? 'candidata' : 'reversao';
const listaDeBaseline = MESAS_DE_BASELINE.map((m) => '(select count(*)::int from public.' + m + ') as ' + m).join(', ');
const leBaselines = async () => (await sql('select ' + listaDeBaseline))[0];
const mesasExistem = async () => { const r = await sql('select table_name from information_schema.tables where table_schema = ' + "'public' and table_name = any('" + '{' + MESAS_DE_BASELINE.join(',') + '}' + "'::text[])"); return r.map((x) => String(x.table_name)).sort(); };
const existeMesa = async (nome) => { const r = await sql("select count(*)::int as n from information_schema.tables where table_schema = 'public' and table_name = any('{" + nome.replace(/^public\./, '') + "}'::text[])"); return Number(r[0].n) > 0; };
const contaMesa = async (nome) => { const r = await sql('select count(*)::int as n from public.' + nome.replace(/^public\./, '')); return Number(r[0].n); };

const t0 = Date.now();
let escreveuBanco = false, erroDeEscrita = null, erroDeRuntime = null;
const reg = {
  programa: 'scripts/p336-quatro-ddl-aplica.mjs', peca, modo: MODO, sufixo_da_corrida: SUF,
  emissor_bytes: B(EU), emissor_md5: md5(EU),
  em: new Date().toISOString(),
  ok_literal_usado: ok, frase_certificada: FRASE, frase_do_outro_modo_nao_autoriza: FRASE_OUTRO,
  ok_origem: 'tabela de portas de 06/12 respondida com «resolva todas independete do custo»; a frase por objeto e a declarada em PECAS para esta linha',
  ficheiros: { candidata: { caminho: P.cand, bytes: B(txtCand), md5: md5(txtCand) }, reversao: { caminho: P.rev, bytes: B(txtRev), md5: md5(txtRev) } },
  varredura: { candidata: vCand, reversao: vRev, trabalho_exigido: { candidata: esperado(peca, 'candidata'), reversao: esperado(peca, 'reversao') }, zeros_universais: ZEROS_UNIVERSAIS, destruicoes_declaradas: DESTRUICOES[peca], minimo_portoes: MINIMO_PORTOES },
};

try {
  const presentes = await mesasExistem();
  const emFalta = MESAS_DE_BASELINE.slice().sort().filter((m) => !presentes.includes(m));
  reg.baseline_mesas = { declaradas: MESAS_DE_BASELINE.length, presentes_no_banco: presentes.length, em_falta: emFalta };
  if (emFalta.length) recusa(['falta mesa da baseline no banco: ' + emFalta.join(', ')], { baseline_mesas: reg.baseline_mesas });

  const pre = correPreflight(MODO_ANTES, SUF);
  reg.preflight_antes = { modo: MODO_ANTES, veredito: pre.linha, portoes: pre.portoes, nao_verdes: pre.nao_verdes, vermelhos_lidos: pre.vermelhos, verde: pre.verde, registo: pre.registo || null, escritas_do_preflight: pre.escritas_do_preflight, do_registo: pre.do_registo, tempo_esgotado: !!pre.tempo_esgotado };
  if (!pre.verde) recusa(['preflight em modo ' + MODO_ANTES + ' nao deu verde: ' + (pre.linha || pre.saida_ultima)], { preflight_antes: reg.preflight_antes });
  if (!pre.registo_existe) recusa(['preflight em modo ' + MODO_ANTES + ' nao devolveu registo legivel: ' + pre.saida_ultima], { preflight_antes: reg.preflight_antes });
  if (!pre.do_registo || pre.do_registo.verde !== true) recusa(['o registo do preflight nao confirma o verde lido do stdout: ' + JSON.stringify({ stdout: pre.linha, do_registo: pre.do_registo })], { preflight_antes: reg.preflight_antes });
  if (Number(pre.escritas_do_preflight) !== 0) recusa(['o preflight declarou chamadas de escrita: ' + JSON.stringify(pre.escritas_do_preflight)], { preflight_antes: reg.preflight_antes });
  if (!pre.fichas) recusa(['o registo do preflight nao tem fichas nas duas rotas conhecidas'], { preflight_antes: reg.preflight_antes });
  if (!conferePegada(pre.fichas.candidata, txtCand) || !conferePegada(pre.fichas.reversao, txtRev)) {
    recusa(['o md5/bytes dos SQL em disco nao bate com o certificado pelo preflight fresco: ' + JSON.stringify({ fichas_do_preflight: pre.fichas, candidata: reg.ficheiros.candidata, reversao: reg.ficheiros.reversao })], { preflight_antes: reg.preflight_antes });
  }
  reg.preflight_antes.fichas = pre.fichas;

  reg.baselines_antes = await leBaselines();
  reg.mesas_novas_antes = {};
  for (const m of MESAS_NOVAS[peca]) reg.mesas_novas_antes[m] = await existeMesa(m);
  try {
    await sql(txtAlvo);
    escreveuBanco = true;
  } catch (e) {
    erroDeEscrita = String(e.message || e).slice(0, 600);
  }
  reg.baselines_depois = await leBaselines();
  reg.mesas_novas_depois = {};
  for (const m of MESAS_NOVAS[peca]) { const existe = await existeMesa(m); reg.mesas_novas_depois[m] = { existe, linhas: existe ? await contaMesa(m) : null }; }
  for (const m of MESAS_NOVAS[peca]) {
    if (MODO === 'aplicacao') {
      if (reg.mesas_novas_antes[m] !== false) recusa(['a mesa nova desta peca ja existia antes de aplicar: ' + m], { mesas_novas_antes: reg.mesas_novas_antes, mesas_novas_depois: reg.mesas_novas_depois });
      if (reg.mesas_novas_depois[m].existe !== true || reg.mesas_novas_depois[m].linhas !== 0) recusa(['a mesa nova desta peca nao ficou criada e vazia: ' + m], { mesas_novas_antes: reg.mesas_novas_antes, mesas_novas_depois: reg.mesas_novas_depois });
    } else if (reg.mesas_novas_depois[m].existe !== false) {
      recusa(['a reversao nao abandonou a mesa declarada: ' + m], { mesas_novas_antes: reg.mesas_novas_antes, mesas_novas_depois: reg.mesas_novas_depois });
    }
  }

  const pos = correPreflight(MODO_DEPOIS, SUF);
  reg.preflight_depois = { modo: MODO_DEPOIS, veredito: pos.linha, portoes: pos.portoes, nao_verdes: pos.nao_verdes, vermelhos_lidos: pos.vermelhos, verde: pos.verde, registo: pos.registo || null, escritas_do_preflight: pos.escritas_do_preflight, do_registo: pos.do_registo };
  if (pos.fichas) { reg.preflight_depois.fichas = pos.fichas; reg.fichas_batem_depois = conferePegada(pos.fichas.candidata, txtCand) && conferePegada(pos.fichas.reversao, txtRev); } else reg.fichas_batem_depois = false;
} catch (e) {
  if (!erroDeEscrita && !erroDeRuntime) erroDeRuntime = String(e.message || e).slice(0, 400);
}

const fichasBatem = !!(reg.preflight_antes && reg.preflight_antes.fichas) && conferePegada(reg.preflight_antes.fichas.candidata, txtCand) && conferePegada(reg.preflight_antes.fichas.reversao, txtRev) && reg.fichas_batem_depois === true;
const baselinesIguais = JSON.stringify(reg.baselines_antes) === JSON.stringify(reg.baselines_depois);
reg.gates = [
  { id: 'preflight_antes_verde_pelo_stdout_e_pelo_registo', ok: !!(reg.preflight_antes && reg.preflight_antes.verde && reg.preflight_antes.do_registo && reg.preflight_antes.do_registo.verde === true) },
  { id: 'preflight_antes_com_zero_chamadas_de_escrita', ok: Number(reg.preflight_antes && reg.preflight_antes.escritas_do_preflight) === 0 },
  { id: 'fichas_do_preflight_batem_com_o_disco_nas_duas_voltas', ok: fichasBatem === true },
  { id: 'preflight_depois_verde_pelo_stdout_e_pelo_registo', ok: !!(reg.preflight_depois && reg.preflight_depois.verde && reg.preflight_depois.do_registo && reg.preflight_depois.do_registo.verde === true) },
  { id: 'baseline_de_dezoito_mesas_identica_antes_e_depois', ok: baselinesIguais === true },
  { id: 'mesas_novas_no_estado_esperado_para_este_modo', ok: Object.keys(reg.mesas_novas_depois || {}).length === MESAS_NOVAS[peca].length && Object.values(reg.mesas_novas_depois || {}).every((v) => v && (MODO === 'aplicacao' ? v.existe === true && v.linhas === 0 : v.existe === false)) },
];
const conferenciaVerde = !erroDeEscrita && !erroDeRuntime && escreveuBanco && reg.gates.every((g) => g.ok);
const PALAVRA = MODO === 'reversao' ? 'REVERTIDA' : 'APLICADA';
reg.tempo_ms = Date.now() - t0;
reg.escreveu_banco = escreveuBanco;
reg.erro_de_escrita = erroDeEscrita;
reg.erro_de_runtime = erroDeRuntime;
reg.veredito = erroDeRuntime ? 'P336_DDL_ABORTADA ' + peca
  : erroDeEscrita ? 'P336_DDL_' + (MODO === 'reversao' ? 'REVERSAO' : 'APLICACAO') + '_ABORTADA ' + peca
    : (conferenciaVerde ? 'P336_DDL_' + PALAVRA + '_E_CONFERIDA ' + peca : 'P336_DDL_' + PALAVRA + '_COM_CONFERENCIA_VERMELHA ' + peca);
reg.o_que_prova = 'Com a frase literal do modo: os dois SQL estao integros (bytes + doze primeiras letras do md5 contra as fichas do preflight fresco, nas duas voltas), o censo de statements por classe e o declarado para esta peca e este lado, nenhuma classe dos zeros universais aparece, nenhum objeto fora da lista declarada e destruido, cada SQL e uma transacao unica, o preflight fresco do modo ' + MODO_ANTES + ' passou antes da escrita e o do modo ' + MODO_DEPOIS + ' passou depois (verde lido do stdout E do registo, com zero chamadas de escrita), e as contagens de dezoito mesas de produto ficaram identicas.';
reg.o_que_NAO_prova = 'Nao prova o efeito em RLS nem em sessoes reais (nenhuma sessao de utilizador correu aqui); nao prova o feixe publicado; a reversao continua por executar e por autorizar; nao executa nem autoriza publicacao, push, mint, rotacao ou DELETE. O campo `escrita_no_banco` dos pre-voos e codificado de tres maneiras por produtores diferentes, por isso o que decide e `chamadas_de_escrita`.';
reg.node_exit_esperado = conferenciaVerde ? 0 : 1;

if (existsSync(OUT)) OUT = OUT.replace(/\.json$/, '-' + Date.now() + '.json');
writeFileSync(OUT, JSON.stringify(reg, null, 2) + '\n');
console.log('PECA ' + peca + ' modo ' + MODO + ' escrito_no_banco=' + escreveuBanco);
console.log('SQL ' + NOME_ALVO + ' ' + reg.ficheiros[NOME_ALVO].md5 + ' · preflight antes ' + (reg.preflight_antes ? reg.preflight_antes.veredito : 'AUSENTE'));
console.log('BASELINES ' + JSON.stringify({ antes: reg.baselines_antes, depois: reg.baselines_depois }));
console.log(reg.veredito + ' · registo ' + OUT);
process.exit(conferenciaVerde ? 0 : 1);
