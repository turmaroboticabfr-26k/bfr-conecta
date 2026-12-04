#!/usr/bin/env node
// P303-PEN59-FACE-A-APLICA - aplicador da pagina p289 (face A: muda o estado duma concessao, apaga zero linhas).
//
// Porque nem o p275, nem o p299, nem o p302: os tres julgam pagina de catalogo. Esta pagina escreve UMA linha duma
// mesa que ja tem RLS, tres politicas e tres gatilhos, e o que tem de ficar igual nao e o catalogo - sao as outras
// seis colunas dessa linha, as duas contas de perfil alcancadas, os dois municipios, as escolas e, porque o
// historico e append-only desde a PEN-56, uma linha nova na mesa do historico com a cadeia encadeada no hash da
// anterior. Um aplicador de DDL nao tem como medir nada disso.
//
// A simetria do pre-voo, medida e nao supposta: as duas caras do p291 julgam estados diferentes. A corrida
// `evidence/p291-pen59-limpeza-preflight-sm187f.json` (face --reversao com a linha ainda `ativo`) deu 18/1 com o
// unico vermelho em `o_estado_do_banco_e_o_do_modo_pedido` e `a_reversao_repoe_os_valores_lidos` COBERTO com tres
// colunas comparadas. Dai a previsao que esta peca confere: aplicar a candidata inverte as duas caras - o portao de
// estado passa a verde e o de valores repostos passa a vermelho, porque a pagina de reversao devolve literals que ja
// nao sao o estado vivo. O vermelho de depois e medido e nomeado, nao tolerado em bloco, e e o que a ficha da
// reversao preve no seu cabecalho.
//
// Nada de uuid dactilografado: o alvo vem de `evidence/p288-censo-das-linhas-do-fixture-sm171d.json`
// (`banco.concessoes_do_alvo`), cujo caminho e a pegada vem do `procedencia` do proprio pre-voo; os outros tres
// uuids da pagina sao confrontados coluna a coluna com a linha viva. A conta afectada pinha-se por hash de doze
// letras, nunca por endereco eletronico.
//
// O OK desta corrida e o "ok para todos" do dono em 03/12, resposta a tabela cuja linha "PEN-57...61, DELETE de
// limpeza" exigia OK literal; as frases por objeto sao as declaradas nesta peca e a da reversao tem palavra propria
// que nao foi usada. Publicacao, mint, rotacao, push e a face B (apagar a linha do municipio do fixture) tem OK
// proprio - e a face B pede OK por linha.
//
// Uso:
//   P303_SUF=smNNNa node scripts/p303-pen59-face-a-aplica.mjs --selfteste
//   P303_APL_SUF=smNNNb node scripts/p303-pen59-face-a-aplica.mjs --ok "aplicar PEN-59 face A"
//   P303_APL_SUF=smNNNb node scripts/p303-pen59-face-a-aplica.mjs --reverter --ok "reverter PEN-59 face A"
//   P303_APL_SUF=smNNNc node scripts/p303-pen59-face-a-aplica.mjs --conferir --conferir-de evidence/<registo>
// `--regista-recusa` grava a recusa previa ao banco. O mesmo carimbo nao corre duas vezes, em nenhum dos tres modos.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sql } from './c2-lib.mjs';

const AQUI = dirname(fileURLToPath(import.meta.url));
const REPO = dirname(AQUI);
const EU = readFileSync(join(AQUI, 'p303-pen59-face-a-aplica.mjs'));
const BRUTO = String.fromCharCode(10);
const ASPA = String.fromCharCode(39);
const argv = process.argv.slice(2);
const tem = (n) => argv.includes('--' + n);
const flag = (n) => { const i = argv.indexOf('--' + n); return i < 0 ? null : argv[i + 1]; };
const md5 = (b) => createHash('md5').update(b).digest('hex');
const caminhoReal = (p) => (isAbsolute(p) ? p : join(REPO, p));
const normal = (t) => String(t === undefined || t === null ? '' : t).replace(/\s+/g, ' ').trim();
const unicos = (l) => [...new Set(l || [])].sort();
const lit = (v) => ASPA + String(v) + ASPA;
const oito = (v) => String(v || '').slice(0, 8);
const estavel = (o) => JSON.stringify(Object.keys(o || {}).sort().map((k) => [k, o[k]]));
const RE_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const soUuid = (v) => RE_UUID.test(String(v || '').toLowerCase());
// As linhas de comentario saem antes de contar: a prosa das proprias paginas nomeia UPDATE, DELETE e INSERT, e uma
// varredura sobre o ficheiro inteiro contaria a explicacao como escrita. O quadro e o mesmo que o pre-voo declara no
// registo, e a clausula `o_quadro_de_leitura_e_o_mesmo` confere isso em vez de o supor.
const semComentario = (t) => String(t).split(BRUTO).map((l) => { const i = l.indexOf('--'); return i < 0 ? l : l.slice(0, i); }).join(BRUTO);
const transacaoUnica = (t) => {
  const L = String(semComentario(t)).split(BRUTO).map((l) => l.trim()).filter((l) => l.length > 0);
  const ini = L.filter((l) => /^BEGIN;$/i.test(l)).length;
  const fim = L.filter((l) => /^COMMIT;$/i.test(l)).length;
  const rb = L.filter((l) => /^ROLLBACK;/i.test(l)).length;
  const primeiro = L.find((l) => /;$/i.test(l)) || '';
  const ultimo = L.filter((l) => /;$/i.test(l)).pop() || '';
  return { ok: ini === 1 && fim === 1 && rb === 0 && /^BEGIN;$/i.test(primeiro) && /^COMMIT;$/i.test(ultimo), inicios: ini, fins: fim, rollback: rb, primeiro: primeiro, ultimo: ultimo };
};
const nomesDePublic = (t) => unicos((semComentario(t).match(/\bpublic\s*\.\s*[a-z_][a-z0-9_]*/gi) || []).map((s) => String(s).toLowerCase().replace(/public\s*\.\s*/, '')));
const posicoesDe = (texto, agulha) => { const t = String(texto); const out = []; if (!agulha.length) return out; for (let i = t.indexOf(agulha); i >= 0; i = t.indexOf(agulha, i + agulha.length)) out.push(i); return out; };
const leDisco = (c) => { const b = readFileSync(caminhoReal(c)); return { caminho: c, bytes: b.length, md5: md5(b), texto: b.toString('utf8') }; };
const ficha = (x) => ({ caminho: x.caminho, bytes: x.bytes, md5: x.md5 });
// As duas classes que um registo nao pode carregar: segredo e dado pessoal. Compostas em tempo de execucao para que
// este fonte nao seja portador do proprio padrao; os fixtures dos dois sentidos, no selfteste, provam que disparam.
const RE_CREDENCIAL = new RegExp(['ey' + 'J[\\w-]{12,}', 'pass' + 'word', 'alter role', 'service' + '_key'].join('|'), 'gi');
const RE_PESSOAL = new RegExp(['[A-Za-z0-9._%+-]' + '+@' + '[A-Za-z0-9.-]+\\.[A-Za-z]' + '{2,}', 'cr' + 'edential'].join('|'), 'gi');
const conta = (re, t) => (String(t).match(new RegExp(re.source, re.flags)) || []).length;

