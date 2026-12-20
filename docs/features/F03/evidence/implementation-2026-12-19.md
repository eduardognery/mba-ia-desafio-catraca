# F03 — implementação e validação (2026-12-19)

## Escopo

- Adicionada persistência própria de tickets em `db/migrations/0003_f03_tickets.sql`.
- Implementados reserva transacional, captura do preço, disponibilidade, listagem/consulta, contagem de ocupação, cancelamento cooperativo e callback assíncrono do gateway em `src/features/tickets/ticketing-service.ts`.
- Testes unitários focados em reserva, validação, lotação e cancelamento cooperativo em `test/features/tickets/ticketing-service.test.js`.

## Evidência de validação

- `npm.cmd install`: executado porque `tsc` não estava instalado localmente; 92 pacotes adicionados, auditoria reportou 0 vulnerabilidades.
- Primeira execução de `npm.cmd run gates`: interrompida pelos parâmetros de propriedade TypeScript não suportados pelo modo strip-only do Node.
- Após a correção, `npm.cmd run gates`: exit code 0; `tsc --noEmit -p tsconfig.json` passou e `node --test` reportou 16 testes aprovados, 0 falhos, 0 ignorados.
- Docker/PostgreSQL e contratos exercitáveis de integração/concorrência não foram executados.

## Limites e decisões

- Worktree confirmado limpo antes da implementação em `C:/Users/edune/Documents/Full Cycle/Desafios/Desafio 8/Entregavel/mba-ia-desafio-catraca.worktrees.F03`, branch `feature/F03-ingressos-capacidade-gateway`.
- Foi autorizada uma migration isolada F03, sem editar/renomear migrations existentes; `src/server.ts` permaneceu inalterado para integração posterior.
- Os contratos de F03 aprovam a API interna de `TicketingService`, mas não definem paths de compra/listagem web nem assinatura do roteador/autorização. Para não inventar paths ou interfaces, esta entrega não registra rotas HTTP ou páginas web. A montagem final com F01/F02 continua pendente de contrato/interface.
- Divergência documental: as instruções gerais citam `PRD.md` na raiz, mas o PRD existente está em `docs/PRD.md`, conforme informado pelo solicitante. O arquivo não foi movido nem duplicado.
