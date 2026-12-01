-- P255-PEN-47 - CANDIDATA, NAO APLICADA. Corre so com OK literal proprio do dono (a frase tem de nomear esta
-- peca), e so depois de `scripts/p255-pen47-politicas-de-negacao-preflight.mjs` dar verde contra o estado vivo:
-- ele le as seis mesas do registo do produtor, recusa se alguma delas ja tiver policy, recusa se o `anon` tiver
-- grau noutra dessas seis, e chumba se o ficheiro tiver estrutura diferente da certificada. Reversao completa e
-- medida em `scripts/p255-pen47-politicas-de-negacao-ddl-reversao.sql`.
--
-- De onde isto vem (medicoes de 01/12, em artefactos versionados):
--   evidence/bu4-digestao-para-documentacao-20-11.json  -> o censo que criou a linha: `autorizacao.tabelas_total`
--     183, `catalogo.tabelas_rls_ativa` 183, `catalogo.tabelas_com_politica` 177, e `autorizacao.tabelas_sem_politica`
--     com exatamente as seis nomeadas abaixo. A subtraccao 183 - 177 = 6 bate com o comprimento da lista.
--   evidence/p254-exposicao-anonima-das-doze-01-12-sm117g.json -> a mesma seis por outra rota, lida mesa a mesa de
--     `pg_policy` e `aclexplode` (`zero_politicas_por_duas_rotas`), com `rls_on` true, `rls_forca` false,
--     `anon_le` false e `anon_escreve` false em cada uma delas. O campo `papeis` do mesmo registo mede
--     `anon`/`authenticated` com `bypass` false e `postgres`/`service_role` com `bypass` true.
--   `scripts/p255-pen47-politicas-de-negacao-preflight.mjs` -> no seu proprio registo, o campo
--     `default_acl_anon_por_tipo` le de `pg_default_acl` que objectos futuros do esquema publico chegam ao `anon`
--     com graus por omissao. E este o campo que faz da candidata uma regra e nao um enfeite: hoje as seis estao
--     protegidas por ausencia de privilegio, e a ausencia nao e uma propriedade que o catalogo herde.
--
-- Porque uma policy `USING (false)` nao e um no-op decorativo, e porque tambem nao e um bloqueio novo:
--   * nao abre caminho a ninguem - as policies permissivas unem-se por OR, pelo que um filtro que nao admite
--     linha nenhuma nao pode admitir linha a papel nenhum;
--   * nao fecha caminho a nenhum papel com uso medido - `TO anon` so julga o papel `anon`, e o registo do p254
--     mede para essas seis `politicas_p_anon` 0 e HTTP anonimo sem linha (`classe_zero_politicas`);
--   * nao toca as escritas de maquina - `postgres` e `service_role` tem `rolbypassrls` true medido, logo o
--     caminho que escreve nessas tabelas continua a escrever;
--   * o que muda, medido depois de aplicar, e a *razao* da recusa: passa a haver um filtro declarado no
--     catalogo para o papel sem sessao, em vez de o resultado vir de um privilegio que nenhuma regra do
--     aplicativo mantem. O KPI do painel (`tabelas_com_politica`) sobe de 177 para 183 e a classe da PEN-47
--     passa a ter comprimento zero.
--
-- O que esta candidata NAO toca, e por que:
--   * nenhuma outra mesa, nenhum outro papel, nenhuma policy existente - nada e substituido nem apagado;
--   * nenhum GRANT nem REVOKE: os graus do `anon` sobre as outras mesas ficam onde estao (a candidate dos graus
--     e a peca 256, com linha e OK proprios - `attendance` e `grades`);
--   * nenhum `ALTER TABLE ... FORCE ROW LEVEL SECURITY`: `rls_com_forca` mede vazio nas doze e o `anon` nao e o
--     dono de nenhuma delas, pelo que o forcamento mudaria o comportamento do dono sem que nada o peca;
--   * `bfr-*` e qualquer funcao do catalogo: nenhuma linha desta peca menciona funcoes.
--
-- Nao e idempotente de proposito: `CREATE POLICY` rebenta se a policy ja existir, e isso e preferivel a um bloco
-- que apague e recrie, porque um erro de nome repetido nao substitui o que alguem entretanto escreveu.
--
-- Como se aplica e como se confere (dois passos, cada um com OK): aplicar este ficheiro; depois re-correr
-- `scripts/p254-exposicao-anonima-das-doze-01-12.mjs` com nome de corrida novo e exigir que as seis saiam de
-- `zero_politicas_por_duas_rotas` para a classe das doze com filtro, com as respostas HTTP anonimas byte a byte
-- iguais as da corrida `sm117g` - a diferenca autorizada e no catalogo, nao no que o ar devolve.

BEGIN;
SET LOCAL statement_timeout = '120s';
SET LOCAL lock_timeout = '10s';

CREATE POLICY bfr_negar_anon_push_notify_throttle ON public.push_notify_throttle
  FOR ALL TO anon USING (false) WITH CHECK (false);

CREATE POLICY bfr_negar_anon_student_location_notify_throttle ON public.student_location_notify_throttle
  FOR ALL TO anon USING (false) WITH CHECK (false);

CREATE POLICY bfr_negar_anon_student_location_report_throttle ON public.student_location_report_throttle
  FOR ALL TO anon USING (false) WITH CHECK (false);

CREATE POLICY bfr_negar_anon_student_locations ON public.student_locations
  FOR ALL TO anon USING (false) WITH CHECK (false);

CREATE POLICY bfr_negar_anon_student_pairing_attempts ON public.student_pairing_attempts
  FOR ALL TO anon USING (false) WITH CHECK (false);

CREATE POLICY bfr_negar_anon_student_pairing_codes ON public.student_pairing_codes
  FOR ALL TO anon USING (false) WITH CHECK (false);

COMMIT;
