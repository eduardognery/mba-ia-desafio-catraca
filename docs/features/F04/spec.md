# F04 — Spec: API de parceiros

**Estado:** contrato compartilhado e stack HTTP/persistência aprovados; spec restante em draft para handoff.
**Responsabilidade:** adaptador HTTP autenticado para listagem de eventos, compra unitária e consulta de ticket.

## Interface HTTP externa

- `GET /api/partner/events` → `200` array `{id,name,startsAt,priceCents,availableSeats}` de eventos publicados/não cancelados.
- `POST /api/partner/events/{eventId}/purchases`, JSON `{buyerEmail,cardNumber}` (e-mail sintaticamente válido e cartão com exatamente 16 dígitos) → valida corpo antes de evento/capacidade; erros `422 invalid_request`, `404 event_not_available`, `409 sold_out`; sucesso `202 {ticketId,code,status:"pending"}`.
- `GET /api/partner/tickets/{ticketId}` → `200 {ticketId,code,eventId,status,checkedIn}`; inexistente `404 ticket_not_found`.
- As três exigem `X-Api-Key`; ausência/inválida → `401 {"error":"unauthorized"}`. JSON UTF-8, `Content-Type: application/json` nas respostas.

## Decisões de fronteira

Express implementa os route handlers e middleware; validação de entrada é explícita antes de domínio e resposta. Handler não reserva vaga nem altera tickets diretamente: converte HTTP em chamada ao `TicketingService` F03 e consultas F02. O serviço interno retorna erros de domínio tipados; adaptador os traduz para status/corpos acima. `availableSeats` deriva de F03. `startsAt` é serializado como ISO-8601 com offset; preço em inteiros de centavos. Segredo vem de configuração, nunca de código.

## Dependências

F02 para eventos publicáveis; F03 para compra, reserva, ticket e disponibilidade; F06 para configuração segura e testes HTTP.
