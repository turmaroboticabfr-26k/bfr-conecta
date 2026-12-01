-- P260-PEN-17 — CANDIDATA, NÃO APLICADA.
--
-- Linha PEN-17 do grupo DDL, na forma que o dono escolheu: «por linha, a nomear a peça». Nada aqui corre contra o
-- banco; aplicar exige OK literal próprio nomeando esta página. Antes de aplicar, correr o pré-voo
-- `scripts/p260-pen17-aviso-ao-responsavel-preflight.mjs` (só leitura). Reversão:
-- `scripts/p260-pen17-aviso-ao-responsavel-ddl-reversao.sql`.
--
-- O que a página faz: escreve o gancho que avisa o responsável quando alguém lança falta ou nota, copiando a única
-- forma que a casa já tem a funcionar (`modelo.funcao`), e dá-lhe os marcadores que a casa já usa. Cada nome, tipo e
-- limite vem do censo `evidence/p259-pen17-o-que-a-peca-precisa-saber-sm121b.json` (17 portões / 0 falhas,
-- 7 fixtures, `escrita_no_banco:false`, `chamadas_de_escrita:0`), lido por estas chaves do registo:
--   canal do aviso = student_messages, não notifications -> `canal.mesa`, `canal.sitios_no_bundle` (17) e
--                                          `canal.sitios_de_notifications` (0); o modelo insere em `modelo.destinos`
--   coluna do autor = entered_by -> `fan_out.fontes` (attendance 25 linhas / 25 com autor / 0 sem; grades
--                                          112 / 112 / 0)
--   destinatário = guardian_students.profile_id -> `fan_out.guardian_students` (linhas 1, alunos 1, responsaveis 1)
--   categoria 'general' já vive no CHECK -> `category.rotulos_admitidos` (food, general, medicine,
--                                          trip_authorization) e `category.valores_no_dado` (general=1)
--   marcador e vocabulário -> `marcador.em_route_incidents`, `marcador.check` (dois rótulos) e `marcador.volumes`
--                                          (route_incidents=0, attendance=25, grades=112)
--   os nomes que a página usa -> `nomes.funcao_proposta`, `nomes.ganchos_propostos`, `nomes.ganchos_lividos` (lista
--                                          vazia) e `nomes.funcoes_lividas`
--   o conjunto de graus -> `modelo.graus_por_predicado` + `ganchos.funcoes_distintas` (20) e `ganchos.padroes`
--                                          (14 na forma `anon=false aut=true svc=true definer=true`)
--   a intersecção com a PEN-50 -> `paginas_irmas.pen50_mesas` e `paginas_irmas.pen50_interseccao`
--   o default que dá anon por nome -> `default_acl.linhas` (27) e `default_acl.com_grau_de_anon` (15)
--   a guarda do corpo -> `modelo.exception_when_others`, `modelo.get_diagnostics`, `modelo.caracteres_do_corpo` (1117)
-- As três colunas por onde o corpo escreve e a forma crua do gancho-modelo foram lidas por sondas de sessão fora do
-- índice, cujos nomes o pré-voo re-media ao vivo: `l140` (colunas das duas fontes e do canal), `l141c`
-- (`pg_get_triggerdef` dos ganchos e a definição dos marcadores) e `l142b` (o gancho que já existe em `grades`, o RLS
-- das três mesas, o dono e o alcance do vínculo).
--
-- Porque é que a página existe: as duas mesas já registram frequência e notas (25 e 112 linhas medidas) e nada avisa
-- ninguém — `ganchos.sem_grau_de_authenticated` nomeia os quatro ganchos do esquema sem grau de `authenticated` e
-- `ganchos.volume_das_suas_mesas` dá os cinco destinos todos com zero linhas, e o único disparo provado por dado vem
-- de ganchos com grau (`disparo_provado.ganchos_disparados_sem_grau_aut` = 0).
--
-- Duas faces onde a página se distingue do modelo, ambas medidas e ambas por escolha minha à confirmação do dono:
--   (a) **o marcador é anulável, sem default.** O modelo usa `NOT NULL DEFAULT 'pending_guardian'` — lido tal e qual
--       em `marcador.em_route_incidents` — e isso é invisível na mesa dele: `marcador.volumes` dá `route_incidents=0`.
--       `attendance` e `grades` têm 25 e 112 linhas, e um default assim afirmaria 137 avisos pendentes que nenhum
--       código vai nunca enviar: um estado falso escrito em massa. Aqui as linhas históricas ficam NULL
--       (= «não acompanhado por aviso»), o gancho dispara com
--       `new.notification_status is null or new.notification_status = 'pending_guardian'`, e o CHECK continua a
--       admitir exactamente os dois rótulos de `marcador.check`, porque um CHECK passa com NULL.
--   (b) **o EXECUTE vai a `authenticated`.** `modelo.graus_por_predicado` dá `authenticated:false` ao modelo, e a sua
--       mesa só recebe escrita por via de serviço. As duas fontes desta página são escritas pela sessão do utilizador:
--       `app/index.html` chama `.from('attendance').upsert(...)` e `.from('grades').insert(...)` com o token do
--       perfil, logo o papel que dispara o gancho é `authenticated`. A maioria medida (14 de 20) é a que se copia; os
--       quatro `aut=false` nunca foram exercitados, por isso não são precedente.
--
-- Sobre o `SECURITY DEFINER`, medido nesta volta e não herdado do modelo: o papel `authenticated` tem `SELECT` na mesa
-- do vínculo, e o que fecha a linha do responsável é a condição das duas políticas de leitura, não a ausência de grant.
-- `is_monitor()` admite `monitor` e `developer` e `guardian_students_read` admite o próprio `profile_id` ou
-- `aee`/`developer`, enquanto o único papel que lança hoje nas duas fontes é `pedagogical` (um distinto em cada). As
-- três sondas de sessão são `l144` (graus), `l145b` (as quals) e `l146` (o corpo de `is_monitor` e os autores); o
-- portão 8 do pré-voo re-mede tudo isto ao vivo e rebate vermelho se o papel de quem lança passar a ser admitido por
-- uma das condições, porque aí o definer deixaria de ter a justificação que esta página declara.
--
-- O que fica fora desta página, com o custo de cada porta, para o dono decidir:
--   * correção por UPSERT não avisa. `app/index.html` grava o dia por `.upsert(entries, { onConflict:
--     'student_id,attendance_date' })`, pelo que uma segunda escrita do mesmo aluno no mesmo dia cai no ramo UPDATE
--     e não no INSERT; o gancho é `AFTER INSERT`, como o do modelo. Acrescentar `AFTER UPDATE ... WHEN (mudou)` avisa
--     a correção e duplifica o aviso quando a secretaria retoca a mesma linha — é escolha de produto.
--   * alcance: `fan_out.guardian_students` dá 1 vínculo para 848 alunos, e o aluno ligado tem 0 faltas e 0 notas
--       (medido na sonda `l142b`). Aplicar isto não produz hoje nenhum aviso visível a ninguém: a linha fecha com o
--       gancho no catálogo e com a prova de que ele dispara, não com um aviso entregue.
--   * a PEN-50 (`scripts/p256-pen50-graus-de-anon-ddl-candidata.sql`) já revoga `anon` sobre `attendance` e `grades` —
--       `paginas_irmas.pen50_interseccao` = attendance, grades. Esta página não repete essa revogação de mesa: só
--       nomeia os graus da função nova, para que aplicar uma não desfaça a outra.
--   * `default_acl.com_grau_de_anon` (15 de 27) não se paga aqui com `REVOKE ... FROM PUBLIC`, porque a função é
--       criada nesta transação e revogada por nome na mesma; ainda assim o revoke vai por nome, que é a régua da casa.
--
-- A forma é a da casa: transacção única, `SET LOCAL` dos dois prazos, `SECURITY DEFINER` com
-- `search_path = public, pg_temp`, o insert do aviso dentro do próprio bloco protegido, porque um erro de gancho
-- rebentaria a escrita da frequência ou da nota.
--
-- Os dois ramos nomeiam a sua mesa (`tg_table_name = 'attendance'` / `= 'grades'`) e há um `else return new`: o modelo
-- não precisa de ramo porque só tem uma mesa, e aqui um `else` silencioso escreveria o corpo de uma nota numa falta se
-- alguém prendesse um terceiro gancho a esta função. O pré-voo lê o corpo por estes rótulos e recusa coluna de uma
-- mesa fora do ramo dela.
BEGIN;
SET LOCAL statement_timeout = '120s';
SET LOCAL lock_timeout = '10s';

