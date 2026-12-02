-- P267-PEN-52 — REVERSÃO da candidata `p267-pen52-estado-da-concessao-ddl-candidata.sql`.
--
-- Repõe o catálogo no instante medido: os três corpos lidos de `pg_get_functiondef` (436 B / `7ae41d3b…`,
-- 299 B / `256ff0e8…`, 958 B / `aa098400…`), o índice único parcial com o predicado `WHERE (revoked_at IS NULL)`
-- e a mesa sem a coluna `status`. Não é reconstrução lembrada: os corpos vieram da captura
-- `l148e-corpos-vivos.txt`, lida do catálogo na corrida em que a candidata se escreveu.
--
-- Correr o pré-voo em modo `--reversao` ANTES desta página: ele exige que o banco esteja no estado da candidata
-- (coluna `status` presente, os dois CHECK presentes, o índice com o predicado novo) e falha se não estiver.
--
-- Custo honesto desta página, dito antes de qualquer um a descobrir: a coluna leva o que escreveu. Se entre a
-- aplicação da candidata e esta reversão alguém tiver suspenso ou revogado por `status`, essa informação morre
-- com a coluna. Por isso a reversão começa por reportar (SELECT, não DELETE) quantas linhas têm estado
-- não-`ativo`, e é de correr só enquanto o censo der zero — que é o que mede o pré-voo.
BEGIN;
SET LOCAL statement_timeout = '120s';
SET LOCAL lock_timeout = '10s';

CREATE OR REPLACE FUNCTION public.bfr_has_municipal_grant(p_municipality uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $fn$
  SELECT COALESCE((SELECT true FROM public.bfr_municipal_access_grants g
                   WHERE g.profile_id = auth.uid() AND g.revoked_at IS NULL
                     AND (p_municipality IS NULL OR g.municipality_id = p_municipality)), false);
$fn$;

CREATE OR REPLACE FUNCTION public.bfr_municipal_municipalities()
 RETURNS SETOF uuid
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $fn$
  SELECT municipality_id FROM public.bfr_municipal_access_grants
  WHERE profile_id = auth.uid() AND revoked_at IS NULL;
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
         (SELECT count(*) FROM public.bfr_municipal_access_grants WHERE revoked_at IS NULL);
$fn$;

DROP INDEX IF EXISTS public.bfr_municipal_grants_one_active_per_profile;

CREATE UNIQUE INDEX bfr_municipal_grants_one_active_per_profile
  ON public.bfr_municipal_access_grants USING btree (profile_id, municipality_id)
  WHERE (revoked_at IS NULL);

ALTER TABLE public.bfr_municipal_access_grants
  DROP CONSTRAINT IF EXISTS bfr_municipal_access_grants_status_check;

ALTER TABLE public.bfr_municipal_access_grants
  DROP CONSTRAINT IF EXISTS bfr_municipal_access_grants_estado_coerente;

ALTER TABLE public.bfr_municipal_access_grants
  DROP COLUMN IF EXISTS status;

NOTIFY pgrst, 'reload schema';

COMMIT;
