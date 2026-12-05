-- P325-PEN-64 — REVERSÃO da candidata `scripts/p325-pen64-porteiro-leitura-do-proprio-registro-ddl-candidata.sql`.
--
-- Ao contrário da PEN-62, esta página não substitui corpo de função nem desliga política existente: os quatro objetos
-- que a candidata cria não existiam antes dela, o que está medido em `evidence/p324-citacoes-das-politicas-sm137c.json`
-- (`nomes_novos_encontrados=[]`, veredicto `P324_CITACOES_MEDIDAS 7/0`, emitido por
-- `scripts/p324-citacoes-das-politicas-do-registo.mjs`). Logo a reversão é o apagamento dos quatro, e não há corpo
-- anterior a reler nem política anterior a recriar.
--
-- As 17 políticas das duas mesas que existiam antes (lidas na mesma corrida: classes=8, students=9) ficam intactas, e
-- o `DROP FUNCTION` leva com ele os dois `GRANT EXECUTE` que a candidata deu a `authenticated` — por isso não se escreve
-- um `REVOKE` aqui: revogar um objeto que se apagou seria uma segunda operação sobre um nome que já não existe.
--
-- Antes de correr: o estado vivo de `gate_checkins` não se mexe (as duas políticas eram `FOR SELECT`), pelo que nenhum
-- registro apagado nem reescrito. Depois de correr, a listagem da Portaria volta a mostrar a linha sem nome e sem
-- turma para o Porteiro — que é o defeito que a linha PEN-64 descreve, e é por isso que a decisão de reverter pertence
-- ao dono e não a esta página.
--
-- MEDIDA: objetos_apagados=4 funcoes=2 politicas=2 grant_de_anon_retirado=0 politicas_alteradas=0
-- NOMES: politicas=students_gatekeeper_registro_read,classes_gatekeeper_registro_read funcoes=bfr_gate_registered_student,bfr_gate_registered_class
BEGIN;
SET LOCAL statement_timeout = '120s';
SET LOCAL lock_timeout = '10s';

DROP POLICY IF EXISTS students_gatekeeper_registro_read ON public.students;
DROP POLICY IF EXISTS classes_gatekeeper_registro_read ON public.classes;

DROP FUNCTION IF EXISTS public.bfr_gate_registered_student(uuid);
DROP FUNCTION IF EXISTS public.bfr_gate_registered_class(uuid);

NOTIFY pgrst, 'reload schema';

COMMIT;

-- O que se verifica depois de reverter, lido e não assumido:
--   * `select policyname from pg_policies where schemaname='public' and tablename in ('students','classes')` devolve
--     as mesmas 17 linhas da corrida da p324, com os mesmos nomes;
--   * `select proname from pg_proc where proname like 'bfr_gate_registered%'` devolve zero linhas;
--   * os graus de mesa não mudaram em nenhuma das duas direções: `authenticated` mantém o que a p323 leu
--     (`graus=students/authenticated [DELETE,INSERT,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE]`) e o `anon` mantém o
--     `SELECT` de mesa que a RLS continua a negar por omissão de política.
