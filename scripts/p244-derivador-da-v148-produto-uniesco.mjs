#!/usr/bin/env node
// P244 — DERIVADOR DA CANDIDATA v148: O PRODUTO DAS TRES LINHAS DE PACOTE, SOBRE OS BYTES DA BASE IDENTICA AO AR.
//
// Existe porque o dono escolheu os degraus 1+2 (meus, sem deploy): escrever o produto nas linhas cujo remendo e de
// pacote e derivar a candidata com portoes offline. As tres linhas vivem no ledger e cada uma tem o remedio DITO la:
//   RM-4.1 / PEN-18 — o balde de assinatura exacta do corpo dobra-se num dispatcher unico. O ledger diz que o
//     dispatcher tem seis assinaturas a unificar, nao 23 ganchos distintos: so dobra o balde escolhido e cada sitio
//     tem de confirmar a assinatura dele por esta regua, com causa nomeada quando nao confirma.
//   RM-2.8 / PEN-19 — o diario (item 8.c, 19/10) nomeia o remedio: MOVER a atribuicao do rotulo para dentro da
//     guarda `photoNavReady` que ja existe. NAO apagar o `setInterval(syncNav, 1200)`: apagar o timer seria alargar
//     a linha para alem do que ela pede. A divergencia face a letra da opcao escolhida fica registada.
//   RM-2.1 / PEN-01 — os dois pollers que escrevem no DOM apagam-se porque o MESMO bloco ja trata resize, scroll,
//     app-ready, clique e mutacoes de classe, e passa a escutar o evento que o proprio feixe dispara.
//
// Reguas que esta peca carrega, todas com caso positivo verificado no selfteste (--selfteste):
//   nenhuma agulha dactilografada: o balde le-se do registo e escolhe-se por contagem maxima (empate aborta); o
//     rotulo localiza-se pela guarda UNICA que o diario nomeia; a ancora do helper le o id do style do feixe. O
//     glifo do rotulo nunca entra nesta fonte.
//   identidade provada antes de escrever: feixe contra registo.medido e registo.peca contra o disco (md5 + bytes);
//   a prova de que nada mais mudou e por INVERSAO: retirar as operacoes do produto tem de restaurar os bytes da
//     base — apanha diferenca em qualquer ponto dos 3,6 MB, nao so nas linhas tocadas;
//   cada operacao volta a contar-se no produto por md5 da linha escrita: e a regua contra a escrita longa que corta
//     letras (23/11), sem carregar no registo o texto dos callbacks, que poderia herdar credencial do feixe;
//   as contagens depois sao auto-consistentes (base medida por esta regua - dobras + helper), nunca digito lembrado;
//   0 deploy, 0 publicacao, 0 DDL, 0 escrita no banco, 0 mint, 0 rotacao, 0 push, 0 linha fechada.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { basename, isAbsolute, join, resolve } from 'node:path';
import vm from 'node:vm';

const PECA = 'scripts/p244-derivador-da-v148-produto-uniesco.mjs';
const REPO = 'C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta';
const argv = process.argv.slice(2);
const SELF = argv.includes('--selfteste');
const flag = (nome) => {
  const achado = argv.find((a) => a.startsWith('--' + nome + '='));
  return achado === undefined ? null : achado.slice(nome.length + 3);
};
const md5 = (b) => createHash('md5').update(Buffer.isBuffer(b) ? b : Buffer.from(String(b), 'utf8')).digest('hex');
const aborta = (msg) => { throw new Error('ABORTA: ' + msg); };
const novos = (s) => (String(s).match(/\n/g) || []).length;
const bytes_de = (s) => Buffer.byteLength(String(s), 'utf8');

// ---------------------------------------------------------------- varredura com parentesis equilibrado
function balanco(texto, abre) {
  let profundidade = 0, cita = '';
  for (let i = abre; i < texto.length; i++) {
    const c = texto[i];
    if (cita) { if (c === '\\') { i++; continue; } if (c === cita) cita = ''; continue; }
    if (c === '"' || c === "'" || c === '`') { cita = c; continue; }
    if (c === '(' || c === '[' || c === '{') profundidade++;
    else if (c === ')' || c === ']' || c === '}') { profundidade--; if (profundidade === 0) return i; }
  }
  return -1;
}

function argsTop(texto, abre, fecha) {
  const dentro = texto.slice(abre + 1, fecha);
  const saida = [];
  let profundidade = 0, cita = '', inicio = 0;
  for (let i = 0; i < dentro.length; i++) {
    const c = dentro[i];
    if (cita) { if (c === '\\') { i++; continue; } if (c === cita) cita = ''; continue; }
    if (c === '"' || c === "'" || c === '`') { cita = c; continue; }
    if (c === '(' || c === '[' || c === '{') profundidade++;
    else if (c === ')' || c === ']' || c === '}') profundidade--;
    else if (c === ',' && profundidade === 0) { saida.push(dentro.slice(inicio, i)); inicio = i + 1; }
  }
  saida.push(dentro.slice(inicio));
  return saida.map((a) => a.trim());
}

function offsets(linhas) {
  const p = [];
  let acumulado = 0;
  for (const l of linhas) { p.push(acumulado); acumulado += l.length + 1; }
  return p;
}

function linhaDaPos(off, pos) {
  let lo = 0, hi = off.length - 1;
  while (lo < hi) { const meio = (lo + hi + 1) >> 1; if (off[meio] <= pos) lo = meio; else hi = meio - 1; }
  return lo + 1;
}

function so_brancos_e_pontos(texto) { return /^[\s;]*$/.test(texto); }

function contagem(texto, agulha) {
  let n = 0, i = -1;
  while ((i = texto.indexOf(agulha, i + 1)) !== -1) n++;
  return n;
}

// ---------------------------------------------------------------- blocos de script
function blocos(texto) {
  const saida = [];
  let i = -1;
  while ((i = texto.indexOf('<script', i + 1)) !== -1) {
    const abre_tag = texto.indexOf('>', i);
    const fim = abre_tag < 0 ? -1 : texto.indexOf('</script>', abre_tag);
    if (abre_tag < 0 || fim < 0 || fim < i) continue;
    const atributos = texto.slice(i + 7, abre_tag);
    const tipo = (/\btype\s*=\s*["']([^"']+)["']/i.exec(atributos) || [null, ''])[1].toLowerCase();
    saida.push({
      tag_ini: i, corpo_ini: abre_tag + 1, corpo_fim: fim, atributos, tipo,
      javascript: tipo === '' || tipo === 'text/javascript' || tipo === 'module',
      adia: /deferred/i.test(atributos),
    });
  }
  return saida;
}

function blocoDePos(lista, pos) {
  let achado = null;
  for (const b of lista) {
    if (pos >= b.corpo_ini && pos <= b.corpo_fim) achado = b;
    else if (b.corpo_ini > pos) break;
  }
  return achado;
}

// ---------------------------------------------------------------- ganchos e escritores (regua desta peca)
function ganchos(texto) {
  const linhas = texto.split('\n');
  const off = offsets(linhas);
  const bs = blocos(texto);
  const saida = [];
  let i = -1;
  while ((i = texto.indexOf('new MutationObserver', i + 1)) !== -1) {
    const abre = texto.indexOf('(', i);
    const fecha = abre < 0 ? -1 : balanco(texto, abre);
    const bloco = blocoDePos(bs, i);
    const base = { pos: i, linha: linhaDaPos(off, i), javascript: bloco ? bloco.javascript : false, adiado: bloco ? Boolean(bloco.adia) : false, tipo_bloco: bloco ? bloco.tipo : null };
    if (fecha < 0) { saida.push({ ...base, classe: 'construtor_sem_fecha' }); continue; }
    const callback = (argsTop(texto, abre, fecha)[0] || '').trim();
    const ob = texto.indexOf('.observe(', fecha);
    if (ob < 0) { saida.push({ ...base, classe: 'sem_observe', callback, pos_fecha: fecha }); continue; }
    const abre2 = ob + '.observe'.length;
    const fecha2 = balanco(texto, abre2);
    if (fecha2 < 0) { saida.push({ ...base, classe: 'observe_sem_fecha', callback, pos_fecha: fecha }); continue; }
    const argumentos = argsTop(texto, abre2, fecha2);
    const alvo = (argumentos[0] || '').trim();
    const opcoes = (argumentos[1] || '').replace(/\s+/g, '');
    saida.push({
      ...base, classe: 'lido', callback, alvo, opcoes, argumentos: argumentos.length,
      assinatura: alvo + '|' + opcoes,
      pos_fecha: fecha, pos_observe: ob, pos_fim: fecha2 + 1,
      distancia: ob - fecha,
      cruza_linha: linhaDaPos(off, ob) !== linhaDaPos(off, fecha),
    });
  }
  return saida;
}

function intervalos(texto) {
  const linhas = texto.split('\n');
  const off = offsets(linhas);
  const saida = [];
  let i = -1;
  while ((i = texto.indexOf('setInterval(', i + 1)) !== -1) {
    const abre = i + 'setInterval'.length;
    const fecha = balanco(texto, abre);
    const argumentos = fecha < 0 ? [] : argsTop(texto, abre, fecha);
    const periodo_texto = fecha < 0 ? '' : (argumentos[1] || '').trim();
    const periodo = /^\d+$/.test(periodo_texto) ? Number(periodo_texto) : null;
    saida.push({
      pos: i, linha: linhaDaPos(off, i), pos_fim: fecha < 0 ? i : fecha + 1,
      callback: (argumentos[0] || '').trim(), periodo, periodo_texto,
      classe: fecha < 0 ? 'parentesis_nao_fecha' : (periodo !== null ? 'periodo_literal' : 'periodo_expressao'),
    });
  }
  return saida;
}

function referencias(texto, nome) {
  const re = new RegExp('(?<![A-Za-z0-9_$.])' + nome.replace(/\$/g, '\\$') + '(?![A-Za-z0-9_$])', 'g');
  const saida = [];
  let m;
  while ((m = re.exec(texto)) !== null) saida.push(m.index);
  return saida;
}

function definicoes_no_bloco(bloco_texto, nome) {
  const n = nome.replace(/\$/g, '\\$');
  const re = new RegExp(
    'function\\s+' + n + '\\s*\\(([^)]*)\\)'
    + '|(?:const|let|var)\\s+' + n + '\\s*=\\s*(?:async\\s+)?function\\s*[A-Za-z_$\\w]*\\s*\\(([^)]*)\\)'
    + '|(?:const|let|var)\\s+' + n + '\\s*=\\s*(?:async\\s+)?\\(([^)]*)\\)\\s*=>'
    + '|(?:const|let|var)\\s+' + n + '\\s*=\\s*(?:async\\s+)?[A-Za-z_$][\\w$]*\\s*=>'
    + '|(?:const|let|var)\\s+' + n + '\\s*=\\s*[A-Za-z_$][\\w$]*\\s*;',
    'g');
  const achadas = [];
  let m;
  while ((m = re.exec(bloco_texto)) !== null) {
    if (m[1] !== undefined) achadas.push(m[1].trim());
    else if (m[2] !== undefined) achadas.push(m[2].trim());
    else if (m[3] !== undefined) achadas.push(m[3].trim());
    else if (m[4] !== undefined) achadas.push('');
    else achadas.push('__repasse_de_funcao_externa__');
  }
  return achadas;
}

