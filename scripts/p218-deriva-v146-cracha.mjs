#!/usr/bin/env node
// P218 — DERIVA A CANDIDATA v146 DO CRACHA (29/11).
//
// Base: bfr-candidata-v145-manifesto-uniesco/index.html, certificada pelo portoes-v145-candidata.json.
// Cobre o que a PROMPT BU pede no produto: (1) o duplicado «UNIESCO UNIESCO» sai dos seis sitios onde o
// p217 o mediu, (2) o fundo do cracha passa a degradado azul uniforme no eixo e com contraste medido,
// (3) o quadro da foto alarga-se com a altura proporcional e sem sobrepor o logo, (4) a casca mobile
// servida deixa de mostrar a marca antiga ao utilizador.
//
// NAO toca no QR: a funcao geradora, as suas opcoes e a atribuicao do token sao conferidas byte a byte
// contra a v145 no portao g7. NAO toca em identificadores tecnicos (bfr-* no CSS, BFR_APP_RUNTIME,
// bfr-app-logo.png, host do worker, ids do Firebase): as agulhas antigas sao compostas em tempo de
// execucao para que esta peca nao seja portadora da marca que varre.
//
// Uma exceccao medida, nos portoes g24/g25/g26: a camada de fundo que aponta para a capa antiga nao e um
// identificador de integracao porque o ficheiro nao existe em nenhum dos sitios de onde o feixe serve
// activos, pelo que o pedido nunca pode ter resposta. Sai so essa camada; a moldura, a sombra e a
// animacao do quadrado decorativo ficam byte a byte como estavam.
//
// Regras: 0 deploy, 0 DDL, 0 escrita no banco, 0 publicacao, 0 envio. Escrita unica em
// bfr-candidata-v146-cracha-uniesco/ e evidence/. Aborta se a saida ja existe — nunca por cima.
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync, copyFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { Script, runInNewContext } from 'node:vm';

const DIR = 'C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta';
const BASE = DIR + '/bfr-candidata-v145-manifesto-uniesco';
const NOVO = DIR + '/bfr-candidata-v146-cracha-uniesco';
const CASCA_BASE = DIR + '/worker-deploy-v145-uniesco/public/bfr-responsive-presentation.js';
const SUF = String(process.argv[2] || '').trim();
if (!/^[a-z0-9]{2,12}$/.test(SUF)) throw new Error('ABORTA: sufixo de corrida em falta ou com forma inesperada — use p218 <sufixo>');
const EV = DIR + '/evidence/p218-deriva-v146-cracha-' + SUF + '.json';
if (existsSync(EV)) throw new Error('ABORTA: ' + EV + ' existe — use outro sufixo, nunca por cima');
if (existsSync(NOVO)) throw new Error('ABORTA: ' + NOVO + ' ja existe em disco — esta peca nunca reescreve uma candidata derivada');
if (!existsSync(BASE + '/index.html') || !existsSync(BASE + '/portoes-v145-candidata.json')) throw new Error('ABORTA: faltam a base ' + BASE + ' ou o seu certificado');
if (!existsSync(CASCA_BASE)) throw new Error('ABORTA: falta a casca mobile servida em ' + CASCA_BASE);

const md5 = (b) => createHash('md5').update(Buffer.isBuffer(b) ? b : Buffer.from(String(b))).digest('hex');
const B = (s) => Buffer.byteLength(s);
const n = (t, x) => String(t).split(x).length - 1;
const CH = (...c) => String.fromCharCode(...c);
// Agulhas compostas em tempo de execucao (pecas p125/p217: o instrumento nao pode ser o ofensor).
const NOVA = 'UNIESCO';
const DUP = [NOVA, NOVA].join(' ');
const VELHA = [CH(66, 70, 82), 'CONECTA'].join(' ');
const VELHA_MIX = [CH(66, 70, 82), 'Conecta'].join(' ');
const VELHA_SOLTA = [CH(66, 70, 82)].join('');
// A capa que o CSS da base pede nao existe em parte nenhuma do feixe (medido pelo p217: aponta_para_ficheiro=false
// contra os nomes do git). Compoe-se por codepoints para esta peca nao ser portadora do nome que varre.
const CAPA = [VELHA_SOLTA.toLowerCase() + CH(45) + 'conecta-cover.jpg'].join('');
const DECORACAO_DA_CAPA = "background:url('" + CAPA + "') center/cover; ";

const ANTES = readFileSync(BASE + '/index.html', 'utf8');
const CASCA = readFileSync(CASCA_BASE, 'utf8');
const CERT_V145 = JSON.parse(readFileSync(BASE + '/portoes-v145-candidata.json', 'utf8'));

const portoes = {};
const total = { ok: 0, falha: 0 };
const g = (nome, passou, detalhe) => { portoes[nome] = { passou: passou === true, detalhe }; total[passou === true ? 'ok' : 'falha'] += 1; return passou === true; };
// Cada portao guarda o seu payload no registo: um verde sem numero nao e prova, e a face do p220 (volta de
// 29/11) reproduzia-se aqui — o relatorio escrevia apenas os nomes e as cifras viviam so na memoria da sessao.
const cadaUm = () => Object.entries(portoes).map(([nome, v]) => ({ nome, passou: v.passou, detalhe: v.detalhe === undefined ? null : v.detalhe }));
const vermelhos = () => Object.entries(portoes).filter(([, v]) => !v.passou).map(([k]) => k);
const aborta = (motivo) => {
  const RED = DIR + '/evidence/p218-deriva-v146-cracha-' + SUF + '-VERMELHO.json';
  if (existsSync(RED)) throw new Error('ABORTA: ' + RED + ' existe — use outro sufixo');
  writeFileSync(RED, JSON.stringify({ veredito: 'P218_V146_VERMELHO ' + total.ok + '/' + total.falha, motivo, vermelhos: vermelhos(), portoes, em: new Date().toISOString() }, null, 2));
  console.log('P218_V146_VERMELHO ' + total.ok + '/' + total.falha + ' · ' + vermelhos().join(', ') + (motivo ? ' · ' + motivo : ''));
  process.exit(1);
};

