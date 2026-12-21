# Avaliação independente — F06 Harness e entrega

- **Data:** 2026-12-21 (America/Sao_Paulo)
- **Commit de implementação avaliado:** `edd8eb09b83ae9af57b9b75b21b5e5ffc3ca7b23`
- **Branch:** `main`
- **Avaliador:** Codex em sessão separada, sem contexto ou conclusões do implementador; revisão independente conforme declaração do contrato.
- **Ferramenta/modelo:** VS Code Agent Host, Codex GPT-6; PowerShell 5.1.26100.10248; Git; Docker Compose; Node.js v24.22.3 / npm.
- **Ambiente:** Windows local; Compose com PostgreSQL 17 Alpine e aplicação Node 24 Alpine; GitHub consultado ao vivo via `gh` somente para leitura.
- **Integridade inicial:** `HEAD` igual ao commit solicitado, branch `main`, `git status --short` vazio. Dependências foram instaladas com `npm.cmd ci` (168 pacotes; zero vulnerabilidades reportadas; alterações ignoradas/local).
- **Escopo:** avaliação dos CTs F06-CT1…CT7. Não alterei código, PRD, contratos, relatórios existentes nem estado; somente este relatório novo foi criado.

## Veredito resumido

| CT | Resultado | Resumo |
|---|---|---|
| F06-CT1 | **APROVADO** | Compose, health, seed/login, teardown e segunda subida observados. |
| F06-CT2 | **APROVADO** | Gate integral executado com stack ativo, incluindo rajadas; exit code 0. |
| F06-CT3 | **APROVADO** | Caminhos, comandos e referências do mapa confirmados; PRs citados são visíveis/mergeados ao vivo. |
| F06-CT4 | **APROVADO** | Relatórios F01–F05 existentes, com metadados/evidências, declaração de contexto separado e sem alteração posterior no histórico local. |
| F06-CT5 | **NÃO VERIFICÁVEL** | Estado inicial e caminhos válidos; fechamento pós-aprovação requer incluir no relatório o SHA do commit que contém esse mesmo relatório, requisito autorreferencial que não pode ser satisfeito mantendo o relatório imutável. |
| F06-CT6 | **APROVADO** | PRs W1/W3 visíveis e mergeados; intervalos dos commits de cada par se sobrepõem. |
| F06-CT7 | **APROVADO** | README confrontado com Compose, ambiente, comandos e artefatos locais/remotos. |

**Veredito geral: NÃO VERIFICÁVEL para fechamento integral.** CT1–CT4 e CT6–CT7 passaram. CT5 permanece sem fechamento por incompatibilidade interna do requisito de registrar no relatório o hash do commit que incorpora o próprio relatório. Não trato essa impossibilidade de protocolo como falha do produto. F06 permanece `in_progress`; nenhum commit de fechamento foi criado.

## F06-CT1 — clone/harness, seed, health e teardown: APROVADO

- O checkout solicitado estava limpo em `main` no SHA exato. Executei `docker compose up -d --wait`; o Compose construiu `catraca-app`, criou `catraca-db-1` e `catraca-app-1`, e ambos ficaram `healthy`.
- `GET http://localhost:3000/health` retornou HTTP 200. O login HTTP em `/auth/login` com o organizador seed documentado retornou HTTP 200 e principal `usr_organizer_a`, papel `organizer`; credencial não reproduzida aqui. O fluxo de startup executa migrations e seed segundo `start:container` e o Dockerfile/Compose.
- Executei `docker compose down`; a consulta posterior de `docker compose ps` não listou containers e não havia listeners nas portas 3000/5433.
- Subi novamente com `docker compose up -d --wait`, confirmei os dois serviços saudáveis e health HTTP 200, e encerrei novamente com `docker compose down`. A consulta posterior ficou sem containers e sem listeners nas portas observadas.
- Nota de comando: `npm run gates` inicialmente foi impedido pela política local do PowerShell ao resolver `npm.ps1`; usei `npm.cmd`, que executou os scripts equivalentes. Isso não afetou o fluxo do Compose.

