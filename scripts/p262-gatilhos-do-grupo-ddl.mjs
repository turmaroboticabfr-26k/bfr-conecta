// P262 -- LEITURA. De que palavra vive cada linha do grupo de DDL: objeto nomeado, palavra solta ou negacao.
//
// porque: a porta de DDL foi apresentada como «N linhas, a nomear a peca», e esse numero vem da predicacao
// do `scripts/p133-inventario-das-pendencias-abertas.mjs`, cuja familia de DDL casa a sigla `DDL` do mesmo
// modo que casa `polic` ou `grant`. Uma celula que escreve que nao precisa de DDL, ou que lista zero DDL no
// seu bloco de zeros, entra no grupo pela mesma porta que uma que nomeia uma policy. Esta peca nao decide o
// que o banco precisa: mede, linha a linha, qual alternativa do corpo da regex disparou, onde disparou, em
// que clausula, e separa as faces para que se veja quantos OK reais a porta pede.
//
// Regra lida do produtor, nunca re-dactilografada: o corpo da regex e as suas flags sao extraidos do fonte
// do p133 e a peca aborta se nao os le. Nada escreve no banco; so escreve o seu registo em `evidence/`.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const REPO = path.resolve(fileURLToPath(import.meta.url), '..', '..');
const PRODUTOR = 'scripts/p133-inventario-das-pendencias-abertas.mjs';
const NOME_DA_FAMILIA = 'OK de aplicacao de DDL';
const JANELA = 44;
const SUFIXO = process.env.P262_SUF;
if (!SUFIXO) {
  console.error('ABORTA: uso: P262_SUF=<sufixo> node scripts/p262-gatilhos-do-grupo-ddl.mjs <registo-p133.json>');
  process.exit(1);
}
const registoArg = process.argv[2];
if (!registoArg) {
  console.error('ABORTA: falta o caminho do registo do p133, que e argumento obrigatorio e lido do disco');
  process.exit(1);
}
const CAMINHO_DO_REGISTO = path.resolve(registoArg);
const OUT = path.join(REPO, 'evidence', 'p262-gatilhos-do-grupo-ddl-' + SUFIXO + '.json');
if (fs.existsSync(OUT)) {
  console.error('ABORTA: ' + OUT + ' existe - correr com P262_SUF=novo, nao por cima');
  process.exit(1);
}
const INSTANTE_DE_INICIO = Date.now();
const REL = (p) => path.relative(REPO, p).split(path.sep).join('/');
const pegada = (rel) => {
  const b = fs.readFileSync(path.join(REPO, rel));
  return { caminho_lido: rel, bytes: b.length, md5: createHash('md5').update(b).digest('hex') };
};

const fonte = fs.readFileSync(path.join(REPO, PRODUTOR), 'utf8');
const mAula = fonte.match(new RegExp("\\['" + NOME_DA_FAMILIA + "',\\s*/(.+?)/([a-z]*)\\]"));
if (!mAula) {
  console.error('ABORTA: a regex da familia nao foi lida do fonte do produtor - esta peca nao a re-dactilagrafa');
  process.exit(1);
}
const CORPO_DA_REGEX = mAula[1];
const FLAGS_DA_REGEX = mAula[2] || '';
const mEscapado = fonte.match(/const ESCAPADO = ([^;]+);/);
if (!mEscapado || !/String\.fromCharCode\(92\)/.test(mEscapado[1])) {
  console.error('ABORTA: a constante ESCAPADO do produtor nao foi lida como esperado - a celula e lida por outra via');
  process.exit(1);
}
const fontePegada = pegada(PRODUTOR);

