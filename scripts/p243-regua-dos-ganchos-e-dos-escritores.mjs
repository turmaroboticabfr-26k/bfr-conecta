#!/usr/bin/env node
// P243 — REGUA DOS GANCHOS DO CORPO E DOS ESCRITORES PERIODICOS DUM FEIXE (30/11).
//
// Existe porque as tres linhas cujo remendo e de pacote (PEN-01, PEN-18, PEN-19) se fecham por contagem,
// e nenhuma peca versionada contava hoje os dois eixos no mesmo registo: p136 conta ganchos do ar (janela de
// 800 entre construtor e observe) e a contagem dos escritores periodicos vivia num registo de 18/11.
//
// Modo ar: --ancora=<registo p211> prova a identidade ANTES de contar e ABORTA se divergir (regra da casa).
// Modo candidata: --espera-divergente-de=<registo> exige que o feixe medido NAO seja o do ar, porque contar
//   o produto como se fosse o ar diria o contrario do que ele e.
//
// Uma clausula por eixo. As classes imprimem-se mesmo quando vazias. As posicoes sao por ocorrencia, nao por
// agulha (regra do p173/p169). O periodo do setInterval le-se por varredura de parentesis equilibrados, sem
// janela: sem periodo literal a classe e `periodo_expressao` ou `periodo_nao_lido`, nunca zero silencioso.
//
// Regras: 0 deploy, 0 publicacao, 0 DDL, 0 escrita no banco, 0 mint. Leitura do feixe e escrita de um registo
// em evidence/. Aborta se o registo existe — nunca por cima.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const REPO = 'C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta';
const PECA = 'scripts/p243-regua-dos-ganchos-e-dos-escritores.mjs';

const argv = process.argv.slice(2);
const flag = (nome) => {
  const achado = argv.find((a) => a.startsWith('--' + nome + '='));
  return achado ? achado.slice(nome.length + 3) : '';
};
const ALVO = flag('alvo');
const SUF = flag('sufixo');
const ANCORA = flag('ancora');
const DIVERGE = flag('espera-divergente-de');
// A janela de emparelhamento construtor -> `.observe(` nao e minha: e a do produtor da cifra citada no
// ledger (p136, `JANELA_OBS`). Re-dactilografar o numero seria a quinta instancia de «mencao de origem nao
// e origem» (regra do §SM.35), por isso leio-o do ficheiro do produtor e ABORTO se nao o ler. Define-se
// antes do selfteste porque o fixture da aula acima da janela e construido com ela, nao a memoria.
const PECA_DA_JANELA = 'scripts/p136-varre-cifras-do-ledger-no-ar.mjs';
const fonte_da_janela = (() => {
  const fonte = readFileSync(join(REPO, PECA_DA_JANELA), 'utf8');
  const m = /^const JANELA_OBS = (\d+);$/m.exec(fonte);
  if (!m) throw new Error('ABORTA: nao li JANELA_OBS em ' + PECA_DA_JANELA + ' — a janela deixaria de ter origem');
  return { peca: PECA_DA_JANELA, linha: fonte.slice(0, m.index).split('\n').length, literal: m[0], valor: Number(m[1]) };
})();
const JANELA_PRODUTOR = fonte_da_janela.valor;
// O RM-4.1 e o relatorio final citam «14 sobre appShell» desde 12/11 e nenhuma peca jamais imprimiu esse
// numero. O pino e um id de elemento do proprio feixe, nao a regra de ninguem, por isso declara-se aqui e o
// fixture F16 prova que as DUAS predicas (alvo igual e alvo que contem) se distinguem: com uma so das duas
// o numero do ledger nao se podia confrontar.
const PINO_APP_SHELL = 'appShell';
// As duas regex que a regua do produtor usa leem-se dos ficheiros onde vivem, com as flags: a reconciliacao
// so vale se for A regua de la, nao uma copia minha. Falhar a leitura e abortar, nunca inventar o literal.
const PECA_DO_CONSTRUTOR = 'scripts/sm22-varre-vivo-pen.mjs';
const PECA_DO_ALVO = PECA_DA_JANELA;
const regex_lidas = (() => {
  const velha = readFileSync(join(REPO, PECA_DO_CONSTRUTOR), 'utf8');
  const m = /^  pen18_MutationObserver: (\/.*?\/[a-z]*),$/m.exec(velha);
  if (!m) throw new Error('ABORTA: nao li pen18_MutationObserver em ' + PECA_DO_CONSTRUTOR + ' — a reconciliacao ficaria sem origem');
  const corpo = /^\/([\s\S]*)\/([a-z]*)$/.exec(m[1]);
  if (!corpo) throw new Error('ABORTA: literal de regex nao reconhecido em pen18_MutationObserver: ' + m[1]);
  if (!corpo[2].includes('g')) throw new Error('ABORTA: a predica do construtor nao tem a flag g: ' + m[1]);
  const p136 = readFileSync(join(REPO, PECA_DO_ALVO), 'utf8');
  const a = /^const PAR_A_LADO = (\/.*\/);$/m.exec(p136);
  if (!a) throw new Error('ABORTA: nao li PAR_A_LADO em ' + PECA_DO_ALVO + ' — o alvo do produtor ficaria sem origem');
  const alvo = /^\/([\s\S]*)\/([a-z]*)$/.exec(a[1]);
  if (!alvo) throw new Error('ABORTA: literal de regex nao reconhecido em PAR_A_LADO: ' + a[1]);
  return {
    construtor: { origem: PECA_DO_CONSTRUTOR, linha: velha.slice(0, m.index).split('\n').length, literal: m[1], corpo: corpo[1], flags: corpo[2] },
    alvo: { origem: PECA_DO_ALVO, linha: p136.slice(0, a.index).split('\n').length, literal: a[1], corpo: alvo[1], flags: alvo[2] },
  };
})();
if (argv.includes('--selfteste')) {
  const r = selfteste();
  console.log(JSON.stringify(r, null, 1));
  process.exit(r.veredito === 'P243_SELFTESTE_OK' ? 0 : 1);
}
for (const [nome, valor] of [['--alvo', ALVO], ['--sufixo', SUF]]) {
  if (!valor) throw new Error('ABORTA: falta ' + nome + ' — a peca nao escolhe alvo nem sufixo por default');
}

if (!/^[a-z0-9]{2,12}$/.test(SUF)) throw new Error('ABORTA: sufixo com forma inesperada: ' + SUF);
if (!ALVO.includes('index.html')) throw new Error('ABORTA: --alvo nao e um index.html: ' + ALVO);
if (ANCORA && DIVERGE) throw new Error('ABORTA: os dois modos de identidade sao exclusivos — escolha um');
const OUT = join(REPO, 'evidence/p243-ganchos-e-escritores-' + SUF + '.json');
if (existsSync(OUT)) throw new Error('ABORTA: ' + OUT + ' existe — use outro sufixo, nunca por cima');

const md5 = (b) => createHash('md5').update(Buffer.isBuffer(b) ? b : Buffer.from(String(b))).digest('hex');

