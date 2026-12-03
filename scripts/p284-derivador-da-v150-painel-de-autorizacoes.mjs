// P284-PEN-53 - derivador da candidata com o PAINEL DE AUTORIZACOES MUNICIPAIS (so disco, 0 publicacao).
// porque: o dono deu o OK literal «faz o painel da PEN-53». A linha 616 do ledger diz que o painel e produto e que
// a publicacao pede OK proprio, e o blocker de substancia que la estava — «enquanto o role for autodeclaravel
// publicar painel e entregar a porta» — caiu com a PEN-55 aplicada em 02/12 (p271) e o fim do bypass de papel
// aplicado pela PEN-51 (p266). O contrato dos dez requisitos foi medido pelo p272; a corrida fresca deste ciclo
// (sm163a) da os dez com fonte no catalogo vivo, zero em falta: e sobre essa medida que este feixe e escrito.
// o que poe: uma aba nova «Autorizacoes municipais» dentro do modulo SM6 ja publicado, com (a) tabela das
// concessoes mostrando os dez campos do contrato, (b) formulario de concessao com os quatro papeis lidos do
// CHECK do DDL, (c) revogacao por UPDATE — a mesa nao e apagada, a linha fica com quem removeu e quando — e
// (d) o historico a prova de adulteracao da PEN-56 com a conferencia de ligacao entre linhas visiveis.
// o que NAO faz: nao publica, nao faz bundle, nao toca no banco, nao chama DDL nenhuma, nao mint, nao roda
// senha, nao faz push. Escreve so nesta directora de candidata e no seu proprio registo em evidence/.
// o que NAO prova: nada do comportamento no browser — o feixe e conferido offline (compila, ancora, coluna
// existiu no catalogo), e a porta real de leitura e escrita so se mede com conta autenticada no ar, que e a
// porta seguinte do dono, nao esta.
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import vm from 'node:vm';

const REPO = 'C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta';
const PECA = 'scripts/p284-derivador-da-v150-painel-de-autorizacoes.mjs';
const argv = process.argv.slice(2);
const SELF = argv.includes('--selfteste');
const ESCREVE = argv.includes('--escreve');
const REPETE = argv.includes('--permite-sobrescrever');
const desconhecidos = argv.filter((a) => !a.startsWith('--'));
if (desconhecidos.length) throw new Error('ABORTA: argumentos nao conhecidos: ' + desconhecidos.join(' '));
if (!SELF && !ESCREVE) throw new Error('ABORTA: escolha --selfteste (nao escreve) ou --escreve (escreve a candidata)');
const SUF = process.env.P284_SUF;
if (!SUF) throw new Error('ABORTA: P284_SUF e obrigatorio, o registo nao se escreve por cima');
if (!/^[a-z0-9]{2,12}$/.test(SUF)) throw new Error('ABORTA: P284_SUF tem de casar [a-z0-9]{2,12}');
const OUT = REPO + '/evidence/p284-v150-painel-de-autorizacoes-' + SUF + '.json';
if (existsSync(OUT)) throw new Error('ABORTA: ' + OUT + ' ja existe, de um P284_SUF novo');

const md5 = (b) => createHash('md5').update(b).digest('hex');
const ocorr = (texto, agulha) => { let n = 0, i = 0; while ((i = texto.indexOf(agulha, i)) >= 0) { n++; i += agulha.length; } return n; };
const J = (v) => JSON.stringify(v);

// ---- 1) o ar, pinado antes de contar ------------------------------------------------------------------------
const diarios = readdirSync(REPO).filter((f) => /^audit-publicacao-v\d+\.json$/.test(f))
  .sort((a, b) => Number(a.match(/\d+/)[0]) - Number(b.match(/\d+/)[0]));
if (!diarios.length) throw new Error('ABORTA: nao ha diario de publicacao na raiz do repo');
const DIARIO = diarios[diarios.length - 1];
const verDiario = JSON.parse(readFileSync(join(REPO, DIARIO), 'utf8'));
const MD5_AR = (verDiario.conferencia_no_ar || {}).shell_md5;
const BYTES_AR = (verDiario.conferencia_no_ar || {}).shell_bytes;
const VERSAO_AR = verDiario.version;
if (!MD5_AR || !BYTES_AR || !VERSAO_AR) throw new Error('ABORTA: o diario ' + DIARIO + ' nao declara shell_md5/shell_bytes/version');

const bases = [];
for (const pasta of readdirSync(REPO)) {
  if (!/^(bfr-candidata|worker-deploy)/.test(pasta)) continue;
  for (const sub of ['', '/public']) {
    const f = join(REPO, pasta, sub, 'index.html');
    if (existsSync(f) && md5(readFileSync(f)) === MD5_AR) bases.push(f);
  }
}
if (bases.length !== 1) throw new Error('ABORTA: ' + bases.length + ' ficheiros em disco com o md5 do ar ' + MD5_AR + ', a base nao pode ser ambigua');
const BASE = bases[0];
const textoBase = readFileSync(BASE, 'utf8');
const DIR_PRODUTO = join(REPO, 'bfr-candidata-v150-painel-de-autorizacoes');
const FICHEIRO_PRODUTO = join(DIR_PRODUTO, 'index.html');

// ---- 2) o contrato medido: as colunas valem o que o catalogo diz, nao o que eu lembro -------------------------
const fichasContrato = readdirSync(REPO + '/evidence').filter((f) => /^p272-contrato-do-painel-.*\.json$/.test(f))
  .map((f) => ({ f, m: statSync(join(REPO, 'evidence', f)).mtimeMs })).sort((a, b) => a.m - b.m);
if (!fichasContrato.length) throw new Error('ABORTA: nao ha contrato da PEN-53 medido em evidence/ (p272)');
const F_CONTRATO = fichasContrato[fichasContrato.length - 1].f;
const contrato = JSON.parse(readFileSync(REPO + '/evidence/' + F_CONTRATO, 'utf8'));
if ((contrato.veredito || '').indexOf('P272_CONTRATO_MEDIDO') !== 0) throw new Error('ABORTA: ' + F_CONTRATO + ' nao e um veredito do p272');
if ((contrato.vermelhos || []).length) throw new Error('ABORTA: o contrato ' + F_CONTRATO + ' esta vermelho: ' + contrato.vermelhos.join(','));
const colunasVivasMesa = (contrato.fontes || {}).mesa || [];
const colunasVivasConta = (contrato.fontes || {}).contas || [];
const colunasPorRel = ((contrato.fontes || {}).municipios || {}).colunas_por_tabela || {};
const POLITICAS = (contrato.mesa || {}).politicas || [];
const GATILHOS = (contrato.mesa || {}).gatilhos || [];
const LINHAS_MESA_NO_CONTRATO = (contrato.mesa || {}).linhas;

// ---- 3) as tres paginas de DDL, lidas por parser com aborto ---------------------------------------------------
const F_SM4 = REPO + '/scripts/sm4-ddl-municipal-candidata.sql';
const F_P267 = REPO + '/scripts/p267-pen52-estado-da-concessao-ddl-candidata.sql';
const F_P278 = REPO + '/scripts/p278-pen56-historico-de-concessoes-ddl-candidata.sql';
for (const f of [F_SM4, F_P267, F_P278]) if (!existsSync(f)) throw new Error('ABORTA: falta a pagina de DDL ' + f);

const colunasDeCreate = (texto, mesa) => {
  const ini = texto.indexOf('CREATE TABLE public.' + mesa + ' (');
  if (ini < 0) return [];
  const fim = texto.indexOf('\n);', ini);
  if (fim < 0) return [];
  const corpo = texto.slice(ini, fim);
  // só caem linhas de restrição de TABELA (a palavra começa a linha). uma coluna que traz a restrição escrita na
  // própria linha é uma coluna legítima: a régua antiga contava-a como restrição e perdia a coluna.
  const fora = /^\s*(CREATE|ALTER|COMMENT|--)|^\s*\)\s*,?\s*$|^\s*(CHECK|CONSTRAINT|PRIMARY\s+KEY|UNIQUE|FOREIGN\s+KEY|EXCLUDE)\b/i;
  return corpo.split('\n').slice(1).map((l) => l.trim())
    .filter((l) => /^[a-z_]+\s+[a-z]/i.test(l) && !fora.test(l))
    .map((l) => l.split(/\s+/)[0]);
};
const valoresDeCheck = (texto, coluna) => {
  const m = new RegExp(coluna + '[^)]*?IN\\s*\\(([^)]*)\\)', 'i').exec(texto);
  if (!m) return [];
  return m[1].split(',').map((s) => s.trim().replace(/^'+|'+$/g, '')).filter(Boolean);
};
const valorDeDefault = (texto, coluna) => {
  const m = new RegExp('ADD COLUMN[^;]*?' + coluna + '[^;]*?DEFAULT\\s+\'([a-z_]+)\'', 'i').exec(texto);
  return m ? m[1] : null;
};
const gatilhoDe = (texto) => {
  const m = /CREATE TRIGGER\s+([a-z0-9_]+)/i.exec(texto);
  return m ? m[1] : null;
};

