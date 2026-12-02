// P266-PEN-51 - preflight da candidata `p266-pen51-fim-do-bypass-de-papel-ddl-candidata.sql` (SO LEITURA).
// porque: a porta foi apresentada como frase-modelo e o dono devolveu-a colada, logo o passo antes de escrever no
// banco e medir. Esta peca confere tres coisas que nenhuma leitura de memoria da: (i) que as cifras da ficha da
// candidata sao o catalogo vivo de agora, (ii) que a reversao repoe o texto que la esta e nao uma reconstrucao,
// (iii) que a candidata e a reescrita de um so nome, sem perna de cargo e sem graus novos.
// modos: --candidata (default) = o banco ainda tem a perna do cargo; --reversao = o banco ja esta no estado da
// candidata, pelo que a pagina de reversao e a inversa medida e nao uma hipotese.
// nada escreve no banco: toda consulta e select e a peca conta-as.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { HOST, DIR, sql } from 'file:///C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta/scripts/c2-lib.mjs';

const REPO = DIR;
const SUF = process.env.P266_SUF;
if (!SUF) throw new Error('ABORTA: P266_SUF e obrigatorio, o registo nao se escreve por cima');
const MODO = process.argv.includes('--reversao') ? 'reversao' : 'candidata';
const FUNCAO = 'bfr_is_municipal_authority';
const MESA_CONCESSOES = 'bfr_municipal_access_grants';
const MESA_AUDITORIA = 'bfr_municipal_audit';
const PAPEL_DO_RAMO = 'education_supervisor';
const FICHAS = {
  candidata: REPO + '/scripts/p266-pen51-fim-do-bypass-de-papel-ddl-candidata.sql',
  reversao: REPO + '/scripts/p266-pen51-fim-do-bypass-de-papel-ddl-reversao.sql',
  preflight: REPO + '/scripts/p266-pen51-fim-do-bypass-de-papel-preflight.mjs',
  procedencia: REPO + '/evidence/p265-preflight-impacto-do-bypass-sm137b.json',
  produtor: REPO + '/scripts/p265-preflight-impacto-do-bypass.mjs',
};
const OUT = REPO + '/evidence/p266-pen51-preflight-' + MODO + '-' + SUF + '.json';
const ASPA = String.fromCharCode(39);
const lit = (v) => ASPA + v + ASPA;
const md5 = (b) => createHash('md5').update(b).digest('hex');
const normal = (t) => String(t).replace(/\s+/g, ' ').trim();
const guarda = (nome, classe) => {
  if (!/^[a-z_][a-z0-9_]*$/.test(String(nome))) throw new Error('ABORTA: ' + classe + ' fora da gramatica: ' + String(nome).slice(0, 40));
  return String(nome);
};
const ler = (nome) => {
  if (!existsSync(nome)) throw new Error('ABORTA: sem ficha em ' + nome);
  const buf = readFileSync(nome);
  return { texto: buf.toString('utf8'), bytes: buf.length, md5: md5(buf) };
};
const semComentarios = (texto) => String(texto).split('\n').filter((x) => !/^\s*--/.test(x)).join('\n');
// o MEDIDA da ficha e a unica memoria das cifras dentro da pagina: se a linha faltar, a peca rebate alto em vez de
// passar a comparar contra nada (a forma do verde vazio que ja me apanhou noutra peca).
const medidaDaFicha = (texto) => {
  const m = /^--\s*MEDIDA:\s*(.+)$/m.exec(String(texto));
  if (!m) throw new Error('ABORTA: a ficha nao tem linha MEDIDA, logo as cifras citadas nao tem origem verificavel');
  const saida = {};
  for (const par of normal(m[1]).split(' ')) {
    const p = par.split('=');
    if (p.length !== 2 || !/^\d+$/.test(p[1])) throw new Error('ABORTA: par da linha MEDIDA fora da forma chave=inteiro: ' + par);
    saida[p[0]] = Number(p[1]);
  }
  return saida;
};
const nomesDaFicha = (texto) => {
  const m = /^--\s*NOMES:\s*(.+)$/m.exec(String(texto));
  if (!m) throw new Error('ABORTA: a ficha nao tem linha NOMES, logo os nomes citados nao se conferem');
  const saida = {};
  for (const par of normal(m[1]).split(' ')) {
    const p = par.split('=');
    if (p.length !== 2) throw new Error('ABORTA: par da linha NOMES fora da forma chave=lista: ' + par);
    saida[p[0]] = p[1].split(',').map((x) => normal(x)).filter((x) => x.length > 0);
  }
  return saida;
};
const corpoDaPagina = (texto, funcao) => {
  // sem tirar comentarios: o corpo vivo contem as linhas -- que a reversao repoe, e a comparacao do portao 4 e
  // texto por texto; aqui o que importa e o que esta entre as duas tags, nao o que a pagina diz a montante.
  const re = new RegExp('CREATE OR REPLACE FUNCTION (?:public\\.)?' + guarda(funcao, 'nome de funcao') + '([\\s\\S]*?)\\$fn\\$([\\s\\S]*?)\\$fn\\$', 'i');
  const m = re.exec(String(texto));
  return m ? { cabecalho: normal(m[1]), corpo: normal(m[2]) } : null;
};
const frases = (texto) => {
  // o `;` de `por pedido do dono; o cargo` vive dentro duma aspa e o da ultima linha do corpo vive dentro do
  // par de tags: cortar por split parte as duas frases e da umaStatement falsa que o portao chumba.
  const limpo = semComentarios(texto);
  const partes = [];
  let atual = '';
  let emAspa = false;
  let tag = null;
  for (let i = 0; i < limpo.length; i++) {
    const c = limpo[i];
    if (tag !== null) {
      atual += c;
      if (c === '$' && limpo.startsWith(tag, i)) { partes.push(atual.slice(0, i) + tag); atual = ''; i += tag.length - 1; tag = null; }
      continue;
    }
    if (emAspa) { atual += c; if (c === ASPA) emAspa = false; continue; }
    if (c === ASPA) { emAspa = true; atual += c; continue; }
    if (c === '$') {
      const m = /^\$[a-zA-Z0-9_]*\$\s/.exec(limpo.slice(i));
      if (m) { tag = m[0].trim(); atual += tag; i += tag.length - 1; continue; }
    }
    if (c === ';') { partes.push(atual); atual = ''; continue; }
    atual += c;
  }
  if (atual.trim().length > 0) partes.push(atual);
  if (emAspa) throw new Error('ABORTA: a ficha tem aspa par partida, nenhuma contagem de frases vale');
  if (tag !== null) throw new Error('ABORTA: a ficha abre tag de dolar ' + tag + ' e nunca a fecha');
  return partes.map(normal).filter((s) => s.length > 0);
};
const LICITOS = /^(BEGIN|COMMIT|SET LOCAL|CREATE OR REPLACE FUNCTION|COMMENT ON|NOTIFY)\b/i;
const foraDosLicitos = (texto) => frases(texto).filter((s) => !LICITOS.test(s));
const PROIBIDOS = /\b(GRANT|REVOKE|ALTER TABLE|CREATE TABLE|DROP |INSERT INTO|UPDATE |DELETE FROM|TRUNCATE|ALTER ROLE|OWNER TO)\b/i;
const verbosProibidos = (texto) => frases(texto).filter((s) => PROIBIDOS.test(s));
const funcoesDaPagina = (texto) => [...new Set([...semComentarios(texto).matchAll(/CREATE OR REPLACE FUNCTION (?:public\.)?([a-z0-9_]+)/gi)].map((m) => m[1].toLowerCase()))].sort();
const temPernaDeCargo = (texto) => /\brole\s*=/.test(String(texto));
// O eixo do corpo da reversao julga-se por modo: a igualdade com o banco so tem positivo ANTES de aplicar, e
// depois de aplicada a candidata o par do corpo vivo passa a ser o corpo da candidata. Os dois ramos tem caso
// positivo, provado no --selfteste; uma clausula unica sobre os dois estados nao teria como bater.
const julgaCorpoDaReversao = (modo, c) => {
  const rev = normal(c.rev === null || c.rev === undefined ? '' : c.rev);
  const cand = normal(c.cand === null || c.cand === undefined ? '' : c.cand);
  const vivo = normal(c.vivo === null || c.vivo === undefined ? '' : c.vivo);
  if (rev.length === 0 || vivo.length === 0 || temPernaDeCargo(rev) !== true) return false;
  if (modo === 'candidata') return rev === vivo;
  return cand.length > 0 && cand === vivo && rev !== cand && temPernaDeCargo(vivo) === false;
};
const PADROES_DE_PESSOAL = [
  /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/,
  /\b\d{11}\b/,
  /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/,
  /(?:password|senha|apikey|api_key)\s*[:=]\s*['"][^'"]{6,}['"]/i,
];
const contaPessoal = (texto) => PADROES_DE_PESSOAL.map((p) => (String(texto).match(new RegExp(p.source, 'g')) || []).length).reduce((a, b) => a + b, 0);
const soSelect = (c) => /^\s*(select|with)\b/i.test(String(c));
const unicos = (l) => [...new Set(l)].sort();