// ---------------------------------------------------------------- varreduras
function balanco(texto, abre) {
  // devolve o indice do parentesis que fecha o que abre em `abre`, ou -1; respeia aspas e templates
  let profundidade = 0;
  let i = abre;
  let cita = '';
  for (; i < texto.length; i++) {
    const c = texto[i];
    if (cita) {
      if (c === '\\') { i++; continue; }
      if (c === cita) cita = '';
      continue;
    }
    if (c === '"' || c === "'" || c === '`') { cita = c; continue; }
    if (c === '(' || c === '[' || c === '{') profundidade++;
    else if (c === ')' || c === ']' || c === '}') {
      profundidade--;
      if (profundidade === 0) return i;
    }
  }
  return -1;
}

function argsTop(nivel, texto, abre, fecha) {
  const dentro = texto.slice(abre + 1, fecha);
  const saida = [];
  let profundidade = 0;
  let cita = '';
  let inicio = 0;
  for (let i = 0; i < dentro.length; i++) {
    const c = dentro[i];
    if (cita) {
      if (c === '\\') { i++; continue; }
      if (c === cita) cita = '';
      continue;
    }
    if (c === '"' || c === "'" || c === '`') { cita = c; continue; }
    if (c === '(' || c === '[' || c === '{') profundidade++;
    else if (c === ')' || c === ']' || c === '}') profundidade--;
    else if (c === ',' && profundidade === 0) { saida.push(dentro.slice(inicio, i)); inicio = i + 1; }
  }
  saida.push(dentro.slice(inicio));
  return nivel ? saida.map((a) => a.trim()) : dentro;
}

function linhaDas(texto, pos) { return texto.slice(0, pos).split('\n').length; }

function regua_do_produtor(texto) {
  // Reproduz a regua do p136 sobre os MESMOS bytes: posicoes do literal lido do sm22 e alvo pelo PAR_A_LADO
  // do p136, medidos a partir da POSICAO DO CONSTRUTOR (nao do parentesis que o fecha, como faz esta peca).
  const re = new RegExp(regex_lidas.construtor.corpo, regex_lidas.construtor.flags);
  const par = new RegExp(regex_lidas.alvo.corpo, regex_lidas.alvo.flags);
  const saida = [];
  let m;
  while ((m = re.exec(texto)) !== null) {
    const p = m.index;
    const i = texto.indexOf('.observe(', p);
    const intervalo = i === -1 ? null : i - p;
    let alvo;
    let o = null;
    if (i === -1) alvo = 'SEM_OBSERVE';
    else if (intervalo > JANELA_PRODUTOR) alvo = 'ACIMA_DA_JANELA';
    else { o = par.exec(texto.slice(p, p + JANELA_PRODUTOR)); alvo = o ? o[1] : 'OBSERVE_SEM_ALVO_IDENTIFICAVEL'; }
    // `pos_lida_do_produtor` e onde a regex do produtor REALMENTE casou: o PAR_A_LADO salta um `.observe(`
    // cujo inicio nao pertence a classe de caracteres dele, pelo que o alvo pode vir de outra chamada.
    saida.push({ pos: p, linha: linhaDas(texto, p), alvo, intervalo, pos_lida_do_produtor: o ? p + o.index : null });
  }
  return saida;
}

