// P277 - DERIVADOR DA CANDIDATA 149: MARCAR UM EMAIL PARA UMA AREA, DENTRO DO PAINEL QUE JA ESCOLHE O CARGO.
//
// Existe porque o dono trocou a porta do mint em vez de preencher a lista: «nao precisa, coloque a opcao pra
// marcar que aquele email e pra essa area, igual como da pra escolher se e professor, coordenador, diretor e etc».
// O P276 (corrida sm155b) mediu as duas pontas dessa frase no feixe servido: o molde existe (o painel de contas
// e cargos, o vetor de cargos na linha 9017, o painel na 9053) e o mesmo feixe tem ZERO caminhos que escrevam na
// mesa das concessoes, nenhuma ocorrencia de coluna de municipio, coluna de papel municipal nem da mesa de
// municipios. Enquanto isso for zero, a unica porta de concessao e externa, e e isso que esta peca fecha.
//
// O que o banco ja deixa fazer hoje (lido do catalogo no P276, depois das quatro DDL do §SM.123):
//   * inserir concessao: politica com verificacao de administrador de plataforma E concedido-por igual ao uid;
//   * revogar: a mesma cadeia pelo UPDATE, agora com a coluna de estado de tres valores;
//   * listar municipios: a funcao de municipios visiveis inclui o administrador de plataforma, sai a lista;
//   * o que NAO existe: concessao diferida para um email que ainda nao tem conta (zero gatilhos em profiles),
//     por isso a opcao diz isso na tela em vez de prometer o que o banco nao aplica.
//
// Reguas que esta peca carrega, todas com caso positivo no selfteste (--selfteste):
//   identidade da base antes de escrever: a base e o unico ficheiro em disco cujo md5 bate com a conferencia do
//     ar no diario de publicacao mais novo, escolhida por pegada e nao por nome lembrado; ambiguo, aborta;
//   nenhuma ancoragem aceita como dada: cada operacao declara a string que procura e a peca exige OCORRENCIA
//     UNICA no texto corrente - ambigua ou ausente aborta antes de escrever qualquer byte;
//   os corpos injectados nao contem crase (familia do delimitador dentro de string), compilam com node:vm e o
//     glifo nao-ASCII so entra nas strings de usuario, nunca num identificador;
//   a prova do resto e por INVERSAO: aplicar as operacoes ao contrario restaura os bytes da base - apanha
//     diferenca em qualquer ponto dos 3,6 MB, nao so nas linhas tocadas;
//   depois do produto, a regua re-ler o ficheiro escrito e conta as palavras novas la, no disco, nao na memoria;
//   0 deploy, 0 publicacao, 0 DDL, 0 escrita no banco, 0 mint, 0 rotacao, 0 push, 0 linha de ledger tocada.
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
const SUF = process.env.P277_SUF;
if (ESCREVE && !SUF) throw new Error('ABORTA: P277_SUF e obrigatorio com --escreve, o registo nao se escreve por cima');
const md5 = (b) => createHash('md5').update(b).digest('hex');
const ocorr = (texto, agulha) => {
  let n = 0, i = 0;
  for (;;) { const j = texto.indexOf(agulha, i); if (j < 0) return n; n++; i = j + 1; }
};
const contaPalavra = (texto, agulha) => {
  let n = 0, i = 0;
  for (;;) { const j = texto.indexOf(agulha, i); if (j < 0) return n; n++; i = j + agulha.length; }
};

