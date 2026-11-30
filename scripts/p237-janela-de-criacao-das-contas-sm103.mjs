#!/usr/bin/env node
// p237 (SO LEITURA, zero credenciais dactilografadas): por que razao o banco conta 8 contas da familia do
// mint de 30/11 e o disco conta 1 registo? A pergunta ja foi feita por prosa; aqui ganha instrumento.
// O registo unico em evidence traz uma janela de criacao (started -> completed) lida do proprio JSON; a conta
// que ele nomeia cai dentro dela. As outras sete sao medidas contra essa janela, sem limiar inventado:
// ou nasceram dentro dela (=> a mesma corrida criou mais do que um registo nunca teve), ou fora.
// A granularidade do p201 e `created_at::date` (le-se no seu fonte, linha do SQL_CONTAS), logo nao discrimina:
// esta peca pede o timestamp completo e imprime o intervalo para o registo anterior, que e o que falta.
//
// As agulhas nao sao inventadas por mim — leo-as do produtor e um portao confere que la estao:
//   scripts/sm103-mint-edsup-30-11.mjs -> o prefixo do e-mail (const EMAIL = `<prefixo>-${randomBytes…}`)
//                                          e o caminho do registo (const ARQUIVO = `${DIR}/evidence/…`)
// Se o produtor nao existir ou nao contiver as duas, a peca ABORTA: a pergunta passaria a ser sobre um nome
// que eu lembrei, nao sobre a coisa que escreveu no banco.
//
// Uso: node scripts/p237-janela-de-criacao-das-contas-sm103.mjs            (corrida viva, so leitura)
//      node scripts/p237-janela-de-criacao-das-contas-sm103.mjs --fixtures (portoes sobre falsos, zero rede)
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { sql } from './c2-lib.mjs';

const REPO = 'C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta';
const PECA = 'scripts/p237-janela-de-criacao-das-contas-sm103.mjs';
const PRODUTOR = join(REPO, 'scripts/sm103-mint-edsup-30-11.mjs');
const FIXTURES = process.argv.includes('--fixtures');
const SUF = process.env.P237_SUF || (FIXTURES ? 'fix' : '30-11');
const OUT = join(REPO, 'evidence/p237-janela-de-criacao-das-contas-' + SUF + '.json');
if (existsSync(OUT)) throw new Error('ABORTA: ' + OUT + ' ja existe — sufixo novo, nunca por cima');

