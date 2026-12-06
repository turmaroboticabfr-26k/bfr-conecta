// P260-PEN-17 - preflight da candidata `p260-pen17-aviso-ao-responsavel-ddl-candidata.sql` (SO LEITURA).
// porque: a linha PEN-17 pede um gancho de aviso ao responsavel sobre duas mesas que ja tem dados. O censo `p259`
// mediu o que a peca precisava de saber; esta peca confere que o que ficou escrito na candidata e o que o censo leu
// e o que o catalogo vivo ainda e, e recusa a candidata se algo tiver mudado. Nada escreve no banco.
// modos: (default) = candidata antes de aplicar, com os nomes livres; --reversao = confere que o banco ja esta no
// estado da candidata, para que a pagina de reversao seja a inversa medida e nao uma reconstrucao lembrada.
// forma do leitor: o corpo plpgsql tem ponto e virgula e parenteses dentro, por isso as frases so se contam depois de
// o corpo se trocar por marcador - sem isto o classificador de licitos chumbava a propria pagina.
// chaves do censo usadas aqui, todas lidas do registo e nenhuma lembrada: escrita_no_banco, chamadas_de_escrita,
// emissor_bytes, emissor_md5, instrumento, server_version_num, canal.{mesa,sitios_no_bundle,sitios_de_notifications,
// colunas,politicas}, modelo.{funcao,destinos,gancho,exception_when_others,get_diagnostics,graus_por_predicado},
// ganchos.{padroes,com_grau_de_anon,funcoes_distintas}, marcador.{em_route_incidents,check,volumes},
// fan_out.{fontes,guardian_students}, category.{rotulos_admitidos,valores_no_dado}, default_acl.{linhas,
// com_grau_de_anon}, nomes.{funcao_proposta,ganchos_propostos,ganchos_lividos,funcoes_lividas},
// disparo_provado.ganchos_disparados_sem_grau_aut, paginas_irmas.{pen50_bytes,pen50_mesas,pen50_interseccao},
// portoes[].detalhe.{bundle_bytes,bundle_md5}.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { HOST, DIR, sql } from 'file:///C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta/scripts/c2-lib.mjs';

const REPO = DIR;
const MODO = process.argv.includes('--reversao') ? 'reversao' : 'candidata';
const SUF = process.env.P260_SUF ? '-' + process.env.P260_SUF : '';
const CENSO = REPO + '/evidence/p259-pen17-o-que-a-peca-precisa-saber-sm121b.json';
const FICHEIROS = {
  candidata: REPO + '/scripts/p260-pen17-aviso-ao-responsavel-ddl-candidata.sql',
  reversao: REPO + '/scripts/p260-pen17-aviso-ao-responsavel-ddl-reversao.sql',
};
const EU = REPO + '/scripts/p260-pen17-aviso-ao-responsavel-preflight.mjs';
const OUT = REPO + '/evidence/p260-pen17-preflight-' + MODO + SUF + '.json';
const BANDAS = { statement_timeout_s: [5, 300], lock_timeout_s: [1, 120] };
const MARCADOR = '$fn$CORPO$fn$';
// os tipos canonicos vem do censo (information_schema); a pagina usa o apelido que a casa usa
const APELIDOS = { 'timestamp with time zone': ['timestamptz', 'timestamp with time zone'], text: ['text'], uuid: ['uuid'], date: ['date'] };
const VINCULO = 'guardian_students';

const md5 = (b) => createHash('md5').update(b).digest('hex');
const sim = (v) => v === true || v === 'true';
const unicos = (l) => [...new Set(l)].sort();
const normal = (t) => String(t).replace(/\s+/g, ' ').trim();
const ASPA = String.fromCharCode(39);
const RE_ASPAS = new RegExp(ASPA, 'g');
const Q = (txt) => {
  const n = (String(txt).match(RE_ASPAS) || []).length;
  if (n % 2 !== 0) throw new Error('ABORTA local: consulta com ' + n + ' apostrofos (esperado par): ' + String(txt).slice(0, 160));
  return txt;
};
const lit = (v) => ASPA + v + ASPA;
// um item entre apostrofos, com a virgula e o espaco da lista fora do token
const itensCitados = (txt) => unicos([...String(txt).matchAll(new RegExp(ASPA + '([a-z_]+)' + ASPA, 'g'))].map((m) => m[1]));
// uma lista vazia dentro de IN () rebenta no servidor, nao na peca: o sentinela nao e nome legitimo e devolve zero linhas
const lista = (a) => { const l = (a || []).map((n) => lit(guarda(n, 'nome'))); return (l.length ? l : [lit('nenhum_nome_que_a_casa_usa')]).join(','); };
const guarda = (nome, classe) => {
  if (!/^[a-z_][a-z0-9_]*$/.test(String(nome))) throw new Error('ABORTA: ' + classe + ' fora da gramatica, nada de interpolar: ' + String(nome).slice(0, 40));
  return String(nome);
};
const ler = (nome) => {
  if (!existsSync(nome)) throw new Error('ABORTA: sem ficha em ' + nome);
  const buf = readFileSync(nome);
  return { texto: buf.toString('utf8'), bytes: buf.length, md5: md5(buf) };
};
const semComentarios = (texto) => String(texto).split('\n').filter((x) => !/^\s*--/.test(x)).join('\n');
const semCorpos = (texto) => semComentarios(texto).replace(/\$fn\$[\s\S]*?\$fn\$/g, MARCADOR);
// o ponto e virgula dentro de um literal de string nao fecha a frase SQL. medido na candidata desta peca: o COMMENT
// do marcador traz dois separadores dentro das aspas e a primeira corrida devolveu quatro frases fora das familias.
// o cindidor tambem rebate alto se o literal ficar sem fecho, para a frase engolida nao virar um verde vazio.
const cortaForaDeAspas = (texto) => {
  const t = String(texto);
  const partes = [];
  let atual = '';
  let dentro = false;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (ch === ASPA) {
      if (dentro && t[i + 1] === ASPA) { atual += ASPA + ASPA; i += 1; continue; }
      dentro = !dentro;
      atual += ch;
      continue;
    }
    if (ch === ';' && !dentro) { partes.push(atual); atual = ''; continue; }
    atual += ch;
  }
  if (dentro) throw new Error('ABORTA local: literal de string sem fecho, o cindidor nao pode contar frases');
  partes.push(atual);
  return partes;
};
const frases = (texto) => cortaForaDeAspas(semCorpos(texto)).map((s) => normal(s)).filter((s) => s.length > 0);
const LICITOS = /^(BEGIN|COMMIT|ROLLBACK|SET LOCAL|CREATE TABLE|CREATE INDEX|CREATE OR REPLACE FUNCTION|CREATE TRIGGER|ALTER TABLE|COMMENT ON|GRANT|REVOKE|NOTIFY|DROP FUNCTION|DROP TABLE|DROP TRIGGER)\b/i;
const foraDosLicitos = (texto) => frases(texto).filter((s) => !LICITOS.test(s));
const PROIBIDOS = /\b(OWNER TO|ALTER ROLE|CREATE ROLE|DROP ROLE|TRUNCATE|INSERT INTO|DELETE FROM|UPDATE public\.student_messages|COPY|ALTER SYSTEM|GRANT\s+ALL\s+ON\s+DATABASE)\b/i;
const verbosProibidos = (texto) => frases(texto).filter((s) => PROIBIDOS.test(s));
const FAMILIAS = /^(BEGIN|COMMIT|ROLLBACK|SET LOCAL|CREATE OR REPLACE FUNCTION|CREATE TABLE|CREATE INDEX|CREATE TRIGGER|ALTER TABLE|COMMENT ON|GRANT|REVOKE|NOTIFY|DROP FUNCTION|DROP TABLE|DROP TRIGGER)\b/i;
const familiaDaFrase = (s) => { const m = FAMILIAS.exec(String(s)); return m ? String(m[1]).toUpperCase() : 'FORA'; };
const familiasNaPagina = (texto) => { const h = {}; frases(texto).forEach((s) => { const f = familiaDaFrase(s); h[f] = (h[f] || 0) + 1; }); return h; };
const corpo = (texto) => { const i = String(texto).indexOf('$fn$'); const j = String(texto).lastIndexOf('$fn$'); return i >= 0 && j > i ? String(texto).slice(i + 4, j) : ''; };
const cabecalhoDaFuncao = (texto, funcao) => {
  const m = new RegExp('(CREATE OR REPLACE FUNCTION (?:public\\.)?' + guarda(funcao, 'nome de funcao') + '[\\s\\S]*?)\\$fn\\$', 'i').exec(semComentarios(texto));
  return m ? normal(m[1]) : '';
};
const funcoesCriadas = (texto) => unicos([...semCorpos(texto).matchAll(/CREATE OR REPLACE FUNCTION (?:public\.)?([a-z0-9_]+)/gi)].map((m) => m[1].toLowerCase()));
const funcoesAbandonadas = (texto) => unicos([...semCorpos(texto).matchAll(/DROP FUNCTION (?:IF EXISTS )?(?:public\.)?([a-z0-9_]+)/gi)].map((m) => m[1].toLowerCase()));
const ganchosCriados = (texto) => [...semCorpos(texto).matchAll(/CREATE TRIGGER ([a-z0-9_]+) (BEFORE|AFTER|INSTEAD OF) (INSERT|UPDATE|DELETE) ON (?:public\.)?([a-z0-9_]+)([\s\S]*?) EXECUTE (?:PROCEDURE|FUNCTION) (?:public\.)?([a-z0-9_]+)/gi)]
  .map((m) => ({ nome: m[1].toLowerCase(), momento: m[2].toUpperCase(), evento: m[3].toUpperCase(), mesa: m[4].toLowerCase(), resto: normal(m[5]), func: m[6].toLowerCase() }));
const ganchosAbandonados = (texto) => unicos([...semCorpos(texto).matchAll(/DROP TRIGGER (?:IF EXISTS )?([a-z0-9_]+) ON (?:public\.)?([a-z0-9_]+)/gi)].map((m) => m[2].toLowerCase() + '::' + m[1].toLowerCase()));
const colunasAdicionadas = (texto) => [...semCorpos(texto).matchAll(/ALTER TABLE (?:public\.)?([a-z0-9_]+) ADD COLUMN (?:IF NOT EXISTS )?([a-z0-9_]+) ([a-z0-9_]+)([^;]*)/gi)]
  .map((m) => ({ mesa: m[1].toLowerCase(), coluna: m[2].toLowerCase(), tipo: m[3].toLowerCase(), resto: normal(m[4]) }));
const colunasAbandonadas = (texto) => unicos([...semCorpos(texto).matchAll(/ALTER TABLE (?:public\.)?([a-z0-9_]+) DROP COLUMN (?:IF EXISTS )?([a-z0-9_]+)/gi)].map((m) => m[1] + '.' + m[2].toLowerCase()));
const restricoesAdicionadas = (texto) => [...semCorpos(texto).matchAll(/ALTER TABLE (?:public\.)?([a-z0-9_]+) ADD CONSTRAINT ([a-z0-9_]+) CHECK \(([a-z0-9_]+) IN \(([^)]*)\)\s*\)/gi)]
  .map((m) => ({ mesa: m[1].toLowerCase(), nome: m[2].toLowerCase(), coluna: m[3].toLowerCase(), rotulos: itensCitados(m[4]) }));
