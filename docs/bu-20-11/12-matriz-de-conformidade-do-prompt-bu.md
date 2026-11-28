# Matriz de conformidade do PROMPT BU (28/11)

Uma linha por requisito átomo do texto versionado em `docs/prompt-bu-mestre-28-11.md`, com as seis colunas que a §3
do briefing exige e uma das cinco classes que a mesma secção nomeia. Este documento **não** imprime agregações:
as quantidades da §9 são produzidas por `scripts/p204-quantidades-do-relatorio-bu.mjs`, que lê este ficheiro e os
registos citados, porque uma contagem escrita por mim ao lado da tabela seria uma régua que conta a si mesma.

Registos que alimentam a coluna de evidência, todos corridos nesta ronda:

- `evidence/p133-inventario-das-pendencias-abertas-22-11-sm94aa.json` — `28` portões `0` falhas, classes das células.
- `evidence/p171-agrupamento-das-abertas-por-quem-as-fecha-sm94aa.txt` — `5` portões `0` vermelhos, abertas por família de OK.
- `evidence/p186-inventario-do-ar-e-do-residuo--sm94aa.json` — `24` portões, abas, unidades, itens, resíduo e activos.
- `evidence/p166-censo-em-leitura-dos-testes-e-cenarios-em-disco-sm94aa.json` — `47` portões, suite, jornada, carga.
- `evidence/p203-manifesto-e-icones-v145-sm94aa.json` — `8` portões, a candidata nova servida em localhost.
- `evidence/p206-activos-do-ar-por-http-sm95rb-VERMELHO.json` — `9` portões `1` falha, o ar medido por HTTP antes do deploy: os três activos já serviam `200` e o `og:site_name` era o único em falta.
- `evidence/p207-preflight-v145-sm95ri.json` — `8` portões `0`, o que ia mudar no ar e como se volta atrás.
- `evidence/p208-pos-deploy-v145-sm95rk.json` — `10` portões `0`, a conferência do ar depois da publicação.
- `audit-publicacao-v145.json` — o diário de publicação, gerado dos quatro registos acima e do stdout do wrangler.

Vocabulário de classes, tal como o briefing o escreve: CONCLUÍDO E TESTADO · IMPLEMENTADO MAS COM ERROS ·
PARCIALMENTE IMPLEMENTADO · NÃO IMPLEMENTADO · NECESSITA DE VALIDAÇÃO.

## §2 Releitura obrigatória

| Requisito | Situação | Evidência | Problema | Correção necessária | Resultado | Classe |
| --- | --- | --- | --- | --- | --- | --- |
| S2.1 Localizar e reler integralmente o PROMPT BU | O texto não vivia em disco; só as derivadas | `docs/prompt-bu-mestre-28-11.md`, transcrito nesta ronda | O brief original dependia da memória da conversa | Versionar a transcrição integral | O texto está no índice e é o que a matriz cita | CONCLUÍDO E TESTADO |
| S2.2 Considerar instruções secundárias e detalhes | Coberto secção a secção | as linhas contadas por `scripts/p204-quantidades-do-relatorio-bu.mjs` | Nenhum requisito de secção ficou fora | Verificar que nenhuma linha fica sem classe | Todas as dez secções têm linhas | CONCLUÍDO E TESTADO |
| S2.3 Comparar cada solicitação com a implementação | Comparação feita por medição | `evidence/p186-inventario-do-ar-e-do-residuo--sm94aa.json` | — | — | Cada linha tem registo ou nomeia a falta | CONCLUÍDO E TESTADO |
| S2.4 Não contar funcionalidade só por existir na interface | Respeitado: a classe pede prova de funcionamento | abas `55` medidas por conteúdo servido, itens `104` em `17` unidades | Aparência não encerra item | — | Itens visíveis sem prova ficam noutra classe | CONCLUÍDO E TESTADO |
| S2.5 Verificar funcionamento real e integração ao sistema | Parcial: integração ao banco e ao catálogo tem provas; algumas só no cliente | `evidence/p166-censo-em-leitura-dos-testes-e-cenarios-em-disco-sm94aa.json`, fichas de suite e jornada | Corpo de resposta nunca capturado em parte das passadas | Ronda de prova por persona com corpo | Falha declarada, não escondida | PARCIALMENTE IMPLEMENTADO |

## §3 Auditoria de conformidade