// ---- 1) a base: o unico ficheiro em disco com o md5 do ar ---------------------------------------------------
const F_P249 = readdirSync(REPO + '/evidence').filter((f) => /^p249-diario-de-publicacao-da-v148-.*\.json$/.test(f)).sort().pop();
if (!F_P249) throw new Error('ABORTA: nao ha diario de publicacao em evidence/ com esse prefixo');
const p249 = JSON.parse(readFileSync(REPO + '/evidence/' + F_P249, 'utf8'));
const MD5_AR = (p249.conferencia_no_ar || {}).shell_md5;
if (!MD5_AR) throw new Error('ABORTA: o diario ' + F_P249 + ' nao declara a conferencia do ar');
const bases = [];
for (const pasta of readdirSync(REPO)) {
  if (!/^(bfr-candidata|worker-deploy)/.test(pasta)) continue;
  for (const sub of ['', '/public']) {
    const f = join(REPO, pasta, sub, 'index.html');
    if (existsSync(f) && md5(readFileSync(f)) === MD5_AR) bases.push(f);
  }
}
if (bases.length !== 1) throw new Error('ABORTA: ' + bases.length + ' ficheiros em disco com o md5 do ar, a base nao pode ser ambigua');
const BASE = bases[0];
const textoBase = readFileSync(BASE, 'utf8');
const linhasBase = textoBase.split('\n');
const DIR_PRODUTO = join(REPO, 'bfr-candidata-v149-area-do-email');
const FICHEIRO_PRODUTO = join(DIR_PRODUTO, 'index.html');

// ---- 2) os corpos injectados ------------------------------------------------------------------------------
// 2a) as opcoes de area, ao lado das opcoes de cargo, com os quatro valores do dominio lidos no P276
const FRAGMENTO_OPCOES = [
  'const municipalRoleOptions = [',
  "  ['secretario_municipal','Secretaria municipal'],",
  "  ['secretario_adjunto','Secretaria adjunta'],",
  "  ['gestor_autorizado','Gestor(a) autorizado(a)'],",
  "  ['equipe_administrativa','Equipe administrativa']",
  '];',
].join('\n');