const restricoesAbandonadas = (texto) => unicos([...semCorpos(texto).matchAll(/ALTER TABLE (?:public\.)?([a-z0-9_]+) DROP CONSTRAINT (?:IF EXISTS )?([a-z0-9_]+)/gi)].map((m) => m[1] + '.' + m[2].toLowerCase()));
const mesasTocadas = (texto) => unicos(colunasAdicionadas(texto).map((c) => c.mesa).concat(ganchosCriados(texto).map((t) => t.mesa)));
const insertDoCanal = (texto) => {
  const m = /insert into (?:public\.)?([a-z0-9_]+) \(([^)]*)\)/i.exec(corpo(texto));
  return m ? { mesa: m[1].toLowerCase(), colunas: unicos(m[2].split(',').map((c) => normal(c).toLowerCase())) } : null;
};
const aliasesDoCorpo = (texto) => unicos([...corpo(texto).matchAll(/(?:from|join) (?:public\.)?([a-z0-9_]+) ([a-z]{1,3})\b/gi)].map((m) => m[2].toLowerCase() + '=' + m[1].toLowerCase()));
const referencias = (texto) => unicos([...corpo(texto).matchAll(/\b([a-z]{1,3}|new)\.([a-z_]+)\b/g)].map((m) => m[1].toLowerCase() + '.' + m[2].toLowerCase()));
// janela do ramo: do rotulo `tg_table_name = '<mesa>'` ate ao primeiro `elsif` ou `end if` depois dele.
// porque o `else` nao corta: um `case ... else ... end` vive dentro do ramo, e cortar nele deixaria a coluna do
// proprio ramo fora da janela - medido na candidata, que tem um case assim na linha da situacao da falta.
const janelasDeRamo = (texto, mesa) => {
  const cb = corpo(texto);
  const re = new RegExp("tg_table_name = " + lit(guarda(mesa, 'nome de mesa')), 'gi');
  const saida = [];
  let m;
  while ((m = re.exec(cb)) !== null) {
    const corte = /\b(?:elsif|end if)\b/i.exec(cb.slice(m.index));
    saida.push([m.index, corte ? m.index + corte.index : cb.length]);
  }
  return saida;
};
const foraDosRamos = (texto, mesa, colunas) => {
  const cb = corpo(texto);
  const janelas = janelasDeRamo(texto, mesa);
  const maus = [];
  for (const c of colunas) {
    const re = new RegExp('new\\.' + guarda(c, 'nome de coluna'), 'gi');
    let m;
    while ((m = re.exec(cb)) !== null) {
      if (!janelas.some((a) => m.index >= a[0] && m.index <= a[1])) maus.push(c + '@' + m.index);
    }
  }
  return maus;
};
// --- leitores do registo: cada um rebate alto se a chave nao existe, para a peca nao citar o que nao le ---
const chaveCenso = (reg, caminho) => {
  const parte = caminho.split('.');
  let no = reg;
  for (const p of parte) {
    if (no === undefined || no === null || !(p in no)) throw new Error('ABORTA: chave do censo inexistente: ' + caminho);
    no = no[p];
  }
  return no;
};
// o par gancho-mesa deriva do nome (cada gancho nomeia a sua mesa), nao da ordem das listas
const pareiaGanchos = (ganchos, mesas) => ganchos.map((n) => {
  const dentro = mesas.filter((m) => String(n).indexOf(m) !== -1);
  if (dentro.length !== 1) throw new Error('ABORTA: gancho ' + n + ' nao nomeia exactamente uma das mesas ' + mesas.join(',') + ' (nomeou ' + dentro.length + ')');
  return dentro[0] + '::' + n;
});
// `coluna/tipo/null=NO/def='x'::text` -> objeto por coluna
const leMarcadorVivo = (linhas) => {
  const saida = {};
  for (const l of linhas) {
    const p = String(l).split('/');
    if (p.length < 3) throw new Error('ABORTA: linha do marcador sem as tres partes: ' + String(l).slice(0, 60));
    const def = /def=(.*)$/.exec(String(l));
    saida[p[0]] = { tipo: p[1], null: /null=YES/.test(String(l)) ? 'YES' : 'NO', def: def ? normal(def[1]) : '' };
  }
  return saida;
};
const rotulosDeLista = (txt) => itensCitados(txt);
const leVolumes = (linhas) => { const h = {}; (linhas || []).forEach((l) => { const p = String(l).split('='); if (p.length === 2) h[p[0]] = Number(p[1]); }); return h; };
// `politica/cmd/{papeis}` -> papeis com esse comando
const papeisPorComando = (politicas, comandos) => unicos((politicas || []).flatMap((p) => {
  const m = /^([a-z0-9_]+)\/([a-z*]+)\/\{(.*)\}$/.exec(String(p));
  if (!m || comandos.indexOf(m[2]) === -1) return [];
  return m[3].split(',').map((x) => normal(x)).filter((x) => x.length > 0);
}));
const papelDoNome = (nome) => String(nome).replace(/[^a-z_]/g, '');
const beneficiarios = (frase) => {
  const m = /(?:TO|FROM)\s+([a-z_,\s]+)$/i.exec(frase);
  return m ? m[1].split(',').map((x) => x.trim().toLowerCase()).filter((x) => x.length > 0) : [];
};
const papeisRevogadosDaFuncao = (texto, funcao) => unicos(frases(texto)
  .filter((s) => /^REVOKE/i.test(s) && new RegExp('FUNCTION (?:public\\.)?' + guarda(funcao, 'nome de funcao'), 'i').test(s))
  .flatMap((s) => beneficiarios(s)));
const papeisOutorgadosDaFuncao = (texto, funcao) => unicos(frases(texto)
  .filter((s) => /^GRANT/i.test(s) && s.indexOf(guarda(funcao, 'nome de funcao')) !== -1).flatMap((s) => beneficiarios(s)));
const grausNaPagina = (texto, funcao) => frases(texto)
  .filter((s) => /^(GRANT|REVOKE)/i.test(s) && s.indexOf(guarda(funcao, 'nome de funcao')) !== -1)
  .map((s) => normal(s).replace(/;$/, ''));
const grausSobreMesas = (texto) => frases(texto).filter((s) => /^(GRANT|REVOKE)/i.test(s) && /\bON (TABLE|ALL TABLES|ALL FUNCTIONS|FUNCTION)\b/i.test(s) &&
  // o ponto faz parte: a casa escreve ON public.attendance, e sem ele a agulha so veria o nome solto
  unicos([VINCULO, 'attendance', 'grades']).some((m) => new RegExp('[ ,.(]' + m + '\\b', 'i').test(s)));
const soSelect = (consulta) => /^\s*(select|with)\b/i.test(String(consulta));
const PADROES_DE_PESSOAL = [
  /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/,
  /\b\d{11}\b/,
  /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/,
  /(?:password|senha|apikey|api_key)\s*[:=]\s*['"][^'"]{6,}['"]/i,
];
const contaPessoal = (texto) => PADROES_DE_PESSOAL.map((p) => (String(texto).match(new RegExp(p.source, 'g')) || []).length).reduce((a, b) => a + b, 0);

let consultasDeLeitura = 0;
let escritasTentadas = 0;
const vivo = async (consulta) => {
  consultasDeLeitura++;
  if (!soSelect(consulta)) escritasTentadas++;
  return sql(Q(consulta));
};

const portoes = [];
const fixtures = [];
const g = (nome, verde, detalhe) => {
  if (detalhe === undefined || detalhe === null) throw new Error('ABORTA: portao sem causa detalhada: ' + nome);
  portoes.push({ nome, verde: !!verde, detalhe });
};
const fx = (nome, dispara, naoDispara) => {
  fixtures.push({ nome, dispara: !!dispara, nao_dispara: !!naoDispara });
};
// A varredura do vivo nao conhece a propria peca: no modo reversao os ganchos que esta pagina instalou voltam na
// lista e a regra do que ja vivia passa a contar o objeto novo como estranho. A dupla mesa e nome da pagina e o
// quadro que separa os dois conjuntos, e cada conjunto e julgado pela sua regra.
const chaveDoGancho = (r) => String(r.mesa) + '::' + String(r.gancho);
const divideGanchos = (vivos, declarados) => ({ da_peca: vivos.filter((r) => declarados.indexOf(chaveDoGancho(r)) !== -1),
  de_fora: vivos.filter((r) => declarados.indexOf(chaveDoGancho(r)) === -1) });
// conjunto ordenado: o catalogo devolve por mesa e nome, a pagina declara pela ordem do pareamento, e a igualdade
// dos dois conjuntos nao pode depender de nenhuma das duas ordens.
const conjunto = (a) => a.slice().sort().join(',');
const pecaNoEstadoDoModo = (daPeca, declarados, modo) => (modo === 'candidata' ? daPeca.length === 0
  : conjunto(daPeca.map(chaveDoGancho)) === conjunto(declarados));
// --- 0 os leitores provam-se em execucao, com o negativo e o positivo na mesma corrida ---
const AMOSTRA_C = "CREATE TRIGGER trg_x AFTER INSERT ON public.attendance\n    FOR EACH ROW WHEN (new.a IS NULL)\n    EXECUTE FUNCTION public.f_a();";
fx('ganchos_criados_le_mesa_nome_evento_e_funcao', ganchosCriados(AMOSTRA_C).length === 1 && ganchosCriados(AMOSTRA_C)[0].mesa === 'attendance' && ganchosCriados(AMOSTRA_C)[0].func === 'f_a',
  ganchosCriados('-- CREATE TRIGGER trg_x AFTER INSERT ON public.attendance EXECUTE FUNCTION public.f_a();').length === 0);
fx('ganchos_abandonados_le_a_dupla_mesasobre_nome', ganchosAbandonados('DROP TRIGGER IF EXISTS trg_x ON public.grades;').join(',') === 'grades::trg_x', ganchosAbandonados('CREATE TRIGGER trg_x AFTER INSERT ON public.grades EXECUTE FUNCTION public.f_a();').length === 0);
// os dois leitores novos que a varredura do vivo passou a usar: um separa a peca do que e de fora pela dupla e nao
// pelo nome sozinho; o outro so distingue os dois mundos pelo modo, pelo que tem de dar os dois pares de faces.
const dG = divideGanchos([{ mesa: 'attendance', gancho: 'trg_x' }, { mesa: 'grades', gancho: 'trg_x' }], ['attendance::trg_x']);
fx('divide_ganchos_separa_pela_dupla_mesasobre_nome_e_nao_pelo_nome', dG.da_peca.length === 1 && dG.da_peca[0].mesa === 'attendance' && dG.de_fora.length === 1 && dG.de_fora[0].mesa === 'grades',
  divideGanchos([{ mesa: 'attendance', gancho: 'trg_x' }], []).da_peca.length === 0 && divideGanchos([{ mesa: 'attendance', gancho: 'trg_x' }], []).de_fora.length === 1 &&
    divideGanchos([], ['attendance::trg_x']).de_fora.length === 0);