const sqlSm4 = readFileSync(F_SM4, 'utf8');
const sqlP267 = readFileSync(F_P267, 'utf8');
const sqlP278 = readFileSync(F_P278, 'utf8');
const MESA = 'bfr_municipal_access_grants';
const HISTORICO = 'bfr_municipal_grant_history';
const CONTAS = 'profiles';
const MUNICIPIOS = 'bfr_municipalities';
const colunasDdlMesa = colunasDeCreate(sqlSm4, MESA).concat(valorDeDefault(sqlP267, 'status') ? ['status'] : []);
const colunasDdlHist = colunasDeCreate(sqlP278, HISTORICO);
const papeisDdl = valoresDeCheck(sqlSm4, 'municipal_role');
const estadosDdl = valoresDeCheck(sqlP267, 'status');
const estadoNovo = valorDeDefault(sqlP267, 'status');
const estadoRevogado = estadosDdl.find((v) => /revog/i.test(v)) || null;
const gatilho = gatilhoDe(sqlP278);
if (!colunasDdlMesa.length || !colunasDdlHist.length) throw new Error('ABORTA: o parser de CREATE TABLE nao devolveu colunas');
if (papeisDdl.length !== 4) throw new Error('ABORTA: o CHECK de municipal_role nao devolveu 4 valores, devolveu ' + papeisDdl.length);
if (estadosDdl.length !== 3 || !estadoNovo || !estadoRevogado) throw new Error('ABORTA: o CHECK/DEFAULT de status nao fechou (valores=' + estadosDdl.length + ' default=' + estadoNovo + ' revogado=' + estadoRevogado + ')');
if (!gatilho) throw new Error('ABORTA: a pagina da PEN-56 nao declara CREATE TRIGGER');

const politicaDe = (cmd) => { const p = POLITICAS.find((x) => String(x.comando) === cmd); return p ? { nome: p.nome, qual: p.qual || '', check: p.verificacao || '' } : null; };
const polLeitura = politicaDe('r');
const polConcessao = politicaDe('a');
const polRevogacao = politicaDe('w');
if (!polLeitura || !polConcessao || !polRevogacao) throw new Error('ABORTA: faltou uma das tres politicas na mesa, lidas=' + POLITICAS.length);

// ---- 3b) a guarda do que entra no feixe -----------------------------------------------------------------------
// o bloco injectado vive dentro duma IIFE de aspas simples: uma aspa, uma crase, uma barra ou um glifo de
// escrita alheia num predicado lido do catalogo parte o feixe. a lista passa antes de BLOCO e aborta com causa.
const CRASE = String.fromCharCode(96);
const OFENSORES = (pedacos) => {
  const maus = [];
  for (const s of pedacos) {
    if (typeof s !== 'string') continue;
    if (s.indexOf("'") >= 0 || s.indexOf(CRASE) >= 0 || s.indexOf('\\') >= 0 || /[^\x09\x20-\x7e]/.test(s)) maus.push(s.slice(0, 44));
  }
  return [...new Set(maus)];
};

const colunasPainelMesa = ['id', 'profile_id', 'municipality_id', 'municipal_role', 'granted_by', 'granted_at', 'revoked_by', 'revoked_at', 'status'];
const colunasPainelConta = ['id', 'email', 'full_name', 'role'];
const colunasPainelMun = ['id', 'name', 'uf'];
const colunasVivasHist = colunasPorRel[HISTORICO] || [];
const faltam = (pedido, vivido) => pedido.filter((c) => !vivido.includes(c));
// o histórico espelha as colunas da mesa EXCEPTO a chave da própria linha, que lá vive como grant_id: medir
// o espelho sem tirar o id daria vermelho de nome, não de desenho. a régua fica função para ter caso negativo.
const espelhoDaMesa = (mesaCols, histCols) => {
  const chave = mesaCols.filter((c) => c !== 'id');
  return { ausentes: chave.filter((c) => !histCols.includes(c)), tem_ligacao: histCols.includes('grant_id'), colunas_espelhadas: chave.length };
};
if (faltam(colunasPainelMesa, colunasVivasMesa).length) throw new Error('ABORTA: a mesa nao tem hoje ' + faltam(colunasPainelMesa, colunasVivasMesa).join(','));
if (faltam(colunasPainelConta, colunasVivasConta).length) throw new Error('ABORTA: a mesa de contas nao tem hoje ' + faltam(colunasPainelConta, colunasVivasConta).join(','));
if (faltam(colunasPainelMun, colunasPorRel[MUNICIPIOS] || []).length) throw new Error('ABORTA: a mesa de municipios nao tem hoje ' + faltam(colunasPainelMun, colunasPorRel[MUNICIPIOS] || []).join(','));
if (!colunasVivasHist.length) throw new Error('ABORTA: ' + HISTORICO + ' nao existe no catalogo vivo, a PEN-56 nao esta aplicada');
const espelho = espelhoDaMesa(colunasPainelMesa, colunasVivasHist);
if (espelho.ausentes.length || !espelho.tem_ligacao) throw new Error('ABORTA: o historico nao espelha ' + (espelho.ausentes.join(',') || '(colunas)') + (espelho.tem_ligacao ? '' : ' e nao tem grant_id'));
const INJETAVEIS = [MESA, HISTORICO, CONTAS, MUNICIPIOS, ...colunasPainelMesa, ...colunasVivasHist,
  ...colunasPainelConta, ...colunasPainelMun, ...papeisDdl, ...estadosDdl, estadoNovo, estadoRevogado,
  polLeitura.qual, polConcessao.check, polRevogacao.qual, gatilho];
const ofensoresDaFonte = OFENSORES(INJETAVEIS);
if (ofensoresDaFonte.length) throw new Error('ABORTA: ' + ofensoresDaFonte.length + ' fragmentos lidos da fonte trariam aspa, crase, barra invertida ou glifo nao latino para o feixe: ' + ofensoresDaFonte.join(' | '));

// ---- 4) os corpos injectados -----------------------------------------------------------------------------------
// 4a) a aba, no molde das dez que ja existem; o icone vai por escape, o feixe fonte fica em ASCII
const FRAGMENTO_TAB = ["    ['autorizacoes', 'Autorizações municipais', '\\u26e8'], "].join('');

// 4b) o carregador, uma linha no molde do objecto
const FRAGMENTO_CARREGADOR = ['\n    autorizacoes: () => carregaAutorizacoes(),'].join('');

