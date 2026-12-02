-- P274-PEN-54 — REVERSÃO da candidata `p274-pen54-graus-de-anon-ddl-candidata.sql`. NÃO APLICADA.
--
-- Repõe o estado vivo medido antes da candidata: `anon` com os oito graus nominais
-- DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE, tal como a ACL crua do registo
-- `evidence/p268-pen53-superficie-de-escrita-sm140f.json` os mediu
-- (`{postgres=arwdDxtm/postgres,anon=arwdDxtm/postgres,authenticated=arwdDxtm/postgres,service_role=arwdDxtm/postgres}`).
-- É este o texto que a reversão devolve, lido do catálogo pelo pré-voo em modo `--candidata` e conferido depois de
-- correr esta página em modo `--reversao`.
--
-- Um só passo: a candidata é uma retirada de graus, e a inversa é a concessão da mesma lista, na mesma ordem
-- alfabética, para o texto ser comparável byte a byte entre corridas.
--
-- NOMES: graus_de_anon=DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE
BEGIN;
SET LOCAL statement_timeout = '120s';
SET LOCAL lock_timeout = '10s';

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
  ON public.bfr_municipal_access_grants TO anon;

NOTIFY pgrst, 'reload schema';

COMMIT;

-- O que esta página repõe, e o que ela não apaga:
--   * o `anon` volta a ter os oito graus nominais — a porta que a candidata fechou por privilégio volta a estar
--     fechada só pela ausência de política, que é o estado medido antes;
--   * nada mais é tocado: políticas, `relrowsecurity`, `relforcerowsecurity` e os graus dos outros três papéis ficam
--     exactamente como estão, porque a candidata não os mudou.
