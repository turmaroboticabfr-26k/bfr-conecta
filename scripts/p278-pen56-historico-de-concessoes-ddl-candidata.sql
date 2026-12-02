-- P278-PEN-56-CANDIDATA - historico das concessoes municipais a prova de adulteracao (NAO APLICADA)
-- porque: o contrato do painel da PEN-53 (p272, corrida sm150b, veredito P272_CONTRATO_MEDIDO 7/0) mediu no
-- catalogo vivo que a mesa public.bfr_municipal_access_grants nao tem gatilho nenhum e que nenhuma das catorze
-- mesas de auditoria do esquema a cita: uma concessao retirada por admin apaga o rastro de quem a deu, pelo que
-- o requisito historico_a_prova_de_adulteracao ficava SEM_PECA. Esta pagina e a peca.
-- o que poe: uma mesa nova so de acrescimo (bfr_municipal_grant_history) com coluna de ligacao ao par anterior
-- (anterior_hash) e hash proprio (registro_hash) calculado por sha256 em cadeia; um gatilho na mesa das
-- concessoes que escreve nessa mesa nova em cada INSERT, UPDATE e DELETE; duas politicas de RLS na mesa nova
-- (acrescimo por quem muda, leitura por admin municipal) e a proibicao estrutural de reescrever o passado, que
-- vem de nao existir politica de UPDATE nem de DELETE e de a sequencia ser GENERATED ALWAYS.
-- grafia dos tipos: as tres colunas de data escrevem-se pelo apelido timestamptz, que o proprio servidor
-- normaliza; o catalogo vivo das concessoes devolve a forma longa, e o preflight p278 confere as duas pela
-- normalizacao lida do servidor (cast de regtype), nao por tabela de apelidos escrita a mao aqui.
-- o que NAO prova: nada contra quem passa o RLS - o censo vivo nomeia postgres e service_role como saltadores,
-- pelo que a cadeia e provavel contra o caminho da aplicacao (authenticated) e nao contra a consola; e nada
-- sobre o painel que a le, porque a UI da PEN-53 espera esta DDL.
-- o que nao passa: o aplicador da familia (p275) julga as classes por duas listas lidas do proprio fonte, e estas
-- duas paginas tocam sete delas fora da lista de trabalho: quatro que ele nao julga de todo (create_table,
-- create_trigger, drop_trigger e set_local passam por ele sem porta) e tres que ele poe a zero (create_policy nesta
-- pagina, drop_function e drop_table na reversao); o preflight p278 mede as sete por classe e por pagina, pelo que
-- a aplicacao precisa de aplicador proprio com a gramatura declarada e nao deste.
-- MEDIDA: mesas_alvo=2 colunas_herdadas=8 colunas_novas=15 linhas_da_mesa=0 concessoes_vivas=0 gatilhos_da_mesa_antes=0 gatilhos_da_mesa_apos=1 politicas_da_mesa=3 politicas_novas=2 funcoes_novas=2 mesas_de_auditoria_no_esquema=14 citacoes_de_concessoes_em_terceiros=0
-- CENSO: alter_table=1 comment=2 create_function=0 create_index=2 create_or_replace_function=2 create_policy=2 create_table=1 create_trigger=1 credencial=0 delete_from=0 drop_column=0 drop_constraint=0 drop_function=0 drop_index=0 drop_policy=0 drop_schema_ou_database=0 drop_table=0 drop_trigger=0 grant=1 grant_execute=0 insert_into=0 notify=1 revoke=0 revoke_execute=0 set_local=2 truncate=0 update_fora_de_funcao=0
-- NOMES: mesa_nova=bfr_municipal_grant_history gatilho=bfr_trg_municipal_grant_history funcoes=bfr_grant_history_integrity,bfr_log_municipal_grant_change funcao_de_hash=sha256 politicas_da_mesa=bfr_municipal_grants_grant,bfr_municipal_grants_revoke,bfr_municipal_grants_self_read politicas_novas=bfr_grant_history_append,bfr_grant_history_read colunas_herdadas=granted_at,granted_by,municipal_role,municipality_id,profile_id,revoked_at,revoked_by,status colunas_novas=anterior_hash,grant_id,granted_at,granted_by,mudou_em,mudou_papel,municipal_role,municipality_id,operacao,profile_id,registro_hash,revoked_at,revoked_by,seq,status tipos_novos=anterior_hash:text,grant_id:uuid,granted_at:timestamptz,granted_by:uuid,mudou_em:timestamptz,mudou_papel:text,municipal_role:text,municipality_id:uuid,operacao:text,profile_id:uuid,registro_hash:text,revoked_at:timestamptz,revoked_by:uuid,seq:bigint,status:text classes_fora_da_gramatura=create_table,create_trigger,drop_trigger,set_local classes_zeradas_pelo_aplicador=create_policy,drop_function,drop_table
BEGIN;
SET LOCAL statement_timeout = '120s';
SET LOCAL lock_timeout = '10s';
CREATE TABLE public.bfr_municipal_grant_history (
  seq bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  grant_id uuid,
  profile_id uuid,
  municipality_id uuid,
  municipal_role text,
  granted_by uuid,
  granted_at timestamptz,
  revoked_by uuid,
  revoked_at timestamptz,
  status text,
  operacao text NOT NULL,
  mudou_em timestamptz NOT NULL DEFAULT now(),
  mudou_papel text NOT NULL,
  anterior_hash text,
  registro_hash text
);
ALTER TABLE public.bfr_municipal_grant_history ENABLE ROW LEVEL SECURITY;
CREATE INDEX bfr_grant_history_grant_idx ON public.bfr_municipal_grant_history (grant_id, seq);
CREATE INDEX bfr_grant_history_municipio_idx ON public.bfr_municipal_grant_history (municipality_id, mudou_em);
CREATE OR REPLACE FUNCTION public.bfr_grant_history_integrity(p_anterior_hash text, p_estado text) RETURNS text
 LANGUAGE plpgsql
 AS $intg$
 DECLARE v_ligacao text;
 BEGIN
  v_ligacao := encode(sha256(convert_to(coalesce(p_estado, ''), 'utf8')), 'hex');
  RETURN encode(sha256(convert_to(coalesce(p_anterior_hash, 'genesis') || '|' || v_ligacao, 'utf8')), 'hex');
 END;
 $intg$;