function ganchos(texto) {
  const construtores = [];
  const ocurrencias = [];
  let idx = -1;
  while ((idx = texto.indexOf('new MutationObserver', idx + 1)) !== -1) {
    const abre = texto.indexOf('(', idx);
    const fecha = abre < 0 ? -1 : balanco(texto, abre);
    const depois = fecha < 0 ? -1 : texto.indexOf('.observe', fecha);
    const janela = depois < 0 ? -1 : Math.min(4000, texto.length - depois);
    const trecho = depois < 0 ? '' : texto.slice(depois, depois + (janela < 0 ? 0 : janela));
    const m = /\.observe\(\s*([^,]+?)\s*,\s*(\{[^}]*\})/.exec(trecho);
    const alvo = m ? m[1].trim() : '';
    const opcoes = m ? m[2].replace(/\s+/g, '') : '';
    construtores.push({
      pos: idx,
      linha: linhaDas(texto, idx),
      tem_observe: depois >= 0,
      fecha: fecha < 0 ? null : fecha,
      pos_do_observe: depois < 0 ? null : depois,
      // Nao basta o indice literal do primeiro `.observe(`: a minha regex salta as chamadas sem a forma
      // `alvo, {…}` e pode casar mais tarde no trecho. As duas origens vivem no registo para a divergencia
      // ter causa nomeavel, e nao apenas um numero de diferenca.
      pos_lida_da_peca: (depois < 0 || !m) ? null : depois + m.index,
      distancia_observe: (depois < 0 || fecha < 0) ? null : depois - fecha,
      alvo,
      assinatura: alvo ? alvo + '|' + opcoes : '',
    });
  }
  let j = -1;
  while ((j = texto.indexOf('.observe(', j + 1)) !== -1) {
    ocurrencias.push({ pos: j, linha: linhaDas(texto, j) });
  }
  const doCorpo = construtores.filter((c) => c.alvo === 'document.body');
  const assinaturas = new Map();
  for (const c of doCorpo) {
    const reg = assinaturas.get(c.assinatura) || { contagem: 0, linhas: [] };
    reg.contagem += 1;
    reg.linhas.push(c.linha);
    assinaturas.set(c.assinatura, reg);
  }
  const fora = construtores.filter((c) => c.alvo && c.alvo !== 'document.body');
  const produtor = regua_do_produtor(texto);
  const posDoProdutor = new Map(produtor.map((o) => [o.pos, o]));
  const posDaPeca = new Map(construtores.map((c) => [c.pos, c]));
  const todas = new Set([...posDoProdutor.keys(), ...posDaPeca.keys()]);
  const classes = { mesmo_alvo: 0, alvo_diferente: 0, so_na_peca: 0, so_no_produtor: 0 };
  // Duas causas distintas de divergencia, cada uma com fixture próprio: as regex casam chamadas `.observe(`
  // DIFERENTES (salto para a frente) ou a MESMA chamada com extensoes diferentes (classe de caracteres do
  // produtor contra virgula-antes-de-chaveta desta peca). Sem as duas, a causa ficaria assumida.
  const classes_de_causa = { pareamento_em_observe_diferente: 0, mesmo_observe_vocabulario_diferente: 0, causa_nao_classificada: 0 };
  const divergentes = [];
  for (const p of todas) {
    const a = posDoProdutor.get(p);
    const b = posDaPeca.get(p);
    if (!a) { classes.so_na_peca++; divergentes.push({ pos: p, linha: b.linha, classe: 'so_na_peca', alvo_da_peca: b.alvo || 'SEM_ALVO_LIDO', alvo_do_produtor: null }); continue; }
    if (!b) { classes.so_no_produtor++; divergentes.push({ pos: p, linha: a.linha, classe: 'so_no_produtor', alvo_da_peca: null, alvo_do_produtor: a.alvo }); continue; }
    const alvoDaPeca = b.alvo || 'SEM_ALVO_LIDO';
    if (alvoDaPeca === a.alvo) classes.mesmo_alvo++;
    else {
      classes.alvo_diferente++;
      // Uma régua só de posicoes absolutas: o par de cada regua e onde a SUA regex casou, nao o indice
      // literal do primeiro `.observe(`. Comparar o intervalo do produtor (medido do inicio do construtor)
      // com a distancia da peca (medida da fecha) sao duas origens diferentes e nao tem positivo.
      const pos_do_observe_do_produtor = a.intervalo === null ? null : p + a.intervalo;
      const pos_lida = a.pos_lida_do_produtor;
      const pos_lida_peca = b.pos_lida_da_peca;
      let causa = 'causa_nao_classificada';
      if (pos_lida !== null && pos_lida_peca !== null) {
        causa = pos_lida === pos_lida_peca ? 'mesmo_observe_vocabulario_diferente' : 'pareamento_em_observe_diferente';
      }
      classes_de_causa[causa]++;
      const interior = pos_do_observe_do_produtor !== null && b.fecha !== null && pos_do_observe_do_produtor < b.fecha;
      divergentes.push({ pos: p, linha: a.linha, classe: 'alvo_diferente', causa, alvo_da_peca: alvoDaPeca, alvo_do_produtor: a.alvo, intervalo_do_produtor: a.intervalo, distancia_da_peca: b.distancia_observe, pos_do_observe_do_produtor, pos_da_fecha_do_construtor: b.fecha, pos_do_observe_da_peca: b.pos_do_observe, pos_lida_do_produtor: pos_lida, pos_lida_da_peca: pos_lida_peca, produtor_emparelhou_dentro_do_callback: interior });
    }
  }
  const bodyDoProdutor = produtor.filter((o) => o.alvo === 'document.body').length;
  const posDivergentes = new Set(divergentes.map((d) => d.pos));
  // O delta das duas contagens do body tem de ser EXPLICADO pelos sitios nomeados, nao por aritmetica minha:
  // cada divergencia em que uma das duas reguas le `document.body` e a outra nao e um voto +/-1.
  const votos = divergentes.filter((d) => d.alvo_da_peca === 'document.body' ? d.alvo_do_produtor !== 'document.body' : d.alvo_do_produtor === 'document.body');
  const a_peca_a_mais = votos.filter((d) => d.alvo_da_peca === 'document.body');
  const o_produtor_a_mais = votos.filter((d) => d.alvo_do_produtor === 'document.body');
  const lidas = construtores.filter((c) => c.distancia_observe !== null).map((c) => c.distancia_observe).sort((a, b) => a - b);
  const doBodyComDistancia = doCorpo.filter((c) => c.distancia_observe !== null);
  const doCorpoCondicional = construtores.filter((c) => c.alvo.includes('document.body') && c.alvo !== 'document.body');
  // Histograma por alvo EXATO sobre os construtores cujo alvo foi lido: e a unica forma de o ledger poder
  // citar uma sub-contagem sem eu a contar a mao. Sites sem alvo lido ficam fora daqui e vivem em
  // `alvo_nao_lido`, porque um cesto de residuo dentro do histograma faria a soma bater por construcao.
  const porAlvo = new Map();
  for (const c of construtores) {
    if (!c.alvo) continue;
    const e = porAlvo.get(c.alvo) || { contagem: 0, linhas: [] };
    e.contagem += 1;
    e.linhas.push(c.linha);
    porAlvo.set(c.alvo, e);
  }
  const pinoExato = construtores.filter((c) => c.alvo === PINO_APP_SHELL);
  const pinoToken = construtores.filter((c) => c.alvo.includes(PINO_APP_SHELL));
  const acima = doBodyComDistancia.filter((c) => c.distancia_observe > JANELA_PRODUTOR);
  return {
    construtores: construtores.length,
    linhas_dos_construtores: construtores.map((c) => c.linha),
    observe_chamadas: ocurrencias.length,
    construtores_sem_observe: construtores.filter((c) => !c.tem_observe).map((c) => c.linha),
    sobre_document_body: doCorpo.length,
    janela_de_emparelhamento: { origem: fonte_da_janela.peca, linha: fonte_da_janela.linha, valor: JANELA_PRODUTOR },
    distancias_das_assinaturas_do_body: doCorpo.map((c) => ({ linha: c.linha, distancia: c.distancia_observe, assinatura: c.assinatura })).sort((a, b) => (b.distancia ?? -1) - (a.distancia ?? -1)),
    dentro_da_janela_do_body: doBodyComDistancia.length - acima.length,
    acima_da_janela_do_body: acima.length,
    linhas_acima_da_janela_do_body: acima.map((c) => ({ linha: c.linha, distancia: c.distancia_observe })),
    body_sem_distancia_lida: doCorpo.length - doBodyComDistancia.length,
    estatisticas_das_distancias: {
      n: lidas.length,
      min: lidas[0] ?? null,
      mediana: lidas.length ? lidas[Math.floor(lidas.length / 2)] : null,
      p90: lidas.length ? lidas[Math.floor(lidas.length * 0.9)] : null,
      max: lidas[lidas.length - 1] ?? null,
      sem_distancia_lida: construtores.length - lidas.length,
    },
    assinaturas_do_body: [...assinaturas.entries()].map(([k, v]) => ({ assinatura: k, contagem: v.contagem, linhas: v.linhas })).sort((a, b) => b.contagem - a.contagem),
    observadores_distintos_do_body_se_partilhado: assinaturas.size,
    outros_alvos: fora.map((c) => ({ linha: c.linha, alvo: c.alvo })),
    alvo_nao_lido: construtores.filter((c) => !c.alvo).map((c) => c.linha),
    alvos_agregados: [...porAlvo.entries()].map(([alvo, v]) => ({ alvo, contagem: v.contagem, linhas: v.linhas })).sort((a, b) => b.contagem - a.contagem || a.alvo.localeCompare(b.alvo)),
    // As duas predicas do pino do shell separam-se de proposito: a forma `getElementById("appShell") ||
    // document.body` pertence ao pino E ao body condicional, por isso a soma das duas familias nao e o
    // numero de ganchos. A sobreposicao imprime-se com linhas para se poder somar sem repetir.
    pino_do_shell: {
      pino: PINO_APP_SHELL,
      contagem_exata: pinoExato.length,
      linhas_exatas: pinoExato.map((c) => c.linha),
      contagem_por_token: pinoToken.length,
      linhas_por_token: pinoToken.map((c) => ({ linha: c.linha, alvo: c.alvo })),
      posicoes_das_duas_predicas: pinoToken.filter((c) => c.alvo !== PINO_APP_SHELL).map((c) => c.pos),
      tambem_body_condicional: pinoToken.filter((c) => doCorpoCondicional.some((d) => d.pos === c.pos)).map((c) => c.linha),
    },
    reconciliacao_com_a_regua_do_produtor: {
      origem: { construtor: regex_lidas.construtor, alvo: regex_lidas.alvo, janela: fonte_da_janela },
      ocorrencias_de_posicao: { no_produtor: produtor.length, na_peca: construtores.length, uniao: todas.size },
      sobre_document_body: {
        pela_regua_do_produtor: bodyDoProdutor,
        pela_regua_da_peca: doCorpo.length,
        delta: doCorpo.length - bodyDoProdutor,
        mencionam_body_no_alvo_pela_peca: construtores.filter((c) => c.alvo.includes('document.body')).length,
        mencionam_body_no_alvo_pelo_produtor: produtor.filter((o) => String(o.alvo).includes('document.body')).length,
        // A classe que interessa a um remendo de `body`: os construtores que OBSERVAM o body so quando o
        // elemento preferido falta. Nao e 22 + 9 contado por mim: e o filtro abaixo, impresso com linhas.
        condicional_pela_peca: doCorpoCondicional.length,
        linhas_do_body_condicional: doCorpoCondicional.map((c) => ({ pos: c.pos, linha: c.linha, alvo: c.alvo })),
        // Um sitio condicional tem de aparecer entre as divergencias: se a outra regua o lesse como `mesmo_alvo`,
        // uma das duas predicas estaria a partir a expressao. A lista imprime-se mesmo vazia.
        body_condicional_fora_das_divergencias: doCorpoCondicional
          .filter((c) => !posDivergentes.has(c.pos))
          .map((c) => ({ pos: c.pos, linha: c.linha, alvo: c.alvo })),
      },
      classes_de_pareamento: classes,
      classes_de_causa,
      sitios_que_movem_a_contagem_do_body: {
        total: votos.length,
        a_pecaConta_o_produtorNao: a_peca_a_mais.length,
        o_produtorConta_a_pecaNao: o_produtor_a_mais.length,
        linhas: votos.map((d) => ({ linha: d.linha, causa: d.causa, alvo_da_peca: d.alvo_da_peca, alvo_do_produtor: d.alvo_do_produtor })),
      },
      divergentes,
    },
  };
}

