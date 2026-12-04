// Anexo do bloco SM.135 no diario de auditoria, com guardas de estado lido do disco.
// Uso: node scripts/fim-de-ciclo-sm135-anexa-o-bloco.mjs
// Regras: o bloco tem de comecar pela marca, o diario nao pode ter a marca, o diario tem de
//         terminar em nova linha e nao pode ter CR; as contagens sao de ocorrencias de \n,
//         por baterem com o contador de linhas do wc -l em ficheiro que termina em \n.

import { createHash } from "node:crypto";
import { readFileSync, writeFileSync, existsSync, statSync } from "node:fs";

const DIARIO = "C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta/docs/auditoria-bfr-conecta.md";
const BLOCO = "C:/Users/pcmac/Documents/Qoder/2026-11-15/2e9c4296/bloco-sm135.md";
const MARCA = "**SM.135.";

const md5 = (b) => createHash("md5").update(b).digest("hex");
const linhas = (s) => (s.match(/\n/g) || []).length;
const say = (t) => process.stdout.write(t + "\n");

if (!existsSync(BLOCO)) throw new Error("ABORTA: o ficheiro do bloco nao existe em " + BLOCO);
if (!existsSync(DIARIO)) throw new Error("ABORTA: o diario nao existe em " + DIARIO);

const blocoBuf = readFileSync(BLOCO);
const bloco = blocoBuf.toString("utf8");
const antesBuf = readFileSync(DIARIO);
const antes = antesBuf.toString("utf8");

if (bloco.trim().length === 0) throw new Error("ABORTA: o ficheiro do bloco esta vazio");
if (!bloco.startsWith(MARCA)) throw new Error("ABORTA: o bloco nao comeca pela marca " + MARCA);
if (antes.includes(MARCA)) throw new Error("ABORTA: o diario ja tem a marca " + MARCA + " - seria anexado duas vezes");
if (!antes.endsWith("\n")) throw new Error("ABORTA: o diario nao termina em nova linha, o anexo colaria na ultima linha");
if (antes.includes("\r") || bloco.includes("\r")) throw new Error("ABORTA: ha CR no diario ou no bloco, o anexo introduziria CRLF");

const seccoesAntes = (antes.match(/^\*\*SM\./gm) || []).length;
const seccoesDepoisAlvo = seccoesAntes + 1;

const novo = antes + "\n" + bloco;
const depoisBuf = Buffer.from(novo, "utf8");
if (novo.includes("\r")) throw new Error("ABORTA: o produto tem CR");
if ((novo.match(/^\*\*SM\./gm) || []).length !== seccoesDepoisAlvo) throw new Error("ABORTA: a contagem de cabecalhos SM nao bate com o esperado");
if (!novo.startsWith(antes)) throw new Error("ABORTA: o prefixo do diario nao ficou inalterado");

writeFileSync(DIARIO, depoisBuf, { flag: "w" });

const lidoDeVolta = readFileSync(DIARIO);
say(
  "ANEXO_FEITO em=" + new Date().toISOString() +
  " bloco_bytes=" + blocoBuf.length + " bloco_md5=" + md5(blocoBuf) +
  " bloco_linhas=" + linhas(bloco) +
  " diario_bytes_antes=" + antesBuf.length + " diario_md5_antes=" + md5(antesBuf) + " diario_linhas_antes=" + linhas(antes) +
  " diario_bytes_depois=" + lidoDeVolta.length + " diario_md5_depois=" + md5(lidoDeVolta) + " diario_linhas_depois=" + linhas(lidoDeVolta.toString("utf8"))
);
say("prefixo_inalterado=" + String(lidoDeVolta.toString("utf8").startsWith(antes)) +
    " cabecalhos_sm_antes=" + seccoesAntes + " cabecalhos_sm_depois=" + (lidoDeVolta.toString("utf8").match(/^\*\*SM\./gm) || []).length +
    " delta_bytes=" + (lidoDeVolta.length - antesBuf.length) + " delta_linhas=" + (linhas(lidoDeVolta.toString("utf8")) - linhas(antes)) +
    " bytes_do_ficheiro_no_disco=" + statSync(DIARIO).size);
const cauda = lidoDeVolta.toString("utf8").split("\n").filter((l) => l.trim().length > 0).slice(-1)[0];
say("ultima_linha_nao_branca_comeca_por=" + cauda.slice(0, 24) + " tem_marca=" + String(cauda.startsWith("- **")));
say("EMISSOR bytes=" + statSync("C:/Users/pcmac/Documents/Qoder/2026-11-15/2e9c4296/fim-de-ciclo-sm135-anexa-o-bloco.mjs").size + " md5=" + md5(readFileSync("C:/Users/pcmac/Documents/Qoder/2026-11-15/2e9c4296/fim-de-ciclo-sm135-anexa-o-bloco.mjs")));
