-- P290-PEN-59 — CANDIDATA, NÃO APLICADA.  (face B: APAGAMENTO — remove 2 linhas e escreve 1 linha irreversível)
--
-- Esta é a face que a ordem de correção do dono nomeia com a palavra «remover». Está escrita, medida e recusada por
-- si mesma em dois pontos, e é por isso que ela fica como ficha separada da p289 e não substitui a revogação:
--
--   1. RLS: o censo `evidence/p288-censo-das-linhas-do-fixture-sm192a.json` (`banco.politicas`, 8 políticas
--      lidas de `pg_policies`) não tem NENHUMA política de `DELETE` sobre nenhuma das três mesas — as da mesa das
--      concessões são INSERT/SELECT/UPDATE (`bfr_municipal_grants_grant`, `bfr_municipal_grants_self_read`,
--      `bfr_municipal_grants_revoke`) e as do município são INSERT/SELECT/UPDATE. Corrida como `authenticated`,
--      esta página apaga 0 linhas sem erro. Só os papéis que saltam o RLS escrevem aqui, e o par medido é
--      `postgres,service_role` (`saltadores_de_rls = 2`, lido de
--      `evidence/p268-pen53-superficie-de-escrita-sm140f.json`); o censo global de `pg_roles.rolbypassrls` neste
--      cluster dá 5 papéis e não é o que esta cifra nomeia — a diferença é o predicado (graus sobre a mesa). Ou
--      seja: a apagadura é um ato de administração, não um ato da aplicação.
--   2. Irreversibilidade: apagar a concessão faz o gatilho `bfr_trg_municipal_grant_history` acrescentar uma linha
--      `operacao='delete'` ao histórico, e essa linha não pode ser removida por política nenhuma
--      (`politicas_de_apagar_o_historico = []`). O vermelho `nenhum_gatilho_de_apagamento_escreve_linha_fora_do_snapshot`
--      da corrida `sm192a` — re-corrida a 03/12 depois da face A, com o mesmo e único vermelho — é exactamente isto:
--      nenhuma fotografia tirada antes descreve o estado depois. A reversão
--      desta página repõe as 2 linhas de dados e não repõe o rasto: o pré-voo em modo `--reversao` declara
--      `linhas_de_historico_acrescentadas` na ficha da página e `linhas_no_historico` na régua viva, e os dois
--      nunca coincidem, porque a linha `delete` fica e a sequência do `identity` não anda para trás.
--
-- Antes de aplicar: `scripts/p291-pen59-limpeza-preflight.mjs --candidata p290` (só leitura). Depois da p289, não
-- antes: o desenho de auditoria pede que a última alteração registada de uma concessão seja uma revogação, e a
-- sequência p289 → p290 deixa o histórico a dizer «concedida, revogada, apagada» em vez de «concedida, apagada».
-- Reversão: `scripts/p290-pen59-apagar-do-municipio-do-fixture-dml-reversao.sql`.
--
-- MEDIDA: linhas_alvo=2 cascata_medida=1 escolas_do_fixture=0 linhas_no_historico_antes=2 politicas_de_delete=0 saltadores_de_rls=2 contas_no_alvo=0 contas_afectadas=1 unidades_fora_do_alvo=0
-- NOMES: alvo=bfr_municipal_access_grants::8b075951,bfr_municipalities::ef4647c2 gatilho_que_escreve=bfr_trg_municipal_grant_history
BEGIN;
SET LOCAL statement_timeout = '120s';
SET LOCAL lock_timeout = '10s';