const ramos = (() => {
  const fora = [];
  let prof = 0;
  let atual = '';
  for (let i = 0; i < CORPO_DA_REGEX.length; i++) {
    const ch = CORPO_DA_REGEX[i];
    if (ch === '(' || ch === '[' || ch === '{') prof++;
    if (ch === ')' || ch === ']' || ch === '}') prof--;
    if (ch === '|' && prof === 0 && CORPO_DA_REGEX[i - 1] !== '\\') {
      fora.push(atual);
      atual = '';
      continue;
    }
    atual += ch;
  }
  fora.push(atual);
  return fora.map((r) => r.trim()).filter(Boolean);
})();
if (ramos.length < 2) {
  console.error('ABORTA: a separacao de ramos deu ' + ramos.length + ' - o corpo da regex nao foi lido por inteiro');
  process.exit(1);
}
const ehRamoDeObjeto = (r) => /polic|grant|revoke|alter|create/.test(r);
const RAMOS_DE_OBJETO = ramos.filter(ehRamoDeObjeto);
const RAMOS_DE_PALAVRA = ramos.filter((r) => !ehRamoDeObjeto(r));

const MARCAS = ['nao', 'n' + String.fromCharCode(227) + 'o', 'nem', 'sem ', '0 ', 'nada', 'nunca', 'dispens'];
// Um `grant` lido dentro de `bfr_municipal_grants` e o nome duma mesa, nao a menciona dum privilegio a dar: a
// mesma face que o §SM.71 abriu para os gatilhos de accao lidos dentro dum caminho. As spanencias de backtick
// dao a classe propria a esses casos em vez de os contar como objeto.
const spansDeNome = (texto) => {
  const spans = [];
  let ini = -1;
  for (let i = 0; i < texto.length; i++) {
    if (texto[i] !== '`') continue;
    if (ini < 0) ini = i;
    else { spans.push([ini, i]); ini = -1; }
  }
  return spans;
};
const dentroDeNome = (spans, i) => spans.some(([a, b]) => i > a && i < b);
const ESC = new RegExp('[;:]|(?:(?<=\\S)\\.(?=\\s))');
const clausulasDe = (texto) => {
  const partes = [];
  let ini = 0;
  for (let i = 0; i < texto.length; i++) {
    if (ESC.test(texto[i])) {
      partes.push({ a: ini, b: i });
      ini = i + 1;
    }
  }
  partes.push({ a: ini, b: texto.length });
  return partes;
};
const clausulaDe = (texto, i) => {
  const c = clausulasDe(texto).find((p) => i >= p.a && i < p.b);
  return c || { a: 0, b: texto.length };
};
const janelaEmTorno = (texto, i, largura) =>
  texto.slice(Math.max(0, i - largura), Math.min(texto.length, i + largura + 1));
const marcasEm = (texto) => MARCAS.filter((m) => texto.includes(m));

