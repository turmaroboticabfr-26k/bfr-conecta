#!/usr/bin/env node
// P232 — CENSO DA MARCA ANTIGA POR FAMILIA no embed HTML do bundle v147 (30/11). O p231 prova que toda a
// ocorrencia em minusculas tem classe; esta peca mede tambem a familia em MAIUSCULAS, que nunca esteve nas
// cinco familias do p229 (hifen, underscore, camelo-minusculo, solta, solta-maiuscula), e da os nomes.
// Uso: node scripts/p232-censo-da-marca-por-familia.mjs <sufixo>
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const DIR = 'C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta';
const SUF = String(process.argv[2] || '').trim();
if (!/^[a-z0-9]{2,12}$/.test(SUF)) throw new Error('ABORTA: sufixo em falta ou com forma inesperada');
const BUNDLE = DIR + '/worker-deploy-v147-renome-uniesco';
const EV = DIR + '/evidence/p232-censo-marca-v147-' + SUF + '.json';
for (const f of [BUNDLE + '/worker.mjs', BUNDLE + '/esperado-v147.json']) if (!existsSync(f)) throw new Error('ABORTA: falta em disco ' + f.replace(DIR + '/', ''));
if (existsSync(EV)) throw new Error('ABORTA: ' + EV.replace(DIR + '/', '') + ' existe — use outro sufixo');

const CH = (...c) => String.fromCharCode(...c);
const MIN = CH(98, 102, 114);
const MAI = CH(66, 70, 82);
const md5 = (b) => createHash('md5').update(Buffer.isBuffer(b) ? b : Buffer.from(String(b))).digest('hex');
const B = (s) => Buffer.byteLength(s);
const PECA_TXT = readFileSync(fileURLToPath(import.meta.url), 'utf8');

const src = readFileSync(BUNDLE + '/worker.mjs', 'utf8');
const extrai = (s, marcador) => {
  const j = s.indexOf(marcador);
  if (j < 0) return null;
  const q = s.indexOf('"', j + marcador.length);
  if (q < 0) return null;
  let k = q + 1;
  for (;;) {
    const c = s.indexOf('"', k);
    if (c < 0) return null;
    let bs = 0, i = c - 1;
    while (s[i] === '\\') { bs++; i--; }
    if (bs % 2 === 0) return JSON.parse(s.slice(q, c + 1));
    k = c + 1;
  }
};
const html = extrai(src, 'const HTML = ');
if (!html) throw new Error('ABORTA: embed HTML nao extraivel do worker do bundle');
const esperado = JSON.parse(readFileSync(BUNDLE + '/esperado-v147.json', 'utf8'));
if (md5(html) !== esperado.htmlMd5 || B(html) !== esperado.htmlBytes) throw new Error('ABORTA: embed do bundle diverge da certidao p230');

const host = MIN + '-conecta.turmarobotic' + 'a' + MIN + '.workers.dev';
const hostRanges = [];
for (let j = html.indexOf(host); j >= 0; j = html.indexOf(host, j + 1)) hostRanges.push([j, j + host.length]);
const dentroDoHost = (i) => hostRanges.some(([a, b]) => i >= a && i < b);
const ocorrenciasDe = (tok) => {
  const out = [];
  for (let i = html.indexOf(tok); i >= 0; i = html.indexOf(tok, i + 1)) out.push(i);
  return out;
};

