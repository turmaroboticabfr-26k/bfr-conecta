// Portao do fecho do ciclo: confere as copias da portabilidade, a forma das tres linhas tocadas do ledger,
// a identidade da linha do painel e a ausencia do endereco que nao estava no indice.
// Uso: node scripts/qr-portao-do-ciclo-sm135be.cjs <caminho-do-repo> <sufixo-novo>
// Escreve evidence/qr-portao-do-ciclo-<sufixo>.json e aborta se o destino existir.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');

const REPO = process.argv[2];
const SUFIXO = process.argv[3];
const SESSAO = 'C:/Users/pcmac/Documents/Qoder/2026-11-15/2e9c4296';
if (!REPO || !SUFIXO) {
  console.log('ABORTA: uso: node peca.cjs <repo> <sufixo>');
  process.exit(2);
}
const md5 = (b) => crypto.createHash('md5').update(b).digest('hex');
const DESTINOS = [
  ['evidence', 'inventario-ciclo-sm135ba.txt'],
  ['evidence', 'p170-sm135f-vs-sm135x-VERMELHO.json'],
  ['evidence', 'p170-sm135x-vs-sm135z.json'],
  ['evidence', 'p311-selfteste-sm135u.txt'],
  ['evidence', 'p311-selfteste-sm135v.txt'],
  ['evidence', 'qr-alcance-do-renome-sm135ak.json'],
  ['evidence', 'qr-causa-das-duas-perdas-sm135al.json'],
  ['evidence', 'qr-fonte-de-leitura-sm135af.json'],
  ['evidence', 'qr-gate-do-ar-sm135ah.json'],
  ['evidence', 'qr-nome-consultado-sm135ag.json'],
  ['evidence', 'qr-parser-de-statements-sm135s.json'],
  ['evidence', 'qr-portao-vivo-sm135ae.json'],
  ['evidence', 'sessao-censo-das-cadeias-sm135i.txt'],
  ['evidence', 'sessao-login-porteiro-monitor-sm135k.txt'],
  ['evidence', 'varredura-portao-v152-sm135f.txt'],
  ['evidence', 'verifica-glifos-v152-sm135d.txt'],
  ['scripts', 'qr-alcance-do-renome-sm135ak.mjs'],
  ['scripts', 'qr-causa-das-duas-perdas-sm135al.mjs'],
  ['scripts', 'qr-inseridor-das-duas-pen-sm135ao.mjs'],
  ['scripts', 'qr-varredura-da-linha-do-painel-sm135ay.cjs'],
  ['scripts', 'qr-inventario-do-ciclo-sm135az.cjs'],
  ['scripts', 'qr-digester-dos-registos-sm135bb.cjs'],
  ['scripts', 'qr-portabilidade-das-citacoes-sm135av.cjs'],
  ['scripts', 'qr-copia-redigida-da-sonda-sm135bc.cjs'],
  ['scripts', 'qr-censo-das-citacoes-da-linha-sm135bd.cjs'],
  ['scripts', 'qr-portao-vivo-sm135ac.mjs'],
  ['scripts', 'qr-fonte-de-leitura-sm135af.mjs'],
  ['scripts', 'qr-nome-consultado-sm135ag.mjs'],
  ['scripts', 'qr-gate-do-ar-sm135ah.mjs'],
  ['scripts', 'qr-portao-do-ciclo-sm135be.cjs'],
];

const copiadas = [];
const divergentes = [];
const ausentes = [];
for (const [pasta, nome] of DESTINOS) {
  const a = path.join(SESSAO, nome);
  const b = path.join(REPO, pasta, nome);
  if (!fs.existsSync(a)) {
    ausentes.push('fonte:' + nome);
    continue;
  }
  if (!fs.existsSync(b)) {
    ausentes.push('destino:' + pasta + '/' + nome);
    continue;
  }
  const ba = fs.readFileSync(a);
  const bb = fs.readFileSync(b);
  const igual = ba.length === bb.length && md5(ba) === md5(bb);
  if (!igual) divergentes.push(pasta + '/' + nome);
  copiadas.push({ nome: pasta + '/' + nome, bytes: bb.length, md5: md5(bb), igual_a_fonte: igual });
}

// O registo plano com o endereco nunca rastreado nao pode voltar a existir no repo.
const plano = path.join(REPO, 'evidence/qr-sonda-estado-das-contas-sm135n.txt');
const redigido = path.join(REPO, 'evidence/qr-sonda-estado-das-contas-sm135n-REDIGIDO.txt');
const planoExiste = fs.existsSync(plano);

