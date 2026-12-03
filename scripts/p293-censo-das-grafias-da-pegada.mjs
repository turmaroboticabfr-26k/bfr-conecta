// p293 - censo das grafias da pegada do emissor nos registos de evidence/.
//
// Para que serve: o comparador versionado p170 isenta a copia do emissor dos portoes 5 e 7 porque ela e metadado da
// regua, nao medida do mundo varrido. A isencao so cobria duas grafias (par de chaves de topo e objecto {bytes,md5}).
// Este censo mede quantas grafias existem de facto no corpus, para a decisao de alargar o leitor nao se apoiar num
// nome lembrado. So imprime nomes de chave, formas e contagens - nunca valores.
//
// O que NAO prova: que cada pegada nomeada resolve num ficheiro existente (isso e o portao 9 do p170), nem que a
// cifra de registos com pegada e a mesma duma ronda futura - o denominador e medicao do instante em que se corre.
//
// Uso:
//   node scripts/p293-censo-das-grafias-da-pegada.mjs --selfteste
//   P293_SUF=smNNN node scripts/p293-censo-das-grafias-da-pegada.mjs <directorio-de-registos> [caminho-do-leitor]
// Saida: evidence/p293-censo-das-grafias-da-pegada-<SUF>.json (recusa sobrescrever).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.resolve(AQUI, '..');
const SUFIXO_BYTES = '_bytes';
const LEITOR_POR_ALVO = 'scripts/p170-conferencia-de-duas-corridas.mjs';
const MARCAS_DO_LEITOR = [
  "saida[base] = { bytes: reg[k], md5: reg[base + '_md5']",
  "saida[k] = { bytes: reg[k].bytes, md5: reg[k].md5",
  "saida[k + '.' + base] = { bytes: v[sk], md5: v[base + '_md5']",
  "saida[k + '.' + sub] = { bytes: s.bytes, md5: s.md5",
];
const emissorPegadas = (reg) => {
  const saida = [];
  for (const k of Object.keys(reg)) {
    if (k.length > SUFIXO_BYTES.length && k.slice(-SUFIXO_BYTES.length) === SUFIXO_BYTES && typeof reg[k] === 'number') {
      const base = k.slice(0, -SUFIXO_BYTES.length);
      if (typeof reg[base + '_md5'] === 'string') saida.push('topo:par:' + k);
    }
    const v = reg[k];
    if (!v || typeof v !== 'object' || Array.isArray(v)) continue;
    if (typeof v.bytes === 'number' && typeof v.md5 === 'string') { saida.push('objecto:bytesmd5:' + k); continue; }
    for (const sk of Object.keys(v)) {
      if (sk.length <= SUFIXO_BYTES.length || sk.slice(-SUFIXO_BYTES.length) !== SUFIXO_BYTES) continue;
      const base = sk.slice(0, -SUFIXO_BYTES.length);
      if (typeof v[sk] === 'number' && typeof v[base + '_md5'] === 'string') saida.push('objecto:par:' + k + '.' + sk);
    }
  }
  return saida;
};
const md5 = (buf) => crypto.createHash('md5').update(buf).digest('hex');