// 4c) o bloco de funcoes: leitura, desenho, concessao, revogacao, conferencia da cadeia.
//     Cada instrucao vai numa linha so: a casa ja mostrou que continuar com `+` depois de virgula dentro de
//     parenteses nao parte o parser, mas devolve NaN na tela (o motor le a virgula como operador).
const BLOCO = [
  '  //#PEN53-AUTORIZACOES-INICIO',
  '  // PEN-53 — painel de autorizações municipais. As listas de colunas e de valores abaixo não são dactilografadas',
  '  // no feixe: quem as põe é scripts/p284-derivador-da-v150-painel-de-autorizacoes.mjs, que as lê do catálogo vivo',
  '  // (o contrato da PEN-53) e das páginas de DDL aplicadas, e aborta se uma coluna pedida aqui não existir no banco.',
  '  // Honestidade: o painel só mostra o que o backend devolve e imprime a recusa quando ela acontece. A porta de',
  '  // escrita é do banco (as três políticas abaixo, lidas do catálogo), não do botão — esconder um botão não fecha porta.',
  '  const AUT = {',
  '    mesa: ' + J(MESA) + ', historico: ' + J(HISTORICO) + ', contas: ' + J(CONTAS) + ', municipios: ' + J(MUNICIPIOS) + ',',
  '    colunasMesa: ' + J(colunasPainelMesa) + ', colunasHistorico: ' + J(colunasVivasHist) + ',',
  '    colunasConta: ' + J(colunasPainelConta) + ', colunasMunicipio: ' + J(colunasPainelMun) + ',',
  '    papeis: ' + J(papeisDdl) + ', estados: ' + J(estadosDdl) + ', estadoNovo: ' + J(estadoNovo) + ', estadoRevogado: ' + J(estadoRevogado) + ',',
  '    politicaLeitura: ' + J(polLeitura.qual) + ', politicaConcessao: ' + J(polConcessao.check) + ', politicaRevogacao: ' + J(polRevogacao.qual) + ',',
  '    gatilho: ' + J(gatilho) + ',',
  '    chaves: { mesa: "autorizacoes_mesa", contas: "autorizacoes_contas", municipios: "autorizacoes_municipios", historico: "autorizacoes_historico" }',
  '  };',
  '  let autAviso = { classe: \'\', texto: \'\' };',
  '  const autValor = (raiz, atr) => { const el = raiz && raiz.querySelector(\'[\' + atr + \']\'); return el ? String(el.value || \'\') : \'\'; };',
  '  const autCurto = (v, n) => { const s = String(v == null ? \'\' : v); return s.length > n ? s.slice(0, n) + \'..\' : (s || \'-\'); };',
  '  function autLimpaCache() { Object.keys(AUT.chaves).forEach((k) => { delete cache[AUT.chaves[k]]; }); }',
  '  async function autUid() {',
  '    const c = client();',
  '    if (!c || !c.auth || typeof c.auth.getUser !== \'function\') return { uid: null, causa: \'sem cliente de autenticação\' };',
  '    try {',
  '      const u = await c.auth.getUser();',
  '      const usr = (u && u.data && u.data.user) || null;',
  '      return usr ? { uid: usr.id, causa: \'\' } : { uid: null, causa: \'nenhum utilizador na sessão\' };',
  '    } catch (e) { return { uid: null, causa: String((e && e.message) || e) }; }',
  '  }',
  '  async function carregaAutorizacoes() {',
  '    const mesa = await ler(AUT.chaves.mesa, (from) => from(AUT.mesa).select(AUT.colunasMesa.join(\',\')).order(\'granted_at\', { ascending: false }).limit(500));',
  '    const contas = await ler(AUT.chaves.contas, (from) => from(AUT.contas).select(AUT.colunasConta.join(\',\')).order(\'email\').limit(2000));',
  '    const municipios = await ler(AUT.chaves.municipios, (from) => from(AUT.municipios).select(AUT.colunasMunicipio.join(\',\')).order(\'name\'));',
  '    const historico = await ler(AUT.chaves.historico, (from) => from(AUT.historico).select(AUT.colunasHistorico.join(\',\')).order(\'seq\', { ascending: false }).limit(500));',
  '    return { mesa: mesa, contas: contas, municipios: municipios, historico: historico };',
  '  }',
  '  function autCadeia(linhas) {',
  '    const ord = (linhas || []).slice().sort((a, b) => Number(a.seq) - Number(b.seq));',
  '    let partidas = 0, saltos = 0, semHash = 0;',
  '    for (let i = 1; i < ord.length; i++) {',
  '      if (!ord[i].registro_hash) { semHash++; continue; }',
  '      if (!ord[i - 1].registro_hash) continue;',
  '      if (String(ord[i].anterior_hash || \'\') !== String(ord[i - 1].registro_hash)) partidas++;',
  '      if (Number(ord[i].seq) !== Number(ord[i - 1].seq) + 1) saltos++;',
  '    }',
  '    return { lidas: ord.length, partidas: partidas, saltos: saltos, semHash: semHash, primeiro: ord.length ? ord[0].seq : null, ultimo: ord.length ? ord[ord.length - 1].seq : null };',
  '  }',
  '  async function autConceder(raiz) {',
  '    const c = client();',
  '    if (!c) { autAviso = { classe: \'danger\', texto: \'Sem cliente Supabase: nada foi escrito.\' }; desenhar(raiz); return; }',
  '    const conta = autValor(raiz, \'data-autoriza-conta\');',
  '    const municipio = autValor(raiz, \'data-autoriza-municipio\');',
  '    const papel = autValor(raiz, \'data-autoriza-papel\');',
  '    if (!conta || !municipio || !papel) { autAviso = { classe: \'warn\', texto: \'Falta conta, município ou papel municipal: o painel não escreve linhas incompletas.\' }; desenhar(raiz); return; }',
  '    const quem = await autUid();',
  '    if (!quem.uid) { autAviso = { classe: \'danger\', texto: \'Sem utilizador na sessão (\' + quem.causa + \'): a política WITH CHECK da concessão exige granted_by = auth.uid(), por isso a escrita não foi tentada.\' }; desenhar(raiz); return; }',
  '    try {',
  '      const resp = await c.from(AUT.mesa).insert({ profile_id: conta, municipality_id: municipio, municipal_role: papel, granted_by: quem.uid, status: AUT.estadoNovo });',
  '      if (resp && resp.error) autAviso = { classe: \'danger\', texto: \'O banco recusou a concessão: \' + String(resp.error.message || resp.error.code || \'erro\') + \'. A recusa vem da política da mesa, não desta tela.\' };',
  '      else { autAviso = { classe: \'ok\', texto: \'Concessão gravada em \' + AUT.mesa + \' e registada em \' + AUT.historico + \' pelo gatilho \' + AUT.gatilho + \'.\' }; autLimpaCache(); }',
  '    } catch (e) { autAviso = { classe: \'danger\', texto: \'Falha ao gravar a concessão: \' + String((e && e.message) || e) }; autLimpaCache(); }',
  '    desenhar(raiz);',
  '  }',
  '  async function autRevogar(raiz, id) {',
  '    const c = client();',
  '    if (!c || !id) { autAviso = { classe: \'danger\', texto: \'Sem cliente ou sem identificador: nada foi escrito.\' }; desenhar(raiz); return; }',
  '    const quem = await autUid();',
  '    if (!quem.uid) { autAviso = { classe: \'danger\', texto: \'Sem utilizador na sessão (\' + quem.causa + \'): a remoção ficaria sem autor, por isso a escrita não foi tentada.\' }; desenhar(raiz); return; }',
  '    try {',
  '      const resp = await c.from(AUT.mesa).update({ status: AUT.estadoRevogado, revoked_by: quem.uid, revoked_at: new Date().toISOString() }).eq(\'id\', id);',
  '      if (resp && resp.error) autAviso = { classe: \'danger\', texto: \'O banco recusou a remoção: \' + String(resp.error.message || resp.error.code || \'erro\') + \'.\' };',
  '      else { autAviso = { classe: \'ok\', texto: \'Autorização marcada como \' + AUT.estadoRevogado + \': a linha não é apagada, fica com quem removeu e quando, e o gatilho põe o par em \' + AUT.historico + \'.\' }; autLimpaCache(); }',
  '    } catch (e) { autAviso = { classe: \'danger\', texto: \'Falha ao remover: \' + String((e && e.message) || e) }; autLimpaCache(); }',
  '    desenhar(raiz);',
  '  }',
  '  function autExporta(que) {',
  '    if (que === \'concessoes\') csv(\'autorizacoes-concessoes\', (cache[AUT.chaves.mesa] || { linhas: [] }).linhas);',
  '    if (que === \'historico\') csv(\'autorizacoes-historico\', (cache[AUT.chaves.historico] || { linhas: [] }).linhas);',
  '  }',
  '  function autChip(v, off) { return \'<span class="mun-chip\' + (off ? \' off\' : \'\') + \'">\' + esc(String(v == null || v === \'\' ? \'sem valor\' : v)) + \'</span>\'; }',
  '  function autConta(id, mapa) {',
  '    if (!id) return autChip(\'sem conta\', true);',
  '    const r = mapa[id];',
  '    if (!r) return autChip(\'conta não visível a este acesso\', true);',
  '    return esc(String(r.email || r.full_name || id)) + (r.full_name ? \' <span class="mun-chip">\' + esc(String(r.full_name)) + \'</span>\' : \'\');',
  '  }',
  '  function autMunicipio(id, mapa) {',
  '    const r = mapa[id];',
  '    if (r) return esc(String(r.name || \'-\')) + \' (\' + esc(String(r.uf || \'--\')) + \')\';',
  '    return autChip(id ? \'município não visível\' : \'sem município\', true);',
  '  }',
  '  function autFaixaPorta() {',
  '    return \'<div class="mun-warn"><strong>Quem decide o que aparece aqui:</strong> a leitura obedece a <code>\' + esc(AUT.politicaLeitura) + \'</code> em <code>\' + esc(AUT.mesa) + \'</code>. Conceder obedece a <code>\' + esc(AUT.politicaConcessao) + \'</code>. Remover obedece a <code>\' + esc(AUT.politicaRevogacao) + \'</code>. As três frases são predicados lidos do catálogo, não uma regra escrita nesta tela; a visibilidade da aba vem do mapa de papéis do bundle, e a porta dos dados é sempre do banco.</div>\';',
  '  }',
  '  function autSelect(atr, pedido, linhas, texto, erro) {',
  '    const opcoes = erro ? \'<option value="">\' + esc(erro) + \'</option>\' : (linhas || []).map((r) => \'<option value="\' + esc(String(r.id)) + \'">\' + esc(texto(r)) + \'</option>\').join(\'\');',
  '    return \'<select data-\' + atr + \' aria-label="\' + esc(pedido) + \'"><option value="">\' + esc(pedido) + \'</option>\' + opcoes + \'</select>\';',
  '  }',
  '  function autHistorico(hist, porConta, porMun) {',
  '    const p = [\'<div class="mun-panel"><h3>Histórico à prova de adulteração (leitura de \', esc(AUT.historico), \')</h3>\'];',
  '    if (hist.erro) { p.push(\'<div class="mun-danger"><strong>\', esc(AUT.historico), \' não respondeu:</strong> \', esc(String(hist.erro)), \'</div></div>\'); return p.join(\'\'); }',
  '    const ca = autCadeia(hist.linhas);',
  '    p.push(\'<div class="mun-filters"><span class="mun-chip">\' + num(ca.lidas) + \' linhas visíveis</span><span class="mun-chip">seq \' + esc(String(ca.primeiro == null ? \'—\' : ca.primeiro)) + \' a \' + esc(String(ca.ultimo == null ? \'—\' : ca.ultimo)) + \'</span>\' + (ca.partidas === 0 && ca.saltos === 0 && ca.semHash === 0 ? \'<span class="mun-chip">ligações conferidas</span>\' : \'<span class="mun-chip off">\' + num(ca.partidas) + \' ligações partidas, \' + num(ca.saltos) + \' saltos de seq, \' + num(ca.semHash) + \' sem registro_hash</span>\') + \'</div>\');',
  '    if (!ca.lidas) { p.push(\'<div class="mun-empty">Ainda não houve concessão nem remoção registada: \', esc(AUT.historico), \' só é escrito pelo gatilho \', esc(AUT.gatilho), \' quando alguém muda a mesa \', esc(AUT.mesa), \'.</div>\'); }',
  '    else {',
  '      p.push(\'<div class="mun-scroll"><table><thead><tr><th>Seq</th><th>Concessão (id da linha)</th><th>Operação</th><th>Conta (e-mail do servidor)</th><th>Município</th><th>Papel municipal</th><th>Estado</th><th>Quem mudou (papel do servidor)</th><th>Quando</th><th>Registro</th><th>Ligação anterior</th></tr></thead><tbody>\');',
  '      for (const r of (hist.linhas || []).slice(0, 200)) p.push(\'<tr><td>\' + esc(String(r.seq == null ? \'—\' : r.seq)) + \'</td><td>\' + esc(autCurto(r.grant_id, 12)) + \'</td><td>\' + esc(String(r.operacao || \'—\')) + \'</td><td>\' + autConta(r.profile_id, porConta) + \'</td><td>\' + autMunicipio(r.municipality_id, porMun) + \'</td><td>\' + esc(String(r.municipal_role || \'—\')) + \'</td><td>\' + autChip(r.status, String(r.status || \'\') === AUT.estadoRevogado) + \'</td><td>\' + esc(String(r.mudou_papel || \'—\')) + \'</td><td>\' + data(r.mudou_em) + \'</td><td>\' + esc(autCurto(r.registro_hash, 12)) + \'</td><td>\' + esc(autCurto(r.anterior_hash, 12)) + \'</td></tr>\');',
  '      p.push(\'</tbody></table></div>\');',
  '      p.push(\'<p class="s" style="font-size:11.5px;color:#6b7a89">A conferência acima compara o campo de ligação de cada linha com o hash da linha anterior por ordem de sequência; não recomputa o sha256 do estado, que só o servidor compõe (\' + esc(AUT.gatilho) + \'). Numa leitura filtrada por RLS o painel vê menos linhas do que a mesa tem, e é isso que o denominador acima declara.</p>\');',
  '    }',
  '    p.push(\'</div>\');',
  '    return p.join(\'\');',
  '  }',
  '  function painelAutorizacoes(d) {',
  '    const mesa = d.mesa || {}, contas = d.contas || {}, muns = d.municipios || {}, hist = d.historico || {};',
  '    const porConta = {}; for (const r of (contas.linhas || [])) porConta[r.id] = r;',
  '    const porMun = {}; for (const r of (muns.linhas || [])) porMun[r.id] = r;',
  '    const out = [];',
  '    out.push(\'<div class="mun-panel"><h3>Conceder uma autorização municipal</h3>\' + (autAviso.texto ? \'<div class="mun-\' + autAviso.classe + \'">\' + esc(autAviso.texto) + \'</div>\' : \'\') + \'</div>\');',
  '    out.push(\'<div class="mun-filters">\');',
  '    out.push(autSelect(\'autoriza-conta\', \'Conta (e-mail do servidor)\', contas.linhas, (r) => String(r.email || r.full_name || r.id) + \' — \' + String(r.role || \'sem papel\'), contas.erro));',
  '    out.push(autSelect(\'autoriza-municipio\', \'Município\', muns.linhas, (r) => String(r.name || \'—\') + \' (\' + String(r.uf || \'—\') + \')\', muns.erro));',
  '    out.push(\'<select data-autoriza-papel aria-label="Papel municipal"><option value="">Papel municipal</option>\' + AUT.papeis.map((v) => \'<option value="\' + esc(v) + \'">\' + esc(v) + \'</option>\').join(\'\') + \'</select>\');',
  '    out.push(\'<button class="mun-btn p" type="button" data-autoriza-conceder>Conceder</button></div>\');',
  '    out.push(\'<p class="s" style="font-size:11.5px;color:#6b7a89">As duas listas acima são o que ESTE acesso vê em \' + esc(AUT.contas) + \' e em \' + esc(AUT.municipios) + \' — nem a base de contas inteira, nem a rede inteira. Conceder escreve uma linha em \' + esc(AUT.mesa) + \' e o gatilho \' + esc(AUT.gatilho) + \' põe a cópia selada em \' + esc(AUT.historico) + \'.\' + (contas.erro ? \' O backend recusou a lista de contas: \' + esc(String(contas.erro)) + \'.\' : \'\') + \'</p></div>\');',
  '    out.push(\'<div class="mun-panel"><h3>Autorizações (leitura de \' + esc(AUT.mesa) + \')</h3>\' + autFaixaPorta() + \'</div>\');',
  '    const linhas = mesa.linhas || [];',
  '    if (mesa.erro && !linhas.length) out.push(\'<div class="mun-panel"><div class="mun-danger"><strong>\' + esc(AUT.mesa) + \' não respondeu:</strong> \' + esc(String(mesa.erro)) + \'</div></div>\');',
  '    else if (!linhas.length) out.push(\'<div class="mun-panel"><div class="mun-empty">\' + esc(AUT.mesa) + \' devolveu 0 linhas por este acesso: não há concessões municipais registadas, ou o RLS não mostra nenhuma a esta sessão. O painel não inventa a linha.</div></div>\');',
  '    else {',
  '      const semConta = linhas.filter((r) => r.profile_id && !porConta[r.profile_id]).length;',
  '      out.push(\'<div class="mun-panel"><div class="mun-scroll"><table><thead><tr><th>Conta (e-mail do servidor)</th><th>Papel municipal</th><th>Município</th><th>Estado</th><th>Concedida por</th><th>Quando concedeu</th><th>Removida por</th><th>Quando removeu</th><th>Ação</th></tr></thead><tbody>\');',
  '      for (const r of linhas) {',
  '        const revogada = String(r.status || \'\') === AUT.estadoRevogado;',
  '        out.push(\'<tr><td>\' + autConta(r.profile_id, porConta) + \'</td><td>\' + esc(String(r.municipal_role || \'—\')) + \'</td><td>\' + autMunicipio(r.municipality_id, porMun) + \'</td><td>\' + autChip(r.status || (r.revoked_at ? AUT.estadoRevogado : \'sem estado\'), revogada) + \'</td><td>\' + autConta(r.granted_by, porConta) + \'</td><td>\' + data(r.granted_at) + \'</td><td>\' + (r.revoked_by ? autConta(r.revoked_by, porConta) : \'—\') + \'</td><td>\' + (r.revoked_at ? data(r.revoked_at) : \'—\') + \'</td><td>\' + (revogada ? \'—\' : \'<button class="mun-rowbtn" type="button" data-autoriza-revogar="\' + esc(String(r.id)) + \'">Revogar</button>\') + \'</td></tr>\');',
  '      }',
  '      out.push(\'</tbody></table></div>\');',
  '      out.push(\'<div class="mun-filters" style="margin-top:10px"><span class="mun-chip">\' + num(linhas.length) + \' linhas de \' + esc(AUT.mesa) + \'</span><span class="mun-chip">\' + num(Object.keys(porConta).length) + \' contas visíveis</span><span class="mun-chip">\' + num(Object.keys(porMun).length) + \' municípios visíveis</span>\' + (semConta ? \'<span class="mun-chip off">\' + num(semConta) + \' linhas sem conta visível (RLS na mesa de contas, não filtro de tela)</span>\' : \'\') + \'</div></div>\');',
  '    }',
  '    out.push(\'<div class="mun-panel"><div class="mun-filters"><button class="mun-btn" type="button" data-autoriza-export="concessoes">Exportar concessões (CSV)</button><button class="mun-btn" type="button" data-autoriza-export="historico">Exportar histórico (CSV)</button><button class="mun-btn" type="button" data-mun-cache="1">Recarregar</button></div>\');',
  '    out.push(\'<p class="s" style="font-size:11.5px;color:#6b7a89">O painel não escreve nada sem resposta do banco: as duas portas acima só pedem ao backend e mostram a recusa dele, com a política que a produziu. Os estados possíveis vêm do CHECK de status medido no DDL: \' + esc(AUT.estados.join(\', \')) + \'.</p></div>\');',
  '    out.push(autHistorico(hist, porConta, porMun));',
  '    return out.join(\'\');',
  '  }',
  '  //#PEN53-AUTORIZACOES-FIM',
].join('\n');

