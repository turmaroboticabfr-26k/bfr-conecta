-- P267-PEN-52 — CANDIDATA, NÃO APLICADA.
--
-- Linha PEN-52 do ledger (`docs/roadmap-master.md`): o briefing §2 pede três estados de autorização — ativo,
-- suspenso, revogado — e a mesa `public.bfr_municipal_access_grants` não tem coluna que expresse isso. O que vive
-- no catálogo hoje são oito colunas, e a vivência da concessão só existe como «`revoked_at` é nulo»: duas
-- palavras para um estado que o briefing quer de três. Sem coluna, o painel de autorizações não tem onde escrever
-- «suspenso», e «suspenso» passa a ser DELETE — que é exatamente o que o §7 proíbe («revogação e expiração
-- registadas em log imutável, sem apagar a auditoria»).
--
-- Antes de aplicar: correr o pré-voo `scripts/p267-pen52-estado-da-concessao-preflight.mjs` (só leitura, modo
-- `--candidata`). Ele lê as cifras abaixo desta ficha, re-mede cada uma no catálogo vivo e RECUSA a candidata se
-- alguma divergir. Reversão: `scripts/p267-pen52-estado-da-concessao-ddl-reversao.sql`, que repõe os três corpos
-- lidos de `pg_get_functiondef` e o índice com o predicado vivo de hoje.
--
-- MEDIDA: colunas_da_mesa=8 restricoes_da_mesa=6 indices_da_mesa=2 gatilhos_da_mesa=0 linhas_da_mesa=0 linhas_revogadas=0 funcoes_que_leem_a_coluna=3 politicas_que_leem_a_coluna=0 vistas_que_leem_a_coluna=0
-- NOMES: funcoes=bfr_has_municipal_grant,bfr_municipal_municipalities,bfr_municipal_scope_diagnostico indices=bfr_municipal_access_grants_pkey,bfr_municipal_grants_one_active_per_profile
--
-- O que a medição dá, e onde:
--   * `revoked_at` é lido por exatamente 3 funções (`bfr_has_municipal_grant` 436 B, `bfr_municipal_municipalities`
--     299 B, `bfr_municipal_scope_diagnostico` 958 B), por 0 policies e por 0 vistas. Logo a mudança de semântica é
--     reescrever três corpos, não reescrever a rede inteira;
--   * a mesa tem 0 linhas (`linhas_da_mesa=0`), pelo que o backfill abaixo é no-op hoje e fica escrito para o dia
--     em que houver — é a ordem que torna a página aplicável depois de haver concessões sem a alterar;
--   * o índice único parcial `bfr_municipal_grants_one_active_per_profile` é a única restrição que expressa
--     «uma concessão viva por perfil e município»; trocado o predicado de `revoked_at IS NULL` para
--     `status = 'ativo'`, a exclusividade passa a valer sobre o estado e não sobre a coluna velha;
--   * 0 gatilhos e 0 vistas: nada mais depende da coluna por via indireta.
--
-- Ordem das frases, que não é arbitrária: a coluna entra com default, o backfill corre, e SÓ DEPOIS se acrescentam
-- os dois CHECK. Se a coerência se verificasse antes do backfill, uma linha revogada com default `ativo` faria a
-- transação rebentar; como está, a restrição é acrescentada sobre dados já coerentes. Tudo dentro de um `BEGIN` /
-- `COMMIT`: se alguma frase falhar, nada fica meio aplicado. `ADD CONSTRAINT` não tem `IF NOT EXISTS` no Postgres,
-- por isso uma segunda aplicação rebenta alto e desfaz-se — que é o comportamento querido, não um defeito.
--
-- O que esta página NÃO faz, de propósito:
--   * não toca em nenhuma policy nem em nenhum grau: medido acima (`politicas_que_leem_a_coluna=0`), e as três
--     funções preservam o `proacl` pelo `CREATE OR REPLACE`;
--   * não apaga `revoked_at`: continua a ser o carimbo de quando, e o `status` passa a ser o quê. As três funções
--     ficam com as duas condições (`status = 'ativo' AND revoked_at IS NULL`), redundantes por causa do CHECK de
--     coerência e mantidas de propósito para que uma linha escrita à mão não reabra sozinha uma porta;
--   * não suspende sessões abertas: a expiração de sessão no momento da revogação é linha própria do ledger, não
--     consequência desta;
--   * não fecha a porta do cargo (`education_supervisor`), que é a PEN-51, e não cria o painel (§7), que é a
--     PEN-53.
BEGIN;
SET LOCAL statement_timeout = '120s';
SET LOCAL lock_timeout = '10s';

