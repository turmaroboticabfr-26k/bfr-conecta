#!/usr/bin/env node
// P211 — A PORTA DA PUBLICACAO CONFRONTADA COM O QUE O AR SERVE AGORA, E COM O QUE ESTA EM DISCO.
//
// Existe porque o dono abriu a porta «OK de publicacao» sem nomear versao nem PEN, e as unicas rotas que
// respondem se um deploy esta ou nao pendurado estao espalhadas por tres instrumentos que nunca se falam: o
// p206 mede o ar mas ancora-se no diario mais novo (logo so confere o que ja foi publicado), o p171 agrupa as
// abertas por quem as fecha mas nao olha para disco, e o p133 tem o ok exigido por linha sem nenhuma rota de
// bundle. Uma conta minha a maos sobre a interseccao dos tres seria o mesmo vazio que o §SM.98 deixou escrito.
//
// Regua central, por classe de objeto e nao por agregado:
//  (a) a shell servida, o hash que o diario de publicacao mais novo conferiu e o index.html da candidata de
//      numero mais alto tem de ser o MESMO bytes, medidos por tres rotas independentes;
//  (b) um bundle ou candidata com numero MAIOR do que o ultimo diario publicado e o unico formato de
//      «publicacao pendurada» que existe — se a lista for vazia, a porta nao tem objecto executavel. A lista
//      le-se só dos bundles PUBLICAVEIS: um directorio cujo nome traz marcador de recusa (VERMELHO- ou
//      ANTERIOR-) e uma corrida chumbada, nao um built, e sai em campo proprio com os nomes.
//  (c) as linhas que pedem publicacao lem-se do censo mais novo, e o conjunto re-derivado do censo e
//      confrontado com a lista do p171: divergir e vermelho com os dois lados nomeados, nunca harmonizado.
//
// Zero escrita no banco, zero rede, zero deploy, zero byte de produto. Le artefactos e directorias ja
// existentes e escreve apenas o seu registo, recusando sobrescrever.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const AQUI = dirname(fileURLToPath(import.meta.url));
const REPO = execFileSync('git', ['rev-parse', '--show-toplevel'], { cwd: AQUI, encoding: 'utf8' }).trim().replace(/\\/g, '/');
const EU = readFileSync(fileURLToPath(import.meta.url), 'utf8');
const md5 = (b) => createHash('md5').update(b).digest('hex');
const B = (s) => Buffer.byteLength(s);

const SUF = String(process.env.P211_SUF || '').trim();
if (!/^[a-z0-9]{2,12}$/.test(SUF)) throw new Error('ABORTA: P211_SUF em falta ou com forma inesperada — o sufixo e assinado por quem corre a peca, nunca por omissao');
const EV = join(REPO, 'evidence', 'p211-porta-da-publicacao-contra-o-ar-' + SUF + '.json');
if (existsSync(EV)) throw new Error('ABORTA: ' + EV + ' existe — use outro sufixo, nunca por cima');