## F06-CT2 — gate integral e escopo: APROVADO

- `package.json` define `gates` como `lint && build && typecheck && test && test:contract && test:integration && test:burst`. Portanto, executa os itens esperados e também build/typecheck explícitos. O teste de rajadas é o coletor F03 (`scripts/evaluate-f03.mjs`) e necessita de serviço acessível em `localhost:3000`.
- Uma primeira execução com o stack parado passou lint/build/typecheck, 30 testes, 4 contratos e 4 integrações, mas a etapa de rajadas recebeu `ECONNREFUSED`; não considerei essa tentativa resultado do gate completo. Com Compose ativo, repeti o comando.
- **Resultado da execução completa válida:** `npm.cmd run gates`, exit code 0. Lint/build/typecheck passaram; testes: 30/30; contratos Partner: 4/4; integração: 4/4; rajadas: F03-CT1…F03-CT7, 7 aprovados, 0 reprovados. A saída final do coletor foi `{"summary":"APROVADO","counts":{"APROVADO":7,"REPROVADO":0}}`.
- O escopo efetivamente executado coincide com o contrato, incluindo runtime de rajadas contra o stack ativo; não infiro aprovação somente da declaração do script.

## F06-CT3 — links, comandos e mapa: APROVADO

- Confirmei a presença dos caminhos mapeados no README/AGENTS: PRD; diretórios F01–F06; AGENTS; `.env.example`; migrations; `src/` e `src/app.ts`; `project-state.json`; os cinco relatórios F01–F05 apontados; e o manifesto `docs/features/F06/evidence/github-pr-metadata-2026-12-20.json`.
- Confrontei os comandos com `package.json`, `docker-compose.yml` e execução: `docker compose up -d --wait`, `docker compose down` e `npm run gates` correspondem. `docker compose build app` é compatível com o serviço `app`. A aplicação/health estão em `localhost:3000`; o banco expõe 5433 por padrão; prefixo Partner e chave/header documentados correspondem aos defaults no Compose e `.env.example`.
- PRs #1–#5 listados no README foram consultados com `gh pr view` sob autorização de acesso externo, somente leitura. Todos estavam visíveis, `MERGED`, base `main`, não draft. Links #1, #2, #4, #5 foram confirmados diretamente; #3 também foi confirmado diretamente.

## F06-CT4 — independência, metadados e imutabilidade F01–F05: APROVADO

- Os cinco caminhos `latestApprovedReport` do estado existem e foram abertos. Cada relatório inclui data, commit avaliado, branch, identificação de avaliador/ferramenta e resultados/evidências por CT; todos declaram avaliação independente em sessão/contexto separado.
- Pelo contrato F06, declarações de execução em sessão separada e contexto vazio são aceitas na falta de evidência contraditória; não se exige identidade externa nem ID técnico de sessão. Não usei autoria Git comum como prova de dependência, conforme a regra expressa do contrato.
- `git log` por caminho mostrou um commit de inclusão para cada relatório apontado e nenhuma alteração posterior do caminho até o HEAD avaliado. Commits de inclusão observados: F01 `d312c8af7465022830b5ef32c3c59be8f9821709`; F02 `044be48eb95653a346078d79e53269b36fbbfc1b`; F03 `9247e7aa3ec9baa1a1a11eb0226fd20f31f05056`; F04 `54bb0ffd16fbc17ba1eeadb2f834e898efdff9d1`; F05 `e8f449ea71e7aa74b67556325b683b8b192843a3`.
- Resultado baseado no conteúdo e histórico observados, sem inferir identidade além do escopo que o contrato explicitamente dispensa.

## F06-CT5 — estado e caminhos: NÃO VERIFICÁVEL (fechamento não realizado)

