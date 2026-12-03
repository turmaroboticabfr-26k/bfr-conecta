-- P289-PEN-59 — CANDIDATA, NÃO APLICADA.  (face A: REVOGAÇÃO — retira o acesso, apaga zero linhas)
--
-- Linha PEN-59 do ledger (`docs/roadmap-master.md`). A ordem de correção do dono pede a remoção «dos registros
-- temporários de teste criados indevidamente, depois de verificar que não são dados legítimos de usuários», e a
-- verificação é medição: `scripts/p288-pen59-censo-das-linhas-do-fixture.mjs`, corrida `sm171d`
-- (`evidence/p288-censo-das-linhas-do-fixture-sm171d.json`, 12/1, 18 leituras, 0 escritas; emissor 34 126 B,
-- `b66f621f6ba18c1f741b5a289f55d4ee`), mede o alvo por linha e o que cada vínculo arrasta:
--   * `public.bfr_municipal_access_grants` tem 1 linha neste instante e ela É a linha do fixture:
--     `status='ativo'` (`count=1`), `municipal_role='equipe_administrativa'` (`count=1`),
--     `id=8b075951-64ae-4ac7-b6f8-32bcd593df67`, `municipality_id=ef4647c2-80a8-466a-810d-2a1579c20a95`,
--     `profile_id=ef318170-22ab-463d-a14b-0271fcebf335`, `granted_by=4236bf9a-ca99-4fed-b862-1d73912c3784`;
--   * o município é o marcado pelo produtor `scripts/p286-censo-das-opcoes-no-ar-e-das-linhas-vivas.mjs`:
--     `name='Sao Paulo (SM8 fixture — apagar)'` com 2 ocorrências do marcador e `escolas=0`, contra o legítimo
--     `cde2740e-9f09-45a5-9cd6-6ee3d6b17268` = `São Paulo` (`escolas=4`, `concessoes=0`, 0 ocorrências do marcador);
--   * os vínculos que apontam para o município medem-se dois, um por classe: `bfr_municipal_access_grants_municipality_id_fkey`
--     (`deltype='c'` → cascata, 1 linha que aponta) e `schools_municipality_id_fkey` (`deltype='a'` → bloqueia,
--     0 linhas) — por isso esta página, que não apaga o município, não toca nenhuma outra linha;
--   * `revoked_by` e `granted_by` têm FK para `profiles(id)` SEM cascata, e `revoked_by` é anulável: a revogação é
--     o caminho que o esquema já modela (a política `bfr_municipal_grants_revoke` é um UPDATE para `authenticated`).
--
-- Esta página muda o `status` dessa única linha para `revogado`, com `revoked_at` e `revoked_by`. Não apaga nada,
-- não cria cargo, não cria categoria de usuário, não remove município, não toca em `profiles`, não altera
-- políticas, graus nem gatilhos.
--
-- Antes de aplicar: `scripts/p291-pen59-limpeza-preflight.mjs --candidata p289` (só leitura). Ele relê o catálogo,
-- confere as cifras acima contra o estado vivo e RECUSA a página se alguma divergir.
-- Reversão: `scripts/p289-pen59-revogacao-da-concessao-do-fixture-dml-reversao.sql`.
--
-- Custo sobre pessoas, e ele tem de estar na ficha: a conta do `profile_id` acima não é uma conta de teste mintada
-- por esta auditoria. Lida de `public.profiles` no mesmo instante do censo, ela é o perfil `ef318170-…` de papel
-- `aee`, criado em 2026-09-09, e quem lhe concedeu o acesso municipal foi o perfil `4236bf9a-…` de papel
-- `developer` em 2026-12-02 19:23:14 UTC — ou seja, a *concessão* é que é artefacto desta campanha, a *conta* não
-- é. Esta página nunca escreve em `profiles` (0 linhas tocadas); o que ela faz é tirar de volta o acesso que a
-- própria campanha deu, e é por isso que a face certa é a revogação registada, e não o apagamento.
--
-- MEDIDA: linhas_alvo=1 unidades_fora_do_alvo=0 vinculos_do_municipio=2 cascata=1 linhas_apontando_bloqueiam=0 escolas_do_fixture=0 gatilhos_de_escrever=3 linhas_no_historico=1 contas_no_alvo=0 contas_afectadas=1
-- NOMES: alvo=bfr_municipal_access_grants::8b075951 papel_que_escreve=authenticated politica_de_update=bfr_municipal_grants_revoke gatilho_que_registra=bfr_trg_municipal_grant_history conta_afectada=profiles::ef318170
BEGIN;
SET LOCAL statement_timeout = '120s';
SET LOCAL lock_timeout = '10s';