function escritores(texto) {
  const sitios = [];
  let idx = -1;
  while ((idx = texto.indexOf('setInterval(', idx + 1)) !== -1) {
    const abre = idx + 'setInterval'.length;
    const fecha = balanco(texto, abre);
    const lista = fecha < 0 ? [] : argsTop(true, texto, abre, fecha);
    const ultimo = lista.length ? lista[lista.length - 1].trim() : '';
    let classe = 'periodo_nao_lido';
    let periodo = null;
    if (fecha < 0) classe = 'parentesis_nao_fecha';
    else if (/^\d+$/.test(ultimo)) { classe = 'periodo_literal'; periodo = Number(ultimo); }
    else if (lista.length >= 2) classe = 'periodo_expressao';
    const primeiro = lista.length ? lista[0].trim() : '';
    const identificador = /^[A-Za-z_$][\w$]*$/.test(primeiro) ? primeiro : '';
    sitios.push({ pos: idx, linha: linhaDas(texto, idx), classe, periodo, callback_identificador: identificador, args: lista.length });
  }
  return sitios;
}

function blocos(texto) {
  // particiona por </script> para poder dizer se um intervalo e redundante dentro do MESMO bloco
  const partes = texto.split('</script>');
  let offset = 0;
  const saida = [];
  for (const p of partes) {
    saida.push({ inicio: offset, texto: p });
    offset += p.length + '</script>'.length;
  }
  return saida;
}

function redundancia(texto) {
  const out = [];
  for (const b of blocos(texto)) {
    const sitios = escritores(b.texto).filter((s) => s.callback_identificador);
    for (const s of sitios) {
      const nome = s.callback_identificador;
      const ganch = new RegExp('new MutationObserver\\(\\s*' + nome + '\\s*\\)').test(b.texto);
      const ouv = new RegExp("addEventListener\\(['\"]" + '[^"\']+' + "['\"]\\s*,\\s*" + nome + '\\s*[,)]').test(b.texto);
      out.push({
        linha_no_ficheiro: linhaDas(texto, b.inicio + s.pos),
        callback: nome,
        periodo: s.periodo,
        classe: ganch || ouv ? 'duplicado_no_mesmo_bloco' : 'sem_duplicado',
        por_observador: ganch,
        por_evento: ouv,
      });
    }
  }
  return out;
}

function censurar(texto) {
  const red = redundancia(texto);
  const classes = {};
  for (const r of red) classes[r.classe] = (classes[r.classe] || 0) + 1;
  for (const c of ['duplicado_no_mesmo_bloco', 'sem_duplicado']) if (!(c in classes)) classes[c] = 0;
  const sitios = escritores(texto);
  const porClasse = {};
  for (const s of sitios) porClasse[s.classe] = (porClasse[s.classe] || 0) + 1;
  for (const c of ['periodo_literal', 'periodo_expressao', 'periodo_nao_lido', 'parentesis_nao_fecha']) if (!(c in porClasse)) porClasse[c] = 0;
  const literais = sitios.filter((s) => s.classe === 'periodo_literal');
  const histograma = {};
  for (const s of literais) histograma[s.periodo] = (histograma[s.periodo] || 0) + 1;
  return {
    ganchos: ganchos(texto),
    escritores: {
      setInterval_ocorrencias: sitios.length,
      por_classe: porClasse,
      linhas_dos_com_periodo_1200: literais.filter((s) => s.periodo === 1200).map((s) => s.linha),
      histograma_de_periodos: histograma,
      por_identificador: red,
      classes_de_redundancia: classes,
    },
  };
}