-- (1) guarda quádrupla: a página só escreve se o estado vivo for o do censo `sm192a`, o que inclui a face A já
--     aplicada — `status='revogado'` é cláusula e não prosa, pelo que a ordem «depois da p289, não antes» é
--     verificada pelo banco. Aborta se a linha do fixture mudou ou perdeu a revogação, se o município passou a ter
--     escola (o que faria o `schools_municipality_id_fkey` de `deltype='a'` bloquear o apagamento), se apareceu uma
--     segunda concessão que esta página apagasse por arrastão, ou se o histórico não tem as 2 linhas medidas.
DO $$
DECLARE v_g int; v_m int; v_e int; v_c int; v_h int;
BEGIN
  SELECT count(*) INTO v_g FROM public.bfr_municipal_access_grants
   WHERE id = '8b075951-64ae-4ac7-b6f8-32bcd593df67'::uuid
     AND municipality_id = 'ef4647c2-80a8-466a-810d-2a1579c20a95'::uuid
     AND status = 'revogado';
  SELECT count(*) INTO v_m FROM public.bfr_municipalities
   WHERE id = 'ef4647c2-80a8-466a-810d-2a1579c20a95'::uuid
     AND name = 'Sao Paulo (SM8 fixture — apagar)' AND uf = 'SP';
  SELECT count(*) INTO v_e FROM public.schools WHERE municipality_id = 'ef4647c2-80a8-466a-810d-2a1579c20a95'::uuid;
  SELECT count(*) INTO v_c FROM public.bfr_municipal_access_grants;
  SELECT count(*) INTO v_h FROM public.bfr_municipal_grant_history
   WHERE grant_id = '8b075951-64ae-4ac7-b6f8-32bcd593df67'::uuid;
  IF v_g <> 1 OR v_m <> 1 OR v_e <> 0 OR v_c <> 1 OR v_h <> 2 THEN
    RAISE EXCEPTION 'PEN-59/p290: o estado vivo nao e o medido em sm192a (concessao_revogada=% municipio=% escolas=% concessoes_na_mesa=% linhas_no_historico=%), nada e escrito',
      v_g, v_m, v_e, v_c, v_h;
  END IF;
END $$;

-- (2) apaga a concessão primeiro, por chave primária, para que o gatilho registe `operacao='delete'` com o
--     `grant_id` ainda legível na linha antiga (o corpo da função lê `OLD.*`).
DELETE FROM public.bfr_municipal_access_grants
 WHERE id = '8b075951-64ae-4ac7-b6f8-32bcd593df67'::uuid
   AND municipality_id = 'ef4647c2-80a8-466a-810d-2a1579c20a95'::uuid;

-- (3) apaga o município do fixture, só este, pelo par (chave primária, nome marcado). A cláusula nominal é
--     redundante com o uuid de propósito: se alguém copiar esta página para outro município, ela não casa.
DELETE FROM public.bfr_municipalities
 WHERE id = 'ef4647c2-80a8-466a-810d-2a1579c20a95'::uuid
   AND name = 'Sao Paulo (SM8 fixture — apagar)'
   AND uf = 'SP';

NOTIFY pgrst, 'reload schema';

COMMIT;

-- O que esta página faz, e mede-se no pré-voo e não aqui:
--   * 2 linhas saem da base: 1 município e 1 concessão; `escolas=0` apontando para ele foi verificado antes, por
--     isso nenhuma escola fica sem município e nenhum `profile` é tocado (`contas_no_alvo=0`, portão
--     `a_limpeza_nao_toca_contas_e_as_contas_tem_o_que_perder` da corrida `sm193a`, que nomeia as duas contas
--     `ef318170`/`aee` e `4236bf9a`/`developer` como anteriores à concessão e fora do alvo);
--   * 1 linha entra no histórico (`operacao='delete'`), e fica;
--   * as duas linhas de histórico do `grant` — `seq=1` (`operacao='insert'`, `registro_hash` de 64 caracteres
--     `7e7f694bd077…`) e `seq=2` (`operacao='update'`, `anterior_hash` igual ao `registro_hash` de `seq=1`,
--     `registro_hash` `ee1214f17db4…`, `mudou_em` `2026-12-03 23:35:20.78844+00`, que é a face A) — passam a
--     citar um `grant_id` que já não existe na mesa: `bfr_municipal_grant_history.grant_id` não tem FK, portanto
--     nada rebate — a cadeia continua íntegra como registo e fica muda como referência.
--
-- O que esta página NÃO faz, de propósito:
--   * não apaga contas, perfis, escolas, alunos, notas, chat ou qualquer dado escolar: o alvo são 2 linhas das
--     mesas municipais criadas para a auditoria e nomeadas pelo marcador do produtor p286;
--   * não apaga o município legítimo `cde2740e-9f09-45a5-9cd6-6ee3d6b17268` (`São Paulo`, `escolas=4`), que é o
--     único que os dados reais usam;
--   * não limpa o histórico, não desliga o gatilho, não altera políticas, graus ou `relforcerowsecurity`;
--   * não resolve a interface: as opções duplicadas do seletor vivem no feixe servido (medido em
--      `evidence/p286-censo-das-opcoes-sm167c.json`), e tirar de lá é trabalho do derivador C-T6, não desta página;
--   * não aplica nada: `DELETE` nunca teve OK literal do dono, e esta ficha não é esse OK.
