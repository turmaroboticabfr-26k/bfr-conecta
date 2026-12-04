-- P300-PEN-60 — CANDIDATA, NÃO APLICADA.
--
-- Linha PEN-60 do ledger (`docs/roadmap-master.md`, linha 623): o `anon` continua a ter grau de `DELETE` no
-- catálogo das duas mesas municipais que a PEN-54 não cobriu, e o que o impede de apagar é só a ausência de
-- política RLS, não o privilégio. A célula tem duas metades de sinais contrários e por isso foi separada: o lado
-- do histórico fecha a PEN-57 (`scripts/p297-...-ddl-candidata.sql`, aplicada em 03/12 e conferida pelo registo
-- `evidence/p299-pen57-aplica-aplicacao-20261203T202655Z.json`); o que é próprio desta linha é a mesa dos
-- municípios e o recorte da letra de apagamento por mesa.
--
-- A procedência é o registo `evidence/p291-pen59-limpeza-preflight-sm176a.json` (veredito `19/0`, 19 portões,
-- nenhum vermelho, emissor `44 227` B / `d220a5dff0bd3722f2c597684a0d25b4` = o ficheiro `scripts/p291-pen59-
-- limpeza-preflight.mjs` no disco), cujo campo `banco.camadas_de_fecho` lista as três mesas com, na de municípios:
--   * `anon_com_grau` = `true` e `anon_pode_apagar` = `false` — as duas camadas, e só uma delas nega;
--   * `politicas_de_delete` = `false` (`3` políticas na mesa, nenhuma de apagamento) e `forca` = `false`;
--   * `papeis_com_grau_de_apagar` = os quatro (`anon`, `authenticated`, `postgres`, `service_role`).
--
-- O que a corrida de hoje re-mediu, e por isso é cifra desta ficha e não do registo de ontem: das três mesas da
-- família, `bfr_municipal_access_grants` e `bfr_municipal_grant_history` já devolvem `0` graus de `anon` (PEN-54 e
-- PEN-57), e `bfr_municipalities` devolve os oito nominais `arwdDxtm`. `linhas_na_mesa` é `2` no instante desta
-- ficha; a limpeza da PEN-59 vai movê-la, pelo que o pré-voo relê o catálogo vivo e recusa a candidata se alguma
-- cifra divergir — as duas leituras ficam registadas cada uma no seu instante, não se harmonizam.
--
-- Esta página retira ao `anon` UMA letra da mesa `public.bfr_municipalities`: `DELETE`, a letra que a linha
-- nomeia. Não cria nomes, não altera políticas, não mexe em `authenticated` nem no `relforcerowsecurity`, e não
-- toca em nenhuma outra mesa.
--
-- Antes de aplicar: `scripts/p301-pen60-letra-de-apagar-do-anon-nos-municipios-preflight.mjs` (modo `--candidata`,
-- só leitura). Ele relê a ACL crua, os graus por papel, as políticas, os gatilhos, os saltadores, as outras duas
-- mesas da família e os privilégios default do esquema contra o catálogo vivo, confere a fonte do repo e RECUSA a
-- candidata se alguma cifra divergir; em modo `--reversao` julga o estado depois de aplicada, contra a ACL pinada
-- no registo da cara `--candidata`.
-- Reversão: `scripts/p300-pen60-letra-de-apagar-do-anon-nos-municipios-ddl-reversao.sql`, que devolve ao `anon`
-- exactamente a letra medida, deixando as outras sete como estão.
--
-- MEDIDA: mesas_alvo=1 papeis_com_graus=4 graus_de_anon=8 graus_retirados=1 linhas_de_grau=32 politicas_da_mesa=3 policy_de_delete=0 saltadores_na_mesa=2 saltadores_no_cluster=5 referencias_no_fonte_do_repo=0 linhas_na_mesa=2 gatilhos_na_mesa=0 privilegios_default_de_mesa_com_anon=2
-- NOMES: mesa=bfr_municipalities graus_retirados=DELETE graus_de_anon=DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE papeis_com_graus=anon,authenticated,postgres,service_role politicas=bfr_municipalities_insert,bfr_municipalities_read,bfr_municipalities_update saltadores=postgres,service_role
BEGIN;
SET LOCAL statement_timeout = '120s';
SET LOCAL lock_timeout = '10s';

-- (1) um único REVOKE retira a letra de apagamento: a entrada de `anon` na ACL passa de `arwdDxtm` a `arwDxtm`
--     (a letra minúscula `d` é apagamento; a maiúscula `D` é truncamento e fica). A lista é explícita para o texto
--     ser comparável byte a byte entre corridas; `REVOKE ALL` retiraria as outras sete, que esta linha não nomeia.
REVOKE DELETE ON public.bfr_municipalities FROM anon;

NOTIFY pgrst, 'reload schema';

COMMIT;

-- O que esta página faz e mede-se no pré-voo, não aqui:
--   * o `anon` deixa de ter a letra `DELETE` na mesa dos municípios: `has_table_privilege('anon',
--     'public.bfr_municipalities', 'DELETE')` passa de `true` a `false`, e o que hoje nega por omissão de política
--     passa a negar por privilégio e por política — as duas camadas em vez de uma;
--   * nada se parte no produto: a mesa tem `0` gatilhos e o nome dela aparece `0` vezes na fonte do repo
--     (`app/index.html`), pelo que nenhuma chamada do feixe servido depende deste grau — as contas municipais do
--     painel vêm de funções RPC, não dum acesso REST directo da mesa;
--   * `authenticated` fica intacto (é o papel das três políticas da mesa); `postgres` e `service_role` ficam
--     intactos (saltam o RLS e são a via de administração); as outras sete letras do `anon` ficam como estavam.

-- O que esta página NÃO faz, de propósito:
--   * não retira as outras sete letras de `anon` (`INSERT`, `UPDATE`, `TRUNCATE`, `REFERENCES`, `TRIGGER`,
--     `MAINTAIN`, `SELECT`), que ficam escritas no registo do pré-voo como `letras_restantes_de_anon`. Entre elas
--     `TRUNCATE` é a outra letra destrutiva e não é o que esta linha nomeia — torna-se linha própria com OK
--     próprio, não reboco desta;
--   * não liga `relforcerowsecurity`: medido `false` na procedência e re-lido pelo pré-voo; os dois papéis da mesa
--     que saltam o RLS continuam a saltá-lo com a força ligada ou desligada, e ligá-la hoje não muda nenhum byte
--     observável — a PEN-54 e a PEN-57 fizeram a mesma escolha pela mesma razão;
--   * não cria nem altera políticas: `3` políticas na mesa, nenhuma de apagamento, todas `TO authenticated`;
--   * não mexe em `ALTER DEFAULT PRIVILEGES`: é a causa medida da herança (as duas linhas de classe `r` do esquema
--     `public` com `anon=arwdDxtm`), mas alterá-la vale para toda mesa futura do esquema e é linha própria;
--   * não toca nas outras duas mesas da família, que já devolvem `0` graus de `anon` na corrida de hoje;
--   * não apaga linha nenhuma: os `2` municípios são dados, e apagamento é a PEN-59 com OK por linha;
--   * não aplica nada: esta é uma ficha. O `anon` continua com as oito letras até correr o aplicador
--     `scripts/p302-pen60-letra-de-apagar-do-anon-nos-municipios-aplica.mjs`, e o aplicador só corre com o OK
--     literal do dono nomeando esta peça por caminho.
