-- P287-PEN-58 - CANDIDATA, NAO APLICADA.
--
-- ORDEM QUE ABRE ESTA LINHA (02/12, do dono): a interface corrigida nao pode oferecer cargos municipais
-- novos, nem categorias novas de usuario, nem nome de cidade, estado ou secretaria como opcao de cargo; o
-- criterio de acesso a area restrita passa a ser o e-mail autorizado, e o que se marca por conta e apenas
-- "esta conta esta autorizada para esta area". Medido por `scripts/p286-censo-das-opcoes-no-ar-e-das-linhas-vivas.mjs`
-- (registo `evidence/p286-censo-das-opcoes-sm167c.json`, `P286_CENSO_MEDIDO 14/0`, emissor `25 761` B /
-- `8fcc9face12519a1b65fa24135cf07a7`), o seletor servido hoje so sabe escrever quatro palavras, e as quatro
-- sao cargos inventados: `secretario_municipal`, `secretario_adjunto`, `gestor_autorizado`,
-- `equipe_administrativa` (campo `banco.mesa_das_concessoes.dominio_lido_do_banco`).
--
-- O QUE BLOQUEIA A INTERFACE: a mesa viva so aceita essas quatro palavras, medidas na sonda do preflight
-- `scripts/p287-pen58-marcador-de-area-preflight.mjs` (registo `evidence/p287-pen58-preflight-sonda-sm168f.json`,
-- 10 leituras e 0 escritas, emissor `41 732` B / `b01fb6162c3dc37f16e564cff0aa32f0`), campo `banco.def_crua`:
--   CHECK ((municipal_role = ANY (ARRAY['secretario_municipal'::text, 'secretario_adjunto'::text, 'gestor_autorizado'::text, 'equipe_administrativa'::text])))
-- Enquanto essa for a unica regra, o interruptor corrigido nao tem onde ser gravado: a alternativa seria
-- continuar a escrever uma das quatro palavras, ou seja, manter em dados a categoria que o dono mandou nao
-- criar. Esta pagina abre espaco para o marcador neutro `autorizado` sem fechar nada do que ja existe.
--
-- O QUE ESTA PAGINA FAZ, E SO ISTO:
--   * acrescenta a palavra `autorizado` ao dominio de `municipal_role` - uma palavra que nao e cargo, nao e
--     cidade, nao e secretaria e nao descreve a pessoa: descreve apenas que a conta foi autorizada para a area;
--   * mantem os quatro valores legados admissiveis, porque a mesa tem 1 linha viva (`equipe_administrativa`,
--     `banco.concessoes[0].id` = `8b075951-64ae-4ac7-b6f8-32bcd593df67`, lida do registo do censo acima) e uma
--     restricao validada nao pode ficar em cima de uma linha que ela recusa. Estreitar o dominio a um valor so
--     e pagina propria e depende primeiro da limpeza das linhas do fixture (PEN-59, que pede DELETE e nunca
--     teve OK);
--   * comenta a coluna para que o sentido do valor nao dependa de memoria - a coluna deixa de ser um cargo;
--   * nao toca em `status`, na restricao de coerencia de estado, nas 3 politicas, nos graus, nos indices, no
--     gatilho do historico nem em nenhuma outra mesa. Nao apaga nem altera nenhuma linha.
--
-- OS QUADROS DAS DUAS CIFRAS DE LINHA, PARA NAO SE LEREM COMO O MESMO DENOMINADOR:
--   `linhas_da_mesa=1` conta so a mesa das concessoes; `linhas_fora_do_marcador_novo=2` conta as duas mesas que
--   tem a coluna - 1 em `bfr_municipal_access_grants` e 1 na mesa do historico criado pela PEN-56 - porque o
--   portao `nenhuma_linha_viva_fica_fora_do_dominio_depois_da_candidata` soma o censo vivo por mesa e por valor
--   (`banco.valores_por_mesa` do registo da sonda). Somar as duas e o lado conservador: nenhuma linha escrita
--   fica fora do dominio, em nenhuma das duas mesas.
--
-- A ORDEM DO ARRAY DA CANDIDATA E ESCOLHA DESTA PAGINA, NAO MEDIDA: os cinco valores vao por ordem alfabetica
-- para que a definicao escrita seja comparavel byte a byte entre corridas e com o texto desta ficha. A ordem
-- em que o catalogo devolve hoje e a ordem historica da definicao (`banco.dominio_na_ordem_viva` da sonda:
-- `secretario_municipal`, `secretario_adjunto`, `gestor_autorizado`, `equipe_administrativa`) e por isso
-- repostada pela reversao, nao por aqui.
--
-- ANTES DE APLICAR: `node scripts/p287-pen58-marcador-de-area-preflight.mjs --candidata` com `P287_SUF` novo
-- (so leitura) - rele o dominio vivo, as contagens por valor e por mesa, as restricoes das duas mesas, os
-- objetos do esquema que citam a coluna e a fonte do repo, e RECUSA a pagina se alguma cifra divergir.
-- Julgamento do estado de depois: `--reversao`, que rebate no portao do modo enquanto a candidata nao correr.
-- Reversao: `scripts/p287-pen58-marcador-de-area-ddl-reversao.sql`, que devolve a definicao de quatro valores
-- exatamente como o catalogo a devolve hoje e o comentario da coluna a null (medido `banco.comentario_vivo`
-- = null na mesma sonda).
--
-- MEDIDA: linhas_da_mesa=1 valores_admissiveis_antes=4 valores_admissiveis_depois=5 linhas_fora_do_marcador_novo=2 colunas_alteradas=1 mesas_alvo=1 linhas_com_marcador=0 restricoes_da_mesa=8 comentario_vivo_null=1
-- CENSO: alter_table=2 comment=1 create_function=0 create_index=0 create_or_replace_function=0 create_policy=0 create_table=0 create_trigger=0 credencial=0 delete_from=0 drop_column=0 drop_constraint=1 drop_function=0 drop_index=0 drop_policy=0 drop_schema_ou_database=0 drop_table=0 drop_trigger=0 grant=0 grant_execute=0 insert_into=0 notify=1 revoke=0 revoke_execute=0 set_local=2 truncate=0 update_fora_de_funcao=0
-- NOMES: marcador_novo=autorizado valores_legados_mantidos=equipe_administrativa,gestor_autorizado,secretario_adjunto,secretario_municipal restricao=bfr_municipal_access_grants_municipal_role_check mesa=bfr_municipal_access_grants ordem_viva=secretario_municipal,secretario_adjunto,gestor_autorizado,equipe_administrativa
BEGIN;
SET LOCAL statement_timeout = '120s';
SET LOCAL lock_timeout = '10s';

