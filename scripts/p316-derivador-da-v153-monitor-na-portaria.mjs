// §SM.136 T5 — derivador mecânico da candidata v153 sobre os bytes da v152.
// A v152 tira o turno da autorização do Porteiro; falta o Monitor, e o módulo de QR do próprio Monitor
// (linhas 25436-25473 da v152) nunca escreve: é «somente consulta» e resolve o crachá por REST, que a RLS
// de gate_badges recusa. O único caminho de registro do aplicativo é a vista da Portaria (#gatekeeperView),
// fechada ao Monitor por cinco recognizers de papel medidos linha a linha. Esta peça troca esses cinco e
// nada mais: 0 design novo, 0 botão fictício, 0 permissão retirada.
// Escrita: nenhuma fora da diretoria da candidata. 0 DDL, 0 publicação, 0 push.
// Uso: P316_SUF=smNNNx node scripts/p316-derivador-da-v153-monitor-na-portaria.mjs --selfteste
//      P316_SUF=smNNNx node scripts/p316-derivador-da-v153-monitor-na-portaria.mjs --escreve
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import vm from 'node:vm';

const SUF = process.env.P316_SUF || '';
if (!/^sm\d+[a-z]$/.test(SUF)) { console.log('ABORTA: P316_SUF exige a forma do precedente (sm + digitos + letra); veio ' + JSON.stringify(SUF)); process.exit(2); }
const SELFTESTE = process.argv.includes('--selfteste');
const ESCREVE = process.argv.includes('--escreve');
const PERMITE = process.argv.includes('--permite-sobrescrever');
if (SELFTESTE === ESCREVE) { console.log('ABORTA: um unico modo por corrida (--selfteste OU --escreve)'); process.exit(2); }

const REPO = 'C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta';
const ENTRADA = REPO + '/bfr-candidata-v152-portaria-sem-turno/index.html';
// O pino nao e dactilografado: le-se do registo do produtor da v152, para que a candidata desta volta
// derive dos bytes que aquele comite certificou e nao dum digito lembrado.
const PINO_REGISTO = REPO + '/evidence/p310-derivador-da-v152-sm135d.json';
const DIRETORIA = REPO + '/bfr-candidata-v153-monitor-na-portaria';
const SADA = DIRETORIA + '/index.html';
const REGISTO = REPO + '/evidence/p316-derivador-da-v153-' + SUF + '.json';
const INDENT = '                ';

const OPERACOES = [
  {
    nome: 'A_lista_de_seccoes_do_monitor_ganha_gate',
    ancora: "monitor:['inicio','monitor','ocorrencias','horarios','escola-historia','notificacoes','conteudos','jogos-escolares'],",
    novo: "monitor:['inicio','monitor','ocorrencias','horarios','escola-historia','notificacoes','conteudos','jogos-escolares','gate'],",
    motivo: 'syncRoleNavigation (linha 11506) esconde todo o .nav-item cujo data-section nao esta em roleSectionAccess[accountRole]; sem o nome o botao da Portaria nao aparece para a conta monitor.',
  },
  {
    nome: 'B_setRole_deixaria_o_monitor_entrar_na_vista_gatekeeper',
    ancora: "role === 'gatekeeper' ? ['gatekeeper','developer'].includes(currentProfile?.role)",
    novo: "role === 'gatekeeper' ? ['gatekeeper','monitor','developer'].includes(currentProfile?.role)",
    motivo: 'o mapa de setRole (linha 10022) e a porta de troca de vista; devolve sem allowed, e o resto da funcao nao corre.',
  },
  {
    nome: 'C_rota_da_seccao_gate_pelo_molde_do_aee',
    ancora: "                if (section === 'multiprofissional' && ['social_work','developer'].includes(currentProfile?.role) && activeView !== 'multiprofessional') { setRole('multiprofessional'); return navigateToSection('multiprofissional'); }",
    novo: "                if (section === 'multiprofissional' && ['social_work','developer'].includes(currentProfile?.role) && activeView !== 'multiprofessional') { setRole('multiprofessional'); return navigateToSection('multiprofissional'); }\n" + INDENT + "if (section === 'gate' && ['gatekeeper','monitor','developer'].includes(currentProfile?.role) && activeView !== 'gatekeeper') { setRole('gatekeeper'); return navigateToSection('gate'); }",
    motivo: 'precedente medido nas linhas 10162-10164 (aee/psychology/multiprofissional): a seccao que vive noutro invólucro troca de vista e re-entra, antes do fallback allowedSections da linha 10165.',
  },
  {
    nome: 'D_enterApp_mostra_o_botao_da_Portaria_ao_monitor',
    ancora: "document.querySelector('[data-gate-nav]')?.classList.toggle('hidden', !['gatekeeper','developer'].includes(role));",
    novo: "document.querySelector('[data-gate-nav]')?.classList.toggle('hidden', !['gatekeeper','monitor','developer'].includes(role));",
    motivo: 'enterApp (linha 10547) e a outra das duas regras que escondem o botao; as duas tenhem de concordar ou a visibilidade fica dependente da ordem dos chamamentos.',
  },
  {
    nome: 'E_permitido_do_modulo_da_Portaria_aceita_monitor',
    ancora: "const allowed = () => ['gatekeeper', 'developer'].includes(profile()?.role) && role() === 'gatekeeper';",
    novo: "const allowed = () => ['gatekeeper', 'monitor', 'developer'].includes(profile()?.role) && role() === 'gatekeeper';",
    motivo: 'linha 25599: ensure() sai antes de montar a central se o papel da conta nao estiver aqui; o segundo membro da conjuncao (role() === gatekeeper) mantem-se, pelo que a vista continua fechada a qualquer outro papel.',
  },
];

