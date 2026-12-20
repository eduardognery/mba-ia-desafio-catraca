# Avaliação independente — F06 Harness e entrega

- **Data:** 2026-12-20 (America/Sao_Paulo)
- **Commit avaliado:** `46d5f755649c2eebd9981b7fc580bbef1134cc92`
- **Branch:** `main` (`HEAD` e `origin/main` no commit informado)
- **Avaliador:** Codex, avaliação independente nesta conversa
- **Ferramenta/modelo:** VS Code Agent Host, Codex GPT-6
- **Ambiente:** Windows PowerShell 5.1.26100.10248; Node.js v24.22.3; npm via `npm.cmd`; Docker Compose v5.8.1; PostgreSQL 17 Alpine em Compose.
- **Checkout inicial:** `git status --short --branch` mostrou `## main...origin/main`, sem alterações.
- **Escopo de escrita:** somente este novo relatório. Nenhum código de produto, relatório F01–F05 ou `project-state.json` foi editado; nenhum commit foi feito.

## Resultado resumido

| Critério | Resultado | Resumo |
|---|---|---|
| F06-CT1 | **APROVADO** | Duas subidas, healthcheck, login seed e teardown sem containers residuais foram observados. |
| F06-CT2 | **REPROVADO** | Gate passa, mas não cobre o escopo exigido pelo contrato (lint, contratos, integração e rajadas). |
| F06-CT3 | **REPROVADO** | Caminhos essenciais existem, porém README omite referências/links de PR e não mapeia relatórios individuais; AGENTS mantém instrução de gates obsoleta. |
| F06-CT4 | **NÃO VERIFICÁVEL** | Relatórios e históricos estão presentes/imutáveis, mas não há evidência independente suficiente de identidade/separação entre cada implementador e avaliador. |
| F06-CT5 | **APROVADO** | Todos os caminhos de relatório apontados no estado existem e correspondem a relatórios marcados como aprovados. |
| F06-CT6 | **NÃO VERIFICÁVEL** | Histórico comprova branches separadas e sobreposição de trabalho nas waves; não há evidência/link de PRs para confirmar que continuam visíveis no host remoto. |
| F06-CT7 | **REPROVADO** | README cobre pré-requisitos, execução local, URLs, credenciais demo, mapa e decisões, mas faltam links de PR e mapa explícito dos relatórios; há divergência de comandos em AGENTS. |

**Veredito geral: REPROVADO.** O harness operacional local e a seed foram confirmados, mas o gate não satisfaz o escopo normativo e a entrega não contém evidência/linkagem suficiente de PRs e independência de avaliadores.

## F06-CT1 — clone/harness, seed e teardown — APROVADO

**Procedimento observado:** checkout inicial limpo na `main` e no commit avaliado. Executei `docker compose up -d --build --wait` (exit code 0). Compose construiu a imagem Node 24, criou `catraca-db-1` e `catraca-app-1`; ambos ficaram `healthy`. `GET http://localhost:3000/health` respondeu `200 {"status":"ok","database":"ok"}`. Login HTTP com a conta seed documentada do Organizador A respondeu `200`.

Executei `docker compose ps`, que mostrou ambos os containers saudáveis e portas 3000/5433. Depois `docker compose down` removeu containers e network; `docker compose ps -a` não listou containers. Repeti `docker compose up -d --wait`; ambos ficaram saudáveis e o healthcheck voltou a `200`. Segundo `docker compose down` removeu novamente app, banco e network; `ps -a` ficou vazio. A consulta posterior às portas 3000/5433 não retornou listeners.

**Nota de escopo:** o clone avaliado já era um checkout local limpo; não criei um segundo clone físico. A seed foi comprovada pelo login funcional. Compose preserva o volume `postgres_data` no `down`, como documentado; os recursos de execução (containers/network/portas) foram removidos.

## F06-CT2 — gate e escopo exercitado — REPROVADO

Antes de instalar dependências, a primeira tentativa de `npm.cmd run gates` falhou porque `tsc` não estava instalado. Executei `npm.cmd ci` e então repeti o gate. Resultado final: exit code 0, `build`/`tsc -p`, `typecheck`/`tsc --noEmit -p` e Node test runner; **30 testes passaram, 0 falharam**.

O escopo real corresponde ao descrito no README e em `package.json`: build, typecheck e testes, incluindo testes HTTP em processo/composição Express. Não há lint dedicado; os testes não inicializam PostgreSQL nem exercitam integração runtime ou rajadas concorrentes. Isso diverge do F06-CT2 no contrato, que exige lint/typecheck/testes/contratos HTTP/integração e gate de rajadas. Portanto, o comando passou, mas o critério contratual não.

## F06-CT3 — mapa e instruções — REPROVADO

Confirmei existência de `docs/PRD.md`, spec/plano/contrato F06, README, AGENTS, Compose, Dockerfile, `.env.example`, `project-state.json` e os cinco relatórios referidos pelo estado. O README tem links relativos funcionais para PRD, diretórios F01–F06, AGENTS, `.env.example`, migrations, `src`, `project-state.json` e contrato/rotas Partner; documenta requisitos, comandos, endpoints e credenciais de demonstração. O `.env.example` está presente e contém valores de demonstração, não credenciais reais.

**Lacunas observadas:** README não contém URL/identificador de PRs e não aponta individualmente para os relatórios independentes F01–F05; ele apenas menciona que residem em `docs/features/*/evidence/`. `AGENTS.md` diz que gates de contrato, integração e concorrência “serão acrescentados com as features”, embora o estado final já tenha F01–F05 aprovadas e o F06 esteja finalizado no commit avaliado. README e AGENTS usam o comando `docker compose up -d --build --wait`; contrato/spec/PRD registram o comando público `docker compose up -d --wait` (o `--build` é acréscimo operacional explícito no README/AGENTS). A configuração real faz build/rebuild quando `--build` é fornecido, e a validação acima usou essa forma.

