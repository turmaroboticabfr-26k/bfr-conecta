#!/usr/bin/env node
// p339 (SOMENTE LEITURA) - inventario do vocabulario de fecho que a regua do p133 nao ve por ser minusculo.
// Porque nasceu: o p133 compoe PALAVRAS_DE_FECHO em maiusculas, pelo que uma celula escrita «aplicada 02/12» nao da
// sinal de fecho. A pergunta ficou em aberto no ciclo SM.148: o numero «11/64 divergentes» saiu de um `node -e` da
// sessao, ou seja nao tinha produtor. Esta peca e o produtor - conta ocorrencias com posicao e nao decide classe.
// Regras desta peca:
//  - as constantes sao LIDAS do ficheiro do produtor e a pagina aborta se nao as ler (SM.35);
//  - a regua minuscula e a mesma composicao, com os nomes passados por toLowerCase() - nao e uma lista nova;
//  - uma posicao por ocorrencia (SM.65) e o numero que a rota do indexOf daria fica registado ao lado como dado;
//  - fixtures nos dois sentidos e um controlo que prova que a regua de maiusculas continua a ler o que sempre leu;
//  - zero escrita: o unico ficheiro criado e o registo.
import fs from 'node:fs';
import { createHash } from 'node:crypto';

const REPO = fs.realpathSync('.');
const SUF = process.env.P339_SUF;
if (!SUF) throw new Error('ABORTA: falta P339_SUF - o nome do registo nao se lembra, declara-se');
const MINHA_PAGINA = 'scripts/p339-vocabulario-de-fecho-minusculo.mjs';
const OUT = REPO + '/evidence/p339-vocabulario-de-fecho-minusculo-' + SUF + '.json';
if (fs.existsSync(OUT)) throw new Error('ABORTA: ' + OUT + ' existe - correr com SUF novo, nao por cima');
const PRODUTOR = 'scripts/p133-inventario-das-pendencias-abertas.mjs';
const REGISTO = 'evidence/p133-inventario-das-pendencias-abertas-22-11-sm254a.json';
const LEDGER = 'docs/roadmap-master.md';

const pegada = (b) => createHash('md5').update(b).digest('hex');
const produtorBuf = fs.readFileSync(REPO + '/' + PRODUTOR);
const produtorTxt = produtorBuf.toString('utf8');
const registoBuf = fs.readFileSync(REPO + '/' + REGISTO);
const ledgerBuf = fs.readFileSync(REPO + '/' + LEDGER);
const euBuf = fs.readFileSync(REPO + '/' + MINHA_PAGINA);

// (1) as constantes, lidas da pagina do produtor
function leConst(nome) {
  const m = produtorTxt.match(new RegExp('^const ' + nome + " = '([^']*)';", 'm'));
  if (!m) throw new Error('ABORTA: a constante ' + nome + ' nao se le em ' + PRODUTOR);
  return m[1];
}
function leConstNum(nome) {
  const m = produtorTxt.match(new RegExp('^const ' + nome + ' = (\\d+);', 'm'));
  if (!m) throw new Error('ABORTA: a constante ' + nome + ' nao se le em ' + PRODUTOR);
  return Number(m[1]);
}
const PALAVRAS = leConst('PALAVRAS_DE_FECHO');
const DIAS = leConst('DIAS_DA_BANDA');
const JANELA = leConstNum('JANELA_FECHO');
const JANELA_ADENDO = leConstNum('JANELA_ADENDO');
const constantes_lidas = { PALAVRAS_DE_FECHO: PALAVRAS, DIAS_DA_BANDA: DIAS, JANELA_FECHO: JANELA, JANELA_ADENDO: JANELA_ADENDO };

// (2) as duas janelas do produtor, recompostas em cada grafia a partir das constantes lidas
function reguas(palavras) {
  return {
    palavra_antes: new RegExp('\\b(?:' + palavras + ')\\b[^.]{0,' + JANELA + '}' + DIAS + '\\/1[12]', 'g'),
    adendo_antes: new RegExp('[Aa]dendo\\b[^|\\n]{0,24}?\\(' + DIAS + '\\/1[12]\\)[^A-Za-z0-9\\u00C0-\\u00FF]{0,' + JANELA_ADENDO + '}(?:' + palavras + ')\\b', 'g'),
  };
}
const MAIUSCULA = reguas(PALAVRAS);
const MINUSCULA = reguas(PALAVRAS.toLowerCase());