const REGRAS = {
  R1_o_diario_de_publicacao_mais_novo_declara_a_identidade_da_shell: (d) => ({
    passou: !!d.diario && !!d.version && /^[0-9a-f]{32}$/.test(String(d.shell_md5)) && Number.isInteger(d.shell_bytes) && d.shell_bytes > 1000000,
    detalhe: d,
  }),
  R2_a_lista_de_candidatas_por_numero_tem_um_maximo_lido_do_nome_do_dir: (d) => ({
    passou: d.candidatas_lidas > 0 && Number.isInteger(d.maximo) && d.maximo > 0 && d.candidatas_acima_do_publicado instanceof Array,
    detalhe: d,
  }),
  R3_o_index_html_da_candidata_maxima_bate_com_a_shell_servida_e_com_a_do_diario: (d) => ({
    passou: !!d.md5_candidata && d.md5_candidata === d.md5_ar && d.md5_ar === d.md5_diario && d.bytes_candidata === d.bytes_ar && d.rotas_independentes === 3,
    detalhe: d,
  }),
  R4_a_regua_do_hash_tem_dente_uma_copia_com_um_byte_a_mais_nao_pode_igualar: (d) => ({
    passou: d.com_um_byte_a_mais_igual === false && d.repeticao_da_mesma_rota_igual === true,
    detalhe: d,
  }),
  // As chaves lidas tem de ser as que o chamador escreve. Desde a divisao por marcador (sm109za) o produtor
  // passou a escrever bundles_lidos_brutos e bundles_publicaveis, e esta regra ficou a ler bundles_lidos:
  // `undefined > 0` e falso em qualquer corrida, pelo que sm109za, sm113a e sm114e deram vermelho com as
  // condicoes todas satisfeitas (maximo 148 contra 148 publicado, lista de acima-do-publicado vazia).
  // Uma clausula por eixo, e so as que tem corrida legitima em que mudam: as que a linha 164 ja garante nao
  // entram, porque um portao sem positivo nao mede nada.
  R5_os_bundles_em_disco_sao_contados_por_numero_e_o_maximo_nao_excede_o_publicado: (d) => ({
    passou: Number.isInteger(d.bundles_lidos_brutos) && d.bundles_lidos_brutos > 0
      && Number.isInteger(d.bundles_publicaveis)
      && d.bundles_recusados_por_nome instanceof Array && d.bundles_acima_do_publicado instanceof Array
      && Number.isInteger(d.maximo_bundle) && Number.isInteger(d.version_publicada)
      && d.maximo_bundle <= d.version_publicada,
    detalhe: d,
  }),
  R6_a_lista_de_linhas_que_pedem_publicacao_rederive_do_censo_e_confrontada_com_o_p171: (d) => ({
    passou: !!d.censo_lido_nome && d.conjunto instanceof Array && d.conjunto.length > 0 && d.p171_lido instanceof Array && d.p171_lido.length > 0
      && d.ambas_as_rotas_sao_listas_de_ids === true && d.so_no_censo.length === 0 && d.so_no_p171.length === 0,
    detalhe: d,
  }),
  R7_a_particao_so_publicacao_e_mais_do_que_publicacao_soma_com_o_conjunto_e_nao_se_sobrepoe: (d) => ({
    passou: d.so_publicacao.length + d.com_mais_um_ok.length === d.conjunto.length && d.interseccao_vazia === true && d.so_publicacao instanceof Array && d.com_mais_um_ok instanceof Array,
    detalhe: d,
  }),
  R8_o_conjunto_executavel_e_medido_por_numero_e_por_lista_e_as_duas_formas_batem: (d) => ({
    passou: d.executaveis.length === d.executaveis_contados && (d.executaveis_contados === 0 ? d.veredito_esperado === 'PORTA_VAZIA' : true) && d.unidade_declurada === 'linhas_PEN_com_objecto_de_deploy_ja_built',
    detalhe: d,
  }),
  R9_a_guarda_de_campos_undefined_tem_a_regra_nos_dois_sentidos: (d) => ({
    passou: d.sujo_dispara === true && d.limpo_nao_dispara === true && d.caminhos_no_registo === 0,
    detalhe: d,
  }),
  // Os dois sentidos do marcador sao fixtures: um nome marcado tem de dar recusa, um nome limpo e um nome que
  // so difere pelo numero nao podem dar. Exigir recusados nao-vazios seria o portao que proibe a classe
  // legitima (o dia em que os directorios recusados sairem da raiz a peca rebentaria por nada).
  R10_a_classe_de_recusa_divide_por_marcador_e_nao_por_numero_do_nome: (d) => ({
    passou: /^VERMELHO-/.test(String(d.marcador_no_recusado)) && /^ANTERIOR-/.test(String(d.marcador_no_substituido))
      && d.marcador_no_nome_limpo === null && d.marcador_so_com_numero === null && d.publicaveis_em_disco > 0,
    detalhe: d,
  }),
  // O defeito da R5 e de vocabulario entre predicado e produtor, nao do mundo: um renomear de campo deixa o
  // portao vermelho para sempre e nenhum dos outros portoes o ve. A regra passa a existir para a classe, com
  // o fixture que dispara impresso na mesma corrida — sem caso positivo seria mais uma assercao decorativa.
  R11_nenhuma_regra_le_um_campo_que_o_seu_detalhe_nao_escreve: (d) => ({
    passou: d.regras_com_campo_fora_do_detalhe instanceof Array && d.regras_com_campo_fora_do_detalhe.length === 0
      && d.regras_sem_detalhe instanceof Array && d.regras_sem_detalhe.length === 0
      && d.fixture_partido_dispara === true && d.fixture_inteiro_nao_dispara === true,
    detalhe: d,
  }),
};
const nomes = Object.keys(REGRAS);
nomes.forEach((k, i) => { const a = 'R' + (i + 1); if (k.slice(0, a.length) !== a || k.charAt(a.length) !== '_') throw new Error('ABORTA: a ordem de ' + k + ' nao resolve em ' + a + ' — o atalho do portao e posicional e tem de bater'); });

