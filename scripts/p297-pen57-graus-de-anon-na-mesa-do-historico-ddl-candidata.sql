-- P297-PEN-57 — CANDIDATA, NÃO APLICADA.
--
-- Linha PEN-57 do ledger (`docs/roadmap-master.md`, linha 620): a mesa nova do histórico chegou ao banco com os
-- oito graus nominais de `anon` (`arwdDxtm`), enquanto a mesa das concessões já não tem nenhum desde a PEN-54. A
-- porta que a PEN-54 fechou por privilégio existe outra vez no lado que a PEN-56 abriu, e a causa está medida: as
-- linhas de `pg_default_acl` do esquema `public` de classe `r` trazem `anon=arwdDxtm` para qualquer mesa nova, pelo
-- que uma mesa criada depois da PEN-54 herda o que a PEN-54 retirou.
--
-- A procedência é o registo `evidence/p280-pen56-conferencia-pos-aplicacao-sm161d.json` (25 089 B, produzido por
-- `scripts/p280-pen56-conferencia-pos-aplicacao.mjs`, 40 786 B, emissor `053e166fbc3460588639c1d143b3c472`),
-- veredicto `P280_CONFERENCIA_POS_APLICACAO 15/0`, e diz o seguinte, lido do catálogo e não lembrado:
--   * `graus_de_anon_na_mesa_nova` = as oito letras `a`, `r`, `w`, `d`, `D`, `x`, `t`, `m` lidas do `relacl`;
--   * `graus_de_anon_na_mesa_das_concessoes` = a lista vazia — a assimetria é medida na mesma corrida, não deduzida;
--   * `acl_da_mesa_nova` = `{postgres=arwdDxtm/postgres,anon=arwdDxtm/postgres,authenticated=arwdDxtm/postgres,service_role=arwdDxtm/postgres}`;
--   * `rls_da_mesa_nova` = ligado `true`, forcado `false`, com `2` políticas (`bfr_grant_history_append`,
--     `bfr_grant_history_read`), ambas `TO authenticated` — logo o `anon` não tem política e o RLS nega-lhe por
--     omissão; a sonda anónima do mesmo registo devolve `200` com `0` linhas (`VAZIO_POR_RLS`) na mesa do histórico
--     e `401` sem a chave, e o controlo da mesa inexistente devolve `404` (`CONTROLO_OK`);
--   * `peca_que_a_reverte` = `inexistente - nenhuma candidata revoga os graus de anon na mesa nova`, e é esta
--     página que passa a existir;
--   * `saltadores_de_rls` = os cinco papéis do cluster (`postgres`, `service_role`, `supabase_admin`,
--     `supabase_etl_admin`, `supabase_read_only_user`) — fora do alcance de um `REVOKE` de mesa, que é a PEN-50.
--
-- O que envelheceu desde esse registo e por isso se re-mede aqui, com o pré-voo desta peça: `linhas_da_mesa_nova`
-- era `0` no dia 02/12 e a corrida de hoje mede `1` (a linha de histórico que o gatilho escreveu na concessão do
-- fixture). A cifra desta ficha é a de hoje porque o pré-voo julga o catálogo vivo, e as duas leituras ficam
-- registadas cada uma no seu instante — não se harmonizam.
--
-- Esta página retira ao `anon` os oito graus nominais da mesa `public.bfr_municipal_grant_history`. Não cria
-- nomes, não altera políticas, não mexe em `authenticated` nem no `relforcerowsecurity`, e não toca em nenhuma
-- outra mesa.
--
-- Antes de aplicar: `scripts/p298-pen57-graus-de-anon-na-mesa-do-historico-preflight.mjs` (modo `--candidata`, só
-- leitura). Ele relê a ACL crua, os graus por papel, as políticas, os gatilhos, os saltadores e os privilégios
-- default do esquema contra o catálogo vivo, confere a fonte do repo e RECUSA a candidata se alguma cifra divergir;
-- em modo `--reversao` julga o estado depois de aplicada.
-- Reversão: `scripts/p297-pen57-graus-de-anon-na-mesa-do-historico-ddl-reversao.sql`, que devolve ao `anon`
-- exactamente os oito graus medidos, na mesma ordem alfabética.
--
-- MEDIDA: mesas_alvo=1 papeis_com_graus=4 graus_de_anon=8 linhas_de_grau=32 politicas_da_mesa=2 policy_de_delete=0 saltadores_na_mesa=2 saltadores_no_cluster=5 referencias_no_fonte_do_repo=0 linhas_na_mesa=1 gatilhos_na_mesa=0 privilegios_default_de_mesa_com_anon=2
-- NOMES: mesa=bfr_municipal_grant_history graus_de_anon=DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE papeis_com_graus=anon,authenticated,postgres,service_role politicas=bfr_grant_history_append,bfr_grant_history_read saltadores=postgres,service_role
BEGIN;
SET LOCAL statement_timeout = '120s';
SET LOCAL lock_timeout = '10s';

