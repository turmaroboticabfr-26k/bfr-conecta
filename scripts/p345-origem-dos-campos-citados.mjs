// Origem dos campos citados — a régua que faltava quando uma mensagem de comite citou um campo de portao que
// nenhum artefacto emite. A cifra era real (o `7` vive noutro campo doutro registo); o que era inventado era o
// NOME do campo, e um nome de campo nao tem guarda nenhuma nas reguas de escrita (essas julgam letras e cifras).
// O defecto ja tinha nome neste projecto: uma chave que eu inventei ao ler. Esta pega e a segunda ocorrencia
// contada em disco, por isso passa a haver instrumento: cada rotulo `campo=` citado entre backticks, com pelo
// menos um underscore e quatro letras, tem de ter origem num dos artefactos do manifesto — por par (`campo=`)
// ou por chave de JSON (`"campo":`), as duas grafias que os emissores deste projecto usam.
// O que NAO prova: que a cifra ao lado do rotulo seja a do artefacto, que o artefacto citado seja o certo para a
// frase, nem nada do que a frase afirma sobre o mundo. So julga a existencia do rotulo, e so dos de duas palavras:
// um rotulo de uma palavra (`citacoes=`) fica de fora da vara, pelo que um verde aqui nao quer dizer que toda a
// prosa citada tenha origem — quer dizer que nenhum rotulo de duas palavras foi inventado.
// O fixturo e composto em tempo de execucao fora do repo: um fixture escrito a mao dentro do varrido passa a ser
// o ofensor (regra ja paga neste ciclo).
// Localizacao por OCCORRENCIA com posicao por ponto, nao por agulha: a regra velha do `indexOf` daria sempre a
// primeira posicao do token, e um fixture em que as duas regras dao o mesmo numero nao distingue o conserto do
// defeito (mesma clausula do ciclo que consertou a sonda de posicao).
// Uso: node scripts/p345-origem-dos-campos-citados.mjs <prosa> <manifesto-de-artefactos>
//      node scripts/p345-origem-dos-campos-citados.mjs --selfteste
// Env: P345_SUF (obrigatorio fora do selfteste) — o registo escreve-se em evidence/ e so com sufixo novo.
import { readFileSync, writeFileSync, existsSync, statSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO = dirname(dirname(fileURLToPath(import.meta.url)));
const BT = String.fromCharCode(96);
const RE_SPAN = new RegExp(BT + '([^' + BT + String.fromCharCode(10) + ']+)' + BT, 'g');
const RE_CAMPO = /([a-z][a-z0-9]*(?:_[a-z0-9]+)+)=/g;
const MIN_TOKEN = 4;

// Duas formas de origem, porque os emissores deste projecto usam as duas: pares `campo=valor` no stdout das
// sondas, e chaves `"campo": valor` nos registos JSON. A primeira corrida da vara provou a cegueira: tres rotulos
// legitimos (lidos do JSON do ah1) sairam OFENSOR porque so sabia reconhecer a forma de par. Um rotulo que so
// existe como chave de JSON e origem; um que nao existe em nenhuma das duas e inventado.
function achaOrigem(texto, tok) {
  if (texto.includes(tok + '=')) return 'par';
  if (new RegExp('"' + tok + '"\\s*:').test(texto)) return 'chave_json';
  return null;
}

const md5 = (b) => createHash('md5').update(b).digest('hex');
const md5_8 = (b) => md5(b).slice(0, 8);

function posicoesPorOcorrencia(texto, token) {
  const rotulo = token + '=';
  const out = [];
  let i = texto.indexOf(rotulo);
  while (i !== -1) { out.push(i); i = texto.indexOf(rotulo, i + rotulo.length); }
  return out;
}

// A regra velha corre como controlo, nao como cifra escrita a mao: um fixture em que as duas dao o mesmo numero
// nao distingue o conserto do defeito.
function posicoesRegraVelha(texto, token) {
  return texto.indexOf(token + '=') >= 0 ? 1 : 0;
}

function matchesDoRegex(span) {
  const out = [];
  let c;
  RE_CAMPO.lastIndex = 0;
  while ((c = RE_CAMPO.exec(span)) !== null) out.push(c[1]);
  return out;
}

function linhaDoPonto(texto, ponto) {
  let linha = 1;
  for (let i = 0; i < ponto; i++) if (texto[i] === String.fromCharCode(10)) linha++;
  return linha;
}

function camposCitados(prosa) {
  const achados = new Map();
  let spans = 0;
  let m;
  RE_SPAN.lastIndex = 0;
  while ((m = RE_SPAN.exec(prosa)) !== null) {
    spans++;
    const span = m[1];
    const offsetNaLinha = m.index + 1 + 1;
    RE_CAMPO.lastIndex = 0;
    let c;
    while ((c = RE_CAMPO.exec(span)) !== null) {
      const tok = c[1];
      if (tok.length < MIN_TOKEN) continue;
      const pontoGlobal = m.index + offsetNaLinha + c.index;
      const actual = achados.get(tok) || { ocorrencias: 0, pontos: [], linhas: [] };
      actual.ocorrencias++;
      actual.pontos.push(pontoGlobal);
      actual.linhas.push(linhaDoPonto(prosa, pontoGlobal));
      achados.set(tok, actual);
    }
  }
  return { spans, achados };
}

function julga(prosa, artefactos) {
  const cit = camposCitados(prosa);
  const comOrigem = [];
  const semOrigem = [];
  for (const [tok, d] of cit.achados) {
    let em = null;
    let forma = null;
    for (const a of artefactos) { const f = achaOrigem(a.texto, tok); if (f) { em = a.caminho; forma = f; break; } }
    if (em) comOrigem.push({ campo: tok, emissor: em, forma, ocorrencias: d.ocorrencias });
    else semOrigem.push({ campo: tok, ocorrencias: d.ocorrencias, pontos: d.pontos, linhas: d.linhas });
  }
  return { spans: cit.spans, citados: cit.achados.size, comOrigem, semOrigem };
}

function carregaManifesto(caminho) {
  if (!existsSync(caminho)) throw new Error('ABORTA: manifesto de artefactos inexistente -- ' + caminho);
  const linhas = readFileSync(caminho, 'utf8').split(String.fromCharCode(10)).map((l) => l.trim()).filter((l) => l.length > 0);
  if (linhas.length === 0) throw new Error('ABORTA: o manifesto nao nomeia nenhum artefacto');
  const lidos = [];
  for (const p of linhas) {
    if (!existsSync(p)) throw new Error('ABORTA: o manifesto nomeia um caminho que nao esta no disco -- ' + p);
    const buf = readFileSync(p);
    if (buf.length === 0) throw new Error('ABORTA: artefacto vazio no manifesto -- ' + p);
    lidos.push({ caminho: p, bytes: buf.length, md5_8: md5_8(buf), texto: buf.toString('utf8') });
  }
  return lidos;
}

const selfteste = process.argv[2] === '--selfteste';

if (selfteste) {
  const dir = join(tmpdir(), 'p345-fx-' + process.pid);
  mkdirSync(dir, { recursive: true });
  const art = join(dir, 'artefacto-fonto.txt');
  writeFileSync(art, 'marca_fonto_aq=7 outra_cifoa=2' + String.fromCharCode(10), 'utf8');
  // As duas grafias de JSON que os emissores deste projecto usam: compacta (stdout do ah1) e sangrada (registo
  // em disco). A terceira ocorrencia e o negativo: o nome aparece entre aspas sem dois-pontos atras, por isso
  // nao e origem — sem este caso, a vara aceitaria qualquer prosa que mencionasse um nome.
  const artJson = join(dir, 'artefacto-json.txt');
  writeFileSync(artJson, '{"cifoa_json_aq":3,"cifoa_json_bq": 4,"cifoa_json_dq"' + String.fromCharCode(10), 'utf8');
  const casos = [
    { nome: 'inventado_vira_candidato', prosa: 'o portao deu `campo_inventado_aq=9` e nada mais.', esperado: 1 },
    { nome: 'com_origem_nao_vira', prosa: 'a linha do emissor traz `marca_fonto_aq=7`.', esperado: 0 },
    { nome: 'fora_dos_backticks_nao_e_julgado', prosa: 'campo_inventado_bq=9 escrito solto na frase.', esperado: 0 },
    { nome: 'rotulo_de_uma_palavra_fica_de_fora', prosa: 'a peneira disse `portadores=49`.', esperado: 0 },
    { nome: 'duas_ocorrencias_dao_duas_posicoes', prosa: '`campo_inventado_cq=1` e ainda `campo_inventado_cq=2`.', esperado: 1 },
    { nome: 'rotulo_curto_so_casa_o_regex', prosa: 'escrevi `a_b=3` aqui.', esperado: 0 },
    { nome: 'chave_json_compacta_e_origem', prosa: 'o stdout do ah1 deu `cifoa_json_aq=3`.', esperado: 0 },
    { nome: 'chave_json_sangrada_e_origem', prosa: 'o registo em disco deu `cifoa_json_bq=4`.', esperado: 0 },
    { nome: 'nome_entre_aspas_sem_dois_pontos_nao_e_origem', prosa: 'falei de `cifoa_json_dq=5` na frase.', esperado: 1 },
  ];
  const artefactos = [
    { caminho: art, bytes: statSync(art).size, md5_8: '', texto: readFileSync(art, 'utf8') },
    { caminho: artJson, bytes: statSync(artJson).size, md5_8: '', texto: readFileSync(artJson, 'utf8') },
  ];
  let falhas = 0;
  for (const ca of casos) {
    const r = julga(ca.prosa, artefactos);
    const ok = r.semOrigem.length === ca.esperado;
    if (!ok) falhas++;
    console.log('CASO ' + ca.nome + ' esperado=' + ca.esperado + ' obtido=' + r.semOrigem.length + ' ' + (ok ? 'OK' : 'VERMELHO'));
  }
  const cur = matchesDoRegex('a_b=3');
  const curJulgado = julga(casos[5].prosa, artefactos).citados;
  const guardaComprimento = cur.length === 1 && curJulgado === 0;
  if (!guardaComprimento) falhas++;
  console.log('GUARDA_DO_COMPRIMENTO casa_pelo_regex=' + cur.length + ' julgados_pela_peca=' + curJulgado + ' ' + (guardaComprimento ? 'OK' : 'VERMELHO'));
  const r2 = julga(casos[4].prosa, artefactos);
  const pos = r2.semOrigem[0] ? r2.semOrigem[0].pontos.length : 0;
  const velha = r2.semOrigem[0] ? posicoesRegraVelha(casos[4].prosa, r2.semOrigem[0].campo) : 0;
  const posicoesOk = pos === 2 && velha === 1;
  if (!posicoesOk) falhas++;
  console.log('POSICOES_POR_OCORRENCIA ocorrencias=' + (r2.semOrigem[0] ? r2.semOrigem[0].ocorrencias : 0) + ' posicoes_distintas_nova=' + pos + ' regra_velha_deu=' + velha + ' ' + (posicoesOk ? 'OK' : 'VERMELHO'));
  const textoJson = readFileSync(artJson, 'utf8');
  const formas = ['cifoa_json_aq', 'cifoa_json_bq', 'cifoa_json_dq', 'cifoa_json_zz'].map((t) => t + ':' + achaOrigem(textoJson, t));
  const textoFonto = readFileSync(art, 'utf8');
  const formasOk = achaOrigem(textoFonto, 'marca_fonto_aq') === 'par' &&
    achaOrigem(textoJson, 'cifoa_json_aq') === 'chave_json' &&
    achaOrigem(textoJson, 'cifoa_json_bq') === 'chave_json' &&
    achaOrigem(textoJson, 'cifoa_json_dq') === null &&
    achaOrigem(textoJson, 'cifoa_json_zz') === null;
  if (!formasOk) falhas++;
  console.log('DUAS_FORMAS_DE_ORIGEM par_no_fonto=marca_fonto_aq:' + achaOrigem(textoFonto, 'marca_fonto_aq') +
    ' chaves_json=' + formas.join(' ') + ' ' + (formasOk ? 'OK' : 'VERMELHO'));
  let abortou = false;
  try { carregaManifesto(join(dir, 'manifesto-que-nao-existe.txt')); } catch (e) { abortou = String(e.message).indexOf('ABORTA') === 0; }
  if (!abortou) falhas++;
  console.log('GUARDA_DO_MANIFESTO inexistente_abortou=' + abortou + ' ' + (abortou ? 'OK' : 'VERMELHO'));
  let abortouVazio = false;
  const vazio = join(dir, 'artefacto-vazio.txt');
  writeFileSync(vazio, '', 'utf8');
  const man = join(dir, 'manifesto-vazio.txt');
  writeFileSync(man, vazio + String.fromCharCode(10), 'utf8');
  try { carregaManifesto(man); } catch (e) { abortouVazio = String(e.message).indexOf('ABORTA') === 0; }
  if (!abortouVazio) falhas++;
  console.log('GUARDA_DO_ARTEFACTO_VAZIO abortou=' + abortouVazio + ' ' + (abortouVazio ? 'OK' : 'VERMELHO'));
  rmSync(dir, { recursive: true, force: true });
  console.log('P345_SELFTESTE ' + (casos.length + 5) + '/' + falhas);
  process.exit(falhas === 0 ? 0 : 1);
}

const suf = process.env.P345_SUF;
if (!suf) throw new Error('ABORTA: P345_SUF e obrigatorio -- o registo escreve-se no repo');
const prosaPath = process.argv[2];
const manifestoPath = process.argv[3];
if (!prosaPath || !manifestoPath) throw new Error('ABORTA: passe <prosa> e <manifesto> como argv[2] e argv[3]');
if (!existsSync(prosaPath)) throw new Error('ABORTA: a prosa nao esta no disco -- ' + prosaPath);
const saida = join(REPO, 'evidence', 'p345-origem-dos-campos-citados-' + suf + '.json');
if (existsSync(saida)) throw new Error('ABORTA: o registo ja existe, use sufixo novo -- ' + saida);

const prosaBuf = readFileSync(prosaPath);
const prosa = prosaBuf.toString('utf8');
const artefactos = carregaManifesto(manifestoPath);
const r = julga(prosa, artefactos);

const ditos = [];
const push = (s) => { ditos.push(s); console.log(s); };
const EU = readFileSync(fileURLToPath(import.meta.url));
push('peca=p345-origem-dos-campos-citados.mjs sufixo=' + suf);
push('em=' + new Date().toISOString());
push('emissor_bytes=' + EU.length + ' emissor_md5=' + md5(EU));
push('prosa=' + prosaPath + ' bytes=' + prosaBuf.length + ' bytes_md5_8=' + md5_8(prosaBuf) + ' linhas=' + (prosa.split(String.fromCharCode(10)).length));
push('artefactos_do_manifesto=' + artefactos.length + ' bytes_somados=' + artefactos.reduce((a, x) => a + x.bytes, 0));
push('spans_de_backtick=' + r.spans + ' campos_distintos_citados=' + r.citados);
push('campos_com_origem=' + r.comOrigem.length + ' campos_sem_origem=' + r.semOrigem.length);
const porForma = r.comOrigem.reduce((acc, o) => { acc[o.forma] = (acc[o.forma] || 0) + 1; return acc; }, {});
push('origens_por_forma par=' + (porForma.par || 0) + ' chave_json=' + (porForma.chave_json || 0));
for (const o of r.semOrigem) {
  push('OFENSOR campo=' + o.campo + ' ocorrencias=' + o.ocorrencias + ' posicoes_distintas=' + o.pontos.length +
    ' pontos=' + JSON.stringify(o.pontos) + ' linhas=' + JSON.stringify(o.linhas) +
    ' regra_velha_deu=' + posicoesRegraVelha(prosa, o.campo));
}
const portoes = [
  { nome: 'todo_campo_de_duas_palavras_citado_tem_rotulo_num_artefacto', ok: r.semOrigem.length === 0 },
  { nome: 'o_manifesto_ate_de_pelo_menos_um_artefacto_nao_vazio', ok: artefactos.length > 0 },
  { nome: 'a_prosa_tem_spans_de_backtick_a_julgar', ok: r.spans > 0 },
];
for (const p of portoes) push('portao_' + p.nome + '=' + (p.ok ? 'OK' : 'VERMELHO'));
const falhas = portoes.filter((p) => !p.ok).length;
push('P345_ORIGEM ' + portoes.length + '/' + falhas + ' campos_sem_origem=' + JSON.stringify(r.semOrigem.map((o) => o.campo)));
push('o_que_prova=que cada rotulo de campo de duas palavras citado entre backticks da prosa tem origem, por par ou por chave de JSON, num dos artefactos do manifesto');
push('o_que_NAO_prova=que a cifra ao lado do rotulo seja a do artefacto, nem que o artefacto seja o certo para a frase');
writeFileSync(saida, JSON.stringify({
  peca: 'p345-origem-dos-campos-citados.mjs', sufixo: suf, em: new Date().toISOString(),
  emissor_bytes: EU.length, emissor_md5: md5(EU),
  prosa: { caminho: prosaPath, bytes: prosaBuf.length, bytes_md5_8: md5_8(prosaBuf) },
  artefactos: artefactos.map((a) => ({ caminho: a.caminho, bytes: a.bytes, md5_8: a.md5_8 })),
  spans_de_backtick: r.spans, campos_distintos_citados: r.citados,
  campos_com_origem: r.comOrigem, campos_sem_origem: r.semOrigem, origens_por_forma: porForma,
  portoes, veredito: 'P345_ORIGEM ' + portoes.length + '/' + falhas,
  o_que_prova: 'que cada rotulo de campo de duas palavras citado entre backticks da prosa tem origem, por par ou por chave de JSON, num dos artefactos do manifesto',
  o_que_NAO_prova: 'que a cifra ao lado do rotulo seja a do artefacto, nem que o artefacto citado seja o certo para a frase',
}, null, 1) + String.fromCharCode(10), 'utf8');
push('registo=' + saida);
process.exit(falhas === 0 ? 0 : 1);