let leituras = 0;
let escritasTentadas = 0;
const vivo = async (consulta) => {
  leituras++;
  if (!soSelect(consulta)) escritasTentadas++;
  return sql(consulta);
};
const portoes = [];
const fixtures = [];
const g = (nome, verde, detalhe) => {
  if (detalhe === undefined) throw new Error('ABORTA: portao sem causa detalhada: ' + nome);
  portoes.push({ nome, verde: !!verde, detalhe });
};
const fx = (nome, dispara, naoDispara) => fixtures.push({ nome, dispara: !!dispara, nao_dispara: !!naoDispara });

// --- os leitores provam-se em execucao, com a cara positiva e a negativa na mesma corrida ---
const AMOSTRA = '-- x\n-- MEDIDA: a=1 b=0\n-- NOMES: politicas=p1,p2 funcoes=f1\nCREATE OR REPLACE FUNCTION public.bfr_boa()\n RETURNS boolean\nAS $fn$\n  SELECT true;\n$fn$;\n';
fx('medida_le_dois_pares_e_recusa_valor_que_nao_e_inteiro', (() => { const h = medidaDaFicha(AMOSTRA); return h.a === 1 && h.b === 0; })(),
  (() => { try { medidaDaFicha('-- MEDIDA: a=quatro'); return false; } catch (e) { return /ABORTA/.test(String(e.message)); } })());