const min = ocorrenciasDe(MIN);
const classesMin = { dentro_do_host_de_infra: 0, identificador_snake_case: 0, global_do_codigo: 0, outro: 0 };
const nomesSnake = new Set();
const prefixosDinamicos = new Set();
const globais = new Set();
const amostrasMinOutro = [];
for (const i of min) {
  if (dentroDoHost(i)) { classesMin.dentro_do_host_de_infra += 1; continue; }
  const antes = html.slice(Math.max(0, i - 2), i);
  const depois = html.slice(i + MIN.length, i + MIN.length + 60);
  const mSnake = /^_[a-z0-9]/.test(depois) && /^($|[^A-Za-z0-9_])/.test(antes.slice(-1));
  if (mSnake) {
    const nome = (MIN + depois).match(new RegExp('^' + MIN + '_[a-z0-9_]+'))[0];
    nomesSnake.add(nome);
    if (html.slice(i + nome.length, i + nome.length + 1) === '$') prefixosDinamicos.add(nome);
    classesMin.identificador_snake_case += 1; continue;
  }
  if (antes.endsWith('__')) {
    globais.add((MIN + depois).match(new RegExp('^' + MIN + '[A-Za-z0-9_]*'))[0]);
    classesMin.global_do_codigo += 1; continue;
  }
  classesMin.outro += 1;
  if (amostrasMinOutro.length < 10) amostrasMinOutro.push(html.slice(Math.max(0, i - 80), i + 80));
}
const somaMin = classesMin.dentro_do_host_de_infra + classesMin.identificador_snake_case + classesMin.global_do_codigo + classesMin.outro;

const mai = ocorrenciasDe(MAI);
const classesMai = { camelo_maiusculo: 0, solta_maiuscula: 0, outro: 0 };
const nomesCamelo = new Set();
const amostrasMaiOutro = [];
for (const i of mai) {
  const depois = html.slice(i + MAI.length, i + MAI.length + 60);
  const antes1 = html[i - 1] || '';
  const prox1 = html[i + MAI.length] || '';
  const nome = (MAI + depois).match(new RegExp('^' + MAI + '[A-Za-z0-9_]*'))[0];
  if (/^[A-Z]/.test(depois)) { nomesCamelo.add(nome); classesMai.camelo_maiusculo += 1; continue; }
  const solta = !/[A-Za-z0-9_]/.test(antes1) && !/[A-Za-z0-9_]/.test(prox1);
  if (solta) { classesMai.solta_maiuscula += 1; continue; }
  classesMai.outro += 1;
  if (amostrasMaiOutro.length < 10) amostrasMaiOutro.push(html.slice(Math.max(0, i - 80), i + 80));
}
const somaMai = classesMai.camelo_maiusculo + classesMai.solta_maiuscula + classesMai.outro;

const out = {
  veredito: (classesMin.outro === 0 && classesMai.outro === 0 ? 'P232_CENSO_OK' : 'P232_CENSO_VERMELHO') + ' min=' + min.length + ' mai=' + mai.length,
  em: new Date().toISOString(), sufixo: SUF, programa: 'scripts/p232-censo-da-marca-por-familia.mjs',
  emissor_bytes: B(PECA_TXT), emissor_md5: md5(PECA_TXT), publicado: false,
  html_md5: md5(html), html_bytes: B(html),
  minusculas: { total: min.length, classes: classesMin, soma_classes: somaMin, nomes_snake: [...nomesSnake].sort(), prefixos_dinamicos: [...prefixosDinamicos].sort(), globais: [...globais].sort(), amostras_outro: amostrasMinOutro },
  maiusculas: { total: mai.length, classes: classesMai, soma_classes: somaMai, nomes_camelo: [...nomesCamelo].sort(), amostras_outro: amostrasMaiOutro },
  o_que_prova: 'as quantidades e os nomes de cada classe de residuo da marca antiga no embed que vai ao ar: host de infra, identificadores snake (contrato de dados), globais de codigo em minusculas e a familia camelo-maiuscula que o p229 nunca cobriu',
  o_que_NAO_prova: 'nada sobre o ar (o deploy nao aconteceu); nomes_snake inclui RPCs e tabelas sem distinguir o objeto no banco; um nome terminado em _ e prefixo dinamico (concatenacao em runtime) e aparece truncado',
};
writeFileSync(EV, JSON.stringify(out, null, 2) + '\n');
console.log(out.veredito + ' — minusculas=' + JSON.stringify(classesMin) + ' · maiusculas=' + JSON.stringify(classesMai) + ' · nomes_camelo=' + JSON.stringify([...nomesCamelo].sort()).slice(0, 400) + ' · dinamicos=' + JSON.stringify([...prefixosDinamicos].sort()));
process.exit(classesMin.outro === 0 && classesMai.outro === 0 ? 0 : 1);
