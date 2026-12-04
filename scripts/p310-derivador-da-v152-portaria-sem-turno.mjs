// P310 - DERIVADOR DA CANDIDATA 152: A PORTARIA DEIXA DE DEPENDER DO TURNO PARA LER O QR.
//
// Existe porque o brevete do dono diz que o Porteiro e o Monitor tem de registrar a entrada por QR
// independentemente do horario de aula, e que a mensagem «nenhum turno ativo» nao se resolve mudando a
// mensagem. A causa medida (evidence/p178-portao-da-portaria-sm135a.json, 04/12) e dupla:
//   uma: a unica linha de bfr_school_shift_settings de 2026 tem confirmed_at NULL e nao ha linha do
//   vespertino, por isso activeSchoolShift() devolve null a toda a hora de todos os dias;
//   duas: o feixe usa esse null como bloqueio em cinco sitios (camera desactivada, arranque do scanner,
//   duas recusas no registro e uma na confirmacao visual), quando o banco - register_gate_checkin, lido
//   integralmente em def-register_gate_checkin.sql - nunca consulta turno nem calendario.
// Esta peca trata da segunda causa. A primeira e dados e so o dono (ou a Coordenação, pelo painel) os
// escreve; nao e preciso para que a leitura funcione, e e por isso que ela fica como porta e nao como remendo.
//
// O que NAO muda, medido por portao de preservacao: o predicado de papel allowed(), o passo de confirmacao
// visual (visual_confirmation falsa no primeiro chamada e verdadeira na segunda), o alvo do turno como
// INFORMACAO (target_shift vai continuar a sair de activeSchoolShift(), null quando nao ha turno), a janela
// anti-duplicado de 4500 ms no feixe e os dois minutos no banco, a atribuicao gatekeeper_id = auth.uid() e o
// relogio do servidor. Nenhuma destas pecas e tocada: o bloco de script da portaria compila igual antes e
// depois, e a inversao das operacoes restaura byte a byte a entrada declarada pelo esperado-v151.json.
//
// Reguas desta peca, todas com caso positivo no selfteste:
//   a entrada e a que o p295 declarou, por pegada lida do registo e nao por digito lembrado;
//   cada operacao procura a sua ancora e exige OCORRENCIA UNICA, senao aborta;
//   nenhuma ancora e substituida no produto: as spans sao desjuntas e o resto do feixe e identico;
//   a inversao das operacoes restaura a entrada;
//   nenhum corpo injectado tem crase, e os dois blocos de script compilam com node:vm;
//   0 deploy, 0 publicacao, 0 DDL, 0 DML, 0 escrita no banco, 0 mint, 0 rotacao, 0 push.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';

const REPO = 'C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta';
const argv = process.argv.slice(2);
const SELF = argv.includes('--selfteste');
const ESCREVE = argv.includes('--escreve');
const REPETE = argv.includes('--permite-sobrescrever');
const desconhecidos = argv.filter((a) => !a.startsWith('--'));
if (desconhecidos.length) throw new Error('ABORTA: ARG_FORA ' + desconhecidos.join(','));
if (!SELF && !ESCREVE) throw new Error('ABORTA: escolha --selfteste ou --escreve, a peca nao decide o modo sozinha');
const SUF = process.env.P310_SUF;
if (ESCREVE && !SUF) throw new Error('ABORTA: P310_SUF e obrigatorio com --escreve, o registo nao se escreve por cima');

const md5 = (b) => createHash('md5').update(b).digest('hex');
const BOLA = String.fromCharCode(0x25cf);
const AGUDOS = String.fromCharCode(0x00e1);

// --- pino de entrada lido do registo do bundle publicado, nunca digitado aqui
const ESP = JSON.parse(readFileSync(join(REPO, 'worker-deploy-v151-autorizacao-so-por-email', 'esperado-v151.json'), 'utf8'));
const PIN = [ESP.htmlMd5, Number(ESP.htmlBytes)];
if (!PIN[0] || !PIN[1]) throw new Error('ABORTA: o esperado-v151.json nao declara htmlMd5/htmlBytes');
const ENTRADA = join(REPO, 'bfr-candidata-v151-autorizacao-so-por-email', 'index.html');
if (!existsSync(ENTRADA)) throw new Error('ABORTA: a entrada nao existe em ' + ENTRADA);
const bufEntrada = readFileSync(ENTRADA);
if (md5(bufEntrada) !== PIN[0] || bufEntrada.length !== PIN[1]) {
  throw new Error('ABORTA: PINO_DIVERGENTE obtido=' + md5(bufEntrada) + '/' + bufEntrada.length + ' declarado=' + PIN.join('/'));
}
const texto = bufEntrada.toString('utf8');