fx('medida_rebenta_alto_sem_a_linha', (() => { try { medidaDaFicha('-- sem linha'); return false; } catch (e) { return /ABORTA/.test(String(e.message)); } })(),
  medidaDaFicha(AMOSTRA).a === 1);
fx('nomes_le_as_duas_listas_por_nome', (() => { const h = nomesDaFicha(AMOSTRA); return h.politicas.join(',') === 'p1,p2' && h.funcoes.join(',') === 'f1'; })(),
  (() => { try { nomesDaFicha('-- NOMES: so_chave'); return false; } catch (e) { return /ABORTA/.test(String(e.message)); } })());
fx('corpo_da_pagina_separa_cabecalho_de_corpo', (() => { const c = corpoDaPagina(AMOSTRA, 'bfr_boa'); return c !== null && /RETURNS boolean/i.test(c.cabecalho) && c.corpo === 'SELECT true;'; })(),
  corpoDaPagina('CREATE TABLE public.t (id int);', 'bfr_boa') === null);
fx('a_perna_do_cargo_se_detectada_na_reversao_e_ausente_na_candidata',
  temPernaDeCargo("AND role = " + lit('education_supervisor') + "::account_role") === true,
  temPernaDeCargo('SELECT public.bfr_has_municipal_grant(NULL);') === false);
fx('a_clausula_do_corpo_da_reversao_tem_positivo_nos_dois_modos_e_recusa_o_estado_errado',
  julgaCorpoDaReversao('candidata', { rev: 'A OR role = x', cand: 'B', vivo: 'A OR role = x' }) === true &&
    julgaCorpoDaReversao('reversao', { rev: 'A OR role = x', cand: 'B', vivo: 'B' }) === true,
  julgaCorpoDaReversao('candidata', { rev: 'A OR role = x', cand: 'B', vivo: 'B' }) === false &&
    julgaCorpoDaReversao('reversao', { rev: 'A OR role = x', cand: 'B', vivo: 'A OR role = x' }) === false &&
    julgaCorpoDaReversao('reversao', { rev: 'A OR role = x', cand: 'A OR role = x', vivo: 'A OR role = x' }) === false &&
    julgaCorpoDaReversao('candidata', { rev: 'SELECT 1;', cand: 'B', vivo: 'SELECT 1;' }) === false);