// 4c-bis) onde cada requisito do contrato é dito no feixe: os nomes vêm do registo do p272, a agulha é minha e o
//         portão chumba se eu tirar uma delas. um requisito sem agulha declarada não pode entrar no feixe.
const CONTRATO_NO_FEIXE = {
  email_do_servidor: 'e-mail do servidor',
  papel_municipal: 'municipal_role',
  municipio: 'municipality_id',
  municipio_legivel: 'r.name ||',
  estado_ativo_suspenso_revogado: 'estadoRevogado',
  quem_concedeu: 'granted_by',
  quando_concedeu: 'granted_at',
  quem_removeu: 'revoked_by',
  quando_removeu: 'revoked_at',
  historico_a_prova_de_adulteracao: 'Histórico à prova de adulteração',
};

// 4d) os tres ouvintes de clique, no molde dos que ja existem
const FRAGMENTO_CLIQUE = [
  "      const autC = ev.target.closest('[data-autoriza-conceder]');",
  '      if (autC) { autConceder(raiz); return; }',
  "      const autR = ev.target.closest('[data-autoriza-revogar]');",
  '      if (autR) { autRevogar(raiz, autR.dataset.autorizaRevogar); return; }',
  "      const autE = ev.target.closest('[data-autoriza-export]');",
  '      if (autE) { autExporta(autE.dataset.autorizaExport); return; }',
].join('\n');