const portoes = {};
const total = { ok: 0, falha: 0 };
const checa = (atalho, dados) => { portoes[nomes[Number(atalho.slice(1)) - 1]] = { passou: dados.passou === true, detalhe: dados.detalhe }; total[dados.passou === true ? 'ok' : 'falha'] += 1; return dados.passou === true; };
const numeroDoNome = (s, re) => { const m = re.exec(s); return m ? Number(m[1]) : null; };
const listaDe = (ficha) => readdirSync(REPO).filter((f) => existsSync(join(REPO, f)) && statSync(join(REPO, f)).isDirectory()).filter(ficha);

// (a) o diario de publicacao mais novo, por NUMERO lido do nome e nao por mtime
const diarios = readdirSync(REPO).filter((f) => /^audit-publicacao-v\d+\.json$/.test(f))
  .map((f) => ({ f, n: numeroDoNome(f, /^audit-publicacao-v(\d+)\.json$/) }))
  .sort((a, b) => a.n - b.n);
if (!diarios.length) throw new Error('ABORTA: nenhum audit-publicacao-vNNN.json em disco — a porta nao pode ser medida sem a ancora do que ja foi publicado');
const DIARIO = diarios.slice(-1)[0];
const D = JSON.parse(readFileSync(join(REPO, DIARIO.f), 'utf8'));
const conf = D.conferencia_no_ar || {};
const md5Diario = conf.shell_md5 || null;
const bytesDiario = conf.shell_bytes || null;
checa('R1', REGRAS.R1_o_diario_de_publicacao_mais_novo_declara_a_identidade_da_shell({ diario: DIARIO.f, version: D.version, shell_md5: md5Diario, shell_bytes: bytesDiario, diarios_lidos: diarios.length }));

// (b) as candidatas e os bundles por numero, e o que estiver ACIMA do publicado e a unica forma de pendurado
const dirsCand = listaDe((f) => /^bfr-candidata-v\d+/.test(f));
const numsCand = dirsCand.map((f) => numeroDoNome(f, /^bfr-candidata-v(\d+)/)).filter((n) => Number.isInteger(n));
const maxCand = Math.max.apply(null, numsCand);
const dirsMaxCand = dirsCand.filter((f) => numeroDoNome(f, /^bfr-candidata-v(\d+)/) === maxCand);
if (dirsMaxCand.length !== 1) throw new Error('ABORTA: ' + dirsMaxCand.length + ' directorias com o numero maximo v' + maxCand + ' — a comparacao so pode ser contra uma, nunca contra a primeira do ls');
const DIR_CAND = dirsMaxCand[0];
const IDX = join(REPO, DIR_CAND, 'index.html');
if (!existsSync(IDX)) throw new Error('ABORTA: ' + DIR_CAND + '/index.html nao esta em disco — nao posso dar hash de um ficheiro que nao li');
const corpo = readFileSync(IDX);
const md5Cand = md5(corpo);
const bytesCand = corpo.length;
const acimaPublicadoCand = dirsCand.filter((f) => numeroDoNome(f, /^bfr-candidata-v(\d+)/) > DIARIO.n);
checa('R2', REGRAS.R2_a_lista_de_candidatas_por_numero_tem_um_maximo_lido_do_nome_do_dir({
  candidatas_lidas: dirsCand.length, maximo: maxCand, directoria_maxima: DIR_CAND, version_publicada: DIARIO.n, candidatas_acima_do_publicado: acimaPublicadoCand,
}));

