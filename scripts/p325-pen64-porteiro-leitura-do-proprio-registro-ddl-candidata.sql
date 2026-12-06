-- P325-PEN-64 — CANDIDATA, NÃO APLICADA.
--
-- Linha PEN-64 do ledger (`docs/roadmap-master.md`): depois de a PEN-62 ter aberto ao Monitor o caminho da escrita
-- sem pedir turno, a listagem da Portaria continua a mostrar a linha do registro sem nome e sem turma para o Porteiro,
-- e a causa está medida no catálogo: nenhuma das 9 políticas de `students` e nenhuma das 8 de `classes` tem o termo do
-- Porteiro. O RPC `register_gate_checkin` é `SECURITY DEFINER` e escreve, mas o embed do PostgREST
-- (`students(official_name)`, `classes(year,class_code,shift)`) resolve como `authenticated` e, sob RLS sem política
-- que o cubra, devolve `null` em vez de rebentar — a linha aparece, o nome não.
--
-- Procedência das cifras, lida dos registos e não lembrada:
--   * `evidence/p322-predicados-de-escopo-sm136e.json` (`scripts/p322-predicados-de-escopo-dos-alunos.mjs`): as 26
--     políticas varridas; `is_gatekeeper()` só aparece em `gate_badges_gatekeeper_read` e `gate_checkins_gatekeeper_read`;
--     `is_monitor()` já cobre `students_monitor_read`, `classes_monitor_read` e `gate_checkins_monitor_read`;
--   * `evidence/p323-formas-de-leitura-sm137a.json` (`scripts/p323-graus-e-alcance-das-formas-de-leitura-da-portaria.mjs`,
--     veredicto `P323_FORMAS_MEDIDAS 7/0`): os alcances das três formas de abrir a leitura, contos por conta;
--   * `evidence/p324-citacoes-das-politicas-sm137c.json` (`scripts/p324-citacoes-das-politicas-do-registo.mjs`,
--     veredicto `P324_CITACOES_MEDIDAS 7/0`): as 22 políticas das três mesas (classes=8, gate_checkins=5, students=9),
--     `gate_checkins_cita_students=[]` e `gate_checkins_cita_classes=[]`, os seis predicados da casa com `prosecdef=true`
--     e `nomes_novos_encontrados=[]` para os dois nomes que esta página cria.
--
-- Por que a forma (c) e não a (a) nem a (b), com o custo de cada uma medido na p323:
--   * (a) só papel — `is_gatekeeper()` nu daria a qualquer conta do papel a rede inteira: `forma_a_por_papel_alunos=848`.
--     É o contrário de «não dê acesso irrestrito por padrão», e por isso não é candidata;
--   * (b) papel + vínculo de escola — `bfr_school_in_own_school_scope(school_id)`, o molde da PEN-41, abre `0` alunos
--     a ambas as contas, porque `papel=gatekeeper contas=2 linhas_de_vinculo=0 escolas_lidas=0` e o mesmo para o
--     Monitor: sem linha em `staff_schools` a forma não é um remendo, é uma pré-condição de dados;
--   * (c) só o que a própria conta registou — `por_registro=11` para a conta de Porteiro e `4` para a de Monitor, com
--     `gate_checkins={"linhas":287,"com_porteiro":287,"porteiros_distintos":3,"alunos_distintos":133}`. É a única forma
--     que abre exatamente o que a listagem precisa (o nome e a turma do aluno que a conta acabou de registrar) e nada
--     além disso, e é a que esta página candidata.
--
-- Esta página cria quatro objetos e não altera nenhum existente. Apply exige OK literal do dono nomeando esta peça.
--
-- MEDIDA: politicas_lidas=22 classes=8 gate_checkins=5 students=9 politicas_novas=2 funcoes_novas=2 gate_checkins_cita_students=0 gate_checkins_cita_classes=0 nomes_novos_usados=0 contas_do_papel=2 linhas_de_vinculo=0
-- NOMES: funcoes=bfr_gate_registered_student,bfr_gate_registered_class politicas=students_gatekeeper_registro_read,classes_gatekeeper_registro_read mesas=students,classes
BEGIN;
SET LOCAL statement_timeout = '120s';
SET LOCAL lock_timeout = '10s';

