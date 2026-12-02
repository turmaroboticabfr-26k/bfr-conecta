-- P271-PEN-55 — REVERSÃO da candidata `p271-pen55-graus-de-escrita-de-papel-ddl-candidata.sql`. NÃO APLICADA.
--
-- Repõe o estado vivo medido antes da candidata, que é um grau de mesa e não uma lista de colunas:
-- `aclexplode(relacl)` de `public.profiles` dava, para `authenticated`, os oito graus
-- DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE, com UPDATE **à mesa inteira**
-- (as 9 colunas com `attacl` nulo, ou seja, a herdarem o grau de mesa). É este o texto que a reversão repõe,
-- lido do catálogo por `scripts/p271-pen55-graus-de-escrita-de-papel-preflight.mjs` em modo `--candidata` e
-- conferido coluna a coluna depois de correr esta página em modo `--reversao`.
--
-- Ordem dos dois passos, e porquê: primeiro se retiram as cinco concessões de coluna feitas pela candidata,
-- depois se devolve o grau de mesa. Ao contrário, o `REVOKE` de coluna sobre um papel que já tem o grau de mesa
-- não retira nada (o Postgres não tem que retirar, a coluna está coberta pela mesa) e a página daria verde a meio.
--
-- NOMES: travadas=id,role,email,created_at concedidas=birth_date,display_name_custom,full_name,phone,photo_path
BEGIN;
SET LOCAL statement_timeout = '120s';
SET LOCAL lock_timeout = '10s';

REVOKE UPDATE (birth_date, display_name_custom, full_name, phone, photo_path) ON public.profiles FROM authenticated;

GRANT UPDATE ON public.profiles TO authenticated;

COMMENT ON COLUMN public.profiles.role IS NULL;
COMMENT ON COLUMN public.profiles.email IS NULL;
COMMENT ON COLUMN public.profiles.id IS NULL;
COMMENT ON COLUMN public.profiles.created_at IS NULL;

NOTIFY pgrst, 'reload schema';

COMMIT;

-- O que esta página repõe, e o que ela não apaga:
--   * o grau de UPDATE à mesa inteira volta a estar aberto a `authenticated`, pelo que a escalada medida pelo p270
--     volta a ser possível — a reversão é a inversa da candidata, não um remendo parcial;
--   * os quatro `COMMENT` que a candidata escreve vão para NULL, que é o estado vivo de hoje (medido: nenhuma das
--     quatro colunas tem comentário no catálogo). Se alguma delas passar a ter comentário por outra via, este
--     `NULL` apaga-o, e é por isso que o pré-voo em modo `--reversao` lista os comentários presentes antes de
--     correr, para que a perda seja vista e não descoberta depois;
--   * nada mais é tocado: as políticas, o `relrowsecurity`, o `relforcerowsecurity`, os graus de `INSERT`,
--     `DELETE`, `SELECT` e dos outros papéis ficam exatamente como estão, porque a candidata não os mudou.
