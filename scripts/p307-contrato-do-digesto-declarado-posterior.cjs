// Testemunha do contrato do digesto declarado, no instante de DEPOIS do conserto do §SM.131.
// O `p306` mediu a classe antes da volta e fixou as tres marcas do defeito; re-corre-lo hoje aborta, porque as
// marcas que ele exige deixaram de existir. Esta pieza mantem o censo com as regras lidas do fonte do `p306`,
// nao re-dactilografadas, e acrescenta o que o predicado dele nao sabia separar: `emissor_md5\s*:` casa tanto a
// declaracao dum campo como a leitura em ternario (`censo ? censo.r.emissor_md5 : null`, p236:651), e por isso um
// dos nomes que o censo anterior chamou truncado nunca declarou pegada nenhuma. Daqui em diante o censo separa
// as duas classes por posicao e nomeia cada linha rejeitada, em vez de harmonizar a contagem.
// Uso: node scripts/p307-contrato-do-digesto-declarado-posterior.cjs <SUFIXO>
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const SUF = process.argv[2];
if (!SUF) { console.log('P307_ABORTA falta o sufixo como argv[2]'); process.exit(2); }
const REPO = path.resolve(__dirname, '..');
const DIR = path.join(REPO, 'scripts');
const ANTERIOR = path.join(REPO, 'evidence', 'p306-digesto-declarado-sm131i.json');
const OUT = path.join(REPO, 'evidence', 'p307-contrato-do-digesto-' + SUF + '.json');
if (!fs.existsSync(ANTERIOR)) { console.log('P307_ABORTA falta o censo anterior: ' + ANTERIOR); process.exit(2); }
if (fs.existsSync(OUT)) { console.log('P307_ABORTA ' + OUT + ' ja existe, de um sufixo novo'); process.exit(2); }

function le(f) { return fs.readFileSync(path.join(DIR, f), 'utf8').split('\n'); }

// As regras do censo vem do fonte do p306: procuro a linha de cada constante e de cada `forma = ` e reconstruo o
// regex com o corpo que la esta escrito. Se alguma faltar, aborta, porque sem o predicado do produtor nao ha
// censo comparavel com o registo sm131i.
const p306 = le('p306-censo-do-digesto-declarado.cjs');
function constanteDe(nome) {
  const i = p306.findIndex((l) => l.indexOf('const ' + nome + ' = /') === 0);
  if (i < 0) return null;
  const m = /^const \w+ = \/(.*)\/([a-z]*);$/.exec(p306[i].trim());
  return m ? { linha: i + 1, corpo: m[1], flags: m[2], regex: new RegExp(m[1], m[2]) } : null;
}
const RE_DECL = constanteDe('RE_DECL');
const RE_SLICE = constanteDe('RE_SLICE');
if (!RE_DECL || !RE_SLICE) {
  console.log('P307_ABORTA nao li as constantes do p306: RE_DECL=' + RE_DECL + ' RE_SLICE=' + RE_SLICE);
  process.exit(2);
}
const regras = [];
for (let i = 0; i < p306.length; i += 1) {
  const m = /forma = '([a-z0-9_]+)'; comprimento = ([^;]+);/.exec(p306[i]);
  if (!m) continue;
  const corpos = [...p306[i].matchAll(/\/(.*)\/([a-z]*)\.test\(l\)/g)].map((x) => new RegExp(x[1], x[2]));
  if (corpos.length === 0) continue;
  regras.push({ forma: m[1], comprimento: m[2], linha: i + 1, regex: corpos });
}
if (regras.length < 3) {
  console.log('P307_ABORTA li poucas regras de forma do p306: ' + regras.length + ' -> ' + JSON.stringify(regras.map((r) => r.forma)));
  process.exit(2);
}

// Onde a agulha cai define a classe: campo depois de inicio de linha, de chaveta ou de virgula, e fora dum
// literal de texto. As duas faces sao medidas, porque uma linha de fixture desta propia pieza contem exactamente
// a mesma agulha depois dum separator de argumentos e uma leitura em ternario contem-na depois dum ponto.
function dentroDeLiteral(l, idx) {
  let aspas = 0;
  for (let i = 0; i < idx; i += 1) {
    if (l[i] === '\\') { i += 1; continue; }
    if (l[i] === '"' || l[i] === "'" || l[i] === '`') aspas += 1;
  }
  return aspas % 2 === 1;
}
function posicaoDeCampo(l, idx) {
  const ant = l.slice(0, idx).replace(/[ \t]+$/, '');
  const ultimo = ant.slice(-1);
  return ant === '' || ultimo === '{' || ultimo === ',';
}
function ocorrenciasDeCampo(l) {
  const re = new RegExp(RE_DECL.corpo, RE_DECL.flags + 'g');
  const fora = [];
  const dentro = [];
  let m;
  while ((m = re.exec(l)) !== null) {
    const ant = l.slice(0, m.index).replace(/[ \t]+$/, '');
    const ultimo = ant.slice(-1);
    const eCampo = posicaoDeCampo(l, m.index);
    if (!eCampo) fora.push({ coluna: m.index + 1, motivo: 'token_antes_de_' + (ultimo || 'inicio_de_linha'), texto: l.trim().slice(0, 120) });
    else if (dentroDeLiteral(l, m.index)) fora.push({ coluna: m.index + 1, motivo: 'dentro_de_literal', texto: l.trim().slice(0, 120) });
    else dentro.push({ coluna: m.index + 1, texto: l.trim().slice(0, 120) });
  }
  return { dentro, fora };
}
function classificar(l) {
  const slice = RE_SLICE.regex.exec(l);
  if (slice) return { forma: 'truncada_por_slice', comprimento: Number(slice[1]) };
  for (const r of regras) if (r.regex.some((re) => re.test(l))) return { forma: r.forma, comprimento: r.comprimento };
  return { forma: 'nao_classificada', comprimento: null };
}

