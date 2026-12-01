// P263 -- LEITURA. O estado das pecas de DDL ja aplicadas, lido dos proprios registos do aplicador.
//
// porque: a porta de DDL foi apresentada como «20 linhas, a nomear a peca», e a face «ja aplicada» so estava
// medida como sinal no nome do ficheiro (`scripts/p226-diferenca-do-grupo-ddl.mjs`, cujo `o_que_NAO_prova`
// diz isso mesmo). Esta peca nao re-dactilografa a lista das sete linhas: le o id de cada registo e a tabela
// do aplicador, e confronta as duas rotas. Tampouco consulta o banco -- o que prova e que existe um registo
// com o id, o que ele declara e se a pegada do SQL que ele nomea bate com o disco.
//
// Regras lidas dos produtores: a regex da tabela `PECAS` e extraida do fonte do p226 e a peca aborta se nao a
// le. Nada escreve no banco; so escreve o seu registo em `evidence/`.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const REPO = path.resolve(fileURLToPath(import.meta.url), '..', '..');
const SUFIXO = process.env.P263_SUF;
if (!SUFIXO) {
  console.error('ABORTA: uso: P263_SUF=<sufixo> node scripts/p263-estado-das-pecas-de-ddl-ja-aplicadas.mjs <registo-p262.json> <p73-municipal-aplica-ddl.mjs>');
  process.exit(1);
}
const regArg = process.argv[2];
const aplArg = process.argv[3];
if (!regArg || !aplArg) {
  console.error('ABORTA: os dois caminhos sao argumentos obrigatorios e leem-se do disco');
  process.exit(1);
}
const REGISTO_P262 = path.resolve(regArg);
const APLICADOR = path.resolve(aplArg);
const PRODUTOR_P226 = path.join(REPO, 'scripts', 'p226-diferenca-do-grupo-ddl.mjs');
const EV = path.join(REPO, 'evidence');
const OUT = path.join(EV, 'p263-estado-das-pecas-de-ddl-ja-aplicadas-' + SUFIXO + '.json');
if (fs.existsSync(OUT)) {
  console.error('ABORTA: ' + OUT + ' existe - correr com P263_SUF=novo, nao por cima');
  process.exit(1);
}
const INSTANTE_DE_INICIO = Date.now();
const REL = (p) => path.relative(REPO, p).split(path.sep).join('/');
const pegada = (abs) => {
  const b = fs.readFileSync(abs);
  return { bytes: b.length, md5: createHash('md5').update(b).digest('hex') };
};
const fontePegada = pegada(path.join(REPO, 'scripts', 'p263-estado-das-pecas-de-ddl-ja-aplicadas.mjs'));
const p226Pegada = pegada(PRODUTOR_P226);

// A regex da tabela le-se da linha do fonte do p226 que usa `matchAll`: extraio o corpo e as flags e construo
// o RegExp a partir deles. Re-dactilografar o padrao -- mesmo com as plicas certas -- mediria a minha copia.
const fonte226 = fs.readFileSync(PRODUTOR_P226, 'utf8');
const LINHAS_226 = fonte226.split('\n').filter((l) => l.includes('matchAll'));
if (LINHAS_226.length !== 1) {
  console.error('ABORTA: esperava uma linha com matchAll no fonte do p226, li ' + LINHAS_226.length);
  process.exit(1);
}
const mRegex = LINHAS_226[0].match(/matchAll\(\s*\/([\s\S]*?)\/([a-z]*)\)/);
if (!mRegex || !mRegex[1].includes('PEN-') || !mRegex[1].includes('(')) {
  console.error('ABORTA: o corpo do regex da tabela nao foi lido da linha do p226 - esta peca nao o re-dactilagrafa');
  process.exit(1);
}
const CORPO_DA_REGEX = mRegex[1];
const FLAGS_DECLARADAS = mRegex[2];
const FLAGS_USADAS = FLAGS_DECLARADAS.includes('g') ? FLAGS_DECLARADAS : FLAGS_DECLARADAS + 'g';
const novaRegex = () => new RegExp(CORPO_DA_REGEX, FLAGS_USADAS);
const fonteApl = fs.readFileSync(APLICADOR, 'utf8');
const PECAS_DA_TABELA = [...new Set([...fonteApl.matchAll(novaRegex())].map((m) => m[1]).filter((x) => typeof x === 'string'))].sort();
if (PECAS_DA_TABELA.length === 0) {
  console.error('ABORTA: a regex lida do p226 nao casou nenhum nome no aplicador indicado - a fonte nao e a esperada');
  process.exit(1);
}
const aplPegada = pegada(APLICADOR);

const rastreados = new Set(execFileSync('git', ['ls-files', 'evidence'], { cwd: REPO, encoding: 'utf8' })
  .split('\n').filter(Boolean).map((p) => path.basename(p)));

const nomesDoDisco = fs.readdirSync(EV)
  .filter((f) => f.startsWith('p73-municipal-aplicacao-') && f.endsWith('.json'))
  .sort();