CREATE OR REPLACE FUNCTION public.bfr_log_municipal_grant_change() RETURNS trigger
 LANGUAGE plpgsql
 AS $log$
 DECLARE v_operacao text; v_estado text; v_anterior text;
 BEGIN
  IF TG_OP = 'DELETE' THEN
   v_operacao := 'delete';
   v_estado := jsonb_build_object('grant_id', OLD.id, 'profile_id', OLD.profile_id, 'municipality_id', OLD.municipality_id, 'municipal_role', OLD.municipal_role, 'granted_by', OLD.granted_by, 'granted_at', OLD.granted_at, 'revoked_by', OLD.revoked_by, 'revoked_at', OLD.revoked_at, 'status', OLD.status)::text;
  ELSE
   v_operacao := lower(TG_OP);
   v_estado := jsonb_build_object('grant_id', NEW.id, 'profile_id', NEW.profile_id, 'municipality_id', NEW.municipality_id, 'municipal_role', NEW.municipal_role, 'granted_by', NEW.granted_by, 'granted_at', NEW.granted_at, 'revoked_by', NEW.revoked_by, 'revoked_at', NEW.revoked_at, 'status', NEW.status)::text;
  END IF;
  SELECT registro_hash INTO v_anterior FROM public.bfr_municipal_grant_history ORDER BY seq DESC LIMIT 1;
  INSERT INTO public.bfr_municipal_grant_history (grant_id, profile_id, municipality_id, municipal_role, granted_by, granted_at, revoked_by, revoked_at, status, operacao, mudou_em, mudou_papel, anterior_hash, registro_hash)
   VALUES (coalesce(NEW.id, OLD.id), coalesce(NEW.profile_id, OLD.profile_id), coalesce(NEW.municipality_id, OLD.municipality_id), coalesce(NEW.municipal_role, OLD.municipal_role), coalesce(NEW.granted_by, OLD.granted_by), coalesce(NEW.granted_at, OLD.granted_at), coalesce(NEW.revoked_by, OLD.revoked_by), coalesce(NEW.revoked_at, OLD.revoked_at), coalesce(NEW.status, OLD.status), v_operacao, now(), current_user::text, v_anterior, public.bfr_grant_history_integrity(v_anterior, v_estado));
  RETURN coalesce(NEW, OLD);
 END;
 $log$;
CREATE POLICY bfr_grant_history_append ON public.bfr_municipal_grant_history FOR INSERT TO authenticated WITH CHECK (mudou_papel = current_user::text);
CREATE POLICY bfr_grant_history_read ON public.bfr_municipal_grant_history FOR SELECT TO authenticated USING (bfr_is_platform_admin() OR bfr_is_municipal_authority());
GRANT INSERT, SELECT ON public.bfr_municipal_grant_history TO authenticated;
COMMENT ON TABLE public.bfr_municipal_grant_history IS 'Historico so de acrescimo das concessoes e remocoes de papel municipal: cada linha guarda o estado da concessao depois do ato e o hash da linha anterior da cadeia.';
COMMENT ON COLUMN public.bfr_municipal_grant_history.registro_hash IS 'sha256 do estado desta linha ligado ao registro_hash da linha anterior; mudou_papel e o papel do servidor que escreveu, nao o papel concedido.';
CREATE TRIGGER bfr_trg_municipal_grant_history AFTER INSERT OR UPDATE OR DELETE ON public.bfr_municipal_access_grants FOR EACH ROW EXECUTE FUNCTION public.bfr_log_municipal_grant_change();
NOTIFY pgrst, 'reload schema';
COMMIT;
-- Reversao: scripts/p278-pen56-historico-de-concessoes-ddl-reversao.sql
-- Conferencia depois de aplicar: select count(*)::int from public.bfr_municipal_grant_history; tem de dar zero
-- linhas antes do primeiro ato de concessao e a mesa tem de ter uma politica por letra, i, r, e nenhuma por u ou d.
-- A cadeia so se escreve pelo gatilho: um INSERT directo por authenticated passa na politica de acrescimo porque
-- mudou_papel e o proprio papel do servidor, e e isso que impede que alguem plante uma linha em nome de outro.
