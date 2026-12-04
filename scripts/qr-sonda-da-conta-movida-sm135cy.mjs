// Porta da autenticacao, face 3: a linha que o sm135cq contou como actualizada depois das 19:00.
// Uso: node scripts/qr-sonda-da-conta-movida-sm135cy.mjs
// Porque existe: o registo sm135cq devolve contas_actualizadas_depois_das_1900=1 enquanto
// contas_nascidas_depois_das_1900=0. Um update sem create nao e atribuivel a partir daquele
// artefacto, e a pergunta "houve escrita no servico?" so se fecha lendo qual linha se moveu,
// com que papel e com que ultimo login. Nenhum e-mail se imprime: le-se a presenca, nao o valor.
import { readFileSync, existsSync } from 'node:fs';
import { sql } from 'file:///C:/Users/pcmac/Documents/Qoder/2026-10-13/28077d9a/bfr-conecta/scripts/c2-lib.mjs';

const CRED = 'C:/Users/pcmac/.ah2-senhas-de-teste.json';
if (!existsSync(CRED)) throw new Error('ABORTA: falta o ficheiro de credenciais');
const cred = JSON.parse(readFileSync(CRED, 'utf8'));
const emails = Object.keys(cred).map((p) => String(cred[p].email || '')).filter(Boolean);
if (!emails.length) throw new Error('ABORTA: o ficheiro de credenciais nao traz nenhum e-mail');

const movidas = await sql(
  'select left(id::text,8) as uid, created_at::text as criada, updated_at::text as actualizada,' +
    " coalesce(last_sign_in_at::text,'nunca') as ultimo_login," +
    ' (select count(*)::int from auth.sessions s where s.user_id = u.id) as sessoes,' +
    " (select count(*)::int from auth.refresh_tokens t where t.user_id = u.id::text) as refresh," +
    " (select count(*)::int from public.profiles p where p.id = u.id) as tem_perfil" +
    " from auth.users u where u.updated_at > '2026-12-04T19:00:00Z' order by updated_at desc;"
);
const doFicheiro = await sql(
  'select count(*)::int as n from auth.users where email in (' +
    emails.map((e) => "'" + String(e).replace(/'/g, "''") + "'").join(',') + ');'
);
const marcas = await sql(
  'select count(*)::int as n from auth.users where created_at > \'2026-12-04T19:00:00Z\'' +
    ' or updated_at > \'2026-12-04T19:00:00Z\';'
);

console.log('INSTANTE_DA_CORRIDA=' + new Date().toISOString());
console.log('LINHAS_MOVIDAS=' + movidas.length);
for (const r of movidas) {
  console.log(
    ' uid=' + r.uid + ' criada=' + r.criada + ' actualizada=' + r.actualizada +
      ' ultimo_login=' + r.ultimo_login + ' sessoes=' + r.sessoes + ' refresh=' + r.refresh +
      ' tem_perfil=' + r.tem_perfil
  );
}
console.log('CONTAS_DO_FICHEIRO_DE_CREDENCIAIS=' + doFicheiro[0].n + ' de ' + emails.length + ' e-mails');
console.log('MOVIDAS_ANY=' + marcas[0].n);
console.log('SONDA_FEITA escritas=0');