const porId = {};
const semIdLegivel = [];
// A conferencia de pegada vive fora do ciclo para que os fixtures do fim passem pelo mesmo codigo que os
// registos: uma predica escrita duas vezes mede duas coisas diferentes.
const confere = (o) => {
  if (!o || typeof o.caminho !== 'string') return { presente: false };
  const abs2 = path.isAbsolute(o.caminho) ? o.caminho : path.join(REPO, o.caminho);
  const existe = fs.existsSync(abs2);
  const noDisco = existe ? pegada(abs2) : null;
  return {
    presente: true,
    caminho: REL(abs2),
    bytes_declarados: o.bytes,
    md5_declarado: typeof o.md5 === 'string' ? o.md5.slice(0, 8) : o.md5,
    no_disco: existe ? noDisco.bytes + ':' + noDisco.md5.slice(0, 8) : null,
    bate: !!(existe && noDisco.bytes === o.bytes && noDisco.md5 === o.md5),
    existe_em_disco: existe,
  };
};
for (const f of nomesDoDisco) {
  const abs = path.join(EV, f);
  const raw = fs.readFileSync(abs, 'utf8');
  let c;
  try {
    c = JSON.parse(raw);
  } catch (e) {
    semIdLegivel.push({ ficheiro: f, erro: 'json invalido' });
    continue;
  }
  if (typeof c.peca !== 'string' || !/^PEN-\d+$/.test(c.peca)) {
    semIdLegivel.push({ ficheiro: f, erro: 'campo peca ausente ou de outra forma' });
    continue;
  }
  const sqlDe = (chave) => confere(c[chave]);
  porId[c.peca] = porId[c.peca] || [];
  porId[c.peca].push({
    ficheiro: f,
    rastreado: rastreados.has(f),
    bytes: Buffer.byteLength(raw, 'utf8'),
    mtime: fs.statSync(abs).mtime.toISOString(),
    em: c.em,
    modo: c.modo,
    aplicado: c.aplicado,
    escrito_no_banco: c.escrito_no_banco,
    veredito: c.veredito,
    ok_literal_usado: c.ok_literal_usado,
    frase_certificada: c.frase_certificada,
    frase_do_outro_modo_nao_autoriza: c.frase_do_outro_modo_nao_autoriza,
    baselines_inalteradas: c.baselines ? c.baselines.inalteradas : null,
    varredura_do_sql: c.varredura_do_sql || null,
    sequencia: Array.isArray(c.sequencia) ? c.sequencia.map((s) => s.ordem + ':' + s.modo + ':' + s.codigo + ':' + s.veredito) : null,
    candidata: sqlDe('candidata'),
    reversao: sqlDe('reversao'),
    sql_enviado: sqlDe('sql_enviado'),
  });
}

const idsDoDisco = Object.keys(porId).sort();
// Duas rotas para o mesmo conjunto: a tabela lida do fonte do aplicador e os registos escritos pelo aplicador.
const naTabelaSemRegisto = PECAS_DA_TABELA.filter((i) => !idsDoDisco.includes(i));
const comRegistoSemTabela = idsDoDisco.filter((i) => !PECAS_DA_TABELA.includes(i));
const finais = {};
const abortadas = {};
const contraditorios = [];
const pegadasFora = [];
for (const id of idsDoDisco) {
  const regs = porId[id].slice().sort((a, b) => (a.mtime < b.mtime ? -1 : 1));
  finais[id] = regs.filter((r) => r.aplicado === true);
  abortadas[id] = regs.filter((r) => r.aplicado !== true);
  for (const r of regs) {
    if (r.aplicado !== r.escrito_no_banco) contraditorios.push({ id, ficheiro: r.ficheiro, aplicado: r.aplicado, escrito_no_banco: r.escrito_no_banco });
    for (const chave of ['candidata', 'reversao', 'sql_enviado']) {
      const s = r[chave];
      if (s.presente && (!s.bate || !s.existe_em_disco)) pegadasFora.push({ id, ficheiro: r.ficheiro, campo: chave, aplicado: r.aplicado, declarado: s.bytes_declarados + ':' + String(s.md5_declarado), disco: s.no_disco });
    }
  }
}
// Duas eixos, duas predicas: o registo FINAL de uma linha tem de nomear os bytes que estao no disco agora, mas o
// registo ABORTADO pinou o SQL que ele recusou -- e o conserto desse SQL e legitimamente outro ficheiro. Uma
// regra so para as duas classes seria verde proibindo, nao medindo; aqui a derivacao de uma abortada so se aceita
// quando outro registo da mesma linha nomeia exactamente os bytes actuais.
const declaradoDe = (r, campo) => {
  const s = r[campo];
  return s && s.presente ? (s.bytes_declarados + ':' + String(s.md5_declarado)) : null;
};
const derivaExplicada = (d, regs) => regs.filter((r) => r.ficheiro !== d.ficheiro).some((r) => declaradoDe(r, d.campo) === d.disco);
const pegadasForaFinais = pegadasFora.filter((d) => d.aplicado === true);
const derivasAbortadas = pegadasFora.filter((d) => d.aplicado !== true).map((d) => ({
  id: d.id, ficheiro: d.ficheiro, campo: d.campo, declarado: d.declarado, disco: d.disco,
  explicada_por: (porId[d.id] || []).filter((r) => r.ficheiro !== d.ficheiro && declaradoDe(r, d.campo) === d.disco).map((r) => r.ficheiro),
}));
const derivasSemExplicacao = derivasAbortadas.filter((d) => d.explicada_por.length === 0).map((d) => d.id + '/' + d.campo);
const maisDeUmFinal = idsDoDisco.filter((id) => finais[id].length !== 1);
const somaPorId = idsDoDisco.reduce((s, id) => s + porId[id].length, 0);
const histograma = (chave) => {
  const out = {};
  for (const id of idsDoDisco) for (const r of porId[id]) {
    const k = String(r[chave]);
    out[k] = (out[k] || 0) + 1;
  }
  return out;
};
const gruposPorLinha = idsDoDisco.map((id) => ({
  id,
  registos: porId[id].length,
  final: finais[id].map((r) => r.ficheiro),
  abortadas: abortadas[id].map((r) => r.ficheiro),
  vereditos: porId[id].map((r) => r.veredito),
  rastreados: porId[id].map((r) => r.rastreado),
}));

