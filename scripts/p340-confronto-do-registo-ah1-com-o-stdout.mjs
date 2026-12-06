// P340 — confronto campo a campo entre o registo JSON do `ah1-cita-instrumentos.mjs` e a linha 1 do seu stdout.
//
// Por que existe: o §SM.147 mediu `12 de 12` campos iguais e essa igualdade só provava serialização — `scripts/ah1-cita-instrumentos.mjs:435`
// escreve `JSON.stringify(diario, null, 1)` no registo e a linha 436 imprime `JSON.stringify(veredito)` do MESMO objecto vivo, portanto
// nenhuma divergência entre os dois lados é possível por construção. O que tem de durar não é o verde, é a guarda: esta peça
// ABORTA se uma chave existir dum lado e não do outro, e compara por cânone de chaves ordenadas (não pela string crua), para que
// uma reordenação de campos não se venda como divergência nem esconda uma mudança de valor.
//
// O conjunto comparado é medido (união das chaves dos dois lados), nunca uma lista lembrada: uma lista escrita aqui deixaria de
// julgar um campo novo que o produtor acrescentasse amanhã, que é o defeito que o §SM.131 fechou na face do índice.
//
// As quatro classes de comparação têm fixture próprio (igual, valor divergente, chave só no registo, chave só na captura): sem elas
// o predicado «todos iguais» não tem vermelho possível e passa a significar «não vi».
//
// So-leitura: lê dois ficheiros e escreve o seu proprio registo. Zero banco, zero rede, zero publicacao, zero push.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const SUF = process.env.P340_SUF;
if (!SUF) throw new Error('ABORTA: falta P340_SUF — o nome do registo nao se lembra, declara-se');
const REGISTO = process.argv[2];
const CAPTURA = process.argv[3];
if (!REGISTO || !CAPTURA || REGISTO.startsWith('--') || CAPTURA.startsWith('--')) {
  throw new Error('ABORTA: uso — node scripts/p340-confronto-do-registo-ah1-com-o-stdout.mjs <registo-do-ah1> <captura-do-stdout> [--p340-reg <caminho>]; um caminho lembrado nao e medido');
}
const OUT_ARG = (() => {
  const i = process.argv.indexOf('--p340-reg');
  return i > 0 ? process.argv[i + 1] : null;
})();
if (!OUT_ARG) throw new Error('ABORTA: falta --p340-reg — esta peca tambem precisa de destino declarado, nao de um lembrado por ela');
const OUT = OUT_ARG;
if (existsSync(OUT)) throw new Error('ABORTA: ' + OUT + ' existe — correr com P340_SUF novo, nao por cima');
for (const [p, nome] of [[REGISTO, 'o registo do ah1'], [CAPTURA, 'a captura do stdout']]) {
  if (!existsSync(p)) throw new Error('ABORTA: ' + nome + ' nao existe em disco: ' + p);
}

const md5 = (s) => createHash('md5').update(s).digest('hex');
const EU = readFileSync(fileURLToPath(import.meta.url), 'utf8');
const EMISSOR = { caminho: 'scripts/p340-confronto-do-registo-ah1-com-o-stdout.mjs', bytes: Buffer.byteLength(EU, 'utf8'), md5: md5(EU) };

// A ordem de Object.keys nao e contracto: canonizar por nome e o que faz uma diferenca de valor aparecer
// em vez de uma diferenca de serializacao aparecer.
function canon(v) {
  if (Array.isArray(v)) return v.map(canon);
  if (v && typeof v === 'object') {
    const out = {};
    for (const k of Object.keys(v).sort()) out[k] = canon(v[k]);
    return out;
  }
  return v;
}
const serializa = (v) => JSON.stringify(canon(v));

