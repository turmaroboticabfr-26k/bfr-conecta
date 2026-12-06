-- P338-PEN-22-ORÁCULO — CANDIDATA, NÃO APLICADA.
--
-- Linha PEN-22 do ledger (`docs/roadmap-master.md`, linha 579). A folha desta peça é o que sobra da linha depois
-- do portão de processo: o censo de hoje mede `3` nomes com `EXECUTE` a `anon`, e esta página fecha UM deles — o
-- único provado superfície por todas as vias medidas. O defeito da base fica registado sem toque.
--
-- O que foi medido, lido do catálogo e dos registos e não lembrado:
--   * censo `evidence/fin2-higiene-rm62-06-12-sm253a.json` (`pen22`): `171` funções, `3` com `EXECUTE` a `anon`,
--     `3` com `EXECUTE` a `PUBLIC`; os três nomes vêm de `pen22.nomes_com_execute_anon`, não desta página;
--   * motivo por nome em `evidence/p337-motivo-do-grant-anon-das-tres-nomes-de-hoje-sm253b.json` (`5 627` B,
--     peça `scripts/p337-motivo-do-grant-anon-das-tres-nomes-de-hoje.mjs`, veredicto `P337_MOTIVO_MEDIDO 7/0`):
--     para `can_register_gate_entry()` — `0` citações em `507` policies pelas duas réguas, `0` em `7` views,
--     `0` chamadas `.rpc(` no feixe servido, `1` chamado de dentro de função (`register_gate_checkin`), corpo de
--     `73` B com `0` `insert`, `0` `update`, `0` `delete`;
--   * o corpo do alvo é `select coalesce(public.is_gatekeeper() or public.is_monitor(), false)`: um oráculo de
--     papel. Chamado por `anon` devolve a um token anónimo se as *claims* dele passam por Porteiro ou Monitor,
--     que é a classe de buraco que a PEN-22 descreve;
--   * o buraco está vivo no instante do pré-voo, e a régua de grau distingue aberto de fechado: `anon` tem
--     `EXECUTE` do alvo, enquanto as duas funções chamadoras já dão `false` — os dois pares ficam no registo
--     `evidence/p338-pen22-oraculo-da-portaria-preflight-sm253c.json`, peça do pré-voo;
--   * a causa do grant não é uma frase esquecida: o `pg_default_acl` de objeto `f` no esquema `public` dá `anon`
--     sob os dois donos (`postgres` e `supabase_admin`), lido no mesmo registo do p337.
--
-- Por que o `REVOKE` não parte a Portaria: os dois caminhos legítimos — `register_gate_checkin` e
-- `register_gate_checkin_v2` — são `SECURITY DEFINER` de `postgres`, dono também do oráculo, portanto chamam-no
-- pelo grau do dono e não pelo de `PUBLIC`; o `EXECUTE` de `authenticated` desses dois caminhos não é tocado, e
-- as chamadas `.rpc(` do feixe vão pelos caminhos (`3` de `register_gate_checkin` no pré-voo), nunca pelo oráculo.
--
-- Esta página não retira nada a `postgres` nem a `service_role`, não toca políticas, corpos de função nem graus
-- de mesa: `REVOKE` de função é catálogo e não move uma linha.
--
-- Apply exige OK literal do dono nomeando esta peça, com o pré-voo
-- `scripts/p338-pen22-oraculo-da-portaria-preflight.mjs` re-corrido no instante da aplicação — a lição do §SM.148:
-- o pré-voo de um fecho é régua do instante, não certidão arquivada. A reversão é
-- `scripts/p338-pen22-oraculo-da-portaria-fechar-anon-ddl-restauracao.sql`.
--
-- MEDIDA: funcoes_julgadas=3 graus_retirados=1 graus_dados=0 nomes_excluidos_por_causa=2 politicas_tocadas=0 linhas_movidas=0
-- NOMES: funcoes=can_register_gate_entry graus=anon,PUBLIC
BEGIN;
SET LOCAL statement_timeout = '120s';
SET LOCAL lock_timeout = '10s';

REVOKE EXECUTE ON FUNCTION public.can_register_gate_entry() FROM PUBLIC, anon;

NOTIFY pgrst, 'reload schema';

COMMIT;

-- O que esta página faz e se mede no pré-voo e na conferência depois dela:
--   * a ACL do alvo passa ao molde da casa que a função `is_gatekeeper` já mostra: `postgres`, `authenticated`
--     e `service_role` ficam, `anon` e `PUBLIC` saem;
--   * o Porteiro autenticado continua a marcar entrada e saída, porque o caminho dele é o das duas funções
--     definer, não o do oráculo;
--   * o censo da família PEN-22 desce de `3` para `2` nomes abertos, e os dois que ficam estão listados na ficha
--     com a causa de ficarem.

-- O que esta página NÃO faz, de propósito:
--   * não retira o `EXECUTE` de `bfr_grant_history_integrity(p_anterior_hash text, p_estado text)` nem de
--     `bfr_log_municipal_grant_change()`: as duas vivem na cadeia viva do histórico de concessões — o gatilho
--     `bfr_trg_municipal_grant_history` da mesa `bfr_municipal_access_grants` chama a segunda, que chama a
--     primeira, e o corpo da segunda escreve (`1` `insert`, `2` `delete` medidos no registo do p337). Tirar-lhes
--     grau é mexer numa cadeia que a PEN-56 acabou de montar, o que é outra ficha com pré-voo próprio;
--   * não altera `pg_default_acl`: mexer no defeito da base atingiria toda função criada depois, o que é outra
--     peça e outro OK — a mesma razão pela qual a p332 o não fez;
--   * não aplica: é uma ficha.