// ---------------------------------------------------------------- fixtures
function selfteste() {
  const F1 = '<script>new MutationObserver(a).observe(document.body, { childList:true, subtree:true });</script>';
  const F2 = '<script>new MutationObserver(b).observe(document.body,{childList:true,subtree:true});</script>';
  const F3 = '<script>new MutationObserver(c).observe(appShell, {attributes:true});</script>';
  const F4 = '<script>setInterval(d, 1200);</script>';
  const F5 = '<script>setInterval(e, PASSO * 2);</script>';
  const F6 = '<script>setInterval(f);</script>';
  const F7 = '<script>function g(){} new MutationObserver(g).observe(document.body,{childList:true}); setInterval(g, 900);</script>';
  const F8 = '<script>function h(){} setInterval(h, 900);</script>';
  const F9 = '<script>new MutationObserver(i).observe(document.body';
  const F10 = '<script>function k(){} new MutationObserver(k);</script>';
  // F11 e o fixture da aula acima da janela do produtor: o alvo le-se, mas o par esta mais longe do que a
  // janela com que o p136 contou «22 sobre body». Sem ele a classe `acima_da_janela_do_body` era ramo morto.
  const F11 = '<script>new MutationObserver(n)' + ' '.repeat(JANELA_PRODUTOR + 300) + '.observe(document.body,{childList:true});</script>';
  // F12 e o fixture da causa que separa as duas reguas: o callback do construtor ja contem um `.observe(`,
  // por isso o produtor emparelha com o gancho INTERIOR (alvo `alvo`) e esta peca com o EXTERIOR (body).
  const F12 = '<script>new MutationObserver(o => { alvo.observe(x, {attributes:true}); }).observe(document.body,{childList:true});</script>';
  // F13 e o polo oposto: as duas reguas divergem no MESMO `.observe(` por causa do vocabulario das regex
  // (`getBody()` lido pela peca, `getBody` pela classe de caracteres do p136) e nao de pareamento interior.
  // Sem este fixture a causa nomeada no F12 seria a unica saida possivel do campo, ou seja, nao distinguiria.
  const F13 = '<script>new MutationObserver(q => {}); lerAlvo.observe(getBody(), {childList:true});</script>';
  // F14 e o terceiro polo: uma das reguas nao le alvo nenhum no mesmo `.observe(` (a virgula sem chaveta
  // nao passa na desta peca), por isso a causa fica `nao_classificada` em vez de ser harmonizada a olho.
  const F14 = '<script>new MutationObserver(r).observe(a, b);</script>';
  // F15 e o quarto polo e o que o ledger precisa de distinguir: o alvo do MESMO `.observe(` contem
  // `document.body` so como alternativa (`el || document.body`). Nao e um observador do body e nao e o
  // produtor que o le; sem fixture esta classe seria um campo que eu poderia ter inventado a olhos.
  const F15 = '<script>new MutationObserver(s => {}); const el=document.getElementById("appShell"); obs.observe(el || document.body, {childList:true});</script>';
  // F16 e o fixture do pino do shell, que o ledger cita desde 12/11 sem nenhuma peca o ter impresso: um sitio
  // com o alvo IGUAL ao pino e outro em que o pino so vive dentro da alternativa condicional. Sem as duas
  // formas no mesmo bundle, uma regua unica nao distinguiria «igual» de «contem» e as duas classes seriam
  // a mesma coisa dita duas vezes.
  const F16 = '<script>new MutationObserver(u).observe(appShell, {attributes:true}); new MutationObserver(v).observe(document.getElementById("appShell") || document.body, {childList:true});</script>';
  const misto = F1 + F2 + F3 + F4 + F5 + F6 + F7 + F8;
  const m = censurar(misto);
  const g = m.ganchos;
  const e = m.escritores;
  const casos = [
    ['F1+F2 coalescem: F1,F2,F7 dao duas assinaturas do body', g.observadores_distintos_do_body_se_partilhado, 2],
    ['F3 fica fora do body', g.outros_alvos.length, 1],
    ['contagem do body inclui o construtor de F7', g.sobre_document_body, 3],
    ['F4 da periodo literal', e.por_classe.periodo_literal >= 3, true],
    ['F5 da periodo por expressao', e.por_classe.periodo_expressao, 1],
    ['F6 da periodo nao lido', e.por_classe.periodo_nao_lido, 1],
    ['F7 e duplicado no mesmo bloco', e.classes_de_redundancia.duplicado_no_mesmo_bloco, 1],
    ['F4/F5/F6/F8 dao quatro sem duplicado', e.classes_de_redundancia.sem_duplicado, 4],
    ['linha do 1200 presente', e.linhas_dos_com_periodo_1200.length, 1],
    ['no misto os tres body ficam dentro da janela e nenhum acima', [g.dentro_da_janela_do_body, g.acima_da_janela_do_body, g.body_sem_distancia_lida], [3, 0, 0]],
    ['no misto as duas reguas nao divergem em nenhum alvo', [g.reconciliacao_com_a_regua_do_produtor.classes_de_pareamento.mesmo_alvo, g.reconciliacao_com_a_regua_do_produtor.classes_de_pareamento.alvo_diferente], [4, 0]],
    ['no misto o delta das duas contagens do body e explicado pelos votos', [g.reconciliacao_com_a_regua_do_produtor.sobre_document_body.delta, g.reconciliacao_com_a_regua_do_produtor.sitios_que_movem_a_contagem_do_body.total], [0, 0]],
    ['no misto o histograma por alvo cobre os quatro construtores com alvo lido', g.alvos_agregados.reduce((a, b) => a + b.contagem, 0), 4],
    ['no misto o pino do shell conta um sitio por igual e nenhum so por token', [g.pino_do_shell.contagem_exata, g.pino_do_shell.contagem_por_token], [1, 1]],
  ];
  const partido = censurar(F9).ganchos;
  const semObserve = censurar(F10).ganchos;
  const longe = censurar(F11).ganchos;
  const interior = censurar(F12).ganchos.reconciliacao_com_a_regua_do_produtor;
  const vocabulario = censurar(F13).ganchos.reconciliacao_com_a_regua_do_produtor;
  const semAlvo = censurar(F14).ganchos.reconciliacao_com_a_regua_do_produtor;
  const condicional = censurar(F15).ganchos.reconciliacao_com_a_regua_do_produtor;
  const pino = censurar(F16).ganchos;
  const controlos = {
    F9_parentesis_partido: { alvo_nao_lido: partido.alvo_nao_lido, observe_chamadas: partido.observe_chamadas },
    F10_construtor_sem_observe: { construtores_sem_observe: semObserve.construtores_sem_observe, alvo_nao_lido: semObserve.alvo_nao_lido },
    F11_body_acima_da_janela: { sobre_document_body: longe.sobre_document_body, dentro: longe.dentro_da_janela_do_body, acima: longe.acima_da_janela_do_body, distancia: longe.linhas_acima_da_janela_do_body },
    F12_gancho_interior_ao_callback: { classes: interior.classes_de_pareamento, causas: interior.classes_de_causa, body: interior.sobre_document_body, votos: interior.sitios_que_movem_a_contagem_do_body, divergentes: interior.divergentes },
    F13_divergencia_de_vocabulario: { classes: vocabulario.classes_de_pareamento, causas: vocabulario.classes_de_causa, body: vocabulario.sobre_document_body, divergentes: vocabulario.divergentes },
    F14_regua_sem_alvo_lido: { classes: semAlvo.classes_de_pareamento, causas: semAlvo.classes_de_causa, body: semAlvo.sobre_document_body, divergentes: semAlvo.divergentes },
    F15_body_condicional: { classes: condicional.classes_de_pareamento, causas: condicional.classes_de_causa, body: condicional.sobre_document_body, divergentes: condicional.divergentes },
    F16_pino_do_shell: {
      construtores: pino.construtores,
      corpo: pino.sobre_document_body,
      pino: pino.pino_do_shell,
      histograma: pino.alvos_agregados.map((a) => ({ alvo: a.alvo, contagem: a.contagem })),
      alvo_nao_lido: pino.alvo_nao_lido,
    },
  };
  const vermelhos = casos.filter(([, obtido, esperado]) => JSON.stringify(obtido) !== JSON.stringify(esperado))
    .map(([nome, obtido, esperado]) => ({ nome, esperado, obtido }));
  if (controlos.F9_parentesis_partido.alvo_nao_lido.length !== 1) vermelhos.push({ nome: 'controlo F9: alvo nao lido', esperado: 1, obtido: controlos.F9_parentesis_partido.alvo_nao_lido.length });
  if (controlos.F10_construtor_sem_observe.construtores_sem_observe.length !== 1) vermelhos.push({ nome: 'controlo F10: construtor sem observe', esperado: 1, obtido: controlos.F10_construtor_sem_observe.construtores_sem_observe.length });
  if (controlos.F11_body_acima_da_janela.acima !== 1 || controlos.F11_body_acima_da_janela.dentro !== 0) {
    vermelhos.push({ nome: 'controlo F11: aula acima da janela do produtor', esperado: 'acima=1 dentro=0', obtido: 'acima=' + controlos.F11_body_acima_da_janela.acima + ' dentro=' + controlos.F11_body_acima_da_janela.dentro });
  }
  if (controlos.F11_body_acima_da_janela.sobre_document_body !== 1) vermelhos.push({ nome: 'controlo F11: o body conta-se mesmo longe da janela', esperado: 1, obtido: controlos.F11_body_acima_da_janela.sobre_document_body });
  const f12 = controlos.F12_gancho_interior_ao_callback;
  if (f12.classes.alvo_diferente !== 1 || f12.classes.mesmo_alvo !== 0) {
    vermelhos.push({ nome: 'controlo F12: pareamento das duas reguas diverge num sitio', esperado: 'alvo_diferente=1 mesmo_alvo=0', obtido: 'alvo_diferente=' + f12.classes.alvo_diferente + ' mesmo_alvo=' + f12.classes.mesmo_alvo });
  }
  if (f12.body.pela_regua_da_peca !== 1 || f12.body.pela_regua_do_produtor !== 0) {
    vermelhos.push({ nome: 'controlo F12: o body do exterior so conta na regua da peca', esperado: 'peca=1 produtor=0', obtido: 'peca=' + f12.body.pela_regua_da_peca + ' produtor=' + f12.body.pela_regua_do_produtor });
  }
  if (f12.divergentes.length !== 1 || f12.divergentes[0].produtor_emparelhou_dentro_do_callback !== true) {
    vermelhos.push({ nome: 'controlo F12: o sitio divergente e nomeado como pareamento interior', esperado: '1/true', obtido: f12.divergentes.length + '/' + String(f12.divergentes[0] && f12.divergentes[0].produtor_emparelhou_dentro_do_callback) });
  }
  if (f12.causas.pareamento_em_observe_diferente !== 1 || f12.causas.mesmo_observe_vocabulario_diferente !== 0) {
    vermelhos.push({ nome: 'controlo F12: a causa contada e o pareamento noutro observe', esperado: 'pareamento=1 vocabulario=0', obtido: 'pareamento=' + f12.causas.pareamento_em_observe_diferente + ' vocabulario=' + f12.causas.mesmo_observe_vocabulario_diferente });
  }
  if (f12.votos.total !== 1 || f12.votos.a_pecaConta_o_produtorNao !== 1 || f12.votos.o_produtorConta_a_pecaNao !== 0) {
    vermelhos.push({ nome: 'controlo F12: o voto que move a contagem do body e nomeado', esperado: 'total=1 peca=1 produtor=0', obtido: JSON.stringify(f12.votos) });
  }
  if (f12.votos.total !== Math.abs(f12.body.pela_regua_da_peca - f12.body.pela_regua_do_produtor)) {
    vermelhos.push({ nome: 'controlo F12: os votos batem com o delta das duas contagens', esperado: Math.abs(f12.body.pela_regua_da_peca - f12.body.pela_regua_do_produtor), obtido: f12.votos.total });
  }
  const f13 = controlos.F13_divergencia_de_vocabulario;
  if (f13.causas.mesmo_observe_vocabulario_diferente !== 1 || f13.causas.pareamento_em_observe_diferente !== 0) {
    vermelhos.push({ nome: 'controlo F13: a causa contada e o vocabulario no mesmo observe', esperado: 'vocabulario=1 pareamento=0', obtido: 'vocabulario=' + f13.causas.mesmo_observe_vocabulario_diferente + ' pareamento=' + f13.causas.pareamento_em_observe_diferente });
  }
  if (f13.classes.alvo_diferente !== 1 || f13.classes.mesmo_alvo !== 0) {
    vermelhos.push({ nome: 'controlo F13: a divergencia de vocabulario pareia num sitio', esperado: 'alvo_diferente=1 mesmo_alvo=0', obtido: 'alvo_diferente=' + f13.classes.alvo_diferente + ' mesmo_alvo=' + f13.classes.mesmo_alvo });
  }
  if (f13.divergentes.length !== 1 || f13.divergentes[0].produtor_emparelhou_dentro_do_callback !== false) {
    vermelhos.push({ nome: 'controlo F13: o sitio divergente e nomeado como NAO interior', esperado: '1/false', obtido: f13.divergentes.length + '/' + String(f13.divergentes[0] && f13.divergentes[0].produtor_emparelhou_dentro_do_callback) });
  }
  if (f13.body.pela_regua_da_peca !== 0 || f13.body.pela_regua_do_produtor !== 0) {
    vermelhos.push({ nome: 'controlo F13: nenhuma das duas reguas ve body no fixture de vocabulario', esperado: 'peca=0 produtor=0', obtido: 'peca=' + f13.body.pela_regua_da_peca + ' produtor=' + f13.body.pela_regua_do_produtor });
  }
  const f14 = controlos.F14_regua_sem_alvo_lido;
  if (f14.causas.causa_nao_classificada !== 1 || f14.classes.alvo_diferente !== 1) {
    vermelhos.push({ nome: 'controlo F14: a regua sem alvo fica em causa nao classificada, nunca harmonizada', esperado: 'nao_classificada=1 alvo_diferente=1', obtido: 'nao_classificada=' + f14.causas.causa_nao_classificada + ' alvo_diferente=' + f14.classes.alvo_diferente });
  }
  if (f14.divergentes.length !== 1 || f14.divergentes[0].alvo_da_peca !== 'SEM_ALVO_LIDO' || f14.divergentes[0].pos_lida_da_peca !== null) {
    vermelhos.push({ nome: 'controlo F14: o sitio sem alvo e nomeado com a posicao em falta', esperado: 'SEM_ALVO_LIDO/null', obtido: String(f14.divergentes[0] && f14.divergentes[0].alvo_da_peca) + '/' + String(f14.divergentes[0] && f14.divergentes[0].pos_lida_da_peca) });
  }
  const f15 = controlos.F15_body_condicional;
  if (f15.body.condicional_pela_peca !== 1) {
    vermelhos.push({ nome: 'controlo F15: o body alternativo tem classe propria', esperado: 1, obtido: f15.body.condicional_pela_peca });
  }
  if (f15.body.pela_regua_da_peca !== 0 || f15.body.pela_regua_do_produtor !== 0) {
    vermelhos.push({ nome: 'controlo F15: o body alternativo nao conta como body exato em nenhuma das reguas', esperado: 'peca=0 produtor=0', obtido: 'peca=' + f15.body.pela_regua_da_peca + ' produtor=' + f15.body.pela_regua_do_produtor });
  }
  if (f15.body.mencionam_body_no_alvo_pela_peca !== 1 || f15.body.mencionam_body_no_alvo_pelo_produtor !== 0) {
    vermelhos.push({ nome: 'controlo F15: a mencao do body vive so no alvo da peca', esperado: 'peca=1 produtor=0', obtido: 'peca=' + f15.body.mencionam_body_no_alvo_pela_peca + ' produtor=' + f15.body.mencionam_body_no_alvo_pelo_produtor });
  }
  if (f15.body.body_condicional_fora_das_divergencias.length !== 0) {
    vermelhos.push({ nome: 'controlo F15: todo sitio condicional aparece nomeado entre as divergencias', esperado: 0, obtido: f15.body.body_condicional_fora_das_divergencias.length });
  }
  if (f15.causas.mesmo_observe_vocabulario_diferente !== 1) {
    vermelhos.push({ nome: 'controlo F15: a causa do sitio condicional e de vocabulario, nao de pareamento', esperado: 1, obtido: f15.causas.mesmo_observe_vocabulario_diferente });
  }
  const f16 = controlos.F16_pino_do_shell;
  if (f16.pino.contagem_exata !== 1 || f16.pino.contagem_por_token !== 2) {
    vermelhos.push({ nome: 'controlo F16: igual e contem sao predicas diferentes no mesmo bundle', esperado: 'exata=1 token=2', obtido: 'exata=' + f16.pino.contagem_exata + ' token=' + f16.pino.contagem_por_token });
  }
  if (f16.pino.tambem_body_condicional.length !== 1 || f16.corpo !== 0) {
    vermelhos.push({ nome: 'controlo F16: o sitio do pino que e alternativo ao body conta nas duas familias e em nenhuma como body exato', esperado: 'sobreposicao=1 body_exato=0', obtido: 'sobreposicao=' + f16.pino.tambem_body_condicional.length + ' body_exato=' + f16.corpo });
  }
  if (f16.histograma.length !== 2 || f16.histograma.reduce((a, b) => a + b.contagem, 0) !== f16.construtores) {
    vermelhos.push({ nome: 'controlo F16: o histograma tem os dois alvos e cobre os dois construtores', esperado: '2 baldes, soma=2', obtido: f16.histograma.length + ' baldes, soma=' + f16.histograma.reduce((a, b) => a + b.contagem, 0) });
  }
  const veredito = vermelhos.length === 0 ? 'P243_SELFTESTE_OK' : 'P243_SELFTESTE_VERMELHO';
  return { peca: PECA, veredito, casos: casos.length, vermelhos, controlos };
}

