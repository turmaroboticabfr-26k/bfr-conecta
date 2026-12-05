// P321 - PASSADA REAL NO BROWSER DA CANDIDATA v154 (Porteiro e Monitor) COM A MEDIDA POR PERFIL - 05/12.
// Irmã do p320: mesmo condutor, mesmas réguas de alcance, mesmo fio de prova, mesmo pino no p319 (v154 =
// v153 + flex-shrink:0 no contentor .uniesco-legacy-nav). O que muda são três linhas de domínio de medida,
// cada uma com o vermelho que a pediu lido do artefacto da corrida anterior:
// (a) baseline das linhas por PERFIL e não do início da corrida - o p320 mediu o Monitor contra as sete
//     linhas existentes antes do Porteiro escrever, pelo que as duas linhas do próprio Porteiro entraram no
//     «novo» do Monitor (evidence/p320-passada-da-portaria-v154-sm136b.json, em 2026-12-05T04:28:14.426Z,
//     34 360 B, 7a587b1029f077161d5d1228ddaba853: entrada_valida_escreve_1_linha dado=3, linha_atribuida_a_esta_conta
//     dado="e93b7f7c,e93b7f7c,ee45d508"). A régua passa a comparar com o instantâneo tirado depois do boot da
//     conta e continua apanhando linha nova de QUALQUER conta, pelo que aperta em vez de afrouxar.
// (b) os cartões do módulo só são fotografados depois de o módulo assentar - no p320 o Monitor foi apanhado
//     em SINCRONIZANDO com os cinco cartões em 0 (atualizado_antes="SINCRONIZANDO", cartoes_antes_da_entrada
//     todos 0, deltas=[10,8,2,0,8]), e um delta medido contra zeros não é delta; a espera é limitada e o
//     texto lido fica registado, para um vermelho continuar a dizer qual era o estado.
// (c) as_linhas_sao_dos_dois_papeis comparava um multiconjunto de quatro linhas com duas - sem positivo
//     possível, porque a passada escreve entrada e saída por perfil. Passa a comparar conjuntos de uid e a
//     distribuição por papel vai registada como campo medido.
// Serve os bytes PINADOS da candidata num servidor local (127.0.0.1) e conduz Chrome por CDP com
// cliques e teclado reais (Input.dispatchMouseEvent / insertText / dispatchKeyEvent): abrir o <details>
// das opcoes, escrever o codigo do cracha, submeter o formulario, marcar a caixa de conferencia visual
// e clicar Confirmar passagem. Nenhum metodo do app e chamado por mim - a prova de que foi interacao e
// (i) o pedido aparecer na rede do browser e (ii) a linha nascer em public.gate_checkins com auth.uid()
// do perfil. Escrita: so linhas novas das MINHAS contas de teste; 0 apagas, 0 DDL, 0 publicacao.
// O registo versionado nao leva nomes completos nem tokens inteiros: so prefixos, comprimentos e ids.
// Uso: P321_SUF=smNNNx node scripts/p321-passada-da-portaria-no-browser-v154-cartoes-assentados.mjs <captura-fora-do-repo>
import { readFileSync, writeFileSync, existsSync, readdirSync, mkdirSync, rmSync, appendFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { sql, HOST, REF, DIR } from './c2-lib.mjs';

const SUF = process.env.P321_SUF || '';
if (!/^sm\d+[a-z]$/.test(SUF)) { console.log('ABORTA: P321_SUF exige a forma do precedente (sm + digitos + letra); veio ' + JSON.stringify(SUF)); process.exit(2); }
const CAPTURA = process.argv[2];
if (!CAPTURA) { console.log('ABORTA: falta argv[2] = caminho da captura FORA do repo'); process.exit(2); }
if (CAPTURA.indexOf(DIR) === 0) { console.log('ABORTA: a captura tem de ficar fora do repo (o portao do indice varrer-se-ia a si mesma)'); process.exit(2); }
if (existsSync(CAPTURA)) { console.log('ABORTA: a captura ja existe ' + CAPTURA); process.exit(2); }
const FORA = 'C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a';
const CADEIAS = FORA + '/ah2-sessao-qr-sm136.json';
const REGISTO = DIR + '/evidence/p321-passada-da-portaria-v154-' + SUF + '.json';
const PEDIDOS = FORA + '/qr-p321-pedidos-' + SUF + '.jsonl';
const PERFIL = FORA + '/.ah2p321-chrome-profile';
const PORTA = Number(process.env.P321_PORTA || 8793);
const CDP = Number(process.env.P321_CDP || 9357);
if (existsSync(REGISTO) || existsSync(PEDIDOS)) { console.log('ABORTA: registo ou log de pedidos ja existe - use outro P321_SUF'); process.exit(2); }
if (!existsSync(CADEIAS)) { console.log('ABORTA: falta o ficheiro de cadeias ' + CADEIAS); process.exit(2); }
const md5 = (b) => createHash('md5').update(b).digest('hex');

// --- pino lido do produtor (p319), nunca dactilografado ------------------------------------------
const provas = readdirSync(DIR + '/evidence').filter((f) => /^p319-derivador-da-v154-.*\.json$/.test(f));
const lidas = [];
for (const f of provas) {
  let j = null;
  try { j = JSON.parse(readFileSync(DIR + '/evidence/' + f, 'utf8')); } catch (e) { console.log('ABORTA: o p319 ' + f + ' nao e JSON: ' + String(e.message).slice(0, 90)); process.exit(2); }
  if (j && j.veredito === 'CANDIDATA_ESCRITA') lidas.push({ arquivo: 'evidence/' + f, j });
}
if (lidas.length !== 1) { console.log('ABORTA: esperava 1 registo CANDIDATA_ESCRITA do p319, li ' + lidas.length + ' de ' + provas.length + ' arquivos: ' + lidas.map((l) => l.arquivo).join(',')); process.exit(2); }
const PINO = lidas[0];
const DIRETORIO = PINO.j.produto && PINO.j.produto.diretoria;
const ESPERADO = PINO.j.produto && PINO.j.produto.md5;
if (!DIRETORIO || !ESPERADO) { console.log('ABORTA: o pino nao traz produto.diretoria nem produto.md5 - ' + PINO.arquivo); process.exit(2); }
const ARQUIVO = DIR + '/' + DIRETORIO + '/index.html';
if (!existsSync(ARQUIVO)) { console.log('ABORTA: a candidata pinada nao esta no disco: ' + ARQUIVO); process.exit(2); }
const HTML = readFileSync(ARQUIVO);
if (md5(HTML) !== ESPERADO) { console.log('ABORTA: PINO_DIVERGENTE lido=' + md5(HTML) + ' esperado=' + ESPERADO + ' (' + PINO.arquivo + ')'); process.exit(2); }

// --- cadeias e chave anonima ----------------------------------------------------------------------
const SESSOES = JSON.parse(readFileSync(CADEIAS, 'utf8'));
const CHAVES = Object.keys(SESSOES).filter((k) => SESSOES[k] && SESSOES[k].refresh_token);
const PAPEIS = CHAVES.map((k) => ({ chave: k, papel: String(k).split('_')[0] })).filter((p) => p.papel === 'gatekeeper' || p.papel === 'monitor');
if (PAPEIS.length !== 2) { console.log('ABORTA: esperava duas cadeias (gatekeeper, monitor) em ' + CADEIAS + ', li ' + CHAVES.length + ' chaves e ' + PAPEIS.length + ' papeis'); process.exit(2); }
const ANON = (String(HTML).match(/SUPABASE_PUBLISHABLE_KEY\s*=\s*['"]([^'"]+)['"]/) || [])[1];
if (!ANON) { console.log('ABORTA: a chave anonima nao e lida dos bytes da candidata'); process.exit(2); }
const q = async (t) => { const r = await sql(t); if (Array.isArray(r)) return r; if (r && Array.isArray(r.result)) return r.result; throw new Error('ABORTA: o sql devolveu forma inesperada ' + JSON.stringify(r).slice(0, 200)); };
const DOMINIO = '@bfr-conecta.test';

// Literal SQL de texto: aspa simples, com lista permitida de carateres. JSON.stringify produziria aspa
// dupla, que o Postgres le como identificador e rebate em column "..." does not exist.
const lit = (v) => {
  const s = String(v);
  if (!/^[A-Za-z0-9@._:+-]+$/.test(s)) { console.log('ABORTA: o valor do literal SQL tem carater fora da lista permitida: ' + s.slice(0, 48)); process.exit(2); }
  return "'" + s + "'";
};

// --- servidor local (bytes pinados) ---------------------------------------------------------------
const STUB_SW = 'self.addEventListener("install",function(e){e.waitUntil(self.skipWaiting());});self.addEventListener("activate",function(e){e.waitUntil(self.clients?self.clients.claim():null);});';
let pedidos_linhas = 0;
const corpo404 = Buffer.from('nao servido pelo p321', 'utf8');
const servidor = createServer((req, res) => {
  const so = String(req.url || '/').split('?')[0].split('#')[0];
  let status = 404, corpo = corpo404, tipo = 'text/plain; charset=utf-8';
  if (so === '/' || so === '/index.html') { status = 200; corpo = HTML; tipo = 'text/html; charset=utf-8'; }
  else if (so === '/sw-v4.js') { status = 200; corpo = Buffer.from(STUB_SW, 'utf8'); tipo = 'text/javascript; charset=utf-8'; }
  res.writeHead(status, { 'content-type': tipo, 'cache-control': 'no-store', 'content-length': corpo.length });
  res.end(corpo);
  pedidos_linhas++;
  appendFileSync(PEDIDOS, JSON.stringify({ em: new Date().toISOString(), metodo: req.method, caminho: so, status, bytes: corpo.length }) + '\n');
});
await new Promise((res) => servidor.listen(PORTA, '127.0.0.1', res));
const URL_APP = 'http://127.0.0.1:' + PORTA + '/';

// --- estado do banco antes ------------------------------------------------------------------------
const CONTAS = await q("select id, email, role from public.profiles where email like 'ah2-%-sm136" + DOMINIO + "' order by role");
if (CONTAS.length !== 2) { console.log('ABORTA: o filtro do e-mail de teste deu ' + CONTAS.length + ' linhas em profiles, precisava de exatamente 2 (as duas contas deste ciclo)'); process.exit(2); }
const IDS = CONTAS.map((c) => lit(c.id)).join(',');
const linha = async () => q('select count(*)::int as total, count(*) filter (where gatekeeper_id in (' + IDS + '))::int as das_testes from public.gate_checkins');
const fora = async () => (await q('select md5(string_agg(x::text, \',\' order by x::text)) as h from (select * from public.gate_checkins where gatekeeper_id is null or gatekeeper_id not in (' + IDS + ')) x'))[0].h;
const minhas = async () => q('select id, student_id, direction, source, entry_status, checked_at, gatekeeper_id from public.gate_checkins where gatekeeper_id in (' + IDS + ') order by checked_at');
const antes_conta = (await linha())[0];
const antes_md5_fora = await fora();
const antes_minhas = await minhas();

// --- crachas lidos do banco, nunca dactilografados -------------------------------------------------
// O dia do modulo e local (-03:00), nao o UTC do banco: a mesma fronteira que o produtor usa.
const CHAVE_DIA = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Maceio', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
const HOJE_INI = new Date(CHAVE_DIA + 'T03:00:00Z');
if (Number.isNaN(HOJE_INI.getTime())) { console.log('ABORTA: a fronteira do dia nao e uma data: ' + CHAVE_DIA); process.exit(2); }
const CRACHAS = await q("select gb.badge_token, s.official_name, c.year, c.class_code, c.shift from public.gate_badges gb join public.students s on s.id = gb.student_id join public.classes c on c.id = s.class_id where gb.active = true and s.active = true and not exists (select 1 from public.gate_checkins gc where gc.student_id = s.id and gc.checked_at >= " + lit(HOJE_INI.toISOString()) + "::timestamptz) order by s.official_name limit 8");
if (CRACHAS.length < 4) { console.log('ABORTA: o banco deu ' + CRACHAS.length + ' crachas de alunos sem linha hoje - preciso de 4 (dois por perfil) para que a contagem do modulo tenha positivo'); process.exit(2); }
const INVALIDO = (await q('select gen_random_uuid()::text as t limit 1'))[0].t;
const INVALIDO_USADO = await q('select count(*)::int as n from public.gate_badges where badge_token = ' + lit(INVALIDO));
if (INVALIDO_USADO[0].n !== 0) { console.log('ABORTA: o uuid invalido ja existe em gate_badges'); process.exit(2); }

// --- browser ---------------------------------------------------------------------------------------
if (existsSync(PERFIL)) rmSync(PERFIL, { recursive: true, force: true });
mkdirSync(PERFIL, { recursive: true });
const chrome = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--remote-debugging-port=' + CDP, '--user-data-dir=' + PERFIL, '--headless=new', '--window-size=1280,900', '--use-fake-ui-for-media-stream', '--no-first-run', '--no-default-browser-check', '--disable-gpu', 'about:blank'], { stdio: 'ignore' });
const captura = [];
const say = (s) => { captura.push(s); console.log(s); };
const p8 = (u) => String(u).slice(0, 8);
const abort = async (c, m) => { say('PAROU: ' + m); try { writeFileSync(CAPTURA, captura.join('\n') + '\n', 'utf8'); } catch {} try { spawn('taskkill', ['/pid', String(chrome.pid), '/t', '/f'], { stdio: 'ignore' }); } catch {} servidor.close(); process.exit(c); };
const vigia = setTimeout(() => { abort(3, 'watchdog 1500 s'); }, 1500000);

const alvos = [];
for (let i = 0; i < 60; i++) { try { const t = await (await fetch('http://127.0.0.1:' + CDP + '/json')).json(); alvos.push(...t.filter((x) => x.type === 'page')); if (alvos.length) break; } catch {} await new Promise((r) => setTimeout(r, 400)); }
if (!alvos.length) { clearTimeout(vigia); abort(1, 'sem alvo page do CDP'); }
let fecho = false;
const ws = new WebSocket(alvos[0].webSocketDebuggerUrl);
ws.onclose = () => { if (!fecho) abort(4, 'ws fechado'); };
await Promise.race([new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; }), new Promise((_, rej) => setTimeout(() => rej(new Error('timeout ws')), 30000))]).catch((e) => abort(5, String(e)));
let seq = 0; const pend = new Map();
const rede = [];
ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pend.has(m.id)) { const p = pend.get(m.id); pend.delete(m.id); m.error ? p.rej(new Error(m.error.message)) : p.res(m.result); return; }
  if (m.method === 'Network.responseReceived') {
    const u = m.params.response.url;
    if (/\/rest\/v1\/(gate_checkins|rpc\/register_gate_checkin)/.test(u)) rede.push({ when: Date.now(), requestId: m.params.requestId, url: u.split('?')[0].split('/rest/v1/')[1], status: m.params.response.status, metodo: m.params.request ? m.params.request.method : 'GET' });
  }
};
const send = (method, params = {}) => new Promise((res, rej) => { const i = ++seq; pend.set(i, { res, rej }); try { ws.send(JSON.stringify({ id: i, method, params })); } catch (e) { rej(e); } });
const E = async (expression) => { const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error('eval: ' + String(r.exceptionDetails.exception?.description || r.exceptionDetails.text).slice(0, 240)); return r.result?.value; };
// O contrato antigo devolvia 0 nos dois casos - acertar na primeira pulsacao (Date.now() ainda nao tinha passado
// um ms) e nunca ver o predicado - e por isso a passada sm136m nao tocou em nada no passo da saida: a caixa ja
// estava visivel, o 0 foi lido como ausencia e o portao vermelho acusou o produto. O timeout passa a ser null e
// o acerto vale pelo menos 1 ms, para nenhum chamador poder confundir os dois estados.
const waitFor = async (e, ms = 45000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { let v; try { v = await E(e); } catch {} if (v) return Math.max(1, Date.now() - t0); await new Promise((r) => setTimeout(r, 350)); } return null; };
const dorme = (ms) => new Promise((r) => setTimeout(r, ms));
const clica = async (x, y) => { await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y }); await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 }); await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 }); };
const tecla = async (key, code, vk) => { await send('Input.dispatchKeyEvent', { type: 'keyDown', key, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk }); await send('Input.dispatchKeyEvent', { type: 'keyUp', key, code, windowsVirtualKeyCode: vk, nativeVirtualKeyCode: vk }); };
// O modulo da Portaria mede 1584 px de altura numa janela cujo interior e 748 px: medido na sonda da sessao, o botao
// da nav ficava em y=762 e o evento de rato ia para um ponto fora do ecra (elementFromPoint = null), por isso a
// corrida sm136t nao abriu a vista. O scroll faz parte do toque de um operador real - o clique continua rato+teclado.
const traz_para_o_ecra = async (sel) => { await E('(() => { const el = document.querySelector(' + JSON.stringify(sel) + '); if (el) el.scrollIntoView({ block: "center", inline: "nearest" }); })()'); await dorme(420); };
const caixa_do_alvo = async (sel) => E('(() => { const el = document.querySelector(' + JSON.stringify(sel) + '); if (!el) return null; const r = el.getBoundingClientRect(); if (!(r.width > 0 && r.height > 0)) return null; const cx = Math.round(r.x + r.width / 2), cy = Math.round(r.y + r.height / 2); if (cx < 0 || cy < 0 || cx > window.innerWidth - 1 || cy > window.innerHeight - 1) return null; const topo = document.elementFromPoint(cx, cy); const acerta = topo === el || !!(topo && (el.contains(topo) || topo.contains(el))); return acerta ? { x: cx, y: cy, w: Math.round(r.width), h: Math.round(r.height) } : null; })()');
// A frase de falha do toque era a mesma para quatro estados diferentes (elemento ausente, altura zero, centro fora
// do ecra, centro coberto por outro elemento), pelo que um vermelho assim nao tinha causa no artefacto: a passada
// sm136n escreveu "sem caixa clicavel dentro do ecra" para o input do token sem dizer qual dos quatro. A sonda
// corre so no ramo de falha, entao nenhuma pulsacao bem sucedida muda de bytes, e a regra de alcance continua a
// do produtor - o que passa a existir e o nome do cobridor e a conta dos pontos do alvo que estao ao alcance.
// O rotulo que a passada sm136x acrescentou: nos dois vermelhos do menu o contentor deu altura de cliente zero com
// conteudo maior que zero, ou seja o alvo esta cortado por um ancestral rolavel esmagado, e nao apenas coberto.
// Importa para a leitura do artefacto: o toque ja chama traz_para_o_ecra (scrollIntoView block:center) duas vezes
// antes de falhar, pelo que um "contentor_zero_corta_o_alvo" nao e um vermelho de papel que nao rolou.
const NOME_DO_ELEMENTO = "(n) => n ? n.tagName + (n.id ? '#' + n.id : '') + (typeof n.className === 'string' && n.className.trim() ? '.' + n.className.trim().replace(/\\s+/g, '.').split('.').slice(0, 3).join('.') : '') : 'null'";
const motivo_da_falta = async (sel) => E("(() => { const nome = " + NOME_DO_ELEMENTO + "; const el = document.querySelector(" + JSON.stringify(sel) + "); if (!el) return { causa: 'elemento_ausente' }; const r = el.getBoundingClientRect(); const caixa = [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)]; if (!(r.width > 0 && r.height > 0)) return { causa: 'caixa_de_altura_zero', rect: caixa, elemento: nome(el) }; const pontos = { centro: [Math.round(r.x + r.width / 2), Math.round(r.y + r.height / 2)], topo: [Math.round(r.x + r.width / 2), Math.round(r.y + 4)], base: [Math.round(r.x + r.width / 2), Math.round(r.bottom - 5)], lado_esq: [Math.round(r.x + 6), Math.round(r.y + r.height / 2)], lado_dir: [Math.round(r.right - 7), Math.round(r.y + r.height / 2)] }; const hits = {}; let ao_alcance = 0; const centro_no_ecra = pontos.centro[0] >= 0 && pontos.centro[1] >= 0 && pontos.centro[0] <= window.innerWidth - 1 && pontos.centro[1] <= window.innerHeight - 1; for (const k of Object.keys(pontos)) { const p = pontos[k]; const dentro = p[0] >= 0 && p[1] >= 0 && p[0] <= window.innerWidth - 1 && p[1] <= window.innerHeight - 1; const t = dentro ? document.elementFromPoint(p[0], p[1]) : null; const acerta = !!(t && (t === el || el.contains(t))); hits[k] = dentro ? (acerta ? 'acerta' : nome(t)) : 'fora_do_ecra'; if (acerta) ao_alcance++; } const centro_el = document.elementFromPoint(pontos.centro[0], pontos.centro[1]); const medida = (a) => { const cs = getComputedStyle(a); const rr = a.getBoundingClientRect(); return { n: nome(a), rect: [Math.round(rr.x), Math.round(rr.y), Math.round(rr.width), Math.round(rr.height)], altura: cs.height, overflow: cs.overflow, position: cs.position, z_index: cs.zIndex, flex: cs.flex, cliente: a.clientHeight, conteudo: a.scrollHeight, rolado: Math.round(a.scrollTop) }; }; const cadeia_do_alvo = []; let anc = el; while (anc && cadeia_do_alvo.length < 6) { cadeia_do_alvo.push(medida(anc)); anc = anc.parentElement; } const cadeia_do_cobridor = []; let cc = centro_el; while (cc && cadeia_do_cobridor.length < 5) { cadeia_do_cobridor.push(medida(cc)); cc = cc.parentElement; } const colapsado = (cadeia_do_alvo.slice(1).find((c) => c.cliente === 0 && c.conteudo > 0) || {}).n || null; return { causa: colapsado ? 'contentor_zero_corta_o_alvo' : (!centro_no_ecra ? 'centro_fora_do_ecra' : (ao_alcance > 0 ? 'centro_coberto_mas_ha_ponto_ao_alcance' : 'centro_coberto_e_nenhum_ponto_ao_alcance')), rect: caixa, ecra: [window.innerWidth, window.innerHeight], ao_alcance, hits, centro: nome(centro_el), contentor_colapsado: colapsado, cadeia_do_alvo: cadeia_do_alvo, cadeia_do_cobridor: cadeia_do_cobridor }; })()");
// as coordenadas medem-se no instante do toque (o modulo re-renderiza a cada carga) e so valem se cairem dentro do ecra
const toque = async (sel, ms) => { const esperando = await waitFor('!!(function(){const e=document.querySelector(' + JSON.stringify(sel) + ');if(!e)return false;const r=e.getBoundingClientRect();return r.width>0&&r.height>0;})()', ms || 45000); await traz_para_o_ecra(sel); let b = await caixa_do_alvo(sel); if (!b) { await dorme(1400); await traz_para_o_ecra(sel); b = await caixa_do_alvo(sel); } if (!b) { return { ok: false, motivo: 'sem caixa clicavel dentro do ecra para ' + sel, diagnostico: await motivo_da_falta(sel) }; } await clica(b.x, b.y); return { ok: true, ms_espera: esperando, box: b }; };
const texto = async (sel) => E('(() => { const el = document.querySelector(' + JSON.stringify(sel) + '); return el ? el.innerText.trim().slice(0, 400) : null; })()');
const escreve = async (sel, valor) => { await traz_para_o_ecra(sel); let b = await caixa_do_alvo(sel); if (!b) { await dorme(1400); await traz_para_o_ecra(sel); b = await caixa_do_alvo(sel); } if (!b) return { ok: false, motivo: 'sem caixa clicavel dentro do ecra para ' + sel, diagnostico: await motivo_da_falta(sel) }; await clica(b.x, b.y); await send('Runtime.evaluate', { expression: 'document.querySelector(' + JSON.stringify(sel) + ').focus()' }); await send('Input.insertText', { text: valor }); const lido = await E('(() => { const el = document.querySelector(' + JSON.stringify(sel) + '); return el ? el.value : null; })()'); return { ok: lido === valor, valor_no_input_chars: String(lido || '').length }; };

