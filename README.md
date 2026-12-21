# Catraca

MVP para venda e operação de ingressos em eventos pequenos. O projeto usa Node.js/TypeScript, Express, PostgreSQL com `pg`/SQL e páginas HTML renderizadas no servidor.

> O gate inclui lint, build/typecheck, testes, contratos HTTP e integração/rajadas runtime.

## Pré-requisitos

- Docker com Docker Compose v2.
- Node.js 22.18+ e npm para desenvolvimento local e gates.

## Como subir e derrubar

Na raiz do repositório:

```sh
docker compose up -d --wait
docker compose down
```

O Compose constrói a imagem se ela ainda não existir, aguarda o PostgreSQL e a aplicação, que aplica migrations e seed idempotente. Em checkout existente, rode `docker compose build app` antes do `up` quando quiser reconstruir após mudanças de código; `--build` não é necessário para clone limpo nem faz parte do comando público do PRD/contrato. A aplicação fica em `http://localhost:3000`; `GET /health` confirma aplicação e banco. O banco persiste no volume `postgres_data`; `down` encerra os containers sem apagar os dados.

Para desenvolvimento com variáveis locais, copie `.env.example` para `.env`, rode `npm ci`, `npm run build`, `npm run db:migrate`, `npm run db:seed` e `npm run start`. O PostgreSQL do Compose fica exposto no host pela porta `5433` por padrão.

## Gates

```sh
npm ci
npm run gates
```

O gate executa lint, build/typecheck, testes, contratos HTTP e integração/rajadas runtime. O último passo usa o coletor F03 e pode levar cerca de 90 segundos devido aos callbacks lentos. Suba primeiro o stack; configure `BASE_URL`, `PARTNER_API_KEY` e as variáveis de seed se diferirem dos defaults. O gate cria eventos de teste no banco corrente; prefira banco local descartável.

## URLs e credenciais de demonstração

- Web: `http://localhost:3000`
- Health: `http://localhost:3000/health`
- API de parceiros: `http://localhost:3000/api/partner` (rotas e contratos em [`docs/PRD.md`](./docs/PRD.md), seção 4.1)
- Chave partner: `catraca-local-partner-demo-key`, no header `X-Api-Key`.
- Organizador A: `organizador-a@catraca.local` / `OrganizadorA-local-demo-2026`
- Organizador B: `organizador-b@catraca.local` / `OrganizadorB-local-demo-2026`
- Participante: `participante@catraca.local` / `Participante-local-demo-2026`

Essas credenciais e a chave são exclusivamente locais/de demonstração. Não use estes valores em qualquer implantação pública. `.env` é ignorado pelo Git; `.env.example` contém somente valores demonstrativos.

## Mapa do projeto

- PRD e critérios: [`docs/PRD.md`](./docs/PRD.md)
- Specs/planos/contratos: [`docs/features/F01/`](./docs/features/F01/), [`docs/features/F02/`](./docs/features/F02/), [`docs/features/F03/`](./docs/features/F03/), [`docs/features/F04/`](./docs/features/F04/), [`docs/features/F05/`](./docs/features/F05/), [`docs/features/F06/`](./docs/features/F06/)
- Instruções para agentes: [`AGENTS.md`](./AGENTS.md)
- Configuração demonstrativa: [`.env.example`](./.env.example)
- Migrations SQL: [`db/migrations/`](./db/migrations/)
- Aplicação TypeScript: [`src/`](./src/)
- Composição Express injetável: [`src/app.ts`](./src/app.ts)
- Estado de features/relatórios: [`project-state.json`](./project-state.json)
- Relatórios independentes mais recentes: [F01](./docs/features/F01/evidence/independent-review-2026-12-20.md), [F02](./docs/features/F02/evidence/independent-review-2026-12-20-001.md), [F03](./docs/features/F03/evidence/independent-review-2026-12-20-002.md), [F04](./docs/features/F04/evidence/independent-review-2026-12-20-001.md) e [F05](./docs/features/F05/evidence/independent-review-2026-12-20-002.md)
- PRs integradas: [F01 #1](https://github.com/eduardognery/mba-ia-desafio-catraca/pull/1), [F02 #2](https://github.com/eduardognery/mba-ia-desafio-catraca/pull/2), [F03 #3](https://github.com/eduardognery/mba-ia-desafio-catraca/pull/3), [F04 #4](https://github.com/eduardognery/mba-ia-desafio-catraca/pull/4), [F05 #5](https://github.com/eduardognery/mba-ia-desafio-catraca/pull/5)
- Snapshot local consultado no GitHub em 2026-12-20 (UTC), com estado, base/head, commits e horários: [metadados dos PRs F01–F05](./docs/features/F06/evidence/github-pr-metadata-2026-12-20.json). O arquivo é uma fotografia da consulta e não substitui a verificação ao vivo dos links.

## Decisões técnicas

- Express atende HTML server-rendered e rotas HTTP; validação é explícita na camada de entrada.
- `pg`/SQL oferece controle visível das transações. Reserva de ingressos usa a mesma conexão e o lock por evento definido no contrato compartilhado, para que a capacidade seja segura entre canais.
- Preços são persistidos em centavos; cartão completo não é persistido; pagamento é simulado e assíncrono.
- As páginas são renderizadas no servidor para manter o MVP simples e sem uma aplicação cliente separada.

## Estado e decisões de entrega

[`project-state.json`](./project-state.json) aponta os relatórios independentes aprovados mais recentes de F01 a F05. Durante a avaliação, F06 pode permanecer `in_progress` e sem relatório aprovado. Se todos os demais CTs passarem, o avaliador fecha a feature atualizando README, AGENTS e `project-state.json` junto com o relatório final, em um único commit, conforme [`docs/features/F06/contrato.md`](./docs/features/F06/contrato.md). As avaliações registradas em `docs/features/Fxx/evidence/independent-review-YYYY-MM-DD[-xxx].md` foram executadas em sessões diferentes das de implementação, por agentes de contexto vazio. Identidade externa ou identificador de sessão não são necessários; a ausência desse identificador no relatório não significa que a separação não ocorreu. Relatórios em `docs/features/*/evidence/` são históricos e imutáveis; avaliações novas devem criar arquivo separado.

Não há implantação em cloud ou publicação de artefato neste MVP. Compose é o fluxo local de execução; `npm run gates` é executado localmente.
