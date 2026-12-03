-- P289-PEN-59 — REVERSÃO da face A (revogação). NÃO APLICADA, e nunca usada sem o OK literal do dono.
--
-- Devolve a linha `8b075951-64ae-4ac7-b6f8-32bcd593df67` ao estado medido em
-- `evidence/p288-censo-das-linhas-do-fixture-sm171d.json` (`banco.concessoes_do_alvo[0]`, `status='ativo'`):
-- `status='ativo'`, `revoked_at=NULL`, `revoked_by=NULL`. As três outras colunas da linha (`profile_id`,
-- `municipality_id`, `municipal_role`) não são nomeadas aqui porque esta página nunca as escreveu.
--
-- O que a reversão NÃO desfaz, e isso é medida e não escolha de estilo: o histórico é append-only por construção
-- (PEN-56). Cada volta escreve uma linha nova com `operacao='update'` e `anterior_hash` encadeado, e nenhuma
-- política de `DELETE` existe sobre `public.bfr_municipal_grant_history` para papel nenhum
-- (`politicas_de_apagar_o_historico = []`, lido do catálogo na mesma corrida sm171d). Depois de aplicar a
-- candidata e esta reversão, a mesa das concessões volta ao byte a que estava, mas o histórico fica com
-- `insert` + `update` + `update` em seqs sucessivos. Uma reversão que apagasse o rasto não existe neste esquema, e
-- é por isso que a face A (mudar estado) e não a face B (apagar linha) é a que o desenho já sustenta.
--
-- Pré-voo desta página: `scripts/p291-pen59-limpeza-preflight.mjs --reversao p289` (só leitura; julga o estado
-- depois das duas voltas e nomeia a divergência, com o vermelho de cadeia preserved por nome de corrida).
--
-- MEDIDA: linhas_alvo=1 colunas_escritas=3 linhas_de_historico_acrescentadas_por_volta=1 politicas_de_apagar_o_historico=0
-- NOMES: alvo=bfr_municipal_access_grants::8b075951 colunas=status,revoked_at,revoked_by
BEGIN;
SET LOCAL statement_timeout = '120s';
SET LOCAL lock_timeout = '10s';

-- (1) guarda: só reverte uma linha que esteja no estado que a candidata produz. Se a candidata não correu, ou se
--     alguém mexeu na linha entretanto, a transacção aborta com contagem e nenhuma escrita chega ao disco.
DO $$
DECLARE v_n int;
BEGIN
  SELECT count(*) INTO v_n
    FROM public.bfr_municipal_access_grants
   WHERE id = '8b075951-64ae-4ac7-b6f8-32bcd593df67'::uuid
     AND status = 'revogado'
     AND revoked_at IS NOT NULL
     AND revoked_by IS NOT NULL;
  IF v_n <> 1 THEN
    RAISE EXCEPTION 'PEN-59/p289-reversao: nenhuma linha no estado produzido pela candidata (linhas=%), nada e escrito', v_n;
  END IF;
END $$;

-- (2) volta ao estado medido, pela mesma chave primária e pelo mesmo predicado apertado da candidata.
UPDATE public.bfr_municipal_access_grants
   SET status = 'ativo',
       revoked_at = NULL,
       revoked_by = NULL
 WHERE id = '8b075951-64ae-4ac7-b6f8-32bcd593df67'::uuid
   AND status = 'revogado';

NOTIFY pgrst, 'reload schema';

COMMIT;

-- Nota de quadro: `granted_at` fica como a candidata o deixou? Não — a candidata nunca escreveu `granted_at`, por
-- isso ele continua `2026-12-02 19:23:14.048+00`, o valor lido do snapshot sm171d. O que muda com qualquer volta é
-- `revoked_*` e o crescimento do histórico; nada mais.
