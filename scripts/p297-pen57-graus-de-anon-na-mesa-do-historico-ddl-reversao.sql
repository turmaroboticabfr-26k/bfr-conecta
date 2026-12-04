-- P297-PEN-57 — REVERSÃO da candidata `p297-pen57-graus-de-anon-na-mesa-do-historico-ddl-candidata.sql`. NÃO APLICADA.
--
-- Repõe o estado vivo medido antes da candidata: `anon` com os oito graus nominais
-- DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE, tal como o `relacl` do catálogo o mediu
-- em duas instâncias independentes — o campo `acl_da_mesa_nova` do registo
-- `evidence/p280-pen56-conferencia-pos-aplicacao-sm161d.json` e a leitura viva do pré-voo
-- `scripts/p298-pen57-graus-de-anon-na-mesa-do-historico-preflight.mjs` em modo `--candidata`. É este o texto que a
-- reversão devolve, conferido depois de correr esta página em modo `--reversao`.
--
-- Um só passo: a candidata é uma retirada de graus, e a inversa é a concessão da mesma lista, na mesma ordem
-- alfabética, para o texto ser comparável byte a byte entre corridas.
--
-- NOMES: mesa=bfr_municipal_grant_history graus_de_anon=DELETE,INSERT,MAINTAIN,REFERENCES,SELECT,TRIGGER,TRUNCATE,UPDATE
BEGIN;
SET LOCAL statement_timeout = '120s';
SET LOCAL lock_timeout = '10s';

GRANT DELETE, INSERT, MAINTAIN, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE
  ON public.bfr_municipal_grant_history TO anon;

NOTIFY pgrst, 'reload schema';

COMMIT;

-- O que esta página repõe, e o que ela não apaga:
--   * o `anon` volta a ter os oito graus nominais — a porta que a candidata fechou por privilégio volta a estar
--     fechada só pela ausência de política, que é o estado medido antes;
--   * nada mais é tocado: políticas, `relrowsecurity`, `relforcerowsecurity` e os graus dos outros três papéis ficam
--     exactamente como estão, porque a candidata não os mudou;
--   * não apaga linha nenhuma do histórico: a mesa tem `1` linha no instante desta ficha, escrita pelo gatilho, e
--     esta página é de graus, não de dados — apagamento é a PEN-59, com OK próprio por linha.