function parametros_do_callback(bloco_texto, callback) {
  const bruto = String(callback).trim();
  const seta = /^(\([^)]*\)|[A-Za-z_$][\w$]*)\s*=>/.exec(bruto);
  if (seta) return { origem: 'lambda', lista: seta[1].replace(/^\(/, '').replace(/\)$/, '').trim() };
  const func = /^function\s*[A-Za-z_$\w]*\s*\(([^)]*)\)/.exec(bruto);
  if (func) return { origem: 'function', lista: func[1].trim() };
  if (!/^[A-Za-z_$][\w$]*$/.test(bruto)) return { origem: 'forma_nao_lida', lista: null, motivo: 'callback_nao_e_identificador_nem_lambda' };
  if (bloco_texto === null) return { origem: 'identificador', lista: null, motivo: 'sem_bloco_de_script' };
  const d = definicoes_no_bloco(bloco_texto, bruto);
  if (d.length === 0) return { origem: 'identificador', lista: null, motivo: 'sem_definicao_no_bloco' };
  if (d.length > 1) return { origem: 'identificador', lista: null, motivo: 'definicoes_no_bloco=' + d.length, definicoes: d };
  if (d[0] === '__repasse_de_funcao_externa__') return { origem: 'identificador', lista: null, motivo: 'callback_e_repasse_de_funcao_externa' };
  return { origem: 'identificador', lista: d[0], definicoes_no_bloco: 1 };
}

// ---------------------------------------------------------------- o dispatcher do corpo
const NOME_DO_GANCHO = 'UNIESCO_BODY_HOOKS';
const ID_DO_HELPER = 'uniesco-body-hook';
const TEXTO_DO_HELPER = [
  '<script id="' + ID_DO_HELPER + '">',
  '(() => {',
  '  const callbacks = [];',
  '  let observador = null;',
  '  let esperando = false;',
  '  function despachar(registos) { for (const fn of callbacks.slice()) { try { fn(registos); } catch (erro) { console.error("[UNIESCO Gancho do corpo]", erro); } } }',
  '  function ligar() { if (observador || !document.body) return false; observador = new MutationObserver(despachar); observador.observe(document.body, { childList: true, subtree: true }); return true; }',
  '  function esperar() { if (esperando) return; esperando = true; document.addEventListener("DOMContentLoaded", () => { esperando = false; ligar(); }, { once: true }); }',
  '  window.' + NOME_DO_GANCHO + ' = {',
  '    add(fn) { if (typeof fn !== "function") return null; if (!callbacks.includes(fn)) callbacks.push(fn); if (!ligar()) esperar(); return fn; },',
  '    get registos() { return callbacks.length; },',
  '    get ligado() { return Boolean(observador); },',
  '  };',
  '  if (!ligar()) esperar();',
  '})();',
  '</script>',
].join('\n') + '\n';

// ---------------------------------------------------------------- decidibilidade de um sitio do balde
function decidir(site, balde, texto, linhas, bs) {
  const motivos = [];
  if (!site) return { motivos: ['sitio_do_balde_fora_deste_ficheiro'], nome: null, ini: 0, fim: 0, entre: null, cruza_linha: false, entre_receptor: false, tipo_bloco: null };
  if (site.classe !== 'lido') motivos.push('sitio_nao_lido_por_esta_regua:' + site.classe);
  if (site.classe === 'lido') {
    if (site.assinatura !== balde.assinatura) {
      motivos.push('divergencia_de_engine:alvo_lido=' + JSON.stringify(site.alvo) + ' contra_balde=' + JSON.stringify(String(balde.assinatura).split('|')[0]));
    }
  }
  const declaracao = new RegExp('(?:const|let|var)\\s+([A-Za-z_$][\\w$]*)\\s*=\\s*new MutationObserver').exec(linhas[site.linha - 1] || '');
  const nome = declaracao ? declaracao[1] : null;
  const bloco = blocoDePos(bs, site.pos);
  const btexto = bloco ? texto.slice(bloco.corpo_ini, bloco.corpo_fim) : null;
  const par = parametros_do_callback(btexto, site.callback);
  if (par.lista === null) motivos.push('parametros_nao_lidos:' + (par.motivo || par.origem));
  else if (par.lista !== '') motivos.push('callback_le_registos:(' + par.lista + ')');
  if (nome && btexto !== null) {
    const refs = referencias(btexto, nome);
    if (refs.length !== 2) motivos.push('referencias_no_bloco=' + refs.length);
    if (new RegExp(nome + '\\s*\\.\\s*(disconnect|takeRecords)\\s*\\(').test(btexto)) motivos.push('observador_tem_estado:disconnect_ou_takeRecords');
  }
  let ini = site.pos, fim = site.pos_fim;
  const fecha_construtor = site.pos_observe - site.distancia;
  const entre = texto.slice(fecha_construtor + 1, site.pos_observe);
  const entre_so_pontos = so_brancos_e_pontos(entre);
  const entre_receptor = nome !== null && new RegExp('^[\\s;]*' + nome.replace(/\$/g, '\\$') + '[\\s;]*$').test(entre);
  if (nome && motivos.length === 0 && bloco) {
    const m = new RegExp('(?:const|let|var)\\s+' + nome.replace(/\$/g, '\\$') + '\\s*=\\s*new MutationObserver').exec(btexto);
    const decl = m ? bloco.corpo_ini + m.index : -1;
    if (decl < 0) motivos.push('declaracao_nao_localizada_no_bloco');
    else if (!entre_so_pontos && !entre_receptor) motivos.push('texto_entre_declaracao_e_observe:' + JSON.stringify(entre.trim().slice(0, 40)));
    else ini = decl;
  } else if (!nome && motivos.length === 0 && !entre_so_pontos) {
    motivos.push('texto_entre_construtor_e_observe:' + JSON.stringify(entre.trim().slice(0, 40)));
  }
  return {
    motivos, nome, ini, fim, par, bloco, distancia: site.distancia, cruza_linha: site.cruza_linha,
    entre, entre_receptor, javascript: site.javascript, adiado: site.adiado, tipo_bloco: bloco ? bloco.tipo : null,
  };
}

function escolher_balde(buckets) {
  if (!Array.isArray(buckets) || buckets.length === 0) aborta('o registo nao traz ganchos.assinaturas_do_body — o balde nao teria origem');
  const ordenado = buckets.slice().sort((a, b) => b.contagem - a.contagem);
  const topo = ordenado[0];
  const segundo = ordenado[1] || { contagem: 0, assinatura: '(sem concorrente)' };
  if (ordenado.length > 1 && segundo.contagem === topo.contagem) {
    aborta('empate no balde maximo (' + topo.contagem + ' em ' + JSON.stringify(topo.assinatura) + ' contra ' + JSON.stringify(segundo.assinatura) + ') — a dobra nao escolhe por preferencia');
  }
  return { topo, concorrencias: buckets.length, como_escolhida: 'contagem maxima unica: ' + topo.contagem + ' contra ' + segundo.contagem };
}

// ---------------------------------------------------------------- aplicar, inverter, sobrepor
function aplicar(texto, ops) {
  const ordenadas = ops.slice().sort((a, b) => b.ini - a.ini);
  let saida = texto;
  for (const op of ordenadas) {
    const fatia = saida.slice(op.ini, op.fim);
    if (fatia !== op.antes) {
      aborta('a operacao ' + op.id + ' nao bate com o disco: esperava ' + JSON.stringify(op.antes.slice(0, 70)) + ', li ' + JSON.stringify(fatia.slice(0, 70)));
    }
    saida = saida.slice(0, op.ini) + op.depois + saida.slice(op.fim);
  }
  return saida;
}

function inverter(texto_produto, ops) {
  // ordem ascendente: ao desfazer cada operacao, o prefixo do produto volta aos bytes da base,
  // por isso a coordenada seguinte e a coordenada de origem — nenhuma aritmetica de deslocamento.
  const ordem = ops.map((o, i) => ({ o, i })).sort((a, b) => (a.o.ini - b.o.ini) || (b.i - a.i));
  let saida = texto_produto;
  for (const { o: op } of ordem) {
    const fim = op.ini + op.depois.length;
    if (saida.slice(op.ini, fim) !== op.depois) {
      return { bate: false, em: op.id, esperava: op.depois.slice(0, 70), leu: saida.slice(op.ini, fim).slice(0, 70), texto: null };
    }
    saida = saida.slice(0, op.ini) + op.antes + saida.slice(fim);
  }
  return { bate: true, texto: saida, em: null };
}

function sobreposicoes(ops) {
  const ordem = ops.slice().sort((a, b) => a.ini - b.ini);
  const violadas = [];
  for (let i = 1; i < ordem.length; i++) {
    const a = ordem[i - 1], b = ordem[i];
    if (a.ini === a.fim && b.ini === b.fim && a.ini === b.ini) violadas.push(a.id + ' e ' + b.id + ' inserem no mesmo ponto');
    else if (a.fim > b.ini && a.ini !== a.fim) violadas.push(a.id + ' cobre ' + b.id);
  }
  return violadas;
}

