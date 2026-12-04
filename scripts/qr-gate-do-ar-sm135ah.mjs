// QR-T2d: o portao que julguei (sm135ae) e o mesmo que esta no ar? e os nomes uniesco_* existem?
// Porque esta peca existe: a corrida sm135af mediu os 7 nomes 'uniesco_*' como AUSENTES no catalogo, e a
// sm135ag mediu que o AR consulta 'bfr_school_shift_settings' enquanto o app/index.html do repo consulta
// 'uniesco_school_shift_settings'. A minha regua do portao leu a linha do REPO. Se a linha do ar difere,
// o veredicto e do ficheiro errado - por isso a linha se extrai do ar, com md5 próprio, e se compara.
// So leitura: um GET ao ar e SELECTs de catalogo. Nada se escreve no banco nem se publica.
import fs from 'node:fs';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const REPO = 'C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta';
const AR = 'https://bfr-conecta.turmaroboticabfr.workers.dev/';
const REF = 'yyzqoxlkcvqpessypfjo';
const PAT = fs.readFileSync('C:/Users/pcmac/.supabase-pat', 'utf8').trim();
const SUF = process.argv[2];
if (!SUF) throw new Error('ABORTA: sufixo obrigatorio');
const OUT = 'qr-gate-do-ar-' + SUF + '.json';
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
const out = { em: new Date().toISOString(), peca: fileURLToPath(import.meta.url), emissor_bytes: Buffer.byteLength(minhaFonte, 'utf8'), emissor_md5: md5(minhaFonte), url: AR };

// --- 1) As quatro linhas do portao, extraidas dos bytes do ar e do repo, por assinatura de funcao.
const MARCAS = ['function schoolClock()', 'function activeSchoolShift()', 'function schoolDayConfirmed()', 'function gateReady()'];
function linhasDe(texto, rotulo) {
  const ls = texto.split('\n');
  const ach = {};
  for (const m of MARCAS) {
    const idx = ls.findIndex((l) => l.includes(m));
    ach[m] = idx < 0 ? null : { linha: idx + 1, md5: md5(ls[idx]), bytes: Buffer.byteLength(ls[idx], 'utf8') };
  }
  out[rotulo] = { bytes: Buffer.byteLength(texto, 'utf8'), md5: md5(texto), portao: ach };
  return ach;
}
const r = await fetch(AR, { headers: { 'cache-control': 'no-cache' } });
if (!r.ok) throw new Error('ABORTA: o ar respondeu ' + r.status);
const textoAr = await r.text();
const textoRepo = fs.readFileSync(REPO + '/app/index.html', 'utf8');
const a = linhasDe(textoAr, 'ar');
const b = linhasDe(textoRepo, 'repo_app_index_html');
out.comparacao_das_linhas = MARCAS.map((m) => ({ marca: m, no_ar: Boolean(a[m]), no_repo: Boolean(b[m]), identicas: Boolean(a[m] && b[m] && a[m].md5 === b[m].md5) }));

// --- 2) Os nomes que cada lado consulta (medidos na linha do loader, nao lembrados).
const loaderDoAr = [...textoAr.matchAll(/client\.from\('([a-z0-9_]*shift[a-z0-9_]*)'\)/g)].map((m) => m[1]);
const loaderDoRepo = [...textoRepo.matchAll(/client\.from\('([a-z0-9_]*shift[a-z0-9_]*)'\)/g)].map((m) => m[1]);
out.fonte_de_turno = { ar: [...new Set(loaderDoAr)], repo: [...new Set(loaderDoRepo)] };

// --- 3) Existencia real dos nomes uniesco_*: to_regclass nao depende de privilegio nem de lista lembrada.
// A lista extrai-se do proprio ficheiro do repo nesta corrida - dactilografar os 7 nomes seria a mesma
// falta de citar uma lista de memória.
const NOMES = [...new Set([...textoRepo.matchAll(/client\.from\('(uniesco_[a-z0-9_]+)'\)/g)].map((m) => m[1]))].sort();
for (const n of NOMES) if (!/^[a-z_][a-z0-9_]*$/.test(n)) throw new Error('ABORTA: nome fora da gramatica: ' + n);
if (!NOMES.length) throw new Error('ABORTA: o repo nao expoe nenhum nome uniesco_* - a pergunta desta peca mudou de forma');
out.fontes_a_testar = NOMES;
out.to_regclass = await qs('select ' + NOMES.map((n) => "coalesce(to_regclass('public." + n + "')::text,'NULL') as \"" + n + '"').join(', ') + ';');
out.pg_class_uniesco = await qs("select n.nspname::text as esquema, c.relname::text as nome, c.relkind::text as especie from pg_class c join pg_namespace n on n.oid=c.relnamespace where c.relname like 'uniesco\\_%' escape '\\' order by 1,2;");

fs.writeFileSync(OUT, JSON.stringify(out, null, 1) + '\n');
console.log('ESCRITO ' + OUT + ' bytes=' + fs.statSync(OUT).size + ' emissor=' + out.emissor_bytes + '/' + out.emissor_md5.slice(0, 12));
console.log('AR bytes=' + out.ar.bytes + ' md5=' + out.ar.md5.slice(0, 12) + ' REPO bytes=' + out.repo_app_index_html.bytes + ' md5=' + out.repo_app_index_html.md5.slice(0, 12));
for (const c of out.comparacao_das_linhas) console.log('  LINHA ' + c.marca + ' no_ar=' + c.no_ar + ' no_repo=' + c.no_repo + ' identicas=' + c.identicas);
console.log('FONTE_DO_TURNO ar=' + JSON.stringify(out.fonte_de_turno.ar) + ' repo=' + JSON.stringify(out.fonte_de_turno.repo));
console.log('TO_REGCLASS ' + JSON.stringify(out.to_regclass[0]));
console.log('PG_CLASS_UNIESCO=' + out.pg_class_uniesco.length + ' ' + JSON.stringify(out.pg_class_uniesco));
