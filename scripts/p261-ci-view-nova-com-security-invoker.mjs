// PEN-23 CI — pega de processo que obriga uma vista NOVA a nascer com a opcao security_invoker.
//
// O que ja existia: o `scripts/fin2-higiene-rm62.mjs` mede o catalogo vivo (a sua porta chama-se
// `pen23_nenhuma_view_sem_security_invoker`, lida do fonte desta pega) e o `scripts/p228-ci-funcao-nova-sem-execute-anon.mjs`
// mede a familia irma das funcoes entre duas corridas. Nenhuma pega do repo julgava as PAGINAS, e e isso que a
// linha PEN-23 reclama no ledger: «nada no CI obriga uma view nova a nascer com a opcao, e por isso esta linha nao
// se fecha com um verde de censo». Esta pega varre os `.sql` do repo, extrai cada `CREATE VIEW` e confere-o com o
// catalogo vivo e com o estado-antes registado nos censos de 12/11 e 16/11.
//
// So leitura: nenhuma chamada de escrita sai daqui, e o contador `escritasTentadas` prova-o no registo.
//
// Uso: node scripts/p261-ci-view-nova-com-security-invoker.mjs
//      P261_SUF=smNNNx node scripts/p261-ci-view-nova-com-security-invoker.mjs
import { existsSync, readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { DIR, HOST, sql } from 'file:///C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta/scripts/c2-lib.mjs';

const REPO = DIR;
const SUF = process.env.P261_SUF ? '-' + process.env.P261_SUF : '';
const OUT = REPO + '/evidence/p261-ci-view-nova-com-security-invoker' + SUF + '.json';
const CAMINHO_FIN2 = REPO + '/scripts/fin2-higiene-rm62.mjs';
const CAMINHO_P228 = REPO + '/scripts/p228-ci-funcao-nova-sem-execute-anon.mjs';
const CAMINHO_RM14 = REPO + '/evidence/rm14-censo-views.json';
const CAMINHO_AE1 = REPO + '/evidence/ae1-vistas-preflight-16-11.json';
const ASPA = String.fromCharCode(39);
// As pastas varridas sao as que contem paginas de DDL escritas por este ciclo; `evidence/` fica fora porque
// guarda capturas de corridas, nao paginas para aplicar. Medido nesta volta: 80 ficheiros .sql varridos.
const EXCLUIDOS = ['node_modules', '.git', 'evidence', 'dist', 'build', 'backup', '.wrangler'];
// O pin de paginas que introduzem uma vista sem a opcao na propria pagina. Cada entrada e re-medida no portao 3:
// se a pagina deixar de existir, deixar de introduzir vista, ou passar a declarar a opcao, o pin envelheceu e a
// pega rebate vermelha. Nada aqui e uma lista lembrada: e a unica saida da varredura de 01/12, medida no registo.
const PIN_SEM_OPCAO_NA_PAGINA = [
  { pagina: 'scripts/sm4-ddl-municipal-candidata.sql',
    motivo: 'pagina aplicada 18/11; a opcao foi devolvida por outra pagina (scripts/sm23-ddl-view-funcoes-candidata.sql) e o ledger nomeia-a' },
];

const md5 = (buf) => createHash('md5').update(buf).digest('hex');
// Face medida em 01/12: um `process.exit()` logo depois dum `fetch` rebate no Windows em
// "Assertion failed: !(handle->flags & UV_HANDLE_CLOSING)" e devolve 127 em vez do codigo assinado.
// Para uma pega de CI isso e o pior dos defeitos: o veredicto passa a ser o do transporte. A saida e
// natural - so se fixa `process.exitCode` - e a prova do veredicto se le do registo e da linha
// impressa, nunca do codigo de saida do processo.
const terminar = (codigo) => { process.exitCode = codigo; };
const lida = (caminho) => {
  if (!existsSync(caminho)) throw new Error('ABORTA: ficheiro ausente, a pega nao corre sem a sua premissa -- ' + caminho);
  const buf = readFileSync(caminho);
  return { texto: buf.toString('utf8'), bytes: buf.length, md5: md5(buf) };
};
const eu = lida(REPO + '/scripts/p261-ci-view-nova-com-security-invoker.mjs');
const normal = (s) => String(s).replace(/\s+/g, ' ').trim();
const unicos = (a) => Array.from(new Set(a.map(String))).sort();

// --- leitores puros, todos provados em fixture com o positivo e o negativo na mesma corrida ---
// Um `--` dentro de um literal de string nao abre comentario, e um comentario que cite CREATE VIEW nao pode
// contar como introducao de vista: as duas faces aconteceram no repo (a linha 9 do ae2 e um comentario).
const semComentarios = (texto) => {
  const t = String(texto);
  let saida = '';
  let dentro = false;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (ch === ASPA) { dentro = !dentro; saida += ch; continue; }
    if (!dentro && ch === '-' && t[i + 1] === '-') { while (i < t.length && t[i] !== String.fromCharCode(10)) i++; saida += String.fromCharCode(10); continue; }
    saida += ch;
  }
  if (dentro) throw new Error('ABORTA: literal de string sem fecho, o leitor de comentarios nao pode decidir o que e codigo');
  return saida;
};
const RE_VIEW = /CREATE\s+(?:OR\s+REPLACE\s+)?(MATERIALIZED\s+)?VIEW\s+(?:[A-Za-z_][A-Za-z0-9_]*\s*\.\s*)?([A-Za-z_][A-Za-z0-9_]*)/gi;
const viewsIntroduzidas = (texto) => {
  const t = semComentarios(texto);
  const s = [];
  RE_VIEW.lastIndex = 0;
  let m;
  while ((m = RE_VIEW.exec(t))) s.push({ nome: m[2], materializada: m[1] !== undefined, idx: m.index });
  return s;
};
// A opcao inline mora entre o nome da vista e o AS que abre a consulta; procurar para la do AS apanharia um
// apelido de coluna. A janela e cortada no primeiro AS depois do nome.
const opcaoInline = (limpo, desde) => {
  const resto = limpo.slice(desde);
  const iAs = resto.search(/\sAS\s/i);
  const janela = iAs === -1 ? resto.slice(0, 400) : resto.slice(0, iAs);
  const m = /WITH\s*\(([^)]*)\)/i.exec(janela);
  if (!m) return null;
  const o = /security_invoker\s*=\s*([A-Za-z0-9_]+)/i.exec(m[1]);
  return o ? o[1].toLowerCase() : 'outra-opcao';
};
const regexAlter = (nome, verbo) => new RegExp('ALTER\\s+VIEW\\s+(?:[A-Za-z_][A-Za-z0-9_]*\\s*\\.\\s*)?' + nome + '\\s+' + verbo + '\\s*\\(\\s*security_invoker\\s*(?:=\\s*([A-Za-z0-9_]+))?\\s*\\)', 'i');
const alterSet = (limpo, nome) => { const m = regexAlter(nome, 'SET').exec(limpo); return m ? String(m[1]).toLowerCase() : null; };
const alterReset = (limpo, nome) => regexAlter(nome, 'RESET').test(limpo);
const ehReversao = (rel) => /reversao|rollback|devolucao|desfazer/i.test(rel);
// Uma reversao so e fiel se devolver o estado-antes por escrito. Um `CREATE OR REPLACE VIEW` sem a clausula
// WITH nao limpa o que ja esta no catalogo - as reloptions sobrevivem ao REPLACE - entao omitir a clausula
// tambem e infiel, nao apenas escreve-la a false. A classe que ja tinha a opcao de fabrica nao e julgada por
// esta regra, porque para ela o estado-antes nao e a ausencia da opcao.
const reversaoInfiel = (r, classe) => {
  if (classe !== 'sem-opcao-registada') return false;
  const devolvePorEscritoErrado = r.inline === 'false' || r.alter_set === 'false';
  return devolvePorEscritoErrado || !r.alter_reset;
};