function selfteste() {
  const casos = [];
  const ok = (nome, esperado, obtido) => casos.push({ nome, esperado, obtido, bate: esperado === obtido });
  ok('positivo_par_de_topo_e_casado', 'topo:par:emissor_bytes', emissorPegadas({ emissor_bytes: 10, emissor_md5: 'a' }).join('|'));
  ok('positivo_objecto_de_bytes_e_md5_e_casado', 'objecto:bytesmd5:emissor',
    emissorPegadas({ emissor: { bytes: 10, md5: 'a' } }).join('|'));
  ok('positivo_par_dentro_dum_objecto_e_casado', 'objecto:par:instrumento.emissor_bytes',
    emissorPegadas({ instrumento: { emissor_bytes: 10, emissor_md5: 'a' } }).join('|'));
  ok('negativo_par_incompleto_de_topo_nao_inventa', '', emissorPegadas({ emissor_bytes: 10, emissor_md5: 7 }).join('|'));
  ok('negativo_par_incompleto_dentro_dum_objecto_nao_inventa', '', emissorPegadas({ premissa: { emissor_bytes: 10 } }).join('|'));
  ok('negativo_objecto_que_ja_e_pegada_nao_e_explorado', 'objecto:bytesmd5:emissor',
    emissorPegadas({ emissor: { bytes: 10, md5: 'a', emissor_bytes: 3, emissor_md5: 'b' } }).join('|'));
  ok('positivo_as_quatro_grafias_de_um_registo_rico', '4',
    String(emissorPegadas({
      emissor_bytes: 1, emissor_md5: 'a', produtor: { bytes: 2, md5: 'b' },
      instrumento: { emissor_bytes: 3, emissor_md5: 'c' }, premissa: { emissor_bytes: 4, emissor_md5: 'd' },
    }).length));
  const maus = casos.filter((c) => !c.bate).map((c) => c.nome);
  const dit = { modo: 'selfteste', em: new Date().toISOString(), veredicto: (maus.length === 0 ? 'P293_SELFTESTE ' : 'P293_SELFTESTE_VERMELHO ')
    + (casos.length - maus.length) + '/' + maus.length, casos, maus,
    emissor_bytes: 0, emissor_md5: '' };
  console.log(dit.veredicto);
  for (const c of casos) console.log('CASO ' + (c.bate ? 'ok ' : 'MAU ') + c.nome + ' esperado=' + c.esperado + ' obtido=' + c.obtido);
  if (maus.length > 0) throw new Error('ABORTA: selfteste vermelho -- ' + maus.join(','));
  return 0;
}