// Fixtures em memoria: provam que as duas predicas novas tem positivo. Escreve-los no disco seria a peca a
// denunciar-se a si mesma (o portao do indice varre `evidence/`), por isso vivem so neste processo.
const FIX_APLICADA_COERENTE = { aplicado: true, escrito_no_banco: true };
const FIX_ABORTADA_COERENTE = { aplicado: false, escrito_no_banco: false };
const FIX_CONTRADITORIA = { aplicado: true, escrito_no_banco: false };
const polaridade = (o) => o.aplicado === o.escrito_no_banco;
// Os dois fixtures de pegada passam pelo MESMO codigo que julga os registos (`confere`), cada um com o seu
// veredicto esperado: um declara os bytes reais do disco e tem de bater, o outro declara um byte a mais e
// tem de ser denunciado. Um fixture que so confirma o que o codigo ja diz nao tem dentes.
const CAMINHO_DE_FIXTURE = 'scripts/p263-estado-das-pecas-de-ddl-ja-aplicadas.mjs';
const PEGADA_DE_FIXTURE = pegada(path.join(REPO, CAMINHO_DE_FIXTURE));
const fixtures = [
  { id: 'aplicada_coerente_passa', obtido: polaridade(FIX_APLICADA_COERENTE), esperado: true },
  { id: 'abortada_coerente_passa', obtido: polaridade(FIX_ABORTADA_COERENTE), esperado: true },
  { id: 'aplicada_sem_escrita_e_denunciada', obtido: polaridade(FIX_CONTRADITORIA), esperado: false },
  { id: 'pegada_declarada_igual_bate', obtido: confere({ caminho: CAMINHO_DE_FIXTURE, bytes: PEGADA_DE_FIXTURE.bytes, md5: PEGADA_DE_FIXTURE.md5 }).bate, esperado: true },
  { id: 'pegada_um_byte_a_mais_e_denunciada', obtido: confere({ caminho: CAMINHO_DE_FIXTURE, bytes: PEGADA_DE_FIXTURE.bytes + 1, md5: PEGADA_DE_FIXTURE.md5 }).bate, esperado: false },
  { id: 'caminho_inexistente_e_denunciado', obtido: confere({ caminho: 'scripts/p263-fixture-inexistente.sql', bytes: 1, md5: 'x' }).existe_em_disco, esperado: false },
  // Os dois fixtures da regex provam que a tabela e lida pela copia do produtor e nao por um padrao meu:
  // o primeiro so casa se o corpo extrair as plicas e o espaco opcional; o segundo exige que a falta das
  // plicas seja recusada -- um fixture que passasse com qualquer regex nao teria dentes.
  { id: 'a_regex_lida_do_p226_casa_a_tabela_de_exemplo', obtido: [..."'PEN-99': { sql: 1 },".matchAll(novaRegex())].map((m) => m[1]), esperado: ['PEN-99'] },
  { id: 'a_mesma_regex_descasa_a_forma_sem_plicas', obtido: [...'PEN-99: { sql: 1 },'.matchAll(novaRegex())].map((m) => m[1]), esperado: [] },
];
// Os dois fixtures da derivacao passam pelo mesmo `confere` e pelo mesmo `derivaExplicada` dos registos: o
// primeiro tem um registo posterior que nomeia os bytes actuais e tem de ser aceite, o segundo nao tem e tem de
// ser denunciado. Sem o segundo, o portao seria verde porque aceita tudo.
const FIX_DERIVA = { ficheiro: 'fix-abortada', campo: 'candidata', disco: PEGADA_DE_FIXTURE.bytes + ':' + PEGADA_DE_FIXTURE.md5.slice(0, 8) };
const FIX_REG_FINAL = { ficheiro: 'fix-final', candidata: confere({ caminho: CAMINHO_DE_FIXTURE, bytes: PEGADA_DE_FIXTURE.bytes, md5: PEGADA_DE_FIXTURE.md5 }) };
const FIX_REG_OUTRA = { ficheiro: 'fix-outra', candidata: confere({ caminho: CAMINHO_DE_FIXTURE, bytes: PEGADA_DE_FIXTURE.bytes + 7, md5: PEGADA_DE_FIXTURE.md5 }) };
fixtures.push(
  { id: 'a_derivacao_explicada_por_registo_posterior_passa', obtido: derivaExplicada(FIX_DERIVA, [FIX_REG_FINAL]), esperado: true },
  { id: 'a_derivacao_sem_registo_que_a_explica_e_denunciada', obtido: derivaExplicada(FIX_DERIVA, [FIX_REG_OUTRA]), esperado: false },
);
// Os dois fixtures novos dao `obtido` em lista, por isso a comparacao e por conteudo: `!==` entre arrays era
// desigualdade de referencia e o fixture nunca teria positivo.
const fixtureBate = (f) => JSON.stringify(f.obtido) === JSON.stringify(f.esperado);

const reg262 = JSON.parse(fs.readFileSync(REGISTO_P262, 'utf8'));
const grupoDDL = (reg262.por_linha || []).map((l) => l.id);
const aplicadasForaDoGrupo = idsDoDisco.filter((i) => !grupoDDL.includes(i));
const grupoComRegistoDeAplicacao = grupoDDL.filter((i) => idsDoDisco.includes(i));