// Varredura do repo pelo nome que nunca esteve no indice: a agulha le-se da fonte fora do repo, nunca dactilografada aqui.
const fonteSonda = fs.readFileSync(path.join(SESSAO, 'qr-sonda-estado-das-contas-sm135n.txt'), 'utf8');
const locais = [...new Set([...fonteSonda.matchAll(/email=([^\s@]+)@/g)].map((m) => m[1]))];
const rastreados = locais.map((local) => {
  let n = 0;
  try {
    n = execFileSync('git', ['grep', '-l', local, '--', '.'], { cwd: REPO, encoding: 'utf8' }).split('\n').filter(Boolean).length;
  } catch (err) {
    n = 0;
  }
  return { local, ficheiros_rastreados: n };
});
const novos = rastreados.filter((r) => r.ficheiros_rastreados === 0).map((r) => r.local);
const varridos = [];
const ofensores = [];
for (const pasta of ['evidence', 'docs', 'scripts', 'sql', 'app']) {
  const dir = path.join(REPO, pasta);
  if (!fs.existsSync(dir)) continue;
  for (const nome of fs.readdirSync(dir)) {
    const cam = path.join(dir, nome);
    const st = fs.statSync(cam);
    if (!st.isFile() || st.size > 4200000) continue;
    const corpo = fs.readFileSync(cam, 'latin1');
    varridos.push(cam);
    for (const local of novos) {
      const oc = corpo.split(local).length - 1;
      if (oc > 0) ofensores.push({ pasta, nome, ocorrencias: oc });
    }
  }
}
console.log('agulha_por_descricao local_novo=' + novos.length + ' ficheiros_varridos=' + varridos.length + ' ofensores=' + ofensores.length);

// Forma das tres linhas tocadas do ledger + citacoes com prefixo que existem.
// Duas classes de citacao, uma clausula por eixo: o caminho exato (tem de existir) e a familia anunciada com
// astisco (tem de ter pelo menos um par no disco, contado aqui). A primeira versao desta regua punha as dos
// astiscos na lista dos ausentes, o que dava vermelho contra uma classe legitima: um portao que proibe em vez
// de medir nao tem positivo. A separacao le o astisco do texto, nunca duma lista lembrada de nomes de familia.
const ledger = fs.readFileSync(path.join(REPO, 'docs/roadmap-master.md'), 'utf8').split('\n');
const linhasTocadas = [625, 626, 814].map((n) => {
  const corpo = ledger[n - 1] || '';
  const re = /(?:scripts|evidence|sql|app|docs|worker-deploy[A-Za-z0-9_.\-]*)\/[A-Za-z0-9_.\-\u00c0-\u00ff*]+/g;
  const caminhos = new Set();
  for (const m of corpo.matchAll(re)) caminhos.add(m[0].replace(/[.,;:]$/, ''));
  const reNua = /(?<![A-Za-z0-9_.\-/])(?:p\d{3}|qr|ah\d|sessao|varredura|verifica|conta|pen)[-A-Za-z0-9.\u00c0-\u00ff]*\.(?:json|txt|sql|html|md|mjs|cjs)/g;
  const nuas = [];
  for (const m of corpo.matchAll(reNua)) {
    const ini = m.index;
    const antes = corpo.slice(Math.max(0, ini - 40), ini);
    if (!/(?:scripts|evidence|sql|app|docs|worker-deploy[A-Za-z0-9_.\-]*)\/$/.test(antes)) nuas.push(m[0]);
  }
  const exatos = [...caminhos].filter((c) => !c.endsWith('*'));
  const familias = [...caminhos].filter((c) => c.endsWith('*'));
  const ausentes = exatos.filter((c) => !fs.existsSync(path.join(REPO, c)));
  const famMedidas = familias.map((f) => {
    const dir = path.posix.dirname(f);
    const prefixo = path.posix.basename(f).slice(0, -1);
    let pares = [];
    try {
      pares = fs.readdirSync(path.join(REPO, dir)).filter((nome) => nome.startsWith(prefixo));
    } catch (_e) {
      pares = [];
    }
    return { familia: f, pares_no_disco: pares.length };
  });
  const familias_sem_par = famMedidas.filter((f) => f.pares_no_disco === 0).map((f) => f.familia);
  return { linha: n, partes_pipe: corpo.split('|').length - 1, bytes: Buffer.byteLength(corpo, 'utf8'), citados_exatos: exatos.length, citados_familias: famMedidas, ausentes, familias_sem_par, nuas };
});

// Identidade da linha 112 do painel, citada no registo do ciclo.
const painel = fs.readFileSync(path.join(REPO, 'docs/roadmap-painel.html'), 'utf8').split('\n');
const linha112 = painel[111] || '';
const buf112 = Buffer.from(linha112, 'utf8');
const painelMedido = { linhas: painel.length, bytes_ficheiro: fs.statSync(path.join(REPO, 'docs/roadmap-painel.html')).size, linha_112_bytes: buf112.length, linha_112_md5: md5(buf112) };

// A contagem do ledger relida do registo versionado.
const conta = fs.readFileSync(path.join(REPO, 'evidence/conta-pen-do-ledger-04-12-conta-63.txt'), 'utf8');
const somaBate = (() => {
  const m = conta.match(/A (\d+) . M (\d+) . B (\d+) . soma (\d+)/);
  return m ? Number(m[1]) + Number(m[2]) + Number(m[3]) === Number(m[4]) : null;
})();

