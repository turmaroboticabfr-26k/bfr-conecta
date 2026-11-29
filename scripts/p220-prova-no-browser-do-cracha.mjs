// P220 — a prova do crachá no browser: quem desenha é o PRODUTO, quem julga são os píxeis do canvas.
//
// Porque existe: os §2..§7 do PROMPT BU pedem geometria e leitura real do QR. Nada disso se prova a
// ler o fonte: tem de se medir no que o navegador pintou. Este condutor serve os dois index.html
// verbatim (v145 = base publicada, v146 = candidata) num servidor local, injecta o instrumento
// p219 na página, e o instrumento reproduz o gesto do produto (activa o nó inerte
// #bfr-core-runtime) para que as funções REAIS do crachá desenhem — o runner não reimplementa nada.
// As expectativas lêem-se do registo do produtor p218; nenhum número de expectativa é dactilografado.
//
// Substituições declaradas (o resto é o produto verbatim):
//   S1 foto  — getStudentPhotoUrl devolveria um URL assinado do storage; devolve um fixture local.
//   S2 folha — prepareBadgeExportCard peõe o cartão fora do ecrã; só as três propriedades de
//              posicionamento são removidas, para o innerText existir. Nenhum estilo de desenho é tocado.
//   S3 token — linhas sintéticas procedurais com a forma da coluna badge_token (uuid, lida do DDL
//              p73-pen42-ddl-candidata.sql); nenhuma credencial de portaria vive nesta evidência.
//   S4 activos — os directórios das candidatas NÃO são bundles completos. Se um caminho pedido não
//              está na candidata, serve-se do directório publicado (é o que o ar faz) e cada um desses
//              caminhos fica registado em activos_servidos_do_worker; os dois declarados têm md5 no registo.
//   S5 service worker — o worker do ar NÃO é servido ao instrumento: o seu `activate` recarrega a
//              página e o descodificador nunca chega. Os bytes lidos do produtor e a linha prova ficam
//              no registo; o caminho pedido fica registado em service_worker_recusado.
import { readFileSync, writeFileSync, existsSync, mkdirSync, rmSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { deflateSync } from 'node:zlib';

const RAIZ = 'C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta';
const PERFIL = 'C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/.p220-chrome-profile';
const PORTO_HTTP = 9411;
const PORTO_CDP = 9412;
const INSTRUMENTO = RAIZ + '/scripts/p219-instrumento.js';
const DECODIFICADOR = RAIZ + '/scripts/vendor/jsqr-1.4.0.js';
const SUF = process.env.P220_SUF || '';
const REGISTO = RAIZ + '/evidence/p220-cracha-no-browser-' + SUF + '.json';
const VERMELHO = REGISTO.replace(/\.json$/, '-VERMELHO.json');
const CURSO = RAIZ + '/evidence/p220-curso-' + SUF + '.json';
const DIR_FIX = RAIZ + '/evidence/p220-fixtures-' + SUF;
const DIR_OUT = RAIZ + '/evidence/p220-crachas-' + SUF;
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';

const para = (m) => { console.log(m); };
// Agulhas construídas por codepoint: este ficheiro descreve as duas marcas, e a régua que o varre
// não pode apanhar o próprio texto como resíduo.
const VELHA = String.fromCharCode(66, 70, 82) + ' ' + String.fromCharCode(67, 111, 110, 101, 99, 116, 97);
const MARCA = String.fromCharCode(85, 78, 73, 69, 83, 67, 79);

if (!/^[a-z0-9]{2,12}$/.test(SUF)) para('ABORTA: P220_SUF tem de ser 2..12 minusculas ou digitos; obtido=' + JSON.stringify(SUF));
else if (existsSync(REGISTO) || existsSync(VERMELHO)) para('ABORTA: a corrida ' + SUF + ' ja deixou registo em disco');
else if (!existsSync(CHROME)) para('ABORTA: sem Chrome em ' + CHROME);
else if (!existsSync(INSTRUMENTO) || !existsSync(DECODIFICADOR)) para('ABORTA: falta o instrumento ou o descodificador versionado');
// A chamada tem de correr DEPOIS de o módulo terminar: principal() é síncrona no seu cabeçalho e os
// consts de topo (md5, sha256, TABELA) vivem abaixo desta guarda — chamá-la aqui apanhava-os na zona
// temporal morta. O microtask corre no fim da avaliação do módulo, quando todos já foram inicializados.
else Promise.resolve().then(() => principal());

function exige(alvo, caminho, fonte) {
  let atual = alvo;
  for (const parte of caminho.split('.')) {
    if (!atual || typeof atual !== 'object' || !(parte in atual)) {
      const chaves = atual && typeof atual === 'object' ? Object.keys(atual).slice(0, 26).join(',') : typeof atual;
      throw new Error('ABORTA: rota ' + caminho + ' nao existe em ' + fonte + ' (parada em ' + parte + '; chaves: ' + chaves + ')');
    }
    atual = atual[parte];
  }
  if (atual === undefined || atual === null) throw new Error('ABORTA: rota ' + caminho + ' de ' + fonte + ' esta vazia');
  return atual;
}
const md5 = (buf) => createHash('md5').update(buf).digest('hex');
const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');
// Um registo sem o carimbo do emissor nao e comparavel entre corridas: e a face do p206 no §SM.98, apanhada aqui por leitura das chaves da raiz.
const EU = readFileSync(fileURLToPath(import.meta.url), 'utf8');
const hexParaRgb = (h) => { const s = String(h || '').replace('#', ''); return s.length === 6 ? [parseInt(s.slice(0, 2), 16), parseInt(s.slice(2, 4), 16), parseInt(s.slice(4, 6), 16)] : null; };

// O service worker que o ar serve nao e o ficheiro app/sw-v4.js: o worker publicado embute a propria copia,
// medida a 29/11 em 5 210 B contra os 3 585 B do repo. Ler do produtor e a unica forma de o browser daqui
// registar o mesmo worker que regista quem abre o site. Aborta nomeando o ficheiro se a declaracao faltar.
function swDoWorker(ficheiro) {
  const texto = readFileSync(ficheiro, 'utf8');
  const i = texto.indexOf('const SW =');
  if (i < 0) throw new Error('ABORTA: ' + ficheiro + ' nao declara o service worker embutido');
  let k = i + 'const SW ='.length;
  while (k < texto.length && /\s/.test(texto[k])) k++;
  if (texto[k] !== '"') throw new Error('ABORTA: o service worker de ' + ficheiro + ' nao esta entre aspas duplas');
  const trozos = [];
  for (k = k + 1; k < texto.length; k++) {
    if (texto[k] === '\\') { const s = texto[k + 1]; trozos.push(s === 'n' ? '\n' : s === 't' ? '\t' : s === 'r' ? '\r' : s); k++; continue; }
    if (texto[k] === '"') return Buffer.from(trozos.join(''), 'utf8');
    trozos.push(texto[k]);
  }
  throw new Error('ABORTA: o literal do service worker em ' + ficheiro + ' nunca fecha');
}

// ---- png escrito do zero (tabuleiros que provam recorte vs esticamento) --------------------
const TABELA = (() => {
  const t = new Int32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1); t[n] = c; }
  return t;
})();
function crc32(buf) { let c = -1; for (let i = 0; i < buf.length; i++) c = TABELA[(c ^ buf[i]) & 0xFF] ^ (c >>> 8); return (c ^ -1) >>> 0; }
function pedaco(tipo, dados) {
  const cab = Buffer.alloc(4); cab.writeUInt32BE(dados.length, 0);
  const corpo = Buffer.concat([Buffer.from(tipo, 'ascii'), dados]);
  const rod = Buffer.alloc(4); rod.writeUInt32BE(crc32(corpo), 0);
  return Buffer.concat([cab, corpo, rod]);
}
function pngRgb(largura, altura, rgb) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(largura, 0); ihdr.writeUInt32BE(altura, 4);
  ihdr[8] = 8; ihdr[9] = 2;
  const passo = largura * 3;
  const cru = Buffer.alloc((passo + 1) * altura);
  for (let y = 0; y < altura; y++) rgb.copy(cru, y * (passo + 1) + 1, y * passo, (y + 1) * passo);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), pedaco('IHDR', ihdr), pedaco('IDAT', deflateSync(cru)), pedaco('IEND', Buffer.alloc(0))]);
}
const CELULA_A = [206, 32, 41];
const CELULA_B = [246, 246, 246];
function tabuleiro(largura, altura, cols, linhas) {
  const rgb = Buffer.alloc(largura * altura * 3);
  const cw = largura / cols, ch = altura / linhas;
  for (let y = 0; y < altura; y++) for (let x = 0; x < largura; x++) {
    const col = Math.min(cols - 1, Math.floor(x / cw));
    const lin = Math.min(linhas - 1, Math.floor(y / ch));
    const cor = ((col + lin) % 2 === 0) ? CELULA_A : CELULA_B;
    const j = (y * largura + x) * 3;
    rgb[j] = cor[0]; rgb[j + 1] = cor[1]; rgb[j + 2] = cor[2];
  }
  // Sem o envolver em pngRgb o ficheiro era RGB crua com nome .png: o browser nao a descodifica e as
  // portas S4 mediam zero celulas. A corrida cracha3 (29/11) e o vermelho que o prova.
  return pngRgb(largura, altura, rgb);
}
// Token procedural com a forma da coluna (8-4-4-4-12 hex): nada aqui se parece com uma credencial.
function tokenDe(i) {
  const h = i.toString(16).padStart(2, '0');
  return ['a5c0e' + h + '1', 'b' + h + '4', '4f0c', '8a17', 'd3e' + h + 'f0a1b2c'].join('-');
}