// As pecas de SQL de cada linha enumeram-se no disco, e julgam-se por duas reguas: a do portao do pacote, lida
// do fonte dele, e a familia larga `-ddl-candidata.sql`. Uma candidata que o portao nao ve nao existe para ele,
// e e isso que a coluna `fora_da_regua_do_portao` deixa de ser uma impressao minha.
const PACOTE = path.join(REPO, 'scripts', 'pacote-municipal-confere-pecas.mjs');
const fontePacote = fs.readFileSync(PACOTE, 'utf8');
const iPacote = fontePacote.indexOf('const FICHEIROS_CANDIDATAS');
if (iPacote < 0) {
  console.error('ABORTA: o bloco FICHEIROS_CANDIDATAS nao foi encontrado no fonte do portao do pacote');
  process.exit(1);
}
const mFam = fontePacote.slice(iPacote, iPacote + 400).match(/\.filter\(\(n\) => \/(.*?)\/\.test\(n\)\)/);
if (!mFam) {
  console.error('ABORTA: a regua de nomes do portao do pacote nao foi lida do seu fonte - nao a re-dactilagrafo');
  process.exit(1);
}
const REGUA_DO_PORTAO = new RegExp(mFam[1]);
// A familia de candidatas tambem se le do corpo do portao: tudo o que vem depois da marca de numero de linha,
// com as plicas de escape tiradas. Digitar '-ddl-candidata.sql' aqui seria uma segunda regua minha.
const iMarca = mFam[1].lastIndexOf('\\d+');
if (iMarca < 0) {
  console.error('ABORTA: a marca de numero de linha nao foi lida do corpo da regua do portao');
  process.exit(1);
}
const SUFIXO_DO_PORTAO = mFam[1].slice(iMarca + 3).replace(/\$$/, '').replace(/\\(.)/g, '$1');
if (!SUFIXO_DO_PORTAO.startsWith('-')) {
  console.error('ABORTA: o sufixo lido do corpo nao comeca por traco, li ' + JSON.stringify(SUFIXO_DO_PORTAO));
  process.exit(1);
}
const pacotePegada = pegada(PACOTE);
const nomesSql = fs.readdirSync(path.join(REPO, 'scripts')).filter((f) => f.endsWith('.sql')).sort();
const idDoNome = (n) => { const m = n.match(/pen-?0*(\d{1,3})/i); return m ? Number(m[1]) : null; };
const numeroDaLinha = (id) => Number(id.slice(4));
const numerosDoGrupo = new Set(grupoDDL.map(numeroDaLinha));
const nomesComMarca = nomesSql.filter((n) => idDoNome(n) !== null);
const nomesComMarcaForaDoGrupo = nomesComMarca.filter((n) => !numerosDoGrupo.has(idDoNome(n)));
const pecasPorLinha = grupoDDL.map((id) => {
  const nomes = nomesSql.filter((n) => idDoNome(n) === numeroDaLinha(id));
  const candidatas = nomes.filter((n) => n.endsWith(SUFIXO_DO_PORTAO));
  return {
    id,
    com_registo_de_aplicacao: idsDoDisco.includes(id),
    total_sql: nomes.length,
    candidatas,
    candidatas_na_regua_do_portao: candidatas.filter((n) => REGUA_DO_PORTAO.test(n)),
    candidatas_fora_da_regua_do_portao: candidatas.filter((n) => !REGUA_DO_PORTAO.test(n)),
    na_regua_do_portao: nomes.filter((n) => REGUA_DO_PORTAO.test(n)),
    fora_da_regua_do_portao: nomes.filter((n) => !REGUA_DO_PORTAO.test(n)),
  };
});
const somaPelasLinhas = pecasPorLinha.reduce((s, p) => s + p.total_sql, 0);
const somaPeloGlob = nomesComMarca.filter((n) => numerosDoGrupo.has(idDoNome(n))).length;
const linhasSemNenhumSql = pecasPorLinha.filter((p) => p.total_sql === 0).map((p) => p.id);
const linhasSemNenhumaCandidata = pecasPorLinha.filter((p) => p.candidatas.length === 0).map((p) => p.id);
const linhasComCandidataForaDaRegua = pecasPorLinha.filter((p) => p.candidatas_fora_da_regua_do_portao.length > 0).map((p) => p.id);
const candidatasForaDaRegua = pecasPorLinha.flatMap((p) => p.candidatas_fora_da_regua_do_portao.map((n) => p.id + '/' + n));
const caminhoForaDaLinha = [];
for (const id of idsDoDisco) {
  for (const r of finais[id]) {
    const cam = r.candidata && r.candidata.presente ? r.candidata.caminho : null;
    if (!cam) { caminhoForaDaLinha.push(id + ':' + r.ficheiro + '=sem_caminho'); continue; }
    if (idDoNome(path.basename(cam)) !== numeroDaLinha(id)) caminhoForaDaLinha.push(id + ':' + cam);
  }
}