fx('peca_no_estado_do_modo_inverte_as_faces_com_o_modo', pecaNoEstadoDoModo([], [], 'candidata') === true &&
  pecaNoEstadoDoModo([{ mesa: 'grades', gancho: 'trg_y' }, { mesa: 'attendance', gancho: 'trg_x' }], ['attendance::trg_x', 'grades::trg_y'], 'reversao') === true,
  pecaNoEstadoDoModo([{ mesa: 'attendance', gancho: 'trg_x' }], ['attendance::trg_x'], 'candidata') === false &&
    pecaNoEstadoDoModo([], ['attendance::trg_x'], 'reversao') === false &&
    pecaNoEstadoDoModo([{ mesa: 'attendance', gancho: 'trg_outra' }], ['attendance::trg_x'], 'reversao') === false);
fx('colunas_adicionadas_le_mesa_coluna_tipo_e_o_resto', colunasAdicionadas('ALTER TABLE public.attendance ADD COLUMN IF NOT EXISTS notified_at timestamptz;').length === 1 &&
  colunasAdicionadas('ALTER TABLE public.attendance ADD COLUMN IF NOT EXISTS notified_at timestamptz;')[0].tipo === 'timestamptz',
  colunasAdicionadas('ALTER TABLE public.attendance ENABLE ROW LEVEL SECURITY;').length === 0);
fx('o_resto_de_add_column_mostra_not_null_e_default', /NOT NULL/i.test(colunasAdicionadas('ALTER TABLE public.t ADD COLUMN x text NOT NULL DEFAULT ' + lit('a') + ';')[0].resto),
  colunasAdicionadas('ALTER TABLE public.t ADD COLUMN x text;')[0].resto === '');
fx('colunas_abandonadas_le_a_dupla_mesa_ponto_coluna', colunasAbandonadas('ALTER TABLE public.grades DROP COLUMN IF EXISTS notified_at;').join(',') === 'grades.notified_at', colunasAbandonadas('ALTER TABLE public.grades ADD COLUMN notified_at timestamptz;').length === 0);
fx('restricoes_adicionadas_le_o_nome_e_a_lista', restricoesAdicionadas('ALTER TABLE public.t ADD CONSTRAINT t_x_check CHECK (x IN (' + lit('a') + ', ' + lit('b') + '));')[0].rotulos.join(',') === 'a,b',
  restricoesAdicionadas('ALTER TABLE public.t ADD CONSTRAINT t_x_check CHECK (x IS NOT NULL);').length === 0);
fx('restricoes_abandonadas_le_o_nome', restricoesAbandonadas('ALTER TABLE public.t DROP CONSTRAINT IF EXISTS t_x_check;').join(',') === 't.t_x_check', restricoesAbandonadas('ALTER TABLE public.t ADD CONSTRAINT t_x_check CHECK (x IN (' + lit('a') + '));').length === 0);
fx('insert_do_canal_le_a_mesa_e_a_lista_de_colunas', insertDoCanal('AS $fn$\n  insert into public.student_messages (student_id, body)\n  select 1, 2;\n$fn$').mesa === 'student_messages', insertDoCanal('select 1;') === null);
fx('aliases_do_corpo_le_as_tabelas_apelidadas',
  aliasesDoCorpo('AS $fn$\n  select s.official_name from public.students s\n  left join public.classes c on c.id = s.class_id;\n$fn$').join(',') === 'c=classes,s=students',
  aliasesDoCorpo('AS $fn$\n  select 1 from student_messages;\n$fn$').length === 0);
fx('a_janela_do_ramo_corta_no_elsif_e_nao_no_else_de_um_case',
  (() => { const t = 'AS $fn$\n  if tg_table_name = ' + lit('attendance') + ' then\n    v := case new.status when ' + lit('present') + ' then ' + lit('presenca') + ' else new.status end;\n    update public.attendance set notification_status = ' + lit('sent') + ' where id = new.id;\n  elsif tg_table_name = ' + lit('grades') + ' then\n    w := new.score;\n  end if;\n$fn$';
    return janelasDeRamo(t, 'attendance').length === 1 && foraDosRamos(t, 'attendance', ['score']).length === 1 &&
      foraDosRamos(t, 'grades', ['status']).length === 2 && foraDosRamos(t, 'attendance', ['status']).length === 0; })(),
  // a cara negativa e num texto sem coluna alheia: o detetor nao pode inventar ofensor onde nao ocorrencia
  (() => { const t = 'AS $fn$\n  if tg_table_name = ' + lit('attendance') + ' then\n    v := new.attendance_date;\n  end if;\n$fn$';
    return foraDosRamos(t, 'attendance', ['score']).length === 0; })());
fx('o_corpo_da_funcao_nao_fraseado_como_sql', foraDosLicitos('CREATE OR REPLACE FUNCTION public.f_a()\nRETURNS trigger AS $fn$\nBEGIN\n  UPDATE t SET x = 1;\n  RETURN new;\nEND\n$fn$;\nCOMMIT;').length === 0,
  foraDosLicitos('CREATE OR REPLACE FUNCTION public.f_a()\nRETURNS trigger AS $fn$\nBEGIN\n  RETURN new;\nEND\n$fn$;\nTRUNCATE TABLE public.t;\nCOMMIT;').length === 1);
fx('frase_fora_dos_licitos_dispara', foraDosLicitos('BEGIN;\nVACUUM public.t;\nCOMMIT;').length === 1, foraDosLicitos('BEGIN;\nCREATE TRIGGER trg_x AFTER INSERT ON public.t EXECUTE FUNCTION public.f_a();\nCOMMIT;').length === 0);
fx('verbo_proibido_le_a_mudanca_de_donos_e_a_escrita_no_canal', verbosProibidos('ALTER TABLE public.t OWNER TO anon;').length === 1 && verbosProibidos('DELETE FROM public.student_messages;').length === 1,
  verbosProibidos('BEGIN;\nCREATE TRIGGER trg_x AFTER INSERT ON public.t EXECUTE FUNCTION public.f_a();\nCOMMIT;').length === 0);
fx('familia_da_frase_nomeia_o_gancho_e_o_fora', familiaDaFrase('CREATE TRIGGER i ON public.t EXECUTE FUNCTION f()') === 'CREATE TRIGGER' && familiaDaFrase('VACUUM public.t') === 'FORA',
  familiaDaFrase('DROP TRIGGER trg_x ON public.t') === 'DROP TRIGGER' && familiaDaFrase('ALTER TABLE public.t ADD COLUMN x text') === 'ALTER TABLE');
fx('graus_sobre_mesas_le_a_revogacao_de_mesa_e_nao_a_da_funcao_nova', grausSobreMesas('REVOKE ALL ON TABLE public.attendance FROM anon;').length === 1,
  grausSobreMesas('REVOKE ALL ON FUNCTION public.bfr_boa() FROM PUBLIC, anon;').length === 0);
fx('a_frase_nao_se_corta_dentro_das_aspas', frases('COMMENT ON COLUMN public.t.c IS ' + lit('a = 1; b = 2; c') + ';').length === 1,
  frases('COMMENT ON COLUMN public.t.c IS ' + lit('a') + ';\nCOMMIT;').length === 2);
fx('o_cindidor_rebenta_alto_num_literal_sem_fecho',
  (() => { try { frases('COMMENT ON COLUMN public.t.c IS ' + ASPA + 'a; b'); return false; } catch (e) { return /ABORTA local/.test(String(e.message)); } })(),
  frases('select 1;').length === 1);
const pv = (texto) => {
  const daPagina = frases(texto);
  const st = /SET LOCAL statement_timeout = '(\d+)s'/i.exec(texto);
  const lt = /SET LOCAL lock_timeout = '(\d+)s'/i.exec(texto);
  return { begins: daPagina.filter((s) => /^BEGIN$/i.test(s)).length, commits: daPagina.filter((s) => /^COMMIT$/i.test(s)).length,
    comeca_em_begin: /^BEGIN$/i.test(String(daPagina[0] || '')), statement_timeout_s: st ? Number(st[1]) : null, lock_timeout_s: lt ? Number(lt[1]) : null, frases: daPagina.length };
};
fx('a_forma_da_pagina_le_begin_e_commit_uma_vez', pv('BEGIN;\nSELECT 1;\nCOMMIT;').begins === 1 && pv('BEGIN;\nSELECT 1;\nCOMMIT;').commits === 1 && pv('BEGIN;\nSELECT 1;').commits === 0,
  pv('COMMIT;\nSELECT 1;').comeca_em_begin === false);
fx('a_guarda_de_leitura_passa_um_select_e_recusa_um_update', soSelect('select 1') === true && soSelect('with x as (select 1) select * from x') === true,
  soSelect('update t set x = 1') === false && soSelect('  INSERT into t values (1)') === false);
fx('varredura_de_pessoal_dispara_no_email_e_nao_num_nome_de_ficheiro', contaPessoal('amostra' + String.fromCharCode(64) + 'exemplo.test') > 0, contaPessoal('p260-pen17-aviso-ao-responsavel-ddl-candidata.sql') === 0);
fx('varredura_de_pessoal_dispara_no_documento_de_onze_digitos', contaPessoal('1234567890' + '1') > 0, contaPessoal('123456789') === 0);
fx('varredura_de_pessoal_dispara_num_jwt_de_forma_completa', contaPessoal('eyJhbGciOiJIUzI1NiJ9.' + 'A'.repeat(24) + '.' + 'B'.repeat(28)) > 0, contaPessoal('eyJhbGciOiJIUzI1NiJ9') === 0);
fx('os_apelidos_resolvem_o_nome_canonico', APELIDOS['timestamp with time zone'].indexOf('timestamptz') !== -1 && APELIDOS.text.indexOf('varchar') === -1, Object.keys(APELIDOS).indexOf('integer') === -1);
fx('pareia_ganchos_nomeia_a_mesa_por_igualdade_de_conjunto', pareiaGanchos(['trg_attendance_notify_guardian', 'trg_grades_notify_guardian'], ['attendance', 'grades']).join(',') === 'attendance::trg_attendance_notify_guardian,grades::trg_grades_notify_guardian',
  (() => { try { pareiaGanchos(['trg_qualquer'], ['attendance', 'grades']); return false; } catch (e) { return /ABORTA/.test(String(e.message)); } })());
fx('le_marcador_vivo_resolve_null_e_default', (() => { const h = leMarcadorVivo(["notification_status/text/null=NO/def=" + lit('pending_guardian') + "::text", 'notified_at/timestamp with time zone/null=YES/def=']);
  return h.notification_status.null === 'NO' && h.notification_status.def.indexOf('pending_guardian') !== -1 && h.notified_at.null === 'YES'; })(),
  (() => { try { leMarcadorVivo(['so_uma_parte']); return false; } catch (e) { return /ABORTA/.test(String(e.message)); } })());
fx('rotulos_de_lista_le_os_itens_de_um_array_vivo', rotulosDeLista("CHECK ((notification_status = ANY (ARRAY['sent'::text, 'pending_guardian'::text])))").join(',') === 'pending_guardian,sent',
  rotulosDeLista('CHECK ((status = ANY (ARRAY[1, 2])))').length === 0);
fx('le_volumes_resolve_as_tres_mesas', Object.keys(leVolumes(['route_incidents=0', 'attendance=25', 'grades=112'])).length === 3 && leVolumes(['x=1']).x === 1, leVolumes(['sem_sinal']).x === undefined);
fx('papeis_por_comando_le_a_politica_de_insercao', papeisPorComando(['messages_family_insert/a/{authenticated}', 'messages_family_read/r/{authenticated}'], ['a', '*']).join(',') === 'authenticated',
  papeisPorComando(['messages_family_read/r/{anon}'], ['a', '*']).length === 0);
