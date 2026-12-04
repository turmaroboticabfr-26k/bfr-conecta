-- PEN-62 candidata: registro de entrada por QR pelo perfil Monitor, sem turno e com escopo de escola.
-- NAO APLICADA: gerada por scripts/p311-gerador-da-candidata-pen62.mjs. Apply exige OK literal do dono.
-- Additivo: nenhuma politica existente se apaga, nenhum grant se retira, is_gatekeeper() nao se mexe.
-- (1) predicado novo, para nao alargar is_gatekeeper(), que tambem governa crachas e alertas.
CREATE OR REPLACE FUNCTION public.can_register_gate_entry()
 RETURNS boolean
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $function$
  select coalesce(public.is_gatekeeper() or public.is_monitor(), false)
$function$;

-- (2) sem este grant a RLS e o RPC rebentam para authenticated (precedente: GRANT dos predicados de escopo).
GRANT EXECUTE ON FUNCTION public.can_register_gate_entry() TO authenticated;

-- (3) o caminho de escrita passa a aceitar o Monitor, com o escopo da (4) logo a seguir ao cracha.
CREATE OR REPLACE FUNCTION public.register_gate_checkin(target_badge_token uuid, gate_direction text DEFAULT 'entry'::text, visual_confirmation boolean DEFAULT false, intake_source text DEFAULT NULL::text, target_shift text DEFAULT NULL::text, exception_reason text DEFAULT NULL::text)
 RETURNS TABLE(checkin_id uuid, student_id uuid, official_name text, class_label text, direction text, checked_at timestamp with time zone, entry_status text, entry_allowed boolean, restriction_reason text, alert_id uuid, photo_path text)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare badge_student uuid; badge_class uuid; existing_checkin public.gate_checkins; restriction_id uuid; restriction_reason_value text; new_alert_id uuid; profile_photo_path text;
begin
if not public.can_register_gate_entry() then raise exception 'Acesso restrito a Portaria (Porteiro ou Monitor)'; end if;
if gate_direction not in ('entry','exit') then raise exception 'Sentido inválido'; end if;
select gb.student_id,s.class_id into badge_student,badge_class from public.gate_badges gb join public.students s on s.id=gb.student_id where gb.badge_token=target_badge_token and gb.active=true and s.active=true;
if badge_student is null then raise exception 'Crachá não encontrado ou inativo'; end if;
if public.is_monitor() and not public.is_gatekeeper() then
  if not exists (select 1 from public.staff_schools ss join public.students st on st.school_id = ss.school_id where ss.profile_id = auth.uid() and st.id = badge_student) then
    raise exception 'Monitor sem vínculo com a escola deste aluno';
  end if;
end if;
select er.id,er.reason into restriction_id,restriction_reason_value from public.entry_restrictions er where er.student_id=badge_student and er.active=true order by er.created_at desc limit 1;
select ssp.photo_path into profile_photo_path from public.student_school_profiles ssp where ssp.student_id=badge_student;
if not visual_confirmation then
return query select null::uuid,s.id,s.official_name,concat(c.year,'º ano ',c.class_code),gate_direction,now(),'pending_visual'::text,false,restriction_reason_value,null::uuid,profile_photo_path from public.students s join public.classes c on c.id=s.class_id where s.id=badge_student;
return;
end if;
select gc.* into existing_checkin from public.gate_checkins gc where gc.student_id=badge_student and gc.direction=gate_direction and gc.checked_at>now()-interval '2 minutes' order by gc.checked_at desc limit 1;
if existing_checkin.id is null then
if gate_direction='entry' and restriction_id is not null then
insert into public.gate_checkins(student_id,class_id,gatekeeper_id,direction,source,entry_status,restriction_reason,intake_source,target_shift,exception_reason) values(badge_student,badge_class,auth.uid(),gate_direction,case when lower(btrim(coalesce(intake_source,'')))='manual' then 'manual' else 'qr' end,'blocked',restriction_reason_value,intake_source,target_shift,exception_reason) returning * into existing_checkin;
insert into public.gate_entry_alerts(checkin_id,student_id,gatekeeper_id,restriction_id,reason) values(existing_checkin.id,badge_student,auth.uid(),restriction_id,restriction_reason_value) returning id into new_alert_id;
else
insert into public.gate_checkins(student_id,class_id,gatekeeper_id,direction,source,intake_source,target_shift,exception_reason) values(badge_student,badge_class,auth.uid(),gate_direction,case when lower(btrim(coalesce(intake_source,'')))='manual' then 'manual' else 'qr' end,intake_source,target_shift,exception_reason) returning * into existing_checkin;
end if;
elsif existing_checkin.entry_status='blocked' then
select gea.id into new_alert_id from public.gate_entry_alerts gea where gea.checkin_id=existing_checkin.id order by gea.created_at desc limit 1;
end if;
return query select existing_checkin.id,s.id,s.official_name,concat(c.year,'º ano ',c.class_code),existing_checkin.direction,existing_checkin.checked_at,existing_checkin.entry_status,existing_checkin.entry_status<>'blocked',existing_checkin.restriction_reason,new_alert_id,profile_photo_path from public.students s join public.classes c on c.id=existing_checkin.class_id where s.id=existing_checkin.student_id;
end;
$function$;


-- (5) leitura do proprio registro para o Monitor, pelo molde de gate_badges_staff_manage.
CREATE POLICY gate_checkins_monitor_read ON public.gate_checkins
 FOR SELECT TO authenticated USING (
  public.is_monitor() AND EXISTS (SELECT 1 FROM public.staff_schools ss
    JOIN public.students st ON st.school_id = ss.school_id
    WHERE ss.profile_id = auth.uid() AND st.id = gate_checkins.student_id));
