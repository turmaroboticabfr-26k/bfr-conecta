-- P258-PEN-08 — CANDIDATA, NÃO APLICADA.
--
-- Linha PEN-08 do grupo DDL, na forma que o dono escolheu: «por linha, a nomear a peça». Nada aqui corre contra o
-- banco; aplicar exige OK literal próprio nomeando esta página. Antes de aplicar, correr o pré-voo
-- `scripts/p258-pen08-correccao-de-portaria-preflight.mjs` (só leitura). Reversão:
-- `scripts/p258-pen08-correccao-de-portaria-ddl-reversao.sql`.
--
-- O que a página faz: cria a mesa onde o histórico da correção cabe e escreve o corpo da única RPC que o painel
-- chama sem corpo no catálogo. Cada nome, tipo e limite vem do censo
-- `evidence/p257-pen08-o-que-a-peca-precisa-saber-sm119o.json` (19 portões / 0 falhas, 57 fixtures,
-- `escrita_no_banco:false`), cuja identidade o pré-voo confere em disco por bytes e digesto do emissor:
--   RPC e argumentos                     -> `contrato_lido_do_bundle` (1 chamada, 4 argumentos nomeados)
--   mesa nova, ainda inexistente         -> `premissa.mesa_de_historico` com `ja_existe: 0`
--   os quatro rótulos de estado          -> `check_no_status.rotulos_admitidos`, o mesmo vocabulário do CHECK vivo
--                                          `attendance_status_check` e do markup (0 estados fora do CHECK)
--   motivo de 8 a 500                    -> `contrato_lido_do_bundle.minimo_motivo` / `maximo_motivo`
--   carimbo com default `now()`          -> `carimbos_da_casa` (207 colunas em 151 mesas, um único tipo)
--   chaves para `students`/`profiles`    -> `chaves_estrangeiras_de_attendance` (CASCADE só no aluno, como em
--                                          `attendance_student_id_fkey`; `entered_by` → `profiles` sem cascata)
--   chamada de um argumento do escopo    -> `assinatura_da_ajuda_de_escopo` (`p_subject` tem default) e a forma
--                                          usada pelas políticas vivas
--
-- A mesa é nova porque a auditoria que a casa já tem não a pode receber: `auditoria_da_casa` procura o escritor pelo
-- corpo das funções (destinos de INSERT) e não pelo nome, e dá `bfr_lesson_attendance_audit` com 13 colunas
-- obrigatórias que a linha de portaria não tem, três alvos de chave fora dos que `attendance` aponta, e o gancho
-- preso a `bfr_lesson_attendance` — outra mesa. Reusar introduziria linhas sem origem.
--
-- A porta vai DENTRO do corpo, não só nas políticas, por causa medida no pré-voo: `postgres` e `service_role` têm
-- `rolbypassrls` verdadeiro e esta função é DEFINER de `postgres`, logo o RLS não protege o que o corpo escreve.
-- O corpo repete o predicado vivo de `attendance_staff_update` e `attendance_staff_delete`, lido em
-- `politicas_vivas_de_attendance`: `bfr_staff_can_manage_student_scope(student_id) AND role <> 'secretary'`.
--
-- Duas decisões de produto que o censo não decide, escritas aqui como escolha minha à confirmação do dono:
--   (a) não existe linha de frequência nesse dia -> a RPC RECUSA. Falha fechada: o painel mostra a mensagem e
--       nenhuma linha nasce sem portaria. A alternativa (a RPC criar a linha com `entered_by` = autor) escreve na
--       mesa de frequência e não tem prova nenhuma no bundle.
--   (b) o estado pedido já é o estado guardado -> a RPC RECUSA, porque não há diferença a preservar; a CHECK
--       `state_differs` fecha o mesmo caso para quem escrever fora da RPC.
--
-- A mesa não recebe política nem GRANT de leitura: o bundle não tem caminho de leitura do histórico (chama a RPC e
-- imprime a mensagem), RLS activo sem política já recusa a leitura a qualquer papel que não seja o dono, e a mesa
-- irmã `bfr_lesson_attendance_audit` tem `authenticated=r` justamente porque essa é lida. Tornar o histórico
-- visível é linha nova de DDL, não consequência desta.
--
-- Os graus: EXECUTE só a `authenticated`, revogados por nome de `anon` e `service_role`, porque `default_acl`
-- entrega EXECUTE ao anon na criação de função e a família `r` na criação de mesa — o `REVOKE ... FROM PUBLIC`
-- sozinho não tira essas entradas. O grau do anon sobre funções do público mede 0 de 164
-- (`grau_de_anon_em_funcoes`) e é isso que esta página tem de manter.
--
-- O nome da função não leva o prefixo `bfr_` da casa por razão medida: o bundle chama exatamente
-- `correct_gate_attendance` e mudar o nome seria publicar. Fica registado como exceção no `COMMENT ON FUNCTION`.
--
-- Depois de aplicar, o 404/PGRST202 pode persistir por cache do PostgREST: o NOTIFY recarrega o schema, e o
-- critério de fecho é o fio no browser, não o `pg_proc`.
BEGIN;
SET LOCAL statement_timeout = '120s';
SET LOCAL lock_timeout = '10s';