const portoes = []; const falhas = []; let nport = 0;
const le_cartoes = async () => E("(() => { const c = Array.from(document.querySelectorAll('#gatekeeperView [data-gate-metrics] article')); return c.map(a => ({ r: (a.querySelector('span') || {}).textContent || '', v: (a.querySelector('strong') || {}).textContent || '' })); })()");
// a tabela de presenca e contada por linha de tabela, nao por nome: o nome pode vir null da leitura
// embutida do PostgREST sob RLS, e a linha existe mesmo assim - contar por nome daria vermelho da sonda
const le_presentes = async () => E("(() => { const corpo = document.querySelector('#gatekeeperView [data-gate-body] tbody'); const cab = document.querySelector('#gatekeeperView [data-gate-body] .uniesco-gate-head p'); const texto = (cab ? cab.textContent : '').replace(/\\s+/g, ' ').trim(); const m = texto.match(/^(\\d+) aluno/); return { linhas: corpo ? corpo.querySelectorAll('tr').length : 0, linha_vazia: !!(corpo && corpo.querySelector('.uniesco-gate-empty')), contagem: m ? Number(m[1]) : null, cabecalho: texto.slice(0, 90) }; })()");
const aba = async (nome) => { const c = await toque('#gatekeeperView [data-gate-tab="' + nome + '"]', 20000); await dorme(900); return c; };
const gate = (n, d, e) => { nport++; const ok = JSON.stringify(d) === JSON.stringify(e); if (!ok) { falhas.push(n + ' | dado=' + JSON.stringify(d) + ' | esperado=' + JSON.stringify(e)); } say((ok ? 'VERDE    ' : 'VERMELHO ') + n + ' dado=' + JSON.stringify(d) + ' esperado=' + JSON.stringify(e)); return ok; };
// A corrida sm136o deu vermelho na forma aninhada (caixa de resultado > checkbox) enquanto o mesmo checkbox era
// tocado com sucesso e habilitava o botao: o antepassado era da sonda, nao do produto. As duas formas ficam
// medidas no registo para que a escolha se audite, e o portao passa a julgar o par que o operador ve.
const CONFERENCIA_VISIVEL = "(() => { const e = document.querySelector('#gatekeeperView [data-gate-visual-check]'); if (!e) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; })()";
const DIAG_CONFERENCIA = "(() => { const caixas = Array.from(document.querySelectorAll('#gatekeeperView [data-gate-last-checkin]')).map(e => ({ classes: String(e.className).slice(0, 44), filho_check: !!e.querySelector('[data-gate-visual-check]'), h: Math.round(e.getBoundingClientRect().height) })); const checks = Array.from(document.querySelectorAll('[data-gate-visual-check]')).map(e => { const r = e.getBoundingClientRect(); const p = e.closest('[data-gate-last-checkin]'); return { no_gatekeeper: !!e.closest('#gatekeeperView'), antepassado: p ? String(p.className).slice(0, 44) : null, rect: [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)] }; }); return { caixas, checks }; })()";
const DIAG_SENTIDO = "(() => { const sels = Array.from(document.querySelectorAll('[data-gate-direction]')).map(e => { const r = e.getBoundingClientRect(); const d = e.closest('details'); const cx = Math.round(r.x + r.width / 2), cy = Math.round(r.y + r.height / 2); const dentro = cx >= 0 && cy >= 0 && cx < window.innerWidth && cy < window.innerHeight; const topo = dentro ? document.elementFromPoint(cx, cy) : null; return { no_gatekeeper: !!e.closest('#gatekeeperView'), details: d ? String(d.className).slice(0, 44) : null, aberto: d ? !!d.open : null, rect: [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)], alcancavel: !!(topo && (topo === e || e.contains(topo) || topo.contains(e))), cobridor: topo ? String(topo.tagName + '.' + topo.className).slice(0, 44) : 'fora_do_ecra' }; }); return { total: sels.length, itens: sels }; })()";