// modo: 'clausula' = a frase que contem a ocorrencia; 'janela' = +/- JANELA caracteres; 'linha' = a linha toda
// do ledger. As tres regras correm sobre o mesmo texto, para que se veja quanto da particao depende do corte.
const ocorrenciasNa = (linha, ramo, modo) => {
  const re = new RegExp(ramo, FLAGS_DA_REGEX + 'g');
  const spans = spansDeNome(linha);
  const achados = [];
  let m;
  while ((m = re.exec(linha)) !== null) {
    if (m[0].length === 0) {
      re.lastIndex++;
      continue;
    }
    const cl = clausulaDe(linha, m.index);
    const contexto =
      modo === 'clausula' ? linha.slice(cl.a, cl.b) : modo === 'janela' ? janelaEmTorno(linha, m.index, JANELA) : linha;
    const marcas = marcasEm(contexto);
    const emNome = dentroDeNome(spans, m.index);
    achados.push({
      ramo,
      de_objeto: ehRamoDeObjeto(ramo),
      dentro_de_nome: emNome,
      casou: m[0],
      coluna: m.index + 1,
      classe: marcas.length
        ? 'negacao_ou_zeros'
        : !ehRamoDeObjeto(ramo)
          ? 'palavra_solta'
          : emNome ? 'objeto_em_nome' : 'objeto',
      marcas,
      clausula: { a: cl.a + 1, b: cl.b },
      contexto,
    });
  }
  return achados;
};
const classeDeLinha = (linha, modo) => {
  const oc = ramos.flatMap((r) => ocorrenciasNa(linha, r, modo));
  const porClasse = oc.reduce((acc, o) => {
    acc[o.classe] = (acc[o.classe] || 0) + 1;
    return acc;
  }, {});
  return {
    ocorrencias: oc.length,
    por_classe: porClasse,
    tem_objeto: (porClasse.objeto || 0) + (porClasse.objeto_em_nome || 0) > 0,
    tem_objeto_fora_de_nome: (porClasse.objeto || 0) > 0,
    so_objeto_em_nome: !(porClasse.objeto || 0) && (porClasse.objeto_em_nome || 0) > 0,
    so_negacao: oc.length > 0 && Object.keys(porClasse).length === 1 && !!porClasse.negacao_ou_zeros,
    oc,
  };
};
const contagemPeloCorpo = (linha) => {
  const re = new RegExp(CORPO_DA_REGEX, FLAGS_DA_REGEX + 'g');
  let n = 0;
  let m;
  while ((m = re.exec(linha)) !== null) {
    if (m[0].length === 0) {
      re.lastIndex++;
      continue;
    }
    n++;
  }
  return n;
};
const contagemPorRamos = (linha, lista) => lista.reduce((s, r) => s + ocorrenciasNa(linha, r, 'clausula').length, 0);

const FIXTURES = [
  { id: 'afirmativa_de_sigla', linha: 'falta DDL para a mesa nova', espera_classe: ['palavra_solta'] },
  { id: 'negacao_expressa', linha: 'nao escreve no banco e nao precisa de DDL', espera_classe: ['negacao_ou_zeros'] },
  { id: 'bloco_de_zeros', linha: 'Nada foi alterado nesta linha: 0 DDL, 0 escrita em banco', espera_classe: ['negacao_ou_zeros'] },
  { id: 'objeto_sem_marca', linha: 'conferir o grant da funcao nova', espera_classe: ['objeto'] },
  { id: 'duas_clausulas_diferentes', linha: '0 DDL nesta volta; a policy continua por criar', espera_classe: ['negacao_ou_zeros', 'objeto'] },
  { id: 'verbo_aplicar_solto', linha: 'a proxima volta vai aplicar a remocao das contas', espera_classe: ['palavra_solta'] },
  { id: 'objeto_em_clausula_negada', linha: 'a policy nao existe ainda; falta re-verificar o painel', espera_classe: ['negacao_ou_zeros'] },
  { id: 'objeto_so_dentro_de_nome', linha: 'a mesa `bfr_municipal_access_grants` esta no catalog', espera_classe: ['objeto_em_nome'] },
  { id: 'nome_e_prose_na_mesma_linha', linha: 'a `bfr_municipal_grants` e falta policy nova', espera_classe: ['objeto', 'objeto_em_nome'] },
];
const fixtures = FIXTURES.map((f) => {
  const obt = classeDeLinha(f.linha, 'clausula').oc.map((o) => o.classe);
  return { id: f.id, esperadas: f.espera_classe, obtidas: obt, bate: JSON.stringify(obt) === JSON.stringify(f.espera_classe) };
});
const fixtureQueFalha = fixtures.filter((f) => !f.bate).map((f) => f.id);

// controlo da regua de ramos: se eu tirar o ultimo ramo, a contagem por ramos tem de diferir da contagem pelo
// corpo em pelo menos um fixture. Se nao diferir, a comparacao nao tem dentes e o seu verde nada prova.
const ramosSemUltimo = ramos.slice(0, -1);
const diferencasDoControlo = FIXTURES.map((f) => ({
  id: f.id,
  pelo_corpo: contagemPeloCorpo(f.linha),
  por_ramos_inteiros: contagemPorRamos(f.linha, ramos),
  por_ramos_sem_ultimo: contagemPorRamos(f.linha, ramosSemUltimo),
})).filter((d) => d.por_ramos_inteiros !== d.por_ramos_sem_ultimo);