- `project-state.json` é JSON legível; F01–F05 estão `approved` e seus caminhos `latestApprovedReport` existem. F06 está `in_progress`, `latestApprovedReport: null`, condição inicial que o contrato considera esperada durante a avaliação.
- A pré-condição de estado para fechamento foi observada. Entretanto, o contrato exige simultaneamente que README, AGENTS, estado e relatório sejam gravados em um único commit, que o relatório registre o SHA desse commit e que o relatório não seja alterado depois dele. O SHA de commit Git depende do conteúdo do relatório; portanto, inserir o SHA do próprio commit altera o conteúdo e muda o SHA novamente. Não existe sequência que satisfaça essas três condições literalmente sem uma regra alternativa (por exemplo, registrar SHA de commit posterior, omitir o SHA autorreferente ou permitir commit adicional/alteração).
- Para não violar a imutabilidade nem registrar um SHA inexato, não alterei README/AGENTS/estado e não criei commit de fechamento. O requisito de CT5 pós-fechamento fica **NÃO VERIFICÁVEL** até o contrato esclarecer como tratar o SHA autorreferente. Estado final permanece igual ao inicial.

## F06-CT6 — PRs, branches e sobreposição temporal: APROVADO

Consulta ao vivo via `gh pr view` confirmou PRs #1, #2, #4 e #5 visíveis, `MERGED`, não draft e contra `main`; o snapshot local `github-pr-metadata-2026-12-20.json` também existe e foi usado como evidência auxiliar. Timestamps ao vivo dos commits retornados:

| Wave/par | PR | Primeiro commit (UTC) | Último commit (UTC) | Interseção |
|---|---:|---|---|---|
| W1 F01 | #1 | 2026-12-19 21:34:05 | 2026-12-19 22:05:30 | Sim |
| W1 F02 | #2 | 2026-12-19 20:43:21 | 2026-12-19 22:10:39 | Sim: 21:34:05–22:05:30 |
| W3 F04 | #4 | 2026-12-20 03:05:21 | 2026-12-20 03:39:17 | Sim |
| W3 F05 | #5 | 2026-12-20 03:09:35 | 2026-12-20 03:50:13 | Sim: 03:09:35–03:39:17 |

Os nomes de branches retornados foram `feature/F01-identidade-acesso`, `feature/F02-eventos-gestao`, `feature/F04-api-parceiros` e `feature/F05-checkin-painel`, distintas entre si; base `main`. Ambos os pares satisfazem sobreposição dos intervalos primeiro–último commit. A ordem dos inícios/fins não foi usada como critério.

## F06-CT7 — README versus ambiente e artefatos: APROVADO

- Pré-requisitos documentados (Compose v2 e Node 22.18+) são compatíveis com Node observado v24.22.3 e o Compose utilizado. O README documenta os comandos públicos e a necessidade do stack ativo para etapas runtime do gate; ambos corresponderam à execução.
- Endereços/portas de app, health e Partner correspondem ao Compose. Valores demonstrativos de banco, chave Partner e contas seed correspondem entre README, `.env.example` e defaults do Compose; não usei credenciais externas reais.
- O README referencia corretamente PRD, specs/planos/contratos, estado, relatórios aprovados F01–F05, harness e PRs #1–#5. Todos os PRs foram confirmados vivos/mergeados nesta avaliação. O snapshot local declara ser auxiliar e não substituir consulta ao vivo, coerente com o procedimento.
- As decisões técnicas descritas (Node/TypeScript, Express/HTML, PostgreSQL/`pg`, dinheiro em centavos, gateway simulado, ausência de publicação cloud) são consistentes com o código/configuração e o escopo observado.

## Limitações e estado final

- O gate gera fixtures/estado de demonstração no volume persistente; `docker compose down` removeu containers e rede, não o volume nomeado, comportamento explicitamente documentado. Não usei `down -v` nem removi dados.
- O primeiro gate sem stack ativo falhou por `ECONNREFUSED`; a execução integral posterior, com stack healthy, passou e é a evidência considerada para CT2.
- Teardown final: `docker compose down` removeu app, DB e rede; consulta seguinte de `docker compose ps` estava vazia e não havia listeners em 3000/5433.
- O único arquivo versionado criado nesta avaliação é este relatório. Não houve commit. CT5 permanece não verificável e F06 permanece `in_progress` conforme o estado original.
