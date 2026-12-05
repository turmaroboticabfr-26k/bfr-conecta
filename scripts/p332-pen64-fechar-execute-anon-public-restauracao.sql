-- P332-PEN-64-GRAU — REVERSÃO da `scripts/p332-pen64-fechar-execute-anon-public-ddl.sql`. CANDIDATA, NÃO APLICADA.
--
-- Devolve às duas funções da p325 os dois graus que a plataforma lhes dava por defeito antes do fecho, para que a
-- reversão seja uma igualdade de estado e não um estado terceiro. O que se restaura vem medido no catálogo:
--   * `p331-acl-sm150h-stdout.txt` (leitura das duas ACL antes deste fecho, peça de sessão
--     `qr-acl-dos-predicados-sm150g.mjs`): `{=X/postgres,postgres=X/postgres,anon=X/postgres,
--     authenticated=X/postgres,service_role=X/postgres}`, ou seja os dois graus a devolver são `anon` e `PUBLIC`;
--   * `pg_default_acl` do mesmo registo: as linhas de `postgres` para objeto `f` dão `anon` e `authenticated` e
--     `service_role` a função nova - é por isso que o `anon` tinha entrado sem nenhuma frase da p325 o pedir.
--
-- Esta página não devolve nada a `postgres` nem a `service_role`: esses graus nunca foram retirados, e um grant
-- extra aqui criaria um estado que nenhum dos dois instantes medidos mostra. Também não toca políticas, corpos de
-- função nem graus de mesa.
--
-- Apply exige OK literal do dono nomeando esta peça. Os modos que a enviam são `--reverter-grau` do
-- `scripts/p331-pen64-porteiro-leitura-aplica.mjs`, com o pré-voo a aceitar os registos de `preflight-grau` e de
-- `fechar-grau`.
--
-- MEDIDA: funcoes_julgadas=2 graus_devolvidos=2 graus_retirados=0 politicas_tocadas=0 linhas_movidas=0
-- NOMES: funcoes=bfr_gate_registered_student,bfr_gate_registered_class graus=anon,PUBLIC
BEGIN;
SET LOCAL statement_timeout = '120s';
SET LOCAL lock_timeout = '10s';

GRANT EXECUTE ON FUNCTION public.bfr_gate_registered_student(uuid) TO PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.bfr_gate_registered_class(uuid) TO PUBLIC, anon;

NOTIFY pgrst, 'reload schema';

COMMIT;

-- O que esta página faz: as duas ACL voltam a ter a letra dos dois instantes medidos - `anon` e `PUBLIC` com
-- `EXECUTE`, `authenticated`, `postgres` e `service_role` como estavam. A conferência é o modo `aberto` da p331,
-- que exige ver o buraco vivo nos dois predicados; se ele não estiver, o vermelho é de facto e não de regra.
