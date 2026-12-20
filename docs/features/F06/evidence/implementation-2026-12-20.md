# Evidência de implementação e execução — F06

## Identificação

- **Data:** 2026-12-20 (America/Sao_Paulo)
- **Commit avaliado:** `61c9811761244441f2d45ab53115d4b3951a3368` (`feature/F06-harness-entrega`)
- **Executor:** Codex nesta sessão; validação da implementação, não avaliação independente.
- **Ambiente:** Windows PowerShell 5.1; Node.js `v24.22.3`; Docker Compose `v5.8.1`; PostgreSQL 17 Alpine.
- **Integridade:** no início e ao final, `git status --short --branch` mostrou `feature/F06-harness-entrega...origin/feature/F06-harness-entrega`, sem alterações locais. O relatório foi criado após a validação; não foi incluído no commit avaliado.
- **Isolamento CT1:** projeto Compose `catraca-f06`, portas de host `13000` (app) e `15433` (DB), volume isolado. Não foram usados os serviços, portas ou volume do F05. No fim, containers, rede, portas e volume temporário foram removidos.

## Resultado executivo

| Critério | Resultado |
|---|---|
| F06-CT1 | PARCIAL — runtime/seed/teardown passaram no branch F06; pré-condição de clone limpo da principal não atendida |
| F06-CT2 | PARCIAL — `npm run gates` passou, mas faltam gates previstos de lint e concorrência/integracão runtime; execução não foi em `main` |
| F06-CT3 | PARCIAL — caminhos mapeados existem e endpoints/credenciais constam; README não lista links de PR |
| F06-CT4 | PARCIAL — evidências aprovadas F01–F05 têm metadados e histórico sem edição posterior observada; ainda não há avaliação independente F06 |
| F06-CT5 | NÃO ATENDIDO — estado mantém F06 `in_progress` e sem relatório aprovado |
| F06-CT6 | APROVADO — PRs de waves separadas estão mergeados e os intervalos de commits se sobrepõem |
| F06-CT7 | PARCIAL — faltam links de PR no README |

**Veredito:** F06 não está aprovada pelo contrato. CT1 demonstrou o ciclo local isolado, mas não no clone limpo de `main`; CT2 não cobre todos os gates requeridos; CT5 e a avaliação independente F06 permanecem pendentes.

## Evidência por CT

### F06-CT1 — startup, seed, teardown e segunda subida

- Como a precondição literal pede clone limpo de `main`, mas a validação foi solicitada neste worktree F06, executei no commit acima e registro essa divergência.
- Inspeção inicial: `docker compose -p catraca-f06 ps -a` não listou containers; portas dedicadas `13000` e `15433` sem listeners.
- Startup inicial, com build para garantir a imagem do commit: `docker compose -p catraca-f06 up -d --build --wait`, usando `WEB_PORT=13000` e `DB_HOST_PORT=15433`. App e DB ficaram `healthy`; logs confirmaram migrations e seed de três usuários.
- `GET http://localhost:13000/health`: HTTP `200`, `{"status":"ok","database":"ok"}`.
- Login seed: a primeira chamada foi malformada pelo quoting de argumentos em PowerShell/curl e recebeu `500`; o log apontou JSON inválido. Repeti com `Invoke-WebRequest -UseBasicParsing` e JSON criado via `ConvertTo-Json`: HTTP `200`, principal `usr_organizer_a`, papel `organizer`. Não registrei cookie.
- `docker compose -p catraca-f06 down`: containers e rede removidos; portas dedicadas fechadas.
- Segunda subida: `docker compose -p catraca-f06 up -d --wait`; app e DB ficaram `healthy`; health voltou a `200` e o login seed a `200 organizer`.
- Teardown final: `docker compose -p catraca-f06 down`; depois removi somente o volume criado pelo teste (`catraca-f06_postgres_data`) e confirmei ausência de containers/volume e listeners nas portas de teste.
- **Resultado:** o comportamento observado de startup, seed, health, login, teardown e nova subida passou; CT1 é parcial pela branch/precondição diferente.

### F06-CT2 — gates

- Comando executado: `npm.cmd run gates` (PowerShell; equivalente ao `npm run gates` do contrato).
- Saída: build passou; `tsc --noEmit -p tsconfig.json` passou; Node test runner: **30 testes, 30 pass, 0 fail**; código de saída `0`.
- Os testes incluem router Partner e integração HTTP em processo da factory, mas o gate não tem lint dedicado nem teste runtime de rajadas/concorrência com PostgreSQL. Também não foi executado em clone limpo da branch principal.
- **Resultado:** execução do comando passou; o conteúdo esperado pelo CT2 não está completo.

