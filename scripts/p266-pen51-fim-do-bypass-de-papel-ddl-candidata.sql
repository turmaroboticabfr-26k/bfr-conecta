-- P266-PEN-51 — CANDIDATA, NÃO APLICADA.
--
-- Linha PEN-51 do ledger (`docs/roadmap-master.md`): o módulo municipal tem hoje duas portas e uma delas é o cargo.
-- A definição viva de `public.bfr_is_municipal_authority()` é
-- `bfr_has_municipal_grant(NULL) OR (role = 'education_supervisor'::account_role)`, e a segunda perna dá entrada a
-- quem nunca recebeu concessão — o caso que o briefing recusa em §1 («a lista de autorizados é validada no backend,
-- o cargo por si só não é suficiente autorização»). Esta página tira a perna do cargo e deixa só a concessão.
--
-- Antes de aplicar: correr o pré-voo `scripts/p266-pen51-fim-do-bypass-de-papel-preflight.mjs` (só leitura, modo
-- `--candidata`). Ele lê as cifras abaixo desta ficha, re-mede cada uma no catálogo vivo e RECUSA a candidata se
-- alguma divergir — ou seja, as cinco cifras são afirmações verificáveis, não notas de rodapé.
-- Reversão: `scripts/p266-pen51-fim-do-bypass-de-papel-ddl-reversao.sql`, que repõe o corpo vivo de hoje por texto
-- exato, lido de `pg_get_functiondef` e não lembrado.
--
-- MEDIDA: politicas_que_usam_o_predicado=4 funcoes_que_chamam_o_predicado=1 perfis_com_o_papel_do_ramo=0 concessoes_vivas=0 linhas_de_auditoria=0
-- NOMES: politicas=bfr_municipal_grants_self_read,bfr_municipal_audit_read,bfr_municipal_audit_write,bfr_school_key_map_read funcoes=bfr_municipal_scope_diagnostico
--
-- O que a medição dá, com a peça que a produziu:
--   * `evidence/p265-preflight-impacto-do-bypass-sm137b.json` (15 135 B, emissor `86117a37…`): 11 perfis, dos quais
--     **0** com `role = 'education_supervisor'`; 0 linhas na mesa de concessões; 0 linhas na de auditoria. O custo de
--     preservação do §14 é portanto medido e não assumido: nenhum perfil existente perde a entrada, porque nenhum
--     existente entra por essa perna.
--   * a definição viva medida tem 713 B e digesto `c0010a62…`; é esse texto que a reversão repõe.
--   * o raio do predicado no catálogo: 4 policies (`bfr_municipal_grants_self_read`, `bfr_municipal_audit_read`,
--     `bfr_municipal_audit_write`, `bfr_school_key_map_read`) e 1 função (`bfr_municipal_scope_diagnostico`). Nada
--     mais chama o predicado, por isso a reescrita é uma mudança de corpo e não uma mudança de superfície: nenhum
--     nome nasce, nenhum nome morre, nenhuma policy se toca.
--
-- O que esta página NÃO faz, de propósito:
--   * não mexe no enum `account_role` (15 valores, `education_supervisor` é o 15.º) nem nas políticas de `schools` e
--     `supervision_requests` que usam esse cargo no lado escolar — essas são outro módulo e §14 proíbe-las tocar sem
--     necessidade técnica provada;
--   * não mexe nos graus da função: o `proacl` vivo tem EXECUTE a `postgres`, `authenticated` e `service_role` e
--     nenhuma entrada de `anon`, e `CREATE OR REPLACE` preserva o `proacl`. A prova de que assim fica é o pré-voo em
--     modo `--reversao` depois de aplicar, não esta frase;
--   * não esconde a aba no feixe: `PAPEIS_MUNICIPAIS = ['admin','education_supervisor']` é a porta do navegador e só
--     muda em candidata publicada. Consequência medida: aplicar esta página sem publicar a sucessora deixa um
--     `education_supervisor` futuro ver a aba e receber o conjunto vazio — hoje ninguém tem esse cargo, e o mint dos
--     servidores ainda não aconteceu, por isso a ordem segura é DDL primeiro, feixe depois;
--   * não fecha a outra porta: `bfr_is_platform_admin()` continua a admitir `developer`, e isso é linha própria do
--     ledger, não consequência desta.
BEGIN;
SET LOCAL statement_timeout = '120s';
SET LOCAL lock_timeout = '10s';

CREATE OR REPLACE FUNCTION public.bfr_is_municipal_authority()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $fn$
  SELECT public.bfr_has_municipal_grant(NULL);
$fn$;

COMMENT ON FUNCTION public.bfr_is_municipal_authority()
  IS 'PEN-51: unica porta = concessao viva em bfr_municipal_access_grants. A perna do cargo education_supervisor foi retirada por pedido do dono; o cargo continua valido no modulo escolar, onde outras politicas o usam.';

NOTIFY pgrst, 'reload schema';

COMMIT;
