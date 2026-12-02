-- P278-PEN-56-REVERSAO - desfaz a candidata do historico das concessoes (NAO APLICADA)
-- o que devolve, classe a classe: um drop_trigger contra o create_trigger, dois drop_function contra os dois
-- create_or_replace_function e um drop_table contra o create_table; o alter_table, as duas politicas, os dois
-- indices, o grant e os dois comentarios da candidata viviam todos na mesa nova e morrem com ela, pelo que nao
-- ha segunda remocao a fazer - e isso que o preflight p278 mede por alvo, frase a frase, e nao por conta lembrada.
-- ordem: primeiro o gatilho, que e o unico objeto dependente das duas funcoes; depois as funcoes; por ultimo a
-- mesa. Invertido, o DROP TABLE deixaria o gatilho a apontar para uma funcao inexistente.
-- o que nao se desfaz: as tres politicas vivas da mesa das concessoes (bfr_municipal_grants_grant,
-- bfr_municipal_grants_revoke, bfr_municipal_grants_self_read) nao foram tocadas pela candidata, pelo que esta
-- pagina nao as nomeia; e nenhuma linha de concessao se apaga - a reversao tira o recipiente, nao o conteudo.
-- o que nao passa: o aplicador da familia (p275) tem duas listas de classes lidas do proprio fonte, e esta pagina
-- toca duas que ele poe a zero (drop_function e drop_table) e duas que ele nao julga de todo (drop_trigger e
-- set_local); a conta por classe e por pagina faz-se no preflight p278, e sao as duas paginas que precisam de
-- aplicador proprio com a gramatura declarada.
-- MEDIDA: mesas_alvo=2 linhas_da_mesa=0 gatilhos_da_mesa_apos=0 colunas_novas=15 politicas_novas=2 funcoes_novas=2
-- CENSO: alter_table=0 comment=0 create_function=0 create_index=0 create_or_replace_function=0 create_policy=0 create_table=0 create_trigger=0 credencial=0 delete_from=0 drop_column=0 drop_constraint=0 drop_function=2 drop_index=0 drop_policy=0 drop_schema_ou_database=0 drop_table=1 drop_trigger=1 grant=0 grant_execute=0 insert_into=0 notify=1 revoke=0 revoke_execute=0 set_local=2 truncate=0 update_fora_de_funcao=0
-- NOMES: mesa_nova=bfr_municipal_grant_history gatilho=bfr_trg_municipal_grant_history funcoes=bfr_grant_history_integrity,bfr_log_municipal_grant_change politicas_novas=bfr_grant_history_append,bfr_grant_history_read colunas_novas=anterior_hash,grant_id,granted_at,granted_by,mudou_em,mudou_papel,municipal_role,municipality_id,operacao,profile_id,registro_hash,revoked_at,revoked_by,seq,status classes_fora_da_gramatura=create_table,create_trigger,drop_trigger,set_local classes_zeradas_pelo_aplicador=create_policy,drop_function,drop_table
BEGIN;
SET LOCAL statement_timeout = '120s';
SET LOCAL lock_timeout = '10s';
DROP TRIGGER bfr_trg_municipal_grant_history ON public.bfr_municipal_access_grants;
DROP FUNCTION public.bfr_log_municipal_grant_change();
DROP FUNCTION public.bfr_grant_history_integrity(p_anterior_hash text, p_estado text);
DROP TABLE public.bfr_municipal_grant_history;
NOTIFY pgrst, 'reload schema';
COMMIT;
-- Conferencia depois de desfazer: as duas funcoes e a mesa tem de estar ausentes do catalogo e a mesa das
-- concessoes tem de voltar a zero gatilhos com as mesmas tres politicas de antes. Se a candidata nunca correu,
-- esta pagina rebate em erro de objeto inexistente, que e o sinal de que nao havia nada a desfazer.
