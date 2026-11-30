// PEN-22 CI — peça de processo que verifica: nenhuma função nova nasce com EXECUTE a anon.
// O Supabase dá EXECUTE a `anon` por default em funções novas (docs §11 risco 3). Esta peça
// corre antes e depois de qualquer DDL que crie funções, e verifica que o conjunto de funções
// com EXECUTE a anon não cresceu. Se cresceu, a função nova não foi fechada e o CI chumba.
//
// Modo de uso:
//   node scripts/p228-ci-funcao-nova-sem-execute-anon.mjs --antes=<ficheiro> --depois=<ficheiro>
//
// Os ficheiros --antes e --depois são artefactos do fin2-higiene-rm62.mjs (campo pen22_funcoes).
// A peça compara os dois conjuntos e reporta:
//   - funções novas (no depois, não no antes)
//   - funções novas com EXECUTE a anon (a falha que o CI tem de apanhar)
//   - funções que deixaram de ter EXECUTE a anon (o fecho esperado)
//
// Modo --fixtures: corre os testes sem banco, prova que a régua tem positivo e negativo.
import { readFileSync } from "node:fs";

function extraiFuncoes(artefacto) {
  if (!artefacto.pen22_funcoes || !Array.isArray(artefacto.pen22_funcoes)) {
    throw new Error("ABORTA: artefacto sem campo pen22_funcoes — não é saída do fin2-higiene-rm62");
  }
  return artefacto.pen22_funcoes.map((f) => ({
    nome: f.nome,
    anon_execute: Boolean(f.anon_execute),
    public_execute: Boolean(f.public_execute),
  }));
}

function comparaConjuntos(antes, depois) {
  const antesNomes = new Set(antes.map((f) => f.nome));
  const depoisNomes = new Set(depois.map((f) => f.nome));
  const depoisPorNome = new Map(depois.map((f) => [f.nome, f]));
  const antesPorNome = new Map(antes.map((f) => [f.nome, f]));

  const funcoesNovas = [];
  const funcoesNovasComExecuteAnon = [];
  const funcoesFechadas = [];
  const funcoesAbertas = [];

  for (const f of depois) {
    if (!antesNomes.has(f.nome)) {
      funcoesNovas.push(f.nome);
      if (f.anon_execute) funcoesNovasComExecuteAnon.push(f.nome);
    }
  }

  for (const f of antes) {
    const d = depoisPorNome.get(f.nome);
    if (!d) continue;
    if (f.anon_execute && !d.anon_execute) funcoesFechadas.push(f.nome);
    if (!f.anon_execute && d.anon_execute) funcoesAbertas.push(f.nome);
  }

  const funcoesRemovidas = [];
  for (const nome of antesNomes) {
    if (!depoisNomes.has(nome)) funcoesRemovidas.push(nome);
  }

  return {
    funcoes_novas: funcoesNovas.sort(),
    funcoes_novas_com_execute_anon: funcoesNovasComExecuteAnon.sort(),
    funcoes_fechadas: funcoesFechadas.sort(),
    funcoes_abertas: funcoesAbertas.sort(),
    funcoes_removidas: funcoesRemovidas.sort(),
    total_antes: antes.length,
    total_depois: depois.length,
  };
}