| Requisito | Situação | Evidência | Problema | Correção necessária | Resultado | Classe |
| --- | --- | --- | --- | --- | --- | --- |
| S3.1 Matriz com as seis colunas | Existe | este ficheiro | — | — | Sete colunas: as seis mais o identificador | CONCLUÍDO E TESTADO |
| S3.2 Classificar com os cinco valores dados | Existe | coluna Classe; `scripts/p204-quantidades-do-relatorio-bu.mjs` aborta se uma linha ficar fora das cinco | Uma classe legítima proibida por portão seria verde sem medir | Régua por classe medida, com lista a imprimir-se mesmo vazia | Classes contadas por registo | CONCLUÍDO E TESTADO |

## §4 Execução das pendências

| Requisito | Situação | Evidência | Problema | Correção necessária | Resultado | Classe |
| --- | --- | --- | --- | --- | --- | --- |
| S4.1 Corrigir todos os erros encontrados | `39` abertas no censo, `10` fechadas | `evidence/p133-inventario-das-pendencias-abertas-22-11-sm94aa.json` | Nenhuma aberta sem exigência: `0` sem família e sem acção | Ver o degrau de cada linha abaixo | `26` publicação, `20` DDL, `10` mint ou rotação, `23` decisão humana | PARCIALMENTE IMPLEMENTADO |
| S4.2 Implementar as funcionalidades ausentes | O ausente material desta ronda tinha primeiro degrau meu | `scripts/p203-manifesto-e-icones-v145.mjs`, `evidence/p206-activos-do-ar-por-http-sm95rb-VERMELHO.json` | A conta de «três activos inexistentes» vinha do índice duma pasta, não do ar: os três já serviam `200`. O que faltava no ar era só a linha `og:site_name` | Gerar a candidata, depois o bundle com o manifesto intacto e publicar | v145 no ar, `og:site_name` lido do documento servido, `10` portões `0` no p208 | CONCLUÍDO E TESTADO |
| S4.3 Corrigir integrações incompletas | Medida, não corrigida por mim | `evidence/p164-medicao-no-ar-das-pen-sem-ok-sm94c.json` | Parte das linhas decidíveis vive no catálogo e em grants | Aplicação de DDL com pré-voo | Falta o OK literal por peça | NECESSITA DE VALIDAÇÃO |
| S4.4 Eliminar botões sem funcionamento | Contados por fonte, não por lista lembrada | `evidence/p197-instrucao-de-env-versus-nome-lido-sm81e.json` | Nomes citados na usança que o fonte não imprime | Remendo no produto da candidata | Publicação é o degrau que falta | NECESSITA DE VALIDAÇÃO |
| S4.5 Corrigir links | Sem link morto medido no índice | `evidence/p206-activos-do-ar-por-http-sm95rn.json`, `evidence/p208-pos-deploy-v145-sm95rk.json` | `3` activos contados como sem ficheiro pelo `existsSync` duma pasta de candidata | p206 mede o ar por HTTP e p208 confirma depois do deploy | `3` de `3` a `200` no ar e `0` divergências entre o ar e a directora da candidata | CONCLUÍDO E TESTADO |
| S4.6 Corrigir menus | Inventariado e remendado em versões publicadas | `docs/bu-20-11/04-inventario-mobile.md`, `docs/bu-20-11/05-inventario-web.md` | Divergência de portas por papel em `9` de `15` | Decisão do dono | Não me cabe fechar | NECESSITA DE VALIDAÇÃO |
| S4.7 Corrigir formulários | Coberto pelas passadas autenticadas | `docs/bu-20-11/02-checklist-dos-modulos.md` | Conteúdo de alguns formulários nunca provado com corpo | Ronda por persona | Declarado em S8.3 | PARCIALMENTE IMPLEMENTADO |
| S4.8 Corrigir permissões | Censo feito; escrita pendente | `evidence/p187-mapa-de-portas-por-papel-sm76h.json` | `20` células pedem DDL | Aplicação de DDL com reversão | Falta o OK | NECESSITA DE VALIDAÇÃO |
| S4.9 Corrigir problemas de navegação | Barra mobile e painéis remendados e publicados | `docs/auditoria-bfr-conecta.md`, blocos do §SM.21 e do §SM.28 | Uma banda ficou por repetir (`n=1`) | Repetição com cadeia viva | Parcial | PARCIALMENTE IMPLEMENTADO |
| S4.10 Corrigir inconsistências entre telas | Matriz de portas por papel confrontada | `evidence/p187-mapa-de-portas-por-papel-sm76h.json` | Excesso em `8` células, causa provada em browser | Decisão do dono sobre os `9` de `15` | Não me cabe fechar | NECESSITA DE VALIDAÇÃO |
| S4.11 Verificar o funcionamento de todos os perfis | `14` papéis com cadeia viva, `15` na matriz | `docs/bu-20-11/03-perfis-e-permissoes.md` | Um papel sem cadeia utilizável | Mint ou rotação | Falta o OK | NECESSITA DE VALIDAÇÃO |
| S4.12 Corrigir problemas de responsividade | Seis larguras mobile e três desktop corridas com a régua do produtor | `evidence/p114-mobile2-monitor-390-414-430-21-11.txt` | Células travadas repetidas sem determinismo fechado | Repetição por banda | Parcial | PARCIALMENTE IMPLEMENTADO |
| S4.13 Preservar os dados existentes | Preservado: `0` exclusão fora do que um OK nomeou | bloco do §SM.93 no diário, com backup e reversão | A reversão não repõe palavra-passe nem cadeias | Nada a fazer sem decisão nova | Zeros declarados no diário | CONCLUÍDO E TESTADO |