const OPS = [
  { nome: 'a_aba_no_vetor_de_separadores', antes: "    ['relatorios', 'Relat", depois: FRAGMENTO_TAB + "['relatorios', 'Relat", sonda: "['autorizacoes', 'Autorizações municipais'" },
  { nome: 'o_carregador_no_vetor_de_carregadores', antes: 'const CARREGADORES = {', depois: 'const CARREGADORES = {' + FRAGMENTO_CARREGADOR, sonda: 'autorizacoes: () => carregaAutorizacoes(),' },
  { nome: 'o_bloco_de_funcoes_antes_do_vetor_de_desenho', antes: 'const RENDER = { painel, escolas,', depois: BLOCO + '\n\n  const RENDER = { painel, escolas,', sonda: '//#PEN53-AUTORIZACOES-INICIO' },
  { nome: 'o_desenhador_no_vetor_de_desenho', antes: 'const RENDER = { painel, escolas,', depois: 'const RENDER = { painel, autorizacoes: painelAutorizacoes, escolas,', sonda: 'autorizacoes: painelAutorizacoes' },
  { nome: 'os_tres_ouvintes_de_clique', antes: "      const escola = ev.target.closest('[data-mun-escola]');", depois: FRAGMENTO_CLIQUE + "\n      const escola = ev.target.closest('[data-mun-escola]');", sonda: "ev.target.closest('[data-autoriza-conceder]')" },
];

// ---- 5) o derivador puro + as réguas --------------------------------------------------------------------------
// a funcao como segundo argumento do replace: com string, o motor interpretaria qualquer cifrao do fragmento.
const substitui = (texto, antes, depois) => texto.replace(antes, () => depois);
const deriva = (texto, ops) => {
  const aplicadas = [];
  for (const op of ops) {
    const n = ocorr(texto, op.antes);
    if (n !== 1) throw new Error('ABORTA: a ancoragem "' + op.nome + '" aparece ' + n + ' vezes, o derivador não adivinha');
    texto = substitui(texto, op.antes, op.depois);
    aplicadas.push(op.nome);
  }
  return { texto, aplicadas };
};
// a saida duma operacao pode conter a ancoragem da seguinte (os pontos 3 e 4 partilham o vector de desenho),
// por isso a inversao anda ao contrario: so assim o par restaura a base em vez de abortar no meio.
const inverte = (texto, ops) => {
  for (const op of [...ops].reverse()) {
    const n = ocorr(texto, op.depois);
    if (n !== 1) throw new Error('ABORTA: a saída de "' + op.nome + '" aparece ' + n + ' vezes, a inversão não é fiel');
    texto = substitui(texto, op.depois, op.antes);
  }
  return texto;
};
const compila = (fonte, moldura) => {
  try { new vm.Script(moldura[0] + fonte + moldura[1], { filename: 'corpo.js' }); return 'ok'; }
  catch (e) {
    const pos = String(e.stack || '').split('\n').find((l) => l.includes('corpo.js:'));
    const linha = pos ? Number(pos.split(':')[1]) : 0;
    const L = (moldura[0] + fonte + moldura[1]).split('\n');
    return 'erro:' + String(e.message).slice(0, 60) + ' @' + linha + ' [' + (L[linha - 1] || '').slice(0, 70) + ']';
  }
};
// quem pede uma coluna no bloco: `r.coluna` e `ord[i].coluna`. as duas rotas, porque a segunda nao era vista.
const COLUNAS_EM_USO = [/\b(?:r|a|b)\.([a-z][a-z_]*)/g, /\bord\[\w+\]\.([a-z][a-z_]*)/g];
const colunasUsadas = (fragmento, vivo) => {
  const usadas = new Set();
  for (const rx of COLUNAS_EM_USO) {
    let m;
    while ((m = rx.exec(fragmento))) usadas.add(m[1]);
    rx.lastIndex = 0;
  }
  const foras = [...usadas].filter((c) => !vivo.includes(c));
  return { usadas: [...usadas].sort(), foras: foras.sort(), reguas: COLUNAS_EM_USO.length };
};
const uniaoViva = [...new Set([...colunasPainelMesa, ...colunasVivasHist, ...colunasPainelConta, ...colunasPainelMun])];
// diferenca nos dois sentidos: comparar so «peca minus catalogo» esconde a coluna que o catalogo tem e a peca
// nao declara. o parser antigo contava PRIMARY KEY, REFERENCES e CHECK em qualquer ponto da linha como
// restricao de tabela e perdia toda coluna que os trazsse escritos na propria linha.
const diff2 = (a, b) => [a.filter((x) => !b.includes(x)), b.filter((x) => !a.includes(x))];
// as escritas do painel na mesa das concessões: contar `delete` solto não serve, porque o bloco limpa o cache
// local com `delete cache[...]` e a régua contaria uma apagadura de tabela que não existe.
const escritasDaMesa = (s) => { const rx = /from\(AUT\.mesa\)\.(insert|update|upsert|delete)/g; const v = []; let m; while ((m = rx.exec(s))) v.push(m[1]); return v.sort(); };
const requisitosSemAgulha = (bloco) => Object.keys(CONTRATO_NO_FEIXE).filter((id) => !bloco.includes(CONTRATO_NO_FEIXE[id]));
const NUMEROS_DECLARADOS = { 500: 'limite de linhas de concessões e de histórico pedidos ao backend', 2000: 'limite de contas na lista do formulário', 200: 'linhas de histórico impressas na tela', 12: 'truncatura de hash impressa', 1: 'incremento da sequência na conferência da cadeia e índice do vetor', 11: 'tamanho de fonte dos rodapés, igual ao do módulo onde o bloco entra', 0: 'posição inicial de fatia, valor inicial dos três contadores da cadeia e a palavra «zero» impressa na faixa de histórico vazio', 53: 'número da pendência, citado só nos dois comentários de cabeçalho do bloco: não governa pedido nem tela' };
const numerosDoFragmento = (fragmento) => [...new Set((fragmento.match(/\b\d+\b/g) || []).map(Number))].sort((a, b) => a - b);
// contar nao localiza: cada ocorrencia do numero nao declarado sai com linha, coluna e o vizinho, senao o vermelho
// diz «falta declaracao» sem dizer onde, e eu teria de adivinhar o sitio (regra do produtor por ocorrencia).
const contextosDeNumero = (fragmento, alvos) => alvos.map((n) => {
  const rx = new RegExp('\\b' + n + '\\b', 'g');
  const posicoes = [];
  let m;
  while ((m = rx.exec(fragmento))) {
    const inicio = fragmento.lastIndexOf('\n', m.index) + 1;
    posicoes.push({ linha: fragmento.slice(0, m.index).split('\n').length, coluna: m.index - inicio + 1, vizinho: fragmento.slice(Math.max(0, m.index - 30), m.index + String(n).length + 30).replace(/\n/g, '|') });
  }
  rx.lastIndex = 0;
  return { numero: n, ocorrencias: posicoes.length, posicoes };
});
const glifosForaDoLatino = (texto) => {
  const por = {};
  for (const ch of texto) { const cp = ch.codePointAt(0); if (cp < 128) continue; const k = 'U+' + cp.toString(16).toUpperCase().padStart(4, '0'); por[k] = (por[k] || 0) + 1; }
  return por;
};
// nenhum glifo novo entra no feixe: o que injecto só pode usar escrita já presente na base.
const glifosNovos = (fragmentos, base) => {
  const doFeixe = new Set();
  for (const ch of base) doFeixe.add(ch.codePointAt(0));
  const novos = {};
  for (const f of fragmentos) for (const ch of f) { const cp = ch.codePointAt(0); if (cp >= 128 && !doFeixe.has(cp)) novos['U+' + cp.toString(16).toUpperCase().padStart(4, '0')] = (novos['U+' + cp.toString(16).toUpperCase().padStart(4, '0')] || 0) + 1; }
  return novos;
};
const FRAGMENTOS = [FRAGMENTO_TAB, FRAGMENTO_CARREGADOR, BLOCO, FRAGMENTO_CLIQUE];
// O valor vem do catalogo lido pelo registo do p272, nunca duma re-dactilografia minha; o bloco e conferido por
// substring exata, porque a regex com recuo fixo so apanhava a primeira chave duma linha com tres chaves.
const PREDICADOS_DO_CATALOGO = { politicaLeitura: polLeitura.qual, politicaConcessao: polConcessao.check, politicaRevogacao: polRevogacao.qual };
const AUT_VALOR = (chave, bloco) => {
  const alvo = bloco === undefined ? BLOCO : bloco;
  const v = PREDICADOS_DO_CATALOGO[chave];
  if (typeof v !== 'string' || !v) throw new Error('ABORTA: o catalogo não deu predicado para ' + chave);
  if (!alvo.includes(chave + ': ' + J(v) + ',')) throw new Error('ABORTA: o bloco não declara ' + chave + ' com o predicado lido do catálogo');
  return v;
};