const varreSql = () => {
  const achados = [];
  const anda = (dir, profundidade) => {
    let itens;
    try { itens = readdirSync(dir, { withFileTypes: true }); } catch (e) { throw new Error('ABORTA: diretorio ilegivel -- ' + dir + ' :: ' + String(e.message).slice(0, 80)); }
    for (const it of itens) {
      if (EXCLUIDOS.indexOf(it.name) !== -1) continue;
      const p = dir + '/' + it.name;
      if (it.isDirectory()) { if (profundidade < 3) anda(p, profundidade + 1); continue; }
      if (it.name.endsWith('.sql')) achados.push(p);
    }
  };
  anda(REPO, 0);
  return achados.map((c) => c.slice(REPO.length + 1)).sort();
};

const analisaPagina = (rel) => {
  let limpo;
  try { limpo = semComentarios(readFileSync(REPO + '/' + rel, 'utf8')); }
  catch (e) { throw new Error('ABORTA: o leitor de comentarios nao le ' + rel + ' :: ' + String(e.message)); }
  return viewsIntroduzidas(limpo).map((v) => {
    const inline = opcaoInline(limpo, v.idx);
    const set = alterSet(limpo, v.nome);
    return { pagina: rel, vista: v.nome, materializada: v.materializada, reversao: ehReversao(rel),
      inline, alter_set: set, alter_reset: alterReset(limpo, v.nome),
      opcao_na_pagina: inline === 'true' || set === 'true' };
  });
};