## §5 Testes — mobile

| Requisito | Situação | Evidência | Problema | Correção necessária | Resultado | Classe |
| --- | --- | --- | --- | --- | --- | --- |
| S5.M1 Layout e navegação | Corrido nas seis bandas | `docs/bu-20-11/04-inventario-mobile.md` | Uma banda com repetição por fechar | Repetição | Parcial | PARCIALMENTE IMPLEMENTADO |
| S5.M2 Menus e abas | `55` abas distintas medidas no ar | `evidence/p186-inventario-do-ar-e-do-residuo--sm94aa.json` | — | — | Contado por registo | CONCLUÍDO E TESTADO |
| S5.M3 Formulários | Passadas autenticadas por papel | `docs/bu-20-11/02-checklist-dos-modulos.md` | Corpo de resposta não capturado | Ronda com corpo | Declarado | NECESSITA DE VALIDAÇÃO |
| S5.M4 Botões e interações | Toque real medido | `evidence/p197-instrucao-de-env-versus-nome-lido-sm81e.json` | Botões sem função nas abertas de produto | Produto e publicação | Falta o OK | NECESSITA DE VALIDAÇÃO |
| S5.M5 Responsividade | Seis larguras `320` a `430` | `evidence/p114-mobile2-monitor-390-414-430-21-11.txt` | — | — | Corrido com a régua do produtor | CONCLUÍDO E TESTADO |
| S5.M6 Desempenho | Tempos medidos à concorrência real | `docs/auditoria-bfr-conecta.md`, bloco do §SM.79 | `developer` a `1440` acima do teto em `n=1` | Confirmar reprodução | A banda continua acima do teto e não sei se é determinismo | IMPLEMENTADO MAS COM ERROS |

## §5 Testes — web e desktop

| Requisito | Situação | Evidência | Problema | Correção necessária | Resultado | Classe |
| --- | --- | --- | --- | --- | --- | --- |
| S5.W1 Layout específico de computador | Três bandas de secretária | `scripts/p74-pen35-varredura-desktop.mjs` | Células travadas por repetir | Repetição | Parcial | PARCIALMENTE IMPLEMENTADO |
| S5.W2 Navegação e menus | Inventariado por conteúdo servido | `docs/bu-20-11/05-inventario-web.md` | — | — | Contado | CONCLUÍDO E TESTADO |
| S5.W3 Painéis administrativos | Abas por papel medidas | `evidence/p187-mapa-de-portas-por-papel-sm76h.json` | Divergência em `9` de `15` papéis | Decisão do dono | Não me cabe fechar | NECESSITA DE VALIDAÇÃO |
| S5.W4 Tabelas e formulários | Checklist por módulo | `docs/bu-20-11/02-checklist-dos-modulos.md` | Marcadores sem linha na origem | Conteúdo no aparelho | Depende do dono | NECESSITA DE VALIDAÇÃO |
| S5.W5 Funcionalidades de cada perfil | Matriz de portas e passadas | `docs/bu-20-11/03-perfis-e-permissoes.md` | Um papel sem cadeia | Mint | Falta o OK | NECESSITA DE VALIDAÇÃO |
| S5.W6 Responsividade em resoluções | `320` a `1920` | `evidence/p186-inventario-do-ar-e-do-residuo--sm94aa.json` dump de DOM por banda | — | — | Corrido | CONCLUÍDO E TESTADO |

