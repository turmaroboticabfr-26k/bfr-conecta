import fs from 'node:fs';
import path from 'node:path';
import url from 'node:url';

// Conta, por nome de linha lido do disco, as corridas de fixture que uma captura dum varredor imprimiu.
// O numerador e de LINHA, nao de ficheiro: uma captura sem fixture nao autoriza o seu proprio zero, e era
// assim que a peca de sessao contava. Versionada porque as guardas do anexo (p212 e p214) leem o numero que
// ela imprime, e um veredicto certificado por instrumento nao versionado nao e re-corrida de nada.
// O MARCADOR nao e dactilografado aqui: e lido do fonte do produtor que o julga, e aborta se nao for lido,
// para que o contador nao passe a contar outro nome se o produtor mudar o seu.
const AQUI = path.dirname(url.fileURLToPath(import.meta.url));
const PRODUTOR = path.join(AQUI, 'p212-anexar-bloco-ao-verbete.mjs');
if (!fs.existsSync(PRODUTOR)) throw new Error('ABORTA: nao existe o produtor ' + PRODUTOR);
const fonte = fs.readFileSync(PRODUTOR, 'utf8');
const m = fonte.match(/^const MARCADOR_FIXTURE = '([^']+)';$/m);
if (!m) throw new Error("ABORTA: a peca nao leu MARCADOR_FIXTURE do fonte do produtor, logo nao esta a contar o que ele julga");
const MARCADOR = m[1];

const capturas = process.argv.slice(2);
if (capturas.length === 0) throw new Error('ABORTA: passe os caminhos das capturas como argv');

function conta(texto) {
  return texto.split('\n').filter((l) => l.startsWith(MARCADOR)).length;
}

// Auto-prova: o contador tem de ter positivo. Sem isto, um zero pode vir de contar por outro nome.
const SIM = MARCADOR + ' a=1\n' + MARCADOR + '_LOCALIZACAO b=2\noutra linha\n';
const SEM = 'alvo=x\nCANDIDATOS_ADJACENCIA=0\n';
const RECUA = '  ' + MARCADOR + ' indentada\n';
const positivos = conta(SIM);
const negativos = conta(SEM);
const indentadas = conta(RECUA);
if (positivos !== 2) throw new Error('ABORTA: auto-prova partida: o contador deu ' + positivos + ' a uma amostra com duas linhas de marcador');
if (negativos !== 0) throw new Error('ABORTA: auto-prova partida: o contador deu ' + negativos + ' a uma amostra sem marcador');
if (indentadas !== 0) throw new Error('ABORTA: auto-prova partida: uma linha indentada foi contada (' + indentadas + '), o que nao e o que comeca por marcador');
console.log('marcador_lido_do_produtor=' + MARCADOR + ' produtor=' + PRODUTOR.split(/[\\/]/).pop());
console.log('AUTOPROVA linhas_duas=' + positivos + ' linhas_zero=' + negativos + ' linhas_indentada=' + indentadas);

let semFixture = 0;
const nomes = [];
for (const c of capturas) {
  if (!fs.existsSync(c)) throw new Error('ABORTA: nao existe a captura ' + c);
  const n = conta(fs.readFileSync(c, 'utf8'));
  if (n === 0) semFixture += 1;
  nomes.push(c.split(/[\\/]/).pop() + '=' + n);
}
console.log('capturas=' + capturas.length + ' linhas_de_fixture_por_capture=' + nomes.join(' '));
console.log('capturas_sem_fixture=' + semFixture);
if (semFixture !== 0) {
  throw new Error('ABORTA: ' + semFixture + ' captura(s) sem nenhuma linha de fixture; o zero delas nao e falsificavel');
}
