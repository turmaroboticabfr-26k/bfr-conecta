-- P300-PEN-60 — REVERSÃO da candidata `p300-pen60-letra-de-apagar-do-anon-nos-municipios-ddl-candidata.sql`. NÃO APLICADA.
--
-- Repõe o estado vivo medido antes da candidata: a letra `DELETE` (minúscula `d`) de volta na entrada de `anon` da
-- ACL de `public.bfr_municipalities`, que passa de `arwDxtm` a `arwdDxtm`. É o estado conferido em duas instâncias
-- independentes — o campo `banco.camadas_de_fecho` do registo
-- `evidence/p291-pen59-limpeza-preflight-sm176a.json` (`anon_com_grau=true`, `anon_pode_apagar=false`) e a leitura
-- viva do pré-voo `scripts/p301-pen60-letra-de-apagar-do-anon-nos-municipios-preflight.mjs` em modo `--candidata`,
-- que fixa a ACL crua `{postgres=arwdDxtm/postgres,anon=arwdDxtm/postgres,authenticated=arwdDxtm/postgres,service_role=arwdDxtm/postgres}`.
--
-- Um só passo: a candidata é a retirada de uma letra, e a inversa é a concessão da mesma letra, para o texto ser
-- comparável byte a byte entre corridas. Devolver as outras sete seria uma concessão que nunca esteve em causa.
--
-- NOMES: mesa=bfr_municipalities graus_retirados=DELETE
BEGIN;
SET LOCAL statement_timeout = '120s';
SET LOCAL lock_timeout = '10s';

GRANT DELETE ON public.bfr_municipalities TO anon;

NOTIFY pgrst, 'reload schema';

COMMIT;

-- O que esta página repõe, e o que ela não apaga:
--   * o `anon` volta a ter a letra `DELETE` na mesa dos municípios — a porta que a candidata fechou por privilégio
--     volta a fechar-se só pela ausência de política, que é o estado medido antes;
--   * nada mais é tocado: políticas, `relrowsecurity`, `relforcerowsecurity`, as outras sete letras de `anon` e os
--     graus dos outros três papéis ficam exactamente como estão, porque a candidata não os mudou;
--   * não apaga linha nenhuma dos municípios: a mesa tem `2` linhas no instante desta ficha, e esta página é de
--     graus, não de dados — apagamento é a PEN-59, com OK próprio por linha.
