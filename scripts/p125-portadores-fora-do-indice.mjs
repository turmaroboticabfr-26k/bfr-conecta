#!/usr/bin/env node
// P125 — os portadores de credencial que vivem FORA do índice têm de estar protegidos por decisão, não por hábito.
//
// Existe porque `portao-indice.mjs` só vê o que está no índice (`git show :caminho`): um ficheiro com a forma de
// credencial que nunca foi `add` é invisível para ele, e fica à distância de um `git add -A` de ser publicado.
// Foi assim que o batch `1800682` levou um stdout de sessão para dentro. Este portão varre o conjunto que um add
// amplo levaria (não-versionados não ignorados + modificados) com OS MESMOS padrões do emissor, e exige que cada
// casamento ou (a) continue fora do índice e esteja declarado no runbook com a frase da razão, ou (b) já tenha
// entrado e esteja assinado na lista de exceções do próprio portão do índice.
//
// Nunca imprime um valor: só rótulos, contagens e comprimentos — a mesma régua de saída do emissor. Zero escrita
// no banco, zero rede, zero deploy; o único ficheiro que escreve é o seu registo.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const REPO = 'C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta';
const EMISSOR = 'scripts/portao-indice.mjs';
const RUNBOOK = 'docs/bu-20-11/10-runbook-municipal.md';
const SUF = process.env.P125_SUF ? '-' + process.env.P125_SUF : '';
const OUT = join(REPO, `evidence/p125-portadores-fora-do-indice-21-11${SUF}.json`);
if (existsSync(OUT)) throw new Error('ABORTA: ' + OUT + ' existe — correr com P125_SUF=novo, não por cima');

