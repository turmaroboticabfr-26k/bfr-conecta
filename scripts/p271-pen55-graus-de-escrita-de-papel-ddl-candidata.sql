-- P271-PEN-55 — CANDIDATA, NÃO APLICADA.
--
-- Linha PEN-55 do ledger (`docs/roadmap-master.md`): a conta autenticada pode escrever o próprio cargo. A medição
-- está em `evidence/p270-pen55-escalada-do-papel-sm141b.json` (8 613 B, produzida por `scripts/p270-pen55-escalada-do-papel.mjs`,
-- 20 190 B, emissor `0ec3d75436e4b979839177a30e02c3e3`), veredicto `P270_ESCALADA_MEDIDA 7/0`, e diz o seguinte,
-- lido do catálogo e não lembrado:
--   * `authenticated` tem UPDATE à mesa `public.profiles` inteira, o que vale por todas as 9 colunas, e 0 colunas
--     com grau próprio (`graus_de_coluna` = 9 × `herda_da_mesa`);
--   * as duas políticas de escrita (`profiles_staff_update`, verificação `is_developer()`; `profiles_update_self`,
--     verificação `id = auth.uid()`) prendem **quem** escreve e **em que linha**, e nenhuma delas prende **o valor**
--     da coluna `role`, pelo que o dono da conta escreve `role='developer'` em si mesmo pela REST;
--   * 0 gatilhos não internos na mesa, e a única restrição que cita a coluna (`profiles_role_allowed`, 442 B,
--     digesto `82d7eeef1bc25ed4f2e1971fbc443d60`) classifica-se como `so_limita_valores`: enumera os 15 cargos
--     possíveis e não pergunta a ninguém se podia escrevê-los;
--   * `authenticated` não salta o RLS (`rolbypassrls=false`), logo a política é a única trava que há e ela é cega
--     ao valor.
-- Todas as verificações de autoridade que existem vivem dentro de três rotas (`choose_initial_role`,
-- `complete_family_registration`, `set_profile_role`), e a REST direta não passa por nenhuma delas.
--
-- Esta página tira o grau de escrita das quatro colunas que definem *quem a conta é* e devolve, por coluna, o grau
-- nas cinco que o aplicativo escreve de facto. Não cria nomes, não altera políticas, não mexe no enum.
--
-- Antes de aplicar: `scripts/p271-pen55-graus-de-escrita-de-papel-preflight.mjs` (modo `--candidata`, só leitura).
-- Ele relê as oito cifras da linha MEDIDA contra o catálogo vivo e contra o feixe servido e RECUSA a candidata se
-- alguma divergir; em modo `--reversao` julga o estado depois de aplicada.
-- Reversão: `scripts/p271-pen55-graus-de-escrita-de-papel-ddl-reversao.sql`, que repõe o UPDATE à mesa inteira tal
-- como está agora (o grau de mesa medido, não uma lista de colunas reconstruída).
--
-- MEDIDA: colunas_da_mesa=9 colunas_travadas=4 colunas_concedidas=5 politicas_de_escrita=2 escritas_no_feixe=4 chamadas_de_set_profile_role_no_feixe=2 papeis_que_saltam_o_rls=2 papeis_com_graus_na_mesa=4
-- NOMES: travadas=id,role,email,created_at concedidas=birth_date,display_name_custom,full_name,phone,photo_path politicas=profiles_staff_update,profiles_update_self saltadores=postgres,service_role
BEGIN;
SET LOCAL statement_timeout = '120s';
SET LOCAL lock_timeout = '10s';

-- (1) retira o grau de mesa: enquanto ele existir, qualquer GRANT de coluna é redundante e o REVOKE de coluna não
--     tem efeito nenhum — é por isto que a página faz primeiro a retirada global e só depois a concessão por coluna.
REVOKE UPDATE ON public.profiles FROM authenticated;

-- (2) devolve, coluna a coluna, o que as escritas medidas do feixe usam. A ordem é alfabética para o texto ser
--     comparável byte a byte entre corridas; nenhuma coluna fora desta lista passa a ser escritável.
GRANT UPDATE (birth_date, display_name_custom, full_name, phone, photo_path) ON public.profiles TO authenticated;