// ---------------------------------------------------------------- as tres linhas do ledger
function ops_da_dobra(texto, registo, linhas, bs) {
  const escolha = escolher_balde(registo.ganchos.assinaturas_do_body);
  const balde = escolha.topo;
  const meus = {};
  for (const s of ganchos(texto)) if (s.classe === 'lido' && meus[s.linha] === undefined) meus[s.linha] = s;
  const votos = {};
  const nomeadas = registo.ganchos.reconciliacao_com_a_regua_do_produtor.sitios_que_movem_a_contagem_do_body;
  for (const v of (nomeadas && nomeadas.linhas ? nomeadas.linhas : [])) votos[v.linha] = v;
  const ops = [];
  const dobrados = [];
  const recusados = [];
  for (const linha of balde.linhas) {
    const site = meus[linha];
    const d = decidir(site, balde, texto, linhas, bs);
    if (d.motivos.length) {
      recusados.push({
        linha,
        alvo_lido_por_esta_regua: site ? site.alvo : null,
        alvo_do_balde_no_registo: String(balde.assinatura).split('|')[0],
        motivos: d.motivos,
        causa_ja_nomeada_no_registo: votos[linha] ? votos[linha].causa : null,
      });
      continue;
    }
    const fim = d.fim + (texto[d.fim] === ';' ? 1 : 0);
    const depois = NOME_DO_GANCHO + '.add(' + site.callback + ');';
    ops.push({ id: 'dobra_' + linha, tipo: d.nome ? 'substituir_declaracao_e_observe' : 'substituir_span', ini: d.ini, fim, antes: texto.slice(d.ini, fim), depois, linha });
    dobrados.push({
      linha, forma: d.nome ? 'nomeado' : 'inline', identificador: d.nome, alvo_lido: site.alvo,
      callback_bytes: bytes_de(site.callback), callback_md5: md5(site.callback),
      depois_bytes: bytes_de(depois), depois_md5: md5(depois),
      distancia: d.distancia, cruza_linha: d.cruza_linha, entre_receptor: d.entre_receptor,
      entre_bytes: bytes_de(d.entre), bloco_javascript: d.javascript, bloco_adiado: d.adiado, bloco_tipo: d.tipo_bloco,
      linhas_no_span: novos(d.antes) + 1,
    });
  }
  return { ops, dobrados, recusados, balde, concorrencias: escolha.concorrencias, como_escolhida: escolha.como_escolhida };
}