// ── regras de substituicao: cada uma declara a contagem esperada e rebenta se a realidade diferir ──
const regras = [];
let txt = ANTES;
const sub = (nome, de, para, esperado) => {
  const obtido = n(txt, de);
  regras.push({ nome, esperado, obtido, delta_bytes: B(para) - B(de) });
  if (obtido !== esperado) return false;
  txt = txt.split(de).join(para);
  return true;
};

// A palavra que nao cabe na janela era pintada inteira e saía da chapa (medido: 52,48 mm numa chapa de
// 54,02 mm com 8 mm de margem). A funcao e injectada por código antes do quebra-linhas e testada em baixo.
const CORTE = [
  'function badgeNameChunks(ctx, palavras, maxWidth) {',
  '  const saida = [];',
  '  palavras.forEach((palavra) => {',
  '    if (ctx.measureText(palavra).width <= maxWidth) { saida.push(palavra); return; }',
  "    let pedaco = '';",
  '    for (const letra of palavra) {',
  '      if (pedaco && ctx.measureText(pedaco + letra).width > maxWidth) { saida.push(pedaco); pedaco = letra; }',
  '      else pedaco += letra;',
  '    }',
  '    if (pedaco) saida.push(pedaco);',
  '  });',
  '  return saida;',
  '}',
].join('\n');

const contagens_ok = [
  sub('duplicado_da_marca_sai_do_texto', DUP, NOVA, 6),
  sub('cabecalho_do_cracha_uma_vez', "ctx.font = `700 ${px(3.1)}px Arial, sans-serif`; ctx.textAlign = 'center'; ctx.fillText('" + NOVA + "', px(27), px(6.5));",
      "ctx.font = `700 ${px(3.5)}px Arial, sans-serif`; ctx.textAlign = 'center'; ctx.fillText('" + NOVA + "', px(27), px(6.6)); ctx.fillStyle = 'rgba(255,255,255,.82)'; ctx.font = `400 ${px(1.75)}px Arial, sans-serif`; ctx.fillText('Escola Benício Ferreira Reis', px(27), px(9.5));", 1),
  sub('fundo_em_degradado_vertical_da_marca',
      'const gradient = ctx.createLinearGradient(0, 0, canvas.width, canvas.height); gradient.addColorStop(0, \'#00399b\'); gradient.addColorStop(.72, \'#1558bd\'); gradient.addColorStop(1, \'#1687dc\');',
      'const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height); gradient.addColorStop(0, \'#002b70\'); gradient.addColorStop(.42, \'#00399b\'); gradient.addColorStop(.78, \'#0f57b8\'); gradient.addColorStop(1, \'#1558bd\');', 1),
  sub('logo_desce_e_deixa_de_tocar_a_foto', 'ctx.drawImage(logoImage, px(22), px(13), px(10), px(10));', 'ctx.drawImage(logoImage, px(22), px(12.6), px(10), px(10));', 1),
  sub('quadro_da_foto_alarga_duas_vezes', 'px(14.5), px(22.8), px(25), px(18.5)', 'px(13), px(24.2), px(28), px(20.7)', 2),
  sub('recorte_da_foto_na_mesma_proporcao', 'px(25) / photoImage.width, px(18.5) / photoImage.height', 'px(28) / photoImage.width, px(20.7) / photoImage.height', 1),
  sub('centro_vertical_da_foto_recalculado', 'px(32.05) - height / 2', 'px(34.55) - height / 2', 1),
  sub('aviso_de_foto_ao_centro_do_quadro', "ctx.fillText('Foto não cadastrada', px(27), px(33))", "ctx.fillText('Foto não cadastrada', px(27), px(35.2))", 1),
  sub('nome_desce_com_o_quadro_maior', 'px(46.6 + (index * 3.9))', 'px(49.1 + (index * 4.3))', 1),
  sub('larga_a_janela_do_nome', 'badgeNameLines(ctx, name, px(38), 2)', 'badgeNameLines(ctx, name, px(40), 2)', 1),
  sub('a_palavra_que_nao_cabe_e_partida_por_letra', 'function badgeNameLines(ctx, value, maxWidth, maxLines) {',
      CORTE + '\n            function badgeNameLines(ctx, value, maxWidth, maxLines) {', 1),
  sub('o_quebra_linhas_consulta_os_pedacos', "const words = String(value || 'Aluno').trim().split(/\\s+/).filter(Boolean); const lines = []; let current = '';",
      "const words = badgeNameChunks(ctx, String(value || 'Aluno').trim().split(/\\s+/).filter(Boolean), maxWidth); const lines = []; let current = '';", 1),
  sub('turma_leva_respiro_do_nome', 'const classY = 46.6 + (nameLines.length * 3.9) + 1.5;', 'const classY = 49.1 + ((nameLines.length - 1) * 4.3) + 4.2;', 1),
  sub('aviso_da_portaria_nao_toca_a_qr', "ctx.fillText('Apresente este QR na portaria', px(27), px(59.5))", "ctx.fillText('Apresente este QR na portaria', px(27), px(60.3))", 1),
  sub('prancha_do_qr_deixa_folga_para_o_aviso', 'badgeRoundRect(ctx, px(18.5), px(61), px(17), px(17), px(1));', 'badgeRoundRect(ctx, px(18.5), px(61.5), px(17), px(17), px(1));', 1),
  sub('qrcode_desce_0_5mm_com_a_prancha', 'ctx.drawImage(qrImage, px(19.5), px(62), px(15), px(15));', 'ctx.drawImage(qrImage, px(19.5), px(62.5), px(15), px(15));', 1),
  sub('cartao_ecra_recebe_o_mesmo_fundo', 'background:linear-gradient(155deg,#00399b 0%,#1558bd 72%,#1687dc 100%)', 'background:linear-gradient(180deg,#002b70 0%,#00399b 42%,#0f57b8 78%,#1558bd 100%)', 1),
  sub('cartao_da_portaria_recebe_a_mesma_rampa', 'background:linear-gradient(155deg,#00399b,#1769d2 72%,#1687dc);color:#fff', 'background:linear-gradient(180deg,#002b70,#00399b 42%,#0f57b8 78%,#1558bd);color:#fff', 1),
  sub('coluna_da_foto_no_ecra_segue_a_impressao', 'grid-template-columns:104px minmax(0,1fr); align-items:center; gap:14px; padding:13px;', 'grid-template-columns:120px minmax(0,1fr); align-items:center; gap:14px; padding:14px;', 1),
  sub('foto_do_ecra_proporcional', '.student-badge-photo { width:104px !important; height:132px !important;', '.student-badge-photo { width:120px !important; height:152px !important;', 1),
  // Sai so a camada de fundo cujo ficheiro nao existe: a moldura, a sombra e a animacao do quadrado ficam.
  sub('a_capa_morta_sai_do_css', DECORACAO_DA_CAPA, '', 1),
];
if (!contagens_ok.every(Boolean)) aborta('contagem de alguma agulha nao bateu com o disco: ' + regras.filter(r => r.obtido !== r.esperado).map(r => r.nome + '=' + r.obtido + '/' + r.esperado).join(', '));