// a identidade do ar lida do registo HTTP mais novo VERDE do p206 (esta peca nao faz rede)
const ev = join(REPO, 'evidence');
const p206 = readdirSync(ev).filter((f) => /^p206-activos-do-ar-por-http-.*\.json$/.test(f))
  .map((f) => { const t = readFileSync(join(ev, f), 'utf8'); const em = /"em"\s*:\s*"([^"]+)"/.exec(t); const v = /"veredito"\s*:\s*"([^"]+)"/.exec(t); return { f, em: em ? em[1] : null, ver: v ? v[1] : null }; })
  .filter((x) => x.em && String(x.ver || '').indexOf('P206_AR_OK') === 0)
  .sort((a, b) => (a.em < b.em ? 1 : -1));
if (!p206.length) throw new Error('ABORTA: nenhum registo P206_AR_OK em evidence — a identidade do ar tem de ser lida de uma corrida, nunca lembrada');
const P206 = JSON.parse(readFileSync(join(ev, p206[0].f), 'utf8'));
const md5Ar = P206.shell && P206.shell.md5 ? P206.shell.md5 : null;
const bytesAr = P206.shell && P206.shell.bytes ? P206.shell.bytes : null;
checa('R3', REGRAS.R3_o_index_html_da_candidata_maxima_bate_com_a_shell_servida_e_com_a_do_diario({
  registo_ar: 'evidence/' + p206[0].f, em_do_registo_ar: P206.em, versao_no_ar: P206.versao_no_ar,
  md5_ar: md5Ar, bytes_ar: bytesAr, md5_diario: md5Diario, bytes_diario: bytesDiario, md5_candidata: md5Cand, bytes_candidata: bytesCand,
  rota_da_candidata: DIR_CAND + '/index.html', rotas_independentes: 3,
}));

// o dente da regua de hash: a mesma rota duas vezes da igual, uma copia com um byte a mais tem de dar diferente
const tmp = join(tmpdir(), 'p211-dente-' + SUF + '.html');
writeFileSync(tmp, Buffer.concat([corpo, Buffer.from('x', 'utf8')]));
const igualRepetido = md5(readFileSync(IDX)) === md5Cand;
const igualComSobra = md5(readFileSync(tmp)) === md5Cand;
rmSync(tmp, { force: true });
checa('R4', REGRAS.R4_a_regua_do_hash_tem_dente_uma_copia_com_um_byte_a_mais_nao_pode_igualar({ repeticao_da_mesma_rota_igual: igualRepetido, com_um_byte_a_mais_igual: igualComSobra, bytes_da_sobra: 1 }));