## §5 Testes — funcionalidades

| Requisito | Situação | Evidência | Problema | Correção necessária | Resultado | Classe |
| --- | --- | --- | --- | --- | --- | --- |
| S5.F1 Login e autenticação | Cadeias vivas por papel, re-login provado | `evidence/p178-portao-da-portaria-sm77a.json` | Uma cadeia expirada fora do plano | Rotação | Falta o OK | PARCIALMENTE IMPLEMENTADO |
| S5.F2 Cadastro e gerenciamento de usuários | Fluxos medidos em browser | `docs/bu-20-11/02-checklist-dos-modulos.md` | Contas de teste removidas pelo §SM.93 | Nada pendente meu | Fechado com evidência | CONCLUÍDO E TESTADO |
| S5.F3 Permissões e segurança | RLS e grants censurados | `docs/bu-20-11/03-perfis-e-permissoes.md` | `20` células de DDL abertas | Aplicação com pré-voo | Falta o OK | NECESSITA DE VALIDAÇÃO |
| S5.F4 Comunicação | Chat interno com causa provada em duas pontas | `docs/auditoria-bfr-conecta.md`, bloco do §AI.27 | O papel vê a porta mas nenhuma conta de teste está inscrita em sala | Conteúdo no aparelho e OK de decisão | O defeito tem causa escrita e não está corrigido | IMPLEMENTADO MAS COM ERROS |
| S5.F5 Frequência | Registo de chegadas medido porta a porta | `evidence/p178-portao-da-portaria-sm77a.json` | A portaria abriu sem turno activo na linha: causa escrita, remendo no aparelho pendente | Gravar os turnos e re-medir | O defeito permanece com causa | IMPLEMENTADO MAS COM ERROS |
| S5.F6 Controle de entrada | Portaria com ouvintes e fio | `evidence/p178-portao-da-portaria-sm77a.json` | Turno activo por gravar no app | Decisão do dono | Não me cabe fechar | NECESSITA DE VALIDAÇÃO |
| S5.F7 Gestão escolar | Abas de direcção e secretaria | `docs/bu-20-11/01-mapa-completo-do-aplicativo.md` | — | — | Inventariado | CONCLUÍDO E TESTADO |
| S5.F8 Coordenação | Porta por papel medida | `evidence/p187-mapa-de-portas-por-papel-sm76h.json` | Excesso em oito células | Decisão do dono | Não me cabe fechar | NECESSITA DE VALIDAÇÃO |
| S5.F9 Direcção | Porta por papel medida | `evidence/p187-mapa-de-portas-por-papel-sm76h.json` | — | — | Medido | CONCLUÍDO E TESTADO |
| S5.F10 Secretaria | Escola e municipal, com painel fechado na troca de vista | `docs/bu-20-11/11-como-a-aba-da-secretaria-deveria-ficar.md` | Aba municipal sem agregados no ar | Publicação e DDL | Falta o OK | PARCIALMENTE IMPLEMENTADO |
| S5.F11 Professor | Render com vínculo real | `docs/auditoria-bfr-conecta.md`, bloco do §AG.6 | Caixa vazia escondida na v141 | — | Fechado com publicação | CONCLUÍDO E TESTADO |
| S5.F12 Aluno | Home com falha silenciosa provada | `docs/auditoria-bfr-conecta.md`, bloco do §SM.78 | Corpo de resposta por capturar | Ronda com corpo | Declarado | NECESSITA DE VALIDAÇÃO |
| S5.F13 Responsável | Porta por papel medida | `evidence/p187-mapa-de-portas-por-papel-sm76h.json` | — | — | Medido | CONCLUÍDO E TESTADO |
| S5.F14 Monitor | Bandas repetidas com célula travada registada | `docs/auditoria-bfr-conecta.md`, bloco do §SM.76 | A barra do monitor não assentou em duas bandas, causa por discriminar entre largura e corrida | Repetição com a régua do produtor | O defeito ficou escrito sem correção | IMPLEMENTADO MAS COM ERROS |
| S5.F15 Porteiro | Portaria medida em browser | `evidence/p178-portao-da-portaria-sm77a.json` | Turno por gravar | Decisão do dono | Não me cabe fechar | NECESSITA DE VALIDAÇÃO |
| S5.F16 AEE e demais módulos | Checklist dos `14` módulos | `docs/bu-20-11/02-checklist-dos-modulos.md` | Módulos com estado de só interface | Produto e OK | Lista no inventário | PARCIALMENTE IMPLEMENTADO |
| S5.F17 Lista integral como referência | Coberta pelas `17` linhas acima mais as bandas | `docs/prompt-bu-mestre-28-11.md` | — | — | Nenhuma área ficou fora | CONCLUÍDO E TESTADO |