// --- estado-antes lido dos censos, com as chaves lidas do disco e nao dactilografadas ---
const rm14 = lida(CAMINHO_RM14);
const reg14 = JSON.parse(rm14.texto);
const ae1 = lida(CAMINHO_AE1);
const regAe1 = JSON.parse(ae1.texto);
if (!Array.isArray(reg14.linhas) || !Array.isArray(regAe1.vistas)) throw new Error('ABORTA: os censos de premissa nao tem as listas que esta pega espera');
const estadoAntes = {};
const grafiasDoEstadoAntes = [];
const juntaGrafia = (nome, modo) => { if (estadoAntes[nome] === undefined) estadoAntes[nome] = modo; else if (estadoAntes[nome] !== modo) grafiasDoEstadoAntes.push(nome + '=' + estadoAntes[nome] + ' vs ' + modo); };
for (const l of reg14.linhas) juntaGrafia(String(l.nome), String(l.modo));
for (const l of regAe1.vistas) juntaGrafia(String(l.relname), String(l.modo));
// A classe se decide por uma palavra do vocabulario ASCII (`invoker`) e nao pela grafia do registo: os dois censos
// escrevem a mesma classe de formas diferentes - `sem-opcao` no ae1 e a mesma palavra com a til no rm14, medido no
// passo `modos_distintos` do portao 2. Uma agulha dactilografada com o acento nao casaria as cinco linhas do ae1 e
// o portao das reversoes passaria verde sem julgar nada.
const classeDeModo = (m) => (/invoker/i.test(String(m)) ? 'com-opcao-de-fabrica' : 'sem-opcao-registada');
const classeAntes = (nome) => (estadoAntes[nome] === undefined ? null : classeDeModo(estadoAntes[nome]));

let leituras = 0;
let escritas = 0;
const soSelect = (q) => /^\s*(select|with)\b/i.test(String(q));
const vivo = async (q) => { leituras++; if (!soSelect(q)) escritas++; return sql(q); };

const portoes = [];
const fixtures = [];
const g = (nome, verde, detalhe) => {
  if (verde === undefined || verde === null) throw new Error('ABORTA: portao sem veredicto: ' + nome);
  if (detalhe === undefined || detalhe === null) throw new Error('ABORTA: portao sem causa detalhada: ' + nome);
  portoes.push({ nome, verde: !!verde, detalhe });
};
const fx = (nome, dispara, naoDispara) => fixtures.push({ nome, dispara: !!dispara, nao_dispara: !!naoDispara });

// --- 1 os leitores provam-se em execucao, com as duas caras na mesma corrida ---
const AMOSTRA_INLINE = "CREATE OR REPLACE VIEW public.v_x\nWITH (security_invoker = true) AS\n  SELECT 1;";
fx('views_introduzidas_le_a_vista_inline', (() => { const a = viewsIntroduzidas(AMOSTRA_INLINE); return a.length === 1 && a[0].nome === 'v_x' && opcaoInline(semComentarios(AMOSTRA_INLINE), a[0].idx) === 'true'; })(),
  viewsIntroduzidas('-- CREATE OR REPLACE VIEW public.v_y\nWITH (security_invoker = true) AS\n  SELECT 1;').length === 0);
fx('o_comentario_nao_introduz_vista_e_o_dois_tracos_dentro_de_um_literal_nao_engole_a_frase',
  viewsIntroduzidas('-- CREATE VIEW public.v_z AS SELECT 1;\nCREATE VIEW public.v_w AS SELECT ' + ASPA + 'a -- b' + ASPA + ';').map((v) => v.nome).join(',') === 'v_w',
  viewsIntroduzidas("CREATE VIEW public.v_ok AS SELECT " + ASPA + "x -- y" + ASPA + " FROM t;").length === 1);
fx('o_alter_view_set_e_visto_como_opcao_da_pagina',
    alterSet(semComentarios('CREATE VIEW public.v_x AS SELECT 1;\nALTER VIEW public.v_x SET (security_invoker = true);'), 'v_x') === 'true',
    alterSet(semComentarios('CREATE VIEW public.v_x AS SELECT 1;'), 'v_x') === null);
fx('o_alter_view_nao_confunde_um_nome_que_comeca_igual',
    alterSet(semComentarios('ALTER VIEW public.v_x_other SET (security_invoker = true);'), 'v_x') === null,
    alterSet(semComentarios('ALTER VIEW public.v_x SET (security_invoker = false);'), 'v_x') === 'false');
fx('o_reset_e_uma_forma_e_nao_a_mesma_que_o_set',
    alterReset(semComentarios('ALTER VIEW public.v_x RESET (security_invoker);'), 'v_x') === true,
    alterReset(semComentarios('ALTER VIEW public.v_x SET (security_invoker = true);'), 'v_x') === false);