-- (1) guarda: a página só escreve se a linha estiver exactamente como foi medida. Um `UPDATE` que não apanhasse a
--     linha ficaria mudo (0 linhas, 0 erro), e o histórico não registaria nada — a contagem é verificada antes, e a
--     transacção é abortada com `RAISE EXCEPTION` se o estado vivo divergiu do registo citado acima.
DO $$
DECLARE v_n int;
BEGIN
  SELECT count(*) INTO v_n
    FROM public.bfr_municipal_access_grants
   WHERE id = '8b075951-64ae-4ac7-b6f8-32bcd593df67'::uuid
     AND municipality_id = 'ef4647c2-80a8-466a-810d-2a1579c20a95'::uuid
     AND municipal_role = 'equipe_administrativa'
     AND status = 'ativo';
  IF v_n <> 1 THEN
    RAISE EXCEPTION 'PEN-59/p289: o estado vivo nao e o medido em sm171d (linhas=%), nada e escrito', v_n;
  END IF;
END $$;

-- (2) a revogação, por chave primária, com o predicado a repetir o que o censo mediu (a cláusula não se alarga:
--     `id` é único por `bfr_municipal_access_grants_pkey` e as três condições seguintes são todas verdadeiras
--     apenas para essa linha). `revoked_by = granted_by` usa um perfil já existente e medido — não inventa uuid.
UPDATE public.bfr_municipal_access_grants
   SET status = 'revogado',
       revoked_at = now(),
       revoked_by = granted_by
 WHERE id = '8b075951-64ae-4ac7-b6f8-32bcd593df67'::uuid
   AND municipality_id = 'ef4647c2-80a8-466a-810d-2a1579c20a95'::uuid
   AND municipal_role = 'equipe_administrativa'
   AND status = 'ativo';

-- (3) o efeito sobre a porta municipal não é desta página: o acesso é decidido pela leitura da concessão com
--     `status='ativo'`, por isso a linha revogada deixa de a dar. Isso prova-se em leitura com a conta autenticada
--     do `profile_id` acima (penca #535), não aqui.

NOTIFY pgrst, 'reload schema';

COMMIT;

-- O que esta página faz, e mede-se no pré-voo e não aqui:
--   * 1 linha muda de `status`: `ativo` → `revogado`, com `revoked_at` e `revoked_by` preenchidos;
--   * o gatilho `bfr_trg_municipal_grant_history` (AFTER ROW, UPDATE) acrescenta 1 linha ao histórico com
--     `operacao='update'`, `anterior_hash` = o `registro_hash` da última linha e `mudou_papel = current_user`; é o
--     requisito «Registrar concessões, alterações e revogações de autorização» da ordem de correção, cumprido pela
--     mesa que a PEN-56 criou;
--   * 0 linhas apagadas, 0 municípios tocados, 0 `profiles` tocados, 0 escolas tocadas.
--
-- O que esta página NÃO faz, de propósito:
--   * não apaga a linha: o censo sm171d deixa escrita a face vermelha
--     `nenhum_gatilho_de_apagamento_escreve_linha_fora_do_snapshot` porque o `DELETE` da concessão acrescenta ao
--     histórico uma linha que nenhuma política de `DELETE` permite remover (`politicas_de_apagar_o_historico = []`)
--     — a apagadura não é reversível por página nenhuma, e a face que apaga é `scripts/p290-...-candidata.sql`;
--   * não remove o município do fixture: fica a linha `ef4647c2-…` com o marcador, que é o que a cara da interface
--     (o seletor do feixe servido) ainda oferece; a correção das opções é produto do derivador C-T6, não desta;
--   * não cria nem altera cargos, categorias ou perfis: `municipal_role` fica `equipe_administrativa`, e os 15
--     cargos originais do UNIESCO não passam por esta mesa;
--   * não aplica nada: esta é uma ficha. O `status` continua `ativo` até correr um aplicador, e o aplicador só corre
--     com o OK literal do dono nomeando este caminho — DML, DELETE, publicação, mint, rotação e push não têm OK.