// ---- 6) o selfteste: dispara nos dois sentidos, sem escrever nada --------------------------------------------
if (SELF) {
  const falhas = [];
  const gate = (nome, obtido, esperado) => { const v = JSON.stringify(obtido) === JSON.stringify(esperado); if (!v) falhas.push(nome); return { nome, verde: v, obtido, esperado }; };
  const portoes = [
    gate('a_base_do_ar_e_unica', bases.length, 1),
    gate('as_cinco_ancoragens_sao_unicas_na_base', OPS.map((o) => ocorr(textoBase, o.antes)), OPS.map(() => 1)),
    gate('nenhum_fragmento_tem_crase', FRAGMENTOS.map((f) => f.indexOf(CRASE) < 0), [true, true, true, true]),
    gate('nenhum_fragmento_traz_glifo_fora_do_latino', Object.keys(glifosNovos(FRAGMENTOS, textoBase)).length, 0),
    gate('o_bloco_compila_sozinho', compila(BLOCO.replace(/^ {2}/gm, ''), ['(async function(){\n', '\n})']), 'ok'),
    gate('os_tres_ouvintes_compilam', compila(FRAGMENTO_CLIQUE.replace(/^ {6}/gm, ''), ['(function (ev, raiz) {\n', '\n})']), 'ok'),
    gate('a_regua_de_compilacao_sabe_dizer_nao', [compila('const x = ;', ['(function(){\n', '\n})']).slice(0, 5), compila('if (a) {', ['(function(){\n', '\n})']).slice(0, 5)], ['erro:', 'erro:']),
    gate('a_deriva_aplica_as_cinco', deriva(textoBase, OPS).aplicadas.length, OPS.length),
    gate('a_inversao_restaura_os_bytes_da_base', md5(Buffer.from(inverte(deriva(textoBase, OPS).texto, OPS))), md5(Buffer.from(textoBase))),
    gate('as_colunas_usadas_pelo_bloco_existem_todas_no_catalogo', colunasUsadas(BLOCO, uniaoViva).foras, []),
    gate('a_regua_de_colunas_dispara_numa_coluna_inventada', colunasUsadas('const f = (r) => r.coluna_que_o_banco_nao_tem;', uniaoViva).foras, ['coluna_que_o_banco_nao_tem']),
    gate('a_regua_de_colunas_dispara_no_vetro_ordenado', colunasUsadas('const g = (ord) => ord[i].coluna_inventada_do_historico;', uniaoViva).foras, ['coluna_inventada_do_historico']),
    gate('os_numeros_do_bloco_estao_todos_declarados', numerosDoFragmento(BLOCO).filter((n) => !(n in NUMEROS_DECLARADOS)), []),
    // uma declaracao sem ocorrencia no bloco e a mesma doenca ao contrario: a regua passaria a cobrir um numero que nao existe.
    gate('nenhuma_declaracao_de_numero_esta_morta', Object.keys(NUMEROS_DECLARADOS).map(Number).filter((n) => !numerosDoFragmento(BLOCO).includes(n)), []),
    gate('a_regua_de_numeros_sabe_dizer_nao_e_o_localizador_da_uma_por_ocorrencia', [numerosDoFragmento('const a = 9999;').filter((n) => !(n in NUMEROS_DECLARADOS)), contextosDeNumero('const a = 7;\nconst b = 7;', [7]).map((x) => x.ocorrencias), contextosDeNumero('const a = 7; // 7 vezes', [7]).map((x) => x.ocorrencias)], [[9999], [2], [2]]),
    gate('a_lista_de_papeis_vem_do_check_do_ddl', papeisDdl.length, 4),
    gate('a_lista_de_estados_vem_do_check_do_ddl', [estadosDdl.length, estadoNovo, estadoRevogado], [3, 'ativo', 'revogado']),
    gate('o_parser_de_create_table_aborta_numa_mesa_ausente', colunasDeCreate(sqlP278, 'bfr_mesa_que_nao_existe'), []),
    // o positivo da regra nova: uma coluna que traz a restrição escrita na própria linha conta; restrição de tabela não conta.
    gate('o_parser_de_create_guarda_a_coluna_com_restricao_na_linha', colunasDeCreate("CREATE TABLE public.x_t (\n  id uuid PRIMARY KEY,\n  a uuid REFERENCES public.y (id),\n  b text NOT NULL DEFAULT 'z' CHECK (b <> ''),\n  CONSTRAINT x_ck CHECK (b <> ''),\n  PRIMARY KEY (id),\n  UNIQUE (a, b)\n);", 'x_t'), ['id', 'a', 'b']),
    gate('as_duas_pecas_de_ddl_declaram_as_colunas_do_catalogo', [diff2(colunasDdlMesa, colunasVivasMesa), diff2(colunasDdlHist, colunasVivasHist)], [[[], []], [[], []]]),
    // o positivo do diferenciador: sem ele a régua de cima seria um verde que nunca poderia divergir.
    gate('o_diferenciador_de_listas_aponta_as_duas_maos', [diff2(['a', 'b'], ['b', 'c']), diff2(['a'], ['a'])], [[['a'], ['c']], [[], []]]),
    gate('o_parser_de_check_aborta_numa_coluna_ausente', valoresDeCheck(sqlP267, 'cor_da_fila'), []),
    gate('a_regua_do_espelho_bate_na_mesma_e_dispara_na_outra', [espelhoDaMesa(['id', 'status', 'granted_at'], ['grant_id', 'status', 'granted_at']), espelhoDaMesa(['id', 'estado_que_saiu_da_mesa'], ['status'])], [{ ausentes: [], tem_ligacao: true, colunas_espelhadas: 2 }, { ausentes: ['estado_que_saiu_da_mesa'], tem_ligacao: false, colunas_espelhadas: 1 }]),
    gate('o_espelho_real_esta_medido', [espelho.ausentes, espelho.tem_ligacao, espelho.colunas_espelhadas], [[], true, colunasPainelMesa.length - 1]),
    gate('os_dez_requisitos_tem_agulha_e_a_regua_sabe_dizer_nao', [Object.keys(CONTRATO_NO_FEIXE).length, requisitosSemAgulha('').length, requisitosSemAgulha(BLOCO).length], [10, 10, 0]),
    gate('as_reguas_de_escrita_contam_soa_a_mesa', [escritasDaMesa(BLOCO), escritasDaMesa('const x = c.from(AUT.mesa).delete({}) ; delete cache[k]; c.from(AUT.mesa).upsert(y)')], [['insert', 'update'], ['delete', 'upsert']]),
    gate('o_bloco_nao_pede_delete_nem_upsert_na_mesa_de_concessoes', [ocorr(BLOCO, '.delete('), ocorr(BLOCO, '.upsert('), ocorr(BLOCO, '.insert('), ocorr(BLOCO, '.update(')], [0, 0, 1, 1]),
    gate('a_guarda_de_injecao_dispara_nas_quatro_classes', (() => {
      const fixture = ['so_ascii', 'a' + CRASE + 'b', "a'b", 'a\\b', 'a' + String.fromCharCode(1026) + 'b'];
      const of = OFENSORES(fixture);
      return [of.length, of.includes(fixture[1]), of.includes(fixture[2]), of.includes(fixture[3]), of.includes(fixture[4]), of.includes('so_ascii')];
    })(), [4, true, true, true, true, false]),
    // o verde de hoje nasceu dum leitor com recuo fixo que so apanhava a primeira chave duma linha de tres:
    // os tres predicados tem de bater com o catalogo e o leitor tem de abortar quando a declaracao falta.
    gate('os_tres_predicados_estao_declarados_no_bloco_com_o_valor_do_catalogo', ['politicaLeitura', 'politicaConcessao', 'politicaRevogacao'].map((k) => BLOCO.includes(k + ': ' + J(PREDICADOS_DO_CATALOGO[k]) + ',')), [true, true, true]),
    gate('a_leitura_do_predicado_aborta_quando_a_declaracao_falta', (() => { try { AUT_VALOR('politicaLeitura', '  const AUT = {};'); return 'nao-abortou'; } catch (e) { return /ABORTA/.test(String(e.message)) ? 'abortou' : 'outra-causa'; } })(), 'abortou'),
    gate('uma_ancoragem_repetida_aborta', (() => { try { deriva(textoBase + "\n    ['relatorios', 'Relat", OPS); return 'nao-abortou'; } catch (e) { return /ABORTA/.test(String(e.message)) ? 'abortou' : 'outra-causa'; } })(), 'abortou'),
    gate('uma_ancoragem_ausente_aborta', (() => { try { deriva(textoBase, [{ nome: 'fantasma', antes: 'nada_assim_no_feixe_xyz', depois: 'x', sonda: 'x' }]); return 'nao-abortou'; } catch (e) { return /ABORTA/.test(String(e.message)) ? 'abortou' : 'outra-causa'; } })(), 'abortou'),
  ];
  const semDeclaracao = numerosDoFragmento(BLOCO).filter((n) => !(n in NUMEROS_DECLARADOS));
  for (const c of contextosDeNumero(BLOCO, semDeclaracao)) console.log('P284_ONDE ' + J(c).slice(0, 1500));
  console.log('P284_SELFTESTE ' + (portoes.length - falhas.length) + '/' + falhas.length + (falhas.length ? ' falhas=' + falhas.join(',') : ''));
  for (const p of portoes) if (!p.verde) console.log('P284_DETALHE ' + p.nome + ' obtido=' + J(p.obtido).slice(0, 400) + ' esperado=' + J(p.esperado).slice(0, 200));
  process.exitCode = falhas.length ? 1 : 0;
  process.exit(process.exitCode);
}

// ---- 7) escrever a candidata ---------------------------------------------------------------------------------
if (existsSync(FICHEIRO_PRODUTO) && !REPETE) throw new Error('ABORTA: ' + FICHEIRO_PRODUTO + ' já existe, o derivador não se escreve por cima sem --permite-sobrescrever');
const saida = deriva(textoBase, OPS);
const restaurado = inverte(saida.texto, OPS);
if (md5(Buffer.from(restaurado)) !== md5(Buffer.from(textoBase))) throw new Error('ABORTA: a inversão não restaurou a base, o produto toca em algo fora das operações');
if (existsSync(FICHEIRO_PRODUTO)) { const velho = readFileSync(FICHEIRO_PRODUTO); writeFileSync(REPO + '/evidence/p284-produto-anterior-' + SUF + '.md5', md5(velho) + ' ' + velho.length + '\n'); }
mkdirSync(DIR_PRODUTO, { recursive: true });
writeFileSync(FICHEIRO_PRODUTO, saida.texto);
const bytesProduto = readFileSync(FICHEIRO_PRODUTO);
const textoProduto = bytesProduto.toString('utf8');
const linhasProduto = textoProduto.split('\n');
const linhasBase = textoBase.split('\n');
const linhaDe = (agulha) => { for (let i = 0; i < linhasProduto.length; i++) if (linhasProduto[i].includes(agulha)) return i + 1; return null; };