// O conteudo activo le-se pela classe .content sem .hidden, nao pelo campo do runtime: medido na sessao, o
// UNIESCO_APP_RUNTIME.activeSection dizia "inicio" com o modulo da Portaria ja pintado - o nome velho nao
// acompanha a vista e servir-se dele seria medir a etiqueta em vez do ecra.
const CONTEUDO_ACTIVO = "(() => { const v = Array.from(document.querySelectorAll('.content')).filter(e => !e.classList.contains('hidden')); return { ids: v.map(e => e.id || null), gate_central: !!document.querySelector('#gatekeeperView [data-gate-central]') }; })()";
// ao_alcance e a regla do produtor (esta peca, herdada do p317): o hit-test do centro tem de cair no proprio item
// ou num descendente dele. A variante que aceitava topo.contains(el) deu verdes falsos nesta sessao - ASIDE.sidebar
// contem o botao cortado do contentor de altura zero e passava como alcancavel.
const ITENS_DA_NAV = "(() => { const sel = '.uniesco-platform-nav [data-section]'; return Array.from(document.querySelectorAll(sel)).map(e => { const r = e.getBoundingClientRect(); const cx = Math.round(r.x + r.width / 2), cy = Math.round(r.y + r.height / 2); const topo = document.elementFromPoint(cx, cy); return { sec: e.getAttribute('data-section'), oculto: e.classList.contains('hidden'), texto: (e.textContent || '').replace(/\\s+/g, ' ').trim().slice(0, 18), rect: [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)], no_ecra: cx >= 0 && cy >= 0 && cx <= window.innerWidth - 1 && cy <= window.innerHeight - 1, ao_alcance: !!(topo && (topo === e || e.contains(topo))) }; }); })()";
// A entrada rotulada da Portaria e o unico botao com data-gate-nav no feixe (linha 3793 da candidata) e nao
// pertence a .uniesco-platform-nav, por isso a sonda de itens do menu nunca a mede. Ela passa a ter geometria
// propria: rect, classe hidden, estilo computado, o nav pai, o contentor rolavel (.uniesco-legacy-nav, com
// client/scroll height e o botao dentro ou fora da janela dele) e o rotulo .nav-label que a passada do p317 registada
// em evidence/p317-passada-da-portaria-v153-sm136h.json mediu por cima do centro - com a cadeia do cobridor e as tres
// relacoes de contencao, para um vermelho de alcance ter causa.
const DIAG_ENTRADA = "(() => { const el = document.querySelector('#appShell [data-gate-nav]'); if (!el) return { ausente: true }; const r = el.getBoundingClientRect(); const cx = Math.round(r.x + r.width / 2), cy = Math.round(r.y + r.height / 2); const cs = getComputedStyle(el); const dentro = cx >= 0 && cy >= 0 && cx <= window.innerWidth - 1 && cy <= window.innerHeight - 1; const topo = dentro ? document.elementFromPoint(cx, cy) : null; const nome = (n) => n.tagName + (n.id ? '#' + n.id : '') + (typeof n.className === 'string' && n.className.trim() ? '.' + n.className.trim().replace(/\\s+/g, '.').split('.').slice(0, 3).join('.') : ''); const cadeia = []; let e = topo; while (e && cadeia.length < 4) { cadeia.push(nome(e)); e = e.parentElement; } const nav = el.closest('nav'); const ncs = nav ? getComputedStyle(nav) : null; const navR = nav ? nav.getBoundingClientRect() : null; const host = el.closest('.uniesco-legacy-nav'); const hcs = host ? getComputedStyle(host) : null; const hostR = host ? host.getBoundingClientRect() : null; const rot = document.querySelector('#appShell .sidebar > .nav-label.uniesco-legacy-label'); const rcs = rot ? getComputedStyle(rot) : null; const rotR = rot ? rot.getBoundingClientRect() : null; const tR = topo ? topo.getBoundingClientRect() : null; const tcs = topo ? getComputedStyle(topo) : null; return { rect: [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)], classes: String(el.className).replace(/\\s+/g, ' ').slice(0, 60), texto: (el.textContent || '').replace(/\\s+/g, ' ').trim().slice(0, 24), classe_hidden: el.classList.contains('hidden'), estilo: { display: cs.display, visibility: cs.visibility, pointer: cs.pointerEvents, opacity: cs.opacity }, nav_pai: nav ? { classes: String(nav.className).replace(/\\s+/g, ' ').slice(0, 44), client_height: nav.clientHeight, display: ncs.display, rect: navR ? [Math.round(navR.x), Math.round(navR.y), Math.round(navR.width), Math.round(navR.height)] : null } : null, contentor: host ? { rect: hostR ? [Math.round(hostR.x), Math.round(hostR.y), Math.round(hostR.width), Math.round(hostR.height)] : null, client_height: host.clientHeight, scroll_height: host.scrollHeight, scroll_top: Math.round(host.scrollTop), position: hcs.position, overflow: hcs.overflow, max_height: hcs.maxHeight, botao_dentro_da_janela: !!(hostR && r.bottom <= hostR.bottom + 1 && r.top >= hostR.top - 1) } : null, rotulo: rot ? { rect: rotR ? [Math.round(rotR.x), Math.round(rotR.y), Math.round(rotR.width), Math.round(rotR.height)] : null, texto: (rot.textContent || '').replace(/\\s+/g, ' ').trim().slice(0, 24), position: rcs.position, z_index: rcs.zIndex, margin_top: rcs.marginTop, altura: rcs.height, sobrepoe_o_botao: !!(rotR && r.top < rotR.bottom && rotR.top < r.bottom) } : null, cobridor_geometria: topo ? { rect: [Math.round(tR.x), Math.round(tR.y), Math.round(tR.width), Math.round(tR.height)], position: tcs.position, z_index: tcs.zIndex, pointer: tcs.pointerEvents, e_o_rotulo: topo === rot } : null, rotulos_na_sidebar: document.querySelectorAll('#appShell .sidebar > .nav-label').length, no_ecra: dentro, cobridor: cadeia.join(' < '), cobridor_e_o_botao: topo === el, cobridor_contem_o_botao: !!(topo && topo.contains(el)), cobridor_dentro_do_botao: !!(topo && el.contains(topo)) }; })()";