-- (1) retira a restricao de quatro valores. A unica linha viva da mesa tem valor que o passo (2) continua a
--     admitir, por isso nenhum dado se toca e nenhuma linha se revalida contra uma regra que a recuse.
ALTER TABLE public.bfr_municipal_access_grants
  DROP CONSTRAINT bfr_municipal_access_grants_municipal_role_check;

-- (2) repoe a restricao com cinco valores admitidos: os quatro legados mais o marcador neutro, por ordem
--     alfabetica. A forma dupla de parenteses e a que o catalogo devolve, para que a definicao depois de
--     aplicar se compare com a definicao de antes sem re-formatacao.
ALTER TABLE public.bfr_municipal_access_grants
  ADD CONSTRAINT bfr_municipal_access_grants_municipal_role_check
  CHECK ((municipal_role = ANY (ARRAY['autorizado'::text, 'equipe_administrativa'::text, 'gestor_autorizado'::text, 'secretario_adjunto'::text, 'secretario_municipal'::text])));

-- (3) comenta a coluna: o valor deixa de ler-se como cargo. O literal nao leva ponto e virgula porque o leitor
--     do preflight e do aplicador partem a pagina pelo terminador: um ponto e virgula dentro da frase deixaria
--     o COMMENT sem literal, e a pagina abortaria antes de chegar ao banco (medido a 02/12, ver §SM.125).
COMMENT ON COLUMN public.bfr_municipal_access_grants.municipal_role IS
  'Marcador da autorizacao de area, nao um cargo. O valor escrito pela interface corrigida e autorizado. Os quatro valores legados continuam admissiveis durante a transicao e saem de uso com a PEN-59.';

NOTIFY pgrst, 'reload schema';
COMMIT;