// ---------------------------------------------------------------- corridas
const cru = readFileSync(ALVO);
const texto = cru.toString('utf8');
const medido = { caminho: ALVO, bytes: cru.length, md5: md5(cru), linhas: texto.split('\n').length };

const identidade = { modo: 'sem_portao', espera: null, obtido: null, bate: null };
if (ANCORA || DIVERGE) {
  const registo = ANCORA || DIVERGE;
  const j = JSON.parse(readFileSync(join(REPO, registo), 'utf8'));
  const ar = j.ar_lido_do_registo;
  if (!ar || !ar.shell_md5 || !ar.shell_bytes) {
    throw new Error('ABORTA: o registo ' + registo + ' nao tem ar_lido_do_registo.shell_md5/shell_bytes — chaves lidas: ' + Object.keys(j).join(','));
  }
  const igual = ar.shell_md5 === medido.md5 && ar.shell_bytes === medido.bytes;
  identidade.modo = ANCORA ? 'identico_ao_ar' : 'divergente_do_ar';
  identidade.espera = ANCORA ? igual : !igual;
  identidade.obtido = igual;
  identidade.registo = registo;
  identidade.ar = { versao: ar.versao_no_ar, md5: ar.shell_md5, bytes: ar.shell_bytes };
  if (!identidade.espera) {
    throw new Error('ABORTA: identidade do feixe nao bate com o modo ' + identidade.modo + ' — medido ' + medido.md5 + '/' + medido.bytes + ' contra o ar ' + ar.shell_md5 + '/' + ar.shell_bytes);
  }
}

