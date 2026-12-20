# Avaliação independente F04 — API de parceiros

- **Data:** 2026-12-20 (UTC; respostas observadas entre 06:02:44 e 06:03 UTC)
- **Commit avaliado:** `9247e7aa3ec9baa1a1a11eb0226fd20f31f05056`
- **Branch:** `main`
- **Avaliador:** Codex, agente independente (GPT-6)
- **Ambiente:** Windows/PowerShell; Docker Compose; aplicação Node.js 24 Alpine e PostgreSQL 17 Alpine; `http://localhost:3000`; seed local de demonstração. `GET /health` respondeu `200 {"status":"ok","database":"ok"}`.
- **Chave:** o valor de `X-Api-Key` foi usado nos requests autenticados e está **redigido** neste relatório. Requests inválidos usaram valor deliberadamente diferente, também não registrado.

## Critério de avaliação

Conferi o PRD, a spec e o contrato F04 com respostas HTTP da aplicação neste commit. Para a precedência, comparei os resultados em cada ramo com a sequência normativa corpo → evento → capacidade. Para o domínio compartilhado, observei compra Partner, consulta por Partner, consulta de ticket Web, painel/check-in e transições após cancelamento. Não atribuo aprovação apenas à implementação ou a testes automatizados.

## Resultados

### F04-CT1 — autenticação nas três rotas: **APROVADO**

As seis chamadas foram executadas: cada rota abaixo foi solicitada sem `X-Api-Key` e com uma chave inválida. Em todos os casos o resultado foi HTTP `401`, corpo JSON exato `{"error":"unauthorized"}`, `Content-Type: application/json; charset=utf-8`.

| Método e path | Chave ausente | Chave inválida |
|---|---|---|
| `GET /api/partner/events` | `401` `{"error":"unauthorized"}` | `401` `{"error":"unauthorized"}` |
| `POST /api/partner/events/evt_nonexistent/purchases` (body válido) | `401` `{"error":"unauthorized"}` | `401` `{"error":"unauthorized"}` |
| `GET /api/partner/tickets/tkt_nonexistent` | `401` `{"error":"unauthorized"}` | `401` `{"error":"unauthorized"}` |

Evidência: requisições HTTP diretas ao app; chave ausente omitida e chave inválida propositalmente incorreta. Os corpos foram comparados literalmente.

### F04-CT2 — eventos publicados e disponibilidade: **APROVADO**

Criei três eventos novos como organizador A: rascunho `evt_b9c77cf5-9e2c-44e6-bbc9-b5a4d6732a82`; publicado `evt_f529878e-5417-4788-97a3-d6cd2f28324c` (capacidade 3, preço 1000 centavos); e publicado depois cancelado `evt_1821c1e7-5aee-46e2-81ba-39e5d5d0ff5c`. `GET /api/partner/events` com chave válida retornou `200` e inicialmente:

```json
[{"id":"evt_f529878e-5417-4788-97a3-d6cd2f28324c","name":"F04 CT2 published","startsAt":"2030-01-10T20:30:00-03:00","priceCents":1000,"availableSeats":3}]
```

O rascunho e o cancelado não estavam no array. Após uma compra Partner pendente no publicado, a listagem informou `availableSeats: 2`; após cancelar esse evento, ele deixou de aparecer. No evento cheio usado em CT4, a listagem mostrou `availableSeats: 0`. Campos, tipos (string/string/string/number/number) e offset `-03:00` correspondem ao contrato. A evidência de disponibilidade é consistente com ocupação `pending`/`confirmed` observada na compra e no painel.

### F04-CT3 — compra Partner e consulta imediata: **APROVADO**

Em `POST /api/partner/events/evt_f529878e-5417-4788-97a3-d6cd2f28324c/purchases`, body válido com e-mail de teste e cartão sintético final `0001`, resposta HTTP `202`:

```json
{"ticketId":"tkt_a015c592-1513-4da4-a4e8-afeb411450e1","code":"CAT-6C0DBD997AEC37788CE94E2A","status":"pending"}
```

A consulta imediata `GET /api/partner/tickets/tkt_a015c592-1513-4da4-a4e8-afeb411450e1` respondeu `200`:

```json
{"ticketId":"tkt_a015c592-1513-4da4-a4e8-afeb411450e1","code":"CAT-6C0DBD997AEC37788CE94E2A","eventId":"evt_f529878e-5417-4788-97a3-d6cd2f28324c","status":"pending","checkedIn":false}
```

A compra retornou no mesmo ciclo HTTP da chamada (sem aguardar gateway); disponibilidade passou de 3 para 2. A transição posterior do ticket é coberta em CT6.

### F04-CT4 — validação e precedência: **APROVADO**

Todos os requests de erro abaixo tinham chave válida. A execução ocorreu nesta ordem; os erros de corpo foram verificados contra evento vendável e ocorreram antes de disponibilidade, e os casos de evento usaram body válido.

| Ramo/request | Status e corpo observado | Comparação |
|---|---|---|
| Campo `buyerEmail` ausente, `POST /api/partner/events/{publishedId}/purchases` | `422 {"error":"invalid_request"}` | Conforme; corpo inválido tem precedência |
| E-mail malformado (`bad`) no mesmo path | `422 {"error":"invalid_request"}` | Conforme |
| Cartão com 3 dígitos no mesmo path | `422 {"error":"invalid_request"}` | Conforme |
| Body válido em `/api/partner/events/evt_does_not_exist/purchases` | `404 {"error":"event_not_available"}` | Conforme |
| Body válido em `/api/partner/events/evt_b9c77cf5-9e2c-44e6-bbc9-b5a4d6732a82/purchases` (rascunho) | `404 {"error":"event_not_available"}` | Conforme |
| Body válido no ID do evento cancelado CT2 | `404 {"error":"event_not_available"}` | Conforme |
| Evento cheio `evt_ab1d9936-155a-4e29-a92b-5f9667c65dde`: uma compra válida ocupou a única vaga (`202`); segunda compra válida | `409 {"error":"sold_out"}` | Conforme |

