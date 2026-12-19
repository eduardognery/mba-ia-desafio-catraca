# F04 — Contrato exercitável

## Pré-requisitos

- App/API e PostgreSQL em execução; chave de parceiro de teste carregada em variável/documentação local.
- Usar eventos novos para compra/lotação; registrar status e JSON integral sem divulgar segredo.
- Evidências: curl, status HTTP, headers relevantes e corpo JSON.

| Item | Mapeia PRD | Ação/comando | Resultado esperado | Evidência |
|---|---|---|---|---|
| F04-CT1 | F04-AC1 | Para cada uma das três rotas, chamar sem `X-Api-Key` e com chave errada. | Todas as seis chamadas retornam 401 e `{"error":"unauthorized"}`. | Comandos e status/corpos (chave redigida). |
| F04-CT2 | F04-AC2; cross F02→F04 | Listar eventos com chave válida; comparar rascunho, publicado e cancelado; conferir campos e seats. | Apenas publicado/não cancelado; `id`,`name`,`startsAt`,`priceCents`,`availableSeats`; seats conforme estado de tickets. | JSON e estado dos eventos/tickets de teste. |
| F04-CT3 | F04-AC3; cross F03→F04 | Fazer POST válido com cartão de resposta rápida e consultar imediatamente. | HTTP 202 com `ticketId`, `code`, `status: pending`, sem esperar gateway; vaga ocupada. | Tempo, resposta, ticket e seats. |
| F04-CT4 | F04-AC4 | Testar campo ausente, e-mail malformado, cartão sem 16 dígitos; evento inexistente/rascunho/cancelado com body válido; evento cheio com body válido. | Ordem e resultados: 422 `invalid_request`; 404 `event_not_available`; 409 `sold_out`. | Um comando/response por ramo e ordem validada. |
| F04-CT5 | F04-AC5 | Consultar ticket existente da API, ticket vendido na vitrine e ID inexistente. | 200 com `ticketId,code,eventId,status,checkedIn` para ambos os canais; 404 `ticket_not_found` no ausente. | Respostas JSON/status. |
| F04-CT6 | F04-AC6; cross F03→F04/F05 | Comprar via API, observar reserva, esperar gateway, check-in/painel e cancelar evento de teste. | Estado/capacidade comuns; ticket partner aparece no painel/check-in e sofre transição de cancelamento igual ao ticket web. | Sequência de HTTP, estado e painel. |

**Aprovação:** todos os campos, status, erros e precedência devem corresponder exatamente ao contrato; avaliação por agente distinto.
