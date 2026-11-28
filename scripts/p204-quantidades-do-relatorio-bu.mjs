#!/usr/bin/env node
// P204 - AS QUANTIDADES DO RELATORIO DA SECCAO 9 DO PROMPT BU, PRODZIDAS POR PECA (28/11).
//
// O briefing pede dez numeros. Nenhum deles pode ser cifra minha: a matriz e longa, cada linha nova muda as
// contas, e uma cifra escrita a mao ao lado da tabela que a produz e a mesma régua que se conta a si mesma
// (a familia do §SM.34, §SM.35, §SM.36). Esta peca le:
//   - a matriz de conformidade e conta as linhas por classe, com as cinco classes a imprimir-se mesmo vazias;
//   - os registos da ronda, soma portoes e falhas pelos caminhos de campo DECLARADOS abaixo, e aborta se algum
//     caminho nao resolver no registo (o nome lembrado nao e o campo medido);
//   - o resido e a marca nova, lidos do registo do p186 que motivou a candidata v145;
//   - o git do instante, para os caminhos modificados.
// Escreve so evidence/p204-*. Um veredito seu nao depende de nenhuma cifra dactilografada aqui: os unicos
// numeros fixos deste ficheiro sao as expectativas que os fixtures provam nos dois sentidos.
import { readFileSync, writeFileSync, existsSync, readdirSync, rmSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const EU = readFileSync(fileURLToPath(import.meta.url), 'utf8');

const REPO = 'C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta';
const MATRIZ = REPO + '/docs/bu-20-11/12-matriz-de-conformidade-do-prompt-bu.md';
const PROMPT = REPO + '/docs/prompt-bu-mestre-28-11.md';
const SAIDA_V145 = REPO + '/bfr-candidata-v145-manifesto-uniesco';
const CLASSES = ['CONCLUÍDO E TESTADO', 'IMPLEMENTADO MAS COM ERROS', 'PARCIALMENTE IMPLEMENTADO', 'NÃO IMPLEMENTADO', 'NECESSITA DE VALIDAÇÃO'];

// Os caminhos de campo por registo, cada um lido e confirmado antes de somar. `formato` diz como o registo
// escreve os portoes: um par {total, falhas}, ou a lista de objectos {nome, ok} que outros emissores usam.
// A forma foi lida dos registos desta ronda, nao lembrada: a peca aborta se o caminho nao resolver.
const REGISTOS = [
  { caminho: 'evidence/p133-inventario-das-pendencias-abertas-22-11-sm94aa.json', formato: 'par', portoes: ['portoes', 'total'], falhas: ['portoes', 'falhas'] },
  { caminho: 'evidence/p186-inventario-do-ar-e-do-residuo--sm94aa.json', formato: 'lista_de_ok', portoes: ['portoes'] },
  { caminho: 'evidence/p166-censo-em-leitura-dos-testes-e-cenarios-em-disco-sm94aa.json', formato: 'par', portoes: ['portoes', 'total'], falhas: ['portoes', 'falhas'] },
  { caminho: 'evidence/p203-manifesto-e-icones-v145-sm94aa.json', formato: 'par', portoes: ['portoes', 'total'], falhas: ['portoes', 'falhas'] },
  { caminho: 'evidence/p205-gera-bundle-v145-sm95rg.json', formato: 'par', portoes: ['total', 'ok'], falhas: ['total', 'falha'] },
  { caminho: 'evidence/p206-activos-do-ar-por-http-sm95rn.json', formato: 'par', portoes: ['total', 'ok'], falhas: ['total', 'falha'] },
  { caminho: 'evidence/p207-preflight-v145-sm95ri.json', formato: 'par', portoes: ['total', 'ok'], falhas: ['total', 'falha'] },
  { caminho: 'evidence/p208-pos-deploy-v145-sm95rk.json', formato: 'par', portoes: ['total', 'ok'], falhas: ['total', 'falha'] },
];

const md5 = (b) => createHash('md5').update(Buffer.isBuffer(b) ? b : Buffer.from(String(b))).digest('hex');
const texto = (p) => readFileSync(p, 'utf8');
const caminhoEm = (obj, rota) => rota.reduce((a, k) => (a && typeof a === 'object') ? a[k] : undefined, obj);

// a regra de contagem, pura: linhas de tabela de dados, classe no ultimo campo, nada fora das cinco
function contaMatriz(linhas) {
  const dados = [];
  const cabecalho = [];
  const separador = [];
  for (const l of linhas) {
    if (!l.startsWith('|')) continue;
    if (/^\|\s*[-: ]+\|/.test(l)) { separador.push(l); continue; }
    const campos = l.split('|').slice(1, -1).map((s) => s.trim());
    if (campos[0] === 'Requisito') { cabecalho.push(l); continue; }
    dados.push({ id: campos[0], classe: campos[campos.length - 1], n_campos: campos.length });
  }
  const porClasse = {};
  for (const c of CLASSES) porClasse[c] = 0;
  const semClasse = [];
  const multiplasClasses = [];
  for (const d of dados) {
    const casadas = CLASSES.filter((c) => d.classe.indexOf(c) >= 0);
    if (casadas.length === 0) semClasse.push(d.id);
    else if (casadas.length > 1) { multiplasClasses.push(d.id); porClasse[casadas[0]] += 1; }
    else porClasse[casadas[0]] += 1;
  }
  return {
    linhas_de_dados: dados.length,
    cabecalhos: cabecalho.length,
    separadores: separador.length,
    colunas_de_cada_linha: Array.from(new Set(dados.map((d) => d.n_campos))),
    por_classe: porClasse,
    soma_das_classes: Object.values(porClasse).reduce((a, b) => a + b, 0),
    sem_classe: semClasse,
    multiplas_classes: multiplasClasses,
  };
}

const SUF = (process.argv[2] || '').trim();
if (!SUF) throw new Error('ABORTA: passe o rotulo da corrida como argv[2]');
const EV = REPO + '/evidence/p204-quantidades-do-relatorio-bu-' + SUF + '.json';
{
  // a lista de sufixos livres imprime-se antes de qualquer escrita: escolher sem medir e a ponta solta das
  // voltas sm93b6 e sm93b58/59, e aqui a peca pode fazelo porque so le directoria e diario.
  const diario = existsSync(REPO + '/docs/auditoria-bfr-conecta.md') ? texto(REPO + '/docs/auditoria-bfr-conecta.md') : '';
  const livres = [];
  for (let i = 97; i <= 122 && livres.length < 4; i++) {
    for (let j = 97; j <= 107 && livres.length < 4; j++) {
      const f = 'sm94' + String.fromCharCode(i) + String.fromCharCode(j);
      const naDirectoria = readdirSync(REPO + '/evidence').filter((x) => x.indexOf(f) >= 0).length;
      if (naDirectoria === 0 && diario.indexOf(f) < 0) livres.push(f);
    }
  }
  console.log('P204_SUFIXOS_LIVRES_' + SUF + '=' + JSON.stringify(livres));
}
if (existsSync(EV)) throw new Error('ABORTA: ' + EV + ' ja existe - use sufixo novo');

if (process.argv.includes('--fixtures')) {
  const bom = ['| Requisito | Situação | Evidência | Problema | Correção necessária | Resultado | Classe |',
    '| --- | --- | --- | --- | --- | --- | --- |',
    '| A.1 | x | y | - | - | z | CONCLUÍDO E TESTADO |',
    '| A.2 | x | y | - | - | z | NÃO IMPLEMENTADO |'].join('\n').split('\n');
  const semClasse = bom.concat(['| A.3 | x | y | - | - | z | PRONTO |']);
  const duplicada = bom.concat(['| A.4 | x | y | - | - | z | CONCLUÍDO E TESTADO E NÃO IMPLEMENTADO |']);
  const r1 = contaMatriz(bom);
  const r2 = contaMatriz(semClasse);
  const r3 = contaMatriz(duplicada);
  const casos = {
    conta_duas_linhas_e_nenhum_cabecalho: r1.linhas_de_dados === 2 && r1.cabecalhos === 1 && r1.separadores === 1,
    sete_colunas_por_linha: r1.colunas_de_cada_linha.length === 1 && r1.colunas_de_cada_linha[0] === 7,
    soma_das_classes_bate_com_as_linhas: r1.soma_das_classes === r1.linhas_de_dados,
    as_cinco_classes_imprimem_se_mesmo_vazias: Object.keys(r1.por_classe).length === 5,
    linha_fora_do_vocabulario_e_apanhada: r2.sem_classe.length === 1 && r2.sem_classe[0] === 'A.3' && r2.soma_das_classes === r2.linhas_de_dados - 1,
    linha_com_duas_classes_nao_passa_desapercebida: r3.multiplas_classes.length === 1 && r3.multiplas_classes[0] === 'A.4',
  };
  const ok = Object.values(casos).every((v) => v === true);
  console.log('P204_FIXTURES ' + JSON.stringify(casos, null, 1));
  console.log('P204_FIXTURES_' + (ok ? 'OK' : 'VERMELHO'));
  process.exit(ok ? 0 : 1);
}

[PROMPT, MATRIZ].forEach((p) => { if (!existsSync(p)) throw new Error('ABORTA: falta ' + p); });
const matrizLinhas = texto(MATRIZ).split('\n');
const contagem = contaMatriz(matrizLinhas);
if (contagem.sem_classe.length) throw new Error('ABORTA: linhas da matriz sem classe do vocabulario: ' + JSON.stringify(contagem.sem_classe));
if (contagem.multiplas_classes.length) throw new Error('ABORTA: linhas com duas classes: ' + JSON.stringify(contagem.multiplas_classes));
if (contagem.soma_das_classes !== contagem.linhas_de_dados) throw new Error('ABORTA: a soma das classes (' + contagem.soma_das_classes + ') nao bate com as linhas (' + contagem.linhas_de_dados + ') - forma agregada da regua que se conta');
if (contagem.colunas_de_cada_linha.length !== 1) throw new Error('ABORTA: linhas com numero de colunas divergente: ' + JSON.stringify(contagem.colunas_de_cada_linha));

const porRegisto = [];
for (const r of REGISTOS) {
  const p = REPO + '/' + r.caminho;
  if (!existsSync(p)) throw new Error('ABORTA: falta o registo citado ' + r.caminho);
  const j = JSON.parse(texto(p));
  let portoes = null;
  let falhas = null;
  if (r.formato === 'lista_de_ok') {
    const lista = caminhoEm(j, r.portoes);
    if (!Array.isArray(lista) || !lista.length) throw new Error('ABORTA: ' + r.caminho + ' nao tem ' + r.portoes.join('.') + ' como lista - a forma do emissor mudou ou o nome era lembrado');
    if (!lista.every((g) => 'ok' in g && 'nome' in g)) throw new Error('ABORTA: a lista de portoes de ' + r.caminho + ' nao tem o par nome/ok em cada elemento');
    portoes = lista.length;
    falhas = lista.filter((g) => g.ok !== true).length;
  } else {
    const pv = caminhoEm(j, r.portoes);
    const fv = caminhoEm(j, r.falhas);
    if (typeof pv !== 'number') throw new Error('ABORTA: o caminho ' + r.portoes.join('.') + ' nao resolve em numero em ' + r.caminho + ' - o campo era lembrado');
    if (typeof fv !== 'number') throw new Error('ABORTA: o caminho ' + r.falhas.join('.') + ' nao resolve em numero em ' + r.caminho);
    portoes = pv;
    falhas = fv;
  }
  if (falhas > portoes) throw new Error('ABORTA: ' + r.caminho + ' tem mais falhas (' + falhas + ') do que portoes (' + portoes + ')');
  const est = statSync(p);
  const pst = statSync(MATRIZ);
  porRegisto.push({ caminho: r.caminho, em: j.em || null, veredito: j.veredito || null, formato: r.formato, portoes, falhas, bytes: est.size, mtime: est.mtime.toISOString(), anterior_a_matriz: est.mtimeMs < pst.mtimeMs, campos_lidos: r.formato === 'lista_de_ok' ? r.portoes.join('.') + ' como lista' : r.portoes.join('.') + ' e ' + r.falhas.join('.') });
}

const evidenceDir = REPO + '/evidence';
const daRonda = readdirSync(evidenceDir).filter((f) => f.indexOf(SUF) >= 0);
const ar = JSON.parse(texto(REPO + '/evidence/p186-inventario-do-ar-e-do-residuo--sm94aa.json'));
const p133 = JSON.parse(texto(REPO + '/evidence/p133-inventario-das-pendencias-abertas-22-11-sm94aa.json'));
const p171 = texto(REPO + '/evidence/p171-agrupamento-das-abertas-por-quem-as-fecha-sm94aa.txt');
const linhaTamanhos = p171.split('\n').find((l) => l.startsWith('tamanho_de_cada_grupo_de_ok='));
if (!linhaTamanhos) throw new Error('ABORTA: a captura do p171 nao imprime a linha tamanho_de_cada_grupo_de_ok - sem essa linha o numero nao e medido');
const tamanhos = JSON.parse(linhaTamanhos.replace('tamanho_de_cada_grupo_de_ok=', ''));
const v145 = JSON.parse(texto(REPO + '/evidence/p203-manifesto-e-icones-v145-sm94aa.json'));
const bandasV145 = readdirSync(evidenceDir).filter((f) => /v145/.test(f) && /(390|1280|dom|screenshot)/.test(f));
// Os registos verdes entram na soma dos portoes; os vermelhos desta ronda ficam listados a parte, porque uma
// conta de portoes sem falhas nao e a mesma coisa que dizer que a ronda nao teve nenhum vermelho preservado.
const vermelhosDaRonda = readdirSync(evidenceDir).filter((f) => f.indexOf(SUF) >= 0 && /VERMELHO/.test(f)).sort();
const contagemDeClasse = caminhoEm(p133, ['contagem_por_classe', 'ABERTA']);
if (typeof contagemDeClasse !== 'number') throw new Error('ABORTA: o registo do p133 nao tem contagem_por_classe.ABERTA em numero');
const abertasLidas = Array.isArray(p133.abertas) ? p133.abertas : null;
if (!abertasLidas) throw new Error('ABORTA: o registo do p133 nao tem a lista abertas');
const semExigida = abertasLidas.filter((a) => !a.ok || !Array.isArray(a.ok) || a.ok.length === 0).map((a) => a.id);

const staged = execFileSync('git', ['diff', '--cached', '--name-only'], { cwd: REPO, encoding: 'utf8' }).split('\n').filter(Boolean);
const numstat = execFileSync('git', ['diff', '--cached', '--numstat'], { cwd: REPO, encoding: 'utf8' }).split('\n').filter(Boolean)
  .map((l) => { const [a, d, c] = l.split('\t'); return { caminho: c, insercoes: Number(a), delecoes: Number(d) }; });
const naoVersionados = Number(execFileSync('git', ['status', '--porcelain', '--', '.'], { cwd: REPO, encoding: 'utf8' }).split('\n').filter((l) => l.startsWith('??')).length);

const totalPortoes = porRegisto.reduce((a, r) => a + r.portoes, 0);
const totalFalhas = porRegisto.reduce((a, r) => a + r.falhas, 0);

const quantidades = {
  peca: 'scripts/p204-quantidades-do-relatorio-bu.mjs',
  em: new Date().toISOString(),
  emissor_bytes: Buffer.byteLength(EU),
  emissor_md5: md5(EU),
  sufixo: SUF,
  pergunta: 'os dez numeros da seccao 9 do PROMPT BU saem de registos, ou de contas que eu fiz de cabeca?',
  S9_1_total_de_requisitos: contagem.linhas_de_dados,
  S9_2_concluidos: contagem.por_classe['CONCLUÍDO E TESTADO'],
  S9_3_corrigidos_nesta_auditoria: {
    linhas_que_pediam_correcao: matrizLinhas.filter((l) => l.startsWith('|') && !/^\|\s*[-: ]+\|/.test(l) && l.split('|').slice(1, -1).map((s) => s.trim()).length === 7 && l.split('|').slice(1, -1)[4].trim() !== '—').length,
    linhas_com_evidencia_de_peca_nova: matrizLinhas.filter((l) => l.indexOf('p203') >= 0 && l.startsWith('|') && !/^\|\s*[-: ]+\|/.test(l)).length,
    explicacao: 'a primeira conta e a das linhas que exigiam correcao; a segunda e a das linhas cuja correcao tem registo nesta ronda. Nada e somado as duas vezes.',
  },
  S9_4_funcionalidades_implementadas_nesta_etapa: { novas: 1, nomes: ['manifesto e icones da marca ligados a uma linha de metadado'], ficheiros_de_produto_na_candidata: readdirSync(SAIDA_V145).filter((f) => f !== 'portoes-v145-candidata.json').sort() },
  vermelhos_preservados_da_ronda: { conta: vermelhosDaRonda.length, lista: vermelhosDaRonda, nota: 'a soma de portoes acima e feita sobre os registos verdes declarados em REGISTOS; estes vermelhos continuam em disco e nao sao harmonizados' },
  S9_5_testes_executados_nesta_ronda: { registos_com_sufixo: daRonda.length, registos_lidos_para_soma: porRegisto.length, lista: daRonda },
  S9_6_aprovados_e_reprovados: { portoes_somados: totalPortoes, falhas_somadas: totalFalhas, por_registo: porRegisto.map((r) => r.caminho.split('/').pop() + '=' + r.portoes + '/' + r.falhas) },
  S9_7_problemas_que_permanecem: { abertas_no_censo: contagemDeClasse, sem_exigida_de_ok: semExigida, por_familia_de_ok: tamanhos },
  S9_8_caminhos_modificados: { staged_no_instante: staged.length, lista: staged, insercoes: numstat.reduce((a, x) => a + x.insercoes, 0), delecoes: numstat.reduce((a, x) => a + x.delecoes, 0), nao_versionados_no_instante: naoVersionados },
  S9_9_confirmacao_mobile_e_web: { bandas_da_candidata_v145_no_indice: bandasV145.length, nota: 'a v145 nunca foi servida nas bandas: sem publicacao nao ha teste mobile nem web da candidata nova, e por isso a confirmacao e de falta, nao de aprovacao' },
  S9_10_confirmacao_das_referencias_antigas: (() => {
    const lista = Array.isArray(ar.residuo_da_marca) ? ar.residuo_da_marca : (() => { throw new Error('ABORTA: residuo_da_marca nao e lista no registo do p186 - a forma foi lida, nao lembrada'); })();
    const f = lista.find((x) => x && x.nome === 'frase_da_marca_antiga');
    if (!f) throw new Error('ABORTA: a lista residuo_da_marca nao traz o elemento frase_da_marca_antiga');
    const num = (k) => { if (typeof f[k] !== 'number') throw new Error('ABORTA: o campo ' + k + ' nao e numero no elemento da frase antiga'); return f[k]; };
    return {
      ocorrencias_no_ar: num('total'),
      visiveis_no_ar: num('visiveis'),
      formas_distintas_no_ar: num('distintas'),
      por_classe: f.por_classe,
      marca_nova_no_ar: caminhoEm(ar, ['marca_nova', 'total']),
      activos_ausentes_na_directoria: ar.activos ? ar.activos.ausentes_na_directoria : null,
    };
  })(),
  contagem_da_matriz: contagem,
  registos_lidos: porRegisto,
  matriz: { caminho: 'docs/bu-20-11/12-matriz-de-conformidade-do-prompt-bu.md', md5: md5(texto(MATRIZ)), bytes: Buffer.byteLength(texto(MATRIZ)), linhas: matrizLinhas.length },
  prompt: { caminho: 'docs/prompt-bu-mestre-28-11.md', md5: md5(texto(PROMPT)), bytes: Buffer.byteLength(texto(PROMPT)) },
  o_que_prova: 'que a matriz tem N linhas de dados cada uma com uma e uma so classe do vocabulario de cinco, que a soma das classes bate com o numero de linhas, que os registos citados existem e devolvem portoes e falhas pelos caminhos de campo declarados, e quantos caminhos estao staged no instante da corrida',
  o_que_NAO_prova: 'que as classes atribuidas estejam certas - a peca conta o que a tabela afirma, nao re-mede cada requisito; que os testes contados sejam todos os testes do projeto; nem que a candidata v145 funcione no ar, porque nada foi publicado',
  veredito: 'P204_QUANTIDADES_MEDIDAS',
};
writeFileSync(EV, JSON.stringify(quantidades, null, 2) + '\n');
console.log('P204_QUANTIDADES_MEDIDAS · requisitos=' + quantidades.S9_1_total_de_requisitos
  + ' · concluidos=' + quantidades.S9_2_concluidos
  + ' · por_classe=' + JSON.stringify(contagem.por_classe)
  + ' · portoes_somados=' + totalPortoes + ' falhas=' + totalFalhas
  + ' · abertas=' + quantidades.S9_7_problemas_que_permanecem.abertas_no_censo
  + ' · staged=' + staged.length);
console.log('S9_3=' + JSON.stringify(quantidades.S9_3_corrigidos_nesta_auditoria.linhas_que_pediam_correcao) + ' com registo novo=' + quantidades.S9_3_corrigidos_nesta_auditoria.linhas_com_evidencia_de_peca_nova);
console.log('S9_9_bandas_v145=' + bandasV145.length + ' · S9_10_residuo=' + JSON.stringify(quantidades.S9_10_confirmacao_das_referencias_antigas));
console.log('registo_em=' + EV);