function compara(chaves, a, b) {
  const linhas = [];
  for (const k of chaves) {
    const em_a = k in a;
    const em_b = k in b;
    if (!em_a) { linhas.push({ chave: k, classe: 'AUSENTE_NO_STDOUT', no_registo: serializa(b[k]) }); continue; }
    if (!em_b) { linhas.push({ chave: k, classe: 'AUSENTE_NO_REGISTO', no_stdout: serializa(a[k]) }); continue; }
    const va = serializa(a[k]);
    const vb = serializa(b[k]);
    linhas.push({ chave: k, classe: va === vb ? 'IGUAL' : 'DIVERGE', no_registo: vb.slice(0, 160), no_stdout: va.slice(0, 160) });
  }
  return linhas;
}

// --- fixtures: cada classe de comparacao tem de ter positivo, senao o portao nao e falsificavel ---
const fx_a = { x: 1, y: 'igual', z: [1, 2], w: 'mesma_chave_outro_valor', so_reg: 'nada' };
const fx_b = { y: 'igual', x: 1, z: [1, 2], w: 'outro_valor', so_stdout: 'outra' };
const fx_chaves = [...new Set([...Object.keys(fx_a), ...Object.keys(fx_b)])];
const fx_linhas = compara(fx_chaves, fx_b, fx_a);
const fx_obtidas = [...new Set(fx_linhas.map((l) => l.classe))].sort();
const fxesperado = ['DIVERGE', 'IGUAL', 'AUSENTE_NO_REGISTO', 'AUSENTE_NO_STDOUT'];
const FIXTURES = {
  chaves_medidas: fx_chaves.length,
  classes_obtidas: fx_obtidas,
  falta_uma_classe: fxesperado.filter((c) => !fx_obtidas.includes(c)),
  divergencia_de_ordem_nao_e_divergencia_de_valor: (() => {
    const m1 = compara(['x', 'y'], { x: 1, y: 2 }, { y: 2, x: 1 });
    return m1.every((l) => l.classe === 'IGUAL');
  })(),
};

// --- os dois artefactos medidos ---
const reg_txt = readFileSync(REGISTO, 'utf8');
const cap_txt = readFileSync(CAPTURA, 'utf8');
const PEGADA = {
  registo: { caminho: REGISTO, bytes: Buffer.byteLength(reg_txt, 'utf8'), md5: md5(reg_txt) },
  captura: { caminho: CAPTURA, bytes: Buffer.byteLength(cap_txt, 'utf8'), md5: md5(cap_txt) },
};
let reg;
try { reg = JSON.parse(reg_txt); } catch (e) { throw new Error('ABORTA: o registo nao resolve em JSON — ' + e.message); }
const ver_reg = reg.veredito;
if (!ver_reg || typeof ver_reg !== 'object') throw new Error('ABORTA: o registo nao traz um objecto veredito — nao ha o que confrontar');

const cap_linhas = cap_txt.split(/\r?\n/);
const primeira = cap_linhas[0] || '';
let ver_out;
try { ver_out = JSON.parse(primeira); } catch (e) { throw new Error('ABORTA: a linha 1 da captura nao e o despejo JSON do veredito — ' + e.message); }

const chaves = [...new Set([...Object.keys(ver_out), ...Object.keys(ver_reg)])].sort();
const linhas = compara(chaves, ver_out, ver_reg);
const por_classe = {};
for (const l of linhas) por_classe[l.classe] = (por_classe[l.classe] || 0) + 1;
const iguais = por_classe.IGUAL || 0;

// Segunda face, nao redundante: a lista de documentos vive no registo (documentos / por_documento) e no stdout
// (linha 2). As duas serializacoes do veredito sao o mesmo objecto; esta compara dois campos diferentes do mesmo.
let doc_out = null;
for (const l of cap_linhas) {
  if (!l.startsWith('por_documento ')) continue;
  try { doc_out = JSON.parse(l.slice('por_documento '.length)); } catch (e) { throw new Error('ABORTA: a linha por_documento nao resolve em JSON — ' + e.message); }
  break;
}
const face_docs = {
  no_registo_por_documento: Array.isArray(reg.por_documento) ? reg.por_documento.length : null,
  no_stdout_por_documento: Array.isArray(doc_out) ? doc_out.length : null,
  no_registo_documentos: Array.isArray(reg.documentos) ? reg.documentos.length : null,
  soma_de_citacoes_do_por_documento_lido: Array.isArray(reg.por_documento) ? reg.por_documento.reduce((s, d) => s + (d.citacoes || 0), 0) : null,
  citacoes_do_veredito: ver_reg.citacoes,
};