const md5 = (s) => createHash('md5').update(s, 'utf8').digest('hex');
const conta = (t, s) => t.split(s).length - 1;
const naoLatino = (s) => Array.from(s).filter((c) => { const n = c.codePointAt(0); return n > 0x024f; }).length;

function deriva(texto, ops) {
  // As cinco posições medem-se todas no texto de entrada: trocar à medida que se anda procuraria a
  // segunda ancora num texto já remexido e o span declarado deixaria de ser o da v152.
  const spans = [];
  for (const op of ops) {
    const n = conta(texto, op.ancora);
    if (n !== 1) throw new Error('ABORTA ' + op.nome + ': a ancora aparece ' + n + ' vezes, a peça exige 1');
    const ini = texto.indexOf(op.ancora);
    spans.push({ nome: op.nome, ini, fim: ini + op.ancora.length });
  }
  const ordenadas = spans.slice().sort((a, b) => a.ini - b.ini);
  for (let i = 1; i < ordenadas.length; i++) {
    if (ordenadas[i].ini < ordenadas[i - 1].fim) throw new Error('ABORTA spans sobrepostos: ' + ordenadas[i - 1].nome + ' e ' + ordenadas[i].nome);
  }
  let t = texto;
  for (const op of ops) t = t.split(op.ancora).join(op.novo);
  return { texto: t, spans };
}

function inverte(texto, ops) {
  let t = texto;
  for (const op of ops) {
    const n = conta(t, op.novo);
    if (n !== 1) throw new Error('ABORTA inversao ' + op.nome + ': o substituto aparece ' + n + ' vezes');
    t = t.split(op.novo).join(op.ancora);
  }
  return t;
}

// Os blocos listam-se com o mesmo regex em qualquer um dos lados da troca, e cada âncora resolve para o
// bloco que a contém por posição. Um ultimoIndexOf('<script') sozinho apanhava um bloco anterior cujo
// fecho vinha depois da ancora: o veredicto media HTML e não o código que a edição toca.
function listaBlocos(texto) {
  const re = /<script([^>]*)>([\s\S]*?)<\/script>/g;
  const fora = [];
  let m;
  while ((m = re.exec(texto))) fora.push({ ini: m.index, conteudo_ini: m.index + m[0].indexOf('>') + 1, fim: m.index + m[0].length, atributos: m[1], code: m[2] });
  return fora;
}
function blocoDe(fora, pos) {
  return fora.find((b) => pos >= b.conteudo_ini && pos < b.fim) || null;
}
function compila(b) {
  if (!b) return 'sem-bloco';
  try { new vm.Script(b.code, { filename: 'bloco' }); return 'ok'; } catch (e) { return 'erro:' + String(e.message).slice(0, 70); }
}
// Veredicto por bloco tocado: `sondas` sao as ancoras no lado da entrada e os substitutos no do produto.
function blocosTocados(texto, ops, sondas) {
  const fora = listaBlocos(texto);
  return ops.map((op, i) => {
    const b = blocoDe(fora, texto.indexOf(sondas[i]));
    return { nome: op.nome, veredicto: compila(b), atributos: b ? b.atributos : null };
  });
}

// O registo é prova de um instante: um sufixo trocado não pode apagar a corrida anterior por trás.
function escreveRegisto(j) {
  if (existsSync(REGISTO)) { console.log('ABORTA: o registo já existe em ' + REGISTO + ' - escolha um P316_SUF novo, a corrida anterior é prova de um instante'); process.exit(2); }
  writeFileSync(REGISTO, JSON.stringify(j, null, 2) + '\n');
}