// 2b) o bloco de funcoes: listar municipios, ler concessoes vivas, opcao por linha, conceder, alterar, revogar
const FRAGMENTO_BLOCO = [
  '//#AREA-BLOCO-INICIO',
  'async function carregaMunicipiosVisiveis() {',
  "  if (!adminView || !supabaseClient || currentProfile?.role !== 'developer') return [];",
  "  const { data, error } = await supabaseClient.from('bfr_municipalities').select('id,name').order('name');",
  '  return error ? [] : (data || []);',
  '}',
  'async function carregaConcessoesMunicipais() {',
  "  if (!adminView || !supabaseClient || currentProfile?.role !== 'developer') return [];",
  "  const { data, error } = await supabaseClient.from('bfr_municipal_access_grants').select('profile_id,municipality_id,municipal_role,status').eq('status','ativo');",
  '  return error ? [] : (data || []);',
  '}',
  'function opcoesDeArea(valorActual) {',
  '  const pares = [];',
  "  for (const municipio of (roleManagementState.municipios || [])) for (const item of municipalRoleOptions) pares.push([municipio.id + '|' + item[0], municipio.name + ' · ' + item[1]]);",
  "  return pares.map((par) => '<option value=\"' + par[0] + '\"' + (par[0] === valorActual ? ' selected' : '') + '>' + escapeHtml(par[1]) + '</option>').join('');",
  '}',
  'function areaOptions(profile) {',
  "  if (currentProfile?.role !== 'developer' || !(roleManagementState.municipios || []).length) return '';",
  '  const viva = (roleManagementState.concessoes || []).find((item) => item.profile_id === profile.id);',
  "  const actual = viva ? (viva.municipality_id + '|' + viva.municipal_role) : '';",
  "  const rotuloVazia = viva ? 'Sem área municipal (revoga a atual)' : 'Sem área municipal';",
  "  return '<label style=\"display:grid;gap:4px;min-width:220px\"><span style=\"color:#71809a;font-size:11px\">Área municipal</span><select data-profile-municipal aria-label=\"Área municipal de ' + escapeHtml(profile.full_name || profile.email || 'conta') + '\"><option value=\"\">' + rotuloVazia + '</option>' + opcoesDeArea(actual) + '</select></label>';",
  '}',
  'function preencheSeletoresDeArea() {',
  "  const sel = adminView?.querySelector('[data-municipal-area]');",
  '  if (!sel) return;',
  "  sel.innerHTML = '<option value=\"\">Nenhuma (só o cargo escolar)</option>' + opcoesDeArea('');",
  '}',
  'function mensagemDeArea(acao) {',
  "  if (acao === 'concedida') return 'Área municipal concedida: a conta passa a ter entrada na Secretaria Municipal.';",
  "  if (acao === 'alterada') return 'Área municipal alterada para a escolha atual.';",
  "  if (acao === 'revogada') return 'Área municipal revogada: a conta perde a entrada na Secretaria Municipal.';",
  "  if (acao === 'igual') return 'A área municipal já estava assim.';",
  "  return 'Nada a alterar na área municipal.';",
  '}',
  'async function gravaConcessaoMunicipal(profileId, areaValue) {',
  "  if (!supabaseClient || !currentUser) return { ok:false, acao:'nada', causa:'sem sessao' };",
  '  const viva = (roleManagementState.concessoes || []).find((item) => item.profile_id === profileId);',
  '  if (!areaValue) {',
  "    if (!viva) return { ok:true, acao:'nada', causa:null };",
  "    const { error } = await supabaseClient.from('bfr_municipal_access_grants').update({ status:'revogado', revoked_at:new Date().toISOString(), revoked_by:currentUser.id }).eq('profile_id', profileId).eq('status','ativo');",
  "    return error ? { ok:false, acao:'nada', causa:error.message || null } : { ok:true, acao:'revogada', causa:null };",
  '  }',
  "  const separada = String(areaValue).split('|');",
  "  const municipioId = separada[0], papel = separada[1];",
  "  if (!municipioId || !papel) return { ok:false, acao:'nada', causa:'escolha incompleta' };",
  "  if (viva && viva.municipality_id === municipioId && viva.municipal_role === papel) return { ok:true, acao:'igual', causa:null };",
  "  const corpo = { profile_id:profileId, municipality_id:municipioId, municipal_role:papel, status:'ativo', granted_by:currentUser.id, granted_at:new Date().toISOString(), revoked_at:null, revoked_by:null };",
  '  if (viva) {',
  "    const { error } = await supabaseClient.from('bfr_municipal_access_grants').update(corpo).eq('profile_id', profileId).eq('status','ativo');",
  "    return error ? { ok:false, acao:'nada', causa:error.message || null } : { ok:true, acao:'alterada', causa:null };",
  '  }',
  "  const { error } = await supabaseClient.from('bfr_municipal_access_grants').insert(corpo);",
  "  return error ? { ok:false, acao:'nada', causa:error.message || null } : { ok:true, acao:'concedida', causa:null };",
  '}',
  'async function updateProfileMunicipal(select) {',
  "  const row = select.closest('[data-role-profile]');",
  '  const profile = roleManagementState.profiles.find((item) => item.id === row?.dataset.roleProfile);',
  "  const status = row?.querySelector('.role-management-status');",
  "  if (!profile || profile.id === currentUser?.id || currentProfile?.role !== 'developer') return;",
  '  select.disabled = true;',
  "  if (status) { status.className = 'role-management-status'; status.textContent = 'Salvando a área municipal...'; }",
  '  const resultado = await gravaConcessaoMunicipal(profile.id, select.value);',
  '  select.disabled = false;',
  '  if (!resultado.ok) {',
  "    if (status) { status.className = 'role-management-status is-error'; status.textContent = 'A área municipal não foi salva. ' + (resultado.causa || ''); }",
  '    return;',
  '  }',
  '  roleManagementState.concessoes = await carregaConcessoesMunicipais();',
  '  renderRoleManagement();',
  "  const novaLinha = adminView?.querySelector('[data-role-profile=\"' + profile.id + '\"]');",
  "  const novaStatus = novaLinha?.querySelector('.role-management-status');",
  "  if (novaStatus) { novaStatus.className = 'role-management-status is-success'; novaStatus.textContent = mensagemDeArea(resultado.acao); }",
  '}',
  '//#AREA-BLOCO-FIM',
].join('\n');