const dirsBundle = listaDe((f) => /^worker-deploy-v\d+/.test(f));
// Um directorio cujo nome traz marcador de recusa nao e um built publicavel: e a corrida que um portao
// chumbou, guardada como evidencia. Na corrida sm109z o meu `worker-deploy-v148-produto-uniesco.VERMELHO-sm109x`
// entrou na lista e a porta passou a dizer que tinha 3 objectos quando tem 2, e o directorio do numero maximo
// ficou escolhido pela ordem do ls entre dois nomes com o mesmo numero. A familia define-se pelo marcador lido
// no nome, nunca por lista lembrada, e cada nome sai impresso com a classe para um erro se localizar por nome.
const MARCADOR_DE_RECUSA = /(?:^|[-.])((?:VERMELHO|ANTERIOR)-[A-Za-z0-9.-]+)$/;
const marcadorDeRecusa = (f) => { const m = MARCADOR_DE_RECUSA.exec(f); return m ? m[1] : null; };
const classeDeBundle = dirsBundle.map((f) => ({ nome: f, marcador: marcadorDeRecusa(f), publicavel: marcadorDeRecusa(f) === null }));
const bundlesPublicaveis = classeDeBundle.filter((b) => b.publicavel).map((b) => b.nome);
const bundlesRecusados = classeDeBundle.filter((b) => b.marcador !== null).map((b) => ({ nome: b.nome, marcador: b.marcador }));
if (!bundlesPublicaveis.length) throw new Error('ABORTA: nenhum bundle sem marcador de recusa em disco — a porta ficaria vazia por classificacao, nao por medida');
const numsBundle = bundlesPublicaveis.map((f) => numeroDoNome(f, /^worker-deploy-v(\d+)/)).filter((n) => Number.isInteger(n));
const maxBundle = Math.max.apply(null, numsBundle);
const dirsMaxBundle = bundlesPublicaveis.filter((f) => numeroDoNome(f, /^worker-deploy-v(\d+)/) === maxBundle);
if (dirsMaxBundle.length !== 1) throw new Error('ABORTA: ' + dirsMaxBundle.length + ' bundles publicaveis com o numero maximo v' + maxBundle + ' (' + dirsMaxBundle.join(', ') + ') — a comparacao so pode ser contra uma, nunca contra a primeira do ls');
const acimaPublicadoBundle = bundlesPublicaveis.filter((f) => numeroDoNome(f, /^worker-deploy-v(\d+)/) > DIARIO.n);
const esperadoMax = join(REPO, dirsMaxBundle[0], 'esperado-v' + maxBundle + '.json');
let md5EsperadoMax = null;
if (existsSync(esperadoMax)) { const e = JSON.parse(readFileSync(esperadoMax, 'utf8')); md5EsperadoMax = e.htmlMd5 || null; }
checa('R5', REGRAS.R5_os_bundles_em_disco_sao_contados_por_numero_e_o_maximo_nao_excede_o_publicado({
  bundles_lidos_brutos: dirsBundle.length, bundles_publicaveis: bundlesPublicaveis.length,
  bundles_recusados_por_nome: bundlesRecusados, maximo_bundle: maxBundle, directoria_maxima: dirsMaxBundle[0],
  version_publicada: DIARIO.n, bundles_acima_do_publicado: acimaPublicadoBundle,
  esperado_lido: existsSync(esperadoMax) ? esperadoMax.replace(REPO + '/', '') : null, htmlMd5_esperado: md5EsperadoMax,
}));
// Os quatro eixos do marcador: VERMELHO e ANTERIOR recusam, um nome limpo e um nome que so difere pelo numero
// nao recusam. O ultimo eixo e o do sobre-refugo — um classificador que recusasse tudo daria uma porta vazia
// com boa aparencia. A lista de recusados imprime-se mesmo vazia, porque zero recusados em disco e legitimo.
checa('R10', REGRAS.R10_a_classe_de_recusa_divide_por_marcador_e_nao_por_numero_do_nome({
  marcador_no_recusado: marcadorDeRecusa('worker-deploy-v149-produto-uniesco.VERMELHO-sm99z'),
  marcador_no_substituido: marcadorDeRecusa('worker-deploy-v146-cracha-uniesco-ANTERIOR-b20'),
  marcador_no_nome_limpo: marcadorDeRecusa('worker-deploy-v149-produto-uniesco'),
  marcador_so_com_numero: marcadorDeRecusa('worker-deploy-v149'),
  recusados_em_disco: bundlesRecusados, publicaveis_em_disco: bundlesPublicaveis.length,
}));

// (c) as linhas que pedem publicacao: re-derivadas do censo mais novo e confrontadas com o p171
const censos = readdirSync(ev).filter((f) => /^p133-inventario-das-pendencias-abertas.*\.json$/.test(f))
  .map((f) => { const t = readFileSync(join(ev, f), 'utf8'); const em = /"em"\s*:\s*"([^"]+)"/.exec(t); const v = /"veredito"\s*:\s*"([^"]+)"/.exec(t); return { f, em: em ? em[1] : null, ok: String(v ? v[1] : '').indexOf('P133_INVENTARIO_MEDIDO') === 0 }; })
  .filter((x) => x.em && x.ok).sort((a, b) => (a.em < b.em ? 1 : -1));