## §6 Preservação do projeto

| Requisito | Situação | Evidência | Problema | Correção necessária | Resultado | Classe |
| --- | --- | --- | --- | --- | --- | --- |
| S6.1 Não remover funcionalidades que funcionam | Respeitado | p203 só acrescenta uma linha ao HTML e compara o resto byte a byte | — | — | `0` remoções | CONCLUÍDO E TESTADO |
| S6.2 Não alterar regras de negócio sem necessidade | Respeitado | `0` DDL nesta ronda | — | — | Zeros no diário | CONCLUÍDO E TESTADO |
| S6.3 Não modificar comportamentos aprovados sem justificativa | Respeitado | cada remendo tem bloco no diário com a causa | — | — | Justificado por registo | CONCLUÍDO E TESTADO |
| S6.4 Não substituir funcionalidades reais por demonstrações | Respeitado | a v145 é ficheiros verdadeiros servidos em localhost, não maqueta | — | — | Prova por md5 e bytes | CONCLUÍDO E TESTADO |
| S6.5 Não apagar dados de produção | Respeitado | o apagamento feito foi o do OK literal do §SM.93, com backup e reversão | Reversão não repõe tudo | Risco escrito no diário | Declarado | CONCLUÍDO E TESTADO |
| S6.6 Não comprometer integrações existentes | Respeitado | `0` alterações de host, CSP ou chaves | — | — | `11` resíduas contam-se antes e depois | CONCLUÍDO E TESTADO |
| S6.7 Não introduzir novos erros ao corrigir | Medido | p203 compara o corpo e o resíduo; os portões do índice e das citações correm no instante | Regeneração de icones não testada em aparelho | Publicação e prova no destino | Parcial | PARCIALMENTE IMPLEMENTADO |

## §7 Identidade UNIESCO

| Requisito | Situação | Evidência | Problema | Correção necessária | Resultado | Classe |
| --- | --- | --- | --- | --- | --- | --- |
| S7.1 Eliminar referência residual ao nome antigo | Não eliminada por mim | `evidence/p186-inventario-do-ar-e-do-residuo--sm94aa.json`, resíduo em `11` ocorrências | `4` são host ou URL, `6` chave de projecto, `1` nome de activo | Decisão do dono sobre hosts e nomes técnicos | Nada visível ao utilizador | PARCIALMENTE IMPLEMENTADO |
| S7.2 Interface mobile | Marca nova no corpo servido | `evidence/p186-inventario-do-ar-e-do-residuo--sm94aa.json`, marca nova `164` ocorrências | — | — | `15` visíveis, `0` da marca antiga | CONCLUÍDO E TESTADO |
| S7.3 Interface web | Idem | o mesmo registo, por banda | — | — | Medido em DOM | CONCLUÍDO E TESTADO |
| S7.4 Login | Ecrã de entrada com a marca | `docs/auditoria-bfr-conecta.md`, bloco do §SM.51 | — | — | Publicado na v144c | CONCLUÍDO E TESTADO |
| S7.5 Logos | Activos da marca recortados do logo oficial | `scripts/p150-uniesco-activos-da-marca.mjs`, `marca-uniesco/` | Um nome de ficheiro técnico ainda traz a marca antiga | Renomear é publicação | Declarado | PARCIALMENTE IMPLEMENTADO |
| S7.6 Cabeçalhos | Marca nos títulos de aba | `docs/bu-20-11/01-mapa-completo-do-aplicativo.md` | — | — | Medido | CONCLUÍDO E TESTADO |
| S7.7 Rodapés | Marca no rodapé servido | `evidence/p186-inventario-do-ar-e-do-residuo--sm94aa.json` | — | — | `0` resíduo visível | CONCLUÍDO E TESTADO |
| S7.8 Metadados | Completo no ar desde a v145 | `evidence/p206-activos-do-ar-por-http-sm95rn.json`, `audit-publicacao-v145.json` | `og:site_name` sem valor no documento servido; `manifest_name` e `short_name` já existiam no JSON servido, ao contrário da conta velha | p205 no bundle, p207 no pré-voo, publicação, p208 na conferência | documento servido com `og:site_name` uma vez e valor UNIESCO, manifesto `626` B inalterado | CONCLUÍDO E TESTADO |
| S7.9 Títulos de páginas | `title` servido com a marca | `evidence/p186-inventario-do-ar-e-do-residuo--sm94aa.json`, casa no `title` | — | — | Confirmado | CONCLUÍDO E TESTADO |
| S7.10 Notificações | Modelos e payload fora do bundle | `uniesco-fora-do-bundle/fcm/exemplo-payload-fcm-v1.json` | Nunca enviado a um aparelho | Prova no destino | Sem acesso ao aparelho | NECESSITA DE VALIDAÇÃO |
| S7.11 Documentos e relatórios | Documentos com a marca nova | `docs/relatorio-final-auditoria-uniesco-26-11.md`, `docs/bu-20-11/` | O nome do repositório continua técnico | Decisão do dono | Não visível ao utilizador | PARCIALMENTE IMPLEMENTADO |
| S7.12 Configurações | Chaves de projecto mantêm o nome antigo | `evidence/p186-inventario-do-ar-e-do-residuo--sm94aa.json`, classe de chave de projecto | Trocar chave é publicação e risco de autenticação | Decisão do dono | Intocado | NÃO IMPLEMENTADO |
| S7.13 Identificação visual | Paleta e contraste medidos | `scripts/p150-uniesco-activos-da-marca.mjs`, paleta e contraste no registo | — | — | Confirmado por pixel | CONCLUÍDO E TESTADO |