// 2c) as nove operacoes: cada uma declara a ancoragem unica na base e uma sonda para o produto
const OPS = [
  {
    nome: 'vetor_de_areas_ao_lado_do_vetor_de_cargos',
    antes: 'const profileRoleOptions = [',
    depois: FRAGMENTO_OPCOES + '\n         const profileRoleOptions = [',
    sonda: 'const municipalRoleOptions = [',
  },
  {
    nome: 'estado_novo_para_a_lista_e_para_as_concessoes',
    antes: 'const roleManagementState = { profiles:[], teachers:[], loaded:false, loading:false };',
    depois: "const roleManagementState = { profiles:[], teachers:[], municipios:[], concessoes:[], loaded:false, loading:false };",
    sonda: 'municipios:[], concessoes:[]',
  },
  {
    nome: 'seletor_de_area_no_formulario_de_pre_cadastro',
    antes: '</select></label></div><div class="role-account-form-actions">',
    depois: '</select></label><label>Área municipal<select name="municipal_area" data-municipal-area></select></label></div><div class="role-account-form-actions">',
    sonda: 'name="municipal_area"',
  },
  {
    nome: 'seletor_de_area_em_cada_linha_da_lista',
    antes: '${teacherOptions}</div><span class="role-management-status">',
    depois: '${teacherOptions}${areaOptions(profile)}</div><span class="role-management-status">',
    sonda: '${areaOptions(profile)}',
  },
  {
    nome: 'leitura_da_lista_e_das_concessoes_no_carregamento',
    antes: 'roleManagementState.teachers = teachersResult.error ? [] : teachersResult.data || [];',
    depois: "roleManagementState.teachers = teachersResult.error ? [] : teachersResult.data || [];\n          roleManagementState.municipios = await carregaMunicipiosVisiveis();\n          roleManagementState.concessoes = await carregaConcessoesMunicipais();\n          preencheSeletoresDeArea();",
    sonda: 'roleManagementState.municipios = await carregaMunicipiosVisiveis();',
  },
  {
    nome: 'area_marcada_junto_com_o_cargo_no_pre_cadastro',
    antes: "            status.className = 'publish-status is-success';\n            status.textContent = 'Conta atualizada e cargo aplicado imediatamente.';",
    depois: "            const areaEscolhida = String(form.municipal_area?.value || '');\n            const areaResultado = areaEscolhida ? await gravaConcessaoMunicipal(profile.id, areaEscolhida) : null;\n            roleManagementState.concessoes = await carregaConcessoesMunicipais();\n            status.className = 'publish-status is-success';\n            status.textContent = areaResultado && !areaResultado.ok ? ('Cargo aplicado, mas a área municipal não foi salva. ' + (areaResultado.causa || '')) : (areaResultado ? 'Conta atualizada e área municipal marcada.' : 'Conta atualizada e cargo aplicado imediatamente.');",
    sonda: "const areaEscolhida = String(form.municipal_area?.value || '');",
  },
  {
    nome: 'a_opcao_nao_pede_o_que_o_banco_nao_aplica',
    antes: "            status.textContent = 'Conta pré-cadastrada. O cargo será aplicado no primeiro login Google.';",
    depois: "            status.textContent = String(form.municipal_area?.value || '') ? 'Conta pré-cadastrada sem perfil: a área municipal só pode ser marcada depois que a pessoa entrar uma vez.' : 'Conta pré-cadastrada. O cargo será aplicado no primeiro login Google.';",
    sonda: 'só pode ser marcada depois que a pessoa entrar uma vez',
  },
  {
    nome: 'o_ouvinte_de_mudanca_tambem_trata_a_area',
    antes: "const teacherSelect = event.target.closest('[data-profile-teacher]'); if (teacherSelect) updateProfileTeacher(teacherSelect);",
    depois: "const teacherSelect = event.target.closest('[data-profile-teacher]'); if (teacherSelect) updateProfileTeacher(teacherSelect); const municipalSelect = event.target.closest('[data-profile-municipal]'); if (municipalSelect) updateProfileMunicipal(municipalSelect);",
    sonda: 'if (municipalSelect) updateProfileMunicipal(municipalSelect);',
  },
  {
    nome: 'o_bloco_de_funcoes_da_area_antes_de_setupRoleManagement',
    antes: 'function setupRoleManagement() {',
    depois: FRAGMENTO_BLOCO + '\n       function setupRoleManagement() {',
    sonda: '//#AREA-BLOCO-INICIO',
  },
];