Todos os corpos de erro foram JSON exatos, com `Content-Type: application/json; charset=utf-8`. Assim, os resultados observados respeitam `422` antes de resolver evento/capacidade, seguido de `404` e então `409`.

### F04-CT5 — consulta Partner/Web/inexistente: **APROVADO**

O ticket Partner `tkt_ca61b8c6-e9cf-4609-ac75-f6e19a50119d` (evento `evt_ab1d9936-155a-4e29-a92b-5f9667c65dde`) foi consultado por `GET /api/partner/tickets/{ticketId}` e respondeu `200` com `ticketId`, `code`, `eventId`, `status: "confirmed"` e `checkedIn: false`.

Uma compra Web autenticada em `POST /events/evt_f529878e-5417-4788-97a3-d6cd2f28324c/purchases` respondeu `202`. `/my/tickets` retornou `200` e mostrou `CAT-42B306A5DEDE31C58850F225`, evento `F04 CT2 published`, `pending` e `1000 centavos`. O ID persistido correspondente (`tkt_a03dd9fc-de13-4aa7-bc98-a15f121b8958`) foi consultado na mesma rota Partner e respondeu `200` com:

```json
{"ticketId":"tkt_a03dd9fc-de13-4aa7-bc98-a15f121b8958","code":"CAT-42B306A5DEDE31C58850F225","eventId":"evt_f529878e-5417-4788-97a3-d6cd2f28324c","status":"cancelled","checkedIn":false}
```

Esse estado `cancelled` foi lido após o cancelamento de evento executado em CT6; `/my/tickets` havia mostrado o ticket como `pending` antes do cancelamento. Consulta de `tkt_does_not_exist` respondeu `404 {"error":"ticket_not_found"}`. A resposta cross-channel inclui exatamente os campos contratados.

### F04-CT6 — domínio compartilhado, gateway, capacidade, painel, check-in e cancelamento: **APROVADO**

Evidência conjunta em dois eventos:

1. No evento CT3, a compra Partner produziu ticket `pending`, reduziu vagas `3 → 2` e a consulta imediata observou o mesmo ticket no serviço comum. Após o callback rápido, a consulta do ticket Partner no evento cheio CT4 observou `confirmed`.
2. No evento cheio CT4 (`evt_ab1d9936-155a-4e29-a92b-5f9667c65dde`, capacidade 1), a listagem Partner passou a `availableSeats: 0`. O painel de gestão autenticado mostrou `1` ticket pendente antes do callback; depois, a consulta Partner mostrou `confirmed` e `checkedIn: false`. O POST do código Partner em `/manage/events/{eventId}/check-in` respondeu `200` com a mensagem literal `Entrada liberada`; a consulta Partner passou a `checkedIn: true`.
3. O cancelamento desse evento respondeu `303`. A consulta Partner subsequente mostrou o mesmo ID/código com `status: "refunded"` e `checkedIn: true`; o painel pós-cancelamento mostrou vagas `0` e ingressos estornados `1`. Isso confirma que o ticket Partner usa estado e operações compartilhados com painel/check-in/cancelamento.
4. Na consulta imediata do evento CT3, compra Partner + compra Web coexistiram no mesmo evento e a disponibilidade foi `1` de 3 (duas reservas pendentes); após cancelar o evento, ambas as consultas do respectivo ID mostraram `cancelled`. A consulta e o painel finais não listaram o evento cancelado para venda.

O resultado de gateway observado foi uma transição `pending → confirmed` para ticket Partner com final sintético `0001`, seguida de check-in e `confirmed → refunded` no cancelamento. A evidência é runtime, não inferida somente do código.

## Limitações e notas de execução

- A aplicação e o PostgreSQL foram iniciados com `docker compose up -d --wait`; a inicialização foi healthy. Os eventos foram criados nesse banco local descartável/seed de demonstração. Não executei `docker compose down`, para não interromper/remover serviços após a avaliação.
- Durante a coleta inicial, três requests inicialmente rotulados como “chave inválida” enviaram por engano a chave válida devido à forma como o helper estava configurado. Não usei esses resultados: repeti os três requests com um header deliberadamente incorreto; todos retornaram `401` como registrado em CT1.
- O endpoint Partner não expõe preço individual (`priceCents`) na consulta de ticket; por isso a comparação de preço individual não foi usada como critério de F04. O valor de listagem foi conferido em CT2 e o painel foi conferido para estados/capacidade/estorno em CT6.
- A carga concorrente de 30/40 requisições de F03 não faz parte dos seis CTs F04 e não foi executada. O domínio compartilhado de capacidade foi exercitado sequencialmente, com ocupação e disponibilidade observadas; não alego aqui teste de concorrência.
- Não executei `npm run gates`: os CTs solicitados são HTTP/integrados; não usei o gate como evidência substituta.

## Veredito geral

**APROVADO — 6/6 CTs F04 aprovados.** As rotas, status, JSON, campos, ordem de validação, disponibilidade e integração observada correspondem ao PRD e ao contrato F04 no commit avaliado. A chave de parceiro foi redigida em todo o relatório.