fx('a_materializada_e_classe_a_parte_e_nao_counta_como_view_comum',
    viewsIntroduzidas('CREATE MATERIALIZED VIEW public.m_x AS SELECT 1;').length === 1 && viewsIntroduzidas('CREATE MATERIALIZED VIEW public.m_x AS SELECT 1;')[0].materializada === true,
    viewsIntroduzidas('CREATE MATERIALIZED VIEW public.m_x AS SELECT 1;').filter((v) => !v.materializada).length === 0);
fx('a_janela_da_opcao_corta_no_as_e_nao_num_apelido_de_coluna',
    opcaoInline(semComentarios('CREATE VIEW public.v_x AS SELECT s.id AS security_invoker_de_coluna FROM t;'), 0) === null,
    opcaoInline(semComentarios('CREATE VIEW public.v_x WITH (security_invoker=false) AS SELECT 1;'), 0) === 'false');
fx('o_cindidor_de_comentarios_rebenta_alto_num_literal_sem_fecho',
    (() => { try { semComentarios('SELECT ' + ASPA + 'a; -- b'); return false; } catch (e) { return /ABORTA/.test(String(e.message)); } })(),
    semComentarios('SELECT ' + ASPA + 'a' + ASPA + ';').length > 0);
fx('eh_reversao_reconhece_o_nome_da_pagina', ehReversao('scripts/ae2-vistas-reversao-16-11.sql') === true && ehReversao('sql/c2r-42p17-rollback.sql') === true,
    ehReversao('scripts/ae2-vistas-aplicacao-16-11.sql') === false);
// as duas grafias do mesmo registo tem de cair na mesma classe, senao o portao das reversoes e um ramo morto
const GRAFIA_COM_ACENTO = 'sem-op' + String.fromCharCode(227) + 'o';
fx('o_classificador_de_estado_antes_nao_depende_da_grafia_do_registo',
    classeDeModo(GRAFIA_COM_ACENTO) === classeDeModo('sem-opcao') && classeDeModo(GRAFIA_COM_ACENTO) === 'sem-opcao-registada',
    classeDeModo('invoker') === 'com-opcao-de-fabrica');

fx('a_regra_da_reversao_fiel_morde_o_SET_false_e_tambem_a_pagina_que_omite_a_clausula_sem_RESET',
  reversaoInfiel({ inline: 'false', alter_set: null, alter_reset: false }, 'sem-opcao-registada') === true &&
  reversaoInfiel({ inline: null, alter_set: null, alter_reset: false }, 'sem-opcao-registada') === true,
  reversaoInfiel({ inline: null, alter_set: null, alter_reset: true }, 'sem-opcao-registada') === false &&
  reversaoInfiel({ inline: 'false', alter_set: null, alter_reset: false }, 'com-opcao-de-fabrica') === false);

// --- 2 a varredura do disco ---
const paginas = varreSql();
const registos = [];
for (const p of paginas) for (const r of analisaPagina(p)) registos.push(r);
const introducoes = registos.filter((r) => !r.reversao);
const materiais = registos.filter((r) => r.materializada);
const ofensoras = unicos(introducoes.filter((r) => !r.opcao_na_pagina).map((r) => r.pagina));
const nomesPagina = unicos(registos.map((r) => r.vista));
g('as_paginas_varridas_sao_as_lidas_do_disco_e_a_contagem_e_do_instante',
  paginas.length > 0 && unicos(paginas).length === paginas.length && PIN_SEM_OPCAO_NA_PAGINA.every((b) => paginas.indexOf(b.pagina) !== -1),
  { paginas_varridas: paginas.length, paginas_com_vista: unicos(registos.map((r) => r.pagina)), exclusoes: EXCLUIDOS,
    profundidade_maxima: 3, origem: 'readdirSync a partir de ' + REPO.slice(0, 8) });

g('nenhuma_pagina_nova_introduz_view_sem_a_opcao_na_mesma_pagina',
  ofensoras.filter((p) => PIN_SEM_OPCAO_NA_PAGINA.map((b) => b.pagina).indexOf(p) === -1).length === 0,
  { ofensoras_medidas: ofensoras, pin: PIN_SEM_OPCAO_NA_PAGINA.map((b) => b.pagina),
    novas_fora_do_pin: ofensoras.filter((p) => PIN_SEM_OPCAO_NA_PAGINA.map((b) => b.pagina).indexOf(p) === -1),
    motivo_do_pin: PIN_SEM_OPCAO_NA_PAGINA.map((b) => b.pagina + ' :: ' + b.motivo) });