-- (1) os dois predicados, no molde da casa (o p324 mediu `prosecdef=true` nos seis predicados que já governam
--     students/classes): SECURITY DEFINER com `search_path` vazio e tudo qualificado. Um `EXISTS` escrito dentro da
--     política também funcionaria hoje — o p324 mediu que nenhuma política de `gate_checkins` cita `students` nem
--     `classes`, logo não há ciclo — mas a subconsulta inline corre como o papel da sessão e obedece ao RLS da mesa
--     consultada: uma política futura em `gate_checkins` que cite `students` transformaria esta leitura num erro de
--     recursão. O definidor fecha essa porta sem pedir nada em troca.
CREATE OR REPLACE FUNCTION public.bfr_gate_registered_student(target_student uuid)
 RETURNS boolean
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $function$
  select exists (
    select 1 from public.gate_checkins gc
    where gc.student_id = target_student and gc.gatekeeper_id = auth.uid()
  )
$function$;

CREATE OR REPLACE FUNCTION public.bfr_gate_registered_class(target_class uuid)
 RETURNS boolean
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $function$
  select exists (
    select 1 from public.gate_checkins gc
    where gc.class_id = target_class and gc.gatekeeper_id = auth.uid()
  )
$function$;

-- (2) sem este grant o RLS rebate a política para `authenticated` (precedente: o GRANT dos predicados de escopo da
--     PEN-41 e o GRANT do `can_register_gate_entry()` na PEN-62). Não se dá nada a `anon`: o `anon` tem SELECT de mesa
--     nas duas mesas (lido na p323: `graus=students/anon [SELECT]`) e é a ausência de política que lho nega, pelo que
--     as duas políticas abaixo, ambas `TO authenticated`, deixam a superfície anónima exatamente como está.
GRANT EXECUTE ON FUNCTION public.bfr_gate_registered_student(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.bfr_gate_registered_class(uuid) TO authenticated;

-- (3) as duas políticas de leitura, uma por mesa, só para o Porteiro e só do que a própria conta registou. Não se
--     mexe em nenhuma das 17 políticas existentes das duas mesas, não se retira grant nenhum e `is_gatekeeper()` fica
--     como está — ele também governa crachás e alertas, e alargá-lo seria abrir as outras duas mesas por arrasto.
CREATE POLICY students_gatekeeper_registro_read ON public.students
 FOR SELECT TO authenticated
 USING (public.is_gatekeeper() and public.bfr_gate_registered_student(id));

CREATE POLICY classes_gatekeeper_registro_read ON public.classes
 FOR SELECT TO authenticated
 USING (public.is_gatekeeper() and public.bfr_gate_registered_class(id));

NOTIFY pgrst, 'reload schema';

COMMIT;

-- O que esta página faz e se mede no pré-voo de aplicação:
--   * o Porteiro passa a ver nome e turma nas linhas que a sua própria conta escreveu, porque o embed de `students` e
--     o de `classes` passam a ter uma política que os cobre para o papel `authenticated` com o termo do Porteiro;
--   * o alcance por conta é o da forma (c) medida na p323 (`11` e `4` alunos), e não os `848` da forma (a);
--   * nenhuma linha se escreve: as duas políticas são `FOR SELECT`, e os dois predicados só lêem `gate_checkins`.

-- O que esta página NÃO faz, de propósito:
--   * não alarga o Monitor, que já lê as duas mesas por `students_monitor_read` e `classes_monitor_read` (`is_monitor()`);
--     o alcance largo dessa cláusula é a porta (M) da PEN-62, decidida pelo dono, e não se resolve por arrasto aqui;
--   * não cria vínculo de escola nem preenche `staff_schools`: a forma (b) é pré-condição de dados, não DDL desta;
--   * não mexe no portão do turno (a cláusula `confirmado` do filtro que escolhe o turno) nem no `gate_direction`:
--     o que esta página trata é a leitura do registro já escrito, e a escrita é a PEN-62;
--   * não dá nada a `anon` nem a `public`, e não retira grau de mesa a ninguém;
--   * não aplica: é uma ficha. Antes de correr no banco é preciso o pré-voo em leitura e o aplicador próprios, e
--     nenhum dos dois existe ainda — nomeio a peça que falta em vez de prometer o que não está escrito.
--
-- ADENDO (05/12) — duas linhas acima eram verdadeiras no instante em que foram escritas e hoje não são; ficam
-- registadas, não apagadas.
--   * A cláusula «não dá nada a `anon` nem a `public`» é verdadeira na letra desta página, que não contém nenhum
--     `GRANT` a `anon`, e era falsa no efeito medido logo depois da aplicação: o `pg_default_acl` do projecto concede
--     `EXECUTE` a `anon` nas funções novas e o Postgres mantém a entrada implícita de `PUBLIC` (o `aclexplode` devolve
--     `grantee` zero para ela), pelo que os dois predicados nasceram executáveis por `anon`. O que o diz não é a minha
--     leitura da página, é o vermelho do registo da aplicação dela:
--     `evidence/p331-pen64-aplicar-sm150f.json` (`14 917` B, `e27dd8a5d5f1c9a91108ef5e32305463`,
--     `em 2026-12-05T21:19:52.441Z`), `P331_VERMELHO 16/1` com o portão
--     `depois::os_predicados_sao_definer_e_so_authenticated_tem_execute` a mostrar `anon-EXECUTE` nos dois nomes.
--     O fecho pertence a outra página: `scripts/p332-pen64-fechar-execute-anon-public-ddl.sql` (`4 229` B,
--     `c2c819c9afd0dd8470c77767670fb8de`), aplicada em `evidence/p331-pen64-fechar-grau-sm150s.json` (`18 076` B,
--     `da5e598782e6a0f49b8a6a2cc17a41df`, `em 2026-12-05T21:47:18.426Z`, `P331_VERDE 24/0`) e conferida em
--     `evidence/p331-pen64-conferir-grau-sm150y.json` (`10 583` B, `97bb46133fa20c8e28853a2aa4076a73`,
--     `em 2026-12-05T22:20:05.336Z`, `P331_VERDE 16/0`). A régua desta casa passou a ser o catálogo lido, não a letra
--     da página: uma página sem `GRANT` não prova um grau ausente quando o default do banco o dá.
--   * «CANDIDATA, NÃO APLICADA» (linha 1) e «nenhum dos dois existe ainda» (linhas acima) envelheceram: o aplicador
--     existe como `scripts/p331-pen64-porteiro-leitura-aplica.mjs` e esta página foi aplicada com o `ok para todos` do
--     dono de 05/12 sobre a lista de portas do ciclo anterior. A conferência da aplicação, corrida sobre o registo
--     escrito e não sobre o que o banco mostra agora, está em `evidence/p331-pen64-conferir-sm150z.json` (`10 051` B,
--     `217613ab7b511c9fc1f84e67eab26e8d`, `em 2026-12-05T22:20:47.301Z`, `P331_VERDE 15/0`, `escritas_enviadas=0`);
--     o efeito vivo no backend está em `evidence/p318-negativos-do-backend-sm151a.json` (`23 270` B,
--     `fce712ead24caa53e4e70f2521adba54`, `em 2026-12-05T22:21:41.599Z`), com `PORTOES=32` e `lista_de_vermelhos=[]`,
--     onde a chamada `porteiro_le_students` devolve `200` com `11` linhas pela conta de Porteiro, os `21` negativos
--     continuam recusados e `chave_de_servico_usada=false`.
--   * O que nada disto prova: a passada no navegador da listagem da Portaria. Essa continua a pedir as contas do mint
--     e não foi corrida neste ciclo.
