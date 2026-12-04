// Anexo do adendo medido ao bloco SM.135, com guardas de estado lidas do disco.
// Uso: node scripts/fim-de-ciclo-sm135-anexa-o-adendo.mjs
// Regras do anexo de adendo (diferem do anexo de bloco): o adendo NAO pode trazer cabecalho
//         `**SM.` novo, porque a familia da regua de cabecalhos conta blocos e um adendo nao e
//         bloco; tem de comecar pela marca de adendo; o diario tem de conter o bloco a que o
//         adendo se refere e nao pode conter a marca do adendo; o ultimo cabecalho `**SM.` do
//         diario tem de ser o do bloco alvo, senao o adendo colaria noutro ciclo; termina em \n
//         e nao ha CR de nenhum dos lados. As contagens sao de \n por baterem com o wc -l.

import { createHash } from "node:crypto";
import { readFileSync, writeFileSync, existsSync, statSync } from "node:fs";

const DIARIO = "C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta/docs/auditoria-bfr-conecta.md";
const ADENDO = "C:/Users/pcmac/Documents/Qoder/2026-11-15/2e9c4296/adendo-sm135.md";
const EMISSOR = "C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta/scripts/fim-de-ciclo-sm135-anexa-o-adendo.mjs";
const MARCA_BLOCO = "**SM.135.";
const MARCA_ADENDO = "- **Adendo §SM.135";

const md5 = (b) => createHash("md5").update(b).digest("hex");
const linhas = (s) => (s.match(/\n/g) || []).length;
const cabecalhos = (s) => (s.match(/^\*\*SM\./gm) || []).length;
const say = (t) => process.stdout.write(t + "\n");

if (!existsSync(ADENDO)) throw new Error("ABORTA: o ficheiro do adendo nao existe em " + ADENDO);
if (!existsSync(DIARIO)) throw new Error("ABORTA: o diario nao existe em " + DIARIO);
if (!existsSync(EMISSOR)) throw new Error("ABORTA: a peca emissora nao esta versionada em " + EMISSOR);

const adendoBuf = readFileSync(ADENDO);
const adendo = adendoBuf.toString("utf8");
const antesBuf = readFileSync(DIARIO);
const antes = antesBuf.toString("utf8");

if (adendo.trim().length === 0) throw new Error("ABORTA: o ficheiro do adendo esta vazio");
if (!adendo.startsWith(MARCA_ADENDO)) throw new Error("ABORTA: o adendo nao comeca pela marca " + MARCA_ADENDO);
if (/^\*\*SM\./m.test(adendo)) throw new Error("ABORTA: o adendo traz cabecalho de bloco, e adendo nao e bloco");
if (!antes.includes(MARCA_BLOCO)) throw new Error("ABORTA: o diario nao tem o bloco " + MARCA_BLOCO + " a que este adendo pertence");
if (antes.includes(MARCA_ADENDO)) throw new Error("ABORTA: o diario ja tem a marca do adendo - seria anexado duas vezes");
if (!antes.endsWith("\n")) throw new Error("ABORTA: o diario nao termina em nova linha, o anexo colaria na ultima linha");
if (antes.includes("\r") || adendo.includes("\r")) throw new Error("ABORTA: ha CR no diario ou no adendo, o anexo introduziria CRLF");

const linhasDoDiario = antes.split("\n");
const indiceUltimoCabecalho = linhasDoDiario.reduce((acc, l, i) => (l.startsWith("**SM.") ? i : acc), -1);
const ultimaLinhaDeCabecalho = linhasDoDiario[indiceUltimoCabecalho] || "";
if (!ultimaLinhaDeCabecalho.startsWith(MARCA_BLOCO)) {
  throw new Error("ABORTA: o ultimo cabecalho SM do diario nao e o do bloco alvo - comeca por " + ultimaLinhaDeCabecalho.slice(0, 24));
}

const seccoesAntes = cabecalhos(antes);
const novo = antes + "\n" + adendo;
if (novo.includes("\r")) throw new Error("ABORTA: o produto tem CR");
if (cabecalhos(novo) !== seccoesAntes) throw new Error("ABORTA: o adendo mudou a contagem de cabecalhos SM");
if (!novo.startsWith(antes)) throw new Error("ABORTA: o prefixo do diario nao ficou inalterado");
if (!novo.includes(MARCA_ADENDO)) throw new Error("ABORTA: o produto nao contem a marca do adendo");

writeFileSync(DIARIO, novo, { flag: "w" });

const lido = readFileSync(DIARIO);
const lidoTexto = lido.toString("utf8");
say(
  "ANEXO_ADENDO_FEITO em=" + new Date().toISOString() +
  " adendo_bytes=" + adendoBuf.length + " adendo_md5=" + md5(adendoBuf) + " adendo_linhas=" + linhas(adendo) +
  " diario_bytes_antes=" + antesBuf.length + " diario_md5_antes=" + md5(antesBuf) + " diario_linhas_antes=" + linhas(antes) +
  " diario_bytes_depois=" + lido.length + " diario_md5_depois=" + md5(lido) + " diario_linhas_depois=" + linhas(lidoTexto)
);
say(
  "prefixo_inalterado=" + String(lidoTexto.startsWith(antes)) +
  " cabecalhos_sm_antes=" + seccoesAntes + " cabecalhos_sm_depois=" + cabecalhos(lidoTexto) +
  " delta_bytes=" + (lido.length - antesBuf.length) + " delta_linhas=" + (linhas(lidoTexto) - linhas(antes)) +
  " bytes_no_disco=" + statSync(DIARIO).size +
  " linha_do_ultimo_cabecalho=" + (indiceUltimoCabecalho + 1)
);
const cauda = lidoTexto.split("\n").filter((l) => l.trim().length > 0).slice(-1)[0];
say("ultima_linha_nao_branca_comeca_por=" + cauda.slice(0, 24) + " e_marca_de_adendo=" + String(cauda.startsWith(MARCA_ADENDO)));
const emissorBuf = readFileSync(EMISSOR);
say("EMISSOR bytes=" + emissorBuf.length + " md5=" + md5(emissorBuf));