// ---- 8) portões sobre o produto relido do disco ---------------------------------------------------------------
const falhas = [];
const gate = (nome, obtido, esperado, detalhe) => { const v = JSON.stringify(obtido) === JSON.stringify(esperado); if (!v) falhas.push(nome); return { nome, verde: v, obtido, esperado, detalhe: detalhe || null }; };
const CAMPOS_DO_CONTRATO = (contrato.requisitos || []).map((r) => r.id);
const PALAVRAS = [MESA, HISTORICO, MUNICIPIOS, 'municipal_role', 'municipality_id', 'granted_by', 'granted_at', 'revoked_by', 'revoked_at', 'registro_hash', 'anterior_hash', 'data-autoriza-conceder', 'data-autoriza-revogar', 'data-autoriza-export', 'PEN53-AUTORIZACOES-INICIO', 'PEN53-AUTORIZACOES-FIM'];
const colunasNoProduto = colunasUsadas(BLOCO, uniaoViva);
const blocoNoProduto = (() => { const ini = textoProduto.indexOf('  //#PEN53-AUTORIZACOES-INICIO'); const fim = textoProduto.indexOf('  //#PEN53-AUTORIZACOES-FIM'); return ini < 0 || fim < 0 ? null : textoProduto.slice(ini, fim); })();
const portoes = [
  gate('a_base_e_o_feixe_servido', [bases.length, md5(readFileSync(BASE)), Buffer.byteLength(readFileSync(BASE))], [1, MD5_AR, BYTES_AR], { base: BASE.slice(REPO.length + 1), diario: DIARIO, versao_do_diario: VERSAO_AR }),
  gate('as_cinco_operacoes_foram_aplicadas', saida.aplicadas.length, OPS.length, { operacoes: saida.aplicadas }),
  gate('a_inversao_restaurou_a_base_antes_de_escrever', [md5(Buffer.from(restaurado))], [md5(Buffer.from(textoBase))], { bytes_base: Buffer.byteLength(textoBase), bytes_produto: bytesProduto.length, linhas_ganhas: linhasProduto.length - linhasBase.length }),
  gate('o_produto_no_disco_e_o_mesmo_buffer', [md5(bytesProduto), bytesProduto.length], [md5(Buffer.from(saida.texto)), Buffer.byteLength(saida.texto)], { ficheiro: FICHEIRO_PRODUTO.slice(REPO.length + 1) }),
  gate('as_cinco_sondas_tem_linha_no_produto', OPS.map((o) => (linhaDe(o.sonda) || 0) > 0), OPS.map(() => true), { linhas: Object.fromEntries(OPS.map((o) => [o.nome, linhaDe(o.sonda)])) }),
  gate('o_produto_compila_no_sitio_do_modulo', blocoNoProduto ? compila(blocoNoProduto.replace(/^ {2}/gm, ''), ['(async function(){\n', '\n})']) : 'sem-ancora', 'ok', { motivo: 'o bloco vive dentro da IIFE do SM6: se não compila ali, não compila em parte alguma' }),
  gate('as_duas_escritas_na_mesa_e_nenhuma_apagada', escritasDaMesa(blocoNoProduto || ''), ['insert', 'update'], { nota: 'concessão por insert, revogação por update; delete não existe na tela nem tem política no banco' }),
  gate('nenhuma_coluna_do_painel_fora_do_catalogo_vivo', colunasNoProduto.foras, [], { usadas: colunasNoProduto.usadas, reguas: colunasNoProduto.reguas, lidas_do_contrato: uniaoViva.length }),
  gate('as_pecas_de_ddl_batem_com_o_catalogo_vivo', [diff2(colunasDdlMesa, colunasVivasMesa), diff2(colunasDdlHist, colunasVivasHist)], [[[], []], [[], []]], { mesa_declara: colunasDdlMesa.length, mesa_catalogo: colunasVivasMesa.length, hist_declara: colunasDdlHist.length, hist_catalogo: colunasVivasHist.length }),
  gate('os_dez_requisitos_do_contrato_todos_no_feixe', [CAMPOS_DO_CONTRATO.filter((id) => !(id in CONTRATO_NO_FEIXE)), Object.keys(CONTRATO_NO_FEIXE).filter((id) => !CAMPOS_DO_CONTRATO.includes(id)), requisitosSemAgulha(blocoNoProduto || '')], [[], [], []], { nota: 'os nomes dos requisitos são os do registo do p272; a agulha de cada um é declarada na peça e contada no produto', requisitos: CAMPOS_DO_CONTRATO }),
  gate('os_tres_predicados_do_banco_aparecem_na_tela', ['politicaLeitura', 'politicaConcessao', 'politicaRevogacao'].map((k) => ocorr(textoProduto, AUT_VALOR(k)) > 0), [true, true, true], { nota: 'a tela imprime a string lida do catálogo; nada de predicado re-dactilografado no rodapé' }),
  gate('nenhum_fragmento_injectado_tem_crase', FRAGMENTOS.map((f) => f.indexOf(CRASE) < 0), [true, true, true, true], { motivo: 'o bloco entra dentro dum feixe onde a crase fecharia um literal' }),
  gate('nenhum_glifo_novo_entraria_no_feixe', glifosNovos(FRAGMENTOS, textoBase), {}, { nota: 'só escrita já presente na base: o varredor de codepoint não viu acento nenhum entrar, e o nome U+ fica aqui impresso se vir' }),
  gate('os_numericos_do_bloco_no_produto_estao_todos_declarados', blocoNoProduto ? numerosDoFragmento(blocoNoProduto).filter((n) => !(n in NUMEROS_DECLARADOS)) : ['sem-ancora'], [], { por_numero: NUMEROS_DECLARADOS, lidos_no_disco: blocoNoProduto ? numerosDoFragmento(blocoNoProduto) : [], ocorrencias_no_disco: blocoNoProduto ? contextosDeNumero(blocoNoProduto, numerosDoFragmento(blocoNoProduto)).map((x) => [x.numero, x.ocorrencias]) : [] }),
  gate('a_escrita_ganha_linhas_sem_perder_estrutura', [linhasProduto.length > linhasBase.length, linhasProduto[0] === linhasBase[0], linhasProduto[linhasProduto.length - 1] === linhasBase[linhasBase.length - 1]], [true, true, true], { linhas_base: linhasBase.length, linhas_produto: linhasProduto.length }),
  gate('as_palavras_do_painel_sao_contadas_no_produto', PALAVRAS.map((p) => ocorr(textoProduto, p) > 0), PALAVRAS.map(() => true), { por_palavra: Object.fromEntries(PALAVRAS.map((p) => [p, ocorr(textoProduto, p)])) }),
  gate('nenhuma_identidade_antiga_acrescentaria_ao_feixe', ['BFR Conecta', 'bfr-conecta-ui'].map((p) => [ocorr(textoBase, p), ocorr(textoProduto, p)]), ['BFR Conecta', 'bfr-conecta-ui'].map((p) => [ocorr(textoBase, p), ocorr(textoBase, p)]), { nota: 'o produto não acrescenta nenhuma ocorrência das duas agulhas antigas' }),
  gate('o_bloco_fala_sem_alert_e_sem_prompt', [blocoNoProduto.indexOf('alert(') < 0, blocoNoProduto.indexOf('prompt(') < 0, blocoNoProduto.indexOf('innerHTML =') < 0], [true, true, true], { motivo: 'o aviso vive no feixe e redesenha, como no resto do módulo; sem saída modal' }),
  gate('a_aba_e_a_unica_entrada_nova_no_vetor_de_separadores', (() => { const aBase = (textoBase.slice(textoBase.indexOf('const TABS = ['), textoBase.indexOf('];', textoBase.indexOf('const TABS = ['))).match(/\['[a-z_]+'/g) || []).length; const iP = textoProduto.indexOf('const TABS = ['); const aProduto = (textoProduto.slice(iP, textoProduto.indexOf('];', iP)).match(/\['[a-z_]+'/g) || []).length; return [aBase, aProduto, ocorr(textoBase, 'const TABS = [')]; })(), [10, 11, 1], { nota: 'as dez abas do SM6 publicadas, mais esta; o vector tem uma declaração só no feixe' }),
  gate('o_numero_de_abas_do_vetor_bate_com_as_abas_renderizadas', (() => { const iP = textoProduto.indexOf('const TABS = ['); const ids = (textoProduto.slice(iP, textoProduto.indexOf('];', iP)).match(/\['([a-z_]+)'/g) || []).map((s) => s.slice(2, -1)); const iR = textoProduto.indexOf('const RENDER = {'); const chaves = textoProduto.slice(iR, textoProduto.indexOf('};', iR)).split('\n')[0].replace('const RENDER = {', '').replace(/[{}]/g, '').split(',').map((s) => s.split(':')[0].trim()).filter(Boolean); return [ids.length, chaves.length, ids.filter((i) => !chaves.includes(i)), chaves.filter((c) => !ids.includes(c))]; })(), [11, 11, [], []], { nota: 'uma aba sem desenhador é um botão morto: a régua conta os dois vetores e as duas diferenças' }),
];

const fonteDaPeca = readFileSync(join(REPO, PECA));
const registo = {
  tipo: 'derivador_de_candidata',
  peca: PECA,
  emissor_md5: md5(fonteDaPeca),
  emissor_bytes: fonteDaPeca.length,
  sufixo: SUF,
  em: new Date().toISOString(),
  alvo: 'PEN-53 painel de autorizações municipais',
  ar_pinado: { diario: DIARIO, versao: VERSAO_AR, shell_md5: MD5_AR, shell_bytes: BYTES_AR },
  base: { caminho: BASE.slice(REPO.length + 1), md5: md5(readFileSync(BASE)), bytes: Buffer.byteLength(readFileSync(BASE)), linhas: linhasBase.length },
  produto: { directoria: DIR_PRODUTO.slice(REPO.length + 1), ficheiro: FICHEIRO_PRODUTO.slice(REPO.length + 1), md5: md5(bytesProduto), bytes: bytesProduto.length, linhas: linhasProduto.length },
  contrato_lido: { registo: 'evidence/' + F_CONTRATO, veredito: contrato.veredito, sufixo_do_contrato: contrato.sufixo, requisitos: CAMPOS_DO_CONTRATO, por_classe: contrato.por_classe, politicas_da_mesa: POLITICAS.map((p) => p.nome + ':' + p.comando), gatilhos_da_mesa: GATILHOS, linhas_da_mesa_no_contrato: LINHAS_MESA_NO_CONTRATO },
  ddl_lidas: {
    [F_SM4.slice(REPO.length + 1)]: { colunas_da_mesa: colunasDeCreate(sqlSm4, MESA), papeis: papeisDdl },
    [F_P267.slice(REPO.length + 1)]: { coluna: 'status', valores: estadosDdl, default: estadoNovo },
    [F_P278.slice(REPO.length + 1)]: { colunas_do_historico: colunasDdlHist, gatilho: gatilho },
  },
  bate_ddl_com_catalogo: {
    mesa: { declara: colunasDdlMesa.slice().sort(), catalogo: colunasVivasMesa.slice().sort(), so_na_peca: diff2(colunasDdlMesa, colunasVivasMesa)[0], so_no_catalogo: diff2(colunasDdlMesa, colunasVivasMesa)[1] },
    historico: { declara: colunasDdlHist.slice().sort(), catalogo: colunasVivasHist.slice().sort(), so_na_peca: diff2(colunasDdlHist, colunasVivasHist)[0], so_no_catalogo: diff2(colunasDdlHist, colunasVivasHist)[1] },
    nota: 'as listas são as do parser do CREATE (mais a coluna que a PEN-52 acrescenta por ALTER) contra o catálogo vivo lido no registo do contrato; o campo de diferença vem cheio dos dois lados, porque a versão anterior do parser perdia toda coluna que trouxesse a restrição escrita na própria linha',
  },
  injectado: {
    operacoes: OPS.map((o) => o.nome),
    bloco_linhas: BLOCO.split('\n').length,
    colunas_usadas_pelo_bloco: colunasNoProduto.usadas,
    numericos: contextosDeNumero(blocoNoProduto || '', numerosDoFragmento(blocoNoProduto || '')).map((x) => ({ numero: x.numero, ocorrencias_no_produto: x.ocorrencias, motivo: NUMEROS_DECLARADOS[x.numero] || null })),
    numericos_declarados: Object.keys(NUMEROS_DECLARADOS).map(Number).sort((a, b) => a - b),
    glifos_novos: glifosNovos(FRAGMENTOS, textoBase),
    escape_do_icone: "'\\u26e8'",
    predicados_na_tela: { leitura: AUT_VALOR('politicaLeitura'), concessao: AUT_VALOR('politicaConcessao'), revogacao: AUT_VALOR('politicaRevogacao') },
  },
  voltas_do_instrumento: {
    proveniencia: 'cada corrida abortada ou vermelha desta peça tem aqui uma linha; o selfteste não escreve registo, por isso as saídas dele vivem em capturas fora do repo e cada sufixo nomeia a sua. A lista pára na corrida anterior a esta: o sufixo dela própria é o deste ficheiro de registo, o sufixo do selfteste das mesmas letras é o da captura abaixo',
    captura_do_verde_fora_do_repo: 'C:/Users/pcmac/Documents/Qoder/2026-11-15/2e9c4296/p284-selfteste-sm164e.txt',
    corridas: [
      { sufixo: 'sm163s', saida: 'aborto antes do selfteste', causa: 'a minha guarda do espelho exigia que todas as colunas da mesa, incluindo a chave id, aparecessem no histórico; o histórico é chaveado por seq e liga a linha por grant_id' },
      { sufixo: 'sm163t', saida: '21/3', causa: 'moldura do vm punha uma função anónima em posição de declaração; a régua de colunas contava o campo de resposta error como coluna; dois números do bloco não tinham motivo' },
      { sufixo: 'sm163u', saida: '24/1', causa: 'os dois números sem motivo saíram com linha, coluna e vizinho de cada ocorrência: zero vem de fatia, dos contadores e da palavra impressa; cinquenta e três só dos comentários. Restava um vermelho meu: o nome de um portão estava gralhado' },
      { sufixo: 'sm163v', saida: '26/1', causa: 'o meu próprio fixture do localizador continha três ocorrências do número e eu esperava duas — o localizador estava certo, a minha conta não' },
      { sufixo: 'sm163w', saida: '27/0', causa: 'verde; re-corrido com captura fora do repo como sm163y, que deu 29/0 depois dos dois portões novos' },
      { sufixo: 'sm163x', saida: 'aborto no caminho de escrita, depois do produto escrito', causa: 'o leitor dos predicados pedia quatro espaços de recuo e os três predicados vivem na mesma linha, por isso só o primeiro era lido; o aborto é a guarda a funcionar' },
      { sufixo: 'sm163y', saida: '29/0', causa: 'verde com a leitura dos predicados feita por substring contra o catálogo e com o negativo que aborta quando a declaração falta' },
      { sufixo: 'sm163z', saida: '19/0, produto escrito', causa: 'verde de portão e vermelho de leitura: relido o registo, o campo de confronto das peças de DDL com o catálogo dizia divergência nas duas mesas. A causa era o meu parser de CREATE, que descartava qualquer linha contendo a palavra da restrição e perdia a coluna que a traz escrita na própria linha. O campo prometia o contrário do que media' },
      { sufixo: 'sm164a', saida: '30/1', causa: 'o portão novo comparava um par de listas aninhadas contra quatro listas vazias no mesmo nível; o comparador é literal, a forma esperada era minha e estava errada' },
      { sufixo: 'sm164b', saida: '32/0', causa: 'verde com o filtro ancorado no início da linha, o diferenciador das duas mãos com positivo próprio e o confronto das peças de DDL contra o catálogo nos dois sentidos' },
      { sufixo: 'sm164c', saida: '20/0, produto escrito', causa: 'o feixe escrito é byte a byte o mesmo que o da ronda anterior: o parser corrigido só governa a leitura das peças de DDL, não injecta nada no bloco; o registo passa a listar as colunas dos dois lados em vez do booleano enganoso' },
    ],
  },
  portoes: portoes.map((p) => ({ nome: p.nome, verde: p.verde, obtido: p.obtido, esperado: p.esperado })),
  vermelhos: falhas,
  detalhes: Object.fromEntries(portoes.map((p) => [p.nome, p.detalhe])),
  o_que_prova: 'a candidata v150 existe em disco, deriva byte a byte do feixe que está no ar (' + VERSAO_AR + '), os ' + OPS.length + ' pontos de injeção são únicos e reversíveis, o bloco compila no sítio onde vive dentro da IIFE do SM6, e cada coluna que o painel pede foi lida do catálogo vivo no contrato ' + F_CONTRATO + '.',
  o_que_NAO_prova: 'nada do comportamento no browser: nenhuma sessão autenticada abriu esta tela, nenhuma concessão foi escrita pelo painel, e a conferência da cadeia nunca correu contra linhas reais — o contrato lido declara linhas_da_mesa=' + J(LINHAS_MESA_NO_CONTRATO) + '. Isso é a porta das contas autenticadas, não esta.',
  o_que_este_verde_nao_autoriza: 'publicar: não há OK para a v150 (a linha 616 do ledger pede OK de publicação próprio para o painel); não há bundle; não há DDL; não há mint; não há rotação; não há push.',
  zeros: { ddl_aplicada: 0, escrita_no_banco: 0, publicacao: 0, bundle: 0, mint: 0, rotacao: 0, push: 0, delete_na_tela: 0, bytes_do_ar_alterados: 0 },
};
writeFileSync(OUT, JSON.stringify(registo, null, 1) + '\n');
const relido = JSON.parse(readFileSync(OUT, 'utf8'));
console.log('P284_' + (falhas.length ? 'VERMELHO' : 'VERDE') + ' ' + (portoes.length - falhas.length) + '/' + falhas.length
  + (falhas.length ? ' falhas=' + falhas.join(',') : '')
  + ' produto=' + relido.produto.md5 + '/' + relido.produto.bytes + 'B linhas=' + relido.produto.linhas
  + ' portoes=' + relido.portoes.length + ' registo=' + OUT.slice(REPO.length + 1));
for (const p of portoes) if (!p.verde) console.log('P284_DETALHE ' + p.nome + ' obtido=' + J(p.obtido).slice(0, 500) + ' esperado=' + J(p.esperado).slice(0, 300));
process.exitCode = falhas.length ? 1 : 0;