function medir(dirRegistos, leitor) {
  if (!fs.existsSync(dirRegistos) || !fs.statSync(dirRegistos).isDirectory()) {
    throw new Error('ABORTA: o argumento tem de ser um directorio de registos -- ' + dirRegistos);
  }
  if (!fs.existsSync(leitor)) throw new Error('ABORTA: o leitor citado nao resolve em disco -- ' + leitor);
  const textoLeitor = fs.readFileSync(leitor, 'utf8');
  const faltam = MARCAS_DO_LEITOR.filter((m) => textoLeitor.indexOf(m) < 0);
  if (faltam.length > 0) throw new Error('ABORTA: o leitor nao contem as quatro grafias que este censo procura -- ' + faltam.join(' ~ '));
  const ficheiros = fs.readdirSync(dirRegistos).filter((f) => f.endsWith('.json')).sort();
  if (ficheiros.length === 0) throw new Error('ABORTA: nenhum registo JSON no directorio -- ' + dirRegistos);
  const formas = new Map();
  const registosCom = new Set();
  let ilegiveis = 0;
  for (const f of ficheiros) {
    let reg;
    try {
      reg = JSON.parse(fs.readFileSync(path.join(dirRegistos, f), 'utf8'));
    } catch (e) {
      ilegiveis += 1;
      continue;
    }
    if (!reg || typeof reg !== 'object') continue;
    const achadas = emissorPegadas(reg).filter((g) => /emissor/.test(g));
    if (achadas.length === 0) continue;
    registosCom.add(f);
    for (const g of achadas) formas.set(g, (formas.get(g) || 0) + 1);
  }
  const listas = [...formas.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
  const ocasioes = listas.reduce((n, e) => n + e[1], 0);
  const porObjecto = new Map();
  for (const [g, n] of listas) {
    const partes = g.split(':');
    const nome = partes[2].indexOf('.') >= 0 ? partes[2].split('.')[0] : '(topo)';
    porObjecto.set(nome, (porObjecto.get(nome) || 0) + n);
  }
  const somaPorObjecto = [...porObjecto.values()].reduce((n, v) => n + v, 0);
  if (somaPorObjecto !== ocasioes) throw new Error('ABORTA: o agrupamento por objecto nao bate com as ocasioes -- ' + somaPorObjecto + ' vs ' + ocasioes);
  const portoes = [
    { portao: 'o_leitor_lido_e_o_que_procura_as_grafias', verde: true, valor: { marcas: MARCAS_DO_LEITOR.length, faltam } },
    { portao: 'a_soma_por_objecto_bate_com_as_ocasioes', verde: true, valor: { por_objecto: somaPorObjecto, ocasioes } },
    { portao: 'registos_com_pegada_nao_ultrapassam_as_ocasioes', verde: registosCom.size <= ocasioes,
      valor: { registos_com_pegada: registosCom.size, ocasioes } },
    { portao: 'ha_registos_com_pegada', verde: registosCom.size > 0, valor: { registos_json: ficheiros.length, com_pegada: registosCom.size } },
  ];
  const dit = {
    modo: 'censo', em: new Date().toISOString(), directorio: dirRegistos, leitor: path.relative(RAIZ, leitor).replace(/\\/g, '/'),
    veredicto: 'P293_CENSO ' + portoes.filter((p) => p.verde).length + '/' + portoes.filter((p) => !p.verde).length,
    registos_json: ficheiros.length, ilegiveis, registos_com_pegada: registosCom.size, ocasioes,
    grafias: Object.fromEntries(listas), objectos: Object.fromEntries([...porObjecto.entries()].sort((a, b) => b[1] - a[1])),
    o_que_NAO_prova: [
      'que cada pegada nomeie um ficheiro que existe - isso mede o portao 9 do p170, nao esta censo',
      'que o denominador se mantenha: corre-se sobre o disco do instante, pelo que a cifra de registos e deste momento',
      'que a isencao do leitor esteja certa para nomes que nao contenham a palavra emissor - o filtro daqui e por essa palavra',
    ],
    portoes,
  };
  return dit;
}

function main() {
  const argv = process.argv.slice(2);
  if (argv[0] === '--selfteste') return selfteste();
  const suf = process.env.P293_SUF;
  if (!suf) throw new Error('ABORTA: declare o sufixo da corrida em P293_SUF, senao o registo nao tem nome proprio');
  const dir = argv[0];
  if (!dir) throw new Error('ABORTA: passe o directorio de registos como argumento (por exemplo evidence)');
  const leitor = argv[1] ? path.resolve(argv[1]) : path.join(RAIZ, LEITOR_POR_ALVO);
  const dit = medir(dir, leitor);
  const destino = path.join(RAIZ, 'evidence', 'p293-censo-das-grafias-da-pegada-' + suf + '.json');
  if (fs.existsSync(destino)) throw new Error('ABORTA: o registo ja existe, passe outro P293_SUF -- evidence/' + path.basename(destino));
  const emissorBuf = fs.readFileSync(leitor);
  dit.leitor_caminho = path.relative(RAIZ, leitor).replace(/\\/g, '/');
  dit.leitor_bytes = emissorBuf.length;
  dit.leitor_md5 = md5(emissorBuf);
  // A pegada de quem escreve o registo e a desta peca, lida do disco antes da escrita: sem ela a frase «e a mesma
  // medida» nao tem em quem se apoiar, porque o leitor citado e a peca que compara, nao a que conta.
  const euMesmo = fs.readFileSync(path.join(RAIZ, 'scripts', 'p293-censo-das-grafias-da-pegada.mjs'));
  dit.emissor_caminho = 'scripts/p293-censo-das-grafias-da-pegada.mjs';
  dit.emissor_bytes = euMesmo.length;
  dit.emissor_md5 = md5(euMesmo);
  const texto = JSON.stringify(dit, null, 1);
  fs.mkdirSync(path.join(RAIZ, 'evidence'), { recursive: true });
  fs.writeFileSync(destino, texto + '\n', 'utf8');
  console.log(dit.veredicto + ' · registos=' + dit.registos_json + ' com_pegada=' + dit.registos_com_pegada + ' ocasioes=' + dit.ocasioes + ' grafias=' + Object.keys(dit.grafias).length);
  for (const [g, n] of Object.entries(dit.grafias)) console.log('GRAFIA ' + g + ' ocasioes=' + n);
  console.log('LEITOR ' + dit.leitor_bytes + ' B ' + dit.leitor_md5.slice(0, 8) + ' · REGISTO evidence/' + path.basename(destino)
    + ' ' + fs.statSync(destino).size + ' B');
  if (dit.portoes.some((p) => !p.verde)) throw new Error('ABORTA: ' + dit.veredicto + ' -- registo vermelho em evidence/' + path.basename(destino));
  return 0;
}
main();
