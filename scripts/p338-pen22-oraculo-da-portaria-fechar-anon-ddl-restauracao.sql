-- P338-PEN-22-ORÁCULO — REVERSÃO da `scripts/p338-pen22-oraculo-da-portaria-fechar-anon-ddl-candidata.sql`.
-- CANDIDATA, NÃO APLICADA.
--
-- Devolve ao nome o grau que a plataforma lhe deu por defeito antes do fecho, para que a reversão seja igualdade
-- de estado e não um estado terceiro. O que se restaura vem medido no catálogo:
--   * `evidence/p337-motivo-do-grant-anon-das-tres-nomes-de-hoje-sm253b.json` (`default_acl_funcoes_public`): as
--     linhas de `pg_default_acl` de objeto `f` no esquema `public`, sob os dois donos, dão
--     `{postgres=X,anon=X,authenticated=X,service_role=X}` à função nova — é por isso que o `anon` entrou sem
--     nenhuma frase o pedir;
--   * o pré-voo `evidence/p338-pen22-oraculo-da-portaria-preflight-sm253c.json`: `anon_x=true` e `public_x=true`
--     para `can_register_gate_entry()`, com as duas funções chamadoras já em `false`. Os dois graus a devolver
--     são, portanto, `anon` e `PUBLIC`.
--
-- Esta página não devolve nada a `postgres` nem a `service_role`: esses graus nunca foram retirados, e um grant
-- extra aqui criaria um estado que nenhum dos dois instantes medidos mostra. Também não toca políticas, corpos de
-- função, graus de mesa nem `pg_default_acl`.
--
-- Apply exige OK literal do dono nomeando esta peça.
--
-- MEDIDA: funcoes_julgadas=1 graus_devolvidos=2 graus_retirados=0 nomes_alterados=1 linhas_movidas=0
-- NOMES: funcoes=can_register_gate_entry graus=anon,PUBLIC
BEGIN;
SET LOCAL statement_timeout = '120s';
SET LOCAL lock_timeout = '10s';

GRANT EXECUTE ON FUNCTION public.can_register_gate_entry() TO PUBLIC, anon;

NOTIFY pgrst, 'reload schema';

COMMIT;

-- O que esta página faz: a ACL do alvo volta à letra dos dois instantes medidos — `anon` e `PUBLIC` com `EXECUTE`,
-- `authenticated`, `postgres` e `service_role` como estavam. A conferência é a régua `b_o_buraco` do pré-voo ao
-- contrário: ver o `anon_x` do alvo em `true` de novo, sem que nenhum outro nome mude.
