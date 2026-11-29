#!/usr/bin/env node
// P217 — censo da marca no bundle, com cada ocorrencia classificada por estrutura lida do disco (29/11).
//
// Origem (brief UNIESCO, seccao 1): varrer o projeto, separar o texto que o utilizador ve do identificador
// tecnico que nao se pode tocar e, no fim, re-correr para confirmar que nao sobra residuo. Nada e lembrado:
// o alvo descobre-se pela versao lida do nome de cada diretorio medido, as agulhas compoem-se no runtime e
// cada classe e cada rota de extensao tem fixture que dispara. O SVG le-se como texto (e o titulo do logo
// vectorial); o nome do caminho conta como activo; o que nao tem palavra de estado fica SEM_DECLARACAO e
// imprime-se, porque um portao que proibe a classe honesta esta verde por proibir e nao por medir.
//
// Alvo medido (volta de 29/11): a varredura de 29/11 so contava ocurrencias nas duas raizes SERVIDAS, por
// isso o «busca global» do brief deixava fora o resto da arvore. Agora entra todo o diretorio de topo lido
// do readdirSync e todo o ficheiro solto de topo, cada um com um papel medido pelo classificador abaixo:
// `servido` (o par mais novo de cada familia), `historico_bundle` (os outros candidatos/deploy), `fonte`
// (app, src, docs, sql, evidence, scripts, marca) e `raiz_solta`. Uma pasta que nenhum papel cobrir fica
// SEM_PAPEL e rebate alto - e o portao que prova que nenhuma pasta ficou silenciosamente fora.
//
// Limitacoes declaradas: (1) o alvo e a arvore em disco; o que o mundo serve mede-se no HTTP (p206), nao
// aqui. (2) As pastas com ponto inicial ficam fora por medida - `.git` e o deposito de blobs comprimidos
// (a historia, que o brief manda preservar, e que nenhum scan de bytes leria) e os perfis de browser dos
// instrumentos; as nomeadas imprimem-se no registo, nunca se calam. (3) O raster le-se por BYTES: cada
// PNG/JPG/WEBP/ICO (e o PDF, como activo binario) entra com bytes, md5 e as posicoes das agulhas lidas no
// corpo, com o chunk de texto do PNG nomeado; um stream de PDF comprimido nao se le a olho, e o que se ve
// em pixels prova-se no browser (p220), nao aqui. (3b) As referencias de activo do servido resolvem-se
// contra os conjuntos de caminhos medidos nesta varredura; o que o servidor responde a cada uma e HTTP
// (p206).
// (4) Fora das raizes servidas as listas de ocorrencias amostram-se (cap medido), os agregados ficam
// exactos e a truncagem imprime-se - o peso de cada raiz le-se em por_raiz.<nome>.bloco, porque um digito
// colado aqui passaria a mentir no dia em que o projecto ganhasse mais um registo em evidence.
//
// Regras desta corrida: 0 banco, 0 publicacao, 0 deploy, 0 escrita em ficheiro varrido. Escreve so o registo.
import { readFileSync, writeFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { deflateSync, crc32 } from 'node:zlib';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

// A raiz le-se do sitio onde este ficheiro mora, nao se cola: o caminho absoluto colado era a unica
// ocorrencia da marca antiga no fonte do proprio varredor, e um varredor que se varre a si mesmo mete o
// seu corpo no censo que deveria medir.
const REPO = dirname(dirname(fileURLToPath(import.meta.url)));
const EU = 'scripts/p217-varredura-da-marca-no-bundle-servido.mjs';
const TEXTO = new Set(['.html', '.js', '.mjs', '.json', '.css', '.md', '.headers', '.txt', '.toml', '.sed', '.sql']);
const IMAGEM = new Set(['.png', '.jpg', '.jpeg', '.webp', '.ico']);
// O PDF nao e raster nem texto: e um contentor com stream de texto dentro, e o brief pede documentos e
// relatorios. Entra como activo binario e varre-se por bytes (o que nao se le por estar comprimido fica
// declarado como limitacao, nao como limpo).
const PDF = new Set(['.pdf']);
const SVG = '.svg';

const SUF = String(process.argv[2] || '').trim();
const SAIDA = String(process.argv[3] || '').trim();
if (!SUF || !SAIDA) throw new Error('ABORTA: uso - node scripts/p217-varredura-da-marca-no-bundle-servido.mjs <sufixo-da-corrida> <caminho-do-registro>; um caminho lembrado nao e medido');
if (!/^[a-z0-9][a-z0-9-]{0,23}$/.test(SUF)) throw new Error('ABORTA: sufixo de corrida invalido: ' + JSON.stringify(SUF));
if (existsSync(SAIDA)) throw new Error('ABORTA: o registo ja existe, use nome novo: ' + SAIDA);

const md5 = (b) => createHash('md5').update(Buffer.isBuffer(b) ? b : Buffer.from(String(b))).digest('hex');
const bytes = (s) => Buffer.byteLength(s);
const fixo = (texto, agulha) => texto.split(agulha).length - 1;
const soma = (h) => Object.values(h).reduce((a, b) => a + b, 0);
const fonte = readFileSync(`${REPO}/${EU}`, 'utf8');

// As agulhas compoem-se em tempo de execucao: o literal colado neste ficheiro seria apanhado pela regra do
// duplicado quando a varredura alargar aos meus scripts, e a prosa passaria a ser a ofensora.
const U = 'UNIESCO';
const B = 'BFR';
const bx = `${B}`.toLowerCase();
const CA = 'CONECTA';
const CB = 'Conecta';
const cx = 'conecta';
// O brief nomeia cinco variantes; a lista antiga so tinha a marca em maiusculas colada ao conectores, por
// isso os slugs de identificadores tecnicos (os que o brief manda NAO tocar) ficavam por contar. Agora a
// minuscula entra e classifica-se: o que e identificador fica identificado, o que e texto visivel e residuo.
const AGULHAS = {
  marca_velha: [`${B} ${CA}`, `${B} ${CB}`, `${B}${CB}`, `${B}${CA}`, `${B}-${cx}`, `${B}_${cx}`, `${bx} ${cx}`, `${bx}-${cx}`, `${bx}_${cx}`, `${bx}${cx}`, `${bx}${CB}`],
  duplicado: [`${U} ${U}`],
};
const EXIGIDAS = [`${B} ${CB}`, `${B} ${CA}`, `${B}${CB}`, `${bx}-${cx}`, `${bx}_${cx}`];

// ---- o alvo servido descobre-se no disco ---------------------------------------------
// Porque e que existe: as duas raizes de bundle estiveram coladas no fonte (v145), por isso a candidata
// nova do brief ficou fora da varredura sem que portao algum o dissesse. A versao lee-se do nome do
// diretorio medido; o mais novo de cada familia de bundle passa a ser o alvo, sem memoria.
const FAMILIAS_DE_BUNDLE = [/^bfr-candidata-v/, /^worker-deploy-v/];
const pastas = readdirSync(REPO).filter((n) => { try { return statSync(`${REPO}/${n}`).isDirectory(); } catch (e) { return false; } });
const chaveDaVersao = (nome) => { const m = nome.match(/-v(\d+)([a-z]?)/); return m ? Number(m[1]) * 100 + (m[2] ? m[2].charCodeAt(0) - 96 : 0) : null; };
const maisNovo = (re) => pastas
  .map((nome) => ({ nome, chave: re.test(nome) ? chaveDaVersao(nome) : null }))
  .filter((x) => x.chave !== null)
  .sort((a, b) => b.chave - a.chave)[0] || null;
const descoberta = FAMILIAS_DE_BUNDLE.map((re) => ({ padrao: re.source, escolhida: maisNovo(re), concorrentes: pastas.filter((n) => re.test(n) && chaveDaVersao(n) !== null).length }));
// O papel de cada pasta de topo decide-se por regra medida sobre o nome lido do readdir, nao por uma lista
// que a corrida esquece: uma pasta nova que nenhuma regra cobrir fica SEM_PAPEL e rebate no portao g15.
// As dez raizes de fonte nomeadas ao lado mediram-se em 29/11 com `ls -1d */` e o seu peso com `find`;
// o que cada uma e declara-se no registo, porque a lista muda quando o projecto ganha uma pasta - e e
// justamente isso que o portao quer que eu repare, nao que a varredura passe a contar so o ja conhecido.
const FONTE_NOMES = ['app', 'bfr-v115-src', 'bfr-v116-src', 'marca-uniesco', 'uniesco-fora-do-bundle', '_v115-ar-assets', 'sql', 'docs', 'evidence', 'scripts'];
const ESCOLHIDAS = new Set(descoberta.map((d) => d.escolhida && d.escolhida.nome).filter(Boolean));
function papelDaPasta(nome) {
  if (nome.startsWith('.')) return 'oculta_declarada';
  if (ESCOLHIDAS.has(nome)) return 'servido';
  if (FAMILIAS_DE_BUNDLE.some((re) => re.test(nome))) return 'historico_bundle';
  if (FONTE_NOMES.indexOf(nome) !== -1) return 'fonte';
  return 'SEM_PAPEL';
}
const OCULTAS = pastas.filter((n) => papelDaPasta(n) === 'oculta_declarada');
const RAIZES = [
  ...pastas.filter((n) => papelDaPasta(n) !== 'oculta_declarada').map((nome) => ({ papel: papelDaPasta(nome), caminho: nome, recursivo: true, alvo: ESCOLHIDAS.has(nome) ? 'descoberto_pela_versao_lida_do_nome' : 'declarado_pela_regra_do_papel' })),
  { papel: 'raiz_solta', caminho: '.', recursivo: false, alvo: 'os ficheiros de topo do repositorio' },
];
// O cap das listas fora do alvo servido: a proporcao mede-se no registo de cada corrida - o peso por raiz
// esta em `por_raiz.<nome>.bloco.marca_velha.total` e o do alvo em `servido.marca_velha.total`. Fora do
// alvo sao ordens de grandeza mais pesados, por isso o agregado tem de ser exacto e a lista nao.
const AMOSTRAS_POR_RAIZ = 12;
const limita = (lista, n) => (lista.length <= n ? { amostras: lista, truncadas: 0 } : { amostras: lista.slice(0, n), truncadas: lista.length - n });

// A coordenada era O(idx) por ocorrencia: o corte copia tudo o que precede a agulha, por isso o custo duma
// varredura e proporcional a (bytes do ficheiro x ocorrencias nele). Os dois factores do caso mais pesado
// dao-se no registo em alvo.maior_ficheiro, medidos nesta corrida. Passa a indice de linhas contado uma vez
// por ficheiro e procura binaria por ocorrencia, conferida caso a caso no fixture COORD_ESPERA acima
// contra a formula do corte: o corte deixou de caber quando a arvore inteira entrou no alvo.
function indiceDasLinhas(txt) {
  const pos = [0];
  let i = txt.indexOf('\n');
  while (i !== -1) { pos.push(i + 1); i = txt.indexOf('\n', i + 1); }
  return pos;
}
function coordenada(pos, idx) {
  let a = 0, b = pos.length - 1;
  while (a < b) { const m = (a + b + 1) >> 1; if (pos[m] <= idx) a = m; else b = m - 1; }
  return { linha: a + 1, coluna: idx - pos[a] + 1 };
}

// A procura binaria afirma-se "mesma saida" que o corte ingenuo, e duas funcoes erradas da mesma forma
// batem uma com a outra: por isso o fixture tem coordenadas declaradas a mao (primeira linha, segunda,
// uma linha em branco pelo meio e duas agulhas na mesma linha) e cada caso confere contra as duas.
const COORD_TXT = `${B} ${CA} uma\n${bx}-${cx} duas\n\n${CB} tres em ${bx}${cx}\n`;
const COORD_ESPERA = [
  { agulha: `${B} ${CA}`, linha: 1, coluna: 1 },
  { agulha: `${bx}-${cx}`, linha: 2, coluna: 1 },
  { agulha: `${CB}`, linha: 4, coluna: 1 },
  { agulha: `${bx}${cx}`, linha: 4, coluna: 17 },
];
const coordenadaIngenua = (txt, idx) => { const antes = txt.slice(0, idx).split('\n'); return { linha: antes.length, coluna: antes[antes.length - 1].length + 1 }; };
const coordComFalha = (() => {
  const idx = indiceDasLinhas(COORD_TXT);
  return COORD_ESPERA.filter((e) => {
    const p = COORD_TXT.indexOf(e.agulha);
    if (p === -1) return true;
    const nova = coordenada(idx, p);
    const velha = coordenadaIngenua(COORD_TXT, p);
    return nova.linha !== e.linha || nova.coluna !== e.coluna || velha.linha !== e.linha || velha.coluna !== e.coluna;
  }).length;
})();

const CLASSES = ['comentario', 'metadado', 'url_ou_host', 'caminho_de_ficheiro', 'identificador_de_codigo', 'texto_visivel', 'SEM_DECLARACAO'];
// O destino dum ficheiro decide-se por extensao medida, nao por lista lembrada: o SVG e XML, por isso o
// <title> e o texto do logo vectorial leem-se; os de raster entram so como activo com pegada.
function rotaDaExtensao(ext) {
  const e = ext.toLowerCase();
  if (e === SVG) return 'texto_e_activo';
  if (IMAGEM.has(e)) return 'activo';
  if (PDF.has(e)) return 'activo_binario';
  if (TEXTO.has(e)) return 'texto';
  return 'fora';
}
function classe(txt, idx, len) {
  const ini = txt.lastIndexOf('\n', idx - 1) + 1;
  const fim = txt.indexOf('\n', idx + len);
  const linha = txt.slice(ini, fim === -1 ? txt.length : fim);
  const antes = txt.slice(Math.max(0, idx - 90), idx);
  const depois = txt.slice(idx + len, idx + len + 90);
  const viva = linha.trimStart();
  if (viva.startsWith('//') || viva.startsWith('*') || viva.startsWith('/*') || antes.includes('<!--') || antes.lastIndexOf('/*') > antes.lastIndexOf('*/')) return 'comentario';
  if (/<meta\b[^>]*$/.test(antes) || /<title>[^<]*$/.test(antes) || /<h[1-6]\b[^>]*>[^<]*$/.test(antes)) return 'metadado';
  if (/\/\/[^\s'"<>]*$/.test(antes)) return 'url_ou_host';
  if (/(?:src|href|url|content)\s*[=(]\s*["'(][^"')]*$/.test(antes) || /\.(?:png|jpg|jpeg|webp|svg|ico|pdf|css|js)\b/.test(depois.slice(0, 12))) return 'caminho_de_ficheiro';
  if (/[A-Za-z0-9_$.@#-]$/.test(antes) || /^[A-Za-z0-9_$.@#-]/.test(depois)) return 'identificador_de_codigo';
  if (/(?:fillText|strokeText|doc\.text|setText|textContent|innerHTML|innerText|alt|aria-label|title|content)\s*[=:(]\s*\(?\s*["'`][^"'`\n]{0,60}$/.test(antes)) return 'texto_visivel';
  if (antes.lastIndexOf('>') > antes.lastIndexOf('<') && depois.includes('<')) return 'texto_visivel';
  return 'SEM_DECLARACAO';
}

// ---- o que vive DENTRO dos contentores (raster e PDF) --------------------------------------
// O brief pede imagens, logos e metadados; a varredura de texto nao os le. Um PDF nao e raster nem texto:
// tem stream de texto dentro, e os dois horarios do bundle servido mostram o nome no documento impresso.
// A busca faz-se na Agulha variada contra o `toString('latin1')` do buffer (um codepoint por byte), por
// isso as posicoes sao bytes verdadeiros e o offset serve para ir ver; nao se lowercases o corpus -
// `toLowerCase` muda o comprimento de alguns codepoints e desalinhava a conta que ele proprio denuncia.
const variantesDaAgulha = (a) => [...new Set([a, a.toUpperCase(), a.toLowerCase()])];
function ocorrenciasEmBytes(cru, familia) {
  const posicoes = new Set();
  const agulhas = new Set();
  for (const agulha of AGULHAS[familia]) {
    for (const v of variantesDaAgulha(agulha)) {
      let p = cru.indexOf(v);
      while (p !== -1) { posicoes.add(p); agulhas.add(agulha); p = cru.indexOf(v, p + 1); }
    }
  }
  return { posicoes: [...posicoes].sort((a, b) => a - b), agulhas: [...agulhas] };
}
// Os chunks de texto do PNG dizem ONDE mora a string (nome do chunk e deslocamento), nao so que ela la esta.
function chunksDeTextoPng(buf) {
  if (buf.length < 12 || buf.slice(0, 8).toString('hex') !== '89504e470d0a1a0a') return [];
  const out = [];
  let o = 8;
  while (o + 8 <= buf.length && out.length < 24) {
    const len = buf.readUInt32BE(o);
    const tipo = buf.slice(o + 4, o + 8).toString('latin1');
    if (!/^[a-zA-Z]{4}$/.test(tipo) || len > buf.length) break;
    if (tipo === 'tEXt' || tipo === 'iTXt' || tipo === 'zTXt') {
      out.push({ tipo, offset: o + 8, len, chave: buf.slice(o + 8, o + 8 + Math.min(len, 60)).toString('latin1').split('\0')[0] });
    }
    if (tipo === 'IEND') break;
    o += 12 + len;
  }
  return out;
}

// O fixture do varredor de bytes faz-se em memoria: e um PNG de um pixel com um chunk tEXt, portanto a
// afirmacao «o raster foi varrido» tem de ter um raster em que ela dispara. O crc32 e o do padrao, e a
// ausencia dele no runtime nao se contorna com um ramo nunca exercido - rebate.
function pngComTexto(texto) {
  if (typeof crc32 !== 'function') throw new Error('ABORTA: este runtime nao tem zlib.crc32, o fixture de PNG nao seria um ficheiro valido');
  const chunk = (tipo, dados) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(dados.length);
    const corpo = Buffer.concat([Buffer.from(tipo, 'latin1'), dados]);
    const crcBuf = Buffer.alloc(4); crcBuf.writeUInt32BE(crc32(corpo) >>> 0);
    return Buffer.concat([len, corpo, crcBuf]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(1, 0); ihdr.writeUInt32BE(1, 4);
  ihdr[8] = 8; ihdr[9] = 6;
  const idat = deflateSync(Buffer.concat([Buffer.alloc(1, 0), Buffer.alloc(4, 0)]));
  const partes = [Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr)];
  if (texto) partes.push(chunk('tEXt', Buffer.concat([Buffer.from('Description', 'latin1'), Buffer.alloc(1, 0), Buffer.from(texto, 'latin1')])));
  partes.push(chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0)));
  return Buffer.concat(partes);
}
// Uma referencia de activo e o outro lado da marca: chamar um ficheiro pelo nome antigo quando esse
// ficheiro nao existe nao e prosa para reescrever, e um pedido que rebenta no browser. O HTML servido mora
// dentro duma string JS no worker, por isso a busca faz-se no texto des-escapado - os dois sentidos dao-se
// no portao g26, com a mesma agulha a valer zero no cru e uma no plano.
const DESCAPA = /\\(["'\/])/g;
const REF_ACTIVO = /(?:src|href|url)\s*[=(]\s*["']?([^\s"')]+?\.(?:png|jpe?g|webp|ico|svg|pdf|css|js))/gi;
function achaReferencias(txt) {
  const out = [];
  let m;
  REF_ACTIVO.lastIndex = 0;
  while ((m = REF_ACTIVO.exec(txt)) !== null) out.push(m[1]);
  return [...new Set(out)];
}
const referenciasDeActivo = (txt) => achaReferencias(txt.replace(DESCAPA, '$1'));
const agulhaDaReferencia = (ref) => {
  const baixo = ref.toLowerCase();
  return AGULHAS.marca_velha.find((a) => baixo.includes(a.toLowerCase())) || null;
}
// A existencia resolve-se contra os conjuntos medidos na varredura (nada de existsSync solto): assim o
// fixture prova os dois lados com um conjunto seu, e a corrida usa o do disco sem que a regla mude.
function referenciaExiste(ref, { caminhos, nomes }) {
  const limpo = ref.replace(/^\//, '').split('#')[0].split('?')[0];
  const base = limpo.split('/').pop();
  return caminhos.has(limpo) || caminhos.has(`public/${limpo}`) || nomes.has(base);
}
const FIXTURES = [
  { caso: 'comentario', txt: `  // o nome ${B} ${CA} mora aqui\n`, agulha: `${B} ${CA}`, esperado: 'comentario' },
  { caso: 'metadado', txt: `  <meta name="description" content="Portal ${B} ${CA}">\n`, agulha: `${B} ${CA}`, esperado: 'metadado' },
  { caso: 'url', txt: `  const u = "https://${B}-${cx}.example.workers.dev/x";\n`, agulha: `${B}-${cx}`, esperado: 'url_ou_host' },
  { caso: 'caminho', txt: `  <img src="${B}-${cx}-cover.jpg">\n`, agulha: `${B}-${cx}`, esperado: 'caminho_de_ficheiro' },
  { caso: 'seletor_css', txt: `  .${B}-${cx} { color: red }\n`, agulha: `${B}-${cx}`, esperado: 'identificador_de_codigo' },
  { caso: 'texto_gerado_por_css', txt: `  html.x::before{content:"${B} ${CA}";top:0}\n`, agulha: `${B} ${CA}`, esperado: 'texto_visivel' },
  { caso: 'identificador', txt: `  const alvo = objeto.${B} ${CA};\n`, agulha: `${B} ${CA}`, esperado: 'identificador_de_codigo' },
  { caso: 'visivel_canvas', txt: `  ctx.fillText('${B} ${CA}', 4, 5);\n`, agulha: `${B} ${CA}`, esperado: 'texto_visivel' },
  { caso: 'visivel_html', txt: `<strong>${B} ${CA}</strong>\n`, agulha: `${B} ${CA}`, esperado: 'texto_visivel' },
  { caso: 'titulo_do_svg', txt: `<svg><title>${B} ${CB}</title></svg>\n`, agulha: `${B} ${CB}`, esperado: 'metadado' },
  { caso: 'duplicado_visivel', txt: `  doc.text('${U} ${U}', 8, 28);\n`, agulha: `${U} ${U}`, esperado: 'texto_visivel' },
];
const ROTAS = [
  { caso: 'svg e texto e activo', ext: SVG, esperado: 'texto_e_activo' },
  { caso: 'SVG em maiusculas', ext: '.SVG', esperado: 'texto_e_activo' },
  { caso: 'png e so activo', ext: '.png', esperado: 'activo' },
  { caso: 'pdf e activo binario', ext: '.pdf', esperado: 'activo_binario' },
  { caso: 'PDF em maiusculas segue o mesmo', ext: '.PDF', esperado: 'activo_binario' },
  { caso: 'wasm fica fora', ext: '.wasm', esperado: 'fora' },
];
const rotasComFalha = ROTAS.filter((r) => rotaDaExtensao(r.ext) !== r.esperado).map((r) => ({ caso: r.caso, ext: r.ext, esperado: r.esperado, obtido: rotaDaExtensao(r.ext) }));
const fixturesComFalha = [];
for (const f of FIXTURES) {
  const idx = f.txt.indexOf(f.agulha);
  if (idx === -1) { fixturesComFalha.push({ caso: f.caso, motivo: 'agulha fora do fixture' }); continue; }
  const obtido = classe(f.txt, idx, f.agulha.length);
  if (obtido !== f.esperado) fixturesComFalha.push({ caso: f.caso, esperado: f.esperado, obtido });
}
const negativo = classe(`  // ${U} ${U}\n`, 5, `${U} ${U}`.length);
const controleNegativo = { caso: 'o_fixture_limao_devia_dar_comentario', obtido: negativo, esperado: 'comentario' };

const novoBloco = () => ({ total: 0, por_classe: {}, por_agulha: {}, ocorrencias: [], truncadas: 0 });
const familias = {};
const servido = {};
const porRaiz = {};
for (const nome of Object.keys(AGULHAS)) { familias[nome] = novoBloco(); servido[nome] = novoBloco(); }
const varridos = [];
const ocorrenciasPorFicheiro = {};
const imagens = [];
const refsDaFamilia = [];
const nomesDoRepo = new Set();
const caminhosDoServido = {};
const nomesComMarca = [];
const raizesNaoResolvidas = [];
const ficheirosPorRaiz = {};
for (const raiz of RAIZES) {
  const abs = `${REPO}/${raiz.caminho}`;
  if (!existsSync(abs) || !statSync(abs).isDirectory()) { raizesNaoResolvidas.push({ raiz: raiz.caminho, motivo: 'nao e um diretorio medido' }); continue; }
  ficheirosPorRaiz[raiz.caminho] = { papel: raiz.papel, recursivo: !!raiz.recursivo, texto: 0, activo: 0 };
  porRaiz[raiz.caminho] = { papel: raiz.papel, ficheiros_texto: 0, ficheiros_activos: 0, bloco: {} };
  for (const fam of Object.keys(AGULHAS)) porRaiz[raiz.caminho].bloco[fam] = novoBloco();
  const andar = (rel) => {
    for (const nome of readdirSync(`${REPO}/${rel}`)) {
      const completo = rel === '.' ? nome : `${rel}/${nome}`;
      const st = statSync(`${REPO}/${completo}`);
      if (st.isDirectory()) { if (raiz.recursivo) andar(completo); continue; }
      nomesDoRepo.add(nome);
      if (raiz.papel === 'servido') {
        caminhosDoServido[raiz.caminho] = caminhosDoServido[raiz.caminho] || new Set();
        caminhosDoServido[raiz.caminho].add(completo.startsWith(`${raiz.caminho}/`) ? completo.slice(raiz.caminho.length + 1) : completo);
      }
      const destino = rotaDaExtensao(nome.slice(nome.lastIndexOf('.')));
      if (destino === 'fora') continue;
      const corpo = readFileSync(`${REPO}/${completo}`);
      const binario = destino === 'activo' || destino === 'activo_binario';
      if (binario || destino === 'texto_e_activo') {
        // O raster nao se le como texto (utf8 partia), mas os bytes leem-se todos: e por eles que o nome da
        // marca mora num chunk de metadado ou num EXIF de camera. O SVG ja se le por texto, por isso aqui
        // so entra com bytes quem nao tem outra leitura.
        const cru = binario ? corpo.toString('latin1') : '';
        const naMarca = binario ? ocorrenciasEmBytes(cru, 'marca_velha') : { posicoes: [], agulhas: [] };
        const noDup = binario ? ocorrenciasEmBytes(cru, 'duplicado') : { posicoes: [] };
        imagens.push({
          papel: raiz.papel, caminho: completo, bytes: st.size, md5: md5(corpo), rota: destino, varrido_por_bytes: binario,
          marca_em_bytes: naMarca.posicoes.length, agulhas_da_marca: naMarca.agulhas, duplicado_em_bytes: noDup.posicoes.length,
          posicoes: naMarca.posicoes.slice(0, 6),
          chunks_de_texto: binario && nome.toLowerCase().endsWith('.png') ? chunksDeTextoPng(corpo) : [],
        });
        ficheirosPorRaiz[raiz.caminho].activo += 1;
        porRaiz[raiz.caminho].ficheiros_activos += 1;
      }
      if (binario) continue;
      const txt = corpo.toString('utf8');
      varridos.push({ papel: raiz.papel, raiz: raiz.caminho, caminho: completo, bytes: bytes(txt), bytes_no_disco: st.size, md5: md5(txt) });
      ficheirosPorRaiz[raiz.caminho].texto += 1;
      porRaiz[raiz.caminho].ficheiros_texto += 1;
      // O nome do caminho carrega a marca tanto quanto o corpo: um logo chamado com a marca antiga ve-se na
      // lista de activos e no URL. Conta-se e classifica-se; nao se renomeia as cegas (o brief veda).
      const caminhoBaixo = completo.toLowerCase();
      for (const agulha of AGULHAS.marca_velha) if (caminhoBaixo.includes(agulha.toLowerCase())) nomesComMarca.push({ papel: raiz.papel, caminho: completo, agulha });
      for (const agulha of AGULHAS.duplicado) if (completo.includes(agulha)) nomesComMarca.push({ papel: raiz.papel, caminho: completo, agulha });
      if (raiz.papel === 'servido') {
        // So no alvo servido a referencia de activo interessa ao brief: e la que um nome antigo apunta para
        // um ficheiro que o utilizador vai pedir ao servidor. Fora dele e historia, e a historia preserva-se.
        for (const ref of referenciasDeActivo(txt)) {
          const ag = agulhaDaReferencia(ref);
          if (ag) refsDaFamilia.push({ papel: raiz.papel, raiz: raiz.caminho, origem: completo, ref, agulha: ag });
        }
      }
      const pos = indiceDasLinhas(txt);
      for (const [fam, lista] of Object.entries(AGULHAS)) {
        const agg = porRaiz[raiz.caminho].bloco[fam];
        for (const agulha of lista) {
          let p = txt.indexOf(agulha);
          while (p !== -1) {
            ocorrenciasPorFicheiro[completo] = (ocorrenciasPorFicheiro[completo] || 0) + 1;
            const cla = classe(txt, p, agulha.length);
            const co = coordenada(pos, p);
            // Fora do alvo servido a amostra nao leva contexto: e do disco que ela vem, e o disco inclui
            // registos com strings que o portao de credenciais le como portador. O que importa na historia e
            // onde e em que classe, nao a prosa - as ocorrencias do alvo servido continuam com contexto.
            const registoDaOcorrencia = { caminho: completo, papel: raiz.papel, linha: co.linha, coluna: co.coluna, classe: cla, agulha };
            const noServido = raiz.papel === 'servido';
            // Uma ocorrencia conta-se UMA vez em cada agregado que a recebe. A volta de 29/11 contava a do
            // servido duas (uma no bloco do repo, outra no do alvo), e por isso a soma das raizes dava 32 177
            // contra 32 133 no repo e 269 contra 263 no duplicado - os dois desvios a bater, cada um, no
            // total do bloco servido, o que e a prova de que a causa e esta e nao o cap da amostra.
            const alvosDeContagem = noServido ? [agg, familias[fam], servido[fam]] : [agg, familias[fam]];
            for (const alvo of alvosDeContagem) {
              alvo.total += 1;
              alvo.por_classe[cla] = (alvo.por_classe[cla] || 0) + 1;
              alvo.por_agulha[agulha] = (alvo.por_agulha[agulha] || 0) + 1;
            }
            if (noServido) {
              // Dentro do alvo servido a lista nao se amostra: cada ocorrencia sai com contexto e com linha e
              // coluna, porque e dela que o brief pede a lista para corrigir. O portao g19 e uma guarda desta
              // excepcao - se alguem aplicar o cap dentro do servido, ela rebate; nao e uma medida do corpus.
              const comContexto = Object.assign({}, registoDaOcorrencia, { contexto: txt.slice(Math.max(0, p - 45), p + agulha.length + 45).replace(/\s+/g, ' ') });
              agg.ocorrencias.push(comContexto);
              servido[fam].ocorrencias.push(comContexto);
            } else if (agg.ocorrencias.length < AMOSTRAS_POR_RAIZ) agg.ocorrencias.push(registoDaOcorrencia);
            else agg.truncadas += 1;
            p = txt.indexOf(agulha, p + agulha.length);
          }
        }
      }
    }
  };
  andar(raiz.caminho);
}
// O agregado e exacto em toda a arvore; so a lista se amostra. O portao g18 confere, raiz a raiz, que a
// soma das classes bate com o total medido e que nenhuma raiz servida perdeu uma ocorrencia para o cap.
let truncadasNoServido = 0;
let agregadosQueNaoBatem = 0;
for (const r of Object.values(porRaiz)) for (const b of Object.values(r.bloco)) {
  if (r.papel === 'servido') truncadasNoServido += b.truncadas;
  if (soma(b.por_classe) !== b.total || soma(b.por_agulha) !== b.total) agregadosQueNaoBatem += 1;
}
for (const b of Object.values(familias)) if (soma(b.por_classe) !== b.total || soma(b.por_agulha) !== b.total) agregadosQueNaoBatem += 1;
for (const b of Object.values(servido)) if (soma(b.por_classe) !== b.total || soma(b.por_agulha) !== b.total || b.ocorrencias.length !== b.total) agregadosQueNaoBatem += 1;
// A decomposicao por raiz tem de somar o todo, familia a familia. Foi esta régua que faltou na volta de
// 29/11: o servido contava duas vezes e o g18 - que so compara classes com o total do mesmo bloco - via
// os dois numeros internos coerentes e ficava verde. Os desvios medidos antes do conserto dao-se no
// registo em veredicto.raizes_que_nao_somam_o_agregado (era duas familias, com o desvio igual ao total
// do bloco servido em cada uma), pelo que o negativo deste portao nao e uma previsao: e uma corrida.
const raizesQueNaoSomam = Object.keys(familias).map((fam) => ({
  familia: fam,
  soma_das_raizes: Object.values(porRaiz).reduce((a, r) => a + r.bloco[fam].total, 0),
  agregado_do_repo: familias[fam].total,
})).filter((x) => x.soma_das_raizes !== x.agregado_do_repo);
// O numero que responde ao brief e o do que se serve; o do repo inteiro conta tambem os registos que as
// voltas anteriores escreveram, por isso cresce a cada corrida. Divide-se por papel para a frase
// «o repo tem N» nao ser confundivel com «a superficie tem N», e o portao g23 nao deixa a divisao
// descolar do todo.
const noRepoPorPapel = {};
for (const r of Object.values(porRaiz)) for (const [fam, b] of Object.entries(r.bloco)) {
  noRepoPorPapel[fam] = noRepoPorPapel[fam] || {};
  noRepoPorPapel[fam][r.papel] = (noRepoPorPapel[fam][r.papel] || 0) + b.total;
}
const papeisQueNaoSomam = Object.keys(familias).filter((fam) => soma(noRepoPorPapel[fam] || {}) !== familias[fam].total);
const semPapel = RAIZES.filter((r) => r.papel === 'SEM_PAPEL').map((r) => r.caminho);
const pastasAtribuidas = RAIZES.filter((r) => r.recursivo).length + OCULTAS.length;
// O factor de custo da coordenada era (bytes x ocorrencias) por ficheiro; o pior caso mede-se aqui para
// que a afirmacao do comentario acima tenha de onde ser lida, e nao fique a viver na memoria da volta.
const maiorFicheiro = varridos.map((v) => ({
  caminho: v.caminho, papel: v.papel, bytes_no_disco: v.bytes_no_disco,
  ocorrencias: ocorrenciasPorFicheiro[v.caminho] || 0,
})).sort((a, b) => (b.bytes_no_disco * b.ocorrencias) - (a.bytes_no_disco * a.ocorrencias))[0] || null;

// O que o utilizador ve so pode ser o que se serve: as listas com classe de surface leem-se no bloco
// SERVIDO, porque a arvore inteira traz prosa de instrumentos e registos antigos (historico) onde a marca
// velha mora por direito - contar isso como residuo seria o contrario do que o brief pede ao preservar.
const visiveis = servido.marca_velha.ocorrencias.filter((o) => o.classe === 'texto_visivel' || o.classe === 'metadado');
const duplicados = servido.duplicado.ocorrencias;

// ---- os activos binarios e as referencias, com as suas provas --------------------------
// Duas coisas que a varredura de texto nao dizia: se um ficheiro de imagem traz a marca la dentro (metadado
// de camera, chunk de texto do PNG) e se uma referencia de activo aponta para um ficheiro que nao ha. A
// segunda so tem sentido no alvo servido, porque e la que o pedido do browser acontece.
const activosRota = imagens.filter((i) => i.rota === 'activo' || i.rota === 'activo_binario');
const activosComMarca = activosRota.filter((i) => i.marca_em_bytes > 0 || i.duplicado_em_bytes > 0);
const pngsComChunks = imagens.filter((i) => i.chunks_de_texto.length > 0);
const refsResolvidas = refsDaFamilia.map((r) => Object.assign({}, r, {
  aponta_para_ficheiro: referenciaExiste(r.ref, { caminhos: caminhosDoServido[r.raiz] || new Set(), nomes: nomesDoRepo }),
}));
const refsSemFicheiro = refsResolvidas.filter((r) => !r.aponta_para_ficheiro);
// Os fixtures dos dois instrumentos novos dao-se com conjuntos sinteticos: um raster em que a agulha mora
// no chunk de texto, outro limpo, e um par de referencias em que uma resolve e a outra nao. Sem eles o
// varredor de bytes podia estar mudo (nunca achar nada) e o portao ficar verde por nao medir.
const FIX_RASTER = [
  { caso: 'png com a marca no chunk de texto', buf: pngComTexto(`Feito para ${B} ${CB}`), esperado: { marca: 1, chunks: 1 } },
  { caso: 'png limpo com chunk de texto', buf: pngComTexto(`${U} e o cracha`), esperado: { marca: 0, chunks: 1 } },
  { caso: 'png limpo sem chunk de texto', buf: pngComTexto(''), esperado: { marca: 0, chunks: 0 } },
];
const rasterComFalha = FIX_RASTER.map((f) => {
  const lidos = ocorrenciasEmBytes(f.buf.toString('latin1'), 'marca_velha');
  const chunks = chunksDeTextoPng(f.buf);
  const obtido = { marca: lidos.posicoes.length, chunks: chunks.length };
  return obtido.marca === f.esperado.marca && obtido.chunks === f.esperado.chunks ? null : { caso: f.caso, esperado: f.esperado, obtido };
}).filter(Boolean);
const FIX_REFS = [
  { caso: 'a referencia que resolve no caminho da raiz', ref: 'uniesco-icon-192.png', esperado: true },
  { caso: 'a referencia que resolve sob public/', ref: '/logo-uniesco-192.png', esperado: true },
  { caso: 'a referencia da marca sem ficheiro em parte alguma', ref: `${bx}-${cx}-cover.jpg`, esperado: false },
];
const FIX_REF_SETS = { caminhos: new Set(['uniesco-icon-192.png', 'public/logo-uniesco-192.png']), nomes: new Set(['uniesco-icon-192.png', 'logo-uniesco-192.png']) };
const refsComFalha = FIX_REFS.map((f) => { const obtido = referenciaExiste(f.ref, FIX_REF_SETS); return obtido === f.esperado ? null : { caso: f.caso, esperado: f.esperado, obtido }; }).filter(Boolean);
// As duas contas comparam a mesma agulha nos dois lados do des-escape: o `cru` e o que a regex ve no texto
// tal como o worker o traz (nada, porque a aspa escapada quebra o padrao), o `plano` e o que ve depois de
// o des-escapar (a referencia toda). O caso de HTML cru nao escapado tem de dar o mesmo dos dois lados,
// senao o des-escape estava a inventar referencias.
const FIX_DESCAPA = [
  { caso: 'o worker escapado so se le des-escapado', txt: 'background:url(' + String.fromCharCode(92) + `"${bx}-${cx}-cover.jpg` + String.fromCharCode(92) + '")', cru: 0, plano: 1 },
  { caso: 'o HTML cru ja se le sem des-escape', txt: `background:url('${bx}-${cx}-cover.jpg')`, cru: 1, plano: 1 },
  { caso: 'um texto sem referencia nao inventa uma', txt: `// ${U} e o cracha`, cru: 0, plano: 0 },
];
const descapeComFalha = FIX_DESCAPA.map((f) => {
  const noCru = achaReferencias(f.txt).filter((r) => r.includes(`${bx}-${cx}`)).length;
  const noPlano = referenciasDeActivo(f.txt).filter((r) => r.includes(`${bx}-${cx}`)).length;
  return noCru === f.cru && noPlano === f.plano ? null : { caso: f.caso, esperado: { cru: f.cru, plano: f.plano }, obtido: { noCru, noPlano } };
}).filter(Boolean);

const PORTOES = [];
const g = (nome, obtido, esperado) => PORTOES.push({ nome, obtido, esperado, ok: obtido === esperado });
g('p217_g1_o_classificador_casa_o_fixture_de_cada_classe', fixturesComFalha.length, 0);
g('p217_g2_o_controle_negativo_do_classificador_dispara', controleNegativo.obtido, controleNegativo.esperado);
g('p217_g3_toda_ocorrencia_servida_da_marca_velha_recebe_classe', servido.marca_velha.total - soma(servido.marca_velha.por_classe), 0);
g('p217_g4_toda_ocorrencia_servida_do_duplicado_recebe_classe', servido.duplicado.total - soma(servido.duplicado.por_classe), 0);
g('p217_g5_a_agulha_do_duplicado_so_casa_o_par', fixo(`${U} ${U} e ${U} isolada`, `${U} ${U}`), 1);
// O vazio nao e uma falha de leitura: os ficheiros sem bytes que a varredura de 29/11 encontrou sao
// capturas de stderr cujo resultado e precisamente nao haver nada para dizer. Proibi-los deixava o portao
// verde por proibir, por isso a regra passa a ser a descodificacao partida (disco com bytes que se leem em
// zero) e a conta de vezios declara-se no registo, impressa em vez de silenciada.
const vezios = varridos.filter((v) => v.bytes === 0).map((v) => v.caminho);
const descodificacaoPartida = varridos.filter((v) => v.bytes_no_disco > 0 && v.bytes === 0).length;
g('p217_g6_nenhum_ficheiro_com_bytes_no_disco_se_le_em_vazio', descodificacaoPartida, 0);
g('p217_g7_toda_raiz_declarada_resolve_em_diretorio', raizesNaoResolvidas.length, 0);
g('p217_g8_as_sete_classes_estao_declaradas', CLASSES.length, 7);

// Portoes da cobertura do alvo, acrescentados porque a varredura de 29/11 nao disse que a candidata nova
// estava fora: as regras abaixo so valem se o conjunto varrido for o conjunto do produto de hoje.
const ORDEM = ['bfr-candidata-v144-uniesco', 'bfr-candidata-v145-manifesto-uniesco', 'bfr-candidata-v144b-uniesco', 'bfr-candidata-v146-cracha-uniesco'];
const ordenado = ORDEM.slice().sort((a, b) => chaveDaVersao(b) - chaveDaVersao(a));
g('p217_g9_a_ordem_por_versao_nao_e_lexica_nem_inteira', ordenado[0] === 'bfr-candidata-v146-cracha-uniesco' && ordenado[1] === 'bfr-candidata-v145-manifesto-uniesco' && ordenado[2] === 'bfr-candidata-v144b-uniesco' && ordenado[3] === 'bfr-candidata-v144-uniesco' ? 0 : 1, 0);
g('p217_g10_cada_familia_de_bundle_tem_alvo_descoberto', descoberta.filter((d) => !d.escolhida).length, 0);
const servidasSemFicheiro = RAIZES.filter((r) => r.papel === 'servido').filter((r) => !varridos.some((v) => v.raiz === r.caminho));
g('p217_g11_toda_raiz_servida_contribui_ficheiros_de_texto', servidasSemFicheiro.length, 0);
const agulhasRepetidas = AGULHAS.marca_velha.length - new Set(AGULHAS.marca_velha).size;
const agulhasAusentes = EXIGIDAS.filter((a) => AGULHAS.marca_velha.indexOf(a) === -1).length;
g('p217_g12_as_variantes_nomeadas_no_brief_estao_na_lista_sem_se_repetirem', agulhasAusentes + agulhasRepetidas, 0);
g('p217_g13_a_rota_por_extensao_casa_o_fixture', rotasComFalha.length, 0);

// Portoes da arvore inteira (volta de 29/11): a varredura passou a cobrir todo o diretorio de topo medido,
// por isso a cobertura tem de ter regua - uma pasta que nenhum papel cobrir nao pode ficar calada, e o cap
// das listas tem de morder fora do alvo sem morder dentro dele. Os fixtures disparam nos dois sentidos:
// o nome novo que rebate SEM_PAPEL e o cap que deixa de amostrar exactamente acima da sua borda.
const PAPEIS = [
  { caso: 'a mais nova de cada familia e o alvo servido', nome: [...ESCOLHIDAS][0] || 'nenhuma_escolhida', esperado: 'servido' },
  { caso: 'um candidato mais velho e historia de bundle', nome: 'bfr-candidata-v999-fixture', esperado: 'historico_bundle' },
  { caso: 'um deploy mais velho e historia de bundle', nome: 'worker-deploy-v999-fixture', esperado: 'historico_bundle' },
  { caso: 'uma raiz de fonte nomeada e fonte', nome: 'evidence', esperado: 'fonte' },
  { caso: 'o ponto inicial fica declarado e fora', nome: '.git', esperado: 'oculta_declarada' },
  { caso: 'uma pasta nova que nenhuma regra cobre rebate', nome: 'raiz-nova-de-exemplo', esperado: 'SEM_PAPEL' },
];
const paapeisComFalha = PAPEIS.map((p) => ({ caso: p.caso, nome: p.nome, esperado: p.esperado, obtido: papelDaPasta(p.nome) })).filter((p) => p.obtido !== p.esperado);
const CAP = [
  { caso: 'abaixo do cap nada se trunca', n: 5, truncadas: 0, amostra: 5 },
  { caso: 'na borda do cap nada se trunca', n: AMOSTRAS_POR_RAIZ, truncadas: 0, amostra: AMOSTRAS_POR_RAIZ },
  { caso: 'uma ocorrencia acima do cap trunca uma', n: AMOSTRAS_POR_RAIZ + 1, truncadas: 1, amostra: AMOSTRAS_POR_RAIZ },
];
const capComFalha = CAP.filter((c) => { const r = limita(new Array(c.n).fill(1), AMOSTRAS_POR_RAIZ); return r.truncadas !== c.truncadas || r.amostras.length !== c.amostra; })
  .map((c) => ({ caso: c.caso, obtido: limita(new Array(c.n).fill(1), AMOSTRAS_POR_RAIZ) }));
g('p217_g14_o_classificador_de_papeis_casa_o_fixture', paapeisComFalha.length, 0);
g('p217_g15_nenhuma_pasta_de_topo_fica_sem_papel', semPapel.length, 0);
g('p217_g16_toda_pasta_medida_ou_e_varrida_ou_e_declarada_oculta', pastas.length - pastasAtribuidas, 0);
g('p217_g17_o_cap_das_listas_morde_onde_deve_morder', capComFalha.length, 0);
g('p217_g18_o_agregado_bate_com_a_lista_em_todas_as_raizes', agregadosQueNaoBatem, 0);
g('p217_g19_o_cap_nunca_morde_o_alvo_servido', truncadasNoServido, 0);
g('p217_g20_a_raiz_solta_de_topo_contribui_ficheiros', (porRaiz['.'] && porRaiz['.'].ficheiros_texto > 0) ? 0 : 1, 0);
g('p217_g21_a_coordenada_da_procura_binaria_bate_com_o_fixture', coordComFalha, 0);
g('p217_g22_a_soma_das_raizes_bate_com_o_agregado_do_repo', raizesQueNaoSomam.length, 0);
g('p217_g23_a_divisao_por_papel_soma_o_agregado_do_repo', papeisQueNaoSomam.length, 0);

// Portoes dos activos (volta de 29/11, para a linha do brief «verificar imagens, logos, titulos e
// metadados»): o raster passa a ter bytes lidos em vez de ser declarado fora, a referencia de activo passa
// a ter existencia medida, e cada um dos dois tem fixture nos dois sentidos. O g27 e o negativo ja observado
// nesta corrida - uma capa chamada pelo nome antigo sem ficheiro atras - por isso o verde dele e possivel
// (o remendo mora na candidata) e nao e uma clausula que proibe o que nunca aconteceria.
const activosSemBytes = activosRota.filter((i) => !i.varrido_por_bytes || typeof i.md5 !== 'string' || !i.bytes).length;
g('p217_g24_todo_activo_binario_e_varrido_por_bytes_com_pegada', activosSemBytes, 0);
g('p217_g25_o_varredor_de_raster_prova_os_dois_lados', rasterComFalha.length, 0);
g('p217_g26_a_leitura_do_worker_des_escapado_prova_os_tres_lados', descapeComFalha.length, 0);
g('p217_g27_o_resolvedor_de_referencias_prova_os_tres_lados', refsComFalha.length, 0);
g('p217_g28_nenhuma_referencia_da_marca_no_servido_aponta_para_o_vazio', refsSemFicheiro.length, 0);

const falhas = PORTOES.filter(p => !p.ok);
const inicio = Date.now();
const agregado = (b) => ({ total: b.total, por_classe: b.por_classe, por_agulha: b.por_agulha });
const raizesComVisiveisForaDoServido = Object.entries(porRaiz).filter(([nome, r]) => r.papel !== 'servido' && ((r.bloco.marca_velha.por_classe.texto_visivel || 0) + (r.bloco.duplicado.por_classe.texto_visivel || 0)) > 0).map(([nome]) => nome);
const registo = {
  programa: EU,
  emissor_bytes: bytes(fonte),
  emissor_md5: md5(fonte),
  corrida: SUF,
  em: new Date().toISOString(),
  ms: 0,
  alvo: {
    raizes: RAIZES,
    pastas_medidas: pastas.length,
    pastas_ocultas_declaradas: OCULTAS,
    descoberta,
    agulhas: AGULHAS,
    variantes_exigidas_no_brief: EXIGIDAS,
    amostras_por_raiz_fora_do_servido: AMOSTRAS_POR_RAIZ,
    ficheiros_por_raiz: ficheirosPorRaiz,
    ficheiros_texto: varridos.length,
    ficheiros_imagem: imagens.length,
    ficheiros_vezios: vezios,
    maior_ficheiro: maiorFicheiro,
    conjunto_varrido: {
      ficheiros: varridos.length,
      hash: md5(varridos.map((v) => v.caminho).sort().join('|')),
      caminhos_do_servido: varridos.filter((v) => v.papel === 'servido').map((v) => v.caminho).sort(),
    },
  },
  por_raiz: porRaiz,
  servido,
  no_repo: Object.fromEntries(Object.entries(familias).map(([k, b]) => [k, agregado(b)])),
  texto_visivel_ou_metadado_da_marca_velha: visiveis,
  duplicado_da_marca_nova: duplicados,
  nomes_de_caminho_com_marca: nomesComMarca,
  activos: {
    rotas_medidas: {
      activo: imagens.filter((i) => i.rota === 'activo').length,
      activo_binario: imagens.filter((i) => i.rota === 'activo_binario').length,
      texto_e_activo: imagens.filter((i) => i.rota === 'texto_e_activo').length,
    },
    com_marca_em_bytes: activosComMarca.length,
    pngs_com_chunks_de_texto: pngsComChunks.length,
    lista_de_com_marca: activosComMarca.map((i) => ({ papel: i.papel, caminho: i.caminho, rota: i.rota, bytes: i.bytes, md5: i.md5, marca_em_bytes: i.marca_em_bytes, agulhas: i.agulhas_da_marca, posicoes: i.posicoes, chunks: i.chunks_de_texto })),
  },
  referencias_de_activo_no_servido: refsResolvidas,
  referencias_sem_ficheiro: refsSemFicheiro,
  raizes_nao_resolvidas: raizesNaoResolvidas,
  papeis_com_falha: paapeisComFalha,
  cap_com_falha: capComFalha,
  fixtures_com_falha: fixturesComFalha,
  rotas_com_falha: rotasComFalha,
  pastas_sem_papel: semPapel,
  limitacoes: [
    'as pastas com ponto inicial ficam fora da varredura e imprimem-se por nome em alvo.pastas_ocultas_declaradas',
    'o raster e varrido por bytes: cada PNG/JPG/WEBP/ICO (e o PDF, como activo binario) entra com bytes, md5 e as posicoes das agulhas lidas no corpo, com o chunk de texto do PNG nomeado; o que se ve em pixels prova-se no browser (p220), nao aqui',
    'um PDF comprimido (FlateDecode) nao se le a olho nos bytes crus: a ausencia de agulha num desses stream prova que os bytes nao trazem a marca literal, nao que o documento a nao diga',
    'as referencias de activo resolvem-se contra os conjuntos de caminhos medidos nesta varredura; o que o servidor responde a cada uma delas mede-se no HTTP (p206), nao aqui',
    'fora das raizes servidas a lista de ocorrencias amostra-se em ' + AMOSTRAS_POR_RAIZ + ' e o contexto nao se guarda; os agregados ficam exactos',
    'o alvo e a arvore em disco; o que o mundo serve mede-se no HTTP (p206)',
    'o agregado do repo inteiro conta os registos das voltas anteriores deste instrumento (vivem em evidence/ e estao cheios do slug): na volta de 29/11 a janela entre duas corridas tinha um ficheiro novo, o registo da corrida anterior, e ele dava sozinho os 1 216 de desvio - por isso o numero que responde ao brief e o do papel servido, e o do repo so vale como censo da arvore',
  ],
  portoes: PORTOES,
  veredicto: {
    portoes_verdes: PORTOES.length - falhas.length,
    portoes_total: PORTOES.length,
    marca_velha_no_servido_por_classe: servido.marca_velha.por_classe,
    marca_velha_no_servido_por_agulha: servido.marca_velha.por_agulha,
    marca_velha_no_repo_por_classe: familias.marca_velha.por_classe,
    marca_velha_no_repo: familias.marca_velha.total,
    marca_velha_no_repo_por_papel: noRepoPorPapel.marca_velha,
    duplicado_no_repo_por_papel: noRepoPorPapel.duplicado,
    duplicado_no_repo: familias.duplicado.total,
    duplicado_no_servido_por_classe: servido.duplicado.por_classe,
    marca_velha_em_texto_visivel: visiveis.length,
    duplicado_no_bundle_servido: duplicados.length,
    sem_declaracao: (servido.marca_velha.por_classe.SEM_DECLARACAO || 0) + (servido.duplicado.por_classe.SEM_DECLARACAO || 0),
    sem_declaracao_no_repo: (familias.marca_velha.por_classe.SEM_DECLARACAO || 0) + (familias.duplicado.por_classe.SEM_DECLARACAO || 0),
    caminhos_com_marca: nomesComMarca.length,
    activos_varridos_por_bytes: activosRota.length,
    activos_com_marca_em_bytes: activosComMarca.length,
    pngs_com_chunks_de_texto: pngsComChunks.length,
    referencias_da_marca_no_servido: refsResolvidas.length,
    referencias_sem_ficheiro: refsSemFicheiro.length,
    raster_com_falha: rasterComFalha.length,
    descape_com_falha: descapeComFalha.length,
    refs_com_falha: refsComFalha.length,
    ficheiros_vezios_contados: vezios.length,
    descodificacao_partida: descodificacaoPartida,
    raizes_com_visiveis_fora_do_servido: raizesComVisiveisForaDoServido,
    truncadas_no_servido: truncadasNoServido,
    agregados_que_nao_batem: agregadosQueNaoBatem,
    raizes_que_nao_somam_o_agregado: raizesQueNaoSomam,
  },
};
registo.veredicto.residuo = registo.veredicto.marca_velha_em_texto_visivel + registo.veredicto.duplicado_no_bundle_servido;
registo.veredicto.final = falhas.length ? 'P217_VERMELHO' : (registo.veredicto.residuo === 0 ? 'P217_MARCA_LIMPA' : 'P217_RESIDUO');
registo.ms = Date.now() - inicio;
writeFileSync(SAIDA, JSON.stringify(registo, null, 1) + '\n', 'utf8');
console.log(`${registo.veredicto.final} ${PORTOES.length - falhas.length}/${PORTOES.length} visiveis=${registo.veredicto.marca_velha_em_texto_visivel} duplicado=${registo.veredicto.duplicado_no_bundle_servido} sem_declaracao=${registo.veredicto.sem_declaracao} no_repo=${registo.veredicto.marca_velha_no_repo} sem_declaracao_no_repo=${registo.veredicto.sem_declaracao_no_repo} caminhos_com_marca=${registo.veredicto.caminhos_com_marca} varridos=${varridos.length} vezios=${vezios.length} nao_somam=${raizesQueNaoSomam.length} maior=${maiorFicheiro ? `${maiorFicheiro.caminho}:${maiorFicheiro.bytes_no_disco}Bx${maiorFicheiro.ocorrencias}` : 'nenhum'} activos=${imagens.length} activos_por_bytes=${registo.veredicto.activos_varridos_por_bytes} activos_com_marca_em_bytes=${registo.veredicto.activos_com_marca_em_bytes} pngs_com_chunks=${registo.veredicto.pngs_com_chunks_de_texto} refs_no_servido=${registo.veredicto.referencias_da_marca_no_servido} refs_sem_ficheiro=${registo.veredicto.referencias_sem_ficheiro} raizes=${RAIZES.length} pastas_ocultas=${OCULTAS.length} alvo=${RAIZES.filter((r) => r.papel === 'servido').map((r) => r.caminho).join('+')} emissor_md5=${registo.emissor_md5}`);
for (const p of falhas) console.log(`VERMELHO ${p.nome} obtido=${JSON.stringify(p.obtido)} esperado=${JSON.stringify(p.esperado)}`);
for (const o of duplicados) console.log(`DUPLICADO ${o.caminho}:${o.linha}:${o.coluna} classe=${o.classe}`);
for (const o of visiveis) console.log(`VISIVEL ${o.caminho}:${o.linha} classe=${o.classe} agulha=${o.agulha}`);
for (const o of servido.marca_velha.ocorrencias.filter((x) => x.classe === 'SEM_DECLARACAO')) console.log(`SEM_DECL ${o.caminho}:${o.linha}:${o.coluna} agulha=${o.agulha} contexto=${o.contexto.slice(0, 90)}`);
for (const [nome, r] of Object.entries(porRaiz).filter(([, x]) => x.bloco.marca_velha.total > 0).sort((a, b) => b[1].bloco.marca_velha.total - a[1].bloco.marca_velha.total).slice(0, 14)) console.log(`RAIZ ${nome} papel=${r.papel} marca_velha=${r.bloco.marca_velha.total} visiveis=${(r.bloco.marca_velha.por_classe.texto_visivel || 0) + (r.bloco.duplicado.por_classe.texto_visivel || 0)} duplicado=${r.bloco.duplicado.total} truncadas=${r.bloco.marca_velha.truncadas + r.bloco.duplicado.truncadas}`);
for (const n of nomesComMarca.slice(0, 40)) console.log(`NOME ${n.papel} ${n.caminho} agulha=${n.agulha}`);
for (const a of activosComMarca.slice(0, 20)) console.log(`ACTIVO_COM_MARCA ${a.papel} ${a.caminho} rota=${a.rota} bytes=${a.bytes} md5=${a.md5} no_corpo=${a.marca_em_bytes} chunks_de_texto=${a.chunks_de_texto.length}`);
for (const r of refsSemFicheiro) console.log(`REF_SEM_FICHEIRO raiz=${r.raiz} origem=${r.origem} ref=${r.ref} agulha=${r.agulha} nomes_no_repo=${nomesDoRepo.size}`);
process.exit(falhas.length ? 1 : 0);