const medida = censurar(texto);
const g = medida.ganchos;
// O emissor le-se UMA vez num Buffer: `.length` duma string utf8 conta caracteres e o fonte tem acentos,
// pelo que a cifra chamada `emissor_bytes` nao bateria com os bytes do ficheiro (o defeito do §SM.101).
const emissor = readFileSync(join(REPO, PECA));
const portoes = [
  { nome: 'ganchos: todo construtor tem alvo lido e observe achado', esperado: 0, obtido: g.alvo_nao_lido.length + g.construtores_sem_observe.length },
  { nome: 'escritores: a soma das classes de periodo bate com as ocorrencias', esperado: medida.escritores.setInterval_ocorrencias, obtido: Object.values(medida.escritores.por_classe).reduce((a, b) => a + b, 0) },
  { nome: 'escritores: cada ocorrencia com identificador tem uma classe de redundancia', esperado: medida.escritores.por_identificador.length, obtido: Object.values(medida.escritores.classes_de_redundancia).reduce((a, b) => a + b, 0) },
  { nome: 'ganchos: as assinaturas do body somam a contagem do body', esperado: g.sobre_document_body, obtido: g.assinaturas_do_body.reduce((a, s) => a + s.contagem, 0) },
  { nome: 'ganchos: as tres classes de distancia do body somam a contagem do body', esperado: g.sobre_document_body, obtido: g.dentro_da_janela_do_body + g.acima_da_janela_do_body + g.body_sem_distancia_lida },
  { nome: 'reconciliacao: as quatro classes de pareamento somam a uniao das posicoes das duas reguas', esperado: g.reconciliacao_com_a_regua_do_produtor.ocorrencias_de_posicao.uniao, obtido: Object.values(g.reconciliacao_com_a_regua_do_produtor.classes_de_pareamento).reduce((a, b) => a + b, 0) },
  { nome: 'reconciliacao: as tres classes de causa somam os sitios de alvo diferente', esperado: g.reconciliacao_com_a_regua_do_produtor.classes_de_pareamento.alvo_diferente, obtido: Object.values(g.reconciliacao_com_a_regua_do_produtor.classes_de_causa).reduce((a, b) => a + b, 0) },
  { nome: 'reconciliacao: o delta das duas contagens do body bate com os votos dos sitios nomeados', esperado: g.reconciliacao_com_a_regua_do_produtor.sobre_document_body.delta, obtido: g.reconciliacao_com_a_regua_do_produtor.sitios_que_movem_a_contagem_do_body.a_pecaConta_o_produtorNao - g.reconciliacao_com_a_regua_do_produtor.sitios_que_movem_a_contagem_do_body.o_produtorConta_a_pecaNao },
  { nome: 'reconciliacao: todo sitio de body condicional aparece nomeado entre as divergencias', esperado: 0, obtido: g.reconciliacao_com_a_regua_do_produtor.sobre_document_body.body_condicional_fora_das_divergencias.length },
  // Duas contas independentes do mesmo conjunto: o histograma agrega por alvo lido e o campo do pino filtra
  // a lista dos construtores. Se um filtro perder sitios, as duas deixam de bater — e e justamente o que
  // nao aconteceu com a cifra de 12/11, que nunca teve regua nenhuma.
  { nome: 'ganchos: o histograma por alvo cobre exactamente os construtores cujo alvo foi lido', esperado: g.construtores - g.alvo_nao_lido.length, obtido: g.alvos_agregados.reduce((a, b) => a + b.contagem, 0) },
  { nome: 'ganchos: a contagem exata do pino do shell bate com o balde do histograma', esperado: g.alvos_agregados.filter((a) => a.alvo === g.pino_do_shell.pino).reduce((a, b) => a + b.contagem, 0), obtido: g.pino_do_shell.contagem_exata },
];
const vermelhos = portoes.filter((p) => String(p.esperado) !== String(p.obtido))
  .map((p) => ({ nome: p.nome, esperado: String(p.esperado), obtido: String(p.obtido) }));

