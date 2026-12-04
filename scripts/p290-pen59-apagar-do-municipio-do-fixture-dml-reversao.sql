-- P290-PEN-59 — REVERSÃO da face B (apagamento). NÃO APLICADA, e nunca usada sem o OK literal do dono.
--
-- Repõe, byte a byte, as duas linhas que a p290 remove, com os valores integrais medidos no snapshot tirado FORA
-- do repo pela corrida `sm192a` do censo:
--   * `p288-snapshot-das-linhas-do-fixture-sm192a.json` (1 918 B, `aa0ff45f01a823c4381fbf4589185f5a`, caminho
--     registrado em `evidence/p288-censo-das-linhas-do-fixture-sm192a.json` → `snapshot_fora_do_repo`);
--   * `public.bfr_municipalities`: `id=ef4647c2-80a8-466a-810d-2a1579c20a95`,
--     `name='Sao Paulo (SM8 fixture — apagar)'`, `uf='SP'`, `created_at='2026-11-18 04:31:09.323427+00'`;
--   * `public.bfr_municipal_access_grants`: `id=8b075951-64ae-4ac7-b6f8-32bcd593df67`,
--     `profile_id=ef318170-22ab-463d-a14b-0271fcebf335`, `municipality_id=ef4647c2-…`,
--     `municipal_role='equipe_administrativa'`, `granted_by=4236bf9a-ca99-4fed-b862-1d73912c3784`,
--     `granted_at='2026-12-02 19:23:14.048+00'`, `status='revogado'`,
--     `revoked_by=4236bf9a-ca99-4fed-b862-1d73912c3784`, `revoked_at='2026-12-03 23:35:20.78844+00'`.
--
-- O que esta página repõe é o estado DEPOIS da face A, e não o estado original do fixture. A face A (`p289`) foi
-- aplicada a 03/12, e são três os valores que mudaram desde a primeira versão desta reversão: `status` passou de
-- `ativo` para `revogado`, `revoked_by` de nulo para `4236bf9a-…` e `revoked_at` de nulo para a data da revogação.
-- A fonte deles é o registo de conferência da própria face A —
-- `evidence/p303-pen59-face-a-conferencia-20261203T234234Z.json` → `estado_depois`, cujo `retrato` nomeia as nove
-- colunas da concessão — e o histórico corrobora o instante na linha `seq=2` do snapshot (`operacao='update'`,
-- `mudou_em='2026-12-03 23:35:20.78844+00'`, `registro_hash` `ee1214f17db4e8d15c02d469e645f10697678a208c7efe56b53883495dfe262e`).
-- Isto não é estilo: a versão anterior desta página, que declarava `ativo` e os dois nulos, rebateu
-- VERMELHO em `a_reversao_repoe_os_valores_lidos` na corrida `sm193b` com as três divergências nomeadas, e aplicá-la
-- depois de um apagamento teria desfeito, linha a linha, a revogação que o dono autorizou.
--
-- Esta reversão NÃO é uma volta atrás do estado: é uma re-inserção de dados. O que fica diferente, e isto é
-- consequência medida e não estilo:
--   * o histórico cresce outra vez, mas de uma linha e não de duas: o gatilho `bfr_trg_municipal_grant_history` é
--     AFTER ROW de INSERT/UPDATE/DELETE e existe só sobre `public.bfr_municipal_access_grants` — os três gatilhos
--     medidos no catálogo têm essa mesa, e `public.bfr_municipalities` não tem nenhum. Das duas linhas repostas,
--     portanto, só a da concessão acrescenta uma linha `operacao='insert'`. O registo fica com as linhas que já
--     tinha, mais `delete` (o da candidata) e `insert` (o desta página), em seqs sucessivos, e nenhuma delas é
--     removível (`politicas_de_apagar_o_historico = []`);
--   * `seq` do histórico é `bigint GENERATED ALWAYS AS IDENTITY` (lido em
--     `scripts/p278-pen56-historico-de-concessoes-ddl-candidata.sql`, e a sequência `bfr_municipal_grant_history_seq_seq`
--     existe no catálogo): os números novos nunca repetem os velhos, e a sequência não anda para trás;
--   * `updated_at` e `code_ibge` do município não estão no snapshot de `sm192a`: os valores desta página
--     (`updated_at='2026-11-18 04:31:09.323427+00'`, igual ao `created_at` medido, e `code_ibge=NULL`) vêm da
--     leitura viva que o pré-voo `scripts/p291-pen59-limpeza-preflight.mjs` registra em
--     `evidence/p291-pen59-limpeza-preflight-*.json` → `banco.municipios`, onde a linha `ef4647c2` traz
--     `code_ibge="null"` e `igual_a_updated_at=true`; é essa corrida que a régua
--     `a_reversao_repoe_os_valores_lidos` confere coluna a coluna. Uma cópia desta página para outro momento tem de
--     recorrer o pré-voo primeiro, e não assumir as datas;
--   * as duas colunas anuláveis da concessão (`revoked_by`, `revoked_at`) também não estão no snapshot, e são os
--     dois uuid e datas do `estado_depois` citado acima — medidos, não deduzidos do `granted_by`.
--
-- Pré-voo desta página: `scripts/p291-pen59-limpeza-preflight.mjs --reversao p290` (só leitura).
--
-- Correções registadas, nesta ordem e com a volta que as achou:
--   * esta página declarava `linhas_de_historico_acrescentadas=2`, contados das duas linhas repostas. A régua viva
--     do pré-voo conta escritas cuja mesa tem gatilho AFTER ROW e deu `1`; o catálogo foi lido e mostra os
--     três gatilhos na mesma mesa, pelo que o `2` era contagem de linhas escritas, não de linhas de histórico;
--   * o parágrafo acima apontava para um campo `linhas_completas` do registo do pré-voo, que a peça não emite: as
--     colunas fora do snapshot lê-se em `banco.municipios` (município) e no `estado_depois` do registo da face A
--     (concessão). Nome de campo lembrado não é campo do artefacto;
--   * os três valores da concessão estavam no estado anterior à face A, como acima.
--
-- MEDIDA: linhas_postas=2 colunas_postas=15 colunas_cobertas_pelo_snapshot=11 colunas_cobertas_pela_leitura_viva=4 linhas_de_historico_acrescentadas=1 sequencia_nao_repete_seq=true
-- NOMES: postos=bfr_municipalities::ef4647c2,bfr_municipal_access_grants::8b075951 colunas_fora_do_snapshot=bfr_municipalities.code_ibge,bfr_municipalities.updated_at,bfr_municipal_access_grants.revoked_at,bfr_municipal_access_grants.revoked_by
BEGIN;
SET LOCAL statement_timeout = '120s';
SET LOCAL lock_timeout = '10s';

