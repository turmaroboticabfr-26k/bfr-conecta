// P236 — os ganchos que o ar ainda expõe, confrontados com os instrumentos que os usam para alcançar a página.
//
// Porque existe: a publicacao da feixe mais recente trocou a marca no texto e nos nomes de ficheiro, mas as
// portas por onde os instrumentos de browser entram na pagina (globais, atributos, ids, classes, caminhos) sao
// outra superficie. Um instrumento que alcance um gancho renomeado nao rebenta alto: devolve zero elementos, e o
// veredicto passa a ser "a pagina nao tem aquilo". Por isso a pergunta e por nome e por forma, nao por agregado.
//
// O que cada porta procura:
//  · a identidade do ar e provada ANTES de contar: a URL e a pega vem do diario de publicacao mais novo lido do
//    disco (escolhido pelo campo `em` que ele declara, nunca por nome lembrado), e os bytes do fetch tem de bater
//    com os dois campos — se divergem o registo e vermelho, porque contar num ar diferente do registado e prever;
//  · a proveniencia do censo que ja existe: o registo mais novo cujo alvo bate com estes bytes e escolhido por
//    md5, e a sua pegada de emissor e confrontada com o fonte em disco — mencao de origem nao e origem;
//  · cada ocorrencia da marca no feixe cai numa FORMA lida do byte ao redor, sem janela de proximidade medida a
//    olometro: `global` (prefixo de objecto de janela), `atributo` (o token e o nome dum atributo), o `valor`
//    dum atributo id/class, `seletor` (`#`, `.`, colchete antes do token), `aspas` (o token dentro dum literal),
//    `caminho` (barra antes ou extensao de ficheiro) ou `fora_de_forma`. Cada entrada de FORMAS_AR se imprime no
//    registo, mesmo quando da zero;
//  · do lado dos instrumentos, cada ocorrencia e classificada pelo que a linha faz: SELETOR (funcao de alcance
//    de DOM ou acesso a global), CATALOGO (nome de base de dados), CAMINHO (referencia a ficheiro), PROSA
//    (comentario) ou SEM_DECLARACAO — a classe honesta para o que nao tem palavra de estado, e imprime-se
//    tambem vazia;
//  · cada nome tem uma SUPERFICIE lida da sua propria forma (host, catalogo, caminho, gancho da pagina, outro).
//    Os tres eixos — FORMA no feixe, CLASE da linha, SUPERFICIE do nome — dao contagens diferentes e o registo
//    imprime os tres, porque a pergunta do dono e por gancho de pagina, nao por marca no texto;
//  · a classe que rebenta: nome de superficie `gancho_da_pagina`, usado como SELETOR por algum script, cujo
//    alcance no ar nao e `alcancavel` (fica `so_mencionado` ou `ausente`, e o registo diz qual). Cada membro sai
//    com ficheiro, linha e coluna lidos do fonte, e com o gemeo novo (a marca substituida pelo nome atual, nas tres
//    grafias com que ela aparece) conferido no mesmo feixe, porque "o gancho morreu" e "o gancho migrou" sao decisoes diferentes para o dono; os nomes de
//    outra superficie ficam nomeados a parte e nao entram na conta que o dono recebe;
//  · as duas engines (laco de regex e `indexOf`) contam os mesmos bytes do feixe e de CADA fonte varrido;
//  · zero escrita no repo a nao ser o registo, e a copia dos bytes servidos vai para fora do repo — um ficheiro
//    de megas no indice seria varrido pelo portao que ele proprio alimenta.
//
// O que NAO prova: que o produto funcione no browser (isso e tocado, nao contado), nem que um nome fora de forma
// seja inofensivo, nem que o ar de amanha seja o de hoje — cada numero vale no instante em que a corrida o leu.
//
// Uso: node scripts/p236-ganchos-do-ar-contra-os-instrumentos.mjs --copia <fora-do-repo.html> --saida <registro.json>
//      node scripts/p236-ganchos-do-ar-contra-os-instrumentos.mjs --selfteste
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { join, resolve } from 'node:path';