// A turma ampla: qualquer campo cujo nome acaba em `_md5`, nao so o `emissor_md5` que o p306 sabia ler. Medida
// aparte, porque a conclusao do ciclo precisa de saber se a casa tem UMA convencao ou tres comprimentos.
const RE_CAMPO_AMPO = /(\w*_md5)\s*:/g;
function dentroDeLiteralAte(l, idx) {
  let n = 0;
  for (let i = 0; i < idx; i += 1) {
    if (l[i] === '\\') { i += 1; continue; }
    if (l[i] === '"' || l[i] === "'" || l[i] === '`') n += 1;
  }
  return n % 2 === 1;
}
function turmaAmpla(l) {
  const re = new RegExp(RE_CAMPO_AMPO.source, 'g');
  const out = [];
  let m;
  while ((m = re.exec(l)) !== null) {
    if (!posicaoDeCampo(l, m.index)) continue;
    if (dentroDeLiteralAte(l, m.index)) continue;
    const s = RE_SLICE.regex.exec(l);
    out.push({ campo: m[1], coluna: m.index + 1, corte: s ? Number(s[1]) : null });
  }
  return out;
}

// A varredura ampla corre sobre TODA a linha, sem passar pelo predicado estreito: a turma e definida pelo
// nome do campo acabar em `_md5`, nao por a linha tambem citar o `emissor_md5`. Pendura-la no filtro de cima
// media uma classe e dava-lhe o nome de outra.
// As duas ordens de nome que a familia ampla nao le: o comprimento metido dentro do nome e a ordem invertida
// do prefixo do digesto. Medir isto importa porque a conclusao do ciclo fala de convencao da casa, e uma
// convencao contada por UMA ordem de nome nao e a convencao: e a ordem. Ampliar a familia ampla apagaria o
// que os registos de ontem queriam dizer, por isso a parte que fica de fora mede-se e nomeia-se a parte.
// O separador de campo nao e dactilografado: e a cauda da agulha ampla, para que as tres familias partilhem a
// mesma palavra de ordem e uma mudanca na ampla se veja nas outras sem re-escrita.
const SEPARADOR = RE_CAMPO_AMPO.source.slice(RE_CAMPO_AMPO.source.indexOf(')') + 1);
const RE_ORDENS_FORA = [
  { id: 'comprimento_no_nome', corpo: '(\\w*_md5_[0-9]+)' + SEPARADOR },
  { id: 'ordem_invertida', corpo: '(md5_[A-Za-z][A-Za-z0-9_]*)' + SEPARADOR },
];
function novoAccFora() {
  const acc = { porOrdem: Object.create(null), nomes: Object.create(null), locais: Object.create(null) };
  for (const f of RE_ORDENS_FORA) {
    acc.porOrdem[f.id] = 0;
    acc.nomes[f.id] = Object.create(null);
    acc.locais[f.id] = [];
  }
  return acc;
}
function varreFora(linhas, acc, ficha) {
  for (let i = 0; i < linhas.length; i += 1) {
    for (const f of RE_ORDENS_FORA) {
      const re = new RegExp(f.corpo, 'g');
      let m;
      while ((m = re.exec(linhas[i])) !== null) {
        if (!posicaoDeCampo(linhas[i], m.index)) continue;
        if (dentroDeLiteralAte(linhas[i], m.index)) continue;
        acc.porOrdem[f.id] += 1;
        acc.nomes[f.id][m[1]] = (acc.nomes[f.id][m[1]] || 0) + 1;
        acc.locais[f.id].push((ficha ? ficha + ':' + (i + 1) + ':' + (m.index + 1) : 'sem_ficha') + ' ' + m[1]);
      }
    }
  }
  return acc;
}
// Segunda passada pelo disco: cada local declarado tem de resolver na linha e na coluna que o censo deu, senao
// o agregado e uma contagem sem lugar. O nome da familia nao se dactilografa aqui: le-se do registo.
function confirmaNoFonte(locais) {
  const cache = Object.create(null);
  const falta = [];
  for (const nome of locais) {
    const partes = nome.split(' ');
    const onde = partes[0].split(':');
    const f = onde[0];
    const ln = Number(onde[1]);
    const col = Number(onde[2]);
    if (!(f in cache)) {
      let l = null;
      try { l = le(f); } catch (e) { l = null; }
      cache[f] = l;
    }
    const l = cache[f];
    const linha = l ? l[ln - 1] : undefined;
    if (linha === undefined) { falta.push(nome + '(linha_nao_lida)'); continue; }
    if (linha.indexOf(partes[1], col - 1) !== col - 1) falta.push(nome + '(nome_nao_casa_na_coluna)');
  }
  return falta;
}