const registo = {
  peca: PECA,
  sufixo: SUF,
  em: new Date().toISOString(),
  emissor_bytes: emissor.length,
  emissor_md5: md5(emissor),
  medido,
  identidade,
  janela_lida_do_produtor: fonte_da_janela,
  ...medida,
  portoes: portoes.map((p) => ({ ...p, ok: String(p.esperado) === String(p.obtido) })),
  veredito: vermelhos.length === 0 ? 'P243_MEDIDA_OK' : 'P243_MEDIDA_VERMELHO',
  o_que_prova: [
    'quantos construtores de MutationObserver ha no feixe, onde cada um assenta e em quantas assinaturas do body se agrupam',
    'quantos setInterval ha, com o periodo lido por parentesis equilibrado e a classe de redundancia dentro do mesmo bloco de script',
    'quantos dos construtores do body ficam dentro e fora da janela de emparelhamento lida do produtor p136 — e a diferenca entre as duas classes com nome e linha',
    'porque a contagem do body desta peca e diferente da do produtor sobre os MESMOS bytes: os sitios onde as duas regex casam chamadas `.observe(` diferentes ou a mesma chamada com extensoes diferentes, com as duas posicoes de cada par e o voto (+1/-1) que cada sitio da a cada contagem',
    'quantos alvos mencionam `document.body` SEM serem o body (a forma `x || document.body`), com a linha e o alvo de cada um: e a terceira cifra que o ledger precisa de nao confundir com as duas contagens do body exato',
    'quantos ganchos ha por alvo EXATO (histograma) e, para o pino do shell, quantos o tem como alvo igual contra quantos o contem dentro duma expressao condicional: e a regua que falta ao «14 sobre appShell» citado desde 12/11, com as duas predicas separadas porque a mesma linha pertence as duas familias',
  ],
  o_que_NAO_prova: [
    'que o callback de um gancho ou de um intervalo faz o que a linha do ledger espera — a peca conta, nao executa',
    'o estado publicado: so o modo --ancora afirma identidade com o ar, e esse modo exige feixe byte-identico',
    'que a janela do produtor e adequada a este feixe: a peca divide as duas classes e imprime-as, e a decisao de a trocar e de quem cita a cifra',
    'qual dos dois alvos de um sitio divergente e o elemento observado em execucao: um `target` lido pelo produtor pode resolver num body, e uma expressao `getElementById(..) || document.body` pode nunca cair no body — a reconciliacao nomeia a divergencia das duas regex, nao a verdade do DOM',
  ],
};
writeFileSync(OUT, JSON.stringify(registo, null, 1) + '\n');
console.log(registo.veredito + ' ' + portoes.length + '/' + vermelhos.length);
console.log('ganchos: construtores=' + medida.ganchos.construtores + ' body=' + medida.ganchos.sobre_document_body + ' assinaturas=' + medida.ganchos.observadores_distintos_do_body_se_partilhado + ' outros=' + medida.ganchos.outros_alvos.length + ' sem_observe=' + medida.ganchos.construtores_sem_observe.length);
console.log('distancias do body: janela=' + g.janela_de_emparelhamento.valor + '@' + g.janela_de_emparelhamento.origem + ' dentro=' + g.dentro_da_janela_do_body + ' acima=' + g.acima_da_janela_do_body + ' nao_lidas=' + g.body_sem_distancia_lida + ' linhas_acima=' + JSON.stringify(g.linhas_acima_da_janela_do_body) + ' estatisticas=' + JSON.stringify(g.estatisticas_das_distancias));
console.log('reconciliacao: body produtor=' + g.reconciliacao_com_a_regua_do_produtor.sobre_document_body.pela_regua_do_produtor + ' peca=' + g.reconciliacao_com_a_regua_do_produtor.sobre_document_body.pela_regua_da_peca + ' delta=' + g.reconciliacao_com_a_regua_do_produtor.sobre_document_body.delta + ' mencionam_body=' + JSON.stringify({ peca: g.reconciliacao_com_a_regua_do_produtor.sobre_document_body.mencionam_body_no_alvo_pela_peca, produtor: g.reconciliacao_com_a_regua_do_produtor.sobre_document_body.mencionam_body_no_alvo_pelo_produtor }) + ' condicional=' + g.reconciliacao_com_a_regua_do_produtor.sobre_document_body.condicional_pela_peca + ' condicional_fora_do_divergente=' + g.reconciliacao_com_a_regua_do_produtor.sobre_document_body.body_condicional_fora_das_divergencias.length + ' pareamento=' + JSON.stringify(g.reconciliacao_com_a_regua_do_produtor.classes_de_pareamento) + ' causas=' + JSON.stringify(g.reconciliacao_com_a_regua_do_produtor.classes_de_causa) + ' votos=' + JSON.stringify(g.reconciliacao_com_a_regua_do_produtor.sitios_que_movem_a_contagem_do_body.linhas));
console.log('escritores: setInterval=' + medida.escritores.setInterval_ocorrencias + ' classes=' + JSON.stringify(medida.escritores.por_classe) + ' 1200_em=' + JSON.stringify(medida.escritores.linhas_dos_com_periodo_1200));
console.log('redundancia: ' + JSON.stringify(medida.escritores.classes_de_redundancia));
console.log('pino do shell: ' + JSON.stringify({ pino: g.pino_do_shell.pino, exata: g.pino_do_shell.contagem_exata, por_token: g.pino_do_shell.contagem_por_token, sobreposicao_com_body_condicional: g.pino_do_shell.tambem_body_condicional.length }) + ' linhas=' + JSON.stringify(g.pino_do_shell.linhas_exatas) + ' baldes_top=' + JSON.stringify(g.alvos_agregados.slice(0, 4).map((a) => a.contagem + '@' + a.alvo)));
console.log('identidade: modo=' + identidade.modo + ' esperado_bater=' + JSON.stringify(identidade.espera) + ' medido_igual_ao_ar=' + JSON.stringify(identidade.obtido) + ' ar=' + JSON.stringify(identidade.ar && identidade.ar.md5));
for (const v of vermelhos) console.log('VERMELHO: ' + v.nome + ' esperado=' + v.esperado + ' obtido=' + v.obtido);
console.log('registo: ' + OUT.replace(REPO + '/', ''));

export { censurar, ganchos, escritores, balanco, argsTop, regua_do_produtor };
