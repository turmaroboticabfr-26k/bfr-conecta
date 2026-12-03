-- P287-PEN-58-REVERSAO - desfaz a candidata do marcador neutro de area (NAO APLICADA)
--
-- O QUE DEVOLVE, MEDIDO NA SONDA DO PREFLIGHT: a definicao crua que o catalogo devolve hoje, com os quatro
-- valores NA ORDEM VIVA, e o comentario da coluna ausente. As duas grandezas leem-se de
-- `evidence/p287-pen58-preflight-sonda-sm168f.json`, campos `banco.def_crua`, `banco.dominio_na_ordem_viva`
-- e `banco.comentario_vivo` (corrida `P287_SONDA` com 10 leituras e 0 escritas, emissor lido no proprio
-- registo):
--   CHECK ((municipal_role = ANY (ARRAY['secretario_municipal'::text, 'secretario_adjunto'::text, 'gestor_autorizado'::text, 'equipe_administrativa'::text])))
-- A ordem desta pagina nao e a alfabetica da candidata: e a ordem historica da definicao, que e a ordem em que
-- o Postgres devolve o ARRAY. E por isso que o portao `a_reversao_repoe_a_lista_na_ordem_viva_e_na_forma_do_catalogo`
-- compara os dois lados posicao a posicao: se a reversao reposse por ordem alfabetica, o catalogo passaria a
-- devolver uma definicao diferente da que existia antes da candidata, byte a byte, e a frase
-- "volta ao estado de antes" deixaria de se poder provar.
--
-- O COMENTARIO VOLTA A NULO, NAO A UM TEXTO LEMBRADO: `banco.comentario_vivo` mede-se null nesta corrida, pelo
-- que a unica reversao fiel e `IS NULL`. Escrever aqui um comentario qualquer inventaria um estado que nunca
-- existiu; o portao `a_reversao_restaura_o_comentario_da_coluna_lido_do_catalogo` julga justamente isso e
-- rebate se a pagina escrever texto onde o catalogo nao tem nenhum.
--
-- O QUE NAO SE DESFAZ: nenhuma linha se apaga nem se altera - as duas paginas mexem so na restricao e no
-- comentario da coluna. O gatilho do historico (PEN-56, aplicada em 02/12) nao e nomeado por nenhuma das duas
-- paginas; ele le a coluna, nao o dominio, e continua a funcionar com quatro ou cinco valores admissiveis.
--
-- O QUE PODE REBATAR, E BOM QUE REBATA: depois de correr esta pagina, 'autorizado' deixa de ser admissivel.
-- Se entre aplicar a candidata e correr a reversao alguma linha tiver sido escrita com o marcador, o
-- ADD CONSTRAINT falha em validacao e o BEGIN..COMMIT desfaz tudo - a mesa nao fica sem restricao. A sonda mede
-- zero linhas com o marcador hoje (`valores_por_mesa` so traz `equipe_administrativa`, uma na mesa das
-- concessoes e uma no historico), pelo que a reversao corre sobre o estado que encontrou.
--
-- MEDIDA: mesas_alvo=1 valores_devolvidos=4 linhas_tocadas=0 colunas_alteradas=0 comentario_devolvido_null=1 gatilhos_afetados=0 restricoes_da_mesa=8 politicas_afetadas=0
-- CENSO: alter_table=2 comment=1 create_function=0 create_index=0 create_or_replace_function=0 create_policy=0 create_table=0 create_trigger=0 credencial=0 delete_from=0 drop_column=0 drop_constraint=1 drop_function=0 drop_index=0 drop_policy=0 drop_schema_ou_database=0 drop_table=0 drop_trigger=0 grant=0 grant_execute=0 insert_into=0 notify=1 revoke=0 revoke_execute=0 set_local=2 truncate=0 update_fora_de_funcao=0
-- NOMES: restricao=bfr_municipal_access_grants_municipal_role_check mesa=bfr_municipal_access_grants ordem_viva=secretario_municipal,secretario_adjunto,gestor_autorizado,equipe_administrativa marcador_desfeito=autorizado comentario_devolvido=NULL
BEGIN;
SET LOCAL statement_timeout = '120s';
SET LOCAL lock_timeout = '10s';
-- (1) retira a restricao de cinco valores (a que a candidata escreve).
ALTER TABLE public.bfr_municipal_access_grants
  DROP CONSTRAINT bfr_municipal_access_grants_municipal_role_check;
-- (2) repoe a restricao com os quatro valores legados, na ordem viva do catalogo e na forma dupla de parenteses
--     que o catalogo devolve, para que a definicao depois da reversao seja igual a definicao de antes.
ALTER TABLE public.bfr_municipal_access_grants
  ADD CONSTRAINT bfr_municipal_access_grants_municipal_role_check
  CHECK ((municipal_role = ANY (ARRAY['secretario_municipal'::text, 'secretario_adjunto'::text, 'gestor_autorizado'::text, 'equipe_administrativa'::text])));
-- (3) devolve a coluna ao estado medido: sem comentario.
COMMENT ON COLUMN public.bfr_municipal_access_grants.municipal_role IS NULL;
NOTIFY pgrst, 'reload schema';
COMMIT;
-- Conferencia depois de desfazer (so leitura): `pg_get_constraintdef` da restricao tem de sair igual ao campo
-- `banco.def_crua` do registo da sonda, `col_description` da coluna tem de sair null e o numero de linhas da
-- mesa tem de continuar 1. Re-correr `scripts/p287-pen58-marcador-de-area-preflight.mjs --sonda` com sufixo novo
-- e comparar as duas saidas com `scripts/p170-conferencia-de-duas-corridas.mjs`, que exclui os campos de corrida.