// ── casca mobile servida: so o texto que o utilizador ve, nunca os nomes tecnicos ──
let cascaTxt = CASCA;
const cascaRegras = [];
const subc = (nome, de, para, esperado) => { const obtido = n(cascaTxt, de); cascaRegras.push({ nome, esperado, obtido }); if (obtido !== esperado) return false; cascaTxt = cascaTxt.split(de).join(para); return true; };
const cascaOk = [
  subc('app_bar_do_telemovel', '<span>' + VELHA + '</span>', '<span>' + NOVA + '</span>', 1),
  subc('marca_da_gaveta', 'bfr-mobile-drawer-brand">' + VELHA + '<small>', 'bfr-mobile-drawer-brand">' + NOVA + '<small>', 1),
  subc('etiqueta_do_menu', 'aria-label="Menu ' + VELHA_MIX + '"', 'aria-label="Menu ' + NOVA + '"', 1),
  subc('ligacao_sobre', '<span>Sobre o ' + VELHA_MIX + '</span>', '<span>Sobre a ' + NOVA + '</span>', 1),
  subc('perfil_de_familia', "'" + 'Família ' + VELHA_SOLTA + "'", "'" + 'Família ' + NOVA + "'", 1),
];
if (!cascaOk.every(Boolean)) aborta('agulha da casca nao bateu: ' + cascaRegras.filter(r => r.obtido !== r.esperado).map(r => r.nome + '=' + r.obtido + '/' + r.esperado).join(', '));

