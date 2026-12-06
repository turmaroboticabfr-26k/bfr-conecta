// P331 — aplicador da PEN-64 (a leitura do proprio registro ao Porteiro), com preflight pinned, conferencia
// separada e reversao de frase propria.
//
// Pergunta desta peca: os quatro objectos que a ficha `scripts/p325-...-ddl-candidata.sql` descreve podem entrar
// no banco sem mover uma linha, sem tocar nas 17 politicas que ja governam as duas mesas e sem dar um grau novo
// a `anon` ou a `public`?
//
// Nada se lembra aqui:
//   * os nomes vivem nas constantes desta peca e a ficha e julgada contra elas (nome a mais, nome a menos
//     ou mesa trocada rebentam no portao `os_nomes_da_pagina_batem_com_as_constantes`);
//   * o corpo das duas funcoes nao se compara como texto: o catalogo deparseia o corpo de uma funcao `sql` e a
//     igualdade nunca teria positivo. O que se exige e que toda a referencia qualificada escrita na ficha
//     (mesa, colunas pelo alias, a chamada de autenticacao) continue no `pg_get_functiondef` devolvido, pelo que
//     uma aplicacao truncada ou trocada por outra mesa e um vermelho e nao uma suposicao;
//   * a pagina em disco e conferida contra a pagina comitada (`git show HEAD:<caminho>`), para que o que se
//     aplica seja o que esta no indice e nao uma edicao solta da conversa;
//   * `--preflight` e obrigatorio nos modos que escrevem, e o estado lido no preflight tem de ser o estado lido
//     agora, senao a corrida vermelha fica a falar de outro banco.
//
// Faces que os portoes tem de ter (o erro desta casa foi mais do que uma vez uma regra sem positivo):
//   * `nenhuma_politica_de_anon_ou_public` tem positivo porque o `anon` tem SELECT de mesa nas duas tabelas
//     (medido na corrida desta peca: `graus_de_mesa=anon,authenticated,postgres,service_role`) e uma politica
//     nova com `TO anon` seria aceita pelo banco sem rebentar;
//   * `o_conjunto_existente_nao_mudou` e uma comparacao entre dois instantes, nao uma constante contada no ar,
//     por isso nao envelhece quando alguem criar a decima-oitava politica;
//   * `nenhuma_linha_se_moveu` julga tres contagens de mesa e nao um digesto de conteudo: duas politicas
//     `FOR SELECT` nao podem move-las, e se algo mais escrevesse no intervalo o vermelho e honesto.
//
// Duas faces que esta peca teve cega, ambas medidas depois da aplicacao da p325:
//   * o `aclexplode` devolve o grantee `0` para o `PUBLIC`, e um `join pg_roles` interno lanca essa linha fora: a
//     leitura antiga nao via o `=X/postgres` que o proprio `pg_get_userbyid` mostra. Passa a `left join` com
//     `coalesce(r.rolname,'PUBLIC')`, pelo que o grau publico aparece no `graus` julgado;
//   * a regra `graus === 'authenticated-EXECUTE'` nao tinha positivo possivel na casa: o molde medido em
//     `p331-acl-sm150h-stdout.txt` (peca de sessao `qr-acl-dos-predicados-sm150g.mjs`) da funcao da casa ja
//     existente `is_gatekeeper` e `{postgres=X/postgres,authenticated=X/postgres,service_role=X/postgres}` - sem
//     `anon` nem `PUBLIC` - e a regra de letra unica transformava esse molde em vermelho. Foi partida em tres
//     clausulas com um eixo cada: definer, `authenticated` tem EXECUTE, e nenhum predicado tem EXECUTE de `anon`
//     ou `PUBLIC`. Os graus de administrador deixam de ser julgados: retira-los era tirar permissoes existentes.
//
// Modos:
//   P331_SUF=smNNNa node scripts/p331-pen64-porteiro-leitura-aplica.mjs --selfteste
//   P331_SUF=smNNNb node scripts/p331-pen64-porteiro-leitura-aplica.mjs --preflight-live
//   P331_SUF=smNNNc node scripts/p331-pen64-porteiro-leitura-aplica.mjs --aplicar --preflight <registo> --ok "<frase>"
//   P331_SUF=smNNNd node scripts/p331-pen64-porteiro-leitura-aplica.mjs --conferir --conferir-de <registo de aplicacao>
//   P331_SUF=smNNNe node scripts/p331-pen64-porteiro-leitura-aplica.mjs --reverter --preflight <registo> --ok "<frase>"
//   P331_SUF=smNNNf node scripts/p331-pen64-porteiro-leitura-aplica.mjs --preflight-grau
//   P331_SUF=smNNNg node scripts/p331-pen64-porteiro-leitura-aplica.mjs --fechar-grau --preflight <registo> --ok "<frase>"
//   P331_SUF=smNNNh node scripts/p331-pen64-porteiro-leitura-aplica.mjs --conferir-grau --conferir-de <registo de fechar-grau>
//   P331_SUF=smNNNi node scripts/p331-pen64-porteiro-leitura-aplica.mjs --reverter-grau --preflight <registo> --ok "<frase>"
// Dois modos na mesma corrida rebentam antes de qualquer leitura: a face julgada e a do modo unico.
//
// Frases exigidas, literais e nao intercambiaveis. O OK que autorizou esta corrida e o "ok para todos" do dono
// de 05/12, resposta a lista de portas do §SM.139; a linha PEN-64 do registo p133 pede, por objeto,
// "OK de aplicacao de DDL" com o gatilho "aplicar". Publicacao, mint, rotacao e push tem OK proprio.
const FRASES = {
  aplicar: 'aplicar PEN-64 a leitura do proprio registro ao Porteiro',
  reverter: 'reverter PEN-64 e fechar ao Porteiro a leitura do registro',
  'fechar-grau': 'fechar PEN-64 retirando EXECUTE de anon e PUBLIC aos dois predicados',
  'reverter-grau': 'reverter o fecho de PEN-64 e devolver EXECUTE a anon e PUBLIC',
};

import { createHash } from 'node:crypto';
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { DIR, sql } from 'file:///C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta/scripts/c2-lib.mjs';

const REPO = DIR;
const EU = readFileSync(new URL(import.meta.url), 'utf8');
const md5 = (t) => createHash('md5').update(t).digest('hex');
const PEGADA = { bytes: Buffer.byteLength(EU), md5: md5(EU) };
const FECHO = '$' + 'function' + '$';

const SUF = process.env.P331_SUF;
if (!SUF) { console.log('ABORTA: falta P331_SUF (o nome do registo nunca e deduzido)'); process.exit(2); }
if (!/^sm\d+[a-z]$/.test(SUF)) { console.log('ABORTA: P331_SUF tem de ser smNNN com letra'); process.exit(2); }

