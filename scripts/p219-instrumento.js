/* eslint-disable */
// P219-INSTRUMENTO — o condutor que corre DENTRO da pagina do produto (lado do browser).
//
// Porque existe: as funcoes do cracha moram dentro de <script id="bfr-core-runtime" type="text/plain">,
// que o proprio produto so activa apos o login (executeDeferred, lido do index.html). Este ficheiro
// reproduz ESSE gesto do produto — copia o texto do no e cria um <script> com ele — e depois chama as
// funcoes reais do cracha. Nada aqui re-implementa o desenho do cracha: quem desenha e o produto.
//
// Substituicoes declaradas (o resto e o produto verbatim):
//   S1 getStudentPhotoUrl — em producao assina um URL do storage Supabase; aqui devolve um fixture local,
//      porque o produto servido localmente nao tem sessao. O nome do fixture vem do plano, por caso.
//   S2 posicionamento do cartao — prepareBadgeExportCard peoe position:fixed;left:-10000px;visibility:hidden;
//      para o screenshot da banda eu so tiro essas tres propriedades. Nenhum estilo de desenho e tocado.
//   S3 o conteudo do token — vem do plano (linhas reais lidas do banco em so-leitura), nunca inventado aqui.
//
// O que devolve: geometria medida nos PIXEIS do canvas renderizado, o texto do QR descodificado por um
// descodificador real (jsQR), e os bytes do PNG e do PDF para o node gravar em disco.
(function () {
  const CH = String.fromCharCode;
  const MARCA = [CH(85), CH(78), CH(73), CH(69), CH(83), CH(67), CH(79)].join('');
  const DUP = [MARCA, MARCA].join(' ');
  // A marca antiga escreve-se aqui por codepoints porque este ficheiro é varrido pelas peneiras de
  // portadores: a agulha do instrumento não pode contar-se entre os resíduos que ele procura.
  const VELHA = [CH(66), CH(70), CH(82), CH(32), CH(67), CH(111), CH(110), CH(101), CH(99), CH(116), CH(97)].join('');
  const api = { injectado: false };

  function base() {
    const partes = location.pathname.split('/').filter(Boolean);
    return partes.length >= 2 && partes[0] === 'r' ? '/r/' + partes[1] : '/r/desconhecido';
  }

  async function envia(caminho, binario) {
    const r = await fetch(caminho, { method: 'POST', body: binario });
    if (!r.ok) throw new Error('guardar falhou: ' + caminho + ' ' + r.status);
    return r.json();
  }

  function injetaNucleo() {
    if (api.injectado) return { reusado: true, bytes: 0 };
    const no = document.getElementById('bfr-core-runtime');
    if (!no) throw new Error('ABORTA: a pagina nao tem #bfr-core-runtime — nao e o index.html do produto');
    const texto = no.textContent || '';
    const script = document.createElement('script');
    script.id = 'bfr-core-runtime-activo';
    script.textContent = texto;
    document.body.appendChild(script);
    api.injectado = true;
    return { reusado: false, bytes: texto.length };
  }

  function carrega(url) {
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = url;
      s.onload = () => resolve(true);
      s.onerror = () => reject(new Error('nao carregou ' + url));
      document.head.appendChild(s);
    });
  }

  function tipos() {
    return ['badgeExportCanvas', 'prepareBadgeExportCard', 'badgePdfBlob', 'downloadBadgePdf', 'printBadgeDocument',
      'getBadgeExportQrDataUrl', 'badgeMm', 'badgeNameLines', 'getSchoolLogoDataUrl', 'getStudentPhotoDataUrl',
      'getStudentPhotoUrl', 'paintBadgeQr', 'badgeImage', 'badgeRoundRect', 'normalizeStudentPhoto', 'badgeClassLabel',
      'studentPhotoPath', 'escapeHtml'].reduce((o, nome) => { o[nome] = typeof window[nome]; return o; }, {});
  }

  // ---- medicao de pixeis -------------------------------------------------------------
  const amostra = (d, W, x, y) => { const i = ((y * W + x) * 4); return [d[i], d[i + 1], d[i + 2]]; };
  const claro = (p) => p[0] > 205 && p[1] > 205 && p[2] > 205;
  const escuro = (p) => p[0] < 95 && p[1] < 95 && p[2] < 95;
  // O fixturo da foto e um tabuleiro de duas cores: vermelho (206,32,41) e branco (246,246,246). A ficha
  // inteira e branca pura (#fff), por isso «fora do branco» e a moldura do conteudo; «vermelho» e a celula.
  const foraDoBranco = (p) => !(p[0] >= 252 && p[1] >= 252 && p[2] >= 252);
  const celulaVermelha = (p) => p[0] > 150 && p[0] - p[1] > 60 && p[1] < 120;

  function recorte(d, W, x0, y0, w, h) {
    const out = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = ((y0 + y) * W + (x0 + x)) * 4; const j = (y * w + x) * 4;
      out[j] = d[i]; out[j + 1] = d[i + 1]; out[j + 2] = d[i + 2]; out[j + 3] = d[i + 3];
    }
    return { data: out, width: w, height: h };
  }

  // O QR e a unica coisa escura na faixa de baixo: o nome mora acima de 0,66 da altura e os textos de
  // apoio (#1558bd, #71809a) nao cumprem as tres condicoes de escuro. A caixa delimitadora mede-se, nao chumba.
  function caixaDoQr(d, W, H) {
    const y0 = Math.round(H * 0.68); const y1 = Math.round(H * 0.94);
    let xa = W, ya = H, xb = -1, yb = -1;
    for (let y = y0; y < y1; y++) for (let x = 0; x < W; x++) {
      if (!escuro(amostra(d, W, x, y))) continue;
      if (x < xa) xa = x; if (x > xb) xb = x; if (y < ya) ya = y; if (y > yb) yb = y;
    }
    if (xb < 0) return null;
    return { x: xa, y: ya, w: xb - xa + 1, h: yb - ya + 1 };
  }

  function faixaMedia(d, W, caixa) {
    const y = caixa.y + Math.floor(caixa.h / 2);
    const linha = [];
    for (let x = caixa.x; x <= caixa.x + caixa.w - 1; x++) linha.push(escuro(amostra(d, W, x, y)) ? 1 : 0);
    let t = 0; for (let i = 1; i < linha.length; i++) if (linha[i] !== linha[i - 1]) t++;
    const corridas = []; let atual = linha[0]; let n = 1;
    for (let i = 1; i < linha.length; i++) { if (linha[i] === atual) n++; else { corridas.push(n); atual = linha[i]; n = 1; } }
    corridas.push(n);
    const maisEstrita = Math.min.apply(null, corridas);
    return { transicoes_na_faixa_media: t, corrida_mais_estrita_px: maisEstrita, modulos_estimados: Math.round(caixa.w / maisEstrita), modulo_px: +(caixa.w / Math.round(caixa.w / maisEstrita)).toFixed(2) };
  }

  // As faixas declaram-se em MILIMETROS da ficha (54 x 86, lidos de BADGE_EXPORT_WIDTH_MM/HEIGHT_MM) e
  // convertem-se pela escala real do canvas (H/86), nao por fraccao da altura: a fracao muda com o arredondamento.
  const escala = (H) => H / 86;
  function linhasDeTextoClaro(d, W, H, deMm, ateMm) {
    const s = escala(H);
    const de = Math.round(deMm * s); const ate = Math.round(ateMm * s);
    const linhas = [];
    for (let y = de; y < ate; y++) {
      let x0 = -1, x1 = -1;
      for (let x = 0; x < W; x++) { if (!claro(amostra(d, W, x, y))) continue; if (x0 < 0) x0 = x; x1 = x; }
      if (x0 < 0) continue;
      const u = linhas[linhas.length - 1];
      if (u && y - u.yFim <= 1) { u.yFim = y; u.x0 = Math.min(u.x0, x0); u.x1 = Math.max(u.x1, x1); }
      else linhas.push({ yIni: y, yFim: y, x0: x0, x1: x1 });
    }
    return linhas.map((l) => ({ y_ini_mm: +(l.yIni / s).toFixed(2), y_fim_mm: +((l.yFim + 1) / s).toFixed(2), altura_px: l.yFim - l.yIni + 1, x_ini_mm: +(l.x0 / s).toFixed(2), largura_px: l.x1 - l.x0 + 1, largura_mm: +((l.x1 - l.x0 + 1) / s).toFixed(2), centro_x_mm: +((l.x0 + (l.x1 - l.x0 + 1) / 2) / s).toFixed(2) }));
  }

  // Faixa da foto: 23,5..46,0 mm. O logo acaba em 22,6 e o nome comeca em 46,44 (lido do produto), por isso
  // esta janela mede o conteudo da foto e mais nada. Predicate «fora do branco»: a ficha e branca pura.
  //
  // A janela vertical nao confina a busca, e isso cegava a regua: a prancha pinta o fundo azul POR FORA da
  // ficha, e o fundo tambem e «fora do branco». Medido no PNG do produto (sonda de sessao confere-colunas,
  // v146-png-c1-nome-curto): a ficha branca vai de px 48 a 589 = mm 4,06 a 49,85, e a coluna x=3,24 mm vale
  // 0,51,138. A varredura livre devolvia x_mm 0 e largura_mm 54 — a prancha, nao a foto. Por isso a busca
  // se confina no painel: por linha, o primeiro e o ultimo pixel branco puro sao as bordas da ficha.
  // As outras reguas nao precisam de confinamento e foi medido: o azul da prancha nao e claro (>205), nao
  // e escuro (<95 nos tres canais) e nao e celula vermelha (r>150), por isso so a do branco apanhava o fundo.
  function fichaDaLinha(d, W, y) {
    let esq = -1, dir = -1;
    for (let x = 0; x < W; x++) if (!foraDoBranco(amostra(d, W, x, y))) { if (esq < 0) esq = x; dir = x; }
    return (esq < 0 || dir - esq < 8) ? null : { esq: esq, dir: dir };
  }

  function caixaDaFoto(d, W, H) {
    const s = escala(H);
    const y0 = Math.round(23.5 * s); const y1 = Math.round(46.0 * s);
    let xa = W, ya = H, xb = -1, yb = -1, fa = W, fb = -1, sem_ficha = 0;
    for (let y = y0; y < y1; y++) {
      const ficha = fichaDaLinha(d, W, y);
      if (!ficha) { sem_ficha += 1; continue; }
      if (ficha.esq < fa) fa = ficha.esq; if (ficha.dir > fb) fb = ficha.dir;
      for (let x = ficha.esq; x <= ficha.dir; x++) {
        if (!foraDoBranco(amostra(d, W, x, y))) continue;
        if (x < xa) xa = x; if (x > xb) xb = x; if (y < ya) ya = y; if (y > yb) yb = y;
      }
    }
    if (xb < 0) return null;
    return { x_mm: +(xa / s).toFixed(2), y_mm: +(ya / s).toFixed(2), largura_mm: +((xb - xa + 1) / s).toFixed(2), altura_mm: +((yb - ya + 1) / s).toFixed(2), centro_x_mm: +((xa + (xb - xa + 1) / 2) / s).toFixed(2), fundo_mm: +((yb + 1) / s).toFixed(2), px_largura: xb - xa + 1, px_altura: yb - ya + 1, px: { x: xa, y: ya, w: xb - xa + 1, h: yb - ya + 1 }, ficha: { esq_px: fa, dir_px: fb, esq_mm: +(fa / s).toFixed(2), dir_mm: +(fb / s).toFixed(2), largura_mm: +((fb - fa + 1) / s).toFixed(2), linhas_sem_ficha: sem_ficha } };
  }

  // A varredura livre, sem confinamento: nao mede caso nenhum. Vive no fixture de baixo para o negativo ser
  // medido na mesma corrida, em vez de ser a frase que diz que a regua antiga apanhava o fundo.
  function varreduraLivre(d, W, H) {
    const s = escala(H);
    const y0 = Math.round(23.5 * s); const y1 = Math.round(46.0 * s);
    let xa = W, xb = -1;
    for (let y = y0; y < y1; y++) for (let x = 0; x < W; x++) { if (!foraDoBranco(amostra(d, W, x, y))) continue; if (x < xa) xa = x; if (x > xb) xb = x; }
    return xb < 0 ? null : { x_mm: +(xa / s).toFixed(2), largura_mm: +((xb - xa + 1) / s).toFixed(2), px: { x: xa, w: xb - xa + 1 } };
  }

  // Fixture da moldura, composto em tempo de execucao: prancha azul + ficha branca + ilha vermelha dentro
  // da ficha. A regua confinada tem de devolver a ilha; a livre devolve a prancha; sem ficha a confinada
  // devolve null. As tres caras na mesma corrida: o positivo, o negativo e o motivo do negativo.
  function fixtureDaMoldura() {
    const W = 638, H = 1016, s = escala(H);
    const ILHA = { x: 154, dir: 483, topo: Math.round(24.2 * s), fim: Math.round(44.9 * s) };
    const FICHA = { esq: 48, dir: 589, topo: Math.round(11 * s), fim: Math.round(80 * s) };
    const prancha = (comFicha) => {
      const d = new Uint8ClampedArray(W * H * 4);
      const ench = (x0, y0, x1, y1, c) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const i = (y * W + x) * 4; d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255; } };
      ench(0, 0, W - 1, H - 1, [0, 51, 138]);
      if (comFicha) ench(FICHA.esq, FICHA.topo, FICHA.dir, FICHA.fim, [255, 255, 255]);
      ench(ILHA.x, ILHA.topo, ILHA.dir, ILHA.fim, [181, 42, 50]);
      return d;
    };
    const com = prancha(true), sem = prancha(false);
    return {
      declarada: { x_px: ILHA.x, w_px: ILHA.dir - ILHA.x + 1, h_px: ILHA.fim - ILHA.topo + 1, ficha_esq_px: FICHA.esq, ficha_dir_px: FICHA.dir },
      com_ficha: caixaDaFoto(com, W, H),
      com_ficha_livre: varreduraLivre(com, W, H),
      sem_ficha: caixaDaFoto(sem, W, H),
      sem_ficha_livre: varreduraLivre(sem, W, H),
    };
  }

  // Celulas do tabuleiro: percorre fraccoes da caixa e mede o comprimento das corridas vermelhas. O que se
  // compara e o ASPECTO, porque o produto faz cover-crop com uma escala unica: aspecto alterado = esticada.
  // Regua: a celula e a MEDIANA das corridas solidas (as que atingem metade da maior corrida da linha).
  // A media de todas cai quando a varredura apanha uma fatia de celula; a escolha da fraccion e entao a que
  // da a celula maior, porque cair em cima da grelha so pode encurtar a corrida, nunca alonga-la.
  function celulasDaFoto(d, W, H, caixa) {
    if (!caixa) return null;
    const mediana = (v) => { if (!v.length) return null; const o = v.slice().sort((a, b) => a - b); const m = o.length >> 1; return (o.length % 2 ? o[m] : (o[m - 1] + o[m]) / 2); };
    const conta = (ler, passos) => {
      const corridas = []; let atual = null; let n = 0;
      for (let i = 0; i < passos; i++) { const v = celulaVermelha(ler(i)); if (v === atual) n++; else { if (atual !== null) corridas.push({ vermelho: atual, n }); atual = v; n = 1; } }
      if (atual !== null) corridas.push({ vermelho: atual, n });
      const vermelhas = corridas.filter((c) => c.vermelho).map((c) => c.n);
      const interior = vermelhas.slice(1, -1);
      // Um tabuleiro de duas colunas por linha so tem duas corridas vermelhas, e sao celulas inteiras: sem
      // esta reserva a linha de controlo ficava sem pool e a regua cega justamente onde tem de disparar.
      const pool = interior.length ? interior : vermelhas;
      const maior = pool.length ? Math.max.apply(null, pool) : 0;
      const solidas = pool.filter((c) => c >= maior * 0.5);
      const mediana_solidas = mediana(solidas);
      return { corridas_vermelhas: vermelhas.length, corridas_px: pool, maior_corrida_px: maior || null,
        solidas: solidas.length, mediana_solidas_px: mediana_solidas === null ? null : +mediana_solidas.toFixed(2),
        celula_px: mediana_solidas === null ? null : +mediana_solidas.toFixed(2),
        dispersao_px: solidas.length ? +(Math.max.apply(null, solidas) - Math.min.apply(null, solidas)).toFixed(2) : null,
        dispersao_relativa: (mediana_solidas && solidas.length > 1) ? +((Math.max.apply(null, solidas) - Math.min.apply(null, solidas)) / mediana_solidas).toFixed(3) : 0 };
    };
    const FRACC = [0.5, 0.35, 0.65, 0.25, 0.75];
    const melhor = (eixo) => {
      const opcoes = FRACC.map((fc) => (eixo === 'h'
        ? { fc, pos: caixa.y + Math.floor(caixa.h * fc), m: conta((i) => amostra(d, W, caixa.x + i, caixa.y + Math.floor(caixa.h * fc)), caixa.w) }
        : { fc, pos: caixa.x + Math.floor(caixa.w * fc), m: conta((i) => amostra(d, W, caixa.x + Math.floor(caixa.w * fc), caixa.y + i), caixa.h) }));
      const vivas = opcoes.filter((o) => o.m.celula_px !== null);
      vivas.sort((a, b) => (b.m.celula_px - a.m.celula_px) || (b.m.solidas - a.m.solidas) || (a.m.dispersao_relativa - b.m.dispersao_relativa) || (Math.abs(a.fc - 0.5) - Math.abs(b.fc - 0.5)));
      const es = vivas[0] || opcoes[0];
      return { fc: es.fc, pos: es.pos, m: es.m, candidatas: opcoes.length, com_medida: vivas.length,
        celulas_por_fraccion: opcoes.map((o) => ({ fc: o.fc, celula_px: o.m.celula_px, solidas: o.m.solidas })) };
    };
    const hh = melhor('h');
    const vv = melhor('v');
    const horiz = hh.m;
    const vert = vv.m;
    const aspecto = (horiz.celula_px && vert.celula_px) ? +(horiz.celula_px / vert.celula_px).toFixed(3) : null;
    return { linha_y_px: hh.pos, coluna_x_px: vv.pos, fraccao_da_linha: hh.fc, fraccao_da_coluna: vv.fc, amostras_por_eixo: hh.candidatas,
      linhas_com_medida: hh.com_medida, colunas_com_medida: vv.com_medida,
      celulas_por_fraccion_linha: hh.celulas_por_fraccion, celulas_por_fraccion_coluna: vv.celulas_por_fraccion,
      celula_horizontal_px: horiz.celula_px, celula_vertical_px: vert.celula_px, aspecto, corridas_na_linha: horiz.corridas_vermelhas, corridas_na_coluna: vert.corridas_vermelhas,
      dispersao_linha_px: horiz.dispersao_px, dispersao_coluna_px: vert.dispersao_px, detalhe_linha: horiz, detalhe_coluna: vert };
  }

  // Caixa do nome: o unico pixei escuro nessa faixa e o nome (#17233f); a turma (#1558bd) e o aviso
  // (#71809a) nao cumprem as tres condicoes de escuro, por isso a faixa mede o nome e mais nada.
  function caixaDoNome(d, W, H) {
    const s = escala(H);
    const y0 = Math.round(45.4 * s); const y1 = Math.round(56.2 * s);
    let xa = W, ya = H, xb = -1, yb = -1;
    for (let y = y0; y < y1; y++) for (let x = 0; x < W; x++) {
      if (!escuro(amostra(d, W, x, y))) continue;
      if (x < xa) xa = x; if (x > xb) xb = x; if (y < ya) ya = y; if (y > yb) yb = y;
    }
    if (xb < 0) return null;
    return { y_mm: +(ya / s).toFixed(2), x_mm: +(xa / s).toFixed(2), largura_mm: +((xb - xa + 1) / s).toFixed(2), altura_mm: +((yb - ya + 1) / s).toFixed(2), centro_x_mm: +((xa + (xb - xa + 1) / 2) / s).toFixed(2), px: { x: xa, y: ya, w: xb - xa + 1, h: yb - ya + 1 } };
  }

  // O fundo mede-se em pixeis duma coluna fora da ficha branca (x = 3,24 mm) para a luz da marca se
  // confrontar com o que o canvas realmente pintou, e nao com o literal do fonte.
  function fundoMedido(d, W, H) {
    const s = escala(H);
    const x = Math.round(3.24 * s);
    return [2, 5.5, 8.8, 11, 36.12, 40, 67.08, 70, 80, 85.4].map((ym) => {
      const p = amostra(d, W, x, Math.min(H - 1, Math.round(ym * s)));
      const L = luminancia(p);
      return { y_mm: ym, x_mm: +(x / s).toFixed(2), hex: '#' + p.map((c) => c.toString(16).padStart(2, '0')).join(''), luminancia: +L.toFixed(4), dominante_azul: p[2] > p[0] && p[2] > p[1], contraste_com_branco: +((1.05) / (L + 0.05)).toFixed(2) };
    });
  }

  function luminancia(p) {
    const f = (c) => { const s = c / 255; return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4); };
    return 0.2126 * f(p[0]) + 0.7152 * f(p[1]) + 0.0722 * f(p[2]);
  }

  // Uma coluna inteira, linha a linha: «sem bandas nem cortes» mede-se por três grandezas — o maior salto
  // entre linhas vizinhas (um corte aparece como salto grande), a maior corrida de pixels idênticos (uma
  // banda aparece como patamar longo) e o número de vezes que um canal desce (a rampa da marca só sobe).
  // A mesma função corre na coluna do cartão, onde há cortes de propósito: é o controlo que prova que a
  // régua dispara quando a banda existe.
  function varreColuna(d, W, H, xMm) {
    const s = escala(H);
    const x = Math.round(xMm * s);
    let anterior = null;
    let salto = 0, saltoY = null, corrida = 0, corridaMax = 0, corridaMaxY = null;
    const reversoes = [0, 0, 0];
    const reversoes_ge2 = [0, 0, 0];
    let maior_amplitude_de_reversao = 0;
    const cores = new Set();
    const ini = [0, 0, 0], fim = [0, 0, 0];
    for (let y = 0; y < H; y++) {
      const p = amostra(d, W, x, y);
      if (y === 0) ini.splice(0, 3, p[0], p[1], p[2]);
      if (y === H - 1) fim.splice(0, 3, p[0], p[1], p[2]);
      cores.add((p[0] << 16) | (p[1] << 8) | p[2]);
      if (anterior) {
        let maior = 0;
        for (let c = 0; c < 3; c++) {
          const delta = p[c] - anterior[c];
          if (Math.abs(delta) > maior) maior = Math.abs(delta);
          if (delta < 0) { reversoes[c] += 1; const amp = -delta; if (amp > maior_amplitude_de_reversao) maior_amplitude_de_reversao = amp; if (amp >= 2) reversoes_ge2[c] += 1; }
        }
        if (maior > salto) { salto = maior; saltoY = +(y / s).toFixed(2); }
        if (p[0] === anterior[0] && p[1] === anterior[1] && p[2] === anterior[2]) { corrida += 1; if (corrida > corridaMax) { corridaMax = corrida; corridaMaxY = +((y - corrida + 1) / s).toFixed(2); } }
        else corrida = 1;
      } else corrida = 1;
      anterior = p;
    }
    return {
      x_mm: +(x / s).toFixed(2), linhas_varridas: H, cores_distintas: cores.size,
      maior_salto_por_linha: salto, y_do_maior_salto_mm: saltoY,
      maior_corrida_identica_px: corridaMax, y_da_maior_corrida_mm: corridaMaxY,
      reversoes: { r: reversoes[0], g: reversoes[1], b: reversoes[2], total: reversoes[0] + reversoes[1] + reversoes[2] },
      reversoes_ge2: { r: reversoes_ge2[0], g: reversoes_ge2[1], b: reversoes_ge2[2], total: reversoes_ge2[0] + reversoes_ge2[1] + reversoes_ge2[2] },
      maior_amplitude_de_reversao: maior_amplitude_de_reversao,
      cor_ini: '#' + ini.map((c) => c.toString(16).padStart(2, '0')).join(''),
      cor_fim: '#' + fim.map((c) => c.toString(16).padStart(2, '0')).join(''),
    };
  }

  // Linhas de TINTA dentro do cartão: qualquer pixel que não seja o branco puro da ficha. Serve para medir
  // do nome à turma e do aviso ao QR as folgas reais em pixéis, sem depender da cor declarada no fonte.
  function linhasDeTinta(d, W, H, deMm, ateMm, xDeMm, xAteMm) {
    const s = escala(H);
    const de = Math.round(deMm * s), ate = Math.round(ateMm * s);
    const xa = Math.round(xDeMm * s), xb = Math.round(xAteMm * s);
    const linhas = [];
    for (let y = de; y < ate; y++) {
      let x0 = -1, x1 = -1;
      for (let x = xa; x < xb; x++) { if (foraDoBranco(amostra(d, W, x, y))) { if (x0 < 0) x0 = x; x1 = x; } }
      if (x0 < 0) continue;
      const u = linhas[linhas.length - 1];
      if (u && y - u.yFim <= 1) { u.yFim = y; u.x0 = Math.min(u.x0, x0); u.x1 = Math.max(u.x1, x1); }
      else linhas.push({ yIni: y, yFim: y, x0: x0, x1: x1 });
    }
    return linhas.map((l, i) => ({
      ordem: i + 1, y_ini_mm: +(l.yIni / s).toFixed(2), y_fim_mm: +((l.yFim + 1) / s).toFixed(2),
      altura_px: l.yFim - l.yIni + 1, largura_mm: +((l.x1 - l.x0 + 1) / s).toFixed(2),
      centro_x_mm: +((l.x0 + (l.x1 - l.x0 + 1) / 2) / s).toFixed(2),
      folga_para_a_seguinte_mm: i < linhas.length - 1 ? +((linhas[i + 1].yIni - (l.yFim + 1)) / s).toFixed(2) : null,
    }));
  }

  function paraB64(buffer) {
    const u = new Uint8Array(buffer); let s = '';
    for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
    return btoa(s);
  }
  const leB64 = (r) => r.arrayBuffer().then(paraB64);
  // sha-256 do TEXTO do no, calculado pelo browser: o node calcula o mesmo hash dos bytes em disco e a
  // igualdade prova que foi aquele ficheiro que desenhou, nao uma copia lembrada.
  async function sha256DoTexto(texto) {
    if (!window.crypto || !window.crypto.subtle) return null;
    const buf = await window.crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto));
    return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
  }

  // ---- um caso -----------------------------------------------------------------------
  async function desenha(no, caso) {
    window.getStudentPhotoUrl = async (path) => (path ? no + '/fixtures/' + encodeURIComponent(path) : null);
    const card = await window.prepareBadgeExportCard(caso.student, caso.badge);
    const canvas = await window.badgeExportCanvas(card);
    const ctx = canvas.getContext('2d');
    const W = canvas.width, H = canvas.height;
    const d = ctx.getImageData(0, 0, W, H).data;
    const mm = 300 / 25.4;
    // S2: o cartao vem position:fixed;left:-10000px;visibility:hidden (lido do fonte do produto). Sem tirar
    // as tres, innerText nao devolve texto nenhum — o elemento nao e renderizado. Nenhum estilo de desenho e tocado.
    const s2_antes = card.style.cssText;
    ['position', 'left', 'visibility'].forEach((p) => card.style.removeProperty(p));
    const folha = (card.innerText || '').replace(/\s+/g, ' ').trim();
    const ocorrencias = (texto, agulha) => { let k = 0, i = texto.indexOf(agulha); while (i >= 0) { k++; i = texto.indexOf(agulha, i + agulha.length); } return k; };
    const fx = caixaDaFoto(d, W, H);
    const nx = caixaDoNome(d, W, H);
    const saida = {
      nome: caso.nome, ficheiro: caso.ficheiro, origem: caso.origem, espera_foto: caso.espera_foto === true,
      token_esperado: caso.badge.badge_token, token_no_cartao: card.dataset.badgeToken,
      nome_no_cartao: card.dataset.badgeName, turma_no_cartao: card.dataset.badgeClass,
      caminho_da_foto_no_cartao: card.dataset.badgePhotoPath || null,
      s2_antes, s2_depois: card.style.cssText,
      nome_lido_no_ecra: folha,
      ocorrencias_da_marca_na_folha: ocorrencias(folha, MARCA),
      ocorrencias_da_marca_velha_na_folha: ocorrencias(folha.toUpperCase(), VELHA.toUpperCase()),
      canvas: { largura_px: W, altura_px: H, largura_mm: +(W / mm).toFixed(2), altura_mm: +(H / mm).toFixed(2) },
      fundo_medido: fundoMedido(d, W, H),
      fundo_colunas: { fora_esquerda: varreColuna(d, W, H, 3.24), fora_direita: varreColuna(d, W, H, 50.76), dentro_do_cartao: varreColuna(d, W, H, 27) },
      linhas_do_cabecalho: linhasDeTextoClaro(d, W, H, 2.0, 10.6),
      linhas_de_tinta_miolo: linhasDeTinta(d, W, H, 45.4, 60.8, 5, 49),
      linhas_do_rodao: linhasDeTextoClaro(d, W, H, 80.2, 85.9),
      caixa_da_foto: fx,
      caixa_do_nome: nx,
      celulas_da_foto: celulasDaFoto(d, W, H, fx && fx.px),
      ramificacao_da_qr: (window.QRCode && typeof window.QRCode.toDataURL === 'function') ? 'toDataURL' : 'dom-qrcodejs',
    };
    {
      saida.folga_foto_nome_px = (fx && nx) ? nx.px.y - (fx.px.y + fx.px.h) : null;
      saida.folga_foto_nome_mm = (fx && nx) ? +((nx.px.y - (fx.px.y + fx.px.h)) / (H / 86)).toFixed(2) : null;
      saida.sobrepoem_se = (fx && nx) ? nx.px.y < fx.px.y + fx.px.h : null;
      saida.nome_altura_mm = nx ? nx.altura_mm : null;
      saida.nome_largura_mm = nx ? nx.largura_mm : null;
      saida.nome_centro_x_mm = nx ? nx.centro_x_mm : null;
    }
    const caixa = caixaDoQr(d, W, H);
    saida.caixa_do_qr = caixa ? { x_mm: +(caixa.x / mm).toFixed(2), y_mm: +(caixa.y / mm).toFixed(2), lado_mm: +(caixa.w / mm).toFixed(2), px: caixa.w } : null;
    if (caixa) {
      const pad = Math.max(3, Math.round(caixa.w * 0.06));
      const x0 = Math.max(0, caixa.x - pad), y0 = Math.max(0, caixa.y - pad);
      const w = Math.min(W - x0, caixa.w + pad * 2), h = Math.min(H - y0, caixa.h + pad * 2);
      const rec = recorte(d, W, x0, y0, w, h);
      const vivo = window.jsQR(rec.data, rec.width, rec.height);
      let mn = 255, mx = 0;
      for (let y = 0; y < rec.height; y += 2) for (let x = 0; x < rec.width; x += 2) { const L = Math.round(luminancia(amostra(rec.data, rec.width, x, y)) * 255); if (L < mn) mn = L; if (L > mx) mx = L; }
      saida.qr_no_canvas = Object.assign({ descodificado: vivo && vivo.data ? vivo.data : null, peso_px: rec.width, luminancia_min: mn, luminancia_max: mx }, faixaMedia(d, W, caixa));
    } else saida.qr_no_canvas = { descodificado: null, erro: 'nenhuma caixa escura na faixa do QR' };
    const b64png = canvas.toDataURL('image/png').split(',')[1];
    saida.png = await envia(no + '/guardar/png/' + caso.ficheiro, b64png);
    saida.png.bytes_no_browser = Math.round(b64png.length * 3 / 4);
    const blob = await window.badgePdfBlob(card);
    saida.pdf = await envia(no + '/guardar/pdf/' + caso.ficheiro.replace(/\.png$/, '.pdf'), await paraB64(await blob.arrayBuffer()));
    saida.pdf.bytes_no_blob = blob.size;
    return { saida, card };
  }

  async function releDoFicheiro(no, caso) {
    const url = no + '/renders/' + encodeURIComponent(caso.ficheiro);
    const img = await new Promise((resolve, reject) => { const im = new Image(); im.onload = () => resolve(im); im.onerror = () => reject(new Error('o PNG gravado nao re-carregou')); im.src = url; });
    const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
    const ctx = c.getContext('2d'); ctx.drawImage(img, 0, 0);
    const d = ctx.getImageData(0, 0, c.width, c.height).data;
    const caixa = caixaDoQr(d, c.width, c.height);
    if (!caixa) return { descodificado: null, erro: 'nenhuma caixa escura no ficheiro' };
    const pad = Math.max(3, Math.round(caixa.w * 0.06));
    const x0 = Math.max(0, caixa.x - pad), y0 = Math.max(0, caixa.y - pad);
    const w = Math.min(c.width - x0, caixa.w + pad * 2), h = Math.min(c.height - y0, caixa.h + pad * 2);
    const rec = recorte(d, c.width, x0, y0, w, h);
    const r = window.jsQR(rec.data, rec.width, rec.height);
    const tmp = document.createElement('canvas'); tmp.width = rec.width; tmp.height = rec.height;
    tmp.getContext('2d').putImageData(new ImageData(rec.data, rec.width, rec.height), 0, 0);
    const pequena = document.createElement('canvas'); pequena.width = Math.round(rec.width * 0.45); pequena.height = Math.round(rec.height * 0.45);
    const pc = pequena.getContext('2d'); pc.imageSmoothingEnabled = true; pc.drawImage(tmp, 0, 0, pequena.width, pequena.height);
    const pd = pc.getImageData(0, 0, pequena.width, pequena.height);
    const redu = window.jsQR(pd.data, pequena.width, pequena.height);
    const png = await (await fetch(url)).arrayBuffer();
    return { bytes_do_ficheiro: png.byteLength, descodificado: r && r.data ? r.data : null, reduzido_a_45: redu && redu.data ? redu.data : null, peso_px: rec.width };
  }

  api.pronto = async () => {
    await carrega('/instrumento/jsqr.js');
    if (typeof window.jsQR !== 'function') throw new Error('ABORTA: jsQR nao e uma funcao — o descodificador real nao carregou');
    const inject = injetaNucleo();
    const t = tipos();
    // A fonte do nome e 'Playfair Display' 600, trazida do CSS do produto. Se ela nao assentar, o canvas
    // desenha em Georgia/serif e a medicao de largura e de quebra de linha nao e a da producao.
    const face = '600 ' + Math.round(3.7 * (300 / 25.4)) + 'px "Playfair Display"';
    const antes = document.fonts.check(face);
    let pedido = 'n/a';
    try { const r = await document.fonts.load(face); pedido = r.length; } catch (e) { pedido = 'erro: ' + String(e && e.message || e).slice(0, 60); }
    const depois = document.fonts.check(face);
    const nodos = document.getElementById('bfr-core-runtime');
    const texto = (nodos && nodos.textContent) || '';
    return Object.assign({ tipos: t, faltam: Object.keys(t).filter((k) => t[k] !== 'function'), inject }, {
      core_bytes: texto.length,
      core_sha256: await sha256DoTexto(texto),
      duplicado_no_texto_do_core: texto.indexOf(DUP) >= 0,
      marcas_no_texto_do_core: (texto.match(new RegExp(MARCA, 'g')) || []).length,
      velhas_no_texto_do_core: (texto.toUpperCase().split(VELHA.toUpperCase()).length - 1),
      fontes: { face, antes, depois, faces_pedidas: pedido, prontos: document.fonts.status },
      moldura_fixture: fixtureDaMoldura(),
    });
  };

  api.corre = async (casos) => {
    // A base é o pacote que o plano declara, não o pathname em que a SPA ficou: lida do location ela
    // descia para '/r/desconhecido' e o servidor respondia fora do plano a cada foto e a cada upload.
    const declaradas = [...new Set(casos.map((c) => c && c.origem).filter(Boolean))];
    if (declaradas.length > 1) throw new Error('ABORTA: o lote tem origens divergentes: ' + declaradas.join(','));
    const no = declaradas.length === 1 ? '/r/' + String(declaradas[0]).replace(/[^a-z0-9_-]/gi, '') : base();
    document.documentElement.classList.remove('bfr-paint-hold');
    if (!document.getElementById('p219-palco')) { const p = document.createElement('div'); p.id = 'p219-palco'; document.body.appendChild(p); }
    const fora = [];
    api._cards = [];
    for (const caso of casos) {
      try {
        const o = await desenha(no, caso);
        o.saida.rele_do_ficheiro = await releDoFicheiro(no, caso);
        document.getElementById('p219-palco').appendChild(o.card);
        api._cards.push(o.card);
        fora.push(o.saida);
      } catch (e) { fora.push({ nome: caso.nome, ficheiro: caso.ficheiro, erro: String((e && e.message) || e).slice(0, 200) }); }
    }
    return fora;
  };

  api.mostraCartao = (indice) => {
    document.documentElement.classList.remove('bfr-paint-hold');
    const card = document.querySelectorAll('#p219-palco .student-badge')[indice];
    if (!card) throw new Error('ABORTA: nenhum cartao no indice ' + indice + ' — a corrida ainda nao os criou');
    card.style.position = 'static';
    card.style.left = 'auto';
    card.style.visibility = 'visible';
    card.style.margin = '6px auto';
    const palco = document.getElementById('p219-palco');
    const mede = () => {
      const r = card.getBoundingClientRect();
      const texto = card.innerText || '';
      return {
        x: +(r.x + window.scrollX).toFixed(2), y: +(r.y + window.scrollY).toFixed(2), width: r.width, height: r.height,
        texto: texto.replace(/\s+/g, ' ').trim(),
        linhas_com_a_marca: texto.split('\n').filter((l) => l.toUpperCase().indexOf(MARCA) >= 0).length,
        transborda: card.scrollWidth > Math.ceil(r.width) + 1, scroll_width_px: card.scrollWidth,
      };
    };
    // O clone de impressao traz uma largura inline em milimetros: esse e o contrato da chapa, nao o cartao
    // que se ve no ecra. Mede-se o clone primeiro; depois tira-se so a largura e mede-se de novo, e a
    // propriedade removida fica no registo para a regua poder nomear o que mudou de quadro.
    const imprensa = mede();
    const larguraInline = card.style.width;
    const alturaInline = card.style.height;
    card.style.width = '';
    card.style.height = '';
    const ecra = mede();
    if (larguraInline) card.style.width = larguraInline;
    if (alturaInline) card.style.height = alturaInline;
    return {
      indice, largura_janela: window.innerWidth, altura_janela: window.innerHeight,
      palco_largura_px: palco ? palco.clientWidth : null,
      largura_inline_removida: larguraInline || null, altura_inline_removida: alturaInline || null,
      cartao_imprensa: imprensa, cartao_ecra: ecra,
    };
  };

  window.__P219 = api;
})();