fx('fora_dos_licitos_ve_um_vacuum_e_nao_um_comment', foraDosLicitos('VACUUM public.t;').length === 1,
  foraDosLicitos('COMMENT ON FUNCTION public.f() IS ' + lit('PEN-51: texto com ponto; dentro') + ';').length === 0);
fx('o_cortador_nao_corte_num_ponto_e_virgula_de_aspa_nem_de_tag_de_dolar',
  frases('COMMENT ON FUNCTION public.f() IS ' + lit('a; b') + ';').length === 1 &&
    frases('CREATE OR REPLACE FUNCTION public.g() AS $fn$\n SELECT 1;\n SELECT 2;\n$fn$;').length === 1,
  frases('SELECT 1; SELECT 2;').length === 2);
let altoComAspa = false;
try { frases('SELECT ' + ASPA + 'aberta x'); } catch (e) { altoComAspa = /ABORTA/.test(String(e.message)); }
let altoComTag = false;
try { frases('SELECT 1 AS $fn$ x'); } catch (e) { altoComTag = /ABORTA/.test(String(e.message)); }
fx('o_cortador_rebenta_alto_na_aspa_par_e_na_tag_nao_fechada', altoComAspa && altoComTag,
  frases('SELECT ' + lit('fechada') + ';').length === 1 && altoComAspa === true && altoComTag === true);
fx('verbos_proibidos_ve_um_grau_novo_e_nao_a_reescrita', verbosProibidos('GRANT EXECUTE ON FUNCTION public.f() TO anon;').length === 1,
  verbosProibidos(AMOSTRA).length === 0);
fx('funcoes_da_pagina_sao_as_reescritas_por_nome', funcoesDaPagina(AMOSTRA).join(',') === 'bfr_boa',
  funcoesDaPagina('-- CREATE OR REPLACE FUNCTION public.fingida()').length === 0);
fx('a_guarda_da_gramatica_recusa_nome_com_ponto_e_virgula', (() => { try { guarda('bfr_boa(); DROP', 'nome'); return false; } catch (e) { return /ABORTA/.test(String(e.message)); } })(),
  guarda(FUNCAO, 'nome de funcao') === FUNCAO);
fx('a_guarda_de_leitura_passa_um_select_e_recusa_um_update', soSelect('select 1') === true && soSelect('with x as (select 1) select 1') === true,
  soSelect('update t set x = 1') === false);
fx('varredura_de_pessoal_dispara_num_email_e_nao_num_nome_de_ficha', contaPessoal('amostra' + String.fromCharCode(64) + 'exemplo.test') > 0,
  contaPessoal('p266-pen51-fim-do-bypass-de-papel-ddl-candidata.sql') === 0);
let altoSemFicha = false;
try { ler(REPO + '/scripts/p266-ficha-que-nao-existe-' + process.pid + '.sql'); } catch (e) { altoSemFicha = /ABORTA/.test(String(e.message)); }
let leSemAlto = false;
try { ler(FICHAS.candidata); leSemAlto = true; } catch (e) { leSemAlto = false; }
fx('ler_rebate_alto_so_com_a_ficha_ausente', altoSemFicha, leSemAlto);

const semCara = fixtures.filter((f) => !f.dispara || !f.nao_dispara).map((f) => f.nome);
if (process.argv.includes('--selfteste')) {
  const OUT_SELF = REPO + '/evidence/p266-selfteste-' + SUF + '.json';
  if (existsSync(OUT_SELF)) throw new Error('ABORTA: ' + OUT_SELF + ' ja existe, de um P266_SUF novo');
  const reg = { tipo: 'selfteste', veredito: semCara.length ? 'P266_SELFTESTE VERMELHO ' + semCara.length + '/' + fixtures.length : 'P266_SELFTESTE ' + fixtures.length + '/0',
    sem_as_duas_caras: semCara, rede: 0, banco: 0, em: new Date().toISOString() };
  writeFileSync(OUT_SELF, JSON.stringify(reg, null, 2));
  if (semCara.length) { console.log(reg.veredito + ' ' + JSON.stringify(semCara)); process.exit(1); }
  console.log(reg.veredito + ' P266_ESCRITO ' + OUT_SELF.slice(REPO.length + 1));
  process.exit(0);
}
if (semCara.length) throw new Error('ABORTA: fixture sem as duas caras na corrida de medida: ' + semCara.join(','));