// ---- 3) o derivador puro ----------------------------------------------------------------------------------
const deriva = (texto, ops) => {
  const aplicadas = [];
  for (const op of ops) {
    const n = ocorr(texto, op.antes);
    if (n !== 1) throw new Error('ABORTA: a ancoragem da operacao ' + op.nome + ' aparece ' + n + ' vezes, tem de ser uma');
    texto = texto.replace(op.antes, op.depois);
    aplicadas.push(op.nome);
  }
  return { texto, aplicadas };
};
const inverte = (texto, ops) => {
  for (const op of [...ops].reverse()) {
    const n = ocorr(texto, op.depois);
    if (n !== 1) throw new Error('ABORTA: a inversao nao encontra o produto da operacao ' + op.nome + ' (' + n + ' vezes)');
    texto = texto.replace(op.depois, op.antes);
  }
  return texto;
};

// ---- 4) o selfteste: dispara nos dois sentidos, sem escrever nada ------------------------------------------
if (SELF) {
  const falhas = [];
  const gate = (nome, obtido, esperado) => { const v = JSON.stringify(obtido) === JSON.stringify(esperado); if (!v) falhas.push(nome); return { nome, verde: v, obtido, esperado }; };
  const compila = (fonte, moldura) => { try { new vm.Script(moldura[0] + fonte + moldura[1], { filename: 'corpo.js' }); return 'ok'; } catch (e) { const pos = String(e.stack || '').split('\n').find((l) => l.includes('corpo.js:')); const linha = pos ? Number(pos.split(':')[1]) : 0; const L = (moldura[0] + fonte + moldura[1]).split('\n'); return 'erro:' + String(e.message).slice(0, 40) + ' @' + linha + ' [' + (L[linha - 1] || '').slice(0, 70) + ']'; } };
  const PARES = [FRAGMENTO_OPCOES, FRAGMENTO_BLOCO];
  const portoes = [
    gate('a_base_e_unica', bases.length, 1),
    gate('cada_ancoragem_e_unica_na_base', OPS.map((o) => ocorr(textoBase, o.antes)), OPS.map(() => 1)),
    gate('nenhum_fragmento_tem_crase', PARES.map((f) => f.indexOf('`') < 0), [true, true]),
    gate('os_corpos_injectados_compilam', [
      compila(FRAGMENTO_OPCOES, ['', '']),
      compila(FRAGMENTO_BLOCO, ['(async function(){\n', '\n})']),
      compila(OPS[5].depois.replace(/^ {12}/gm, ''), ['(async function(){\n', '\n})']),
      compila(OPS[6].depois.replace(/^ {12}/gm, ''), ['(async function(){\n', '\n})']),
    ], ['ok', 'ok', 'ok', 'ok']),
    gate('o_derivador_produz_as_nove', deriva(textoBase, OPS).aplicadas.length, OPS.length),
    gate('a_inversao_restaura_os_bytes_da_base', md5(Buffer.from(inverte(deriva(textoBase, OPS).texto, OPS))), md5(Buffer.from(textoBase))),
    gate('uma_ancoragem_repetida_aborta', (() => { try { deriva(textoBase + '\nconst profileRoleOptions = [', OPS); return 'nao-abortou'; } catch (e) { return /ABORTA/.test(String(e.message)) ? 'abortou' : 'outra-causa:' + e.message; } })(), 'abortou'),
    gate('uma_ancoragem_ausente_aborta', (() => { try { deriva(textoBase, [{ nome: 'fantasma', antes: 'nada_assim_no_feixe_xyz', depois: 'x', sonda: 'x' }]); return 'nao-abortou'; } catch (e) { return /ABORTA/.test(String(e.message)) ? 'abortou' : 'outra-causa:' + e.message; } })(), 'abortou'),
    gate('a_inversao_de_um_produto_adulterado_aborta', (() => { const adulterada = [{ ...OPS[0], depois: OPS[0].depois + ' ' }]; const d = deriva(textoBase, adulterada); try { inverte(d.texto, [{ ...OPS[0], depois: OPS[0].depois + '  ' }]); return 'nao-abortou'; } catch (e) { return /ABORTA/.test(String(e.message)) ? 'abortou' : 'outra-causa:' + e.message; } })(), 'abortou'),
    gate('a_inversao_de_um_produto_legitimo_restaura', (() => { const d = deriva(textoBase, OPS); return md5(Buffer.from(inverte(d.texto, OPS))) === md5(Buffer.from(textoBase)); })(), true),
  ];
  console.log('P277_SELFTESTE ' + (portoes.length - falhas.length) + '/' + falhas.length + (falhas.length ? ' falhas=' + falhas.join(',') : ''));
  for (const p of portoes) if (!p.verde) console.log('P277_DETALHE ' + p.nome + ' obtido=' + JSON.stringify(p.obtido) + ' esperado=' + JSON.stringify(p.esperado));
  process.exitCode = falhas.length ? 1 : 0;
  process.exit(process.exitCode);
}