## F06-CT4 — independência, metadados e imutabilidade F01–F05 — NÃO VERIFICÁVEL

Os cinco caminhos apontados no `project-state.json` existem. Cada relatório identifica data/commit/branch e contém resultados por critério, evidências e limitações; a cobertura de ferramenta/modelo varia, e o relatório F01 não explicita modelo, enquanto F02–F05 identificam Codex/GPT-6 ou equivalente. `git log --all -- <caminho>` mostrou commits de adição separados para os relatórios: F01 `d312c8a…`, F02 `044be48…`, F03 `9247e7a…`, F04 `54bb0ff…` e F05 `e8f449e…`. Os commits constam na ancestralidade de `main`; `git diff 46d5f… --` sobre os diretórios de evidência F01–F05 e `project-state.json` não mostrou alterações posteriores no commit avaliado.

Os relatórios afirmam ser avaliações independentes, mas os artefatos disponíveis não oferecem identidade verificável de sessão/agente para cruzar implementador versus avaliador em cada feature. Commits e nomes genéricos de avaliador, sem autoria/sessão corroborada, não bastam para provar separação. Por isso, imutabilidade e presença foram verificadas, mas a independência requerida não é verificável a partir do repositório observado.

## F06-CT5 — estado e caminhos — APROVADO

Validei o JSON (`schemaVersion: 1`) e conferi os caminhos indicados. F01–F05 têm status `approved`, seus `latestApprovedReport` são strings não nulas e todos os cinco arquivos existem. F06 está `in_progress` e `latestApprovedReport` é `null`, coerente com uma avaliação F06 ainda não aprovada no estado avaliado. Nenhum caminho apontado está ausente.

## F06-CT6 — branches, PRs e sobreposição temporal — NÃO VERIFICÁVEL

O clone contém refs remotas separadas para `feature/F01-identidade-acesso`, `feature/F02-eventos-gestao`, `feature/F03-ingressos-capacidade-gateway`, `feature/F04-api-parceiros`, `feature/F05-checkin-painel` e F06, além de `origin/main`. A ancestralidade de `main` mostra commits merge para F01 em `2026-12-19T22:48:15-03:00`, F02 em `22:48:37-03:00`, F03 em `23:40:34-03:00`, F04 em `2026-12-20T00:48:58-03:00` e F05 em `00:50:46-03:00`.

Para W1, os commits de implementação F01 e F02 foram registrados às `2026-12-19T18:34:05-03:00` e `18:34:39-03:00`; seus commits de avaliação em branch aparecem às `19:05:30` e `19:10:39`, antes dos merges. Para W3, commits de implementação F04 (`2026-12-20T00:05:21-03:00`) e F05 (`00:09:35-03:00`) ocorreram em branches separadas e antes dos respectivos merges; portanto, há sobreposição temporal de desenvolvimento. Isto corrobora a condição de concorrência das waves no histórico Git.

Porém, README e artefatos consultados não registram links/números de PR. O histórico local contém merges, mas não prova que PRs estejam atualmente visíveis/mergeados no GitHub. Não inferi essa parte a partir dos commits e não consultei estado remoto de PR. Assim, o critério completo não é verificável.

## F06-CT7 — README contra ambiente e artefatos — REPROVADO

**Confirmado no README e no ambiente:** Docker Compose v2 como pré-requisito; Node >=22.18/npm; `docker compose up -d --build --wait`, `docker compose down`, `npm ci` e `npm run gates`; URL Web `localhost:3000`, health `/health` e base Partner; credenciais/chave de demonstração coincidem com defaults do Compose e `.env.example`; persistência em volume Compose; ausência de publicação cloud; decisões técnicas principais correspondem ao PRD/código/harness. A validação de runtime confirmou health, seed, portas e teardown.

**Divergências/omissões:** (1) README declara corretamente que o gate atual não tem lint dedicado nem suítes runtime PostgreSQL/concorrência, enquanto F06-CT2 do contrato exige esses elementos; `package.json` confirma o gate reduzido. (2) README não traz links de PRs nem lista dos cinco relatórios individuais, embora F06-AC3/AC7 peçam mapa/referências de relatórios e PRs. (3) `AGENTS.md` ainda caracteriza os gates de contrato/integração/concorrência como futuros, conflitando com o estado aprovado de F01–F05 e com o contrato F06. (4) O comando de subida documentado usa `--build`, diferente do texto literal do contrato; essa diferença foi registrada sem modificar os documentos.

## Limitações

- A API Docker inicialmente recusou acesso sob sandbox; a execução aprovada de Compose permitiu completar os ciclos. Um comando `docker compose ps` anterior ao primeiro start também foi bloqueado, então a situação inicial dos containers não foi comprovada por Docker; depois do teardown final, `ps -a` estava vazio e não havia listeners nas portas testadas.
- O clone foi o checkout fornecido, limpo e no SHA solicitado, não uma clonagem de rede independente. A execução de `npm ci` criou/atualizou somente dependências locais ignoradas; `git status` foi limpo antes do relatório.
- Não houve consulta ao host remoto do GitHub para comprovar visibilidade/status atual de PRs; os refs remotos locais e histórico Git não substituem essa evidência.
- O gate transitório sem dependências falhou por ausência de `tsc`; a avaliação do gate é baseada na repetição após `npm ci`, que terminou com exit code zero.