// --- 1 as fichas existem e a procedencia tem a identidade do produtor em disco ---
const cand = ler(FICHAS.candidata);
const rev = ler(FICHAS.reversao);
const eu = ler(FICHAS.preflight);
const proc = ler(FICHAS.procedencia);
const regProc = JSON.parse(proc.texto);
const bufProdutor = existsSync(FICHAS.produtor) ? readFileSync(FICHAS.produtor) : Buffer.from('');
g('a_ficha_da_candidata_fica_na_familia_do_portao_e_nomeia_a_pen',
  /^p\d+(?:-[a-z0-9]+)*-ddl-candidata\.sql$/.test(FICHAS.candidata.slice(FICHAS.candidata.lastIndexOf('/') + 1)) &&
    /(?:^|-)pen51(?:-|$)/.test(FICHAS.candidata.slice(FICHAS.candidata.lastIndexOf('/') + 1).replace(/\.sql$/, '')),
  { nome: FICHAS.candidata.slice(REPO.length + 1), bytes: cand.bytes, md5: cand.md5, familia: '^p\\d+(?:-[a-z0-9]+)*-ddl-candidata\\.sql$', id: 'pen51' });
g('a_procedencia_resolve_no_disco_com_a_pegada_do_produtor',
  Number(regProc.emissor_bytes) === bufProdutor.length && String(regProc.emissor_md5) === md5(bufProdutor) && Number(regProc.populacao.perfis) > 0 &&
    regProc.rede_usada.indexOf('so SELECT') !== -1,
  { registo: FICHAS.procedencia.slice(REPO.length + 1), emissor_declarado: regProc.emissor_bytes + '/' + String(regProc.emissor_md5).slice(0, 8),
    emissor_no_disco: bufProdutor.length + '/' + md5(bufProdutor).slice(0, 8), perfis_no_registo: regProc.populacao.perfis,
    entrariam_so_pelo_papel_no_registo: regProc.populacao.entrariam_so_pelo_papel });

// --- 2 o catalogo vivo: o corpo, os graus e os nomes que citam o predicado ---
const vivoDef = await vivo('select pg_get_functiondef(p.oid) as def, p.proacl::text as graus, p.prosecdef as definer, p.provolatile as vol, ' +
  '(select count(*)::int from pg_policy pol join pg_class c on c.oid = pol.polrelid join pg_namespace ns on ns.oid = c.relnamespace ' +
  "where ns.nspname = " + lit('public') + " and (pg_get_expr(pol.polqual, pol.polrelid)::text like '%" + FUNCAO + "%' or pg_get_expr(pol.polwithcheck, pol.polrelid)::text like '%" + FUNCAO + "%')) as politicas, " +
  '(select count(*)::int from pg_proc q join pg_namespace ns on ns.oid = q.pronamespace where ns.nspname = ' + lit('public') +
  " and q.proname <> '" + FUNCAO + "' and pg_get_functiondef(q.oid)::text like '%" + FUNCAO + "%') as funcoes " +
  'from pg_proc p join pg_namespace ns on ns.oid = p.pronamespace where ns.nspname = ' + lit('public') + ' and p.proname = ' + lit(FUNCAO));
const corpoVivo = normal((vivoDef[0] || {}).def || '').replace(/\$function\$/g, '$fn$');
const defViva = (vivoDef[0] || {}).def ? String(vivoDef[0].def) : '';
const politicasVivas = await vivo('select c.relname as mesa, pol.polname as nome from pg_policy pol join pg_class c on c.oid = pol.polrelid join pg_namespace ns on ns.oid = c.relnamespace ' +
  'where ns.nspname = ' + lit('public') + " and (pg_get_expr(pol.polqual, pol.polrelid)::text like '%" + FUNCAO + "%' or pg_get_expr(pol.polwithcheck, pol.polrelid)::text like '%" + FUNCAO + "%') order by 2");
const funcoesVivas = await vivo('select q.proname as nome from pg_proc q join pg_namespace ns on ns.oid = q.pronamespace where ns.nspname = ' + lit('public') +
  " and q.proname <> '" + FUNCAO + "' and pg_get_functiondef(q.oid)::text like '%" + FUNCAO + "%' order by 1");