function ops_do_menu(texto, linhas, off, bs, registo) {
  const its = intervalos(texto);
  const por_alvo = (agulha) => its.filter((x) => x.classe === 'periodo_literal' && x.callback.indexOf(agulha) >= 0);
  const a = por_alvo('syncNavigationA11y');
  const b = por_alvo('positionLia');
  if (a.length !== 1 || b.length !== 1) aborta('os pollers do menu nao sao unicos por esta regua (syncNavigationA11y=' + a.length + ', positionLia=' + b.length + ') — nada se apaga por lista lembrada');
  const bloco = blocoDePos(bs, a[0].pos);
  if (!bloco) aborta('o bloco dos pollers nao foi localizado');
  if (blocoDePos(bs, b[0].pos) !== bloco) aborta('os dois pollers nomeados nao vivem no mesmo bloco de script — a fiao medida nao cobre os dois');
  const btexto = texto.slice(bloco.corpo_ini, bloco.corpo_fim);
  const ouvintes = [];
  const re = /addEventListener\(\s*['"]([^'"]+)['"]\s*,\s*([A-Za-z_$][\w$]*)/g;
  let m;
  while ((m = re.exec(btexto)) !== null) ouvintes.push({ evento: m[1], alvo: m[2], pos: bloco.corpo_ini + m.index });
  const gh = ganchos(btexto).filter((s) => s.classe === 'lido');
  const fiao = {
    ouvintes_no_bloco: ouvintes.map((o) => o.evento + ':' + o.alvo),
    resize: ouvintes.some((o) => o.evento === 'resize'),
    scroll: ouvintes.some((o) => o.evento === 'scroll'),
    app_ready: ouvintes.some((o) => o.evento === 'uniesco:app-ready'),
    clique: ouvintes.some((o) => o.evento === 'click'),
    navegacao_ja_escutada_no_bloco: ouvintes.filter((o) => o.evento === 'uniesco:navigation').length,
    observador_do_body_com_filtros: gh.some((s) => s.alvo === 'document.body' && s.opcoes.indexOf('attributes:true') >= 0 && s.opcoes.indexOf("'class'") >= 0),
  };
  const falta = [];
  for (const eixo of ['resize', 'scroll', 'app_ready', 'clique', 'observador_do_body_com_filtros']) if (!fiao[eixo]) falta.push(eixo);
  const ancora = ouvintes.find((o) => o.evento === 'uniesco:app-ready');
  const aplicavel = falta.length === 0 && Boolean(ancora) && fiao.navegacao_ja_escutada_no_bloco === 0;
  const ops = [];
  if (aplicavel) {
    const linha_ancora = linhas[linhaDaPos(off, ancora.pos) - 1] || '';
    if (/\);\s*$/.test(linha_ancora) === false) aborta('a linha da ancora nao fecha com ponto e virgula: ' + JSON.stringify(linha_ancora.trim().slice(0, 60)) + ' — inserir no fim dela poderia cair dentro duma expressao');
    const pos = off[linhaDaPos(off, ancora.pos) - 1] + linha_ancora.length;
    const recuo = (/^(\s*)/.exec(linha_ancora) || ['', ''])[1];
    ops.push({
      id: 'menu_ouvinte', tipo: 'inserir_apos_ouvinte', ini: pos, fim: pos, antes: '',
      depois: '\n' + recuo + "window.addEventListener('uniesco:navigation', " + ancora.alvo + ');',
      motivo: 'o feixe dispara o evento e este bloco ainda nao o escuta: a escrita periodica passa a ter gatilho',
    });
  }
  for (const par of [['poller_900', a[0]], ['poller_1200', b[0]]]) {
    const ini = off[par[1].linha - 1];
    const linha_texto = linhas[par[1].linha - 1];
    ops.push({
      id: 'menu_' + par[0], tipo: 'remover_linha_inteira', ini, fim: ini + linha_texto.length + 1,
      antes: linha_texto + '\n', depois: '',
      linha: par[1].linha, periodo: par[1].periodo, callback_md5: md5(par[1].callback),
      depois_md5: md5(''), depois_bytes: 0,
      motivo: 'escrita periodica no DOM substituida pelo fio de eventos ja medido no mesmo bloco',
    });
  }
  const disparos = [];
  for (let n = 1; n <= linhas.length; n++) if (/dispatchEvent\(\s*new CustomEvent\(\s*['"]uniesco:navigation/.test(linhas[n - 1] || '')) disparos.push(n);
  const ouvintes_do_evento = contagem(texto, "addEventListener('uniesco:navigation'") + contagem(texto, 'addEventListener("uniesco:navigation"');
  return {
    ops, fiao, faltam_na_fiao: falta, bloco: [linhaDaPos(off, bloco.corpo_ini), linhaDaPos(off, bloco.corpo_fim)],
    linhas_dos_pollers: [a[0].linha, b[0].linha], periodos: [a[0].periodo, b[0].periodo],
    navegacao_disparada_em: disparos, ouvintes_do_evento_no_feixe: ouvintes_do_evento,
    aplicado: aplicavel,
    motivo_recusa: falta.length ? 'fiao_insuficiente:' + falta.join(',') : (!ancora ? 'sem_ancora_app_ready' : (fiao.navegacao_ja_escutada_no_bloco ? 'bloco_ja_escuta_o_evento' : null)),
    poller_1200_nomeado_no_registo: (registo.escritores.linhas_dos_com_periodo_1200 || []).indexOf(b[0].linha) >= 0,
    poller_900_nomeado_no_registo: (registo.escritores.linhas_dos_com_periodo_1200 || []).indexOf(a[0].linha) >= 0,
  };
}

function ops_do_rotulo(texto, linhas, off) {
  const guardas = [];
  for (let n = 1; n <= linhas.length; n++) if (/if\s*\(\s*!\s*\w+\.dataset\.photoNavReady\s*\)\s*\{/.test(linhas[n - 1] || '')) guardas.push(n);
  if (guardas.length !== 1) aborta('a guarda photoNavReady aparece ' + guardas.length + ' vezes — o alvo da RM-2.8 deixaria de ter endereco medido');
  const guarda = guardas[0];
  const anterior = linhas[guarda - 2] === undefined ? '' : linhas[guarda - 2];
  if (/button\.innerHTML\s*=/.test(anterior) === false) {
    return { ops: [], guarda, aplicado: false, motivo: 'a linha anterior a guarda nao e o escritor do rotulo: ' + JSON.stringify(anterior.trim().slice(0, 60)) };
  }
  const linha_depois = linhas[guarda] === undefined ? '' : linhas[guarda];
  const recuo_guarda = (/^(\s*)/.exec(linhas[guarda - 1])[1] || '').length;
  const recuo_interior = (/^(\s*)/.exec(linha_depois)[1] || '').length;
  if (recuo_interior <= recuo_guarda) {
    return { ops: [], guarda, aplicado: false, motivo: 'a linha dentro da guarda nao esta mais recuada que a guarda (' + recuo_interior + ' <= ' + recuo_guarda + ') — nao ha onde inserir sem sair do bloco' };
  }
  const fragmento = anterior.trim();
  const recuo_lido = (/^(\s*)/.exec(linha_depois) || ['', ''])[1];
  const depois = '\n' + recuo_lido + fragmento;
  const ini = off[guarda - 2];
  const pos_insert = off[guarda - 1] + linhas[guarda - 1].length;
  return {
    ops: [
      { id: 'rotulo_poe', tipo: 'inserir_dentro_da_guarda', ini: pos_insert, fim: pos_insert, antes: '', depois, depois_md5: md5(depois), depois_bytes: bytes_de(depois) },
      { id: 'rotulo_tira', tipo: 'remover_linha_inteira', ini, fim: ini + anterior.length + 1, antes: anterior + '\n', depois: '', depois_md5: md5(''), depois_bytes: 0 },
    ],
    guarda, linha: guarda - 1, aplicado: true, motivo: null,
    recuo_antes: (/^(\s*)/.exec(anterior)[1] || '').length, recuo_depois: recuo_interior,
    recuo_lido_bytes: bytes_de(recuo_lido), recuo_com_tabulacao: recuo_lido.indexOf('\t') >= 0,
    fragmento, fragmento_bytes: bytes_de(fragmento), fragmento_md5: md5(fragmento),
    nao_ascii_no_fragmento: (fragmento.match(/[^\x00-\x7F]/g) || []).length,
  };
}

function ancora_do_helper(texto, linhas) {
  const idx_csp = texto.indexOf('Content-Security-Policy');
  if (idx_csp < 0) aborta('a meta da CSP nao foi lida no feixe — o helper nao teria onde assentar depois dela');
  const m = /<style id="([^"]+)"/.exec(texto);
  if (!m) aborta('nenhum style com id foi achado no feixe — a ancora do helper nao existe');
  const agulha = '<style id="' + m[1] + '"';
  const n = contagem(texto, agulha);
  if (n !== 1) aborta('a ancora lida do feixe (id=' + m[1] + ') aparece ' + n + ' vezes — nada se insere por posicao ambigua');
  const pos = texto.indexOf(agulha);
  if (pos < idx_csp) aborta('a ancora cai antes da CSP (pos ' + pos + ' contra ' + idx_csp + ') — o script injectado ficaria fora da politica que o autoriza');
  return { pos, id: m[1], linha: linhaDaPos(offsets(linhas), pos), idx_csp, ocorrencias: n };
}

// ---------------------------------------------------------------- compilar
function compilar(texto, rotulo) {
  const bs = blocos(texto);
  let js = 0, nao_js = 0, plain = 0, plain_quebras = 0;
  const posicoes = [];
  const erros = [];
  for (const b of bs) {
    const corpo = texto.slice(b.corpo_ini, b.corpo_fim);
    if (!b.javascript) {
      nao_js++;
      // os blocos adiados sao fonte JavaScript que a portaria vai avaliar: a dobra cai neles,
      // por isso a sintaxe deles e eixo proprio de conferencia — nao fica dentro de `quebras`.
      if (b.tipo !== 'text/plain') continue;
      plain++;
      try { new vm.Script(corpo, { filename: rotulo + ':plain' }); }
      catch (erro) { plain_quebras++; if (erros.length < 4) erros.push('plain@' + b.corpo_ini + ':' + String(erro.message).slice(0, 80)); }
      continue;
    }
    js++;
    try { new vm.Script(corpo, { filename: rotulo }); }
    catch (erro) { posicoes.push(b.corpo_ini); if (erros.length < 4) erros.push(String(erro.message).slice(0, 110)); }
  }
  return { blocos: bs.length, javascript: js, nao_javascript: nao_js, plain, plain_quebras, quebras: posicoes.length, posicoes, erros };
}

// ---------------------------------------------------------------- o derivador
function derivar(texto, registo) {
  const linhas = texto.split('\n');
  const off = offsets(linhas);
  const bs = blocos(texto);
  const g_antes = ganchos(texto);
  const i_antes = intervalos(texto);
  const dobra = ops_da_dobra(texto, registo, linhas, bs);
  const menu = ops_do_menu(texto, linhas, off, bs, registo);
  const rotulo = ops_do_rotulo(texto, linhas, off);
  const ancora = ancora_do_helper(texto, linhas);
  const ops = [{
    id: 'helper_dispatcher', tipo: 'inserir_antes_da_ancora', ini: ancora.pos, fim: ancora.pos, antes: '',
    depois: TEXTO_DO_HELPER, depois_md5: md5(TEXTO_DO_HELPER), depois_bytes: bytes_de(TEXTO_DO_HELPER),
    motivo: 'dispatcher unico do corpo, depois da CSP e antes do primeiro style com id',
  }].concat(dobra.ops, menu.ops, rotulo.ops);
  for (const op of dobra.ops) op.depois_md5 = md5(op.depois);
  for (const op of menu.ops) if (op.depois_md5 === undefined) op.depois_md5 = md5(op.depois);
  const sobrepostas = sobreposicoes(ops);
  const produto = aplicar(texto, ops);
  const linhas_produto = produto.split('\n');
  const g_depois = ganchos(produto);
  const i_depois = intervalos(produto);
  const inv = inverter(produto, ops);
  const antes = {
    linhas: linhas.length, bytes: bytes_de(texto), md5: md5(texto),
    ganchos: g_antes.length,
    do_body: g_antes.filter((s) => s.alvo === 'document.body').length,
    setInterval: i_antes.length,
    com_periodo_1200: i_antes.filter((s) => s.periodo === 1200).length,
    ouvintes_do_evento: contagem(texto, "addEventListener('uniesco:navigation'") + contagem(texto, 'addEventListener("uniesco:navigation"'),
    linhas_com_nao_ascii: linhas.filter((l) => /[^\x00-\x7F]/.test(l)).length,
    compilacao: compilar(texto, 'base'),
  };
  const depois = {
    linhas: linhas_produto.length, bytes: bytes_de(produto), md5: md5(produto),
    ganchos: g_depois.length,
    do_body: g_depois.filter((s) => s.alvo === 'document.body').length,
    helper_ganchos: g_depois.filter((s) => s.callback === 'despachar').length,
    helper_no_body: g_depois.filter((s) => s.callback === 'despachar' && s.alvo === 'document.body').length,
    setInterval: i_depois.length,
    com_periodo_1200: i_depois.filter((s) => s.periodo === 1200).length,
    ouvintes_do_evento: contagem(produto, "addEventListener('uniesco:navigation'") + contagem(produto, 'addEventListener("uniesco:navigation"'),
    linhas_com_nao_ascii: linhas_produto.filter((l) => /[^\x00-\x7F]/.test(l)).length,
    compilacao: compilar(produto, 'produto'),
    tag_do_helper: contagem(produto, '<script id="' + ID_DO_HELPER + '">'),
    chamadas_do_add: contagem(produto, NOME_DO_GANCHO + '.add('),
  };
  const md5_das_linhas = {};
  for (const l of linhas_produto) { const k = md5(l.trim()); md5_das_linhas[k] = (md5_das_linhas[k] || 0) + 1; }
  return { texto_base: texto, texto_produto: produto, linhas_produto, md5_das_linhas, ops, sobrepostas, antes, depois, dobra, menu, rotulo, ancora, inversao: inv };
}

// ---------------------------------------------------------------- portoes
function portoes(r, registo) {
  const P = [];
  const pae = (nome, esperado, obtido, nota) => P.push({ nome, esperado, obtido, ok: String(esperado) === String(obtido), nota: nota === undefined ? null : nota });

  pae('balde: o campo de linhas bate com a contagem declarada no registo', r.dobra.balde.contagem, r.dobra.balde.linhas.length, 'confronto dentro do proprio registo, nao assumido');
  pae('balde: dobrados + recusados = sitios do balde', r.dobra.balde.linhas.length, r.dobra.dobrados.length + r.dobra.recusados.length, 'escolhido por ' + r.dobra.como_escolhida + ' entre ' + r.dobra.concorrencias + ' assinaturas');
  pae('balde: todo o recusado sai com causa nomeada', 0, r.dobra.recusados.filter((x) => (x.motivos || []).length === 0).length,
    r.dobra.recusados.length ? r.dobra.recusados.map((x) => 'linha ' + x.linha + ' [' + x.motivos.join(' + ') + ']').join(' ; ') : 'nenhum recusado nesta corrida');
  pae('balde: todo o dobrado confirma o alvo do balde por esta regua', r.dobra.dobrados.length, r.dobra.dobrados.filter((d) => d.alvo_lido === String(r.dobra.balde.assinatura).split('|')[0]).length, 'clausula por sitio, nunca pelo agregado');
  pae('balde: distancia construtor-observe dentro da janela lida do registo', 0, r.dobra.dobrados.filter((d) => d.distancia > registo.ganchos.janela_de_emparelhamento.valor).length,
    'janela=' + registo.ganchos.janela_de_emparelhamento.valor + ' (origem ' + registo.ganchos.janela_de_emparelhamento.origem + ':' + registo.ganchos.janela_de_emparelhamento.linha + ')');
  pae('balde: cada dobra vive num bloco cujo tipo e lido, nunca assumido', r.dobra.dobrados.length, r.dobra.dobrados.filter((d) => typeof d.bloco_tipo === 'string').length,
    'tipos dobrados: ' + (function () { const h = {}; for (const d of r.dobra.dobrados) { const k = d.bloco_tipo === '' ? '(sem tipo)' : d.bloco_tipo; h[k] = (h[k] || 0) + 1; } return Object.keys(h).length ? Object.keys(h).map((k) => k + '=' + h[k]).join(', ') : 'nenhuma dobra'; })());

  pae('menu: a fiao medida no bloco cobre os eixos que substituem o poller', 0, r.menu.faltam_na_fiao.length, r.menu.faltam_na_fiao.length ? 'faltam: ' + r.menu.faltam_na_fiao.join(',') : r.menu.fiao.ouvintes_no_bloco.join(' '));
  pae('menu: o evento que passo a escutar existe como disparo no feixe', true, r.menu.navegacao_disparada_em.length > 0, 'disparado nas linhas ' + r.menu.navegacao_disparada_em.join(','));
  pae('menu: exactamente dois polers removidos com periodos lidos', 2, r.menu.ops.filter((o) => o.tipo === 'remover_linha_inteira').length, 'linhas ' + r.menu.linhas_dos_pollers.join(' e ') + ', periodos ' + r.menu.periodos.join(' e ') + ' ms');
  pae('menu: o ouvinte do evento no produto e um a mais que na base', r.antes.ouvintes_do_evento + 1, r.depois.ouvintes_do_evento, 'prova de que a insercao nao duplicou nem falhou');
  pae('menu: o poler de 1200 estava nomeado no registo e o de 900 nao', 'verdadeiro/falso', (r.menu.poller_1200_nomeado_no_registo ? 'verdadeiro' : 'falso') + '/' + (r.menu.poller_900_nomeado_no_registo ? 'verdadeiro' : 'falso'), 'escritores.linhas_dos_com_periodo_1200 tem ' + registo.escritores.linhas_dos_com_periodo_1200.length + ' linhas');

  pae('rotulo: uma linha do produto, e uma so, traz o md5 do fragmento lido da base', 1, (function () {
    if (!r.rotulo.aplicado) return 'nao aplicado';
    return r.md5_das_linhas[r.rotulo.fragmento_md5] || 0;
  })(), 'recuo ' + r.rotulo.recuo_antes + ' -> ' + r.rotulo.recuo_depois + ' (bytes ' + r.rotulo.recuo_lido_bytes + ', tabulacao=' + r.rotulo.recuo_com_tabulacao + '): diagnostico de indentacao, nao de perda');
  pae('rotulo: o fragmento cai depois da abertura da guarda', true, (function () {
    if (!r.rotulo.aplicado) return false;
    const idx_guarda = r.texto_produto.indexOf('photoNavReady');
    const idx_frag = r.texto_produto.indexOf(r.rotulo.fragmento);
    return idx_frag >= 0 && idx_frag > idx_guarda;
  })(), 'a posicao le-se no produto, nao na intencao');
  pae('rotulo: o escritor existe uma so vez no ficheiro inteiro', 1, r.rotulo.aplicado ? contagem(r.texto_produto, r.rotulo.fragmento) : -1, 'uma copia fora e dentro da guarda seria a mesma linha contada duas vezes');
  pae('rotulo: o glifo nao se perdeu (linhas com nao-ASCII do lado de la)', r.antes.linhas_com_nao_ascii, r.depois.linhas_com_nao_ascii, 'contado por codepoint; a linha muda de lugar, nao de bytes');

  pae('operacoes: spans disjuntos', 0, r.sobrepostas.length, r.sobrepostas.length ? r.sobrepostas.join(' | ') : r.ops.length + ' operacoes, nenhuma sobreposta');
  const escritas = r.ops.filter((o) => o.depois !== '');
  pae('operacoes: cada escrita planeada se le inteira no produto', escritas.length, escritas.filter((o) => r.texto_produto.indexOf(o.depois) >= 0).length,
    'regua de texto integral por operacao (o `depois_md5` de cada uma fica no registo); uma linha aparada nao conteria o plano todo');
  pae('produto: as linhas batem com a soma das operacoes', r.antes.linhas + r.ops.reduce((s, o) => s + novos(o.depois) - novos(o.antes), 0), r.depois.linhas, 'novo por novo, sem digito lembrado');
  pae('produto: os bytes batem com a soma das operacoes', r.antes.bytes + r.ops.reduce((s, o) => s + bytes_de(o.depois) - bytes_de(o.antes), 0), r.depois.bytes, 'utf8 dos dois lados; contar caracteres seria a armadilha de 29/11');
  pae('produto: retirar as operacoes restaura os bytes da base', r.antes.md5, r.inversao.bate ? md5(r.inversao.texto) : 'DIVERGE em ' + String(r.inversao.em), 'prova global: um byte fora das operacoes quebrava a inversao');

  pae('contagens: os construtores caem pelas dobras e sobem um pelo helper', r.antes.ganchos - r.dobra.dobrados.length + 1, r.depois.ganchos, 'esta regua le ' + r.antes.ganchos + ' na base; o registo da p243 afirma ' + registo.ganchos.construtores);
  pae('contagens: os ganchos do body caem pelas dobras do balde e sobem um pelo helper', r.antes.do_body - r.dobra.dobrados.filter((d) => d.alvo_lido === 'document.body').length + 1, r.depois.do_body,
    'esta regua le ' + r.antes.do_body + ' no corpo; o registo da p243 afirma ' + registo.ganchos.sobre_document_body + ' — a diferenca sai no portao dos recusados');
  pae('contagens: os setInterval caem exactamente pelos polers removidos', r.antes.setInterval - r.menu.periodos.length, r.depois.setInterval, 'base=' + r.antes.setInterval + ' por esta regua, registo da p243=' + registo.escritores.setInterval_ocorrencias);
  pae('contagens: as linhas de 1200 ms caem pelo poler de 1200, nao pelo timer da RM-2.8', r.antes.com_periodo_1200 - r.menu.periodos.filter((p) => p === 1200).length, r.depois.com_periodo_1200, 'o `setInterval(syncNav, 1200)` fica: a linha pedia a guarda');

  pae('helper: exactamente uma tag nova no produto', 1, r.depois.tag_do_helper, 'id lido do produto');
  pae('helper: exactamente um observador com o dispatcher', 1, r.depois.helper_ganchos, 'callback lido como despachar por esta regua');
  pae('helper: esse observador assenta no body', 1, r.depois.helper_no_body, 'alvo lido, nao afirmado');
  pae('helper: as chamadas do gancho no produto somam as dobras', r.dobra.dobrados.length, r.depois.chamadas_do_add, 'nenhuma dobra a mais, nenhuma a menos');
  pae('compilacao: o helper acrescenta exactamente um bloco javascript', r.antes.compilacao.javascript + 1, r.depois.compilacao.javascript, 'blocos=' + r.antes.compilacao.blocos + '->' + r.depois.compilacao.blocos + ', nao-js=' + r.antes.compilacao.nao_javascript);
  pae('compilacao: os blocos que quebravam antes sao os mesmos depois', r.antes.compilacao.quebras, r.depois.compilacao.quebras, (r.depois.compilacao.erros || []).join(' / ') || 'nenhuma quebra dos dois lados');
  pae('compilacao: os blocos adiados (text/plain) nao ganham quebra de sintaxe', r.antes.compilacao.plain_quebras, r.depois.compilacao.plain_quebras,
    'blocos adiados=' + r.antes.compilacao.plain + '->' + r.depois.compilacao.plain + '; e nestes que vivem ' + r.dobra.dobrados.filter((d) => d.bloco_tipo === 'text/plain').length + ' das dobras');
  return P;
}

// ---------------------------------------------------------------- portoes de fronteira (leem-se antes de qualquer escrita)
function portao_da_base(registo, medido_agora) {
  const saida = [];
  const pae = (campo, esperado, obtido) => saida.push({ campo, esperado, obtido, ok: String(esperado) === String(obtido) });
  pae('bytes', registo.medido.bytes, medido_agora.bytes);
  pae('md5', registo.medido.md5, medido_agora.md5);
  pae('linhas', registo.medido.linhas, medido_agora.linhas);
  return saida;
}

function portao_do_emissor(registo, lido) {
  return [
    { campo: 'emissor_bytes', esperado: registo.emissor_bytes, obtido: lido.bytes, ok: registo.emissor_bytes === lido.bytes },
    { campo: 'emissor_md5', esperado: registo.emissor_md5, obtido: lido.md5, ok: registo.emissor_md5 === lido.md5 },
  ];
}

function guarda_de_saida(saida_absoluta, existe, base_absoluta) {
  const erros = [];
  if (/^bfr-candidata-v148/.test(basename(saida_absoluta)) === false) erros.push('a saida chama-se ' + basename(saida_absoluta) + ' — o nome nao declara a versao derivada');
  if (existe) erros.push('a saida ja existe: ' + saida_absoluta + ' — nunca se sobrescreve um candidato, a corrida nova leva sufixo e diretorio novos');
  if (resolve(base_absoluta) === resolve(saida_absoluta)) erros.push('a saida e a propria base — escrever ali destruiria os bytes identicos ao ar');
  return erros;
}

function valida_sufixo(s) {
  if (typeof s !== 'string' || /^[a-z0-9]{2,12}$/.test(s) === false) aborta('o sufixo nao cabe em ^[a-z0-9]{2,12}$: ' + JSON.stringify(s));
  return s;
}

// ---------------------------------------------------------------- correr de verdade
function executar() {
  const t0 = Date.now();
  const sufixo = valida_sufixo(flag('sufixo') || '');
  const base_dir = flag('base');
  const saida_dir = flag('saida');
  const registo_caminho = flag('registo');
  if (!base_dir || !saida_dir || !registo_caminho) aborta('faltam flags obrigatorias: --base=<dir> --saida=<dir> --registo=<json da p243> --sufixo=<s> — nada tem default, para a corrida nao ler um ficheiro velho');
  const base = resolve(base_dir);
  const saida = resolve(saida_dir);
  const feixe = join(base, 'index.html');
  if (existsSync(feixe) === false) aborta('o feixe da base nao existe em ' + feixe);
  const guardas = guarda_de_saida(saida, existsSync(saida), base);
  if (guardas.length) aborta(guardas.join(' ; '));
  const registo = JSON.parse(readFileSync(resolve(registo_caminho), 'utf8'));

  const bruto = readFileSync(feixe);
  const texto = bruto.toString('utf8');
  const linhas = texto.split('\n');
  const fronteira = []
    .concat(portao_da_base(registo, { bytes: bruto.length, md5: md5(bruto), linhas: linhas.length }).map((x) => ({ nome: 'fronteira: a base bate com registo.medido (' + x.campo + ')', esperado: x.esperado, obtido: x.obtido, ok: x.ok })))
    .concat(portao_do_emissor(registo, (() => {
      const p = resolve(join(REPO, registo.peca));
      if (existsSync(p) === false) return { bytes: 'ausente:' + registo.peca, md5: 'ausente' };
      const b = readFileSync(p);
      return { bytes: b.length, md5: md5(b) };
    })()).map((x) => ({ nome: 'fronteira: o emissor da p243 e o mesmo do registo (' + x.campo + ')', esperado: x.esperado, obtido: x.obtido, ok: x.ok })));
  fronteira.push({
    nome: 'fronteira: o registo da p243 esta verde e assinado', esperado: 'P243_MEDIDA_OK/' + registo.portoes.length,
    obtido: registo.veredito + '/' + registo.portoes.filter((x) => x.ok).length,
    ok: registo.veredito === 'P243_MEDIDA_OK' && registo.portoes.every((x) => x.ok === true),
    nota: 'um registo vermelho nao pode servir de expectativa',
  });
  fronteira.push({
    nome: 'fronteira: a identidade com o ar esta declarada no registo', esperado: 'identico_ao_ar/true/true',
    obtido: [registo.identidade.modo, registo.identidade.espera, registo.identidade.obtido].join('/'),
    ok: registo.identidade.modo === 'identico_ao_ar' && registo.identidade.espera === true && registo.identidade.obtido === true,
    nota: 'registo lido: ' + registo.identidade.registo + ', ar: ' + registo.identidade.ar.versao + ' ' + registo.identidade.ar.md5,
  });

  const r = derivar(texto, registo);
  const P = fronteira.concat(portoes(r, registo));
  const vermelhos = P.filter((x) => x.ok === false);
  const registo_de_saida = {
    peca: PECA,
    sufixo,
    em: new Date().toISOString(),
    emissor_bytes: bytes_de(readFileSync(CAMINHO_DA_PECA, 'utf8')),
    emissor_md5: md5(readFileSync(CAMINHO_DA_PECA)),
    espera_de: {
      registo: registo_caminho, peca: registo.peca, veredito: registo.veredito,
      emissor_md5_do_registo: registo.emissor_md5, janela_lida: registo.ganchos.janela_de_emparelhamento,
    },
    base: { caminho: registo.medido.caminho, bytes: bruto.length, md5: md5(bruto), linhas: linhas.length, diretorio: basename(base) },
    saida: { diretorio: basename(saida), escrita: false },
    linhas_do_ledger: [
      { linha: 'RM-4.1 / PEN-18', remedio_dito_no_ledger: 'dispatcher unico por assinatura do body', acao_aplicada: r.dobra.dobrados.length + ' sitios dobrados, ' + r.dobra.recusados.length + ' recusados com causa', balde: r.dobra.balde.assinatura, escolhido_por: r.dobra.como_escolhida },
      { linha: 'RM-2.8 / PEN-19', remedio_dito_no_diario: 'mover a atribuicao do rotulo para dentro da guarda photoNavReady (item 8.c, 19/10)', acao_aplicada: r.rotulo.aplicado ? 'movido na linha ' + r.rotulo.linha + ' para dentro da guarda da linha ' + r.rotulo.guarda : 'nao aplicado: ' + r.rotulo.motivo, timer_mantido: true, divergencia_da_opcao_escolhida: 'a letra da opcao dizia substituir o timer por rAF; o remedio DITO na linha e a guarda. Segui a linha, nao a letra: apagar o timer seria alargar a pendencia para alem do que ela pede.' },
      { linha: 'RM-2.1 / PEN-01', remedio_dito_no_ledger: '0 escritas periodicas residuais no menu', acao_aplicada: r.menu.aplicado ? 'polers das linhas ' + r.menu.linhas_dos_pollers.join(' e ') + ' removidos; ouvinte do evento inserido' : 'nao aplicado: ' + r.menu.motivo_recusa, fiao_medida_no_bloco: r.menu.fiao.ouvintes_no_bloco, evento_disparado_em: r.menu.navegacao_disparada_em },
    ],
    dobrados: r.dobra.dobrados,
    recusados: r.dobra.recusados,
    contagens: { antes: r.antes, depois: r.depois, contra_o_registo: { construtores: registo.ganchos.construtores, body: registo.ganchos.sobre_document_body, setInterval: registo.escritores.setInterval_ocorrencias, linhas_de_1200: registo.escritores.linhas_dos_com_periodo_1200.length } },
    operacoes: r.ops.map((o) => ({ id: o.id, tipo: o.tipo, linha: o.linha || null, ini: o.ini, fim: o.fim, antes_bytes: bytes_de(o.antes), depois_bytes: bytes_de(o.depois), depois_md5: o.depois_md5, motivo: o.motivo || null })),
    sobrepostas: r.sobrepostas,
    inversao: { bate: r.inversao.bate, em: r.inversao.em, md5_restaurado: r.inversao.texto ? md5(r.inversao.texto) : null, md5_da_base: r.antes.md5 },
    ancora: r.ancora,
    rotulo: { guarda: r.rotulo.guarda, linha: r.rotulo.linha || null, aplicado: r.rotulo.aplicado, motivo: r.rotulo.motivo || null, recuo_antes: r.rotulo.recuo_antes || null, recuo_depois: r.rotulo.recuo_depois || null, fragmento_bytes: r.rotulo.fragmento_bytes || null, fragmento_md5: r.rotulo.fragmento_md5 || null, nao_ascii_no_fragmento: r.rotulo.nao_ascii_no_fragmento || 0, glifo_dactilografado_nesta_peca: false },
    menu: { aplicado: r.menu.aplicado, bloco: r.menu.bloco, linhas_dos_pollers: r.menu.linhas_dos_pollers, periodos: r.menu.periodos, faltam_na_fiao: r.menu.faltam_na_fiao, motivo_recusa: r.menu.motivo_recusa, navegacao_disparada_em: r.menu.navegacao_disparada_em, ouvintes_do_evento_no_feixe: r.menu.ouvintes_do_evento_no_feixe },
    helper: { id: ID_DO_HELPER, linhas: TEXTO_DO_HELPER.split('\n').length - 1, bytes: bytes_de(TEXTO_DO_HELPER), md5: md5(TEXTO_DO_HELPER), assenta_depois_da_CSP: r.ancora.pos > r.ancora.idx_csp },
    portoes: P,
    veredito: vermelhos.length === 0 ? 'P244_VERDE' : 'P244_VERMELHO',
    duracao_ms: 0,
    o_que_prova: [
      'que os bytes da candidata derivada sao os da base identica ao ar com exactamente N operacoes nomeadas: a inversao das operacoes restaura o md5 da base, pelo que nenhum outro ponto dos 3,6 MB mudou',
      'quantos sitios do balde de assinatura do corpo se dobram e, para cada recusado, a causa medida por predicado (alvo lido, parentesis, referencias no bloco, distancia), com a causa que o registo da p243 ja nomeava ao lado',
      'que o rotulo da RM-2.8 se move para dentro da guarda com os bytes do fragmento (md5 do lido contra o escrito) e que as linhas com caracteres fora do latino nao mudam de conta',
      'que os dois polers da RM-2.1 so saem porque o mesmo bloco ja trata resize, scroll, app-ready, clique e mutacoes com filtro de classe, e que o evento que se passa a escutar existe como disparo no feixe',
      'que as contagens do produto batem com a regua desta peca aplicada aos dois lados (construtores, ganchos do body, setInterval, linhas de 1200 ms) e nao com um digito lembrado do registo alheio',
      'que o dispatcher unico do corpo e um so bloco javascript a mais e um so observador, com as chamadas do gancho a somar as dobras',
    ],
    o_que_NAO_prova: [
      'que o produto funciona no navegador: nada corre aqui. A execucao e o A/B de disparos por segundo ficam no degrau seguinte (p245 e prova local), e o portao de compilacao so prova sintaxe por bloco.',
      'que um sitio dobrado nao volta a registar-se em cada chamada do seu modulo: a dobra preserva a acumulacao original (um registo por chamada), nao a elimina; a guarda de identidade do dispatcher evita o duplicado do MESMO objeto de funcao.',
      'qual dos alvos dum sitio divergente e o elemento observado em execucao — herda a limitacao nomeada no registo da p243.',
      'que a linha do ledger fique fechada: 0 linhas fecham sem publicacao, e a publicacao pede o OK literal do dono.',
    ],
  };
  if (vermelhos.length === 0) {
    mkdirSync(saida);
    const copiados = [];
    const excluidos = [];
    for (const nome of readdirSync(base)) {
      if (nome === 'index.html') continue;
      if (/^certidao-/.test(nome)) { excluidos.push({ nome, causa: 'o certificado da versao anterior nao pertence a uma candidata nova: afirmaria v147 dentro de v148' }); continue; }
      const src = readFileSync(join(base, nome));
      writeFileSync(join(saida, nome), src);
      const volta = readFileSync(join(saida, nome));
      copiados.push({ nome, bytes: src.length, md5: md5(src), md5_de_volta: md5(volta), identico: md5(src) === md5(volta) && src.length === volta.length });
    }
    writeFileSync(join(saida, 'index.html'), r.texto_produto, 'utf8');
    const volta = readFileSync(join(saida, 'index.html'));
    const lido_do_disco = { bytes: volta.length, md5: md5(volta), linhas: volta.toString('utf8').split('\n').length };
    registo_de_saida.saida = {
      diretorio: basename(saida), escrita: true,
      index_html: lido_do_disco,
      bate_com_a_memoria: lido_do_disco.md5 === r.depois.md5 && lido_do_disco.bytes === r.depois.bytes && lido_do_disco.linhas === r.depois.linhas,
      ficheiros_copiados: copiados, ficheiros_excluidos: excluidos,
    };
    const certidao = {
      versao: 'v148-candidata', em: registo_de_saida.em,
      derivada_de: { diretorio: basename(base), md5: r.antes.md5, bytes: r.antes.bytes, linhas: r.antes.linhas, ar: registo.identidade.ar },
      produto: { md5: r.depois.md5, bytes: r.depois.bytes, linhas: r.depois.linhas },
      gerada_por: PECA, emissor_md5: registo_de_saida.emissor_md5, emissor_bytes: registo_de_saida.emissor_bytes,
      linhas_do_ledger: ['RM-4.1 / PEN-18', 'RM-2.8 / PEN-19', 'RM-2.1 / PEN-01'],
      operacoes: registo_de_saida.operacoes.map((o) => o.id),
      publicada: false,
      nota: 'candidata local. Nada foi publicado, nada foi escrito no banco, nenhuma linha do ledger se fecha aqui.',
    };
    writeFileSync(join(saida, 'certidao-v148.json'), JSON.stringify(certidao, null, 1) + '\n', 'utf8');
    registo_de_saida.certidao = { nome: 'certidao-v148.json', md5: md5(readFileSync(join(saida, 'certidao-v148.json'))) };
  } else {
    registo_de_saida.saida = { diretorio: basename(saida), escrita: false, causa: 'com portao vermelho nada se escreve no diretorio da candidata: ' + vermelhos.map((x) => x.nome).join(' | ') };
  }
  registo_de_saida.duracao_ms = Date.now() - t0;
  const caminho_do_registo = join(REPO, 'evidence', 'p244-derivacao-da-v148-' + sufixo + '.json');
  writeFileSync(caminho_do_registo, JSON.stringify(registo_de_saida, null, 1) + '\n', 'utf8');
  console.log('P244 sufixo=' + sufixo + ' portoes=' + P.filter((x) => x.ok).length + '/' + vermelhos.length + ' veredito=' + registo_de_saida.veredito);
  for (const x of P) console.log((x.ok ? '  [ok]   ' : '  [VERM] ') + x.nome + ' | esperado=' + String(x.esperado).slice(0, 60) + ' obtido=' + String(x.obtido).slice(0, 60) + (x.nota ? ' | ' + String(x.nota).slice(0, 150) : ''));
  console.log('  dobrados=' + r.dobra.dobrados.length + ' recusados=' + r.dobra.recusados.length + ' ops=' + r.ops.length);
  console.log('  rec=' + caminho_do_registo);
  if (vermelhos.length) console.log('P244_VERMELHO ' + vermelhos.map((x) => x.nome).join(' ; '));
  return registo_de_saida.veredito;
}

// ---------------------------------------------------------------- selfteste
function feixe_de_fixtura(v) {
  const o = Object.assign({
    rotulo_antes_da_guarda: true, scroll: true, ja_escuta_navegacao: false, disconnect: false,
    callback_com_parametro: false, definicao_dupla: false, ancora_duplicada: false, csp_depois_da_ancora: false,
    balde_extra_empatado: false, comando_entre_declaracao: false,
  }, v || {});
  const L = [];
  L.push('<!doctype html>');
  L.push('<html lang="pt-BR"><head>');
  if (o.csp_depois_da_ancora) {
    L.push('<style id="fx-fouc-guard">body{margin:0}</style>');
    L.push("<meta http-equiv=\"Content-Security-Policy\" content=\"script-src 'self' 'unsafe-inline'\">");
  } else {
    L.push("<meta http-equiv=\"Content-Security-Policy\" content=\"script-src 'self' 'unsafe-inline'\">");
    L.push('<style id="fx-fouc-guard">body{margin:0}</style>');
    if (o.ancora_duplicada) L.push('<style id="fx-fouc-guard">.duplicado{}</style>');
  }
  L.push('</head><body><div id="appShell"></div><nav id="nav"></nav>');
  L.push('<script>');
  L.push('(() => {');
  L.push("  document.querySelector('#appShell').dispatchEvent(new CustomEvent('uniesco:navigation', { detail: 'rota' }));");
  if (o.disconnect) L.push('  setTimeout(() => { obs.disconnect(); }, 9000);');
  L.push('  const obs = new MutationObserver(sync);');
  if (o.comando_entre_declaracao) L.push('  marcar();');
  L.push('  obs.observe(document.body, { childList: true, subtree: true });');
  if (o.comando_entre_declaracao) L.push('  function marcar() { }');
  L.push(o.callback_com_parametro ? '  function sync(m) { paint(m); }' : '  function sync() { paint(); }');
  L.push('  function paint() { }');
  L.push('  new MutationObserver(() => { redraw(); }).observe(document.body, { childList: true, subtree: true });');
  L.push('  function redraw() { }');
  L.push('  const lig = new MutationObserver(religar);');
  L.push('  lig.observe(document.body, { childList: true, subtree: true });');
  L.push('  function religar() { }');
  if (o.definicao_dupla) L.push('  function religar() { }');
  const n_extra = Number(o.balde_extra_empatado) || 0;
  for (let k = 1; k <= n_extra; k++) {
    L.push('  const q' + k + ' = new MutationObserver(um' + k + ');');
    L.push('  q' + k + '.observe(document.body, { childList: true, subtree: true, characterData: true });');
    L.push('  function um' + k + '() { }');
  }
  L.push('  const button = document.getElementById("nav");');
  if (o.rotulo_antes_da_guarda) L.push('  button.innerHTML = \'<span class="nav-icon">FIX</span>Fotos dos alunos\';');
  L.push('  if (!button.dataset.photoNavReady) {');
  L.push('    button.dataset.photoNavReady = "true";');
  if (o.rotulo_antes_da_guarda === false) L.push('    button.innerHTML = \'<span class="nav-icon">FIX</span>Fotos dos alunos\';');
  L.push('  }');
  L.push("  window.addEventListener('resize', schedule, { passive: true });");
  if (o.scroll) L.push("  window.addEventListener('scroll', schedule, { passive: true, capture: true });");
  L.push("  window.addEventListener('uniesco:app-ready', schedule);");
  if (o.ja_escuta_navegacao) L.push("  window.addEventListener('uniesco:navigation', schedule);");
  L.push("  document.addEventListener('click', schedule, true);");
  L.push("  new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });");
  L.push('  function schedule() { }');
  L.push('  function syncNavigationA11y() { }');
  L.push('  function positionLia() { }');
  L.push('  setInterval(() => { syncNavigationA11y(); }, 900);');
  L.push('  setInterval(() => { positionLia(); }, 1200);');
  L.push('})();');
  L.push('</script>');
  L.push('<script type="text/plain" data-uniesco-auth-deferred>');
  L.push('(() => {');
  L.push('  const dep = new MutationObserver(depurar);');
  L.push('  dep.observe(document.body, { childList: true, subtree: true });');
  L.push('  function depurar() { }');
  L.push('  new MutationObserver(() => { encurtar(); }).observe(document.body, { childList: true, subtree: true });');
  L.push('  function encurtar() { }');
  L.push('})();');
  L.push('</script>');
  L.push('</body></html>');
  return L.join('\n') + '\n';
}

function registo_de_fixtura(texto) {
  const g = ganchos(texto).filter((s) => s.classe === 'lido');
  const baldes = {};
  for (const s of g) {
    const k = s.assinatura;
    if (baldes[k] === undefined) baldes[k] = [];
    baldes[k].push(s.linha);
  }
  const assinaturas_do_body = Object.keys(baldes)
    .filter((k) => k.split('|')[0] === 'document.body')
    .map((k) => ({ assinatura: k, contagem: baldes[k].length, linhas: baldes[k] }));
  const its = intervalos(texto);
  const linhas = texto.split('\n');
  return {
    peca: PECA, veredito: 'P243_MEDIDA_OK', portoes: [{ ok: true }],
    emissor_bytes: 1, emissor_md5: 'fixtura',
    medido: { caminho: 'fixtura/index.html', bytes: bytes_de(texto), md5: md5(texto), linhas: linhas.length },
    identidade: { modo: 'identico_ao_ar', espera: true, obtido: true, registo: 'fixtura', ar: { versao: 'v147', md5: md5(texto) } },
    ganchos: {
      construtores: g.length, sobre_document_body: g.filter((s) => s.alvo === 'document.body').length,
      assinaturas_do_body,
      janela_de_emparelhamento: { origem: 'fixtura', linha: 1, valor: 800 },
      reconciliacao_com_a_regua_do_produtor: { sitios_que_movem_a_contagem_do_body: { linhas: [] } },
    },
    escritores: {
      setInterval_ocorrencias: its.length,
      linhas_dos_com_periodo_1200: its.filter((x) => x.periodo === 1200).map((x) => x.linha),
    },
  };
}

function espera_aborto(rotulo, fn, parte_da_mensagem) {
  let mensagem = null;
  try { fn(); }
  catch (erro) { mensagem = String(erro.message); }
  if (mensagem === null) return { rotulo, ok: false, obtido: 'nao abortou', esperado: 'abortar com ' + parte_da_mensagem };
  const bate = mensagem.indexOf(parte_da_mensagem) >= 0;
  return { rotulo, ok: bate, obtido: mensagem.slice(0, 150), esperado: 'abortar com ' + parte_da_mensagem };
}

function selfteste() {
  const pasta = flag('fixtures');
  if (!pasta) aborta('--selfteste exige --fixtures=<pasta FORA do repo>: os registos de ensaio nao podem cair no varrimento do indice');
  const absoluta = resolve(pasta);
  if (absoluta.startsWith(REPO)) aborta('a pasta de fixtures tem de estar FORA do repo (recebi ' + absoluta + ') — senao a peneira varre o proprio ensaio');
  if (existsSync(absoluta) === false) mkdirSync(absoluta, { recursive: true });
  const casos = [];
  const roda = (rotulo, variantes, predicate) => {
    const texto = feixe_de_fixtura(variantes);
    const registo = registo_de_fixtura(texto);
    let r = null, erro = null;
    try { r = derivar(texto, registo); } catch (e) { erro = String(e.message); }
    const saida = predicate(r, erro, registo);
    casos.push({ rotulo, ok: saida.ok, detalhe: saida.detalhe });
    return r;
  };

  const verde = roda('F1 feixe de ensaio completo: tudo dobra, move e apaga', {}, (r, erro, registo) => {
    if (erro) return { ok: false, detalhe: 'abortou: ' + erro.slice(0, 120) };
    const P = portoes(r, registo);
    const vermelhos = P.filter((x) => x.ok === false).map((x) => x.nome + '=' + String(x.obtido).slice(0, 40) + '/' + String(x.esperado).slice(0, 40));
    const balde = r.dobra.balde.linhas.length;
    const formas = r.dobra.dobrados.map((d) => d.forma);
    const tem_inline = formas.indexOf('inline') >= 0;
    const tem_nomeado = formas.indexOf('nomeado') >= 0;
    const cruzadas = r.dobra.dobrados.filter((d) => d.cruza_linha).length;
    const em_plain = r.dobra.dobrados.filter((d) => d.bloco_tipo === 'text/plain').length;
    return {
      ok: vermelhos.length === 0 && balde >= 3 && r.dobra.dobrados.length === balde && r.dobra.recusados.length === 0
        && tem_inline && tem_nomeado && cruzadas > 0 && em_plain > 0 && r.menu.aplicado === true && r.rotulo.aplicado === true,
      detalhe: 'balde=' + balde + ' dobrados=' + r.dobra.dobrados.length + ' recusados=' + r.dobra.recusados.length
        + ' formas=' + formas.join('+') + ' cruzadas=' + cruzadas + ' em_text_plain=' + em_plain
        + ' portoes=' + P.length + ' portoes_vermelhos=' + (vermelhos.length ? vermelhos.join(' ; ') : 'nenhum'),
    };
  });

  const topo_lido = (function () {
    const baldes = registo_de_fixtura(feixe_de_fixtura({})).ganchos.assinaturas_do_body.slice().sort((a, b) => b.contagem - a.contagem);
    return baldes[0].contagem;
  })();
  const empate = { balde_extra_empatado: topo_lido };

  casos.push(espera_aborto('F2 empate no balde maximo aborta (variante construida com a conta lida da base)', () => {
    const texto = feixe_de_fixtura(empate);
    derivar(texto, registo_de_fixtura(texto));
  }, 'empate no balde maximo'));

  (function () {
    const ordena = (baldes) => baldes.slice().sort((a, b) => b.contagem - a.contagem);
    const base = ordena(registo_de_fixtura(feixe_de_fixtura({})).ganchos.assinaturas_do_body);
    const emp = ordena(registo_de_fixtura(feixe_de_fixtura(empate)).ganchos.assinaturas_do_body);
    casos.push({
      rotulo: 'F2b o empate nasce da medicao: base tem topo unico, a variante tem dois baldes iguais',
      ok: base.length > 1 && base[0].contagem > base[1].contagem && emp.length > 1 && emp[0].contagem === emp[1].contagem,
      detalhe: 'base=' + base.map((x) => x.contagem).join(',') + ' variante=' + emp.map((x) => x.contagem).join(',') + ' (acrescimo = topo lido da base = ' + topo_lido + ')',
    });
  })();

  roda('F3 observador com disconnect recusa-se com causa', { disconnect: true }, (r, erro) => {
    if (erro) return { ok: false, detalhe: 'abortou: ' + erro.slice(0, 120) };
    const alvo = r.dobra.recusados.filter((x) => x.motivos.join('+').indexOf('observador_tem_estado') >= 0 || x.motivos.join('+').indexOf('referencias_no_bloco') >= 0);
    return { ok: r.dobra.recusados.length + r.dobra.dobrados.length === r.dobra.balde.linhas.length && alvo.length === 1, detalhe: 'recusados=' + r.dobra.recusados.map((x) => x.linha + '[' + x.motivos.join('+') + ']').join(' ') };
  });

  roda('F4 callback com parametro recusa-se (perderia os registos)', { callback_com_parametro: true }, (r, erro) => {
    if (erro) return { ok: false, detalhe: 'abortou: ' + erro.slice(0, 120) };
    const alvo = r.dobra.recusados.filter((x) => x.motivos.join('+').indexOf('callback_le_registos') >= 0);
    return { ok: alvo.length === 1 && r.dobra.dobrados.indexOf(undefined) < 0, detalhe: 'recusado com causa: ' + JSON.stringify(alvo.map((x) => x.motivos)) };
  });

  roda('F5 definicao ambigua no bloco recusa-se', { definicao_dupla: true }, (r, erro) => {
    if (erro) return { ok: false, detalhe: 'abortou: ' + erro.slice(0, 120) };
    const alvo = r.dobra.recusados.filter((x) => x.motivos.join('+').indexOf('definicoes_no_bloco=2') >= 0);
    return { ok: alvo.length === 1, detalhe: 'recusado: ' + JSON.stringify(alvo.map((x) => x.motivos)) + ' total_recusados=' + r.dobra.recusados.length };
  });

  roda('F6 rotulo longe da guarda: nao se aplica, e o portao diz', { rotulo_antes_da_guarda: false }, (r, erro, registo) => {
    if (erro) return { ok: false, detalhe: 'abortou: ' + erro.slice(0, 120) };
    const p = portoes(r, registo).filter((x) => x.nome.indexOf('rotulo:') === 0);
    return { ok: r.rotulo.aplicado === false && p.every((x) => x.ok === false) === false && p.some((x) => x.ok === false), detalhe: 'motivo=' + String(r.rotulo.motivo).slice(0, 90) + ' portoes_vermelhos=' + p.filter((x) => x.ok === false).length + '/' + p.length };
  });

  roda('F7 bloco sem scroll: a fiao nao cobre e nao se apaga', { scroll: false }, (r, erro) => {
    if (erro) return { ok: false, detalhe: 'abortou: ' + erro.slice(0, 120) };
    return { ok: r.menu.aplicado === false && r.menu.faltam_na_fiao.join(',') === 'scroll' && r.menu.ops.filter((o) => o.tipo === 'inserir_apos_ouvinte').length === 0, detalhe: 'faltam=' + r.menu.faltam_na_fiao.join(',') + ' motivo=' + r.menu.motivo_recusa };
  });

  roda('F8 bloco ja escuta o evento: nao se duplica', { ja_escuta_navegacao: true }, (r, erro) => {
    if (erro) return { ok: false, detalhe: 'abortou: ' + erro.slice(0, 120) };
    return { ok: r.menu.aplicado === false && r.menu.fiao.navegacao_ja_escutada_no_bloco === 1, detalhe: 'escutas_no_bloco=' + r.menu.fiao.navegacao_ja_escutada_no_bloco + ' motivo=' + r.menu.motivo_recusa };
  });

  casos.push(espera_aborto('F9 ancora antes da CSP aborta', () => {
    const texto = feixe_de_fixtura({ csp_depois_da_ancora: true });
    derivar(texto, registo_de_fixtura(texto));
  }, 'antes da CSP'));

  casos.push(espera_aborto('F10 ancora ambigua aborta', () => {
    const texto = feixe_de_fixtura({ ancora_duplicada: true });
    derivar(texto, registo_de_fixtura(texto));
  }, 'aparece 2 vezes'));

  casos.push(espera_aborto('F11 operacao que nao bate com o disco aborta', () => {
    const texto = feixe_de_fixtura({});
    const ops = [{ id: 'forjada', ini: 10, fim: 20, antes: 'nada disto', depois: 'x' }];
    aplicar(texto, ops);
  }, 'nao bate com o disco'));

  // F12: a escrita longa corta letras DENTRO do produto, sem mexer no plano — as duas reas proprias
  (function () {
    const texto = feixe_de_fixtura({});
    const registo = registo_de_fixtura(texto);
    const r = derivar(texto, registo);
    const op = r.ops.find((o) => o.id.indexOf('dobra_') === 0);
    const achado = r.texto_produto.indexOf(op.depois);
    const ferido = r.texto_produto.slice(0, achado + 8) + r.texto_produto.slice(achado + 14);
    const linhas_produto = ferido.split('\n');
    const md5_das_linhas = {};
    for (const l of linhas_produto) { const k = md5(l.trim()); md5_das_linhas[k] = (md5_das_linhas[k] || 0) + 1; }
    const r2 = Object.assign({}, r, {
      texto_produto: ferido, linhas_produto, md5_das_linhas, inversao: inverter(ferido, r.ops),
      depois: Object.assign({}, r.depois, { bytes: bytes_de(ferido), md5: md5(ferido) }),
    });
    const P = portoes(r2, registo);
    const integridade = P.find((x) => x.nome.indexOf('cada escrita planeada') >= 0);
    const inversao = P.find((x) => x.nome.indexOf('retirar as operacoes') >= 0);
    const linhas = P.find((x) => x.nome.indexOf('as linhas batem com a soma') >= 0);
    casos.push({
      rotulo: 'F12 produto aparado e apanhado pela escrita inteira e pela inversao (a contagem de linhas nao ve)',
      ok: Boolean(integridade && inversao && integridade.ok === false && inversao.ok === false && linhas && linhas.ok === true),
      detalhe: 'corte=' + (achado >= 0 ? 'lido' : 'nao achado') + ' escrita_inteira=' + (integridade ? integridade.ok : '?')
        + ' inversao=' + (inversao ? inversao.ok : '?') + ' linhas_batem=' + (linhas ? linhas.ok : '?') + ' (cortei 6 letras dentro duma linha)',
    });
  })();

  // F17: o texto entre o construtor e o observe recusa a dobra — na declaracao nomeada e no encadeamento sem nome
  roda('F17 comando entre a declaracao e o observe recusa a dobra nomeada', { comando_entre_declaracao: true }, (r, erro) => {
    if (erro) return { ok: false, detalhe: 'abortou: ' + erro.slice(0, 120) };
    const alvo = r.dobra.recusados.filter((x) => x.motivos.join('+').indexOf('texto_entre_declaracao_e_observe') >= 0);
    return {
      ok: alvo.length === 1 && r.dobra.dobrados.filter((d) => d.linha === alvo[0].linha).length === 0
        && r.dobra.dobrados.length + r.dobra.recusados.length === r.dobra.balde.linhas.length,
      detalhe: 'recusado=' + JSON.stringify(alvo.map((x) => x.motivos)) + ' dobrados=' + r.dobra.dobrados.map((d) => d.linha).join(','),
    };
  });

  (function () {
    const txt = '<!doctype html>\n<html><head>\n<meta http-equiv="Content-Security-Policy" content="script-src \'self\'">\n<style id="fx">b{}</style>\n</head><body>\n<script>\n  function pintar() { }\n  new MutationObserver(pintar).disconnect();\n  outro.observe(document.body, { childList: true, subtree: true });\n<\/script>\n</body></html>\n';
    const s = ganchos(txt).filter((x) => x.classe === 'lido')[0];
    const bs = blocos(txt);
    const balde = { assinatura: 'document.body|{childList:true,subtree:true}', contagem: 1, linhas: [s ? s.linha : 0] };
    const d = s ? decidir(s, balde, txt, txt.split('\n'), bs) : { motivos: ['sitio_nao_lido'] };
    casos.push({
      rotulo: 'F17b encadeamento sem nome cujo observe e de outro objeto recusa-se',
      ok: Boolean(s) && d.motivos.join('+').indexOf('texto_entre_construtor_e_observe') >= 0,
      detalhe: 'cruza_linha=' + (s ? s.cruza_linha : '?') + ' motivos=' + JSON.stringify(d.motivos),
    });
  })();

  // F13/F14: guardas de saida e de sufixo
  (function () {
    const erros_ok = guarda_de_saida('/x/bfr-candidata-v148-produto-uniesco', false, '/x/bfr-candidata-v147');
    const erros_nome = guarda_de_saida('/x/candidata-qualquer', false, '/x/bfr-candidata-v147');
    const erros_existe = guarda_de_saida('/x/bfr-candidata-v148-produto-uniesco', true, '/x/bfr-candidata-v147');
    const erros_mesma = guarda_de_saida('/x/bfr-candidata-v147', false, '/x/bfr-candidata-v147');
    casos.push({
      rotulo: 'F13 guarda de saida: aceita a forma nova e recusa nome errado, existencia e base igual',
      ok: erros_ok.length === 0 && erros_nome.length === 1 && erros_existe.length === 1 && erros_mesma.length >= 1,
      detalhe: 'ok=' + erros_ok.length + ' nome=' + erros_nome.length + ' existe=' + erros_existe.length + ' mesma_base=' + erros_mesma.length,
    });
    let sufixo_bom = null, sufixo_mau = null;
    try { valida_sufixo('sm109h'); } catch (e) { sufixo_bom = String(e.message); }
    try { valida_sufixo('SM.109'); } catch (e) { sufixo_mau = String(e.message); }
    casos.push({ rotulo: 'F14 sufixo: a forma da casa passa, a grafia do diario rebenta', ok: sufixo_bom === null && sufixo_mau !== null, detalhe: 'mau_rejeitado=' + (sufixo_mau !== null) });
  })();

  // F15: identidade da base e do emissor tem de poder dar vermelho
  (function () {
    const registo = { medido: { bytes: 10, md5: 'aa', linhas: 2 }, emissor_bytes: 5, emissor_md5: 'bb', portoes: [{ ok: true }], veredito: 'P243_MEDIDA_OK', identidade: { modo: 'nada_comparado', espera: false, obtido: false } };
    const b = portao_da_base(registo, { bytes: 11, md5: 'zz', linhas: 2 });
    const e = portao_do_emissor(registo, { bytes: 9, md5: 'cc' });
    casos.push({
      rotulo: 'F15 portoes de fronteira dao vermelho quando base ou emissor divergem',
      ok: b.filter((x) => x.ok === false).length === 2 && e.filter((x) => x.ok === false).length === 2,
      detalhe: 'base_vermelhos=' + b.filter((x) => x.ok === false).length + '/3 emissor_vermelhos=' + e.filter((x) => x.ok === false).length + '/2',
    });
  })();

  // F16: o fixture F1 tem de falhar se eu mentir na expectativa (controlo da propria regua do selfteste)
  casos.push(espera_aborto('F16 derivar sobre registo sem baldes aborta', () => {
    const texto = feixe_de_fixtura({});
    const registo = registo_de_fixtura(texto);
    registo.ganchos.assinaturas_do_body = [];
    derivar(texto, registo);
  }, 'nao traz ganchos.assinaturas_do_body'));

  writeFileSync(join(absoluta, 'p244-fixtura-verde.html'), verde ? verde.texto_produto : feixe_de_fixtura({}), 'utf8');
  const verdes = casos.filter((c) => c.ok).length;
  for (const c of casos) console.log((c.ok ? '  [ok]   ' : '  [VERM] ') + c.rotulo + ' | ' + c.detalhe);
  console.log('P244_SELFTESTE ' + verdes + '/' + (casos.length - verdes) + (verdes === casos.length ? ' VERDE' : ' VERMELHO'));
  return { casos, verdes, total: casos.length };
}

// ---------------------------------------------------------------- entrada
const CAMINHO_DA_PECA = existsSync(join(REPO, PECA)) ? resolve(join(REPO, PECA)) : resolve(PECA);
if (SELF) {
  const s = selfteste();
  process.exitCode = s.verdes === s.total ? 0 : 1;
} else if (process.argv[1] && resolve(process.argv[1]) === CAMINHO_DA_PECA) {
  const v = executar();
  process.exitCode = v === 'P244_VERDE' ? 0 : 1;
}

export {
  balanco, argsTop, offsets, linhaDaPos, so_brancos_e_pontos, contagem, blocos, blocoDePos, ganchos, intervalos,
  referencias, definicoes_no_bloco, parametros_do_callback, decidir, escolher_balde, aplicar, inverter, sobreposicoes,
  ops_da_dobra, ops_do_menu, ops_do_rotulo, ancora_do_helper, compilar, derivar, portoes,
  portao_da_base, portao_do_emissor, guarda_de_saida, valida_sufixo, executar, selfteste, feixe_de_fixtura, registo_de_fixtura,
  espera_aborto, TEXTO_DO_HELPER, NOME_DO_GANCHO, ID_DO_HELPER, novos, bytes_de, md5, aborta, PECA, REPO, flag,
  CAMINHO_DA_PECA,
};