-- (1) um único REVOKE retira os oito graus nominais: a ACL fica sem a entrada de `anon` e a mesa passa a ter três
--     papéis com graus (24 linhas de grau). A lista é explícita e alfabética para o texto ser comparável byte a
--     byte entre corridas; `REVOKE ALL` seria equivalente hoje mas não nomeia o que retirou.
REVOKE DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
  ON public.bfr_municipal_grant_history FROM anon;

NOTIFY pgrst, 'reload schema';

COMMIT;

-- O que esta página faz e mede-se no pré-voo, não aqui:
--   * o `anon` deixa de ter qualquer grau nominal na mesa do histórico — sobram as duas políticas como única
--     camada, e nenhuma delas nomeia `anon`, portanto as duas camadas passam a fechar a porta em vez de uma só;
--   * a trilha não se parte: o único gatilho que escreve nesta mesa (`bfr_trg_municipal_grant_history`, medido na
--     mesa das concessões, `0` gatilhos na própria mesa do histórico) é `SECURITY INVOKER` e escreve como o papel
--     da sessão, que é `authenticated` na única linha hoje viva — e este REVOKE não lhe tira grau nenhum;
--   * `authenticated` fica intacto (é o papel das duas políticas de leitura e anexação do histórico); `postgres` e
--     `service_role` ficam intactos (saltam o RLS e são a via de administração).

-- O que esta página NÃO faz, de propósito:
--   * não liga `relforcerowsecurity`: medido `false` no registo da PEN-56 e re-lido pelo pré-voo; os dois papéis da
--     mesa que saltam o RLS continuam a saltá-lo com a força ligada ou desligada, e ligá-la hoje não muda nenhum
--     byte observável — a PEN-54 fez a mesma escolha pela mesma razão;
--   * não retira graus a `authenticated`: INSERT e UPDATE ficam cobertos pelas políticas de anexação e leitura, e o
--     `DELETE` não tem política nenhuma, pelo que o RLS rebate-o (o mesmo raciocínio das peças p271 e p274);
--   * não mexe em `ALTER DEFAULT PRIVILEGES`: é a causa medida da herdança (as duas linhas de classe `r` do
--     esquema com `anon=arwdDxtm`), mas alterá-la é raio maior — vale para toda mesa futura do esquema, incluindo as
--     que o painel ainda vai criar, e por isso é linha própria com peça própria, não reboco desta;
--   * não toca em `bfr_municipalities`, que tem o mesmo defeito de grau de apagamento e é a PEN-60;
--   * não aplica nada: esta é uma ficha. O `anon` continua com os oito graus até correr o aplicador
--     `scripts/p299-pen57-graus-de-anon-na-mesa-do-historico-aplica.mjs`, e o aplicador só corre com o OK literal do
--     dono nomeando esta peça por caminho.