### F06-CT3 — mapa de artefatos

- Verifiquei com `Test-Path` os links locais extraídos do README: `.env.example`, `AGENTS.md`, `db/migrations/`, F01–F06, `docs/PRD.md`, `project-state.json`, `src/`, `src/app.ts` e `docs/features/F03/contrato.md`; todos existem.
- README documenta URL Web, health, base Partner, header/chave de demonstração e as três contas seed de demonstração, além de comandos e mapa.
- **Pendência:** não há lista de links de PR no README, embora links de PR constem como evidência esperada neste CT e sejam exigidos no CT7.
- **Resultado:** parcial.

### F06-CT4 — independência e integridade dos relatórios

- `project-state.json` aponta relatórios aprovados existentes para F01–F05. Cada um contém commit avaliado e veredito aprovado; os relatórios inspecionados identificam avaliador/revisão independente.
- `git log --follow` retornou um commit de inclusão para cada caminho apontado, sem commit posterior modificando o relatório:
  - F01: `d312c8a` — Avaliação F01; commit avaliado `1187c13805651119f73e92780c4271e315d9d002`.
  - F02: `044be48` — Avaliação F02; commit avaliado `213aeaa8f6c6b20f5f49ab1a51d69e0f9372833b`.
  - F03: `9247e7a` — Avaliação F03; commit avaliado `34d12914491badb3ddfdc3ec753d17795615dbbe`.
  - F04: `54bb0ff` — Avaliação F04; commit avaliado `9247e7aa3ec9baa1a1a11eb0226fd20f31f05056`.
  - F05: `e8f449e` — Avaliação F05; commit avaliado `61e6451a9f237ea6e68f6e46d647203b18079b1c`.
- **Pendência:** não existe avaliação independente/relatório aprovado de F06. Este documento é evidência do executor, não se declara independente.
- **Resultado:** parcial.

### F06-CT5 — estado

- `project-state.json` foi parseado e cada caminho `latestApprovedReport` de F01–F05 foi aberto com sucesso.
- F06 aparece como `in_progress`, com `latestApprovedReport: null`; logo, o critério que exige todas as features concluídas e relatório aprovado para cada uma não passa.
- **Resultado:** não atendido.

### F06-CT6 — waves e PRs

Consulta somente leitura ao GitHub confirmou os PRs mergeados/visíveis. Commits das branches mostram sobreposição temporal:

| Wave | PR | Primeiro commit | Último commit | Merge |
|---|---|---|---|---|
| W1 F01 | [#1](https://github.com/eduardognery/mba-ia-desafio-catraca/pull/1) | `2026-12-19T21:34:05Z` | `2026-12-19T22:05:30Z` | `2026-12-20T01:48:15Z` |
| W1 F02 | [#2](https://github.com/eduardognery/mba-ia-desafio-catraca/pull/2) | `2026-12-19T20:43:21Z` | `2026-12-19T22:10:39Z` | `2026-12-20T01:48:37Z` |
| W3 F04 | [#4](https://github.com/eduardognery/mba-ia-desafio-catraca/pull/4) | `2026-12-20T03:05:21Z` | `2026-12-20T03:39:17Z` | `2026-12-20T03:48:58Z` |
| W3 F05 | [#5](https://github.com/eduardognery/mba-ia-desafio-catraca/pull/5) | `2026-12-20T03:09:35Z` | `2026-12-20T03:50:13Z` | `2026-12-20T03:50:47Z` |

Os intervalos de commits F01/F02 e F04/F05 se sobrepõem. **Resultado: aprovado.**

### F06-CT7 — README

- Conferidos no README: pré-requisitos (Docker Compose v2, Node.js 22.18+), comandos de startup/teardown/gates, URLs, credenciais/chave de demonstração, mapa de artefatos e decisões técnicas/de entrega.
- O README esclarece que não há implantação cloud neste MVP e que os gates são locais.
- **Pendência:** faltam links dos PRs mergeados no README. **Resultado: parcial.**

## Limites e fechamento

- Nenhum dado ou serviço F05 foi usado. O Compose de teste usou projeto, portas e volume exclusivos; todos foram removidos ao final.
- Não foi executado em clone limpo de `main`. A suíte local passou, mas não comprova os gates de lint e concorrência runtime descritos no contrato.
- Não alterei PRD, contratos, relatórios de avaliação anteriores ou estado das features durante esta validação.