// ---- 5) escrever a candidata ------------------------------------------------------------------------------
if (existsSync(FICHEIRO_PRODUTO) && !REPETE) throw new Error('ABORTA: ' + FICHEIRO_PRODUTO + ' ja existe, o derivador nao se escreve por cima sem --permite-sobrescrever');
const saida = deriva(textoBase, OPS);
const restaurado = inverte(saida.texto, OPS);
if (md5(Buffer.from(restaurado)) !== md5(Buffer.from(textoBase))) throw new Error('ABORTA: a inversao nao restaurou a base, o produto toca em algo fora das operacoes');
mkdirSync(DIR_PRODUTO, { recursive: true });
writeFileSync(FICHEIRO_PRODUTO, saida.texto);
const textoProduto = readFileSync(FICHEIRO_PRODUTO, 'utf8');
const linhasProduto = textoProduto.split('\n');
const linhaDe = (agulha) => { for (let i = 0; i < linhasProduto.length; i++) if (linhasProduto[i].includes(agulha)) return i + 1; return null; };

// ---- 6) portoes sobre o produto relido do disco -----------------------------------------------------------
const falhas = [];
const gate = (nome, obtido, esperado, detalhe) => { const v = JSON.stringify(obtido) === JSON.stringify(esperado); if (!v) falhas.push(nome); return { nome, verde: v, obtido, esperado, detalhe: detalhe || null }; };
const ESCRITA = /from\(\s*'bfr_municipal_access_grants'\s*\)\s*\.\s*(insert|update|upsert|delete)\b/g;
const PALAVRAS = ['bfr_municipal_access_grants', 'bfr_municipalities', 'municipal_role', 'municipality_id', 'granted_by', 'data-profile-municipal', 'data-municipal-area', 'areaOptions', 'updateProfileMunicipal', 'gravaConcessaoMunicipal', 'carregaConcessoesMunicipais', 'municipalRoleOptions', 'AREA-BLOCO-INICIO'];
const MOLDEN = ['const profileRoleOptions = [', 'id="roleManagementPanel"', 'data-profile-role', "rpc('set_profile_role'", 'data-role-management-list'];
const portoes = [
  gate('a_base_e_o_feixe_servido', [bases.length, md5(readFileSync(BASE))], [1, MD5_AR], { base: BASE.slice(REPO.length + 1), diario: 'evidence/' + F_P249 }),
  gate('as_nove_operacoes_foram_aplicadas', saida.aplicadas.length, OPS.length, { operacoes: saida.aplicadas }),
  gate('a_inversao_restaurou_a_base_antes_de_escrever', [md5(Buffer.from(restaurado))], [md5(Buffer.from(textoBase))], { bytes_base: Buffer.byteLength(textoBase), bytes_produto: Buffer.byteLength(saida.texto) }),
  gate('o_produto_no_disco_e_o_mesmo_buffer', [md5(readFileSync(FICHEIRO_PRODUTO))], [md5(Buffer.from(saida.texto))], { ficheiro: FICHEIRO_PRODUTO.slice(REPO.length + 1) }),
  gate('as_nove_sondas_tem_linha_no_produto', OPS.map((o) => (linhaDe(o.sonda) || 0) > 0), OPS.map(() => true), { linhas: Object.fromEntries(OPS.map((o) => [o.nome, linhaDe(o.sonda)])) }),
  gate('os_quatro_caminhos_da_mesa_de_concessoes_aparecem_no_produto', (textoProduto.match(ESCRITA) || []).length, 3, { nota: 'insert de concessao, update de alteracao, update de revogacao', no_feixe_anterior: 0 }),
  gate('a_lista_de_municipios_e_lida_uma_vez', contaPalavra(textoProduto, "from('bfr_municipalities')"), 1, { linha: linhaDe("from('bfr_municipalities')") }),
  gate('os_dois_seletores_novos_existem', [contaPalavra(textoProduto, 'data-municipal-area'), contaPalavra(textoProduto, 'data-profile-municipal') > 1], [2, true], { no_formulario_e_na_funcao: linhaDe('data-municipal-area'), por_linha: linhaDe('data-profile-municipal') }),
  gate('as_palavras_novas_sao_contadas_no_produto_e_impressas', PALAVRAS.map((p) => contaPalavra(textoProduto, p) > 0), PALAVRAS.map(() => true), { por_palavra: Object.fromEntries(PALAVRAS.map((p) => [p, contaPalavra(textoProduto, p)])) }),
  gate('o_molde_de_cargo_continha_inteiro_no_produto', MOLDEN.map((a) => contaPalavra(textoProduto, a)), MOLDEN.map((a) => contaPalavra(textoBase, a)), { por_ancoragem: Object.fromEntries(MOLDEN.map((a) => [a, [contaPalavra(textoBase, a), contaPalavra(textoProduto, a)]])) }),
  gate('nenhum_fragmento_injectado_tem_crase', [FRAGMENTO_OPCOES, FRAGMENTO_BLOCO].map((f) => f.indexOf('`') < 0), [true, true], { motivo: 'o produto das linhas 9053 e 9067 vive dentro dum template literal, uma crase fecha o literal' }),
  gate('o_bloco_de_funcoes_compila', (() => { try { new vm.Script('(async function(){\n' + FRAGMENTO_BLOCO.replace(/^\/\/#AREA-BLOCO-INICIO\n?/, '').replace(/\n?\/\/#AREA-BLOCO-FIM$/, '') + '\n})'); return 'ok'; } catch (e) { return 'erro:' + String(e.message).slice(0, 80); } })(), 'ok', { nota: 'declarações e corpos de função compilados, nunca executados' }),
  gate('o_produto_ganhou_linhas_sem_perder_a_estrutura', [linhasProduto.length > linhasBase.length, linhasProduto[0] === linhasBase[0], linhasProduto[linhasProduto.length - 1] === linhasBase[linhasBase.length - 1]], [true, true, true], { linhas_base: linhasBase.length, linhas_produto: linhasProduto.length, ganho: linhasProduto.length - linhasBase.length }),
];
const eu = readFileSync(new URL(import.meta.url), 'utf8');
const registo = {
  tipo: 'candidata_area_do_email',
  peca: 'scripts/p277-derivador-da-v149-area-do-email.mjs',
  veredito: falhas.length ? 'P277_V149_VERMELHO ' + falhas.length + '/' + portoes.length + ' falhas=' + falhas.join(',') : 'P277_V149_DERIVADA ' + portoes.length + '/0',
  pedido_do_dono: 'colocar no aplicativo a opcao de marcar que um email e de uma area, igual ao seletor de cargo',
  base: { ficheiro: BASE.slice(REPO.length + 1), md5: md5(readFileSync(BASE)), bytes: Buffer.byteLength(textoBase), linhas: linhasBase.length, diario: 'evidence/' + F_P249 },
  produto: { ficheiro: FICHEIRO_PRODUTO.slice(REPO.length + 1), md5: md5(readFileSync(FICHEIRO_PRODUTO)), bytes: Buffer.byteLength(readFileSync(FICHEIRO_PRODUTO)), linhas: linhasProduto.length },
  operacoes: OPS.map((o) => ({ nome: o.nome, ocorrencias_da_ancoragem_na_base: 1, linha_no_produto: linhaDe(o.sonda) })),
  contagens_no_produto: Object.fromEntries(PALAVRAS.map((p) => [p, contaPalavra(textoProduto, p)])),
  molde_preservado: Object.fromEntries(MOLDEN.map((a) => [a, [contaPalavra(textoBase, a), contaPalavra(textoProduto, a)]])),
  o_que_prova: 'a candidata existe em disco com o seletor de area no formulario de pre-cadastro e em cada linha da lista de contas, com um insert, dois updates e um select na mesa das concessoes, e que nada mais no feixe mudou: desfazer as nove operacoes restaura byte a byte a base que tem o md5 do ar',
  o_que_NAO_prova: 'que a pagina renderiza (nenhum browser correu contra a candidata), que a concessao escreve mesmo no banco (esta peca nao faz nenhuma chamada de leitura nem de escrita), que o painel aparece para quem nao e administrador de plataforma, que um email sem conta pode ser marcado - o banco nao tem gatilho em profiles para isso, e a tela diz',
  o_que_este_verde_nao_autoriza: ['publicar', 'deploy', 'aplicar DDL', 'escrever no banco', 'mint ou rotacao de credenciais', 'git push'],
  instrumento: { ficheiro: 'scripts/p277-derivador-da-v149-area-do-email.mjs', emissor_bytes: Buffer.byteLength(eu), emissor_md5: md5(Buffer.from(eu)) },
  sufixo: SUF || null,
  consultas_de_leitura: 0,
  chamadas_de_escrita: 0,
  portoes,
  vermelhos: falhas,
  em: new Date().toISOString(),
};
const OUT = REPO + '/evidence/p277-v149-area-do-email-' + SUF + '.json';
if (existsSync(OUT)) throw new Error('ABORTA: ' + OUT + ' ja existe, de um P277_SUF novo');
writeFileSync(OUT, JSON.stringify(registo, null, 2));
console.log(registo.veredito + ' · registro=' + OUT.slice(REPO.length + 1) + ' base=' + registo.base.md5.slice(0, 8) + ' produto=' + registo.produto.md5.slice(0, 8) + ' bytes=' + registo.produto.bytes + ' linhas=' + registo.produto.linhas);
if (falhas.length) process.exitCode = 1;