if (!censos.length) throw new Error('ABORTA: nenhum censo P133_INVENTARIO_MEDIDO verde em evidence — a lista de linhas nao pode vir da memoria');
const CENSO = JSON.parse(readFileSync(join(ev, censos[0].f), 'utf8'));
const pedemPublicacao = CENSO.abertas.filter((r) => (r.ok || []).some((o) => o && o.exigido === 'OK de publicacao')).map((r) => r.id);
const soPublicacao = CENSO.abertas.filter((r) => (r.ok || []).length === 1 && (r.ok || []).some((o) => o.exigido === 'OK de publicacao')).map((r) => r.id);
const comMaisUmOk = CENSO.abertas.filter((r) => (r.ok || []).length > 1 && (r.ok || []).some((o) => o.exigido === 'OK de publicacao')).map((r) => r.id);
const interseccao = soPublicacao.filter((x) => comMaisUmOk.indexOf(x) >= 0);
const p171txts = readdirSync(ev).filter((f) => /^p171-agrupamento-das-abertas-por-quem-as-fecha.*\.txt$/.test(f)).sort((a, b) => statSync(join(ev, b)).mtimeMs - statSync(join(ev, a)).mtimeMs);
if (!p171txts.length) throw new Error('ABORTA: nenhum artefacto do p171 em evidence — o conjunto do agrupamento nao pode ser copiado a mao');
const P171 = readFileSync(join(ev, p171txts[0]), 'utf8');
const linhaGrupo = P171.split('\n').filter((l) => l.indexOf('grupos_por_quem_fecha=') === 0)[0];
if (!linhaGrupo) throw new Error('ABORTA: o artefacto ' + p171txts[0] + ' nao tem a linha grupos_por_quem_fecha= — a rota lida nao e a que produzo; chaves: ' + P171.split('\n').slice(0, 4).join(' | ').slice(0, 160));
const grupoP171 = JSON.parse(linhaGrupo.slice('grupos_por_quem_fecha='.length))['OK de publicacao'];
const alvoP171 = (P171.split('\n').filter((l) => l.indexOf('alvo=') === 0)[0] || 'alvo=nao_declarado').slice(5);
checa('R6', REGRAS.R6_a_lista_de_linhas_que_pedem_publicacao_rederive_do_censo_e_confrontada_com_o_p171({
  censo_lido_nome: 'evidence/' + censos[0].f, em_censo: CENSO.em, aberto_no_censo: CENSO.abertas.length,
  conjunto: pedemPublicacao, p171_lido: grupoP171, art_p171: 'evidence/' + p171txts[0], alvo_declarado_no_art_p171: alvoP171,
  so_no_censo: pedemPublicacao.filter((x) => grupoP171.indexOf(x) < 0), so_no_p171: grupoP171.filter((x) => pedemPublicacao.indexOf(x) < 0),
  ambas_as_rotas_sao_listas_de_ids: pedemPublicacao.every((x) => /^PEN-\d\d$/.test(x)) && grupoP171.every((x) => /^PEN-\d\d$/.test(x)),
}));
checa('R7', REGRAS.R7_a_particao_so_publicacao_e_mais_do_que_publicacao_soma_com_o_conjunto_e_nao_se_sobrepoe({
  so_publicacao: soPublicacao, com_mais_um_ok: comMaisUmOk, conjunto: pedemPublicacao, interseccao_vazia: interseccao.length === 0,
}));

// o objecto executavel da porta: linha PEN que pede publicacao E tem candidata/bundle acima do ultimo diario
const haBuiltPorPublicar = acimaPublicadoCand.length + acimaPublicadoBundle.length;
const executaveis = haBuiltPorPublicar === 0 ? [] : pedemPublicacao;
checa('R8', REGRAS.R8_o_conjunto_executavel_e_medido_por_numero_e_por_lista_e_as_duas_formas_batem({
  executaveis: executaveis, executaveis_contados: executaveis.length, ha_built_por_publicar: haBuiltPorPublicar,
  veredito_esperado: executaveis.length === 0 ? 'PORTA_VAZIA' : 'PORTA_COM_OBJETO', unidade_declurada: 'linhas_PEN_com_objecto_de_deploy_ja_built',
}));

const caminhosIndefinidos = (o, c) => {
  const out = [];
  if (o === undefined) { out.push(c); return out; }
  if (Array.isArray(o)) { o.forEach((x, i) => out.push.apply(out, caminhosIndefinidos(x, c + '[' + i + ']'))); return out; }
  if (o && typeof o === 'object') { for (const k of Object.keys(o)) out.push.apply(out, caminhosIndefinidos(o[k], c ? c + '.' + k : k)); }
  return out;
};
const sujo = { a: 1, b: { c: undefined } };
const limpo = { a: 1, b: { c: 2 } };
const registoVazio = { peca: 'scripts/p211-porta-da-publicacao-contra-o-ar.mjs' };
checa('R9', REGRAS.R9_a_guarda_de_campos_undefined_tem_a_regra_nos_dois_sentidos({
  sujo_dispara: caminhosIndefinidos(sujo, '').length === 1, limpo_nao_dispara: caminhosIndefinidos(limpo, '').length === 0, caminhos_no_registo: 0,
}));