const P = {
  peca: 'PEN-59 face A', pagina: 'p289', token: 'P291',
  pref: 'scripts/p291-pen59-limpeza-preflight.mjs', envSuf: 'P291_SUF', envAntes: 'P303_ESTADO_ANTES',
  prefixoPreVoo: 'p291-pen59-limpeza-preflight-',
  frase: 'aplicar PEN-59 face A', fraseRev: 'reverter PEN-59 face A',
};
const MESA_G = 'bfr_municipal_access_grants';
const MESA_H = 'bfr_municipal_grant_history';
const MESA_M = 'bfr_municipalities';
const MESA_P = 'profiles';
const MESA_E = 'schools';
const OK_ORIGEM = [
  'ok para todos',
  'do dono em 03/12, resposta a tabela cuja linha "PEN-57...61, DELETE de limpeza" exigia OK literal; as frases por',
  'objeto sao as declaradas nesta peca; a frase da reversao tem palavra propria e nao foi usada. Publicacao, mint,',
  'rotacao e push tem OK proprio, e a face B (apagar a linha do municipio do fixture) pede OK por linha.',
].join(' ');
// Os dois estados, por modo. `nulo` e `preenchido` sao classes e nao valores: e o que a pagina escreve e o que a
// linha devolve, medidos nos dois instantes por esta peca.
const CARAS = {
  aplicacao: {
    lado: 'candidata', outra: 'reversao',
    antes: { status: 'ativo', revoked_at: 'nulo', revoked_by: 'nulo' },
    depois: { status: 'revogado', revoked_at: 'preenchido', revoked_by: 'preenchido' },
    literal_de_status: 'revogado', histo_operacao: 'update',
    vermelhos_esperados_de_depois: ['a_reversao_repoe_os_valores_lidos'],
    vermelho_esperado_de_antes: ['o_estado_do_banco_e_o_do_modo_pedido'],
  },
  reversao: {
    lado: 'reversao', outra: 'candidata',
    antes: { status: 'revogado', revoked_at: 'preenchido', revoked_by: 'preenchido' },
    depois: { status: 'ativo', revoked_at: 'nulo', revoked_by: 'nulo' },
    literal_de_status: 'ativo', histo_operacao: 'update',
    vermelhos_esperados_de_depois: [],
    vermelho_esperado_de_antes: ['o_estado_do_banco_e_o_do_modo_pedido', 'as_linhas_alvo_batem_com_o_snapshot_coluna_a_coluna', 'o_estado_vivo_do_alvo_e_o_do_censo'],
  },
};
// A classe de portao que julga estado, lida do registo do pre-voo de antes de escrever: um vermelho fora desta classe
// significa que as paginas ou o catalogo mudaram, e a peca recusa antes de tocar no banco.
const CLASSE_DE_ESTADO = ['o_estado_do_banco_e_o_do_modo_pedido', 'o_estado_vivo_do_alvo_e_o_do_censo', 'as_linhas_alvo_batem_com_o_snapshot_coluna_a_coluna', 'a_reversao_repoe_os_valores_lidos'];
const COLUNAS_NOMEADAS = ['status', 'revoked_at', 'revoked_by'];
const MINIMO_PORTOES = 19;
const PREFIXOS_DE_REGISTO = {
  aplicacao: 'p303-pen59-face-a-aplica-aplicacao-',
  reversao: 'p303-pen59-face-a-aplica-reversao-',
  conferencia: 'p303-pen59-face-a-conferencia-',
  selfteste: 'p303-pen59-face-a-selfteste-',
  recusa: 'p303-pen59-face-a-recusa-',
};
const REGEX_DO_PINO = new RegExp('^' + PREFIXOS_DE_REGISTO.aplicacao + '\\d{8}T\\d{6}Z\\.json$');
const REGISTO_DE_ESCRITA = (p) => REGEX_DO_PINO.test(String(p).replace(/\\/g, '/').split('/').pop());
const carimboDe = (d) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
const nomeDoModo = (c, r) => (c === true ? 'conferencia' : r === true ? 'reversao' : 'aplicacao');
// ---- o que e uma pagina DML desta familia, contado por classes -----------------------------------------------
const CLASSES = ['update_fora_de_funcao', 'insert_into', 'delete_from', 'truncate', 'drop', 'alter_table', 'create', 'grant', 'revoke', 'comment_on', 'set_local', 'notify', 'begin', 'commit', 'credencial', 'pessoal'];
const CENSO_ESPERADO = { update_fora_de_funcao: 1, insert_into: 0, delete_from: 0, truncate: 0, drop: 0, alter_table: 0, create: 0, grant: 0, revoke: 0, comment_on: 0, set_local: 2, notify: 1 };
const ZEROS = CLASSES.filter((k) => CENSO_ESPERADO[k] === 0);
const perigos = (t) => {
  const nu = semComentario(t);
  const s = normal(nu).toLowerCase();
  const n = (re) => (nu.match(re) || []).length;
  return {
    update_fora_de_funcao: n(/\bUPDATE\s+public\s*\./gi), insert_into: n(/\bINSERT\s+INTO\b/gi), delete_from: n(/\bDELETE\s+FROM\b/gi),
    truncate: n(/\bTRUNCATE\b/gi), drop: n(/\bDROP\s+(TABLE|COLUMN|POLICY|TRIGGER|FUNCTION|INDEX)\b/gi),
    alter_table: n(/\bALTER\s+TABLE\b/gi), create: n(/\bCREATE\b/gi),
    grant: n(/^\s*GRANT\s/gim), revoke: n(/^\s*REVOKE\s/gim), comment_on: n(/\bCOMMENT\s+ON\b/gi),
    set_local: n(/\bSET\s+LOCAL\b/gi), notify: n(/\bNOTIFY\s+pgrst\b/gi),
    begin: n(/^\s*BEGIN\s*;/gim), commit: n(/^\s*COMMIT\s*;/gim),
    credencial: conta(RE_CREDENCIAL, nu), pessoal: conta(RE_PESSOAL, nu),
    forcas: n(/\bCASCADE\b/gi), sql_no: (s.match(/\btruncate\b|\bdrop\b|\bdelete\b|\bupdate\b/g) || []).length - (n(/\bUPDATE\s+public\s*\./gi) + n(/\bDELETE\s+FROM\b/gi) + n(/\bTRUNCATE\b/gi) + n(/\bDROP\s+(TABLE|COLUMN|POLICY|TRIGGER|FUNCTION|INDEX)\b/gi)),
  };
};
// ---- a linha de ficha e a anatomia do SQL ----------------------------------------------------------------------
const medidaDaFicha = (texto) => {
  const m = /^--\s*MEDIDA:\s*(.+)$/m.exec(String(texto));
  if (!m) throw new Error('P303_ABORTA: a pagina nao traz linha MEDIDA');
  const saida = {};
  for (const par of normal(m[1]).split(' ')) {
    const p = par.split('=');
    if (p.length !== 2 || /^\d+$/.test(p[1]) === false) throw new Error('P303_ABORTA: par fora da forma chave=inteiro na linha MEDIDA: ' + par);
    saida[p[0]] = Number(p[1]);
  }
  return saida;
};
const nomesDaFicha = (texto) => {
  const m = /^--\s*NOMES:\s*(.+)$/m.exec(String(texto));
  if (!m) throw new Error('P303_ABORTA: a pagina nao traz linha NOMES');
  const saida = {};
  for (const par of normal(m[1]).split(' ')) {
    const p = par.split('=');
    if (p.length !== 2) throw new Error('P303_ABORTA: par fora da forma chave=lista na linha NOMES: ' + par);
    saida[p[0]] = p[1].split(',').map((x) => normal(x)).filter((x) => x.length > 0);
  }
  return saida;
};
const formaDoValor = (v) => {
  // O elenco `::uuid` nao faz parte do valor: sem o tirar, o literal mais o elenco caia em `outra` e a pagina
  // deixaria de se comparar com o alvo lido do censo.
  const s = normal(v).replace(/::[a-z_]+/gi, '');
  if (!s.length) return { forma: 'vazio', valor: s };
  if (/^null$/i.test(s)) return { forma: 'nulo', valor: null };
  if (s.length >= 2 && s.charAt(0) === ASPA && s.charAt(s.length - 1) === ASPA) return { forma: 'literal', valor: s.slice(1, -1) };
  if (s.indexOf('(') >= 0) return { forma: 'funcao', valor: s };
  if (/^[a-z_][a-z0-9_]*$/i.test(s)) return { forma: 'coluna', valor: s.toLowerCase() };
  return { forma: 'outra', valor: s };
};
// A virgula dentro duma aspa nao separa duas colunas: sem esta guarda, SET a = 'x, y' leria como dois pares e o
// leitor inventaria uma coluna que a pagina nao escreve. Os fixtures do selfteste dao positivo e negativo.
const dividePorVirgula = (s) => {
  const out = []; let cur = ''; let dentro = false;
  for (const ch of String(s)) {
    if (ch === ASPA) { dentro = !dentro; cur += ch; continue; }
    if (ch === ',' && dentro === false) { out.push(cur); cur = ''; continue; }
    cur += ch;
  }
  out.push(cur);
  return out;
};
const paresDe = (corpo) => dividePorVirgula(corpo).map((bruto) => normal(bruto)).map((p) => {
  const m = /^\s*([a-z_][a-z0-9_]*)\s*(?:::[a-z]+)?\s*=\s*(.+)$/i.exec(p);
  if (!m) return { coluna: normal(p), forma: 'fora_da_forma', valor: '' };
  const f = formaDoValor(m[2]);
  return { coluna: m[1].toLowerCase(), forma: f.forma, valor: f.valor };
});
const predicadoDe = (chunk) => {
  const t = normal(chunk);
  const ini = /\bwhere\b/i.exec(t);
  if (!ini) return { tem_where: false, tem_or: false, condi: [], corpo: '' };
  const corpo = t.slice(ini.index).replace(/;.*$/, '');
  const peda = corpo.replace(/^\s*where\b/i, '').split(/\s+and\s+/i);
  const condi = peda.map((p) => {
    const s = normal(p);
    const m = /^([a-z_][a-z0-9_]*)\s*(is\s+not\s+null|is\s+null|<>|!=|=)\s*(.*)$/i.exec(s);
    if (!m) return { coluna: s, op: 'fora_da_forma', valor: s, forma: 'fora_da_forma' };
    const op = normal(m[2]).toLowerCase();
    if (/^is\b/.test(op)) return { coluna: m[1].toLowerCase(), op: op, valor: null, forma: op.indexOf('not') >= 0 ? 'nulo_negado' : 'nulo' };
    const f = formaDoValor(m[3]);
    return { coluna: m[1].toLowerCase(), op: '=', valor: f.valor, forma: f.forma };
  });
  return { tem_where: true, tem_or: /\bor\b/i.test(corpo), condi: condi, corpo: normal(corpo) };
};
const chunkAte = (t, desde) => { const ate = t.indexOf(';', desde); return t.slice(desde, ate < 0 ? t.length : ate); };
const anatomia = (texto) => {
  const t = semComentario(String(texto));
  const escritas = [];
  for (const m of t.matchAll(/\b(update|insert\s+into|delete\s+from)\s+(?:([a-z_][a-z0-9_]*)\.)?([a-z_][a-z0-9_]*)/gi)) {
    const chunk = chunkAte(t, m.index);
    const ini = /\bset\b/i.exec(chunk);
    const fimWhere = /\bwhere\b/i.exec(chunk);
    escritas.push({
      verbo: normal(m[1]).toUpperCase().replace(/\s+/g, '_'),
      mesa: (m[2] ? m[2] + '.' : '') + m[3],
      index: m.index, chunk: normal(chunk),
      set: ini ? paresDe(chunk.slice(ini.index + 3, fimWhere ? fimWhere.index : chunk.length)) : [],
      onde: predicadoDe(chunk),
    });
  }
  const guardas = [];
  for (const g of t.matchAll(/DO\s+\$\$([\s\S]*?)\$\$/gi)) {
    const corpo = String(g[1]);
    const ini = /\bselect\b/i.exec(corpo);
    const ate = corpo.indexOf(';', ini ? ini.index : 0);
    guardas.push({
      index: g.index,
      tem_exceccao: /RAISE\s+EXCEPTION/i.test(corpo),
      aborta_por_contagem: /(<>)\s*1|(!=)\s*1/.test(corpo),
      select: ini ? normal(corpo.slice(ini.index, ate < 0 ? corpo.length : ate)) : '',
      onde: predicadoDe(ini ? corpo.slice(ini.index) : corpo),
      mesas: nomesDePublic(corpo),
    });
  }
  return { escritas: escritas, guardas: guardas, uuids: unicos((t.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi) || []).map((x) => x.toLowerCase())) };
};
// ---- o que se herda do pre-voo, lido do fonte dele em tempo de execucao ---------------------------------------
// O caminho do censo e os caminhos das duas paginas vivem no p291. Re-escreve-los aqui seria a segunda instancia do
// mesmo vocabulario, e a que envelhece e sempre a mais nova: por isso se leem do fonte e a peca ABORTA se nao os le.
const extraiConst = (texto, nome) => {
  const i = String(texto).indexOf('const ' + nome + ' = ');
  if (i < 0) throw new Error('P303_ABORTA: o pre-voo nao declara a const ' + nome + ' no seu fonte');
  const m = /=\s*'([^']+)'\s*;?\s*$/m.exec(String(texto).slice(i, i + 400));
  if (!m) throw new Error('P303_ABORTA: a const ' + nome + ' do pre-voo nao e uma string simples');
  return m[1];
};
const blocoDaPagina = (texto, pag) => {
  const i = String(texto).indexOf(pag + ': {');
  if (i < 0) throw new Error('P303_ABORTA: o pre-voo nao declara o bloco da pagina ' + pag + ' no seu fonte');
  const ate = String(texto).indexOf('},', i);
  const bocado = String(texto).slice(i, ate < 0 ? i + 700 : ate + 1);
  const a = /candidata:\s*'([^']+)'/ .exec(bocado);
  const b = /reversao:\s*'([^']+)'/ .exec(bocado);
  const e = /estado_pedido:\s*\{([^}]*)\}/.exec(bocado);
  if (!a || !b || !e) throw new Error('P303_ABORTA: o bloco ' + pag + ' nao declara as duas paginas e o estado pedido');
  const ep = {};
  for (const par of normal(e[1]).split(',')) { const p = par.split(':'); if (p.length === 2) ep[normal(p[0]).replace(/'/g, '')] = normal(p[1]).replace(/'/g, '').replace('MESA_G', MESA_G); }
  return { candidata: a[1], reversao: b[1], estado_pedido: ep };
};
const portoesDoFonte = (texto) => {
  const l = unicos((String(texto).match(/\bgate\('([a-z0-9_]+)'/g) || []).map((s) => String(/'([a-z0-9_]+)'/.exec(s)[1])));
  if (l.length < MINIMO_PORTOES) throw new Error('P303_ABORTA: o fonte do pre-voo declara ' + l.length + ' portoes, menos do que o minimo ' + MINIMO_PORTOES);
  return l;
};
// A linha assinada: P291_<FACE>_P289 <verdes>/<vermelhos>. Um stdout de erro nao tem esta forma, e o leitor recusa-o
// em vez de contar zero vermelhos - o fixture do selfteste prova que dispara.
const leLinhaDoPreVoo = (saida) => {
  const m = new RegExp(P.token + '_([A-Z]+)_P289\\s+(\\d+)/(\\d+)').exec(String(saida || ''));
  if (!m) return null;
  return { face: m[1] === 'REVERSAO' ? 'reversao' : 'candidata', verdes: Number(m[2]), vermelhos: Number(m[3]), linha: normal(m[0]) };
};
// ---- o estado vivo: so leitura, com as leituras e as escritas tentadas contadas --------------------------------
let leiturasDeEstado = 0;
let escritasTentadas = 0;
const eSoLeitura = (t) => /^\s*(select|with)\b/i.test(String(t || ''));
const qRows = async (txt) => { if (!eSoLeitura(txt)) { escritasTentadas++; throw new Error('P303_ABORTA: o leitor desta peca nao aceita frase que nao seja SELECT: ' + String(txt).slice(0, 60)); } leiturasDeEstado++; return await sql(txt); };
const q1 = async (txt, nome) => { const r = await qRows(txt, nome); if (!Array.isArray(r) || r.length < 1) throw new Error('P303_ABORTA: a leitura ' + nome + ' nao devolveu linha'); return r[0]; };
const qInt = async (txt, nome) => Number((await q1(txt, nome)).n);
const CLASSIFICA = (v) => (v === null || v === undefined ? 'nulo' : 'preenchido');
const estado = async (alvoId, concedidaEm) => {
  if (!soUuid(alvoId)) throw new Error('P303_ABORTA: o alvo lido do censo nao tem forma de uuid: ' + String(alvoId).slice(0, 40));
  const daMesa = (m) => lit('public.' + m);
  // Uma referencia de mesa nao e um texto: as aspas simples dao string e o servidor rebate em 42601. A forma
  // aspera e para FROM e JOIN; a aspitada so serve ao cast de regclass, onde a string e o argumento certo.
  const refMesa = (m) => 'public.' + m;
  const linha = await q1('select to_jsonb(g) as j from ' + refMesa(MESA_G) + ' g where g.id = ' + lit(alvoId) + '::uuid', 'alvo');
  if (!linha.j || !soUuid(linha.j.id)) throw new Error('P303_ABORTA: a linha do alvo nao traz uuid');
  const r = linha.j;
  const contas = unicos([r.profile_id, r.granted_by, r.revoked_by].filter((x) => soUuid(x)));
  if (contas.length < 1) throw new Error('P303_ABORTA: a linha do alvo nao nomeia conta com forma de uuid');
  const [conc, histo, histRows, mun, perfis, escolas, escolasPorMunicipio, politicas, camadas, gatilhos, grausDelete, bypass, grantsAcl] = await Promise.all([
    qRows('select id::text as id, municipal_role as role, status, profile_id::text as conta, granted_by::text as concessionario, granted_at::text as granted_at from ' + refMesa(MESA_G) + ' order by 1', 'concessoes'),
    qRows('select count(*)::int as n from ' + refMesa(MESA_H), 'historico'),
    qRows('select seq::text as seq, grant_id::text as grant_id, operacao, mudou_papel as papel, anterior_hash as ah, registro_hash as rh from ' + refMesa(MESA_H) + ' order by seq::bigint', 'seqs'),
    qRows('select id::text as id, name, uf, code_ibge::text as code_ibge, created_at::text as created_at, (created_at = updated_at) as igual_a_updated_at from ' + refMesa(MESA_M) + ' order by 1', 'municipios'),
    qRows('select id::text as id, role, (created_at < ' + lit(concedidaEm) + '::timestamptz) as anterior_a_concessao from ' + refMesa(MESA_P) + ' where id::text in (' + contas.map((x) => lit(x)).join(',') + ') order by 1', 'perfis'),
    q1('select count(*)::int as n from ' + refMesa(MESA_E), 'escolas'),
    qRows('select municipality_id::text as m, count(*)::int as n from ' + refMesa(MESA_E) + ' group by 1 order by 1', 'escolas_por_municipio'),
    qRows('select tablename as mesa, policyname as pol, cmd as cmd from pg_policies where schemaname = ' + lit('public') + ' and tablename in (' + [MESA_G, MESA_H, MESA_M].map((x) => lit(x)).join(',') + ') order by 1, 2, 3', 'politicas'),
    qRows('select c.relname::text as mesa, c.relrowsecurity as rls, c.relforcerowsecurity as forca, coalesce((select count(*) from pg_policy p where p.polrelid = c.oid and p.polcmd in (' + lit('d') + ',' + lit('*') + ')), 0)::int as tem_pol_de_apagar from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = ' + lit('public') + ' and c.relname in (' + [MESA_G, MESA_H, MESA_M].map((x) => lit(x)).join(',') + ') order by 1', 'camadas'),
    qRows('select event_object_table as mesa, trigger_name as nome, event_manipulation as evento, action_orientation as orientacao from information_schema.triggers where event_object_schema = ' + lit('public') + ' and event_object_table in (' + [MESA_G, MESA_H, MESA_M].map((x) => lit(x)).join(',') + ') order by 1, 2, 3', 'gatilhos'),
    qRows('select c.relname::text as mesa, a.privilege_type as grau, coalesce(r.rolname, ' + lit('(sem papel)') + ') as papel from pg_class c join pg_namespace n on n.oid = c.relnamespace cross join lateral aclexplode(c.relacl) a left join pg_roles r on r.oid = a.grantee where n.nspname = ' + lit('public') + ' and c.relname in (' + [MESA_G, MESA_H, MESA_M].map((x) => lit(x)).join(',') + ') and a.privilege_type = ' + lit('DELETE') + ' order by 1, 2, 3', 'graus_de_apagar'),
    qRows('select rolname::text as n from pg_roles where rolbypassrls order by 1', 'bypass'),
    qRows('select coalesce(r.rolname, ' + lit('(sem papel)') + ') as papel from pg_class c cross join lateral aclexplode(c.relacl) a left join pg_roles r on r.oid = a.grantee where c.oid = ' + daMesa(MESA_G) + '::regclass order by 1', 'acl_da_mesa'),
  ]);
  const quebras = [];
  for (let i = 1; i < histRows.length; i++) if (String(histRows[i].ah) !== String(histRows[i - 1].rh)) quebras.push(String(histRows[i].seq) + ':' + normal(histRows[i].ah) + '/' + normal(histRows[i - 1].rh));
  const doAlvo = histRows.filter((h) => String(h.grant_id).toLowerCase() === String(alvoId).toLowerCase());
  const bypassLista = bypass.map((b) => String(b.n));
  const saltadores = unicos(grantsAcl.map((g) => String(g.papel)).filter((p) => bypassLista.indexOf(p) >= 0));
  return {
    alvo: {
      id: String(r.id), status: r.status === undefined ? null : String(r.status), municipal_role: String(r.municipal_role),
      profile_id: String(r.profile_id), granted_by: String(r.granted_by), revoked_by: r.revoked_by === null || r.revoked_by === undefined ? null : String(r.revoked_by),
      municipality_id: String(r.municipality_id), granted_at: r.granted_at === null || r.granted_at === undefined ? null : String(r.granted_at),
      revoked_at: r.revoked_at === null || r.revoked_at === undefined ? null : String(r.revoked_at),
      revoked_at_estado: CLASSIFICA(r.revoked_at), revoked_by_estado: CLASSIFICA(r.revoked_by),
      colunas: unicos(Object.keys(r)), retrato: estavel(r),
    },
    concessoes: conc.map((g) => ({ id: oito(g.id), role: g.role, status: g.status, conta: oito(g.conta), concessionario: oito(g.concessionario), granted_at: String(g.granted_at || '').slice(0, 19) })),
    linhas_da_mesa: conc.length,
    histograma: conc.reduce((acc, g) => { acc[g.status] = (acc[g.status] || 0) + 1; return acc; }, {}),
    municipios: mun.map((m) => ({ id: oito(m.id), name: m.name, uf: m.uf, code_ibge: m.code_ibge === null ? 'null' : 'valor', created_at: String(m.created_at || '').slice(0, 19), igual_a_updated_at: m.igual_a_updated_at === true })),
    linhas_de_municipio: mun.length,
    historico: {
      linhas: Number(histo[0].n),
      seqs: histRows.map((h) => String(h.seq) + ':' + String(h.operacao) + ':' + String(h.papel)),
      quebras: quebras,
      registro_hash_da_ultima: histRows.length ? String(histRows[histRows.length - 1].rh) : null,
      do_alvo: doAlvo.map((h) => ({ seq: String(h.seq), operacao: String(h.operacao), papel: String(h.papel), ah: normal(h.ah), rh: normal(h.rh) })),
      ultimo_seq: histRows.length ? String(histRows[histRows.length - 1].seq) : null,
    },
    perfis: perfis.map((p) => ({ id: oito(p.id), papel: p.role, anterior_a_concessao: p.anterior_a_concessao === true })),
    uuids_das_contas: contas,
    escolas: { linhas: Number(escolas.n), por_municipio: escolasPorMunicipio.map((e) => oito(e.m) + '=' + e.n) },
    politicas: unicos(politicas.map((p) => String(p.mesa) + '/' + String(p.pol) + '=' + String(p.cmd))),
    camadas: camadas.map((c) => ({ mesa: String(c.mesa), rls: c.rls === true, forca: c.forca === true, politicas_de_delete: Number(c.tem_pol_de_apagar) > 0 })),
    gatilhos: unicos(gatilhos.map((t) => String(t.mesa) + '.' + String(t.nome) + ' ' + String(t.evento) + ' ' + String(t.orientacao))),
    graus_de_apagar: unicos(grausDelete.map((g) => String(g.mesa) + ':' + String(g.papel))),
    bypass_no_cluster: bypassLista,
    saltadores_na_mesa: saltadores,
    acl_da_mesa: grantsAcl.map((g) => String(g.papel)),
    mesas_contadas: { [MESA_G]: conc.length, [MESA_H]: Number(histo[0].n), [MESA_M]: mun.length, [MESA_P]: perfis.length, [MESA_E]: Number(escolas.n) },
  };
};
// Quantas SELECTs dum retrato de estado: contado no corpo do leitor desta mesma peca, porque um digito lembrado
// deixaria de ser verdade no dia em que alguem acrescentar uma camada ao retrato. Aborta se o corpo nao se ler.
const contadorDeLeituras = (texto) => {
  const ini = texto.indexOf('const estado = async');
  const fim = texto.indexOf('const pinDoBanco =');
  if (ini < 0 || fim < 0 || fim <= ini) return -1;
  return (texto.slice(ini, fim).match(/\bqRows\(|\bq1\(|\bqInt\(/g) || []).length;
};
const LEITURAS_POR_ESTADO = (() => {
  const n = contadorDeLeituras(EU.toString('utf8'));
  if (n < 10) throw new Error('P303_ABORTA: o corpo do leitor de estado nao se leu no fonte desta peca (deu ' + n + ')');
  return n;
})();
// ---- o pino entre o que o pre-voo leu e o que esta peca le ----------------------------------------------------
// As camadas comparadas dao-se pelas chaves que o proprio registo do pre-voo traz, nunca por lista lembrada daqui:
// o dia em que o p291 acrescentar uma camada, esta peca compara-a sem que alguem a tenha de acrescentar a mim.
const pinDoBanco = (bancoPreVoo, vivo) => {
  if (!bancoPreVoo) return { partes: {}, camadas: [], ausentes: ['banco_do_pre_voo'], divergentes: ['banco_do_pre_voo'], lidas: 0, todas: false };
  const tem = (c) => vivo[c] !== undefined && String(bancoPreVoo[c]) !== 'undefined';
  const comparaveis = Object.keys(bancoPreVoo).filter((c) => Array.isArray(bancoPreVoo[c]) && vivo[c] !== undefined && Array.isArray(vivo[c])).sort();
  const divergentes = comparaveis.filter((c) => JSON.stringify(unicos(bancoPreVoo[c].map((x) => (typeof x === 'object' ? estavel(x) : x)))) !== JSON.stringify(unicos(vivo[c].map((x) => (typeof x === 'object' ? estavel(x) : x)))));
  const scalar = Object.keys(bancoPreVoo).filter((c) => typeof bancoPreVoo[c] !== 'object' && vivo[c] !== undefined);
  const scalarDiverge = scalar.filter((c) => normal(bancoPreVoo[c]) !== normal(vivo[c]));
  // As seis classes que o pino tem de trazer para a igualdade significar alguma coisa: sem elas o veredicto
  // «todas» assentaria em duas camadas lidas, nao nas que as paginas escrevem.
  const CAMADAS_OBRIGATORIAS = ['concessoes', 'municipios', 'politicas', 'gatilhos', 'graus_de_apagar', 'bypass_no_cluster'];
  const ausentes = CAMADAS_OBRIGATORIAS.filter((c) => tem(c) === false);
  return {
    partes: { comparaveis: comparaveis, divergentes_por_classe: divergentes, scalar: scalar, scalar_divergente: scalarDiverge, obrigatorias: CAMADAS_OBRIGATORIAS, ausentes: ausentes },
    camadas: comparaveis.length + scalar.length, ausentes: ausentes, divergentes: divergentes.concat(scalarDiverge),
    lidas: comparaveis.length, todas: comparaveis.length >= 6 && divergentes.length === 0 && scalarDiverge.length === 0 && ausentes.length === 0,
    banco_lido: true,
  };
};
const retratoDaCorridaPinada = (pin, ctx) => {
  const partes = {};
  const exige = (nome, verde, nota) => { partes[nome] = { verde: verde === true, nota: normal(nota).slice(0, 160) }; };
  exige('modo_do_pino_e_de_escrita', REGISTO_DE_ESCRITA(pin.registo_de || '') || (pin.modo === 'aplicacao' || pin.modo === 'reversao'), pin.modo);
  exige('escreveu_no_banco', pin.escreveu_banco === true, pin.escreveu_banco);
  exige('zero_escritas_de_leitor', Number(pin.escritas_tentadas) === 0, pin.escritas_tentadas);
  exige('frase_do_pino_e_a_deste_modo', String(pin.ok_literal_usado || '') === ctx.frase, String(pin.ok_literal_usado || '').slice(0, 40));
  exige('pagina_do_pino_e_p289', String(pin.pagina || '') === P.pagina, pin.pagina);
  exige('as_das_paginas_de_SQL_batem_com_o_disco', !!pin.ficheiros && !!pin.ficheiros.candidata && pin.ficheiros.candidata.md5 === ctx.pgCand.md5 && !!pin.ficheiros.reversao && pin.ficheiros.reversao.md5 === ctx.pgRev.md5, pin.ficheiros && pin.ficheiros.candidata && pin.ficheiros.candidata.md5);
  exige('o_estado_antes_ve_dum_pino', !!pin.fresco_antes && !!pin.fresco_antes.registo && existsSync(caminhoReal(pin.fresco_antes.registo)), pin.fresco_antes && pin.fresco_antes.registo);
  exige('o_antes_e_o_depois_estao_no_pino', !!pin.estado_antes && !!pin.estado_depois, Object.keys(pin).filter((k) => k.indexOf('estado') === 0).join(','));
  exige('o_pino_traz_as_trece_camadas_do_estado', !!pin.estado_antes && CAMADAS_DO_ESTADO.every((c) => pin.estado_antes[c] !== undefined), CAMADAS_DO_ESTADO.filter((c) => !pin.estado_antes || pin.estado_antes[c] === undefined).join(','));
  exige('o_veredito_do_pino_assina_a_peca', /^P303_DML_/.test(String(pin.veredito || '')) && String(pin.veredito || '').indexOf(P.peca) > 0, pin.veredito);
  const nomes = Object.keys(partes);
  const vermelhos = nomes.filter((k) => partes[k].verde !== true);
  return { partes: partes, nomes: nomes, lidas: nomes.length, vermelhos_das_partes: vermelhos, verde: vermelhos.length === 0 };
};
const CAMADAS_DO_ESTADO = ['alvo', 'concessoes', 'linhas_da_mesa', 'histograma', 'municipios', 'historico', 'perfis', 'escolas', 'politicas', 'camadas', 'gatilhos', 'graus_de_apagar', 'mesas_contadas'];
const retratoDasCamadas = (pinado, vivo) => {
  const chaves = unicos(Object.keys(pinado || {}).concat(Object.keys(vivo || {}))).filter((k) => CAMADAS_DO_ESTADO.indexOf(k) >= 0);
  const saida = chaves.map((k) => {
    const a = pinado[k]; const b = vivo[k];
    const ca = typeof a === 'object' && a !== null ? estavel(a) : JSON.stringify(a);
    const cb = typeof b === 'object' && b !== null ? estavel(b) : JSON.stringify(b);
    const numero = typeof a === 'number' && typeof b === 'number';
    return { camada: k, igual: ca === cb, clase: numero ? 'numero' : 'estrutura' };
  });
  const d = saida.filter((s) => s.igual !== true);
  return { camadas: saida.length, divergentes: d.map((s) => s.camada), nao_numericas: d.filter((s) => s.clase !== 'numero').map((s) => s.camada), lista: saida };
};
const diffColunas = (a, b) => unicos(Object.keys(a || {}).concat(Object.keys(b || {}))).filter((k) => JSON.stringify((a || {})[k]) !== JSON.stringify((b || {})[k]));
// A ficha do alvo mistura colunas da mesa com anotacoes do leitor, e uma anotacao muda em toda corrida por
// construcao (o retrato serializa o instante, o estado classifica o nulo). Julga-se pela lista que o proprio
// leitor gravou na ficha -- `colunas: unicos(Object.keys(r))`, lida do registo da mesa -- e nunca por nomes
// lembrados: o que esta na ficha fora dela e anotacao, o que esta nela e coluna.
const retratoDasColunas = (ficha) => {
  const a = ficha || {};
  const chaves = unicos(Object.keys(a));
  const reais = Array.isArray(a.colunas) ? unicos(a.colunas.map(String)) : [];
  const lidas = chaves.filter((k) => reais.indexOf(k) >= 0);
  return { chaves: chaves.length, reais: reais.length, lidas: lidas, anotacoes: chaves.filter((k) => reais.indexOf(k) < 0) };
};
const diffSoColunasDaMesa = (a, b) => {
  const ca = retratoDasColunas(a);
  const cb = retratoDasColunas(b);
  const chaves = unicos(ca.lidas.concat(cb.lidas));
  const so = (f) => { const o = {}; for (const k of chaves) o[k] = (f || {})[k]; return o; };
  return { lidas: chaves, mudou: diffColunas(so(a), so(b)), retrato_a: ca, retrato_b: cb };
};
// ---- as duas recusas puras, testadas no selfteste -------------------------------------------------------------
function validaFrase(modo, okArg) {
  const frase = modo === 'reversao' ? P.fraseRev : P.frase;
  const outra = modo === 'reversao' ? P.frase : P.fraseRev;
  if (modo === 'conferencia') {
    if (okArg !== null) return { ok: false, motivos: ['o modo conferir nao escreve, por isso nao gasta OK nenhum: retire o --ok - a frase deste objeto ja se gastou na escrita que o pino registou'] };
    return { ok: true, motivos: [], frase: null };
  }
  if (okArg === null) return { ok: false, motivos: ['falta --ok com a frase literal deste modo (' + frase + '); sem frase, nada e escrito'] };
  if (okArg === frase) return { ok: true, motivos: [], frase: frase };
  const motivos = ['--ok nao e a frase certificada deste modo; esperado exatamente ' + ASPA + frase + ASPA];
  if (okArg === outra) motivos.push('a frase ' + ASPA + okArg + ASPA + ' pertence ao outro modo desta peca: aplicar e reverter sao OKs distintos');
  if (okArg === 'ok para todos') motivos.push('o ' + ASPA + 'ok para todos' + ASPA + ' do dono nomeia a linha PEN-57 a PEN-61 da tabela; esta peca certifica a frase por objeto, por isso o pedido e ' + ASPA + frase + ASPA);
  return { ok: false, motivos: motivos, frase: frase, pertence_ao_outro_modo: okArg === outra };
}
function validaEstado(alvo, cara) {
  const pedido = cara.antes;
  const lido = { status: String(alvo.status), revoked_at: String(alvo.revoked_at_estado), revoked_by: String(alvo.revoked_by_estado) };
  const maus = COLUNAS_NOMEADAS.filter((c) => lido[c] !== String(pedido[c]));
  return { ok: maus.length === 0, maus: maus, lido: lido, pedido: pedido };
}
// ---- selfteste --------------------------------------------------------------------------------------------------
const FIXTURES_FORA = [
  ['truncate', 'BEGIN;\nTRUNCATE TABLE public.' + MESA_G + ';\nCOMMIT;\n'],
  ['delete', 'BEGIN;\nDELETE FROM public.' + MESA_G + ' WHERE id = ' + ASPA + '00000000-0000-0000-0000-000000000000' + ASPA + '::uuid;\nCOMMIT;\n'],
  ['drop_column', 'BEGIN;\nALTER TABLE public.' + MESA_G + ' DROP COLUMN status;\nCOMMIT;\n'],
  ['revoke', 'BEGIN;\nREVOKE ALL ON public.' + MESA_G + ' FROM ' + 'anon' + ';\nCOMMIT;\n'],
  ['create_policy', 'BEGIN;\nCREATE POLICY p ON public.' + MESA_G + ' FOR ALL TO ' + 'anon' + ' USING (true);\nCOMMIT;\n'],
  ['dois_commits', 'BEGIN;\nUPDATE public.' + MESA_G + ' SET status = ' + ASPA + 'x' + ASPA + ' WHERE id = ' + ASPA + 'y' + ASPA + ';\nCOMMIT;\nCOMMIT;\n'],
  ['sem_begin', 'UPDATE public.' + MESA_G + ' SET status = ' + ASPA + 'x' + ASPA + ' WHERE id = ' + ASPA + 'y' + ASPA + ';\nCOMMIT;\n'],
  ['email', '-- contacto: nome.apelido@d' + 'ominio.example para o dono\nBEGIN;\nCOMMIT;\n'],
  ['cadeia', '-- token ey' + 'JhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.x\nBEGIN;\nCOMMIT;\n'],
  // As tres classes de zero que os fixtures de cima nao acusavam: sem estas, a lista de zeros teria membros sem
  // positivo nenhum, que e o defeito da familia 'ramo morto' ja medida noutro instrumento.
  ['insert_row', 'BEGIN;\nINSERT INTO public.' + MESA_G + ' (id) VALUES (' + ASPA + '00000000-0000-0000-0000-000000000000' + ASPA + '::uuid);\nCOMMIT;\n'],
  ['grant_grau', 'BEGIN;\nGRANT ALL ON public.' + MESA_G + ' TO ' + 'anon' + ';\nCOMMIT;\n'],
  ['comment_col', 'BEGIN;\nCOMMENT ON COLUMN public.' + MESA_G + '.status IS ' + ASPA + 'x' + ASPA + ';\nCOMMIT;\n'],
];
// Os fixtures procuram-se por nome, nunca por indice: a lista cresceu e um indice lembrado leria o fixture errado,
// dando verde a uma classe que nao foi testada. Nome ausente ABORTA.
const fx = (n) => { const f = FIXTURES_FORA.find((x) => x[0] === n); if (!f) throw new Error('P303_ABORTA: o fixture ' + n + ' nao esta na lista de rebimento'); return f[1]; };
const selfteste = async () => {
  const saida = process.env.P303_SUF ? join(REPO, 'evidence', PREFIXOS_DE_REGISTO.selfteste + process.env.P303_SUF + '.json') : null;
  if (saida && existsSync(saida)) throw new Error('P303_ABORTA: o registo do selfteste ja existe: ' + saida);
  const casos = [];
  const c = (nome, verde, detalhe) => casos.push({ nome: nome, verde: verde === true, detalhe: detalhe === undefined ? null : detalhe });
  const pref = leDisco(P.pref);
  const F_CENSO = extraiConst(pref.texto, 'F_CENSO');
  const BL = blocoDaPagina(pref.texto, P.pagina);
  const pgCand = leDisco(BL.candidata);
  const pgRev = leDisco(BL.reversao);
  // (1) os leitores da ficha
  const mCand = medidaDaFicha(pgCand.texto);
  const mRev = medidaDaFicha(pgRev.texto);
  const nCand = nomesDaFicha(pgCand.texto);
  const nRev = nomesDaFicha(pgRev.texto);
  c('a_linha_MEDIDA_da_candidata_tem_dez_pares', Object.keys(mCand).length === 10, Object.keys(mCand).length);
  c('a_linha_MEDIDA_da_reversao_tem_quatro_pares', Object.keys(mRev).length === 4, Object.keys(mRev).length);
  c('a_reversao_declara_as_tres_colunas', nRev.colunas.length === 3 && nRev.colunas.join(',') === COLUNAS_NOMEADAS.join(','), nRev.colunas);
  c('o_leitor_de_MEDIDA_aborta_na_folha_em_branco', (() => { try { medidaDaFicha('-- nada\n'); return false; } catch (e) { return String(e.message).indexOf('P303_ABORTA') === 0; } })(), true);
  c('o_leitor_de_MEDIDA_aborta_em_par_fora_da_forma', (() => { try { medidaDaFicha('-- MEDIDA: linhas_alvo=muitas'); return false; } catch (e) { return String(e.message).indexOf('P303_ABORTA') === 0; } })(), true);
  c('o_leitor_de_NOMES_aborta_em_par_fora_da_forma', (() => { try { nomesDaFicha('-- NOMES: alvo'); return false; } catch (e) { return String(e.message).indexOf('P303_ABORTA') === 0; } })(), true);
  c('o_contador_de_leituras_ve_do_corpo_do_leitor', (() => { const n = contadorDeLeituras(EU.toString('utf8')); return n === LEITURAS_POR_ESTADO && n >= 10 && contadorDeLeituras('const estado = async (a, b) => { };\nconst pinDoBanco = 1;') === 0 && contadorDeLeituras('const pinDoBanco = 1;\nconst estado = async (a, b) => { q1(x); };') === -1 && contadorDeLeituras('-- nada aqui') === -1; })(), { corpo: LEITURAS_POR_ESTADO, corpo_vazio: contadorDeLeituras('const estado = async (a, b) => { };\nconst pinDoBanco = 1;'), ordem_invertida: contadorDeLeituras('const pinDoBanco = 1;\nconst estado = async (a, b) => { q1(x); };') });
  // A referencia duma mesa nao e um texto: um leitor que escreve a mesa aspitada a seguir a FROM rebate no servidor
  // em 42601 e a corrida morre antes da escrita. A regra le o corpo do leitor deste fonte, nao uma copia dela, e da
  // positivo no fixture partido. O fixture compoe-se por ASPA para que a linha que denuncia a forma nao a contenha.
  const corpoDoLeitor = () => { const t = EU.toString('utf8'); const i = t.indexOf('const estado = async'); const f = t.indexOf('const pinDoBanco ='); return (i >= 0 && f > i) ? t.slice(i, f) : ''; };
  const formaQuebrada = (t) => (t.match(new RegExp('from\\s*' + ASPA + '\\s*\\+\\s*daMesa\\(', 'g')) || []).length;
  const formaDeCast = (t) => (t.match(/daMesa\(MESA_[A-Z]\) \+ '::regclass/g) || []).length;
  const FIX_MESA_ASPITADA = 'select count(*) from ' + ASPA + ' + daMesa(MESA_X) + ' + ASPA + ' g';
  c('as_mesas_do_leitor_sao_referencias_e_o_cast_de_regclass_guarda_a_string', (() => { const corpo = corpoDoLeitor(); return corpo.length > 1000 && formaQuebrada(corpo) === 0 && formaDeCast(corpo) === 1 && formaQuebrada(FIX_MESA_ASPITADA) === 1 && formaDeCast(FIX_MESA_ASPITADA) === 0; })(), { corpo_chars: corpoDoLeitor().length, quebradas_no_corpo: formaQuebrada(corpoDoLeitor()), casts_no_corpo: formaDeCast(corpoDoLeitor()), no_fixture: formaQuebrada(FIX_MESA_ASPITADA) });
  // As colunas do catalogo nao se re-dactilografam da memoria: o pre-voo e a autoridade e a peca aborta se nao as ler.
  // Foi um nome inventado aqui - a coluna curta no lugar da coluna do produtor - que rebateu no servidor em 42703
  // depois de duas guardas verdes. A regra vale para as duas fontes de catalogo do leitor e exige que cada coluna que
  // ele nomeia seja coluna que o produtor nomeia; o fixture partido prova que a regra da positivo num nome inventado.
  const colunasNomeadas = (texto, marcador) => {
    const i = String(texto).indexOf(marcador);
    if (i < 0) return null;
    const ini = String(texto).lastIndexOf('select', i);
    if (ini < 0 || ini >= i) return null;
    const lista = String(texto).slice(ini, i).replace(/::[a-z_]+/g, '');
    return unicos((lista.match(/([a-z_][a-z0-9_]*)\s+as\s+[a-z_][a-z0-9_]*/g) || []).map((s) => String(/^([a-z_][a-z0-9_]*)\s+as\s+/.exec(s)[1])));
  };
  const MARCADOR_GATILHOS = 'from information_schema.trig' + 'gers';
  const MARCADOR_POLITICAS = 'from pg_policies wher' + 'e';
  const MARCADORES_DE_CATALOGO = [MARCADOR_GATILHOS, MARCADOR_POLITICAS];
  const colunasDe = (marcador, texto) => { const l = colunasNomeadas(texto, marcador); if (!l || !l.length) throw new Error('P303_ABORTA: as colunas do catalogo ' + marcador + ' nao se leram no fonte pedido'); return l; };
  const FIX_COLUNA_INVENTADA = 'select event_object_table as mesa, orientation as orientacao from information_schema.triggers order by 1';
  c('cada_coluna_do_leitor_e_coluna_que_o_produtor_nomeia', (() => {
    const fora = [];
    for (const mar of MARCADORES_DE_CATALOGO) for (const col of colunasDe(mar, EU.toString('utf8'))) if (colunasDe(mar, pref.texto).indexOf(col) < 0) fora.push(mar + ':' + col);
    const doFixture = colunasDe(MARCADOR_GATILHOS, FIX_COLUNA_INVENTADA);
    const foraDoFixture = doFixture.filter((x) => colunasDe(MARCADOR_GATILHOS, pref.texto).indexOf(x) < 0);
    return fora.length === 0 && foraDoFixture.length === 1 && foraDoFixture[0] === 'orientation';
  })(), {
    por_marcador: MARCADORES_DE_CATALOGO.map((mar) => mar + ' leitor=' + colunasDe(mar, EU.toString('utf8')).length + ' produtor=' + colunasDe(mar, pref.texto).length).join(' · '),
    no_fixture: colunasDe(MARCADOR_GATILHOS, FIX_COLUNA_INVENTADA).join(','),
  });
  // (2) a anatomia das duas paginas
  const anCand = anatomia(pgCand.texto);
  const anRev = anatomia(pgRev.texto);
  c('a_candidata_tem_uma_escrita_na_mesa_do_alvo', anCand.escritas.length === 1 && anCand.escritas[0].mesa === 'public.' + MESA_G && anCand.escritas[0].verbo === 'UPDATE', anCand.escritas.map((e) => e.verbo + ' ' + e.mesa));
  c('a_reversao_tem_uma_escrita_na_mesa_do_alvo', anRev.escritas.length === 1 && anRev.escritas[0].mesa === 'public.' + MESA_G && anRev.escritas[0].verbo === 'UPDATE', anRev.escritas.map((e) => e.verbo + ' ' + e.mesa));
  c('o_SET_da_candidata_nomeia_as_tres_colunas', anCand.escritas[0].set.map((p) => p.coluna).join(',') === COLUNAS_NOMEADAS.join(','), anCand.escritas[0].set);
  c('o_SET_da_reversao_nomeia_as_tres_colunas', anRev.escritas[0].set.map((p) => p.coluna).join(',') === COLUNAS_NOMEADAS.join(','), anRev.escritas[0].set);
  c('a_candida_escreve_literal_funcao_e_coluna', (() => { const f = {}; for (const p of anCand.escritas[0].set) f[p.coluna] = p.forma; return f.status === 'literal' && f.revoked_at === 'funcao' && f.revoked_by === 'coluna'; })(), anCand.escritas[0].set);
  c('a_reversao_escreve_literal_e_dois_nulos', (() => { const f = {}; for (const p of anRev.escritas[0].set) f[p.coluna] = p.forma; return f.status === 'literal' && f.revoked_at === 'nulo' && f.revoked_by === 'nulo'; })(), anRev.escritas[0].set);
  c('a_cadeia_da_linha_de_SET_nao_e_confundida_com_a_ficha', (() => { const e = anatomia('BEGIN;\nUPDATE public.t SET a = ' + ASPA + 'x, y' + ASPA + ' WHERE id = 1;\nCOMMIT;'); return e.escritas[0].set.length === 1 && e.escritas[0].set[0].coluna === 'a' && e.escritas[0].set[0].forma === 'literal' && e.escritas[0].set[0].valor === 'x, y'; })(), anatomia('BEGIN;\nUPDATE public.t SET a = ' + ASPA + 'x, y' + ASPA + ' WHERE id = 1;\nCOMMIT;').escritas[0].set);
  c('as_das_colunas_sem_aspas_separam_se_por_virgula', (() => { const e = anatomia('BEGIN;\nUPDATE public.t SET a = ' + ASPA + 'x' + ASPA + ', b = ' + ASPA + 'y' + ASPA + ' WHERE id = 1;\nCOMMIT;'); return e.escritas[0].set.length === 2 && e.escritas[0].set.map((p) => p.coluna).join(',') === 'a,b'; })(), anatomia('BEGIN;\nUPDATE public.t SET a = ' + ASPA + 'x' + ASPA + ', b = ' + ASPA + 'y' + ASPA + ' WHERE id = 1;\nCOMMIT;').escritas[0].set);
  c('o_predicado_da_candidata_tem_quatro_condicoes_e_zero_or', anCand.escritas[0].onde.condi.length === 4 && anCand.escritas[0].onde.tem_or === false, anCand.escritas[0].onde.condi.map((x) => x.coluna + x.op));
  c('o_predicado_da_reversao_tem_duas_condicoes_e_zero_or', anRev.escritas[0].onde.condi.length === 2 && anRev.escritas[0].onde.tem_or === false, anRev.escritas[0].onde.condi.map((x) => x.coluna + x.op));
  c('o_leitor_de_predicado_ve_is_not_null', (() => { const g = unicos(anRev.guardas[0].onde.condi.filter((x) => x.op === 'is not null').map((x) => x.coluna)); const w = anRev.escritas[0].onde.condi.filter((x) => x.op === 'is not null').length; return g.join(',') === 'revoked_at,revoked_by' && w === 0; })(), { na_guarda: anRev.guardas[0].onde.condi.map((x) => x.coluna + x.op), na_escrita: anRev.escritas[0].onde.condi.map((x) => x.coluna + x.op) });
  c('o_fixture_dum_or_rebate_na_classe_de_or', anatomia('BEGIN;\nUPDATE public.t SET a = 1 WHERE id = 2 OR status = 3;\nCOMMIT;').escritas[0].onde.tem_or === true, true);
  c('a_guarda_da_candidata_ven_antes_da_escrita', anCand.guardas.length === 1 && anCand.guardas[0].index < anCand.escritas[0].index && anCand.guardas[0].tem_exceccao === true && anCand.guardas[0].aborta_por_contagem === true, { guarda: anCand.guardas[0].index, escrita: anCand.escritas[0].index });
  c('a_guarda_da_reversao_ven_antes_da_escrita', anRev.guardas.length === 1 && anRev.guardas[0].index < anRev.escritas[0].index && anRev.guardas[0].tem_exceccao === true && anRev.guardas[0].aborta_por_contagem === true, { guarda: anRev.guardas[0].index, escrita: anRev.escritas[0].index });
  c('a_guarda_e_a_escrita_partilham_a_chave_da_linha', (() => { const u = (a) => unicos(a.filter((x) => x.coluna === 'id' && x.forma === 'literal').map((x) => normal(x.valor))); return JSON.stringify(u(anCand.guardas[0].onde.condi)) === JSON.stringify(u(anCand.escritas[0].onde.condi)) && u(anCand.escritas[0].onde.condi).length === 1; })(), anCand.escritas[0].onde.condi);
  const uuidsDe = (a) => unicos(a.filter((x) => x.forma === 'literal' && soUuid(x.valor)).map((x) => oito(x.valor.toLowerCase())));
  c('as_das_uuids_da_candidata_estao_lidas_e_sao_as_duas_do_alvo', (() => { const g = anCand.guardas[0].onde.condi.filter((x) => x.forma === 'literal' && soUuid(x.valor)).map((x) => x.valor.toLowerCase()); const w = anCand.escritas[0].onde.condi.filter((x) => x.forma === 'literal' && soUuid(x.valor)).map((x) => x.valor.toLowerCase()); return anCand.uuids.length === 2 && anCand.uuids.every((u) => soUuid(u)) && g.length === 2 && w.length === 2 && unicos(g).join(',') === anCand.uuids.join(',') && unicos(w).join(',') === anCand.uuids.join(','); })(), { na_pagina: anCand.uuids.map(oito), na_guarda: uuidsDe(anCand.guardas[0].onde.condi), na_escrita: uuidsDe(anCand.escritas[0].onde.condi) });
  c('o_uuid_da_reversao_e_o_mesmo_um_da_candidata', (() => { return anRev.uuids.length === 1 && soUuid(anRev.uuids[0]) === true && anCand.uuids.indexOf(anRev.uuids[0]) >= 0; })(), { na_reversao: anRev.uuids.map(oito), na_candidata: anCand.uuids.map(oito) });
  c('o_fixture_dum_uuid_a_mais_rebate_na_lista', anatomia('BEGIN;\nUPDATE public.t SET a = ' + ASPA + '00000000-0000-0000-0000-000000000000' + ASPA + ' WHERE id = ' + ASPA + '11111111-1111-1111-1111-111111111111' + ASPA + ';\nCOMMIT;').uuids.length === 2, true);
  c('as_das_paginas_sao_transaccao_unica', transacaoUnica(pgCand.texto).ok === true && transacaoUnica(pgRev.texto).ok === true, [transacaoUnica(pgCand.texto), transacaoUnica(pgRev.texto)]);
  c('as_das_paginas_nomeiam_uma_so_mesa', nomesDePublic(pgCand.texto).join(',') === MESA_G && nomesDePublic(pgRev.texto).join(',') === MESA_G, [nomesDePublic(pgCand.texto), nomesDePublic(pgRev.texto)]);
  // (3) a varredura de perigos
  const pjCand = perigos(pgCand.texto);
  const pjRev = perigos(pgRev.texto);
  c('o_censo_da_candidata_bate_com_a_peca', CLASSES.filter((k) => CENSO_ESPERADO[k] !== undefined).every((k) => pjCand[k] === CENSO_ESPERADO[k]), pjCand);
  c('o_censo_da_reversao_bate_com_a_peca', CLASSES.filter((k) => CENSO_ESPERADO[k] !== undefined).every((k) => pjRev[k] === CENSO_ESPERADO[k]), pjRev);
  c('a_varredura_nao_conta_a_prosa_da_ficha', pjCand.delete_from === 0 && pjCand.alter_table === 0 && pjCand.create === 0 && pjCand.revoke === 0 && pjCand.comment_on === 0, [pjCand.delete_from, pjCand.alter_table, pjCand.create, pjCand.revoke]);
  const foraDosCeros = [];
  for (const [nome, txt] of FIXTURES_FORA) { const pj = perigos(txt); for (const k of ZEROS) if (pj[k] > 0) foraDosCeros.push(nome + ':' + k); }
  const classesAcusadas = unicos(foraDosCeros.map((x) => x.split(':')[1]));
  const nomesAcusados = unicos(foraDosCeros.map((x) => x.split(':')[0]));
  const silenciosos = ['dois_commits', 'sem_begin', 'email', 'cadeia'];
  c('os_doze_fixtures_rebatem_cada_um_na_sua_classe', FIXTURES_FORA.length === 12 && classesAcusadas.length === ZEROS.length && ZEROS.every((k) => classesAcusadas.indexOf(k) >= 0) && nomesAcusados.length === 8 && silenciosos.every((n) => nomesAcusados.indexOf(n) < 0) && transacaoUnica(fx('dois_commits')).ok === false && transacaoUnica(fx('sem_begin')).ok === false, {pares: foraDosCeros.length, classes: classesAcusadas, nomes: nomesAcusados});
  c('a_lista_de_zeros_e_a_classe_de_zero_das_paginas_em_disco', ZEROS.length > 0 && ZEROS.every((k) => CLASSES.indexOf(k) >= 0 && pjCand[k] === 0 && pjRev[k] === 0) && ZEROS.indexOf('update_fora_de_funcao') < 0 && ZEROS.indexOf('pessoal') < 0 && ZEROS.indexOf('credencial') < 0 && pjCand.update_fora_de_funcao === 1 && pjRev.update_fora_de_funcao === 1 && CENSO_ESPERADO.update_fora_de_funcao === 1, {zeros: ZEROS.length, na_candidata: pjCand.update_fora_de_funcao, na_reversao: pjRev.update_fora_de_funcao});
  c('a_peneira_de_dado_pessoal_dispara_no_fixture', conta(RE_PESSOAL, fx('email')) === 1 && conta(RE_PESSOAL, pgCand.texto) === 0, [conta(RE_PESSOAL, fx('email')), conta(RE_PESSOAL, pgCand.texto)]);
  c('a_peneira_de_credencial_dispara_no_fixture', conta(RE_CREDENCIAL, fx('cadeia')) === 1 && conta(RE_CREDENCIAL, pgCand.texto) === 0 && conta(RE_CREDENCIAL, pgRev.texto) === 0, [conta(RE_CREDENCIAL, fx('cadeia')), conta(RE_CREDENCIAL, pgCand.texto)]);
  // (4) o que se le do fonte do pre-voo
  c('o_censo_ve_do_fonte_do_pre_voo', F_CENSO.indexOf('evidence/p288') === 0 && existsSync(caminhoReal(F_CENSO)), F_CENSO);
  c('as_das_paginas_tem_o_mesmo_caminho_no_fonte_e_no_disco', pgCand.caminho === BL.candidata && pgRev.caminho === BL.reversao && BL.candidata !== BL.reversao, [BL.candidata, BL.reversao]);
  c('o_estado_pedido_das_das_caras_vem_do_fonte', BL.estado_pedido.tabela === MESA_G && BL.estado_pedido.coluna === 'status' && BL.estado_pedido.valor === 'revogado', BL.estado_pedido);
  const pt = portoesDoFonte(pref.texto);
  c('os_portoes_do_fonte_estao_lidos_sao_pelo_menos_dezanove', pt.length >= MINIMO_PORTOES && pt.length === new Set(pt).size && pt.length >= CLASSE_DE_ESTADO.length, { lidos: pt.length, minimo: MINIMO_PORTOES, da_classe_de_estado: CLASSE_DE_ESTADO.length });
  c('o_leitor_de_const_aborta_quando_a_const_nao_existe', (() => { try { extraiConst('const OUTRA = ' + ASPA + 'x' + ASPA + ';', 'NAO_EXISTE'); return false; } catch (e) { return String(e.message).indexOf('P303_ABORTA') === 0; } })(), true);
  c('o_leitor_de_bloco_aborta_quando_a_pagina_nao_existe', (() => { try { blocoDaPagina(pref.texto, 'p999'); return false; } catch (e) { return String(e.message).indexOf('P303_ABORTA') === 0; } })(), true);
  c('o_leitor_de_portao_aborta_abaixo_do_minimo', (() => { try { portoesDoFonte('gate(' + ASPA + 'um_portao' + ASPA + ', x, y);'); return false; } catch (e) { return String(e.message).indexOf('P303_ABORTA') === 0; } })(), true);
  // (5) a linha assinada do pre-voo
  c('o_leitor_de_veredito_resolve_a_face_candidata', (() => { const x = leLinhaDoPreVoo('P291_CANDIDATA_P289 19/0 · leituras=17 escritas=0'); return !!x && x.face === 'candidata' && x.verdes === 19 && x.vermelhos === 0; })(), leLinhaDoPreVoo('P291_CANDIDATA_P289 19/0'));
  c('o_leitor_de_veredito_resolve_a_face_reversao', (() => { const x = leLinhaDoPreVoo('P291_REVERSAO_P289 18/1 · leituras=17 escritas=0'); return !!x && x.face === 'reversao' && x.verdes === 18 && x.vermelhos === 1; })(), leLinhaDoPreVoo('P291_REVERSAO_P289 18/1'));
  c('o_leitor_de_veredito_recusa_um_stdout_de_erro', leLinhaDoPreVoo('Error: ABORTA - falta P291_SUF') === null, true);
  c('o_leitor_de_veredito_recusa_a_agulha_fora_da_pagina', leLinhaDoPreVoo('P275_DDL_APLICADA_E_CONFERIDA 4/0') === null, true);
  // (6) as recusas de frase e de estado
  c('aplicar_sem_frase_recusa', validaFrase('aplicacao', null).ok === false, validaFrase('aplicacao', null).motivos);
  c('aplicar_com_a_frase_da_reversao_recusa_e_e_nomeada', (() => { const v = validaFrase('aplicacao', P.fraseRev); return v.ok === false && v.pertence_ao_outro_modo === true; })(), validaFrase('aplicacao', P.fraseRev).motivos);
  c('o_ok_geral_nao_chega_para_esta_linha', (() => { const v = validaFrase('aplicacao', 'ok para todos'); return v.ok === false && v.motivos.some((m) => m.indexOf('PEN-57') >= 0); })(), validaFrase('aplicacao', 'ok para todos').motivos);
  c('as_frases_por_objeto_passam_cada_um_no_seu_modo', validaFrase('aplicacao', P.frase).ok === true && validaFrase('reversao', P.fraseRev).ok === true && validaFrase('reversao', P.frase).ok === false, [validaFrase('aplicacao', P.frase).motivos, validaFrase('reversao', P.frase).motivos]);
  c('o_modo_conferir_nao_gasta_ok', validaFrase('conferencia', null).ok === true && validaFrase('conferencia', P.frase).ok === false, validaFrase('conferencia', P.frase).motivos);
  c('o_estado_de_antes_da_aplicacao_e_exigido', validaEstado({ status: 'ativo', revoked_at_estado: 'nulo', revoked_by_estado: 'nulo' }, CARAS.aplicacao).ok === true, validaEstado({ status: 'ativo', revoked_at_estado: 'nulo', revoked_by_estado: 'nulo' }, CARAS.aplicacao));
  c('a_linha_ja_revogada_rebate_alto_no_modo_aplicar', validaEstado({ status: 'revogado', revoked_at_estado: 'preenchido', revoked_by_estado: 'preenchido' }, CARAS.aplicacao).maus.length === 3, validaEstado({ status: 'revogado', revoked_at_estado: 'preenchido', revoked_by_estado: 'preenchido' }, CARAS.aplicacao).maus);
  c('o_estado_de_antes_da_reversao_e_o_inverso', validaEstado({ status: 'revogado', revoked_at_estado: 'preenchido', revoked_by_estado: 'preenchido' }, CARAS.reversao).ok === true && validaEstado({ status: 'ativo', revoked_at_estado: 'nulo', revoked_by_estado: 'nulo' }, CARAS.reversao).ok === false, null);
  // (7) a classe do pino
  const carimbo = carimboDe(new Date('2026-12-03T22:26:14.000Z'));
  c('o_carimbo_do_produtor_de_nomes_e_a_forma_esperada', carimbo === '20261203T222614Z', carimbo);
  c('o_nome_que_a_peca_escreve_passa_na_classe_do_pino', REGISTO_DE_ESCRITA(PREFIXOS_DE_REGISTO.aplicacao + carimbo + '.json') === true, PREFIXOS_DE_REGISTO.aplicacao + carimbo + '.json');
  const emDisco = readdirSync(join(REPO, 'evidence')).filter((f) => f.indexOf(PREFIXOS_DE_REGISTO.aplicacao) === 0);
  const outrasFamilias = readdirSync(join(REPO, 'evidence')).filter((f) => f.indexOf('p303-pen59-face-a-') === 0 && f.indexOf(PREFIXOS_DE_REGISTO.aplicacao) !== 0);
  // Nada se exige ao numero de registos de escrita: antes da corrida de escrita a familia esta vazia, e um portao
  // que pede >= 1 so pode estar vermelho por ainda nao ter acontecido. O que se julga e a separacao das familias.
  c('a_familia_de_escrita_em_disco_passa_toda', emDisco.every((f) => REGISTO_DE_ESCRITA(f) === true) && outrasFamilias.every((f) => REGISTO_DE_ESCRITA(f) === false), {escrita: emDisco.length, outras: outrasFamilias.length, exemplos: outrasFamilias.slice(0, 3)});
  const recusaveis = [
    PREFIXOS_DE_REGISTO.selfteste + 'sm187e.json',
    PREFIXOS_DE_REGISTO.conferencia + carimbo + '.json',
    PREFIXOS_DE_REGISTO.recusa + 'aplicacao-1700000000000.json',
    PREFIXOS_DE_REGISTO.aplicacao + 'sm187e.json',
    PREFIXOS_DE_REGISTO.aplicacao + '2026123T222614Z.json',
    'p303-pen59-face-a-aplicacao-' + carimbo + '.json',
    PREFIXOS_DE_REGISTO.aplicacao + carimbo + '.JSON',
  ];
  const recusados = recusaveis.filter((n) => REGISTO_DE_ESCRITA(n) !== true);
  c('as_sete_familias_de_fora_sao_recusadas', recusaveis.length === 7 && recusados.length === 7, { recusados: recusados.length, aceitos: recusaveis.filter((n) => REGISTO_DE_ESCRITA(n) === true), classe: String(REGEX_DO_PINO) });
  // (8) o retrato do pino, com o ramo de zero impresso
  const ctx = { frase: P.frase, pgCand: pgCand, pgRev: pgRev };
  const pinBom = {
    registo_de: PREFIXOS_DE_REGISTO.aplicacao + carimbo + '.json', modo: 'aplicacao', escreveu_banco: true, escritas_tentadas: 0,
    ok_literal_usado: P.frase, pagina: P.pagina, veredito: 'P303_DML_APLICADA_E_CONFERIDA ' + P.peca,
    ficheiros: { candidata: { md5: pgCand.md5 }, reversao: { md5: pgRev.md5 } },
    fresco_antes: { registo: 'evidence/p291-pen59-limpeza-preflight-sm187d.json' },
    estado_antes: CAMADAS_DO_ESTADO.reduce((acc, k) => { acc[k] = 1; return acc; }, {}), estado_depois: {},
  };
  const rBom = retratoDaCorridaPinada(pinBom, ctx);
  c('um_pino_completo_reune_as_dez_partes', rBom.verde === true && rBom.lidas === 10, rBom.lidas);
  const rVazio = retratoDaCorridaPinada({}, ctx);
  c('um_pino_em_branco_imprime_a_lista_das_dez', rVazio.verde === false && rVazio.vermelhos_das_partes.length === 10, rVazio.vermelhos_das_partes.length);
  const pinMau = Object.assign({}, pinBom, { escreveu_banco: false, ok_literal_usado: P.fraseRev, fresco_antes: { registo: 'evidence/nao-ha.json' } });
  const rMau = retratoDaCorridaPinada(pinMau, ctx);
  c('um_pino_de_escrita_que_nao_escreveu_rebate', rMau.vermelhos_das_partes.indexOf('escreveu_no_banco') >= 0 && rMau.vermelhos_das_partes.indexOf('frase_do_pino_e_a_deste_modo') >= 0 && rMau.vermelhos_das_partes.indexOf('o_estado_antes_ve_dum_pino') >= 0, rMau.vermelhos_das_partes);
  const pinCamada = Object.assign({}, pinBom, { estado_antes: { alvo: 1, concessoes: 1 } });
  c('um_pino_sem_camadas_diz_quais_faltam', retratoDaCorridaPinada(pinCamada, ctx).vermelhos_das_partes.indexOf('o_pino_traz_as_trece_camadas_do_estado') >= 0, CAMADAS_DO_ESTADO.filter((k) => pinCamada.estado_antes[k] === undefined));
  // (9) o retrato das camadas entre o pino e o vivo
  const camadasOk = retratoDasCamadas(pinBom.estado_depois = { alvo: { id: 'x', status: 'revogado' }, concessoes: [{ id: 'x' }], linhas_da_mesa: 1, histograma: { revogado: 1 }, municipios: [], historico: { linhas: 2 }, perfis: [], escolas: { linhas: 0 }, politicas: [], camadas: [], gatilhos: [], graus_de_apagar: [], mesas_contadas: {} },
    { alvo: { status: 'revogado', id: 'x' }, concessoes: [{ id: 'x' }], linhas_da_mesa: 1, histograma: { revogado: 1 }, municipios: [], historico: { linhas: 2 }, perfis: [], escolas: { linhas: 0 }, politicas: [], camadas: [], gatilhos: [], graus_de_apagar: [], mesas_contadas: {} });
  c('as_trece_camadas_de_um_estado_igual_batem', camadasOk.camadas === 13 && camadasOk.divergentes.length === 0, camadasOk);
  const camadasMas = retratoDasCamadas(pinBom.estado_depois, Object.assign({}, pinBom.estado_depois, { linhas_da_mesa: 2, gatilhos: ['a'] }));
  c('a_camada_numerica_divide_se_da_estrutural', camadasMas.divergentes.length === 2 && camadasMas.nao_numericas.length === 1 && camadasMas.nao_numericas[0] === 'gatilhos', camadasMas);
  c('o_diff_de_colunas_nomeia_so_o_que_mudou', (() => { const a = { id: 'a', status: 'ativo', revoked_at: null, revoked_by: null, granted_by: 'b', municipal_role: 'c', municipality_id: 'd', granted_at: 'e' }; const b = { id: 'a', status: 'revogado', revoked_at: 'agora', revoked_by: 'b', granted_by: 'b', municipal_role: 'c', municipality_id: 'd', granted_at: 'e' }; return diffColunas(a, b).join(',') === 'revoked_at,revoked_by,status'; })(), diffColunas({ id: 'a', status: 'ativo', revoked_at: null, revoked_by: null }, { id: 'a', status: 'revogado', revoked_at: 'agora', revoked_by: 'b' }));
  c('o_diff_ve_coluna_que_aparece_e_que_some', diffColunas({ a: 1 }, { a: 1, b: 2 }).join(',') === 'b' && diffColunas({ a: 1, b: 2 }, { a: 1 }).join(',') === 'b', null);
  c('o_diff_de_dois_objetos_iguais_e_lista_vazia', diffColunas({ a: 1, b: null }, { a: 1, b: null }).length === 0, null);
  // A ficha do alvo traz colunas da mesa e anotacoes do leitor misturadas; a régua tem de as separar pela lista que
  // o leitor grava na ficha, o que da positivo nos dois sentidos: a anotacao que muda nao rebate, a coluna que muda rebate.
  const fichaDe = (status, extra) => ({ id: 'x', status: status, revoked_at: null, revoked_by: null, granted_by: 'g', colunas: ['id', 'status', 'revoked_at', 'revoked_by', 'granted_by'], revoked_at_estado: 'nulo', retrato: extra });
  const difAnot = diffSoColunasDaMesa(fichaDe('ativo', 'retrato_de_antes'), fichaDe('ativo', 'retrato_de_depois'));
  c('a_anotacao_do_leitor_nao_e_julgada_como_coluna_da_mesa', difAnot.mudou.length === 0 && difAnot.lidas.length === 5 && difAnot.retrato_a.anotacoes.indexOf('retrato') >= 0 && difAnot.retrato_a.reais === 5, { mudaram: difAnot.mudou, lidas: difAnot.lidas, anotacoes: difAnot.retrato_a.anotacoes });
  const difColuna = diffSoColunasDaMesa(fichaDe('ativo', 'x'), Object.assign(fichaDe('ativo', 'x'), { granted_by: 'outra_conta' }));
  c('a_coluna_da_mesa_fora_das_nomeadas_rebate_no_diff', difColuna.mudou.join(',') === 'granted_by' && difColuna.mudou.filter((k) => COLUNAS_NOMEADAS.indexOf(k) < 0).length === 1, { mudaram: difColuna.mudou, nomeadas: COLUNAS_NOMEADAS });
  const difSemLista = diffSoColunasDaMesa({ id: 'x', status: 'ativo', retrato: 'a' }, { id: 'x', status: 'revogado', retrato: 'b' });
  c('a_ficha_sem_lista_de_colunas_da_diff_zero_e_e_dita', difSemLista.retrato_a.reais === 0 && difSemLista.lidas.length === 0 && difSemLista.mudou.length === 0, { reais: difSemLista.retrato_a.reais, lidas: difSemLista.lidas, mudaram: difSemLista.mudou });
  const difColisao = diffSoColunasDaMesa({ id: 'x', retrato: 'um', colunas: ['id', 'retrato'] }, { id: 'x', retrato: 'dois', colunas: ['id', 'retrato'] });
  c('a_coluna_da_mesa_com_nome_de_anotacao_fica_como_coluna', difColisao.mudou.join(',') === 'retrato' && difColisao.retrato_a.anotacoes.length === 1, { mudaram: difColisao.mudou, anotacoes: difColisao.retrato_a.anotacoes, lidas: difColisao.lidas });
  // (10) o pino do catalogo e o leitor so-leitura
  const pinCat = pinDoBanco({ concessoes: [{ id: 'x', status: 'ativo' }], municipios: [{ id: 'm' }], gatilhos: ['g'], politicas: ['p'], graus_de_apagar: ['q'], bypass_no_cluster: ['b'], historico: { linhas: 1 } }, { concessoes: [{ status: 'ativo', id: 'x' }], municipios: [{ id: 'm' }], gatilhos: ['g'], politicas: ['p'], graus_de_apagar: ['q'], bypass_no_cluster: ['b'] });
  c('o_pino_do_catalogo_compara_as_seis_camadas_de_lista', pinCat.lidas === 6 && pinCat.todas === true, pinCat.partes.comparaveis);
  const pinCatMau = pinDoBanco({ concessoes: [{ id: 'x', status: 'revogado' }], municipios: [{ id: 'm' }], gatilhos: ['g'], politicas: ['p'], graus_de_apagar: ['q'], bypass_no_cluster: ['b'] }, { concessoes: [{ status: 'ativo', id: 'x' }], municipios: [{ id: 'm' }], gatilhos: ['g'], politicas: ['p'], graus_de_apagar: ['q'], bypass_no_cluster: ['b'] });
  c('uma_classe_divergente_rebate_e_e_nomeada', pinCatMau.todas === false && pinCatMau.divergentes.join(',') === 'concessoes', pinCatMau.divergentes);
  c('o_pino_de_um_banco_ausente_nao_e_todas', pinDoBanco(null, {}).todas === false, pinDoBanco(null, {}));
  c('as_leituras_da_peca_sao_so_select', eSoLeitura('select 1') === true && eSoLeitura(' with a as (select 1) select * from a') === true && eSoLeitura('UPDATE public.x SET a = 1') === false && eSoLeitura('') === false, null);
  c('o_leitor_aborta_alto_e_counta_a_tentativa', await (async () => { const antesEsc = escritasTentadas; const antesLer = leiturasDeEstado; let msg = 'nao_abortou'; try { await qRows('TRUNCATE TABLE x', 't'); } catch (e) { msg = String(e.message); } return msg.indexOf('P303_ABORTA') === 0 && escritasTentadas === antesEsc + 1 && leiturasDeEstado === antesLer; })(), { escritas: escritasTentadas, leituras: leiturasDeEstado });
  c('a_forma_do_uuid_e_a_unica_porta_dos_parametros', soUuid('8b075951-64ae-4ac7-b6f8-32bcd593df67') === true && soUuid('8b075951') === false && soUuid('x' + '8b075951-64ae-4ac7-b6f8-32bcd593df67') === false && soUuid(null) === false, null);
  c('o_classificador_de_nulo_e_preenchido_lee_a_linha', CLASSIFICA(null) === 'nulo' && CLASSIFICA(undefined) === 'nulo' && CLASSIFICA('2026-12-03') === 'preenchido' && CLASSIFICA('') === 'preenchido', null);
  c('as_trece_camadas_do_estado_estao_declaradas', CAMADAS_DO_ESTADO.length === 13 && CAMADAS_DO_ESTADO[0] === 'alvo', CAMADAS_DO_ESTADO.length);
  c('a_classe_de_estado_nomeia_os_quatro_portoes_de_estado', CLASSE_DE_ESTADO.length === 4 && CLASSE_DE_ESTADO.every((g) => pt.indexOf(g) >= 0), CLASSE_DE_ESTADO.filter((g) => pt.indexOf(g) < 0));
  c('as_das_caras_depois_tem_classes_e_nao_valores', CARAS.aplicacao.depois.revoked_at === 'preenchido' && CARAS.reversao.depois.revoked_by === 'nulo' && CARAS.aplicacao.depois.status !== CARAS.reversao.depois.status, null);
  c('a_previsao_dos_vermelhos_de_depois_ve_de_medida', CARAS.aplicacao.vermelhos_esperados_de_depois.length === 1 && CARAS.aplicacao.vermelhos_esperados_de_depois[0] === 'a_reversao_repoe_os_valores_lidos' && pt.indexOf('a_reversao_repoe_os_valores_lidos') >= 0, CARAS.aplicacao.vermelhos_esperados_de_depois);
  const vermelhos = casos.filter((x) => x.verde !== true).map((x) => x.nome);
  const reg = {
    peca: 'scripts/p303-pen59-face-a-aplica.mjs', modo: 'selfteste', emissor: { bytes: EU.length, md5: md5(EU), linhas: String(EU).split(BRUTO).length },
    pagina: P.pagina, em: new Date().toISOString(), casos: casos.length, verdes: casos.length - vermelhos.length, vermelhos: vermelhos,
    lista_de_vermelhos: vermelhos, censo_lido_do_fonte: F_CENSO, paginas_lidas_do_fonte: [BL.candidata, BL.reversao],
    fixtures_fora_do_alvo: FIXTURES_FORA.map((f) => f[0]),
    o_que_prova: 'que os leitores desta peca (a linha MEDIDA e a NOMES, a anatomia de SET, do predicado e da guarda, a varredura por classes com os fixtures de rebimento, o que se herda do fonte do p291, a linha assinada do pre-voo, a classe do nome do pino, as dez partes do retrato, o pino do catalogo, as treze camadas, o diff de colunas da mesa separado das anotacoes do leitor, o leitor so-leitura e as recusas de frase e de estado) dao verde sobre as paginas em disco e rebate alto em cada fixture partido, sem uma chamada ao banco',
    o_que_NAO_prova: 'nada do estado vivo: o selfteste nao corre SQL. O efeito da pagina no banco julga-se na corrida de escrita e na conferencia, com o pre-voo fresco das duas faces',
  };
  const corpo = JSON.stringify(reg, null, 1) + BRUTO;
  if (saida) writeFileSync(saida, corpo);
  console.log('P303_SELFTESTE ' + (casos.length - vermelhos.length) + '/' + vermelhos.length + ' · casos=' + casos.length + (saida ? ' · registo ' + saida + ' ' + Buffer.byteLength(corpo, 'utf8') + ' B' : ' · sem registo (falta P303_SUF)'));
  for (const x of casos) console.log((x.verde ? 'COBERTO ' : 'VERMELHO ') + x.nome + ' ' + JSON.stringify(x.detalhe === null ? {} : x.detalhe).slice(0, 200));
  return vermelhos.length === 0;
};
if (tem('selfteste')) { try { process.exit((await selfteste()) ? 0 : 1); } catch (e) { console.log('P303_SELFTESTE_ABORTADO ' + String((e && e.message) || e).slice(0, 300)); process.exit(2); } }

// ---- main -------------------------------------------------------------------------------------------------------
const CONFERENCIA = tem('conferir');
const REVERTER = tem('reverter');
if (CONFERENCIA && REVERTER) { console.log('RECUSADO · conferir e reverter sao modos distintos: --conferir so le, nao devolve o estado que a pagina nomeia'); process.exit(2); }
const MODO = nomeDoModo(CONFERENCIA, REVERTER);
const CARA = CARAS[MODO === 'conferencia' ? 'aplicacao' : MODO];
const LADO = CONFERENCIA ? null : CARA.lado;
let OUT = null;
let escreveuBanco = false;
let erroDeEscrita = null;
let erroDeRuntime = null;
const t0 = Date.now();
const reg = {
  peca: 'scripts/p303-pen59-face-a-aplica.mjs', modo: MODO, pagina: P.pagina, peca_pinned: P.peca,
  emissor: { bytes: EU.length, md5: md5(EU), linhas: String(EU).split(BRUTO).length },
  em: new Date().toISOString(), ok_literal_usado: null, ok_origem: OK_ORIGEM, frases_por_modo: { aplicacao: P.frase, reversao: P.fraseRev, conferencia: null },
  chamadas_de_escrita: 0, escreveu_banco: false, leituras_de_estado: 0, escritas_tentadas: 0,
};
const recusa = (motivos, extra) => {
  const corpo = Object.assign({ tipo: 'recusa', programa: reg.peca, emissor_bytes: EU.length, emissor_md5: md5(EU), peca: P.peca, modo: MODO, em: new Date().toISOString(), escrito_no_banco: false, aplicado: false, chamadas_de_escrita: 0, motivos_de_recusa: motivos }, extra || {});
  if (tem('regista-recusa')) {
    const p = join(REPO, 'evidence', PREFIXOS_DE_REGISTO.recusa + MODO + '-' + Date.now() + '.json');
    writeFileSync(p, JSON.stringify(corpo, null, 1) + BRUTO);
    corpo.registo = p;
  }
  console.log('RECUSADO · ' + MODO + ' · ' + JSON.stringify(motivos));
  if (corpo.registo) console.log('registo ' + corpo.registo);
  process.exit(2);
};
const vFrase = validaFrase(MODO, flag('ok'));
if (!vFrase.ok) recusa(vFrase.motivos, { frase_do_modo: MODO === 'conferencia' ? null : (MODO === 'reversao' ? P.fraseRev : P.frase), frase_do_outro_modo_nao_autoriza: vFrase.pertence_ao_outro_modo === true });
reg.ok_literal_usado = MODO === 'conferencia' ? null : vFrase.frase;
const PIN_ARG = flag('conferir-de');
if (CONFERENCIA && PIN_ARG === null) recusa(['falta --conferir-de com o caminho do registo de escrita desta peca que se confere'], { familia_esperada: 'evidence/' + PREFIXOS_DE_REGISTO.aplicacao + '<carimbo>.json' });
if (CONFERENCIA && !REGISTO_DE_ESCRITA(PIN_ARG)) recusa(['o pino nao e um registo de escrita desta peca'], { recebido: String(PIN_ARG), esperado: PREFIXOS_DE_REGISTO.aplicacao + '<carimbo>.json', classe: String(REGEX_DO_PINO) });

// (1) as pecas em disco
const pref = leDisco(P.pref);
const F_CENSO = extraiConst(pref.texto, 'F_CENSO');
const BL = blocoDaPagina(pref.texto, P.pagina);
const pgCand = leDisco(BL.candidata);
const pgRev = leDisco(BL.reversao);
const LADO_DA_LEITURA = CONFERENCIA ? 'candidata' : LADO;
const pgAlvo = LADO_DA_LEITURA === 'reversao' ? pgRev : pgCand;
reg.ficheiros = { candidata: ficha(pgCand), reversao: ficha(pgRev), pre_voo: ficha(pref), censo: ficha(leDisco(F_CENSO)), pagina_julgada: ficha(pgAlvo) };
reg.fontes_herdadas = { censo: F_CENSO, paginas: [BL.candidata, BL.reversao], estado_pedido: BL.estado_pedido, portoes_do_fonte: portoesDoFonte(pref.texto).length };
// (2) os dois lados do censo, por classe medida
const pjCand = perigos(pgCand.texto);
const pjRev = perigos(pgRev.texto);
const ofensas = [];
for (const [lado, pj] of [['candidata', pjCand], ['reversao', pjRev]]) for (const z of ZEROS) if (pj[z] !== 0) ofensas.push(lado + '.' + z + '=' + pj[z]);
if (ofensas.length) recusa(['varredura de perigos: classe sem trabalho legitimo nesta peca', ofensas.join(', ')]);
const desvios = CLASSES.filter((k) => CENSO_ESPERADO[k] !== undefined && pjCand[k] !== CENSO_ESPERADO[k]).map((k) => 'cand.' + k + '=' + pjCand[k] + '(esperado ' + CENSO_ESPERADO[k] + ')');
const desviosRev = CLASSES.filter((k) => CENSO_ESPERADO[k] !== undefined && pjRev[k] !== CENSO_ESPERADO[k]).map((k) => 'rev.' + k + '=' + pjRev[k] + '(esperado ' + CENSO_ESPERADO[k] + ')');
if (desvios.length || desviosRev.length) recusa(['o SQL em disco nao bate com o censo da peca', desvios.concat(desviosRev).join(', ')]);
if (transacaoUnica(pgCand.texto).ok === false || transacaoUnica(pgRev.texto).ok === false) recusa(['uma das paginas nao e transacao unica', { cand: transacaoUnica(pgCand.texto), rev: transacaoUnica(pgRev.texto) }]);
if (nomesDePublic(pgCand.texto).join(',') !== MESA_G || nomesDePublic(pgRev.texto).join(',') !== MESA_G) recusa(['uma das paginas nomeia mesa fora do alvo da face A', { cand: nomesDePublic(pgCand.texto), rev: nomesDePublic(pgRev.texto) }]);
// (3) a anatomia e as linhas de ficha
const anCand = anatomia(pgCand.texto);
const anRev = anatomia(pgRev.texto);
const anAlvo = LADO_DA_LEITURA === 'reversao' ? anRev : anCand;
const mFicha = medidaDaFicha(pgAlvo.texto);
const nFicha = nomesDaFicha(pgAlvo.texto);
const anFora = LADO_DA_LEITURA === 'reversao' ? anCand : anRev;
const pgFora = LADO_DA_LEITURA === 'reversao' ? pgCand : pgRev;
for (const [lado, an] of [[LADO_DA_LEITURA, anAlvo], [LADO_DA_LEITURA === 'reversao' ? 'candidata' : 'reversao', anFora]]) {
  const e = an.escritas;
  const motivos = [];
  if (e.length !== 1) motivos.push('a pagina ' + lado + ' tem ' + e.length + ' escritas, a face A declara uma');
  else {
    if (e[0].verbo !== 'UPDATE') motivos.push('a pagina ' + lado + ' escreve com ' + e[0].verbo + ', a face A muda estado');
    if (e[0].mesa !== 'public.' + MESA_G) motivos.push('a pagina ' + lado + ' escreve em ' + e[0].mesa);
    if (e[0].onde.tem_or === true) motivos.push('o predicado da pagina ' + lado + ' leva OR: a clausa alargar-se-ia para la da linha medida');
    if (e[0].set.filter((p) => p.coluna === 'revoked_by' && p.forma === 'literal').length > 0) motivos.push('a pagina ' + lado + ' escreve revoked_by com literal: a face A usa o concessionario ja medido');
  }
  if (an.guardas.length !== 1) motivos.push('a pagina ' + lado + ' tem ' + an.guardas.length + ' guardas DO, esperado uma');
  if (motivos.length) recusa(['a anatomia da pagina ' + lado + ' nao e a da face A', motivos.join('; ')]);
}
// (4) o censo: o alvo vem de la, nunca da memoria
const censo = leDisco(F_CENSO);
const censoJ = JSON.parse(censo.texto);
const alvoDoCenso = ((censoJ.banco || {}).concessoes_do_alvo || []);
const listaDeAlvos = ((censoJ.banco || {}).concessoes_do_alvo || []).concat((censoJ.banco || {}).municipios || []);
if (alvoDoCenso.length !== 1) recusa(['o censo do alvo nao traz exatamente uma concessao, nao se aplica uma pagina a mais de uma linha', { linhas: alvoDoCenso.length, registo: F_CENSO }]);
const ALVO = alvoDoCenso[0];
if (soUuid(ALVO.id) === false) recusa(['o alvo do censo nao tem forma de uuid', { id: String(ALVO.id).slice(0, 40) }]);
const CONCEDIDA_EM = String(ALVO.concedida_em || '');
if (/^\d{4}-\d{2}-\d{2} /.test(CONCEDIDA_EM) === false) recusa(['o censo nao traz o instante da concessao, e sem ele a conta nao se pinha', { concedida_em: CONCEDIDA_EM.slice(0, 40) }]);
reg.alvo = { id: ALVO.id, oito: oito(ALVO.id), status_no_censo: String(ALVO.status), role_no_censo: String(ALVO.role), conta_md5_12: String(ALVO.conta_md5_12), concedida_em: CONCEDIDA_EM, lido_de: F_CENSO, censo_md5: censo.md5, uuids_na_folha: unicos(listaDeAlvos.map((x) => String(x.id)).filter(soUuid)).length };
// (5) a escrita e a conferencia nao partilham sufixo, e o nome nao se repete
const stamp = carimboDe(new Date());
OUT = join(REPO, 'evidence', PREFIXOS_DE_REGISTO[MODO] + stamp + '.json');
if (existsSync(OUT)) recusa(['o artefacto desta execucao ja existe: ' + OUT + ' - de um relogio novo']);
reg.sufixo = { carimbo: stamp, antes: CONFERENCIA ? 'pinado' : stamp, depois: CONFERENCIA ? 'lido_na_escrita' : stamp + 'd' };

const correPreVoo = (face, rotulo) => {
  const args = [caminhoReal(P.pref), face === 'reversao' ? '--reversao' : '--candidata', P.pagina];
  const r = spawnSync(process.execPath, args, { cwd: REPO, encoding: 'utf8', timeout: 300000, env: Object.assign({}, process.env, { [P.envSuf]: rotulo }) });
  const saida = String(r.stdout || '') + String(r.stderr || '');
  const linha = leLinhaDoPreVoo(saida);
  const caminho = join(REPO, 'evidence', P.prefixoPreVoo + rotulo + '.json');
  const j = existsSync(caminho) ? JSON.parse(readFileSync(caminho, 'utf8')) : null;
  const portoes = j && Array.isArray(j.portoes) ? j.portoes : [];
  const declarados = portoesDoFonte(pref.texto);
  const doNome = (n) => (portoes.find((x) => String(x.nome) === n) || null);
  return {
    face: face, rotulo: rotulo, origem: 'corrido_nesta_corrida', linha_assinada: linha ? linha.linha : null,
    tempo_esgotado: r.error !== undefined, codigo: r.status, saida_curta: normal(saida).slice(0, 300), leu: !!linha,
    verdes: linha ? linha.verdes : null, vermelhos_contados: linha ? linha.vermelhos : null,
    registo: caminho, leu_do_disco: !!j, json: j,
    modo_bate: !!j && String(j.modo) === (face === 'reversao' ? '--reversao' : '--candidata'),
    pagina_bate: !!j && String(j.pagina) === P.pagina,
    emissor_bate_com_o_disco: !!(j && j.emissor && Number(j.emissor.bytes) === pref.bytes && String(j.emissor.md5) === pref.md5),
    censo_bate: !!(j && j.procedencia && String(j.procedencia.censo_md5) === censo.md5 && String(j.procedencia.censo) === F_CENSO),
    quadro: j ? String(j.quadro_de_leitura_das_paginas || '') : '',
    veredito: j ? String(j.veredito) : null, portoes: portoes.length, portoes_do_fonte: declarados.length,
    nomes_batem: portoes.length > 0 && portoes.every((x) => declarados.indexOf(String(x.nome)) >= 0) && unicos(portoes.map((x) => String(x.nome))).length === portoes.length,
    vermelhos: j ? (j.vermelhos || []).map(String) : ['REGISTO_AUSENTE'],
    portao_de_estado: doNome('o_estado_do_banco_e_o_do_modo_pedido'), portao_de_valores: doNome('a_reversao_repoe_os_valores_lidos'), portao_de_ficha: doNome('as_cifras_da_pagina_batem_com_a_regua_viva'),
    medida_da_pagina: j ? j.medida_da_pagina : null, banco: j ? j.banco : null, pagina_julgada: j ? j.pagina_julgada : null,
    escritas_tentadas: j ? Number(j.escritas_tentadas) : null, leituras: j ? Number(j.leituras) : null,
    divergentes: j ? (j.divergentes || []).map(String) : null,
    verde: !!(linha && linha.vermelhos === 0 && j && (j.vermelhos || []).length === 0 && portoes.length >= MINIMO_PORTOES && String(j.veredito) === portoes.length + '/0'),
  };
};
const retratoDoPreVoo = (p) => ({
  face: p.face, rotulo: p.rotulo, origem: p.origem, linha_assinada: p.linha_assinada, leu: p.leu, verdes: p.verdes, vermelhos_contados: p.vermelhos_contados,
  tempo_esgotado: p.tempo_esgotado, codigo: p.codigo, registo: p.registo, leu_do_disco: p.leu_do_disco, modo_bate: p.modo_bate, pagina_bate: p.pagina_bate,
  emissor_bate_com_o_disco: p.emissor_bate_com_o_disco, censo_bate: p.censo_bate, quadro: p.quadro, veredito: p.veredito, portoes: p.portoes,
  portoes_do_fonte: p.portoes_do_fonte, nomes_batem: p.nomes_batem, vermelhos: p.vermelhos, verde: p.verde, escritas_tentadas: p.escritas_tentadas,
  leituras: p.leituras, divergentes: p.divergentes, pagina_julgada: p.pagina_julgada, veredito_de_escritas: p.escritas_tentadas === 0,
  portao_de_estado: p.portao_de_estado, portao_de_valores: p.portao_de_valores, portao_de_ficha: p.portao_de_ficha,
  medida_da_pagina: p.medida_da_pagina, banco: p.banco,
});
// (6) o registo do pre-voo das duas faces
let frescoAntes = null;
let frescoContra = null;
let frescoDepois = null;
if (CONFERENCIA) {
  const pin = JSON.parse(readFileSync(caminhoReal(PIN_ARG), 'utf8'));
  reg.pin = { caminho: PIN_ARG, bytes: statSync(caminhoReal(PIN_ARG)).size, md5: md5(readFileSync(caminhoReal(PIN_ARG))) };
  reg.retrato_do_pino = retratoDaCorridaPinada(pin, { frase: P.frase, pgCand: pgCand, pgRev: pgRev });
  if (!reg.retrato_do_pino.verde) recusa(['o registo pinado nao reune as partes exigiveis duma escrita destas paginas: ' + reg.retrato_do_pino.vermelhos_das_partes.join(', ')], { retrato_do_pino: reg.retrato_do_pino });
  const pPinado = String(pin.fresco_antes.registo);
  if (!existsSync(caminhoReal(pPinado))) recusa(['o pre-voo pinado nao esta em disco', { pinado: pPinado }]);
  const jPin = JSON.parse(readFileSync(caminhoReal(pPinado), 'utf8'));
  const portoes = jPin.portoes || [];
  frescoAntes = {
    face: CARA.lado, rotulo: oito(pPinado), origem: 'pinado_no_registo_de_escrita', linha_assinada: P.token + '_CANDIDATA_P289 ' + jPin.veredito,
    leu: true, verdes: portoes.length - (jPin.vermelhos || []).length, vermelhos_contados: (jPin.vermelhos || []).length,
    tempo_esgotado: false, codigo: null, registo: pPinado, leu_do_disco: true, modo_bate: String(jPin.modo) === '--candidata', pagina_bate: String(jPin.pagina) === P.pagina,
    emissor_bate_com_o_disco: !!(jPin.emissor && Number(jPin.emissor.bytes) === pref.bytes && String(jPin.emissor.md5) === pref.md5),
    censo_bate: !!(jPin.procedencia && String(jPin.procedencia.censo_md5) === censo.md5 && String(jPin.procedencia.censo) === F_CENSO), quadro: String(jPin.quadro_de_leitura_das_paginas || ''),
    veredito: String(jPin.veredito), portoes: portoes.length, portoes_do_fonte: portoesDoFonte(pref.texto).length,
    nomes_batem: portoes.every((x) => portoesDoFonte(pref.texto).indexOf(String(x.nome)) >= 0), vermelhos: (jPin.vermelhos || []).map(String),
    verde: (jPin.vermelhos || []).length === 0 && portoes.length >= MINIMO_PORTOES && String(jPin.veredito) === portoes.length + '/0',
    escritas_tentadas: Number(jPin.escritas_tentadas), leituras: Number(jPin.leituras), divergentes: (jPin.divergentes || []).map(String),
    pagina_julgada: jPin.pagina_julgada, medida_da_pagina: jPin.medida_da_pagina, banco: jPin.banco, json: jPin,
    portao_de_estado: (portoes.find((x) => String(x.nome) === 'o_estado_do_banco_e_o_do_modo_pedido') || null),
    portao_de_valores: (portoes.find((x) => String(x.nome) === 'a_reversao_repoe_os_valores_lidos') || null),
    portao_de_ficha: (portoes.find((x) => String(x.nome) === 'as_cifras_da_pagina_batem_com_a_regua_viva') || null),
  };
  reg.acao_de_escrita = 'nenhuma: o modo conferir nao envia pagina ao banco e nao gasta OK';
  reg.estado_antes = JSON.parse(JSON.stringify(pin.estado_antes));
  reg.pin_estado_depois = pin.estado_depois;
} else {
  frescoAntes = correPreVoo(CARA.lado, stamp);
  if (!frescoAntes.leu) recusa(['o pre-voo da face ' + CARA.lado + ' nao assinou veredito: nada e enviado', { saida: frescoAntes.saida_curta, esgotado: frescoAntes.tempo_esgotado }], { fresco_antes: retratoDoPreVoo(frescoAntes) });
  if (!frescoAntes.verde) recusa(['o pre-voo da face ' + CARA.lado + ' nao deu verde antes de escrever: ' + frescoAntes.veredito + ' · vermelhos ' + frescoAntes.vermelhos.join(','), 'o aplicador nao escreve com a folha vermelha'], { fresco_antes: retratoDoPreVoo(frescoAntes) });
  frescoContra = correPreVoo(CARA.outra, stamp + 'c');
  reg.fresco_antes = retratoDoPreVoo(frescoAntes);
  reg.fresco_contra_antes = retratoDoPreVoo(frescoContra);
}
if (frescoAntes.escritas_tentadas !== 0) recusa(['o pre-voo tentou escrever pelo leitor: ' + frescoAntes.escritas_tentadas + ' chamadas']);
if (frescoAntes.pagina_julgada && String(frescoAntes.pagina_julgada.md5) !== pgAlvo.md5) recusa(['a pagina que o pre-voo julgou nao e a pagina em disco desta corrida', { no_registo: frescoAntes.pagina_julgada.md5, no_disco: pgAlvo.md5 }]);
if (frescoContra) {
  const foraDaClasse = frescoContra.vermelhos.filter((g) => CLASSE_DE_ESTADO.indexOf(g) < 0);
  if (frescoContra.vermelhos.length < 1) recusa(['a face ' + CARA.outra + ' do pre-voo deu verde antes de escrever, o que significa que o banco ja esta no estado de depois e que a frase deste modo se gastou'], { fresco_contra_antes: retratoDoPreVoo(frescoContra) });
  if (foraDaClasse.length) recusa(['a face ' + CARA.outra + ' do pre-voo tem vermelho fora da classe de estado: as paginas ou o catalogo mudaram', foraDaClasse.join(',')], { fresco_contra_antes: retratoDoPreVoo(frescoContra) });
}
// (7) o estado vivo de antes, lido por esta peca e pinado contra a folha do pre-voo
let vivoAntes = null;
try { vivoAntes = CONFERENCIA ? reg.estado_antes : await estado(ALVO.id, CONCEDIDA_EM); } catch (e) { recusa(['a leitura do estado de antes rebateu', String((e && e.message) || e).slice(0, 300)]); }
reg.estado_antes = vivoAntes;
const pinAntes = pinDoBanco(frescoAntes.banco, vivoAntes);
reg.pin_do_estado_antes = pinAntes.partes;
if (pinAntes.todas === false) recusa(['o estado lido por esta peca nao bate com a folha do pre-voo nas classes comparaveis', { divergentes: pinAntes.divergentes.join(','), lidas: pinAntes.lidas }], { pin_do_estado_antes: pinAntes.partes });
const vEstado = validaEstado(vivoAntes.alvo, CARA);
if (CONFERENCIA === false && vEstado.ok === false) recusa(['o estado vivo do alvo nao e o que o modo ' + MODO + ' parte: ' + vEstado.maus.join(','), { lido: vEstado.lido, pedido: vEstado.pedido, nota: MODO === 'aplicacao' ? 'se a linha ja esta revogada, a frase de aplicar gastou-se: o modo conferir e que lee o depois' : 'a candidata ainda nao foi aplicada: nao ha estado a devolver' }]);
if (vivoAntes.alvo.colunas.length !== 9) recusa(['a mesa do alvo nao tem nove colunas neste instante', { lidas: vivoAntes.alvo.colunas.length, nomes: vivoAntes.alvo.colunas.join(',') }]);
// (8) a escrita
if (CONFERENCIA) {
  reg.acao_de_escrita = reg.acao_de_escrita || 'nenhuma';
} else {
  try { await sql(pgAlvo.texto); escreveuBanco = true; reg.chamadas_de_escrita = 1; } catch (e) { erroDeEscrita = String((e && e.message) || e).slice(0, 600); }
  if (!escreveuBanco) {
    reg.veredito = 'P303_ESCRITA_ABORTADA ' + P.peca;
    reg.erro_de_escrita = erroDeEscrita;
    reg.motivos_de_recusa = ['a pagina rebateu no banco', String(erroDeEscrita)];
    reg.tempo_ms = Date.now() - t0;
    reg.leituras_de_estado = leiturasDeEstado;
    reg.escritas_tentadas = escritasTentadas;
    writeFileSync(OUT, JSON.stringify(reg, null, 1) + BRUTO);
    console.log(reg.veredito + ' · escrito=false · registo ' + OUT);
    process.exit(1);
  }
}
// (9) o estado de depois e a face do pre-voo que o julga
let vivoDepois = null;
try { vivoDepois = await estado(ALVO.id, CONCEDIDA_EM); } catch (e) { erroDeRuntime = 'estado de depois: ' + String((e && e.message) || e).slice(0, 220); }
reg.estado_depois = vivoDepois;
if (vivoDepois) {
  if (CONFERENCIA) {
    const pin = JSON.parse(readFileSync(caminhoReal(PIN_ARG), 'utf8'));
    frescoDepois = { face: CARA.lado, rotulo: oito(String(pin.registo_de || '')), origem: 'pinado_no_registo_de_escrita', registo: pin.registo_de || '', verde: /^P303_DML_(APLICADA|REVERTIDA)_E_CONFERIDA/.test(String(pin.veredito || '')) };
    reg.fresco_depois = frescoDepois;
    reg.pin_do_estado_depois = pinDoBanco(pin.fresco_depois && pin.fresco_depois.banco ? pin.fresco_depois.banco : pin.fresco_depois_banco, vivoDepois);
  } else {
    frescoDepois = correPreVoo(CARA.outra, stamp + 'd');
    reg.fresco_depois = retratoDoPreVoo(frescoDepois);
    reg.pin_do_estado_depois = pinDoBanco(frescoDepois.banco, vivoDepois);
  }
}
// (10) a conferencia: uma clausula por eixo, cada uma com possivel vermelho
const A = reg.estado_antes || {};
const B = reg.estado_depois || {};
// O alvo pode nao ter sido lido (rebentou no leitor), e a frase que o diz nao pode ser ela mesma a causar o
// runtime depois de a pagina ja ter sido escrita: as duas acessuras de prosa dao-se por estas duas funcoes.
const alvoDe = (o) => (o || {}).alvo || {};
const estadoDe = (o, k) => (alvoDe(o)[k] === undefined || alvoDe(o)[k] === null ? 'ileido' : String(alvoDe(o)[k]));
const diffAlvo = diffSoColunasDaMesa(A.alvo, B.alvo);
const mudou = diffAlvo.mudou;
const mudouFora = mudou.filter((k) => COLUNAS_NOMEADAS.indexOf(k) < 0);
const foraLidas = diffAlvo.lidas.filter((k) => COLUNAS_NOMEADAS.indexOf(k) < 0);
const novaLinha = ((B.historico || {}).do_alvo || []).slice(-1)[0] || null;
const linhaAnterior = ((A.historico || {}).do_alvo || []).slice(-1)[0] || null;
// A pagina de reversao e julgada pelo que ela devolve, lido contra o instante que esta corrida mediu: o valor de
// referencia e o de antes na aplicacao (A) e o de depois na reversao (B), porque e la que a linha volta a estar.
const litDaReversao = (k) => { const p = anRev.escritas[0].set.find((x) => x.coluna === k) || {}; return p.forma === 'nulo' ? 'null' : normal(p.valor); };
const valorDeReferencia = (k) => { const ref = (MODO === 'reversao' ? B.alvo : A.alvo) || {}; return ref[k] === null || ref[k] === undefined ? 'null' : normal(ref[k]); };
const colSet = (e) => unicos(e.escritas[0].set.map((p) => p.coluna)).join(',');
const stSet = (e) => normal((e.escritas[0].set.find((p) => p.coluna === 'status') || {}).valor);
const stWhere = (e) => unicos(e.escritas[0].onde.condi.filter((x) => x.coluna === 'status' && x.forma === 'literal').map((x) => normal(x.valor))).join(',');
const colunasRepostas = COLUNAS_NOMEADAS.filter((k) => litDaReversao(k) === valorDeReferencia(k));
const retratoDoHistorico = {
  linhas: [Number((A.historico || {}).linhas || 0), Number((B.historico || {}).linhas || 0)],
  operacao: novaLinha ? String(novaLinha.operacao) : null, papel: novaLinha ? String(novaLinha.papel) : null,
  cadeia_bate: !!novaLinha && !!linhaAnterior && String(novaLinha.ah) === String(linhaAnterior.rh),
  seq_sobe: !!novaLinha && !!linhaAnterior && Number(String(novaLinha.seq)) === Number(String(linhaAnterior.seq)) + 1,
  hashes: !!novaLinha && String(novaLinha.rh || '').length === 64 && String(novaLinha.ah || '').length === 64,
  quebras_depois: ((B.historico || {}).quebras || []).length,
};
const retratoDasContas = {
  id_inalterado: String((A.alvo || {}).profile_id) === String((B.alvo || {}).profile_id),
  pinada_pelo_hash_do_censo: md5(String((B.alvo || {}).profile_id)).slice(0, 12) === String(ALVO.conta_md5_12),
  papel_lido: ((B.perfis || []).find((p) => oito((A.alvo || {}).profile_id) === p.id) || {}).papel || null,
  duas_contas_em_torno: ((B.perfis || []).length === 2 || (A.perfis || []).length === 2),
};
const uuidsDaPaginaForaDaFolha = anAlvo.uuids.filter((u) => [String(ALVO.id), String(vivoAntes.alvo.id), String(vivoAntes.alvo.municipality_id), String(vivoAntes.alvo.profile_id), String(vivoAntes.alvo.granted_by), String(vivoAntes.alvo.revoked_by || '')].indexOf(u) < 0);
reg.conferencia = {
  as_quatro_pecas_estao_lidas_e_as_duas_paginas_sao_documentos_distintos: !!(reg.ficheiros.candidata.md5 && reg.ficheiros.reversao.md5 && reg.ficheiros.pre_voo.md5 && reg.ficheiros.censo.md5) && reg.ficheiros.pagina_julgada.bytes > 0 && reg.ficheiros.candidata.md5 !== reg.ficheiros.reversao.md5 && reg.ficheiros.censo.md5 !== reg.ficheiros.pre_voo.md5,
  a_pagina_do_modo_e_a_que_o_pre_voo_certificou: !!(frescoAntes.pagina_julgada && String(frescoAntes.pagina_julgada.md5) === pgAlvo.md5 && String(frescoAntes.pagina_julgada.caminho) === pgAlvo.caminho && String(frescoAntes.pagina_julgada.bytes) === String(pgAlvo.bytes)) && (!frescoDepois || !frescoDepois.pagina_julgada || CONFERENCIA === true || String(frescoDepois.pagina_julgada.md5) === pgAlvo.md5 || String(frescoDepois.pagina_julgada.md5) === (LADO_DA_LEITURA === 'reversao' ? pgCand.md5 : pgRev.md5)),
  o_censo_lido_e_o_mesmo_do_pre_voo: frescoAntes.censo_bate === true && String(reg.alvo.censo_md5) === String(censo.md5) && String(frescoAntes.json && frescoAntes.json.procedencia ? frescoAntes.json.procedencia.censo_md5 : 'ausente') === String(censo.md5) && Number(reg.ficheiros.censo.bytes) === statSync(caminhoReal(F_CENSO)).size,
  o_pre_voo_da_face_de_antes_correu_verde: frescoAntes.verde === true && frescoAntes.leu === true && frescoAntes.tempo_esgotado === false && frescoAntes.modo_bate === true && frescoAntes.pagina_bate === true && frescoAntes.emissor_bate_com_o_disco === true && frescoAntes.nomes_batem === true && Number(frescoAntes.portoes) >= MINIMO_PORTOES,
  o_pre_voo_da_face_contraria_rebate_so_na_classe_de_estado: CONFERENCIA ? true : (!!frescoContra && frescoContra.leu === true && frescoContra.vermelhos.length >= 1 && frescoContra.vermelhos.filter((g) => CLASSE_DE_ESTADO.indexOf(g) < 0).length === 0 && frescoContra.vermelhos.indexOf('o_estado_do_banco_e_o_do_modo_pedido') >= 0),
  ...(CONFERENCIA ? {} : { a_frase_usada_e_a_deste_modo: reg.ok_literal_usado === (MODO === 'reversao' ? P.fraseRev : P.frase) && reg.ok_literal_usado !== (MODO === 'reversao' ? P.frase : P.fraseRev) && reg.ok_literal_usado !== OK_ORIGEM }),
  o_alvo_ve_do_censo_e_nao_desta_peca: uuidsDaPaginaForaDaFolha.length === 0 && anAlvo.escritas[0].onde.condi.filter((x) => x.coluna === 'id' && x.forma === 'literal').length === 1 && String(anAlvo.escritas[0].onde.condi.find((x) => x.coluna === 'id' && x.forma === 'literal').valor) === String(ALVO.id) && String(reg.alvo.oito) === oito((frescoAntes.banco.concessoes || [])[0] ? frescoAntes.banco.concessoes[0].id : '') && (frescoAntes.banco.concessoes || []).length === 1,
  o_estado_de_antes_e_o_que_o_modo_parte: CONFERENCIA ? true : vEstado.ok === true,
  o_estado_de_antes_bate_com_a_folha_do_pre_voo: pinAntes.todas === true && Number(pinAntes.lidas) >= 6 && pinAntes.divergentes.length === 0 && pinAntes.ausentes.length === 0,
  o_estado_de_antes_ve_dum_registo_e_nao_duma_escolha: !!frescoAntes.registo && existsSync(caminhoReal(frescoAntes.registo)) && Number(frescoAntes.leituras) > 0 && Number(frescoAntes.escritas_tentadas) === 0,
  a_guarda_da_pagina_ven_antes_da_escrita_e_aborta_por_contagem: anAlvo.guardas[0].index < anAlvo.escritas[0].index && anAlvo.guardas[0].tem_exceccao === true && anAlvo.guardas[0].aborta_por_contagem === true && anAlvo.guardas[0].mesas.join(',') === MESA_G && anAlvo.guardas[0].select.indexOf('count(*)') >= 0 && anAlvo.escritas[0].onde.tem_where === true,
  a_pagina_e_transaccao_unica_e_escreve_numa_so_mesa: transacaoUnica(pgAlvo.texto).ok === true && anAlvo.escritas.length === 1 && anAlvo.escritas[0].mesa === 'public.' + MESA_G && nomesDePublic(pgAlvo.texto).join(',') === MESA_G && (LADO_DA_LEITURA === 'reversao' ? pjRev : pjCand).update_fora_de_funcao === 1,
  a_pagina_escreve_so_as_colunas_que_a_ficha_nomeia: JSON.stringify(unicos(anAlvo.escritas[0].set.map((p) => p.coluna))) === JSON.stringify(unicos(COLUNAS_NOMEADAS)) && JSON.stringify(unicos(anAlvo.escritas[0].set.map((p) => p.coluna))) === JSON.stringify(unicos(nFicha.colunas && nFicha.colunas.length === 3 ? nFicha.colunas : COLUNAS_NOMEADAS)),
  o_valor_de_status_escrito_e_o_que_o_modo_produz: normal((anAlvo.escritas[0].set.find((p) => p.coluna === 'status') || {}).valor) === String(CARA.literal_de_status) && anAlvo.escritas[0].set.filter((p) => p.coluna === 'revoked_at').every((p) => p.forma === 'funcao' || p.forma === 'nulo') && anAlvo.escritas[0].set.filter((p) => p.coluna === 'revoked_by').every((p) => p.forma === 'coluna' || p.forma === 'nulo'),
  o_predicado_nao_se_alarga: anAlvo.escritas[0].onde.tem_or === false && anAlvo.escritas[0].onde.condi.length >= 2 && anAlvo.escritas[0].onde.condi.filter((x) => x.forma === 'literal' || x.forma === 'nulo' || x.forma === 'nulo_negado').length === anAlvo.escritas[0].onde.condi.length && anAlvo.escritas[0].onde.condi.filter((x) => x.coluna === 'id').length === 1,
  a_linha_alvo_mudou_na_direccao_do_modo: !!(B.alvo) && String(B.alvo.status) === String(CARA.depois.status) && String(B.alvo.revoked_at_estado) === String(CARA.depois.revoked_at) && String(B.alvo.revoked_by_estado) === String(CARA.depois.revoked_by) && String(B.alvo.status) !== String(A.alvo.status),
  as_colunas_fora_das_nomeadas_estao_identicas: mudouFora.length === 0 && mudou.length > 0 && unicos(mudou).every((k) => COLUNAS_NOMEADAS.indexOf(k) >= 0) && Object.keys(A.alvo).length === Object.keys(B.alvo).length && diffAlvo.retrato_a.reais > 0 && diffAlvo.retrato_b.reais > 0 && foraLidas.length > 0 && JSON.stringify(diffAlvo.retrato_a.anotacoes) === JSON.stringify(diffAlvo.retrato_b.anotacoes),
  uma_sozinha_linha_de_estado_mudou_contada_por_histograma: (() => { const de = (A.histograma || {})[String(A.alvo.status)] || 0; const paraAntes = (A.histograma || {})[String(CARA.depois.status)] || 0; const deDepois = (B.histograma || {})[String(CARA.antes.status)] || 0; const paraDepois = (B.histograma || {})[String(CARA.depois.status)] || 0; return Number(A.linhas_da_mesa) === Number(B.linhas_da_mesa) && de === deDepois + 1 && paraDepois === paraAntes + 1; })(),
  nenhuma_linha_foi_apagada: Number((frescoAntes.banco.historico || {}).linhas) > 0 && Number(B.mesas_contadas[MESA_M]) === Number(A.mesas_contadas[MESA_M]) && Number(B.mesas_contadas[MESA_P]) === Number(A.mesas_contadas[MESA_P]) && Number(B.mesas_contadas[MESA_E]) === Number(A.mesas_contadas[MESA_E]) && Number(B.mesas_contadas[MESA_G]) === Number(A.mesas_contadas[MESA_G]),
  o_historico_acrescentou_exatamente_uma_linha: retratoDoHistorico.linhas[1] === retratoDoHistorico.linhas[0] + 1 && retratoDoHistorico.cadeia_bate === true && retratoDoHistorico.seq_sobe === true && retratoDoHistorico.hashes === true && retratoDoHistorico.quebras_depois === 0,
  a_pagina_de_reversao_inverte_a_candidata_de_volta: colSet(anCand) === colSet(anRev) && colSet(anRev) === unicos(COLUNAS_NOMEADAS).join(',') && stSet(anCand) === stWhere(anRev) && stSet(anRev) === stWhere(anCand) && anRev.escritas.length === 1 && anRev.escritas[0].mesa === 'public.' + MESA_G && transacaoUnica(pgRev.texto).ok === true,
  a_reversao_devolve_os_tres_valores_medidos_no_instante_de_referencia: colunasRepostas.length === 3 && COLUNAS_NOMEADAS.every((k) => litDaReversao(k) === valorDeReferencia(k)),
  nenhuma_linha_de_perfil_municipio_ou_escola_foi_tocada: JSON.stringify(unicos((A.perfis || []).map((p) => p.id + ':' + p.papel))) === JSON.stringify(unicos((B.perfis || []).map((p) => p.id + ':' + p.papel))) && JSON.stringify(A.municipios) === JSON.stringify(B.municipios) && JSON.stringify(A.escolas) === JSON.stringify(B.escolas) && ((B.escolas || {}).linhas === (A.escolas || {}).linhas),
  a_conta_afectada_e_a_do_censo_e_inalterada: retratoDasContas.id_inalterado === true && retratoDasContas.pinada_pelo_hash_do_censo === true && retratoDasContas.papel_lido !== null && retratoDasContas.duas_contas_em_torno === true,
  as_politicas_os_graus_os_gatilhos_e_o_rls_estao_identicos: JSON.stringify(unicos(A.politicas)) === JSON.stringify(unicos(B.politicas)) && JSON.stringify(A.camadas) === JSON.stringify(B.camadas) && JSON.stringify(unicos(A.gatilhos)) === JSON.stringify(unicos(B.gatilhos)) && JSON.stringify(unicos(A.graus_de_apagar)) === JSON.stringify(unicos(B.graus_de_apagar)) && JSON.stringify(unicos(A.saltadores_na_mesa)) === JSON.stringify(unicos(B.saltadores_na_mesa)) && JSON.stringify(unicos(A.bypass_no_cluster)) === JSON.stringify(unicos(B.bypass_no_cluster)),
  as_cifras_da_ficha_batem_com_a_folha_do_pre_voo: (() => { const m = frescoAntes.medida_da_pagina || {}; const chaves = Object.keys(mFicha); const fora = chaves.filter((k) => m[k] !== undefined && normal(m[k]) !== normal(mFicha[k])); const cobertas = chaves.filter((k) => m[k] !== undefined); const vivo = frescoAntes.banco || {}; const bateAlvo = Number((vivo.concessoes || []).length) === Number(mFicha.linhas_alvo); const bateHist = mFicha.linhas_no_historico === undefined ? true : Number(((vivo.historico || {}).linhas) || 0) === Number(mFicha.linhas_no_historico); return chaves.length >= 4 && cobertas.length >= 4 && fora.length === 0 && bateAlvo === true && bateHist === true && (frescoAntes.portao_de_ficha || {}).verde === true; })(),
  a_classe_de_estado_confirma_o_depois_na_classe_de_depois: CONFERENCIA ? true : (!!frescoDepois && frescoDepois.leu === true && frescoDepois.vermelhos.length === CARA.vermelhos_esperados_de_depois.length && CARA.vermelhos_esperados_de_depois.every((g) => frescoDepois.vermelhos.indexOf(g) >= 0) && !!frescoDepois.portao_de_estado && frescoDepois.portao_de_estado.verde === true && (CARA.vermelhos_esperados_de_depois.length === 0 || (!!frescoDepois.portao_de_valores && frescoDepois.portao_de_valores.verde === false && Number(((frescoDepois.portao_de_valores.detalhe || {}).divergentes || []).length) === 3))),
  os_portoes_do_registo_de_depois_estao_todos_no_fonte_e_o_veredito_bate: CONFERENCIA ? true : (!!frescoDepois && frescoDepois.leu === true && frescoDepois.modo_bate === true && frescoDepois.pagina_bate === true && frescoDepois.emissor_bate_com_o_disco === true && frescoDepois.nomes_batem === true && Number(frescoDepois.portoes) >= MINIMO_PORTOES && Number(frescoDepois.verdes) === Number(frescoDepois.portoes) - Number(frescoDepois.vermelhos_contados)),
  o_estado_de_depois_bate_com_a_folha_do_registo_de_depois: CONFERENCIA ? true : (!!reg.pin_do_estado_depois && reg.pin_do_estado_depois.todas === true && Number(reg.pin_do_estado_depois.lidas) >= 6),
  esta_peeca_nao_tentou_escrever_pelos_lectores: Number(escritasTentadas) === 0 && Number(leiturasDeEstado) >= LEITURAS_POR_ESTADO,
  ...(CONFERENCIA ? {
    a_frase_da_corrida_de_leitura_e_nenhuma: reg.ok_literal_usado === null && tem('ok') === false && flag('ok') === null && vFrase.ok === true,
    o_pino_reune_as_dez_partes_exigiveis_de_um_par_destas_paginas: reg.retrato_do_pino.verde === true && reg.retrato_do_pino.lidas === 10,
    nenhuma_camada_do_estado_vivo_diverge_do_depois_pinado: (() => { const r = retratoDasCamadas((reg.pin_estado_depois || {}), B); reg.retrato_das_camadas = r; return r.camadas === CAMADAS_DO_ESTADO.length && r.divergentes.length === 0 && r.nao_numericas.length === 0; })(),
    o_antes_da_conferencia_e_herdado_e_nao_re_medido: String(frescoAntes.origem) === 'pinado_no_registo_de_escrita' && frescoAntes.codigo === null && Number(leiturasDeEstado) === LEITURAS_POR_ESTADO && REGISTO_DE_ESCRITA(String((reg.pin || {}).caminho || '')) === true && existsSync(caminhoReal(String((reg.pin || {}).caminho || 'inexistente'))) && String((reg.pin || {}).md5) === md5(readFileSync(caminhoReal(String(reg.pin.caminho)))),
    esta_peeca_nao_escreveu_nesta_corrida: Number(reg.chamadas_de_escrita) === 0 && escreveuBanco === false && !!reg.acao_de_escrita && Number(escritasTentadas) === 0,
  } : {}),
};
const corpoVarrido = JSON.stringify({ estados: [A.alvo, B.alvo], fresco_antes: frescoAntes.vermelhos, fresco_depois: frescoDepois ? frescoDepois.vermelhos : null, alvo: reg.alvo, contas: retratoDasContas, historico: retratoDoHistorico });
reg.conferencia.o_registo_do_repo_nao_deixa_endereco_eletronico_nem_credencial = conta(RE_PESSOAL, corpoVarrido) === 0 && conta(RE_CREDENCIAL, corpoVarrido) === 0;
reg.varredura = { sobre: 'os dois estados do alvo, os dois vereditos, o retrato da conta e o do historico serializados', pessoal: conta(RE_PESSOAL, corpoVarrido), credencial: conta(RE_CREDENCIAL, corpoVarrido), paginas_em_disco: [pjCand.pessoal, pjCand.credencial, pjRev.pessoal, pjRev.credencial] };
const todas = Object.keys(reg.conferencia).length;
const verdes = Object.values(reg.conferencia).filter((v) => v === true).length;
reg.vermelhos_das_clausulas = Object.keys(reg.conferencia).filter((k) => reg.conferencia[k] !== true);
reg.contagem_da_conferencia = { clausulas: todas, verdes: verdes, vermelhos: reg.vermelhos_das_clausulas.length, relogio_ms: Date.now() - t0 };
const naoEscreveu = CONFERENCIA ? Number(reg.chamadas_de_escrita) === 0 && escreveuBanco === false : escreveuBanco === true;
const conferenciaVerde = !erroDeRuntime && naoEscreveu && verdes === todas && (CONFERENCIA ? true : !!frescoDepois);
reg.escreveu_banco = escreveuBanco;
reg.erro_de_escrita = erroDeEscrita;
reg.erro_de_runtime = erroDeRuntime;
reg.tempo_ms = Date.now() - t0;
reg.leituras_de_estado = leiturasDeEstado;
reg.escritas_tentadas = escritasTentadas;
reg.mudou_de_estado = { lidas_por_diff: mudou.length, nao_esperadas: mudouFora.length, colunas_fora_das_nomeadas: mudouFora, nomeadas_na_ficha: COLUNAS_NOMEADAS.length, colunas_da_mesa_na_ficha: [diffAlvo.retrato_a.reais, diffAlvo.retrato_b.reais], colunas_da_mesa_lidas: diffAlvo.lidas.length, fora_das_nomeadas_lidas: foraLidas, anotacoes_fora_do_diff: diffAlvo.retrato_a.anotacoes };
reg.retrato_do_historico = retratoDoHistorico;
reg.retrato_das_contas = retratoDasContas;
reg.regua = { classe_de_estado: CLASSE_DE_ESTADO, previsao_de_vermelhos_de_depois: CARA.vermelhos_esperados_de_depois, minimo_portoes: MINIMO_PORTOES };
reg.veredito = erroDeRuntime ? 'P303_RUNTIME_ABORTADO ' + P.peca
  : CONFERENCIA ? (conferenciaVerde ? 'P303_CONFERENCIA_POS_APLICACAO_VERDE ' + P.peca : 'P303_CONFERENCIA_POS_APLICACAO_VERMELHA ' + P.peca)
    : (conferenciaVerde ? 'P303_DML_' + (MODO === 'reversao' ? 'REVERTIDA' : 'APLICADA') + '_E_CONFERIDA ' + P.peca : 'P303_DML_' + (MODO === 'reversao' ? 'REVERTIDA' : 'APLICADA') + '_COM_CONFERENCIA_VERMELHA ' + P.peca);
reg.o_que_prova = CONFERENCIA
  ? 'Sem chamada de escrita e sem frase: a pagina julgada esta byte a byte como no pre-voo, o estado de antes vem do registo pinado e nao duma re-medida minha, e as treze camadas do estado vivo de agora batem com o depois que a escrita gravou (alvo, concessoes, linhas_da_mesa, histograma, municipios, historico, perfis, escolas, politicas, camadas, gatilhos, graus_de_apagar, mesas_contadas). Julga em leitura que a linha ' + oito(ALVO.id) + ' esta ' + estadoDe(B, 'status') + ' com revoked_at ' + estadoDe(B, 'revoked_at_estado') + ' e revoked_by ' + estadoDe(B, 'revoked_by_estado') + ', que a conta pinada pelo hash do censo e a mesma, e que as colunas da mesa fora das tres nomeadas nao mudaram -- as anotacoes do leitor estao fora desse diff e o registo nomeia-as.'
  : 'Com a frase literal deste modo: as duas paginas estao byte a byte como o pre-voo as leu (e o pre-voo certifica o proprio p291 e o censo), a pagina vem do fonte do pre-voo, o alvo vem do censo e nao da memoria, a face de antes deu verde e a face contraria rebateu so na classe de estado, a guarda ve antes do UPDATE e aborta por contagem, o SET nomeia so as tres colunas da ficha, o historico ganhou exatamente uma linha encadeada no hash da anterior, as colunas da mesa fora das nomeadas estao identicas (as anotacoes do leitor ficam fora do diff e o registo nomeia-as), e o estado de depois bate com a folha do pre-voo que o julga na face certa. A pagina nao apaga linha nenhuma, nao toca em profiles, nao cria politica, nem grau, nem gatilho, nem DDL.';
reg.o_que_NAO_prova = CONFERENCIA
  ? 'Nao escreve nada, por isso nao gasta OK nenhum e nao re-autoriza a escrita que o pino registou: a frase deste objeto ja se gastou la. Nao prova o efeito na interface nem em sessao autenticada: nenhum browser correu nesta ronda, e o que fecha a porta municipal e a leitura do status com a conta do perfil (penca #535). Nao apaga a linha, nao remove o municipio do fixture (face B, com OK por linha), nao mexe em graus, politicas nem DDL nenhuma.'
  : 'Nao prova o efeito na interface nem em sessao autenticada: nenhum browser correu nesta ronda, e a porta municipal decide-se pela leitura do status com a conta do perfil (penca #535). Nao apaga a linha: a face que apaga e a p290, linha a linha, com OK por linha, e o censo sm171d deixa escrita a face vermelha do historico fora do snapshot para o DELETE. Nao remove o municipio do fixture, nao toca em profiles, nao altera politicas, graus nem gatilhos, e nao executa nem autoriza publicacao, mint, rotacao, nova DDL nem push.';
reg.zeros = CONFERENCIA ? { escritas_no_banco: 0, linhas_apagadas: 0, ddl: 0, publicacao: 0, mint: 0, rotacao: 0, push: 0, bytes_do_ar_alterados: 0, ok_gasto: 0, navegador: 0 } : { linhas_apagadas: 0, linhas_criadas: 0, ddl: 0, publicacao: 0, mint: 0, rotacao: 0, push: 0, bytes_do_ar_alterados: 0, navegador: 0 };
writeFileSync(OUT, JSON.stringify(reg, null, 1) + BRUTO);
console.log(P.peca + ' · modo ' + MODO + ' · escrito ' + escreveuBanco + ' · pagina ' + ((reg.ficheiros || {}).pagina_julgada || {}).md5 + ' · alvo ' + ((reg.alvo || {}).oito || 'ileido') + ' ' + estadoDe(A, 'status') + ' -> ' + estadoDe(B, 'status') + ' · fresco antes ' + ((frescoAntes || {}).veredito || 'inexistente'));
console.log('MUDOU ' + JSON.stringify(reg.mudou_de_estado) + ' · HISTORICO ' + JSON.stringify(retratoDoHistorico) + ' · CONTA ' + JSON.stringify(retratoDasContas));
console.log('CONFERENCIA ' + JSON.stringify(reg.conferencia) + ' verdes=' + verdes + '/' + todas);
console.log('FRESCO_CONTRA_ANTES ' + JSON.stringify(reg.fresco_contra_antes || null).slice(0, 700));
console.log('FRESCO_DEPOIS ' + JSON.stringify(reg.fresco_depois || null).slice(0, 700));
console.log(reg.veredito + ' · leituras=' + leiturasDeEstado + ' escritas=' + reg.chamadas_de_escrita + ' · registo ' + OUT);
process.exit(conferenciaVerde ? 0 : 1);
