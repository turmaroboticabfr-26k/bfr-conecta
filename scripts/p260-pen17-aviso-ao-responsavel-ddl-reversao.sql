-- P260-PEN-17 — REVERSÃO da candidata `p260-pen17-aviso-ao-responsavel-ddl-candidata.sql`. NÃO APLICADA.
--
-- Corre-se depois de o pré-voo em modo --reversao confirmar que o banco está no estado da candidata; a lista de
-- nomes abaixo é a inversa medida da página, não uma reconstrução lembrada. Ordem inversa da criação: primeiro os
-- ganchos, depois a função, depois as restrições, por fim as colunas.
--
-- O que esta página desfaz: os dois ganchos, a função, as duas CHECK e as quatro colunas de marcador.
-- O que esta página NÃO desfaz: as linhas de `student_messages` que o gancho já escreveu. Apagá-las seria DML sobre
-- conteúdo de gente real (o destino é `modelo.destinos` do censo, e `fan_out.guardian_students` dá 1 vínculo), e a
-- reversão de um DDL não tem esse poder sem um OK próprio. Depois de correr esta página ficam avisos no canal sem
-- marcador que os descreva — fica dito, não fica escondido.
BEGIN;
SET LOCAL statement_timeout = '120s';
SET LOCAL lock_timeout = '10s';

DROP TRIGGER IF EXISTS trg_attendance_notify_guardian ON public.attendance;
DROP TRIGGER IF EXISTS trg_grades_notify_guardian ON public.grades;

DROP FUNCTION IF EXISTS public.bfr_notify_guardian_on_record_change();

ALTER TABLE public.attendance DROP CONSTRAINT IF EXISTS attendance_notification_status_check;
ALTER TABLE public.grades DROP CONSTRAINT IF EXISTS grades_notification_status_check;

ALTER TABLE public.attendance DROP COLUMN IF EXISTS notified_at;
ALTER TABLE public.attendance DROP COLUMN IF EXISTS notification_status;
ALTER TABLE public.grades DROP COLUMN IF EXISTS notified_at;
ALTER TABLE public.grades DROP COLUMN IF EXISTS notification_status;

NOTIFY pgrst, 'reload schema';
COMMIT;
