// QR-T8: o alcance do renome da a29e2de medido no catalogo vivo, identifier a identifier.
// Porque esta peca existe: o §SM.106 trocou no app versionado a prefixo de 99 tokens de dados, e a
// pergunta nao e "quantos tokens" - e "quantos deles nomeiam objectos reais do banco", porque so esses
// rebentam ao utilizador se alguma vez se publicar este ficheiro. Contar no ficheiro e nao no catalogo
// dava um numero sem relacao com a avaria.
// So leitura: git log de um hash, ficheiro do repo, SELECTs no catalogo. Nenhuma escrita alem do registo.
import fs from 'node:fs';
import cp from 'node:child_process';
import crypto from 'node:crypto';

const REF = 'yyzqoxlkcvqpessypfjo';
const PAT = fs.readFileSync('C:/Users/pcmac/.supabase-pat', 'utf8').trim();
const REPO = 'C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta';
const APP = REPO + '/app/index.html';
const SUF = process.argv[2];
if (!SUF) throw new Error('ABORTA: sufixo obrigatorio - sobrescrever a captura apaga o instante anterior');
const OUT = 'qr-alcance-do-renome-' + SUF + '.json';
if (fs.existsSync(OUT)) throw new Error('ABORTA: ' + OUT + ' ja existe');
const md5 = (s) => crypto.createHash('md5').update(s, 'utf8').digest('hex');

async function qs(sql) {
  const r = await fetch('https://api.supabase.com/v1/projects/' + REF + '/database/query', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + PAT, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: sql }),
  });
  const t = await r.text();
  if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + t.slice(0, 300));
  return JSON.parse(t);
}

const texto = fs.readFileSync(APP, 'utf8');
const commit = cp.execSync('git log -1 --format=%h -- app/index.html', { cwd: REPO, encoding: 'utf8' }).trim();
if (!/^[0-9a-f]{7,40}$/.test(commit)) throw new Error('ABORTA: o hash do git nao resolve: ' + JSON.stringify(commit));

const ocor = new Map();
for (const m of texto.matchAll(/\b(uniesco_[a-z][a-z0-9_]*)\b/g)) {
  const ant = texto.slice(Math.max(0, m.index - 24), m.index);
  const classe = /client\.from\(\s*'$/.test(ant) ? 'from' : /\.rpc\(\s*'$/.test(ant) ? 'rpc' : 'contexto';
  const atual = ocor.get(m[1]) || { vezes: 0, classes: [] };
  atual.vezes += 1;
  if (!atual.classes.includes(classe)) atual.classes.push(classe);
  ocor.set(m[1], atual);
}
if (!ocor.size) throw new Error('ABORTA: nenhum token uniesco_* no ficheiro - o renome foi desfeito e a pergunta desta peca mudou de forma');
const seguras = [...ocor.keys()].filter((n) => /^[a-z][a-z0-9_]*$/.test(n));
if (seguras.length !== ocor.size) throw new Error('ABORTA: token fora da gramatica de identificador - nada vai para o SQL');

const nomes = [...new Set(seguras.concat(seguras.map((n) => 'bfr_' + n.slice('uniesco_'.length))))];
const inList = nomes.map((n) => "'" + n + "'").join(',');
const VIVAS = await qs(
  "select 'tabela' as especie, c.relname as nome from pg_class c join pg_namespace n on n.oid=c.relnamespace"
  + " where n.nspname='public' and c.relkind in ('r','v','m','p') and c.relname in (" + inList + ')'
  + " union all select 'funcao', p.proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace"
  + " where n.nspname='public' and p.proname in (" + inList + ')'
  + " union all select 'coluna', a.attname from pg_attribute a join pg_class c on c.oid=a.attrelid"
  + " join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and a.attnum>0 and a.attname in (" + inList + ')'
);
const vivas = new Map();
for (const r of VIVAS) {
  if (!vivas.has(r.nome)) vivas.set(r.nome, []);
  vivas.get(r.nome).push(r.especie);
}

const itens = seguras.map((n) => {
  const velho = 'bfr_' + n.slice('uniesco_'.length);
  const o = ocor.get(n);
  return {
    noivo: n, velho, ocorrencias: o.vezes, uso: o.classes,
    noivo_vivo: vivas.has(n) ? vivas.get(n) : false,
    velho_vivo: vivas.has(velho) ? vivas.get(velho) : false,
    quebrado: !vivas.has(n) && vivas.has(velho),
  };
});
const quebrados = itens.filter((i) => i.quebrado);
const so_noivos = itens.filter((i) => i.noivo_vivo);
const nenhuns_vivos = itens.filter((i) => !i.noivo_vivo && !i.velho_vivo);

const out = {
  em: new Date().toISOString(), peca: 'qr-alcance-do-renome-' + SUF + '.mjs',
  commit_que_renomeou: commit,
  app: { ficheiro: APP, bytes: Buffer.byteLength(texto, 'utf8'), md5: md5(texto) },
  unicos: seguras.length, ocorrencias: [...ocor.values()].reduce((s, o) => s + o.vezes, 0),
  itens, resumo: {
    unicos: seguras.length,
    quebrados: quebrados.length,
    noivos_vivos: so_noivos.length,
    nenhuns_vivos: nenhuns_vivos.length,
    por_uso: ['from', 'rpc', 'contexto'].map((u) => u + '=' + itens.filter((i) => i.uso.includes(u)).length),
    nomes_quebrados: quebrados.map((i) => i.noivo),
    nomes_sem_par_vivo: nenhuns_vivos.map((i) => i.noivo),
  },
};
const meuFonte = fs.readFileSync('qr-alcance-do-renome-' + SUF + '.mjs', 'utf8');
out.emissor_bytes = Buffer.byteLength(meuFonte, 'utf8');
out.emissor_md5 = md5(meuFonte);
fs.writeFileSync(OUT, JSON.stringify(out, null, 1) + '\n');
console.log('ESCRITO ' + OUT + ' bytes=' + fs.statSync(OUT).size + ' emissor=' + out.emissor_bytes + '/' + out.emissor_md5.slice(0, 12));
console.log('APP ' + out.app.bytes + '/' + out.app.md5.slice(0, 12) + ' commit=' + commit);
console.log('RESUMO ' + JSON.stringify(out.resumo));
for (const i of itens) console.log('  ITEM ' + JSON.stringify(i));