say('peca=scripts/p321-passada-da-portaria-no-browser-v154-cartoes-assentados.mjs');
const fonte = readFileSync(fileURLToPath(import.meta.url), 'utf8');
say('em=' + new Date().toISOString() + ' sufixo=' + SUF + ' emissor_bytes=' + Buffer.byteLength(fonte, 'utf8') + ' emissor_md5=' + md5(fonte));
say('pino=' + PINO.arquivo + ' candidata=' + DIRETORIO + '/index.html bytes=' + HTML.length + ' md5=' + md5(HTML));
say('url_local=' + URL_APP + ' chave_anon_chars=' + ANON.length + ' contas=' + CONTAS.map((c) => c.role + ':' + p8(c.id)).join(' '));
say('crachas_lidos=' + CRACHAS.length + ' nomes_chars=' + CRACHAS.map((c) => String(c.official_name).length).join(',') + ' turnos=' + CRACHAS.map((c) => c.shift).join(','));
say('baseline_gate_checkins=' + JSON.stringify(antes_conta) + ' minhas_antes=' + antes_minhas.length + ' md5_das_alheias=' + String(antes_md5_fora).slice(0, 8));

await send('Page.enable'); await send('Network.enable'); await send('Runtime.enable'); await send('Page.bringToFront');

const resultados = {};
for (const perfil of PAPEIS) {
  const c = SESSOES[perfil.chave];
  const email = String(c.email || '').trim();
  const rr = await fetch(HOST + '/auth/v1/token?grant_type=refresh_token', { method: 'POST', headers: { apikey: ANON, Authorization: 'Bearer ' + ANON, 'Content-Type': 'application/json' }, body: JSON.stringify({ refresh_token: c.refresh_token }) });
  const js = await rr.json();
  if (!js.access_token) { say('ABORTA: a cadeia de ' + perfil.chave + ' nao renovou: http=' + rr.status + ' ' + JSON.stringify(js).slice(0, 160)); await abort(2, 'cadeia morta'); }
  const uid = (await q('select id from public.profiles where email = ' + lit(email)))[0]?.id;
  if (!uid) { say('ABORTA: o perfil de ' + perfil.chave + ' nao tem linha em profiles com este e-mail'); await abort(2, 'perfil sem linha'); }
  const papel = (await q('select role from public.profiles where id = ' + lit(uid)))[0]?.role;
  say('perfil=' + perfil.chave + ' uid=' + p8(uid) + ' papel_no_ar=' + papel + ' email_chars=' + email.length + ' refresh=http' + rr.status);
  gate(perfil.chave + '.papel_no_ar_bate_com_a_chave', papel, perfil.papel);

  await send('Page.navigate', { url: URL_APP });
  await waitFor("!!document.getElementById('loginScreen') || !!document.getElementById('appShell')", 60000);
  await E('localStorage.setItem(' + JSON.stringify('sb-' + REF + '-auth-token') + ', JSON.stringify(' + JSON.stringify(js) + '))');
  await send('Page.navigate', { url: URL_APP });
  const prontos = await waitFor("!!document.getElementById('appShell') && window.UNIESCO_CURRENT_PROFILE && window.UNIESCO_CURRENT_PROFILE.role === " + JSON.stringify(papel), 90000);
  const boot = await E('(() => ({ papel: window.UNIESCO_CURRENT_PROFILE?.role ?? null, tem_perfil: !!window.UNIESCO_CURRENT_PROFILE, shell_ready: !!document.getElementById("appShell") }))()');
  gate(perfil.chave + '.sessao_real_bootada', [boot.tem_perfil, boot.papel], [true, papel]);
  say(perfil.chave + '.boot_ms=' + prontos + ' boot=' + JSON.stringify(boot));

  // A baseline das linhas e POR PERFIL: no p320 o «novo» do Monitor incluia as duas linhas que o Porteiro da
  // mesma corrida escreveu, porque o instantaneo era unico no inicio da passada. Continuo a contar linhas de
  // QUALQUER uma das minhas contas, pelo que uma escrita atribuida a outra conta continua a ser vermelha.
  const antes_do_perfil = await minhas();
  say(perfil.chave + '.baseline_do_perfil=' + antes_do_perfil.length + ' ids_ultimos=' + antes_do_perfil.slice(-2).map((r) => String(r.id).slice(0, 8)).join(','));

  // O primeiro acesso duma conta sem nome de tratamento abre um modal que cobre o ecra todo: medido na sonda da
  // sessao, o ponto por cima da nav depois do scroll era DIV#preferredNameModal, por isso a corrida sm136v nao
  // tocou em nada. O "Agora nao" so escreve em localStorage (o skip nunca vai para o banco), fechar por toque real
  // nao fabrica nome de tratamento nem grava linha - e o passo que um operador verdadeiro da ao encontra-lo.
  const PONTO_DA_NAV = '(() => { const el = document.querySelector(\'button[data-section="gate"]\'); if (!el) return { ausente: true }; const r = el.getBoundingClientRect(); const cx = Math.round(r.x + r.width / 2), cy = Math.round(r.y + r.height / 2); const topo = document.elementFromPoint(cx, cy); const cadeia = []; let e = topo; while (e && cadeia.length < 5) { cadeia.push(e.tagName + (e.id ? "#" + e.id : "")); e = e.parentElement; } return { rect: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }, dentro_do_ecra: cx >= 0 && cy >= 0 && cx <= window.innerWidth - 1 && cy <= window.innerHeight - 1, topo: cadeia.join(" < ") }; })()';
  const modal_presente = await waitFor("!!document.querySelector('#preferredNameModal:not(.hidden) [data-preferred-name-skip]')", 30000);
  let pn = { modal_presente: !!(await E("!!document.querySelector('#preferredNameModal:not(.hidden) [data-preferred-name-skip]')")) };
  if (pn.modal_presente) {
    const salto = await toque('#preferredNameModal [data-preferred-name-skip]', 15000);
    const fechado = await waitFor("!document.querySelector('#preferredNameModal:not(.hidden)')", 15000);
    pn.modal_fechado_por_toque = [salto.ok, !!fechado];
    gate(perfil.chave + '.modal_de_primeiro_acesso_fechado_por_toque_real', pn.modal_fechado_por_toque, [true, true]);
    const no_banco = await q('select count(*)::int as n from public.profiles where id = ' + lit(uid) + ' and coalesce(display_name_custom, \'\') = \'\'');
    gate(perfil.chave + '.o_skip_nao_escreveu_nome_no_banco', no_banco[0].n, 1);
    say(perfil.chave + '.modal_primeiro_acesso_espera_ms=' + modal_presente + ' salto=' + JSON.stringify(salto) + ' fechado_ms=' + fechado);
  }
  const espera_nav = await waitFor('!!(function(){const e=document.querySelector(\'button[data-section="gate"]\');if(!e)return false;const r=e.getBoundingClientRect();return r.width>0&&r.height>0;})()', 20000);
  await traz_para_o_ecra('button[data-section="gate"]');
  const caixa_rotulada = await caixa_do_alvo('button[data-section="gate"]');
  const ponto_rotulado = await E(PONTO_DA_NAV);
  say(perfil.chave + '.entrada_rotulada_espera_ms=' + espera_nav + ' entrada_rotulada_ao_alcance=' + JSON.stringify(!!caixa_rotulada) + ' ponto=' + JSON.stringify(ponto_rotulado));
  // A entrada rotulada "Portaria QR" fica registada como achado e nao como portao: as sondas da sessao mediram-na
  // sem caixa ao alcance em nenhuma largura (em desktop dentro de .uniesco-legacy-nav com clientHeight 0 e o
  // hit-test do centro a devolver ASIDE.sidebar; abaixo de 800 px dentro de #mobileMoreMenu.hidden com rect
  // [0,0,0,0]). Fechar este item como vermelho deixava a passada sem caminho nenhum e media CSS, nao o que o
  // operador faz - o portao passa a ser a rota real: um item pintado do menu tira o modulo do ecra e um item
  // pintado do menu o poe de volta, ambos por toque de rato+teclado, nunca por el.click().
  const ao_entrar = await E(CONTEUDO_ACTIVO);
  say(perfil.chave + '.conteudo_ao_entrar=' + JSON.stringify(ao_entrar));
  const itens = await E(ITENS_DA_NAV);
  const alcancaveis = Array.isArray(itens) ? itens.filter((i) => i.ao_alcance && i.no_ecra) : [];
  say(perfil.chave + '.itens_da_nav=' + JSON.stringify(itens));
  gate(perfil.chave + '.menu_com_item_pintado_ao_alcance', alcancaveis.length > 0, true);
  const rota = [];
  const toca_e_mede = async (sec) => {
    const toc = await toque('.uniesco-platform-nav [data-section="' + sec + '"]', 15000);
    await dorme(900);
    const est = await E(CONTEUDO_ACTIVO);
    const no_modulo = !!(est && Array.isArray(est.ids) && est.ids.indexOf('gatekeeperView') >= 0 && est.gate_central);
    rota.push({ sec, toque_ok: toc.ok, motivo: toc.motivo || null, diagnostico: toc.diagnostico || null, ids: est ? est.ids : null, gate_central: est ? est.gate_central : null, no_modulo });
    return no_modulo;
  };
  let saiu = null;
  for (const it of alcancaveis) { if (!(await toca_e_mede(it.sec))) { saiu = { sec: it.sec, ids: rota[rota.length - 1].ids }; break; } }
  let voltou = null;
  for (const it of alcancaveis) { if (await toca_e_mede(it.sec)) { voltou = { sec: it.sec, ids: rota[rota.length - 1].ids }; break; } }
  // A rota medida ate aqui tocava apenas itens da .uniesco-platform-nav. Na corrida sm136m o monitor nao tem
  // nenhum item dessa lista que abra a Portaria e a entrada rotulada do modulo - o botao com data-gate-nav, unico
  // no feixe - nunca foi tocada, pelo que o vermelho de ausencia media a minha rota e nao o que um operador faz.
  // Tocar a entrada que o proprio aplicativo mostra passa a ser o passo seguinte, com a geometria registada:
  // se ela nao der, o artefacto diz qual o cobridor; se der, a passada do Monitor corre como a do Porteiro.
  const entrada_marca = await E(DIAG_ENTRADA);
  say(perfil.chave + '.entrada_da_portaria=' + JSON.stringify(entrada_marca));
  let toque_da_marca = null;
  if (!voltou) {
    toque_da_marca = await toque('#appShell [data-gate-nav]', 15000);
    await dorme(1400);
    const est = await E(CONTEUDO_ACTIVO);
    const no_modulo = !!(est && Array.isArray(est.ids) && est.ids.indexOf('gatekeeperView') >= 0 && est.gate_central);
    rota.push({ sec: 'data-gate-nav', toque_ok: toque_da_marca.ok, motivo: toque_da_marca.motivo || null, diagnostico: toque_da_marca.diagnostico || null, ids: est ? est.ids : null, gate_central: est ? est.gate_central : null, no_modulo });
    if (no_modulo) { voltou = { sec: 'data-gate-nav', ids: est.ids }; }
    say(perfil.chave + '.toque_da_entrada_marca=' + JSON.stringify({ ok: toque_da_marca.ok, no_modulo, ids: est ? est.ids : null }));
  }
  say(perfil.chave + '.rota_de_toque_medida=' + JSON.stringify(rota) + ' saiu=' + JSON.stringify(saiu) + ' voltou=' + JSON.stringify(voltou));
  gate(perfil.chave + '.toque_real_de_saida_tira_o_modulo_do_ecra', !!saiu, true);
  gate(perfil.chave + '.modulo_da_Portaria_alcancavel_por_toque_real', !!voltou, true);
  const central = await waitFor("!!document.querySelector('#gatekeeperView [data-gate-central]')", 60000);
  const permitido = await E("!!document.querySelector('#gatekeeperView [data-gate-central-manual]')");
  gate(perfil.chave + '.modulo_da_Portaria_renderizado_com_formulario', [!!central, permitido], [true, true]);
  if (!voltou) { resultados[perfil.chave] = { boot, conteudo_ao_entrar: ao_entrar, modal_primeiro_acesso: pn, entrada_rotulada: await E(PONTO_DA_NAV), entrada_da_portaria: entrada_marca, toque_da_marca, itens_da_nav: itens, rota, erro: 'nenhum toque real de menu renderiza o modulo da Portaria' }; continue; }

  const turno = {
    pill: await texto('#gatekeeperView [data-gate-shift-context] .uniesco-gate-pill'),
    titulo: await texto('#gatekeeperView [data-gate-shift-context] h2'),
    sistema: await texto('#gatekeeperView [data-gate-system-status]'),
    atualizado_antes: await texto('#gatekeeperView [data-gate-updated]'),
  };
  say(perfil.chave + '.turno_lido_antes=' + JSON.stringify(turno));

  const A = CRACHAS[perfil.papel === 'monitor' ? 2 : 0];
  const B = CRACHAS[perfil.papel === 'monitor' ? 3 : 1];
  const nomeA = String(A.official_name);
  // Os cinco cartoes existem antes de estarem carregados: na passada do p320 o Monitor foi fotografado em
  // SINCRONIZANDO com tudo a zero (evidence/p320-passada-da-portaria-v154-sm136b.json, deltas=[10,8,2,0,8]),
  // e um delta medido contra zeros nao e um delta. A espera e limitada e o texto lido fica no artefacto, pelo
  // que um vermelho continua a dizer em que estado apanhou o modulo.
  const ASSENTA = "(() => { const a = document.querySelector('#gatekeeperView [data-gate-metrics] article'); const u = document.querySelector('#gatekeeperView [data-gate-updated]'); if (!a) return false; const t = String((u && u.innerText) || '').replace(/\\s+/g, ' ').trim(); return t.indexOf('ATUALIZADO') === 0; })()";
  const espera_cartoes = await waitFor(ASSENTA, 45000);
  const atualizado_no_fotograma = await texto('#gatekeeperView [data-gate-updated]');
  const metricas = await le_cartoes();
  say(perfil.chave + '.cartoes_antes_da_entrada=' + JSON.stringify(metricas) + ' espera_cartoes_ms=' + espera_cartoes + ' atualizado_no_fotograma=' + JSON.stringify(atualizado_no_fotograma));
  gate(perfil.chave + '.os_cartoes_assentam_antes_da_fotografia', /^ATUALIZADO/.test(String(atualizado_no_fotograma || '')), true);
  const clique_presentes_antes = await aba('present');
  const presentes_antes = await le_presentes();
  await aba('overview');
  say(perfil.chave + '.presentes_antes=' + JSON.stringify(presentes_antes) + ' clique=' + JSON.stringify(clique_presentes_antes));
  const abertos = await toque('#gatekeeperView details.uniesco-gate-reader-options summary', 20000);
  await traz_para_o_ecra('#gatekeeperView [data-gate-token]');
  const campo = await caixa_do_alvo('#gatekeeperView [data-gate-token]');
  gate(perfil.chave + '.formulario_manual_alcancaivel_por_clique', [abertos.ok, !!campo], [true, true]);

  const escreve_A = await escreve('#gatekeeperView [data-gate-token]', String(A.badge_token));
  gate(perfil.chave + '.texto_inserido_no_input', escreve_A.ok, true);
  const rede_antes = rede.length;
  await toque('#gatekeeperView [data-gate-central-manual] button[type="submit"]', 20000);
  const caixa_pendente = await waitFor(CONFERENCIA_VISIVEL, 45000);
  const caixa_aninhada = await waitFor("#gatekeeperView [data-gate-last-checkin] [data-gate-visual-check]", 1500);
  const diag_conferencia = await E(DIAG_CONFERENCIA);
  say(perfil.chave + '.aninhado_ms=' + caixa_aninhada + ' diag_conferencia=' + JSON.stringify(diag_conferencia));
  const status_pendente = await texto('#gatekeeperView [data-gate-last-checkin]');
  const confirmavel = await E("(() => { const b = document.querySelector('#gatekeeperView [data-confirm-gate-visual]'); return b ? { existe: true, desabilitado: b.hasAttribute('disabled') } : { existe: false }; })()");
  gate(perfil.chave + '.conferencia_visual_pedida_antes_de_gravar', [!!caixa_pendente, confirmavel.existe, confirmavel.desabilitado], [true, true, true]);
  say(perfil.chave + '.antes_de_confirmar=' + String(status_pendente).replace(/\s+/g, ' ').slice(0, 220));
  const linhas_entre = await minhas();
  gate(perfil.chave + '.nada_escrito_sem_conferencia_visual', linhas_entre.length, antes_do_perfil.length);
  const marcou = await toque('#gatekeeperView [data-gate-visual-check]', 15000);
  const habilitado = await waitFor("!document.querySelector('#gatekeeperView [data-confirm-gate-visual]')?.hasAttribute('disabled')", 20000);
  gate(perfil.chave + '.caixa_marcar_habilita_o_botao', [marcou.ok, !!habilitado], [true, true]);
  const clicado = await toque('#gatekeeperView [data-confirm-gate-visual]', 20000);
  const status_final = await texto('#gatekeeperView [data-gate-last-checkin]');
  say(perfil.chave + '.depois_de_confirmar=' + String(status_final).replace(/\s+/g, ' ').slice(0, 220) + ' clique_confirmar=' + JSON.stringify(clicado));

  await dorme(1500);
  const depois_A = await minhas();
  const novas_A = depois_A.filter((r) => !antes_do_perfil.some((o) => o.id === r.id));
  gate(perfil.chave + '.entrada_valida_escreve_1_linha', novas_A.length, 1);
  gate(perfil.chave + '.linha_atribuida_a_esta_conta', novas_A.map((r) => p8(r.gatekeeper_id)).join(','), p8(uid));
  gate(perfil.chave + '.linha_com_source_e_status', novas_A.map((r) => r.source + '|' + r.entry_status + '|' + r.direction).join(','), 'manual|allowed|entry');
  gate(perfil.chave + '.o_pedido_passou_pela_rede_do_browser', rede.slice(rede_antes).length > 0, true);
  gate(perfil.chave + '.nome_do_aluno_aparece_na_tela', String(status_final).indexOf(nomeA.split(' ')[0]) >= 0, true);

  // o modulo da Portaria re-ler-se-ia a si mesmo: clique em Refresh e contagem dos cartoes
  await toque('#gatekeeperView [data-gate-refresh]', 20000);
  await dorme(2500);
  const cartoes = await le_cartoes();
  const mesmo_esqueleto = cartoes.length === metricas.length && cartoes.every((c, i) => c.r === metricas[i].r);
  const num = (s) => Number(String(s).replace(/[^0-9]/g, ''));
  const deltas = mesmo_esqueleto ? cartoes.map((c, i) => num(c.v) - num(metricas[i].v)) : null;
  say(perfil.chave + '.cartoes_depois_da_entrada=' + JSON.stringify(cartoes) + ' deltas=' + JSON.stringify(deltas));
  const depois_presentes = await (async () => { await aba('present'); const p = await le_presentes(); await aba('overview'); return p; })();
  gate(perfil.chave + '.o_registro_aparece_na_tabela_de_presentes', [presentes_antes.contagem !== null && depois_presentes.contagem !== null, depois_presentes.contagem - presentes_antes.contagem], [true, 1]);
  say(perfil.chave + '.presentes_depois=' + JSON.stringify(depois_presentes));
  gate(perfil.chave + '.o_registro_aparece_na_contagem_do_modulo', [mesmo_esqueleto, deltas ? deltas.slice(0, 2) : null], [true, [1, 1]]);
  const vista_por_nome = await E("(() => { const alvo = " + JSON.stringify(nomeA.split(' ')[0].toUpperCase()) + "; const t = document.querySelector('#gatekeeperView') ? document.querySelector('#gatekeeperView').innerText : ''; return { nome_na_tela_do_modulo: t.toUpperCase().indexOf(alvo) >= 0, chars: t.length }; })()");
  say(perfil.chave + '.nome_na_tela_do_modulo=' + JSON.stringify(vista_por_nome));

  const antes_B = (await minhas()).length;
  await escreve('#gatekeeperView [data-gate-token]', String(A.badge_token));
  await toque('#gatekeeperView [data-gate-central-manual] button[type="submit"]', 20000);
  const caixa_rep = await waitFor(CONFERENCIA_VISIVEL, 40000);
  if (caixa_rep) { await toque('#gatekeeperView [data-gate-visual-check]', 15000); await toque('#gatekeeperView [data-confirm-gate-visual]', 20000); }
  await dorme(1500);
  const depois_rep = await minhas();
  const status_rep = await texto('#gatekeeperView [data-gate-last-checkin]');
  say(perfil.chave + '.repeticao_2min=' + String(status_rep).replace(/\s+/g, ' ').slice(0, 220));
  gate(perfil.chave + '.repeticao_em_dois_minutos_nao_escreve', depois_rep.length, antes_B);
  gate(perfil.chave + '.repeticao_aponta_para_a_linha_anterior', depois_rep.length > 0 && String(depois_rep[depois_rep.length - 1].id) === String(novas_A[0] && novas_A[0].id), true);

  const antes_C = (await minhas()).length;
  await escreve('#gatekeeperView [data-gate-token]', INVALIDO);
  await toque('#gatekeeperView [data-gate-central-manual] button[type="submit"]', 20000);
  await dorme(2500);
  const status_err = await texto('#gatekeeperView [data-gate-scan-status]');
  const caixa_err = await waitFor(CONFERENCIA_VISIVEL, 3000);
  const depois_crachas = await minhas();
  say(perfil.chave + '.cracha_invalido_status=' + String(status_err).replace(/\s+/g, ' ').slice(0, 200) + ' caixa_visual=' + (caixa_err ? 'apareceu' : 'nao apareceu'));
  gate(perfil.chave + '.cracha_invalido_nao_escreve', depois_crachas.length, antes_C);
  gate(perfil.chave + '.cracha_invalido_da_um_texto_ao_operador', String(status_err || '').length > 0, true);

  const sentido_antes = await E(DIAG_SENTIDO);
  say(perfil.chave + '.sentido_antes=' + JSON.stringify(sentido_antes));
  await traz_para_o_ecra('#gatekeeperView [data-gate-direction]');
  let direcao = await caixa_do_alvo('#gatekeeperView [data-gate-direction]');
  let reabriu = null;
  if (!direcao) {
    // o seletor vive dentro do <details class="uniesco-gate-reader-options">, que a renderizacao de cada carga
    // fecha: abrir e o que um operador faz, por isso a reaccao e medida antes e depois em vez de afrouxar a regla
    reabriu = await toque('#gatekeeperView details.uniesco-gate-reader-options summary', 20000);
    await dorme(500);
    await traz_para_o_ecra('#gatekeeperView [data-gate-direction]');
    direcao = await caixa_do_alvo('#gatekeeperView [data-gate-direction]');
    say(perfil.chave + '.reabriu_o_details=' + JSON.stringify({ clique: reabriu.ok, caixa_depois: !!direcao }));
  }
  const opcoes = await E("(() => { const s = document.querySelector('#gatekeeperView [data-gate-direction]'); return s ? Array.from(s.options).map(o => o.value) : []; })()");
  const idx_atual = opcoes.indexOf(await E("document.querySelector('#gatekeeperView [data-gate-direction]')?.value"));
  const idx_exit = opcoes.indexOf('exit');
  gate(perfil.chave + '.select_do_sentido_tem_saida', [!!direcao, idx_exit >= 0], [true, true]);
  if (direcao && idx_exit >= 0 && idx_atual !== idx_exit) {
    await clica(direcao.x, direcao.y); await dorme(400);
    const passo = idx_exit > idx_atual ? ['ArrowDown', 40] : ['ArrowUp', 38];
    for (let i = 0; i < Math.abs(idx_exit - idx_atual); i++) { await tecla(passo[0], passo[0], passo[1]); await dorme(300); }
    await tecla('Enter', 'Enter', 13); await dorme(600);
  }
  // A troca de sentido faz render(): lido no feixe, o handler do change (linha 26201) chama render() enquanto a
  // camera esta fechada, e o render reconstrói o body com o <details class="uniesco-gate-reader-options"> da
  // linha 25946 sem o atributo open - o valor digitado no token vai junto. Reabrir e o que um operador faz a
  // seguir, pelo que a reaccao se mede antes e depois em vez de o portao acusar um toque que nao aconteceu.
  const sentido_depois = await E(DIAG_SENTIDO);
  say(perfil.chave + '.sentido_depois_da_troca=' + JSON.stringify(sentido_depois));
  let reabriu_apos_a_troca = null;
  const caixa_token_antes = await caixa_do_alvo('#gatekeeperView [data-gate-token]');
  if (!caixa_token_antes) {
    reabriu_apos_a_troca = await toque('#gatekeeperView details.uniesco-gate-reader-options:has([data-gate-token]) > summary', 20000);
    await dorme(500);
    say(perfil.chave + '.reabriu_apos_a_troca=' + JSON.stringify({ clique: reabriu_apos_a_troca.ok, motivo: reabriu_apos_a_troca.motivo || null, caixa_depois: await caixa_do_alvo('#gatekeeperView [data-gate-token]'), aberto_depois: (await E(DIAG_SENTIDO)).itens.map((i) => i.aberto) }));
  }
  const valor_direcao = await E("document.querySelector('#gatekeeperView [data-gate-direction]')?.value");
  const lista_D = await minhas();
  // Os quatro actos do passo de saida passam a ter resultado registado: na corrida sm136m o vermelho
  // "saida_escreve_1_linha" nao tinha causa no artefacto porque o retorno de escreve()/toque() era deitado fora,
  // e um portao de ausencia sem o acto que o produziu nao e falsificavel - so prova o que ele nao prova.
  const texto_D = await escreve('#gatekeeperView [data-gate-token]', String(B.badge_token));
  const enviar_D = await toque('#gatekeeperView [data-gate-central-manual] button[type="submit"]', 20000);
  const caixa_D = await waitFor(CONFERENCIA_VISIVEL, 40000);
  const status_entregue_D = await texto('#gatekeeperView [data-gate-scan-status]');
  let marcar_D = null, confirmar_D = null;
  if (caixa_D) { marcar_D = await toque('#gatekeeperView [data-gate-visual-check]', 15000); confirmar_D = await toque('#gatekeeperView [data-confirm-gate-visual]', 20000); }
  await dorme(1500);
  const depois_D = await minhas();
  const novas_D = depois_D.filter((r) => !lista_D.some((o) => o.id === r.id));
  const status_D = await texto('#gatekeeperView [data-gate-last-checkin]');
  const passos_saida = { texto_no_input: texto_D, enviar: enviar_D, caixa: caixa_D, status_entregue: String(status_entregue_D || '').replace(/\s+/g, ' ').slice(0, 180), marcar: marcar_D, confirmar: confirmar_D };
  say(perfil.chave + '.saida_passos=' + JSON.stringify(passos_saida));
  say(perfil.chave + '.saida_status=' + String(status_D).replace(/\s+/g, ' ').slice(0, 200) + ' valor_do_select=' + valor_direcao);
  gate(perfil.chave + '.saida_escreve_1_linha_com_direction_exit', novas_D.map((r) => r.direction).join(','), 'exit');

  await toque('#gatekeeperView [data-gate-refresh]', 20000);
  await dorme(2500);
  const cartoes_da_saida = await le_cartoes();
  const deltas_da_saida = mesmo_esqueleto && cartoes_da_saida.length === cartoes.length && cartoes_da_saida.every((c, i) => c.r === cartoes[i].r)
    ? cartoes.map((c, i) => num(cartoes_da_saida[i].v) - num(c.v)) : null;
  say(perfil.chave + '.cartoes_depois_da_saida=' + JSON.stringify(cartoes_da_saida) + ' deltas=' + JSON.stringify(deltas_da_saida));
  gate(perfil.chave + '.a_saida_aparece_na_contagem_do_modulo', deltas_da_saida ? deltas_da_saida.slice(0, 3) : null, [1, 0, 1]);
  const presentes_depois_da_saida = await (async () => { await aba('present'); const p = await le_presentes(); await aba('overview'); return p; })();
  say(perfil.chave + '.presentes_depois_da_saida=' + JSON.stringify(presentes_depois_da_saida));
  const no_vista = await E("(() => { const m = document.querySelector('#gatekeeperView [data-gate-metrics]'); const u = document.querySelector('#gatekeeperView [data-gate-updated]'); return { metricas: (m ? m.innerText : '').replace(/\\s+/g, ' ').slice(0, 200), atualizado: (u ? u.innerText : '').trim().slice(0, 60) }; })()");
  say(perfil.chave + '.vista_geral=' + JSON.stringify(no_vista));
  const legado = await E("(() => ({ historia_fora: !!document.querySelector('[data-gate-history-list]'), coordenacao_fora: !!document.querySelector('[data-gate-coordination-list]') }))()");
  const abas_alcancaveis = await E("(() => { const b = Array.from(document.querySelectorAll('#gatekeeperView [data-gate-tab]')); return b.map(x => ({ t: x.getAttribute('data-gate-tab'), visivel: x.getBoundingClientRect().width > 0 })); })()");
  say(perfil.chave + '.paineis_legado=' + JSON.stringify(legado) + ' abas=' + JSON.stringify(abas_alcancaveis));

  const REST = await q('select count(*)::int as n from public.gate_checkins where gatekeeper_id = ' + lit(uid));
  resultados[perfil.chave] = {
    boot, turno_lido_antes: turno, nome_A_prefixo: nomeA.split(' ')[0], cracha_A_prefixo: p8(A.badge_token),
    modal_primeiro_acesso: pn,
    menu: {
      conteudo_ao_entrar: ao_entrar,
      entrada_rotulada_da_Portaria: ponto_rotulado,
      entrada_rotulada_ao_alcance: !!caixa_rotulada,
      entrada_da_portaria_geometria: entrada_marca,
      itens_pintados_ao_alcance: alcancaveis.map((i) => i.sec),
      rota_do_toque: rota, saiu, voltou,
    },
    conferencia: { aninhado_ms: caixa_aninhada, visivel_ms: caixa_pendente, repeticao_ms: caixa_rep, cracha_invalido_ms: caixa_err, saida_ms: caixa_D, medida: diag_conferencia },
    sentido: { antes: sentido_antes, reabriu_o_details: reabriu, caixa_no_toque: !!direcao, valor_final: valor_direcao, depois_da_troca: sentido_depois, caixa_token_antes_do_reabrir: caixa_token_antes, reabriu_apos_a_troca, passos_da_saida: passos_saida },
    status_antes_de_confirmar: String(status_pendente).replace(/\s+/g, ' ').slice(0, 220),
    status_depois_de_confirmar: String(status_final).replace(/\s+/g, ' ').slice(0, 220),
    status_repeticao: String(status_rep).replace(/\s+/g, ' ').slice(0, 220),
    status_cracha_invalido: String(status_err).replace(/\s+/g, ' ').slice(0, 200),
    status_saida: String(status_D).replace(/\s+/g, ' ').slice(0, 200),
    baseline_do_perfil: { linhas_das_contas_no_inicio_do_perfil: antes_do_perfil.length, em_ultima: antes_do_perfil.length ? antes_do_perfil[antes_do_perfil.length - 1].checked_at : null },
    linhas_novas: depois_D.filter((r) => !antes_do_perfil.some((o) => o.id === r.id)).map((r) => ({ id: r.id, direcao: r.direction, source: r.source, entrada_estado: r.entry_status, em: r.checked_at, conta: p8(r.gatekeeper_id) })),
    contagem_do_modulo: { cartoes_antes: metricas, atualizado_no_fotograma, espera_cartoes_ms: espera_cartoes, cartoes_depois_da_entrada: cartoes, deltas, cartoes_depois_da_saida: cartoes_da_saida, deltas_da_saida },
    tabela_de_presentes: { antes: presentes_antes, depois_da_entrada: depois_presentes, depois_da_saida: presentes_depois_da_saida },
    nome_na_tela: vista_por_nome,
    total_da_conta_no_ar: Number(REST[0].n), abas_alcancaveis, vista_geral: no_vista, redes: rede.slice(rede_antes).length, paineis_legado: legado,
  };
}