// Segunda rota do censo por linha: o que a CELULA pronuncia. A rota do nome julga uma convensao de batismo, e as
// pecas aplicadas em 18-24/11 nasceram antes dela -- `ah2-ddl-calendario-candidata.sql` nao traz marca de linha,
// logo e invisivel para `idDoNome` enquanto a celula o nomea por extenso. As duas rotas tem de medir e a
// divergencia fica nomeada por linha, nunca harmonizada. O corte da rota e a linha do ledger registada pelo p262,
// conferida pelo prefixo do id: se o ledger se moveu desde a corrida do p262, a peca aborta em vez de ler outra.
const CAMINHO_DO_REGISTO_P133 = reg262.registo_lido;
if (!CAMINHO_DO_REGISTO_P133) {
  console.error('ABORTA: o registo do p262 nao declara registo_lido - o caminho do p133 nao se inventa aqui');
  process.exit(1);
}
const reg133 = JSON.parse(fs.readFileSync(path.join(REPO, CAMINHO_DO_REGISTO_P133), 'utf8'));
if (!reg133.fontes || !reg133.fontes.ledger) {
  console.error('ABORTA: o registo do p133 indicado pelo p262 nao declara fontes.ledger');
  process.exit(1);
}
const LEDGER_DA_CELULA = reg133.fontes.ledger;
const linhasDoLedger = fs.readFileSync(path.join(REPO, LEDGER_DA_CELULA), 'utf8').split('\n');
const RE_CAMINHO_CITADO = /\b(?:scripts|evidence|docs|sql|tests)\/[\w.\-\/]+\.\w+/g;
const citadosNaCelula = (id) => {
  const l = (reg262.por_linha || []).find((x) => x.id === id);
  if (!l) { console.error('ABORTA: ' + id + ' nao esta no registo do p262, a linha nao pode ser lembrada'); process.exit(1); }
  const cru = linhasDoLedger[l.linha_do_ledger - 1] || '';
  if (!cru.trim().startsWith('| ' + id + ' |')) {
    console.error('ABORTA: a linha ' + l.linha_do_ledger + ' do ledger nao comeca por ' + id +
      ' - o ledger moveu-se desde a corrida do p262, re-corra o p262 antes desta leitura');
    process.exit(1);
  }
  return [...new Set(cru.match(RE_CAMINHO_CITADO) || [])];
};
const rotasPorLinha = pecasPorLinha.map((p) => {
  const citados = citadosNaCelula(p.id);
  const sql = citados.filter((c) => c.endsWith('.sql'));
  const json = citados.filter((c) => c.endsWith('.json'));
  const dentro = sql.filter((c) => idDoNome(path.basename(c)) === numeroDaLinha(p.id));
  const fora = sql.filter((c) => idDoNome(path.basename(c)) !== numeroDaLinha(p.id));
  return {
    id: p.id,
    total_citado: citados.length,
    sql_citado: sql,
    sql_no_censo_por_marca: dentro,
    sql_fora_do_censo_por_marca: fora,
    sql_citado_que_nao_existe: sql.filter((c) => !fs.existsSync(path.join(REPO, c))),
    registos_json_citados: json.length,
    registos_fora_do_glob_dos_registos_de_aplicacao: json.filter((c) => !nomesDoDisco.includes(path.basename(c))),
  };
});
const somaCitado = rotasPorLinha.reduce((s, p) => s + p.sql_citado.length, 0);
const somaDentro = rotasPorLinha.reduce((s, p) => s + p.sql_no_censo_por_marca.length, 0);
const somaFora = rotasPorLinha.reduce((s, p) => s + p.sql_fora_do_censo_por_marca.length, 0);
const sqlCitadoForaDoCenso = rotasPorLinha.flatMap((p) => p.sql_fora_do_censo_por_marca.map((c) => p.id + '/' + c));
const registosCitadosForaDoGlob = rotasPorLinha.flatMap((p) =>
  p.registos_fora_do_glob_dos_registos_de_aplicacao.map((c) => p.id + '/' + c));
const sqlCitadoEmFalta = rotasPorLinha.flatMap((p) => p.sql_citado_que_nao_existe.map((c) => p.id + '/' + c));
const rotasIguais = rotasPorLinha.filter((p) => p.sql_citado.length === p.sql_no_censo_por_marca.length).map((p) => p.id);

// Os seis fixtures da enumeracao passam pelo `idDoNome`, pela `REGUA_DO_PORTAO` e pelo `SUFIXO_DO_PORTAO` reais,
// todos lidos do fonte do portao: os dois ultimos registam a face medida deste ciclo -- o portao ve a familia
// `p7x-penNN-ddl-candidata.sql` e nao ve a das pecas novas, pelo que uma candidata escrita hoje nao existe para ele.
fixtures.push(
  { id: 'o_numero_da_linha_le-se_do_nome_da_peca', obtido: idDoNome('p258-pen08-correccao-de-portaria-ddl-candidata.sql'), esperado: 8 },
  { id: 'um_nome_sem_marca_de_linha_da_nada', obtido: idDoNome('portao-indice.mjs'), esperado: null },
  { id: 'a_regua_do_portao_ve_a_familia_que_ele_declara', obtido: REGUA_DO_PORTAO.test('p73-pen39-ddl-candidata.sql'), esperado: true },
  { id: 'a_regua_do_portao_nao_ve_a_familia_nova', obtido: REGUA_DO_PORTAO.test('p255-pen47-politicas-de-negacao-ddl-candidata.sql'), esperado: false },
  // O sufixo lido do corpo tem de reconhecer a candidata e recusar a reversao: se a extraccao apanhasse so
  // '.sql' ou ficasse vazio, todas as pecas entrariam na classe de candidata e a contagem deixaria de medir.
  { id: 'o_sufixo_lido_do_portao_reconhece_a_candidata', obtido: 'p73-pen39-ddl-candidata.sql'.endsWith(SUFIXO_DO_PORTAO), esperado: true },
  { id: 'o_sufixo_lido_do_portao_recusa_a_reversao', obtido: 'p73-pen39-ddl-reversao.sql'.endsWith(SUFIXO_DO_PORTAO), esperado: false },
);
// Os quatro fixtures da rota da celula dao positivo e negativo a cada uma das duas regras novas: o directorio e
// exigido (o nome solto nao casa), e a rota do nome ve a peca marcada mas nao ve a de calendario -- se a
// extraccao apanhasse tudo, a divergencia medida seria zero por cegueira e nao por medida.
fixtures.push(
  { id: 'a_rota_da_celula_le_o_caminho_com_directorio', obtido: 'ver scripts/zz-sem-marca-candidata.sql e mais nada'.match(new RegExp(RE_CAMINHO_CITADO.source, 'g')), esperado: ['scripts/zz-sem-marca-candidata.sql'] },
  { id: 'a_rota_da_celula_recusa_o_nome_solto', obtido: 'ver zz-sem-marca-candidata.sql e mais nada'.match(new RegExp(RE_CAMINHO_CITADO.source, 'g')), esperado: null },
  { id: 'a_rota_da_celula_ve_a_candidata_e_a_reversao_juntas', obtido: ('scripts/ah2-ddl-calendario-candidata.sql e scripts/ae2-vistas-reversao-16-11.sql').match(new RegExp(RE_CAMINHO_CITADO.source, 'g')).length, esperado: 2 },
  { id: 'a_rota_do_nome_ve_a_peca_marcada_e_na_ve_a_de_calendario', obtido: [idDoNome('p73-pen29-ddl-candidata.sql') === numeroDaLinha('PEN-29'), idDoNome('ah2-ddl-calendario-candidata.sql') === numeroDaLinha('PEN-29')], esperado: [true, false] },
);
const fixtureQueFalha = fixtures.filter((f) => !fixtureBate(f)).map((f) => f.id);

