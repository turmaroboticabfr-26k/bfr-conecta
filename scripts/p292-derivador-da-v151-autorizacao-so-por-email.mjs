// P292 - DERIVADOR DA CANDIDATA 151: MARCAR O EMAIL PARA A AREA, SEM CARGO MUNICIPAL NENHUM.
//
// Existe porque a ordem de correccao do dono disse que o feixe da v149/v150 criou opcoes que nao fazem parte do
// pedido: os quatro cargos municipais inventados e as etiquetas compostas «cidade <ponto medio> cargo». O pedido e
// outro - manter os cargos e perfis originais do aplicativo e acrescentar apenas a autorizacao por email. Esta
// peca nao acrescenta nada ao sistema de cargos: ela TIRA. As sete operacoes estao todas dentro das regioes que o
// feixe ja marcava (o vector `municipalRoleOptions`, o bloco //#AREA-BLOCO-INICIO/FIM e as duas linhas do painel
// da PEN-53), e a prova do resto e por INVERSAO - desfazer as sete operacoes restaura byte a byte a v150 que o
// p284 declarou. As 68 linhas do bloco da area que nenhuma operacao nomeia ficam intactas por construcao.
//
// O que sai e o que fica, medido no feixe de entrada:
//   sai o vector `municipalRoleOptions` (quatro pares) e entra `municipalAreaOptions` (um par, o marcador);
//   sai a etiqueta composta `municipio.name + <ponto medio> + item[1]`, que era o nome de cidade dentro do cargo;
//   sai o `split('|')` que codificava municipio e papel num so valor de opcao;
//   sai a lista `papeis: [quatro codigos]` do painel e o `esc(v)` que escrevia o codigo cru como texto visivel;
//   ficam os quinze cargos de `profileRoleOptions`, byte a byte iguais aos de `app/index.html` (o mesmo md5 nos
//     tres feixes); ficam as duas tabelas de leitura do painel com o seu cabecalho - a linha viva do banco ainda
//     traz o valor antigo na coluna, e chamar-lhe «marcador» seria mentir na tela; fica a mesa, ficam as
//     politicas, fica o RLS: a porta de escrita continua no banco, nao no botao.
//
// Como o municipio se resolve sem escolher cidade na tela: ou a conta ja tem concessao viva (a marca junta-se a
// ela), ou ha exactamente um municipio visivel ao developer, e entao a escrita e para esse. Nas outras situacoes
// a tela recusa e diz por que, e o painel da PEN-53 - que ja tem um selector de municipio separado, anterior a
// esta peca - continua a ser o caminho para mais de uma area. Nenhum nome de cidade entra numa lista de cargo.
//
// Dependencia honesta: o marcador «autorizado» ainda nao esta no dominio vivo de `municipal_role` (o pre-voo do
// p287 le quatro valores e nenhum deles e este). Esta peca nao resolve isso - le o registo, compara com o que o
// feixe escreve e grava qual dos dois estados leu. Enquanto a PEN-58 nao for aplicada, a tela recusa-se a
// escrever e o motivo vem na mensagem de erro do proprio feixe.
//
// Reguas que esta peca carrega, todas com caso positivo e negativo no selfteste (--selfteste):
//   a entrada e a que o p284 declarou, por pegada e nao por nome lembrado; ambigua ou divergente, aborta;
//   nenhuma ancoragem aceita como dada: cada operacao declara o que procura e exige OCORRENCIA UNICA;
//   nenhum corpo injectado tem crase, e cada um compila com node:vm (declaracoes, nunca executadas);
//   depois do produto a peca re-ler o ficheiro escrito e conta as palavras la, no disco, nao na memoria;
//   0 deploy, 0 publicacao, 0 DDL, 0 DML, 0 escrita no banco, 0 mint, 0 rotacao, 0 push, 0 linha de ledger.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';

const REPO = 'C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta';
const argv = process.argv.slice(2);
const SELF = argv.includes('--selfteste');
const ESCREVE = argv.includes('--escreve');
const REPETE = argv.includes('--permite-sobrescrever');
const desconhecidos = argv.filter((a) => !a.startsWith('--'));
if (desconhecidos.length) throw new Error('ABORTA: ARG_FORA ' + desconhecidos.join(','));
if (!SELF && !ESCREVE) throw new Error('ABORTA: escolha --selfteste ou --escreve, a peca nao decide o modo sozinha');
const SUF = process.env.P292_SUF;
if (ESCREVE && !SUF) throw new Error('ABORTA: P292_SUF e obrigatorio com --escreve, o registo nao se escreve por cima');
const md5 = (b) => createHash('md5').update(b).digest('hex');
const ocorr = (texto, agulha) => {
  let n = 0, i = 0;
  for (;;) { const j = texto.indexOf(agulha, i); if (j < 0) return n; n++; i = j + agulha.length; }
};
const posicoes = (texto, agulha) => {
  const out = []; let i = 0;
  for (;;) { const j = texto.indexOf(agulha, i); if (j < 0) return out; out.push(j); i = j + 1; }
};
// as linhas do feixe de entrada, copiadas da impressao byte a byte de 02/12 (contagens conferidas pelo campo bytes)
const L = (...linhas) => linhas.join('\n');