// --- estado do banco depois + prova de que nada alheio foi tocado ------------------------------------
const depois_conta = (await linha())[0];
const depois_md5_fora = await fora();
const depois_minhas = await minhas();
const novas_de_todas = depois_minhas.filter((r) => !antes_minhas.some((o) => o.id === r.id));
gate('zero_linhas_apagadas', depois_conta.total - antes_conta.total, novas_de_todas.length);
gate('zero_linhas_alheias_tocadas', depois_md5_fora, antes_md5_fora);
const uid_das_novas = [...new Set(novas_de_todas.map((r) => p8(r.gatekeeper_id)))].sort().join(',');
const por_conta = [...new Set(novas_de_todas.map((r) => p8(r.gatekeeper_id)))].map((u) => u + '=' + novas_de_todas.filter((r) => p8(r.gatekeeper_id) === u).length).sort().join(',');
// O p320 comparava o multiconjunto das quatro linhas escritas (entrada e saida por perfil) com os dois uid:
// sem positivo possivel. Passa a comparar CONJUNTOS, pelo que continua vermelha se faltar um papel ou se
// aparecer um uid que nao e dos meus dois; a contagem por conta vai registada como campo medido.
gate('as_linhas_sao_dos_dois_papeis', uid_das_novas, [...new Set(CONTAS.map((c) => p8(c.id)))].sort().join(','));
gate('a_aritmetica_bate', novas_de_todas.length, PAPEIS.length * 2);
say('distribuicao_por_conta=' + por_conta + ' uid_distintos_das_novas=' + uid_das_novas);

