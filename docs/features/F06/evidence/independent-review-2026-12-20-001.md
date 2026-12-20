# Avaliação independente — F06 Harness e entrega

- **Data:** 2026-12-20 (America/Sao_Paulo)
- **Commit avaliado:** `b786f2a8700dc5e4b9f374f75d0b2ee20badda6e`
- **Branch:** `main` (`HEAD` igual ao commit informado; `origin/main` também aponta para ele)
- **Avaliador:** Codex, avaliação independente nesta conversa
- **Ferramenta/modelo:** VS Code Agent Host, Codex GPT-6; PowerShell 5.1.26100.10248; Git; Docker Compose v5.7.1; Node.js v24.22.3 / npm
- **Ambiente:** Windows local, Docker Compose com PostgreSQL 17 Alpine e app Node 24 Alpine. Nenhuma credencial real foi usada.
- **Integridade inicial:** `git status --short` sem saída; checkout limpo. `npm ci` foi executado para preparar dependências locais ignoradas pelo Git; nenhum arquivo versionado de dependências foi alterado.

## Veredito geral

**REPROVADO.** F06-CT1 foi aprovado; F06-CT2 e F06-CT5 foram reprovados; F06-CT3, F06-CT4, F06-CT6 e F06-CT7 não puderam ser verificados integralmente. O principal bloqueio funcional é o gate de rajadas: embora lint, build, typecheck, testes, contrato e integração passem, `npm run test:burst` registra uma reprovação em F03-CT3.

## Resultados por CT

### F06-CT1 — clone/harness, seed, health, teardown e segunda subida: **APROVADO**

- O checkout estava limpo no commit e branch indicados acima. Executei `docker compose up -d --wait`; Compose construiu `catraca-app`, criou `catraca-db-1` e `catraca-app-1`, e ambos ficaram `healthy`. `GET http://localhost:3000/health` respondeu HTTP 200 com `{"status":"ok","database":"ok"}`.
- Logs do app confirmaram `Database migrations ready (4 migration files)` e `Seed ready (3 demonstration users)`. Um login HTTP com a conta Organizadora A documentada no README retornou 200 e o principal esperado. O primeiro experimento com `curl.exe` relatou 500, mas não foi considerado evidência do produto: a repetição por `Invoke-WebRequest` retornou 200.
- Executei `docker compose down`; `docker compose ps -a` ficou sem containers. Repeti uma segunda subida, confirmei os dois serviços healthy e health HTTP 200, e fiz novo teardown; novamente `docker compose ps -a` não listou containers. O named pipe do Docker e a porta local exigiram execução autorizada fora do sandbox.
- Limite: não foi criado um novo clone Git descartável; o próprio checkout pedido estava limpo e em `main`. A repetibilidade de Compose foi observada nesse checkout.

### F06-CT2 — gate completo e escopo efetivamente executado: **REPROVADO**

- `package.json` define `gates` nesta ordem: `lint`, `build`, `typecheck`, `test`, `test:contract`, `test:integration`, `test:burst`. Portanto o comando inclui mais que o mínimo do contrato (build e typecheck separados) e inclui gate runtime de rajadas.
- A primeira execução após `npm ci` foi feita com o stack parado: lint/build/typecheck/testes (30) / contrato (4) / integração (4) passaram, mas o burst falhou por `ECONNREFUSED` em `localhost:3000`. Isso não foi tratado como execução válida do escopo completo.
- Reexecutei `npm run gates` com `docker compose up -d --wait` ativo. Lint, build, typecheck, os 30 testes, os 4 testes de contrato e os 4 de integração passaram. O burst executou os sete critérios F03-CT1…F03-CT7 e saiu com código 1: **6 aprovados, 1 reprovado**.
- Falha observada: `F03-CT3` reprovou em duas rodadas de 40 compras mistas (20 Partner + 20 Web), capacidade 5. Em ambas, Partner aceitou 5 e rejeitou 15; Web aceitou 0 e rejeitou 20. O próprio predicado do script exige ao menos uma aceitação Web em cada rodada, além de ocupação total ≤ capacidade. A capacidade não foi excedida, mas o critério de integração entre canais não passou.
- Saída final observada: `{"summary":"REPROVADO","counts":{"APROVADO":6,"REPROVADO":1}}`, código de saída 1. Após o gate, `docker compose down` concluiu e `docker compose ps -a` ficou vazio.
- Divergência de instrução: README descreve explicitamente que o gate runtime requer o stack ativo e os passos runtime no `AGENTS.md` dizem o mesmo. A execução válida respeitou isso; o resultado ainda falhou pelo F03-CT3, não por pré-requisito ausente.

### F06-CT3 — caminhos, instruções e links: **NÃO VERIFICÁVEL**

- Confirmei existência dos caminhos locais citados no mapa do README: `docs/PRD.md`, `docs/features/F01/`…`F06/`, `AGENTS.md`, `.env.example`, `db/migrations/`, `src/`, `src/app.ts`, `project-state.json`, os cinco relatórios F01–F05 listados e `package.json`. Todos existem.
- Comandos/rotas locais do README e `AGENTS.md` foram confrontados com `package.json`, `docker-compose.yml` e execução: `docker compose up -d --wait`, `docker compose down`, `npm run gates`, `http://localhost:3000`, `/health` e o prefixo `/api/partner` correspondem à configuração observada. Os valores de demonstração são coerentes entre README, `.env.example` e defaults Compose.
- O README contém links nominais aos PRs #1–#5, mas não foi possível verificar destino, estado, merge ou visibilidade: `gh pr view` falhou por bloqueio de rede (`api.github.com`, conexão proibida). Logo não aprovo o item integralmente, que pede conferência dos links.