const portoes = [];
const g = (nome, ob, esp) => portoes.push({ nome, obtido: ob, esperado: esp, ok: JSON.stringify(ob) === JSON.stringify(esp) });
g('a_regex_da_tabela_e_lida_do_fonte_do_p226', [PECAS_DA_TABELA.length > 0, FLAGS_DECLARADAS], [true, 'g']);
g('o_grupo_vem_do_registo_do_p262', [grupoDDL.length > 0, (reg262.por_linha || []).length === reg262.tamanho_do_grupo], [true, true]);
g('os_fixtures_disparam', fixtureQueFalha, []);
g('o_agrupamento_por_id_nao_perde_registo', [somaPorId], [nomesDoDisco.length - semIdLegivel.length]);
g('nenhum_registo_fica_sem_id_legivel', semIdLegivel, []);
g('cada_linha_aplicada_tem_um_so_registo_final', maisDeUmFinal, []);
g('nenhuma_pola_de_escrita_contradiz_o_aplicado', contraditorios, []);
g('a_pegada_do_sql_de_cada_registo_final_bate_com_o_disco', pegadasForaFinais.map((d) => d.id + '/' + d.campo), []);
g('a_derivacao_dum_sql_abortado_tem_registo_final_que_a_explica', derivasSemExplicacao, []);
g('o_aplicador_nao_tem_peca_aplicada_fora_da_sua_tabela', comRegistoSemTabela, []);
const naoRastreados = idsDoDisco.flatMap((id) => porId[id].filter((r) => !r.rastreado).map((r) => r.ficheiro));
g('os_registos_apontados_vivem_no_indice', naoRastreados, []);
const semBaseline = idsDoDisco.flatMap((id) => porId[id].filter((r) => r.baselines_inalteradas !== true).map((r) => id + '/' + r.ficheiro));
g('toda_a_aplicacao_declarada_tem_baseline_inalterada', semBaseline, []);
const tocadosAntes = fs.readdirSync(EV)
  .filter((f) => fs.statSync(path.join(EV, f)).mtimeMs >= INSTANTE_DE_INICIO)
  .filter((f) => REL(path.join(EV, f)) !== REL(OUT));
g('o_censo_do_sql_parte_sem_sobra', [somaPelasLinhas, somaPelasLinhas + nomesComMarcaForaDoGrupo.length], [somaPeloGlob, nomesComMarca.length]);
g('o_caminho_de_candidata_de_cada_registo_final_pertence_a_linha_que_o_declara', caminhoForaDaLinha, []);
g('toda_a_linha_com_registo_de_aplicacao_e_vista_pelo_portao_do_pacote',
  pecasPorLinha.filter((p) => p.com_registo_de_aplicacao && p.candidatas_na_regua_do_portao.length === 0).map((p) => p.id), []);
g('a_peca_nao_tocou_nada_antes_do_seu_registo', tocadosAntes, []);
// Os dois portoes da rota da celula tem positivo nos dois sentidos: uma celula que citasse uma peca apagada
// rebate alto, e uma particao que perdesse ou duplicasse um nome deixa de bater. A DIVERGENCIA entre as rotas
// nao e portao -- e a medida desta peca e vive em `rotas_que_batem`; exigir igualdade proibiria a classe
// legitima da peca anterior a convensao de batismo (o §SM.33 nomeou essa face).
g('todo_o_sql_citado_por_uma_celula_existe_no_disco', sqlCitadoEmFalta, []);
g('o_sql_citado_parte_entre_a_rota_do_nome_e_a_cegueira_dele', [somaDentro + somaFora, somaCitado], [somaCitado, somaCitado]);

