// Leio os registos de preflight desta ronda sem assumir interface: imprimo as chaves e depois os portoes nao verdes.
import { readFileSync } from 'node:fs';

const caminhos = process.argv.slice(2);
if (!caminhos.length) throw new Error('ABORTA: falta o caminho de pelo menos um registo');

function achegado(r) {
  if (Array.isArray(r.portoes)) return r.portoes;
  if (r.portoes && typeof r.portoes === 'object') {
    return Object.entries(r.portoes).map(([nome, v]) => (typeof v === 'boolean' ? { nome, verde: v } : Object.assign({ nome }, v)));
  }
  return null;
}

function estadoDoPortao(p) {
  if (typeof p !== 'object' || p === null) return undefined;
  if ('verde' in p) return p.verde;
  if ('ok' in p) return p.ok;
  if ('passou' in p) return p.passou;
  return undefined;
}

for (const c of caminhos) {
  const r = JSON.parse(readFileSync(c, 'utf8'));
  const nome = c.split(/[\\/]/).pop();
  const portoes = achegado(r);
  const cab = [];
  for (const k of ['modo', 'veredito', 'programa', 'em', 'pressuposto']) {
    if (r[k] !== undefined) cab.push(k + '=' + JSON.stringify(r[k]));
  }
  console.log('== ' + nome);
  console.log('   ' + cab.join(' '));
  console.log('   chaves=' + JSON.stringify(Object.keys(r)));
  if (Array.isArray(r.falhas)) console.log('   falhas_do_registo=' + JSON.stringify(r.falhas));
  if (portoes === null) {
    console.log('   SEM_TABELA_DE_PORTOES; objectos_aninhados=' + JSON.stringify(Object.entries(r).filter(([, v]) => v && typeof v === 'object').map(([k]) => k)));
    continue;
  }
  const semEstado = portoes.filter((p) => estadoDoPortao(p) === undefined);
  const vermelhos = portoes.filter((p) => estadoDoPortao(p) === false);
  console.log('   portoes=' + portoes.length + ' vermelhos=' + vermelhos.length + ' sem_campo_de_estado=' + semEstado.length + ' forma_de_um_portao=' + JSON.stringify(typeof portoes[0] === 'object' ? Object.keys(portoes[0]) : 'string'));
  for (const p of vermelhos) console.log('   VERMELHO ' + (typeof p === 'object' ? p.nome : p) + ' detalhe=' + JSON.stringify(typeof p === 'object' ? p.detalhe : null));
  if (r.numeros !== undefined) console.log('   numeros=' + JSON.stringify(r.numeros));
}