fx('a_chave_do_censo_rebenta_alto_quando_nao_existe', (() => { try { chaveCenso({ a: { b: 1 } }, 'a.b'); return true; } catch (e) { return false; } })(),
  (() => { try { chaveCenso({ a: { b: 1 } }, 'a.bundle.bytes'); return false; } catch (e) { return /ABORTA/.test(String(e.message)); } })());
fx('o_leitor_de_constante_do_produtor_le_o_caminho', (() => { const t = "const DIR = 'x';\nconst BUNDLE = DIR + '/app/index.html';\n"; return constanteDoFonte(t, 'BUNDLE') === '/app/index.html'; })(),
  (() => { try { constanteDoFonte('const OUTRO = 1;', 'BUNDLE'); return false; } catch (e) { return /ABORTA/.test(String(e.message)); } })());
let altoSemFicha = false;
try { ler(REPO + '/scripts/p260-pec-a-que-nao-existe-' + process.pid + '.sql'); } catch (e) { altoSemFicha = /ABORTA/.test(String(e.message)); }
let leSemAlto = false;
try { ler(CENSO); leSemAlto = true; } catch (e) { leSemAlto = false; }
fx('ler_rebate_alto_so_com_a_ficha_ausente', altoSemFicha, leSemAlto);
let altoNaParidade = false;
try { Q('select ' + lit('a') + ASPA + ' from x'); } catch (e) { altoNaParidade = /ABORTA/.test(String(e.message)); }
fx('a_guarda_de_paridade_rebenta_com_aspa_a_mais', altoNaParidade, Q('select ' + lit('a') + ' from x') === 'select ' + lit('a') + ' from x');
let altoNaGramatica = false;
try { lista(['boa', 'ma(); DROP']); } catch (e) { altoNaGramatica = /ABORTA/.test(String(e.message)); }
fx('a_gramatica_recusa_nome_com_ponto_e_virgula', altoNaGramatica, lista(['bfr_boa']) === lit('bfr_boa'));

function constanteDoFonte(texto, nome) {
  const m = new RegExp('const ' + nome + " = DIR \\+ '([^']+)'").exec(String(texto));
  if (!m) throw new Error('ABORTA: o fonte do produtor nao declara a constante ' + nome + ' - a peca mudou de forma, reler o produtor');
  return m[1];
}

// --- 1 o censo e o emissor do produtor conferidos em disco, nao na memoria ---
if (!existsSync(CENSO)) throw new Error('ABORTA: sem censo em ' + CENSO);
const bytesCenso = readFileSync(CENSO);
const reg = JSON.parse(bytesCenso.toString('utf8'));
const cand = ler(FICHEIROS.candidata);
const rev = ler(FICHEIROS.reversao);
const eu = ler(EU);
const fonteCenso = REPO + '/' + String(chaveCenso(reg, 'instrumento'));
const bufFonteCenso = existsSync(fonteCenso) ? readFileSync(fonteCenso) : null;
const pegCenso = bufFonteCenso ? { resolve: true, bytes: bufFonteCenso.length, bate: bufFonteCenso.length === Number(reg.emissor_bytes) && md5(bufFonteCenso) === reg.emissor_md5 } : { resolve: false, bytes: 0, bate: false };
g('censo_lido_e_emissor_do_produtor_fixado_em_disco_com_os_zeros_declarados', pegCenso.bate && (reg.vermelhos || []).length === 0 &&
  reg.escrita_no_banco === 'nenhuma' && Number(reg.chamadas_de_escrita) === 0 && (reg.portoes || []).length > 0,
  { registo: CENSO.slice(REPO.length + 1), em_censo: reg.em, portoes_censo: (reg.portoes || []).length, vermelho_censo: (reg.vermelhos || []).length,
    escrita_no_banco: reg.escrita_no_banco, chamadas_de_escrita: reg.chamadas_de_escrita, pg: chaveCenso(reg, 'server_version_num'),
    emissor_declarado: reg.emissor_bytes + '/' + String(reg.emissor_md5).slice(0, 8), emissor_no_disco: pegCenso.bytes + '/' + (pegCenso.resolve ? md5(bufFonteCenso).slice(0, 8) : 'sem fonte'),
    bate: pegCenso.bate });

// as constantes do produtor, lidas do fonte dele e nao dactilografadas aqui
if (!bufFonteCenso) throw new Error('ABORTA: o fonte do censo nao esta em ' + fonteCenso + ', logo as constantes do produtor nao tem origem');
const fonteCensoTxt = bufFonteCenso.toString('utf8');
const CAMINHO_BUNDLE = REPO + constanteDoFonte(fonteCensoTxt, 'BUNDLE');
const CAMINHO_PEN50 = REPO + constanteDoFonte(fonteCensoTxt, 'PAGINA_PEN50');
const portaoCanal = (reg.portoes || []).filter((p) => /^o_canal/.test(String(p.nome)))[0];
if (!portaoCanal) throw new Error('ABORTA: o censo nao tem portao cujo nome comece por o_canal, logo a identidade do bundle nao tem fonte');
const bundleBytes = Number(chaveCenso(portaoCanal, 'detalhe.bundle_bytes'));
const bundleMd5 = String(chaveCenso(portaoCanal, 'detalhe.bundle_md5'));

// --- 2 os nomes da pagina sao os do censo e o catalogo vivo da-os como livres (ou ocupados, na reversao) ---
const FUNCAO = guarda(String(chaveCenso(reg, 'nomes.funcao_proposta')), 'nome de funcao');
const GANCHOS = (chaveCenso(reg, 'nomes.ganchos_propostos') || []).map((n) => guarda(n, 'nome de gancho'));
const FONTES = chaveCenso(reg, 'fan_out.fontes') || [];
const MESAS_FONTE = unicos(FONTES.map((f) => String(f.mesa).toLowerCase()));
const MESA_DO_MODELO = guarda(String(chaveCenso(reg, 'modelo.gancho')[0].split('::')[0]), 'nome de mesa');
const CANAL = guarda(String(chaveCenso(reg, 'canal.mesa')), 'nome de mesa');
const gC = ganchosCriados(cand.texto);
const nomesDaPagina = { funcoes_criadas: funcoesCriadas(cand.texto), ganchos_da_pagina: unicos(gC.map((t) => t.mesa + '::' + t.nome)),
  esperados_pelo_censo: unicos(pareiaGanchos(GANCHOS, MESAS_FONTE)), ganchos_lividos_do_censo: chaveCenso(reg, 'nomes.ganchos_lividos'),
  funcoes_lividas_do_censo: chaveCenso(reg, 'nomes.funcoes_lividas'),
  colunas_adicionadas: colunasAdicionadas(cand.texto).map((c) => c.mesa + '.' + c.coluna + ':' + c.tipo),
  restricoes_adicionadas: restricoesAdicionadas(cand.texto).map((r) => r.mesa + '.' + r.nome),
  mesas_tocadas: mesasTocadas(cand.texto) };
const vivoNomes = await vivo('select (select count(*)::int from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = ' + lit('public') + ' and p.proname = ' + lit(FUNCAO) + ') as funcao, ' +
  '(select count(*)::int from pg_trigger t join pg_class c on c.oid = t.tgrelid join pg_namespace n on n.oid = c.relnamespace where not t.tgisinternal and n.nspname = ' + lit('public') + ' and t.tgname in (' + lista(GANCHOS) + ')) as ganchos, ' +
  '(select count(*)::int from information_schema.columns where table_schema = ' + lit('public') + ' and table_name in (' + lista(nomesDaPagina.mesas_tocadas) + ') and column_name in (' + lista(['notification_status', 'notified_at']) + ')) as colunas, ' +
  '(select count(*)::int from pg_constraint k join pg_class c on c.oid = k.conrelid join pg_namespace n on n.oid = c.relnamespace where n.nspname = ' + lit('public') + ' and k.conname in (' + lista(restricoesAdicionadas(cand.texto).map((r) => r.nome)) + ')) as restricoes');
const ocupacao = Number(vivoNomes[0].funcao) + Number(vivoNomes[0].ganchos) + Number(vivoNomes[0].colunas) + Number(vivoNomes[0].restricoes);
const tudoLivre = Number(vivoNomes[0].funcao) === 0 && Number(vivoNomes[0].ganchos) === 0 && Number(vivoNomes[0].colunas) === 0 && Number(vivoNomes[0].restricoes) === 0;
const tudoPresente = Number(vivoNomes[0].funcao) === 1 && Number(vivoNomes[0].ganchos) === GANCHOS.length && Number(vivoNomes[0].colunas) === 4 && Number(vivoNomes[0].restricoes) === 2;
g('os_nomes_da_pagina_sao_os_do_censo_e_o_catalogo_esta_no_estado_do_modo',
  nomesDaPagina.funcoes_criadas.join(',') === FUNCAO && nomesDaPagina.ganchos_da_pagina.join(',') === nomesDaPagina.esperados_pelo_censo.join(',') &&
    gC.length === GANCHOS.length && gC.every((t) => t.func === FUNCAO) && nomesDaPagina.colunas_adicionadas.length === 4 && nomesDaPagina.restricoes_adicionadas.length === 2 &&
    nomesDaPagina.mesas_tocadas.join(',') === MESAS_FONTE.join(',') && unicos(chaveCenso(reg, 'nomes.ganchos_lividos')).length === 0 &&
    (MODO === 'candidata' ? tudoLivre : tudoPresente),
  { pagina: nomesDaPagina, censo: { funcao_proposta: FUNCAO, ganchos_propostos: GANCHOS, mesas_das_fontes: MESAS_FONTE },
    vivo: vivoNomes[0], ocupacao: ocupacao, modo: MODO, mesa_do_modelo: MESA_DO_MODELO, canal: CANAL });

// --- 3 as colunas novas tem o nome e o tipo lidos e a anulabilidade que a pagina declara ---
const colC = colunasAdicionadas(cand.texto);
const marcadorModelo = leMarcadorVivo(chaveCenso(reg, 'marcador.em_route_incidents'));
const tiposDaPagina = colC.map((c) => { const aceitos = APELIDOS[String((marcadorModelo[c.coluna] || {}).tipo)] || []; return c.mesa + '.' + c.coluna + ':' + c.tipo + (aceitos.indexOf(c.tipo) !== -1 ? '=lido' : '!=lido:' + String((marcadorModelo[c.coluna] || {}).tipo)); });
const semNulONemDefault = colC.every((c) => !/NOT NULL/i.test(c.resto) && !/DEFAULT/i.test(c.resto));
const vivoColunas = await vivo('select table_name as mesa, column_name as coluna, is_nullable as anula, data_type as tipo, coalesce(column_default, ' + lit('<sem>') + ') as padrao from information_schema.columns ' +
  'where table_schema = ' + lit('public') + ' and table_name in (' + lista(nomesDaPagina.mesas_tocadas) + ') and column_name in (' + lista(['notification_status', 'notified_at']) + ')');
const modeloEafirmado = (marcadorModelo.notification_status || {}).null === 'NO' && String((marcadorModelo.notification_status || {}).def).length > 0;
g('as_colunas_novas_sao_anulaveis_sem_default_e_o_marcador_do_modelo_e_o_contrario',
  tiposDaPagina.every((t) => /=lido$/.test(t)) && semNulONemDefault && colC.length === 4 && modeloEafirmado &&
    (MODO === 'candidata' ? vivoColunas.length === 0 : vivoColunas.length === 4),
  { pagina_tipos: tiposDaPagina, censo_marcador: marcadorModelo, pagina_sem_not_null_nem_default: semNulONemDefault,
    colunas_ja_vivas: vivoColunas });

