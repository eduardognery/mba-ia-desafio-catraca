# Catraca — instruções para agentes

## Fonte de verdade

- Siga `docs/PRD.md` como baseline de produto, interfaces, dependências, waves e critérios de aceite.
- A spec, o plano e o contrato da feature em `docs/features/Fxx/` definem o handoff específico. Se houver divergência, não crie comportamento novo silenciosamente: registre o conflito e proponha ajuste do PRD/contrato.
- Preserve os critérios cross-feature e use o domínio único de tickets para os canais Web e Partner.

## Comandos do projeto

Comandos públicos:

- Subir aplicação, banco e seed e aguardar healthchecks: `docker compose up -d --wait`
- Reconstruir a imagem após mudanças locais de código, quando necessário: `docker compose build app`
- Derrubar os serviços iniciados: `docker compose down`
- Gates: `npm run gates` (lint, build/typecheck, testes, contratos HTTP, integração e rajadas; os passos runtime requerem o stack local ativo).

Estado inicial da avaliação: F01–F05 aprovadas conforme `project-state.json`; F06 finalizada quanto ao harness e à entrega, podendo permanecer `in_progress` até o fechamento. Se todos os demais CTs passarem, o avaliador atualiza README, AGENTS e `project-state.json` junto com o relatório final em um único commit, conforme `docs/features/F06/contrato.md`.

Não declare um gate aprovado sem executá-lo e guardar evidência adequada.

## Regras técnicas e de colaboração

- Runtime Node.js LTS com TypeScript; Express serve HTTP/HTML; `pg`/SQL acessa PostgreSQL, fonte persistente.
- Não adicionar credenciais reais. Segredos locais ficam em `.env`, ignorado pelo Git; `.env.example` contém apenas valores de demonstração.
- Dinheiro é inteiro em centavos (`priceCents`). Nunca persistir número completo de cartão.
- Apenas tickets `pending` e `confirmed` ocupam capacidade. Reserva, alteração de capacidade e cancelamento devem coordenar-se por evento e respeitar transação/lock compartilhado.
- Gateway é simulado e assíncrono; callbacks não podem reverter o cancelamento.
- Todo acesso de gestão verifica papel e proprietário no servidor; check-in aplica a ordem do PRD.
- API partner mantém paths, status, JSON e prioridade de validação previstos no PRD.
- Prefira mudanças pequenas e focadas. Antes de alterar uma interface compartilhada, atualize contratos afetados e mapeie critérios/evidências.
- Não execute migrações destrutivas contra dados fora de ambiente local descartável. Não inclua segredos, tokens ou dumps no commit.

## Mapa dos artefatos

- Produto e critérios: `docs/PRD.md`.
- Specs, planos e contratos: `docs/features/F01/` a `docs/features/F06/`.
- Instruções de agentes: este `AGENTS.md`.
- Harness/configuração: `docker-compose.yml`, `Dockerfile`, `package.json`, `.env.example`, `db/migrations/` e `src/db/`.
- Estado das features e caminhos dos relatórios aprovados mais recentes: `project-state.json`.