// ---- 1) a entrada: a v150 que o p284 declarou, escolhida por pegada ----------------------------------------
const FICHA_P284 = readdirSync(REPO + '/evidence').filter((f) => /^p284-v150-painel-de-autorizacoes-.*\.json$/.test(f)).sort().pop();
if (!FICHA_P284) throw new Error('ABORTA: nao ha registo do p284 em evidence/');
const p284 = JSON.parse(readFileSync(REPO + '/evidence/' + FICHA_P284, 'utf8'));
const MD5_ENTRADA = (p284.produto || {}).md5;
const BYTES_ENTRADA = (p284.produto || {}).bytes;
if (!MD5_ENTRADA || !BYTES_ENTRADA) throw new Error('ABORTA: o registo ' + FICHA_P284 + ' nao declara o md5 e os bytes do produto');
const entradas = [];
for (const pasta of readdirSync(REPO)) {
  if (!/^bfr-candidata/.test(pasta)) continue;
  for (const sub of ['', '/public']) {
    const f = join(REPO, pasta, sub, 'index.html');
    if (existsSync(f) && md5(readFileSync(f)) === MD5_ENTRADA) entradas.push(f);
  }
}
if (entradas.length !== 1) throw new Error('ABORTA: ' + entradas.length + ' ficheiros em disco com o md5 declarado pelo p284, a entrada nao pode ser ambigua');
const ENTRADA = entradas[0];
const textoEntrada = readFileSync(ENTRADA, 'utf8');
const linhasEntrada = textoEntrada.split('\n');
const APP = join(REPO, 'app', 'index.html');
const textoApp = readFileSync(APP, 'utf8');
const linhasApp = textoApp.split('\n');

// ---- 2) as sete operacoes ---------------------------------------------------------------------------------
// O vector do marcador fica no lugar exacto do vector dos cargos, com a mesma indentacao de nove espacos.
const O1_ANCORA_FIM = '];';
const O1_NOVO = L(
  'const municipalAreaOptions = [',
  "  ['autorizado','Autorizada na área municipal']",
  '];'
);
const O2_ANTES = L(
  '  const pares = [];',
  "  for (const municipio of (roleManagementState.municipios || [])) for (const item of municipalRoleOptions) pares.push([municipio.id + '|' + item[0], municipio.name + ' \u00b7 ' + item[1]]);",
  "  return pares.map((par) => '<option value=\"' + par[0] + '\"' + (par[0] === valorActual ? ' selected' : '') + '>' + escapeHtml(par[1]) + '</option>').join('');"
);
const O2_DEPOIS = "  return municipalAreaOptions.map((item) => '<option value=\"' + item[0] + '\"' + (item[0] === valorActual ? ' selected' : '') + '>' + escapeHtml(item[1]) + '</option>').join('');";
const O3_ANTES = "  const actual = viva ? (viva.municipality_id + '|' + viva.municipal_role) : '';";
const O3_DEPOIS = '  const actual = viva ? municipalAreaOptions[0][0] : \'\';';
const O4_ANTES = 'function opcoesDeArea(valorActual) {';
const O4_DEPOIS = L(
  '// O municipio alvo nao se escolhe na tela: ou a conta ja tem concessao viva, ou ha um unico municipio visivel.',
  '// Fora dessas duas condiciones a escrita recusa-se com motivo, em vez de inventar uma linha ou um nome de cidade.',
  'function municipioDaArea(viva) {',
  '  if (viva && viva.municipality_id) return viva.municipality_id;',
  '  const visiveis = roleManagementState.municipios || [];',
  '  return visiveis.length === 1 ? visiveis[0].id : null;',
  '}',
  'function opcoesDeArea(valorActual) {'
);
const O5_ANTES = L(
  "  const separada = String(areaValue).split('|');",
  '  const municipioId = separada[0], papel = separada[1];',
  "  if (!municipioId || !papel) return { ok:false, acao:'nada', causa:'escolha incompleta' };"
);
const O5_DEPOIS = L(
  '  const papel = municipalAreaOptions[0][0];',
  "  if (areaValue !== papel) return { ok:false, acao:'nada', causa:'a tela só escreve o marcador da área municipal' };",
  '  const municipioId = municipioDaArea(viva);',
  "  if (!municipioId) return { ok:false, acao:'nada', causa:'nenhuma área municipal única visível: use o painel de autorizações para escolher o município' };"
);
const O6_ANTES = 'papeis: ["secretario_municipal","secretario_adjunto","gestor_autorizado","equipe_administrativa"], estados:';
const O6_DEPOIS = 'papeis: ["autorizado"], rotuloMarcador: "Autorizada na área municipal", rotuloMarcadorVazio: "Sem área municipal", estados:';
const O7_ANTES = "out.push('<select data-autoriza-papel aria-label=\"Papel municipal\"><option value=\"\">Papel municipal</option>' + AUT.papeis.map((v) => '<option value=\"' + esc(v) + '\">' + esc(v) + '</option>').join('') + '</select>');";
const O7_DEPOIS = "out.push('<select data-autoriza-papel aria-label=\"Área municipal\"><option value=\"\">' + esc(AUT.rotuloMarcadorVazio) + '</option>' + AUT.papeis.map((v) => '<option value=\"' + esc(v) + '\">' + esc(AUT.rotuloMarcador) + '</option>').join('') + '</select>');";
const OPS = [
  { tipo: 'span', nome: 'o_vector_de_cargos_municipais_vira_um_marcador', inicio: 'const municipalRoleOptions = [', fim: O1_ANCORA_FIM, novo: O1_NOVO, sonda: 'const municipalAreaOptions = [' },
  { tipo: 'sub', nome: 'a_caixa_da_area_deixa_de_misturar_cidade_com_cargo', antes: O2_ANTES, depois: O2_DEPOIS, sonda: 'return municipalAreaOptions.map(' },
  { tipo: 'sub', nome: 'o_valor_selecionado_deixa_de_ser_par_municipio_papel', antes: O3_ANTES, depois: O3_DEPOIS, sonda: 'const actual = viva ? municipalAreaOptions[0][0]' },
  { tipo: 'sub', nome: 'entra_a_resolucao_do_municipio_pela_concessao_viva', antes: O4_ANTES, depois: O4_DEPOIS, sonda: 'function municipioDaArea(viva) {' },
  { tipo: 'sub', nome: 'a_gravacao_deixa_de_ler_codigo_e_cidade_dentro_do_valor', antes: O5_ANTES, depois: O5_DEPOIS, sonda: 'causa:\'a tela só escreve o marcador' },
  { tipo: 'sub', nome: 'o_painel_da_pen53_deixa_de_listar_os_quatro_papeis', antes: O6_ANTES, depois: O6_DEPOIS, sonda: 'papeis: ["autorizado"],' },
  { tipo: 'sub', nome: 'a_caixa_de_conceder_deixa_de_escrever_o_papel_cru', antes: O7_ANTES, depois: O7_DEPOIS, sonda: 'esc(AUT.rotuloMarcador)' },
];