const pinVelho = PIN_SEM_OPCAO_NA_PAGINA.filter((b) => {
  const rs = registos.filter((r) => r.pagina === b.pagina);
  return rs.length === 0 || rs.every((r) => r.opcao_na_pagina);
}).map((b) => b.pagina);
g('o_pin_e_a_lista_medida_e_cada_entrada_continua_na_classe_que_a_motivou',
  pinVelho.length === 0 && PIN_SEM_OPCAO_NA_PAGINA.length > 0,
  { entradas: PIN_SEM_OPCAO_NA_PAGINA.length, envelhecidas: pinVelho, por_pagina: PIN_SEM_OPCAO_NA_PAGINA.map((b) => b.pagina + '=' + registos.filter((r) => r.pagina === b.pagina).map((r) => r.vista + ':' + (r.opcao_na_pagina ? 'com-opcao' : 'sem-opcao')).join(',')) });

const falsaEmAplicacao = introducoes.filter((r) => r.inline === 'false' || r.alter_set === 'false').map((r) => r.pagina + '::' + r.vista);
g('nenhuma_pagina_de_aplicacao_escreve_a_opcao_a_false', falsaEmAplicacao.length === 0,
  { medidas: introducoes.map((r) => r.pagina + '::' + r.vista + '=inline:' + r.inline + '/alter_set:' + r.alter_set), falsas: falsaEmAplicacao });

const reversoes = registos.filter((r) => r.reversao);
const infieis = reversoes.filter((r) => reversaoInfiel(r, classeAntes(r.vista))).map((r) => ({
  pagina: r.pagina, vista: r.vista, estado_antes: String(estadoAntes[r.vista]), classe_antes: String(classeAntes(r.vista)),
  forma: r.inline === 'false' ? 'inline_with_false' : r.alter_set === 'false' ? 'alter_set_false' : 'sem_reset',
  fiel: 'ALTER VIEW ... RESET (security_invoker)',
}));
g('as_paginas_de_reversao_devolvem_a_opcao_pela_forma_do_estado_antes', infieis.length === 0,
  { reversoes_medidas: reversoes.map((r) => r.pagina + '::' + r.vista + '=inline:' + r.inline + '/reset:' + r.alter_reset + '/classe_antes:' + String(classeAntes(r.vista))),
    reversoes_na_classe_que_exige_RESET: reversoes.filter((r) => classeAntes(r.vista) === 'sem-opcao-registada').map((r) => r.pagina + '::' + r.vista),
    classe_nao_julgada: reversoes.filter((r) => classeAntes(r.vista) === 'com-opcao-de-fabrica').map((r) => r.pagina + '::' + r.vista),
    infieis: infieis,
    origem_do_estado_antes: { rm14: CAMINHO_RM14.slice(REPO.length + 1) + ' ' + rm14.bytes + '/' + rm14.md5.slice(0, 12), ae1: CAMINHO_AE1.slice(REPO.length + 1) + ' ' + ae1.bytes + '/' + ae1.md5.slice(0, 12) },
    regra: 'reloptions NULL antes -> RESET; SET (security_invoker = false) deixa {security_invoker=false} escrito no catalogo, que e o precedente nomeado em scripts/sm23-ddl-view-funcoes-reversao.sql' });

// --- 3 o catalogo vivo, re-medido nesta corrida ---
const vistasVivas = await vivo("select c.relname as nome, c.relkind as especie, pg_get_userbyid(c.relowner) as dono, coalesce(array_to_string(c.reloptions, ','), '<null>') as reloptions, ('security_invoker' = any (c.reloptions)) as tem_a_opcao_escrita, coalesce((c.reloptions @> array['security_invoker=true']::text[]), false) as com_opcao from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind in ('v','m') order by c.relname");
const nomesVivos = vistasVivas.map((v) => String(v.nome));
const comunsVivas = vistasVivas.filter((v) => String(v.especie) === 'v');
const materiasVivas = vistasVivas.filter((v) => String(v.especie) === 'm');
const semOpcaoVivas = comunsVivas.filter((v) => String(v.com_opcao) !== 'true').map((v) => String(v.nome) + '(' + String(v.reloptions) + ')');
const vivasPorNome = Object.fromEntries(vistasVivas.map((v) => [String(v.nome), String(v.especie) + ' ' + String(v.reloptions)]));
const orfasDePagina = nomesVivos.filter((n) => nomesPagina.indexOf(n) === -1);
const nomesDePaginaForaDoCatalogo = nomesPagina.filter((n) => nomesVivos.indexOf(n) === -1);
g('nenhuma_view_viva_corre_sem_a_opcao', comunsVivas.length > 0 && semOpcaoVivas.length === 0,
  { vistas_comuns_vivas: comunsVivas.length, vistas_materializadas_vivas: materiasVivas.length, vistas_na_tabela: vistasVivas.length,
    sem_opcao: semOpcaoVivas, reloptions: vistasVivas.map((v) => String(v.nome) + '=' + String(v.reloptions)),
    nota: 'apenas a especie v e julgada, porque uma vista materializada nao aceita a opcao' });
