# Avaliação independente F04 — API de parceiros

- **Data:** 2026-12-20
- **Commit avaliado:** `92883fed7585d346ef6f970808e96bcc00ab64f0`
- **Branch:** `feature/F04-api-parceiros`
- **Avaliador:** Codex, avaliador independente (sem contexto, mensagens ou conclusões do implementador)
- **Ferramenta/modelo:** Codex via Agent Host; Docker Compose, `curl.exe`, PowerShell 5.1 e PostgreSQL 17 local
- **Ambiente:** checkout limpo do commit; `docker compose build --no-cache app` e `docker compose up -d --wait`; aplicação em `http://localhost:3000`; banco Compose local
- **Chave usada:** `catraca-local-partner-demo-key` (registrada apenas como chave de demonstração; nenhuma chave real)

## Preparação e limitações

O primeiro start com imagem previamente cacheada encerrou por ausência de `dist/features/events/validation.js`. A imagem foi reconstruída sem cache a partir do commit avaliado; o `Dockerfile` desse commit copia o módulo e o ambiente então subiu saudável. `GET /health` respondeu `200 {"status":"ok","database":"ok"}`.

Foram criados no banco local, exclusivamente para esta avaliação, eventos identificados por `evt_eval_f04_*`. Havia dados persistentes de smoke anteriores no volume; as evidências abaixo distinguem os fixtures próprios. O servidor avaliado monta `auth` e `/api/partner`, mas não monta o router de eventos/gestão nem qualquer integração F05 (`src/server.ts`). Assim, os cenários de gestão, check-in e painel foram tentados quando havia URL aplicável e sua ausência foi registrada como falha observável, não inferida como conformidade.

## Resultados por critério

### F04-CT1 — APROVADO

Rotas exercitadas: `GET /api/partner/events`, `POST /api/partner/events/evt_eval_f04_pub_20261220/purchases` e `GET /api/partner/tickets/tkt_nonexistent_f04`; para cada uma foram feitas duas chamadas, uma sem `X-Api-Key` e outra com `X-Api-Key: redacted-invalid-key`.

Todas as seis respostas observadas foram:

```text
HTTP/1.1 401 Unauthorized
{"error":"unauthorized"}
```

O middleware de autenticação é comum às três rotas (`src/features/partners/partner-router.ts`) e compara a chave configurada sem expor o valor na resposta.

### F04-CT2 — APROVADO

Requisição: `GET /api/partner/events` com `X-Api-Key: catraca-local-partner-demo-key`.

Resposta observada: `HTTP 200`, array JSON. Nos fixtures próprios, o evento `evt_eval_f04_pub_20261220` apareceu como:

```json
{"id":"evt_eval_f04_pub_20261220","name":"F04 independent published","startsAt":"2027-12-20T15:00:00-03:00","priceCents":1234,"availableSeats":0}
```

O evento `evt_eval_f04_full_20261220` apareceu como publicado com `availableSeats: 0`. Os fixtures `evt_eval_f04_draft_20261220` (`draft`) e `evt_eval_f04_cancel_20261220` (`cancelled`) não apareceram. A listagem continha exatamente os campos contratuais nos itens observados; `startsAt` tinha offset `-03:00` e `priceCents`/`availableSeats` eram inteiros. Após compra Partner e ticket Web confirmados ocuparem as três vagas do evento publicado de capacidade 3, a API reportou `availableSeats: 0`, coerente com a ocupação `pending`/`confirmed` prevista em F03.

### F04-CT3 — APROVADO

Requisição válida, com cartão de resposta rápida final `0001`:

```http
POST /api/partner/events/evt_eval_f04_pub_20261220/purchases
X-Api-Key: catraca-local-partner-demo-key
Content-Type: application/json

{"buyerEmail":"immediate@example.test","cardNumber":"4111111111110001"}
```

Resposta observada: `HTTP 202` em 231 ms:

```json
{"ticketId":"tkt_c7da4423-b594-4e37-9219-9c881b87904f","code":"CAT-99A92C680DBA6BF509001920","status":"pending"}
```

Consulta imediata do mesmo ticket, em 44 ms, respondeu `HTTP 200`:

```json
{"ticketId":"tkt_c7da4423-b594-4e37-9219-9c881b87904f","code":"CAT-99A92C680DBA6BF509001920","eventId":"evt_eval_f04_pub_20261220","status":"pending","checkedIn":false}
```

O ticket ocupou uma vaga antes do callback; a primeira compra controlada (`tkt_266d887d-85b5-4360-a4de-4fa4e78ccb57`) foi consultada mais tarde e já estava `confirmed`, demonstrando a transição assíncrona sem alterar a resposta inicial.

### F04-CT4 — APROVADO

Todas as requisições usaram a rota `POST /api/partner/events/{eventId}/purchases` com chave válida. Corpos inválidos foram enviados antes de qualquer evento/capacidade:

| Caso | Status | Corpo observado |
|---|---:|---|
| `buyerEmail` ausente | 422 | `{"error":"invalid_request"}` |
| e-mail `not-an-email` | 422 | `{"error":"invalid_request"}` |
| cartão com 15 dígitos | 422 | `{"error":"invalid_request"}` |
| `evt_eval_f04_missing` + corpo válido | 404 | `{"error":"event_not_available"}` |
| `evt_eval_f04_draft_20261220` + corpo válido | 404 | `{"error":"event_not_available"}` |
| `evt_eval_f04_cancel_20261220` + corpo válido | 404 | `{"error":"event_not_available"}` |
| segunda compra válida no evento cheio `evt_eval_f04_full_20261220` | 409 | `{"error":"sold_out"}` |

A primeira compra no evento cheio foi aceita com `HTTP 202` e ticket `tkt_78ed44be-7d84-4d6f-a1aa-d35f4d2b4f42`, deixando a segunda tentativa em `sold_out`. A sequência observada confirma a precedência corpo → disponibilidade do evento → capacidade.

### F04-CT5 — APROVADO

| Requisição | Status | Corpo observado |
|---|---:|---|
| `GET /api/partner/tickets/tkt_c7da4423-b594-4e37-9219-9c881b87904f` (Partner) | 200 | `{"ticketId":"tkt_c7da4423-b594-4e37-9219-9c881b87904f","code":"CAT-99A92C680DBA6BF509001920","eventId":"evt_eval_f04_pub_20261220","status":"confirmed","checkedIn":false}` |
| `GET /api/partner/tickets/tkt_eval_f04_web_20261220` (ticket `channel=web`) | 200 | `{"ticketId":"tkt_eval_f04_web_20261220","code":"CAT-EVALWEB20261220","eventId":"evt_eval_f04_pub_20261220","status":"confirmed","checkedIn":false}` |
| `GET /api/partner/tickets/tkt_eval_f04_missing` | 404 | `{"error":"ticket_not_found"}` |

O ticket Web foi um fixture local persistido como `channel=web`, pois não há rota Web montada neste commit; a consulta Partner observou corretamente o mesmo formato de ticket compartilhado.

### F04-CT6 — REPROVADO

#### Evidência aprovada dentro do domínio compartilhado

Para `evt_eval_f04_ct6_20261220`, publicado, capacidade 2 e preço `2345`, foi feita compra Partner com cartão final `0003` (modo aprovado lento):

```text
POST /api/partner/events/evt_eval_f04_ct6_20261220/purchases
HTTP 202 em 67 ms
{"ticketId":"tkt_2dfa4399-faa6-4f25-a0a9-ba5720974ed0","code":"CAT-C9C0827DC147E4969A4CCB61","status":"pending"}
```

Após 2 segundos, a consulta respondeu `HTTP 200` com `status:"pending"`, `checkedIn:false`; a listagem respondeu `HTTP 200` com `availableSeats:1`. Após aproximadamente 37 segundos, a mesma consulta respondeu `HTTP 200` com `status:"confirmed"`, `checkedIn:false`. Portanto, compra, reserva, callback do gateway e consulta usam o domínio de tickets Partner e a capacidade compartilhada observável.

#### Falha de integração F02/F05

As tentativas de usar a gestão para concluir o restante do critério foram:

```text
GET  /manage/events/evt_eval_f04_ct6_20261220
HTTP 404
{"error":"not_found"}

POST /manage/events/evt_eval_f04_ct6_20261220/cancel
HTTP 404
{"error":"not_found"}
```

O `src/server.ts` avaliado não registra `createEventRouter` nem rotas de check-in/painel; a própria spec F05 descreve essas interfaces como responsabilidade de F05, mas elas não estão disponíveis no processo avaliado. Consequentemente não foi possível observar por HTTP check-in de ticket Partner, métricas do painel, cancelamento transacional do evento ou a transição Partner/Web `pending→cancelled`/`confirmed→refunded`. Como o critério exige confirmar todos esses consumidores do domínio compartilhado, a ausência das rotas é uma reprovação concreta de integração, não um caso de conformidade presumida.

## Limitações

- O volume PostgreSQL já continha fixtures de smoke; os eventos próprios desta avaliação foram prefixados com `evt_eval_f04_` e não foram usados para interpretar dados anteriores.
- A compra Web não pôde ser executada por HTTP porque as rotas Web/F02 não estão montadas; o ticket Web de CT5 foi inserido como fixture local para verificar a consulta de um registro `channel=web` pelo endpoint Partner.
- Não houve modificação de código de produto, migração destrutiva, commit ou alteração das evidências existentes. A única alteração no checkout foi este relatório.
- Sem rotas F02/F05, não foi possível provar via aplicação o cancelamento, check-in, painel ou precedência de autorização desses recursos.

## Veredito geral

**REPROVADO.** F04-CT1, CT2, CT3, CT4 e CT5 foram aprovados com status, corpos, paths e precedência observados. F04-CT6 foi reprovado porque, embora a compra Partner, a reserva, o gateway e a consulta compartilhada funcionem, o commit não expõe gestão, cancelamento, check-in ou painel necessários para confirmar a integração cross-feature exigida pelo PRD e pelo contrato.