const verif = {
  sufixo: SUFIXO,
  em: new Date().toISOString(),
  peca: REL(path.resolve(process.argv[1])),
  emissor_bytes: fontePegada.bytes,
  emissor_md5: fontePegada.md5,
  produtores_lidos: { p226: { caminho: REL(PRODUTOR_P226), ...p226Pegada }, aplicador: { caminho: REL(APLICADOR), ...aplPegada }, p262: { caminho: REL(REGISTO_P262), ...pegada(REGISTO_P262) }, pacote: { caminho: REL(PACOTE), ...pacotePegada }, p133: { caminho: CAMINHO_DO_REGISTO_P133, ...pegada(path.join(REPO, CAMINHO_DO_REGISTO_P133)) }, ledger: { caminho: LEDGER_DA_CELULA, ...pegada(path.join(REPO, LEDGER_DA_CELULA)) } },
  regua_de_nomes_lida_do_portao: { literal: mFam[0], corpo: mFam[1] },
  linha_do_p226_com_match_all: LINHAS_226[0].trim(),
  regex_da_tabela_lida_do_p226: { corpo: CORPO_DA_REGEX, flags_declaradas: FLAGS_DECLARADAS, flags_usadas: FLAGS_USADAS },
  pecas_da_tabela: PECAS_DA_TABELA,
  ids_com_registo: idsDoDisco,
  na_tabela_sem_registo: naTabelaSemRegisto,
  com_registo_sem_tabela: comRegistoSemTabela,
  grupo_ddl_do_p262: { total: grupoDDL.length, com_registo_de_aplicacao: grupoComRegistoDeAplicacao, sem_registo: grupoDDL.filter((i) => !idsDoDisco.includes(i)) },
  aplicadas_fora_do_grupo_ddl: aplicadasForaDoGrupo,
  pecas_de_sql_por_linha: pecasPorLinha,
  censo_de_sql: {
    nomes_sql_no_scripts: nomesSql.length,
    nomes_com_marca_de_linha: nomesComMarca.length,
    soma_pelas_linhas: somaPelasLinhas,
    soma_pelo_glob: somaPeloGlob,
    nomes_com_marca_fora_do_grupo: nomesComMarcaForaDoGrupo,
    sufixo_lido_do_portao: SUFIXO_DO_PORTAO,
  },
  linhas_sem_nenhum_sql: linhasSemNenhumSql,
  linhas_sem_nenhuma_candidata: linhasSemNenhumaCandidata,
  linhas_com_candidata_fora_da_regua_do_portao: linhasComCandidataForaDaRegua,
  candidatas_fora_da_regua_do_portao: candidatasForaDaRegua,
  caminhos_de_candidata_fora_da_linha: caminhoForaDaLinha,
  rota_da_celula: {
    registo_do_p133_lido: CAMINHO_DO_REGISTO_P133,
    ledger_lido: LEDGER_DA_CELULA,
    regex_citada: RE_CAMINHO_CITADO.source,
    linhas_na_rota: rotasPorLinha.length,
    soma_sql_citado: somaCitado,
    soma_dentro_da_rota_do_nome: somaDentro,
    soma_fora_da_rota_do_nome: somaFora,
    rotas_que_batem_por_linha: rotasIguais,
    por_linha: rotasPorLinha,
  },
  sql_citado_fora_da_rota_do_nome: sqlCitadoForaDoCenso,
  registos_citados_fora_do_glob_dos_registos: registosCitadosForaDoGlob,
  sql_citado_em_falta_no_disco: sqlCitadoEmFalta,
  por_linha: gruposPorLinha,
  detalhe: porId,
  histograma_aplicado: histograma('aplicado'),
  histograma_veredito: histograma('veredito'),
  contraditos_de_polaridade: contraditorios,
  divergencias_de_pegada: pegadasFora,
  pegadas_fora_de_registos_finais: pegadasForaFinais.map((d) => d.id + '/' + d.campo),
  derivas_de_registos_abortados: derivasAbortadas,
  derivas_sem_explicacao: derivasSemExplicacao,
  linhas_com_mais_de_um_final: maisDeUmFinal,
  fixtures,
  portoes,
  consulta_ao_banco: 0,
  escrita_no_banco: 0,
  chamadas_de_escrita_no_banco: 0,
  o_que_prova: 'que cada registo de aplicacao existe no disco e esta no indice, qual o id que ele declara, se cada linha tem um so registo final, se o campo de escrita bate com o campo de aplicacao, se os bytes e o digesto do SQL nomeados pelo registo FINAL sao os do ficheiro actual, e se a divergencia dum registo abortado tem um registo posterior da mesma linha que nomeia os bytes actuais. A tabela de pecas vem do regex lido da linha do p226, nao duma copia digitada aqui. Nomeia ainda, por enumeração do disco e pela regua de nomes lida do fonte do portao do pacote, quantas pecas de SQL cada linha do grupo tem, quais o portao nao ve e se o caminho de candidata de cada registo final pertence a linha que o declara. A segunda rota, lida da celula do ledger, diz que caminhos de SQL e de registo cada linha pronuncia por si, quais existem no disco e quais a rota do nome nao ve -- e a cifra do censo por batismo fica assim confrontada com a palavra da celula.',
  o_que_NAO_prova: 'o estado do banco: um registo com `aplicado: true` prova que o aplicador escreveu e conferiu no instante em que correu, nao que o objecto ainda la esteja. Tampouco prova que a linha esta fechada nem que o DDL era o que a celula pedia. A enumeração de nomes prova que a peca existe no disco e se o portao do pacote a ve, nao que ela seja o objecto que a celula exige. A rota da celula le caminhos PRONUNCIADOS na linha: uma peca aplicada sem que a celula a nomeie fica fora dela, e um registo de aplicacao fora da familia `p73-municipal-aplicacao-*` nao entra em `ids_com_registo` -- e por isso que as duas rotas podem divergir sem que nenhuma minta.',
};