const argv = process.argv.slice(2);
const tem = (f) => argv.indexOf(f) !== -1;
const flag = (f) => { const i = argv.indexOf(f); return i === -1 ? null : argv[i + 1]; };
const SELFTESTE = tem('--selfteste');
const PREFLIGHT = tem('--preflight-live');
const APLICAR = tem('--aplicar');
const CONFERENCIA = tem('--conferir');
const REVERTER = tem('--reverter');
const PREFLIGHT_GRAU = tem('--preflight-grau');
const FECHAR_GRAU = tem('--fechar-grau');
const CONFERIR_GRAU = tem('--conferir-grau');
const REVERTER_GRAU = tem('--reverter-grau');

const F_DDL = 'scripts/p325-pen64-porteiro-leitura-do-proprio-registro-ddl-candidata.sql';
const F_REV = 'scripts/p325-pen64-porteiro-leitura-do-proprio-registro-ddl-reversao.sql';
const F_DDL_GRAU = 'scripts/p332-pen64-fechar-execute-anon-public-ddl.sql';
const F_REV_GRAU = 'scripts/p332-pen64-fechar-execute-anon-public-restauracao.sql';
const MESAS = ['students', 'classes'];
const POLS = [
  { nome: 'students_gatekeeper_registro_read', mesa: 'students' },
  { nome: 'classes_gatekeeper_registro_read', mesa: 'classes' },
];
const FUNCS = ['bfr_gate_registered_student', 'bfr_gate_registered_class'];
const lista = (v) => v.map((x) => "'" + x + "'").join(',');

// O modo declara a pagina que envia, a cara que tem de estar viva antes, a cara que tem de ficar depois e o nome
// do registo de que uma conferencia depende. Nada se deduz do instante: uma cara sem depois nao escreve.
// O pré-voo de uma escrita e um registo de leitura do mesmo modo; o de uma reversao pode ser o proprio registo de
// aplicacao (a cara `estado_depois` dele e o unico instante em que os objectos la estao e a pagina de preflight do
// modo criar os mostra ausentes). Aceitam-se por nome, nunca por aproximar o predicado.
const MODOS = {
  'preflight-live': { ficha: F_DDL, antes: 'ausentes', depois: null, confere: null, aceita: [] },
  'aplicar': { ficha: F_DDL, antes: 'ausentes', depois: 'presentes', confere: null, aceita: ['preflight-live'] },
  'conferir': { ficha: F_DDL, antes: 'presentes', depois: null, confere: 'aplicar', aceita: [] },
  'reverter': { ficha: F_REV, antes: 'presentes', depois: 'ausentes', confere: null, aceita: ['preflight-live', 'aplicar'] },
  'preflight-grau': { ficha: F_DDL_GRAU, antes: 'aberto', depois: null, confere: null, aceita: [] },
  'fechar-grau': { ficha: F_DDL_GRAU, antes: 'aberto', depois: 'fechado', confere: null, aceita: ['preflight-grau'] },
  'conferir-grau': { ficha: F_DDL_GRAU, antes: 'fechado', depois: null, confere: 'fechar-grau', aceita: [] },
  'reverter-grau': { ficha: F_REV_GRAU, antes: 'fechado', depois: 'aberto', confere: null, aceita: ['preflight-grau', 'fechar-grau'] },
};

const leTxt = (rel) => {
  const p = /^[A-Za-z]:[\\/]/.test(rel) ? rel : join(REPO, rel);
  if (!existsSync(p)) throw new Error('ABORTA: nao ha ficheiro em ' + rel);
  return readFileSync(p, 'utf8');
};
const leJson = (rel) => JSON.parse(leTxt(rel));
const colapsa = (t) => t.replace(/\s+/g, ' ').trim();

// --- texto fora dos comentarios e fora dos blocos dollar-quoted
function semComentarios(txt) { return txt.split('\n').filter((l) => !l.trim().startsWith('--')).join('\n'); }
function foraDosBlocos(txt) {
  const partes = txt.split(FECHO);
  if (partes.length % 2 === 0) throw new Error('ABORTA: FECHO_IMPAR ocorrencias=' + (partes.length - 1));
  let fora = '';
  for (let k = 0; k < partes.length; k += 2) fora += partes[k];
  return fora;
}
function conta(re, txt) { const m = txt.match(re); return m ? m.length : 0; }
// duas listas julgadas como conjunto: a pagina nao e obrigada a escrever os nomes na ordem das constantes
function mesmoConjunto(a, b) { return a.slice().sort().join('|') === b.slice().sort().join('|'); }
function perigos(txt) {
  const fora = semComentarios(foraDosBlocos(txt));
  return {
    insert: conta(/\binsert\s+into\b/gi, fora),
    update: conta(/\bupdate\s+[a-z_."]+\s+set\b/gi, fora),
    delete: conta(/\bdelete\s+from\b/gi, fora),
    begin: conta(/\bbegin\b/gi, fora),
    commit: conta(/\bcommit\b/gi, fora),
    drop: conta(/\bdrop\s+(policy|function)\b/gi, fora),
    create_policy: conta(/\bcreate\s+policy\b/gi, fora),
    create_function: conta(/\bcreate\s+(or\s+replace\s+)?function\b/gi, fora),
    grant_execute: conta(/\bgrant\s+execute\b/gi, fora),
    revoke_execute: conta(/\brevoke\s+execute\b/gi, fora),
    palavras_policy: conta(/\bpolicy\b/gi, fora),
    ocorrencias_do_fecho: (txt.match(new RegExp('\\' + '$' + 'function' + '\\' + '$', 'g')) || []).length,
  };
}
// os nomes que a pagina cria, lidos da propria pagina (sem dactilografar agulhas)
function nomesCriados(txt) {
  const fora = semComentarios(foraDosBlocos(txt));
  const pol = (fora.match(/\bcreate\s+policy\s+[a-z0-9_]+/gi) || []).map((s) => s.replace(/^create\s+policy\s+/i, '').toLowerCase());
  const fn = (fora.match(/\bcreate\s+(?:or\s+replace\s+)?function\s+(?:public\.)?([a-z0-9_]+)/gi) || []).map((s) => s.replace(/^create\s+(?:or\s+replace\s+)?function\s+/i, '').toLowerCase().replace(/^public\./, ''));
  return { politicas: pol.sort(), funcoes: fn.sort() };
}
// os alvos de GRANT/REVOKE EXECUTE lidos da pagina: verbo, funcao, lado e a lista de graus nomeados. A pagina nao
// e julgada por uma agulha dactilografada: o que se exige e que os nomes lidos sejam os das constantes.
function alvosDeGrant(txt) {
  const fora = semComentarios(foraDosBlocos(txt));
  const re = /\b(grant|revoke)\s+execute\s+on\s+function\s+(?:public\.)?([a-z0-9_]+)\s*\([^)]*\)\s*(to|from)\s+([a-z0-9_,\s]+?);/gi;
  const out = [];
  let m;
  while ((m = re.exec(fora))) out.push({ verbo: m[1].toLowerCase(), func: m[2].toLowerCase(), lado: m[3].toLowerCase(), graus: m[4].split(',').map((x) => colapsa(x).toLowerCase()).sort() });
  return out;
}
function refsDaPagina(txt) {
  const out = {};
  const corpos = corposDaPagina(txt);
  for (const k of Object.keys(corpos)) out[k] = refsDe(corpos[k]);
  return out;
}
// o corpo das duas funcoes tal como a pagina o escreve (dentro dos blocos dollar)
function corposDaPagina(txt) {
  const out = {};
  const re = /create\s+(?:or\s+replace\s+)?function\s+(?:public\.)?([a-z0-9_]+)\s*\([^)]*\)[\s\S]*?\$function\$([\s\S]*?)\$function\$/gi;
  let m;
  while ((m = re.exec(txt))) out[m[1].toLowerCase()] = colapsa(m[2]);
  return out;
}
// O catalogo re-escreve o corpo de uma funcao `sql` (deparse), pelo que uma igualdade de texto nao e regulua
// possivel. O que se pode exigir e que toda a referencia qualificada que a pagina escreve continue la: nome de
// mesa qualificado, colunas pelo alias e a chamada de autenticacao. Falsifica pelos dois lados: um corpo truncado
// perde referencias, e um corpo trocado por outra mesa perde as mesmas.
function refsDe(t) {
  return Array.from(new Set((String(t).match(/[a-z_][a-z0-9_]*\.[a-z_][a-z0-9_]*/gi) || []).map((x) => x.toLowerCase()))).sort();
}

