// p239 - o alvo que cada instrumento pina e o reparo mecanico dos seletores que a renomeacao deixou para tras.
// Porque esta peca existe: o censo do SM.106 mediu os nomes de gancho de pagina que os instrumentos ainda
// procuram e que nao tem porta na publicacao mais nova. Uma parte desses nomes nao morreu: a marca mudou de
// grafia, o app foi publicado com a marca nova e o instrumento ficou com a antiga. O reparo e a MESMA
// transformacao que o produtor da publicacao aplica, lida das constantes dele, aplicada so nas coordenadas que
// o registro nomeia. Nenhum vocabulario lembrado por mim: os estados, as portas, a pasta varrida e o caminho do
// produtor leem-se do ficheiro do produtor e da sua saida; se nao se lerem, a corrida aborta.
// As duas réguas, cada uma com o seu eixo e o seu controlo negativo:
//   1 diagnostico, por ficheiro: qual o alvo que o instrumento pina (ar atual, pin velho, alvo local, diario,
//      sem browser, nao lido) - lido dos bytes do fonte; o controlo e o ficheiro que tem a URL do ar escrita e
//      NAO navega, que tem de cair em `sem_alvo_de_browser` e nao em `ar_atual`;
//   2 reparo, por coordenada: so os nomes cujo gemeo tem porta de SELETOR no feixe, substituidos na posicao que
//      o registro declara, com o token conferido antes de tocar; os controlos sao a coordenada desviada (tem de
//      recusar), o nome a que nenhuma regra chega (tem de dar reparo nulo), o token que carrega um nome de
//      catalogo (tem de ser detetado pela contagem) e o ficheiro que o reparo partia (tem de reverter).
// Porque por coordenada e nao por linha nem por agulha solta: os mesmos carateres vivem em prosa, em caminho e
// em nome de catalogo, e so a folha do produtor diz qual deles era uma porta de pagina.
// Porque o alvo governa a escrita: o gemeo foi medido no feixe PUBLICADO, pelo que so o ficheiro que pinam esse
// feixe tem o direito de ser reescrito por essa medicao. Medido na corrida sm107n3: dos 86 ficheiros do censo,
// 47 pinam o ar atual, 27 nao abrem browser nenhum e 12 pinam alvo local ou pin velho -- escrever neles seria
// transferir uma prova dum alvo para outro. As coordenadas recusadas saem no registo por nome, nunca em silencia.
// Interfaces: --registro <registo-do-p236> (obrigatorio nos dois modos) [--aplica] [--selfteste]; P239_SUF
//   obrigatorio; o registo sai em evidence/ e aborta se o nome ja existe, porque re-correr por cima apagaria a
//   corrida que a prosa cita. Sem --aplica nada e escrito nos instrumentos: o campo `modo` di-lo.
// Toda esta peca e ASCII: a familia de corruptela letra-para-glifo ja me partiu dois ficheiros longos.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import vm from 'node:vm';

const md5 = (t) => createHash('md5').update(t, 'utf8').digest('hex');
const bytes = (t) => Buffer.byteLength(t, 'utf8');
const conta = (s, sub) => (sub.length ? s.split(sub).length - 1 : 0);

const SUF = process.env.P239_SUF;
if (!SUF) throw new Error('ABORTA: P239_SUF e obrigatorio -- cada corrida precisa de nome proprio');
const EU = 'scripts/p239-alvo-dos-instrumentos-que-rebentam.mjs';
const CAMINHO_DESTE = new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const RAIZ = execFileSync('git', ['rev-parse', '--show-toplevel'], { cwd: dirname(CAMINHO_DESTE), encoding: 'utf8' }).trim().replace(/\\/g, '/');
const argv = process.argv.slice(2);
const SELFTESTE = argv.includes('--selfteste');
const APLICA = argv.includes('--aplica');
const iReg = argv.indexOf('--registro');
const REGISTRO = iReg >= 0 && iReg + 1 < argv.length ? resolve(argv[iReg + 1]) : null;
if (!REGISTRO || !existsSync(REGISTRO)) throw new Error('ABORTA: uso: p239 --registro <registo-do-p236> [--aplica] [--selfteste] -- e o caminho tem de existir');
const OUT = join(RAIZ, 'evidence', 'p239-alvo-dos-instrumentos-que-rebentam-' + SUF + '.json');
if (existsSync(OUT)) throw new Error('ABORTA: ' + OUT + ' ja existe -- corre com P239_SUF=novo, nao por cima de uma prova');

const CLASSES_DE_ALVO = ['ar_atual', 'pin_antigo', 'alvo_local', 'pin_de_diario', 'sem_alvo_de_browser', 'pin_nao_lido'];
// A unica classe que autoriza escrita: o gemeo foi medido neste feixe, e so o ficheiro que pinam este feixe
// tem o direito de ser reescrito por essa medicao. Se o alvo da publicacao mudar, muda esta constante -- e o
// portao que confronta a ficha com ela rebenta, pelo que a constante nao pode envelhecer em silencio.
const ALVO_DE_REPARO = 'ar_atual';
const CLASSES_DE_SAIDA = ['reparo', 'gemeo_sem_porta_de_seletor', 'so_mencionado', 'ausente', 'alcancavel_no_ar', 'estado_fora_do_vocabulario', 'gemeo_fora_do_vocabulario'];
const SAIDAS_LEGITIMAS = ['reparo', 'gemeo_sem_porta_de_seletor', 'so_mencionado', 'ausente'];

