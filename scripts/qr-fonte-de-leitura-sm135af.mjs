// QR-T2b: a fonte de leitura do portao existe no catalogo?
// Porque esta peca existe: o app le client.from('uniesco_school_shift_settings') (app/index.html:25855)
// e a corrida sm135ae mediu ZERO vistas com 'shift' em information_schema.views. Se o nome nao resolve,
// o safeQuery devolve [] e activeSchoolShift() e null a qualquer hora - a causa deixa de ser o confirmed_at
// nulo e passa a ser a fonte inexistente. As duas hipoteses se separam por leitura, nao por palpite.
import fs from 'node:fs';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const REF = 'yyzqoxlkcvqpessypfjo';
const PAT = fs.readFileSync('C:/Users/pcmac/.supabase-pat', 'utf8').trim();
const SUF = process.argv[2];
if (!SUF) throw new Error('ABORTA: sufixo obrigatorio');
const OUT = 'qr-fonte-de-leitura-' + SUF + '.json';
if (fs.existsSync(OUT)) throw new Error('ABORTA: ' + OUT + ' ja existe');
const md5 = (s) => crypto.createHash('md5').update(s, 'utf8').digest('hex');

async function qs(sql) {
  const r = await fetch('https://api.supabase.com/v1/projects/' + REF + '/database/query', {
    method: 'POST', headers: { Authorization: 'Bearer ' + PAT, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: sql }),
  });
  const t = await r.text();
  if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + t.slice(0, 400));
  return JSON.parse(t);
}

const minhaFonte = fs.readFileSync(fileURLToPath(import.meta.url), 'utf8');
const out = { em: new Date().toISOString(), peca: fileURLToPath(import.meta.url), emissor_bytes: Buffer.byteLength(minhaFonte, 'utf8'), emissor_md5: md5(minhaFonte) };

// 1) Os nomes exatos que o app dactilografa, extraidos do ficheiro do produtor nesta corrida.
const APP = 'C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta/app/index.html';
const fonte = fs.readFileSync(APP, 'utf8');
const nomes = [...new Set([...fonte.matchAll(/client\.from\('([a-z0-9_]+)'\)/g)].map((m) => m[1]))].sort();
out.fontes_dactilografadas_no_app = nomes;

// 2) Cada nome resolvido em qualquer relacao do catalogo, por esquema, com a especie medida.
// Sem lista de esquemas excluidos: excluir por memoria pode dar um "ausente" falso, que e justamente o
// veredicto que esta peca precisa de nao produzir.
const rows = await qs("select table_schema, table_name, table_type from information_schema.tables order by 1,2;");
const indice = new Map(rows.map((r) => [r.table_name, r]));
out.resolucao = out.fontes_dactilografadas_no_app.map((n) => {
  const achado = indice.get(n);
  return { nome: n, existe: Boolean(achado), esquema: achado ? achado.table_schema : null, tipo: achado ? achado.table_type : null };
});
out.total_de_relacoes_public = rows.filter((r) => r.table_schema === 'public').length;

// 3) Especie real (view materializada/normal/table) dos nomes que o app usa na portaria.
const DA_PORTARIA = out.fontes_dactilografadas_no_app.filter((n) => /gate|shift|calendar|checkin|badge|restriction|attendance|student|class/.test(n));
// Sem parametros: o endpoint corre SQL simples, um '? placeholder' rebenta. A lista vai literal, so com
// nomes que passam a gramatica de identificador (vem do ficheiro do produtor, nao da minha memoria).
if (DA_PORTARIA.length) {
  const safe = DA_PORTARIA.filter((n) => /^[a-z_][a-z0-9_]*$/.test(n));
  if (safe.length !== DA_PORTARIA.length) throw new Error('ABORTA: nome fora da gramatica na lista da portaria');
  out.especie_na_portaria = await qs("select n.nspname::text as esquema, c.relname::text as nome, case c.relkind when 'r' then 'table' when 'v' then 'view' when 'm' then 'materialized_view' when 'p' then 'partitioned_table' when 'f' then 'foreign_table' else c.relkind::text end as especie, c.relrowsecurity as rls_habilitado, c.relforcerowsecurity as rls_forcado from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relname in (" + safe.map((s) => "'" + s + "'").join(',') + ") order by 2;");
}

// 4) As vistas existentes, sem filtro de substring lembrado: todas as de public.
out.vistas_de_public = rows.filter((r) => r.table_schema === 'public' && r.table_type === 'VIEW').map((r) => r.table_name);
out.nota = "information_schema.tables nao lista materialized views; a especie de cada nome da portaria vem de pg_class (seccao 3), que e a autoridade desta corrida";

fs.writeFileSync(OUT, JSON.stringify(out, null, 1) + '\n');
console.log('ESCRITO ' + OUT + ' bytes=' + fs.statSync(OUT).size + ' emissor=' + out.emissor_bytes + '/' + out.emissor_md5.slice(0, 12));
console.log('NOMES_DO_APP=' + out.fontes_dactilografadas_no_app.length + ' ' + JSON.stringify(out.fontes_dactilografadas_no_app));
for (const r of out.resolucao) console.log('  ' + (r.existe ? 'OK   ' : 'AUSENTE ') + r.nome + ' -> ' + (r.esquema || '-') + '/' + (r.tipo || '-'));
console.log('RELACOES_PUBLIC=' + out.total_de_relacoes_public + ' VISTAS_PUBLIC=' + out.vistas_de_public.length + ' ' + JSON.stringify(out.vistas_de_public));
for (const e of out.especie_na_portaria) console.log('  REL ' + e.nome + ' especie=' + e.especie + ' rls=' + e.rls_habilitado + ' forcado=' + e.rls_forcado);
