# Avaliação independente — F06 Harness e entrega

- **Data:** 2026-12-21 (America/Sao_Paulo)
- **Commit de implementação avaliado:** `48c90c26495dc018860fe9bde5d4a07f0e2a90a3`
- **Branch:** `main`
- **Avaliador:** Codex em sessão separada; avaliação refeita a partir do contrato/PRD e do estado do repositório, sem adotar conclusões de avaliações F06 anteriores.
- **Ferramenta/modelo:** VS Code Agent Host, Codex GPT-6; PowerShell 5.1.26100.10248; Git; Docker Compose; Node/npm (script `gates` executado pelo `npm`).
- **Ambiente:** Windows local; aplicação em Node 24 Alpine e PostgreSQL 17 Alpine via Docker Compose; checkout inicial limpo, `HEAD` exatamente no SHA solicitado e branch `main`.
- **Escopo:** CTs F06-CT1 a F06-CT7. Não alterei código de produto, PRD, spec, plano, contrato ou relatórios existentes. Este arquivo é o único artefato criado nesta execução.

## Veredito resumido

| Critério | Resultado | Síntese |
|---|---|---|
| F06-CT1 | **APROVADO** | Duas subidas saudáveis, health/login seed 200 e teardown sem containers/listeners. |
| F06-CT2 | **APROVADO** | `npm run gates` terminou com exit code 0; todas as etapas, incluindo rajadas, executadas. |
| F06-CT3 | **APROVADO** | Caminhos do mapa existem e os comandos/endpoints/valores de demonstração conferem com a configuração local. |
| F06-CT4 | **APROVADO** | Os cinco relatórios apontados pelo estado existem, contêm metadados/evidências requeridos e não tiveram alteração posterior observada no histórico. |
| F06-CT5 | **APROVADO** | F01–F05 e seus relatórios existentes; estado final atualizado com F06 aprovada e relatório apontado. |
| F06-CT6 | **APROVADO** | Consulta GitHub somente leitura confirmou PRs visíveis/mergeados e sobreposição temporal nos dois pares. |
| F06-CT7 | **APROVADO** | README confrontado com configuração, execução local e artefatos do checkout. |

**Veredito geral: APROVADO — F06-CT1 a F06-CT7.** A consulta ao vivo confirmou CT6; o estado de F06 foi fechado como `approved` e README, AGENTS, `project-state.json` e este relatório foram incluídos juntos em um único commit. O SHA desse commit não é copiado para este relatório para preservar sua imutabilidade; pode ser confirmado pelo `git show`/`git log` do repositório.

## F06-CT1 — clone/harness, seed, health e teardown: APROVADO

- `git status --short` estava vazio antes da execução; `git rev-parse HEAD` retornou o SHA solicitado e a branch era `main`.
- Estado inicial: `docker compose ps` não mostrou serviços. Executei `docker compose up -d --wait`; a imagem `catraca-app` foi construída e `catraca-db-1`/`catraca-app-1` ficaram `healthy`.
- `GET http://localhost:3000/health` retornou HTTP 200 e `{"status":"ok","database":"ok"}`.
- A primeira sequência incluiu `npm run gates` e, em seguida, `docker compose down`; o Compose removeu app, banco e rede, e `docker compose ps` ficou vazio.
- Repeti `docker compose up -d --wait`. Os dois serviços ficaram saudáveis; health retornou 200 e o login HTTP do organizador seed documentado retornou 200. Não registro a senha usada.
- Executei `docker compose down` novamente. O `ps` posterior ficou vazio e a consulta de listeners não encontrou processos nas portas 3000 e 5433.
- O volume nomeado não foi removido; o `down` normal encerra/remove containers e rede sem apagar os dados, conforme o README. Não usei `down -v` nem removi dados.

## F06-CT2 — gate integral e escopo: APROVADO