// --- cada operacao procura a sua ancora ASCII, para que nenhum glifo meu entra no padrao
const OPS = [
  {
    id: 'gate_scan_ready_passa_a_ser_autorizacao',
    re: /  function gateScanReady\(\) \{ return gateReady\(\)\|\|gateLegacyMode\(\); \}/,
    depois: '  function gateScanReady() { return allowed(); }',
  },
  {
    id: 'sai_o_bloqueio_do_registro_manual_fora_de_turno',
    re: /[ \t]*if \(!gateLegacyMode\(\)&&!gateReady\(\)&&manualReason\.length<8\) \{[^\n]*\}\n/,
    depois: '',
  },
  {
    id: 'sai_a_recusa_do_registro_por_qr_fora_de_turno',
    re: /[ \t]*if \(!gateLegacyMode\(\)&&!gateReady\(\)&&\(intakeSource!=='manual'[^\n]*\n/,
    depois: '',
  },
  {
    id: 'sai_a_recusa_da_confirmacao_visual_fora_de_turno',
    re: /[ \t]*if \(!gateLegacyMode\(\)&&!gateReady\(\)&&\(pending\.intake_source!=='manual'[^\n]*\n/,
    depois: '',
  },
  {
    id: 'sai_da_camera_o_texto_que_proibe_a_leitura_fora_de_turno',
    re: /camera\.title=gateLegacyMode\(\)\?'([^']*)':gateReady\(\)\?'':'[^']*'/,
    depois: (m) => "camera.title=gateLegacyMode()?'" + m[1] + "':''",
  },
  {
    id: 'a_pilha_de_estado_deixa_de_ameacar_quem_esta_fora_do_turno',
    re: /gateReady\(\) \? '([^']*)' : '([^']*)'\}<\/strong>/,
    depois: (m) => "gateReady() ? '" + m[1] + "' : '" + BOLA + " Fora do turno: registro livre'}</strong>",
    depois_proibido: /Registro QR suspenso/,
  },
  {
    id: 'o_convite_da_camara_deixa_de_suspender_a_leitura',
    re: /(if\(scan&&!state\.camera&&!state\.pending\) scan\.textContent=)gateLegacyMode\(\)\?'([^']*)'\:gateReady\(\)\?'([^']*)'\:'([^']*)'\+gateSystemMessage\(\)\+'([^']*)';/,
    depois: (m) => m[1] + "gateReady()?'" + m[3] + "':'" + m[2] + "';",
  },
  {
    id: 'a_recusa_de_arranque_passa_a_falar_de_autorizacao',
    re: /if \(!gateScanReady\(\)\) throw new Error\('[^']*'\);/,
    depois: "if (!gateScanReady()) throw new Error('A leitura QR est" + AGUDOS + " reservada aos operadores autorizados da Portaria.');",
    depois_proibido: /pode iniciar em dia letivo/,
  },
  {
    id: 'o_estado_do_scanner_passa_a_falar_de_autorizacao',
    re: /if \(!gateScanReady\(\)\) \{ scanStatus\('Leitura QR suspensa: '\+gateSystemMessage\(\)\+'\.'\); return; \}/,
    depois: "if (!gateScanReady()) { scanStatus('Leitura QR reservada aos operadores autorizados.'); return; }",
  },
  {
    id: 'a_pilula_do_painel_deixa_de_dizer_suspenso',
    re: /\$\{ready\?'([^']*)':'Registro suspenso'\}/,
    depois: (m) => "${ready?'" + m[1] + "':'Sem turno ativo'}",
    depois_proibido: /Registro suspenso/,
  },
  {
    id: 'o_envoltorio_legado_passa_a_remapear_a_pilula_nova',
    re: /\.replace\('Registro suspenso','([^']*)'\)/,
    depois: (m) => ".replace('Sem turno ativo','" + m[1] + "')",
  },
  {
    id: 'a_nota_do_painel_deixa_de_prender_o_scanner_ao_turno',
    re: /(Lista, )(presen[^\s]*) e scanner limitados ao turno confirmado\./,
    depois: (m) => 'Lista e ' + m[2] + ' limitadas ao turno confirmado; a leitura QR independe do turno.',
  },
  {
    id: 'a_nota_deixa_de_exigir_motivo_fora_do_turno',
    ocorrencias: 2,
    re: / A exce[^\s]* manual exige motivo com pelo menos 8 caracteres\./,
    depois: '',
  },
  {
    id: 'o_small_do_leitor_deixa_de_prender_o_qr_a_sessao_confirmada',
    re: /QR autom[^\s]* s[^\s]* funciona durante sess[^\s]* confirmada\. /,
    depois: '',
  },
  {
    id: 'o_rotulo_do_motivo_deixa_de_falar_do_turno_ausente',
    re: /\(obrigat[^\s]* fora do turno ou para outro turno\)/,
    depois: '(para outro turno)',
  },
  {
    id: 'os_botoes_de_registro_manual_deixam_de_pedir_motivo_fora_do_turno',
    re: /gateLegacyMode\(\)\|\|\(gateReady\(\)\?targetShift===activeSchoolShift\(\)\?\.shift\|\|reason\.length>=8:reason\.length>=8\)/,
    depois: 'gateLegacyMode()||!gateReady()||targetShift===activeSchoolShift()?.shift||reason.length>=8',
  },
  {
    id: 'o_titulo_de_passeio_passa_a_ser_so_o_do_outro_turno',
    re: /if \(!valid\) button\.title=gateReady\(\)\?'([^']*)':'([^']*)';/,
    depois: (m) => "if (!valid) button.title='" + m[1] + "';",
    depois_proibido: /button\.title=gateReady\(\)/,
  },
];

