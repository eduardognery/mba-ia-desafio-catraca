# F06 — Spec: Harness e entrega

**Estado:** draft para handoff.  
**Responsabilidade:** ambiente repetível, seed/configuração, gates, instruções, mapa de artefatos e tracking de avaliação/entrega.

## Decisões e interfaces

- Runtime Node.js LTS; Express e `pg`/SQL; Compose inicia serviços necessários, inclusive PostgreSQL; gateway simulado padrão e sem credenciais externas.
- Comandos públicos: `docker compose up -d --wait`, `docker compose down`, `npm run gates`. Seed idempotente é executada pela subida ou incluída no fluxo automatizado equivalente.
- Nenhum segredo real; segredo de parceiro/sessões de demonstração configurado localmente e documentado de forma controlada no README conforme entrega.
- `npm run gates` inclui lint/typecheck/testes, contratos HTTP, integração e concorrência; gates não dependem de estado de execução anterior.
- README documenta endereços, pré-requisitos, credenciais de seed, chave API, comandos e mapa de PRD/features/relatórios/estado/AGENTS/PRs.
- Avaliadores são separados dos implementadores; relatórios são artefatos imutáveis e `project-state.json` aponta o relatório mais recente aprovado.

## Consome/provê

Consome interfaces e artefatos F01–F05 e provê ambiente/comandos/evidências ao avaliador. Não substitui a verificação ponta a ponta após integração; a entrega só se encerra após fluxo completo na branch principal.