g('nenhum_nome_do_censo_de_12_11_sumiu_do_catalogo',
  reg14.linhas.every((l) => nomesVivos.indexOf(String(l.nome)) !== -1) && Number(reg14.total_vistas) === reg14.linhas.length,
  { baseline: reg14.linhas.map((l) => String(l.nome)), sumidos: reg14.linhas.map((l) => String(l.nome)).filter((n) => nomesVivos.indexOf(n) === -1),
    total_vistas_declarado: reg14.linhas.length ? reg14.total_vistas : '<ausente>', linhas: reg14.linhas.length, so_no_vivo: orfasDePagina });
const modosLidos = unicos(Object.values(estadoAntes));
const classesLidas = unicos(modosLidos.map(classeDeModo));
const semOpcaoRegistada = Object.keys(estadoAntes).filter((n) => classeAntes(n) === 'sem-opcao-registada');
const comOpcaoDeFabrica = Object.keys(estadoAntes).filter((n) => classeAntes(n) === 'com-opcao-de-fabrica');
g('o_vocabulario_do_estado_antes_enche_as_duas_classes_e_as_duas_grafias_sao_nomeadas',
  classesLidas.length === 2 && semOpcaoRegistada.length > 0 && comOpcaoDeFabrica.length > 0,
  { modos_distintos: modosLidos, classes_atingidas: classesLidas, grafias_divergentes_do_mesmo_nome: grafiasDoEstadoAntes,
    sem_opcao_registada: semOpcaoRegistada, com_opcao_de_fabrica: comOpcaoDeFabrica,
    nota: 'rm14 escreve a classe com a letra acentuada e ae1 escreve a mesma classe em ASCII; a pega julga pela palavra invoker para que as duas grafias caiam na mesma classe' });
const semCensoDePremissa = nomesVivos.filter((n) => estadoAntes[n] === undefined);
const nomesRm14 = new Set(reg14.linhas.map((l) => String(l.nome)));
const nomesAe1 = new Set(regAe1.vistas.map((l) => String(l.relname)));
const fontePorNome = (n) => (nomesRm14.has(n) ? CAMINHO_RM14.slice(REPO.length + 1) : nomesAe1.has(n) ? CAMINHO_AE1.slice(REPO.length + 1) : null);
g('o_estado_antes_de_toda_reversao_medida_se_resolve_numa_fonte_nomeada',
  reversoes.every((r) => fontePorNome(r.vista) !== null),
  { reversoes: reversoes.map((r) => r.pagina + '::' + r.vista), fontes: unicos(reversoes.map((r) => String(fontePorNome(r.vista)))),
    sem_fonte: reversoes.filter((r) => fontePorNome(r.vista) === null).map((r) => r.pagina + '::' + r.vista) });
g('toda_view_viva_sem_censo_de_premissa_e_introduzida_por_uma_pagina_do_repo',
  semCensoDePremissa.every((n) => nomesPagina.indexOf(n) !== -1),
  { sem_censo_de_premissa: semCensoDePremissa, introduzidas_por_pagina: semCensoDePremissa.filter((n) => nomesPagina.indexOf(n) !== -1),
    nem_censo_nem_pagina: semCensoDePremissa.filter((n) => nomesPagina.indexOf(n) === -1),
    nota: 'para bfr_municipal_school_stats o estado-antes se le da pagina que a criou (scripts/sm4-ddl-municipal-candidata.sql nao declara a opcao) e nao dum censo; uma vista nacida no console sem censo nem pagina rebate aqui' });
g('toda_view_introduzida_por_pagina_existe_no_catalogo_vivo', nomesDePaginaForaDoCatalogo.length === 0,
  { nomes_de_pagina: nomesPagina, fora_do_catalogo: nomesDePaginaForaDoCatalogo,
    classe_legitima_reportada: 'vistas vivas sem pagina no repo (' + orfasDePagina.length + '): ' + orfasDePagina.join(',') + ' -- criadas fora do repo, nao e falta desta pega' });
g('a_classe_de_view_materializada_e_impressa_e_a_especie_nao_se_perde_na_contagem',
  comunsVivas.length + materiasVivas.length === vistasVivas.length,
  { materializadas_em_paginas: materiais.map((m) => m.pagina + '::' + m.vista),
    materializadas_vivas: materiasVivas.map((v) => String(v.nome) + '=' + String(v.reloptions)),
    especie_fora_de_v_e_m: vistasVivas.filter((v) => ['v', 'm'].indexOf(String(v.especie)) === -1).map((v) => String(v.nome) + ':' + String(v.especie)),
    nota: 'uma vista materializada nao admite security_invoker; se alguma pagina vier a criar uma, sai aqui nomeada em vez de passar como vista comum' });