function verificaPino(txt) {
  if (!existsSync(PINO_REGISTO)) throw new Error('ABORTA: falta o registo do produtor da v152 em ' + PINO_REGISTO);
  const j = JSON.parse(readFileSync(PINO_REGISTO, 'utf8'));
  const pino = j && j.produto;
  if (!pino || !pino.md5 || !pino.bytes) throw new Error('ABORTA: o registo do produtor nao traz produto.md5/produto.bytes');
  const b = Buffer.byteLength(txt, 'utf8');
  const h = md5(txt);
  if (h !== pino.md5 || b !== pino.bytes) throw new Error('ABORTA: PINO_DIVERGENTE disco=' + h + '/' + b + ' pino=' + pino.md5 + '/' + pino.bytes);
  return { md5: h, bytes: b, lido_de: PINO_REGISTO, emissor_da_v152: j.peca, em: pino.em || j.em || null };
}

// =====================================================================
function runSelfteste() {
  const bruto = readFileSync(ENTRADA, 'utf8');
  const pino = verificaPino(bruto);
  const cases = [];
  const g = (nome, dado, esperado) => cases.push({ nome, dado, esperado, ok: JSON.stringify(dado) === JSON.stringify(esperado) });

  g('as_cinco_operacoes_existem', OPERACOES.length, 5);
  g('cada_ancora_e_ascii_puro', OPERACOES.map((o) => o.nome).filter((_, i) => naoLatino(OPERACOES[i].ancora) > 0), []);
  g('cada_novo_e_ascii_puro', OPERACOES.map((o) => o.novo).filter((s) => naoLatino(s) > 0), []);
  g('nenhum_injectado_tem_backtick', OPERACOES.filter((o) => o.novo.includes(String.fromCharCode(96))).map((o) => o.nome), []);
  g('nenhum_injectado_fecha_o_script', OPERACOES.filter((o) => o.novo.toLowerCase().includes('</scr' + 'ipt>')).map((o) => o.nome), []);
  g('cada_operacao_muda_o_texto', OPERACOES.filter((o) => o.novo === o.ancora).map((o) => o.nome), []);
  // ninguna ancora pode aparecer dentro do substituto de outra, senão a ordem das trocas muda o produto
  const cruzadas = [];
  for (let i = 0; i < OPERACOES.length; i++) for (let j = 0; j < OPERACOES.length; j++) {
    if (i === j) continue;
    if (conta(OPERACOES[i].novo, OPERACOES[j].ancora) > 0) cruzadas.push(OPERACOES[i].nome + ' contem ' + OPERACOES[j].nome);
  }
  g('as_ancoras_nao_se_cruzam', cruzadas, []);

  const d = deriva(bruto, OPERACOES);
  g('o_derivado_difere_do_entrada', d.texto !== bruto, true);
  // A régua não pode proibir a classe legítima: a operação C é `novo = ancora + linha nova`, porque o molde
  // do precedente (multiprofissional) tem de continuar no feixe para não partir o que já funciona. A
  // expectativa lê-se dos próprios substitutos, não dum dígito lembrado.
  const esperaAncora = OPERACOES.map((o) => conta(o.novo, o.ancora));
  g('cada_ancora_fica_as_vezes_que_o_substituto_a_pede', OPERACOES.map((o) => conta(d.texto, o.ancora)), esperaAncora);
  g('so_o_molde_de_C_preserva_a_ancora', esperaAncora, [0, 0, 1, 0, 0]);
  g('cada_substituto_fica_uma_vez', OPERACOES.filter((o) => conta(d.texto, o.novo) !== 1).map((o) => o.nome), []);
  const esperadoDelta = OPERACOES.reduce((a, o) => a + (Buffer.byteLength(o.novo, 'utf8') - Buffer.byteLength(o.ancora, 'utf8')), 0);
  g('o_delta_de_bytes_bate_com_a_soma', Buffer.byteLength(d.texto, 'utf8') - Buffer.byteLength(bruto, 'utf8'), esperadoDelta);
  g('a_inversao_devolve_os_bytes_de_entrada', md5(inverte(d.texto, OPERACOES)), pino.md5);
  g('os_cinco_spans_sao_disjuntos_e_ordenados', d.spans.map((s) => s.nome).join(',') === OPERACOES.map((o) => o.nome).join(','), true);
  g('a_linha_nova_fica_depois_do_precedente', d.texto.indexOf("if (section === 'gate' &&") > d.texto.indexOf("setRole('multiprofessional')"), true);
  g('o_ficheiro_nao_tem_CR', bruto.includes('\r'), false);
  const naEntrada = blocosTocados(bruto, OPERACOES, OPERACOES.map((o) => o.ancora));
  const noProduto = blocosTocados(d.texto, OPERACOES, OPERACOES.map((o) => o.novo));
  g('os_blocos_tocados_compilam_na_entrada', naEntrada.filter((b) => b.veredicto !== 'ok').map((b) => b.nome), []);
  g('os_blocos_tocados_compilam_no_produto', noProduto.filter((b) => b.veredicto !== 'ok').map((b) => b.nome), []);
  g('nenhum_bloco_script_nasce_ou_morre', listaBlocos(d.texto).length, listaBlocos(bruto).length);
  // o positivo da régua de compilação: uma linha partida tem de dar vermelho, senão os dois 'ok' acima
  // seriam a mesma coisa que não medir nada
  const fixturePartido = d.texto.replace("if (section === 'gate' &&", "if (( section === 'gate' &&");
  g('uma_linha_partida_rebenta_a_compilacao', blocosTocados(fixturePartido, [OPERACOES[2]], ["if (( section === 'gate' &&"])[0].veredicto.startsWith('erro:'), true);
  g('o_pino_de_um_texto_alterado_rebenta', (() => { try { verificaPino(bruto.slice(0, bruto.length - 1)); return 'passou'; } catch (e) { return String(e.message).startsWith('ABORTA: PINO_DIVERGENTE'); } })(), true);
  // fixtures do contador de ancoras: a régua tem de disparar, senão o verde não quer dizer nada
  const fixtureDuplicada = bruto.slice(0, 4000) + OPERACOES[0].ancora + '\n' + bruto.slice(4000);
  g('uma_ancora_replicada_rebenta', (() => { try { deriva(fixtureDuplicada, OPERACOES); return false; } catch (e) { return String(e.message).startsWith('ABORTA ' + OPERACOES[0].nome); } })(), true);
  const fixtureSemAncora = bruto.replace(OPERACOES[4].ancora, 'const allowed = 0;');
  g('uma_ancora_apagada_rebenta', (() => { try { deriva(fixtureSemAncora, OPERACOES); return false; } catch (e) { return String(e.message).startsWith('ABORTA ' + OPERACOES[4].nome); } })(), true);
  // fixture do outro lado da guarda: a inversão exige um substituto por operação, pelo que um repetido tem
  // de rebentar. Sem este caso, o verde de `a_inversao_devolve_os_bytes_de_entrada` seria só um md5.
  g('um_substituto_replicado_rebenta_a_inversao', (() => { try { inverte(d.texto + '\n' + OPERACOES[0].novo, OPERACOES); return false; } catch (e) { return String(e.message).startsWith('ABORTA inversao ' + OPERACOES[0].nome); } })(), true);

  const vermelhos = cases.filter((c) => !c.ok);
  console.log('P316_SELFTESTE ' + cases.length + '/' + vermelhos.length + ' · maus=' + JSON.stringify(vermelhos.map((v) => v.nome)));
  vermelhos.forEach((v) => console.log('  VERMELHO ' + v.nome + ' dado=' + JSON.stringify(v.dado) + ' esperado=' + JSON.stringify(v.esperado)));
  if (!SELFTESTE) return { cases, vermelhos };
  escreveRegisto({
    em: new Date().toISOString(), peca: 'scripts/p316-derivador-da-v153-monitor-na-portaria.mjs',
    emissor_bytes: Buffer.byteLength(readFileSync(new URL(import.meta.url)), 'utf8'),
    emissor_md5: md5(readFileSync(new URL(import.meta.url), 'utf8')),
    modo: 'selfteste', sufixo: SUF, casos: cases.length, veredito: vermelhos.length ? 'P316_SELFTESTE_VERMELHO' : 'P316_SELFTESTE_VERDE',
    lista_de_vermelhos: vermelhos.map((v) => v.nome),
    pino_entrada: { ficheiro: 'bfr-candidata-v152-portaria-sem-turno/index.html', md5: pino.md5, bytes: pino.bytes, lido_de: pino.lido_de },
    o_que_prova: ['as cinco âncoras existem uma vez cada nos bytes pinados da v152 e as cinco trocas são invertíveis byte a byte', 'o derivado compila nos blocos que toca e o delta de bytes bate com a soma das cinco trocas', 'as quatro réguas negativas têm positivo: pino alterado, âncora replicada, âncora apagada e substituto replicado rebentam todas'],
    o_que_NAO_prova: ['que o Monitor consiga registrar uma entrada no browser - isso é a corrida de CDP, não esta peça', 'nada sobre o ar: esta peça não publica e não lê o que está servido'],
  });
  process.exit(vermelhos.length ? 1 : 0);
}