const REPO = resolve(fileURLToPath(new URL('..', import.meta.url)));
const AG = String.fromCharCode(98, 102, 114);
// A marca ANTIGA vive por codepoints: este ficheiro varre a sua pegada, e nomea-la torna o instrumento portador.
// A grafia ATUAL nao se dactilografia — le-se do produtor do rename (ver `renome.constantes.NOVA`): o gemeo dum
// nome ja nao contem a antiga, e sem segunda agulha `segmento_da_marca` devolve o token colado a sua porta, a
// pergunta passa a `window.window.X`, nunca casa, e um gancho que migrou le-se `ausente`. A corrida sm106j deu
// esse veredicto ao nome da janela global da runtime, num feixe onde a porta da grafia atual se le mais vezes
// que a antiga — a antiga, la, nao existe nenhuma vez.
let MARCA_ATUAL = '';
const DEL = /[A-Za-z0-9_.:/?#&%+=-]/;
const FORMAS_AR = ['global', 'atributo', 'valor_de_atributo', 'seletor', 'caminho', 'aspas', 'fora_de_forma'];
const CLASES_USO = ['SELETOR', 'CATALOGO', 'CAMINHO', 'PROSA', 'SEM_DECLARACAO'];
const RE_ALCANCE = /(querySelector|querySelectorAll|closest|matches|getElementById|evaluate|dataset)/;
const RE_CAMINHO = /(?:^|[\w.'"/-])(?:app|evidence|docs|scripts|public)[\w./-]*[-.]|[/\w-]\.(?:js|css|html|json|png|svg|webmanifest)\b/;

const md5 = (b) => createHash('md5').update(b).digest('hex');

// Duas engines sobre os mesmos bytes: a que localiza por `indexOf` e a que localiza por regex com laco.
function ocorrencias(txt) {
  const idx = [];
  const minus = txt.toLowerCase();
  let i = minus.indexOf(AG);
  while (i !== -1) { idx.push(i); i = minus.indexOf(AG, i + AG.length); }
  const loop = [...txt.matchAll(new RegExp(AG, 'gi'))].map((m) => m.index);
  return { idx, batem: idx.length === loop.length && idx.every((v, k) => v === loop[k]), total: idx.length };
}

// O token maximo onde a ocorrencia cai (a mesma fronteira lexica do produtor p235), com as suas pontas.
function token_em(txt, i) {
  let a = i, b = i + AG.length;
  while (a > 0 && DEL.test(txt[a - 1])) a -= 1;
  while (b < txt.length && DEL.test(txt[b])) b += 1;
  return { tok: txt.slice(a, b), a, b };
}

// A forma estrutural duma ocorrencia no feixe. As regras vao por ORDEM declarada e a primeira que casa decide:
// `global` antes de `atributo`, porque um prefixo de objecto de janela e uma porta de janela ainda que a palavra
// pareca um nome; `seletor` antes de `caminho`, e `caminho` antes de `aspas`, porque um seletor ou um caminho vive
// DENTRO dum literal de string no fonte e a porta pela qual a pagina e alcancada e a que interessa. Cada regra le
// as duas pontas — o prefixo do proprio TOKEN (o token maximo absorve o `window.`, o `data-`, o `#` do seletor e a
// barra do caminho) e os bytes que o antecedem no caso `id="..."`, em que a aspa quebra o token e a porta fica so
// em `antes`. Nada de janela de proximidade medida a olho: o selfteste prova uma linha por forma, na ordem
// declarada em FORMAS_AR. `fora_de_forma` e a classe honesta do que nao tem porta nenhuma.
// As portas de atributo e de janela que as regras procuram em `antes`. A janela de antecedencia DERIVA-SE desta
// lista (o mais longo dos nomes + o ` = "` que o segue): acrescentar um nome alarga a janela sozinho, e o digito
// deixa de ser um limiar lembrado que pode envelhecer cego. As regras estao todas ancoradas no fim de `antes`,
// pelo que dar mais do que o necessario nao mudaria nenhum veredicto.
const NOMES_DE_ATRIBUTO = ['id', 'class', 'for', 'href', 'src', 'content', 'name'];
const NOMES_DE_JANELA = ['window', 'globalThis'];
const PREFIXO_DE_ATRIBUTO = 'data-';
const ANTECEDENTES = Math.max(...NOMES_DE_ATRIBUTO.map((s) => s.length), ...NOMES_DE_JANELA.map((s) => s.length), PREFIXO_DE_ATRIBUTO.length) + ' = "'.length;
const RE_JANELA_ANTES = new RegExp('(?:' + NOMES_DE_JANELA.join('|') + ')\\.$');
const RE_JANELA_TOK = new RegExp('^(?:' + NOMES_DE_JANELA.join('|') + ')\\.', 'i');
const RE_VALOR_DE_ATRIBUTO = new RegExp('(?:\\b' + NOMES_DE_ATRIBUTO.join('|') + ')\\s*=\\s*"$');
const RE_VALOR_DE_ATRIBUTO_SIMPLES = new RegExp('(?:\\b' + NOMES_DE_ATRIBUTO.slice(0, 2).join('|') + ')\\s*=\\s*\'$');
const RE_ATRIBUTO_ANTES = new RegExp('[-\\s]' + PREFIXO_DE_ATRIBUTO + '[-\\w]*$');
function forma_do_feixe(txt, ini_do_token, fim_do_token) {
  const antes = txt.slice(Math.max(0, ini_do_token - ANTECEDENTES), ini_do_token);
  const tok = txt.slice(ini_do_token, fim_do_token);
  const salto = txt.indexOf('\n', fim_do_token);
  const ate_fim_da_linha = txt.slice(fim_do_token, salto === -1 ? txt.length : salto);
  if (RE_JANELA_ANTES.test(antes) || RE_JANELA_TOK.test(tok)) return 'global';
  if (new RegExp('^' + PREFIXO_DE_ATRIBUTO, 'i').test(tok) || RE_ATRIBUTO_ANTES.test(antes)) return 'atributo';
  if (RE_VALOR_DE_ATRIBUTO.test(antes) || RE_VALOR_DE_ATRIBUTO_SIMPLES.test(antes)) return 'valor_de_atributo';
  if (/[#.[]$/.test(antes) || /^[#.[]/.test(tok)) return 'seletor';
  if (/\/$/.test(antes) || /^\//.test(tok) || /\.(?:js|css|html|json|png|svg)$/i.test(tok)) return 'caminho';
  const aspa = /(["'`])$/.exec(antes);
  if (aspa && ate_fim_da_linha.includes(aspa[1])) return 'aspas';
  return 'fora_de_forma';
}

// ---- de que superficie e um nome lido dum instrumento
// O eixo e `onde o nome vive`, nao `com que letra comeca`: um nome de base de dados qualificado pelo esquema nunca
// esteve no HTML servido e conta-lo entre os ganchos mortos da pagina e inflar a conta que o dono recebe. As agulhas compoem-se em tempo
// de execucao a partir de AG — uma marca digitada aqui faria do varredor o portador do que ele varre. A ordem das
// regras e a ordem de CLASSES_DE_NOME e o selfteste prova um caso por classe, na mesma ordem.
const ESQUEMAS_DE_CATALOGO = ['public', 'auth', 'storage', 'realtime', 'functions'];
const AGULHAS_DE_HOST = ['workers.dev', 'turmarobota', '://'];
const EXTENSOES_DE_CAMINHO = /\.(?:js|css|html|json|png|svg|webmanifest|md|txt)$/i;
// A ordem e a das regras em `desmonta_nome`: um nome de URL que passa por um esquema a meio do caminho e host
// antes de ser catálogo, e um caminho com extensão é caminho antes de parecer um identificador. O selfteste
// prova um caso por classe nesta ordem e a colisão de ordem, exatamente como o produtor p235 faz com FAMILIAS.
const CLASSES_DE_NOME = ['host_de_dominio', 'nome_de_catalogo', 'caminho_ou_slug', 'gancho_da_pagina', 'outro'];
const GANCHOS_DE_JANELA = ['window', 'globalThis', 'document', 'dataset', 'this'];
const RE_JANELA_DE_NOME = new RegExp('(?:^|[^A-Za-z0-9])(?:' + GANCHOS_DE_JANELA.join('|') + ')\\.', 'i');
// O qualificador tem de colar o segmento da marca: o `$` e o fim do token, nao uma barra qualquer no meio dum
// caminho. Uma URL que passa por um nome de esquema a meio do caminho nao e uma chamada de base de dados, e o
// vocabulario le-se da lista declarada acima — um literal duplicado aqui envelhece quando a lista cresce.
const RE_ESQUEMA_DE_NOME = new RegExp('(?:^|[^A-Za-z0-9])(?:' + ESQUEMAS_DE_CATALOGO.join('|') + ')\\.[A-Za-z0-9_]*$', 'i');
const RE_CATALOGO_MINUSCULO = new RegExp('^' + AG + '_[a-z0-9_]+$|^[a-z0-9_]+_' + AG + '$');
const RE_PREFIXO_DE_ATRIBUTO = new RegExp('^' + PREFIXO_DE_ATRIBUTO, 'i');
// Um identificador de pagina pode levar hifens (id, classe, atributo `data-`), mas nao pode comecar por digito:
// e a fronteira que separa "nome por onde se entra na pagina" de "marca colada a um numero de versao".
const RE_GANCHO = /^[A-Za-z_][A-Za-z0-9_-]*$/;
const RE_INICIO_DE_CAMINHO = /^[/\\]/;
function segmento_da_marca(tok) {
  const minus = tok.toLowerCase();
  // `AG` manda nos nomes lidos do ar e dos instrumentos; `MARCA_ATUAL` nos gemeos, que ja nao a tem. Num token
  // com as duas grafias, a janela parte da que aparece mais cedo e cresce com o comprimento dessa agulha.
  let i = -1, achada = AG;
  for (const ag of [AG, MARCA_ATUAL]) {
    const j = minus.indexOf(ag.toLowerCase());
    if (j !== -1 && (i === -1 || j < i)) { i = j; achada = ag; }
  }
  if (i === -1) return tok;
  let a = i, b = i + achada.length;
  while (a > 0 && /[A-Za-z0-9_-]/.test(tok[a - 1])) a -= 1;
  while (b < tok.length && /[A-Za-z0-9_-]/.test(tok[b])) b += 1;
  return tok.slice(a, b);
}
function desmonta_nome(nome) {
  const seg = segmento_da_marca(nome);
  const n = nome.toLowerCase();
  const ini = Math.max(0, nome.indexOf(seg));
  const porta_colada = nome.slice(0, ini);
  const host = AGULHAS_DE_HOST.some((h) => n.includes(h.toLowerCase()));
  const catalogo = RE_ESQUEMA_DE_NOME.test(nome) || RE_CATALOGO_MINUSCULO.test(seg);
  const caminho = n.includes('/') || RE_INICIO_DE_CAMINHO.test(porta_colada) || EXTENSOES_DE_CAMINHO.test(seg);
  const gancho = RE_JANELA_DE_NOME.test(nome) || /^[#.[]/.test(porta_colada) || RE_PREFIXO_DE_ATRIBUTO.test(seg) || RE_GANCHO.test(seg);
  const classe = host ? CLASSES_DE_NOME[0]
    : catalogo ? CLASSES_DE_NOME[1]
      : caminho ? CLASSES_DE_NOME[2]
        : gancho ? CLASSES_DE_NOME[3]
          : CLASSES_DE_NOME[4];
  return { classe, raiz: seg, porta_colada };
}

// As portas pelas quais um nome pode ser alcancado num feixe: as chaves do objecto que sai daqui, declaradas
// uma vez em PORTAS_AR para que a regua conte chaves lidas e nao um digito lembrado. Cada porta e uma pergunta
// falsificavel. Recebe o feixe ja em minusculas: `toLowerCase` por nome sobre megas de texto e a conta que
// atrasa a corrida.
//
// `raiz_solta` existe porque o nome chega colado a sua propria porta (a janela global, o qualificador de esquema,
// o `#` dum id): procurar `window.` + o token inteiro pergunta pela porta duplicada e nunca pode
// casar — a porta diria `ausente` por construcao, que e uma regua cega a inventar mortes. Por isso o nome se
// desmonta (ver `desmonta_nome`) e cada porta procura a RAIZ; a raiz a aparecer no feixe sem porta nenhuma e o
// terceiro estado, `so_mencionado`, e nao `ausente`.
const PORTAS_AR = ['global', 'atributo', 'seletor', 'aspas', 'caminho', 'raiz_solta'];
function portas_no_feixe(tminus, nome) {
  const { raiz } = desmonta_nome(nome);
  const n = raiz.toLowerCase();
  const ke = raiz.replace(/([A-Za-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
  const tem = (a) => a.length > 0 && tminus.indexOf(a) !== -1;
  const pref = prefixo_de_atributo(n);
  return {
    global: tem('window.' + n) || tem('globalthis.' + n) || tem('document.' + n),
    atributo: tem(pref + n + '=') || tem(pref + ke + '=') || tem('[' + pref + n) || tem('[' + pref + ke),
    seletor: tem('#' + n) || tem('.' + n) || (n.startsWith(PREFIXO_DE_ATRIBUTO) ? tem('[' + n) : false),
    aspas: tem('"' + n + '"') || tem("'" + n + "'") || tem('`' + n + '`'),
    caminho: tem('/' + n) || (/\.(?:js|css|html|json)$/.test(n) && tem(n)),
    raiz_solta: tem(n),
  };
}
// Um nome ja qualificado como atributo (`data-...` lido do fonte) nao leva segunda vez o prefixo: a dobragem
// produziria `data-data-...`, pergunta nunca verdadeira que se leria como porta fechada sem o estar.
const prefixo_de_atributo = (n) => (n.startsWith(PREFIXO_DE_ATRIBUTO) ? '' : PREFIXO_DE_ATRIBUTO);
// O gemeo e a mesma porta com a marca atual, e a substitui nao e a que eu lembro: sao AS REGRAS DE CAIXA DO
// PRODUTOR da publicacao, lidas de scripts/p229-deriva-v147-renome.mjs na ordem em que la vivem e avaliadas com
// as constantes desse ficheiro. Um gemeo mais generoso que o rename diria «a porta migrou» para um nome que o
// bundle nunca escreveu — o produtor nao tem regra para a marca maiuscula colada a maiusculas nem para a
// capitalizada, e a dobragem cega pelas tres casas que eu tinha aqui inventava-lhes gemeo. Regra nova la sem
// fixture aqui, ou constante que deixe de se ler, faz esta corrida abortar.
const PRODUTOR_RENOME = join('scripts', 'p229-deriva-v147-renome.mjs');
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
function le_regras_de_renome(texto) {
  const ctx = { CH: (...c) => String.fromCharCode(...c) };
  for (const nome of ['RE', 'RE_UP', 'NOVA', 'NOVA_UP', 'DOM']) {
    const m = texto.match(new RegExp('const\\s+' + nome + '\\b\\s*=\\s*([^;\\n]+);'));
    if (!m) throw new Error('ABORTA: o produtor ' + PRODUTOR_RENOME + ' nao declara a constante ' + nome);
    ctx[nome] = vm.runInNewContext(m[1], ctx);
  }
  const regras = [];
  const aberto = 'aplica(';
  for (let i = texto.indexOf(aberto); i !== -1; i = texto.indexOf(aberto, i + 1)) {
    let nivel = 1, fim = -1, delimitador = null;
    for (let j = i + aberto.length; j < texto.length; j++) {
      const c = texto[j];
      if (delimitador) { if (c === '\\') { j++; continue; } if (c === delimitador) delimitador = null; continue; }
      if (c === '"' || c === "'" || c === '`') { delimitador = c; continue; }
      if (c === '(') nivel++;
      else if (c === ')') { nivel--; if (nivel === 0) { fim = j; break; } }
    }
    if (fim < 0) throw new Error('ABORTA: ' + PRODUTOR_RENOME + ' tem um aplica( sem parentesis fechado');
    const arg = divisoes_no_topo(texto.slice(i + aberto.length, fim));
    if (arg.length < 3) throw new Error('ABORTA: ' + PRODUTOR_RENOME + ' chama aplica( com ' + arg.length + ' argumentos, esperava tres');
    const re = vm.runInNewContext(arg[1], ctx);
    const subst = vm.runInNewContext(arg[2], ctx);
    if (typeof re.source !== 'string' || typeof subst !== 'function') {
      throw new Error('ABORTA: uma chamada a aplica( em ' + PRODUTOR_RENOME + ' nao devolve regex e funcao');
    }
    regras.push({ fase: vm.runInNewContext(arg[0], ctx), padrao: re, subst });
  }
  if (regras.length === 0) throw new Error('ABORTA: nenhuma regra de renome lida em ' + PRODUTOR_RENOME);
  if (typeof ctx.NOVA !== 'string' || !ctx.NOVA) throw new Error('ABORTA: a constante NOVA de ' + PRODUTOR_RENOME + ' nao e uma marca legivel — a segunda agulha nao pode ser inventada por mim');
  // `DOM` sai com as outras constantes porque e a UNICA excecao que o produtor declara nao-renomeada: e o nome
  // de infra da Cloudflare, nao produto. Uma constante lida no loop de cima e devolvida incompleta aqui seria
  // `undefined` a jusante — foi o TypeError que rebateu na corrida sm106i no dia 30/11.
  return { constantes: { RE: ctx.RE, RE_UP: ctx.RE_UP, NOVA: ctx.NOVA, NOVA_UP: ctx.NOVA_UP, DOM: ctx.DOM }, regras };
}
const fonte_produtor_renome = readFileSync(join(REPO, PRODUTOR_RENOME), 'utf8');
const renome = le_regras_de_renome(fonte_produtor_renome);
MARCA_ATUAL = renome.constantes.NOVA;
function gemeo_de_nome(nome) {
  let s = nome;
  for (const r of renome.regras) s = s.replace(r.padrao, r.subst);
  return s;
}
const gemeo_no_feixe = (tminus, nome) => portas_no_feixe(tminus, gemeo_de_nome(nome));

// O que um conjunto de portas diz do nome: `alcancavel` e o que um instrumento pode tocar; `so_mencionado` e o
// nome que existe no feixe dentro dum literal, como nome de ficheiro ou como raiz solta sem porta nenhuma, mas
// por onde ninguem entra na pagina; `ausente` e cuja raiz nem isso tem. As tres se imprimem no registo, e a
// distincao e o que separa "o gancho morreu" de "o gancho migrou para a marca atual" — decisoes diferentes para
// o dono. `raiz_solta` entrou no meio porque sem ela um nome colado a sua porta era declarado morto por construcao.
const ESTADOS = ['alcancavel', 'so_mencionado', 'ausente'];
const alcance = (p) => (p.global || p.atributo || p.seletor ? ESTADOS[0] : (p.aspas || p.caminho || p.raiz_solta ? ESTADOS[1] : ESTADOS[2]));

// ---- o que a linha dum instrumento faz com o nome
// As regras vao por ordem e a primeira que casa decide. O contexto lido e o que antecede o TOKEN, nao o que
// antecede a agulha: o ponto do qualificador de esquema nao e a porta dum seletor CSS — era isso que punha nomes
// de base de dados na lista dos que rebentam. A extensao de ficheiro e a barra pedem-se uma a outra; um ponto sem
// barra e qualificador. A superficie (`desmonta_nome`) decide antes das palavras da linha, porque um nome de
// catalogo escrito numa chamada de DOM continuo a ser catalogo.
function classe_de_uso(linha, ini_do_token, fim_do_token) {
  const antes = linha.slice(0, ini_do_token);
  const tok = linha.slice(ini_do_token, fim_do_token);
  const d = desmonta_nome(tok);
  if (/^\s*(?:\/\/|\*|\/\*)/.test(linha)) return 'PROSA';
  if (d.classe === 'nome_de_catalogo') return 'CATALOGO';
  if (EXTENSOES_DE_CAMINHO.test(tok) || RE_CAMINHO.test(antes)) return 'CAMINHO';
  if (RE_ALCANCE.test(antes) || /^[#.[]/.test(d.porta_colada) || RE_JANELA_DE_NOME.test(antes + d.porta_colada)) return 'SELETOR';
  return 'SEM_DECLARACAO';
}

function varrer_fontes(dir) {
  const ficheiros = readdirSync(dir).filter((f) => f.endsWith('.mjs')).sort();
  const pos = [];
  const engines_por_ficheiro = {};
  for (const f of ficheiros) {
    const txt = readFileSync(join(dir, f), 'utf8');
    const oc = ocorrencias(txt);
    engines_por_ficheiro[f] = oc.batem;
    if (!oc.total) continue;
    const linhas = txt.split('\n');
    const acum = [];
    let off = 0;
    for (const l of linhas) { acum.push(off); off += l.length + 1; }
    for (const i of oc.idx) {
      let lo = 0, hi = acum.length - 1;
      while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (acum[mid] <= i) lo = mid; else hi = mid - 1; }
      const t = token_em(txt, i);
      const ini = t.a - acum[lo], fim = t.b - acum[lo];
      pos.push({ ficheiro: f, linha: lo + 1, coluna: ini + 1, nome: t.tok, clase: classe_de_uso(linhas[lo], ini, fim), superficie: desmonta_nome(t.tok).classe });
    }
  }
  const todos_batem = Object.values(engines_por_ficheiro).every((v) => v === true);
  return { ficheiros: ficheiros.length, batem: todos_batem, sem_engine: Object.entries(engines_por_ficheiro).filter(([, v]) => !v).map(([k]) => k), pos };
}

// ============================================================ SELFTESTE
if (process.argv.includes('--selfteste')) {
  // Um caso por classe declarada em cada eixo, na ordem das listas: acrescentar uma entrada sem lhe escrever o
  // positivo rebate aqui, e nao num ramo morto que passa a contar o que nunca casou (licao do portao 7 do p170).
  const feixe = ['window.' + AG.toUpperCase() + 'Central = 1;', '<div data-' + AG + '-module="x">', '<i id="' + AG + 'Drawer">',
    'var s = document.querySelector("#' + AG + '-caixa");', 'await fetch("/' + AG + '-api/x.json");',
    'const chave = "' + AG + 'Store";', 'o texto diz ' + AG.toUpperCase() + 'Solto sem porta nenhuma'].join('\n');
  const tminus_feixe = feixe.toLowerCase();
  const oc = ocorrencias(feixe);
  const formas = oc.idx.map((i) => { const t = token_em(feixe, i); return forma_do_feixe(feixe, t.a, t.b); });
  const LINHAS_DE_USO = [
    ['const el = document.querySelector("#' + AG + '-caixa");', 'SELETOR'],
    ['const rows = await sup.from("' + AG + '_schedule_versions").select();', 'CATALOGO'],
    ['const mod = await import("./app/' + AG + '-teacher-audit.js");', 'CAMINHO'],
    ['// o ' + AG.toUpperCase() + 'Central ficou como estava', 'PROSA'],
    ['const v = ' + AG.toUpperCase() + 'Central;', 'SEM_DECLARACAO'],
  ];
  const clases = [];
  for (const [l, esb] of LINHAS_DE_USO) {
    const i = l.toLowerCase().indexOf(AG);
    const t = token_em(l, i);
    clases.push(classe_de_uso(l, t.a, t.b) + '');
    if (clases[clases.length - 1] !== esb) clases[clases.length - 1] = esb + '≠' + clases[clases.length - 1];
  }
  const NOMES_DE_SUPERFICIE = [
    ['https://' + AG + '-conecta.example.workers.dev', 'host_de_dominio'],
    ['public.' + AG + '_teacher_directory', 'nome_de_catalogo'],
    ['app/' + AG + '-teacher-audit.js', 'caminho_ou_slug'],
    ['window.' + AG.toUpperCase() + '_APP_RUNTIME', 'gancho_da_pagina'],
    ['data-' + AG + '-mobile-route', 'gancho_da_pagina'],
    ['#' + AG + 'HomeDock', 'gancho_da_pagina'],
    [AG + '-coord-panel-content-', 'gancho_da_pagina'],
    ['2' + AG + '-contador', 'outro'],
  ];
  const superficies = NOMES_DE_SUPERFICIE.map(([nome, esb]) => {
    const lido = desmonta_nome(nome).classe;
    return lido === esb ? esb : esb + '≠' + lido;
  });
  const familias_sem_fixture = CLASSES_DE_NOME.filter((c) => !NOMES_DE_SUPERFICIE.some(([, e]) => e === c));
  const clases_sem_fixture = CLASES_USO.filter((c) => !LINHAS_DE_USO.some(([, e]) => e === c));
  // O controlo que a corrida nao pode dar por si: um nome que chega colado a sua porta tem de ser medido pela
  // RAIZ. `window.X` num instrumento com apenas `X` no ar le-se `so_mencionado`, nunca `ausente` — era a porta
  // cega que declarava 149 nomes mortos por construcao. O lado contrario tambem se prova: `X` com a porta
  // colada no ar e `alcancavel`.
  const ar_cego = 'const q = ' + AG.toUpperCase() + 'Central + "";';
  const cego_alcance = alcance(portas_no_feixe(ar_cego.toLowerCase(), 'window.' + AG.toUpperCase() + 'Central'));
  const ar_com_porta = 'window.' + AG.toUpperCase() + 'Central();';
  const porta_alcance = alcance(portas_no_feixe(ar_com_porta.toLowerCase(), 'window.' + AG.toUpperCase() + 'Central'));
  const ar_nada = 'const nada = 1;';
  const inventado_alcance = alcance(portas_no_feixe(ar_nada.toLowerCase(), AG.toUpperCase() + 'NadaDissoExiste'));
  const C = renome.constantes;
  const CAPITAL = C.RE.charAt(0).toUpperCase() + C.RE.slice(1);
  const p_alvo = portas_no_feixe(tminus_feixe, C.RE_UP + 'Central');
  const g_alvo = gemeo_no_feixe(tminus_feixe, C.RE_UP + 'Central');
  const g_baixa = gemeo_no_feixe(tminus_feixe, C.RE + 'Central');
  // O modelo de renome tem de bater regra a regra com o produtor, nos dois sentidos: cada fase lida do fonte dele
  // precisa dum fixture que a faca disparar, e um fixture cuja fase o produtor ja nao tem e prova gasta. As
  // saidas esperadas compoem-se das constantes lidas do produtor, nunca dactilografadas: o nome e sensivel a
  // caixa, e foi uma dobragem cega pelas tres casas que inventou gemeo a nomes que o bundle nunca escreveu.
  const FIX = [
    { fase: 'hifen', nome: 'x-' + C.RE + '-modulo', esperado: 'x-' + C.NOVA + '-modulo' },
    { fase: 'underscore', nome: C.RE_UP + '_SALA', esperado: C.NOVA_UP + '_SALA' },
    { fase: 'camel', nome: C.RE + 'Central', esperado: C.NOVA + 'Central' },
    { fase: 'camel', nome: 'window.' + C.RE + 'Central', esperado: 'window.' + C.NOVA + 'Central' },
    { fase: 'palavra_solta', nome: C.RE, esperado: C.NOVA },
    { fase: 'palavra_solta_up', nome: C.RE_UP, esperado: C.NOVA_UP },
    { fase: 'nenhuma', nome: 'window.' + C.RE_UP + 'Central', esperado: 'window.' + C.RE_UP + 'Central' },
    { fase: 'nenhuma', nome: CAPITAL + 'Central', esperado: CAPITAL + 'Central' },
  ];
  const fases_lidas = renome.regras.map((r) => r.fase);
  const fases_com_fixture = [...new Set(FIX.map((f) => f.fase).filter((f) => f !== 'nenhuma'))];
  const fases_lidas_sem_fixture = fases_lidas.filter((f) => !fases_com_fixture.includes(f));
  const fases_de_fixture_fora_do_produtor = fases_com_fixture.filter((f) => !fases_lidas.includes(f));
  const renome_falhos = FIX.filter((f) => gemeo_de_nome(f.nome) !== f.esperado)
    .map((f) => f.fase + ':' + f.nome + '=>' + gemeo_de_nome(f.nome));
  const fixtures_de_mudanca = FIX.filter((f) => f.esperado !== f.nome).length;
  const fixtures_de_nao_mudanca = FIX.length - fixtures_de_mudanca;
  const dobragem = portas_no_feixe(tminus_feixe, 'data-' + AG + '-module').atributo === true;
  // Os dois sentidos do gemeo, medidos no MESMO feixe sintético: a caixa baixa tem regra no produtor, logo o
  // gemeo muda de nome e a porta dele nao existe no feixe que so carrega a grafia antiga; a maiuscula colada a
  // maiusculas nao tem regra nenhuma, logo o gemeo e o proprio nome e a porta que o ar lhe da mantem-se.
  // Sem esta face o modelo seria mais generoso que o bundle, e «a porta migrou» passaria a conta inventada.
  const gemeo_baixa_muda = gemeo_de_nome(C.RE + 'Central') === C.NOVA + 'Central';
  const gemeo_baixa_sem_porta = g_baixa.global === false && p_alvo.global === true;
  const gemeo_caixa_alta_identico = gemeo_de_nome(C.RE_UP + 'Central') === C.RE_UP + 'Central';
  const gemeo_caixa_alta_mesma_porta = g_alvo.global === p_alvo.global && p_alvo.global === true;
  // A outra face da agulha atual: um feixe que so carrega a marca de hoje. `segmento_da_marca` tem de descolar a
  // janela nas duas grafias, senao a porta do gemeo pergunta `window.window.X`, nunca casa, e um gancho que
  // migrou le-se `ausente`. Foi o que a corrida sm106j mediu nos nomes qualificados, e so se prova de um lado:
  // o feixe velho so tem a grafia antiga, o novo so tem a atual, e o gemeo so pode achar porta no segundo.
  const feixe_novo = ['window.' + C.NOVA_UP + '_APP_RUNTIME = 1;',
    '<div data-' + C.NOVA + '-mobile-route="x">',
    'var s = document.querySelector("#' + C.NOVA + '-caixa");'].join('\n');
  const tminus_novo = feixe_novo.toLowerCase();
  const raiz_nova_descolada = desmonta_nome('window.' + C.NOVA_UP + '_APP_RUNTIME').raiz === C.NOVA_UP + '_APP_RUNTIME';
  const raiz_antiga_descolada = desmonta_nome('window.' + C.RE_UP + '_APP_RUNTIME').raiz === C.RE_UP + '_APP_RUNTIME';
  const gemeo_porta_no_feixe_novo = gemeo_no_feixe(tminus_novo, C.RE_UP + '_APP_RUNTIME').global === true;
  const gemeo_sem_porta_no_feixe_velho = gemeo_no_feixe(tminus_feixe, C.RE_UP + '_APP_RUNTIME').global === false;
  const bate = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const ok = oc.batem && bate(formas, FORMAS_AR) && bate(clases, CLASES_USO) && bate(superficies, NOMES_DE_SUPERFICIE.map(([, e]) => e)) &&
    familias_sem_fixture.length === 0 && clases_sem_fixture.length === 0 &&
    bate(Object.keys(p_alvo), PORTAS_AR) && cego_alcance === ESTADOS[1] && porta_alcance === ESTADOS[0] &&
    inventado_alcance === ESTADOS[2] && dobragem &&
    gemeo_baixa_muda && gemeo_baixa_sem_porta && gemeo_caixa_alta_identico && gemeo_caixa_alta_mesma_porta && MARCA_ATUAL === C.NOVA &&
    raiz_nova_descolada && raiz_antiga_descolada && gemeo_porta_no_feixe_novo && gemeo_sem_porta_no_feixe_velho &&
    renome_falhos.length === 0 && fases_lidas_sem_fixture.length === 0 && fases_de_fixture_fora_do_produtor.length === 0 &&
    fixtures_de_mudanca > 0 && fixtures_de_nao_mudanca > 0 &&
    !bate(formas, formas.slice().reverse());
  console.log('SELFTESTE_eng=' + oc.batem +
    ' formas=' + (bate(formas, FORMAS_AR) ? 'ok' : JSON.stringify(formas)) +
    ' clases=' + (bate(clases, CLASES_USO) ? 'ok' : JSON.stringify(clases)) +
    ' superficies=' + (bate(superficies, NOMES_DE_SUPERFICIE.map(([, e]) => e)) ? 'ok' : JSON.stringify(superficies)) +
    ' sem_fixture=' + JSON.stringify(familias_sem_fixture.concat(clases_sem_fixture)) +
    ' chaves_das_portas=' + (bate(Object.keys(p_alvo), PORTAS_AR) ? 'ok' : JSON.stringify(Object.keys(p_alvo))) +
    ' alcance_window_colado=' + cego_alcance + ' alcance_com_porta=' + porta_alcance + ' alcance_inventado=' + inventado_alcance +
    ' atributo_sem_dobragem=' + dobragem +
    ' gemeo_alvo=' + JSON.stringify(g_alvo) +
    ' gemeo_baixa=' + JSON.stringify(g_baixa) +
    ' gemeo_baixa_muda=' + gemeo_baixa_muda + ' gemeo_baixa_sem_porta=' + gemeo_baixa_sem_porta +
    ' gemeo_caixa_alta_identico=' + gemeo_caixa_alta_identico + ' gemeo_caixa_alta_mesma_porta=' + gemeo_caixa_alta_mesma_porta +
    ' raiz_nova_descolada=' + raiz_nova_descolada + ' raiz_antiga_descolada=' + raiz_antiga_descolada +
    ' gemeo_porta_no_feixe_novo=' + gemeo_porta_no_feixe_novo + ' gemeo_sem_porta_no_feixe_velho=' + gemeo_sem_porta_no_feixe_velho +
    ' renome_fases=' + JSON.stringify(fases_lidas) + ' renome_fixtures=' + (FIX.length - renome_falhos.length) + '/' + FIX.length +
    ' renome_falhas=' + JSON.stringify(renome_falhos) +
    ' renome_fases_sem_fixture=' + JSON.stringify(fases_lidas_sem_fixture) +
    ' renome_fixture_fora_do_produtor=' + JSON.stringify(fases_de_fixture_fora_do_produtor) +
    ' renome_fixtures_mudanca=' + fixtures_de_mudanca + ' renome_fixtures_nao_mudanca=' + fixtures_de_nao_mudanca +
    ' controlo_negativo_de_ordem=' + !bate(formas, formas.slice().reverse()));
  console.log(ok ? 'P236_SELFTESTE_OK' : 'P236_SELFTESTE_VERMELHO');
  process.exit(ok ? 0 : 1);
}

// ============================================================ CORRIDA
const argv = process.argv.slice(2);
const flag = (n) => String(argv[argv.indexOf(n) + 1] || '').trim();
const COPIA = flag('--copia');
const SAIDA = flag('--saida');
if (!COPIA || !SAIDA) throw new Error('ABORTA: --copia e --saida sao obrigatorios (a copia vive fora do repo)');
if (resolve(COPIA).startsWith(REPO)) throw new Error('ABORTA: a copia dos bytes servidos nao pode entrar no repo -- ' + COPIA);
if (existsSync(SAIDA)) throw new Error('ABORTA: o registro existe, nao se sobrescreve -- ' + SAIDA);

// (1) o diario de publicacao mais novo, escolhido pelo `em` que ele proprio declara
// Um diario sem `em` nao pode ganhar uma escolha por `em`: fica nomeado em `diarios_sem_em` e sai da corrida,
// em vez de ordenar acima de todos. Medido na corrida sm106f, que leu a pega duma publicacao mais velha: o
// registo escolhido nao tinha o campo e `String(undefined)` e a letra maior dum ordenamento descendente.
const diarios_sem_em = [];
const diarios = readdirSync(join(REPO, 'evidence'))
  .filter((f) => /^p\d+-pos-deploy-.*\.json$/.test(f))
  .map((f) => { try { return { f, r: JSON.parse(readFileSync(join(REPO, 'evidence', f), 'utf8')) }; } catch (e) { return null; } })
  .filter((d) => d && d.r && d.r.url && d.r.conferencia)
  .filter((d) => { if (!d.r.em) { diarios_sem_em.push(d.f); return false; } return true; })
  .sort((a, b) => String(b.r.em).localeCompare(String(a.r.em)));
if (!diarios.length) throw new Error('ABORTA: nenhum diario de publicacao com url+conferencia+em em evidence/ (sem `em`, e onde a escolha nao pode cair) -- ' + JSON.stringify(diarios_sem_em));
const D = diarios[0];
const espera = { md5: D.r.conferencia.shell_md5 || null, bytes: Number(D.r.conferencia.shell_bytes || 0) };
if (!espera.md5 || !espera.bytes) throw new Error('ABORTA: o diario ' + D.f + ' nao declara shell_md5 nem shell_bytes — nada ha para conferir');

// (2) os bytes servidos, conferidos contra a pega do diario ANTES de contar
const t0 = Date.now();
const res = await fetch(D.r.url, { headers: { 'cache-control': 'no-cache' } });
const buf = Buffer.from(await res.arrayBuffer());
const obtido = { http: res.status, bytes: buf.length, md5: md5(buf) };
const texto = buf.toString('utf8');
const tminus = texto.toLowerCase();
writeFileSync(COPIA, buf);

// (3) a proveniencia do censo que ja existe: o registo cujo alvo bate com estes bytes, e o fonte do produtor.
// O produtor tem duas interfaces em disco (uma folha por registo, ou `alvos[]` com varias), por isso a folha se
// normaliza aqui e nao se lembra: um leitor duma so interface escolheria o registo errado por forma de campo.
const folha_de = (r) => (Array.isArray(r.alvos) ? r.alvos : []).concat(r.alvo_md5 ? [{ alvo: r.alvo, alvo_md5: r.alvo_md5, ocorrencias: r.ocorrencias, por_caso: r.por_caso, por_familia: r.por_familia }] : []);
// A ordenacao e pelo `em` que cada registo declara, com `|| ''` antes de comparar: `String(undefined)` da
// `undefined`, que em ordem descendente cai ACIMA de qualquer data e faria o registo mais velho (e o que declara
// um produtor sem extensao) ser lido como o mais novo.
const censos = readdirSync(join(REPO, 'evidence'))
  .filter((f) => /^p235-censo.*\.json$/.test(f))
  .map((f) => { try { const r = JSON.parse(readFileSync(join(REPO, 'evidence', f), 'utf8')); return { f, r, folhas: folha_de(r) }; } catch (e) { return null; } })
  .filter((x) => x && x.r && x.folhas.length)
  .sort((a, b) => String(b.r.em || '').localeCompare(String(a.r.em || '')));
const censo = censos.find((c) => c.folhas.some((a) => a.alvo_md5 === obtido.md5)) || null;
const folha = censo ? censo.folhas.find((a) => a.alvo_md5 === obtido.md5) : null;
// O nome do produtor e lido do proprio registo (`programa`) e tem de resolver em disco: sem censo correspondente
// a estes bytes a porta de proveniencia fica vermelha com a causa, em vez de ler um fonte inventado por mim.
const produtor = censo ? String(censo.r.programa || '') : '';
const caminho_produtor = produtor ? resolve(REPO, produtor) : '';
if (produtor && !existsSync(caminho_produtor)) throw new Error('ABORTA: o registo ' + censo.f + ' declara o produtor "' + produtor + '", que nao resolve em disco -- ' + caminho_produtor);
const fonte_produtor = caminho_produtor ? readFileSync(caminho_produtor) : Buffer.alloc(0);
const pegada_bate = !!censo && !!produtor && censo.r.emissor_md5 === md5(fonte_produtor) && Number(censo.r.emissor_bytes) === fonte_produtor.length;

// (4) as formas do feixe e a superficie dos nomes que ele expoe
const oc_ar = ocorrencias(texto);
const por_forma = {};
const nomes_por_forma = {};
const superficie_do_ar = {};
for (const c of CLASSES_DE_NOME) superficie_do_ar[c] = { nomes: new Set(), ocorrencias: 0 };
for (const i of oc_ar.idx) {
  const t = token_em(texto, i);
  const f = forma_do_feixe(texto, t.a, t.b);
  por_forma[f] = (por_forma[f] || 0) + 1;
  (nomes_por_forma[f] = nomes_por_forma[f] || new Set()).add(t.tok);
  const classe = desmonta_nome(t.tok).classe;
  superficie_do_ar[classe].ocorrencias += 1;
  superficie_do_ar[classe].nomes.add(t.tok);
}
for (const f of FORMAS_AR) if (!por_forma[f]) por_forma[f] = 0;

// (5) os instrumentos
const inst = varrer_fontes(join(REPO, 'scripts'));
const por_clase = {};
const nomes_de_uso = {};
for (const p of inst.pos) {
  por_clase[p.clase] = (por_clase[p.clase] || 0) + 1;
  (nomes_de_uso[p.clase] = nomes_de_uso[p.clase] || new Map()).set(p.nome, (nomes_de_uso[p.clase].get(p.nome) || 0) + 1);
}
for (const c of CLASES_USO) if (!por_clase[c]) por_clase[c] = 0;

// (6) por superficie e por uso: a conta que o dono recebe sao ganchos de pagina sem porta no ar.
// O nome de base de dados, o de host e o de caminho nunca foram porta da pagina, e cont-los entre os que
// rebentam e inflar a cifra que fundamenta uma decisao — foi o que a corrida sm106f fez por duas reguas cegas.
// As tres listas abaixo particionam os nomes usados como SELETOR por (estado, superficie): `alcancavel`,
// `rebentam` (gancho nao alcancavel) e `fora_da_conta` (outra superficie nao alcancavel). A particao é o que o
// portao confere por nomes lidos, nunca por um digito lembrado.
const seletor = nomes_de_uso.SELETOR || new Map();
const GANCHO = CLASSES_DE_NOME[3];
const medido = new Map();
for (const nome of seletor.keys()) {
  const d = desmonta_nome(nome);
  const portas = portas_no_feixe(tminus, nome);
  const gemeo = gemeo_no_feixe(tminus, nome);
  medido.set(nome, { superficie: d.classe, raiz: d.raiz, portas, gemeo, estado: alcance(portas), gemeo_estado: alcance(gemeo) });
}
const rebentam = [];
const fora_da_conta = [];
const alcancavel = new Set();
const por_estado = {};
const por_superficie = {};
for (const c of CLASSES_DE_NOME) por_superficie[c] = { nomes: 0, ocorrencias: 0, alcancavel: 0, rebentam: 0, fora_da_conta: 0 };
for (const [nome, m] of medido) {
  por_estado[m.estado] = (por_estado[m.estado] || 0) + 1;
  const s = por_superficie[m.superficie];
  s.nomes += 1;
  s.ocorrencias += seletor.get(nome);
  if (m.estado === ESTADOS[0]) { alcancavel.add(nome); s.alcancavel += 1; continue; }
  const membros = inst.pos.filter((p) => p.clase === 'SELETOR' && p.nome === nome);
  const folha = {
    nome, superficie: m.superficie, raiz: m.raiz, estado: m.estado, portas_no_ar: m.portas,
    gemeo_no_ar: m.gemeo, gemeo_estado: m.gemeo_estado, posicoes: membros.length,
    coordenadas: membros.map((p) => p.ficheiro + ':' + p.linha + ':' + p.coluna),
  };
  if (m.superficie === GANCHO) { rebentam.push(folha); s.rebentam += 1; } else { fora_da_conta.push(folha); s.fora_da_conta += 1; }
}
for (const e of ESTADOS) if (!por_estado[e]) por_estado[e] = 0;

// Dos que rebentam, o gemeo diz de que volta se trata: alcancavel = a porta migrou para a marca atual e o
// remendo e no seletor do instrumento; so_mencionado = o nome ainda se le nos bytes servidos mas por nenhuma
// porta de pagina; ausente = a porta nao existe com nenhuma das duas marcas. O mapa e preenchido apenas pelo
// loop: se a lista ficar vazia o portao rebate e obriga a declarar a zero, em vez de dar verde por chave
// que eu pus a mao.
const gemeo_por_estado = {};
for (const r of rebentam) gemeo_por_estado[r.gemeo_estado] = (gemeo_por_estado[r.gemeo_estado] || 0) + 1;

// Os baldes de uso: de todos os nomes de gancho que os instrumentos nomeiam, quantos tem pelo menos uma linha
// de SELETOR e quantos so aparecem em prosa, caminho, catalogo ou sem declaracao. A particao le-se dos
// conjuntos medidos; um nome com mais de uma classe sem nunca ter SELETOR cai em `mistos_sem_seletor`, que e o
// sitio honesto para o que a regua nao sabe afirmar — e nao um nome eliminado da conta.
const BALDES_DE_USO = ['com_seletor', 'so_prosa', 'so_caminho', 'so_catalogo', 'so_sem_declaracao', 'mistos_sem_seletor'];
const uso_por_nome = new Map();
for (const p of inst.pos) {
  if (!uso_por_nome.has(p.nome)) uso_por_nome.set(p.nome, new Set());
  uso_por_nome.get(p.nome).add(p.clase);
}
const balde_de = (classes) => (classes.has('SELETOR') ? 'com_seletor'
  : classes.size === 1 && classes.has('PROSA') ? BALDES_DE_USO[1]
    : classes.size === 1 && classes.has('CAMINHO') ? BALDES_DE_USO[2]
      : classes.size === 1 && classes.has('CATALOGO') ? BALDES_DE_USO[3]
        : classes.size === 1 && classes.has('SEM_DECLARACAO') ? BALDES_DE_USO[4]
          : BALDES_DE_USO[5]);
const baldes = {};
for (const b of BALDES_DE_USO) baldes[b] = [];
const baldes_fora = [];
for (const nome of new Set(inst.pos.filter((p) => p.superficie === GANCHO).map((p) => p.nome))) {
  const b = balde_de(uso_por_nome.get(nome));
  if (BALDES_DE_USO.includes(b)) baldes[b].push(nome); else baldes_fora.push(nome + '|' + b);
}

// O lado do ar, na mesma superficie: quantos ganchos de pagina a publicacao ainda expoe, e se algum instrumento
// os nomeia. A identidade e por nome exato do token lido dos dois lados — dois nomes iguais por acaso sao o
// limite declarado desta conta, nao uma prova de que a pagina responde.
const ganchos_no_ar = [...superficie_do_ar[GANCHO].nomes];
const nom_ar = new Set([...Object.values(nomes_por_forma).flatMap((s) => [...s])]);
const nom_inst = new Set(inst.pos.map((p) => p.nome));
const ganchos_no_ar_com_instrumento = ganchos_no_ar.filter((n) => nom_inst.has(n));
const ganchos_no_ar_sem_instrumento = ganchos_no_ar.filter((n) => !nom_inst.has(n));
const ganchos_no_ar_usados_como_seletor = ganchos_no_ar.filter((n) => (uso_por_nome.get(n) || new Set()).has('SELETOR'));
// As duas contas de «sem instrumento» sao eixos diferentes e nao se podem citar pela mesma palavra: a de cima
// so olha os ganchos da pagina que o ar expoe; esta olha todos os nomes do ar, qualquer que seja a superficie.
const nomes_do_ar_sem_instrumento = [...nom_ar].filter((n) => !nom_inst.has(n));
const nomes_de_instrumento_fora_do_ar = [...nom_inst].filter((n) => !nom_ar.has(n));

const coordenadas_reais = rebentam.reduce((s, r) => s + r.coordenadas.length, 0);
const nomes_rebentam = new Set(rebentam.map((r) => r.nome));
const nomes_fora = new Set(fora_da_conta.map((r) => r.nome));
const sem_rasto = [...seletor.keys()].filter((n) => !alcancavel.has(n) && !nomes_rebentam.has(n) && !nomes_fora.has(n));

// A face de reparo, contada pela outra via: que scripts seguram os seletores dos nomes que rebentam. A lista de
// cima sai das folhas (`rebentam[].coordenadas`), esta sai das ocorrencias varridas (`inst.pos`), e por isso a
// soma das duas e um confronto e nao uma re-lectura do mesmo numero. Cada nome de ficheiro tem de resolver em
// disco: um caminho truncado no registo daria uma lista de reparo com um membro que nao existe.
const reparo_por_ficheiro = {};
for (const p of inst.pos) {
  if (p.clase !== 'SELETOR' || !nomes_rebentam.has(p.nome)) continue;
  const b = (reparo_por_ficheiro[p.ficheiro] = reparo_por_ficheiro[p.ficheiro] || { ocorrencias: 0, nomes: new Set() });
  b.ocorrencias += 1;
  b.nomes.add(p.nome);
}
const reparo_seriado = Object.fromEntries(Object.entries(reparo_por_ficheiro)
  .sort((a, b) => b[1].ocorrencias - a[1].ocorrencias || a[0].localeCompare(b[0]))
  .map(([k, v]) => [k, { ocorrencias: v.ocorrencias, nomes: v.nomes.size }]));
const reparo_fora_do_disco = Object.keys(reparo_por_ficheiro).filter((f) => !existsSync(join(REPO, 'scripts', f)));
const reparo_soma = Object.values(reparo_por_ficheiro).reduce((s, v) => s + v.ocorrencias, 0);

// O modelo de renome confrontado com os bytes: um nome antigo que o ar AINDA expoe e um nome o produtor nao
// tocou, logo o meu gemeo tem de o deixar igual. Se o modelo tivesse uma regra a mais que o produtor, o gemeo dum
// nome vivo no ar seria outro nome e a cifra de «porta que migrou» estaria inventada. A unica excecao honesta e
// a do proprio produtor: o dominio que ele protege antes de substituir, lido das constantes dele.
const nome_protegido = renome.constantes.DOM;
const nomes_do_ar_fora_da_protecao = [...nom_ar].filter((n) => !n.includes(nome_protegido) && !nome_protegido.includes(n));
const modelos_inconsistentes = nomes_do_ar_fora_da_protecao.filter((n) => gemeo_de_nome(n) !== n).map((n) => n + '=>' + gemeo_de_nome(n)).sort();

const falhas = [];
const g = (nome, cond, detalhe) => { if (!cond) falhas.push(nome + ': ' + JSON.stringify(detalhe).slice(0, 400)); return { nome, verde: !!cond, detalhe }; };
const portoes = [
  g('a_pega_do_ar_bate_com_a_pega_do_diario_lido_do_disco', res.status === 200 && obtido.md5 === espera.md5 && obtido.bytes === espera.bytes, { diario: D.f, em: D.r.em, url: D.r.url, espera, obtido }),
  g('a_copia_dos_bytes_servidos_fica_fora_do_repo_e_reproduce_os_bytes', !resolve(COPIA).startsWith(REPO) && existsSync(COPIA) && readFileSync(COPIA).length === obtido.bytes, { copia: COPIA, repo: REPO, bytes_da_copia: existsSync(COPIA) ? readFileSync(COPIA).length : null }),
  g('o_censo_anterior_bate_com_estes_bytes_e_a_pegada_do_produtor_bate_com_o_fonte', !!censo && pegada_bate, { registro: censo ? censo.f : null, folha: folha ? folha.alvo : null, produtor_declarado: produtor || null, emissor_md5_no_registro: censo ? censo.r.emissor_md5 : null, emissor_md5_no_fonte: produtor ? md5(fonte_produtor) : null, emissor_bytes_no_registro: censo ? censo.r.emissor_bytes : null, bytes_no_fonte: fonte_produtor.length, censos_lidos: censos.length, alvos_do_mais_novo: censos[0] ? censos[0].folhas.map((a) => String(a.alvo_md5 || '').slice(0, 8)) : null }),
  g('as_duas_enginas_batem_no_feixe_e_em_cada_ficheiro_varrido', oc_ar.batem && inst.batem, { feixe: oc_ar.batem, ficheiros_sem_engine: inst.sem_engine, ficheiros: inst.ficheiros }),
  g('a_contagem_do_feixe_bate_com_a_do_censo_versionado_que_declara_estes_bytes', !!(censo && folha) && oc_ar.total === Number(folha.ocorrencias), { neste_instante: oc_ar.total, no_registro: folha ? folha.ocorrencias : null, registro: censo ? censo.f : null, alvo: folha ? folha.alvo : null }),
  g('a_contagem_nao_e_verde_vazio_o_feixe_tem_ocorrencias', oc_ar.total > 0 && inst.pos.length > 0, { feixe: oc_ar.total, instrumentos: inst.pos.length }),
  g('as_formas_declaradas_imprimem_se_mesmo_a_zero', FORMAS_AR.every((f) => f in por_forma) && Object.keys(por_forma).every((f) => FORMAS_AR.includes(f)), { formas: por_forma, nomes: Object.fromEntries(Object.entries(nomes_por_forma).map(([k, v]) => [k, v.size])) }),
  g('as_classes_de_uso_imprimem_se_mesmo_a_zero', CLASES_USO.every((c) => c in por_clase) && Object.keys(por_clase).every((c) => CLASES_USO.includes(c)), { clases: por_clase, ficheiros_varridos: inst.ficheiros }),
  g('os_tres_estados_de_alcance_imprimem_se_mesmo_a_zero', ESTADOS.every((e) => e in por_estado) && Object.keys(por_estado).every((e) => ESTADOS.includes(e)), { estados: por_estado, nomes_seletor: seletor.size }),
  g('as_superficies_declaradas_imprimem_se_mesmo_a_zero_dos_dois_lados', CLASSES_DE_NOME.every((c) => c in por_superficie) && Object.keys(por_superficie).every((c) => CLASSES_DE_NOME.includes(c)) && CLASSES_DE_NOME.every((c) => c in superficie_do_ar) && Object.keys(superficie_do_ar).every((c) => CLASSES_DE_NOME.includes(c)), {
    instrumentos: Object.fromEntries(Object.entries(por_superficie).map(([k, v]) => [k, v.nomes])),
    ar: Object.fromEntries(Object.entries(superficie_do_ar).map(([k, v]) => [k, v.nomes.size])),
    nomes_fora_da_superficie: baldes_fora,
  }),
  g('a_soma_das_superficies_e_o_conjunto_dos_nomes_seletor', Object.values(por_superficie).reduce((s, v) => s + v.nomes, 0) === medido.size && Object.values(por_superficie).reduce((s, v) => s + v.ocorrencias, 0) === inst.pos.filter((p) => p.clase === 'SELETOR').length, { por_superficie, nomes_seletor: medido.size, ocorrencias_seletor: inst.pos.filter((p) => p.clase === 'SELETOR').length }),
  g('a_contagem_do_ar_por_superficie_bate_com_as_ocorrencias_do_feixe', Object.values(superficie_do_ar).reduce((s, v) => s + v.ocorrencias, 0) === oc_ar.total, { por_superficie: Object.fromEntries(Object.entries(superficie_do_ar).map(([k, v]) => [k, v.ocorrencias])), ocorrencias_no_ar: oc_ar.total }),
  g('a_classe_de_seletores_tem_membros_para_nao_ser_verde_vazio', por_clase.SELETOR > 0, { seletor: por_clase.SELETOR, nomes: seletor.size }),
  g('a_lista_que_rebenta_so_tem_nomes_cuja_superficie_lida_do_nome_e_gancho', rebentam.every((r) => desmonta_nome(r.nome).classe === GANCHO && r.superficie === GANCHO) && fora_da_conta.every((r) => desmonta_nome(r.nome).classe !== GANCHO && r.superficie !== GANCHO), { rebentam: rebentam.length, fora_da_conta: fora_da_conta.length, por_classe_de_fora: Object.fromEntries(CLASSES_DE_NOME.filter((c) => c !== GANCHO).map((c) => [c, fora_da_conta.filter((r) => r.superficie === c).length])) }),
  g('o_estado_de_cada_membro_bate_com_as_portas_que_o_registo_carrega', rebentam.every((r) => PORTAS_AR.every((k) => k in r.portas_no_ar && k in r.gemeo_no_ar) && alcance(r.portas_no_ar) === r.estado && alcance(r.gemeo_no_ar) === r.gemeo_estado), { membros: rebentam.length, divergentes: rebentam.filter((r) => alcance(r.portas_no_ar) !== r.estado).map((r) => r.nome) }),
  g('os_tres_estados_do_gemeo_dos_que_rebentam_imprimem_se_mesmo_a_zero', ESTADOS.every((e) => e in gemeo_por_estado) && Object.keys(gemeo_por_estado).every((e) => ESTADOS.includes(e)), { gemeo_por_estado, membros: rebentam.length }),
  g('cada_nome_que_rebenta_tem_as_portas_lidas_e_uma_coordenada_por_ocorrencia', rebentam.every((r) => PORTAS_AR.every((k) => k in r.portas_no_ar) && Object.keys(r.portas_no_ar).length === PORTAS_AR.length && Object.keys(r.gemeo_no_ar).length === PORTAS_AR.length && CLASSES_DE_NOME.includes(r.superficie) && ESTADOS.includes(r.estado) && r.raiz.length > 0 && r.posicoes > 0 && r.coordenadas.length === r.posicoes && r.coordenadas.every((u) => /:\d+:\d+$/.test(u))), { membros: rebentam.length, sem_coordenada: rebentam.filter((r) => r.coordenadas.length !== r.posicoes).map((r) => r.nome) }),
  g('todo_nome_usado_como_seletor_cai_uma_unicavez_nas_tres_listas_e_nenhum_fica_sem_rasto', sem_rasto.length === 0 && alcancavel.size + rebentam.length + fora_da_conta.length === medido.size && [rebentam, fora_da_conta].every((l) => l.every((r) => !alcancavel.has(r.nome))) && !rebentam.some((r) => nomes_fora.has(r.nome)), { nomes_seletor: medido.size, alcancavel: alcancavel.size, rebentam: rebentam.length, fora_da_conta: fora_da_conta.length, sem_rasto }),
  g('as_coordenadas_lidas_batem_com_as_ocorrencias_de_seletor_dos_nomes_que_rebentam', coordenadas_reais === inst.pos.filter((p) => p.clase === 'SELETOR' && nomes_rebentam.has(p.nome)).length, { coordenadas_lidas: coordenadas_reais, nomes_que_rebentam: rebentam.length, nomes_alcancaveis: alcancavel.size, nomes_fora_da_conta: fora_da_conta.length }),
  g('os_baldes_de_uso_dos_ganchos_imprimem_se_e_nenhum_nome_fica_fora_dos_declarados', BALDES_DE_USO.every((b) => Array.isArray(baldes[b])) && baldes_fora.length === 0, { baldes: Object.fromEntries(BALDES_DE_USO.map((b) => [b, baldes[b].length])), fora: baldes_fora.slice(0, 8) }),
  g('o_balde_dos_que_tem_seletor_bate_com_a_superficie_contada_pela_outra_via', baldes.com_seletor.length === por_superficie[GANCHO].nomes, { pelo_balde: baldes.com_seletor.length, pela_superficie: por_superficie[GANCHO].nomes }),
  g('os_ganchos_do_ar_tem_a_superficie_relida_do_nome_e_nao_so_do_campo', ganchos_no_ar.every((n) => desmonta_nome(n).classe === GANCHO) && ganchos_no_ar_usados_como_seletor.every((n) => ganchos_no_ar.includes(n)), { no_ar: ganchos_no_ar.length, sem_instrumento: ganchos_no_ar_sem_instrumento.length, com_instrumento: ganchos_no_ar_com_instrumento.length, usados_como_seletor: ganchos_no_ar_usados_como_seletor.length }),
  g('nenhum_nome_das_tres_listas_cruzadas_fora_do_censo_que_o_produz', rebentam.every((r) => seletor.has(r.nome)) && nomes_do_ar_sem_instrumento.every((n) => nom_ar.has(n) && !nom_inst.has(n)) && nomes_de_instrumento_fora_do_ar.every((n) => nom_inst.has(n) && !nom_ar.has(n)), { ar_sem_instrumento: nomes_do_ar_sem_instrumento.length, instrumentos_fora_do_ar: nomes_de_instrumento_fora_do_ar.length, rebentam: rebentam.length, nomes_do_ar: nom_ar.size, nomes_do_instrumento: nom_inst.size }),
  g('os_ficheiros_da_lista_de_reparo_resolvem_em_disco', reparo_fora_do_disco.length === 0, { scripts: Object.keys(reparo_por_ficheiro).length, fora_do_disco: reparo_fora_do_disco.slice(0, 8) }),
  g('a_lista_de_reparo_tem_membros_para_nao_ser_verde_vazio', Object.keys(reparo_por_ficheiro).length > 0 && reparo_soma > 0, { scripts: Object.keys(reparo_por_ficheiro).length, ocorrencias: reparo_soma }),
  g('a_lista_de_reparo_pela_via_das_ocorrencias_bate_com_as_coordenadas_lidas_nas_folhas', reparo_soma === coordenadas_reais, { pela_via_das_ocorrencias: reparo_soma, pelas_folhas: coordenadas_reais, scripts: Object.keys(reparo_por_ficheiro).length }),
  g('o_modelo_de_renome_lido_do_produtor_deixa_intactos_os_nomes_que_o_ar_ainda_expoem', modelos_inconsistentes.length === 0 && nomes_do_ar_fora_da_protecao.length > 0, { nomes_do_ar_fora_da_protecao: nomes_do_ar_fora_da_protecao.length, modelos_inconsistentes: modelos_inconsistentes.slice(0, 8), fases: renome.regras.map((r) => r.fase) }),
];
const total_ok = portoes.length - falhas.length;

const emissor = readFileSync(fileURLToPath(import.meta.url), 'utf8');
const reg = {
  programa: 'scripts/p236-ganchos-do-ar-contra-os-instrumentos.mjs',
  em: new Date().toISOString(),
  dur_ms: Date.now() - t0,
  emissor_bytes: Buffer.byteLength(emissor, 'utf8'),
  emissor_md5: md5(Buffer.from(emissor, 'utf8')),
  ar: { diario_lido: D.f, diario_em: D.r.em, url: D.r.url, espera, ...obtido, copia: COPIA, ocorrencias: oc_ar.total, engines_batem: oc_ar.batem, por_forma, nomes_por_forma: Object.fromEntries(Object.entries(nomes_por_forma).map(([k, v]) => [k, [...v].sort()])), por_superficie: Object.fromEntries(CLASSES_DE_NOME.map((c) => [c, { ocorrencias: superficie_do_ar[c].ocorrencias, nomes: superficie_do_ar[c].nomes.size }])), ganchos_da_pagina_no_ar: ganchos_no_ar.sort(), ganchos_da_pagina_no_ar_sem_instrumento: ganchos_no_ar_sem_instrumento.sort(), ganchos_da_pagina_no_ar_usados_como_seletor: ganchos_no_ar_usados_como_seletor.sort() },
  censo_anterior: censo && folha ? { registro: censo.f, em: censo.r.em || null, programa_declarado: produtor, emissor_md5: censo.r.emissor_md5, emissor_bytes_no_registro: censo.r.emissor_bytes, bytes_no_fonte: fonte_produtor.length, alvo: folha.alvo, alvo_bytes: folha.alvo_bytes, ocorrencias: folha.ocorrencias, por_caso: folha.por_caso || null, familias: folha.por_familia || null } : null,
  instrumentos: { pasta: 'scripts', ficheiros: inst.ficheiros, engines_batem: inst.batem, ocorrencias: inst.pos.length, por_clase, por_estado, por_superficie, baldes_de_uso: Object.fromEntries(BALDES_DE_USO.map((b) => [b, baldes[b].sort()])), nomes_fora_dos_baldes: baldes_fora, diarios_de_publicacao_sem_em: diarios_sem_em, coordenadas_lidas: coordenadas_reais, nomes_por_clase: Object.fromEntries(Object.entries(nomes_de_uso).map(([k, v]) => [k, Object.fromEntries(v)])) },
  classe_que_rebenta: rebentam,
  reparo_por_ficheiro: reparo_seriado,
  modelo_de_renome: {
    produtor: PRODUTOR_RENOME,
    produtor_bytes: Buffer.byteLength(fonte_produtor_renome, 'utf8'),
    produtor_md5: md5(Buffer.from(fonte_produtor_renome, 'utf8')),
    fases_lidas: renome.regras.map((r) => r.fase),
    padroes_lidos: renome.regras.map((r) => r.fase + ':' + r.padrao.source),
    nomes_do_ar_fora_da_protecao: nomes_do_ar_fora_da_protecao.length,
    modelos_inconsistentes,
  },
  rebentam_por_estado_do_gemeo: gemeo_por_estado,
  nomes_fora_da_conta: fora_da_conta,
  nomes_do_ar_sem_instrumento,
  nomes_de_instrumento_fora_do_ar,
  vocabularios: { formas: FORMAS_AR, clases_de_uso: CLASES_USO, superficies: CLASSES_DE_NOME, portas_de_alcance: PORTAS_AR, estados: ESTADOS, baldes: BALDES_DE_USO },
  portoes,
  total: { ok: total_ok, falha: falhas.length },
  o_que_prova: 'os bytes servidos da publicacao mais nova (identidade provada contra o diario lido do disco antes de contar), contados por duas engines e divididos por FORMA lida do byte ao redor do token, por SUPERFICIE lida do nome e por CLASE de linha, com ficheiro:linha:coluna por ocorrencia; a conta que rebenta sao os nomes de superficie `gancho_da_pagina` usados como SELETOR por algum script cujo alcance no ar nao e `alcancavel`, cada um com as seis portas lidas e o gemeo da marca atual conferido no mesmo feixe, e o agregado por estado desse gemeo diz quantos desses seletores apontam para uma porta que migrou de marca em vez de ter desaparecido; a face de reparo e a lista dos scripts onde esses seletores vivem, contada pela via das ocorrencias e confrontada com as folhas; e o inverso do pedido — quantos ganchos da pagina o ar ainda expoe e quais tem instrumento por nome',
  o_que_NAO_prova: 'que a pagina funcione no browser (nada foi tocado), que um nome fora de forma seja inofensivo, que as tres taxonomias (forma, clase de linha, superficie) somem o mesmo numero entre si — cada uma conta um eixo diferente sobre os mesmos bytes —, que a identidade de nome entre ar e instrumento seja identidade de porta aberta, nem que estes bytes sejam os de amanha: cada numero vale no instante em que a corrida o leu',
  veredito: falhas.length === 0 ? 'P236_GANCHOS_OK' : 'P236_GANCHOS_VERMELHO',
};
writeFileSync(SAIDA, JSON.stringify(reg, null, 2) + '\n', 'utf8');
console.log('AR ' + obtido.http + '/' + obtido.bytes + 'B md5=' + obtido.md5.slice(0, 8) + ' igual_ao_diario=' + (obtido.md5 === espera.md5) + ' diario=' + D.f + ' em=' + D.r.em);
console.log('OCORRENCIAS_NO_AR=' + oc_ar.total + ' engines_batem=' + oc_ar.batem + ' censo_anterior=' + (censo && folha ? censo.f + '/' + folha.ocorrencias : 'nenhum'));
for (const f of FORMAS_AR) console.log('  FORMA ' + f + ' = ' + por_forma[f] + ' nomes=' + (nomes_por_forma[f] ? nomes_por_forma[f].size : 0));
for (const c of CLASSES_DE_NOME) console.log('  SUPERFICIE_NO_AR ' + c + ' = ' + superficie_do_ar[c].ocorrencias + ' nomes=' + superficie_do_ar[c].nomes.size);
console.log('GANCHOS_DA_PAGINA_NO_AR=' + ganchos_no_ar.length + ' com_instrumento=' + ganchos_no_ar_com_instrumento.length + ' sem_instrumento=' + ganchos_no_ar_sem_instrumento.length + ' usados_como_seletor=' + ganchos_no_ar_usados_como_seletor.length);
console.log('INSTRUMENTOS ficheiros=' + inst.ficheiros + ' ocorrencias=' + inst.pos.length + ' engines_batem=' + inst.batem);
for (const c of CLASES_USO) console.log('  CLASE ' + c + ' = ' + por_clase[c] + ' nomes=' + (nomes_de_uso[c] ? nomes_de_uso[c].size : 0));
for (const c of CLASSES_DE_NOME) console.log('  SUPERFICIE_SELETOR ' + c + ' = ' + por_superficie[c].ocorrencias + ' nomes=' + por_superficie[c].nomes + ' alcancavel=' + por_superficie[c].alcancavel + ' rebentam=' + por_superficie[c].rebentam + ' fora_da_conta=' + por_superficie[c].fora_da_conta);
for (const b of BALDES_DE_USO) console.log('  BALDE ' + b + ' = ' + baldes[b].length);
for (const e of ESTADOS) console.log('  ESTADO ' + e + ' = ' + por_estado[e]);
console.log('CLASSE_QUE_REBENTA=' + rebentam.length + ' nomes com coordenadas_lidas=' + coordenadas_reais + ' (ganchos da pagina, uma coordenada por ocorrencia, nao uma por nome)');
console.log('FORA_DA_CONTA=' + fora_da_conta.length + ' por_superficie=' + JSON.stringify(Object.fromEntries(CLASSES_DE_NOME.filter((c) => c !== GANCHO).map((c) => [c, por_superficie[c].fora_da_conta]))));
console.log('REBENTAM_POR_GEMEO=' + JSON.stringify(gemeo_por_estado) + ' (alcancavel=porta migrou para a marca atual, so_mencionado=nome nos bytes sem porta de pagina, ausente=porta inexistente nas duas marcas)');
console.log('REPARO scripts=' + Object.keys(reparo_seriado).length + ' ocorrencias=' + reparo_soma + ' (a mesma conta pela via das folhas: coordenadas_lidas=' + coordenadas_reais + ')');
for (const [f, v] of Object.entries(reparo_seriado).slice(0, 14)) console.log('  REPARO ' + f + ' nomes=' + v.nomes + ' ocorrencias=' + v.ocorrencias);
console.log('MODELO_DE_RENOME produtor=' + PRODUTOR_RENOME + ' md5=' + md5(Buffer.from(fonte_produtor_renome, 'utf8')).slice(0, 8) + ' fases=' + renome.regras.map((r) => r.fase).join(',') + ' nomes_do_ar_fora_da_protecao=' + nomes_do_ar_fora_da_protecao.length + ' modelos_inconsistentes=' + modelos_inconsistentes.length);
for (const r of rebentam.slice(0, 25)) console.log('  REBENTA ' + r.nome + ' estado=' + r.estado + ' posicoes=' + r.posicoes + ' gemeo_estado=' + r.gemeo_estado + ' usos=' + r.coordenadas.slice(0, 4).join(','));
console.log('NOMES_DO_AR_SEM_INSTRUMENTO_TODAS_AS_SUPERFICIES=' + nomes_do_ar_sem_instrumento.length + ' NOMES_DE_INSTRUMENTO_FORA_DO_AR=' + nomes_de_instrumento_fora_do_ar.length);
for (const n of nomes_do_ar_sem_instrumento.slice(0, 15)) console.log('  NOME_DO_AR_SEM_INSTRUMENTO ' + n);
for (const n of nomes_de_instrumento_fora_do_ar.slice(0, 15)) console.log('  INSTRUMENTO_FORA_DO_AR ' + n);
for (const p of portoes) console.log((p.verde ? 'portao ' : 'FALTA ') + p.nome + ' = ' + JSON.stringify(p.detalhe).slice(0, 240));
console.log('registro=' + SAIDA);
console.log(falhas.length === 0 ? 'P236_GANCHOS_OK ' + total_ok + '/' + falhas.length : 'P236_GANCHOS_VERMELHO ' + total_ok + '/' + falhas.length);
process.exit(falhas.length === 0 ? 0 : 1);