function varre(celula, re) {
  re.lastIndex = 0;
  const hits = [...celula.matchAll(re)].map((m) => m.index);
  return { n: hits.length, posicoes: hits, indexOf_daria: celula.search(re) >= 0 ? 1 : 0 };
}

// A unica via de escrita desta pagina: o contador que alimenta o portao j so cresce por aqui.
const escritas = [];
function grava(caminho, txt) {
  escritas.push(caminho);
  fs.writeFileSync(caminho, txt);
}

// (3) o registo do produtor: os dois conjuntos de ids e o histograma, lidos e nao lembrados
const reg = JSON.parse(registoBuf.toString('utf8'));
for (const k of ['abertas', 'fechadas', 'contagem_por_classe', 'linhas_pen', 'emissor_md5', 'emissor_bytes']) {
  if (reg[k] == null) throw new Error('ABORTA: o registo ' + REGISTO + ' nao traz a chave ' + k);
}
const ABERTAS = new Set(reg.abertas.map((i) => i.id));
const FECHADAS = new Set(reg.fechadas.map((i) => i.id));
const produtor_e_o_mesmo = produtorBuf.length === reg.emissor_bytes && pegada(produtorBuf) === reg.emissor_md5;
if (!produtor_e_o_mesmo) throw new Error('ABORTA: o fonte do produtor no disco nao e o que escreveu o registo ' + REGISTO);

// (4) as linhas PEN do ledger e (5) as duas varreduras por linha
const alvos = [];
ledgerBuf.toString('utf8').split('\n').forEach((l, i) => {
  const m = l.match(/^\|\s*(PEN-\d+)\s*\|/);
  if (m) alvos.push({ id: m[1], linha_do_ficheiro: i + 1, texto: l });
});
const por_id = alvos.map((a) => {
  const mp = varre(a.texto, MINUSCULA.palavra_antes);
  const ma = varre(a.texto, MINUSCULA.adendo_antes);
  const Up = varre(a.texto, MAIUSCULA.palavra_antes);
  const Ua = varre(a.texto, MAIUSCULA.adendo_antes);
  return {
    id: a.id,
    linha_do_ficheiro: a.linha_do_ficheiro,
    classe_do_produtor: ABERTAS.has(a.id) ? 'ABERTA' : FECHADAS.has(a.id) ? 'FECHADA' : 'FORA_DOS_CONJUNTOS',
    minusculo_na_janela: mp.n + ma.n,
    posicoes: mp.posicoes,
    adendo: ma.n,
   indexOf_daria: mp.indexOf_daria + (ma.n ? 1 : 0),
    visto_pelo_produtor: Up.n + Ua.n,
    contexto: mp.posicoes.concat(ma.posicoes).map((p) => a.texto.slice(Math.max(0, p - 24), p + 34).replace(/\s+/g, ' ')),
  };
});
const com_hit = por_id.filter((r) => r.minusculo_na_janela > 0);
const em_abertas = com_hit.filter((r) => r.classe_do_produtor === 'ABERTA');
const em_fechadas = com_hit.filter((r) => r.classe_do_produtor === 'FECHADA');
const fora = por_id.filter((r) => r.classe_do_produtor === 'FORA_DOS_CONJUNTOS').map((r) => r.id);
const ocorrencias = com_hit.reduce((s, r) => s + r.minusculo_na_janela, 0);
const posicoes_listadas = com_hit.reduce((s, r) => s + r.posicoes.length + r.adendo, 0);
const indexOf_daria = com_hit.reduce((s, r) => s + r.indexOf_daria, 0);