// --- 4 os rotulos do check da pagina sao os do check vivo do modelo, nos dois sentidos ---
const rotulosDoCenso = rotulosDeLista(String(chaveCenso(reg, 'marcador.check')[0] || ''));
const checkViva = await vivo('select k.conname as nome, pg_get_constraintdef(k.oid) as definicao from pg_constraint k join pg_class c on c.oid = k.conrelid join pg_namespace n on n.oid = c.relnamespace ' +
  'where n.nspname = ' + lit('public') + ' and c.relname = ' + lit(MESA_DO_MODELO) + ' and k.contype = ' + lit('c') + ' and k.conname like ' + lit('%notification_status%'));
const rotulosVivos = rotulosDeLista(String((checkViva[0] || {}).definicao || ''));
const restrC = restricoesAdicionadas(cand.texto);
const rotulosDaPagina = unicos(restrC.flatMap((r) => r.rotulos));
g('os_rotulos_que_a_pagina_escreve_sao_os_do_check_vivo_do_modelo_pelos_dois_lados',
  rotulosDoCenso.length === 2 && rotulosVivos.length === 2 && rotulosDaPagina.join(',') === rotulosVivos.join(',') && rotulosVivos.join(',') === rotulosDoCenso.join(',') &&
    restrC.length === 2 && restrC.every((r) => r.rotulos.join(',') === rotulosDoCenso.join(',') && r.coluna === 'notification_status'),
  { censo: chaveCenso(reg, 'marcador.check'), censo_rotulos: rotulosDoCenso, pagina: restrC.map((r) => r.nome + '=' + r.rotulos.join(',')),
    vivo_nome: (checkViva[0] || {}).nome || '<nenhuma>', vivo_rotulos: rotulosVivos, mesa_lida: MESA_DO_MODELO });

// --- 5 a forma do gancho e a do modelo, com o when a cobrir as duas caras, e os volumes a bater ---
const ganchoModelo = String(chaveCenso(reg, 'modelo.gancho')[0]).split('::')[1];
const formaModelo = await vivo('select t.tgname as nome, pg_get_triggerdef(t.oid) as texto from pg_trigger t join pg_class c on c.oid = t.tgrelid join pg_namespace n on n.oid = c.relnamespace ' +
  'where not t.tgisinternal and n.nspname = ' + lit('public') + ' and c.relname = ' + lit(MESA_DO_MODELO) + ' and t.tgname = ' + lit(guarda(ganchoModelo, 'nome de gancho')));