// ---- ler uma declaracao `const NOME = ...;` de um fonte, avaliada no sandbox (mesma via do produtor)
function decl(texto, nome, onde) {
  const m = new RegExp('const\\s+' + nome + '\\b\\s*=\\s*([^;\\n]+);').exec(texto);
  if (!m) throw new Error('ABORTA: ' + onde + ' nao declara a constante ' + nome + ' -- o vocabulario nao pode ser lembrado por mim');
  return vm.runInNewContext(m[1], { join });
}
function divisoes_no_topo(corpo) {
  const saida = [];
  let nivel = 0, inicio = 0, delimitador = null;
  for (let i = 0; i < corpo.length; i++) {
    const c = corpo[i];
    if (delimitador) { if (c === '\\') { i++; continue; } if (c === delimitador) delimitador = null; continue; }
    if (c === '"' || c === "'" || c === '`') { delimitador = c; continue; }
    if (c === '(' || c === '[' || c === '{') { nivel++; continue; }
    if (c === ')' || c === ']' || c === '}') { nivel--; continue; }
    if (c === ',' && nivel === 0) { saida.push(corpo.slice(inicio, i).trim()); inicio = i + 1; }
  }
  saida.push(corpo.slice(inicio).trim());
  return saida;
}
function regras_de_renome(fonte, onde) {
  const ctx = { CH: (...c) => String.fromCharCode(...c) };
  for (const nome of ['RE', 'RE_UP', 'NOVA', 'NOVA_UP', 'DOM']) {
    const m = new RegExp('const\\s+' + nome + '\\b\\s*=\\s*([^;\\n]+);').exec(fonte);
    if (!m) throw new Error('ABORTA: o produtor ' + onde + ' nao declara a constante ' + nome);
    ctx[nome] = vm.runInNewContext(m[1], ctx);
  }
  const regras = [];
  const aberto = 'aplica(';
  for (let i = fonte.indexOf(aberto); i !== -1; i = fonte.indexOf(aberto, i + 1)) {
    let nivel = 1, fim = -1, delimitador = null;
    for (let j = i + aberto.length; j < fonte.length; j++) {
      const c = fonte[j];
      if (delimitador) { if (c === '\\') { j++; continue; } if (c === delimitador) delimitador = null; continue; }
      if (c === '"' || c === "'" || c === '`') { delimitador = c; continue; }
      if (c === '(') nivel++;
      else if (c === ')') { nivel--; if (nivel === 0) { fim = j; break; } }
    }
    if (fim < 0) throw new Error('ABORTA: ' + onde + ' tem um aplica( sem parentesis fechado');
    const arg = divisoes_no_topo(fonte.slice(i + aberto.length, fim));
    if (arg.length < 3) throw new Error('ABORTA: ' + onde + ' chama aplica( com ' + arg.length + ' argumentos, esperava tres');
    const re = vm.runInNewContext(arg[1], ctx);
    const subst = vm.runInNewContext(arg[2], ctx);
    if (typeof re.source !== 'string' || typeof subst !== 'function') throw new Error('ABORTA: um aplica( em ' + onde + ' nao devolve regex e funcao');
    regras.push({ fase: vm.runInNewContext(arg[0], ctx), padrao: re, subst });
  }
  if (!regras.length) throw new Error('ABORTA: nenhuma regra de renome lida em ' + onde);
  if (typeof ctx.NOVA !== 'string' || !ctx.NOVA) throw new Error('ABORTA: a marca atual de ' + onde + ' nao e legivel -- a segunda agulha nao pode ser inventada por mim');
  const gemeo = (nome) => { let s = nome; for (const r of regras) s = s.replace(r.padrao, r.subst); return s; };
  return { c: { RE: ctx.RE, RE_UP: ctx.RE_UP, NOVA: ctx.NOVA, NOVA_UP: ctx.NOVA_UP, DOM: ctx.DOM }, regras, gemeo };
}