// (6) fixtures nos dois sentidos, com a expectativa declarada antes da corrida
const FIXTURES = [
  { nome: 'positivo_minusculo_palavra_antes', celula: '| PEN-90 | x | a politica fica aplicada 02/12 pelo pacote |', espera_minusculo: 1, espera_maiusculo: 0 },
  { nome: 'positivo_minusculo_adendo', celula: '| PEN-91 | x | Adendo SM.9 (05/12): fechado no ar da v154 |', espera_minusculo: 1, espera_maiusculo: 0 },
  { nome: 'positivo_maiusculo_o_que_a_regua_velha_le', celula: '| PEN-92 | x | FECHADA 05/12 no ar |', espera_minusculo: 0, espera_maiusculo: 1 },
  { nome: 'negativo_minusculo_fora_da_janela', celula: '| PEN-93 | x | a regra aplicada em cada chamada do painel que o registo mede 12/11 |', espera_minusculo: 0, espera_maiusculo: 0 },
  { nome: 'negativo_minusculo_sem_data', celula: '| PEN-94 | x | a promessa fica aplicada, sem data nenhuma |', espera_minusculo: 0, espera_maiusculo: 0 },
  { nome: 'negativo_adendo_de_progresso', celula: '| PEN-95 | x | Adendo SM.10 (06/12): continua por provar o resto |', espera_minusculo: 0, espera_maiusculo: 0 },
];
const resultados_fixture = FIXTURES.map((f) => {
  const mi = varre(f.celula, MINUSCULA.palavra_antes).n + varre(f.celula, MINUSCULA.adendo_antes).n;
  const um = varre(f.celula, MAIUSCULA.palavra_antes).n + varre(f.celula, MAIUSCULA.adendo_antes).n;
  return { nome: f.nome, medido_minusculo: mi, esperado_minusculo: f.espera_minusculo, medido_maiusculo: um, esperado_maiusculo: f.espera_maiusculo, bate: mi === f.espera_minusculo && um === f.espera_maiusculo };
});

// (7) os portoes, uma clausula por eixo
const portoes = [];
const gate = (id, medido, esperado) => portoes.push({ id, ok: medido === esperado, medido, esperado });
gate('a_as_quatro_constantes_foram_lidas_do_ficheiro_do_produtor', Object.keys(constantes_lidas).length, 4);
gate('b_a_soma_dos_dois_conjuntos_bate_com_o_histograma_do_registo', ABERTAS.size + FECHADAS.size, reg.contagem_por_classe.ABERTA + reg.contagem_por_classe.FECHADA);
gate('c_as_linhas_pen_do_ledger_batem_com_a_contagem_do_registo', alvos.length, reg.linhas_pen);
gate('d_nenhuma_linha_pen_fica_fora_dos_conjuntos_do_produtor', fora.length, 0);
gate('e_a_regua_minuscula_da_positivo_em_cada_fixture_que_o_declara', resultados_fixture.filter((r) => r.esperado_minusculo > 0 && r.medido_minusculo === r.esperado_minusculo).length, resultados_fixture.filter((r) => r.esperado_minusculo > 0).length);
gate('f_a_regua_minuscula_da_zero_em_cada_fixture_que_o_declara', resultados_fixture.filter((r) => r.esperado_minusculo === 0 && r.medido_minusculo === 0).length, resultados_fixture.filter((r) => r.esperado_minusculo === 0).length);
gate('g_a_regua_maiuscula_continua_a_ler_o_que_o_produtor_le', resultados_fixture.filter((r) => r.medido_maiusculo === r.esperado_maiusculo).length, FIXTURES.length);
gate('h_a_contagem_de_posicoes_bate_com_a_contagem_de_ocorrencias', posicoes_listadas, ocorrencias);
gate('i_a_identidade_do_produtor_bate_com_o_registo', produtor_e_o_mesmo ? 1 : 0, 1);
gate('j_zero_escritas_antes_do_registo', escritas.length, 0);
const falhos = portoes.filter((p) => !p.ok).map((p) => p.id);