// ---- 3) o derivador puro, com a inversao como prova do resto ----------------------------------------------
const aplica = (texto, ops) => {
  const capturas = [];
  for (const op of ops) {
    if (op.tipo === 'span') {
      const n = ocorr(texto, op.inicio);
      if (n !== 1) throw new Error('ABORTA: a ancora de inicio da operacao ' + op.nome + ' aparece ' + n + ' vezes, tem de ser uma');
      const i = texto.indexOf(op.inicio);
      const j = texto.indexOf(op.fim, i);
      if (j < 0) throw new Error('ABORTA: a operacao ' + op.nome + ' nao encontra o fim depois do inicio');
      capturas.push({ nome: op.nome, novo: op.novo, original: texto.slice(i, j + op.fim.length) });
      texto = texto.slice(0, i) + op.novo + texto.slice(j + op.fim.length);
    } else {
      const n = ocorr(texto, op.antes);
      if (n !== 1) throw new Error('ABORTA: a ancoragem da operacao ' + op.nome + ' aparece ' + n + ' vezes, tem de ser uma');
      capturas.push({ nome: op.nome, novo: op.depois, original: op.antes });
      texto = texto.replace(op.antes, op.depois);
    }
  }
  return { texto, capturas };
};
const inverte = (texto, capturas) => {
  for (const c of [...capturas].reverse()) {
    const n = ocorr(texto, c.novo);
    if (n !== 1) throw new Error('ABORTA: a inversao nao encontra o produto da operacao ' + c.nome + ' (' + n + ' vezes)');
    texto = texto.replace(c.novo, c.original);
  }
  return texto;
};