const textoModelo = String((formaModelo[0] || {}).texto || '');
const modeloTem = { depois: /AFTER INSERT/i.test(textoModelo), row: /FOR EACH ROW/i.test(textoModelo), when: /\bWHEN\b/i.test(textoModelo) };
const ganchosBem = gC.length === GANCHOS.length && gC.every((t) => t.momento === 'AFTER' && t.evento === 'INSERT' && /for each row/i.test(t.resto) && /\bwhen\s*\(/i.test(t.resto) &&
  /notification_status is null/i.test(t.resto) && new RegExp('notification_status = ' + ASPA + 'pending_guardian', 'i').test(t.resto));
const volumesDoCenso = leVolumes(chaveCenso(reg, 'marcador.volumes'));
const mesasDoVolume = unicos(MESAS_FONTE.concat([MESA_DO_MODELO]));
const linhasVivas = await vivo('select ' + mesasDoVolume.map((m) => '(select count(*)::int from public.' + guarda(m, 'nome de mesa') + ') as ' + guarda(m, 'nome de mesa')).join(', '));
const volumesBatem = mesasDoVolume.every((m) => Number(volumesDoCenso[m]) === Number(linhasVivas[0][m]));
g('a_forma_do_gancho_da_pagina_e_a_do_modelo_e_o_volume_das_tres_mesas_e_o_medido_no_censo',
  ganchosBem && modeloTem.depois && modeloTem.row && modeloTem.when && formaModelo.length === 1 && volumesBatem &&
    Number(volumesDoCenso[MESA_DO_MODELO]) === 0 && MESAS_FONTE.every((m) => Number(volumesDoCenso[m]) > 0),
  { pagina_ganchos: gC.map((t) => t.mesa + '::' + t.nome + ' ' + t.momento + ' ' + t.evento + ' | ' + t.resto),
    modelo_vivo: { nome: (formaModelo[0] || {}).nome || '<nenhum>', forma: textoModelo.slice(0, 200) }, modelo_com_as_tres_partes: modeloTem,
    censo_volumes: volumesDoCenso, vivo_por_linha: linhasVivas[0] });

// --- 6 o corpo so cita colunas vivas e uma coluna propria de uma mesa so aparece no ramo dela ---
const aliasParaMesa = {};
aliasesDoCorpo(cand.texto).forEach((a) => { const p = a.split('='); aliasParaMesa[p[0]] = p[1]; });
const refs = referencias(cand.texto);
const mesasDasRefs = unicos(Object.values(aliasParaMesa).concat(nomesDaPagina.mesas_tocadas).concat([CANAL]));
const refsAlias = refs.filter((r) => aliasParaMesa[r.split('.')[0]]).map((r) => aliasParaMesa[r.split('.')[0]] + '.' + r.split('.')[1]);
const refsNew = refs.filter((r) => r.indexOf('new.') === 0).map((r) => r.split('.')[1]);
const vivasPorMesa = await vivo('select table_name as mesa, column_name as coluna from information_schema.columns where table_schema = ' + lit('public') + ' and table_name in (' + lista(mesasDasRefs) + ')');
const tem = (mesa, col) => vivasPorMesa.some((r) => String(r.mesa) === mesa && String(r.coluna) === col);
const orfasAlias = unicos(refsAlias.filter((r) => { const p = r.split('.'); return !tem(p[0], p[1]); }));
const colunasDeUmaSo = {};
for (const m of nomesDaPagina.mesas_tocadas) colunasDeUmaSo[m] = vivasPorMesa.filter((r) => String(r.mesa) === m).map((r) => String(r.coluna));
const apenas = {};
for (const m of nomesDaPagina.mesas_tocadas) apenas[m] = colunasDeUmaSo[m].filter((c) => nomesDaPagina.mesas_tocadas.filter((o) => colunasDeUmaSo[o].indexOf(c) !== -1).length === 1);
const refsNewFora = unicos(refsNew.filter((c) => !nomesDaPagina.mesas_tocadas.some((m) => colunasDeUmaSo[m].indexOf(c) !== -1)));
const foraDeRamo = unicos(nomesDaPagina.mesas_tocadas.flatMap((m) => foraDosRamos(cand.texto, m, apenas[m].filter((c) => refsNew.indexOf(c) !== -1))));
g('o_corpo_so_cita_colunas_que_existem_e_a_coluna_de_uma_mesa_so_aparece_no_ramo_que_a_nomeia',
  refs.length > 0 && orfasAlias.length === 0 && refsNewFora.length === 0 && foraDeRamo.length === 0 && Object.keys(apenas).length === MESAS_FONTE.length,
  { aliases: aliasParaMesa, referencias: refs, orfas_pelas_aliases: orfasAlias, orfas_de_new: refsNewFora, fora_dos_ramos: foraDeRamo,
    colunas_de_uma_soa_mesa: apenas, mesas_lidas: mesasDasRefs });

// --- 7 o aviso escreve so nas colunas do canal e o rotulo vive no check vivo do canal ---
const ins = insertDoCanal(cand.texto);
const colunasDoCenso = unicos((chaveCenso(reg, 'canal.colunas') || []).map((c) => String(c).split('/')[0].toLowerCase()));
const vivasCanal = await vivo('select column_name as coluna, is_nullable as anula, coalesce(column_default, ' + lit('<sem>') + ') as padrao from information_schema.columns ' +
  'where table_schema = ' + lit('public') + ' and table_name = ' + lit(CANAL));
const nomesVivosCanal = vivasCanal.map((r) => String(r.coluna));
const obrigatoriasSemPadrao = vivasCanal.filter((r) => String(r.anula) === 'NO' && String(r.padrao) === '<sem>').map((r) => String(r.coluna));
const faltaObrigatorias = unicos(obrigatoriasSemPadrao.filter((c) => ins === null || ins.colunas.indexOf(c) === -1));
const checkCanal = await vivo('select k.conname as nome, pg_get_constraintdef(k.oid) as definicao from pg_constraint k join pg_class c on c.oid = k.conrelid join pg_namespace n on n.oid = c.relnamespace ' +
  'where n.nspname = ' + lit('public') + ' and c.relname = ' + lit(CANAL) + ' and k.contype = ' + lit('c') + ' and pg_get_constraintdef(k.oid) like ' + lit('%general%'));
const rotulosCanal = rotulosDeLista(String((checkCanal[0] || {}).definicao || ''));
const rotulosDoCensoCategory = unicos(chaveCenso(reg, 'category.rotulos_admitidos'));
const usaRotulo = new RegExp('select[\\s\\S]{0,160}' + ASPA + 'general' + ASPA, 'i').test(corpo(cand.texto));
g('o_aviso_escreve_so_em_colunas_vivas_do_canal_cobre_as_obrigatorias_e_o_rotulo_ve_do_check_vivo',
  ins !== null && ins.mesa === CANAL && ins.colunas.every((c) => nomesVivosCanal.indexOf(c) !== -1) && ins.colunas.every((c) => colunasDoCenso.indexOf(c) !== -1) &&
    faltaObrigatorias.length === 0 && obrigatoriasSemPadrao.length > 0 && usaRotulo && rotulosCanal.indexOf('general') !== -1 &&
    rotulosDoCensoCategory.join(',') === rotulosCanal.join(',') && unicos(chaveCenso(reg, 'category.valores_no_dado').map((v) => String(v).split('=')[0])).indexOf('general') !== -1,
  { pagina_insert: ins, censo_canal: CANAL, censo_colunas: colunasDoCenso, vivas_do_canal: nomesVivosCanal,
    obrigatorias_sem_padrao: obrigatoriasSemPadrao, em_falta: faltaObrigatorias,
    check_vivo_do_canal: (checkCanal[0] || {}).nome || '<nenhuma>', rotulos_vivos: rotulosCanal, rotulos_do_censo: rotulosDoCensoCategory,
    valores_no_dado: chaveCenso(reg, 'category.valores_no_dado') });

// --- 8 o definer e preciso pela condicao das politicas, nao pela ausencia de grant ---
const papeisQueEscrevemNoCanal = papeisPorComando(chaveCenso(reg, 'canal.politicas'), ['a', '*']);
const politicasDeLeitura = await vivo('select pol.polname as nome, coalesce(pg_get_expr(pol.polqual, pol.polrelid), ' + lit('<nula>') + ') as condicion ' +
  'from pg_policy pol join pg_class c on c.oid = pol.polrelid join pg_namespace n on n.oid = c.relnamespace join pg_roles r on r.oid = any (pol.polroles) ' +
  'where n.nspname = ' + lit('public') + ' and c.relname = ' + lit(VINCULO) + ' and pol.polcmd in (' + lit('r') + ',' + lit('*') + ') and r.rolname = ' + lit(papeisQueEscrevemNoCanal.length === 1 ? papeisQueEscrevemNoCanal[0] : 'impossivel'));
const grausVivos = await vivo('select ' + papeisQueEscrevemNoCanal.map((p) => 'has_schema_privilege(' + lit(guarda(p, 'nome de papel')) + ', ' + lit('public') + ', ' + lit('USAGE') + ') as u_' + papelDoNome(p) +
  ', has_table_privilege(' + lit(guarda(p, 'nome de papel')) + ', ' + lit('public.' + CANAL) + ', ' + lit('INSERT') + ') as i_' + papelDoNome(p) +
  ', has_table_privilege(' + lit(guarda(p, 'nome de papel')) + ', ' + lit('public.' + VINCULO) + ', ' + lit('SELECT') + ') as g_' + papelDoNome(p)).join(', '));
const corpoMonitor = await vivo('select p.proname as funcao, pg_get_functiondef(p.oid) as corpo from pg_proc p join pg_namespace n on n.oid = p.pronamespace ' +
  'where n.nspname = ' + lit('public') + ' and p.proname in (' + lista(['is_monitor', 'current_role']) + ') order by 1');
const admitidos = unicos(politicasDeLeitura.flatMap((r) => itensCitados(r.condicion))
  .concat(corpoMonitor.flatMap((c) => itensCitados(c.corpo))));
const autoresVivos = await vivo(MESAS_FONTE.map((m) => 'select ' + lit(m) + ' as mesa, p.role::text as papel, count(*)::int as linhas from public.' + guarda(m, 'nome de mesa') +
  ' a join public.profiles p on p.id = a.entered_by group by 1, 2').join(' union all '));
const papeisAutor = unicos(autoresVivos.map((r) => String(r.papel)));
const autorAdmitido = papeisAutor.filter((p) => admitidos.indexOf(p) !== -1);
const politicaAberta = politicasDeLeitura.filter((r) => normal(String(r.condicion)) === 'true');
const donoModelo = await vivo('select p.proname as funcao, pg_get_userbyid(p.proowner) as dono, r.rolbypassrls as bypass from pg_proc p join pg_namespace n on n.oid = p.pronamespace ' +
  'join pg_roles r on r.rolname = pg_get_userbyid(p.proowner) where n.nspname = ' + lit('public') + ' and p.proname = ' + lit(String(chaveCenso(reg, 'modelo.funcao'))));
const cab = cabecalhoDaFuncao(cand.texto, FUNCAO);
// o comentario e a unica memoria do motivo dentro da pagina: se ele nao nomear a barreira medida, a proxima pessoa a
// ler a candidata volta a crer que e o grant que falta (foi o que esta pagina dizia antes desta medicao)
const mCom = new RegExp('COMMENT ON FUNCTION (?:public\\.)?' + guarda(FUNCAO, 'nome de funcao') + '\\(\\) IS ' + ASPA + '([^' + ASPA + ']*)' + ASPA, 'i').exec(cand.texto);
const comentarioDaFuncao = mCom ? String(mCom[1]) : '';
g('o_definer_e_preciso_por_a_condicao_das_politicas_e_a_pagina_nomeia_a_barreira_medida',
  papeisQueEscrevemNoCanal.length === 1 && politicasDeLeitura.length > 0 && politicaAberta.length === 0 && autorAdmitido.length === 0 && papeisAutor.length >= 1 &&
    sim(grausVivos[0]['g_' + papelDoNome(papeisQueEscrevemNoCanal[0])]) === true && sim(grausVivos[0]['u_' + papelDoNome(papeisQueEscrevemNoCanal[0])]) === true &&
    sim(grausVivos[0]['i_' + papelDoNome(papeisQueEscrevemNoCanal[0])]) === true &&
    /SECURITY DEFINER/i.test(cab) && /SET search_path = public, pg_temp/i.test(cab) && corpo(cand.texto).length > 200 &&
    donoModelo.length === 1 && sim(donoModelo[0].bypass) === true &&
    comentarioDaFuncao.length > 0 && comentarioDaFuncao.indexOf(VINCULO) !== -1 && /is_monitor/.test(comentarioDaFuncao) &&
    /SELECT/.test(comentarioDaFuncao) && papeisAutor.every((p) => comentarioDaFuncao.indexOf(p) !== -1),
  { comentario_da_funcao_lido: comentarioDaFuncao, papeis_que_escrevem_no_canal: papeisQueEscrevemNoCanal, politicas_de_leitura_vivas: politicasDeLeitura, graus_vivos: grausVivos[0],
    papeis_admitidos_por_politica_e_pelos_corpos: admitidos, papeis_de_quem_lanca: papeisAutor, autor_admitido: autorAdmitido,
    politica_sem_condicao: politicaAberta.map((r) => r.nome), funcoes_de_papel: corpoMonitor.map((c) => c.funcao + ':' + String(c.corpo).length),
    dono_do_modelo: (donoModelo[0] || {}).dono || '<ninguem>', dono_bypassa: (donoModelo[0] || {}).bypass,
    cabecalho_lido: cab.slice(0, 200), censo_auth_uid: chaveCenso(reg, 'modelo.auth_uid') });

// --- 9 o autor do aviso le-se de uma coluna que no dado nunca e nula, e o corpo protege-se dela ---
const colunaAutorCitada = unicos([...corpo(cand.texto).matchAll(/new\.([a-z_]+) is null/gi)].map((m) => m[1].toLowerCase()));
const colunasDeAutorDoCenso = unicos(FONTES.map((f) => String(chaveCenso(f, 'coluna_lida')).toLowerCase()));
const vivoAutor = await vivo(MESAS_FONTE.map((m) => 'select ' + lit(m) + ' as mesa, count(*)::int as linhas, count(' + guarda(String(FONTES.filter((f) => f.mesa === m)[0].coluna_lida), 'nome de coluna') + ')::int as com_autor, ' +
  '(count(*) - count(' + guarda(String(FONTES.filter((f) => f.mesa === m)[0].coluna_lida), 'nome de coluna') + '))::int as sem_autor from public.' + m).join(' union all '));
g('a_coluna_do_autor_e_a_do_censo_e_no_dado_vivo_nao_ha_linha_sem_autor',
  colunaAutorCitada.join(',') === colunasDeAutorDoCenso.join(',') && FONTES.every((f) => Number(chaveCenso(f, 'sem_autor')) === 0 && Number(chaveCenso(f, 'linhas')) > 0) &&
    vivoAutor.length === MESAS_FONTE.length && vivoAutor.every((r) => Number(r.sem_autor) === 0 && Number(r.linhas) > 0) &&
    Number(chaveCenso(reg, 'fan_out.guardian_students.linhas')) === Number(chaveCenso(reg, 'fan_out.guardian_students.alunos')),
  { censo_fontes: FONTES, censo_vinculo: chaveCenso(reg, 'fan_out.guardian_students'), vivo_autores: vivoAutor,
    pagina_aborta_em: colunaAutorCitada, censo_coluna: colunasDeAutorDoCenso });

// --- 10 a guarda do modelo esta replicada, porque um erro de aviso nao pode rebentar a escrita ---
const temException = /exception when others/i.test(corpo(cand.texto));
const temDiagnostics = /get diagnostics [\s\S]{0,40}row_count/i.test(corpo(cand.texto));
const destinosModelo = chaveCenso(reg, 'modelo.destinos');
g('a_guarda_do_modelo_esta_replicada_na_candidata_e_o_destino_do_modelo_e_o_canal',
  temException === Boolean(chaveCenso(reg, 'modelo.exception_when_others')) && temDiagnostics === Boolean(chaveCenso(reg, 'modelo.get_diagnostics')) &&
    unicos(destinosModelo).length === 1 && unicos(destinosModelo)[0] === 'public.' + CANAL &&
    Number(chaveCenso(reg, 'disparo_provado.ganchos_disparados_sem_grau_aut')) === 0,
  { pagina_exception: temException, pagina_diagnostics: temDiagnostics,
    censo: { exception: chaveCenso(reg, 'modelo.exception_when_others'), diagnostics: chaveCenso(reg, 'modelo.get_diagnostics'), destinos: destinosModelo,
      caracteres: chaveCenso(reg, 'modelo.caracteres_do_corpo') },
    disparo_sem_grau_aut: chaveCenso(reg, 'disparo_provado.ganchos_disparados_sem_grau_aut') });

// --- 11 os graus: nada sai para o anon, a revogacao e por nome, a maioria medida e a copia ---
const grantsAnon = frases(cand.texto).filter((s) => /^GRANT/i.test(s) && new RegExp(ASPA + '?' + 'anon' + ASPA + '?\\b', 'i').test(s));
const revogados = papeisRevogadosDaFuncao(cand.texto, FUNCAO);
const outorgados = papeisOutorgadosDaFuncao(cand.texto, FUNCAO);
const grausDaPagina = grausNaPagina(cand.texto, FUNCAO);
const sobreMesas = grausSobreMesas(cand.texto);
const padroes = chaveCenso(reg, 'ganchos.padroes');
const maisNumeroso = unicos(Object.keys(padroes)).sort((a, b) => Number(padroes[b]) - Number(padroes[a]))[0];
g('nenhum_grau_para_o_anon_nem_sobre_as_mesas_e_a_pagina_copia_a_maioria_medida',
  grantsAnon.length === 0 && sobreMesas.length === 0 && revogados.join(',') === 'anon,public' && outorgados.join(',') === 'authenticated,service_role' &&
    grausDaPagina.length === 2 && /aut=true/.test(String(maisNumeroso)) && /anon=false/.test(String(maisNumeroso)) &&
    unicos(chaveCenso(reg, 'ganchos.com_grau_de_anon')).length === 0 && Number(chaveCenso(reg, 'ganchos.funcoes_distintas')) === Object.keys(padroes).reduce((a, k) => a + Number(padroes[k]), 0) &&
    outorgados.indexOf('authenticated') !== -1,
  { grants_que_citam_anon: grantsAnon, revogados_da_funcao: revogados, outorgados_da_funcao: outorgados, frases_de_grau: grausDaPagina,
    graus_sobre_mesas: sobreMesas, padroes_medidos: padroes, maioria: maisNumeroso, funcoes_distintas: chaveCenso(reg, 'ganchos.funcoes_distintas'),
    modelo_graus: chaveCenso(reg, 'modelo.graus_por_predicado'), divergencia_declarada_na_pagina: /EXECUTE vai a/.test(cand.texto),
    default_acl: { linhas: chaveCenso(reg, 'default_acl.linhas'), com_grau_de_anon: chaveCenso(reg, 'default_acl.com_grau_de_anon') } });

// --- 12 a interseccao com a PEN-50 e de mesas, o caminho e lido do produtor e os bytes dao no censo ---
const inter = unicos(chaveCenso(reg, 'paginas_irmas.pen50_interseccao').map((m) => String(m)));
const pen50Mesas = unicos(chaveCenso(reg, 'paginas_irmas.pen50_mesas').map((m) => String(m)));
const textoPen50 = existsSync(CAMINHO_PEN50) ? readFileSync(CAMINHO_PEN50, 'utf8') : '';
const bytesPen50 = Buffer.byteLength(textoPen50);
g('a_pen50_cobre_as_mesas_tocadas_e_esta_nomeada_na_pagina_por_caminho_que_existe',
  inter.join(',') === nomesDaPagina.mesas_tocadas.join(',') && pen50Mesas.length > 0 && pen50Mesas.length >= inter.length &&
    textoPen50.length > 0 && bytesPen50 === Number(chaveCenso(reg, 'paginas_irmas.pen50_bytes')) && /\brevoke\b/i.test(textoPen50) &&
    cand.texto.indexOf(CAMINHO_PEN50.slice(REPO.length + 1)) !== -1 && sobreMesas.length === 0,
  { caminho_lido_do_produtor: CAMINHO_PEN50.slice(REPO.length + 1), existe: textoPen50.length > 0,
    pen50_bytes: { censo: chaveCenso(reg, 'paginas_irmas.pen50_bytes'), lidos_agora: bytesPen50 },
    pen50_mesas: pen50Mesas, interseccao_do_censo: inter, tocadas_por_ambas: unicos(nomesDaPagina.mesas_tocadas.filter((m) => pen50Mesas.indexOf(m) !== -1)),
    graus_de_mesa_na_pagina: sobreMesas });

// --- 13 o feixe chama as duas fontes e o canal, por duas rotas que tem de bater ---
const feixeExiste = existsSync(CAMINHO_BUNDLE);
const feixe = feixeExiste ? readFileSync(CAMINHO_BUNDLE) : Buffer.from('');
const feixeTxt = feixe.toString('utf8');
const conta = (mesa) => {
  const agulha = '.from(' + lit(mesa) + ')';
  const porSplit = feixeTxt.split(agulha).length - 1;
  const porRegex = (feixeTxt.match(new RegExp(agulha.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g')) || []).length;
  return porSplit === porRegex ? porSplit : 'DIVERGE:' + porSplit + '/' + porRegex;
};
const sitios = {};
for (const m of unicos(MESAS_FONTE.concat([CANAL]))) sitios[m] = conta(m);
const sitiosNotifications = conta('notifications');
g('as_duas_fontes_e_o_canal_sao_chamados_no_feixe_por_duas_rotas_que_batem_e_o_bundle_e_o_do_censo',
  feixeExiste && feixe.length === bundleBytes && md5(feixe) === bundleMd5 &&
    unicos(MESAS_FONTE.concat([CANAL])).every((m) => typeof sitios[m] === 'number' && sitios[m] > 0) &&
    Number(sitios[CANAL]) === Number(chaveCenso(reg, 'canal.sitios_no_bundle')) && Number(sitiosNotifications) === Number(chaveCenso(reg, 'canal.sitios_de_notifications')),
  { feixe: CAMINHO_BUNDLE.slice(REPO.length + 1), lido_de: 'constante BUNDLE do fonte ' + String(reg.instrumento),
    bundle: bundleBytes + '/' + bundleMd5.slice(0, 12), feixe_agora: feixe.length + '/' + md5(feixe).slice(0, 12),
    sitios_por_rota_unica: sitios, censo_canal: chaveCenso(reg, 'canal.sitios_no_bundle'), censo_notifications: chaveCenso(reg, 'canal.sitios_de_notifications'),
    pagina_nomeia_o_upsert_como_limitacao: /upsert\(/.test(cand.texto) });

// --- 14 os ganchos de fora nao escrevem o marcador e o de insercao tem a guarda; os desta peca batem com o modo ---
const ganchosVivos = await vivo('select t.tgname as gancho, cls.relname as mesa, p.proname as funcao, pg_get_triggerdef(t.oid) as forma from pg_trigger t ' +
  'join pg_class cls on cls.oid = t.tgrelid join pg_namespace n on n.oid = cls.relnamespace join pg_proc p on p.oid = t.tgfoid where not t.tgisinternal and n.nspname = ' + lit('public') +
  ' and cls.relname in (' + lista(MESAS_FONTE) + ') order by 2, 1');
const divididos = divideGanchos(ganchosVivos, unicos(nomesDaPagina.esperados_pelo_censo));
const ganchosDeFora = divididos.de_fora;
const ganchosDaPeca = divididos.da_peca;
const ganchosDeInsercao = ganchosDeFora.filter((r) => /\bINSERT\b/i.test(String(r.forma)));
const corDosVivos = ganchosDeFora.length === 0 ? [] : await vivo('select p.proname as funcao, pg_get_functiondef(p.oid) as corpo from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = ' + lit('public') +
  ' and p.proname in (' + lista(unicos(ganchosDeFora.map((r) => String(r.funcao)))) + ')');
const comGuarda = corDosVivos.filter((c) => /is distinct from new\.id/i.test(String(c.corpo))).map((c) => String(c.funcao));
const marcamColunaNova = corDosVivos.filter((c) => new RegExp('set[\\s\\S]{0,60}notification_status', 'i').test(String(c.corpo))).map((c) => String(c.funcao));
const colidemNomes = ganchosDeFora.filter((r) => GANCHOS.indexOf(String(r.gancho)) !== -1).map(chaveDoGancho);
// o que a regra governa e a funcao de cada gancho de insercao de fora, pelo que a guarda se lhe pede por nome de
// funcao e nao por igualdade de comprimentos entre duas listas de especies diferentes (ganchos contam linhas, funcoes contam objetos).
const funcoesDeInsercaoFora = unicos(ganchosDeInsercao.map((r) => String(r.funcao)));
const guardaEmFalta = funcoesDeInsercaoFora.filter((f) => comGuarda.indexOf(f) === -1);
const pecaViveNoEstadoDoModo = pecaNoEstadoDoModo(ganchosDaPeca, unicos(nomesDaPagina.esperados_pelo_censo), MODO);
g('os_ganchos_de_fora_nao_escrevem_o_marcador_e_o_de_insercao_tem_a_guarda_e_esta_peca_vive_no_estado_do_modo',
  marcamColunaNova.length === 0 && colidemNomes.length === 0 && guardaEmFalta.length === 0 &&
    pecaViveNoEstadoDoModo &&
    unicos(ganchosVivos.map(chaveDoGancho)).length === ganchosVivos.length,
  { vivos: ganchosVivos.map((r) => chaveDoGancho(r) + '->' + r.funcao + ' | ' + String(r.forma).slice(0, 140)),
    de_fora: ganchosDeFora.map(chaveDoGancho), da_peca: ganchosDaPeca.map(chaveDoGancho),
    declarados_pela_pagina: unicos(nomesDaPagina.esperados_pelo_censo), modo: MODO, peca_no_estado_do_modo: pecaViveNoEstadoDoModo,
    de_insercao_fora: ganchosDeInsercao.map(chaveDoGancho), funcoes_lidas: corDosVivos.map((c) => String(c.funcao)),
    funcoes_de_insercao_fora: funcoesDeInsercaoFora, guarda_em_falta: guardaEmFalta,
    com_guarda_de_identidade: comGuarda, escrevem_o_marcador: marcamColunaNova, colidem_com_o_nome_novo: colidemNomes });

// --- 15 a reversao e a inversa medida da candidata ---
const inv = { ganchos: ganchosAbandonados(rev.texto), funcoes: funcoesAbandonadas(rev.texto), colunas: colunasAbandonadas(rev.texto),
  restricoes: restricoesAbandonadas(rev.texto), cria_ganchos: ganchosCriados(rev.texto).length, cria_funcoes: funcoesCriadas(rev.texto).length,
  adiciona_colunas: colunasAdicionadas(rev.texto).length, toca_o_canal: frases(rev.texto).filter((s) => s.indexOf(CANAL) !== -1) };
const esperadaInversa = unicos(gC.map((t) => t.mesa + '::' + t.nome)).join(',') === unicos(inv.ganchos).join(',') &&
  unicos(colC.map((c) => c.mesa + '.' + c.coluna)).join(',') === unicos(inv.colunas).join(',') &&
  unicos(restrC.map((r) => r.mesa + '.' + r.nome)).join(',') === unicos(inv.restricoes).join(',');
g('a_reversao_abandona_exactamente_o_que_a_candidata_cria_e_nao_toca_no_canal',
  esperadaInversa && inv.funcoes.join(',') === FUNCAO && inv.cria_ganchos === 0 && inv.cria_funcoes === 0 && inv.adiciona_colunas === 0 &&
    inv.toca_o_canal.length === 0 && /\binsert into\b/i.test(corpo(cand.texto)) && frases(rev.texto).every((s) => !/\binsert into\b/i.test(s)) &&
    inv.ganchos.length === gC.length && inv.colunas.length === colC.length && inv.restricoes.length === restrC.length,
  { reversao: inv, candidata: { ganchos: unicos(gC.map((t) => t.mesa + '::' + t.nome)), funcoes: funcoesCriadas(cand.texto),
    colunas: unicos(colC.map((c) => c.mesa + '.' + c.coluna)), restricoes: unicos(restrC.map((r) => r.mesa + '.' + r.nome)) },
    total_de_objetos: inv.ganchos.length + inv.funcoes.length + inv.colunas.length + inv.restricoes.length });

// --- 16 nada fora do pedido: familias, licitos e prazos nas duas paginas ---
const foraC = foraDosLicitos(cand.texto);
const foraR = foraDosLicitos(rev.texto);
const proibidosC = verbosProibidos(cand.texto);
const proibidosR = verbosProibidos(rev.texto);
const fc = pv(cand.texto);
const fr = pv(rev.texto);
const naBanda = (f) => f.begins === 1 && f.commits === 1 && f.comeca_em_begin === true &&
  Number(f.statement_timeout_s) >= BANDAS.statement_timeout_s[0] && Number(f.statement_timeout_s) <= BANDAS.statement_timeout_s[1] &&
  Number(f.lock_timeout_s) >= BANDAS.lock_timeout_s[0] && Number(f.lock_timeout_s) <= BANDAS.lock_timeout_s[1];
g('nada_fora_das_familias_nem_das_bandas_de_prazo_em_ambas_as_paginas',
  foraC.length === 0 && foraR.length === 0 && proibidosC.length === 0 && proibidosR.length === 0 &&
    Number(familiasNaPagina(cand.texto).FORA || 0) === 0 && Number(familiasNaPagina(rev.texto).FORA || 0) === 0 && naBanda(fc) && naBanda(fr),
  { frases_fora_na_candidata: foraC, frases_fora_na_reversao: foraR, proibidos_candidata: proibidosC, proibidos_reversao: proibidosR,
    familias_candidata: familiasNaPagina(cand.texto), familias_reversao: familiasNaPagina(rev.texto), candidata: fc, reversao: fr, bandas: BANDAS });

// --- 17 o estado vivo esperado: a candidata da-o como previsao, a reversao exige que seja medido ---
let formaViva = null;
if (MODO === 'reversao') {
  formaViva = { colunas: vivoColunas, ganchos: unicos(ganchosVivos.filter((r) => GANCHOS.indexOf(String(r.gancho)) !== -1).map((r) => String(r.mesa) + '::' + String(r.gancho))),
    nomes_vivos: vivoNomes[0],
    checks: await vivo('select conname as nome from pg_constraint where conname in (' + lista(restrC.map((r) => r.nome)) + ')') };
  g('o_banco_ja_esta_no_estado_da_candidata_e_a_reversao_e_a_sua_inversa',
    vivoColunas.length === 4 && Number(vivoNomes[0].funcao) === 1 && Number(vivoNomes[0].ganchos) === GANCHOS.length && Number(vivoNomes[0].restricoes) === 2 &&
      formaViva.checks.length === 2 && formaViva.ganchos.join(',') === unicos(nomesDaPagina.esperados_pelo_censo).join(','),
    { forma_viva: formaViva, esperado: { colunas: 4, ganchos: unicos(nomesDaPagina.esperados_pelo_censo), funcao: 1, checks: restrC.map((r) => r.nome) } });
} else {
  g('o_estado_esperado_depois_de_aplicar_e_derivado_da_pagina_e_nao_medido_aqui',
    tudoLivre && colC.length === 4 && gC.length === GANCHOS.length && restrC.length === 2,
    { vivo_agora: vivoNomes[0], esperado_depois: { funcao: 1, ganchos: nomesDaPagina.esperados_pelo_censo, colunas: unicos(colC.map((c) => c.mesa + '.' + c.coluna)), checks: restrC.map((r) => r.nome) },
      natureza: 'previsao derivada da pagina, nao medicao - a conferencia re-corre esta peca em modo --reversao com nome novo' });
}

// --- 18 varredura de pessoal em tudo o que esta peca le e escre ---
const achados = { censo: contaPessoal(JSON.stringify(reg)), candidata: contaPessoal(cand.texto), reversao: contaPessoal(rev.texto), preflight: contaPessoal(eu.texto),
  pen50: contaPessoal(textoPen50) };
g('nenhum_dado_pessoal_no_censo_nas_paginas_na_pen50_e_no_preflight',
  achados.censo === 0 && achados.candidata === 0 && achados.reversao === 0 && achados.preflight === 0 && achados.pen50 === 0,
  { por_documento: achados, padroes_contados: PADROES_DE_PESSOAL.length, feixe_nao_varrido: 'o bundle do produtivo nao varrido aqui, declarado em o_que_NAO_prova' });

const fixturesSemCara = fixtures.filter((f) => !f.dispara || !f.nao_dispara).map((f) => f.nome);
g('cada_fixture_tem_positivo_e_negativo_na_mesma_corrida', fixturesSemCara.length === 0 && fixtures.length > 0,
  { fixtures: fixtures.length, sem_as_duas_caras: fixturesSemCara });

const vermelhos = portoes.filter((p) => !p.verde).map((p) => p.nome);
const verde = vermelhos.length === 0;
const saida = {
  em: new Date().toISOString(),
  instrumento: 'scripts/p260-pen17-aviso-ao-responsavel-preflight.mjs',
  emissor_bytes: eu.bytes, emissor_md5: eu.md5,
  modo: MODO, sufixo: SUF || '<sem sufixo>', host_prefixo: String(HOST).slice(0, 8),
  escrita_no_banco: escritasTentadas === 0 ? 'nenhuma' : 'tentadas', chamadas_de_escrita: escritasTentadas, consultas_de_leitura: consultasDeLeitura,
  premissa: { registo_259: CENSO.slice(REPO.length + 1), em_259: reg.em, emissor_259: reg.emissor_bytes + '/' + String(reg.emissor_md5).slice(0, 12),
    pg: reg.server_version_num, bundle: CAMINHO_BUNDLE.slice(REPO.length + 1) + ' ' + bundleBytes + '/' + bundleMd5.slice(0, 12) },
  ficheiros: { candidata: FICHEIROS.candidata.slice(REPO.length + 1), reversao: FICHEIROS.reversao.slice(REPO.length + 1),
    pen50: CAMINHO_PEN50.slice(REPO.length + 1), bundle: CAMINHO_BUNDLE.slice(REPO.length + 1) },
  identidade_das_fichas: { candidata: cand.bytes + '/' + cand.md5.slice(0, 12), reversao: rev.bytes + '/' + rev.md5.slice(0, 12), censo: bytesCenso.length + '/' + md5(bytesCenso).slice(0, 12) },
  objetos: { funcao: FUNCAO, ganchos: GANCHOS, ganchos_pareados: nomesDaPagina.esperados_pelo_censo, mesas: nomesDaPagina.mesas_tocadas, canal: CANAL,
    mesa_do_modelo: MESA_DO_MODELO, vinculo: VINCULO, vivo: vivoNomes[0] },
  marcador: { pagina: nomesDaPagina.colunas_adicionadas, censo: marcadorModelo, rotulos_pagina: rotulosDaPagina, rotulos_censo: rotulosDoCenso,
    rotulos_vivos: rotulosVivos, volumes_censo: volumesDoCenso, volumes_vivos: linhasVivas[0] },
  corpo: { referencias: refs, aliases: aliasParaMesa, orfas_alias: orfasAlias, orfas_new: refsNewFora, fora_dos_ramos: foraDeRamo, insert: ins,
    coluna_do_autor: colunaAutorCitada, exception: temException, diagnostics: temDiagnostics },
  definer: { papeis_que_escrevem: papeisQueEscrevemNoCanal, admitidos: admitidos, papeis_autores: papeisAutor, grant_de_leitura_existe: grausVivos[0],
    politicas: politicasDeLeitura.map((r) => r.nome + ' :: ' + r.condicion), dono_do_modelo: (donoModelo[0] || {}).dono || '<ninguem>' },
  graus: { da_pagina: grausDaPagina, revogados: revogados, outorgados: outorgados, sobre_mesas: sobreMesas, maioria_medida: maisNumeroso,
    modelo: chaveCenso(reg, 'modelo.graus_por_predicado'), padroes: padroes },
  irmas: { pen50_interseccao: inter, pen50_mesas: pen50Mesas, pen50_bytes_censo: chaveCenso(reg, 'paginas_irmas.pen50_bytes'), sitios_do_feixe: sitios },
  ganchos_ja_vivos: ganchosVivos.map((r) => String(r.mesa) + '::' + String(r.gancho) + '->' + String(r.funcao)),
  ganchos_da_peca: ganchosDaPeca.map(chaveDoGancho), ganchos_de_fora: ganchosDeFora.map(chaveDoGancho),
  forma_viva: formaViva,
  portoes: portoes.length, portoes_lidos: portoes, falhas: vermelhos.length, vermelhos, fixtures,
  o_que_prova: 'os nomes que a pagina usa sao os que o censo props e o catalogo vivo deu como livres no instante desta corrida, com cada gancho pareado a uma mesa pelo proprio nome e nao pela ordem das listas; as quatro colunas tem o tipo canonico lido do censo com o apelido da casa resolvido, sao anulaveis e sem default, ao contrario do marcador do modelo, que e NOT NULL com default numa mesa de zero linhas; os rotulos do check da pagina batem com o check vivo do modelo pelas duas pontas; os ganchos tem a forma do modelo (AFTER INSERT, FOR EACH ROW, WHEN) com a clausula a cobrir o nulo e o rotulo, e o volume das tres mesas e o medido no censo; o corpo so cita colunas que existem vivas e uma coluna propria de uma mesa nunca aparece fora do ramo que a nomeia, com a janela cortada pelo elsif seguinte; o aviso escreve so em colunas vivas do canal, cobre todas as obrigatorias sem default e usa o rotulo que o check vivo do canal admite; o papel que escreve tem SELECT na mesa do vinculo, e o que lhe fecha a linha e a condicao das politicas de leitura, cujo conjunto de papeis admitidos nao inclui o papel de quem lanca; o dono da funcao-modelo bypassa o RLS; a coluna do autor nunca e nula nos dados vivos; a guarda do modelo esta replicada; nenhum grau sai para o anon nem sobre as mesas, a revogacao e por nome e a maioria medida e a copiada; a PEN-50, cujo caminho se le do fonte do censo, cobre as duas mesas com os bytes que dao no registo; o feixe, cujo caminho se le do fonte do censo, e o bundle do portao do canal por bytes e digesto e chama as duas fontes e o canal por duas rotas que batem, com zero sitios de notifications; os ganchos das duas mesas dividem-se pela dupla mesa e nome que esta pagina declara: os de fora nao escrevem o marcador e cada funcao de insercao de fora tem a guarda de identidade, e os desta peca estao ausentes no modo candidata e presentes por inteiro no modo reversao; a reversao abandona exactamente os objetos que a candidata cria e nao toca no canal; nada fora das familias nem das bandas de prazo; nenhum dado pessoal no censo, nas duas paginas, na pagina irma da PEN-50 e no preflight; nenhuma chamada de escrita sai desta peca.',
  o_que_NAO_prova: 'que o banco esteja assim no instante de aplicar - a premissa e do momento desta corrida; o aviso entregue a ninguem hoje, porque o unico vinculo lido e de um aluno sem falta nem nota e o feixe nunca escreve o rotulo pendente; a correcao por upsert, que cai no ramo UPDATE e por isso nao avisa; que o pedido feito como o papel autenticado devolva zero linhas do vinculo - mediu-se a condicao das politicas e o papel de quem lanca, nao se exerceu a sessao dele, que e o eixo do browser; o que o produto quer quando o autor e nulo; os graus de anon do default_acl, citados como agregado lido do censo e nao re-medidos por rota igual aqui; o bundle nao varrido pela regua de pessoal; nem a decisao de aplicar, que e do dono com OK literal nomeando esta pagina.',
  o_que_este_verde_nao_autoriza: ['aplicar este DDL', 'publicar', 'escrever no banco', 'mint ou rotacao de credenciais', 'git push'],
  conclusao: verde ? 'P260_PEN17_PREFLIGHT_VERDE_' + MODO.toUpperCase() + ' ' + portoes.length + '/0'
    : 'P260_PEN17_PREFLIGHT_VERMELHO_' + vermelhos.length + '_' + MODO.toUpperCase(),
};
const texto = JSON.stringify(saida, null, 2);
const vermelhosSemCausa = portoes.filter((p) => !p.verde && (p.detalhe === undefined || p.detalhe === null)).map((p) => p.nome);
if (!verde && vermelhosSemCausa.length > 0) throw new Error('ABORTA: vermelho sem causa persistida: ' + vermelhosSemCausa.join(','));
if (existsSync(OUT)) throw new Error('ABORTA: o registo ja existe, nao se escreve por cima: ' + OUT + '. De um P260_SUF novo.');
writeFileSync(OUT, texto);
if (!verde) {
  const VER = OUT.replace(/\.json$/, '-VERMELHO.json');
  if (existsSync(VER)) throw new Error('ABORTA: a copia VERMELHO ja existe em ' + VER);
  writeFileSync(VER, texto);
  console.log('P260_VERMELHO_portoes=' + JSON.stringify(vermelhos));
  console.log(saida.conclusao + ' registo=' + OUT);
  process.exit(1);
}
console.log(saida.conclusao + ' portoes=' + portoes.length + ' falhas=0 fixtures=' + fixtures.length + ' leitura=' + consultasDeLeitura + ' escrita=' + escritasTentadas + ' registo=' + OUT);
console.log('nomes=' + FUNCAO + '/' + nomesDaPagina.esperados_pelo_censo.join(',') + ' vivo=' + JSON.stringify(vivoNomes[0]) + ' volumes=' + JSON.stringify(linhasVivas[0]));
console.log('rotulos_pagina=' + rotulosDaPagina.join(',') + ' vivo=' + rotulosVivos.join(',') + ' sitios=' + JSON.stringify(sitios));
console.log('graus=' + grausDaPagina.join(' | ') + ' maioria=' + maisNumeroso + ' admitidos=' + admitidos.join(',') + ' autores=' + papeisAutor.join(','));
process.exit(0);