const PORTOES = [];
const faltas = [];
function gate(id, ok, obtido) {
  PORTOES.push(id);
  if (!ok) faltas.push({ id, obtido });
}
gate('a_os_dois_artefactos_tem_pedada_lida_do_disco', PEGADA.registo.bytes > 0 && /^[0-9a-f]{32}$/.test(PEGADA.registo.md5) && PEGADA.captura.bytes > 0 && /^[0-9a-f]{32}$/.test(PEGADA.captura.md5), PEGADA);
const so_de_um_lado = chaves.filter((k) => !(k in ver_out) || !(k in ver_reg));
gate('b_os_dous_lados_expoem_o_mesmo_conjunto_de_campos_medidos', so_de_um_lado.length === 0 && chaves.length === Object.keys(ver_reg).length && chaves.length > 0, { do_registo: Object.keys(ver_reg).length, do_stdout: Object.keys(ver_out).length, uniao: chaves.length, so_de_um_lado });
gate('c_toda_chave_bate_valor_a_valor_pelo_canone', (por_classe.DIVERGE || 0) === 0 && iguais === chaves.length, { chaves: chaves.length, por_classe });
const soma_por_face = ver_reg.face_indice && ver_reg.face_indice.por_face ? Object.keys(ver_reg.face_indice.por_face).reduce((s, k) => s + ver_reg.face_indice.por_face[k], 0) : null;
gate('d_a_face_do_indice_bate_entre_o_array_completo_e_o_agregado', Array.isArray(reg.face_indice_completa) && reg.face_indice_completa.length === ver_reg.face_indice.citados_em_disco && soma_por_face === ver_reg.face_indice.citados_em_disco && (ver_reg.face_indice.esquecidos || []).length === reg.esquecidos.length, { array_completo: Array.isArray(reg.face_indice_completa) ? reg.face_indice_completa.length : null, citados_em_disco: ver_reg.face_indice.citados_em_disco, soma_por_face, esquecidos_no_array: Array.isArray(reg.esquecidos) ? reg.esquecidos.length : null, esquecidos_no_veredito: (ver_reg.face_indice.esquecidos || []).length });
gate('e_as_quatro_classes_de_comparacao_tem_positivo', FIXTURES.falta_uma_classe.length === 0 && FIXTURES.divergencia_de_ordem_nao_e_divergencia_de_valor, FIXTURES);
gate('f_a_face_por_documento_bate_entre_as_duas_rotas', face_docs.no_registo_por_documento !== null && face_docs.no_registo_por_documento === face_docs.no_stdout_por_documento && face_docs.no_registo_por_documento === face_docs.no_registo_documentos, face_docs);
gate('g_as_cifras_de_por_documento_batem_com_o_total_do_veredito', face_docs.soma_de_citacoes_do_por_documento_lido === face_docs.citacoes_do_veredito, face_docs);
gate('h_a_marca_de_saida_e_lida_dos_dous_lados', ver_reg.estado === ver_out.estado && typeof ver_reg.estado === 'string' && ver_reg.estado.length > 0, { no_registo: ver_reg.estado, no_stdout: ver_out.estado });
gate('i_os_portoes_lidos_sao_o_numero_declarado_no_veredito', Array.isArray(reg.portoes) && reg.portoes.length === ver_reg.portoes, { nomes_no_indice_do_registo: Array.isArray(reg.portoes) ? reg.portoes.length : null, no_veredito: ver_reg.portoes });
gate('j_as_falhas_do_produtor_estao_vazias_e_a_classe_legitima_imprime', Array.isArray(reg.falhas) && reg.falhas.length === 0, { falhas: Array.isArray(reg.falhas) ? reg.falhas.length : null, divergentes: por_classe.DIVERGE || 0, so_de_um_lado });