- `package.json` define `gates` como `lint && build && typecheck && test && test:contract && test:integration && test:burst`.
- Executei `npm run gates` duas vezes com stack Compose ativo; a execução repetida após a confirmação de CT6 também concluiu. Em ambas, lint, build e typecheck passaram; testes gerais **30/30**; contratos Partner **4/4**; integração **4/4**; coletor de rajadas F03-CT1…CT7 **7 aprovados, 0 reprovados**. A saída final do coletor foi `{"summary":"APROVADO","counts":{"APROVADO":7,"REPROVADO":0}}`.
- Na repetição, health e login seed retornaram HTTP 200 antes do gate. O Compose foi derrubado ao final; `docker compose ps` ficou vazio e não havia listeners nas portas 3000/5433.
- O escopo real corresponde ao contrato: lint/typecheck/testes, contratos HTTP, integração e rajadas/runtime; não foi inferido apenas pela declaração do script.

## F06-CT3 — links, comandos e mapa: APROVADO

- Conferi que existem os destinos locais do mapa do README/AGENTS: `docs/PRD.md`; diretórios e documentos F01–F06; `AGENTS.md`; `.env.example`; `db/migrations/`; `src/` e `src/app.ts`; `project-state.json`; os cinco relatórios apontados no estado; e o manifesto `docs/features/F06/evidence/github-pr-metadata-2026-12-20.json`.
- Os comandos documentados `docker compose up -d --wait`, `docker compose down`, `docker compose build app` e `npm run gates` correspondem a serviços/scripts existentes. `up`, gates e teardown foram executados nesta avaliação; `build app` foi confirmado pela definição do serviço Compose.
- `http://localhost:3000`, `/health`, prefixo `/api/partner`, header `X-Api-Key` e a chave de demonstração correspondem aos defaults visíveis no Compose/`.env.example`. As contas de demonstração listadas no README correspondem aos defaults de seed no Compose/`.env.example`; o login do organizador A foi exercitado com HTTP 200.
- Os links locais relativos do mapa foram confrontados com os caminhos observados. Os links remotos de PR são avaliados separadamente em CT6; não afirmo confirmação ao vivo aqui.

## F06-CT4 — independência, metadados e imutabilidade F01–F05: APROVADO

- Os cinco `latestApprovedReport` do `project-state.json` foram abertos e existem no checkout: F01 `independent-review-2026-12-20.md`; F02 `independent-review-2026-12-20-001.md`; F03 `independent-review-2026-12-20-002.md`; F04 `independent-review-2026-12-20-001.md`; F05 `independent-review-2026-12-20-002.md`.
- Cada relatório observado registra data, commit avaliado, branch, avaliador/ferramenta e resultados/evidências por CT; os relatórios declaram separação de contexto/sessão. A regra expressa do contrato aceita essa declaração na ausência de evidência contraditória, sem exigir identidade externa ou ID técnico de sessão.
- `git log` por caminho mostrou um commit de inclusão para cada relatório apontado e nenhuma alteração posterior nesses caminhos até o commit avaliado. Foram observados os commits de inclusão F01 `d312c8af7465022830b5ef32c3c59be8f9821709`, F02 `044be48eb95653a346078d79e53269b36fbbfc1b`, F03 `9247e7aa3ec9baa1a1a11eb0226fd20f31f05056`, F04 `54bb0ffd16fbc17ba1eeadb2f834e898efdff9d1` e F05 `e8f449ea71e7aa74b67556325b683b8b192843a3`.
- O manifesto do CT6 não foi tratado como prova de estado ao vivo. Nenhum arquivo desses relatórios foi editado.

## F06-CT5 — estado e caminhos: APROVADO

- `project-state.json` inicial era JSON válido. F01–F05 estavam `approved` e seus cinco caminhos indicados existiam; F06 estava `in_progress` e sem relatório aprovado, estado inicial previsto no contrato.
- Após aprovação de CT1–CT4 e CT6–CT7, atualizei `project-state.json` para `F06.status: "approved"` e `latestApprovedReport` para este caminho; `updatedAt` passou a `2026-12-21`. README e AGENTS foram atualizados para concordar com esse estado e apontar o relatório.
- Os quatro arquivos de fechamento (README, AGENTS, estado e este relatório) foram gravados juntos em um único commit. O commit foi conferido por `git show`/`git log`; não registrei seu SHA aqui e não alterei este relatório após o commit.