const reg = JSON.parse(fs.readFileSync(CAMINHO_DO_REGISTO, 'utf8'));
if (!reg.fontes || !reg.fontes.ledger) {
  console.error('ABORTA: o registo indicado nao declara fontes.ledger - a peca nao inventa o caminho');
  process.exit(1);
}
// O campo `emissor_md5` do registo do p133 e um PREFIXO de 8 caracteres (medido no registo lido: length=8),
// nao o digesto inteiro: a guarda compara o disco com o que o campo declara ser, pelo comprimento que ele tem.
const COMPRIMENTO_DA_PEGADA = typeof reg.emissor_md5 === 'string' ? reg.emissor_md5.length : 0;
const PEGADA_BATE = COMPRIMENTO_DA_PEGADA >= 8 &&
  fontePegada.md5.startsWith(reg.emissor_md5) &&
  reg.emissor_bytes === fontePegada.bytes;
if (!PEGADA_BATE) {
  console.error('ABORTA: a pegada do produtor no registo (' + reg.emissor_bytes + ':' + String(reg.emissor_md5) +
    ' de comprimento ' + COMPRIMENTO_DA_PEGADA + ') nao e prefixo do disco (' + fontePegada.bytes + ':' +
    fontePegada.md5.slice(0, Math.max(COMPRIMENTO_DA_PEGADA, 8)) + ')');
  process.exit(1);
}
const grupo = (reg.abertas || []).filter((a) => (a.ok || []).some((h) => h.exigido === NOME_DA_FAMILIA));
const linhas = fs.readFileSync(path.join(REPO, reg.fontes.ledger), 'utf8').split('\n');
const porLinha = grupo.map((a) => {
  const n = linhas.findIndex((l) => l.trim().startsWith('| ' + a.id + ' |'));
  const lido = n < 0 ? '' : linhas[n].split('\\|').join('@@');
  const ok = (a.ok || []).find((h) => h.exigido === NOME_DA_FAMILIA);
  const med = classeDeLinha(lido, 'clausula');
  const porJanela = classeDeLinha(lido, 'janela');
  const pelaLinha = classeDeLinha(lido, 'linha');
  const particao = (x) => (x.ocorrencias === 0 ? 'sem_ocorrencia'
    : x.so_negacao ? 'so_negacao'
      : x.tem_objeto_fora_de_nome ? 'com_objeto'
        : x.so_objeto_em_nome ? 'so_objeto_em_nome' : 'so_palavra');
  return {
    id: a.id,
    linha_do_ledger: n + 1,
    gatilho_do_registo: ok ? ok.gatilho : null,
    caracteres_da_linha: lido.length,
    ocorrencias_pelo_corpo: contagemPeloCorpo(lido),
    ocorrencias_por_ramos: med.ocorrencias,
    por_classe: med.por_classe,
    particao: {
      clausula: particao(med),
      janela_44: particao(porJanela),
      linha_inteira: particao(pelaLinha),
    },
    ramos_que_casam: med.oc.reduce((acc, o) => {
      const k = o.ramo + '=' + o.classe;
      if (!acc.includes(k)) acc.push(k);
      return acc;
    }, []),
    exemplos: med.oc.slice(0, 6).map((o) => ({
      ramo: o.ramo,
      casou: o.casou,
      coluna: o.coluna,
      classe: o.classe,
      dentro_de_nome: o.dentro_de_nome,
      marcas: o.marcas,
      contexto: o.contexto,
    })),
  };
});
const divergenciasDeContagem = porLinha.filter((p) => p.ocorrencias_pelo_corpo !== p.ocorrencias_por_ramos).map((p) => p.id);
const inestaveis = porLinha
  .filter((p) => p.particao.clausula !== p.particao.janela_44 || p.particao.clausula !== p.particao.linha_inteira)
  .map((p) => ({ id: p.id, ...p.particao }));