if (faltas.length) {
  console.log('CONFRONTO=VERMELHO portoes=' + (PORTOES.length - faltas.length) + '/' + faltas.length);
  for (const f of faltas) console.log('FALHA ' + f.id + ' obtido=' + JSON.stringify(f.obtido).slice(0, 300));
  for (const l of linhas.filter((x) => x.classe !== 'IGUAL')) console.log('DIVERGE ' + l.chave + ' classe=' + l.classe + ' stdout=' + l.no_stdout + ' registo=' + l.no_registo);
  console.log('emissor_md5=' + EMISSOR.md5);
  throw new Error('ABORTA: ' + faltas.length + ' portao(es) vermelhos, nenhum registo escrito');
}

const registo = {
  programa: EMISSOR.caminho,
  em: new Date().toISOString(),
  emissor: EMISSOR,
  alvo: { registo_do_ah1: PEGADA.registo, captura_do_stdout: PEGADA.captura },
  o_que_prova: 'o veredito do ah1 lido do seu registo JSON e o veredito lido da linha 1 da captura do stdout batem chave a chave por canone ordenado, e a lista por_documento bate entre as duas rotas com a soma das citacoes do veredito',
  o_que_NAO_prova: [
    'nao prova que as duas saidas sejam fontes independentes: ah1-cita-instrumentos.mjs escreve JSON.stringify(diario,null,1) no registo e JSON.stringify(veredito) no stdout do MESMO objecto vivo, pelo que a igualdade prova serializacao e a guarda que aborta e o duravel (SM.147 face viii)',
    'nao re-me as citacoes nem os portoes do ah1: julga a saida do produtor, nao o predicado dele',
    'nao prova que a captura seja do mesmo instante em que o registo foi escrito — os dois digestos ficam registados para que uma re-corrida os possa diferenciar',
  ],
  confrontados: { chaves: chaves.length, iguais, por_classe, linhas_divergentes: linhas.filter((l) => l.classe !== 'IGUAL') },
  face_dos_documentos: face_docs,
  fixtures: FIXTURES,
  lido_do_produtor: { estado: ver_reg.estado, portoes: ver_reg.portoes, falhas: reg.falhas, citacoes: ver_reg.citacoes, citados_em_disco: ver_reg.face_indice ? ver_reg.face_indice.citados_em_disco : null, em: reg.em },
  portoes: PORTOES,
  faltas,
};
writeFileSync(OUT, JSON.stringify(registo, null, 1));

console.log('P340_CONFRONTO_OK ' + PORTOES.length + '/' + faltas.length + ' · ' + SUF);
console.log('CAMPOS_CONFRONTADOS_IGUAIS=' + iguais + ' de ' + chaves.length + ' · por_classe=' + JSON.stringify(por_classe));
console.log('face_documentos soma=' + face_docs.soma_de_citacoes_do_por_documento_lido + ' veredito=' + face_docs.citacoes_do_veredito + ' linhas_registo=' + face_docs.no_registo_por_documento + ' linhas_stdout=' + face_docs.no_stdout_por_documento);
console.log('estado=' + ver_reg.estado + ' portoes_do_produtor=' + ver_reg.portoes + ' falhas=' + JSON.stringify(reg.falhas) + ' citacoes=' + ver_reg.citacoes);
console.log('registo_em= ' + OUT + ' bytes=' + Buffer.byteLength(JSON.stringify(registo, null, 1), 'utf8'));
console.log('emissor_bytes=' + EMISSOR.bytes + ' emissor_md5=' + EMISSOR.md5);
console.log('cifras_em_duo=0');