// ---- 4) as reguas puras, partilhadas pelo selfteste e pela corrida ----------------------------------------
const spanoCargos = (t) => {
  const i = t.indexOf('const profileRoleOptions = [');
  if (i < 0) return null;
  const j = t.indexOf('];', i);
  return j < 0 ? null : t.slice(i, j + 2);
};
// o bloco da area, entre os dois selos: e aqui, e so aqui, que as operacoes tocaram dentro do feixe de cargos
const blocoArea = (t) => {
  const i = t.indexOf('//#AREA-BLOCO-INICIO');
  if (i < 0) return null;
  const j = t.indexOf('//#AREA-BLOCO-FIM', i);
  return j < 0 ? null : t.slice(i, j + '//#AREA-BLOCO-FIM'.length);
};
// o vector do marcador, entre a declaracao e o primeiro fechamento
const spanoMarcador = (t) => {
  const i = t.indexOf('const municipalAreaOptions = [');
  if (i < 0) return null;
  const j = t.indexOf('];', i);
  return j < 0 ? null : t.slice(i, j + 2);
};
// o bloco da area compilavel: os dois selos fora, porque sao comentarios de regiao e nao codigo
const corpoDoBloco = (t) => (blocoArea(t) || '').replace(/^\/\/#AREA-BLOCO-INICIO\n?/, '').replace(/\n?\/\/#AREA-BLOCO-FIM$/, '');
// pegada do vector dos quinze cargos, medida no feixe de app/index.html e na v150 pela sonda fora do repo de 02/12
const PIN_CARGOS = 'f2c21ea6be2e609d78c937af62aa9ea6';
const PARES = /\[\s*'[a-z_]+'\s*,\s*'[^']*'\s*\]/g;
const CODIGOS = ['secretario_municipal', 'secretario_adjunto', 'gestor_autorizado', 'equipe_administrativa'];
const ROTULOS_FORA = ['Secretaria municipal', 'Secretaria adjunta', 'Gestor(a) autorizado(a)'];
const AGULHA_COMPOSTA = "municipio.name + ' \u00b7 ' + item[1]";
const ESCRITA = /from\(\s*'bfr_municipal_access_grants'\s*\)\s*\.\s*(insert|update|upsert|delete)\b/g;
// as frases e selos do bloco da area que nenhuma operacao nomeia: se alguma delas mudar, a peca mexeu onde nao foi chamada
const VERBATIM_DO_BLOCO = [
  "  if (currentProfile?.role !== 'developer' || !(roleManagementState.municipios || []).length) return '';",
  "  const rotuloVazia = viva ? 'Sem área municipal (revoga a atual)' : 'Sem área municipal';",
  "  if (acao === 'concedida') return 'Área municipal concedida",
  "  if (acao === 'revogada') return 'Área municipal revogada",
  "  if (acao === 'igual') return 'A área municipal já estava assim.';",
  "  if (!viva) return { ok:true, acao:'nada', causa:null };",
  "  if (!profile || profile.id === currentUser?.id || currentProfile?.role !== 'developer') return;",
  "  if (status) { status.className = 'role-management-status'; status.textContent = 'Salvando a área municipal...'; }",
  "  if (novaStatus) { novaStatus.className = 'role-management-status is-success'; novaStatus.textContent = mensagemDeArea(resultado.acao); }",
  '//#AREA-BLOCO-INICIO',
  '//#AREA-BLOCO-FIM',
];
// o molde do seletor de cargo escolar: nem cidade, nem UF, nem secretaria, nem papel municipal dentro da sua janela
const ALVOS_DO_MOLDE = ['<select name="role" required>', 'data-profile-role aria-label'];
const molde = (t) => {
  const janelas = [];
  for (const alvo of ALVOS_DO_MOLDE) {
    for (const p of posicoes(t, alvo)) janelas.push(t.slice(Math.max(0, p - 400), p + 400));
  }
  const ofensas = [];
  for (const w of janelas) {
    if (w.includes('municipio')) ofensas.push('municipio');
    for (const c of CODIGOS) if (w.includes(c)) ofensas.push(c);
    for (const r of ROTULOS_FORA) if (w.includes(r)) ofensas.push(r);
  }
  return { janelas: janelas.length, ofensas: ofensas.length, nomes: [...new Set(ofensas)] };
};

// ---- 5) o selfteste: dispara nos dois sentidos, sem escrever nada ------------------------------------------
if (SELF) {
  const falhas = [];
  const gate = (nome, obtido, esperado) => { const v = JSON.stringify(obtido) === JSON.stringify(esperado); if (!v) falhas.push(nome); return { nome, verde: v, obtido, esperado }; };
  const compila = (fonte, moldura) => {
    try { new vm.Script(moldura[0] + fonte + moldura[1], { filename: 'corpo.js' }); return 'ok'; }
    catch (e) {
      const pos = String(e.stack || '').split('\n').find((l) => l.includes('corpo.js:'));
      const linha = pos ? Number(pos.split(':')[1]) : 0;
      const LL = (moldura[0] + fonte + moldura[1]).split('\n');
      return 'erro:' + String(e.message).slice(0, 40) + ' @' + linha + ' [' + (LL[linha - 1] || '').slice(0, 70) + ']';
    }
  };
  const corrida = aplica(textoEntrada, OPS);
  const portoes = [
    gate('a_entrada_e_a_que_o_p284_declarou', [entradas.length, md5(readFileSync(ENTRADA)), Buffer.byteLength(textoEntrada)], [1, MD5_ENTRADA, BYTES_ENTRADA]),
    gate('cada_ancoragem_e_unica_na_entrada', OPS.map((o) => (o.tipo === 'span' ? ocorr(textoEntrada, o.inicio) : ocorr(textoEntrada, o.antes))), OPS.map(() => 1)),
    gate('nenhum_fragmento_tem_crase', [O1_NOVO, O2_DEPOIS, O3_DEPOIS, O4_DEPOIS, O5_DEPOIS, O6_DEPOIS, O7_DEPOIS].map((f) => f.indexOf('`') < 0), [true, true, true, true, true, true, true]),
    gate('os_corpos_injectados_compilam', [
      compila(O1_NOVO, ['', '']),
      compila(O2_DEPOIS, ['(function(valorActual,escapeHtml,municipalAreaOptions){\n', '\n})']),
      compila(O3_DEPOIS, ['(function(viva,municipalAreaOptions){\n', '\n})']),
      compila(O4_DEPOIS, ['(function(){\n', '\n  return municipalAreaOptions.map((item) => item[0]);\n}\n})']),
      compila(O5_DEPOIS, ['(async function(areaValue,viva,municipalAreaOptions,municipioDaArea){\n', '\n})']),
      compila('const AUT = {' + O6_DEPOIS.replace(/\s*estados:$/, '') + '};', ['', '']),
      compila(O7_DEPOIS, ['(function(){ const out=[],esc=(x)=>String(x);const AUT={rotuloMarcador:"a",rotuloMarcadorVazio:"b",papeis:["c"]};\n', '\n})']),
    ], ['ok', 'ok', 'ok', 'ok', 'ok', 'ok', 'ok']),
    gate('as_sete_operacoes_sao_aplicadas', corrida.capturas.map((c) => c.nome), OPS.map((o) => o.nome)),
    gate('a_inversao_restaura_os_bytes_da_entrada', md5(Buffer.from(inverte(corrida.texto, corrida.capturas))), md5(Buffer.from(textoEntrada))),
    gate('uma_ancoragem_repetida_aborta', (() => { try { aplica(textoEntrada + '\nconst municipalRoleOptions = [', OPS); return 'nao-abortou'; } catch (e) { return /ABORTA/.test(String(e.message)) ? 'abortou' : 'outra-causa:' + e.message; } })(), 'abortou'),
    gate('um_span_sem_fim_aborta', (() => { try { aplica('const municipalRoleOptions = [ sem fecho', OPS); return 'nao-abortou'; } catch (e) { return /ABORTA/.test(String(e.message)) ? 'abortou' : 'outra-causa:' + e.message; } })(), 'abortou'),
    gate('uma_ancoragem_ausente_aborta', (() => { try { aplica(textoEntrada, [{ tipo: 'sub', nome: 'fantasma', antes: 'nada_assim_no_feixe_xyz', depois: 'x' }]); return 'nao-abortou'; } catch (e) { return /ABORTA/.test(String(e.message)) ? 'abortou' : 'outra-causa:' + e.message; } })(), 'abortou'),
    gate('a_inversao_de_um_produto_adulterado_aborta', (() => { try { inverte(corrida.texto + ' ', [{ ...corrida.capturas[0], novo: corrida.capturas[0].novo + 'x' }]); return 'nao-abortou'; } catch (e) { return /ABORTA/.test(String(e.message)) ? 'abortou' : 'outra-causa:' + e.message; } })(), 'abortou'),
    gate('a_regua_dos_quatro_codigos_chumba_a_entrada_e_liberta_o_produto', [CODIGOS.map((c) => ocorr(textoEntrada, c) === 0), CODIGOS.map((c) => ocorr(corrida.texto, c) === 0)], [[false, false, false, false], [true, true, true, true]]),
    gate('a_regua_dos_tres_rotulos_chumba_a_entrada_e_liberta_o_produto', [ROTULOS_FORA.map((r) => ocorr(textoEntrada, r) > 0), ROTULOS_FORA.map((r) => ocorr(corrida.texto, r) === 0)], [[true, true, true], [true, true, true]]),
    gate('a_regua_da_etiqueta_composta_tem_as_duas_caras', [ocorr(textoEntrada, AGULHA_COMPOSTA), ocorr(corrida.texto, AGULHA_COMPOSTA)], [1, 0]),
    gate('a_regua_de_equipe_administrativa_ve_a_saida_e_a_preservacao', [ocorr(textoEntrada, 'Equipe administrativa') - ocorr(corrida.texto, 'Equipe administrativa'), ocorr(corrida.texto, 'Equipe administrativa') === ocorr(textoApp, 'Equipe administrativa')], [ocorr(textoEntrada, "['equipe_administrativa','Equipe administrativa']"), true]),
    gate('a_regua_dos_cabecalhos_preservados_tem_as_duas_caras', [ocorr(textoEntrada, 'Papel municipal') - ocorr(corrida.texto, 'Papel municipal'), ocorr(corrida.texto, 'Papel municipal') > 0], [ocorr(O7_ANTES, 'Papel municipal'), true]),
    gate('a_regua_do_molde_de_cargo_da_entrada_esta_limpa', molde(textoEntrada).ofensas, 0),
    gate('a_regua_do_molde_de_cargo_chumba_um_feixe_adulterado', molde(textoEntrada.replace('<select name="role" required>', '<select name="role" required><option>' + ROTULOS_FORA[0] + '</option>')).ofensas > 0, true),
    gate('os_quinze_cargos_sao_a_mesma_pegada_tres_vezes', [md5(spanoCargos(textoApp)), md5(spanoCargos(textoEntrada)), md5(spanoCargos(corrida.texto))], [PIN_CARGOS, PIN_CARGOS, PIN_CARGOS]),
    gate('o_marcador_nao_entra_na_lista_de_cargo', [spanoCargos(corrida.texto).includes('autorizado'), ocorr(corrida.texto, "'autorizado','Autorizada"), ocorr(corrida.texto, 'const municipalAreaOptions = [')], [false, 1, 1]),
    gate('a_regua_do_bloco_compilado_ve_as_duas_caras', [compila(corpoDoBloco(corrida.texto), ['(async function(){\n', '\n})']), compila('function quebrada(a) {', ['(function(){\n', '\n})']).startsWith('erro:')], ['ok', true]),
    gate('a_regua_da_marca_compilada_ve_as_duas_caras', [compila(spanoMarcador(corrida.texto), ['', '']), compila('const municipalAreaOptions = [ sem fecho', ['', '']).startsWith('erro:')], ['ok', true]),
    gate('a_conta_de_linhas_bate_com_a_soma_das_operacoes', [corrida.texto.split('\n').length - linhasEntrada.length === corrida.capturas.reduce((s, c) => s + c.novo.split('\n').length - c.original.split('\n').length, 0), corrida.texto.split('\n').length !== linhasEntrada.length], [true, true]),
    gate('a_regua_do_verbatim_do_bloco_chumba_um_bloco_adulterado', [VERBATIM_DO_BLOCO.every((v) => ocorr(corrida.texto, v) === 1), VERBATIM_DO_BLOCO.filter((v) => ocorr(corrida.texto.replace('//#AREA-BLOCO-FIM', ''), v) === 1).length, VERBATIM_DO_BLOCO.filter((v) => ocorr(corrida.texto.replace('//#AREA-BLOCO-FIM', ''), v) === 0)], [true, VERBATIM_DO_BLOCO.length - 1, ['//#AREA-BLOCO-FIM']]),
  ];
  console.log('P292_SELFTESTE ' + (portoes.length - falhas.length) + '/' + falhas.length + ' · portoes=' + portoes.length + ' · maus=[' + falhas.join(',') + ']');
  for (const p of portoes) if (!p.verde) console.log('P292_DETALHE ' + p.nome + ' obtido=' + JSON.stringify(p.obtido) + ' esperado=' + JSON.stringify(p.esperado));
  process.exit(falhas.length ? 1 : 0);
}

// ---- 6) escrever a candidata ------------------------------------------------------------------------------
const DIR_PRODUTO = join(REPO, 'bfr-candidata-v151-autorizacao-so-por-email');
const FICHEIRO_PRODUTO = join(DIR_PRODUTO, 'index.html');
if (existsSync(FICHEIRO_PRODUTO) && !REPETE) throw new Error('ABORTA: ' + FICHEIRO_PRODUTO + ' ja existe, o derivador nao se escreve por cima sem --permite-sobrescrever');
const saida = aplica(textoEntrada, OPS);
const restaurado = inverte(saida.texto, saida.capturas);
if (md5(Buffer.from(restaurado)) !== md5(Buffer.from(textoEntrada))) throw new Error('ABORTA: a inversao nao restaurou a entrada, o produto toca em algo fora das operacoes');
mkdirSync(DIR_PRODUTO, { recursive: true });
writeFileSync(FICHEIRO_PRODUTO, saida.texto);
const textoProduto = readFileSync(FICHEIRO_PRODUTO, 'utf8');
const linhasProduto = textoProduto.split('\n');
const linhaDe = (t, agulha) => { const p = posicoes(t, agulha); return p.length ? t.slice(0, p[0]).split('\n').length : null; };

// ---- 7) a dependencia de dominio lida do registo do p287, nunca lembrada -----------------------------------
const FICHA_P287 = readdirSync(REPO + '/evidence').filter((f) => /^p287-pen58-preflight-candidata-.*\.json$/.test(f)).sort().pop();
if (!FICHA_P287) throw new Error('ABORTA: nao ha pre-voo da PEN-58 em evidence/, a dependencia do marcador nao se pode afirmar sem ela');
const p287 = JSON.parse(readFileSync(REPO + '/evidence/' + FICHA_P287, 'utf8'));
const dominio = (p287.banco || {}).dominio_na_ordem_viva;
if (!Array.isArray(dominio) || !dominio.length) throw new Error('ABORTA: o registo ' + FICHA_P287 + ' nao traz o dominio lido da mesa, a regua nao pode decidir com lista vazia');
const MARCADO = 'autorizado';
const marcado_no_dominio = dominio.includes(MARCADO);
const linha_marcador_no_produto = linhaDe(textoProduto, O1_NOVO.split('\n')[1]);

// ---- 8) portoes sobre o produto relido do disco -----------------------------------------------------------
const falhas = [];
const gate = (nome, obtido, esperado, detalhe) => { const v = JSON.stringify(obtido) === JSON.stringify(esperado); if (!v) falhas.push(nome); return { nome, verde: v, obtido, esperado, detalhe: detalhe || null }; };
const equipe_no_app = ocorr(textoApp, 'Equipe administrativa');
const equipe_no_produto = ocorr(textoProduto, 'Equipe administrativa');
const molde_produto = molde(textoProduto);
const portoes = [
  gate('a_entrada_e_a_que_o_p284_declarou', [entradas.length, md5(readFileSync(ENTRADA)), Buffer.byteLength(textoEntrada)], [1, MD5_ENTRADA, BYTES_ENTRADA], { entrada: ENTRADA.slice(REPO.length + 1), ficha: 'evidence/' + FICHA_P284 }),
  gate('as_sete_operacoes_foram_aplicadas', saida.capturas.map((c) => c.nome), OPS.map((o) => o.nome), { bytes_sai: saida.capturas.map((c) => Buffer.byteLength(c.original)), bytes_entra: saida.capturas.map((c) => Buffer.byteLength(c.novo)), linha_no_produto: saida.capturas.map((c, k) => linhaDe(textoProduto, OPS[k].sonda)) }),
  gate('a_inversao_restaurou_a_entrada_antes_de_escrever', [md5(Buffer.from(restaurado)), textoProduto === saida.texto], [md5(Buffer.from(textoEntrada)), true], { bytes_entrada: Buffer.byteLength(textoEntrada), bytes_produto: Buffer.byteLength(saida.texto) }),
  gate('o_produto_no_disco_e_o_mesmo_buffer', [md5(readFileSync(FICHEIRO_PRODUTO))], [md5(Buffer.from(saida.texto))], { ficheiro: FICHEIRO_PRODUTO.slice(REPO.length + 1) }),
  gate('os_quinze_cargos_do_aplicativo_estao_intactos', [md5(spanoCargos(textoApp)), md5(spanoCargos(textoEntrada)), md5(spanoCargos(textoProduto)), (spanoCargos(textoProduto) || '').match(PARES).length], [PIN_CARGOS, PIN_CARGOS, PIN_CARGOS, 15], { bytes: Buffer.byteLength(spanoCargos(textoProduto) || ''), linha: linhaDe(textoProduto, 'const profileRoleOptions = [') }),
  gate('os_quatro_codigos_de_cargo_municipal_fora_do_feixe', CODIGOS.map((c) => ocorr(textoEntrada, c) > 0 && ocorr(textoProduto, c) === 0), CODIGOS.map(() => true), { contagens: Object.fromEntries(CODIGOS.map((c) => [c, [ocorr(textoEntrada, c), ocorr(textoProduto, c)]])), nota: 'a coluna municipal_role do banco continua a guarda-los nas linhas vivas: o que sai e a opcao na tela' }),
  gate('os_tres_rotulos_recusados_fora_do_feixe', ROTULOS_FORA.map((r) => ocorr(textoEntrada, r) > 0 && ocorr(textoProduto, r) === 0), ROTULOS_FORA.map(() => true), { contagens: Object.fromEntries(ROTULOS_FORA.map((r) => [r, [ocorr(textoEntrada, r), ocorr(textoProduto, r)]])) }),
  gate('a_ocorrencia_legitima_de_equipe_administrativa_preservada', [ocorr(textoEntrada, 'Equipe administrativa') - ocorr(textoProduto, 'Equipe administrativa'), ocorr(textoProduto, 'Equipe administrativa'), ocorr(textoProduto, 'Equipe administrativa') === equipe_no_app, blocoArea(textoProduto).includes('Equipe administrativa')], [ocorr(saida.capturas[0].original, 'Equipe administrativa'), equipe_no_app, true, false], { linha_no_app: linhaDe(textoApp, 'Equipe administrativa'), no_feixe_original: equipe_no_app, no_produto: equipe_no_produto, na_entrada: ocorr(textoEntrada, 'Equipe administrativa'), motivo: 'a ocorrencia do feixe original e o rotulo duma equipa da escola, nao um cargo municipal: a que sai e a do vector dos cargos' }),
  gate('a_etiqueta_composta_de_cidade_desaparece', [ocorr(textoEntrada, AGULHA_COMPOSTA), ocorr(textoProduto, AGULHA_COMPOSTA), ocorr(textoProduto, 'municipalRoleOptions'), ocorr(blocoArea(textoEntrada), "split('|')"), ocorr(blocoArea(textoProduto), "split('|')")], [1, 0, 0, 1, 0], { nota: 'o split do par municipio|papel vivia so dentro do bloco da area, e o feixe conta-o uma vez' }),
  gate('o_marcador_e_um_valor_so', [ocorr(textoProduto, 'const municipalAreaOptions = ['), ocorr(textoProduto, "'autorizado','Autorizada"), spanoCargos(textoProduto).includes(MARCADO), linha_marcador_no_produto > 0], [1, 1, false, true], { linha_do_vector: linhaDe(textoProduto, 'const municipalAreaOptions = [') }),
  gate('o_molde_de_cargo_nao_contem_cidade_nem_papel_municipal', [molde_produto.ofensas, molde_produto.janelas, molde(textoEntrada).ofensas], [0, 2, 0], { janelas_de_400_chars: molde_produto.janelas }),
  gate('as_frases_do_bloco_que_nenhuma_operacao_nomeia_ficam_verbatim', VERBATIM_DO_BLOCO.map((v) => [ocorr(textoEntrada, v), ocorr(textoProduto, v)]), VERBATIM_DO_BLOCO.map((v) => [1, 1]), { contagem: VERBATIM_DO_BLOCO.length }),
  gate('as_tres_rotas_de_escrita_ficam_na_mesa', [(textoEntrada.match(ESCRITA) || []).length, (textoProduto.match(ESCRITA) || []).length], [3, 3], { nota: 'insert de concessao, update de alteracao, update de revogacao - a mesma mesa, o mesmo RLS, nenhuma nova rota' }),
  gate('as_guardas_de_papel_e_de_conta_preservadas', ['currentProfile?.role !== \'developer\'', 'profile.id === currentUser?.id', 'A recusa vem da pol'].map((g) => [ocorr(textoEntrada, g), ocorr(textoProduto, g), ocorr(textoEntrada, g) === ocorr(textoProduto, g)]).map((t) => t[2]), [true, true, true], { contagens: ['currentProfile?.role !== \'developer\'', 'profile.id === currentUser?.id', 'A recusa vem da pol'].map((g) => ({ agulha: g, entrada: ocorr(textoEntrada, g), produto: ocorr(textoProduto, g) })), nota: 'a porta de escrita continua no banco: a tela nao ganha autoridade nenhuma, e o motivo impresso do painel da PEN-53 diz que a recusa vem da politica da mesa' }),
  gate('o_painel_de_autorizacoes_deixa_de_escolher_papel', [ocorr(textoProduto, 'papeis: ["autorizado"],'), ocorr(textoProduto, 'esc(AUT.rotuloMarcador)'), ocorr(textoProduto, 'data-autoriza-papel'), ocorr(textoProduto, 'autoriza-municipio') === ocorr(textoEntrada, 'autoriza-municipio')], [1, 1, 2, true], { linha_da_caixa: linhaDe(textoProduto, 'data-autoriza-papel aria-label'), selector_de_municipio_preservado: [ocorr(textoEntrada, 'autoriza-municipio'), ocorr(textoProduto, 'autoriza-municipio')], nota: 'o selector de municipio do painel e anterior a esta peca e continua la: e por ele, e nao pela lista de cargo, que se escolhe a area quando ha mais de uma' }),
  gate('os_dos_cabecalhos_de_leitura_ficam_como_estao', [ocorr(textoEntrada, 'Papel municipal') - ocorr(textoProduto, 'Papel municipal'), ocorr(textoProduto, 'Papel municipal') > 0], [ocorr(O7_ANTES, 'Papel municipal'), true], { contagens: [ocorr(textoEntrada, 'Papel municipal'), ocorr(textoProduto, 'Papel municipal')], motivo: 'as duas tabelas de leitura mostram o valor gravado na coluna; a linha viva do banco ainda traz o valor antigo, logo o cabecalho nao pode prometer um marcador que a linha nao tem', linhas_no_produto: posicoes(textoProduto, 'Papel municipal').map((p) => textoProduto.slice(0, p).split('\n').length) }),
  gate('a_dependencia_do_dominio_vivo_bate_com_o_que_o_feixe_escreve', [marcado_no_dominio, dominio.length, (p287.banco || {}).valores_admissiveis_antes], [false, 4, 4], { ficha: 'evidence/' + FICHA_P287, restricao: (p287.banco || {}).restricao, nota: 'se a PEN-58 for aplicada esta regua passa a imprimir o outro estado e a tela passa a gravar; hoje o dominio nao admite o marcador e a recusa vem do banco' }),
  gate('nenhum_fragmento_injectado_tem_crase', [O1_NOVO, O2_DEPOIS, O3_DEPOIS, O4_DEPOIS, O5_DEPOIS, O6_DEPOIS, O7_DEPOIS].map((f) => f.indexOf('`') < 0), [true, true, true, true, true, true, true]),
  gate('o_bloco_da_area_do_produto_compila', (() => {
    const corpo = corpoDoBloco(textoProduto);
    try { new vm.Script('(async function(){\n' + corpo + '\n})'); return 'ok'; } catch (e) { return 'erro:' + String(e.message).slice(0, 60); }
  })(), 'ok', { nota: 'o bloco inteiro do produto, entre os dois selos, compilado com node:vm e nunca executado - e o codigo que fica entre os selos, nao o que a peca dactilografa' }),
  gate('o_vector_do_marcador_do_produto_compila', (() => {
    const corpo = spanoMarcador(textoProduto);
    try { new vm.Script(corpo); return 'ok'; } catch (e) { return 'erro:' + String(e.message).slice(0, 60); }
  })(), 'ok', { bytes: Buffer.byteLength(spanoMarcador(textoProduto) || ''), pares: (spanoMarcador(textoProduto) || '').match(PARES).length }),
  gate('a_estrutura_dos_extremos_fica_e_o_delta_de_linhas_bate', [linhasProduto[0] === linhasEntrada[0], linhasProduto[linhasProduto.length - 1] === linhasEntrada[linhasEntrada.length - 1], linhasProduto[0] === linhasApp[0], linhasProduto.length - linhasEntrada.length], [true, true, true, saida.capturas.reduce((s, c) => s + c.novo.split('\n').length - c.original.split('\n').length, 0)], { linhas_entrada: linhasEntrada.length, linhas_produto: linhasProduto.length, delta_bytes: Buffer.byteLength(textoProduto) - Buffer.byteLength(textoEntrada), nota: 'o feixe cresce tres linhas: a resolucao do municipio e codigo novo, e a remocao das opcoes e codigo que sai - a conta de linhas e a soma das sete operacoes, nao uma promessa de encolhimento' }),
];

// ---- 9) o registo ------------------------------------------------------------------------------------------
const eu = readFileSync(new URL(import.meta.url), 'utf8');
const registo = {
  tipo: 'candidata_autorizacao_so_por_email',
  peca: 'scripts/p292-derivador-da-v151-autorizacao-so-por-email.mjs',
  veredito: falhas.length ? 'P292_V151_VERMELHO ' + (portoes.length - falhas.length) + '/' + portoes.length + ' falhas=' + falhas.join(',') : 'P292_V151_DERIVADA ' + portoes.length + '/0',
  pedido_do_dono: 'manter os cargos e perfis originais do aplicativo e acrescentar somente a autorizacao por email; nao criar cargos municipais nem nomes de cidade, estado ou secretaria como opcao de cargo',
  entrada: { ficheiro: ENTRADA.slice(REPO.length + 1), md5: md5(readFileSync(ENTRADA)), bytes: Buffer.byteLength(textoEntrada), linhas: linhasEntrada.length, ficha: 'evidence/' + FICHA_P284 },
  app_original: { ficheiro: 'app/index.html', md5: md5(Buffer.from(textoApp)), bytes: Buffer.byteLength(textoApp), linha: linhaDe(textoApp, 'const profileRoleOptions = ['), cargos_span_md5: md5(spanoCargos(textoApp) || ''), cargos_span_bytes: Buffer.byteLength(spanoCargos(textoApp) || ''), pin_de_pegada: PIN_CARGOS },
  produto: { pasta: 'bfr-candidata-v151-autorizacao-so-por-email', ficheiro: FICHEIRO_PRODUTO.slice(REPO.length + 1), md5: md5(readFileSync(FICHEIRO_PRODUTO)), bytes: Buffer.byteLength(readFileSync(FICHEIRO_PRODUTO)), linhas: linhasProduto.length },
  operacoes: saida.capturas.map((c, k) => ({ nome: c.nome, tipo: OPS[k].tipo, sonda: OPS[k].sonda, linha_no_produto: linhaDe(textoProduto, OPS[k].sonda), bytes_sai: Buffer.byteLength(c.original), bytes_entra: Buffer.byteLength(c.novo) })),
  censos_no_produto: {
    codigos_municipais: Object.fromEntries(CODIGOS.map((c) => [c, ocorr(textoProduto, c)])),
    rotulos_recusados: Object.fromEntries(ROTULOS_FORA.map((r) => [r, ocorr(textoProduto, r)])),
    equipe_administrativa_no_feixe_original: equipe_no_app,
    equipe_administrativa_no_produto: equipe_no_produto,
    marcador: ocorr(textoProduto, "'autorizado','Autorizada"),
    vector_do_marcador: ocorr(textoProduto, 'const municipalAreaOptions = ['),
    vector_dos_cargos_municipais: ocorr(textoProduto, 'municipalRoleOptions'),
    etiqueta_composta: ocorr(textoProduto, AGULHA_COMPOSTA),
    rotulos_dos_quinze_cargos: (spanoCargos(textoProduto) || '').match(PARES).length,
    cabecalhos_de_leitura: ocorr(textoProduto, 'Papel municipal'),
    rotas_de_escrita_na_mesa: (textoProduto.match(ESCRITA) || []).length,
    janelas_do_molde_de_cargo: molde_produto.janelas,
    ofensas_no_molde_de_cargo: molde_produto.ofensas,
  },
  dependencia_pen58: {
    dominio_lido_de: 'evidence/' + FICHA_P287,
    valores_no_dominio: dominio.length,
    dominio: dominio.join(','),
    restricao: (p287.banco || {}).restricao,
    pen58_aplicada_hoje: marcado_no_dominio,
    o_que_significa: marcado_no_dominio
      ? 'o dominio ja admite o marcador: a tela escreve e o banco aceita'
      : 'o dominio ainda nao admite o marcador: a tela mostra o controle mas o banco recusa a escrita ate a PEN-58 ser aplicada, e a mensagem de recusa aparece na linha',
  },
  o_que_prova: 'que a candidata existe em disco sem nenhum dos quatro codigos municipais, sem os tres rotulos recusados, sem a etiqueta composta e sem a lista de papeis do painel; que os quinze cargos do aplicativo continuam a ser os mesmos ' + Buffer.byteLength(spanoCargos(textoProduto) || '') + ' bytes do feixe original, com a mesma pegada de app/index.html; e que a diferenca de cabecalhos lidos e exactamente a que a operacao da caixa de conceder produz',
  o_que_NAO_prova: 'que a pagina renderiza (nenhum browser correu contra a candidata), que a concessao escreve no banco (esta peca nao faz chamada nenhuma de leitura ou de escrita), que o marcador e aceite pelo dominio - a PEN-58 nao esta aplicada e a regua da dependencia imprime o estado lido; que uma conta sem municipio visivel possa ser marcada pela tela de cargos (a tela recusa e diz por que); e que nenhum usuario comum veja dados municipais restritos - isso so se prova com contas autenticadas contra o backend',
  o_que_este_verde_nao_autoriza: ['publicar', 'deploy', 'aplicar DDL ou DML', 'apagar a linha do fixture', 'escrever no banco', 'mint ou rotacao de credenciais', 'git push'],
  instrumento: { ficheiro: 'scripts/p292-derivador-da-v151-autorizacao-so-por-email.mjs', emissor_bytes: Buffer.byteLength(eu), emissor_md5: md5(Buffer.from(eu)) },
  sufixo: SUF || null,
  consultas_de_leitura: 0,
  chamadas_de_escrita: 0,
  zeros: { ddl_aplicada: 0, dml_aplicada: 0, delete: 0, publicacao: 0, mint: 0, rotacao: 0, push: 0, byte_do_ar: 0 },
  portoes,
  vermelhos: falhas,
  em: new Date().toISOString(),
};
const OUT = REPO + '/evidence/p292-v151-autorizacao-so-por-email-' + SUF + '.json';
if (existsSync(OUT)) throw new Error('ABORTA: ' + OUT + ' ja existe, de um P292_SUF novo');
writeFileSync(OUT, JSON.stringify(registo, null, 2));
console.log(registo.veredito + ' · registro=' + OUT.slice(REPO.length + 1) + ' entrada=' + registo.entrada.md5.slice(0, 8) + ' produto=' + registo.produto.md5.slice(0, 8) + ' bytes=' + registo.produto.bytes + ' linhas=' + registo.produto.linhas + ' cargos=' + registo.censos_no_produto.rotulos_dos_quinze_cargos + ' pen58_aplicada=' + registo.dependencia_pen58.pen58_aplicada_hoje);
if (falhas.length) process.exitCode = 1;
