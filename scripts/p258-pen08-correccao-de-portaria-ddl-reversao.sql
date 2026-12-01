-- P258-PEN-08 — REVERSÃO da candidata `scripts/p258-pen08-correccao-de-portaria-ddl-candidata.sql`.
--
-- O estado que esta página restaura é medido, não lembrado: `evidence/p257-pen08-o-que-a-peca-precisa-saber-sm119o.json`
-- traz `premissa.ocorrencias_no_catalogo` = 0 para a função e `premissa.ja_existe` = 0 para a mesa, lidos de `pg_proc`
-- e de `pg_class` pelo censo verde (19 portões / 0 falhas). Portanto não há definição anterior a recriar: remover os
-- dois objetos devolve exatamente o catálogo de antes de aplicar, e nada mais.
--
-- A mesa leva consigo o índice, as restrições, as políticas e os graus — por isso não há página separada para os
-- recriar. Reusar a auditoria da casa nunca esteve em causa, e é por isso que esta reversão não toca em
-- `bfr_lesson_attendance_audit` nem no gancho `bfr_audit_lesson_attendance_change`.
--
-- Corre só com OK literal próprio. `IF EXISTS` é honesto aqui (e só aqui) porque o estado anterior medido é zero:
-- re-correr esta página depois de ela ter efeito é um não-acontecimento, e não apaga nada escrito por outra pessoa
-- — se alguém criar outro objeto com outro nome, esta página não o vê nem lhe toca.
BEGIN;
SET LOCAL statement_timeout = '120s';
SET LOCAL lock_timeout = '10s';

DROP FUNCTION IF EXISTS public.correct_gate_attendance(uuid, date, text, text);
DROP TABLE IF EXISTS public.uniesco_gate_attendance_corrections;

NOTIFY pgrst, 'reload schema';

COMMIT;