ALTER TABLE public.attendance ADD COLUMN IF NOT EXISTS notification_status text;
ALTER TABLE public.attendance ADD COLUMN IF NOT EXISTS notified_at timestamptz;
ALTER TABLE public.grades ADD COLUMN IF NOT EXISTS notification_status text;
ALTER TABLE public.grades ADD COLUMN IF NOT EXISTS notified_at timestamptz;
ALTER TABLE public.attendance ADD CONSTRAINT attendance_notification_status_check CHECK (notification_status IN ('sent', 'pending_guardian'));
ALTER TABLE public.grades ADD CONSTRAINT grades_notification_status_check CHECK (notification_status IN ('sent', 'pending_guardian'));

CREATE OR REPLACE FUNCTION public.bfr_notify_guardian_on_record_change()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path = public, pg_temp
AS $fn$
declare
  v_body text;
  v_nome text;
  v_turma text;
  v_n integer := 0;
begin
  if new.entered_by is null then
    return new;
  end if;

  select s.official_name, concat(c.year, 'º ano ', c.class_code)
    into v_nome, v_turma
    from public.students s
    left join public.classes c on c.id = s.class_id
   where s.id = new.student_id;

  if tg_table_name = 'attendance' then
    v_body := 'Registro de frequência' || chr(10)
           || 'Aluno: ' || coalesce(v_nome, '') || chr(10)
           || 'Turma: ' || coalesce(v_turma, '') || chr(10)
           || 'Data: ' || new.attendance_date || chr(10)
           || 'Situação: ' || case new.status when 'present' then 'Presença' when 'absent' then 'Falta' else new.status end;
  elsif tg_table_name = 'grades' then
    v_body := 'Nota lançada' || chr(10)
           || 'Aluno: ' || coalesce(v_nome, '') || chr(10)
           || 'Turma: ' || coalesce(v_turma, '') || chr(10)
           || 'Disciplina: ' || new.subject || ' (' || new.assessment || ')' || chr(10)
           || 'Nota: ' || new.score || chr(10)
           || 'Bimestre: ' || new.term;
  else
    return new;
  end if;

  begin
    insert into public.student_messages (student_id, sender_id, recipient_id, category, body)
    select new.student_id, new.entered_by, gs.profile_id, 'general', v_body
    from public.guardian_students gs
    where gs.student_id = new.student_id;
    get diagnostics v_n = row_count;
  exception when others then
    v_n := 0; -- falha de notificação não pode impedir o registro da frequência nem o da nota
  end;

  if v_n > 0 then
    if tg_table_name = 'attendance' then
      update public.attendance set notification_status = 'sent', notified_at = now() where id = new.id;
    elsif tg_table_name = 'grades' then
      update public.grades set notification_status = 'sent', notified_at = now() where id = new.id;
    end if;
  end if;
  return new;
