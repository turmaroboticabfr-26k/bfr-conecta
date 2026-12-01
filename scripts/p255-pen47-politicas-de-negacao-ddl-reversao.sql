-- P255-PEN-47 - REVERSAO da candidata `scripts/p255-pen47-politicas-de-negacao-ddl-candidata.sql`.
--
-- O estado que esta pagina restaura e medido, nao lembrado: `evidence/p254-exposicao-anonima-das-doze-01-12-sm117g.json`
-- traz as seis como `politicas_total` 0 e `politicas_p_anon` 0, lido de `pg_policy` por `p254` e confirmado por
-- outra rota no mesmo campo (`zero_politicas_por_duas_rotas`). Portanto remover as seis policies desta pagina
-- devolve exatamente o que o catalogo media antes de aplicar, e nada mais - nao ha definicao anterior a
-- recriar, porque nenhuma das seis tinha policy.
--
-- Corre so com OK literal proprio. `IF EXISTS` e honesto aqui (e so aqui) porque o estado anterior medido e zero:
-- re-correr esta pagina depois de ela ter efeito e um nao-acontecimento, e nao apaga nada escrito por outra pessoa
-- - se alguem criar uma policy com outro nome, esta pagina nao a ve nem lhe toca.

BEGIN;
SET LOCAL statement_timeout = '120s';
SET LOCAL lock_timeout = '10s';

DROP POLICY IF EXISTS bfr_negar_anon_push_notify_throttle ON public.push_notify_throttle;
DROP POLICY IF EXISTS bfr_negar_anon_student_location_notify_throttle ON public.student_location_notify_throttle;
DROP POLICY IF EXISTS bfr_negar_anon_student_location_report_throttle ON public.student_location_report_throttle;
DROP POLICY IF EXISTS bfr_negar_anon_student_locations ON public.student_locations;
DROP POLICY IF EXISTS bfr_negar_anon_student_pairing_attempts ON public.student_pairing_attempts;
DROP POLICY IF EXISTS bfr_negar_anon_student_pairing_codes ON public.student_pairing_codes;

COMMIT;