async function runEscrita() {
  const bruto = readFileSync(ENTRADA, 'utf8');
  const pino = verificaPino(bruto);
  if (existsSync(SADA) && !PERMITE) { console.log('ABORTA: a candidata já existe em ' + SADA + ' (use --permite-sobrescrever só se souber porque)'); process.exit(2); }
  const before = runSelfteste();
  const d = deriva(bruto, OPERACOES);
  mkdirSync(DIRETORIA, { recursive: true });
  writeFileSync(SADA, d.texto, 'utf8');
  const deVolta = readFileSync(SADA, 'utf8');
  const bytes = Buffer.byteLength(deVolta, 'utf8');
  const h = md5(deVolta);
  const preservacao = {
    linhas_entrada: bruto.split('\n').length, linhas_produto: deVolta.split('\n').length,
    bytes_entrada: Buffer.byteLength(bruto, 'utf8'), bytes_produto: bytes,
    delta_bytes: bytes - Buffer.byteLength(bruto, 'utf8'),
    soma_dos_deltas: OPERACOES.reduce((a, o) => a + (Buffer.byteLength(o.novo, 'utf8') - Buffer.byteLength(o.ancora, 'utf8')), 0),
    igual_a_soma: bytes - Buffer.byteLength(bruto, 'utf8') === OPERACOES.reduce((a, o) => a + (Buffer.byteLength(o.novo, 'utf8') - Buffer.byteLength(o.ancora, 'utf8')), 0),
    reversao_byte_a_byte: md5(inverte(deVolta, OPERACOES)) === pino.md5,
    casos_do_selfteste: before.cases.length, vermelhos_do_selfteste: before.vermelhos.map((v) => v.nome),
  };
  const veredito = before.vermelhos.length ? 'P316_ESCRITA_COM_VERMELHO' : 'CANDIDATA_ESCRITA';
  const reg = {
    em: new Date().toISOString(), peca: 'scripts/p316-derivador-da-v153-monitor-na-portaria.mjs',
    emissor_bytes: Buffer.byteLength(readFileSync(new URL(import.meta.url)), 'utf8'),
    emissor_md5: md5(readFileSync(new URL(import.meta.url), 'utf8')),
    modo: 'escreve', sufixo: SUF,
    entrada: { ficheiro: 'bfr-candidata-v152-portaria-sem-turno/index.html', md5: pino.md5, bytes: pino.bytes },
    pino_de: pino.lido_de, pino_declurado_por: pino.emissor_da_v152,
    produto: { diretoria: 'bfr-candidata-v153-monitor-na-portaria', md5: h, bytes },
    veredito,
    blocos_tocados: {
      entrada: blocosTocados(bruto, OPERACOES, OPERACOES.map((o) => o.ancora)),
      produto: blocosTocados(deVolta, OPERACOES, OPERACOES.map((o) => o.novo)),
      blocos_script_antes: listaBlocos(bruto).length, blocos_script_depois: listaBlocos(deVolta).length,
    },
    preservacao,
    operacoes: OPERACOES.map((o, i) => ({ nome: o.nome, ancora_bytes: Buffer.byteLength(o.ancora, 'utf8'), novo_bytes: Buffer.byteLength(o.novo, 'utf8'), posicao_no_instante_da_leitura: d.spans[i].ini, motivo: o.motivo })),
    o_que_prova: ['os bytes da v153 são os da v152 com cinco trocas únicas, cada âncora lida do disco e não dactilografada, e a inversão devolve byte a byte o pino ' + pino.md5 + ' que está no campo `entrada` deste mesmo registo',
      'o reconhecimento de papel que fechava a vista da Portaria ao Monitor passa a aceitar monitor em syncRoleNavigation, setRole, enterApp e no allowed() do módulo, mais a rota de seccão pelo molde do aee'],
    o_que_NAO_prova: ['que o registro saia no banco pelo Monitor - exige a corrida de browser com a cadeia viva',
      'que a candidata esteja publicada - esta peça não toca no ar nem no bundle; só escreve na diretoria da candidata e em evidence/',
      'que o Monitor leia alunos e turmas: se a RLS de students/classes recusar, o módulo mostra erro e isto não remedia'],
  };
  escreveRegisto(reg);
  console.log(veredito + ' · ' + h + ' · ' + bytes + ' B · ' + REGISTO.split('/').pop());
  process.exit(before.vermelhos.length ? 1 : 0);
}

if (SELFTESTE) runSelfteste();
else await runEscrita();