end;
$fn$;

CREATE TRIGGER trg_attendance_notify_guardian AFTER INSERT ON public.attendance
    FOR EACH ROW WHEN (new.notification_status IS NULL OR new.notification_status = 'pending_guardian')
    EXECUTE FUNCTION public.bfr_notify_guardian_on_record_change();

CREATE TRIGGER trg_grades_notify_guardian AFTER INSERT ON public.grades
    FOR EACH ROW WHEN (new.notification_status IS NULL OR new.notification_status = 'pending_guardian')
    EXECUTE FUNCTION public.bfr_notify_guardian_on_record_change();

REVOKE ALL ON FUNCTION public.bfr_notify_guardian_on_record_change() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.bfr_notify_guardian_on_record_change() TO authenticated, service_role;

COMMENT ON FUNCTION public.bfr_notify_guardian_on_record_change() IS 'PEN-17: avisa o responsável por falta ou nota lançada e escreve em student_messages como o gancho da rota. SECURITY DEFINER não porque falte o SELECT (o papel autenticado tem-no na mesa guardian_students), mas porque a condição das duas políticas de leitura dessa mesa não admite quem lança: is_monitor aceita monitor e developer, guardian_students_read aceita o próprio profile_id e mais aee e developer, e o único papel medido nas duas fontes é pedagogical.';
COMMENT ON COLUMN public.attendance.notification_status IS 'sent = aviso entregue ao responsável; pending_guardian = acompanhado à espera de aviso; NULL = linha anterior à PEN-17, nunca acompanhada.';
COMMENT ON COLUMN public.grades.notification_status IS 'sent = aviso entregue ao responsável; pending_guardian = acompanhado à espera de aviso; NULL = linha anterior à PEN-17, nunca acompanhada.';
COMMENT ON COLUMN public.attendance.notified_at IS 'Carimbo do aviso ao responsável, escrito pelo gancho da PEN-17.';
COMMENT ON COLUMN public.grades.notified_at IS 'Carimbo do aviso ao responsável, escrito pelo gancho da PEN-17.';

NOTIFY pgrst, 'reload schema';
COMMIT;