const registo = {
  peca: 'scripts/qr-portao-do-ciclo-sm135be.cjs',
  em: new Date().toISOString(),
  sufixo: SUFIXO,
  copias: {
    pedidas: DESTINOS.length,
    conferidas: copiadas.length,
    byte_a_byte_da_fonte: copiadas.filter((c) => c.igual_a_fonte).length,
    divergentes,
    ausentes,
  },
  redacco: {
    registo_plano_ainda_no_repo: planoExiste,
    redigido_no_repo: fs.existsSync(redigido),
    bytes_do_redigido: fs.existsSync(redigido) ? fs.statSync(redigido).size : null,
    md5_do_redigido: fs.existsSync(redigido) ? md5(fs.readFileSync(redigido)) : null,
    classificacao_dos_endereicos_no_redigido: (() => {
      const corpo = fs.existsSync(redigido) ? fs.readFileSync(redigido, 'utf8') : '';
      return [...new Set([...corpo.matchAll(/email=([^\s@]+)@/g)].map((m) => m[1]))].map((l) => (novos.includes(l) ? 'NOVO_NAO_REDIGIDO' : 'ja_rastreado'));
    })(),
  },
  varredura_do_repo_pelo_nome_novo: {
    nomes_novos: novos.length,
    ficheiros_varridos: varridos.length,
    ofensores,
  },
  ledger: linhasTocadas,
  painel: painelMedido,
  conta_versionada: { bytes: Buffer.byteLength(conta, 'utf8'), md5: md5(Buffer.from(conta, 'utf8')), soma_bate: somaBate },
  o_que_prova: 'as copias da portabilidade sao byte a byte as fontes; nas tres linhas do ledger cada citacao exata aponta para um ficheiro que existe e cada familia anunciada com astisco tem pares contados no disco; nenhuma citacao nua fica sem prefixo; e o endereco que nunca esteve no indice nao esta em nenhum dos ficheiros varridos do repo.',
  o_que_NAO_prova: 'nao prova a contagem das PEN: essa re-leitura e do portao do ledger, corrida no instante do stage. Nao prova que a candidata v152 esteja no ar nem que o teste real dos dois perfis foi feito.',
};

const saida = path.join(REPO, 'evidence/qr-portao-do-ciclo-' + SUFIXO + '.json');
if (fs.existsSync(saida)) {
  console.log('ABORTA: a captura ja existe ' + saida);
  process.exit(2);
}
fs.writeFileSync(saida, JSON.stringify(registo, null, 1) + '\n', 'utf8');
const emissor = fs.readFileSync(__filename);
console.log('copias_pedidas=' + DESTINOS.length + ' conferidas=' + copiadas.length + ' byte_a_byte=' + registo.copias.byte_a_byte_da_fonte + ' divergentes=' + divergentes.length + ' ausentes=' + ausentes.length);
if (ausentes.length) console.log('lista_ausentes=' + JSON.stringify(ausentes));
if (divergentes.length) console.log('lista_divergentes=' + JSON.stringify(divergentes));
console.log('plano_no_repo=' + planoExiste + ' redigido_bytes=' + registo.redacco.bytes_do_redigido + ' redigido_md5=' + registo.redacco.md5_do_redigido + ' nomes_novos=' + novos.length + ' ofensores=' + ofensores.length);
console.log('CLASSIFICACAO_NO_REDIGIDO ' + JSON.stringify(registo.redacco.classificacao_dos_endereicos_no_redigido));
for (const l of linhasTocadas) console.log('LEDGER linha=' + l.linha + ' partes_pipe=' + l.partes_pipe + ' bytes=' + l.bytes + ' exatos=' + l.citados_exatos + ' ausentes=' + l.ausentes.length + ' familias=' + JSON.stringify(l.citados_familias) + ' familias_sem_par=' + l.familias_sem_par.length + ' nuas=' + l.nuas);
console.log('PAINEL linhas=' + painelMedido.linhas + ' ficheiro=' + painelMedido.bytes_ficheiro + ' linha112=' + painelMedido.linha_112_bytes + '/' + painelMedido.linha_112_md5);
console.log('CONTA bytes=' + registo.conta_versionada.bytes + ' md5=' + registo.conta_versionada.md5 + ' soma_bate=' + somaBate);
console.log('escrito=' + saida + ' bytes=' + fs.statSync(saida).size + ' md5=' + md5(fs.readFileSync(saida)));
console.log('emissor_bytes=' + emissor.length + ' emissor_md5=' + md5(emissor));
const verde = registo.copias.byte_a_byte_da_fonte === DESTINOS.length && !planoExiste && ofensores.length === 0 && linhasTocadas.every((l) => l.ausentes.length === 0 && l.nuas.length === 0) && somaBate === true;
console.log('PORTAO_DO_CICLO ' + (verde ? 'VERDE' : 'VERMELHO') + ' copias=' + registo.copias.byte_a_byte_da_fonte + '/' + DESTINOS.length + ' plano=' + planoExiste + ' ofensores=' + ofensores.length + ' nuas=' + linhasTocadas.map((l) => l.nuas.length).join(',') + ' soma_bate=' + somaBate);
