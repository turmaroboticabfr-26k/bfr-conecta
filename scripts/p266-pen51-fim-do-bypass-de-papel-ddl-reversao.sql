-- P266-PEN-51 — REVERSÃO da candidata `p266-pen51-fim-do-bypass-de-papel-ddl-candidata.sql`.
--
-- Repõe exactamente o corpo que vivia no catálogo no instante em que esta página foi escrita: texto lido de
-- `pg_get_functiondef('public.bfr_is_municipal_authority'::regproc)` (713 B, digesto `c0010a62…`), capturado em
-- `C:/Users/pcmac/Documents/Qoder/2026-11-15/2e9c4296/l146d-corpos.txt` e conferido linha a linha pelo pré-voo
-- `scripts/p266-pen51-fim-do-bypass-de-papel-preflight.mjs`. Não é uma reconstrução lembrada.
--
-- Correr o pré-voo em modo `--reversao` ANTES desta página: ele exige que o banco esteja no estado da candidata
-- (predicado só por concessão) e falha se não estiver, para a reversão não ser aplicada sobre um mundo outro.
--
-- O que volta com ela: a perna do cargo, com o comentário que a justificava. O que NÃO volta sozinha: nenhuma
-- policy, nenhum grau, nenhum nome — a candidata não os tocava, logo não há nada a repor aí.
BEGIN;
SET LOCAL statement_timeout = '120s';
SET LOCAL lock_timeout = '10s';

CREATE OR REPLACE FUNCTION public.bfr_is_municipal_authority()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $fn$
  SELECT public.bfr_has_municipal_grant(NULL)
      -- Retro-compatibilidade medida: o cargo `education_supervisor` já tinha políticas de rede inteira
      -- em `schools` e `supervision_requests`; retirá-las em silêncio deixaria de funcionar o que hoje
      -- funciona (contra §11.1/§11.6). Com a concessão nova, passa a ser possível ser municipal SEM
      -- ser supervisor do enum.
      OR COALESCE((SELECT true FROM public.profiles WHERE id = auth.uid()
                   AND role = 'education_supervisor'::account_role), false);
$fn$;

COMMENT ON FUNCTION public.bfr_is_municipal_authority()
  IS 'estado anterior a PEN-51: entrada por concessao viva ou pelo cargo education_supervisor.';

NOTIFY pgrst, 'reload schema';

COMMIT;