if (process.argv.includes("--fixtures")) {
  const cs = [];
  const add = (nome, fn) => cs.push({ nome, fn });

  add("positivo_funcao_nova_sem_execute_anon_nao_morde", () => {
    const antes = [{ nome: "f1", anon_execute: false }, { nome: "f2", anon_execute: true }];
    const depois = [...antes, { nome: "f3", anon_execute: false }];
    const r = comparaConjuntos(antes, depois);
    return r.funcoes_novas.length === 1 && r.funcoes_novas[0] === "f3" && r.funcoes_novas_com_execute_anon.length === 0;
  });

  add("negativo_funcao_nova_com_execute_anon_morde", () => {
    const antes = [{ nome: "f1", anon_execute: false }];
    const depois = [...antes, { nome: "f2", anon_execute: true }];
    const r = comparaConjuntos(antes, depois);
    return r.funcoes_novas_com_execute_anon.length === 1 && r.funcoes_novas_com_execute_anon[0] === "f2";
  });

  add("positivo_funcao_fechada_e_reportada", () => {
    const antes = [{ nome: "f1", anon_execute: true }];
    const depois = [{ nome: "f1", anon_execute: false }];
    const r = comparaConjuntos(antes, depois);
    return r.funcoes_fechadas.length === 1 && r.funcoes_fechadas[0] === "f1" && r.funcoes_novas.length === 0;
  });

  add("negativo_funcao_reaberta_e_reportada", () => {
    const antes = [{ nome: "f1", anon_execute: false }];
    const depois = [{ nome: "f1", anon_execute: true }];
    const r = comparaConjuntos(antes, depois);
    return r.funcoes_abertas.length === 1 && r.funcoes_abertas[0] === "f1";
  });

  add("positivo_funcao_removida_e_reportada", () => {
    const antes = [{ nome: "f1", anon_execute: false }, { nome: "f2", anon_execute: true }];
    const depois = [{ nome: "f1", anon_execute: false }];
    const r = comparaConjuntos(antes, depois);
    return r.funcoes_removidas.length === 1 && r.funcoes_removidas[0] === "f2";
  });

  add("positivo_conjuntos_iguais_nao_reporta_nada", () => {
    const antes = [{ nome: "f1", anon_execute: false }, { nome: "f2", anon_execute: true }];
    const depois = [...antes];
    const r = comparaConjuntos(antes, depois);
    return r.funcoes_novas.length === 0 && r.funcoes_fechadas.length === 0 && r.funcoes_abertas.length === 0 && r.funcoes_removidas.length === 0;
  });

  add("negativo_artefacto_sem_campo_aborta", () => {
    try { extraiFuncoes({}); return false; } catch (e) { return /ABORTA/.test(String(e.message)); }
  });

  add("positivo_extrai_funcoes_de_artefacto_valido", () => {
    const artefacto = { pen22_funcoes: [{ nome: "f1", anon_execute: true, public_execute: false }] };
    const r = extraiFuncoes(artefacto);
    return r.length === 1 && r[0].nome === "f1" && r[0].anon_execute === true;
  });

  const faltas = cs.filter((c) => !c.fn());
  cs.forEach((c) => console.log((faltas.includes(c) ? "FALTA " : "OK     ") + c.nome));
  console.log("P228_FIXTURES " + (cs.length - faltas.length) + "/" + cs.length);
  process.exit(faltas.length ? 1 : 0);
}

const antesPath = process.argv.find((a) => a.startsWith("--antes="))?.slice(8);
const depoisPath = process.argv.find((a) => a.startsWith("--depois="))?.slice(9);

if (!antesPath || !depoisPath) {
  console.log("Uso: node scripts/p228-ci-funcao-nova-sem-execute-anon.mjs --antes=<ficheiro> --depois=<ficheiro>");
  console.log("     node scripts/p228-ci-funcao-nova-sem-execute-anon.mjs --fixtures");
  process.exit(1);
}

const antes = extraiFuncoes(JSON.parse(readFileSync(antesPath, "utf8")));
const depois = extraiFuncoes(JSON.parse(readFileSync(depoisPath, "utf8")));
const r = comparaConjuntos(antes, depois);

console.log(`P228_CI_PEN22`);
console.log(`  funções novas: ${r.funcoes_novas.length}`);
console.log(`  funções novas com EXECUTE a anon: ${r.funcoes_novas_com_execute_anon.length}`);
if (r.funcoes_novas_com_execute_anon.length > 0) {
  console.log(`  VERMELHO: ${r.funcoes_novas_com_execute_anon.join(", ")}`);
}
console.log(`  funções fechadas (deixaram de ter EXECUTE a anon): ${r.funcoes_fechadas.length}`);
if (r.funcoes_fechadas.length > 0) {
  console.log(`  VERDE: ${r.funcoes_fechadas.join(", ")}`);
}
console.log(`  funções reabertas (voltaram a ter EXECUTE a anon): ${r.funcoes_abertas.length}`);
if (r.funcoes_abertas.length > 0) {
  console.log(`  VERMELHO: ${r.funcoes_abertas.join(", ")}`);
}
console.log(`  funções removidas: ${r.funcoes_removidas.length}`);

const falhas = r.funcoes_novas_com_execute_anon.length + r.funcoes_abertas.length;
if (falhas > 0) {
  console.log(`P228_CI_VERMELHO ${falhas} falha(s) — funções novas com EXECUTE a anon ou funções reabertas`);
  process.exit(1);
}
console.log(`P228_CI_VERDE 0 falhas · ${r.funcoes_novas.length} funções novas sem EXECUTE a anon`);
process.exit(0);
