# F06 — Contrato exercitável

## Pré-requisitos

- Clone limpo da branch principal; Docker e Node.js LTS instalados; nenhuma variável/credencial externa real.
- Capturar logs de startup/gates/teardown e estado de containers/portas antes e depois.

| Item | Mapeia PRD | Ação/comando | Resultado esperado | Evidência |
|---|---|---|---|---|
| F06-CT1 | F06-AC1; cross F01→F06, F02→F06, F03→F06 | Em clone limpo, `docker compose up -d --wait`; consultar URL; autenticar seed; depois `docker compose down` e verificar containers/portas; subir de novo. | Serviço saudável e acessível com seed sem passos manuais; teardown remove recursos iniciados; segunda subida funciona. | Logs, health, login, `docker compose ps`, checagem de portas. |
| F06-CT2 | F06-AC2; cross F01–F05→F06 | Rodar `npm run gates` em branch principal limpa. | Lint/typecheck/testes/contratos/integração passam e incluem gate de rajadas. | Saída integral e código de saída. |
| F06-CT3 | F06-AC3; cross F04→F06 | Conferir README/AGENTS e navegar cada caminho do mapa; confirmar endpoints e credenciais de demonstração listados. | Todos artefatos citados existem e instruções são suficientes para avaliador. | Checklist de caminhos/seções e links de PR. |
| F06-CT4 | F06-AC4 | Para cada feature, conferir o relatório, o commit avaliado e o histórico do caminho; considerar a declaração de execução por agente em sessão separada ou subagente novo de contexto vazio. | Avaliação independente por separação de contexto, metadados/evidências completos e relatório não alterado depois do commit. Não se exige identidade externa nem identificador técnico de sessão. A ausência desse identificador não constitui evidência de que a separação não ocorreu. | Declaração de separação de contexto no relatório, data/commit/ferramenta/modelo, evidências dos itens e saída de `git log` do arquivo. |
| F06-CT5 | F06-AC5 | Validar `project-state.json` e abrir todos os caminhos indicados. Na inspeção inicial, confirmar F01–F05 aprovadas com seus relatórios existentes; aceitar F06 como `in_progress` e sem relatório aprovado enquanto esta avaliação estiver em curso. Se e somente se todos os demais CTs de F06 forem aprovados, executar o fechamento definido abaixo. | Após o fechamento, F01–F06 estão `approved`, cada caminho de relatório mais recente existe, e README/AGENTS concordam com o estado. Antes do fechamento, CT5 fica pendente, não reprovado, desde que F01–F05 estejam aprovadas e todos os demais CTs de F06 passem. | Estado e caminhos antes/depois; diff de fechamento; SHA do commit final que contém README, AGENTS, estado e relatório imutável. |
| F06-CT6 | F06-AC6 | Conferir os PRs #1/#2 (W1: F01/F02) e #4/#5 (W3: F04/F05), branches, estado mergeado/visível e timestamps de todos os commits ou ao menos primeiro/último commit de cada PR. Calcular os intervalos de cada par. | W1 e W3 foram implementadas em paralelo: em cada par, os intervalos do primeiro ao último commit se sobrepõem (equivalentemente, o primeiro commit de cada PR antecede o último commit do outro). Não é exigido que uma feature comece antes ou termine depois da outra; ordem diferente dos primeiros ou últimos commits não significa execução sequencial. Os PRs continuam visíveis e mergeados. | Links PR e metadados consultados; tabela por par com primeiro/último commit, timestamps e interseção dos intervalos; manifesto local `docs/features/F06/evidence/github-pr-metadata-2026-12-20.json` como snapshot auxiliar, confirmando ao vivo o estado/visibilidade dos PRs quando a rede estiver disponível. |
| F06-CT7 | F06-AC7 | Conferir cada seção obrigatória do README contra ambiente real e artefatos publicados. | Pré-requisitos, comandos, URLs, credenciais, mapa, PRs e decisões são completos e corretos. | Checklist assinado com links e comandos efetivamente executados. |

**Aprovação:** todas as features/artefatos no estado final; último fluxo ponta a ponta e teardown aprovados contra clone limpo.

### Interpretação de independência (F06-CT4)

Quem implementou não avalia; a avaliação é feita por agente em outra sessão ou por subagente novo, de contexto vazio. Não é requisito que implementador e avaliador tenham identidades externas, contas GitHub, modelos ou esforços diferentes. A mesma pessoa pode ter registrado commits de implementação e de avaliação. Identificadores de sessão podem ser anexados como evidência complementar, mas não são obrigatórios; sua ausência não permite inferir que as sessões eram iguais ou que não houve isolamento.

Na falta de evidência contraditória, relatórios `docs/features/Fxx/evidence/independent-review-YYYY-MM-DD[-xxx].md` que declaram ter sido executados em sessão separada de contexto vazio são aceitos como independentes. O avaliador verifica os metadados e evidências exigidos pelo contrato e a imutabilidade do relatório, sem exigir prova de identidade externa ou rejeitar a independência apenas pela ausência de ID de sessão.

### Fechamento de estado (F06-CT5)

CT5 não deve bloquear a própria aprovação de F06. O estado inicial `F06.status: "in_progress"` e `latestApprovedReport: null` é esperado enquanto a avaliação independente estiver aberta. O avaliador só executa o fechamento depois de aprovar CT1–CT4 e CT6–CT7 e confirmar que F01–F05 estão aprovadas com relatórios existentes.

No fechamento, o avaliador está autorizado a atualizar README e AGENTS para refletir F06 aprovada e `project-state.json` para `F06.status: "approved"` e `latestApprovedReport` apontando para o relatório atual. O relatório deve registrar CT5 como aprovado após conferir esses arquivos. README, AGENTS, `project-state.json` e relatório final devem ser gravados juntos em um único commit de fechamento, sem modificar o relatório depois desse commit. O relatório registra separadamente o commit de implementação avaliado e o SHA do commit de fechamento. Assim, o relatório e o estado passam a existir no mesmo snapshot, sem exigir que um deles tenha sido aprovado por uma avaliação futura.

Se qualquer outro CT de F06 ou qualquer estado/relatório de F01–F05 não passar, não executar o fechamento; manter F06 em `in_progress`, sem apontar um relatório reprovado como aprovado. Após correção, uma nova avaliação gera um relatório novo e aplica novamente este fluxo.
