// P313 — o vocabulario do campo polcmd, lido do catalogo vivo, para que a regua da conferencia do p312 nao
// julgue os comandos por letras assumidas.
//
// Porque esta peca existe: o p312 traduzia polcmd com um CASE que mapeava 'r'/'w'/'a'/'d'/'*' e, na corrida de
// conferencia (evidence/p312-pen62-conferir-sm136y.json, 2 846 B / d87b1e4644d6), a politica que a nossa DDL
// criou a FOR SELECT voltou com a letra S. O vermelho foi da regua, nao do banco. Antes de trocar o CASE, mede-se
// aqui o conjunto de letras que efectivamente existe e com que quantidade, e cruza-se com politicas cujo
// comando se conhece por construcao: a gate_checkins_monitor_read foi criada por uma frase lida do ficheiro
// sql/pen-62-monitor-registro-qr-ddl.sql (5 052 B / c4058637be0a661ec2abef157c53ed5c), que traz "FOR SELECT".
//
// So leitura: nenhuma frase enviada e SELECT. A peca aborta se lhe derem uma frase que nao comeca por SELECT.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { DIR, sql } from 'file:///C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta/scripts/c2-lib.mjs';

const REPO = DIR;
const EU = readFileSync(new URL(import.meta.url), 'utf8');
const md5 = (t) => createHash('md5').update(t).digest('hex');
const PEGADA = { bytes: Buffer.byteLength(EU), md5: md5(EU) };

const SUF = process.env.P313_SUF;
if (!SUF) { console.log('ABORTA: falta P313_SUF'); process.exit(2); }
if (!/^sm\d+[a-z]$/.test(SUF)) { console.log('ABORTA: P313_SUF tem de ser smNNN com letra'); process.exit(2); }

const RPC_POLITICA = 'gate_checkins_monitor_read';
const MESA = 'gate_checkins';

const Q_LETRAS = "select pol.polcmd::text as letra, count(*)::int as n from pg_policy pol group by 1 order by 1;";
const Q_CRUZADA = "select pol.polname as nome, c.relname as mesa, pol.polcmd::text as letra, coalesce(pg_get_expr(pol.polqual, pol.polrelid),'') as qual from pg_policy pol join pg_class c on c.oid=pol.polrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relname='" + MESA + "' order by pol.polname;";
// Uma politica por letra, com o nome, para que a letra nao fique sem exemplo: se o vocabulario tiver mais de
// uma letra, cada uma tem de ter pelo menos uma politica que a exibe.
const Q_POR_LETRA = "select distinct on (pol.polcmd::text) pol.polcmd::text as letra, pol.polname as nome, c.relname as mesa from pg_policy pol join pg_class c on c.oid=pol.polrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' order by pol.polcmd::text, pol.polname;";

async function le(q, rotulo) {
  if (!/^\s*(select|with)\b/i.test(q)) throw new Error('ABORTA: ' + rotulo + ' nao e SELECT');
  const r = await sql(q);
  const linhas = Array.isArray(r) ? r : (r && Array.isArray(r.result) ? r.result : null);
  if (linhas === null) throw new Error('ABORTA: forma de saida inesperada em ' + rotulo + ': ' + JSON.stringify(r).slice(0, 160));
  return linhas;
}

const letras = await le(Q_LETRAS, 'letras');
const cruzada = await le(Q_CRUZADA, 'cruzada');
const porLetra = await le(Q_POR_LETRA, 'por_letra');

const nossa = cruzada.filter((p) => p.nome === RPC_POLITICA);
const soma = letras.reduce((a, l) => a + Number(l.n), 0);
const totalPoliticas = (await le("select count(*)::int as n from pg_policy;", 'total'))[0].n;

const obj = {
  peca: 'scripts/p313-vocabulario-de-polcmd-no-catalogo.mjs',
  em: new Date().toISOString(),
  sufixo: SUF,
  autorizacao: '0 DDL, 0 escrita: as tres frases enviadas sao SELECT, e a peca aborta se alguma nao comecar por SELECT',
  letras_do_polcmd: letras,
  soma_das_letras: soma,
  total_de_politicas: Number(totalPoliticas),
  a_soma_bate_com_o_total: soma === Number(totalPoliticas),
  uma_politica_por_letra: porLetra,
  politicas_da_mesa: cruzada,
  a_nossa_politica: nossa,
  letra_da_nossa_politica: nossa.length === 1 ? nossa[0].letra : null,
  frase_que_a_criou: {
    caminho: 'sql/pen-62-monitor-registro-qr-ddl.sql',
    bytes: statSync(join(REPO, 'sql/pen-62-monitor-registro-qr-ddl.sql')).size,
    md5: md5(readFileSync(join(REPO, 'sql/pen-62-monitor-registro-qr-ddl.sql'), 'utf8')),
    linha_com_FOR: readFileSync(join(REPO, 'sql/pen-62-monitor-registro-qr-ddl.sql'), 'utf8').split('\n').map((l, i) => [i + 1, l]).filter((x) => /FOR\s+SELECT/i.test(x[1])).map((x) => x[0]),
  },
  o_que_prova: 'o conjunto de letras que polcmd devolve neste catalogo, a quantidade de politicas por letra, uma politica-exemplo por letra e a letra da politica que a DDL pinada criou como FOR SELECT. A soma das letras bate com count(*) de pg_policy: ' + soma + '.',
  o_que_NAO_prova: 'nao prova o nome humano de cada letra alem da que tem construcao conhecida: so a letra da nossa politica esta ancorada numa frase FOR SELECT lida do ficheiro pinado. As restantes ficam como letras, nao como rotulos.',
};

const reg = join(REPO, 'evidence', 'p313-polcmd-' + SUF + '.json');
if (existsSync(reg)) { console.log('ABORTA: a captura ja existe - ' + reg + ' tem ' + statSync(reg).size + ' bytes'); process.exit(2); }
obj.emissor = PEGADA;
writeFileSync(reg, JSON.stringify(obj, null, 1) + '\n');
console.log('P313_LETRAS ' + JSON.stringify(letras) + ' · soma=' + soma + ' total_pg_policy=' + totalPoliticas + ' bate=' + obj.a_soma_bate_com_o_total);
console.log('P313_POR_LETRA ' + JSON.stringify(porLetra));
console.log('P313_MESA ' + JSON.stringify(cruzada.map((p) => p.nome + '=' + p.letra)));
console.log('P313_NOSSA ' + JSON.stringify(nossa) + ' letra=' + obj.letra_da_nossa_politica);
console.log('P313_REGISTO evidence/p313-polcmd-' + SUF + '.json ' + statSync(reg).size + 'B/' + md5(readFileSync(reg, 'utf8')).slice(0, 12));