## §8 Validação final

| Requisito | Situação | Evidência | Problema | Correção necessária | Resultado | Classe |
| --- | --- | --- | --- | --- | --- | --- |
| S8.1 Re-executar os testes depois das correções | Re-executados os censos e a sonda do ar, não as passadas de browser | `evidence/p133-inventario-das-pendencias-abertas-22-11-sm94aa.json`, `evidence/p206-activos-do-ar-por-http-sm95rn.json`, `evidence/p208-pos-deploy-v145-sm95rk.json` | A v145 está no ar desde 28/11 e os censos foram re-corridos contra ela | Correr as passadas autenticadas depois de recriar contas de teste | Byte a byte conferido no ar; browser por correr | PARCIALMENTE IMPLEMENTADO |
| S8.2 Verificar regressões | Na candidata e no ar, ao nível dos bytes | `evidence/p205-gera-bundle-v145-sm95rg.json`, `evidence/p208-pos-deploy-v145-sm95rk.json` | O manifesto e os ícones servidos não mudaram um byte e o resíduo continua `0` nas quatro réguas | Faltam só as passadas de browser | Regressão de conteúdo excluída por hash no ar | PARCIALMENTE IMPLEMENTADO |
| S8.3 Confirmar que as funcionalidades estão operacionais | Confirmado onde há registo de corrida | `evidence/p166-censo-em-leitura-dos-testes-e-cenarios-em-disco-sm94aa.json` | Suite de produto inexistente no índice: `0` harness | Harness de produto é decisão de escopo | Declarado, não simulado | PARCIALMENTE IMPLEMENTADO |
| S8.4 Confira mobile e web funcionando | Bandas corridas no ar, mas em shells anteriores | `evidence/ah2-censo-bandas-28-11-sm95ro.txt`, `evidence/p114-mobile2-monitor-390-414-430-21-11.txt` | O censo conta `48` ficheiros de medida com `2` hashes de shell (`d418e7fc`, `573de000`) e `75` células papel por banda; nenhum ficheiro traz o hash da v145 | Recriar contas de teste (mint) e correr `ah2-varredura` contra o ar | Parcial: a shell está no ar, as bandas autenticadas dependem do mint | NECESSITA DE VALIDAÇÃO |
| S8.5 Sem erros críticos ou graves conhecidos | Falso | `evidence/p133-inventario-das-pendencias-abertas-22-11-sm94aa.json`, `39` abertas | `20` de DDL e `26` de publicação | OK por família | Erros conhecidos listados | NÃO IMPLEMENTADO |
| S8.6 Integridade dos dados e das permissões | Confirmada em leitura | censos de FK e de catálogo citados no diário | `20` células de políticas por aplicar | DDL com pré-voo | Parcial | PARCIALMENTE IMPLEMENTADO |