ALTER TABLE public.bfr_municipal_access_grants
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'ativo';

UPDATE public.bfr_municipal_access_grants
   SET status = 'revogado'
 WHERE revoked_at IS NOT NULL AND status = 'ativo';

ALTER TABLE public.bfr_municipal_access_grants
  ADD CONSTRAINT bfr_municipal_access_grants_status_check
  CHECK (status IN ('ativo', 'suspenso', 'revogado'));

ALTER TABLE public.bfr_municipal_access_grants
  ADD CONSTRAINT bfr_municipal_access_grants_estado_coerente
  CHECK ((status = 'revogado') = (revoked_at IS NOT NULL));

DROP INDEX IF EXISTS public.bfr_municipal_grants_one_active_per_profile;

CREATE UNIQUE INDEX bfr_municipal_grants_one_active_per_profile
  ON public.bfr_municipal_access_grants USING btree (profile_id, municipality_id)
  WHERE (status = 'ativo');

CREATE OR REPLACE FUNCTION public.bfr_has_municipal_grant(p_municipality uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $fn$
  SELECT COALESCE((SELECT true FROM public.bfr_municipal_access_grants g
                   WHERE g.profile_id = auth.uid() AND g.status = 'ativo' AND g.revoked_at IS NULL
                     AND (p_municipality IS NULL OR g.municipality_id = p_municipality)), false);
$fn$;

CREATE OR REPLACE FUNCTION public.bfr_municipal_municipalities()
 RETURNS SETOF uuid
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $fn$
  SELECT municipality_id FROM public.bfr_municipal_access_grants
  WHERE profile_id = auth.uid() AND status = 'ativo' AND revoked_at IS NULL;
$fn$;

CREATE OR REPLACE FUNCTION public.bfr_municipal_scope_diagnostico()
 RETURNS TABLE(perfil uuid, tem_concessao boolean, municipios_da_concessao bigint, escolas_no_meu_municipio bigint, escolas_sem_municipio_na_rede bigint, pontes_confirmadas bigint, concessoes_ativas_na_rede bigint)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $fn$
  SELECT auth.uid(),
         public.bfr_is_municipal_authority(),
         (SELECT count(*) FROM public.bfr_municipal_municipalities()),
         (SELECT count(*) FROM public.schools s
           WHERE s.municipality_id = ANY (SELECT * FROM public.bfr_municipal_municipalities())),
         (SELECT count(*) FROM public.schools WHERE municipality_id IS NULL),
         (SELECT count(*) FROM public.bfr_school_key_map
           WHERE matched_by = 'mesmo_id' OR confirmed_by IS NOT NULL),
         (SELECT count(*) FROM public.bfr_municipal_access_grants WHERE status = 'ativo' AND revoked_at IS NULL);
$fn$;

COMMENT ON COLUMN public.bfr_municipal_access_grants.status
  IS 'PEN-52: ativo = conta no modulo; suspenso = porta fechada sem apagar a concessao; revogado = fim, com revoked_at e revoked_by. A coluna substitui o par "revoked_at is null" como fonte do estado.';

NOTIFY pgrst, 'reload schema';

COMMIT;