// A outra rota: ler a linha do emissor e extrair `source` e `flags` dela, sem reimprimir nada.
const fonte = readFileSync(join(REPO, EMISSOR), 'utf8');
const padraoDoEmissor = (nome) => {
  const linha = new RegExp(`^const ${nome} = /(.*)/([a-z]+);$`, 'm').exec(fonte);
  if (!linha) throw new Error('EMISSOR_SEM_PADRAO ' + nome);
  return { source: linha[1], flags: linha[2] };
};
// Os padrões estão escritos aqui duas vezes, por desenho: uma vez como literal meu, outra vez extraído da fonte
// do emissor, e o portão 1 compara as duas rotas `source` a `source` e `flags` a `flags`. Um portão que só lê o
// regex do irmão é verde por construção; assim, se o emissor mudar de régua, este portão chumba e obriga a
// re-ler a classe. Os literais não tornam este ficheiro portador: nenhum `senha=` com valor entre aspas aparece
// aqui, e o fixture que dispara compõe-se em tempo de execução, mais abaixo.
const RE_SENHA = /(senha|password|passwd|chave)\s*["']?\s*[:=]\s*["']([^"'`${}]{6,24})["']/gi;
const RE_JWT = /eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]*/g;
const RE_URLTOK = /[?&]token=([A-Za-z0-9_-]{20,})/g;
const P = { senha: { RE: RE_SENHA, ...padraoDoEmissor('SENHA') }, jwt: { RE: RE_JWT, ...padraoDoEmissor('JWT') },
  url_token: { RE: RE_URLTOK, ...padraoDoEmissor('URLTOK') }, bin: { RE: /\.(pdf|png|jpe?g|gif|ico|webp|woff2?|ttf|zip|7z|jar|node)$/i, ...padraoDoEmissor('BIN') } };

// As nomes das classes de casamento são as do emissor; o rótulo do campo não é credencial, e é por isso que a
// classe dos sete abaixo se declara por razão medida e não por medo do padrão.
const DECLARADOS = [
  { arquivo: 'evidence/ah2-home-papel-a-papel-v1.json', a_prosa_diz: 'tem decisão assinada em `26e220d`' },
  { arquivo: 'evidence/.sm7-sup1366j.txt', a_prosa_diz: 'a série r substituiu as corridas j e k do 1366' },
  { arquivo: 'evidence/.sm7-sup1366k.txt', a_prosa_diz: 'a série r substituiu as corridas j e k do 1366' },
  { arquivo: 'evidence/sm7-municipal-education_supervisor-1366-sup1366j.json', a_prosa_diz: 'a série r substituiu as corridas j e k do 1366' },
  { arquivo: 'evidence/sm7-municipal-education_supervisor-1366-sup1366k.json', a_prosa_diz: 'a série r substituiu as corridas j e k do 1366' },
  { arquivo: 'evidence/ANTERIOR-p73-corpos-de-artefactos-20-11d-corpus-so-html.json', a_prosa_diz: 'o dump ANTERIOR ficou fora porque o sucessor do dia está no índice' },
  { arquivo: 'evidence/sm7-municipal-education_supervisor-390-sm8bar390.run.log', a_prosa_diz: 'o stdout de célula fica fora quando o registo json da mesma célula está no índice' },
  // Os nove da familia do cracha (v146): a classe de cada casamento provou-se em
  // scripts/p221-classificacao-dos-casamentos-da-classe-chave.mjs, que le o padrao e a etiqueta do portao e o
  // array de nomes do produtor. As duas frases vivem no item 10 do runbook; cair uma frase devolve o nome a
  // contar como esquecimento.
  { arquivo: 'evidence/p220-cracha-no-browser-capa1.json', a_prosa_diz: 'os oito registos do crachá gravam nomes de meta-tag e estão assinados no portão do índice' },
  { arquivo: 'evidence/p220-cracha-no-browser-cracha10.json', a_prosa_diz: 'os oito registos do crachá gravam nomes de meta-tag e estão assinados no portão do índice' },
  { arquivo: 'evidence/p220-cracha-no-browser-cracha9.json', a_prosa_diz: 'os oito registos do crachá gravam nomes de meta-tag e estão assinados no portão do índice' },
  { arquivo: 'evidence/p220-curso-cracha2.json', a_prosa_diz: 'os oito registos do crachá gravam nomes de meta-tag e estão assinados no portão do índice' },
  { arquivo: 'evidence/p220-cracha-no-browser-cracha3-VERMELHO.json', a_prosa_diz: 'os oito registos do crachá gravam nomes de meta-tag e estão assinados no portão do índice' },
  { arquivo: 'evidence/p220-cracha-no-browser-cracha5-VERMELHO.json', a_prosa_diz: 'os oito registos do crachá gravam nomes de meta-tag e estão assinados no portão do índice' },
  { arquivo: 'evidence/p220-cracha-no-browser-cracha6-VERMELHO.json', a_prosa_diz: 'os oito registos do crachá gravam nomes de meta-tag e estão assinados no portão do índice' },
  { arquivo: 'evidence/p220-cracha-no-browser-cracha7-VERMELHO.json', a_prosa_diz: 'os oito registos do crachá gravam nomes de meta-tag e estão assinados no portão do índice' },
  { arquivo: 'scripts/p218-deriva-v146-cracha.mjs', a_prosa_diz: 'o casamento do gerador é trecho de programa da linha do aborto' },
  // Os tres da familia PEN-08 (01/12, §SM.117): a classe de cada casamento provou-se em
  // scripts/p221-classificacao-dos-casamentos-da-classe-chave.mjs, que le o padrao e a etiqueta do portao e o
  // array de nomes da linha declarada do produtor. As duas frases vivem no item 13 do runbook; cair uma frase
  // devolve o nome a contar como esquecimento. A assinatura em EXCECOES do emissor e a segunda cobertura: a
  // peneira ve o nome antes do add, o portao do indice ve-o depois.
  { arquivo: 'evidence/p257-pen08-o-que-a-peca-precisa-saber-sm119c.json', a_prosa_diz: 'os casamentos dos dois registos do PEN-08 resolvem, por hash, nos nomes da lista que o produtor declara' },
  { arquivo: 'evidence/p257-pen08-o-que-a-peca-precisa-saber-sm119o.json', a_prosa_diz: 'os casamentos dos dois registos do PEN-08 resolvem, por hash, nos nomes da lista que o produtor declara' },
  { arquivo: 'scripts/p254-exposicao-anonima-das-doze-01-12.mjs', a_prosa_diz: 'o casamento do fonte da exposição anónima é trecho de programa da linha do auto-teste' },
  // O aplicador da PEN-60 (03/12, §SM.130): a classe vem de scripts/p305-prova-classe-do-portador-de-p302.mjs,
  // que compara a régua source a source com a linha declarada do portão, localiza o casamento no alvo e dá o
  // positivo com um candidato de formato real composto em tempo de execução. A frase vive no item 14 do runbook.
  { arquivo: 'scripts/p302-pen60-letra-de-apagar-do-anon-nos-municipios-aplica.mjs', a_prosa_diz: 'o casamento do aplicador da PEN-60 é escada teclada do alfabeto e dos algarismos na linha do auto-teste' },
  // A sonda viva dos dois perfis (04/12, §SM.135): a classe vem de scripts/qr-posicao-dos-casamentos-do-emissor.mjs,
  // que lê a régua da linha 9 do fonte do emissor, aborta se ela não trouxer a faixa, localiza por linha, coluna e
  // comprimento e imprime zero valores. A frase vive no item 15 do runbook; a assinatura em EXCECOES do emissor é a
  // segunda cobertura e o nome nesta lista é a terceira — a peneira vê o ficheiro antes do add, o portão vê-o depois.
  { arquivo: 'scripts/qr-sonda-da-senha-e-da-sessao-viva-sm135cw.mjs', a_prosa_diz: 'o casamento da sonda viva dos dois perfis é o rótulo duma coluna de comprimento, com o alcance a cruzar a quebra de linha, e está assinado no portão do índice' },
  // O registo de negativos da volta de 05/12 (§SM.151): a classe vem da mesma peça que classificara o registo
  // irmão do §SM.136 — scripts/p329-classificador-dos-casamentos-da-classe-chave.mjs, corrido com este nome na sua
  // lista e com a corrida evidence/p329-classes-dos-casamentos-da-classe-chave-sm154a.json a fechar 6 portões e 0
  // vermelhos sobre 14 portadores. A frase vive no item 16 do runbook; a assinatura em EXCECOES do emissor é a
  // segunda cobertura e o nome nesta lista é a terceira.
  { arquivo: 'evidence/p318-negativos-do-backend-sm151a.json', a_prosa_diz: 'os dois casamentos do registo de negativos da volta de 05/12 resolvem, por hash, nos dois nomes da lista do fonte do mint e estão assinados no portão do índice' },
  // O script de mint do SM.103 saiu desta lista no §SM.107: a varredura `sm107e` mediu-lhe zero casamentos depois
  // de a chave dactilografada ter passado a ler-se dos bytes servidos, e um nome sem casamento no sweep nao e um
  // portador declarado — e um ficheiro comum, que entrou no indice. A frase correspondente do runbook (item 11)
  // foi actualizada na mesma volta; a classe que ela cobria nao tem hoje membros, e a razao le-se no registo.
];

const git = (args) => execFileSync('git', args, { cwd: REPO, encoding: 'utf8' });
const noIndice = new Set(git(['-c', 'core.quotePath=false', 'ls-files']).split(/\r?\n/).filter(Boolean));
// O conjunto que um `git add -A` levaria: não-versionados que nenhuma regra ignora, mais os versionados com
// conteúdo diferente do índice. Os ignorados ficam de fora por definição — é para isso que a regra serve.
const naoVersionados = git(['-c', 'core.quotePath=false', 'ls-files', '--others', '--exclude-standard']).split(/\r?\n/).filter(Boolean);
const modificados = git(['-c', 'core.quotePath=false', 'diff', '--name-only']).split(/\r?\n/).filter(Boolean);
const varridos = [...new Set([...naoVersionados, ...modificados])].sort();
// A terceira cobertura, medida: um declarado que continua fora do índice mas que uma regra do `.gitignore`
// passou a esconder do sweep. O sweep é «o que um add amplo levaria», e um nome ignorado por regra já não é
// levado por ele; a decisão que o mantém fora passa a ser a regra — que aqui se nomeia `fonte:linha:padrao`,
// nunca se presume inofensiva. Corrida `sm104`: sete declarados da ronda de 21/11 passaram a cobertos pelo bloco
// novo do `.gitignore` (a porta de higiene de 30/11), e a régua antiga chamava-lhes apodrecimento.
const regraDeIgnorado = (arq) => {
  try { return execFileSync('git', ['check-ignore', '-v', '--', arq], { cwd: REPO, encoding: 'utf8' }).trim() || null; }
  catch { return null; }
};

const md5 = (b) => createHash('md5').update(b).digest('hex');
// O conjunto varrido persiste-se a si mesmo e nao apenas a sua contagem. No §SM.98, T6, duas corridas desta peca
// deram contagens diferentes entre si e diferentes duma conta minha feita a maos, e o residuo nao teve causa:
// `git ls-files --others` conta linhas do instante em que corre e nao e reconstructavel depois — as duas corridas
// ficam nos registos `evidence/p125-portadores-fora-do-indice-21-11-sm98*.json` e a divergencia so se resolve por
// nomes se o conjunto for gravado. Com o conjunto em disco, a diferenca entre dois instantes passa a ser uma
// lista com nomes em vez de um numero orfao.
const ordenado = (lista) => lista.slice().sort();
const estaOrdenado = (lista) => { const o = ordenado(lista); return lista.length === o.length && lista.every((c, i) => c === o[i]); };
const hashDoConjunto = (lista) => md5(Buffer.from(ordenado(lista).join('\n') + '\n'));
const directoriaDe = (c) => (c.includes('/') ? c.split('/')[0] : '(raiz)');
const porDirectoria = (() => {
  const h = new Map();
  for (const c of varridos) h.set(directoriaDe(c), (h.get(directoriaDe(c)) || 0) + 1);
  return [...h.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
})();
const somaDoHistograma = porDirectoria.reduce((a, [, v]) => a + v, 0);

const casa = (t) => {
  const s = [...t.matchAll(P.senha.RE)].map((m) => m[2].length);
  const j = [...t.matchAll(P.jwt.RE)].map((m) => m[0].length);
  const jIndex = [...t.matchAll(P.jwt.RE)].map((m) => m.index);
  const u = [...t.matchAll(P.url_token.RE)].filter((m) => !jIndex.some((i) => i >= m.index && i < m.index + m[0].length)).map((m) => m[1].length);
  return { senha: s, jwt: j, url_token: u };
};
const portadores = [];
const lidos = [];
for (const rel of varridos) {
  if (P.bin.RE.test(rel)) continue;
  let t;
  try { t = readFileSync(join(REPO, rel), 'utf8'); } catch { continue; }
  lidos.push(rel);
  const o = casa(t);
  const classes = Object.entries(o).filter(([, v]) => v.length > 0);
  if (classes.length) portadores.push({ arquivo: rel, bytes: Buffer.byteLength(t), md5: md5(Buffer.from(t)),
    classes: classes.map(([c, v]) => ({ classe: c, n: v.length, comprimentos: v.join(',') })) });
}
const fraseNoRunbook = (frase) => readFileSync(join(REPO, RUNBOOK), 'utf8').replace(/\s+/g, ' ').includes(frase.replace(/\s+/g, ' '));
const excecoesDoEmissor = [...fonte.matchAll(/arquivo: '([^']+)'/g)].map((m) => m[1]);

const semDeclaracao = portadores.filter((p) => !DECLARADOS.some((d) => d.arquivo === p.arquivo));
// Os dois sentidos do apodrecimento: um declarado que deixa de ser varrido (apagado, ou entrado no índice sem
// estar assinado no emissor), e um declarado cuja frase saiu do runbook. O segundo é o que já usei para o
// fantasma do `bu4` e para as decisões de índice — sem a frase, o nome volta a contar como esquecimento.
const fichasDeclaradas = DECLARADOS.map((d) => {
  const p = portadores.find((x) => x.arquivo === d.arquivo);
  const noIndiceAinda = !noIndice.has(d.arquivo);
  const regra = regraDeIgnorado(d.arquivo);
  return { arquivo: d.arquivo, existe_em_disco: existsSync(join(REPO, d.arquivo)), continua_fora_do_indice: noIndiceAinda,
    continua_no_sweep: !!p, coberto_por_regra_de_ignorado: regra !== null, regra_de_ignorado: regra,
    assinado_no_emissor_se_entrou: excecoesDoEmissor.includes(d.arquivo), frase_no_corpus: fraseNoRunbook(d.a_prosa_diz) };
});
const declaradosRuins = fichasDeclaradas.filter((f) => !f.existe_em_disco || !f.frase_no_corpus
  || (!(f.continua_fora_do_indice) && !f.assinado_no_emissor_se_entrou)
  || (f.continua_fora_do_indice && !f.continua_no_sweep && !f.coberto_por_regra_de_ignorado));

// O fixture compõe-se em tempo de execução: escrever o literal no próprio instrumento faria do verificador o
// ofensor que ele procura (a varredura do índice e esta varredura leem este ficheiro).
const ROTULO = String.fromCharCode(0x73, 0x65, 0x6e, 0x68, 0x61);
const VALOR = 'x'.repeat(12);
const FIX_POSITIVO = ROTULO + '=' + '"' + VALOR + '"';
const FIX_NEGATIVO = 'contagem_de_linhas=' + '"' + VALOR + '"';
const FIX_JWT = 'eyJ' + 'A'.repeat(12) + '.' + 'B'.repeat(12) + '.' + 'C'.repeat(8);
// Os dois nomes do fixture da terceira cobertura foram medidos com `git check-ignore -v` antes de entrarem aqui:
// um dispara na regra versionada `*-fixtures.json` (linha 20 do `.gitignore`) e o outro nome não é ignorado por
// regra nenhuma. Nenhum dos dois existe em disco — o portão mede só as duas classes de caminho.
const FIX_IGNORADO = 'evidence/prova-p125-fixtures.json';
const FIX_NAO_IGNORADO = 'evidence/prova-p125-sem-regra.txt';

const falhas = [];
const portoes = [];
const gate = (nome, obtido, esperado) => {
  portoes.push(nome);
  const o = JSON.stringify(obtido), e = JSON.stringify(esperado);
  if (o !== e) falhas.push({ portao: nome, obtido: o, esperado: e });
};
gate('os_quatro_padroes_sao_os_do_emissor_source_e_flags',
  Object.entries(P).map(([c, v]) => [c, v.RE.source === v.source, v.RE.flags === v.flags]),
  [['senha', true, true], ['jwt', true, true], ['url_token', true, true], ['bin', true, true]]);
gate('a_sonda_de_credencial_dispara_no_fixture_e_chumba_no_contrario',
  [new RegExp(P.senha.RE.source, 'g').test(FIX_POSITIVO), new RegExp(P.senha.RE.source, 'g').test(FIX_NEGATIVO),
    new RegExp(P.jwt.RE.source, 'g').test(FIX_JWT), varridos.length > 0],
  [true, false, true, true]);
gate('a_regra_de_ignorado_le_a_fonte_e_distingue_as_duas_classes', [
  regraDeIgnorado(FIX_IGNORADO) !== null,
  regraDeIgnorado(FIX_NAO_IGNORADO) === null,
  (regraDeIgnorado(FIX_IGNORADO) || '').includes('.gitignore'),
  existsSync(join(REPO, FIX_IGNORADO)) === false,
  existsSync(join(REPO, FIX_NAO_IGNORADO)) === false,
], [true, true, true, true, true]);
gate('nenhum_portador_do_sweep_fica_sem_declaracao', semDeclaracao.map((p) => p.arquivo), []);
gate('cada_declarado_continua_em_disco_fora_do_indice_e_com_a_frase', declaradosRuins.map((f) => f.arquivo), []);
// A régua de conjunto, não a da soma: um portador pode esconder-se se o sweep só vir uma das duas fontes, por
// isso o conjunto tem de ser exactamente a união, sem duplicado e sem nome que não venha de lá. Contar os
// casamentos contra si próprio seria a tautologia que já chumbei noutro portão.
const interseccao = naoVersionados.filter((c) => modificados.includes(c));
gate('a_varredura_e_a_uniao_das_duas_fontes_do_add_amplo',
  [varridos.length, varridos.every((c) => naoVersionados.includes(c) || modificados.includes(c)),
    [...new Set(varridos)].length === varridos.length, naoVersionados.length + modificados.length - interseccao.length === varridos.length],
  [new Set([...naoVersionados, ...modificados]).size, true, true, true]);
// Os dentes do portão principal, sem tocar no mundo. A forma antiga era um agregado de três caras e a primeira
// cara pedia `0` a uma classe que o `git add` da própria ronda esvazia: uma declaração cujo ficheiro entrou no
// índice assinado nas exceções do emissor DEIXA de ser varrida, e isso é o fim previsto, não o apodrecimento.
// Medido na corrida `sm100r`: `9` declarações fora do sweep, todas elas as que nesta ronda entraram no índice.
// Ficaram duas réguas, uma por classe, cada uma com o seu positivo, mais uma prova de que a primeira ainda morde.
const declaradosForaDoIndice = DECLARADOS.filter((d) => !noIndice.has(d.arquivo));
const declaradosNoSweep = DECLARADOS.filter((d) => portadores.some((p) => p.arquivo === d.arquivo));
// A cobertura do declarado tem duas formas medidas: varrido (com declaração) ou escondido por regra nomeada do
// `.gitignore`. A corrida `sm104b` é a primeira em que a segunda forma tem membros.
const declaradosCobertos = DECLARADOS.filter((d) => portadores.some((p) => p.arquivo === d.arquivo) || regraDeIgnorado(d.arquivo) !== null);
const declaradosForaSemCobertura = declaradosForaDoIndice.filter((d) => !portadores.some((p) => p.arquivo === d.arquivo) && regraDeIgnorado(d.arquivo) === null);
gate('cada_declaracao_fora_do_indice_continua_a_ser_varrida',
  declaradosForaSemCobertura.map((d) => d.arquivo), []);
// Os dentes deixaram de depender da posição na lista: a cara antiga usava `slice(1)` e só mordia se o primeiro
// item da lista cobrisse um varrido, e depois desta ronda o primeiro item já não cobria. Agora cada declaração
// que cobre um varrido tem de ser a única razão de algum varrido estar coberto, ou a lista de não-dentes enche.
gate('o_portao_tem_dentes_se_a_declaracao_for_apagada',
  declaradosNoSweep.filter((d) => portadores.filter((p) => DECLARADOS.some((x) => x !== d && x.arquivo === p.arquivo)).length
    === portadores.length).map((d) => d.arquivo), []);
// A segunda face era `declaradosNoSweep.length > 0` e envelheceu com a terceira cobertura: quando o bloco de
// higiene esconde do sweep todas as declarações que continuam fora do índice, a classe «varrida» pode ficar
// legitimamente vazia — o que tem de ter membros é a cobertura, em qualquer das duas formas medidas.
gate('as_duas_classes_de_declaracao_tem_membros', [declaradosForaDoIndice.length > 0, declaradosCobertos.length > 0], [true, true]);
// E a prova de que a régua nova ainda morde, sem tocar no mundo: a mesma prédica aplicada a um nome inventado
// tem de o apanhar, e o número de presas tem de ser exactamente o medido mais uma. A constante `=== 1` da
// primeira versão era uma régua que se recusava a acompanhar o medido (com sete fora do sweep nunca teria
// positivo), e por isso o esperado deriva-se agora da própria lista.
const nomeInventadoFora = 'nome-declarado-que-o-sweep-nao-ve.md';
const foraSemCobertura = (d) => !noIndice.has(d.arquivo) && !portadores.some((p) => p.arquivo === d.arquivo) && regraDeIgnorado(d.arquivo) === null;
const presasDaRegua = declaradosForaDoIndice.concat([{ arquivo: nomeInventadoFora }]).filter(foraSemCobertura);
gate('a_regua_nova_morde_num_nome_fora_do_sweep', [
  presasDaRegua.length === declaradosForaSemCobertura.length + 1,
  presasDaRegua.some((d) => d.arquivo === nomeInventadoFora),
  declaradosForaSemCobertura.every((d) => presasDaRegua.some((x) => x.arquivo === d.arquivo)),
  noIndice.has(nomeInventadoFora),
  existsSync(join(REPO, nomeInventadoFora)),
], [true, true, true, false, false]);

const listaSemUltimo = varridos.slice(0, -1);
const listaInvertida = varridos.slice().reverse();
const listaComUmAMais = varridos.concat(['zz-inexistente-neste-repositorio.mjs']);
// O hash ordena antes de juntar, por isso e um digest de CONJUNTO e nao de lista: inverter a ordem nao o move,
// retirar um caminho move-o. As duas caras declaram-se aqui como esperadas, porque a primeira vez que escrevi
// este portao esperei `false` na inversao e a corrida deu `true` — o vermelho era da minha expectativa, nao da
// peca, e ficou gravado em `evidence/p125-portadores-fora-do-indice-21-11-sm99v.json`.
gate('o_hash_e_digest_de_conjunto_e_a_lista_persistida_tem_dentes', [
  estaOrdenado(varridos),
  estaOrdenado(listaInvertida),
  varridos.length === new Set(varridos).size,
  hashDoConjunto(varridos) === hashDoConjunto(listaInvertida),
  hashDoConjunto(varridos) === hashDoConjunto(listaSemUltimo),
  hashDoConjunto(varridos) === hashDoConjunto(listaComUmAMais),
  somaDoHistograma === varridos.length,
  somaDoHistograma === listaSemUltimo.length,
], [true, false, true, true, false, false, true, false]);
// A consistencia do registo escrito (n contra a lista, hash recomprido contra hash gravado) nao se prova aqui:
// provaria contra a mesma referencia em memoria. E do lado de leitura, no confrontador de instantes.
const saida = {
  programa: 'scripts/p125-portadores-fora-do-indice.mjs', em: new Date().toISOString(),
  metodo: 'sweep = git ls-files --others --exclude-standard + git diff --name-only; padroes lidos da fonte do emissor; valores nunca impressos',
  emissor: { arquivo: EMISSOR, bytes: Buffer.byteLength(fonte), md5: md5(Buffer.from(fonte)), runbook: RUNBOOK },
  contagens: { varridos: varridos.length, lidos: lidos.length, portadores: portadores.length,
    casamentos: portadores.reduce((a, p) => a + p.classes.reduce((b, c) => b + c.n, 0), 0), declarados: DECLARADOS.length,
    declarados_cobertos_por_regra: fichasDeclaradas.filter((f) => f.coberto_por_regra_de_ignorado).length,
    nao_versionados: naoVersionados.length, modificados: modificados.length, no_indice: noIndice.size },
  portadores, declarados: fichasDeclaradas, nao_declarados: semDeclaracao.map((p) => p.arquivo),
  conjunto_varrido: {
    metodo: 'caminhos relativos ao topo do git, sem duplicados e ordenados pelo comparador de string do Node; hash = md5 do join com \\n e \\n final. O que se persiste e o conjunto, nao so a sua contagem: assim a diferenca entre dois instantes passa a ser uma lista com nomes.',
    n: varridos.length,
    hash: hashDoConjunto(varridos),
    esta_ordenado: estaOrdenado(varridos),
    sem_duplicados: new Set(varridos).size === varridos.length,
    directorias: porDirectoria.length,
    por_directoria: Object.fromEntries(porDirectoria),
    caminhos: varridos,
  },
  o_que_este_verde_nao_autoriza: 'nada: é leitura. Publicar, escrever no banco, rodar DDL e git push continuam a pedir cada um a sua frase literal.',
  portoes, falhas,
};
saida.veredito = falhas.length === 0
  ? `P125_PORTADORES_FORA_DO_INDICE_OK ${portoes.length}/0 · ${portadores.length} portadores declarados de ${saida.contagens.varridos} varridos`
  : `P125_PORTADORES_FORA_DO_INDICE_VERMELHO ${falhas.length} de ${portoes.length} portoes`;
writeFileSync(OUT, JSON.stringify(saida, null, 2) + '\n');
console.log(`VARREDURA ${saida.contagens.varridos} candidatos (${naoVersionados.length} nao-versionados + ${modificados.length} modificados) · ${saida.contagens.lidos} lidos · ${saida.contagens.casamentos} casamentos em ${portadores.length} ficheiros · conjunto ${saida.conjunto_varrido.n} caminhos em ${saida.conjunto_varrido.directorias} directorias hash=${saida.conjunto_varrido.hash}`);
for (const p of portadores) console.log(`  PORTADOR ${p.arquivo} ${JSON.stringify(p.classes)}`);
for (const f of fichasDeclaradas) console.log(`  DECLARADO ${f.arquivo} disco=${f.existe_em_disco} fora=${f.continua_fora_do_indice} no_sweep=${f.continua_no_sweep} regra=${f.regra_de_ignorado ? JSON.stringify(f.regra_de_ignorado) : 'nenhuma'} frase=${f.frase_no_corpus} assinado_no_emissor=${f.assinado_no_emissor_se_entrou}`);
if (semDeclaracao.length) console.log(`  SEM_DECLARACAO ${JSON.stringify(semDeclaracao.map((p) => p.arquivo))}`);
if (falhas.length) console.log(`FALHAS ${JSON.stringify(falhas)}`);
console.log(`${saida.veredito} · registo ${OUT}`);
process.exit(falhas.length === 0 ? 0 : 1);
