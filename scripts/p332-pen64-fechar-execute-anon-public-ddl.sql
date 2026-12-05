-- P332-PEN-64-GRAU — CANDIDATA, NÃO APLICADA.
--
-- Linha PEN-64 do ledger (`docs/roadmap-master.md`), face que a ficha `p325` não cobriu: fechar aos dois
-- predicados que ela criou o `EXECUTE` que a plataforma deu por defeito, sem lhes tirar o acesso legítimo.
--
-- O que foi medido depois da aplicação da p325, lido do catálogo e não lembrado:
--   * a leitura das duas ACL na corrida de sessão `qr-acl-dos-predicados-sm150g.mjs` (registo
--     `p331-acl-sm150h-stdout.txt`) devolve para as duas funções
--     `{=X/postgres,postgres=X/postgres,anon=X/postgres,authenticated=X/postgres,service_role=X/postgres}`, ou
--     seja: `anon` e `PUBLIC` podem chamar os dois predicados hoje;
--   * a causa são duas camadas, não uma frase esquecida: a entrada `=X/postgres` é o `EXECUTE` implícito que o
--     PostgreSQL dá a `PUBLIC` em função nova, e os `anon=X` vêm das linhas de `pg_default_acl` que a plataforma
--     instala para `postgres` em objeto `f` (as mesmas linhas do mesmo registo: `postgres f
--     {postgres=X/postgres,anon=X/postgres,authenticated=X/postgres,service_role=X/postgres}`). A p325 não
--     escreveu nenhum grant para `anon`: foi o defeito da base que lho deu;
--   * o molde da casa para um predicado de RLS é o que a função já existente `is_gatekeeper` mostra no mesmo
--     registo: `{postgres=X/postgres,authenticated=X/postgres,service_role=X/postgres}` - sem `anon`, sem
--     `PUBLIC`. É esse o alvo desta página.
--
-- Por que só estes dois nomes e não os outros que a varredura achou abertos: o censo com classificador julgado
-- (`qr-censo-de-acls-da-familia-sm150k.mjs`, registo de sessão `p331-censo-acl-sm150k-stdout.txt`) mede `182` funções
-- da família `bfr%` ou `%gate%`, das quais `5` tem EXECUTE de `anon` ou de `PUBLIC`. Além das duas desta ficha, são
-- `bfr_audit_school_access_grant`, `bfr_assert_school_scope` e `bfr_current_principal_claims` - três funções
-- anteriores à PEN-64, nenhuma delas objeto desta ficha. Ficam registadas como achado, com o custo de cada uma a
-- pedir OK próprio; alargar o predicado a elas seria a mesma régua a julgar duas classes de objeto.
--
-- Esta página não retira nada a `postgres` nem a `service_role`: os papéis de administração chamam os predicados
-- pelas ferramentas da casa, e tirá-los seria remover permissões existentes - proibido pelo brief. Também não toca
-- nas políticas, nos corpos das funções nem nos graus de mesa: `REVOKE` de função não move uma linha.
--
-- Apply exige OK literal do dono nomeando esta peça. A peça de aplicação é o `scripts/p331-pen64-porteiro-leitura-aplica.mjs`
-- nos modos `--preflight-grau`, `--fechar-grau`, `--conferir-grau`, com a reversão em
-- `scripts/p332-pen64-fechar-execute-anon-public-restauracao.sql`.
--
-- MEDIDA: funcoes_julgadas=2 graus_retirados=2 graus_dados=0 politicas_tocadas=0 linhas_movidas=0
-- NOMES: funcoes=bfr_gate_registered_student,bfr_gate_registered_class graus=anon,PUBLIC
BEGIN;
SET LOCAL statement_timeout = '120s';
SET LOCAL lock_timeout = '10s';

REVOKE EXECUTE ON FUNCTION public.bfr_gate_registered_student(uuid) FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.bfr_gate_registered_class(uuid) FROM PUBLIC, anon;

NOTIFY pgrst, 'reload schema';

COMMIT;

-- O que esta página faz e se mede no pré-voo e na conferência da p331:
--   * as duas ACL passam a ter exatamente o molde da casa: `authenticated`, `postgres` e `service_role` ficam,
--     `anon` e `PUBLIC` saem;
--   * o Porteiro continua a poder chamar os predicados pela via que a p325 abriu, porque o `EXECUTE` de
--     `authenticated` não é tocado;
--   * nenhuma linha se move: `REVOKE` de função é catálogo, e as políticas da p325 ficam como estão.

-- O que esta página NÃO faz, de propósito:
--   * não fecha as outras três funções abertas que a varredura achou, nenhuma delas objeto da PEN-64;
--   * não retira `EXECUTE` a `postgres` nem a `service_role`, e não altera `pg_default_acl` - mexer no defeito da
--     base atingiria toda função criada depois, o que é outra peça e outro OK;
--   * não cria, altera nem apaga políticas ou corpos de função;
--   * não aplica: é uma ficha.