COMMENT ON COLUMN public.profiles.role
  IS 'PEN-55: sem grau de UPDATE para authenticated. Muda-se de cargo por set_profile_role (SECURITY DEFINER, dono postgres, confere is_developer) e nao pela REST direta.';

COMMENT ON COLUMN public.profiles.email
  IS 'PEN-55: sem grau de UPDATE para authenticated; o correo de acesso e do fornecedor de identidade, nao da conta.';

COMMENT ON COLUMN public.profiles.id
  IS 'PEN-55: sem grau de UPDATE para authenticated; a chave e o sujeito do token, escreve-la e trocar de pessoa.';

COMMENT ON COLUMN public.profiles.created_at
  IS 'PEN-55: sem grau de UPDATE para authenticated; o carimbo de nascimento e prova de auditoria, nao dado do utilizador.';

NOTIFY pgrst, 'reload schema';

COMMIT;

-- O que esta pagina faz e mede-se no preflight, nao aqui:
--   * `id`, `role`, `email`, `created_at` deixam de ser escritáveis por `authenticated` — é o fim da escalada
--     self-service medida pelo p270, e a coluna `role` é justamente a que as 4 políticas de leitura e o painel de
--     autorizações da PEN-53 usam como autoridade;
--   * `birth_date`, `display_name_custom`, `full_name`, `phone`, `photo_path` continuam escritáveis: as 4 chamadas
--     de escrita medidas no feixe do repo (`app/index.html`, 3 539 737 B, digesto `576b73916c57098740a5e0acccda972d`)
--     usam `display_name_custom` (1), `photo_path` (2) e, na quarta, o par `role` + `full_name` montado
--     dinamicamente. As 3 colunas próprias do utilizador ficam portanto abertas, e o `role` fechado. O feixe servido
--     hoje é outro corpo (`evidence/p206-activos-do-ar-por-http-sm115a.json`: 3 604 277 B, `901119c038e8aaba…`, a
--     v148): o que esta ficha apanha é o fonte do repo, e o pré-voo confere as janelas por digesto do texto lido do
--     ficheiro, nunca por deslocamento lembrado.
--
-- O que esta pagina NÃO faz, de propósito:
--   * não muda nenhuma política: `profiles_staff_update` (verificação `is_developer()`) e `profiles_update_self`
--     (verificação `id = auth.uid()`) ficam como estão, byte a byte. A página mexe no grau, não na regra de linha;
--   * não toca nos graus de `INSERT` e `DELETE` de `authenticated` na mesa, que o catálogo mede como existentes.
--     Ficam, e por um motivo medido: 0 políticas de inserção e 0 de remoção na mesa, pelo que hoje esses graus não
--     têm porta nenhuma — o RLS rebate-os. Fechá-los também é verdade, mas não é o buraco da PEN-55, e §14 pede o
--     menor raço possível; fica linha própria no ledger se o dono preferir a mesa só com SELECT+UPDATE por coluna;
--   * não fecha a escrita de `full_name` de outra pessoa: a chamada do feixe no deslocamento 1 126 510 (lido pelo
--     preflight, agulha de ocorrencia unica) monta `{ role: 'gatekeeper' }` e acrescenta `full_name` para o perfil
--     **de outrem**, e só funciona hoje porque a política de mesa deixa passar quem é `developer`. Retirado o
--     `role`, essa mesma chamada passa a escrever o nome alheio e a falhar no cargo — o estado visível é o texto já
--     servido «Autorização salva, mas a função da conta não foi atualizada.» A peça que fecha isto é do feixe, não
--     do banco: os dois fluxos vizinhos, nos deslocamentos 1 090 651 e 1 093 427 dos mesmos registos, já chamam
--     `set_profile_role(target_profile_id, target_role, target_full_name)` e a rota existe no catálogo com os três
--     argumentos, SECURITY DEFINER e dono `postgres`; trocar a chamada direta pela rota é uma linha de JavaScript e
--     pertence à candidata publicada que trouxer o painel da PEN-53;
--   * não altera `relforcerowsecurity` (falso) nem o `search_path` de seja o que for;
--   * não aplica nada: esta é uma ficha. O `role` de `authenticated` volta a ser escritável até correr o aplicador,
--     e o aplicador só corre com o OK literal do dono nomeando esta peça por caminho.