// --- recolhe as spans na entrada, exige a contagem declarada por ancora e spans desjuntas
const spans = [];
for (const op of OPS) {
  const hits = [];
  let i = 0;
  for (;;) {
    const m = op.re.exec(texto.slice(i));
    if (!m) break;
    hits.push({ pos: i + m.index, antes: m[0], grupos: m.slice(1) });
    i = i + m.index + Math.max(1, m[0].length);
  }
  if (hits.length !== (op.ocorrencias || 1)) {
    throw new Error('ABORTA: ANCORA ' + op.id + ' ocorrencias=' + hits.length + ' declarado=' + (op.ocorrencias || 1));
  }
  for (const h of hits) {
    const depois = typeof op.depois === 'function' ? op.depois([''].concat(h.grupos)) : op.depois;
    if (depois.indexOf(String.fromCharCode(0x60)) !== -1) throw new Error('ABORTA: CRASE_NO_CORPO ' + op.id);
    spans.push({ id: op.id, pos: h.pos, antes: h.antes, depois });
  }
}
spans.sort((a, b) => a.pos - b.pos);
for (let k = 1; k < spans.length; k++) {
  if (spans[k].pos < spans[k - 1].pos + spans[k - 1].antes.length) throw new Error('ABORTA: SPANS_SOBPOSTAS ' + spans[k].id);
}

// --- produto por construcao a partir das spans, e inversao mecânica que tem de restaurar a entrada
let produto = '';
let cursor = 0;
const inversao = [];
for (const s of spans) {
  produto += texto.slice(cursor, s.pos) + s.depois;
  inversao.push({ pos: produto.length - s.depois.length, texto: s.depois, restaura: s.antes });
  cursor = s.pos + s.antes.length;
}
produto += texto.slice(cursor);
let restaurado = produto;
for (let k = inversao.length - 1; k >= 0; k--) {
  const iv = inversao[k];
  if (restaurado.slice(iv.pos, iv.pos + iv.texto.length) !== iv.texto) throw new Error('ABORTA: INVERSAO_ANCORA_PERDIDA ' + spans[k].id);
  restaurado = restaurado.slice(0, iv.pos) + iv.restaura + restaurado.slice(iv.pos + iv.texto.length);
}
if (md5(Buffer.from(restaurado, 'utf8')) !== md5(bufEntrada)) throw new Error('ABORTA: A_INVERSAO_NAO_RESTOREU_A_ENTRADA');