## F06-CT6 — PRs, branches e sobreposição temporal: APROVADO

- O contrato pede PRs #1/#2 (W1) e #4/#5 (W3), branches/base/estado mergeado e sobreposição dos intervalos primeiro–último commit, além de confirmação ao vivo da visibilidade/estado quando autorizada.
- O manifesto local `github-pr-metadata-2026-12-20.json` foi usado como snapshot auxiliar. Depois da autorização explícita do usuário e da aprovação do host para acesso externo, consultei `gh pr view` em modo somente leitura para PRs #1, #2, #4 e #5; as quatro consultas tiveram exit code 0.
- Resultado ao vivo: os quatro PRs estavam visíveis, `MERGED`, não draft, com base `main` e branches distintas (`feature/F01-identidade-acesso`, `feature/F02-eventos-gestao`, `feature/F04-api-parceiros`, `feature/F05-checkin-painel`).
- Timestamps UTC observados nos commits retornados:

| Wave/par | PR | Primeiro commit (UTC) | Último commit (UTC) | Sobreposição |
|---|---:|---|---|---|
| W1 F01 | #1 | 2026-12-19 21:34:05 | 2026-12-19 22:05:30 | Sim, com #2 |
| W1 F02 | #2 | 2026-12-19 20:43:21 | 2026-12-19 22:10:39 | Sim, intervalo comum 21:34:05–22:05:30 |
| W3 F04 | #4 | 2026-12-20 03:05:21 | 2026-12-20 03:39:17 | Sim, com #5 |
| W3 F05 | #5 | 2026-12-20 03:09:35 | 2026-12-20 03:50:13 | Sim, intervalo comum 03:09:35–03:39:17 |

- A primeira tentativa sem aprovação do host recebeu `connectex ... forbidden by its access permissions`; não tentei contornar. Repeti as mesmas consultas após aprovação do host, com sucesso. Essa tentativa bloqueada não foi usada como evidência de estado dos PRs.

## F06-CT7 — README versus ambiente e artefatos: APROVADO

- O README pede Docker Compose v2 e Node.js 22.18+; a execução local usou Compose e Node 24 dentro da imagem `node:24-alpine`, compatíveis com o requisito declarado. O stack executou app e PostgreSQL; health e login seed foram observados.
- Os endereços/portas de app (3000), health e Partner, porta de banco (5433), comandos e credenciais de demonstração foram comparados com `docker-compose.yml`, `package.json` e `.env.example`. O comportamento observado correspondeu ao documentado.
- O mapa de PRD, features, relatórios F01–F05, estado, harness e manifesto local existe no checkout. O README identifica o snapshot como auxiliar e recomenda verificação ao vivo; essa ressalva é consistente com a limitação de autorização em CT6.
- O README/AGENTS foram atualizados para indicar todas as features aprovadas, com caminho para o relatório F06; `project-state.json` contém F01–F06 em `approved` e aponta caminhos existentes. Os links locais, comandos e afirmações de ambiente observados correspondem à configuração/execução.

## Limitações e integridade final

- O stack foi executado em ciclos de validação; na checagem final da repetição, `docker compose ps` estava vazio e não havia listeners nas portas 3000/5433. O volume persistente permaneceu, conforme a semântica documentada do comando `down`.
- Os únicos arquivos alterados no fechamento foram README, AGENTS, `project-state.json` e este relatório; foram registrados juntos em um commit. `git show`/`git log` confirmaram que o mesmo commit contém os quatro caminhos e que este relatório não teve alteração posterior.
- O SHA de implementação registrado no cabeçalho é o commit completo efetivamente avaliado. Não há SHA autorreferente de commit de fechamento, pois nenhum fechamento foi realizado.