const CLASSES_DA_PARTICAO = ['so_negacao', 'com_objeto', 'so_objeto_em_nome', 'so_palavra', 'sem_ocorrencia'];
const particaoPorNome = (chave) => {
  const out = {};
  for (const c of CLASSES_DA_PARTICAO) out[c] = [];
  for (const p of porLinha) (out[p.particao[chave]] = out[p.particao[chave]] || []).push(p.id);
  return out;
};
const PARTICAO = {
  clausula: particaoPorNome('clausula'),
  janela_44: particaoPorNome('janela_44'),
  linha_inteira: particaoPorNome('linha_inteira'),
};

const portoes = [];
const g = (nome, ob, esp) => portoes.push({ nome, obtido: ob, esperado: esp, ok: JSON.stringify(ob) === JSON.stringify(esp) });
g('o_grupo_vem_do_registo_do_produtor', [grupo.length > 0, !!reg.fontes.ledger, (reg.abertas || []).length > 0], [true, true, true]);
g('a_separacao_de_ramos_preserva_as_ocorrencias_do_corpo', divergenciasDeContagem, []);
g('o_controlo_da_regua_de_ramos_dispara', [diferencasDoControlo.length > 0], [true]);
g('os_fixtures_disparam_classe_por_classe', fixtureQueFalha, []);
g('nenhuma_linha_do_grupo_fica_sem_ocorrencia', porLinha.filter((p) => p.ocorrencias_por_ramos === 0).map((p) => p.id), []);
const somaDaParticao = Object.values(PARTICAO.clausula).reduce((s, l) => s + l.length, 0);
const etiquetasVistas = [...new Set(porLinha.map((p) => p.particao.clausula))].sort();
// O desacordo entre as tres regras de corte NAO e portao: e a medida desta peca, vive em `linhas_inestaveis`.
// Exigir acordo seria proibir uma classe legitima (o §SM.33 nomeou essa face). Uma classe vazia tambem nao e
// vermelho: imprime-se com zero. O que tem de valer e que as classes cobrem o grupo e nenhuma sai do vocabulario.
g('a_particao_declarada_cobre_o_grupo_inteiro', [somaDaParticao], [grupo.length]);
g('nenhuma_classe_da_particao_sai_do_vocabulario',
  etiquetasVistas.filter((l) => !CLASSES_DA_PARTICAO.includes(l)), []);
const classesDaLinhaInteira = new Set(porLinha.map((p) => p.particao.linha_inteira));
g('a_regua_da_linha_inteira_e_degenerada_numa_classe_s', [classesDaLinhaInteira.size, [...classesDaLinhaInteira][0]], [1, 'so_negacao']);
const tocadosAntes = fs.readdirSync(path.join(REPO, 'evidence'))
  .filter((f) => fs.statSync(path.join(REPO, 'evidence', f)).mtimeMs >= INSTANTE_DE_INICIO)
  .filter((f) => REL(path.join(REPO, 'evidence', f)) !== REL(OUT));
g('a_peca_nao_tocou_nada_antes_do_seu_registo', tocadosAntes, []);

