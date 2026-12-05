// conferencia das pegadas do bloco do diario: cada caminho citado com (bytes / md5) e medido no disco.
// so leitura; o produto escreve fora do repo e recusa sobrescrita.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

// QR_SESSAO existe para a copia versionada em `scripts/` continuar a resolver nomes soltos do directorio da sessao:
// sem ela, o `__dirname` da copia e o repo e um nome solto passaria a `SEM_FICHEIRO` sem que a pegada tivesse mudado.
const SESSION = (process.env.QR_SESSAO || __dirname).replace(/\\/g, '/');
const REPO = 'C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta';
const BLOCO = process.argv[2] ? path.resolve(process.argv[2]).replace(/\\/g, '/') : path.join(__dirname, 'bloco-sm138a.txt').replace(/\\/g, '/');
const SAIDA = process.argv[3] ? path.resolve(process.argv[3]).replace(/\\/g, '/') : path.join(__dirname, 'conferencia-pegadas-sm138b.txt').replace(/\\/g, '/');
if (!fs.existsSync(BLOCO)) throw new Error('ABORTA: nao existe o bloco ' + BLOCO);
if (fs.existsSync(SAIDA)) throw new Error('ABORTA: ja existe a saida ' + SAIDA);

const texto = fs.readFileSync(BLOCO, 'utf8');
// A classe sem dois-pontos era cega ao caminho absoluto: um bloco que cita `C:/.../x.txt` nao era visto por
// parte nenhuma e a corrida devolvia `com_pegada=0` com veredicto de batimento, ou seja, verde porque nao via.
const CAMINHO = /`([A-Za-z0-9_:./-]+\.(?:json|txt|html|md|mjs|cjs|sql|js))`/g;
const ABSOLUTO = /^[A-Za-z]:\/|^\//;
// Duas formas de escrever a mesma pegada, e as duas medidas no bloco: `nome` (`N` B / `digesto`) e `nome`, `N` B / `digesto`.
// So a primeira tinha positivo: as citas da segunda forma contavam como `SEM_PEGADA`, que e a regua cega a uma das duas
// maneiras de dizer a mesma coisa. O histograma `POR_SHAPE` e que prova, em cada corrida, que as duas ramas mordem.
const PEGADA = /^\s*(\(|,)\s*`([\d ]+)`\s*B\s*\/\s*`([0-9a-f]{32})`/;

function resolve(rel) {
  const candidatas = [];
  if (ABSOLUTO.test(rel)) candidatas.push(rel.replace(/\\/g, '/'));
  if (/^(evidence|scripts|docs|sql|app|tests)\//.test(rel)) candidatas.push(path.join(REPO, rel).replace(/\\/g, '/'));
  candidatas.push(path.join(SESSION, rel).replace(/\\/g, '/'));
  for (const c of candidatas) if (fs.existsSync(c) && fs.statSync(c).isFile()) return c;
  return null;
}

function pegada(abs) {
  const buf = fs.readFileSync(abs);
  return { bytes: buf.length, md5: crypto.createHash('md5').update(buf).digest('hex') };
}

function num(s) {
  const limpo = s.replace(/[^0-9]/g, '');
  return limpo === '' ? null : Number(limpo);
}

const L = [];
const contagem = { com_pegada: 0, iguais: 0, divergentes: 0, sem_ficheiro: 0, sem_pegada: 0, absolutas: 0, por_shape: {} };
const vistos = new Set();
let m;
while ((m = CAMINHO.exec(texto)) !== null) {
  const rel = m[1];
  const resto = texto.slice(m.index + m[0].length, m.index + m[0].length + 90);
  const p = PEGADA.exec(resto);
  if (rel.startsWith('evidence/') || rel.startsWith('scripts/')) {
    const reg = resolve(rel);
    if (reg && /\.json$/.test(reg) && !vistos.has(rel)) {
      vistos.add(rel);
      try {
        const j = JSON.parse(fs.readFileSync(reg, 'utf8'));
        if (j.emissor_bytes !== undefined || j.emissor_md5 !== undefined) {
          L.push('EMISSOR ' + rel + ' emissor_bytes=' + String(j.emissor_bytes) + ' emissor_md5=' + String(j.emissor_md5) + ' em=' + String(j.em));
        }
      } catch (e) {
        L.push('EMISSOR ' + rel + ' nao_parseavel=' + e.message.slice(0, 40));
      }
    }
  }
  if (!p) {
    contagem.sem_pegada++;
    L.push('SEM_PEGADA ' + rel);
    continue;
  }
  contagem.com_pegada++;
  if (ABSOLUTO.test(rel)) contagem.absolutas++;
  const shape = p[1] === '(' ? 'parente' : 'virgula';
  const citado_bytes = num(p[2]);
  const citado_md5 = p[3];
  const abs = resolve(rel);
  if (!abs) {
    contagem.sem_ficheiro++;
    L.push('SEM_FICHEIRO ' + rel + ' shape=' + shape + ' citado_bytes=' + String(citado_bytes) + ' citado_md5=' + citado_md5);
    continue;
  }
  const via = ABSOLUTO.test(rel) ? 'absoluto' : abs.startsWith(REPO) ? 'repo' : 'sessao';
  const med = pegada(abs);
  const bate = med.bytes === citado_bytes && med.md5 === citado_md5;
  contagem.por_shape[shape] = (contagem.por_shape[shape] || 0) + 1;
  if (bate) {
    contagem.iguais++;
    L.push('IGUAL ' + rel + ' shape=' + shape + ' bytes=' + med.bytes + ' md5=' + med.md5 + ' via=' + via);
  } else {
    contagem.divergentes++;
    L.push('DIVERGE ' + rel + ' shape=' + shape + ' citado=(' + String(citado_bytes) + ',' + citado_md5.slice(0, 12) + ') medido=(' + med.bytes + ',' + med.md5.slice(0, 12) + ') via=' + via);
  }
}

const veredito = contagem.divergentes === 0 && contagem.sem_ficheiro === 0 ? 'PEGADAS_BATEM' : 'PEGADAS_DIVERGEM';
// Zero citacoes conferidas e uma classe legitima dum bloco que nao cita ficheiros, por isso nao se proibe:
// o que se recusa e que ela se leia como batimento. A linha so sai quando existe, e o fixture sem caminhos prova que dispara.
if (contagem.com_pegada === 0) L.push('NADA_CONFERIR com_pegada=0: nenhuma pegada foi lida neste bloco, o que nao e prova de nada');
L.push('contagem=' + JSON.stringify(contagem));
L.push('SHAPES_VISTOS=' + JSON.stringify(Object.keys(contagem.por_shape).sort()) + ' POR_SHAPE=' + JSON.stringify(contagem.por_shape));
// A identidade do emissor vive no artefacto e nao no meu comentario: sem estas duas linhas, uma corrida antiga desta
// peça nao e reproduzivel, porque o fonte mudou e nada no registo diz qual era a regua que morava nele.
const EU = fs.readFileSync(__filename);
L.push('emissor_bytes=' + EU.length + ' emissor_md5=' + crypto.createHash('md5').update(EU).digest('hex'));
L.push(veredito + ' com_pegada=' + contagem.com_pegada + ' iguais=' + contagem.iguais + ' divergentes=' + contagem.divergentes + ' sem_ficheiro=' + contagem.sem_ficheiro + ' sem_pegada=' + contagem.sem_pegada);
L.push('bloco_bytes=' + Buffer.byteLength(texto) + ' bloco_md5=' + pegada(BLOCO).md5 + ' linhas=' + texto.split('\n').length);
fs.writeFileSync(SAIDA, L.join('\n') + '\n');
console.log(L.join('\n'));