CREATE TABLE public.uniesco_gate_attendance_corrections (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id      uuid NOT NULL REFERENCES public.students(id) ON DELETE CASCADE,
  attendance_date date NOT NULL,
  status_before   text NOT NULL CHECK (status_before IN ('present','late','absent','justified')),
  status_after    text NOT NULL CHECK (status_after IN ('present','late','absent','justified')),
  reason          text NOT NULL CHECK (length(btrim(reason)) BETWEEN 8 AND 500),
  corrected_by    uuid NOT NULL REFERENCES public.profiles(id),
  created_at      timestamp with time zone NOT NULL DEFAULT now(),
  CHECK (status_before IS DISTINCT FROM status_after)
);
CREATE INDEX uniesco_gate_corr_aluno_dia_idx
  ON public.uniesco_gate_attendance_corrections (student_id, attendance_date);

ALTER TABLE public.uniesco_gate_attendance_corrections ENABLE ROW LEVEL SECURITY;

COMMENT ON TABLE public.uniesco_gate_attendance_corrections
  IS 'PEN-08: histórico das correções de frequência de portaria — de que estado para qual, por que motivo e quem autorizou. Sem política de leitura: o bundle não lê esta mesa.';

CREATE OR REPLACE FUNCTION public.correct_gate_attendance(target_student uuid, target_date date, target_status text, correction_reason text)
RETURNS bigint
LANGUAGE plpgsql
VOLATILE SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
DECLARE
  autor uuid;
  papel text;
  estado_antes text;
  escritas bigint;
BEGIN
  autor := auth.uid();
  IF autor IS NULL THEN
    RAISE EXCEPTION 'A correção da portaria exige uma sessão autenticada.';
  END IF;

  papel := (public.bfr_rls_session_role())::text;
  IF papel IS NULL OR papel = 'secretary' THEN
    RAISE EXCEPTION 'A secretaria escolar não corrige a frequência de portaria (papel da sessão: %).', coalesce(papel, 'sem papel');
  END IF;

  IF NOT public.bfr_staff_can_manage_student_scope(target_student) THEN
    RAISE EXCEPTION 'Este aluno não está no escopo de gestão desta conta.';
  END IF;

  IF target_status IS NULL
     OR NOT (target_status = ANY (ARRAY['present'::text, 'late'::text, 'absent'::text, 'justified'::text])) THEN
    RAISE EXCEPTION 'Estado fora do vocabulário da portaria: %.', coalesce(target_status, 'sem estado');
  END IF;

  IF correction_reason IS NULL OR length(btrim(correction_reason)) < 8 OR length(btrim(correction_reason)) > 500 THEN
    RAISE EXCEPTION 'O motivo da correção tem de ter entre 8 e 500 caracteres.';
  END IF;

  SELECT status INTO estado_antes
    FROM public.attendance
   WHERE student_id = target_student AND attendance_date = target_date;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Não há registo de portaria nesse dia para este aluno; a correção não cria o registo.';
  END IF;

  IF estado_antes = target_status THEN
    RAISE EXCEPTION 'O aluno já está marcado como %; não há correção a registar.', target_status;
  END IF;

  INSERT INTO public.uniesco_gate_attendance_corrections
    (student_id, attendance_date, status_before, status_after, reason, corrected_by)
  VALUES
    (target_student, target_date, estado_antes, target_status, btrim(correction_reason), autor);

  UPDATE public.attendance
     SET status = target_status
   WHERE student_id = target_student AND attendance_date = target_date;

  GET DIAGNOSTICS escritas = ROW_COUNT;
  IF escritas <> 1 THEN
    RAISE EXCEPTION 'A correção não encontrou a linha de portaria (% linhas escritas).', escritas;
  END IF;

  RETURN escritas;
END
$fn$;

COMMENT ON FUNCTION public.correct_gate_attendance(uuid, date, text, text)
  IS 'PEN-08: corrige a frequência de um aluno num dia e preserva estado anterior, motivo e autor em uniesco_gate_attendance_corrections. Sem prefixo bfr_ porque é o nome que o bundle chama.';

REVOKE ALL ON FUNCTION public.correct_gate_attendance(uuid, date, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.correct_gate_attendance(uuid, date, text, text) FROM anon, service_role;
GRANT EXECUTE ON FUNCTION public.correct_gate_attendance(uuid, date, text, text) TO authenticated;

REVOKE ALL ON TABLE public.uniesco_gate_attendance_corrections FROM PUBLIC;
REVOKE ALL ON TABLE public.uniesco_gate_attendance_corrections FROM anon, authenticated, service_role;

NOTIFY pgrst, 'reload schema';

COMMIT;