## §9 Relatório final obrigatório

| Requisito | Situação | Evidência | Problema | Correção necessária | Resultado | Classe |
| --- | --- | --- | --- | --- | --- | --- |
| S9.1 Quantidade total de requisitos | Produzida por peça | `scripts/p204-quantidades-do-relatorio-bu.mjs` | Contar por memória envelhece | Contar linhas da matriz em registo | Número sai do registo | CONCLUÍDO E TESTADO |
| S9.2 Quantidade concluída | Produzida por peça | o mesmo registo, por classe | — | — | Contado | CONCLUÍDO E TESTADO |
| S9.3 Quantidade corrigida nesta auditoria | Produzida por peça | o mesmo registo mais o p203 | — | — | Contado | CONCLUÍDO E TESTADO |
| S9.4 Funcionalidades implementadas nesta etapa | Uma, e está no ar | `evidence/p205-gera-bundle-v145-sm95rg.json`, `evidence/p208-pos-deploy-v145-sm95rk.json` | — | — | Linha `og:site_name` servida, etiqueta do cache renovada, manifesto e ícones intactos | CONCLUÍDO E TESTADO |
| S9.5 Quantidade de testes executados | Produzida por peça | `scripts/p204-quantidades-do-relatorio-bu.mjs`, contagem de registos da ronda | — | — | Contado por sufixo | CONCLUÍDO E TESTADO |
| S9.6 Testes aprovados e reprovados | Produzida por peça | o mesmo registo soma portões e falhas de cada registo | — | — | Contado | CONCLUÍDO E TESTADO |
| S9.7 Problemas que permanecem | Lista medida | `evidence/p171-agrupamento-das-abertas-por-quem-as-fecha-sm94aa.txt` | — | — | Por família de OK | CONCLUÍDO E TESTADO |
| S9.8 Arquivos e módulos modificados | Medido pelo git do comite | o comite local desta ronda e o seu `numstat` | — | — | Caminhos no registo | CONCLUÍDO E TESTADO |
| S9.9 Confirmação dos testes mobile e web | Só com registo de corrida na shell servida | `evidence/ah2-censo-bandas-28-11-sm95ro.txt`, `evidence/p208-pos-deploy-v145-sm95rk.json` | A v145 está no ar mas não tem banda corrida: `0` de `48` ficheiros com o seu hash de shell | Mint das contas de teste e `ah2-varredura` contra o ar | Impedimento nomeado, não aprovado | NECESSITA DE VALIDAÇÃO |
| S9.10 Confirmação da remoção das referências antigas | Contada no ar, não afirmada | `evidence/p208-pos-deploy-v145-sm95rk.json`, `evidence/p186-inventario-do-ar-e-do-residuo--sm94aa.json` | `0` nas quatro réguas do documento servido (visível, scripts, downloads, service worker); permanecem `11` ocorrências técnicas no corpo | Decisão do dono sobre os nomes técnicos | Zero visível medido na v145, não zero total | PARCIALMENTE IMPLEMENTADO |

## §10 Ordem final

| Requisito | Situação | Evidência | Problema | Correção necessária | Resultado | Classe |
| --- | --- | --- | --- | --- | --- | --- |
| S10.1 Não interromper depois da auditoria | Cumprido: a matriz é seguida de execução | p203 e os censos re-corridos | — | — | Correções feitas na mesma sessão | CONCLUÍDO E TESTADO |
| S10.2 Trabalhar até que todos os requisitos possíveis estejam implementados e testados | O possível sem escrita de administração está feito | esta matriz, com o degrau de cada linha | Os restantes exigem OK literal por peça | — | Nada é simulado | PARCIALMENTE IMPLEMENTADO |
| S10.3 Nomear precisamente o impedimento e não simular | Nomeado linha a linha | o relatório com as portas e o custo de cada uma | — | — | Impedimentos por família de OK | CONCLUÍDO E TESTADO |
| S10.4 Critério de encerramento | Não cumprido | o censo diz `39` abertas | Há requisitos por conferir, implementar e validar | — | UNIESCO não está finalizado | NÃO IMPLEMENTADO |