const perfisDoRamo = await vivo('select count(*)::int as com_papel from public.profiles where role::text = ' + lit(PAPEL_DO_RAMO));
const concessoes = await vivo('select count(*)::int as linhas, count(*) filter (where revoked_at is null)::int as vivas from public.' + guarda(MESA_CONCESSOES, 'nome de mesa'));
const auditoria = await vivo('select count(*)::int as linhas from public.' + guarda(MESA_AUDITORIA, 'nome de mesa'));

// --- 3 as cifras da ficha sao o catalogo de agora, campo a campo ---
const med = medidaDaFicha(cand.texto);
const lidos = {
  politicas_que_usam_o_predicado: Number((vivoDef[0] || {}).politicas || -1),
  funcoes_que_chamam_o_predicado: Number((vivoDef[0] || {}).funcoes || -1),
  perfis_com_o_papel_do_ramo: Number(perfisDoRamo[0].com_papel),
  concessoes_vivas: Number(concessoes[0].vivas),
  linhas_de_auditoria: Number(auditoria[0].linhas),
};
const divergentes = Object.keys(med).filter((k) => !(k in lidos)).concat(Object.keys(lidos).filter((k) => !(k in med))).map((k) => k + ':sem_par');
for (const k of Object.keys(med)) if (k in lidos && lidos[k] !== med[k]) divergentes.push(k + ' ficha=' + med[k] + ' vivo=' + lidos[k]);
g('as_cifras_da_ficha_sao_o_catalogo_vivo_campo_a_campo', Object.keys(med).length === Object.keys(lidos).length && divergentes.length === 0,
  { ficha: med, vivo: lidos, divergentes: divergentes });
const nm = nomesDaFicha(cand.texto);
const nomesVivosDasPoliticas = unicos(politicasVivas.map((r) => String(r.nome)));
const nomesVivosDasFuncoes = unicos(funcoesVivas.map((r) => String(r.nome)));
g('os_nomes_da_ficha_sao_os_do_catalogo_por_conjunto_e_nao_por_contagem',
  unicos(nm.politicas).join(',') === nomesVivosDasPoliticas.join(',') && unicos(nm.funcoes).join(',') === nomesVivosDasFuncoes.join(','),
  { ficha_politicas: unicos(nm.politicas), vivo_politicas: nomesVivosDasPoliticas, ficha_funcoes: unicos(nm.funcoes), vivo_funcoes: nomesVivosDasFuncoes,
    mesas_das_politicas: politicasVivas.map((r) => String(r.mesa) + '::' + String(r.nome)) });