// --- o produtor e a origem das duas agulhas -------------------------------------------------------------
if (!existsSync(PRODUTOR)) throw new Error('ABORTA: o produtor ' + PRODUTOR + ' nao esta em disco');
const fonte = readFileSync(PRODUTOR, 'utf8');
const mEmail = /const EMAIL\s*=\s*`([A-Za-z0-9_-]+)-\$\{/.exec(fonte);
if (!mEmail) throw new Error('ABORTA: o prefixo do e-mail nao foi lido do produtor (mude a forma de EMAIL?)');
const PREFIXO = mEmail[1] + '-';
const mArq = /const ARQUIVO\s*=\s*`\$\{DIR\}\/([^`]+)`/.exec(fonte);
if (!mArq) throw new Error('ABORTA: o caminho do registo nao foi lido do produtor (mude a forma de ARQUIVO?)');
const CAMINHO_REGISTO = join(REPO, mArq[1]);
// A raiz do FICHEIRO do registo nao e o prefixo do E-MAIL: o produtor chama o e-mail `sm103-edsup-<hex>` e o
// registo `sm103-mint-edsup-30-11.json`. Contar pelo prefixo do e-mail deu, na corrida sm106o, `registos_em_disco=0`
// sobre um disco onde o registo existe — a regua estava cega, nao o banco. A raiz le-se do mesmo caminho lido acima.
const RAIZ_REGISTO = mArq[1].replace(/^.*\//, '').replace(/\.json$/, '');

// --- a guarda de leitura --------------------------------------------------------------------------------
// Nao confio na minha memoria do SQL: a predicado e o que corre, e um portao confere que nao escreve.
const SO_LEITURA = (q) => /^\s*select\b/i.test(q) && !/\b(insert|update|delete|drop|alter|grant|truncate|create)\b/i.test(q);
const SQL_CONTAS = `select u.id::text as id, u.email as email, u.created_at::text as criado
   from auth.users u
  where u.email like '` + PREFIXO + `%'
  order by u.created_at, u.email`;

// --- a janela lida do registo ---------------------------------------------------------------------------
function le_janela(caminho) {
  if (!existsSync(caminho)) throw new Error('ABORTA: o registo lido do produtor nao existe: ' + caminho);
  const r = JSON.parse(readFileSync(caminho, 'utf8'));
  if (!r.started || !r.completed) throw new Error('ABORTA: o registo nao tem started/completed — imprima as chaves antes de citar um campo');
  return { started: r.started, completed: r.completed, email: r.email || null, veredicto: r.veredicto || null };
}
function registos_em_disco(raiz) {
  return readdirSync(join(REPO, 'evidence')).filter((f) => f.startsWith(raiz) && f.endsWith('.json')).sort();
}

// --- o classificador (a mesma funcao serve a corrida viva e os fixtures) --------------------------------
function classifica(contas, janela) {
  const t0 = Date.parse(janela.started), t1 = Date.parse(janela.completed);
  // A conta que o registo nomeia nasceu no MESMO relogio que as outras sete (o do servidor), enquanto a janela
  // `started/completed` e do relogio local. Comparar os dois relógios e a minha régua, não medida: por isso a
  // ordem contra a conta nomeada (relogio do servidor contra relogio do servidor) e a que decide, e o desvio
  // entre os dois relogios sai impresso como queixa quando a conta do proprio registo cai «antes da janela».
  const tNomeada = (contas.find((c) => c.email === janela.email) || {}).criado;
  const tRef = tNomeada ? Date.parse(tNomeada) : null;
  const linhas = [];
  let anterior = null;
  for (const c of contas) {
    const t = Date.parse(c.criado);
    const classe = t >= t0 && t <= t1 ? 'dentro_da_janela' : t < t0 ? 'antes_da_janela' : 'depois_da_janela';
    const ordem = tRef === null ? 'sem_conta_no_registo' : t < tRef ? 'antes_da_conta_do_registo' : t > tRef ? 'depois_da_conta_do_registo' : 'e_a_conta_do_registo';
    linhas.push({
      email: c.email,
      id8: c.id.slice(0, 8),
      criado: c.criado,
      classe,
      ordem_vs_conta_do_registo: ordem,
      segundos_vs_conta_do_registo: tRef === null ? null : Math.round((t - tRef) / 1000),
      segundos_para_a_anterior: anterior === null ? null : Math.round((t - anterior) / 1000),
      mesma_segunda_que_a_anterior: anterior === null ? false : Math.floor(t / 1000) === Math.floor(anterior / 1000),
      nome_no_registo: c.email === janela.email,
    });
    anterior = t;
  }
  const hist = linhas.reduce((a, l) => ((a[l.classe] = (a[l.classe] || 0) + 1), a), {});
  for (const k of ['dentro_da_janela', 'antes_da_janela', 'depois_da_janela']) if (!(k in hist)) hist[k] = 0;
  const histOrdem = linhas.reduce((a, l) => ((a[l.ordem_vs_conta_do_registo] = (a[l.ordem_vs_conta_do_registo] || 0) + 1), a), {});
  for (const k of ['antes_da_conta_do_registo', 'e_a_conta_do_registo', 'depois_da_conta_do_registo', 'sem_conta_no_registo']) if (!(k in histOrdem)) histOrdem[k] = 0;
  return {
    linhas,
    histograma_por_classe: hist,
    histograma_por_ordem: histOrdem,
    conta_nomeada: janela.email || null,
    criado_da_nomeada: tNomeada || null,
    // > 0 significa que o relogio local do produtor esta adiantado face ao do servidor: a janela local nao e regua.
    desvio_relogios_s: tRef === null ? null : Math.round((t0 - tRef) / 1000),
    janela_local_inconsistente: tRef === null ? false : !(tRef >= t0 && tRef <= t1),
    contas_na_janela: hist.dentro_da_janela,
    contas_fora_da_janela: hist.antes_da_janela + hist.depois_da_janela,
    contas_antes_da_nomeada: histOrdem.antes_da_conta_do_registo,
    contas_depois_da_nomeada: histOrdem.depois_da_conta_do_registo,
    pares_na_mesma_segunda: linhas.filter((l) => l.mesma_segunda_que_a_anterior).length,
    intervalos_s: linhas.slice(1).map((l) => l.segundos_para_a_anterior),
    minimo_intervalo_s: linhas.length < 2 ? null : Math.min(...linhas.slice(1).map((l) => l.segundos_para_a_anterior)),
    maximo_intervalo_s: linhas.length < 2 ? null : Math.max(...linhas.slice(1).map((l) => l.segundos_para_a_anterior)),
    conta_nomeada_no_registo: linhas.filter((l) => l.nome_no_registo).length,
  };
}

// --- portoes com fixture (positivo provado antes de citar a cifra) ---------------------------------------
function fixtures() {
  const J = { started: '2026-11-30T03:57:02.815Z', completed: '2026-11-30T03:57:09.671Z', email: 'x-2@a.test' };
  const dentro = { id: 'i2', email: 'x-2@a.test', criado: '2026-11-30 03:57:04.398+00' };
  const antes = { id: 'i1', email: 'x-1@a.test', criado: '2026-11-30 03:57:01.000+00' };
  const depois = { id: 'i3', email: 'x-3@a.test', criado: '2026-11-30 03:57:30.000+00' };
  const mesma = { id: 'i4', email: 'x-4@a.test', criado: '2026-11-30 03:57:04.900+00' };
  const caso_a = classifica([antes, dentro, mesma, depois], J);
  const caso_b = classifica([antes, depois], J);
  const caso_c = classifica([dentro], J);
  // caso_d reproduz a avaria medida na corrida sm106o: a conta que o registo nomeia nasceu ANTES do `started`
  // local, pelo que a janela local classifica-a como `antes_da_janela`. Sem o caso_d a regua da ordem podia ser
  // um ramo morto: so a conta nomeada «antes» e que faz a flag disparar.
  const J_d = { started: '2026-11-30T03:57:02.815Z', completed: '2026-11-30T03:57:09.671Z', email: 'x-9@a.test' };
  const caso_d = classifica([{ id: 'i9', email: 'x-9@a.test', criado: '2026-11-30 03:57:00.99+00' }, antes], J_d);
  const falhas = [];
  const quer = (nome, obt, esp) => { if (obt !== esp) falhas.push(nome + ' | dado=' + JSON.stringify(obt) + ' | esperado=' + JSON.stringify(esp)); };
  quer('fixture_a_dentro', caso_a.histograma_por_classe.dentro_da_janela, 2);
  quer('fixture_a_antes', caso_a.histograma_por_classe.antes_da_janela, 1);
  quer('fixture_a_depois', caso_a.histograma_por_classe.depois_da_janela, 1);
  quer('fixture_a_mesma_segunda', caso_a.pares_na_mesma_segunda, 1);
  quer('fixture_a_conta_no_registo', caso_a.conta_nomeada_no_registo, 1);
  quer('fixture_a_ordem_antes', caso_a.histograma_por_ordem.antes_da_conta_do_registo, 1);
  quer('fixture_a_ordem_depois', caso_a.histograma_por_ordem.depois_da_conta_do_registo, 2);
  quer('fixture_a_janela_coerente', caso_a.janela_local_inconsistente, false);
  quer('fixture_b_controlo_negativo_mesma_segunda', caso_b.pares_na_mesma_segunda, 0);
  quer('fixture_b_zero_dentro', caso_b.histograma_por_classe.dentro_da_janela, 0);
  quer('fixture_c_uma_conta', caso_c.histograma_por_classe.dentro_da_janela, 1);
  quer('fixture_c_intervalo_vazio', caso_c.intervalos_s.length, 0);
  quer('fixture_d_flag_de_desvio', caso_d.janela_local_inconsistente, true);
  quer('fixture_d_desvio_s', caso_d.desvio_relogios_s, 2);
  quer('fixture_d_nomeada_classificada_antes', caso_d.histograma_por_classe.antes_da_janela, 2);
  quer('fixture_d_ordem_nula_para_a_nomeada', caso_d.histograma_por_ordem.e_a_conta_do_registo, 1);
  const disco_raiz = registos_em_disco(RAIZ_REGISTO).length;
  const disco_email = registos_em_disco(PREFIXO).length;
  const disco_falsa = registos_em_disco('raiz-que-ningem-escreve').length;
  quer('fixture_disco_raiz_do_produtor_existe', disco_raiz >= 1, true);
  quer('fixture_disco_controlo_negativo', disco_falsa, 0);
  const guarda = [];
  if (!SO_LEITURA(SQL_CONTAS)) guarda.push('o SQL desta peca deixou de ser leitura');
  if (SO_LEITURA('update profiles set role = 1')) guarda.push('a guarda de leitura aceita escrita');
  return { falhas: falhas.concat(guarda), veredito: falhas.length + guarda.length === 0 ? 'P237_FIXTURES_OK' : 'P237_FIXTURES_VERMELHO', casos: { a: caso_a.histograma_por_classe, b: caso_b.histograma_por_classe, c: caso_c.histograma_por_classe, d: caso_d.histograma_por_classe }, contagem_por_raiz: { raiz_do_produtor: disco_raiz, prefixo_do_email: disco_email, raiz_falsa: disco_falsa } };
}

const saida = {
  peca: PECA,
  em: new Date().toISOString(),
  autorizacao: 'somente leitura: 0 DDL, 0 DML, 0 grants, 0 DELETE, 0 mint, 0 publicacao',
  produtor_lido: 'scripts/sm103-mint-edsup-30-11.mjs',
  produtor_bytes: Buffer.byteLength(fonte, 'utf8'),
  prefixo_lido_do_produtor: PREFIXO,
  caminho_do_registo_lido_do_produtor: mArq[1],
  sql: { texto: SQL_CONTAS, so_leitura: SO_LEITURA(SQL_CONTAS) },
};
if (!saida.sql.so_leitura) throw new Error('ABORTA: o SQL deixou de ser leitura — ' + SQL_CONTAS.slice(0, 60));

let medido;
if (FIXTURES) {
  saida.modo = 'fixtures';
  saida.janela_de_prova = { started: '2026-11-30T03:57:02.815Z', completed: '2026-11-30T03:57:09.671Z' };
  saida.fixtures = fixtures();
  medido = null;
} else {
  saida.modo = 'corrida viva';
  saida.fixtures = fixtures();
  if (saida.fixtures.veredito !== 'P237_FIXTURES_OK') throw new Error('ABORTA: o classificador esta vermelho nos seus proprios fixtures — ' + saida.fixtures.falhas.join(' ; '));
  const janela = le_janela(CAMINHO_REGISTO);
  saida.janela_do_registo = janela;
  const discos = registos_em_disco(RAIZ_REGISTO);
  saida.registos_da_familia_em_disco = discos;
  // A pergunta honesta nao e «em que classe de janela caiu cada conta» (relógios diferentes) e sim «que conta
  // alguma linha em evidence nomeia». Le-se o campo `email` de cada registo da familia, nunca por memoria.
  const nomeadas = new Set();
  saida.registos_lidos = [];
  for (const f of discos) {
    let e = null;
    try { e = JSON.parse(readFileSync(join(REPO, 'evidence', f), 'utf8')).email || null; } catch { e = null; }
    if (e) nomeadas.add(String(e).toLowerCase());
    saida.registos_lidos.push({ ficheiro: f, email: e });
  }
  saida.emails_nomeados_pelos_registos = [...nomeadas].sort();
  const contas = await sql(SQL_CONTAS);
  medido = classifica(contas.map((c) => ({ id: String(c.id), email: c.email, criado: c.criado })), janela);
  medido.contas_sem_registo_que_as_nome = medido.linhas.filter((l) => !nomeadas.has(String(l.email).toLowerCase())).map((l) => l.email);
  medido.contas_sem_registo_que_as_nome_n = medido.contas_sem_registo_que_as_nome.length;
  medido.contas_nomeadas_por_um_registo = medido.linhas.length - medido.contas_sem_registo_que_as_nome_n;
  saida.contas = medido;
  saida.contas_no_banco = contas.length;
  saida.registos_no_banco_vs_em_disco = {
    no_banco: contas.length,
    registos_em_disco_por_raiz_do_produtor: discos.length,
    registos_em_disco_por_prefixo_do_email: registos_em_disco(PREFIXO).length,
  };
}

saida.veredito = (() => {
  if (FIXTURES) return saida.fixtures.veredito;
  const sem = medido.contas_sem_registo_que_as_nome_n;
  if (sem === 0) return 'P237_CADA_CONTA_TEM_REGISTO';
  return 'P237_CONTAS_SEM_REGISTO_QUE_AS_NOME';
})();
saida.o_que_prova = 'conta no banco, com timestamp completo do servidor, quantas contas da familia do produtor existem, de quanto em quanto tempo nasceram, quais caem antes/depois da conta que o registo em disco nomeia, e quantas nao sao nomeadas por nenhum registo lido';
saida.o_que_NAO_prova = 'nao prova quem apagou nem qual foi a ordem das corridas: prova que sete contas nao tem registo que as nomeie em evidence. A classe antes/dentro/depois da janela local so vale se os dois relogios baterem — `janela_local_inconsistente` e `desvio_relogios_s` dao a medida do desvio entre o relogio do produtor e o do servidor, e enquanto a conta do proprio registo cair fora da sua janela a regua que decide e a ordem no relogio do servidor, nao a janela';

writeFileSync(OUT, JSON.stringify(saida, null, 2) + '\n');
console.log('P237 modo=' + saida.modo + ' janela=' + (saida.janela_do_registo ? saida.janela_do_registo.started + '->' + saida.janela_do_registo.completed : 'de prova'));
if (medido) {
  for (const l of medido.linhas) {
    console.log('  ' + l.email.padEnd(34) + ' criado=' + l.criado + ' ' + l.classe.padEnd(16) + ' ' + l.ordem_vs_conta_do_registo.padEnd(26) + ' vs_nomeada=' + String(l.segundos_vs_conta_do_registo) + 's delta_anterior=' + String(l.segundos_para_a_anterior) + 's no_registo=' + l.nome_no_registo);
  }
  console.log('  classes=' + JSON.stringify(medido.histograma_por_classe) + ' ordem=' + JSON.stringify(medido.histograma_por_ordem));
  console.log('  pares_na_mesma_segunda=' + medido.pares_na_mesma_segunda + ' intervalos_s=' + JSON.stringify(medido.intervalos_s) + ' min=' + medido.minimo_intervalo_s + ' max=' + medido.maximo_intervalo_s);
  console.log('  desvio_relogios_s=' + medido.desvio_relogios_s + ' janela_local_inconsistente=' + medido.janela_local_inconsistente);
  console.log('  contas_sem_registo_que_as_nome=' + medido.contas_sem_registo_que_as_nome_n + ' contas_nomeadas_por_um_registo=' + medido.contas_nomeadas_por_um_registo);
  console.log('  sem_registo=' + (medido.contas_sem_registo_que_as_nome.join(',') || 'nenhuma'));
  console.log('  no_banco=' + saida.contas_no_banco + ' ' + JSON.stringify(saida.registos_no_banco_vs_em_disco));
}
console.log(saida.fixtures.veredito + ' falhas=' + saida.fixtures.falhas.length);
console.log(saida.veredito + ' · registo ' + OUT);
