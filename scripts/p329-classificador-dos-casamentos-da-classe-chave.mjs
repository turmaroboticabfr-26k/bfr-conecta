#!/usr/bin/env node
// Classifica, por peca e nao por leitura minha, cada casamento do padrao de senha do portao do
// indice nos ficheiros desta ronda. Tres rotulos possiveis:
//   data_iso          -- o casado e uma data de calendario (aaaa-mm-dd), chave dum objecto de dia;
//   rotulo_de_conta   -- o casado e um dos nomes com que a peca de mint agrupa as duas contas de teste;
//   fragmento_codigo  -- o casado e expressao de concatenacao dum console.log, entre a aspa que fecha
//                        o rotulo do campo e a que abre o literal seguinte.
// Qualquer outro caso sai como `por_classificar` e da vermelho. Nenhum valor e impresso: a peca so
// devolve comprimentos, classes e hashes.
//
// Regua da proveniencia: o padrao le-se do fonte do portao (nunca redactilografado) e a lista de
// rotulos de conta le-se da peca de mint; se a peca nao ler um dos dois, aborta.
import { execFileSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { readFileSync, existsSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const RAIZ = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
const ler = (p) => readFileSync(path.join(RAIZ, p), 'utf8');
const md5 = (b) => createHash('md5').update(b).digest('hex');

const PORTAO = 'scripts/portao-indice.mjs';
const MINT = 'scripts/qr-mint-das-duas-contas-de-portaria-sm136c.mjs';
const ONZE = [
  'evidence/p317-passada-da-portaria-v153-sm136h.json',
  'evidence/p317-passada-da-portaria-v153-sm136m.json',
  'evidence/p317-passada-da-portaria-v153-sm136n.json',
  'evidence/p317-passada-da-portaria-v153-sm136v.json',
  'evidence/p317-passada-da-portaria-v153-sm136w.json',
  'evidence/p317-passada-da-portaria-v153-sm136x.json',
  'evidence/p317-passada-da-portaria-v153-sm136y.json',
  'evidence/p318-negativos-do-backend-sm136t.json',
  'evidence/p318-negativos-do-backend-sm151a.json',
  'evidence/p320-passada-da-portaria-v154-sm136b.json',
  'evidence/p321-passada-da-portaria-v154-sm136o.json',
  'evidence/p323-formas-de-leitura-sm137a.json',
  'scripts/qr-mint-das-duas-contas-de-portaria-sm136c.mjs',
  'scripts/qr-preflight-das-portas-g-e-j-sm136a.mjs',
];

const saida = process.argv[2];
if (!saida) throw new Error('ABORTA: falta o caminho do registo de saida -- cada corrida precisa de nome proprio');
const alvo = path.isAbsolute(saida) ? saida : path.join(RAIZ, saida);
if (existsSync(alvo)) throw new Error('ABORTA: a captura ja existe em ' + alvo);
const conferir = process.argv[3] ? path.isAbsolute(process.argv[3]) ? process.argv[3] : path.join(RAIZ, process.argv[3]) : null;

// 1) O padrao vive no portao: le-se a linha, extrai-se o corpo e compila-se. Aborta se nao houver.
const fontePortao = ler(PORTAO);
const linha = fontePortao.split('\n').findIndex((l) => l.startsWith('const SENHA = /'));
if (linha < 0) throw new Error('ABORTA: a linha de definicao de SENHA nao foi lida em ' + PORTAO);
const corpo = fontePortao.split('\n')[linha].match(/^const SENHA = \/(.*)\/([a-z]+);$/);
if (!corpo) throw new Error('ABORTA: a forma da linha de SENHA mudou, a extracao nao casou');
const SENHA = new RegExp(corpo[1], corpo[2]);

// 2) Os rotulos de conta vivem na peca de mint: le-se a lista, nunca se tecla.
const fonteMint = ler(MINT);
const pares = [...fonteMint.matchAll(/^\s*\{\s*chave:\s*'([^']+)',\s*papel:\s*'([^']+)'/gm)];
if (pares.length !== 2) throw new Error(`ABORTA: esperava 2 contas na lista do mint, li ${pares.length}`);
const pool = new Set(pares.map((p) => p[1]));
const poolHashes = [...pool].map((s) => ({ sha256: createHash('sha256').update(s).digest('hex').slice(0, 12), comp: s.length, papel: pares.find((p) => p[1] === s)[2] }));

const DATA_ISO = /^\d{4}-\d{2}-\d{2}$/;
const ehCodigo = (v) => /[+()]/.test(v) || /\s/.test(v);
const classe = (v) => (DATA_ISO.test(v) ? 'data_iso' : pool.has(v) ? 'rotulo_de_conta' : ehCodigo(v) ? 'fragmento_codigo' : 'por_classificar');

const portadores = [];
const contagem = { casamentos: 0, por_classe: {}, por_ficheiro: {} };
for (const f of ONZE) {
  const t = ler(f);
  const achados = [...t.matchAll(SENHA)].map((m) => m[2]);
  if (!achados.length) continue;
  const classes = achados.map((v) => ({ comp: v.length, classe: classe(v), sha256: createHash('sha256').update(v).digest('hex').slice(0, 12) }));
  portadores.push({ arquivo: f, bytes: Buffer.byteLength(t), md5: md5(Buffer.from(t)), classes });
  contagem.casamentos += achados.length;
  for (const c of classes) {
    contagem.por_classe[c.classe] = (contagem.por_classe[c.classe] || 0) + 1;
    contagem.por_ficheiro[f] = (contagem.por_ficheiro[f] || 0) + 1;
  }
}

// 3) Fixtures: a regla so vale se tiver positivo E negativo. Compostos em tempo de execucao para que
//    nenhuma literal de segredo viva neste fonte -- e para que o varredor do indice nao se varra a si.
const segredoFalso = 'Zq' + randomUUID().replace(/-/g, '').slice(0, 14);
const fixtures = [
  { dado: '2026-12-05', esperado: 'data_iso' },
  { dado: [...pool][0], esperado: 'rotulo_de_conta' },
  { dado: "' + contas[0].chave + '", esperado: 'fragmento_codigo' },
  { dado: segredoFalso, esperado: 'por_classificar' },
];
const fix = fixtures.map((x) => ({ obtido: classe(x.dado), esperado: x.esperado, ok: classe(x.dado) === x.esperado }));

const portoes = [];
const gate = (nome, obtido, esperado) => portoes.push({ nome, obtido, esperado, ok: JSON.stringify(obtido) === JSON.stringify(esperado) });
gate('o_padrao_foi_lido_do_portao', [SENHA.source.length > 20, corpo[2]], [true, 'gi']);
gate('os_rotulos_foram_lidos_do_mint', [poolHashes.length, poolHashes.map((p) => p.comp).sort()], [2, [13, 16]]);
gate('nenhum_casamento_fica_por_classificar', Object.keys(contagem.por_classe).sort(), ['data_iso', 'fragmento_codigo', 'rotulo_de_conta']);
gate('os_quatro_fixtures_tem_o_verdicto_esperado', fix.map((f) => f.ok), [true, true, true, true]);
gate('o_controlo_negativo_nao_e_classificado_como_inofensivo', [fix[3].obtido === 'por_classificar', DATA_ISO.test(segredoFalso), pool.has(segredoFalso), ehCodigo(segredoFalso)], [true, false, false, false]);
gate('os_tres_rotulos_tem_membros', [portadores.length, new Set(portadores.flatMap((p) => p.classes.map((c) => c.classe))).size], [14, 3]);
if (conferir) {
  const j = JSON.parse(readFileSync(conferir, 'utf8'));
  const doLado = (m) => new Map([...m].map(([f, v]) => [f, [...v].sort((a, b) => a - b).join(',')]));
  const p125 = doLado(new Map(j.portadores.map((p) => [p.arquivo, p.classes.flatMap((c) => c.comprimentos.split(',').map(Number))])));
  const meu = doLado(new Map(portadores.map((p) => [p.arquivo, p.classes.map((c) => c.comp)])));
  const divergentes = [...new Set([...p125.keys(), ...meu.keys()])]
    .filter((f) => p125.get(f) !== meu.get(f))
    .map((f) => `${f} p125=${p125.get(f) || 'ausente'} p329=${meu.get(f) || 'ausente'}`);
  gate('a_contagem_bate_com_o_registo_do_p125', [portadores.length, contagem.casamentos], [j.portadores.length, j.contagens.casamentos]);
  gate('os_comprimentos_de_cada_ficheiro_batem_com_o_p125', divergentes, []);
}
const vermelhos = portoes.filter((p) => !p.ok).map((p) => p.nome);
const saidaJson = {
  programa: 'p329-classificador-dos-casamentos-da-classe-chave.mjs',
  em: new Date().toISOString(),
  metodo: 'leitura do padrao do fonte do portao + leitura da lista de rotulos do fonte do mint + tres classes com fixtures nos dois sentidos',
  emissor: { arquivo: 'scripts/p329-classificador-dos-casamentos-da-classe-chave.mjs', bytes: Buffer.byteLength(ler('scripts/p329-classificador-dos-casamentos-da-classe-chave.mjs')), md5: md5(Buffer.from(ler('scripts/p329-classificador-dos-casamentos-da-classe-chave.mjs'))), portao: { arquivo: PORTAO, bytes: Buffer.byteLength(fontePortao), md5: md5(Buffer.from(fontePortao)) }, mint: { arquivo: MINT, bytes: Buffer.byteLength(fonteMint), md5: md5(Buffer.from(fonteMint)) } },
  pool_de_rotulos: poolHashes,
  conferir: conferir ? { arquivo: path.relative(RAIZ, conferir), bytes: readFileSync(conferir).length, md5: md5(readFileSync(conferir)) } : 'nenhuma corrida do p125 passada',
  contagem,
  portadores,
  portoes,
  falhas: vermelhos,
  o_que_este_verde_nao_autoriza: 'nada: e leitura. Publicar, escrever no banco, rodar DDL e git push continuam a pedir cada um a sua frase literal.',
};
writeFileSync(alvo, JSON.stringify(saidaJson, null, 2) + '\n');
console.log(`P329_CLASSES_MEDIDAS casamentos=${contagem.casamentos} portadores=${portadores.length} por_classe=${JSON.stringify(contagem.por_classe)}`);
console.log(`P329_PORTOES ${portoes.length}/${vermelhos.length} lista_de_vermelhos=${JSON.stringify(vermelhos)}`);
console.log(`EMISSOR ${saidaJson.emissor.bytes} ${saidaJson.emissor.md5} portao ${saidaJson.emissor.portao.bytes} ${saidaJson.emissor.portao.md5}`);
console.log(`REGISTO ${path.relative(RAIZ, alvo)} bytes=${readFileSync(alvo).length} md5=${md5(readFileSync(alvo))}`);
if (vermelhos.length) { console.log('P329_VERMELHO'); process.exitCode = 1; }
