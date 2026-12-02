-- P274-PEN-54 — CANDIDATA, NÃO APLICADA.
--
-- Linha PEN-54 do ledger (`docs/roadmap-master.md`): a mesa das concessões dá ao `anon` os oito graus nominais
-- (`arwdDxtm`) e a `relforcerowsecurity` está desligada — o que hoje fecha o anónimo é a ausência de política, não a
-- ausência de privilégio, e um GRANT esquecido (ou uma política mal escrita) abre a porta sem mais nenhuma escrita.
-- A medição está em `evidence/p268-pen53-superficie-de-escrita-sm140f.json` (18 238 B, produzida por
-- `scripts/p268-pen53-quem-pode-escrever-concessoes.mjs`, 18 238 B, emissor `eb4f58adc8d368f8a7f2700c90bf03cf`),
-- veredicto `P268_ESCRITA_MEDIDA 8/0`, e diz o seguinte, lido do catálogo e não lembrado:
--   * `relacl` da mesa `public.bfr_municipal_access_grants`:
--     `{postgres=arwdDxtm/postgres,anon=arwdDxtm/postgres,authenticated=arwdDxtm/postgres,service_role=arwdDxtm/postgres}`
--     — quatro papéis, oito graus cada, 32 linhas de grau; o `anon` tem exactamente os oito nomes
--     DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE;
--   * `relrowsecurity = true` e `relforcerowsecurity = false`; `anon` e `authenticated` não saltam o RLS
--     (`rolbypassrls = false`); saltam-no `postgres` e `service_role`;
--   * as três políticas da mesa (`bfr_municipal_grants_grant`, INSERT; `bfr_municipal_grants_revoke`, UPDATE;
--     `bfr_municipal_grants_self_read`, SELECT) são todas de `authenticated`; `DELETE` tem 0 políticas;
--   * `anon` não escreve em nenhum dos três comandos (`pode_escrever = false`), fechado só pela ausência de
--     política — o grau nominal está lá;
--   * a mesa tem 0 linhas neste instante, e o fonte do repo (`app/index.html`) não referencia a mesa nenhuma vez
--     (0 ocorrências, contadas pelo pré-voo desta peça — cifra `referencias_no_fonte_do_repo`).
--
-- Esta página retira ao `anon` os oito graus nominais da mesa das concessões. Não cria nomes, não altera políticas,
-- não mexe em `authenticated` nem no `relforcerowsecurity`, e não toca em nenhuma outra mesa.
--
-- Antes de aplicar: `scripts/p274-pen54-graus-de-anon-preflight.mjs` (modo `--candidata`, só leitura). Ele relê a
-- ACL crua, os graus por papel e as políticas contra o catálogo vivo, confere a fonte do repo e RECUSA a candidata
-- se alguma cifra divergir; em modo `--reversao` julga o estado depois de aplicada.
-- Reversão: `scripts/p274-pen54-graus-de-anon-ddl-reversao.sql`, que devolve ao `anon` exactamente os oito graus
-- medidos, na mesma ordem alfabética.
--
-- MEDIDA: mesas_alvo=1 papeis_com_graus=4 graus_de_anon=8 linhas_de_grau=32 politicas_da_mesa=3 policy_de_delete=0 saltadores_de_rls=2 referencias_no_fonte_do_repo=0
-- NOMES: graus_de_anon=DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE papeis_com_graus=anon,authenticated,postgres,service_role politicas=bfr_municipal_grants_grant,bfr_municipal_grants_revoke,bfr_municipal_grants_self_read saltadores=postgres,service_role
BEGIN;
SET LOCAL statement_timeout = '120s';
SET LOCAL lock_timeout = '10s';

-- (1) um único REVOKE retira os oito graus nominais: a ACL fica sem a entrada de `anon` e a mesa passa a ter três
--     papéis com graus (24 linhas de grau). A lista é explícita e alfabética para o texto ser comparável byte a
--     byte entre corridas; `REVOKE ALL` seria equivalente hoje mas não nomeia o que retirou.
REVOKE DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
  ON public.bfr_municipal_access_grants FROM anon;

NOTIFY pgrst, 'reload schema';

COMMIT;

-- O que esta página faz e mede-se no pré-voo, não aqui:
--   * o `anon` deixa de ter qualquer grau nominal na mesa — sobram as políticas como única camada, e nenhuma delas
--     nomeia `anon`, portanto as duas camadas passam a fechar a porta em vez de uma só;
--   * `authenticated` fica intacto (o painel futuro escreve com este papel sob as duas políticas de escrita);
--     `postgres` e `service_role` ficam intactos (saltam o RLS e são a via de administração);
--   * as três políticas ficam como estão, byte a byte, e o `relrowsecurity` continua ligado.
--
-- O que esta página NÃO faz, de propósito:
--   * não liga `relforcerowsecurity`: medido `false` no registo; os dois papéis que saltam o RLS (`postgres`,
--     `service_role`) continuam a saltá-lo com a força ligada ou desligada, e `anon`/`authenticated` não são donos
--     da mesa — ligar a força hoje não muda nenhum byte observável, e §14 pede o menor raço possível;
--   * não retira graus a `authenticated`: INSERT e UPDATE ficam cobertos pelas duas políticas de escrita, DELETE tem
--     0 políticas e o RLS rebate-o (o mesmo raciocínio que a peça p271 registou para a mesa das contas); fechar
--     também é linha própria, se o dono preferir;
--   * não mexe em `ALTER DEFAULT PRIVILEGES`: se a mesa for recriada por outra via, os graus do `anon` podem voltar
--     — isso mede-se na conferência depois da aplicação, não nesta ficha;
--   * não aplica nada: esta é uma ficha. O `anon` continua com os oito graus até correr o aplicador, e o aplicador
--     só corre com o OK literal do dono nomeando esta peça por caminho.