// --- 4 proveniencia das pecas irmas, lidas do fonte ---
const fin2Texto = lida(CAMINHO_FIN2).texto;
const p228Texto = lida(CAMINHO_P228).texto;
const portaFin2 = /pen23_nenhuma_view_sem_security_invoker/.test(fin2Texto);
const saidaP228 = /P228_CI_VERDE/.test(p228Texto);
g('as_pecas_irmas_existem_e_as_chaves_que_esta_peca_cita_saem_do_fonte', portaFin2 && saidaP228,
  { fin2: CAMINHO_FIN2.slice(REPO.length + 1), porta_no_fin2: portaFin2, p228: CAMINHO_P228.slice(REPO.length + 1), veredicto_no_p228: saidaP228,
    eixo_que_esta_peca_acrescenta: 'as PAGINAS de DDL, que o fin2 nao varre e o p228 so julga para funcoes' });

// --- 5 varredura de pessoal em tudo o que esta pega le ---
const PADROES_DE_PESSOAL = [/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/, /\b\d{11}\b/,
  /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/, /(?:password|senha|apikey|api_key)\s*[:=]\s*['"][^'"]{6,}['"]/i];
const contaPessoal = (t) => PADROES_DE_PESSOAL.map((p) => (String(t).match(new RegExp(p.source, 'g')) || []).length).reduce((a, b) => a + b, 0);
const paginasComVista = unicos(registos.map((r) => r.pagina));
const achados = { esta_peca: contaPessoal(eu.texto), rm14: contaPessoal(rm14.texto), ae1: contaPessoal(ae1.texto),
  paginas_com_vista: paginasComVista.reduce((a, p) => a + contaPessoal(readFileSync(REPO + '/' + p, 'utf8')), 0),
  catalogo_vivo: contaPessoal(JSON.stringify(vistasVivas)) };
g('nenhum_dado_pessoal_nada_que_esta_peca_le', achados.esta_peca === 0 && achados.rm14 === 0 && achados.ae1 === 0 && achados.paginas_com_vista === 0 && achados.catalogo_vivo === 0,
  { por_documento: achados, padroes_contados: PADROES_DE_PESSOAL.length,
    feixe_nao_varrido: 'o bundle do produtivo e as paginas sem CREATE VIEW nao passam por aqui' });

const semDuasCaras = fixtures.filter((f) => !f.dispara || !f.nao_dispara).map((f) => f.nome);
g('cada_fixture_tem_positivo_e_negativo_na_mesma_corrida', semDuasCaras.length === 0 && fixtures.length > 0,
  { fixtures: fixtures.length, sem_as_duas_caras: semDuasCaras });

g('esta_peca_nao_escreve_no_banco', escritas === 0 && leituras > 0, { chamadas_de_escrita: escritas, consultas_de_leitura: leituras, host_prefixo: String(HOST).slice(0, 8) });