### F06-CT4 — independência, metadados e imutabilidade F01–F05: **NÃO VERIFICÁVEL**

- Os cinco caminhos de relatório apontados pelo estado existem. Todos declaram data, commit avaliado, branch, avaliador/ferramenta e evidência/resultado por CT. Os commits que adicionam os arquivos, conforme histórico local, são: F01 `d312c8a` às 01:27:26 −03; F02 `044be48` às 01:46:42 −03; F03 `9247e7a` às 02:56:44 −03; F04 `54bb0ff` às 03:05:22 −03; F05 `e8f449e` às 03:31:06 −03, todos em 2026-12-20. O histórico local mostra uma inclusão/commit de avaliação por caminho, sem commit posterior de alteração dos cinco relatórios até o HEAD avaliado.
- Há lacuna de independência verificável: os metadados Git de autoria dos cinco commits são o mesmo nome/e-mail (`eduardognery <78452194+eduardognery@users.noreply.github.com>`), igual ao autor dos commits correntes de integração/correção. Os textos se autodeclaram avaliações independentes, mas não há identificador de sessão/agente separado nem evidência externa de que avaliador e implementador eram identidades distintas. Conforme README, histórico Git prova integridade do caminho, não identidade. Não concluo que houve falta de independência; a independência não é demonstrável pelas evidências disponíveis.
- Não foi possível confirmar sessões/agentes externos. Essa limitação impede aprovar o CT4, apesar da evidência local de conteúdo e ausência de alteração posterior.

### F06-CT5 — `project-state.json` e todos os caminhos: **REPROVADO**

- JSON é sintaticamente legível; `updatedAt` é `2026-12-20`. F01–F05 estão como `approved` e cada `latestApprovedReport` foi aberto e existe.
- F06 está como `in_progress` e `latestApprovedReport: null`. Isso é coerente com a nota no README/AGENTS de que F06 aguarda avaliação independente aprovada, mas não satisfaz o critério CT5 de todas as features concluídas com relatório aprovado mais recente existente para cada uma. Não alterei o estado.

### F06-CT6 — PRs/branches e sobreposição temporal de wave: **NÃO VERIFICÁVEL**

- O clone contém refs `origin/feature/F01-identidade-acesso`, `origin/feature/F02-eventos-gestao`, `origin/feature/F03-ingressos-capacidade-gateway`, `origin/feature/F04-api-parceiros`, `origin/feature/F05-checkin-painel` e `origin/feature/F06-harness-entrega`, além de `main`. Há commits de merge locais para F01/F02 e F04/F05 em horários próximos (20/12, 22:48:15/22:48:37 −03 para F01/F02; 23:40:34 e 00:48:58 −03 para F03/F04/F05) e merge de F06 em 14:00:32 −03.
- Esses dados não demonstram o intervalo entre primeiro e último commit de cada PR nem simultaneidade de trabalho em branches separadas. O clone local também não fornece metadados completos de PR para os links #1–#5; consulta à API GitHub foi bloqueada por rede. Assim não afirmo cumprimento nem descumprimento da wave com evidência suficiente.

### F06-CT7 — README versus ambiente e artefatos: **NÃO VERIFICÁVEL**

- Verificado localmente: pré-requisitos documentados são compatíveis com o ambiente (Node 24.22.3 satisfaz Node 22.18+; Docker Compose v5.7.1); comandos funcionam; app/health URLs e porta 3000 correspondem ao Compose; PostgreSQL usa 5433; seed inicializa e login de Organizadora A retorna 200; a chave/credenciais são valores locais de demonstração que coincidem com defaults Compose e `.env.example`.
- O README informa `down` sem apagar volume persistente; o compose define `postgres_data` nomeado, consistente com a configuração. O `Dockerfile` usa Node 24, sem conflito material com o mínimo documentado.
- Há links de PR e decisão de entrega declarados, mas sem verificação do estado/publicação remotos devido à indisponibilidade de GitHub nesta execução. Portanto a checagem completa contra “artefatos publicados” e PRs não pôde ser fechada.

## Evidências adicionais e limitações

- Commit/branch/limpeza: `git rev-parse HEAD` = `b786f2a8700dc5e4b9f374f75d0b2ee20badda6e`; branch `main`; `git status --short` vazio antes da avaliação. Ao final, alterações de trabalho do gate permaneceram ignoradas/local; nenhum arquivo versionado fora deste relatório foi alterado.
- PRs: todos os cinco `gh pr view` falharam com erro de conexão a `api.github.com` por restrição de rede; não se atribuiu estado presumido.
- O gate gerou fixtures no volume local da avaliação, e `docker compose down` removeu containers/rede, mas preserva o volume `postgres_data` conforme Compose. Não executei `down -v` nem apaguei dados/volume.
- Nenhum código de produto, relatório F01–F05 ou `project-state.json` foi alterado; nenhum commit foi criado.