function novoAccAmplio() {
  return { porNome: Object.create(null), cortados: Object.create(null), cortes: Object.create(null), nomes: [], foraDoEstreito: 0 };
}
function varreAmplio(linhas, acc, ficha) {
  for (let i = 0; i < linhas.length; i += 1) {
    const estreita = RE_DECL.regex.test(linhas[i]);
    for (const o of turmaAmpla(linhas[i])) {
      if (!estreita) acc.foraDoEstreito += 1;
      acc.porNome[o.campo] = (acc.porNome[o.campo] || 0) + 1;
      if (o.corte !== null) {
        acc.cortes[String(o.corte)] = (acc.cortes[String(o.corte)] || 0) + 1;
        acc.cortados[o.campo] = (acc.cortados[o.campo] || 0) + 1;
        acc.nomes.push((ficha ? ficha + ':' + (i + 1) + ' ' : '') + o.campo + '@' + o.corte);
      }
    }
  }
  return acc;
}

const lista = fs.readdirSync(DIR).filter((f) => /\.(mjs|cjs|js)$/.test(f));
const porForma = Object.create(null);
const nomes = Object.create(null);
const porFormaVelho = Object.create(null);
const nomesVelho = Object.create(null);
const declaracoes = [];
const rejeitadas = [];
const accAmplio = novoAccAmplio();
const accFora = novoAccFora();
const camposAmplio = accAmplio.porNome;
const camposCortados = accAmplio.cortados;
const cortes = accAmplio.cortes;
const nomesCortados = accAmplio.nomes;
let linhasDoPredicadoVelho = 0;
for (const f of lista) {
  const linhas = le(f);
  varreAmplio(linhas, accAmplio, f);
  varreFora(linhas, accFora, f);
  for (let i = 0; i < linhas.length; i += 1) {
    if (!RE_DECL.regex.test(linhas[i])) continue;
    linhasDoPredicadoVelho += 1;
    // o predicado do p306, aplicado ao mesmo corpus de hoje, para que o antes/depois seja da mesma regua
    const c0 = classificar(linhas[i]);
    const k0 = c0.forma + '@' + String(c0.comprimento);
    porFormaVelho[k0] = (porFormaVelho[k0] || 0) + 1;
    nomesVelho[k0] = (nomesVelho[k0] || []).concat([f + ':' + (i + 1)]);
    const oc = ocorrenciasDeCampo(linhas[i]);
    for (const o of oc.fora) rejeitadas.push({ peca: f, linha: i + 1, coluna: o.coluna, motivo: o.motivo, texto: o.texto });
    for (const o of oc.dentro) {
      const c = classificar(linhas[i].trim());
      const chave = c.forma + '@' + String(c.comprimento);
      porForma[chave] = (porForma[chave] || 0) + 1;
      nomes[chave] = (nomes[chave] || []).concat([f + ':' + (i + 1) + ':' + o.coluna]);
      declaracoes.push({ peca: f, linha: i + 1, coluna: o.coluna, forma: c.forma, comprimento: c.comprimento, texto: o.texto });
    }
  }
}