function principal() {
  const fich145 = RAIZ + '/worker-deploy-v145-uniesco/esperado-v145.json';
  const fich146 = RAIZ + '/bfr-candidata-v146-cracha-uniesco/portoes-v146-candidata.json';
  if (!existsSync(fich145) || !existsSync(fich146)) { para('ABORTA: falta um registo de produtor em ' + (existsSync(fich145) ? fich146 : fich145)); process.exit(2); }
  const r145 = JSON.parse(readFileSync(fich145, 'utf8'));
  const r146 = JSON.parse(readFileSync(fich146, 'utf8'));
  const F146 = 'portoes-v146-candidata.json';

  const ge = exige(r146, 'geometria.lida_do_derivado', F146);
  const prop = +exige(r146, 'geometria.proporcao_foto.depois', F146);
  const rampa = exige(r146, 'fundo.canvas', F146);
  const alturaFoto = +(exige(ge, 'foto_fundo', F146) - exige(ge, 'foto_topo', F146)).toFixed(3);
  const geo = {
    foto_topo: exige(ge, 'foto_topo', F146),
    foto_fundo: exige(ge, 'foto_fundo', F146),
    foto_altura: alturaFoto,
    foto_largura: +(alturaFoto * prop).toFixed(3),
    logo_fundo: exige(ge, 'logo_fundo', F146),
    nome_topo: exige(ge, 'nome_topo', F146),
    qr_topo: exige(ge, 'qr_topo', F146),
    qr_fundo: exige(ge, 'qr_fundo', F146),
    cartao_topo: exige(ge, 'cartao_topo', F146),
    cartao_fundo: exige(ge, 'cartao_fundo', F146),
    eixo_declado: exige(r146, 'geometria.eixo_central', F146),
    como_foi_lida: 'foto_largura = (foto_fundo - foto_topo) x proporcao_foto.depois, ambas do registo do p218',
  };
  // As regras que autorizam uma mudanca de geometria leem-se pelo NOME no registo do produtor. A string
  // dactilografada citava uma regra que nao existe la e uma cifra de descida ja superada; uma justificacao
  // escrita a mao so pode envelhecer, por isso aborta quando o nome falta em vez de deixar a prosa sozinha.
  const REGRAS_HTML = exige(r146, 'regras_html', F146);
  const regra = (nome) => {
    const achadas = REGRAS_HTML.filter((x) => x && x.nome === nome);
    if (achadas.length !== 1) { para('ABORTA: regra ' + nome + ' lida ' + achadas.length + 'x no registo das ' + REGRAS_HTML.length); process.exit(2); }
    return achadas[0];
  };
  const citaRegra = (nomes) => nomes.map((n) => { const g = regra(n); return g.nome + ' ' + g.obtido + '/' + g.esperado; }).join(' + ');
  const NOMES_DESCIDA = REGRAS_HTML.filter((x) => x && /^qrcode_desce_(\d+)_(\d+)mm_com_a_prancha$/.test(x.nome)).map((x) => x.nome);
  if (NOMES_DESCIDA.length !== 1) { para('ABORTA: regras de descida do QR lidas: ' + JSON.stringify(NOMES_DESCIDA)); process.exit(2); }
  const parteDescida = NOMES_DESCIDA[0].match(/^qrcode_desce_(\d+)_(\d+)mm_com_a_prancha$/);
  const DESCIDA_QR = { nome: NOMES_DESCIDA[0], mm: +Number(parteDescida[1] + '.' + parteDescida[2]).toFixed(2) };
  const FONTES = {
    v145: { dir: RAIZ + '/bfr-candidata-v145-manifesto-uniesco', md5_esperado: exige(r145, 'htmlMd5', 'esperado-v145.json'), registo: 'worker-deploy-v145-uniesco/esperado-v145.json' },
    v146: { dir: RAIZ + '/bfr-candidata-v146-cracha-uniesco', md5_esperado: exige(r146, 'derivado.html.md5', F146), registo: 'bfr-candidata-v146-cracha-uniesco/' + F146 },
  };
  // Os dois directórios de candidata NÃO são bundles completos: faltam activos que a página pede.
  // Resolvê-los pelo worker publicado é o que o ar faz; cada caminho servido por aqui fica no registo.
  const PASTA_PUBLICA = RAIZ + '/worker-deploy-v145-uniesco/public';
  const EXTRAS_DECLARADOS = {
    'bfr-app-logo.png': PASTA_PUBLICA + '/bfr-app-logo.png',
    'bfr-responsive-presentation.js': PASTA_PUBLICA + '/bfr-responsive-presentation.js',
  };
  const extras = {};
  for (const nome of Object.keys(EXTRAS_DECLARADOS)) {
    if (!existsSync(EXTRAS_DECLARADOS[nome])) { para('ABORTA: activo extra ' + nome + ' nao esta em ' + EXTRAS_DECLARADOS[nome]); process.exit(2); }
    const buf = readFileSync(EXTRAS_DECLARADOS[nome]);
    extras[nome] = { caminho: EXTRAS_DECLARADOS[nome], bytes: buf.length, md5: md5(buf) };
  }
  // Os bytes do worker do ar, lidos do produtor antes de qualquer pedido, com a guarda provada num ficheiro
  // que nao a tem: sem o controlo, um extractor que devolvesse buffer vazio daria um 200 mudo e verde.
  const WORKER_MJS = PASTA_PUBLICA.replace(/\/public$/, '') + '/worker.mjs';
  let swServido;
  try { swServido = swDoWorker(WORKER_MJS); } catch (e) { para(e.message); process.exit(2); }
  const swGuardaDispara = (() => { try { swDoWorker(DECODIFICADOR); return false; } catch (e) { return /ABORTA/.test(String(e.message)); } })();
  const swDoAr = { origem: 'worker.mjs (embutido)', ficheiro: WORKER_MJS.replace(RAIZ + '/', ''), bytes: swServido.length, md5: md5(swServido) };
  const swDoRepo = existsSync(RAIZ + '/app/sw-v4.js') ? readFileSync(RAIZ + '/app/sw-v4.js') : null;
  const swNavega = (() => { const ls = swServido.toString('utf8').split('\n'); const j = ls.findIndex((l) => l.includes('.navigate(')); return j < 0 ? null : { linha: j + 1, trecho: ls[j].trim() }; })();
  // A linha da rota serve no produtor (medida) para a prosa do instrumento nao carregar um digito lembrado.
  const swRota = (() => { const ls = readFileSync(WORKER_MJS, 'utf8').split('\n'); const j = ls.findIndex((l) => l.includes("'/sw-v4.js'")); return j < 0 ? null : { linha: j + 1, trecho: ls[j].trim().slice(0, 120) }; })();
  // O worker do ar nao pode ser servido ao instrumento: a sua escuta de activate faz client.navigate(client.url),
  // a pagina recarrega a meio da corrida e o descodificador nunca chega — foi o aborto da corrida cracha4 (29/11).
  // Os bytes lidos do produtor ficam no registo para a divergencia ficar medida e nao lembrada.
  const NAO_SERVIDOS = { 'sw-v4.js': 'o activate do worker do ar recarrega a pagina e cega o instrumento', 'sw.js': 'mesmo conteudo que sw-v4.js no worker' };
  // A recusa e uma funcao pura para ter fixture: um if dentro do handler nao prova que discrimina,
  // e o oposto de servir tudo e recusar tudo dao o mesmo verde sem ela.
  const recusaDe = (rel) => (Object.prototype.hasOwnProperty.call(NAO_SERVIDOS, rel) ? NAO_SERVIDOS[rel] : null);
  const RECUSA_FIXTURES = [
    { caminho: 'sw-v4.js', esperado: 'recusado' },
    { caminho: 'sw.js', esperado: 'recusado' },
    { caminho: 'bfr-app-logo.png', esperado: 'servivel' },
    { caminho: 'manifest.json', esperado: 'servivel' },
    { caminho: 'sw-v4.js.bak', esperado: 'servivel' },
  ];
  const recusaComFalha = RECUSA_FIXTURES.filter((f) => (recusaDe(f.caminho) ? 'recusado' : 'servivel') !== f.esperado)
    .map((f) => ({ caso: f.caminho, esperado: f.esperado, obtido: recusaDe(f.caminho) ? 'recusado' : 'servivel' }));

  const servidos_do_worker = [];
  const recusados = [];
  // Os dois directorios de produto tem de existir ANTES de qualquer escrita, e nao podem ja ter
  // ficheiros: a guarda e a mesma do registo — uma corrida nunca sobrescreve a evidencia da anterior.
  if (existsSync(DIR_OUT) || existsSync(DIR_FIX)) { para('ABORTA: ' + (existsSync(DIR_OUT) ? DIR_OUT : DIR_FIX) + ' ja existe; escolha outro P220_SUF'); process.exit(2); }
  mkdirSync(DIR_FIX, { recursive: true });
  mkdirSync(DIR_OUT, { recursive: true });

  const LIMIAR = {
    tol_mm: 0.5,
    centro_mm: 0.6,
    aspect_tol: 0.15,
    folga_min_mm: 1.0,
    salto_max_por_linha: 3,
    corrida_max_px: 150,
    contraste_min: 4.5,
    cor_stop_tol: 8,
    ratio_marca_min: 1.6,
    ratio_marca_max: 2.4,
    margem_chapa_mm: 8,
    qr_mm_tol: 0.35,
    qr_descida_tol_mm: 0.17,
    justificacoes: {
      tol_mm: 'a chapa e 638x1016 px, 1 mm = 11,8 px; meio milimetro cobre o arredondamento da janela de amostragem',
      centro_mm: '0,6 mm = 7 px de folga para o centro, abaixo do qual dois cartões distintos colidiriam',
      salto_max_por_linha: 'uma rampa suave nao passa de 1 nivel por linha; 3 deixa o arredondamento do gradiente e chumba um corte',
      corrida_max_px: 'a rampa declarada muda em pelo menos um canal a cada linha; 150 px = 12,7 mm de cor identica seria uma banda visivel',
      ratio_marca_min: 'a base pintava duas palavras a 3,1 mm; a candidata uma a 3,5 mm — a aritmetica do texto da ~1,94, a banda cobre o serif',
      aspect_tol: 'cobre o arredondamento das arestas da celula sem esconder um esticamento, que daria 1,8 nesta moldura',
      contraste_min: '4,5 e o minimo WCAG AA para texto, medido do branco sobre a rampa',
      margem_chapa_mm: 'o nome nao pode sair da chapa: 54 mm medidos no canvas menos 4 mm de seguranca de cada lado',
      qr_mm_tol: 'a caixa do QR e medida por corte de limiar, nao por declaracao; 1 px a 300 dpi vale 0,085 mm e 4 px cobrem a antialiasing da prancha sem perdoar um rectangulo trocado',
      qr_descida_tol_mm: 'a descida governa-se pelo milimetro lido no nome da regra do registo do p218, nao por constante; este tol e a escala medida da chapa (638 px / 54,02 mm = 11,8 px por mm) arredondada para dois pixeis, que e o erro que a prancha comete ao pintar',
      cor_stop_tol: '8 niveis por canal e o que resta do arredondamento do gradiente em 638 px de altura; abaixo disso dois stops vizinhos seriam a mesma cor',
      ratio_marca_max: 'acima de 2,4 a palavra unica teria de ter crescido para fora da casca; a régua mede o texto pintado, nao o declarado',
      folga_min_mm: '1 mm = 11,8 px de fundo entre tintas; abaixo disso duas linhas de texto comecam a partilhar serif',
    },
  };

  const FIXTURES = [
    { nome: 'f1-400x300-8x6.png', largura: 400, altura: 300, cols: 8, linhas: 6, papel: 'quadrada em paisagem' },
    { nome: 'f2-300x400-6x8.png', largura: 300, altura: 400, cols: 6, linhas: 8, papel: 'retrato — e esta que distingue esticar de recortar' },
    { nome: 'f3-360x360-8x8.png', largura: 360, altura: 360, cols: 8, linhas: 8, papel: 'quadrada' },
    { nome: 'f4-120x90-8x6.png', largura: 120, altura: 90, cols: 8, linhas: 6, papel: 'pequena a crescer' },
    { nome: 'f5-400x300-4x6.png', largura: 400, altura: 300, cols: 4, linhas: 6, papel: 'CONTROLO — celula 2:1; uma regua cega daria 1,0 para todas' },
  ].map((f) => Object.assign(f, {
    celula_px: { largura: f.largura / f.cols, altura: f.altura / f.linhas },
    aspecto_declarado: +((f.largura / f.cols) / (f.altura / f.linhas)).toFixed(3),
  }));
  const fixDe = (nome) => FIXTURES.find((x) => x.nome === nome) || null;

  // Os tabuleiros existem em disco ANTES de qualquer pagina pedir /fixtures/<nome>: sem este passo o
  // produto recebe 404, a moldura sai nula e os portoes S4 medem a ausencia em vez de medirem o pixei.
  for (const fx of FIXTURES) {
    const buf = tabuleiro(fx.largura, fx.altura, fx.cols, fx.linhas);
    const alvo = DIR_FIX + '/' + fx.nome;
    if (existsSync(alvo)) { para('ABORTA: fixture ' + fx.nome + ' ja estava em disco'); process.exit(2); }
    writeFileSync(alvo, buf);
    const deVolta = readFileSync(alvo);
    fx.escrito_em = alvo;
    fx.bytes = deVolta.length;
    fx.md5 = md5(deVolta);
    fx.dimensao_no_ficheiro = { largura: deVolta.readUInt32BE(16), altura: deVolta.readUInt32BE(20) };
    fx.celula_quadra = Math.abs(fx.dimensao_no_ficheiro.largura / fx.cols - fx.dimensao_no_ficheiro.altura / fx.linhas) < 1e-9;
  }
  const dimensoesOk = FIXTURES.every((f) => f.dimensao_no_ficheiro && f.dimensao_no_ficheiro.largura === f.largura && f.dimensao_no_ficheiro.altura === f.altura && f.bytes > 100);

  const CASOS = [
    { nome: 'c1_nome_curto', ficheiro: 'c1-nome-curto.png', fixture: 'f1-400x300-8x6.png', espera_foto: true, student: { official_name: 'Ana Reis', classes: { year: '5', class_code: 'A' }, photo_path: 'aluno-ana.png' } },
    { nome: 'c2_nome_longo_duas_linhas', ficheiro: 'c2-nome-longo.png', fixture: 'f2-300x400-6x8.png', espera_foto: true, student: { official_name: 'Maria Clara Barbosa Ferreira Neto', classes: { year: '9', class_code: 'B' }, photo_path: 'aluno-maria.png' } },
    { nome: 'c3_nome_com_acentos', ficheiro: 'c3-nome-acentos.png', fixture: 'f3-360x360-8x8.png', espera_foto: true, student: { official_name: 'Constança Guimarães', classes: { year: '7', class_code: 'C' }, photo_path: 'aluno-constanca.png' } },
    { nome: 'c4_sem_foto', ficheiro: 'c4-sem-foto.png', fixture: null, espera_foto: false, student: { official_name: 'Pedro Souza', classes: { year: '6', class_code: 'A' }, photo_path: '' } },
    { nome: 'c5_sem_turma', ficheiro: 'c5-sem-turma.png', fixture: 'f1-400x300-8x6.png', espera_foto: true, student: { official_name: 'Luana Pinto', photo_path: 'aluno-luana.png' } },
    { nome: 'c6_palavra_unica_gigante', ficheiro: 'c6-palavra-gigante.png', fixture: 'f4-120x90-8x6.png', espera_foto: true, student: { official_name: 'Anticonstitucionalissimamente', classes: { year: '8', class_code: 'D' }, photo_path: 'aluno-anticon.png' } },
    { nome: 'c7_controlo_da_regua', ficheiro: 'c7-controlo-regua.png', fixture: 'f5-400x300-4x6.png', espera_foto: true, student: { official_name: 'Ivo Costa', classes: { year: '4', class_code: 'B' }, photo_path: 'aluno-ivo.png' } },
  ].map((c, i) => Object.assign(c, { badge: { badge_token: tokenDe(i + 1) }, indice: i }));

  // A pagina pede a foto pelo photo_path do aluno, nao pelo nome do tabuleiro. O produto construira
  // /r/<fonte>/fixtures/<photo_path>, por isso cada fixture e escrito tambem com o nome que ele vai
  // pedir, com os mesmos bytes: a geometria declarada fica no fixture, o pedido fica no alias.
  const aliases = [];
  for (const c of CASOS) {
    if (!c.espera_foto) continue;
    const fx = fixDe(c.fixture);
    const nome = c.student.photo_path;
    if (!fx || !nome) { para('ABORTA: caso ' + c.nome + ' espera foto sem fixture ou sem photo_path'); process.exit(2); }
    const origem = DIR_FIX + '/' + fx.nome;
    const alvo = DIR_FIX + '/' + nome;
    if (existsSync(alvo)) { para('ABORTA: alias ' + nome + ' ja estava em disco'); process.exit(2); }
    writeFileSync(alvo, readFileSync(origem));
    const deVolta = readFileSync(alvo);
    c.foto_no_disco = { nome: nome, bytes: deVolta.length, md5: md5(deVolta), igual_ao_fixture: md5(deVolta) === fx.md5 };
    aliases.push({ caso: c.nome, photo_path: nome, fixture: fx.nome, bytes: deVolta.length, md5: c.foto_no_disco.md5, igual_ao_fixture: c.foto_no_disco.igual_ao_fixture });
  }

  const pedidos = [];
  const guardados = [];
  const foraDoPlano = [];
  const servidor = createServer((req, res) => {
    let url;
    try { url = new URL(req.url, 'http://127.0.0.1'); } catch (e) { res.writeHead(400); return res.end(); }
    const partes = decodeURIComponent(url.pathname).split('/').filter(Boolean);
    const fim = (status, corpo, tipo) => {
      pedidos.push({ metodo: req.method, caminho: url.pathname, status });
      res.writeHead(status, { 'content-type': tipo || 'text/plain; charset=utf-8', 'cache-control': 'no-store' });
      res.end(corpo);
    };
    if (partes[0] === 'instrumento' && partes[1] === 'jsqr.js') return fim(200, readFileSync(DECODIFICADOR), 'application/javascript; charset=utf-8');
    // O HTML pede activos por caminho absoluto e o worker publicado serve-os; o resto e asset de ./public.
    // Um 404 aqui seria do instrumento, nao do produto, por isso resolvo pela mesma ordem que o ar: public,
    // extras, pacote. Excepcao medida: os caminhos de NAO_SERVIDOS sao recusados de proposito (S5 no cabecalho).
    if (partes.length === 1) {
      const rel = partes[0].replace(/[^a-zA-Z0-9.\-]/g, '');
      const motivo = recusaDe(rel);
      if (motivo) { recusados.push({ caminho: rel, motivo: motivo }); return fim(404, 'fora do plano do instrumento: ' + motivo); }
      const mime = rel.endsWith('.js') ? 'application/javascript; charset=utf-8' : rel.endsWith('.png') ? 'image/png'
        : rel.endsWith('.json') ? 'application/json; charset=utf-8' : rel.endsWith('.svg') ? 'image/svg+xml' : 'application/octet-stream';
      const candidatos = [PASTA_PUBLICA + '/' + rel, EXTRAS_DECLARADOS[rel] || '', FONTES.v146.dir + '/' + rel, FONTES.v145.dir + '/' + rel].filter(Boolean);
      const achado = candidatos.find((cand) => cand.startsWith(RAIZ + '/') && existsSync(cand) && statSync(cand).isFile());
      if (achado) { servidos_do_worker.push({ fonte: 'raiz', caminho: rel, origem: achado.replace(RAIZ + '/', '') }); return fim(200, readFileSync(achado), mime); }
    }
    if (partes[0] !== 'r' || !FONTES[partes[1]]) { foraDoPlano.push(req.method + ' ' + url.pathname); return fim(404, 'fora do plano'); }
    const fonte = FONTES[partes[1]];
    if (partes[2] === 'produto') return fim(200, readFileSync(fonte.dir + '/index.html'), 'text/html; charset=utf-8');
    if (partes[2] === 'fixtures' && partes[3]) {
      const alvo = DIR_FIX + '/' + partes[3].replace(/[^a-z0-9.\-]/gi, '');
      if (!existsSync(alvo)) return fim(404, 'fixture inexistente');
      return fim(200, readFileSync(alvo), 'image/png');
    }
    if (partes[2] === 'renders' && partes[3]) {
      const alvo = DIR_OUT + '/' + partes[1] + '-png-' + partes[3].replace(/[^a-z0-9.\-]/gi, '-');
      if (!existsSync(alvo)) return fim(404, 'render inexistente');
      return fim(200, readFileSync(alvo), 'image/png');
    }
    if (partes[2] === 'guardar' && (partes[3] === 'png' || partes[3] === 'pdf') && partes[4]) {
      const trozos = [];
      req.on('data', (d) => trozos.push(d));
      req.on('end', () => {
        const buf = Buffer.from(Buffer.concat(trozos).toString('utf8'), 'base64');
        const nome = partes[1] + '-' + partes[3] + '-' + partes[4].replace(/[^a-z0-9.\-]/gi, '-');
        const alvo = DIR_OUT + '/' + nome;
        const existe = existsSync(alvo);
        pedidos.push({ metodo: 'POST', caminho: url.pathname, status: existe ? 409 : 200 });
        if (existe) { res.writeHead(409); return res.end('ja existia'); }
        writeFileSync(alvo, buf);
        guardados.push({ caminho: alvo, bytes: buf.length, md5: md5(buf), tipo: partes[3], ficheiro: partes[4] });
        res.writeHead(200, { 'content-type': 'application/json' });
        res.end(JSON.stringify({ bytes: buf.length, md5: md5(buf), caminho: alvo }));
      });
      return;
    }
    const rel = partes.slice(2).join('/');
    if (rel && !rel.includes('..') && !rel.startsWith('/')) {
      const disco = fonte.dir + '/' + rel;
      const tipoDe = (p) => p.endsWith('.json') ? 'application/json; charset=utf-8' : p.endsWith('.png') ? 'image/png'
        : p.endsWith('.js') ? 'application/javascript; charset=utf-8' : p.endsWith('.svg') ? 'image/svg+xml'
        : p.endsWith('.pdf') ? 'application/pdf' : 'application/octet-stream';
      if (existsSync(disco) && statSync(disco).isFile()) return fim(200, readFileSync(disco), tipoDe(rel));
      if (EXTRAS_DECLARADOS[rel]) return fim(200, readFileSync(EXTRAS_DECLARADOS[rel]), tipoDe(rel));
      const noWorker = PASTA_PUBLICA + '/' + rel;
      if (noWorker.startsWith(PASTA_PUBLICA + '/') && existsSync(noWorker) && statSync(noWorker).isFile()) {
        servidos_do_worker.push({ fonte: partes[1], caminho: rel });
        return fim(200, readFileSync(noWorker), tipoDe(rel));
      }
    }
    return fim(404, 'nao servido por este plano');
  });
  const escuta = new Promise((res, rej) => { servidor.once('listening', () => res(true)); servidor.once('error', (e) => rej(new Error('porta ' + PORTO_HTTP + ' indisponivel: ' + e.code))); });
  servidor.listen(PORTO_HTTP, '127.0.0.1');

  const portoes = [];
  let total = 0, falhas = 0;
  const checa = (nome, passou, detalhe) => { total += 1; if (!passou) falhas += 1; portoes.push({ nome, passou: !!passou, detalhe: detalhe === undefined ? null : detalhe }); };
  const leitorAborta = (() => { try { exige({ a: {} }, 'a.b', 'fixture'); return false; } catch (e) { return /ABORTA/.test(String(e.message)); } })();

  const registo = {
    programa: 'scripts/p220-prova-no-browser-do-cracha.mjs',
    em: new Date().toISOString(),
    sufixo: SUF,
    pergunta: 'o cracha desenhado pelo produto mostra a marca uma vez, tem fundo uniforme sem cortes, foto proporcional, nada sobreposto e o QR continua legivel em leitura real?',
    instrumento: { ficheiro: 'scripts/p219-instrumento.js', bytes: statSync(INSTRUMENTO).size, md5: md5(readFileSync(INSTRUMENTO)) },
    emissor_bytes: Buffer.byteLength(EU, 'utf8'), emissor_md5: md5(EU),
    descodificador: { ficheiro: 'scripts/vendor/jsqr-1.4.0.js', bytes: statSync(DECODIFICADOR).size, md5: md5(readFileSync(DECODIFICADOR)) },
    leitores_de_rotas: { aborta_na_rota_falta: leitorAborta, le_a_rota_valida: exige({ a: { b: 7 } }, 'a.b', 'fixture') },
    service_worker: { origem: swDoAr.origem, ficheiro: swDoAr.ficheiro, bytes: swDoAr.bytes, md5: swDoAr.md5, aborta_sem_declaracao: swGuardaDispara, servido_nesta_corrida: false, motivo_da_recusa: NAO_SERVIDOS['sw-v4.js'], prova_lida_no_produtor: swNavega, roteamento_no_produtor: swRota, copia_do_repo: swDoRepo ? { bytes: swDoRepo.length, md5: md5(swDoRepo), identica_a_servida: md5(swDoRepo) === swDoAr.md5 } : null },
    activos_extras: extras,
    geometria_esperada_lida_do_produtor: geo,
    rampa_lida_do_produtor: rampa,
    limiares: LIMIAR,
    fixtures: FIXTURES,
    tokens: { sinteticos: true, procedurais: 'tokenDe(i) — hex deriva do indice, nenhum segredo em disco', forma: '8-4-4-4-12 (coluna badge_token, lida do DDL p73-pen42-ddl-candidata.sql)', quantidade: CASOS.length },
    casos: CASOS.map((c) => ({ caso: c.nome, ficheiro: c.ficheiro, fixture: c.fixture, espera_foto: c.espera_foto, nome: c.student.official_name, turma_declara: c.student.classes ? (c.student.classes.year + ' / ' + c.student.classes.class_code) : 'sem classes na linha', token: c.badge.badge_token })),
    corridas: {},
    portoes: { total: 0, falhas: 0 },
  };
  const gravaCurso = () => { try { writeFileSync(CURSO, JSON.stringify(registo, null, 2) + '\n'); } catch (e) {} };

  const EXP_META = "(function(){var ch=['og:title','og:site_name','og:description','og:image','twitter:title','twitter:image','application-name','apple-mobile-web-app-title','theme-color','description'];var ms=[].slice.call(document.querySelectorAll('meta')).filter(function(m){var k=m.getAttribute('property')||m.getAttribute('name');return ch.indexOf(k)>=0}).map(function(m){return {chave:m.getAttribute('property')||m.getAttribute('name'),valor:(m.getAttribute('content')||'').slice(0,120)}});var im=[].slice.call(document.querySelectorAll('img')).map(function(i){return i.getAttribute('src')||''}).filter(Boolean);return {titulo:(document.title||'').slice(0,120),metas:ms,imagens:Array.from(new Set(im)).slice(0,40),manifest:(document.querySelector('link[rel=manifest]')||{}).href||null}})()";

  const correr = async () => {
    await escuta;
    if (existsSync(PERFIL)) rmSync(PERFIL, { recursive: true, force: true });
    mkdirSync(PERFIL, { recursive: true });
    const chrome = spawn(CHROME, ['--remote-debugging-port=' + PORTO_CDP, '--user-data-dir=' + PERFIL, '--headless=new', '--window-size=1200,1500', '--no-first-run', '--no-default-browser-check', '--disable-gpu', 'about:blank'], { stdio: 'ignore' });
    let fecho = false;
    const abortar = (c, m) => { if (!fecho) { fecho = true; try { spawn('taskkill', ['/pid', String(chrome.pid), '/t', '/f'], { stdio: 'ignore' }); } catch (e) {} } para('PAROU: ' + m); process.exit(c); };
    const vigia = setTimeout(() => abortar(3, 'vigia de 540 s'), 540000);
    let alvos = [];
    for (let i = 0; i < 90; i++) { try { alvos = await (await fetch('http://127.0.0.1:' + PORTO_CDP + '/json', { signal: AbortSignal.timeout(3000) })).json(); if (alvos.some((t) => t.type === 'page')) break; } catch (e) {} await new Promise((r) => setTimeout(r, 400)); }
    const alvoPagina = alvos.find((t) => t.type === 'page');
    if (!alvoPagina) abortar(1, 'sem alvo page do Chrome');
    const ws = new WebSocket(alvoPagina.webSocketDebuggerUrl);
    ws.onclose = () => { if (!fecho) abortar(4, 'websocket fechado a meio'); };
    await Promise.race([new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; }), new Promise((_, rej) => setTimeout(() => rej(new Error('ws')), 30000))]).catch((e) => abortar(5, String(e)));
    let seq = 0;
    const pend = new Map();
    let excecoes = [], errosConsola = [], logErros = [], falhasRede = [], respostasRede = [];
    const nomesPedidos = new Map();
    ws.onmessage = (ev) => {
      const m = JSON.parse(ev.data);
      if (m.id && pend.has(m.id)) { const p = pend.get(m.id); pend.delete(m.id); m.error ? p.rej(new Error(m.error.message)) : p.res(m.result); return; }
      const P = m.params || {};
      if (m.method === 'Runtime.exceptionThrown') excecoes.push(String((P.exceptionDetails && P.exceptionDetails.exception && P.exceptionDetails.exception.description) || (P.exceptionDetails && P.exceptionDetails.text) || '').slice(0, 200));
      if (m.method === 'Runtime.consoleAPICalled' && P.type === 'error') errosConsola.push((P.args || []).map((a) => String(a.value === undefined ? a.description : a.value)).join(' ').slice(0, 160));
      if (m.method === 'Log.entryAdded' && P.entry && P.entry.level === 'error') logErros.push({ texto: String(P.entry.text || '').slice(0, 160), url: String(P.entry.url || '').replace(/^https?:\/\/[^/]+/, '').split('?')[0] });
      if (m.method === 'Network.requestWillBeSent') nomesPedidos.set(P.requestId, String(P.request.url).split('?')[0]);
      if (m.method === 'Network.responseReceived') respostasRede.push({ url: nomesPedidos.get(P.requestId) || String(P.request.url), codigo: P.response.status });
      if (m.method === 'Network.loadingFailed') falhasRede.push({ url: nomesPedidos.get(P.requestId) || '?', erro: P.errorText, bloqueado: P.blockedReason || null });
    };
    const send = (method, params) => new Promise((res, rej) => { const i = ++seq; pend.set(i, { res, rej }); try { ws.send(JSON.stringify({ id: i, method, params: params || {} })); } catch (e) { rej(e); } });
    const E = async (expr) => {
      const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
      if (r.exceptionDetails) throw new Error('eval: ' + String((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || r.exceptionDetails.text).slice(0, 260));
      return r.result && r.result.value;
    };
    await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable'); await send('Log.enable');
    await send('Emulation.setDeviceMetricsOverride', { width: 1200, height: 1500, deviceScaleFactor: 1, mobile: false });

    const corpoInstrumento = readFileSync(INSTRUMENTO, 'utf8');
    const s = {};
    for (const chave of ['v145', 'v146']) {
      const f = FONTES[chave];
      excecoes = []; errosConsola = []; logErros = []; falhasRede = []; respostasRede = [];
      pedidos.length = 0; guardados.length = 0; foraDoPlano.length = 0;
      const htmlBuf = readFileSync(f.dir + '/index.html');
      const html = htmlBuf.toString('utf8');
      const abre = html.indexOf('<script id="bfr-core-runtime"');
      const inicio = abre < 0 ? -1 : html.indexOf('>', abre) + 1;
      const corte = abre < 0 ? -1 : html.indexOf('</script>', inicio);
      const nucleo = corte < 0 ? null : html.slice(inicio, corte);
      s[chave] = {
        origem: 'http://127.0.0.1:' + PORTO_HTTP + '/r/' + chave + '/produto',
        registo_de_proveniencia: f.registo,
        html: { bytes: htmlBuf.length, md5_lido: md5(htmlBuf), md5_esperado: f.md5_esperado },
        nucleo: nucleo === null ? null : { caracteres: nucleo.length, sha256_no_node: sha256(Buffer.from(nucleo, 'utf8')) },
      };
      await send('Page.navigate', { url: s[chave].origem });
      for (let i = 0; i < 100; i++) { let tem = false; try { tem = await E("!!document.getElementById('bfr-core-runtime')"); } catch (e) {} if (tem) break; await new Promise((r) => setTimeout(r, 300)); }
      try { await E("navigator.serviceWorker ? navigator.serviceWorker.getRegistrations().then((r)=>Promise.all(r.map((x)=>x.unregister()))).catch(()=>0) : 0"); } catch (e) {}
      await E(corpoInstrumento);
      s[chave].instrumento_disponivel = await E("typeof window.__P219");
      s[chave].pronto = await E("window.__P219.pronto()");
      s[chave].metadata = await E(EXP_META);
      s[chave].casos = await E('window.__P219.corre(' + JSON.stringify(CASOS.map((c) => ({ nome: c.nome, ficheiro: c.ficheiro, origem: chave, espera_foto: c.espera_foto, fixture: c.fixture, student: c.student, badge: c.badge }))) + ')');
      s[chave].folha = [];
      for (let i = 0; i < CASOS.length; i++) { try { s[chave].folha.push(Object.assign({ indice: i, caso: CASOS[i].nome }, await E('window.__P219.mostraCartao(' + i + ')'))); } catch (e) { s[chave].folha.push({ indice: i, caso: CASOS[i].nome, erro: String(e.message).slice(0, 160) }); } }
      s[chave].ecra = await E("({largura:window.innerWidth,altura:window.innerHeight,scroll_horizontal:document.documentElement.scrollWidth})");
      s[chave].pedidos_locais = pedidos.slice();
      s[chave].caminhos_404 = pedidos.filter((p) => p.status === 404).map((p) => p.caminho);
      s[chave].fora_do_plano = foraDoPlano.slice(0, 20);
      s[chave].guardados = guardados.slice();
      s[chave].rede = { respostas: respostasRede.length, externos_200: respostasRede.filter((r) => r.codigo === 200 && String(r.url).indexOf('127.0.0.1') !== 0).length, falhas: falhasRede.slice(0, 12) };
      s[chave].excecoes = excecoes.slice(0, 8);
      s[chave].erros_consola = errosConsola.slice(0, 8);
      s[chave].log_erros = logErros.slice(0, 8);
      registo.corridas[chave] = s[chave];
      gravaCurso();
      para('[' + chave + '] casos=' + s[chave].casos.length + ' com_erro=' + s[chave].casos.filter((c) => c.erro).length + ' gravados=' + s[chave].guardados.length + ' 404_locais=' + s[chave].caminhos_404.length + ' excecoes=' + s[chave].excecoes.length);
    }

    const a = s.v145, b = s.v146;
    const casosA = a.casos || [], casosB = b.casos || [];
    const bons = casosB.filter((c) => !c.erro);
    const bonsA = casosA.filter((c) => !c.erro);
    const rota = (lista, nome) => lista.find((c) => c.nome === nome) || null;
    const plano = (c) => CASOS.find((x) => x.nome === c.nome) || {};

    // proveniência
    checa('g01_a_pagina_da_base_e_a_publicada', a.html.md5_lido === a.html.md5_esperado, { medido: a.html.md5_lido, esperado: a.html.md5_esperado, lido_de: a.registo_de_proveniencia });
    checa('g02_a_pagina_da_candidata_e_a_derivada', b.html.md5_lido === b.html.md5_esperado, { medido: b.html.md5_lido, esperado: b.html.md5_esperado, veredito_do_produtor: exige(r146, 'veredito', F146) });
    checa('g03_sao_dois_ficheiros_diferentes', a.html.md5_lido !== b.html.md5_lido, { v145: { bytes: a.html.bytes, md5: a.html.md5_lido }, v146: { bytes: b.html.bytes, md5: b.html.md5_lido }, delta_bytes: b.html.bytes - a.html.bytes, delta_declado: exige(r146, 'derivado.html.delta_bytes', F146) });
    const nucleoBate = (x) => !!x.nucleo && x.nucleo.caracteres > 1000 && !!x.pronto && x.pronto.core_sha256 === x.nucleo.sha256_no_node && x.pronto.core_bytes === x.nucleo.caracteres;
    checa('g04_quem_desenha_e_o_codigo_do_ficheiro_da_base', nucleoBate(a), { no_node: a.nucleo && a.nucleo.sha256_no_node, no_browser: a.pronto && a.pronto.core_sha256, caracteres: a.nucleo && a.nucleo.caracteres });
    checa('g05_quem_desenha_e_o_codigo_do_ficheiro_da_candidata', nucleoBate(b), { no_node: b.nucleo && b.nucleo.sha256_no_node, no_browser: b.pronto && b.pronto.core_sha256, caracteres: b.nucleo && b.nucleo.caracteres });
    checa('g06_o_produto_expoe_as_funcoes_do_cracha', (b.pronto.faltam || []).length === 0 && bons.length === CASOS.length, { faltam: b.pronto.faltam, inject: b.pronto.inject, desenhados_sem_erro: bons.length, erros: casosB.filter((c) => c.erro).map((c) => ({ caso: c.nome, erro: c.erro })) });
    checa('g07_a_duplicacao_vive_no_texto_da_base_e_nao_no_da_candidata', a.pronto.duplicado_no_texto_do_core === true && b.pronto.duplicado_no_texto_do_core === false, { base: a.pronto.duplicado_no_texto_do_core, candidata: b.pronto.duplicado_no_texto_do_core, marcas_no_core: { base: a.pronto.marcas_no_texto_do_core, candidata: b.pronto.marcas_no_texto_do_core }, duplicados_removidos_declados: exige(r146, 'geometria.duplicados_removidos', F146) });
    checa('g08_a_marca_antiga_nao_aparece_no_codigo_do_cracha', a.pronto.velhas_no_texto_do_core === 0 && b.pronto.velhas_no_texto_do_core === 0, { base: a.pronto.velhas_no_texto_do_core, candidata: b.pronto.velhas_no_texto_do_core, agulha: VELHA });
    checa('g09_a_face_do_nome_assentou_antes_da_medicao', b.pronto.fontes.depois === true && a.pronto.fontes.depois === true, { candidada: b.pronto.fontes, base: a.pronto.fontes, nota: 'o nome e Playfair Display 600; sem a face assentada a largura medida nao e a da producao' });

    // §2 — a marca uma vez
    // A linha da marca e a mais ALTA do cabecalho, nao a mais larga: na candidata a linha mais larga e o
    // subtitulo (21,84 mm a 1,27 mm de altura) e a marca e mais estreita e mais alta (15,49 mm a 2,54 mm).
    // Comparar a mais larga das duas paginas media duas faces tipograficas diferentes; medir a altura e o
    // que apanha a palavra da marca em cada pagina. As duas linhas ficam no registo para a escolha se poder
    // confrontar.
    const linhaDaMarca = (c) => (c.linhas_do_cabecalho || []).reduce((m, l) => ((m && m.altura_px >= l.altura_px) ? m : l), null);
    const topoA = linhaDaMarca(bonsA[0] || {}), topoB = linhaDaMarca(bons[0] || {});
    const ratio = (topoA && topoB && topoB.largura_mm) ? +(topoA.largura_mm / topoB.largura_mm).toFixed(3) : null;
    const contagens = bons.map((c) => ({ caso: c.nome, nova: c.ocorrencias_da_marca_na_folha, velha: c.ocorrencias_da_marca_velha_na_folha, cabecalho: (c.linhas_do_cabecalho || []).length }));
    const contagensBase = casosA.map((c) => ({ caso: c.nome, nova: c.ocorrencias_da_marca_na_folha, velha: c.ocorrencias_da_marca_velha_na_folha, erro: c.erro || null }));
    checa('g10_s2_a_folha_da_candidata_mostra_a_marca_uma_sozinha', bons.length === CASOS.length && contagens.every((x) => x.nova === 1 && x.velha === 0), { candidada: contagens, base: contagensBase, nota: 'a coluna da base e a prova de que a regua conta: la a palavra sai duas vezes' });
    checa('g11_s2_a_base_pintava_o dobro da_largura_de_marca', ratio !== null && ratio >= LIMIAR.ratio_marca_min && ratio <= LIMIAR.ratio_marca_max, { base: topoA, candidata: topoB, ratio, banda: [LIMIAR.ratio_marca_min, LIMIAR.ratio_marca_max], selecao: 'a linha mais alta do cabecalho de cada pagina = a palavra da marca', linhas_da_base: (bonsA[0] || {}).linhas_do_cabecalho, linhas_da_candidata: (bons[0] || {}).linhas_do_cabecalho });
    checa('g12_s2_a_regua_nao_e_cega_na_base', contagensBase.length === CASOS.length && contagensBase.every((x) => typeof x.nova === 'number' && typeof x.velha === 'number'), { base: contagensBase, candidada: contagens });

    // §3 — o fundo em píxeis
    const col = (c, k) => ((c.fundo_colunas || {})[k] || {});
    const fora = bons.map((c) => ({ caso: c.nome, esq: col(c, 'fora_esquerda'), dir: col(c, 'fora_direita') }));
    checa('g13_s3_a_rampa_nao_tem_cortes', fora.length === CASOS.length && fora.every((x) => x.esq.maior_salto_por_linha <= LIMIAR.salto_max_por_linha && x.dir.maior_salto_por_linha <= LIMIAR.salto_max_por_linha), fora.map((x) => ({ caso: x.caso, salto_esq: x.esq.maior_salto_por_linha, na_linha_mm: x.esq.y_do_maior_salto_mm, salto_dir: x.dir.maior_salto_por_linha })));
    // Medido no cracha7: fora do cartao a rampa inverte por degraus de amplitude 1 (dithering da quantizacao
    // de 8 bits) e o total de reversoes e 220/255 la dentro, onde a aresta do cartao existe de proposito. A
    // contagem pura nao discrimina as duas classes; a contagem de reversoes de amplitude >= 2 discrimina, com
    // o dentro/fora do mesmo registo como par medido — o portao nao pode ficar cego ao ruido de 1 nivel.
    checa('g14_s3_a_rampa_nao_inverte_nenhum_canal', fora.every((x) => x.esq.reversoes_ge2.total === 0 && x.dir.reversoes_ge2.total === 0), fora.map((x) => ({ caso: x.caso, esq: x.esq.reversoes, esq_ge2: x.esq.reversoes_ge2, esq_amp_max: x.esq.maior_amplitude_de_reversao, dir: x.dir.reversoes, dir_ge2: x.dir.reversoes_ge2, dir_amp_max: x.dir.maior_amplitude_de_reversao })));
    checa('g15_s3_a_rampa_nao_tem_patamares', fora.every((x) => x.esq.maior_corrida_identica_px <= LIMIAR.corrida_max_px && x.dir.maior_corrida_identica_px <= LIMIAR.corrida_max_px), fora.map((x) => ({ caso: x.caso, corrida_esq: x.esq.maior_corrida_identica_px, desde_mm: x.esq.y_da_maior_corrida_mm, corrida_dir: x.dir.maior_corrida_identica_px, cores_distintas: x.esq.cores_distintas, linhas_varridas: x.esq.linhas_varridas })));
    const dentro = bons.map((c) => { const d = col(c, 'dentro_do_cartao'); return { caso: c.nome, x_mm: d.x_mm, salto: d.maior_salto_por_linha, reversoes: (d.reversoes || {}).total, reversoes_ge2: (d.reversoes_ge2 || {}).total, amp_max: d.maior_amplitude_de_reversao, cores: d.cores_distintas }; });
    checa('g16_s3_a_regua_de_cortes_dispara_onde_o_corte_existe', dentro.every((x) => x.salto > 40 && x.reversoes_ge2 > 2), { nota: 'a mesma funcao, corrida na coluna do cartao, onde as arestas existem de proposito; a ge2 e o contraprova do g14 — mesma varredura, classe que so a amplitude separa', dentro });
    const pelaPos = (c, ymm) => (c.fundo_medido || []).find((x) => Math.abs(x.y_mm - ymm) < 0.25) || null;
    const perto = (rgb, hexStop) => !!rgb && !!hexParaRgb(hexStop) && rgb.every((v, i) => Math.abs(v - hexParaRgb(hexStop)[i]) <= LIMIAR.cor_stop_tol);
    const pos = rampa.map((r) => +(+r.pos * 86).toFixed(2));
    const amostras = bons.map((c) => {
      const ini = hexParaRgb(col(c, 'fora_esquerda').cor_ini);
      const fim = hexParaRgb(col(c, 'fora_esquerda').cor_fim);
      const meio = pelaPos(c, pos[1]);
      const tres = pelaPos(c, pos[2]);
      return {
        caso: c.nome,
        lidos: { topo: ini, meio: meio && hexParaRgb(meio.hex), tres_quartos: tres && hexParaRgb(tres.hex), fundo: fim },
        declarados: rampa.map((r) => hexParaRgb(r.cor)),
        bate: { topo: perto(ini, rampa[0].cor), meio: perto(meio && hexParaRgb(meio.hex), rampa[1].cor), tres_quartos: perto(tres && hexParaRgb(tres.hex), rampa[2].cor), fundo: perto(fim, rampa[3].cor) },
      };
    });
    checa('g17_s3_os_pontos_do_meio_da_rampa_batem_com_o_registo', amostras.length === CASOS.length && amostras.every((x) => x.bate.meio && x.bate.tres_quartos), amostras.map((x) => ({ caso: x.caso, bate: x.bate, lidos: x.lidos, declarados: x.declarados, posicoes_mm: pos, tolerancia: LIMIAR.cor_stop_tol })));
    checa('g18_s3_o_primeiro_e_o_ultimo_pixel_da_coluna_batem', amostras.every((x) => x.bate.topo && x.bate.fundo), amostras.map((x) => ({ caso: x.caso, topo: x.lidos.topo, declarado_topo: x.declarados[0], fundo: x.lidos.fundo, declarado_fundo: x.declarados[3] })));
    checa('g19_s3_o_fundo_e_azul_em_todas_as_amostras', bons.every((c) => (c.fundo_medido || []).length === 10 && c.fundo_medido.every((x) => x.dominante_azul === true)), bons.map((c) => ({ caso: c.nome, amostras: (c.fundo_medido || []).length, nao_azuis: (c.fundo_medido || []).filter((x) => !x.dominante_azul).map((x) => [x.y_mm, x.hex]) })));
    const contrastes = bons.map((c) => { const l = (c.fundo_medido || []).map((x) => x.contraste_com_branco); return { caso: c.nome, minimo: l.length ? Math.min.apply(null, l) : null, maximo: l.length ? Math.max.apply(null, l) : null }; });
    checa('g20_s3_o_branco_tem_contraste_minimo_de_45_em_toda_a_rampa', contrastes.every((x) => x.minimo !== null && x.minimo >= LIMIAR.contraste_min), { minimo_geral: Math.min.apply(null, contrastes.map((x) => x.minimo)), por_caso: contrastes });

    // §4 — a foto
    const caixas = bons.filter((c) => c.espera_foto).map((c) => {
      const fx = c.caixa_da_foto || {};
      const cel = c.celulas_da_foto || {};
      const f = fixDe((plano(c) || {}).fixture) || {};
      return { caso: c.nome, fixture: (plano(c) || {}).fixture, aspecto_esperado: f.aspecto_declarado, x_mm: fx.x_mm, centro_x_mm: fx.centro_x_mm, largura_mm: fx.largura_mm,
        altura_mm: (typeof fx.fundo_mm === 'number' && typeof fx.y_mm === 'number') ? +(fx.fundo_mm - fx.y_mm).toFixed(2) : null,
        y_ini_mm: fx.y_mm, y_fim_mm: fx.fundo_mm, aspecto_medido: cel.aspecto, celula_px: [cel.celula_horizontal_px, cel.celula_vertical_px], corridas: [cel.corridas_na_linha, cel.corridas_na_coluna] };
    });
    const xEsqEsperado = +(27 - geo.foto_largura / 2).toFixed(2);
    const desvios = caixas.map((x) => ({
      caso: x.caso,
      d_largura: typeof x.largura_mm === 'number' ? +(x.largura_mm - geo.foto_largura).toFixed(2) : null,
      d_x: typeof x.x_mm === 'number' ? +(x.x_mm - xEsqEsperado).toFixed(2) : null,
      d_centro: typeof x.centro_x_mm === 'number' ? +(x.centro_x_mm - 27).toFixed(2) : null,
      d_y_ini: typeof x.y_ini_mm === 'number' ? +(x.y_ini_mm - geo.foto_topo).toFixed(2) : null,
      d_y_fim: typeof x.y_fim_mm === 'number' ? +(x.y_fim_mm - geo.foto_fundo).toFixed(2) : null,
    }));
    checa('g21_s4_o_quadro_da_foto_e_o_que_o_produtor_declara', caixas.length === 6 && desvios.every((d) => ['d_largura', 'd_x', 'd_centro', 'd_y_ini', 'd_y_fim'].every((k) => typeof d[k] === 'number' && Math.abs(d[k]) <= LIMIAR.tol_mm)), { esperado_mm: { x: xEsqEsperado, largura: geo.foto_largura, y_ini: geo.foto_topo, y_fim: geo.foto_fundo, centro: 27 }, desvios });
    const aspectosOk = caixas.filter((x) => typeof x.aspecto_medido === 'number' && typeof x.aspecto_esperado === 'number' && Math.abs(x.aspecto_medido - x.aspecto_esperado) <= LIMIAR.aspect_tol).length;
    checa('g22_s4_a_celula_do_tabuleiro_mantem_a_proporcao', caixas.length === 6 && aspectosOk === 6, caixas.map((x) => ({ caso: x.caso, fixture: x.fixture, esperado: x.aspecto_esperado, medido: x.aspecto_medido, celula_px: x.celula_px, corridas: x.corridas })));
    const retrato = caixas.find((x) => x.fixture === 'f2-300x400-6x8.png');
    const controlo = caixas.find((x) => x.fixture === 'f5-400x300-4x6.png');
    checa('g23_s4_o_retrato_lee_como_retrato', !!retrato && typeof retrato.aspecto_medido === 'number' && retrato.aspecto_medido <= 1 + LIMIAR.aspect_tol, { esperado: retrato && retrato.aspecto_esperado, medido: retrato && retrato.aspecto_medido, nota: 'um esticamento para a moldura daria ~1,8, porque a moldura e 28 x 20,7 mm' });
    checa('g24_s4_a_regua_enxerga_a_celula_2_1_do_controlo', !!controlo && typeof controlo.aspecto_medido === 'number' && controlo.aspecto_medido > 1.6, { esperado: controlo && controlo.aspecto_esperado, medido: controlo && controlo.aspecto_medido, nota: 'se a regua devolvesse 1,0 por construcao, este portao estaria vermelho' });
    const caixaBase = ((bonsA.find((c) => c.espera_foto) || {}).caixa_da_foto) || null;
    const antes = +exige(r146, 'geometria.proporcao_foto.antes', F146);
    const qAntes = exige(r146, 'geometria.quadro_foto.antes', F146);
    const qDepois = exige(r146, 'geometria.quadro_foto.depois', F146);
    const aspectoBase = caixaBase && typeof caixaBase.largura_mm === 'number' && typeof caixaBase.altura_mm === 'number'
      ? +(caixaBase.largura_mm / caixaBase.altura_mm).toFixed(5) : null;
    // O quadro declarado de cada pagina le-se no registo do p218; a tinta, no pixei. A base nao cumpria o
    // quadro (e o g57 que o registra), por isso comparar o aspecto da base com o aspecto declarado da base
    // nao media a candidata: media a avaria e dava-lhe o nome de regressao.
    const alturaBase = (caixaBase && typeof caixaBase.fundo_mm === 'number' && typeof caixaBase.y_mm === 'number') ? +(caixaBase.fundo_mm - caixaBase.y_mm).toFixed(2) : null;
    const caixaCand = caixas.find((x) => typeof x.largura_mm === 'number' && typeof x.altura_mm === 'number') || null;
    const aspectoCand = caixaCand ? +(caixaCand.largura_mm / caixaCand.altura_mm).toFixed(5) : null;
    const quadroDepoisAspecto = +(qDepois.largura / qDepois.altura).toFixed(5);
    checa('g25_s4_a_moldura_alargou_e_a_ficha_bate_com_o_quadro_declado',
      aspectoCand !== null && Math.abs(aspectoCand - prop) <= LIMIAR.aspect_tol
        && Math.abs(prop - quadroDepoisAspecto) <= 0.001
        && !!caixaBase && typeof caixaCand.largura_mm === 'number' && typeof caixaBase.largura_mm === 'number' && caixaCand.largura_mm > caixaBase.largura_mm + 1,
      { aspecto_candidata_medido: aspectoCand, depois_declado: prop, depois_declado_pelo_quadro: quadroDepoisAspecto, antes_declado: antes, aspecto_base_medido: aspectoBase,
        largura_base_mm: caixaBase && caixaBase.largura_mm, largura_candidata_mm: caixaCand && caixaCand.largura_mm,
        altura_base_mm: alturaBase, altura_candidata_mm: caixaCand && caixaCand.altura_mm,
        regra_que_autoriza_a_mudanca: citaRegra(['quadro_da_foto_alarga_duas_vezes', 'recorte_da_foto_na_mesma_proporcao', 'centro_vertical_da_foto_recalculado']),
        nota: 'a moldura MUDOU de tamanho por decisao do produtor; o que tem de bater e a proporcao da ficha da candidata contra o quadro que o p218 declara para ela, e nao o aspecto da base contra o aspecto declarado da base — esse estoura, e o g57 e o portao que o registra' });
    const fundoAntes = +(qAntes.topo + qAntes.altura).toFixed(2);
    const fundoDepois = +(qDepois.topo + qDepois.altura).toFixed(2);
    const estouroBase = (caixaBase && typeof caixaBase.fundo_mm === 'number') ? +(caixaBase.fundo_mm - fundoAntes).toFixed(2) : null;
    const desvioCand = caixaCand ? +(caixaCand.y_fim_mm - fundoDepois).toFixed(2) : null;
    checa('g57_s4_a_avaria_fica_registrada_a_base_estourava_o_quadro_e_a_candidata_estoura_pouco',
      estouroBase !== null && estouroBase > LIMIAR.tol_mm && desvioCand !== null && Math.abs(desvioCand) <= LIMIAR.tol_mm,
      { quadro_declado_antes: qAntes, quadro_declado_depois: qDepois, fundo_declarado_antes_mm: fundoAntes, tinta_da_base_ate_mm: caixaBase && caixaBase.fundo_mm, estouro_base_mm: estouroBase,
        fundo_declarado_depois_mm: fundoDepois, tinta_da_candidata_ate_mm: caixaCand && caixaCand.y_fim_mm, desvio_candidata_mm: desvioCand,
        origem: 'o quadro le-se em geometria.quadro_foto do registo do p218 (antes/depois), a tinta no pixei de cada pagina',
        nota: 'e o registo medido da avaria do briefing no ponto 4: se um dia a base deixar de estourar, este portao fica vermelho e diz que a minha causa era falsa' });

    // §5 — sobreposição, eixo, folgas
    const miolo = (c) => c.linhas_de_tinta_miolo || [];
    const centroQr = (c) => { const q = c.caixa_do_qr || {}; return typeof q.x_mm === 'number' && typeof q.lado_mm === 'number' ? +(q.x_mm + q.lado_mm / 2).toFixed(2) : null; };
    const sob = bons.map((c) => ({ caso: c.nome, sobrepoe: c.sobrepoem_se, folga_mm: c.folga_foto_nome_mm, nome_largura_mm: c.nome_largura_mm, linhas: miolo(c).map((l) => ({ y: [l.y_ini_mm, l.y_fim_mm], largura: l.largura_mm, centro: l.centro_x_mm, folga: l.folga_para_a_seguinte_mm })) }));
    checa('g26_s5_nada_se_sobrepoe_na_ficha', sob.length === CASOS.length && sob.every((x) => x.sobrepoe === false && typeof x.folga_mm === 'number' && x.folga_mm >= LIMIAR.folga_min_mm), sob.map((x) => ({ caso: x.caso, sobrepoe: x.sobrepoe, folga_mm: x.folga_mm })));
    const centros = bons.map((c) => ({ caso: c.nome, foto: (c.caixa_da_foto || {}).centro_x_mm, nome: c.nome_centro_x_mm, qr: centroQr(c), aviso: (miolo(c).slice(-1)[0] || {}).centro_x_mm, rodape: ((c.linhas_do_rodao || [])[0] || {}).centro_x_mm }));
    checa('g27_s5_tudo_no_eixo_central_de_27mm', centros.every((x) => [x.foto, x.nome, x.qr, x.aviso, x.rodape].every((v) => typeof v === 'number' && Math.abs(v - 27) <= LIMIAR.centro_mm)), { eixo_declado: geo.eixo_declado, medido: centros });
    checa('g28_s5_as_folgas_do_miolo_sao_de_pelo_menos_1mm', bons.every((c) => miolo(c).length >= 3 && miolo(c).slice(0, -1).every((l) => typeof l.folga_para_a_seguinte_mm === 'number' && l.folga_para_a_seguinte_mm >= LIMIAR.folga_min_mm)), sob.map((x) => ({ caso: x.caso, folgas: x.linhas.map((l) => l.folga) })));
    const limites = bons.map((c) => ({ caso: c.nome, largura: c.nome_largura_mm, limite: +(c.canvas.largura_mm - LIMIAR.margem_chapa_mm).toFixed(1), chapa_mm: c.canvas.largura_mm }));
    checa('g29_s5_o_nome_cabe_dentro_da_chapa', limites.every((x) => typeof x.largura === 'number' && x.largura <= x.limite), limites);
    const longo = rota(bons, 'c2_nome_longo_duas_linhas');
    checa('g30_s5_o_nome_longo_quebra_em_duas_linhas', !!longo && longo.nome_altura_mm > 6 && (longo.caixa_do_nome || {}).altura_mm > 6, { altura_do_nome_mm: longo && longo.nome_altura_mm, caixa: longo && longo.caixa_do_nome, linhas_de_tinta: miolo(longo || {}).length, folga_para_a_foto_mm: longo && longo.folga_foto_nome_mm });
    const gigante = rota(bons, 'c6_palavra_unica_gigante');
    checa('g31_s5_a_palavra_unica_gigante_nao_arrega_o_quadro', !!gigante && typeof gigante.nome_largura_mm === 'number' && gigante.nome_largura_mm <= gigante.canvas.largura_mm - LIMIAR.margem_chapa_mm && gigante.sobrepoem_se === false, { largura_mm: gigante && gigante.nome_largura_mm, altura_mm: gigante && gigante.nome_altura_mm, chapa_mm: gigante && gigante.canvas.largura_mm, sobrepoe: gigante && gigante.sobrepoem_se, linhas_de_tinta: miolo(gigante || {}).map((l) => [l.y_ini_mm, l.y_fim_mm, l.largura_mm]), nome_no_cartao: gigante && gigante.nome_no_cartao });
    const semFoto = rota(bons, 'c4_sem_foto');
    checa('g32_s5_sem_foto_a_moldura_fica_e_a_folha_avisa', !!semFoto && semFoto.nome_lido_no_ecra.indexOf('Foto') >= 0 && semFoto.nome_lido_no_ecra.indexOf('cadastrada') >= 0 && Math.abs((semFoto.caixa_da_foto || {}).largura_mm - geo.foto_largura) <= LIMIAR.tol_mm, { folha: semFoto && semFoto.nome_lido_no_ecra.slice(0, 200), caixa: semFoto && semFoto.caixa_da_foto, caminho_no_cartao: semFoto && semFoto.caminho_da_foto_no_cartao, celulas: semFoto && semFoto.celulas_da_foto });
    const semTurma = rota(bons, 'c5_sem_turma');
    checa('g33_s5_sem_turma_a_folha_diz_que_nao_informada', !!semTurma && semTurma.turma_no_cartao === 'Turma não informada' && semTurma.nome_lido_no_ecra.indexOf('Turma não informada') >= 0, { turma: semTurma && semTurma.turma_no_cartao, folha: semTurma && semTurma.nome_lido_no_ecra.slice(0, 200) });
    // O clone de impressao traz `width` em milimetros (lido no fonte do produto, linha 6138 do index.html da
    // candidata): e o contrato da chapa, nao o cartao que se ve. As duas faces medem-se separadas e cada uma
    // declara o seu quadro; sem isto a regua julgava a chapa de impressao como se fosse o ecra.
    const MM_PX = 96 / 25.4;
    const ecraDe = (x) => (x && x.cartao_ecra) || {};
    const impDe = (x) => (x && x.cartao_imprensa) || {};
    const folhaOk = b.folha.length === CASOS.length && b.folha.every((x) => x && x.cartao_ecra && x.cartao_imprensa);
    checa('g34_s5_o_cartao_no_ecra_nao_transborda_e_mostra_a_marca_uma_vez', folhaOk && b.folha.every((x) => {
      const e = ecraDe(x); return e.transborda === false && e.width > 150 && e.width <= (x.palco_largura_px || 0) && e.linhas_com_a_marca === 1;
    }), b.folha.map((x) => ({ indice: x.indice, caso: x.caso, largura_ecra_px: Math.round(ecraDe(x).width || 0), scroll_width_px: ecraDe(x).scroll_width_px, transborda: ecraDe(x).transborda, linhas_com_a_marca: ecraDe(x).linhas_com_a_marca, palco_px: x.palco_largura_px, largura_inline_removida: x.largura_inline_removida || null, erro: x.erro || null, texto: (ecraDe(x).texto || '').slice(0, 90) })));
    const chapa_mm = (bons[0] && bons[0].canvas) ? bons[0].canvas.largura_mm : null;
    checa('g56_s5_a_chapa_de_imprensa_mantem_a_largura_em_mm_declarada', folhaOk && !!chapa_mm && b.folha.every((x) => {
      const i = impDe(x), mm = parseFloat(String(x.largura_inline_removida || ''));
      return /mm$/.test(String(x.largura_inline_removida || '')) && Math.abs(mm - chapa_mm) <= 0.5
        && Math.abs(i.width - mm * MM_PX) <= 1 && i.linhas_com_a_marca === 1 && Math.abs(ecraDe(x).width - i.width) > 1;
    }), b.folha.map((x) => ({ indice: x.indice, caso: x.caso, inline: x.largura_inline_removida || null, chapa_mm_lida_do_canvas: chapa_mm, largura_imprensa_px: Math.round(impDe(x).width || 0), esperado_px: Math.round((parseFloat(String(x.largura_inline_removida || 0)) || 0) * MM_PX), largura_ecra_px: Math.round(ecraDe(x).width || 0), linhas_com_a_marca_na_chapa: impDe(x).linhas_com_a_marca, erro: x.erro || null })));

    // §6 — QR em leitura real
    const qrs = bons.map((c) => {
      const gravado = (b.guardados.find((g) => g.tipo === 'png' && g.ficheiro === c.ficheiro) || {});
      return { caso: c.nome, esperado: c.token_esperado, no_canvas: (c.qr_no_canvas || {}).descodificado, do_ficheiro: (c.rele_do_ficheiro || {}).descodificado, a_45: (c.rele_do_ficheiro || {}).reduzido_a_45, no_cartao: c.token_no_cartao, ramificacao: c.ramificacao_da_qr, peso_px: (c.qr_no_canvas || {}).peso_px, lado_mm: (c.caixa_do_qr || {}).lado_mm, px: (c.caixa_do_qr || {}).px, png_md5: gravado.md5 || null };
    });
    checa('g35_s6_o_qr_lido_no_canvas_e_o_token_de_cada_caso', qrs.length === CASOS.length && qrs.every((x) => x.no_canvas === x.esperado && x.no_cartao === x.esperado), qrs.map((x) => ({ caso: x.caso, igual: x.no_canvas === x.esperado, lido: x.no_canvas, esperado: x.esperado, peso_px: x.peso_px, ramificacao: x.ramificacao })));
    checa('g36_s6_o_qr_lido_do_png_gravado_e_o_mesmo_token', qrs.every((x) => x.do_ficheiro === x.esperado && x.png_md5), qrs.map((x) => ({ caso: x.caso, lido: x.do_ficheiro, png_md5: x.png_md5 })));
    checa('g37_s6_o_qr_lido_com_a_imagem_reduzida_a_45_por_cento', qrs.every((x) => x.a_45 === x.esperado), qrs.map((x) => ({ caso: x.caso, lido: x.a_45, peso_px: x.peso_px })));
    checa('g38_s6_os_sete_tokens_lidos_sao_sete_valores_distintos', new Set(qrs.map((x) => x.no_canvas)).size === CASOS.length && new Set(qrs.map((x) => x.do_ficheiro)).size === CASOS.length, { no_canvas: qrs.map((x) => x.no_canvas), do_ficheiro: qrs.map((x) => x.do_ficheiro), nota: 'prova que a leitura vem do bitmap de cada caso e nao de um valor fixo' });
    const qrBase = (bonsA[0] || {}).caixa_do_qr;
    const qrCentros = (q) => (q && typeof q.x_mm === 'number' && typeof q.lado_mm === 'number' ? +(q.x_mm + q.lado_mm / 2).toFixed(2) : null);
    const cand0 = (bons[0] || {}).caixa_do_qr;
    const descidaQr = (qrBase && cand0) ? +(cand0.y_mm - qrBase.y_mm).toFixed(2) : null;
    checa('g39_s6_o_qr_mantem_lado_e_centro_e_desce_o_que_a_candidata_declara',
      !!qrBase && !!cand0
        && Math.abs(qrBase.lado_mm - cand0.lado_mm) <= LIMIAR.qr_mm_tol
        && Math.abs(qrCentros(qrBase) - qrCentros(cand0)) <= LIMIAR.qr_mm_tol
        && descidaQr !== null && descidaQr >= DESCIDA_QR.mm - LIMIAR.qr_descida_tol_mm && descidaQr <= DESCIDA_QR.mm + LIMIAR.qr_descida_tol_mm,
      { base: qrBase, candidata: cand0, centro_base: qrCentros(qrBase), centro_candidata: qrCentros(cand0),
        descida_medida_mm: descidaQr, descida_declara_da_mm: DESCIDA_QR.mm, tol_mm: LIMIAR.qr_descida_tol_mm,
        regra_que_autoriza_a_descida: citaRegra([DESCIDA_QR.nome, 'prancha_do_qr_deixa_folga_para_o_aviso']),
        como_foi_lida: 'o milimetro nao e constante desta peça: le-se do nome da regra no registo do p218, que aborta se o padrao nao aparece uma unica vez',
        nota: 'o byte-a-byte do codigo ja esta no portao do p218; aqui mede-se o pixei, e a direcao conta — subir tambem era diferenca' });
    checa('g40_s6_a_geometria_declara_lado_e_posicao_do_qr', qrs.every((x) => typeof x.lado_mm === 'number' && x.lado_mm > 14 && x.lado_mm < 18), { esperado_mm: [geo.qr_topo, geo.qr_fundo, +(geo.qr_fundo - geo.qr_topo).toFixed(2)], medido: qrs.map((x) => ({ caso: x.caso, lado_mm: x.lado_mm, px: x.px })) });

    // §7 — sete casos, ficheiros gravados, chapa em mm
    const geom = bons.map((c) => ({ caso: c.nome, largura_mm: c.canvas.largura_mm, altura_mm: c.canvas.altura_mm, px: [c.canvas.largura_px, c.canvas.altura_px] }));
    checa('g41_s7_a_chapa_e_54x86mm_a_300dpi', geom.length === CASOS.length && geom.every((x) => Math.abs(x.largura_mm - 54) <= 0.1 && Math.abs(x.altura_mm - 86) <= 0.1 && x.px[0] === 638 && x.px[1] === 1016), geom);
    const pngs = b.guardados.filter((g) => g.tipo === 'png').map((g) => { const buf = readFileSync(g.caminho); return { ficheiro: g.caminho.split('/').pop(), bytes_declarados: g.bytes, bytes_no_disco: buf.length, md5_bate: md5(buf) === g.md5, assinatura: buf.slice(0, 8).toString('hex') === '89504e470d0a1a0a', tem_iend: buf.slice(-8).toString('ascii').indexOf('IEND') >= 0 }; });
    checa('g42_s7_os_sete_png_existem_integros_e_pesam_o_que_dizem', pngs.length === CASOS.length && pngs.every((x) => x.bytes_declarados === x.bytes_no_disco && x.md5_bate && x.assinatura && x.tem_iend), pngs);
    const pdfs = b.guardados.filter((g) => g.tipo === 'pdf').map((g) => { const buf = readFileSync(g.caminho); return { ficheiro: g.caminho.split('/').pop(), bytes: buf.length, cabecalho: buf.slice(0, 5).toString('ascii'), tem_eof: buf.slice(-300).toString('latin1').indexOf('%%EOF') >= 0 }; });
    checa('g43_s7_os_sete_pdf_sao_pdf_e_pesam', pdfs.length === CASOS.length && pdfs.every((x) => x.cabecalho === '%PDF-' && x.tem_eof && x.bytes > 1500), pdfs);
    const produtos = CASOS.map((c) => { const p = pngs.find((x) => x.ficheiro.indexOf(c.ficheiro.replace('.png', '')) >= 0); const d = pdfs.find((x) => x.ficheiro.indexOf(c.ficheiro.replace('.png', '')) >= 0); return { caso: c.nome, png: p ? p.bytes_no_disco : null, pdf: d ? d.bytes : null, distintos: !!p && !!d && p.bytes_no_disco !== d.bytes }; });
    checa('g44_s7_cada_caso_deixa_png_e_pdf_com_bytes_distintos', produtos.every((x) => x.png !== null && x.pdf !== null && x.distintos), produtos);
    checa('g45_a_pagina_nao_lanca_exceccoes_em_nenhuma_das_duas', a.excecoes.length === 0 && b.excecoes.length === 0, { base: a.excecoes, candidada: b.excecoes, erros_consola_candidata: b.erros_consola, log_erros_candidata: b.log_erros });
    // Duas classes de 404 sao declaradas, nunca lembradas: o caminho que nao existe em lado nenhum dos dois
    // pacotes (favicon e o beacon de analitica que o Cloudflare injecta no ar — nenhum dos dois e do produto)
    // e o caminho recusado de proposito por S5. O service worker era perdoado por engano: o worker do ar
    // trata-o (roteamento_no_produtor no registo), portanto serve-o — o que nao se serve aqui e uma decisao
    // do instrumento, nao uma ausencia do produto.
    const perdoados = ['favicon', 'cdn-cgi/rum'].concat(Object.keys(NAO_SERVIDOS).map((n) => '/' + n));
    const naoEsperados = [].concat(a.caminhos_404, b.caminhos_404).filter((p) => !perdoados.some((ag) => p.includes(ag)));
    checa('g46_todos_os_caminhos_do_plano_foram_servidos', naoEsperados.length === 0, { quarenta_e_quatro: { base: a.caminhos_404, candidata: b.caminhos_404 }, fora_do_plano: { base: a.fora_do_plano, candidada: b.fora_do_plano }, perdoado: { externos_ao_produto: ['favicon', 'cdn-cgi/rum'], recusados_de_proposito: Object.keys(NAO_SERVIDOS) }, recusados_na_corrida: recusados.slice(), activos_de_raiz_servidos: servidos_do_worker.filter((s) => s.fonte === 'raiz'), pedidos_locais: { base: a.pedidos_locais.length, candidata: b.pedidos_locais.length } });
    checa('g47_as_fotos_fixture_chegaram_ao_canvas', bons.every((c) => (c.caminho_da_foto_no_cartao || '') !== '' || c.nome === 'c4_sem_foto') && bons.filter((c) => c.espera_foto).every((c) => (c.celulas_da_foto || {}).corridas_na_linha > 1), bons.map((c) => ({ caso: c.nome, caminho: c.caminho_da_foto_no_cartao, corridas: (c.celulas_da_foto || {}).corridas_na_linha, detalhe: (c.celulas_da_foto || {}).detalhe_linha })));

    // Os tabuleiros sao a unica prova das portas S4: se o IHDR de um png nao bater com o que declarei,
    // a regua do aspecto mede uma imagem que nao e a que o programa diz ter escrito. O controlo so vale
    // se os aspectos declarados forem de facto duas classes: com todos iguais, nenhuma regua cega rebenta.
    // O alias e a outra ponta: o produto pede a foto pelo photo_path do aluno, por isso a prova so chega
    // ao canvas se existir, com os mesmos bytes, sob o nome que ele vai pedir. c4 nao espera foto.
    const esperamFoto = CASOS.filter((c) => c.espera_foto);
    const aliasesOk = aliases.length === esperamFoto.length && esperamFoto.every((c) => c.foto_no_disco && c.foto_no_disco.igual_ao_fixture === true && c.foto_no_disco.bytes > 100 && c.foto_no_disco.nome === c.student.photo_path);
    const aspectos = FIXTURES.map((f) => f.aspecto_declarado);
    const aspectosDistintos = [...new Set(aspectos)].sort((x, y) => x - y);
    checa('g52_os_fixture_existem_com_a_dimensao_declarada_e_dois_aspectos', dimensoesOk && aliasesOk && FIXTURES.every((f) => f.md5 && f.md5.length === 32 && f.celula_px.largura > 0 && f.escrito_em === DIR_FIX + '/' + f.nome) && aspectosDistintos.length === 2 && Math.abs(aspectosDistintos[0] - 1) < 1e-9 && Math.abs(aspectosDistintos[1] - 2) < 1e-9, { fixtures: FIXTURES.map((f) => ({ nome: f.nome, declarado: [f.largura, f.altura], no_ficheiro: f.dimensao_no_ficheiro, celula_px: f.celula_px, aspecto: f.aspecto_declarado, celula_quadra: f.celula_quadra, bytes: f.bytes, md5: f.md5 })), aspectos_distintos: aspectosDistintos, aliases: aliases, esperam_foto: esperamFoto.length });

    // §1 no que o crachá toca, e rede
    const censo = (m) => { const t = [m.titulo, (m.metas || []).map((x) => x.valor).join(' ')].join(' | ').toUpperCase(); return { titulo: m.titulo, velhas: t.split(VELHA.toUpperCase()).length - 1, novas: t.split(MARCA).length - 1, metas: (m.metas || []).length, imagens: (m.imagens || []).length }; };
    checa('g48_s1_titulo_e_metadados_da_candidata_sem_a_marca_antiga', censo(b.metadata).velhas === 0 && censo(b.metadata).novas > 0, { candidada: censo(b.metadata), base: censo(a.metadata), metas_da_candidata: b.metadata.metas });
    const logoServido = b.pedidos_locais.filter((p) => /bfr-app-logo\.png$/.test(p.caminho) && p.status === 200).length;
    checa('g49_s1_o_activo_extra_do_logo_foi_servido_e_lido', logoServido >= 1 && Object.keys(extras).every((k) => extras[k].md5 && extras[k].bytes > 0), { pedidos_do_logo: b.pedidos_locais.filter((p) => /bfr-app-logo/.test(p.caminho)), extras, nota: 'o nome do ficheiro e tecnico (caminho); a marca ve-se no conteudo, e o conteudo e o mesmo activo que o ar serve' });
    const quedasLocais = b.rede.falhas.filter((x) => String(x.url).indexOf('127.0.0.1') === 0).length;
    checa('g50_as_leituras_locais_nao_falharam', quedasLocais === 0 && b.rede.respostas > 0, { rede_candidata: b.rede, rede_base: a.rede, imagens_com_a_marca_antiga_no_src: (b.metadata.imagens || []).filter((u) => String(u).toUpperCase().indexOf(VELHA.toUpperCase()) >= 0).length });
    const instAgora = md5(readFileSync(INSTRUMENTO));
    checa('g51_o_instrumento_nao_mudou_dentro_da_corrida', instAgora === registo.instrumento.md5 && registo.instrumento.bytes === statSync(INSTRUMENTO).size, { no_inicio: registo.instrumento, no_fim: { md5: instAgora, bytes: statSync(INSTRUMENTO).size } });

    checa('g53_a_recusa_do_service_worker_discrimina_o_fixture', recusaComFalha.length === 0, { falhas: recusaComFalha, declarados: Object.keys(NAO_SERVIDOS), fixtures: RECUSA_FIXTURES.length });
    checa('g54_a_razao_da_recusa_esta_viva_no_produtor', swNavega !== null, { lida_no_produtor: swNavega, ficheiro: swDoAr.ficheiro, bytes: swDoAr.bytes, md5: swDoAr.md5, nota: 'se o worker deixar de recarregar a pagina, a recusa deixa de se justificar e esta linha e o vermelho que o diz' });
    // A moldura da foto e a unica regua que parte do predicate «fora do branco», e o fundo azul da prancha
    // tambem o e. O fixture de baixo compoe a prancha em tempo de execucao: confinada = ilha, livre =
    // prancha, sem ficha = null. Sem estas tres caras o confinamento podia ser um numero que muda.
    const mf = (b.pronto && b.pronto.moldura_fixture) || {};
    const mc = mf.com_ficha || {}, ml = mf.com_ficha_livre || {}, md = mf.declarada || {};
    checa('g55_a_moldura_do_fixture_e_a_ilha_e_a_livre_e_a_prancha',
      !!mc.px && !!ml.px && mf.sem_ficha === null && !!mf.sem_ficha_livre && mc.px.x === md.x_px && mc.px.w === md.w_px && mc.px.h === md.h_px && ml.px.x === 0 && ml.px.w > mc.px.w + 100,
      { declarada: md, confinada: mc.px ? { x: mc.px.x, w: mc.px.w, h: mc.px.h, largura_mm: mc.largura_mm, centro_x_mm: mc.centro_x_mm } : null, livre: ml.px || null, sem_ficha_confinada: mf.sem_ficha === null ? 'null' : typeof mf.sem_ficha, sem_ficha_livre: (mf.sem_ficha_livre || {}).px || null, nota: 'a diferenca entre as duas colunas e o fundo que o confinamento tira da caixa' });

    const vermelhos = portoes.filter((p) => !p.passou).map((p) => ({ nome: p.nome, detalhe: p.detalhe }));
    // `cada_um` existe porque um verde sem numero nao e prova: ate aqui so os vermelhos levavam o payload para
    // o registo, pelo que as cifras que eu cito no diario dos portoes que passaram viviam apenas no stdout da
    // sessao. O custo em bytes mede-se confrontando este registo com o da volta anterior, unica diferenca.
    registo.portoes = { total, falhas, falhas_lista: vermelhos.map((v) => v.nome), falhas_detalhe: vermelhos, nomes: portoes.map((p) => p.nome), cada_um: portoes.map((p) => ({ nome: p.nome, passou: p.passou, detalhe: p.detalhe })) };
    registo.gravados = { base: a.guardados, candidata: b.guardados };
    registo.activos_servidos_do_worker = servidos_do_worker.slice();
    registo.service_worker_recusado = recusados.slice();
    registo.limitacoes = [
      'os verdes valem no instante em que foram tirados; a pagina nao foi re-medida depois do comite',
      'S1 a foto e um tabuleiro sintetico: prova proporcao de celula e moldura, nao beleza de retrato',
      'S3 os tokens sao procedurais com a forma da coluna uuid; nenhuma credencial de portaria foi lida',
      'g38 prova que a leitura distingue os sete casos; nao prova que o descodificador acerta num QR degenerado',
      'o QR exportado depende do CDN: a ramificacao por caso fica registada; a leitura e do jsQR versionado',
      'o cartao no ecra so prova o DOM do cartao; a chapa de impressao e o canvas medido em pixeis',
      'as amostras do fundo sao dez colunas pontuais mais duas colunas varridas; nao e um histograma de area',
      'a rampa e a declarada pelo p218; quem a pinta e o produto — este registo so diz o que o canvas mostrou',
      'o service worker do ar NAO e servido ao instrumento: o seu activate recarrega a pagina (g54 le a linha no produtor) e a corrida cracha4 abortou por isso; os bytes e o md5 do produtor ficam no registo, o cache-name do browser nao foi medido nesta corrida',
      'os detalhes dos vermelhos vao inteiros para o registo (portoes.falhas_detalhe) e para o stdout: na volta cracha6 o stdout cortava a 500 caracteres e a linha do setimo caso do portao g13 ficou irrecuperavel no disco',
      'portoes.cada_um traz o payload de TODOS os portoes, verdes incluidos, desde a volta cracha10; num registo anterior a cifra dum verde existia so como veredicto, e por isso as cifras citadas no diario desta volta sao as do registo cracha10 em diante',
      'cada_um e uma projeccao do que a varredura mediu, nao uma segunda medição: as grandezas cruas estao em corridas.<pagina>.casos, e foi por ahi que o re-escopo foi conferido campo a campo',
    ];
    registo.veredito = 'P220_CRACHA_' + (falhas === 0 ? 'PROVADO ' : 'VERMELHO ') + total + '/' + falhas;
    const destino = falhas === 0 ? REGISTO : VERMELHO;
    if (existsSync(destino)) throw new Error('ABORTA: ' + destino + ' ja existe');
    writeFileSync(destino, JSON.stringify(registo, null, 2) + '\n');
    rmSync(CURSO, { force: true });
    para(registo.veredito);
    for (const v of vermelhos) para('  VERMELHO ' + v.nome + ' :: ' + JSON.stringify(v.detalhe));
    para('registo=' + destino);
    para('produtos=' + (a.guardados.length + b.guardados.length) + ' em ' + DIR_OUT);
    para('md5=' + md5(readFileSync(destino)));
    fecho = true;
    clearTimeout(vigia);
    try { ws.close(); } catch (e) {}
    try { spawn('taskkill', ['/pid', String(chrome.pid), '/t', '/f'], { stdio: 'ignore' }); } catch (e) {}
    servidor.close();
    return falhas === 0 ? 0 : 1;
  };

  correr().then((c) => process.exit(c)).catch((e) => { para('ABORTA: ' + String((e && e.stack) || e).slice(0, 1400)); gravaCurso(); try { servidor.close(); } catch (err) {} process.exit(1); });
}