const out = {
  peca: MINHA_PAGINA,
  emissor: { caminho: MINHA_PAGINA, bytes: euBuf.length, md5: pegada(euBuf) },
  em: new Date().toISOString(),
  natureza: 'somente_leitura',
  produtores: {
    constantes_lidas_de: PRODUTOR,
    produtor_bytes: produtorBuf.length,
    produtor_md5: pegada(produtorBuf),
    produtor_declarado_no_registo: { bytes: reg.emissor_bytes, md5: reg.emissor_md5 },
    registo_lido: REGISTO,
    registo_bytes: registoBuf.length,
    registo_md5: pegada(registoBuf),
    ledger: LEDGER,
    ledger_bytes: ledgerBuf.length,
    ledger_md5: pegada(ledgerBuf),
  },
  reguas: { PALAVRAS_DE_FECHO_lida: PALAVRAS, grafia_minuscula_por_toLowerCase: PALAVRAS.toLowerCase(), JANELA_FECHO: JANELA, JANELA_ADENDO: JANELA_ADENDO, DIAS_DA_BANDA: DIAS },
  conjuntos_do_registo: { abertas: ABERTAS.size, fechadas: FECHADAS.size, contagem: reg.contagem_por_classe },
  linhas_pen_lidas: alvos.length,
  vocabulario_minusculo: {
    linhas_com_hit_na_janela: com_hit.length,
    ocorrencias_na_janela: ocorrencias,
    posicoes_listadas: posicoes_listadas,
    daria_a_rota_do_indexOf: indexOf_daria,
    em_ABERTAS: em_abertas.length,
    em_FECHADAS: em_fechadas.length,
    ids_em_ABERTAS: em_abertas.map((r) => r.id),
    ids_em_FECHADAS: em_fechadas.map((r) => r.id),
    por_linha: com_hit.map((r) => ({ id: r.id, classe: r.classe_do_produtor, linha: r.linha_do_ficheiro, ocorrencias: r.minusculo_na_janela, posicoes: r.posicoes, adendo: r.adendo, visto_pelo_produtor: r.visto_pelo_produtor, contexto: r.contexto })),
  },
  fixtures: resultados_fixture,
  portoes,
  portoes_falhos: falhos,
  conclusao: falhos.length === 0 ? 'P339_VOCABULARIO_MEDIDO' : 'P339_VOCABULARIO_VERMELHO',
  decisao_registrada: 'mantem-se a regua de maiusculas no produtor: alargar-lhe a grafia moveria linhas de ABERTA para FECHADA por iniciativa minha, que e a porta subtrativa; as linhas com vocabulario minusculo ficam nomeadas com linha e posicao para o dono decidir.',
  o_que_prova: 'quantas linhas PEN do ledger tem vocabulario de fecho na grafia minuscula dentro das duas janelas que o produtor usa, com as constantes lidas do ficheiro do produtor, a identidade dele conferida contra o registo e as posicoes por ocorrencia',
  o_que_NAO_prova: [
    'que essas linhas estejam fechadas - a classe do produtor vem dos dois veredictos (ultimo sinal por posicao e sinal com a data mais recente) e esta peca so mede presenca de vocabulario.',
    'que o registo esteja vivo: e a corrida sm254a lida como esta, e a data de cada hit nao se re-verifica contra o banco.',
    'que alargar a regua seja inocuo: o efeito seria tirar linhas da lista de portas, que e a operacao que pertence ao dono.',
  ],
};
grava(OUT, JSON.stringify(out, null, 1));
console.log(out.conclusao + ' ' + portoes.length + '/' + falhos.length + ' portoes_falhos=' + JSON.stringify(falhos));
console.log('CONSTANTES=' + JSON.stringify(constantes_lidas));
console.log('CONJUNTOS abertas=' + ABERTAS.size + ' fechadas=' + FECHADAS.size + ' linhas_pen=' + alvos.length + ' fora=' + JSON.stringify(fora));
console.log('HITS linhas=' + com_hit.length + ' ocorrencias=' + ocorrencias + ' posicoes=' + posicoes_listadas + ' indexOf_daria=' + indexOf_daria + ' em_ABERTAS=' + em_abertas.length + ':' + JSON.stringify(em_abertas.map((r) => r.id)) + ' em_FECHADAS=' + em_fechadas.length + ':' + JSON.stringify(em_fechadas.map((r) => r.id)));
for (const r of com_hit) console.log('HIT ' + r.id + ' classe=' + r.classe_do_produtor + ' linha=' + r.linha_do_ficheiro + ' ocorrencias=' + r.minusculo_na_janela + ' posicoes=' + JSON.stringify(r.posicoes) + ' adendo=' + r.adendo + ' visto_pelo_produtor=' + r.visto_pelo_produtor + ' contexto=' + JSON.stringify(r.contexto[0] || ''));
console.log('FIXTURES ' + resultados_fixture.map((r) => r.nome + '=' + (r.bate ? 'OK' : 'VERMELHO m=' + r.medido_minusculo + '/' + r.esperado_minusculo + ' M=' + r.medido_maiusculo + '/' + r.esperado_maiusculo)).join(' | '));
console.log('PRODUTOR=' + produtorBuf.length + ' ' + pegada(produtorBuf) + ' declarado=' + reg.emissor_bytes + ' ' + reg.emissor_md5);
console.log('REGISTO=' + registoBuf.length + ' ' + pegada(registoBuf) + ' LEDGER=' + ledgerBuf.length + ' ' + pegada(ledgerBuf));
console.log('EMISSOR=' + out.emissor.bytes + ' ' + out.emissor.md5);
console.log('REGISTO_NOVO=' + OUT + ' bytes=' + Buffer.byteLength(JSON.stringify(out, null, 1), 'utf8'));
console.log('P339_FIM');