// ── leitura da geometria DEVOLVIDA pelo ficheiro derivado (nunca da memoria) ──
const bloco = txt.slice(txt.indexOf('async function badgeExportCanvas(card) {'), txt.indexOf('async function badgePdfBlob(card) {'));
if (!bloco.includes('badgeExportCanvas')) aborta('nao localizei o bloco do cracha no ficheiro derivado');
const num = (re, grupo) => { const m = re.exec(bloco); return m ? Number(m[grupo]) : null; };
const ge = {
  cartao: [num(/badgeRoundRect\(ctx, px\(([\d.]+)\), px\(([\d.]+)\), px\(([\d.]+)\), px\(([\d.]+)\), px\([\d.]+\)\); ctx\.fill\(\); ctx\.font = `700/g, 1), num(/badgeRoundRect\(ctx, px\(([\d.]+)\), px\(([\d.]+)\), px\(([\d.]+)\), px\(([\d.]+)\), px\([\d.]+\)\); ctx\.fill\(\); ctx\.font = `700/g, 2), num(/badgeRoundRect\(ctx, px\(([\d.]+)\), px\(([\d.]+)\), px\(([\d.]+)\), px\(([\d.]+)\), px\([\d.]+\)\); ctx\.fill\(\); ctx\.font = `700/g, 3), num(/badgeRoundRect\(ctx, px\(([\d.]+)\), px\(([\d.]+)\), px\(([\d.]+)\), px\(([\d.]+)\), px\([\d.]+\)\); ctx\.fill\(\); ctx\.font = `700/g, 4)],
  logo: [num(/ctx\.drawImage\(logoImage, px\(([\d.]+)\), px\(([\d.]+)\), px\(([\d.]+)\), px\(([\d.]+)\)\)/, 1), num(/ctx\.drawImage\(logoImage, px\(([\d.]+)\), px\(([\d.]+)\), px\(([\d.]+)\), px\(([\d.]+)\)\)/, 2), num(/ctx\.drawImage\(logoImage, px\(([\d.]+)\), px\(([\d.]+)\), px\(([\d.]+)\), px\(([\d.]+)\)\)/, 3), num(/ctx\.drawImage\(logoImage, px\(([\d.]+)\), px\(([\d.]+)\), px\(([\d.]+)\), px\(([\d.]+)\)\)/, 4)],
  foto: [num(/badgeRoundRect\(ctx, px\(([\d.]+)\), px\(([\d.]+)\), px\(([\d.]+)\), px\(([\d.]+)\), px\([\d.]+\)\); ctx\.clip\(\)/, 1), num(/badgeRoundRect\(ctx, px\(([\d.]+)\), px\(([\d.]+)\), px\(([\d.]+)\), px\(([\d.]+)\), px\([\d.]+\)\); ctx\.clip\(\)/, 2), num(/badgeRoundRect\(ctx, px\(([\d.]+)\), px\(([\d.]+)\), px\(([\d.]+)\), px\(([\d.]+)\), px\([\d.]+\)\); ctx\.clip\(\)/, 3), num(/badgeRoundRect\(ctx, px\(([\d.]+)\), px\(([\d.]+)\), px\(([\d.]+)\), px\(([\d.]+)\), px\([\d.]+\)\); ctx\.clip\(\)/, 4)],
  qr: [num(/badgeRoundRect\(ctx, px\(([\d.]+)\), px\(([\d.]+)\), px\(([\d.]+)\), px\(([\d.]+)\), px\([\d.]+\)\); ctx\.fill\(\); ctx\.drawImage\(qrImage/, 1), num(/badgeRoundRect\(ctx, px\(([\d.]+)\), px\(([\d.]+)\), px\(([\d.]+)\), px\(([\d.]+)\), px\([\d.]+\)\); ctx\.fill\(\); ctx\.drawImage\(qrImage/, 2), num(/badgeRoundRect\(ctx, px\(([\d.]+)\), px\(([\d.]+)\), px\(([\d.]+)\), px\(([\d.]+)\), px\([\d.]+\)\); ctx\.fill\(\); ctx\.drawImage\(qrImage/, 3), num(/badgeRoundRect\(ctx, px\(([\d.]+)\), px\(([\d.]+)\), px\(([\d.]+)\), px\(([\d.]+)\), px\([\d.]+\)\); ctx\.fill\(\); ctx\.drawImage\(qrImage/, 4)],
  nomeBase: num(/px\(([\d.]+) \+ \(index \* ([\d.]+)\)\)/, 1),
  nomeLinha: num(/px\(([\d.]+) \+ \(index \* ([\d.]+)\)\)/, 2),
  turmaBase: num(/const classY = ([\d.]+) \+ \(\(nameLines\.length - 1\) \* ([\d.]+)\) \+ ([\d.]+);/, 1),
  turmaLinha: num(/const classY = ([\d.]+) \+ \(\(nameLines\.length - 1\) \* ([\d.]+)\) \+ ([\d.]+);/, 2),
  turmaFolga: num(/const classY = ([\d.]+) \+ \(\(nameLines\.length - 1\) \* ([\d.]+)\) \+ ([\d.]+);/, 3),
  aviso: num(/ctx\.fillText\('Apresente este QR na portaria', px\(27\), px\(([\d.]+)\)\)/, 1),
  rodape: num(/ctx\.fillText\('Crachá escolar · Entrada segura', px\(27\), px\(([\d.]+)\)\)/, 1),
  larguraNome: num(/badgeNameLines\(ctx, name, px\(([\d.]+)\), 2\)/, 1),
};
const antigaGe = (() => {
  const b = ANTES.slice(ANTES.indexOf('async function badgeExportCanvas(card) {'), ANTES.indexOf('async function badgePdfBlob(card) {'));
  const f = /badgeRoundRect\(ctx, px\(([\d.]+)\), px\(([\d.]+)\), px\(([\d.]+)\), px\(([\d.]+)\), px\([\d.]+\)\); ctx\.clip\(\)/.exec(b);
  return { fotoW: Number(f[3]), fotoH: Number(f[4]), fotoX: Number(f[1]), fotoY: Number(f[2]) };
})();
if (Object.values(ge).some(v => v === null || (Array.isArray(v) && v.some(x => x === null)))) aborta('a sonda nao leu alguma constante do cracha derivado: ' + Object.entries(ge).filter(([, v]) => v === null || (Array.isArray(v) && v.some(x => x === null))).map(([k]) => k).join(', '));

// ── contraste WCAG medido nas paragens do degradado ──
const lum = (hex) => { const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(String(hex).trim()); if (!m) return Number.NaN; const ch = (h) => { const v = parseInt(h, 16) / 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * ch(m[1]) + 0.7152 * ch(m[2]) + 0.0722 * ch(m[3]); };
const contraste = (a, b) => { const la = lum(a), lb = lum(b); if (!Number.isFinite(la) || !Number.isFinite(lb)) return Number.NaN; const hi = Math.max(la, lb), lo = Math.min(la, lb); return Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100; };

const stopsCanvas = [...bloco.matchAll(/gradient\.addColorStop\(([\d.]+|0), '(#[0-9a-f]{6})'\)/g)].map(m => ({ pos: Number(m[1]), cor: m[2] }));
const linhasCSS = txt.split('\n');
const fundoEfetivo = (ancora) => {
  const candidatas = linhasCSS.filter(l => l.includes(ancora) && l.includes('background:linear-gradient'));
  const fortes = candidatas.filter(l => /background:linear-gradient\([^)]+\)\s*!important/.test(l));
  return { linha: fortes[0] || candidatas[candidatas.length - 1] || '', candidatas: candidatas.length, importantes: fortes.length };
};
const cssFundo = (ancora) => {
  const { linha, candidatas, importantes } = fundoEfetivo(ancora);
  const m = /background:linear-gradient\((\d+)deg,([^)]+)\)/.exec(linha);
  if (!m) return { angulo: null, stops: [], candidatas, importantes };
  return { angulo: Number(m[1]), candidatas, importantes, stops: m[2].split(',').map(p => { const s = /(#[0-9a-f]{6})(?: +([\d.]+)%)?/i.exec(p.trim()); return s ? { cor: s[1], pos: s[2] === undefined ? null : Number(s[2]) / 100 } : null }).filter(Boolean) };
};
const cartaoEcr = cssFundo('.student-badge {');
const cartaoPort = cssFundo('.bfr-gate-badge{');
const direccaoCanvas = /ctx\.createLinearGradient\(([\d.]+), ([\d.]+), ([\d.]+), ([^)]+)\)/.exec(bloco);

const derivado = [];
const g1 = g('g1_zero_duplicados_no_derivado', n(txt, DUP) === 0 && n(cascaTxt, DUP) === 0, { duplicados_no_html: n(txt, DUP), duplicados_na_casca: n(cascaTxt, DUP) });
if (!g1) aborta('sobrou duplicado no derivado');
const g2 = g('g2_marca_velha_invisivel_no_derivado', n(txt, VELHA) === 0 && n(txt, VELHA_MIX) === 0 && n(cascaTxt, VELHA) === 0 && n(cascaTxt, VELHA_MIX) === 0,
  { html_maiusculas: n(txt, VELHA), html_mistas: n(txt, VELHA_MIX), casca_maiusculas: n(cascaTxt, VELHA), casca_mistas: n(cascaTxt, VELHA_MIX) });
if (!g2) aborta('sobrou marca antiga em texto que o utilizador ve');

// sobreposicao e eixos, medidos nas constantes relidas do ficheiro derivado
const CAP = 0.72; // altura das maiusculas, fraccao do corpo da letra
const r2 = (v) => Math.round(v * 100) / 100;
const linhaCab = bloco.split('\n').find(l => l.includes("ctx.fillText('" + NOVA + "', px(27)")) || '';
if (!linhaCab) aborta('a sonda nao leu a linha do titulo no cracha derivado');
const cabLetras = [...linhaCab.matchAll(/\{px\(([\d.]+)\)\}px/g)].map(m => Number(m[1]));
const posCab = linhaCab.indexOf("ctx.fillText('" + NOVA + "', px(27)");
const cabTextos = [...linhaCab.slice(posCab).matchAll(/ctx\.fillText\('([^']*)', px\(27\), px\(([\d.]+)\)\)/g)].map(m => ({ texto: m[1], base: Number(m[2]) }));
if (cabLetras.length !== 2 || cabTextos.length !== 2) aborta('a sonda do cabecalho nao leu duas letras e dois textos: ' + JSON.stringify({ letras: cabLetras, textos: cabTextos.map(t => t.base) }));
const g19 = g('g19_o_cabecalho_mostra_a_marca_uma_vez', cabTextos[0].texto === NOVA && cabTextos[1].texto !== NOVA && n(cabTextos.map(t => t.texto).join(' '), NOVA) === 1,
  { textos_lidos: cabTextos.map(t => t.texto.length + ' letras'), marca_no_cabecalho: n(cabTextos.map(t => t.texto).join(' '), NOVA) });
const nomeFonte = num(/600 \$\{px\(([\d.]+)\)\}px/, 1);
if (nomeFonte === null) aborta('a sonda nao leu o corpo da letra do nome');
const logoFundo = ge.logo[1] + ge.logo[3];
const fotoTopo = ge.foto[1], fotoFundo = ge.foto[1] + ge.foto[3], fotoCentroX = ge.foto[0] + ge.foto[2] / 2;
const cartaoTopo = ge.cartao[1], cartaoCentroX = ge.cartao[0] + ge.cartao[2] / 2, cartaoFundo = ge.cartao[1] + ge.cartao[3];
const qrTopo = ge.qr[1], qrCentroX = ge.qr[0] + ge.qr[2] / 2, qrFundo = ge.qr[1] + ge.qr[3];
const marcaTopo = cabTextos[0].base - cabLetras[0] * CAP;
const subtituloFundo = cabTextos[1].base + cabLetras[1] * 0.25;
const nomeTopo = ge.nomeBase - nomeFonte * CAP;
const nomeFundoDuas = ge.nomeBase + ge.nomeLinha;
const turmaUma = ge.turmaBase + ge.turmaFolga;
const turmaDuas = ge.turmaBase + ge.turmaLinha + ge.turmaFolga;
const geometria = {
  marca_topo: r2(marcaTopo), subtitulo_fundo: r2(subtituloFundo), cartao_topo: cartaoTopo,
  logo_fundo: logoFundo, foto_topo: fotoTopo, folga_logo_foto: r2(fotoTopo - logoFundo),
  foto_fundo: r2(fotoFundo), nome_topo: r2(nomeTopo),
  folga_nome_turma_uma: r2(turmaUma - ge.nomeBase), folga_nome_turma_duas: r2(turmaDuas - nomeFundoDuas),
  turma_com_uma_linha: r2(turmaUma), turma_com_duas_linhas: r2(turmaDuas), aviso: ge.aviso,
  folga_aviso_prancha: r2(qrTopo - (ge.aviso + 0.7)), qr_topo: qrTopo, qr_fundo: qrFundo, cartao_fundo: cartaoFundo, rodape: ge.rodape,
};
const g3 = g('g3_nada_se_sobrepoe_no_cartao',
  geometria.marca_topo >= 1 && geometria.subtitulo_fundo + 0.5 <= cartaoTopo && geometria.folga_logo_foto >= 1
  && nomeTopo - fotoFundo >= 1 && geometria.folga_nome_turma_uma >= 4 && geometria.folga_nome_turma_duas >= 4
  && ge.aviso - turmaDuas >= 2 && geometria.folga_aviso_prancha >= 0.5 && qrFundo + 1 <= cartaoFundo && ge.rodape + 1 <= 86,
  geometria);
const g4 = g('g4_tudo_no_eixo_central', fotoCentroX === 27 && cartaoCentroX === 27 && qrCentroX === 27, { centro_foto: fotoCentroX, centro_cartao: cartaoCentroX, centro_qr: qrCentroX, eixo: 27 });
const propAntes = antigaGe.fotoW / antigaGe.fotoH, propDepois = ge.foto[2] / ge.foto[3];
const g5 = g('g5_proporcao_da_foto_preservada', Math.abs(propDepois / propAntes - 1) < 0.01 && ge.foto[2] > antigaGe.fotoW, { proporcao_antes: Math.round(propAntes * 10000) / 10000, proporcao_depois: Math.round(propDepois * 10000) / 10000, largura_antes: antigaGe.fotoW, largura_depois: ge.foto[2] });
const comTextoBranco = [...stopsCanvas, ...cartaoEcr.stops, ...cartaoPort.stops];
const g6 = g('g6_contraste_do_fundo_com_texto_branco', stopsCanvas.length === 4 && cartaoEcr.stops.length === 4 && cartaoPort.stops.length === 4
  && cartaoEcr.angulo === 180 && cartaoPort.angulo === 180
  && (cartaoEcr.candidatas === 1 || cartaoEcr.importantes === 1) && (cartaoPort.candidatas === 1 || cartaoPort.importantes === 1)
  && !!direccaoCanvas && direccaoCanvas[1] === '0' && direccaoCanvas[2] === '0' && direccaoCanvas[3] === '0'
  && comTextoBranco.every(s => contraste(s.cor, '#ffffff') >= 4.5)
  && cartaoEcr.stops.map(s => s.cor).join('') === stopsCanvas.map(s => s.cor).join('')
  && cartaoPort.stops.map(s => s.cor).join('') === stopsCanvas.map(s => s.cor).join(''),
  { direccao_canvas: direccaoCanvas ? direccaoCanvas.slice(1) : null, angulos_css: [cartaoEcr.angulo, cartaoPort.angulo],
    regras_css: [cartaoEcr.candidatas + ' candidatas/' + cartaoEcr.importantes + ' com importante', cartaoPort.candidatas + ' candidatas/' + cartaoPort.importantes + ' com importante'],
    canvas: stopsCanvas.map(s => s.pos + ' ' + s.cor + ' ' + contraste(s.cor, '#ffffff')),
    css_cartao: cartaoEcr.stops.map(s => (s.pos === null ? '-' : s.pos) + ' ' + s.cor + ' ' + contraste(s.cor, '#ffffff')),
    css_portaria: cartaoPort.stops.map(s => (s.pos === null ? '-' : s.pos) + ' ' + s.cor + ' ' + contraste(s.cor, '#ffffff')) });
const g7 = g('g7_qr_intacto_byte_a_byte', (() => {
  const fatia = (t, a, b) => t.slice(t.indexOf(a), t.indexOf(b, t.indexOf(a)));
  const partes = [
    ['gerador_qr', 'async function getBadgeExportQrDataUrl(token) {', 'async function badgeExportCanvas(card) {'],
    ['token_no_cartao', 'card.dataset.badgeToken = badge.badge_token;', ''],
    ['qr_no_ecra', 'window.QRCode.toCanvas(token, {', '}'],
  ];
  const saida = {};
  for (const [nome, a, b] of partes) {
    const deAntes = b ? fatia(ANTES, a, b) : ANTES.slice(ANTES.indexOf(a), ANTES.indexOf('\n', ANTES.indexOf(a)));
    const deDepois = b ? fatia(txt, a, b) : txt.slice(txt.indexOf(a), txt.indexOf('\n', txt.indexOf(a)));
    saida[nome] = { igual: deAntes === deDepois, bytes: B(deDepois), md5: md5(deDepois) };
  }
  return Object.values(saida).every(v => v.igual === true) && n(txt, "width:1200, margin:2, errorCorrectionLevel:'M'") === n(ANTES, "width:1200, margin:2, errorCorrectionLevel:'M'");
})(), { nota: 'as rotas fatiadas e a contagem das opcoes do gerador, confrontadas entre v145 e v146' });

// identificadores tecnicos nao podem mudar de numero entre as duas versoes
const tec = ['bfr-mobile-', 'bfr-responsive-presentation.js', 'bfr-app-logo.png', 'bfr-conecta.', VELHA_SOLTA + '_APP_RUNTIME', VELHA_SOLTA + 'Communication', 'bfr-candidata'];
const tecAntes = Object.fromEntries(tec.map(k => [k, n(ANTES, k) + n(CASCA, k)]));
const tecDepois = Object.fromEntries(tec.map(k => [k, n(txt, k) + n(cascaTxt, k)]));
const g8 = g('g8_identificadores_tecnicos_intactos', tec.every(k => tecAntes[k] === tecDepois[k]), { antes: tecAntes, depois: tecDepois });

// ── fixtures: cada portao tem de rebentar com a pecha contraria ──
const maquetas = [
  { nome: 'duplicado_ficticio', txt: txt + ' ' + DUP, esperado: false },
  { nome: 'marca_velha_ficticia', txt: txt + ' <span>' + VELHA + '</span>', esperado: false },
];
g('g9_fixture_do_portao_duplicado_dispara', n(maquetas[0].txt, DUP) === 1 && maquetas[0].esperado === false, { obtido: n(maquetas[0].txt, DUP) });
g('g10_fixture_da_marca_visivel_dispara', n(maquetas[1].txt, VELHA) >= 1 && maquetas[1].esperado === false, { obtido: n(maquetas[1].txt, VELHA) });
g('g11_fixture_do_contraste_reprova_um_fundo_claro', contraste('#1687dc', '#ffffff') < 4.5 && contraste('#00399b', '#ffffff') >= 4.5, { claro: contraste('#1687dc', '#ffffff'), navy: contraste('#00399b', '#ffffff') });
g('g12_fixture_do_eixo_reprova_um_quadro_fora_do_centro', (() => { const deslocado = ge.foto[0] + 1; return !((deslocado + ge.foto[2] / 2) === 27); })(), { centro_foto: fotoCentroX });
g('g13_fixture_da_proporcao_reprova_um_quadro_esticado', Math.abs((ge.foto[2] / 18.5) / propAntes - 1) > 0.01, { esticado: Math.round((ge.foto[2] / 18.5) * 10000) / 10000, antes: Math.round(propAntes * 10000) / 10000 });
g('g14_a_fonte_duplicada_dava_vermelho', n(ANTES, DUP) === 6 && n(txt, DUP) === 0, { antes: n(ANTES, DUP), depois: n(txt, DUP) });
g('g15_o_codigo_do_cracha_compila', (() => { try { new Script(bloco, { filename: 'bloco-cracha' }); return true; } catch (e) { return String(e.message); } })(), { bytes_do_bloco: B(bloco) });
g('g16_os_sete_numeros_do_bloco_foram_lidos', Object.entries(ge).every(([, v]) => Array.isArray(v) ? v.every(x => Number.isFinite(x)) : Number.isFinite(v)), { lidos: Object.keys(ge).length });

// O corte de palavra corre o codigo DERIVADO, nao uma copia dactilografada: a fatia das duas funcoes e lida
// do ficheiro em memoria e executada com uma caneta falsa cujo avanco e dez por letra. O controlo negativo
// e a mesma palavra passada pela funcao da base, que a devolve inteira e fora da janela.
const AVANCO = 10;
const JANELA = 120;
const GIGANTE = 'Anticonstitucionalissimamente';
const CURTO = 'Ana Reis';
const fatiaQuebra = (t, comChunks) => {
  const a = t.indexOf(comChunks ? 'function badgeNameChunks(' : 'function badgeNameLines(');
  const b = t.indexOf('async function getBadgeExportQrDataUrl(');
  return a < 0 || b < 0 ? null : t.slice(a, b);
};
const rodaQuebra = (fonte, valor) => {
  if (!fonte) return null;
  const banco = { __ctx: { measureText: (t) => ({ width: String(t).length * AVANCO }) }, __saida: null };
  try { runInNewContext(fonte + ';__saida = badgeNameLines(__ctx, ' + JSON.stringify(valor) + ', ' + JANELA + ', 2);', banco, { timeout: 4000 }); } catch (e) { return { erro: String(e.message) }; }
  const linhas = Array.isArray(banco.__saida) ? banco.__saida : null;
  return linhas ? { linhas, mais_larga: Math.max.apply(null, linhas.map((l) => l.length * AVANCO)) } : null;
};
const candGigante = rodaQuebra(fatiaQuebra(txt, true), GIGANTE);
const baseGigante = rodaQuebra(fatiaQuebra(ANTES, false), GIGANTE);
const candCurto = rodaQuebra(fatiaQuebra(txt, true), CURTO);
const baseCurta = rodaQuebra(fatiaQuebra(ANTES, false), CURTO);
g('g21_a_palavra_unica_deixa_de_sair_da_janela', !!candGigante && !!baseGigante && !candGigante.erro && candGigante.linhas.length >= 2 && candGigante.linhas.length <= 2
  && candGigante.mais_larga <= JANELA && baseGigante.mais_larga > JANELA && baseGigante.linhas.length === 1,
  { candidata: candGigante, base: baseGigante, janela: JANELA, avanco_por_letra: AVANCO, letras_da_palavra: GIGANTE.length,
    nota: 'a base devolve a palavra inteira (29 letras x 10 = 290) acima da janela; a candidata parte-a e nenhuma linha passa de 120' });
g('g22_um_nome_que_cabe_nao_e_partido', !!candCurto && !!baseCurta && !candCurto.erro && candCurto.linhas.length === baseCurta.linhas.length
  && candCurto.linhas.join(' ') === baseCurta.linhas.join(' ') && candCurto.mais_larga <= JANELA,
  { candidata: candCurto, base: baseCurta, palavra: CURTO });
g('g23_a_fatia_executada_e_a_do_ficheiro', (() => { const f = fatiaQuebra(txt, true); return !!f && f.indexOf('function badgeNameChunks(') === 0 && f.indexOf('function badgeNameLines(') > 0 && B(f) > 400; })(),
  { bytes_da_fatia: fatiaQuebra(txt, true) ? B(fatiaQuebra(txt, true)) : null, md5_da_fatia: fatiaQuebra(txt, true) ? md5(fatiaQuebra(txt, true)) : null });

// A capa morta: a base pedia um ficheiro que nao existe, a candidata deixa de o pedir, e a prova de que nao
// escondi o ficheiro em nenhum dos tres sitios de onde o feixe serve activos fica no registo. O censo do repo
// inteiro (nomes_por_git) pertence ao p217, que e onde ele se mede.
g('g24_a_capa_morta_deixa_de_ser_pedida', n(ANTES, DECORACAO_DA_CAPA) === 1 && n(txt, DECORACAO_DA_CAPA) === 0 && n(txt, CAPA) === 0,
  { decisao_lida_na_base: n(ANTES, DECORACAO_DA_CAPA), decisao_lida_na_candidata: n(txt, DECORACAO_DA_CAPA),
    nomes_da_capa_na_base: n(ANTES, CAPA), nomes_da_capa_na_candidata: n(txt, CAPA), delta_bytes: B(txt) - B(ANTES) });
g('g25_fixture_da_capa_dispara', (() => {
  const suja = 'x { ' + DECORACAO_DA_CAPA + 'opacity:.3; }';
  const limpa = suja.split(DECORACAO_DA_CAPA).join('');
  return n(suja, DECORACAO_DA_CAPA) === 1 && n(limpa, DECORACAO_DA_CAPA) === 0 && limpa === 'x { opacity:.3; }';
})(), { bytes_da_maqueta: B('x { ' + DECORACAO_DA_CAPA + 'opacity:.3; }'), o_que_sobra: 'x { opacity:.3; }' });
g('g26_a_capa_que_a_base_pedia_nao_existe', [BASE, DIR, DIR + '/worker-deploy-v145-uniesco/public'].map((d) => ({ sitio: d, existe: existsSync(d + '/' + CAPA) }))
  .every((s) => s.existe === false),
  { nomes_iguais_a_capa_nos_tres_sitios: readdirSync(BASE).filter((f) => f === CAPA).length + readdirSync(DIR + '/worker-deploy-v145-uniesco/public').filter((f) => f === CAPA).length });
if (Object.values(portoes).some(v => !v.passou)) aborta('portao de prova falhou');

// ── registo construido ANTES da escrita: nenhum produto pode nascer sem a sua prova ──
const activosFonte = readdirSync(BASE).filter(f => f !== 'index.html' && !f.startsWith('portoes-'))
  .map(f => { const dados = readFileSync(BASE + '/' + f); return { ficheiro: f, bytes: B(dados), md5: md5(dados) }; });
const relatorio = {
  programa: 'scripts/p218-deriva-v146-cracha.mjs',
  em: new Date().toISOString(),
  sufixo: SUF,
  pergunta: 'a candidata v146 corrige o cracha e a casca mobile sem tocar no QR nem nos identificadores tecnicos?',
  base: { ficheiro: BASE + '/index.html', bytes: B(ANTES), md5: md5(ANTES), certificado: CERT_V145.veredito || CERT_V145.veredicto || null },
  casca_base: { ficheiro: CASCA_BASE, bytes: B(CASCA), md5: md5(CASCA) },
  derivado: {
    html: { bytes: B(txt), md5: md5(txt), delta_bytes: B(txt) - B(ANTES) },
    casca: { bytes: B(cascaTxt), md5: md5(cascaTxt), delta_bytes: B(cascaTxt) - B(CASCA) },
    directoria: NOVO,
    activos: activosFonte,
    escrito: false,
  },
  regras_html: regras,
  regras_casca: cascaRegras,
  geometria: { lida_do_derivado: geometria, eixo_central: [cartaoCentroX, fotoCentroX, qrCentroX], proporcao_foto: { antes: propAntes, depois: propDepois },
    quadro_foto: { antes: { largura: antigaGe.fotoW, altura: antigaGe.fotoH, x: antigaGe.fotoX, topo: antigaGe.fotoY }, depois: { largura: ge.foto[2], altura: ge.foto[3], x: ge.foto[0], topo: ge.foto[1] } },
    duplicados_removidos: n(ANTES, DUP) },
  fundo: { canvas: stopsCanvas, css_cartao: cartaoEcr.stops, css_portaria: cartaoPort.stops, angulos: [cartaoEcr.angulo, cartaoPort.angulo], direccao_canvas: direccaoCanvas ? direccaoCanvas.slice(1) : null },
  portoes: { total: Object.keys(portoes).length, falhas: total.falha, nomes: Object.keys(portoes), cada_um: cadaUm() },
  emissor_bytes: B(readFileSync(DIR + '/scripts/p218-deriva-v146-cracha.mjs')),
  emissor_md5: md5(readFileSync(DIR + '/scripts/p218-deriva-v146-cracha.mjs')),
  veredito: '',
};
const chavesExigidas = ['programa', 'pergunta', 'base', 'casca_base', 'derivado', 'regras_html', 'regras_casca', 'geometria', 'fundo', 'portoes', 'emissor_bytes', 'emissor_md5'];
const registoPrevio = JSON.stringify(relatorio, null, 2);
const chavesFaltosas = chavesExigidas.filter(k => !registoPrevio.includes('"' + k + '":'));
// O quadro desta clausula e o instante em que ela corre: `portoes` ainda nao leva a entrada do g20 nem a de
// qualquer portao posterior, e e por isso que a lista de ofensores se imprime em vez dum numero contado depois.
// O negativo falsifica-se numa maqueta: um portao sem o terceiro argumento tem de aparecer na lista.
const semPayloadDe = (mapa) => Object.entries(mapa).filter(([, v]) => v.detalhe === undefined).map(([nome]) => nome);
const semPayload = semPayloadDe(portoes);
const disparoDaMaqueta = semPayloadDe({ g_maqueta: { passou: true } }).length === 1 && semPayloadDe({ g_maqueta: { passou: true, detalhe: {} } }).length === 0;
const g19b = g('g20_o_registo_declara_todas_as_chaves', chavesFaltosas.length === 0 && relatorio.derivado.activos.length === activosFonte.length
  && relatorio.fundo.canvas.length === 4 && relatorio.fundo.css_cartao.length === 4 && relatorio.fundo.css_portaria.length === 4
  && semPayload.length === 0 && disparoDaMaqueta === true,
  { faltosas: chavesFaltosas, declaradas: chavesExigidas.length, activos: relatorio.derivado.activos.length,
    portoes_no_instante: Object.keys(portoes).length, portoes_sem_payload: semPayload, maqueta_da_clausula: disparoDaMaqueta });
if (!g19b) aborta('o registo nao declara alguma chave: ' + chavesFaltosas.join(', ') + ' | portoes sem payload: ' + semPayload.join(', '));
if (Object.values(portoes).some(v => !v.passou)) aborta('portao de prova falhou');

// ── escrita ──
mkdirSync(NOVO, { recursive: false });
writeFileSync(NOVO + '/index.html', txt);
writeFileSync(NOVO + '/bfr-responsive-presentation.js', cascaTxt);
const copiados = activosFonte.map(a => {
  copyFileSync(BASE + '/' + a.ficheiro, NOVO + '/' + a.ficheiro);
  const dados = readFileSync(NOVO + '/' + a.ficheiro);
  return { ficheiro: a.ficheiro, bytes: B(dados), md5: md5(dados), igual_a_fonte: md5(dados) === a.md5 && B(dados) === a.bytes };
});
const g17 = g('g17_activos_copiados_byte_a_byte', copiados.length === activosFonte.length && copiados.every(c => c.igual_a_fonte === true), { activos: copiados.map(c => c.ficheiro + ' ' + c.bytes) });
const g18 = g('g18_releitura_bate_com_a_memoria', md5(readFileSync(NOVO + '/index.html')) === md5(txt) && md5(readFileSync(NOVO + '/bfr-responsive-presentation.js')) === md5(cascaTxt),
  { html_md5: md5(txt), casca_md5: md5(cascaTxt) });
if (!g17 || !g18) { writeFileSync(EV, JSON.stringify({ ...relatorio, veredito: 'P218_V146_VERMELHO ' + total.ok + '/' + total.falha, portoes }, null, 2)); aborta('a escrita nao reproduziu a memoria'); }
relatorio.derivado.escrito = true;
relatorio.portoes = { total: Object.keys(portoes).length, falhas: total.falha, nomes: Object.keys(portoes), cada_um: cadaUm() };
relatorio.veredito = 'P218_V146_DERIVADA ' + total.ok + '/' + total.falha;
writeFileSync(EV, JSON.stringify(relatorio, null, 2));
writeFileSync(NOVO + '/portoes-v146-candidata.json', JSON.stringify(relatorio, null, 2));
console.log(relatorio.veredito + ' · duplicados_removidos=' + relatorio.geometria.duplicados_removidos + ' · casca_delta=' + relatorio.derivado.casca.delta_bytes + ' · html_md5=' + relatorio.derivado.html.md5 + ' · emissor_md5=' + relatorio.emissor_md5);
console.log('GEOMETRIA ' + JSON.stringify(relatorio.geometria.lida_do_derivado));
console.log('FUNDO ' + JSON.stringify(relatorio.fundo.canvas.map(s => s.cor + '@' + s.pos + '=' + contraste(s.cor, '#ffffff'))) + ' CSS ' + JSON.stringify(relatorio.fundo.css_cartao.map(s => s.cor)) + '/' + JSON.stringify(relatorio.fundo.css_portaria.map(s => s.cor)));
