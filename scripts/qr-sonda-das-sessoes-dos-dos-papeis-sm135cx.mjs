// Porta da autenticacao, volta 2: contar as sessoes e os refresh tokens DOS DOIS PAPEIS, sem
// imprimir nenhum endereco nem token. Porque existe: a sonda sm135cq mediu auth.sessions=2 e
// auth.refresh_tokens=9 no servico, o que nao e a mesma coisa que existir cadeia viva para o
// Porteiro ou para o Monitor; a distingao so se le por uid. Zero escrita.
import { readFileSync, existsSync } from 'node:fs';
import { sql } from 'file:///C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta/scripts/c2-lib.mjs';

const CRED = 'C:/Users/pcmac/.ah2-senhas-de-teste.json';
if (!existsSync(CRED)) throw new Error('ABORTA: falta ' + CRED);
const cred = JSON.parse(readFileSync(CRED, 'utf8'));
const alvos = ['gatekeeper', 'monitor'];
const faltam = alvos.filter((p) => !cred[p] || !cred[p].uid);
if (faltam.length) throw new Error('ABORTA: sem uid gravado para ' + faltam.join(','));

const uids = alvos.map((p) => String(cred[p].uid));
const inUids = uids.map((u) => "'" + u.replace(/'/g, "''") + "'").join(',');

const sessoes = await sql(
  'select user_id::text as uid, count(*)::text as n, max(created_at)::text as criada_mais_recente,' +
    ' max(not_after)::text as valida_ate from auth.sessions where user_id::text in (' + inUids + ') group by user_id;'
);
const tokens = await sql(
  'select user_id::text as uid, count(*)::text as n, max(created_at)::text as criado_mais_recente from auth.refresh_tokens' +
    ' where user_id::text in (' + inUids + ') group by user_id;'
);
const perfis = await sql(
  'select id::text as uid, role, created_at::text as criado from public.profiles where id::text in (' + inUids + ') order by role;'
);
const alterada = await sql(
  'select id::text as uid, created_at::text as criada, updated_at::text as actualizada,' +
    ' last_sign_in_at::text as ultimo_login from auth.users where id::text in (' + inUids + ') order by updated_at desc;'
);

for (const p of alvos) {
  const uid = String(cred[p].uid);
  const s = sessoes.find((r) => r.uid === uid);
  const t = tokens.find((r) => r.uid === uid);
  const f = perfis.find((r) => r.uid === uid);
  console.log(
    'papel=' + p + ' uid=' + uid.slice(0, 8) + ' sessoes=' + (s ? s.n : '0') +
    ' sessao_valida_ate=' + (s && s.valida_ate ? s.valida_ate : 'nenhuma') +
    ' refresh_tokens=' + (t ? t.n : '0') +
    ' perfil=' + (f ? f.role : 'SEM_PERFIL') + ' perfil_criado=' + (f ? f.criado : 'n/a')
  );
}
// Os dois agregados: o par lido e o servico lido na MESMA corrida. A versao anterior dizia
// TOTAIS_NO_SERVICO sobre a soma do par e punha denominadores dactilografados, copiados de outra
// peca -- um digito lembrado dentro do instrumento, sem positivo para a divergencia.
const totais = await sql(
  'select (select count(*)::int from auth.sessions) as sessoes_no_servico,' +
    ' (select count(*)::int from auth.refresh_tokens) as tokens_no_servico'
);
const sessoesDoPar = sessoes.reduce((a, r) => a + Number(r.n), 0);
const tokensDoPar = tokens.reduce((a, r) => a + Number(r.n), 0);
console.log('SESSOES_DESTE_PAR=' + sessoesDoPar + ' sessoes_no_servico=' + totais[0].sessoes_no_servico);
console.log('TOKENS_DESTE_PAR=' + tokensDoPar + ' tokens_no_servico=' + totais[0].tokens_no_servico);
if (sessoesDoPar > totais[0].sessoes_no_servico || tokensDoPar > totais[0].tokens_no_servico) {
  throw new Error('ABORTA: o par conta mais do que o servico, o enlace do filtro esta partido');
}
console.log('CONTAS_MOVIDAS_NO_SERVICO ' + alterada.map((r) => r.uid.slice(0, 8) + ':' + r.actualizada + ':ultimo_login=' + (r.ultimo_login || 'nunca')).join(' '));

// Controlo positivo da predica: a mesma forma de leitura, aplicada ao uid que O SERVICO reporta com
// sessao mais recente. Sem isto, o zero dos dois papeis nao e distinguivel de um filtro partido.
const controlo = await sql(
  'select user_id::text as uid, count(*)::text as n, max(not_after)::text as valida_ate from auth.sessions' +
    ' group by user_id order by max(created_at) desc limit 1;'
);
if (!controlo.length) throw new Error('ABORTA: o servico nao devolve nenhuma sessao para o controlo positivo');
const c = controlo[0];
const alvoTem = alvos.some((p) => String(cred[p].uid) === c.uid);
console.log(
  'CONTROLO_POSITIVO uid=' + c.uid.slice(0, 8) + ' sessoes=' + c.n + ' valida_ate=' + c.valida_ate +
    ' e_dos_dos_papeis=' + alvoTem
);
if (Number(c.n) === 0) throw new Error('ABORTA: o controlo positivo deu zero, a predica nao tem positivo');
console.log('SONDA_FEITA escritas=0');