const verif = {
  sufixo: SUFIXO,
  em: new Date().toISOString(),
  peca: REL(process.argv[1]),
  emissor_bytes: fontePegada.bytes,
  emissor_md5: fontePegada.md5,
  produtor_lido: fontePegada,
  pegada_no_registo: { bytes: reg.emissor_bytes, prefixo: reg.emissor_md5, comprimento: COMPRIMENTO_DA_PEGADA },
  registo_lido: REL(CAMINHO_DO_REGISTO),
  ledger_lido: reg.fontes.ledger,
  familia: NOME_DA_FAMILIA,
  corpo_da_regex: CORPO_DA_REGEX,
  flags_da_regex: FLAGS_DA_REGEX,
  constante_escapado_lida: mEscapado[1],
  ramos,
  ramos_de_objeto: RAMOS_DE_OBJETO,
  ramos_de_palavra: RAMOS_DE_PALAVRA,
  marcas_de_negacao: MARCAS,
  separador_de_clausula: ESC.source,
  janela: JANELA,
  tamanho_do_grupo: grupo.length,
  por_linha: porLinha,
  particao_por_regua: PARTICAO,
  divergencias_de_contagem: divergenciasDeContagem,
  linhas_inestaveis: inestaveis,
  controlo_da_regua_de_ramos: { ramos_retirados: [ramos[ramos.length - 1]], fixtures_que_diferem: diferencasDoControlo },
  fixtures,
  portoes,
  escrita_no_banco: 0,
  chamadas_de_escrita_no_banco: 0,
  o_que_prova: 'qual alternativa do corpo da regex do produtor disparou em cada linha do grupo, em que coluna e em que clausula, quantas linhas vivem so de citacao negada ou de bloco de zeros, quantas tem objeto somente dentro dum nome de mesa entre plicas (`so_objeto_em_nome`), e o que muda quando o corte e a janela de 44 caracteres ou a linha inteira',
  o_que_NAO_prova: 'que a linha precise ou nao precise de DDL no banco: a classe e do texto da celula, nao do catalogo nem do estado do banco. O gatilho do registo e a face medida do texto, nao uma decisao.',
};

fs.writeFileSync(OUT, JSON.stringify(verif, null, 2) + '\n');
const falhas = portoes.filter((p) => !p.ok).length;
console.log((falhas ? 'P262_GATILHOS_VERMELHO ' : 'P262_GATILHOS_MEDIDO ') + portoes.length + '/' + falhas +
  ' · grupo=' + grupo.length + ' · ramos=' + ramos.length);
for (const chave of Object.keys(verif.particao_por_regua)) {
  console.log('PARTICAO ' + chave + ' so_negacao=' + verif.particao_por_regua[chave].so_negacao.length +
    ' com_objeto=' + verif.particao_por_regua[chave].com_objeto.length +
    ' so_objeto_em_nome=' + verif.particao_por_regua[chave].so_objeto_em_nome.length +
    ' so_palavra=' + verif.particao_por_regua[chave].so_palavra.length +
    ' sem_ocorrencia=' + verif.particao_por_regua[chave].sem_ocorrencia.length);
}
console.log('SO_NEGACAO ' + JSON.stringify(verif.particao_por_regua.clausula.so_negacao));
console.log('COM_OBJETO ' + JSON.stringify(verif.particao_por_regua.clausula.com_objeto));
console.log('SO_OBJETO_EM_NOME ' + JSON.stringify(verif.particao_por_regua.clausula.so_objeto_em_nome));
console.log('SO_PALAVRA ' + JSON.stringify(verif.particao_por_regua.clausula.so_palavra));
console.log('INESTAVEIS ' + JSON.stringify(inestaveis));
console.log('FIXTURES ' + fixtures.map((f) => f.id + '=' + (f.bate ? 'ok' : 'FALHA:' + JSON.stringify(f.obtidas))).join(' '));
console.log('CONTROLO ' + JSON.stringify(verif.controlo_da_regua_de_ramos.fixtures_que_diferem));
for (const p of portoes) if (!p.ok) console.log('VERMELHO ' + p.nome + ' obtido=' + JSON.stringify(p.obtido).slice(0, 300) + ' esperado=' + JSON.stringify(p.esperado).slice(0, 120));
console.log('emissor=' + verif.emissor_bytes + ':' + verif.emissor_md5.slice(0, 8) + ' · registo=' + REL(OUT));
process.exit(falhas ? 1 : 0);