-- (1) guarda: só repõe se as linhas NÃO estiverem lá — para a página não criar uma segunda linha duplicada nem
--     falhar em silêncio contra a chave primária.
DO $$
DECLARE v_m int; v_g int;
BEGIN
  SELECT count(*) INTO v_m FROM public.bfr_municipalities WHERE id = 'ef4647c2-80a8-466a-810d-2a1579c20a95'::uuid;
  SELECT count(*) INTO v_g FROM public.bfr_municipal_access_grants WHERE id = '8b075951-64ae-4ac7-b6f8-32bcd593df67'::uuid;
  IF v_m <> 0 OR v_g <> 0 THEN
    RAISE EXCEPTION 'PEN-59/p290-reversao: as linhas ainda estao na base (municipio=% concessao=%), nada e escrito', v_m, v_g;
  END IF;
END $$;

-- (2) o município primeiro, porque a concessão tem FK para ele (`bfr_municipal_access_grants_municipality_id_fkey`).
INSERT INTO public.bfr_municipalities (id, name, uf, code_ibge, created_at, updated_at)
VALUES ('ef4647c2-80a8-466a-810d-2a1579c20a95'::uuid,
        'Sao Paulo (SM8 fixture — apagar)',
        'SP',
        NULL,
        '2026-11-18 04:31:09.323427+00'::timestamptz,
        '2026-11-18 04:31:09.323427+00'::timestamptz);

-- (3) a concessão volta no estado medido depois da face A (`status='revogado'`, os dois `revoked_*` preenchidos),
--     com as duas datas originais e os dois uuid de perfil lidos do snapshot e do `estado_depois` — nenhuma coluna
--     é inventada.
INSERT INTO public.bfr_municipal_access_grants
       (id, profile_id, municipality_id, municipal_role, granted_by, granted_at, revoked_by, revoked_at, status)
VALUES ('8b075951-64ae-4ac7-b6f8-32bcd593df67'::uuid,
        'ef318170-22ab-463d-a14b-0271fcebf335'::uuid,
        'ef4647c2-80a8-466a-810d-2a1579c20a95'::uuid,
        'equipe_administrativa',
        '4236bf9a-ca99-4fed-b862-1d73912c3784'::uuid,
        '2026-12-02 19:23:14.048+00'::timestamptz,
        '4236bf9a-ca99-4fed-b862-1d73912c3784'::uuid,
        '2026-12-03 23:35:20.78844+00'::timestamptz,
        'revogado');

NOTIFY pgrst, 'reload schema';

COMMIT;

-- O que esta página NÃO faz, de propósito:
--   * não devolve o estado anterior à face A: quem quiser a concessão `ativo` outra vez está a pedir a reversão da
--     `p289`, que tem frase própria e nunca foi usada;
--   * não apaga nada: não há `DELETE` aqui, e as linhas de histórico que a candidata acrescenta ficam;
--   * não apaga contas, perfis, escolas ou dados escolares: o alvo são as mesmas 2 linhas da candidata.