fs.writeFileSync(OUT, JSON.stringify(verif, null, 2) + '\n');
const falhas = portoes.filter((p) => !p.ok).length;
console.log((falhas ? 'P263_ESTADO_VERMELHO ' : 'P263_ESTADO_MEDIDO ') + portoes.length + '/' + falhas +
  ' · tabela=' + PECAS_DA_TABELA.length + ' · ids_com_registo=' + idsDoDisco.length + ' · registos=' + nomesDoDisco.length);
console.log('NA_TABELA_SEM_REGISTO ' + JSON.stringify(naTabelaSemRegisto));
console.log('COM_REGISTO_SEM_TABELA ' + JSON.stringify(comRegistoSemTabela));
console.log('GRUPO_DDL ' + JSON.stringify(verif.grupo_ddl_do_p262));
console.log('FORA_DO_GRUPO ' + JSON.stringify(aplicadasForaDoGrupo));
console.log('REGUA_DO_PORTAO_LIDA corpo=' + JSON.stringify(mFam[1]) + ' sufixo=' + JSON.stringify(SUFIXO_DO_PORTAO));
console.log('CENSO_SQL ' + JSON.stringify(verif.censo_de_sql));
console.log('PECAS_POR_LINHA ' + pecasPorLinha.map((p) => p.id + '=sql:' + p.total_sql + ' cand:' + p.candidatas.length + ' cand_na_regua:' + p.candidatas_na_regua_do_portao.length + ' registo:' + (p.com_registo_de_aplicacao ? 1 : 0)).join(' '));
console.log('CANDIDATAS_FORA_DA_REGUA_DO_PORTAO ' + JSON.stringify(candidatasForaDaRegua));
console.log('FORA_DA_REGUA_PELA_LINHA ' + JSON.stringify(linhasComCandidataForaDaRegua));
console.log('LINHAS_SEM_NENHUM_SQL ' + JSON.stringify(linhasSemNenhumSql));
console.log('LINHAS_SEM_NENHUMA_CANDIDATA ' + JSON.stringify(linhasSemNenhumaCandidata));
console.log('CAMINHOS_FORA_DA_LINHA ' + JSON.stringify(caminhoForaDaLinha));
console.log('ROTA_DA_CELULA ledger=' + LEDGER_DA_CELULA + ' linhas=' + rotasPorLinha.length +
  ' sql_citado=' + somaCitado + ' dentro_da_rota_do_nome=' + somaDentro + ' fora=' + somaFora);
console.log('ROTAS_QUE_BATEM ' + JSON.stringify(rotasIguais));
console.log('SQL_CITADO_FORA_DA_ROTA_DO_NOME ' + JSON.stringify(sqlCitadoForaDoCenso));
console.log('REGISTOS_CITADOS_FORA_DO_GLOB ' + JSON.stringify(registosCitadosForaDoGlob));
console.log('SQL_CITADO_EM_FALTA ' + JSON.stringify(sqlCitadoEmFalta));
for (const p of rotasPorLinha) {
  console.log('ROTA ' + p.id + ' citados=' + p.total_citado + ' sql=' + p.sql_citado.length +
    ' json=' + p.registos_json_citados + ' sql_fora=' + JSON.stringify(p.sql_fora_do_censo_por_marca) +
    ' json_fora=' + p.registos_fora_do_glob_dos_registos_de_aplicacao.length);
}
for (const l of gruposPorLinha) {
  console.log('LINHA ' + l.id + ' registos=' + l.registos + ' final=' + JSON.stringify(l.final) + ' abortadas=' + JSON.stringify(l.abortadas) +
    ' vereditos=' + JSON.stringify(l.vereditos) + ' rastreados=' + JSON.stringify(l.rastreados));
}
console.log('HISTOGRAMA_APLICADO ' + JSON.stringify(verif.histograma_aplicado));
console.log('HISTOGRAMA_VEREDITO ' + JSON.stringify(verif.histograma_veredito));
console.log('PEGADAS_FORA ' + JSON.stringify(pegadasFora.map((p) => p.id + '/' + p.campo)));
console.log('PEGADAS_FORA_FINAIS ' + JSON.stringify(verif.pegadas_fora_de_registos_finais));
console.log('DERIVAS_ABORTADAS ' + JSON.stringify(derivasAbortadas.map((d) => d.id + '/' + d.campo + ' explicada_por=' + d.explicada_por.length)));
console.log('DERIVAS_SEM_EXPLICACAO ' + JSON.stringify(derivasSemExplicacao));
console.log('CONTRADITOS ' + JSON.stringify(contraditorios.map((p) => p.id)));
console.log('REGEX_LIDA_DO_P226 corpo=' + JSON.stringify(CORPO_DA_REGEX) + ' flags_declaradas=' + JSON.stringify(FLAGS_DECLARADAS) + ' flags_usadas=' + JSON.stringify(FLAGS_USADAS));
console.log('FIXTURES ' + fixtures.map((f) => f.id + '=' + (fixtureBate(f) ? 'ok' : 'FALHA:' + JSON.stringify(f.obtido))).join(' '));
for (const p of portoes) if (!p.ok) console.log('VERMELHO ' + p.nome + ' obtido=' + JSON.stringify(p.obtido).slice(0, 300) + ' esperado=' + JSON.stringify(p.esperado).slice(0, 120));
console.log('emissor=' + verif.emissor_bytes + ':' + verif.emissor_md5.slice(0, 8) + ' · registo=' + REL(OUT));
process.exit(falhas ? 1 : 0);