// --- 4 a reversao repoe o corpo que o modo pede, por texto normalizado e nao por memoria ---
// Uma clausula por eixo, a face do portao 4 do p267 nesta familia. Antes de aplicar o banco tem o corpo antigo,
// e prova-se que a reversao e esse corpo. Depois de aplicada a candidata, o corpo vivo e o da candidata: a
// reversao tem de se distinguir dele e continuar a trazer a perna que a candidata retirou. Exigir ali a
// igualdade com o vivo (o que esta ficha fazia) nao tem positivo nenhum e chumba uma aplicacao legitima.
const corpoRev = corpoDaPagina(rev.texto, FUNCAO);
const vivoSemCabecalho = normal(defViva.slice(defViva.indexOf('$function$') + 10, defViva.lastIndexOf('$function$')));
const corpoCand = corpoDaPagina(cand.texto, FUNCAO);
const chamaAConcessao = /bfr_has_municipal_grant\(/.test(corpoCand ? corpoCand.corpo : '');
g('a_reversao_repoe_o_corpo_do_modo_pedido',
  corpoRev !== null && corpoRev.corpo.length > 40 &&
    julgaCorpoDaReversao(MODO, { rev: corpoRev.corpo, cand: corpoCand ? corpoCand.corpo : null, vivo: vivoSemCabecalho }) === true,
  { modo: MODO, eixo_julgado: MODO === 'candidata' ? 'reversao == corpo vivo' : 'candidata == corpo vivo e reversao != candidata',
    reversao_bytes: rev.bytes, reversao_md5: rev.md5, corpo_da_reversao: corpoRev ? corpoRev.corpo : '<sem>',
    corpo_da_candidata: corpoCand ? corpoCand.corpo : '<sem>', corpo_vivo: vivoSemCabecalho,
    bytes_da_definicao_viva: Buffer.byteLength(defViva), md5_da_definicao_viva: md5(Buffer.from(defViva)), bytes_no_corpo_vivo: Buffer.byteLength(vivoSemCabecalho) });

// --- 5 a candidata e a reescrita de um so nome, sem perna de cargo e sem graus novos ---
g('a_candidata_reescreve_um_solo_nome_sem_perna_de_cargo_e_sem_graus',
  corpoCand !== null && funcoesDaPagina(cand.texto).join(',') === FUNCAO && foraDosLicitos(cand.texto).length === 0 && verbosProibidos(cand.texto).length === 0 &&
    verbosProibidos(rev.texto).length === 0 && foraDosLicitos(rev.texto).length === 0 && temPernaDeCargo(corpoCand.corpo) === false && chamaAConcessao === true,
  { funcoes_na_candidata: funcoesDaPagina(cand.texto), frases_fora_da_candidata: foraDosLicitos(cand.texto),
    verbos_proibidos_da_candidata: verbosProibidos(cand.texto), verbos_proibidos_da_reversao: verbosProibidos(rev.texto),
    corpo_da_candidata: corpoCand ? corpoCand.corpo : '<sem>', cabecalho_lido: corpoCand ? corpoCand.cabecalho : '<sem>' });
g('o_estado_vivo_e_o_do_modo_pedido',
  vivoDef.length === 1 && String(vivoDef[0].definer) === 'true' && String(vivoDef[0].vol) === 's' &&
    (MODO === 'candidata' ? temPernaDeCargo(vivoSemCabecalho) === true : normal(corpoCand.corpo) === normal(vivoSemCabecalho)),
  { modo: MODO, definer: vivoDef[0] ? vivoDef[0].definer : null, volatilidade: vivoDef[0] ? vivoDef[0].vol : null,
    corpo_vivo_tem_perna_de_cargo: temPernaDeCargo(vivoSemCabecalho) });
const grausVivos = String((vivoDef[0] || {}).graus || '');
g('os_graus_vivos_da_funcao_nao_tem_anon_e_a_candidata_nao_lhes_mexe',
  /anon/.test(grausVivos) === false && /authenticated=/.test(grausVivos) === true && /CREATE OR REPLACE FUNCTION/.test(cand.texto) === true,
  { graus_lidos: grausVivos, frases_de_grau_na_candidata: frases(cand.texto).filter((s) => /^(GRANT|REVOKE)/i.test(s)) });

// --- 6 o custo de aplicar agora: quem fica de fora ---
g('nenhum_perfil_vivo_entraria_so_pelo_papel_e_nada_tem_concessao_a_preservar',
  Number(perfisDoRamo[0].com_papel) === 0 && Number(concessoes[0].vivas) === 0 && Number(regProc.populacao.entrariam_so_pelo_papel) === 0,
  { perfis_com_o_papel: Number(perfisDoRamo[0].com_papel), concessoes_vivas: Number(concessoes[0].vivas), concessoes_linhas: Number(concessoes[0].linhas),
    auditoria_linhas: Number(auditoria[0].linhas), procedencia_entrariam_so_pelo_papel: regProc.populacao.entrariam_so_pelo_papel,
    natureza: 'medido no instante: nao prova que o dono nao crie amanha um perfil deste papel - e por isso que a ordem segura e aplicar antes do mint' });

// --- 7 nenhuma escrita sai desta peca e nenhum dado pessoal sai das fichas ---
const achados = { candidata: contaPessoal(cand.texto), reversao: contaPessoal(rev.texto), preflight: contaPessoal(eu.texto), procedencia: contaPessoal(proc.texto) };
g('nenhuma_escrita_tentada_e_nenhum_dado_pessoal_em_quatro_fichas',
  escritasTentadas === 0 && leituras >= 6 && achados.candidata === 0 && achados.reversao === 0 && achados.preflight === 0 && achados.procedencia === 0,
  { consultas_de_leitura: leituras, chamadas_de_escrita: escritasTentadas, por_documento: achados, padroes_contados: PADROES_DE_PESSOAL.length });

const vermelhos = portoes.filter((p) => !p.verde).map((p) => p.nome);
const verde = vermelhos.length === 0 && semCara.length === 0;
const saida = {
  em: new Date().toISOString(),
  instrumento: 'scripts/p266-pen51-fim-do-bypass-de-papel-preflight.mjs',
  emissor_bytes: eu.bytes, emissor_md5: eu.md5,
  modo: MODO, sufixo: SUF, host_prefixo: String(HOST).slice(0, 8),
  escrita_no_banco: escritasTentadas === 0 ? 'nenhuma' : 'tentadas', chamadas_de_escrita: escritasTentadas, consultas_de_leitura: leituras,
  ficheiros: { candidata: cand.bytes + '/' + cand.md5, reversao: rev.bytes + '/' + rev.md5, preflight: eu.bytes + '/' + eu.md5, procedencia: proc.bytes + '/' + proc.md5 },
  catalogo_vivo: { politicas_que_usam_o_predicado: lidos.politicas_que_usam_o_predicado, nomes_das_politicas: nomesVivosDasPoliticas,
    funcoes_que_chamam_o_predicado: lidos.funcoes_que_chamam_o_predicado, nomes_das_funcoes: nomesVivosDasFuncoes,
    bytes_da_definicao: Buffer.byteLength(defViva), md5_da_definicao: md5(Buffer.from(defViva)), graus_vivos: grausVivos },
  ficha: { medida: med, nomes: nm },
  mundo: { perfis_com_o_papel: lidos.perfis_com_o_papel_do_ramo, concessoes_vivas: lidos.concessoes_vivas, linhas_de_auditoria: lidos.linhas_de_auditoria },
  portoes: portoes.length, portoes_lidos: portoes, vermelhos, fixtures,
  o_que_prova: 'que as cinco cifras da linha MEDIDA e os nomes das duas listas da linha NOMES (as policies e a funcao, ambos os conjuntos impressos em portoes_lidos) sao o catalogo vivo deste instante, conferidos campo a campo e por conjunto de nomes; que a reversao repoe, texto por texto, o corpo que o modo pede (o que hoje vive no banco antes de aplicar; o da candidata, com a perna de cargo de volta, depois de aplicada); que a candidata reescreve um so nome, sem perna de cargo, sem graus e sem verbos proibidos; que o proacl vivo nao tem anon e a candidata nao o toca; que nenhum perfil existente perde a entrada porque nenhum existente entra por essa perna, logo o custo de preservacao do paragrafo 14 e medido em zero; que nenhuma escrita sai desta peca.',
  o_que_NAO_prova: 'que o banco esteja assim no instante de aplicar (a premissa e desta corrida); que a aba desapareca no navegador - essa e a porta da publicacao; que o papel deixe de existir noutros modulos; o que o dono pretende criar amanha, e por isso que a ordem segura e DDL antes do mint; nem a decisao de aplicar, que e do dono com OK literal nomeando esta pagina.',
  o_que_este_verde_nao_autoriza: ['aplicar este DDL', 'publicar', 'mint ou rotacao de credenciais', 'git push'],
  conclusao: verde ? 'P266_PEN51_PREFLIGHT_' + MODO.toUpperCase() + ' ' + portoes.length + '/0' : 'P266_PEN51_PREFLIGHT_VERMELHO_' + vermelhos.length + '_' + MODO.toUpperCase(),
};
const texto = JSON.stringify(saida, null, 2);
if (existsSync(OUT)) throw new Error('ABORTA: o registo ja existe, nao se escreve por cima: ' + OUT + '. De um P266_SUF novo.');
writeFileSync(OUT, texto);
if (!verde) {
  const VER = OUT.replace(/\.json$/, '-VERMELHO.json');
  if (existsSync(VER)) throw new Error('ABORTA: a copia VERMELHO ja existe em ' + VER);
  writeFileSync(VER, texto);
  console.log('P266_VERMELHO_portoes=' + JSON.stringify(vermelhos));
  console.log(saida.conclusao + ' registo=' + OUT.slice(REPO.length + 1));
  process.exit(1);
}
console.log(saida.conclusao + ' portoes=' + portoes.length + ' fixtures=' + fixtures.length + ' leitura=' + leituras + ' escrita=' + escritasTentadas + ' registo=' + OUT.slice(REPO.length + 1));
console.log('medida_ficha=' + JSON.stringify(med) + ' vivo=' + JSON.stringify(lidos));
console.log('politicas=' + nomesVivosDasPoliticas.join(',') + ' funcoes=' + nomesVivosDasFuncoes.join(','));
process.exit(0);