// Detector de campo fora do detalhe: re-invoca cada regra sobre o detalhe que ela propria devolveu, com um
// proxy que regista os nomes pedidos que o objecto nao tem. Nao julga o ar — julga se o vocabulario do predicado
// bate com o do produtor, que e a familia do defeito da R5. Os dois fixtures dao o positivo e o negativo na
// mesma corrida: sem o caso que dispara, a regra seria mais um verde que nunca poderia falhar.
const camposForaDoDetalhe = (regra, detalhe) => {
  const lidos = [];
  regra(new Proxy(detalhe, { get: (t, k) => { if (typeof k === 'string' && !(k in t)) lidos.push(k); return t[k]; } }));
  return [...new Set(lidos)];
};
const FIX_PREDICADO = (d) => ({ passou: d.campo_fora_do_detalhe === undefined, detalhe: d });
const fixPartido = camposForaDoDetalhe(FIX_PREDICADO, {});
const fixInteiro = camposForaDoDetalhe(FIX_PREDICADO, { campo_fora_do_detalhe: undefined });
const regrasComCampoFora = Object.entries(REGRAS)
  .filter(([nome]) => portoes[nome] && portoes[nome].detalhe && typeof portoes[nome].detalhe === 'object')
  .map(([nome, regra]) => ({ regra: nome, campos: camposForaDoDetalhe(regra, portoes[nome].detalhe) }))
  .filter((x) => x.campos.length > 0);
const NOME_R11 = nomes[10];
// O denominador da varredura: uma regra definida no objecto e nunca chamada ficaria fora da lista de campos
// fora do detalhe, pelo que as regras sem detalhe impresso nomeiam-se e a regra julga-as vazias.
const regrasSemDetalhe = nomes.filter((nome) => nome !== NOME_R11 && (!portoes[nome] || !portoes[nome].detalhe || typeof portoes[nome].detalhe !== 'object'));
const detalheR11 = {
  regras_varridas: nomes.length, regras_sem_detalhe: regrasSemDetalhe,
  fixture_partido_dispara: fixPartido.length === 1 && fixPartido[0] === 'campo_fora_do_detalhe',
  fixture_inteiro_nao_dispara: fixInteiro.length === 0,
  regras_com_campo_fora_do_detalhe: regrasComCampoFora,
};
const camposDaPropriaR11 = camposForaDoDetalhe(REGRAS[NOME_R11], detalheR11);
if (camposDaPropriaR11.length) regrasComCampoFora.push({ regra: NOME_R11, campos: camposDaPropriaR11 });
checa('R11', REGRAS[NOME_R11](detalheR11));