// ---- regua 1: o alvo que um instrumento pina, lido dos bytes do fonte
const RE_URL = /https?:\/\/[^'"`\s\\)]+/g;
const RE_LOCAL = /^https?:\/\/(?:127\.0\.0\.1|localhost|0\.0\.0\.0)(?::|\/|$)/;
const RE_NAVEGA = /Page\.navigate|\.goto\s*\(|newPage\s*\(/;
const RE_DIARIO = /\bdiario\b|deploy\.url|\.url\b/i;
function alvo_do_ficheiro(txt, url_ar) {
  const navega = RE_NAVEGA.test(txt);
  const literais = txt.match(RE_URL) || [];
  const normal = (u) => u.replace(/\/+$/, '');
  const ar = normal(url_ar);
  const remotos = literais.filter((u) => !RE_LOCAL.test(u));
  const iguais = remotos.filter((u) => normal(u) === ar).length;
  const classe = !navega ? 'sem_alvo_de_browser'
    : literais.length === 0 ? (RE_DIARIO.test(txt) ? 'pin_de_diario' : 'pin_nao_lido')
      : iguais > 0 ? 'ar_atual'
        : remotos.length > 0 ? 'pin_antigo'
          : 'alvo_local';
  return { classe, navega, literais: literais.length, remotos: remotos.length, iguais_ao_ar: iguais, locais: literais.length - remotos.length };
}

// ---- regua 2: a saida dos nomes, o plano de reescrita e a escrita com reversao
function classe_de_saida(e, EST) {
  if (!EST.includes(e.estado)) return 'estado_fora_do_vocabulario';
  if (!EST.includes(e.gemeo_estado)) return 'gemeo_fora_do_vocabulario';
  if (e.estado === EST[0]) return 'alcancavel_no_ar';
  if (e.gemeo_estado === EST[0]) return e.gemeo_no_ar && e.gemeo_no_ar.seletor === true ? 'reparo' : 'gemeo_sem_porta_de_seletor';
  if (e.gemeo_estado === EST[1]) return 'so_mencionado';
  return 'ausente';
}
function desmonta_coord(c) {
  const a = c.lastIndexOf(':');
  const b = c.lastIndexOf(':', a - 1);
  return { ficheiro: c.slice(0, b), linha: Number(c.slice(b + 1, a)), coluna: Number(c.slice(a + 1)) };
}
// A analise nao conhece o repo por si: recebe leitor, escritor e verificador, e e a mesma para o corpus e para
// os fixtures. So a escrita depende do modo.
function analisa(reg, { le, escreve, verifica, EST, gemeo, marcos, host, catalogos, aplica }) {
  const saida = {};
  for (const c of CLASSES_DE_SAIDA) saida[c] = { nomes: 0, coordenadas: 0 };
  // O alvo e medido ANTES do plano: uma coordenada so e reescrita no ficheiro cujo alvo o instrumento prova
  // ser o feixe atual. Num ficheiro que pinam outro host, ou que nunca abre browser, o gemeo alcancavel no ar
  // publicado nao diz nada do alvo dele -- escrever la seria afirmar um alvo medido em outro lado.
  const todos = Array.from(new Set(reg.classe_que_rebenta.flatMap((e) => e.coordenadas.map((c) => desmonta_coord(c).ficheiro)))).sort();
  const alvo_de = {};
  const por_alvo = {};
  for (const c of CLASSES_DE_ALVO) por_alvo[c] = [];
  for (const f of todos) { alvo_de[f] = alvo_do_ficheiro(le(f), reg.ar.url).classe; por_alvo[alvo_de[f]].push(f); }
  const por_ficheiro = {};
  const nulos = [];
  const fora_do_alvo = [];
  let coords_reparo_brutas = 0;
  let coords_nulos = 0;
  for (const e of reg.classe_que_rebenta) {
    const c = classe_de_saida(e, EST);
    saida[c].nomes += 1;
    saida[c].coordenadas += e.coordenadas.length;
    if (c !== 'reparo') continue;
    coords_reparo_brutas += e.coordenadas.length;
    const gm = gemeo(e.nome);
    if (gm === e.nome) { nulos.push(e.nome); coords_nulos += e.coordenadas.length; continue; }
    for (const coord of e.coordenadas) {
      const d = desmonta_coord(coord);
      if (alvo_de[d.ficheiro] !== ALVO_DE_REPARO) { fora_do_alvo.push({ nome: e.nome, coord, ficheiro: d.ficheiro, alvo: alvo_de[d.ficheiro] }); continue; }
      (por_ficheiro[d.ficheiro] = por_ficheiro[d.ficheiro] || []).push({ coord, nome: e.nome, gemeo: gm, ...d });
    }
  }
  const divergentes = [];
  const sobrepostos = [];
  const fichas = [];
  for (const [f, lista] of Object.entries(por_ficheiro).sort()) {
    const original = le(f);
    const L = original.split('\n');
    const usadas = {};
    for (const r of lista.slice().sort((x, y) => x.linha - y.linha || x.coluna - y.coluna)) {
      const l = L[r.linha - 1];
      const lido = typeof l === 'string' ? l.slice(r.coluna - 1, r.coluna - 1 + r.nome.length) : '<sem linha>';
      r.confere = lido === r.nome;
      if (!r.confere) { divergentes.push({ coord: f + ':' + r.linha + ':' + r.coluna, esperado: r.nome, lido }); continue; }
      const livre = (usadas[r.linha] || []).every((u) => r.coluna - 1 >= u.fim || r.coluna - 1 + r.nome.length <= u.ini);
      if (!livre) { r.confere = false; sobrepostos.push({ coord: f + ':' + r.linha + ':' + r.coluna, nome: r.nome }); continue; }
      (usadas[r.linha] = usadas[r.linha] || []).push({ ini: r.coluna - 1, fim: r.coluna - 1 + r.nome.length });
    }
    const linhas = L.slice();
    for (const r of lista.slice().sort((x, y) => y.linha - x.linha || y.coluna - x.coluna)) {
      if (!r.confere) continue;
      linhas[r.linha - 1] = linhas[r.linha - 1].slice(0, r.coluna - 1) + r.gemeo + linhas[r.linha - 1].slice(r.coluna - 1 + r.nome.length);
    }
    const novo = linhas.join('\n');
    const feitas = lista.filter((r) => r.confere);
    const ficha = {
      ficheiro: f,
      alvo: alvo_de[f],
      coordenadas: lista.length,
      reescritas: feitas.length,
      nao_confere: lista.length - feitas.length,
      bytes_antes: bytes(original),
      bytes_depois: bytes(novo),
      bytes_esperados: bytes(original) + feitas.reduce((a, r) => a + Buffer.byteLength(r.gemeo, 'utf8') - Buffer.byteLength(r.nome, 'utf8'), 0),
      md5_antes: md5(original),
      host_antes: conta(original, host),
      host_depois: conta(novo, host),
      catalogo_antes: catalogos.reduce((a, n) => a + conta(original, n), 0),
      catalogo_depois: catalogos.reduce((a, n) => a + conta(novo, n), 0),
      delta_esperado: feitas.reduce((a, r) => a + (conta(r.nome, marcos.baixa) + conta(r.nome, marcos.alta)) - (conta(r.gemeo, marcos.baixa) + conta(r.gemeo, marcos.alta)), 0),
      delta_medido: (conta(original, marcos.baixa) - conta(novo, marcos.baixa)) + (conta(original, marcos.alta) - conta(novo, marcos.alta)),
      _novo: novo,
    };
    if (aplica && feitas.length) {
      escreve(f, novo);
      const erro = verifica(f);
      if (erro === null) {
        ficha.node_check_ok = true;
        ficha.revertido = false;
      } else {
        escreve(f, original);
        ficha.node_check_ok = false;
        ficha.node_check_erro = erro;
        ficha.revertido = true;
      }
      ficha.md5_depois = md5(le(f));
    }
    fichas.push(ficha);
  }
  const soma = (campo) => fichas.reduce((a, x) => a + (x[campo] || 0), 0);
  return {
    saida, por_alvo, todos, fichas, divergentes, sobrepostos, nulos, fora_do_alvo,
    agregado: {
      nomes: reg.classe_que_rebenta.length,
      coordenadas: reg.classe_que_rebenta.reduce((a, e) => a + e.coordenadas.length, 0),
      coordenadas_de_reparo: soma('coordenadas'),
      coordenadas_de_reparo_brutas: coords_reparo_brutas,
      coordenadas_dos_nulos: coords_nulos,
      coordenadas_fora_do_alvo: fora_do_alvo.length,
      nomes_fora_do_alvo: new Set(fora_do_alvo.map((x) => x.nome)).size,
      ficheiros_fora_do_alvo: new Set(fora_do_alvo.map((x) => x.ficheiro)).size,
      reescritas: soma('reescritas'),
      nao_confere: soma('nao_confere'),
      ficheiros_de_reparo: fichas.length,
      ficheiros_de_diagnostico: todos.length,
      host_antes: soma('host_antes'),
      host_depois: soma('host_depois'),
      catalogo_antes: soma('catalogo_antes'),
      catalogo_depois: soma('catalogo_depois'),
      delta_esperado: soma('delta_esperado'),
      delta_medido: soma('delta_medido'),
      nomes_de_catalogo: catalogos.length,
    },
  };
}

// ---- fixtures: as duas réguas com os dois sentidos exercidos, num diretorio temporario fora do repo
function fixtures(ren, EST) {
  const dir = mkdtempSync(join(tmpdir(), 'p239fx-'));
  const pasta = join(dir, 'scripts');
  mkdirSync(pasta, { recursive: true });
  const b = ren.c.RE, B = ren.c.RE_UP, n = ren.c.NOVA;
  const AIR = 'https://ar.test/index.html';
  const nome_ok = '#' + b + '-fx-gaveta';
  const nome_sem_porta = '#' + b + '-fx-atributo';
  const nome_so = '#' + b + '-fx-nome';
  const nome_ausente = '#' + b + '-fx-morto';
  const nome_desviado = '#' + b + '-fx-desviado';
  const nome_nulo = b + 'xq-fx';
  const nome_duplo = b + 'FxUm';
  const nome_duplo_gemeo = n + 'FxUm';
  const catalogo = b + '-fx-catalogo';
  const nome_compuesto = '#' + b + '-fx-catalogo-longo';
  const nome_local = '#' + b + '-fx-local';
  const nome_diario = '#' + b + '-fx-diario';
  const nome_sem_browser = '#' + b + '-fx-sem-browser';
  const nome_nao_lido = '#' + b + '-fx-nao-lido';
  const nome_antigo = '#' + b + '-fx-antigo';
  // gemeo alcancavel no ar publicado, mas o ficheiro pinam um host local: a medicao do alvo nega aqui o direito
  // de escrever, e e este o caso positivo da recusa por alvo (sem ele, a classe nao teria exercicio nenhum).
  const nome_fora = '#' + b + '-fx-fora-do-alvo';
  const linha = (s) => s.join('\n') + '\n';
  const fich = {
    'fx-ok.mjs': linha(["const U = '" + AIR + "';", "const s = document.querySelector('" + nome_ok + "');", "await send('Page.navigate', { url: U });"]),
    'fx-sem-porta.mjs': linha(["const U = '" + AIR + "';", "const s = '" + nome_sem_porta + "';", "await send('Page.navigate', { url: U });"]),
    'fx-so-mencionado.mjs': linha(["const U = '" + AIR + "';", "const s = '" + nome_so + "';", "await send('Page.navigate', { url: U });"]),
    'fx-ausente.mjs': linha(["const U = '" + AIR + "';", "const s = '" + nome_ausente + "';", "await send('Page.navigate', { url: U });"]),
    'fx-desviado.mjs': linha(["const U = '" + AIR + "';", "const s = '" + nome_desviado + "';", "await send('Page.navigate', { url: U });"]),
    'fx-nulo.mjs': linha(["const U = '" + AIR + "';", "const s = '" + nome_nulo + "';", "await send('Page.navigate', { url: U });"]),
    'fx-quebra.mjs': linha(["const U = '" + AIR + "';", "const " + nome_duplo_gemeo + " = 1;", "const " + nome_duplo + " = 2;", "await send('Page.navigate', { url: U });"]),
    'fx-catalogo.mjs': linha(["const U = '" + AIR + "';", "const a = from('" + catalogo + "'); const b2 = from('" + catalogo + "');", "const s = '" + nome_compuesto + "';", "await send('Page.navigate', { url: U });"]),
    'fx-sobreposto.mjs': linha(["const U = '" + AIR + "';", "const s = '" + nome_ok + "';", "await send('Page.navigate', { url: U });"]),
    'fx-local.mjs': linha(["const U = 'http://127.0.0.1:8787/index.html';", "const s = document.querySelector('" + nome_local + "');", "const t = document.querySelector('" + nome_fora + "');", "await send('Page.navigate', { url: U });"]),
    'fx-diario.mjs': linha(["const diario = le('e.json');", "const s = document.querySelector('" + nome_diario + "');", "await page.goto(diario.url);"]),
    'fx-sem-browser.mjs': linha(["const U = '" + AIR + "';", "const s = document.querySelector('" + nome_sem_browser + "');", "const n = le('a.txt');"]),
    'fx-nao-lido.mjs': linha(["const alvo = escolhe();", "const s = document.querySelector('" + nome_nao_lido + "');", "await send('Page.navigate', { url: alvo });"]),
    'fx-pin-antigo.mjs': linha(["const U = 'https://velho.test/index.html';", "const s = document.querySelector('" + nome_antigo + "');", "await send('Page.navigate', { url: U });"]),
  };
  for (const [f, t] of Object.entries(fich)) writeFileSync(join(pasta, f), t, 'utf8');
  const coord = (f, nome) => {
    const L = fich[f].split('\n');
    const i = L.findIndex((l) => l.includes(nome));
    if (i < 0) throw new Error('ABORTA: fixture ' + f + ' nao contem a agulha');
    return f + ':' + (i + 1) + ':' + (L[i].indexOf(nome) + 1);
  };
  const folha = (nome, estado, gemeo_estado, seletor, coords) => ({
    nome, superficie: 'gancho_da_pagina', raiz: nome.replace(/^[#.]/, ''), estado,
    portas_no_ar: { global: false, atributo: false, seletor: false, aspas: false, caminho: false, raiz_solta: false },
    gemeo_no_ar: { global: false, atributo: gemeo_estado !== 'ausente' && !seletor, seletor, aspas: false, caminho: false, raiz_solta: false },
    gemeo_estado, posicoes: coords.length, coordenadas: coords,
  });
  const L2 = fich['fx-desviado.mjs'].split('\n');
  const desviada = 'fx-desviado.mjs:' + (L2.findIndex((l) => l.includes(nome_desviado)) + 1) + ':' + (L2[L2.findIndex((l) => l.includes(nome_desviado))].indexOf(nome_desviado) + 3);
  const reg = {
    ar: { url: AIR },
    instrumentos: { pasta: 'scripts', nomes_por_clase: { CATALOGO: { [catalogo]: 2 } } },
    classe_que_rebenta: [
      folha(nome_ok, 'ausente', 'alcancavel', true, [coord('fx-ok.mjs', nome_ok), coord('fx-sobreposto.mjs', nome_ok)]),
      folha(nome_ok.slice(1), 'ausente', 'alcancavel', true, [coord('fx-sobreposto.mjs', nome_ok.slice(1))]),
      folha(nome_sem_porta, 'ausente', 'alcancavel', false, [coord('fx-sem-porta.mjs', nome_sem_porta)]),
      folha(nome_so, 'so_mencionado', 'so_mencionado', true, [coord('fx-so-mencionado.mjs', nome_so)]),
      folha(nome_ausente, 'ausente', 'ausente', false, [coord('fx-ausente.mjs', nome_ausente)]),
      folha(nome_desviado, 'ausente', 'alcancavel', true, [desviada]),
      folha(nome_nulo, 'ausente', 'alcancavel', true, [coord('fx-nulo.mjs', nome_nulo)]),
      folha(nome_duplo, 'ausente', 'alcancavel', true, [coord('fx-quebra.mjs', nome_duplo)]),
      folha(nome_compuesto, 'ausente', 'alcancavel', true, [coord('fx-catalogo.mjs', nome_compuesto)]),
      folha(nome_fora, 'ausente', 'alcancavel', true, [coord('fx-local.mjs', nome_fora)]),
      folha(nome_local, 'ausente', 'ausente', true, [coord('fx-local.mjs', nome_local)]),
      folha(nome_diario, 'ausente', 'ausente', true, [coord('fx-diario.mjs', nome_diario)]),
      folha(nome_antigo, 'ausente', 'ausente', true, [coord('fx-pin-antigo.mjs', nome_antigo)]),
      folha(nome_sem_browser, 'ausente', 'ausente', true, [coord('fx-sem-browser.mjs', nome_sem_browser)]),
      folha(nome_nao_lido, 'ausente', 'ausente', true, [coord('fx-nao-lido.mjs', nome_nao_lido)]),
    ],
  };
  const le = (f) => readFileSync(join(pasta, f), 'utf8');
  const A = analisa(reg, {
    le,
    escreve: (f, t) => writeFileSync(join(pasta, f), t, 'utf8'),
    verifica: (f) => { try { execFileSync('node', ['--check', join(pasta, f)], { encoding: 'utf8' }); return null; } catch (e) { return String(e && e.message || e).split('\n').slice(0, 3).join(' | ').slice(0, 160); } },
    EST, gemeo: ren.gemeo, marcos: { baixa: b, alta: B }, host: 'ar.test', catalogos: [catalogo], aplica: true,
  });
  const F = Object.fromEntries(A.fichas.map((x) => [x.ficheiro, x]));
  const cs = Object.fromEntries(Object.keys(A.saida).map((k) => [k, A.saida[k].nomes]));
  const obtido = {
    classe_saida_reparo: cs.reparo === 7,
    classe_saida_sem_porta: cs.gemeo_sem_porta_de_seletor === 1,
    classe_saida_so_mencionado: cs.so_mencionado === 1,
    classe_saida_ausente: cs.ausente === 6,
    classe_saida_nada_fora_do_vocabulario: cs.estado_fora_do_vocabulario === 0 && cs.gemeo_fora_do_vocabulario === 0 && cs.alcancavel_no_ar === 0,
    alvo_ar_atual: A.por_alvo.ar_atual.includes('fx-ok.mjs'),
    alvo_local: A.por_alvo.alvo_local.includes('fx-local.mjs'),
    alvo_diario: A.por_alvo.pin_de_diario.includes('fx-diario.mjs'),
    alvo_antigo: A.por_alvo.pin_antigo.includes('fx-pin-antigo.mjs'),
    alvo_sem_navegacao_apesar_da_url: A.por_alvo.sem_alvo_de_browser.includes('fx-sem-browser.mjs') && !A.por_alvo.ar_atual.includes('fx-sem-browser.mjs'),
    alvo_nao_lido: A.por_alvo.pin_nao_lido.includes('fx-nao-lido.mjs'),
    coordenada_desviada_recusada: F['fx-desviado.mjs'].reescritas === 0 && A.divergentes.length === 1,
    reparo_nulo_detetado: A.nulos.length === 1 && A.nulos[0] === nome_nulo,
    sobreposicao_recusada: A.sobrepostos.length === 1 && F['fx-sobreposto.mjs'].reescritas === 1,
    coordenada_fora_do_alvo_recusada: A.fora_do_alvo.length === 1 && A.fora_do_alvo[0].alvo === 'alvo_local' && A.fora_do_alvo[0].nome === nome_fora && F['fx-local.mjs'] === undefined,
    toda_ficha_de_reparo_pinam_o_alvo_que_autoriza_escrita: A.fichas.length > 0 && A.fichas.every((x) => x.alvo === ALVO_DE_REPARO),
    nenhuma_coordenada_de_reparo_se_perde: A.agregado.coordenadas_de_reparo_brutas === A.agregado.coordenadas_de_reparo + A.agregado.coordenadas_fora_do_alvo + A.agregado.coordenadas_dos_nulos && A.agregado.coordenadas_dos_nulos === 1 && A.agregado.coordenadas_de_reparo === 6,
    ficheiro_partido_revertido: F['fx-quebra.mjs'].revertido === true && F['fx-quebra.mjs'].md5_depois === F['fx-quebra.mjs'].md5_antes && F['fx-quebra.mjs'].node_check_ok === false,
    reparo_positivo_efetivo: F['fx-ok.mjs'].reescritas === 1 && F['fx-ok.mjs'].delta_esperado === F['fx-ok.mjs'].delta_medido && F['fx-ok.mjs'].delta_medido === 1 && F['fx-ok.mjs'].node_check_ok === true,
    catalogo_morde_quando_o_token_o_contem: F['fx-catalogo.mjs'].catalogo_antes === 3 && F['fx-catalogo.mjs'].catalogo_depois === 2,
    host_intactos_na_reescrita: A.agregado.host_antes === A.agregado.host_depois,
    bytes_depois_como_planeado: A.fichas.every((x) => x.bytes_depois === x.bytes_esperados),
    particao_fecha_os_nomes: Object.values(cs).reduce((a, v) => a + v, 0) === A.agregado.nomes,
  };
  const faltas = Object.entries(obtido).filter(([, v]) => v !== true).map(([k]) => k);
  rmSync(dir, { recursive: true, force: true });
  return { casos: Object.keys(obtido).length, faltas, saida: A.saida, por_alvo: A.por_alvo, agregado: A.agregado, obtido };
}

// ---- o consumo do registo: identidade do produtor conferida antes de contar seja o que for
const REG = JSON.parse(readFileSync(REGISTRO, 'utf8'));
const fonte_p236 = readFileSync(join(RAIZ, REG.programa), 'utf8');
const produtor_renome = decl(fonte_p236, 'PRODUTOR_RENOME', REG.programa);
const EST = decl(fonte_p236, 'ESTADOS', REG.programa);
const PORTAS = decl(fonte_p236, 'PORTAS_AR', REG.programa);
const ren = regras_de_renome(readFileSync(join(RAIZ, produtor_renome), 'utf8'), produtor_renome);
const marcos = { baixa: ren.c.RE, alta: ren.c.RE_UP };
const host = REG.ar.url.replace(/^[a-z]+:\/\//, '').replace(/\/.*$/, '');
const catalogos = Object.keys(REG.instrumentos.nomes_por_clase.CATALOGO || {});

const t0 = Date.now();
const linhas = [];
const portoes = [];
const g = (nome, ok, obtido) => { portoes.push({ nome, ok, obtido }); linhas.push('portao_' + nome + '=' + (ok ? 'OK' : 'VERMELHO') + ' obtido=' + JSON.stringify(obtido)); };
const escreve_registo = (extra) => {
  const corpo = JSON.stringify(Object.assign({
    programa: EU, em: new Date().toISOString(), dur_ms: Date.now() - t0, sufixo: SUF,
    emissor_bytes: bytes(readFileSync(join(RAIZ, EU), 'utf8')),
    emissor_md5: md5(readFileSync(join(RAIZ, EU), 'utf8')),
    produtor_de_regras: { caminho: produtor_renome, regras: ren.regras.map((r) => r.fase), marcas_lidas: { baixa: marcos.baixa.length, alta: marcos.alta.length, atual: ren.c.NOVA.length } },
  }, extra), null, 1) + '\n';
  writeFileSync(OUT, corpo, 'utf8');
  return corpo;
};

if (SELFTESTE) {
  const fx = fixtures(ren, EST);
  linhas.push('FIXTURES casos=' + fx.casos + ' faltas=' + JSON.stringify(fx.faltas));
  linhas.push('  SAIDA ' + JSON.stringify(Object.fromEntries(Object.entries(fx.saida).map(([k, v]) => [k, v.nomes]))));
  linhas.push('  ALVO ' + JSON.stringify(Object.fromEntries(Object.entries(fx.por_alvo).map(([k, v]) => [k, v.length]))));
  if (fx.faltas.length) {
    escreve_registo({ modo: 'selfteste', registro_consumido: { caminho: REGISTRO, programa: REG.programa }, casos: fx.casos, faltas: fx.faltas, obtido: fx.obtido, saida: fx.saida, por_alvo: fx.por_alvo, veredito: 'P239_SELFTESTE_FALTAS' });
    for (const l of linhas) console.log(l);
    throw new Error('ABORTA: selfteste com faltas nomeadas: ' + fx.faltas.join(',') + ' (registo em ' + OUT + ')');
  }
  escreve_registo({ modo: 'selfteste', registro_consumido: { caminho: REGISTRO, programa: REG.programa }, casos: fx.casos, faltas: fx.faltas, obtido: fx.obtido, saida: fx.saida, por_alvo: fx.por_alvo, agregado: fx.agregado, veredito: 'P239_SELFTESTE_OK' });
  for (const l of linhas) console.log(l);
  console.log('P239_SELFTESTE ' + (fx.casos - fx.faltas.length) + '/' + fx.faltas.length + ' sufixo=' + SUF + ' registo=' + OUT);
  process.exit(0);
}

const pegada_ok = bytes(fonte_p236) === REG.emissor_bytes && md5(fonte_p236) === REG.emissor_md5;
if (!pegada_ok) {
  const medido = { programa: REG.programa, bytes_no_registro: REG.emissor_bytes, bytes_no_fonte: bytes(fonte_p236), md5_no_registro: REG.emissor_md5, md5_no_fonte: md5(fonte_p236) };
  escreve_registo({ modo: 'aborto', registro_consumido: { caminho: REGISTRO }, medido, veredito: 'P239_ABORTA' });
  for (const [k, v] of Object.entries(medido)) console.log('  ' + k + '=' + v);
  throw new Error('ABORTA: o registo ' + REGISTRO + ' nao e saida do fonte que esta em disco -- reescrever a partir de um numero velho (registo em ' + OUT + ')');
}
const A = analisa(REG, {
  le: (f) => readFileSync(join(RAIZ, REG.instrumentos.pasta, f), 'utf8'),
  escreve: (f, t) => writeFileSync(join(RAIZ, REG.instrumentos.pasta, f), t, 'utf8'),
  verifica: (f) => { const p = join(RAIZ, REG.instrumentos.pasta, f); try { execFileSync('node', ['--check', p], { encoding: 'utf8' }); return null; } catch (e) { return String(e && e.message || e).split('\n').slice(0, 4).join(' | ').slice(0, 220); } },
  EST, gemeo: ren.gemeo, marcos, host, catalogos, aplica: APLICA,
});
if (APLICA && (A.divergentes.length || A.sobrepostos.length)) {
  escreve_registo({
    modo: 'aborto', registro_consumido: { caminho: REGISTRO, programa: REG.programa, em: REG.em },
    motivo: 'coordenadas_que_nao_confere_ou_se_sobrepoem', divergentes: A.divergentes.slice(0, 40), sobrepostos: A.sobrepostos.slice(0, 40), agregado: A.agregado, veredito: 'P239_ABORTA',
  });
  console.log('  divergentes=' + A.divergentes.length + ' sobrepostos=' + A.sobrepostos.length);
  for (const d of A.divergentes.slice(0, 10)) console.log('  DIVERGENTE ' + d.coord + ' esperado=' + d.esperado + ' lido=' + d.lido.slice(0, 40));
  throw new Error('ABORTA: ' + A.divergentes.length + ' coordenadas nao conferem e ' + A.sobrepostos.length + ' se sobrepoem; re-correr o p236 e apontar para a saida nova, nunca afrouxar a conferencia (registo em ' + OUT + ')');
}

g('o_programa_do_registro_resolve_em_disco_e_a_pegada_bate_com_o_fonte', pegada_ok, { programa: REG.programa, emissor_bytes: REG.emissor_bytes, emissor_md5_8: String(REG.emissor_md5).slice(0, 8) });
const cs = Object.fromEntries(Object.entries(A.saida).map(([k, v]) => [k, v.nomes]));
const particao = Object.values(cs).reduce((a, v) => a + v, 0);
g('a_saida_dos_nomes_e_a_particao_do_registro', particao === A.agregado.nomes && cs.estado_fora_do_vocabulario === 0 && cs.gemeo_fora_do_vocabulario === 0 && cs.alcancavel_no_ar === 0, { particao, nomes: A.agregado.nomes, fora_do_vocabulario: [cs.estado_fora_do_vocabulario, cs.gemeo_fora_do_vocabulario], alcancavel_no_ar: cs.alcancavel_no_ar });
g('as_quatro_classes_de_saida_legitimas_imprimem_se_mesmo_a_zero', SAIDAS_LEGITIMAS.every((c) => c in A.saida), Object.fromEntries(SAIDAS_LEGITIMAS.map((c) => [c, A.saida[c].nomes])));
g('cada_coordenada_de_reparo_tem_o_nome_na_posicao_que_o_registro_declara', A.divergentes.length === 0, { divergentes: A.divergentes.length, amostra: A.divergentes.slice(0, 6).map((d) => d.coord) });
g('nenhuma_coordenada_se_sobrepoem_a_outra_na_mesma_linha', A.sobrepostos.length === 0, { sobrepostos: A.sobrepostos.length, amostra: A.sobrepostos.slice(0, 6).map((d) => d.coord + ' ' + d.nome) });
g('nenhum_reparo_e_nulo_em_nome_algum', A.nulos.length === 0, { nulos: A.nulos.length, nomes: A.nulos.slice(0, 8) });
g('todo_ficheiro_que_se_escreve_pinam_o_alvo_que_autoriza_a_escrita', A.fichas.every((x) => x.alvo === ALVO_DE_REPARO), { alvo_autorizado: ALVO_DE_REPARO, fichas: A.fichas.length, divergentes: A.fichas.filter((x) => x.alvo !== ALVO_DE_REPARO).map((x) => x.ficheiro + ':' + x.alvo) });
g('nenhuma_coordenada_de_reparo_se_perde_entre_escrever_e_recusar', A.agregado.coordenadas_de_reparo_brutas === A.agregado.coordenadas_de_reparo + A.agregado.coordenadas_fora_do_alvo + A.agregado.coordenadas_dos_nulos, { brutas: A.agregado.coordenadas_de_reparo_brutas, planeadas: A.agregado.coordenadas_de_reparo, recusadas_pelo_alvo: A.agregado.coordenadas_fora_do_alvo, nulas: A.agregado.coordenadas_dos_nulos });
g('as_coordenadas_recusadas_pelo_alvo_sao_registadas_por_nome_e_por_classe', A.fora_do_alvo.length === A.agregado.coordenadas_fora_do_alvo && A.fora_do_alvo.every((x) => !!x.nome && !!x.coord && CLASSES_DE_ALVO.includes(x.alvo)), { coordenadas: A.agregado.coordenadas_fora_do_alvo, nomes: A.agregado.nomes_fora_do_alvo, ficheiros: A.agregado.ficheiros_fora_do_alvo, por_classe: Object.fromEntries(CLASSES_DE_ALVO.map((c) => [c, A.fora_do_alvo.filter((x) => x.alvo === c).length])) });
g('o_host_da_publicacao_nao_muda_em_ficheiro_nenhum', A.fichas.every((x) => x.host_antes === x.host_depois) && A.agregado.host_antes === A.agregado.host_depois, { host, antes: A.agregado.host_antes, depois: A.agregado.host_depois, divergentes: A.fichas.filter((x) => x.host_antes !== x.host_depois).map((x) => x.ficheiro) });
g('nenhum_nome_de_catalogo_mudou_em_ficheiro_nenhum', A.fichas.every((x) => x.catalogo_antes === x.catalogo_depois), { nomes_de_catalogo: A.agregado.nomes_de_catalogo, antes: A.agregado.catalogo_antes, depois: A.agregado.catalogo_depois, divergentes: A.fichas.filter((x) => x.catalogo_antes !== x.catalogo_depois).map((x) => x.ficheiro + ':' + x.catalogo_antes + '->' + x.catalogo_depois) });
g('a_aritmetica_das_marcas_bate_por_ficheiro', A.fichas.every((x) => x.delta_esperado === x.delta_medido), { esperado: A.agregado.delta_esperado, medido: A.agregado.delta_medido, divergentes: A.fichas.filter((x) => x.delta_esperado !== x.delta_medido).map((x) => x.ficheiro + ':' + x.delta_esperado + '/' + x.delta_medido) });
g('os_bytes_depois_sao_os_que_o_planeamento_promete', A.fichas.every((x) => x.bytes_depois === x.bytes_esperados), { divergentes: A.fichas.filter((x) => x.bytes_depois !== x.bytes_esperados).map((x) => x.ficheiro + ':' + x.bytes_depois + '/' + x.bytes_esperados) });
g('a_classificacao_do_alvo_cobre_a_uniao_dos_ficheiros', CLASSES_DE_ALVO.reduce((a, c) => a + A.por_alvo[c].length, 0) === A.todos.length, { uniao: A.todos.length, soma: CLASSES_DE_ALVO.reduce((a, c) => a + A.por_alvo[c].length, 0) });
g('as_seis_classes_de_alvo_imprimem_se_mesmo_a_zero', CLASSES_DE_ALVO.every((c) => c in A.por_alvo), Object.fromEntries(CLASSES_DE_ALVO.map((c) => [c, A.por_alvo[c].length])));
if (APLICA) {
  g('o_node_check_passa_ou_o_ficheiro_e_revertido_antes_de_prosseguir', A.fichas.every((x) => x.node_check_ok === true || (x.revertido === true && x.md5_depois === x.md5_antes)), { reprovados: A.fichas.filter((x) => !x.node_check_ok).map((x) => x.ficheiro + ':' + (x.revertido ? 'revertido' : 'NAO_REVERTIDO')) });
  g('o_que_foi_escrito_bate_com_o_que_foi_planeado', A.fichas.filter((x) => x.reescritas > 0).every((x) => x.revertido === true ? x.md5_depois === x.md5_antes : x.md5_depois === md5(x._novo)), { divergentes: A.fichas.filter((x) => x.reescritas > 0 && (x.revertido ? x.md5_depois !== x.md5_antes : x.md5_depois !== md5(x._novo))).map((x) => x.ficheiro) });
} else {
  g('nada_foi_escrito_neste_modo', A.fichas.every((x) => x.md5_depois === undefined), { fichas_com_md5_depois: A.fichas.filter((x) => x.md5_depois !== undefined).map((x) => x.ficheiro) });
}

const corpo = escreve_registo({
  modo: APLICA ? 'aplicado' : 'medida',
  registro_consumido: { caminho: REGISTRO, bytes: bytes(readFileSync(REGISTRO, 'utf8')), md5: md5(readFileSync(REGISTRO, 'utf8')), programa: REG.programa, em: REG.em, emissor_md5: REG.emissor_md5 },
  ar: { url: REG.ar.url, host, md5: REG.ar.md5, bytes: REG.ar.bytes, diario: REG.ar.diario_lido },
  vocabularios: { classes_de_saida: CLASSES_DE_SAIDA, classes_de_alvo: CLASSES_DE_ALVO, estados_lidos_do_produtor: EST, portas_lidas_do_produtor: PORTAS },
  saida_por_classe: A.saida,
  agregado: A.agregado,
  divergentes: A.divergentes,
  sobrepostos: A.sobrepostos,
  nulos: A.nulos,
  coordenadas_recusadas_pelo_alvo: A.fora_do_alvo,
  classificacao_do_alvo: Object.fromEntries(CLASSES_DE_ALVO.map((c) => [c, A.por_alvo[c]])),
  reparo_por_ficheiro: A.fichas.map((x) => { const o = { ...x }; delete o._novo; return o; }),
  portoes,
  total: { ok: portoes.filter((p) => p.ok).length, falha: portoes.filter((p) => !p.ok).length },
  o_que_prova: 'que os nomes de gancho de pagina que o censo do p236 declarou fora de alcance se particionam por classe medida (reparo, gemeo sem porta de seletor, so mencionado, ausente) e que, para os do reparo, a coordenada ficheiro:linha:coluna confere com o disco e a substituicao e a mesma transformacao que o produtor da publicacao declara nas suas constantes; prova por contagem lida dos dois lados que o host publicado e os nomes de catalogo nao mudaram um carater e que a diferenca de marcas bate com a soma dos tokens trocados, ficheiro a ficheiro; e no modo aplicado prova que cada ficheiro passou no node --check e ficou byte a byte como o planeamento prometeu, com o reprovado revertido para o md5 de partida',
  o_que_NAO_prova: 'que o instrumento passe a encontrar o elemento no browser: nenhum browser foi aberto, e a porta do gemeo foi lida do registro do p236, nao de uma nova ida ao ar; que os nomes fora da classe de reparo estejam bem; que o feixe publicado mude (nada foi publicado); o degrau seguinte e re-correr o p236 e confrontar as duas corridas pelo comparador versionado',
  veredito: portoes.every((p) => p.ok) ? (APLICA ? 'P239_APLICADO_OK' : 'P239_MEDIDA_OK') : 'P239_VERMELHO',
});
for (const l of linhas) console.log(l);
console.log('P239 modo=' + (APLICA ? 'aplicado' : 'medida') + ' nomes=' + A.agregado.nomes + ' saida=' + JSON.stringify(cs));
console.log('  coordenadas=' + A.agregado.coordenadas + ' brutas_de_reparo=' + A.agregado.coordenadas_de_reparo_brutas + ' planeadas=' + A.agregado.coordenadas_de_reparo + ' recusadas_pelo_alvo=' + A.agregado.coordenadas_fora_do_alvo + ' nulas=' + A.agregado.coordenadas_dos_nulos + ' reescritas=' + A.agregado.reescritas + ' nao_confere=' + A.agregado.nao_confere + ' ficheiros_de_reparo=' + A.agregado.ficheiros_de_reparo + '/' + A.agregado.ficheiros_de_diagnostico);
console.log('  alvo=' + JSON.stringify(Object.fromEntries(CLASSES_DE_ALVO.map((c) => [c, A.por_alvo[c].length]))));
console.log('  host=' + A.agregado.host_antes + '/' + A.agregado.host_depois + ' catalogo=' + A.agregado.catalogo_antes + '/' + A.agregado.catalogo_depois + ' marcas=' + A.agregado.delta_esperado + '/' + A.agregado.delta_medido);
console.log('  emissor=' + bytes(readFileSync(join(RAIZ, EU), 'utf8')) + 'B/' + md5(readFileSync(join(RAIZ, EU), 'utf8')).slice(0, 8) + ' registo=' + OUT);
const falhas = portoes.filter((p) => !p.ok);
if (falhas.length) {
  console.log('P239_VERMELHO ' + (portoes.length - falhas.length) + '/' + falhas.length + ' sufixo=' + SUF + ' portoes=' + JSON.stringify(falhas.map((p) => p.nome)));
  process.exit(1);
}
console.log('P239_' + (APLICA ? 'APLICADO' : 'MEDIDA') + ' ' + portoes.filter((p) => p.ok).length + '/0 sufixo=' + SUF);