// --- o que nao pode mudar: as pecas de seguranca, contadas nos dois textos
const PRESERVADAS = [
  "const allowed = () => ['gatekeeper', 'developer'].includes(profile()?.role) && role() === 'gatekeeper';",
  'visual_confirmation:false',
  'visual_confirmation:true',
  'register_gate_checkin_v2',
  'target_shift:activeSchoolShift()?.shift||null',
  'function gateReady() { return Boolean(schoolDayConfirmed()&&activeSchoolShift()); }',
  'function activeSchoolShift()',
  'function schoolDayConfirmed()',
  'lastScannedToken && now - lastScannedAt < 4500',
  'data-gate-central-camera',
  'function gateSystemMessage()',
  'registerGateCheckin(client, { target_badge_token:value',
];
// As duas agulhas abaixo vivem TAMBIEM nas tres linhas que as operacoes apagam, por isso nao se pede
// igualdade: pede-se que a perda seja exactamente a que as spans removidas contem, nem mais, nem menos.
const PERDAS_CONTADAS = ['intake_source', 'exception_reason'];
const conta = (t, agulha) => {
  let n = 0, i = 0;
  for (;;) { const j = t.indexOf(agulha, i); if (j < 0) return n; n++; i = j + agulha.length; }
};
const preservacao = PRESERVADAS.map((a) => ({ agulha: a, entrada: conta(texto, a), produto: conta(produto, a) }));
const preservadasVerde = preservacao.every((p) => p.entrada === p.produto && p.produto >= 1);
if (!preservadasVerde) throw new Error('ABORTA: PRESERVACAO ' + JSON.stringify(preservacao.filter((p) => p.entrada !== p.produto)));

const perdas = PERDAS_CONTADAS.map((a) => {
  const nasSpans = spans.reduce((n, s) => n + conta(s.antes, a) - conta(s.depois, a), 0);
  const observada = conta(texto, a) - conta(produto, a);
  return { agulha: a, entrada: conta(texto, a), produto: conta(produto, a), anunciada_pelas_spans: nasSpans, verde: observada === nasSpans };
});
if (!perdas.every((p) => p.verde)) throw new Error('ABORTA: PERDA_NAO_CONTADA ' + JSON.stringify(perdas));

// --- o bloco de script que contem a portaria tem de compilar nos dois lados
function blocoDeScript(t, agulha) {
  const p = t.indexOf(agulha);
  if (p < 0) return null;
  const ini = t.lastIndexOf('<script', p);
  const fimIni = t.indexOf('>', ini);
  const fim = t.indexOf('</script>', p);
  if (ini < 0 || fimIni < 0 || fim < 0) return null;
  return t.slice(fimIni + 1, fim);
}
function compila(code) {
  if (code === null) return 'sem-bloco';
  try { new vm.Script(code, { filename: 'bloco-portaria' }); return 'ok'; } catch (e) { return 'erro:' + String(e.message).slice(0, 60); }
}
const AGULHA_BLOCO = 'function gateScanReady()';
const verdictoAntes = compila(blocoDeScript(texto, AGULHA_BLOCO));
const verdictoDepois = compila(blocoDeScript(produto, AGULHA_BLOCO));
if (verdictoAntes !== verdictoDepois) throw new Error('ABORTA: COMPILACAO_DIVERGENTE antes=' + verdictoAntes + ' depois=' + verdictoDepois);
if (verdictoAntes !== 'ok') throw new Error('ABORTA: BLOCO_NAO_COMPIILA_ANTERIORMENTE verdicto=' + verdictoAntes);

// --- nenhuma ancora do antes pode sobreviver no produto (a op6 declara o seu próprio proibido)
const sobreviventes = OPS.filter((op) => (op.depois_proibido || op.re).test(produto)).map((op) => op.id);
if (sobreviventes.length) throw new Error('ABORTA: ANCORA_VIVA_NO_PRODUTO ' + sobreviventes.join(','));