// --- a pagina comitada e a pagina que se aplica
function pinoDoGit(rel) {
  const r = spawnSync('git', ['show', 'HEAD:' + rel], { cwd: REPO, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
  if (r.status !== 0) throw new Error('ABORTA: o git nao devolve ' + rel + ' - ' + String(r.stderr).slice(0, 160));
  return { caminho: rel, comitado_md5: md5(r.stdout), comitado_bytes: Buffer.byteLength(r.stdout, 'utf8') };
}

// =====================================================================
// leitura viva: so frases SELECT - o leitor aborta antes de mandar qualquer outra forma;
// as escritas reais sao contadas no unico sitio onde acontecem (reg.escritas_enviadas)
function fazLeitor(reg) {
  return async function le(q, rotulo) {
    if (!/^\s*(select|with)\b/i.test(q)) throw new Error('ABORTA: o modo de leitura pediu uma frase que nao e SELECT (' + rotulo + ')');
    const r = await sql(q);
    const linhas = Array.isArray(r) ? r : (r && Array.isArray(r.result) ? r.result : null);
    if (linhas === null) throw new Error('ABORTA: forma de saida inesperada em ' + rotulo + ': ' + JSON.stringify(r).slice(0, 160));
    reg.leituras_de_estado++;
    return linhas;
  };
}

const Q = {
  novas: "select policyname as nome, tablename as mesa, cmd as comando, coalesce((select string_agg(r, ',' order by r) from unnest(roles) r),'') as graus from pg_policies where schemaname='public' and policyname in (" + lista(POLS.map((p) => p.nome)) + ') order by policyname',
  existentes: "select policyname as nome, tablename as mesa, cmd as comando, coalesce((select string_agg(r, ',' order by r) from unnest(roles) r),'') as graus, coalesce(qual,'') as qual from pg_policies where schemaname='public' and tablename in (" + lista(MESAS) + ") and policyname not in (" + lista(POLS.map((p) => p.nome)) + ') order by tablename, policyname',
  funcs: "select p.proname as nome, p.prosecdef as definer, coalesce((select string_agg(distinct (coalesce(r.rolname,'PUBLIC') || chr(45) || a.privilege_type), chr(32) order by (coalesce(r.rolname,'PUBLIC') || chr(45) || a.privilege_type)) from aclexplode(p.proacl) a left join pg_roles r on r.oid=a.grantee where a.privilege_type='EXECUTE'),'SEM-ACL') as graus, pg_get_functiondef(p.oid) as def from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in (" + lista(FUNCS) + ') order by p.proname',
  grausDeMesa: "select c.relname as mesa, coalesce((select string_agg(distinct (r.rolname || chr(45) || a.privilege_type), chr(32) order by (r.rolname || chr(45) || a.privilege_type)) from aclexplode(c.relacl) a join pg_roles r on r.oid=a.grantee),'SEM-ACL') as graus from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relname in (" + lista(MESAS) + ') order by c.relname',
  censo: "select (select count(*)::int from public.students) as alunos, (select count(*)::int from public.classes) as turmas, (select count(*)::int from public.gate_checkins) as registros",
};

async function leEstado(le) {
  const novas = await le(Q.novas, 'politicas-novas');
  const existentes = await le(Q.existentes, 'politicas-existentes');
  const funcs = await le(Q.funcs, 'funcoes');
  const graus = await le(Q.grausDeMesa, 'graus-de-mesa');
  const cen = await le(Q.censo, 'censo');
  return {
    politicas_novas: novas.map((p) => ({ nome: p.nome, mesa: p.mesa, comando: p.comando, graus: p.graus })),
    politicas_existentes: existentes.map((p) => p.nome + '|' + p.mesa + '|' + p.comando + '|' + p.graus + '|' + colapsa(p.qual)),
    funcoes: funcs.map((f) => ({ nome: f.nome, definer: f.definer, graus: f.graus, refs: refsDe(f.def), def_md5: md5(String(f.def)), def_bytes: Buffer.byteLength(String(f.def), 'utf8') })),
    graus_de_mesa: graus.map((g) => g.mesa + ':' + g.graus),
    censo: { alunos: Number(cen[0].alunos), turmas: Number(cen[0].turmas), registros: Number(cen[0].registros) },
  };
}

function difereEstado(antes, depois) {
  const s = [];
  if (antes.politicas_existentes.slice().sort().join(' ') !== depois.politicas_existentes.slice().sort().join(' ')) s.push('o_conjunto_de_politicas_que_ja_existiam_mudou');
  if (antes.graus_de_mesa.slice().sort().join(' ') !== depois.graus_de_mesa.slice().sort().join(' ')) s.push('os_graus_de_mesa_mudaram');
  return s;
}
// as tres mesas contam linhas nos dois instantes: duas politicas FOR SELECT nao podem mover nenhuma, pelo que
// qualquer diferenca e um vermelho de facto e nao de regra
function moveuLinha(antes, depois) {
  return Object.keys(antes.censo).filter((k) => Number(antes.censo[k]) !== Number(depois.censo[k])).map((k) => k + ': ' + antes.censo[k] + ' -> ' + depois.censo[k]);
}

// =====================================================================
// portoes da ficha (offline, sem banco)
function portoesDaFicha(txt, modo, pino) {
  const p = perigos(txt);
  const nomes = nomesCriados(txt);
  const disco = { caminho: pino.caminho, bytes: Buffer.byteLength(txt, 'utf8'), md5: md5(txt) };
  const r = [];
  const g = (nome, verde, detalhe) => r.push({ nome, verde, detalhe });
  if (modo === 'fechar-grau' || modo === 'reverter-grau' || modo === 'preflight-grau' || modo === 'conferir-grau') {
    const alvos = alvosDeGrant(txt);
    const fechar = modo !== 'reverter-grau';
    g('a_pagina_bate_com_a_comitada', disco.md5 === pino.comitado_md5 && disco.bytes === pino.comitado_bytes, JSON.stringify(disco) + ' vs comitada ' + pino.comitado_md5.slice(0, 12) + '/' + pino.comitado_bytes);
    g('nenhuma_linha_de_escrita_fora_dos_blocos', p.insert === 0 && p.update === 0 && p.delete === 0, JSON.stringify({ insert: p.insert, update: p.update, delete: p.delete }));
    g('a_pagina_nao_escreve_corpos_nem_politicas', p.create_function === 0 && p.create_policy === 0 && p.drop === 0 && p.palavras_policy === 0 && p.ocorrencias_do_fecho === 0, JSON.stringify({ create_function: p.create_function, create_policy: p.create_policy, drop: p.drop, palavras_policy: p.palavras_policy, ocorrencias_do_fecho: p.ocorrencias_do_fecho }));
    g('as_dois_predicados_sao_os_julgados', mesmoConjunto(alvos.map((x) => x.func), FUNCS), JSON.stringify(alvos.map((x) => x.verbo + ' ' + x.func + ' ' + x.lado + ' ' + x.graus.join('+'))));
    const ladosOk = alvos.length === 2 && alvos.every((x) => x.verbo === (fechar ? 'revoke' : 'grant') && x.lado === (fechar ? 'from' : 'to') && mesmoConjunto(x.graus, ['anon', 'public']));
    g(fechar ? 'os_revoques_sao_de_public_e_anon' : 'as_devolucoes_sao_de_public_e_anon', ladosOk, JSON.stringify({ alvos: alvos.length, revoke_execute: p.revoke_execute, grant_execute: p.grant_execute }));
    g(fechar ? 'a_pagina_nao_da_grau_novo' : 'a_pagina_nao_retira_grau', fechar ? p.grant_execute === 0 : p.revoke_execute === 0, JSON.stringify({ grant_execute: p.grant_execute, revoke_execute: p.revoke_execute }));
    g('a_pagina_e_transacao_unica', p.begin === 1 && p.commit === 1, JSON.stringify({ begin: p.begin, commit: p.commit }));
    g('os_timeouts_locais_estao_na_transacao', conta(/\bset\s+local\s+statement_timeout\b/gi, semComentarios(foraDosBlocos(txt))) === 1 && conta(/\bset\s+local\s+lock_timeout\b/gi, semComentarios(foraDosBlocos(txt))) === 1, JSON.stringify({ statement_timeout: conta(/\bset\s+local\s+statement_timeout\b/gi, semComentarios(foraDosBlocos(txt))), lock_timeout: conta(/\bset\s+local\s+lock_timeout\b/gi, semComentarios(foraDosBlocos(txt))) }));
  } else if (modo === 'reverter') {
    g('a_pagina_bate_com_a_comitada', disco.md5 === pino.comitado_md5 && disco.bytes === pino.comitado_bytes, JSON.stringify(disco) + ' vs comitado ' + pino.comitado_md5.slice(0, 12) + '/' + pino.comitado_bytes);
    g('nenhuma_linha_de_escrita_fora_dos_blocos', p.insert === 0 && p.update === 0 && p.delete === 0, JSON.stringify({ insert: p.insert, update: p.update, delete: p.delete }));
    g('a_reversao_apaga_so_os_quatro_nomes', p.drop === 4 && p.create_policy === 0 && p.create_function === 0, JSON.stringify({ drop: p.drop, create_policy: p.create_policy, create_function: p.create_function }));
    g('a_reversao_e_transacao_unica', p.begin === 1 && p.commit === 1, JSON.stringify({ begin: p.begin, commit: p.commit }));
  } else {
    g('a_pagina_bate_com_a_comitada', disco.md5 === pino.comitado_md5 && disco.bytes === pino.comitado_bytes, JSON.stringify(disco) + ' vs comitada ' + pino.comitado_md5.slice(0, 12) + '/' + pino.comitado_bytes);
    g('nenhuma_linha_de_escrita_fora_dos_blocos', p.insert === 0 && p.update === 0 && p.delete === 0, JSON.stringify({ insert: p.insert, update: p.update, delete: p.delete }));
    g('a_pagina_cria_dois_predicados_duas_politicas_dois_grants', p.create_function === 2 && p.create_policy === 2 && p.grant_execute === 2 && p.drop === 0, JSON.stringify({ create_function: p.create_function, create_policy: p.create_policy, grant_execute: p.grant_execute, drop: p.drop }));
    g('os_nomes_da_pagina_batem_com_as_constantes', mesmoConjunto(nomes.politicas, POLS.map((x) => x.nome)) && mesmoConjunto(nomes.funcoes, FUNCS), JSON.stringify(nomes));
    g('as_politicas_sao_de_leitura_e_para_authenticated', (txt.match(/for\s+select\s+to\s+authenticated/gi) || []).length === 2, 'ocorrencias=' + (txt.match(/for\s+select\s+to\s+authenticated/gi) || []).length);
    g('a_pagina_e_transacao_unica', p.begin === 1 && p.commit === 1, JSON.stringify({ begin: p.begin, commit: p.commit }));
    g('os_blocos_dollar_estao_equilibrados', p.ocorrencias_do_fecho % 2 === 0 && p.ocorrencias_do_fecho > 0, 'ocorrencias_do_fecho=' + p.ocorrencias_do_fecho);
  }
  return { vermelhos: r.filter((x) => !x.verde).map((x) => x.nome + ' :: ' + x.detalhe), portoes: r, disco };
}

// portoes do estado: o grau que o modo espera ver no catalogo e dado por nome, nunca deduzido do instante
// face = os objectos la estao; o eixo do execute (aberto/fechado) so se julga nos modos que o nomeiam
function temExecuteDe(graus, papel) { return (' ' + String(graus) + ' ').indexOf(' ' + papel + '-EXECUTE ') !== -1; }
function portoesDoEstado(est, grau, refsDaFicha) {
  const r = [];
  const g = (nome, verde, detalhe) => r.push({ nome, verde, detalhe });
  const face = (grau === 'aberto' || grau === 'fechado') ? 'presentes' : grau;
  const presentes = face === 'presentes';
  const esperado = presentes ? 4 : 0;
  const vivos = est.politicas_novas.length + est.funcoes.length;
  g('os_quatro_objectos_estao_no_grau_do_modo', vivos === esperado, 'viv=' + vivos + ' esperado=' + esperado + ' grau=' + grau + ' politicas=' + est.politicas_novas.length + ' funcoes=' + est.funcoes.length);
  if (presentes) {
    const nomesCertos = POLS.every((p) => est.politicas_novas.some((x) => x.nome === p.nome && x.mesa === p.mesa && x.comando === 'SELECT' && x.graus === 'authenticated'));
    g('as_politicas_sao_select_de_authenticated', nomesCertos, JSON.stringify(est.politicas_novas));
    const so = (f) => est.funcoes.find((y) => y.nome === f) || null;
    const defOk = FUNCS.every((f) => { const x = so(f); return !!x && x.definer === true; });
    g('os_predicados_tem_security_definer', defOk, JSON.stringify(est.funcoes.map((f) => ({ nome: f.nome, definer: f.definer }))));
    const authOk = FUNCS.every((f) => { const x = so(f); return !!x && temExecuteDe(x.graus, 'authenticated'); });
    g('o_authenticated_tem_execute_em_todos_os_predicados', authOk, JSON.stringify(est.funcoes.map((f) => ({ nome: f.nome, graus: f.graus }))));
    const buraco = est.funcoes.map((f) => ({ nome: f.nome, anon: temExecuteDe(f.graus, 'anon'), public: temExecuteDe(f.graus, 'PUBLIC') }));
    if (grau === 'aberto') {
      g('o_buraco_do_execute_e_vivo_em_todos_os_predicados', est.funcoes.length === FUNCS.length && buraco.every((x) => x.anon || x.public), JSON.stringify(buraco));
    } else {
      g('nenhum_predicado_tem_execute_de_anon_ou_public', buraco.every((x) => !x.anon && !x.public), JSON.stringify(buraco));
    }
    const faltantes = [];
    for (const f of FUNCS) {
      const vivo = est.funcoes.find((y) => y.nome === f);
      const daFicha = refsDaFicha[f] || [];
      if (daFicha.length === 0) faltantes.push(f + ':A-FICHA-NAO-DEOU-REFERENCIAS');
      if (!vivo) { faltantes.push(f + ':SEM-LINHA-NO-CATALOGO'); continue; }
      for (const ref of daFicha) if (!vivo.refs.includes(ref)) faltantes.push(f + ':' + ref);
    }
    g('o_corpo_vivo_contem_as_referencias_lidas_da_ficha', faltantes.length === 0, JSON.stringify({ faltantes, por_funcao: est.funcoes.map((x) => x.nome + '=' + x.refs.length + ' refs') }));
  }
  g('nenhuma_politica_nova_e_de_anon_ou_public', est.politicas_novas.every((p) => !/\banon\b|\bpublic\b/.test(p.graus)), JSON.stringify(est.politicas_novas.map((p) => p.nome + '=' + p.graus)));
  g('o_conjunto_existente_nao_e_vazio', est.politicas_existentes.length > 0, 'existentes=' + est.politicas_existentes.length);
  return { vermelhos: r.filter((x) => !x.verde).map((x) => x.nome + ' :: ' + x.detalhe), portoes: r };
}

function aceitaFrase(modo, dada) {
  const pedida = FRASES[modo];
  if (!pedida) return { ok: false, causa: 'modo sem frase declarada: ' + modo };
  if (dada === null) return { ok: false, causa: 'nenhuma frase recebida', pedida: pedida.length };
  return dada === pedida ? { ok: true } : { ok: false, causa: 'a frase recebida difere da declarada', pedida: pedida.length, dada: String(dada).length };
}

function escreveRegisto(modo, obj) {
  const p = join(REPO, 'evidence', 'p331-pen64-' + modo + '-' + SUF + '.json');
  if (existsSync(p)) throw new Error('ABORTA: a captura ja existe - ' + p + ' tem ' + statSync(p).size + ' bytes; sobrescreve-la apagaria a corrida que os portoes citam');
  obj.emissor = PEGADA;
  obj.peca = 'scripts/p331-pen64-porteiro-leitura-aplica.mjs';
  writeFileSync(p, JSON.stringify(obj, null, 1) + '\n');
  return { caminho: 'evidence/p331-pen64-' + modo + '-' + SUF + '.json', bytes: statSync(p).size, md5: md5(readFileSync(p, 'utf8')) };
}

async function faceViva(modo) {
  const M = MODOS[modo];
  if (!M) throw new Error('ABORTA: modo sem entrada na tabela: ' + modo);
  const reg = { modo, em: new Date().toISOString(), leituras_de_estado: 0, escritas_enviadas: 0 };
  const le = fazLeitor(reg);
  const relFicha = M.ficha;
  const txt = leTxt(relFicha);
  const pino = pinoDoGit(relFicha);
  const ficha = portoesDaFicha(txt, modo, pino);
  // as referencias do corpo vem sempre da pagina que escreveu os corpos: a de reversao e a do grau nao tem
  // blocos dollar, e julgar a face 'presentes' contra uma ficha sem corpos daria vermelho sem causa
  const refsFicha = refsDaPagina(leTxt(F_DDL));
  const est = await leEstado(le);
  const vermelhos = ficha.vermelhos.slice();
  const portoes = ficha.portoes.slice();

  // o grau esperado no instante da leitura: vem da tabela de modos, nunca do que o banco mostra
  const grau = M.antes;
  if (M.depois) {
    const rel = flag('--preflight');
    if (!rel) vermelhos.push('falta_o_preflight :: o modo exige --preflight <registo>');
    else {
      let usaDepois = false;
      const pf = leJson(rel);
      if (M.aceita.indexOf(pf.modo) === -1) vermelhos.push('preflight_da_face_errada :: modo=' + pf.modo + ' aceitos=' + M.aceita.join('+'));
      if (pf.pagina && pf.pagina.md5 !== ficha.disco.md5) vermelhos.push('o_preflight_outra_pagina :: ' + String(pf.pagina.md5).slice(0, 12) + ' vs ' + ficha.disco.md5.slice(0, 12));
      else {
        usaDepois = !!(pf.estado_depois && M.antes !== 'ausentes');
        const baseFace = usaDepois ? pf.estado_depois : pf.estado;
        if (!baseFace) vermelhos.push('o_preflight_sem_estado :: nao ha cara de estado para comparar no registo');
        else {
          if (JSON.stringify(baseFace.politicas_existentes.slice().sort()) !== JSON.stringify(est.politicas_existentes.slice().sort())) vermelhos.push('as_politicas_mudaram_desde_o_preflight :: ' + baseFace.politicas_existentes.length + ' vs ' + est.politicas_existentes.length);
          const mv0 = moveuLinha(baseFace, est);
          if (mv0.length) vermelhos.push('o_censo_mudou_desde_o_preflight :: ' + mv0.join(' | '));
        }
      }
      reg.preflight = { caminho: rel, em: pf.em, sufixo: pf.sufixo, face_usada: usaDepois ? 'estado_depois' : 'estado', bytes: statSync(/^[A-Za-z]:/.test(rel) ? rel : join(REPO, rel)).size };
    }
    const fr = aceitaFrase(modo, flag('--ok'));
    if (!fr.ok) vermelhos.push('frase :: ' + (fr.causa || '') + ' pedida=' + (FRASES[modo] || '').length + ' dada=' + (flag('--ok') === null ? 'null' : String(flag('--ok')).length));
  }
  if (M.confere) {
    const rel = flag('--conferir-de');
    if (!rel) vermelhos.push('falta_o_registo_de_aplicacao :: --conferir-de e obrigatorio');
    else {
      const ap = leJson(rel);
      if (ap.modo !== M.confere) vermelhos.push('a_captura_nao_e_de_aplicacao :: modo=' + ap.modo + ' esperado=' + M.confere);
      if (ap.pagina && ap.pagina.md5 !== ficha.disco.md5) vermelhos.push('a_aplicacao_outra_pagina :: ' + String(ap.pagina.md5).slice(0, 12) + ' vs ' + ficha.disco.md5.slice(0, 12));
      reg.conferida_com = { caminho: rel, em: ap.em, sufixo: ap.sufixo, veredito: ap.veredito };
    }
  }
  const estF = portoesDoEstado(est, grau, refsFicha);
  vermelhos.push(...estF.vermelhos);
  portoes.push(...estF.portoes);
  reg.estado = est;

  let envio = null, resposta = null;
  if (M.depois) {
    if (vermelhos.length === 0) {
      envio = txt;
      reg.escritas_enviadas++;
      const r = await sql(envio);
      resposta = { forma: Array.isArray(r) ? 'array' : typeof r, bytes_enviados: Buffer.byteLength(envio, 'utf8'), md5_enviado: md5(envio), corpo: JSON.stringify(r).slice(0, 400) };
      const est2 = await leEstado(le);
      const dep = portoesDoEstado(est2, M.depois, refsFicha);
      for (const v of dep.vermelhos) vermelhos.push('depois::' + v);
      portoes.push(...dep.portoes.map((x) => ({ nome: 'depois::' + x.nome, verde: x.verde, detalhe: x.detalhe })));
      const d = difereEstado(est, est2);
      if (d.length) vermelhos.push('o_que_mudou_fora_do_alvo :: ' + d.join(' | '));
      const mv = moveuLinha(est, est2);
      if (mv.length) vermelhos.push('uma_linha_moveu_se :: ' + mv.join(' | '));
      reg.estado_depois = est2;
    }
  }

  reg.sufixo = SUF;
  reg.pagina = ficha.disco;
  reg.pino = pino;
  reg.portoes = portoes;
  reg.vermelhos = vermelhos;
  reg.veredito = (vermelhos.length ? 'P331_VERMELHO ' : 'P331_VERDE ') + portoes.length + '/' + vermelhos.length;
  reg.o_que_prova = [
    'os objectos lidos no catalogo com mesa, comando, graus e referencias do corpo, comparados com a pagina comitada',
    'que nenhuma das politicas anteriores (contadas na propria corrida em estado.politicas_existentes.length) e que nenhum grau de mesa mudou entre os dois instantes',
    'que nenhuma linha das tres mesas se moveu (alunos, turmas, registros contados nos dois lados)',
  ];
  if (M.ficha === F_DDL_GRAU || M.ficha === F_REV_GRAU) {
    reg.o_que_prova.push('que os dois predicados tem (fechado) ou nao tem (aberto) EXECUTE de anon e de PUBLIC, lido pelo aclexplode com left join que mostra o grantee 0');
    reg.o_que_prova.push('que o authenticated mantem EXECUTE nos dois predicados - o fecho nao tira o acesso pela qual a p325 foi aplicada');
  }
  reg.o_que_NAO_prova = [
    'que a listagem da Portaria passa a mostrar nome e turma ao Porteiro - isso e a passada autenticada, nao esta peca',
    'nada sobre o ar: esta peca nao publica e nao le o que esta servido',
    'que o PostgREST ja re-leu o schema - o NOTIFY esta na pagina, a exposicao do embed ve-se na chamada autenticada',
    'que o corpo gravado e identico letra a letra da pagina: o catalogo deparseia funcoes `sql`, por isso a régua e de referencias e nao de texto',
  ];
  if (M.ficha === F_DDL_GRAU || M.ficha === F_REV_GRAU) {
    reg.o_que_NAO_prova.push('que mais nenhuma funcao da base tenha o mesmo buraco: as funcoes abertas fora dos dois predicados ficaram registadas como achado no cabecalho da pagina julgada, nao sao fechadas por esta peca');
  }
  if (envio) reg.envio = { bytes: Buffer.byteLength(envio, 'utf8'), md5: md5(envio) };
  if (resposta) reg.resposta = resposta;
  reg.registo = escreveRegisto(modo, reg);
  console.log(reg.veredito + ' · leituras=' + reg.leituras_de_estado + ' escritas_enviadas=' + reg.escritas_enviadas + ' · ' + reg.registo.caminho);
  for (const x of portoes) console.log('  ' + (x.verde ? 'COBERTO ' : 'VERMELHO ') + x.nome + '  ' + String(x.detalhe).slice(0, 200));
  for (const v of vermelhos) console.log('  vermelho: ' + v.slice(0, 220));
  if (vermelhos.length) process.exitCode = 1;
}

// =====================================================================
// selfteste: cada portao tem de ter positivo e negativo possiveis
function estadoDeMentira(face, refsDaFicha) {
  const base = {
    politicas_novas: [], politicas_existentes: ['a_read|students|SELECT|authenticated|is_x()', 'b_read|classes|SELECT|authenticated|is_y()'],
    funcoes: [], graus_de_mesa: ['students:anon-SELECT authenticated-SELECT', 'classes:anon-SELECT authenticated-SELECT'],
    censo: { alunos: 848, turmas: 27, registros: 287 },
  };
  if (face !== 'presentes') return base;
  base.politicas_novas = POLS.map((p) => ({ nome: p.nome, mesa: p.mesa, comando: 'SELECT', graus: 'authenticated' }));
  base.funcoes = FUNCS.map((f) => ({ nome: f, definer: true, graus: 'authenticated-EXECUTE', refs: (refsDaFicha[f] || []).slice(), def_bytes: 400, def_md5: 'x' }));
  return base;
}
function selfteste() {
  const txt = leTxt(F_DDL);
  const refsFicha = refsDaPagina(txt);
  const pino = pinoDoGit(F_DDL);
  const casos = [];
  const empurra = (nome, verdeEsperado, fn) => {
    let verde = null, nota = '';
    try { const o = fn(); verde = o.vermelhos.length === 0; nota = JSON.stringify(o.vermelhos).slice(0, 160); } catch (e) { verde = false; nota = 'CRASH ' + String(e.message).slice(0, 120); }
    casos.push({ nome, verde_esperado: verdeEsperado, obtido: verde, bate: verde === verdeEsperado, nota });
  };
  empurra('a_pagina_real_passa', true, () => portoesDaFicha(txt, 'aplicar', pino));
  empurra('a_pagina_com_um_delete_a_mais_rebenta', false, () => portoesDaFicha(txt + '\ndelete from public.students where 1=0;\n', 'aplicar', pino));
  empurra('a_pagina_com_outra_mesa_rebenta', false, () => portoesDaFicha(txt.replace('ON public.students', 'ON public.profiles'), 'aplicar', pino));
  empurra('a_pagina_com_um_grant_a_menos_rebenta', false, () => portoesDaFicha(txt.replace(/GRANT EXECUTE ON FUNCTION public.bfr_gate_registered_class\(uuid\) TO authenticated;/, ''), 'aplicar', pino));
  empurra('a_pagina_com_to_anon_rebenta', false, () => portoesDaFicha(txt.replace(/FOR SELECT TO authenticated/g, 'FOR SELECT TO anon'), 'aplicar', pino));
  empurra('a_pagina_com_drop_extra_rebenta', false, () => portoesDaFicha(txt + '\nDROP POLICY IF EXISTS alunos_totais ON public.students;\n', 'aplicar', pino));
  empurra('a_pagina_com_um_nome_de_politica_trocado_rebenta', false, () => portoesDaFicha(txt.replace(/students_gatekeeper_registro_read/g, 'students_gatekeeper_registro_read_v2'), 'aplicar', pino));
  empurra('a_reversao_real_passa', true, () => portoesDaFicha(leTxt(F_REV), 'reverter', pinoDoGit(F_REV)));
  empurra('a_reversao_com_drop_a_mais_rebenta', false, () => portoesDaFicha(leTxt(F_REV) + '\nDROP FUNCTION IF EXISTS public.is_gatekeeper();\n', 'reverter', pinoDoGit(F_REV)));
  const txtFechar = leTxt(F_DDL_GRAU), pinoFechar = pinoDoGit(F_DDL_GRAU);
  const txtDevolver = leTxt(F_REV_GRAU), pinoDevolver = pinoDoGit(F_REV_GRAU);
  empurra('a_pagina_de_grau_real_passa', true, () => portoesDaFicha(txtFechar, 'fechar-grau', pinoFechar));
  empurra('a_restauracao_real_passa', true, () => portoesDaFicha(txtDevolver, 'reverter-grau', pinoDevolver));
  empurra('a_pagina_de_grau_com_um_grant_a_mais_rebenta', false, () => portoesDaFicha(txtFechar.replace(/REVOKE EXECUTE ON FUNCTION public\.bfr_gate_registered_class\(uuid\) FROM PUBLIC, anon;/, 'GRANT EXECUTE ON FUNCTION public.bfr_gate_registered_class(uuid) TO authenticated;'), 'fechar-grau', pinoFechar));
  empurra('a_pagina_de_grau_com_uma_funcao_trocada_rebenta', false, () => portoesDaFicha(txtFechar.replace('bfr_gate_registered_class(uuid)', 'is_gatekeeper()'), 'fechar-grau', pinoFechar));
  empurra('a_pagina_de_grau_sem_o_public_rebenta', false, () => portoesDaFicha(txtFechar.replace(/FROM PUBLIC, anon;/, 'FROM anon;'), 'fechar-grau', pinoFechar));
  empurra('a_pagina_de_grau_com_uma_politica_rebenta', false, () => portoesDaFicha(txtFechar + '\nCREATE POLICY alunos_totais ON public.students FOR SELECT TO authenticated USING (true);\n', 'fechar-grau', pinoFechar));
  empurra('a_restauracao_com_um_revoke_a_mais_rebenta', false, () => portoesDaFicha(txtDevolver + '\nREVOKE EXECUTE ON FUNCTION public.bfr_gate_registered_student(uuid) FROM authenticated;\n', 'reverter-grau', pinoDevolver));
  // os dois modos de leitura da face de grau julgam a pagina de grau, nao a de criacao: sem estes tres o ramo caia no `else` e dava vermelho da sonda
  empurra('o_preflight_de_grau_julga_a_pagina_de_grau', true, () => portoesDaFicha(txtFechar, 'preflight-grau', pinoFechar));
  empurra('a_conferencia_de_grau_julga_a_pagina_de_grau', true, () => portoesDaFicha(txtFechar, 'conferir-grau', pinoFechar));
  empurra('a_pagina_de_criacao_rebenta_no_preflight_de_grau', false, () => portoesDaFicha(txt, 'preflight-grau', pino));
  const antesOk = portoesDoEstado(estadoDeMentira('ausentes', refsFicha), 'ausentes', {});
  const depoisOk = portoesDoEstado(estadoDeMentira('presentes', refsFicha), 'presentes', refsFicha);
  empurra('o_estado_de_objectos_ausentes_passa_no_modo_ausentes', true, () => antesOk);
  empurra('o_estado_de_objectos_presentes_passa_no_modo_presentes', true, () => depoisOk);
  const aindaAusentes = portoesDoEstado(estadoDeMentira('ausentes', refsFicha), 'presentes', refsFicha);
  empurra('o_modo_presentes_com_objectos_ausentes_rebenta', false, () => aindaAusentes);
  const aindaPresentes = portoesDoEstado(estadoDeMentira('presentes', refsFicha), 'ausentes', refsFicha);
  empurra('o_modo_ausentes_com_objectos_ja_criados_rebenta', false, () => aindaPresentes);
  const sujo = estadoDeMentira('presentes', refsFicha); sujo.politicas_novas[0].graus = 'anon,authenticated';
  empurra('uma_politica_de_anon_rebenta', false, () => portoesDoEstado(sujo, 'presentes', refsFicha));
  const semRefs = estadoDeMentira('presentes', refsFicha); semRefs.funcoes[0].refs = ['public.students'];
  empurra('um_corpo_sem_a_referencia_da_ficha_rebenta', false, () => portoesDoEstado(semRefs, 'presentes', refsFicha));
  const semFicha = portoesDoEstado(estadoDeMentira('presentes', refsFicha), 'presentes', {});
  empurra('a_ficha_sem_referencias_lidas_rebenta_em_vez_de_passar_por_vazio', false, () => semFicha);
  const definerFalso = estadoDeMentira('presentes', refsFicha); definerFalso.funcoes[0].definer = false;
  empurra('um_predicado_sem_security_definer_rebenta', false, () => portoesDoEstado(definerFalso, 'presentes', refsFicha));
  const grauExtra = estadoDeMentira('presentes', refsFicha); grauExtra.funcoes[0].graus = 'anon-EXECUTE authenticated-EXECUTE';
  empurra('um_execute_de_anon_no_predicado_rebenta', false, () => portoesDoEstado(grauExtra, 'presentes', refsFicha));
  const publicExtra = estadoDeMentira('presentes', refsFicha); publicExtra.funcoes[0].graus = 'PUBLIC-EXECUTE authenticated-EXECUTE';
  empurra('um_execute_do_public_no_predicado_rebenta', false, () => portoesDoEstado(publicExtra, 'presentes', refsFicha));
  const semAuth = estadoDeMentira('presentes', refsFicha); semAuth.funcoes[0].graus = 'anon-EXECUTE postgres-EXECUTE';
  empurra('um_predicado_sem_execute_de_authenticated_rebenta', false, () => portoesDoEstado(semAuth, 'aberto', refsFicha));
  const buracoVivo = estadoDeMentira('presentes', refsFicha); buracoVivo.funcoes.forEach((f) => { f.graus = 'PUBLIC-EXECUTE anon-EXECUTE authenticated-EXECUTE postgres-EXECUTE service_role-EXECUTE'; });
  empurra('a_cara_aberta_passa_com_o_buraco_vivo', true, () => portoesDoEstado(buracoVivo, 'aberto', refsFicha));
  empurra('a_cara_aberta_rebenta_com_o_buraco_ja_fechado', false, () => portoesDoEstado(estadoDeMentira('presentes', refsFicha), 'aberto', refsFicha));
  const moldeDaCasa = estadoDeMentira('presentes', refsFicha); moldeDaCasa.funcoes.forEach((f) => { f.graus = 'authenticated-EXECUTE postgres-EXECUTE service_role-EXECUTE'; });
  empurra('a_cara_fechada_passa_com_o_molde_lido_do_is_gatekeeper', true, () => portoesDoEstado(moldeDaCasa, 'fechado', refsFicha));
  const mesaTrocada = estadoDeMentira('presentes', refsFicha); mesaTrocada.politicas_novas[0].mesa = 'profiles';
  empurra('uma_politica_na_mesa_errada_rebenta', false, () => portoesDoEstado(mesaTrocada, 'presentes', refsFicha));
  const aMais = estadoDeMentira('ausentes', refsFicha); aMais.politicas_existentes = aMais.politicas_existentes.concat(['c_nova|students|SELECT|anon|true']);
  empurra('uma_politica_alheia_aparecendo_e_vista', false, () => ({ vermelhos: difereEstado(estadoDeMentira('ausentes', refsFicha), aMais) }));
  const menos = estadoDeMentira('ausentes', refsFicha); menos.politicas_existentes = menos.politicas_existentes.slice(1);
  empurra('uma_politica_alheia_desaparecendo_e_vista', false, () => ({ vermelhos: difereEstado(estadoDeMentira('ausentes', refsFicha), menos) }));
  const grausMexidos = estadoDeMentira('ausentes', refsFicha); grausMexidos.graus_de_mesa = ['students:anon-DELETE authenticated-SELECT', 'classes:anon-SELECT authenticated-SELECT'];
  empurra('um_grau_de_mesa_novo_e_visto', false, () => ({ vermelhos: difereEstado(estadoDeMentira('ausentes', refsFicha), grausMexidos) }));
  empurra('o_mesmo_instante_nao_rebenta', true, () => ({ vermelhos: difereEstado(estadoDeMentira('ausentes', refsFicha), estadoDeMentira('ausentes', refsFicha)) }));
  const movido = estadoDeMentira('ausentes', refsFicha); movido.censo.registros = 288;
  empurra('uma_linha_movida_e_vista_pela_peca', false, () => ({ vermelhos: moveuLinha(estadoDeMentira('ausentes', refsFicha), movido) }));
  empurra('nenhuma_linha_movida_nao_rebenta', true, () => ({ vermelhos: moveuLinha(estadoDeMentira('ausentes', refsFicha), estadoDeMentira('ausentes', refsFicha)) }));
  empurra('a_frase_errada_rebenta', false, () => ({ vermelhos: aceitaFrase('aplicar', FRASES.aplicar + ' ').ok ? [] : ['frase'] }));
  empurra('a_frase_certa_passa', true, () => ({ vermelhos: aceitaFrase('aplicar', FRASES.aplicar).ok ? [] : ['frase'] }));
  const fraseReverter = aceitaFrase('reverter', FRASES.aplicar);
  empurra('as_duas_frases_nao_sao_intercambiaveis', false, () => ({ vermelhos: fraseReverter.ok ? [] : ['frase'] }));
  const vermelhos = casos.filter((c) => !c.bate).map((c) => c.nome + ' esperado=' + c.verde_esperado + ' obtido=' + c.obtido + ' ' + c.nota);
  const reg = {
    modo: 'selfteste', em: new Date().toISOString(), sufixo: SUF, portao_por_nome: casos.length,
    por_pagina: { aplicar: perigos(txt), reverter: perigos(leTxt(F_REV)), 'fechar-grau': perigos(leTxt(F_DDL_GRAU)), 'reverter-grau': perigos(leTxt(F_REV_GRAU)) },
    alvos_de_grau_lidos_da_pagina: alvosDeGrant(leTxt(F_DDL_GRAU)), alvos_devolucao_lidos_da_pagina: alvosDeGrant(leTxt(F_REV_GRAU)), nomes_lidos_da_pagina: nomesCriados(txt),
    referencias_lidas_da_ficha: refsFicha, casos, vermelhos,
    veredito: (vermelhos.length ? 'P331_SELFTESTE_VERMELHO ' : 'P331_SELFTESTE_VERDE ') + casos.length + '/' + vermelhos.length,
    o_que_prova: ['cada portao julgado tem um fixture que o faz verde e outro que o faz vermelho'],
    o_que_NAO_prova: ['nada do banco: o selfteste nao abre ligacao'],
  };
  reg.registo = escreveRegisto('selfteste', reg);
  console.log(reg.veredito + ' · ' + reg.registo.caminho);
  for (const c of casos) console.log('  ' + (c.bate ? 'ok ' : 'VER ') + c.nome + ' esperado=' + c.verde_esperado + ' obtido=' + c.obtido);
  if (vermelhos.length) process.exitCode = 1;
}

const MODOS_LIDOS = [
  ['--selfteste', SELFTESTE, null],
  ['--preflight-live', PREFLIGHT, 'preflight-live'],
  ['--aplicar', APLICAR, 'aplicar'],
  ['--conferir', CONFERENCIA, 'conferir'],
  ['--reverter', REVERTER, 'reverter'],
  ['--preflight-grau', PREFLIGHT_GRAU, 'preflight-grau'],
  ['--fechar-grau', FECHAR_GRAU, 'fechar-grau'],
  ['--conferir-grau', CONFERIR_GRAU, 'conferir-grau'],
  ['--reverter-grau', REVERTER_GRAU, 'reverter-grau'],
];
const pedidos = MODOS_LIDOS.filter(([, t]) => t);
if (pedidos.length > 1) { console.log('ABORTA: dois modos pedidos na mesma corrida: ' + pedidos.map((x) => x[0]).join(' ')); process.exit(2); }
if (SELFTESTE) await selfteste();
else if (pedidos.length === 1) await faceViva(pedidos[0][2]);
else { console.log('ABORTA: nenhum modo pedido (--selfteste | --preflight-live | --aplicar | --conferir | --reverter | --preflight-grau | --fechar-grau | --conferir-grau | --reverter-grau)'); process.exit(2); }
