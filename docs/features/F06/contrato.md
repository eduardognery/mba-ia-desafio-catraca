# F06 — Contrato exercitável

## Pré-requisitos

- Clone limpo da branch principal; Docker e Node.js LTS instalados; nenhuma variável/credencial externa real.
- Capturar logs de startup/gates/teardown e estado de containers/portas antes e depois.

| Item | Mapeia PRD | Ação/comando | Resultado esperado | Evidência |
|---|---|---|---|---|
| F06-CT1 | F06-AC1; cross F01→F06, F02→F06, F03→F06 | Em clone limpo, `docker compose up -d --wait`; consultar URL; autenticar seed; depois `docker compose down` e verificar containers/portas; subir de novo. | Serviço saudável e acessível com seed sem passos manuais; teardown remove recursos iniciados; segunda subida funciona. | Logs, health, login, `docker compose ps`, checagem de portas. |
| F06-CT2 | F06-AC2; cross F01–F05→F06 | Rodar `npm run gates` em branch principal limpa. | Lint/typecheck/testes/contratos/integração passam e incluem gate de rajadas. | Saída integral e código de saída. |
| F06-CT3 | F06-AC3; cross F04→F06 | Conferir README/AGENTS e navegar cada caminho do mapa; confirmar endpoints e credenciais de demonstração listados. | Todos artefatos citados existem e instruções são suficientes para avaliador. | Checklist de caminhos/seções e links de PR. |
| F06-CT4 | F06-AC4 | Para cada feature, comparar autor/escopo do implementador e avaliador; conferir relatório em commit avaliado e histórico do caminho. | Avaliação independente, metadados/evidências completos e relatório não alterado depois do commit. | Identidade das sessões/agentes, relatório e saída de `git log` do arquivo. |
| F06-CT5 | F06-AC5 | Validar `project-state.json` e abrir todos os caminhos indicados. | Todas features concluídas; relatório mais recente aprovado existe para cada uma. | Estado e verificação de existência dos arquivos. |
| F06-CT6 | F06-AC6 | Conferir PRs mergeados da wave em branches separadas e timestamps do primeiro/último commit de cada PR. | Pelo menos uma wave satisfaz simultaneidade e PRs continuam visíveis. | Links PR e lista ordenada de commits/timestamps. |
| F06-CT7 | F06-AC7 | Conferir cada seção obrigatória do README contra ambiente real e artefatos publicados. | Pré-requisitos, comandos, URLs, credenciais, mapa, PRs e decisões são completos e corretos. | Checklist assinado com links e comandos efetivamente executados. |

**Aprovação:** todas as features/artefatos no estado final; último fluxo ponta a ponta e teardown aprovados contra clone limpo.
