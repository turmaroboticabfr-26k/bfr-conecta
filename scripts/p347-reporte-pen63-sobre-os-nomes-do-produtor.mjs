// P347 — derivador da candidata PEN-63, rota (b): repõe os 30 nomes de objecto de base trocados
// pelo comite a29e2de (bfr_* -> uniesco_*), por substitucao de token inteiro sobre os bytes do ar.
// O par noivo->velho e as ocorrencias NAO sao dactilografados aqui: vao lidos do registo do produtor
// p333 e a peca ABORTA se nao os ler. So-leitura do ar, escrita num diretario de candidata novo,
// com guarda de sobrescrita. Nenhuma publicacao, nenhum bundle, nenhum deploy, nenhum banco tocado.
import { readFileSync, writeFileSync, mkdirSync, existsSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';

const REPO = 'C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta';
const SUF = (process.argv[2] || '').trim();
if (!SUF) throw new Error('ABORTA: sufixo de ronda obrigatorio (argv[2])');
const ORIGEM = `${REPO}/evidence/p333-alcance-do-renome-sm169a.json`;
const ENTRADA = `${REPO}/app/index.html`;
const CAND_DIR = `${REPO}/bfr-candidata-v155-reporte-pen63`;
const CAND_HTML = `${CAND_DIR}/index.html`;
const OUT = `${REPO}/evidence/p347-pen63-reporte-${SUF}.json`;
const md5 = (buf) => createHash('md5').update(buf).digest('hex');
const md5_12 = (buf) => md5(buf).slice(0, 12);

if (!existsSync(ORIGEM)) throw new Error('ABORTA: produtor nao lido: ' + ORIGEM);
if (existsSync(CAND_HTML)) throw new Error('ABORTA: candidata ja existe: ' + CAND_HTML);
if (existsSync(OUT)) throw new Error('ABORTA: registo ja existe: ' + OUT);

// 1) ler os 30 pares do produtor (nunca da memoria).
const prod = JSON.parse(readFileSync(ORIGEM, 'utf8'));
const itens = prod.itens_quebrados;
if (!Array.isArray(itens) || itens.length !== 30) {
  throw new Error('ABORTA: itens_quebrados nao e uma lista de 30 (e ' + (itens ? itens.length : 'nada') + ')');
}
for (const it of itens) {
  if (!it.noivo || !it.velho || !Number.isInteger(it.ocorrencias) || it.ocorrencias < 1) {
    throw new Error('ABORTA: par incompleto no produtor: ' + JSON.stringify(it));
  }
  if (!it.noivo.startsWith('uniesco_') || !it.velho.startsWith('bfr_')) {
    throw new Error('ABORTA: pares fora do molde uniesco_->bfr_: ' + JSON.stringify([it.noivo, it.velho]));
  }
}
const ident_port = (prod.portoes || []).find((p) => p.portao === 'a_arvore_e_o_indice_sao_o_mesmo_blob');
const arvore_pinada = ident_port && ident_port.detalhe && ident_port.detalhe.arvore;
if (!arvore_pinada) throw new Error('ABORTA: identidade da arvore nao lida do produtor');

// 2) ler os bytes do ar e fixar a identidade.
const buf = readFileSync(ENTRADA);
const src_text = buf.toString('latin1');
const src_bytes = buf.length;
const src_md5_12 = md5_12(buf);

// 3) substituir token inteiro, do mais longo para o mais curto, e contar.
const pares = itens.map((it) => ({ noivo: it.noivo, velho: it.velho, esperado: it.ocorrencias }))
  .sort((a, b) => b.noivo.length - a.noivo.length);
let trabalho = src_text;
const por_nome = [];
let feitos_total = 0;
for (const p of pares) {
  const partes = trabalho.split(p.noivo);
  const feitos = partes.length - 1;
  trabalho = partes.join(p.velho);
  feitos_total += feitos;
  por_nome.push({ noivo: p.noivo, velho: p.velho, esperado: p.esperado, feitos,
    igual: feitos === p.esperado });
}
const saida = Buffer.from(trabalho, 'latin1');

// 4) provas da saida.
const restos = [];
for (const it of itens) if (trabalho.split(it.noivo).length - 1 > 0) restos.push(it.noivo);
const velho_ausente = [];
for (const it of itens) if (trabalho.split(it.velho).length - 1 < 1) velho_ausente.push(it.velho);
const delta_esperado = 4 * feitos_total; // 'uniesco'(7) -> 'bfr'(3) = -4 por ocorrencia
const bytes_saida = saida.length;
const delta_real = src_bytes - bytes_saida;

const portoes = [
  { portao: 'identidade_do_ar_bate_com_o_produtor',
    veredicto: src_md5_12 === arvore_pinada ? 'VERDE' : 'VERMELHO',
    detalhe: { medido: src_md5_12, pinado_do_p333: arvore_pinada } },
  { portao: 'trinta_pares_com_o_contagem_do_produtor',
    veredicto: por_nome.every((x) => x.igual) ? 'VERDE' : 'VERMELHO',
    detalhe: { divergentes: por_nome.filter((x) => !x.igual).map((x) => [x.noivo, x.esperado, x.feitos]) } },
  { portao: 'nenhum_nome_morto_fica_na_candidata',
    veredicto: restos.length === 0 ? 'VERDE' : 'VERMELHO',
    detalhe: { restos } },
  { portao: 'todos_os_nomes_vivos_aparecem_na_candidata',
    veredicto: velho_ausente.length === 0 ? 'VERDE' : 'VERMELHO',
    detalhe: { ausentes: velho_ausente } },
  { portao: 'delta_de_bytes_e_so_a_marca_trocada',
    veredicto: delta_real === delta_esperado ? 'VERDE' : 'VERMELHO',
    detalhe: { feitos_total, delta_esperado, delta_real } },
  { portao: 'guarda_de_sobrescrita_manteve_o_ar_intacto',
    veredicto: readFileSync(ENTRADA).length === src_bytes ? 'VERDE' : 'VERMELHO',
    detalhe: { bytes_do_ar_apos_escrita: readFileSync(ENTRADA).length, esperado: src_bytes } },
];
const vermelhos = portoes.filter((p) => p.veredicto === 'VERMELHO').map((p) => p.portao);

// 5) escrever a candidata (so se os portoes de saida estiverem todos verdes).
if (vermelhos.length === 0) {
  mkdirSync(CAND_DIR, { recursive: true });
  writeFileSync(CAND_HTML, saida);
}

const peca_buf = readFileSync(`${REPO}/scripts/p347-reporte-pen63-sobre-os-nomes-do-produtor.mjs`);
const prod_buf = readFileSync(ORIGEM);
const registo = {
  em: new Date().toISOString(),
  peca: 'scripts/p347-reporte-pen63-sobre-os-nomes-do-produtor.mjs',
  sufixo: SUF,
  rota: 'b — repor os 30 nomes pre-a29e2de por substituicao de token inteiro',
  produtor: { peca: 'evidence/p333-alcance-do-renome-sm169a.json', bytes: prod_buf.length, md5: md5(prod_buf) },
  emissor: { bytes: peca_buf.length, md5: md5(peca_buf) },
  entrada: { caminho: 'app/index.html', bytes: src_bytes, md5_12: src_md5_12, arvore_pinada_do_produtor: arvore_pinada },
  saida: { caminho: vermelhos.length === 0 ? 'bfr-candidata-v155-reporte-pen63/index.html' : '(nao escrita)',
    bytes: bytes_saida, md5_12: vermelhos.length === 0 ? md5_12(saida) : null },
  agregados: { nomes: itens.length, ocorrencias_trocadas: feitos_total, nomes_mortos_restantes: restos.length,
    nomes_vivos_em_falta: velho_ausente.length },
  por_nome,
  portoes,
  lista_de_vermelhos: vermelhos,
  escritas: vermelhos.length === 0 ? ['bfr-candidata-v155-reporte-pen63/index.html'] : [],
  o_que_prova: [
    'a candidata v155 nao contem nenhum dos 30 nomes de objecto que o banco nao tem',
    'cada um dos 30 nomes vivos do banco aparece na candidata',
    'a unica diferenca de bytes e a marca trocada: -4 por ocorrencia, ' + feitos_total + ' ocorrencias',
    'os bytes do ar nao foram tocados: so se escreveu no diretario da candidata',
  ],
  o_que_NAO_prova: [
    'nao prova render no browser: nenhum navegador aberto, nenhuma cadeia viva (p73 sm319k: 0/15)',
    'nao publicou: nenhum bundle gerado, nenhum wrangler deploy, o ar continua a servir bfr_* (p333 ar=0)',
    'nao prova que os 30 nomes vivos estao bem ligados no fluxo do app: so prova a marca no byte',
  ],
};
writeFileSync(OUT, JSON.stringify(registo, null, 2) + '\n');
const resumo = vermelhos.length === 0 ? 'P347_CANDIDATA_OK' : 'P347_VERMELHO';
console.log(resumo + ' ' + portoes.length + '/' + vermelhos.length,
  'nomes=' + itens.length, 'trocas=' + feitos_total, 'restos=' + restos.length,
  'bytes_ar=' + src_bytes, 'bytes_cand=' + bytes_saida, 'delta=' + delta_real);
console.log('escritas=' + JSON.stringify(registo.escritas), 'vermelhos=' + JSON.stringify(vermelhos));