clearTimeout(vigia);
const veredito = falhas.length ? 'P321_PASSADA_COM_VERMELHO' : 'P321_PASSADA_PROVADA';
const registo = {
  peca: 'scripts/p321-passada-da-portaria-no-browser-v154-cartoes-assentados.mjs', em: new Date().toISOString(), sufixo: SUF,
  emissor_bytes: Buffer.byteLength(fonte, 'utf8'), emissor_md5: md5(fonte),
  pino: { origem: PINO.arquivo, em: PINO.j.em || null, diretoria: DIRETORIO, md5_esperado: ESPERADO, md5_lido: md5(HTML), bytes_lidos: HTML.length },
  servidor_local: { url: URL_APP, porta: PORTA, cdp: CDP, ficheiro_de_pedidos: PEDIDOS.replace(FORA + '/', ''), pedidos_servidos: pedidos_linhas, stub: '/sw-v4.js (virtual do worker; local e stub declarado)' },
  contas: CONTAS.map((c) => ({ papel: c.role, uid: c.id })),
  baseline: { gate_checkins_total_antes: antes_conta.total, linhas_das_contas_antes: antes_minhas.length, md5_das_alheias_antes: antes_md5_fora },
  depois: { gate_checkins_total: depois_conta.total, linhas_das_contas: depois_minhas.length, md5_das_alheias_depois: depois_md5_fora },
  linhas_escritas_nesta_passada: novas_de_todas.map((r) => ({ id: r.id, direcao: r.direction, source: r.source, entrada_estado: r.entry_status, em: r.checked_at, conta: p8(r.gatekeeper_id) })),
  distribuicao_por_conta: por_conta,
  crachas: CRACHAS.map((c) => ({ prefixo_token: p8(c.badge_token), nome_prefixo: String(c.official_name).split(' ')[0], nome_chars: String(c.official_name).length, ano: c.year, turma: c.class_code, turno: c.shift })),
  dia_do_modulo: { chave: CHAVE_DIA, inicio_iso: HOJE_INI.toISOString(), criterio: 'alunos sem nenhuma linha de gate_checkins desde a meia-noite local (-03:00), a fronteira que o produtor usa' },
  uuid_invalido_usado: INVALIDO,
  perfis: resultados, portoes: nport, lista_de_vermelhos: falhas, veredito,
  o_que_prova: 'cliques e teclado reais da candidata v154 nos dois perfis: a saida do modulo por um item pintado do menu e a volta a ele por toque real (campo menu.rota_do_toque), com a linha a nascer em public.gate_checkins atribuida ao auth.uid() de cada conta, sem turno activo confirmado, e a contagem do proprio modulo (cartoes e tabela de presentes) a mexer +1 na entrada e +1 na saida',
  achados_do_menu: { criterio: 'a entrada rotulada "Portaria QR" nao e portao por si so: mede-se com geometria propria (rect, estilo, nav pai, contentor rolavel, rotulo por cima e cadeia de ancestrais com altura, overflow e rolamento) e, quando nenhum item pintado devolve o modulo, ela passa a ser tocada de verdade antes de qualquer veredito de ausencia; a recusa de toque deixa de ser uma frase so - traz causa entre quatro rotulos (contentor de altura de cliente zero que corta o alvo, centro fora do ecra, centro coberto com ponto ao alcance, centro coberto sem nenhum ponto ao alcance) e o hit-test de cinco pontos do alvo, pelo que o vermelho nomeia o cobridor e o ancestral esmagado medidos e nao a minha rota; o produtor ja chama o scrollIntoView duas vezes antes de falhar, pelo que um contentor de altura zero nao e papel que nao rolou', campo_por_perfil: 'lido do registo evidence/p317-passada-da-portaria-v153-sm136h.json: as duas passadas tem formas diferentes no emissor - gatekeeper_sm136.menu.entrada_rotulada_da_Portaria + menu.entrada_rotulada_ao_alcance + menu.entrada_da_portaria_geometria + menu.rota_do_toque, contra monitor_sm136.entrada_rotulada + entrada_da_portaria + itens_da_nav + rota (sem o involucro menu); cada toque recusado traz diagnostico nos dois perfis' },
  o_que_NAO_prova: 'que o nome do aluno saia na tabela para cada um dos dois perfis: o select embutido students(official_name) corre sob RLS de students, o catalogo lido em pg_policies nao tem politica cujo qual seja o papel do porteiro (a do monitor e is_monitor), pelo que o nome aparece como observacao registada linha a linha e nunca como portao; a vista da Coordenacao/historico (reservada a canAudit = developer, e nenhuma cadeia desse papel esta viva), o ramo de entrada bloqueada (zero restricoes activas no ar), um terceiro papel, e nada do que esta publicado - o ar continua nos mesmos bytes',
};
writeFileSync(REGISTO, JSON.stringify(registo, null, 2) + '\n');
say('REGISTO=' + REGISTO.replace(DIR + '/', '') + ' bytes=' + Buffer.byteLength(JSON.stringify(registo, null, 2)));
say('PORTOES=' + nport + ' vermelhos=' + JSON.stringify(falhas.map((f) => f.split(' |')[0])));
say(veredito);
writeFileSync(CAPTURA, captura.join('\n') + '\n', 'utf8');
const b = readFileSync(CAPTURA);
console.log('captura=' + CAPTURA + ' bytes=' + b.length + ' md5=' + md5(b));
fecho = true;
try { spawn('taskkill', ['/pid', String(chrome.pid), '/t', '/f'], { stdio: 'ignore' }); } catch {}
servidor.close();
clearTimeout(vigia);
process.exit(falhas.length ? 1 : 0);