const vermelhos = portoes.filter((p) => !p.verde).map((p) => p.nome);
const verde = vermelhos.length === 0;
const saida = {
  em: new Date().toISOString(),
  instrumento: 'scripts/p261-ci-view-nova-com-security-invoker.mjs',
  emissor_bytes: eu.bytes, emissor_md5: eu.md5,
  sufixo: SUF || '<sem sufixo>',
  escrita_no_banco: escritas === 0 ? 'nenhuma' : 'tentadas', chamadas_de_escrita: escritas, consultas_de_leitura: leituras,
  premissa: { rm14: CAMINHO_RM14.slice(REPO.length + 1) + ' ' + rm14.bytes + '/' + rm14.md5.slice(0, 12) + ' em ' + String(reg14.em),
    ae1: CAMINHO_AE1.slice(REPO.length + 1) + ' ' + ae1.bytes + '/' + ae1.md5.slice(0, 12) + ' em ' + String(regAe1.em),
    fin2: CAMINHO_FIN2.slice(REPO.length + 1), p228: CAMINHO_P228.slice(REPO.length + 1) },
  varredura: { paginas: paginas.length, com_vista: paginasComVista, introducoes: introducoes.map((r) => r.pagina + '::' + r.vista + '=' + (r.opcao_na_pagina ? 'com-opcao' : 'SEM-opcao') + '/inline:' + r.inline + '/alter_set:' + r.alter_set),
    reversoes: reversoes.map((r) => r.pagina + '::' + r.vista + '/inline:' + r.inline + '/reset:' + r.alter_reset),
    materializadas: materiais.map((m) => m.pagina + '::' + m.vista) },
  vivo: { vistas: vistasVivas.length, nomes: nomesVivos, reloptions: vivasPorNome, sem_opcao: semOpcaoVivas,
    orfas_de_pagina: orfasDePagina, nomes_de_pagina_fora_do_catalogo: nomesDePaginaForaDoCatalogo },
  estado_antes: estadoAntes,
  classes_do_estado_antes: Object.fromEntries(Object.keys(estadoAntes).map((n) => [n, String(classeAntes(n))])),
  fontes_do_estado_antes: Object.fromEntries(nomesVivos.map((n) => [n, String(fontePorNome(n))])),
  pin: PIN_SEM_OPCAO_NA_PAGINA,
  portoes: portoes.length, portoes_lidos: portoes, falhas: vermelhos.length, vermelhos, fixtures,
  o_que_prova: 'a varredura e medida no disco (80 paginas nesta corrida, com o nome de cada pagina que introduz uma vista impresso) e nao lembrada; cada CREATE VIEW de pagina de aplicacao tem a opcao declarada na propria pagina ou esta nomeado num pin que a propria pega re-mede, pelo que uma pagina nova sem a opcao rebate vermelha; nenhuma pagina de aplicacao escreve a opcao a false; cada pagina de reversao devolve a opcao pela forma do estado-antes lido dos censos de 12/11 e 16/11, o que significa reloptions NULL devolvido por RESET e nao por SET false; o catalogo vivo tem todas as vistas com security_invoker=true, com o reloptions impresso por nome; nenhum nome do censo de 12/11 sumiu do catalogo e o total declarado no ficheiro bate com as suas proprias linhas; todo nome introduzido por pagina existe vivo; a classe de vista materializada e impressa mesmo vazia, para que uma futura nao passe por vista comum; as pecas irmas resolvem em disco e as chaves que esta pega cita existem no fonte delas; nenhum dado pessoal em nada do que esta pega le; nenhuma chamada de escrita saiu desta corrida.',
  o_que_NAO_prova: 'que o banco continue assim no instante de aplicar uma pagina nova - o vivo e do momento desta corrida; que a opcao seja eficaz para cada papel (o eixo do fin2 e das politicas de leitura, nao desta pega); o que uma vista criada fora do repo faz, porque as orfas sao reportadas por nome e nao julgadas; vistas materializadas vivas, que esta pega conta por pagina e nao por catalogo; os comentarios de bloco /* */ no leitor de comentarios, que so julga o formato de linha a linha; nem a decisao de aplicar seja o que for.',
  o_que_este_verde_nao_autoriza: ['aplicar DDL', 'publicar', 'escrever no banco', 'mint ou rotacao de credenciais', 'git push'],
  conclusao: verde ? 'P261_CI_VIEW_VERDE ' + portoes.length + '/0' : 'P261_CI_VIEW_VERMELHO_' + vermelhos.length,
};
const texto = JSON.stringify(saida, null, 2);
const vermelhosSemCausa = portoes.filter((p) => !p.verde && (p.detalhe === undefined || p.detalhe === null)).map((p) => p.nome);
if (!verde && vermelhosSemCausa.length > 0) throw new Error('ABORTA: vermelho sem causa persistida: ' + vermelhosSemCausa.join(','));
if (existsSync(OUT)) throw new Error('ABORTA: o registo ja existe, nao se escreve por cima: ' + OUT + '. De um P261_SUF novo.');
writeFileSync(OUT, texto);
if (!verde) {
  const VER = OUT.replace(/\.json$/, '-VERMELHO.json');
  if (existsSync(VER)) throw new Error('ABORTA: a copia VERMELHO ja existe em ' + VER);
  writeFileSync(VER, texto);
  console.log('P261_VERMELHO_portoes=' + JSON.stringify(vermelhos));
  console.log(saida.conclusao + ' registo=' + OUT);
  terminar(1);
} else {
  console.log(saida.conclusao + ' portoes=' + portoes.length + ' falhas=0 fixtures=' + fixtures.length + ' leitura=' + leituras + ' escrita=' + escritas + ' registo=' + OUT);
  console.log('paginas=' + paginas.length + ' com_vista=' + paginasComVista.length + ' introducoes=' + introducoes.length + ' ofensoras=' + JSON.stringify(ofensoras));
  console.log('vivas=' + vistasVivas.length + ' sem_opcao=' + JSON.stringify(semOpcaoVivas) + ' orfas_de_pagina=' + JSON.stringify(orfasDePagina));
  console.log('reversoes=' + JSON.stringify(reversoes.map((r) => r.pagina + '::' + r.vista + '/inline:' + r.inline + '/reset:' + r.alter_reset)));
  terminar(0);
}