// As quatro marcas do contrato novo, cada uma uma frase que a pieza tem de escrever hoje.
const MARCAS = [
  { id: 'p133_publica_o_digesto_inteiro', peca: 'p133-inventario-das-pendencias-abertas.mjs',
    testar: (l) => /^\s*emissor_md5:\s*createHash\(/.test(l) && /digest\('hex'\)/.test(l) && !/\.slice\(/.test(l) },
  { id: 'p171_exige_o_digesto_inteiro', peca: 'p171-agrupamento-das-abertas-por-quem-as-fecha.mjs',
    testar: (l) => /declarada !== vocab\.md5\b/.test(l) },
  { id: 'p171_nomeia_o_prefixo_na_recusa', peca: 'p171-agrupamento-das-abertas-por-quem-as-fecha.mjs',
    testar: (l) => /declara so /.test(l) && /letras/.test(l) },
  { id: 'p170_devolve_a_cara_do_prefixo', peca: 'p170-conferencia-de-duas-corridas.mjs',
    testar: (l) => /'so_prefixo_de_' \+ declarada\.length/.test(l) },
];
const lidas = [];
const faltam = [];
for (const m of MARCAS) {
  const linhas = le(m.peca);
  const i = linhas.findIndex((l) => m.testar(l));
  if (i < 0) faltam.push(m.id); else lidas.push({ marca: m.id, peca: m.peca, linha: i + 1 });
}

// Controlos, cada um com as duas direccoes medidas: uma linha de campo tem de ser aceite e uma leitura de
// ternario tem de ser rejeitada. A linha de ternario nao e dactilografada por mim: e a linha 651 do p236, lida do
// disco, que o censo anterior chamou truncada.
const p236_651 = le('p236-ganchos-do-ar-contra-os-instrumentos.mjs')[650];
// A cara dum nome do censo antigo, hoje: cinco estados medidos, porque a pieza pode ter sido consertada (a
// declaracao muda de linha), a linha pode ter deixado de ser declaracao, ou o fonte pode ter sumido.
function rumoDoNome(nome, linhasDaPeca, declaracoesDaPecaHoje) {
  const partes = nome.split(':');
  const peca = partes[0];
  const linha = Number(partes[1]);
  if (!linhasDaPeca) return { nome, peca, linha, rumo: 'ficheiro_nao_lido', declaracoes_de_hoje: declaracoesDaPecaHoje };
  const l = linhasDaPeca[linha - 1];
  if (l === undefined) return { nome, peca, linha, rumo: 'a_linha_nao_existe_hoje', declaracoes_de_hoje: declaracoesDaPecaHoje };
  if (RE_DECL.regex.test(l)) {
    const oc = ocorrenciasDeCampo(l);
    return { nome, peca, linha, motivos: oc.fora.map((o) => o.motivo), declaracoes_de_hoje: declaracoesDaPecaHoje,
      rumo: oc.dentro.length > 0 ? 'mesma_linha_declara_agora' : 'mesma_linha_nao_e_declaracao' };
  }
  return { nome, peca, linha, declaracoes_de_hoje: declaracoesDaPecaHoje,
    rumo: declaracoesDaPecaHoje.length > 0 ? 'a_peca_declara_agora_noutro_lugar' : 'a_peca_nao_declara_em_nenhum_lugar' };
}
const casos = [];
const roda = (nome, esperado, obtido) => casos.push({ nome: nome, esperado: String(esperado), obtido: String(obtido), bate: String(esperado) === String(obtido) });
roda('positivo_um_campo_depois_de_virgula_e_declaracao', 1, ocorrenciasDeCampo("  a: 1, emissor_md5: md5(x).slice(0, 8),").dentro.length);
roda('negativo_uma_leitura_em_ternario_nao_e_declaracao', 0, ocorrenciasDeCampo(p236_651).dentro.length);
roda('positivo_o_ternario_do_p236_fica_na_lista_das_rejeitadas', 1, ocorrenciasDeCampo(p236_651).fora.length);
roda('positivo_o_motivo_do_ternario_e_o_ponto', 'token_antes_de_.', ocorrenciasDeCampo(p236_651).fora.map((o) => o.motivo).join(','));
roda('positivo_o_campo_no_iniicio_de_linha_e_declaracao', 1, ocorrenciasDeCampo("emissor_md5: md5(x),").dentro.length);
roda('negativo_um_campo_lido_de_outro_objecto_nao_e_declaracao', 0, ocorrenciasDeCampo("  b: r.emissor_md5 || 'x',").dentro.length);
roda('positivo_a_forma_truncada_e_medida_por_slice', 'truncada_por_slice@8', (() => { const c = classificar("emissor_md5: md5(x).slice(0, 8),"); return c.forma + '@' + c.comprimento; })());
roda('positivo_a_forma_inteira_e_medida_por_digest', 'digesto_inteiro@32', (() => { const c = classificar("emissor_md5: createHash('md5').update(x).digest('hex'),"); return c.forma + '@' + c.comprimento; })());
// a outra face da posicao: a agulha cai depois duma virgula de lista de argumentos e esta dentro duma aspa,
// que e exactamente a forma duma linha de fixture desta pieza.
const ASPA = String.fromCharCode(34);
const linhaDeLiteral = 'roda(' + ASPA + 'nome' + ASPA + ', 1, f(' + ASPA + '  a: 1, emissor_md5: md5(x),' + ASPA + '));';
roda('negativo_a_agulha_depois_de_virgula_dentro_de_literal_nao_e_declaracao', 0, ocorrenciasDeCampo(linhaDeLiteral).dentro.length);
roda('positivo_o_motivo_do_literal_e_nomeado', 'dentro_de_literal', ocorrenciasDeCampo(linhaDeLiteral).fora.map((o) => o.motivo).join(','));
roda('positivo_o_rumo_de_uma_linha_que_deixa_de_ser_campo', 'mesma_linha_nao_e_declaracao', rumoDoNome('x.mjs:1', [p236_651], []).rumo);
roda('positivo_o_rumo_de_uma_linha_que_ainda_declara', 'mesma_linha_declara_agora', rumoDoNome('x.mjs:1', ["  a: 1, emissor_md5: md5(x).slice(0, 8),"], []).rumo);
roda('positivo_o_rumo_de_uma_declaracao_que_mudou_de_linha', 'a_peca_declara_agora_noutro_lugar', rumoDoNome('x.mjs:1', ['const a = 1;'], ['x.mjs:5:3']).rumo);
roda('positivo_o_rumo_de_uma_peca_ja_sem_declaracao', 'a_peca_nao_declara_em_nenhum_lugar', rumoDoNome('x.mjs:1', ['const a = 1;'], []).rumo);
roda('negativo_o_rumo_dum_fonte_que_sumiu', 'ficheiro_nao_lido', rumoDoNome('x.mjs:1', null, []).rumo);
roda('negativo_o_rumo_de_um_numero_fora_do_ficheiro', 'a_linha_nao_existe_hoje', rumoDoNome('x.mjs:9', ['const a = 1;'], []).rumo);
// a turma ampla tem de ter as duas faces medidas, senao o seu agregado e uma afirmacao sem positivo
const nomesAmplios = [];
const rodaAmplio = (nome, esperado, obtido) => { nomesAmplios.push(nome); roda(nome, esperado, obtido); };
rodaAmplio('positivo_um_campo_de_outro_nome_cortado_e_contado', 1, turmaAmpla('  a: 1, fonte_md5: md5(x).slice(0, 12),').length);
rodaAmplio('positivo_o_comprimento_do_corte_e_lido', '12', String(turmaAmpla('  a: 1, fonte_md5: md5(x).slice(0, 12),')[0].corte));
rodaAmplio('positivo_um_campo_sem_corte_declara_o_inteiro', 'null', String(turmaAmpla('emissor_md5: md5(x),')[0].corte));
rodaAmplio('negativo_um_campo_de_leitura_pontuada_nao_e_contado', 0, turmaAmpla('  b: r.fonte_md5 || ' + ASPA + 'x' + ASPA + ',').length);
rodaAmplio('negativo_um_campo_dentro_de_literal_nao_e_contado', 0, turmaAmpla('z(' + ASPA + '  q, fonte_md5: md5(y).slice(0, 12),' + ASPA + ');').length);
// as duas faces da VARREDURA, nao so da funcao de linha: um corpo sem nenhuma palavra `emissor_md5` tem de ser
// contado, senao o agregado amplo e o estreito disfarçado e o fixture de cima nunca veria o filtro de montante.
rodaAmplio('positivo_a_varredura_nao_pedice_o_nome_emissor', '1',
  String(varreAmplio(['const a = 1;', '  x: { fonte_md5: md5(y).slice(0, 12), }'], novoAccAmplio()).nomes.length));
rodaAmplio('positivo_a_varredura_localiza_a_ocorrencia', 'k.mjs:2 fonte_md5@12',
  varreAmplio(['const a = 1;', '  x: { fonte_md5: md5(y).slice(0, 12), }'], novoAccAmplio(), 'k.mjs').nomes.join(','));
rodaAmplio('negativo_a_varredura_dum_corpo_sem_campo_nao_inventa', '0',
  String(varreAmplio(['const a = 1;', '  b: 2,'], novoAccAmplio()).nomes.length));
// a quantidade que o filtro de montante zerava: ocorrencias amplas em linhas onde a agulha estreita nao esta
rodaAmplio('positivo_a_varredura_ve_o_que_o_predicado_estreito_nao_ve', '1',
  String(varreAmplio(['  x: { fonte_md5: md5(y).slice(0, 12), }'], novoAccAmplio()).foraDoEstreito));
rodaAmplio('negativo_a_linha_estreita_nao_conta_como_fora', '0',
  String(varreAmplio(['  x: { emissor_md5: md5(y).slice(0, 12), }'], novoAccAmplio()).foraDoEstreito));

// As duas ordens de nome fora da familia ampla, com as faces medidas na VARREDURA e nao so na agulha.
const nomesFora = [];
const rodaFora = (nome, esperado, obtido) => { nomesFora.push(nome); roda(nome, esperado, obtido); };
rodaFora('positivo_a_ordem_invertida_e_contada_como_fora_da_familia', '1',
  String(varreFora(['  a: 1, md5_ar: md5(x),'], novoAccFora()).porOrdem.ordem_invertida));
rodaFora('positivo_o_comprimento_no_nome_e_contado_como_fora_da_familia', '1',
  String(varreFora(['  a: 1, fonte_md5_8: md5(x).slice(0, 8),'], novoAccFora()).porOrdem.comprimento_no_nome));
rodaFora('negativo_a_familia_ampla_nao_repete_o_que_ja_e_dela', '0',
  String(varreFora(['  a: 1, emissor_md5: md5(x),'], novoAccFora()).porOrdem.ordem_invertida +
    varreFora(['  a: 1, emissor_md5: md5(x),'], novoAccFora()).porOrdem.comprimento_no_nome));
rodaFora('negativo_um_nome_sem_separador_de_campo_nao_e_contado', '0',
  String(varreFora(['const md5_ar = md5(x);'], novoAccFora()).porOrdem.ordem_invertida));
rodaFora('negativo_a_leitura_pontuada_da_ordem_invertida_nao_e_contada', '0',
  String(varreFora(['  b: r.md5_ar || ' + ASPA + 'x' + ASPA + ','], novoAccFora()).porOrdem.ordem_invertida));
rodaFora('negativo_a_ordem_invertida_dentro_de_literal_nao_e_contada', '0',
  String(varreFora(['z(' + ASPA + '  q, md5_ar: md5(y).slice(0, 8),' + ASPA + ');'], novoAccFora()).porOrdem.ordem_invertida));
rodaFora('positivo_a_varredura_fora_localiza_a_ocorrencia', 'k.mjs:2:9 md5_ar',
  varreFora(['const a = 1;', '  a: 1, md5_ar: md5(x),'], novoAccFora(), 'k.mjs').locais.ordem_invertida.join(','));
// o positivo da segunda passa vem do corpus, nao dum ficheiro inventado: um local declarado tem de resolver na
// linha e na coluna lidas do disco, e a ausencia de locais na familia e um vermelho deste caso, nao um verde.
const umLocalFora = accFora.locais.ordem_invertida.slice(0, 1);
rodaFora('positivo_a_segunda_passada_confirma_um_local_do_corpus',
  '0/local', String(confirmaNoFonte(umLocalFora).length) + '/' + (umLocalFora.length > 0 ? 'local' : 'sem_local'));
rodaFora('negativo_a_segunda_passada_ve_um_local_que_nao_casa', '1',
  confirmaNoFonte(['k.mjs:1:1 md5_ar']).length);
const maus = casos.filter((c) => !c.bate);

// Reconciliacao por nome com o censo anterior: cada linha que o p306 chamou truncada recebe hoje um dos cinco
// estados medidos, porque uma pieza consertada muda a declaracao de linha e isso nao e um nome sem rumo.
const anterior = JSON.parse(fs.readFileSync(ANTERIOR, 'utf8'));
const nomesAnteriores = ((anterior.nomes_por_forma || {})['truncada_por_slice@8'] || []);
const cacheDeLinhas = Object.create(null);
function linhasSeExistem(f) {
  if (f in cacheDeLinhas) return cacheDeLinhas[f];
  let out = null;
  try { out = le(f); } catch (e) { out = null; }
  cacheDeLinhas[f] = out;
  return out;
}
const declPorPeca = Object.create(null);
for (const d of declaracoes) declPorPeca[d.peca] = (declPorPeca[d.peca] || []).concat([d.linha + ':' + d.coluna + '@' + d.forma]);
const porNome = nomesAnteriores.map((n) => rumoDoNome(n, linhasSeExistem(n.split(':')[0]), declPorPeca[n.split(':')[0]] || []));
const porRumo = Object.create(null);
for (const p of porNome) porRumo[p.rumo] = (porRumo[p.rumo] || 0) + 1;
const semRumo = porNome.filter((p) => p.rumo === 'ficheiro_nao_lido' || p.rumo === 'a_linha_nao_existe_hoje');
const motivos = Object.create(null);
for (const d of rejeitadas) motivos[d.motivo] = (motivos[d.motivo] || 0) + 1;
const linhasDeAntes = (anterior.declaracoes || []).filter((d) => d.forma === 'truncada_por_slice' && d.comprimento === 8);
const marcasNasLinhasDeAntes = MARCAS.filter((m) => linhasDeAntes.some((d) => m.testar(d.texto))).map((m) => m.id);

const truncadasAgora = nomes['truncada_por_slice@8'] || [];
const confirmadas = truncadasAgora.filter((n) => {
  const p = n.split(':');
  const l = (linhasSeExistem(p[0]) || [])[Number(p[1]) - 1];
  if (l === undefined) return false;
  const c = classificar(l.trim());
  return c.forma === 'truncada_por_slice' && Number(c.comprimento) === 8 && ocorrenciasDeCampo(l).dentro.some((o) => o.coluna === Number(p[2]));
});
// As duas ordens medidas no corpus de hoje, cada uma com a sua lista impressa mesmo quando vazia.
const familiasFora = RE_ORDENS_FORA.map((f) => {
  const porNomeDaOrdem = accFora.nomes[f.id];
  const nomesDaOrdem = Object.keys(porNomeDaOrdem);
  return {
    id: f.id,
    agulha: f.corpo,
    ocorrencias: accFora.porOrdem[f.id],
    nomes_distintos: nomesDaOrdem.length,
    por_nome: porNomeDaOrdem,
    locais: accFora.locais[f.id],
    nao_confirmadas: confirmaNoFonte(accFora.locais[f.id]),
    nomes_comuns_com_a_ampla: nomesDaOrdem.filter((n) => camposAmplio[n] !== undefined),
  };
});
const corpo = {
  tipo: 'contrato_do_digesto_declarado_no_instante_de_depois',
  peca: 'scripts/p307-contrato-do-digesto-declarado-posterior.cjs',
  sufixo: SUF,
  em: new Date().toISOString(),
  regras_lidas_do_p306: { RE_DECL: { linha: RE_DECL.linha, corpo: RE_DECL.corpo }, RE_SLICE: { linha: RE_SLICE.linha, corpo: RE_SLICE.corpo },
    formas: regras.map((r) => ({ forma: r.forma, linha: r.linha, regexes: r.regex.map((x) => x.source) })) },
  directorio_varrido: 'scripts/',
  ficheiros_varridos: lista.length,
  linhas_que_o_predicado_velho_casou: linhasDoPredicadoVelho,
  declaracoes_por_posicao_de_campo: declaracoes.length,
  rejeitadas_por_posicao: rejeitadas.length,
  nomes_rejeitados: rejeitadas.map((d) => d.peca + ':' + d.linha + ':' + d.coluna + '(' + d.motivo + ')'),
  motivos_das_rejeitadas: motivos,
  por_forma: porForma,
  nomes_por_forma: nomes,
  por_forma_regua_do_p306_hoje: porFormaVelho,
  nomes_por_forma_regua_do_p306_hoje: nomesVelho,
  truncadas_por_slice_8_agora: truncadasAgora,
  truncadas_confirmadas_no_fonte: confirmadas,
  turma_ampla: { campos_por_nome: camposAmplio, campos_cortados_por_nome: camposCortados,
    cortes_por_comprimento: cortes, nomes_cortados: nomesCortados, casos_no_selfteste: nomesAmplios,
    ocorrencias_fora_do_predicado_estreito: accAmplio.foraDoEstreito, agulha: RE_CAMPO_AMPO.source },
  ordens_de_nome_fora_da_familia: { agulha_ampla: RE_CAMPO_AMPO.source, separador_lido_da_ampla: SEPARADOR,
    familias: familiasFora, casos_no_selfteste: nomesFora.length },
  marcas_do_contrato: lidas,
  marcas_em_falta: faltam,
  marcas_que_casam_nas_linhas_de_antes: marcasNasLinhasDeAntes,
  reconciliacao_com_o_censo_anterior: { registo: 'evidence/p306-digesto-declarado-sm131i.json', nomes_de_antes: nomesAnteriores, por_nome: porNome, por_rumo: porRumo, sem_rumo: semRumo.map((p) => p.nome) },
  selfteste: casos,
  esta_peca_tambem_e_varrida: lista.indexOf('p307-contrato-do-digesto-declarado-posterior.cjs') >= 0,
  o_que_prova: 'quantas pecas declaram o digesto inteiro e quantas declaram um truncamento no instante de hoje, contadas por posicao de campo e nao por presenca da agulha, com a peca, a linha e a coluna de cada uma; a turma ampla dos campos que acabam em `_md5`, corrida sobre todas as linhas dos fichas e nao so sobre as que a agulha estreita casa; as ordens de nome que a agulha ampla nao le, cada uma com as suas ocorrencias, nomes e posicoes confirmadas numa segunda leitura do disco; e que as quatro marcas do contrato novo estao escritas nos tres fontes nomeados',
  o_que_NAO_prova: 'que o valor declarado bata com o ficheiro em disco (mede-se por corrida, nao por censo de fonte), nem que as pecas ainda truncadas estejam erradas noutra regua que nao a do campo chamado emissor_md5, nem que as tres ordens de nome digam a mesma coisa: cada familia e contada pela sua agulha e o censo nao soma as tres num numero unico',
  declaracoes,
};
const portoes = [
  { id: 'as_quatro_marcas_sao_lidas', verde: faltam.length === 0 && lidas.length === MARCAS.length, valor: { lidas: lidas.length, esperadas: MARCAS.length, faltam: faltam } },
  { id: 'nenhuma_marca_casa_nas_linhas_de_antes', verde: marcasNasLinhasDeAntes.length === 0, valor: { linhas_de_antes: linhasDeAntes.length, marcas_que_casam: marcasNasLinhasDeAntes } },
  { id: 'todo_o_nome_do_censo_anterior_esta_localizado_hoje', verde: semRumo.length === 0 && nomesAnteriores.length > 0, valor: { nomes: nomesAnteriores.length, por_rumo: porRumo, sem_rumo: semRumo.map((p) => p.nome) } },
  { id: 'o_selfteste_bate_todo', verde: maus.length === 0 && casos.length >= 6, valor: { corridos: casos.length, batidas: casos.length - maus.length, maus: maus.map((c) => c.nome) } },
  { id: 'as_truncadas_que_ficam_estao_nomeadas', verde: truncadasAgora.length === (porForma['truncada_por_slice@8'] || 0), valor: { contagem: truncadasAgora.length, nomes: truncadasAgora } },
  // cada nome re-deriva do fonte numa segunda passada do disco, e as listas imprimem-se mesmo quando vazias
  { id: 'cada_truncada_nomeada_resolve_no_fonte', verde: confirmadas.length === truncadasAgora.length, valor: { nomeadas: truncadasAgora.length, confirmadas: confirmadas.length, faltam: truncadasAgora.filter((n) => confirmadas.indexOf(n) < 0) } },
  { id: 'o_censo_anterior_e_do_mesmo_directorio', verde: anterior.directorio_varrido === 'scripts/' && (anterior.ficheiros_varridos || 0) > 0, valor: { directorio: anterior.directorio_varrido, fichas_de_antes: anterior.ficheiros_varridos, fichas_de_agora: lista.length } },
  { id: 'a_turma_ampla_tem_as_duas_faces_no_selfteste', verde: nomesAmplios.length > 0 && nomesAmplios.filter((n) => n.indexOf('positivo_') === 0).length >= 1 && nomesAmplios.filter((n) => n.indexOf('negativo_') === 0).length >= 1, valor: { casos: nomesAmplios.length, positivos: nomesAmplios.filter((n) => n.indexOf('positivo_') === 0).length, negativos: nomesAmplios.filter((n) => n.indexOf('negativo_') === 0).length, cortes_por_comprimento: cortes } },
  // eixos separados da parte que fica fora da agulha ampla: (a) cada local declarado resolve numa segunda
  // leitura do disco, (b) a familia tem as duas faces medidas, (c) nenhum nome e contado em duas familias.
  { id: 'as_ordens_fora_da_agulha_confirmam_se_na_segunda_leitura', verde: familiasFora.every((f) => f.nao_confirmadas.length === 0), valor: familiasFora.map((f) => ({ id: f.id, ocorrencias: f.ocorrencias, nomes_distintos: f.nomes_distintos, nao_confirmadas: f.nao_confirmadas })) },
  { id: 'as_ordens_fora_da_agulha_tem_as_duas_faces_no_selfteste', verde: nomesFora.filter((n) => n.indexOf('positivo_') === 0).length >= 1 && nomesFora.filter((n) => n.indexOf('negativo_') === 0).length >= 1, valor: { casos: nomesFora.length, positivos: nomesFora.filter((n) => n.indexOf('positivo_') === 0).length, negativos: nomesFora.filter((n) => n.indexOf('negativo_') === 0).length } },
  { id: 'nenhum_nome_de_digesto_e_contado_em_duas_familias', verde: familiasFora.every((f) => f.nomes_comuns_com_a_ampla.length === 0), valor: familiasFora.map((f) => ({ id: f.id, comuns_com_a_ampla: f.nomes_comuns_com_a_ampla })) },
];
const emissor = fs.readFileSync(__filename, 'utf8');
const pegada = { emissor_bytes: Buffer.byteLength(emissor), emissor_md5: crypto.createHash('md5').update(emissor).digest('hex') };
Object.assign(corpo, pegada);
corpo.portoes = portoes;
const vermelhos = portoes.filter((p) => !p.verde);
corpo.veredicto = vermelhos.length === 0 ? 'P307_CONTRATO_OK ' + portoes.length + '/0' : 'P307_CONTRATO_VERMELHO ' + vermelhos.length + '/' + portoes.length;
const json = JSON.stringify(corpo, null, 1);
fs.writeFileSync(OUT, json, 'utf8');
console.log('P307_CENSO linhas_do_predicado_velho=' + linhasDoPredicadoVelho + ' declaracoes_por_posicao=' + declaracoes.length + ' rejeitadas=' + rejeitadas.length + ' fichas=' + lista.length);
console.log('P307_MOTIVOS ' + JSON.stringify(motivos));
console.log('P307_FORMAS ' + JSON.stringify(porForma));
console.log('P307_TRUNCADAS ' + JSON.stringify(truncadasAgora));
console.log('P307_AMPLA ocorrencias=' + Object.values(camposAmplio).reduce((a, b) => a + b, 0) + ' fora_do_predicado_estreito=' + accAmplio.foraDoEstreito + ' campos_cortados=' + nomesCortados.length + ' por_nome=' + JSON.stringify(camposCortados) + ' comprimentos=' + JSON.stringify(cortes));
console.log('P307_AMPLA_POR_NOME ' + JSON.stringify(camposAmplio));
console.log('P307_AMPLA_NAMES ' + JSON.stringify(nomesCortados));
for (const fam of familiasFora) {
  console.log('P307_FORA ' + fam.id + ' ocorrencias=' + fam.ocorrencias + ' nomes_distintos=' + fam.nomes_distintos + ' nao_confirmadas=' + fam.nao_confirmadas.length + ' comuns_com_a_ampla=' + fam.nomes_comuns_com_a_ampla.length);
  console.log('P307_FORA_NOMES ' + fam.id + ' ' + JSON.stringify(fam.por_nome));
  console.log('P307_FORA_FALHAS ' + fam.id + ' ' + JSON.stringify(fam.nao_confirmadas));
}
console.log('P307_REJEITADAS ' + JSON.stringify(corpo.nomes_rejeitados));
console.log('P307_MARCAS ' + JSON.stringify(lidas));
console.log('P307_RECONCILIA ' + JSON.stringify(porNome));
for (const c of casos) console.log('  ' + c.nome + ' esperado=' + c.esperado + ' obtido=' + c.obtido + ' bate=' + c.bate);
for (const p of portoes) console.log('PORTAO ' + p.id + ' = ' + (p.verde ? 'VERDE' : 'VERMELHO') + ' ' + JSON.stringify(p.valor));
console.log('VEREDICTO ' + corpo.veredicto);
console.log('P307_REGISTO ' + OUT + ' bytes=' + Buffer.byteLength(json) + ' emissor_md5=' + pegada.emissor_md5);