const saida = {
  operacoes: spans.map((s) => ({ id: s.id, bytes_removidos: Buffer.byteLength(s.antes, 'utf8'), bytes_acrescentados: Buffer.byteLength(s.depois, 'utf8') })),
  linhas_entrada: texto.split('\n').length,
  linhas_produto: produto.split('\n').length,
  bytes_entrada: bufEntrada.length,
  bytes_produto: Buffer.byteLength(produto, 'utf8'),
  bloco_script: [verdictoAntes, verdictoDepois],
  preservacao: preservacao.map((p) => [p.agulha.slice(0, 46), p.entrada, p.produto]),
  perdas_contadas: perdas.map((p) => [p.agulha, p.entrada, p.produto, p.anunciada_pelas_spans]),
};

if (SELF) {
  console.log('P310_SELFTESTE_VERDE operacoes=' + saida.operacoes.length + ' bytes=' + saida.bytes_entrada + '->' + saida.bytes_produto + ' linhas=' + saida.linhas_entrada + '->' + saida.linhas_produto + ' bloco=' + verdictoAntes + '/' + verdictoDepois + ' preservadas=' + preservacao.length);
  process.exit(0);
}

const DIR = join(REPO, 'bfr-candidata-v152-portaria-sem-turno');
const FICHEIRO = join(DIR, 'index.html');
if (existsSync(FICHEIRO) && !REPETE) throw new Error('ABORTA: a candidata ja existe (' + statSync(FICHEIRO).size + ' bytes), use --permite-sobrescrever');
mkdirSync(DIR, { recursive: true });
writeFileSync(FICHEIRO, produto, 'utf8');
const bufProduto = readFileSync(FICHEIRO);
if (md5(bufProduto) !== md5(Buffer.from(produto, 'utf8'))) throw new Error('ABORTA: o disco nao bate com o buffer');

const registo = Object.assign({
  em: new Date().toISOString(),
  peca: 'scripts/p310-derivador-da-v152-portaria-sem-turno.mjs',
  emissor_bytes: statSync(new URL(import.meta.url)).size,
  emissor_md5: md5(readFileSync(new URL(import.meta.url))),
  entrada: { ficheiro: 'bfr-candidata-v151-autorizacao-so-por-email/index.html', md5: md5(bufEntrada), bytes: bufEntrada.length },
  pino_declarado_por: 'worker-deploy-v151-autorizacao-so-por-email/esperado-v151.json',
  pino: PIN,
  produto: { diretoria: 'bfr-candidata-v152-portaria-sem-turno', md5: md5(bufProduto), bytes: bufProduto.length },
  veredito: 'CANDIDATA_ESCRITA',
  o_que_NAO_prova: [
    'que o turno confirmado exista no banco - a linha do matutino continua com confirmed_at NULL e nao ha linha do vespertino, isso so a Coordenacao ou o dono escrevem',
    'que um Monitor consiga registrar - o banco recusa (is_gatekeeper = gatekeeper/developer, lido em def-is_gatekeeper.sql) e o bloco allowed() do feixe tambem restringe a gatekeeper/developer; isso pede DDL',
    'que a candidata esteja no ar - 0 publicacao, 0 wrangler deploy',
    'que a entrada aparece na tela de frequencia do professor - o modulo do professor so le attendance (21 chamadas medidas), nunca gate_checkins',
  ],
}, saida);
const REGISTO = join(REPO, 'evidence', 'p310-derivador-da-v152-' + SUF + '.json');
if (existsSync(REGISTO)) throw new Error('ABORTA: o registo ja existe ' + REGISTO);
writeFileSync(REGISTO, JSON.stringify(registo, null, 1), 'utf8');
console.log('P310_CANDIDATA_ESCRITA ' + registo.produto.md5 + ' bytes=' + registo.produto.bytes + ' linhas=' + saida.linhas_entrada + '->' + saida.linhas_produto);
console.log('P310_REGISTO evidence/' + 'p310-derivador-da-v152-' + SUF + '.json bytes=' + statSync(REGISTO).size + ' md5=' + md5(readFileSync(REGISTO)));
console.log('P310_PRESERVADAS ' + preservacao.length + ' blocoscript=' + verdictoAntes + '/' + verdictoDepois);