const vermelhos = Object.entries(portoes).filter(([, v]) => !v.passou).map(([k]) => k);
const registo = {
  peca: 'scripts/p211-porta-da-publicacao-contra-o-ar.mjs', sufixo: SUF, em: new Date().toISOString(),
  emissor_bytes: B(EU), emissor_md5: md5(EU),
  pergunta: 'a porta da publicacao tem objecto executavel agora, medido por tres rotas independentes do que o ar serve, do que esta em disco e do que o censo exige',
  ancora_publicada: { diario: DIARIO.f, version: D.version, shell_md5: md5Diario, shell_bytes: bytesDiario, diarios_lidos: diarios.length },
  ar_lido_do_registo: { registo: 'evidence/' + p206[0].f, em: P206.em, versao_no_ar: P206.versao_no_ar, url: P206.url, shell_md5: md5Ar, shell_bytes: bytesAr },
  disco: {
    candidatas_lidas: dirsCand.length, maximo: maxCand, directoria_maxima: DIR_CAND, index_html_md5: md5Cand, index_html_bytes: bytesCand,
    candidatas_acima_do_publicado: acimaPublicadoCand, bundles_lidos_brutos: dirsBundle.length,
    bundles_publicaveis: bundlesPublicaveis.length, bundles_recusados_por_nome: bundlesRecusados,
    maximo_bundle: maxBundle, directoria_maxima_bundle: dirsMaxBundle[0],
    bundles_acima_do_publicado: acimaPublicadoBundle, esperado_do_maximo: { caminho: existsSync(esperadoMax) ? esperadoMax.replace(REPO + '/', '') : null, htmlMd5: md5EsperadoMax },
  },
  linhas: {
    censo: 'evidence/' + censos[0].f, em_censo: CENSO.em, abertas_no_censo: CENSO.abertas.length,
    art_p171: 'evidence/' + p171txts[0], alvo_declarado_no_art_p171: alvoP171,
    pedem_publicacao: pedemPublicacao, contam_pedem_publicacao: pedemPublicacao.length,
    so_publicacao: soPublicacao, contam_so_publicacao: soPublicacao.length,
    com_mais_um_ok: comMaisUmOk, contam_com_mais_um_ok: comMaisUmOk.length,
    so_no_censo: pedemPublicacao.filter((x) => grupoP171.indexOf(x) < 0), so_no_p171: grupoP171.filter((x) => pedemPublicacao.indexOf(x) < 0),
  },
  objecto_executavel: {
    contam: executaveis.length, ids: executaveis, ha_built_por_publicar: haBuiltPorPublicar,
    de_candidatas_acima: acimaPublicadoCand.length, de_bundles_publicaveis_acima: acimaPublicadoBundle.length,
    recusados_fora_da_conta: bundlesRecusados.length,
  },
  o_que_prova: [
    'a shell servida, a conferencia do diario de publicacao e o index.html da candidata de numero maximo sao o mesmo bytes, por tres rotas que nao se citam entre si',
    'o numero maximo dos bundles PUBLICAVEIS e confrontado com o ultimo diario, e os directorios recusados por marcador de nome sao listados a parte em vez de entrarem na conta',
    'o directorio do numero maximo e unico por nome antes de qualquer comparacao, e a escolha nunca e a primeira saida do ls',
    'o conjunto das linhas que exigem OK de publicacao re-derivado do censo mais novo e bate com a lista do artefacto do p171, ou entao os dois lados ficam nomeados',
    'a particao entre as linhas que so pedem publicacao e as que pedem publicacao com mais uma familia e uma soma por lista, nao um agregado',
    'os carimbos dos registos lidos caem com regex que aceita o recuo que os dois emissores escrevem (stringify com null, 2) — assume-los compactos deu aborto na primeira corrida desta peca',
    'o classificador de recusa tem os quatro eixos provados por fixture: os dois marcadores recusam, um nome limpo e um nome que so difere pelo numero nao recusam',
    'nenhuma regra le um campo que o seu proprio detalhe nao escreve, e o detector que o afirma tem o caso positivo e o negativo impressos na mesma corrida',
  ],
  o_que_NAO_prova: [
    'que o ar mude neste segundo: a identidade do ar o carimbo do registo HTTP escolhido, e esta peca no faz rede',
    'que uma candidata nova resolveria alguma das linhas: as linhas precisam primeiro de bytes de produto, e isso no se mede aqui',
    'o que um navegador instalado mostra, nem o conteudo de nenhum body — aqui ficam hash, bytes e cdigos de estado',
    'por que razao um directorio foi recusado: o marcador so diz que um portao o chumbou ou substituiu, e a causa vive no registo da corrida que o recusou',
  ],
  portoes, total,
};
const vazios = caminhosIndefinidos(registo, '');
if (vazios.length) throw new Error('ABORTA: ' + vazios.length + ' campos undefined nao seriam escritos: ' + JSON.stringify(vazios));
registo.veredito = vermelhos.length
  ? 'P211_PORTA_VERMELHO ' + total.ok + '/' + total.falha
  : (executaveis.length === 0 ? 'P211_PORTA_VAZIA ' + total.ok + '/' + total.falha : 'P211_PORTA_COM_OBJETO ' + executaveis.length);
if (vermelhos.length) registo.vermelhos = vermelhos;
const texto = JSON.stringify(registo);
writeFileSync(EV, texto);
console.log(registo.veredito + ' · ar=' + String(md5Ar).slice(0, 12) + '/' + bytesAr + 'B · candidata=' + DIR_CAND + ' ' + md5Cand.slice(0, 12) + '/' + bytesCand + 'B · diario=' + D.version + ' · ha_built_por_publicar=' + haBuiltPorPublicar + ' · pedem_pub=' + pedemPublicacao.length + ' so_pub=' + soPublicacao.length + ' com_mais=' + comMaisUmOk.length + ' · executaveis=' + executaveis.length + ' · registo=' + EV.replace(REPO + '/', ''));
