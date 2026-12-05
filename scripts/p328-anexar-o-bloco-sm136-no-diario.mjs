// P328 — Anexo do bloco SM.136 no diario de auditoria, com as guardas de estado lido do disco.
// Porque: o anexo e a unica escrita que este passo faz e e irreversivel por comite alheio; as guardas
// existem para o caso de o diario ter mudado entre medir e escrever. Molde do `fim-de-ciclo-sm135-anexa-o-bloco.mjs`,
// com os dois caminhos por argumento (caminho lembrado aponta para outro ficheiro) e a pegada do emissor
// lida do proprio ficheiro-corrida, nao de uma copia de sessao.
// Uso: node scripts/p328-anexar-o-bloco-sm136-no-diario.mjs <diario> <bloco>
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const MARCA = '**SM.136.';
const md5 = (b) => createHash('md5').update(b).digest('hex');
const linhas = (s) => (s.match(/\n/g) || []).length;
const say = (t) => process.stdout.write(t + '\n');

const DIARIO = process.argv[2];
const BLOCO = process.argv[3];
if (!DIARIO) { say('ABORTA: falta argv[2] = caminho do diario'); process.exit(2); }
if (!BLOCO) { say('ABORTA: falta argv[3] = caminho do bloco'); process.exit(2); }
if (!existsSync(BLOCO)) { say('ABORTA: o ficheiro do bloco nao existe em ' + BLOCO); process.exit(2); }
if (!existsSync(DIARIO)) { say('ABORTA: o diario nao existe em ' + DIARIO); process.exit(2); }

const blocoBuf = readFileSync(BLOCO);
const bloco = blocoBuf.toString('utf8');
const antesBuf = readFileSync(DIARIO);
const antes = antesBuf.toString('utf8');

if (bloco.trim().length === 0) { say('ABORTA: o ficheiro do bloco esta vazio'); process.exit(2); }
if (!bloco.startsWith(MARCA)) { say('ABORTA: o bloco nao comeca pela marca ' + MARCA); process.exit(2); }
if (antes.includes(MARCA)) { say('ABORTA: o diario ja tem a marca ' + MARCA + ' - seria anexado duas vezes'); process.exit(2); }
if (!antes.endsWith('\n')) { say('ABORTA: o diario nao termina em nova linha, o anexo colaria na ultima linha'); process.exit(2); }
if (antes.includes('\r') || bloco.includes('\r')) { say('ABORTA: ha CR no diario ou no bloco, o anexo introduziria CRLF'); process.exit(2); }

const seccoesAntes = (antes.match(/^\*\*SM\./gm) || []).length;
const seccoesDepoisAlvo = seccoesAntes + 1;
const novo = antes + '\n' + bloco;
if (novo.includes('\r')) { say('ABORTA: o produto tem CR'); process.exit(2); }
if ((novo.match(/^\*\*SM\./gm) || []).length !== seccoesDepoisAlvo) { say('ABORTA: a contagem de cabecalhos SM nao bate com o esperado'); process.exit(2); }
if (!novo.startsWith(antes)) { say('ABORTA: o prefixo do diario nao ficou inalterado'); process.exit(2); }

writeFileSync(DIARIO, Buffer.from(novo, 'utf8'), { flag: 'w' });

const lidoDeVolta = readFileSync(DIARIO);
const volta = lidoDeVolta.toString('utf8');
say('ANEXO_FEITO em=' + new Date().toISOString() +
  ' marca=' + MARCA +
  ' bloco_bytes=' + blocoBuf.length + ' bloco_md5=' + md5(blocoBuf) + ' bloco_linhas=' + linhas(bloco) +
  ' diario_bytes_antes=' + antesBuf.length + ' diario_md5_antes=' + md5(antesBuf) + ' diario_linhas_antes=' + linhas(antes) +
  ' diario_bytes_depois=' + lidoDeVolta.length + ' diario_md5_depois=' + md5(lidoDeVolta) + ' diario_linhas_depois=' + linhas(volta));
say('prefixo_inalterado=' + String(volta.startsWith(antes)) +
  ' cabecalhos_sm_antes=' + seccoesAntes + ' cabecalhos_sm_depois=' + (volta.match(/^\*\*SM\./gm) || []).length +
  ' cabecalhos_sm_alvo=' + seccoesDepoisAlvo +
  ' delta_bytes=' + (lidoDeVolta.length - antesBuf.length) + ' delta_linhas=' + (linhas(volta) - linhas(antes)) +
  ' bytes_do_ficheiro_no_disco=' + statSync(DIARIO).size);
const cauda = volta.split('\n').filter((l) => l.trim().length > 0).slice(-1)[0];
const pontas = bloco.split('\n').filter((l) => l.trim().length > 0);
say('ultima_linha_nao_branca_comeca_por=' + cauda.slice(0, 24) + ' tem_marca=' + String(cauda.startsWith('- **')));
say('bloco_primeira_linha=' + pontas[0].slice(0, 40) + ' bloco_ultima_linha=' + pontas[pontas.length - 1].slice(0, 40));
const EMISSOR = fileURLToPath(import.meta.url);
say('EMISSOR ficheiro=' + EMISSOR + ' bytes=' + readFileSync(EMISSOR).length + ' md5=' + md5(readFileSync(EMISSOR)));
say('P328_FEITA escritas_no_banco=0 escritas_fora_do_diario=0');
