# F03 — Spec: Ingressos, capacidade e gateway

**Estado:** contrato compartilhado e stack de persistência aprovados; spec restante em draft para handoff.
**Responsabilidade:** domínio único de tickets, reserva de vaga, preço pago, códigos e transições de pagamento, consumido pela vitrine e API.

## Modelo compartilhado proposto

```ts
type TicketStatus = "pending" | "confirmed" | "declined" | "cancelled" | "refunded";
type TicketChannel = "web" | "partner";
type Ticket = {
  id: string; eventId: string; participantId: string | null; buyerEmail: string;
  channel: TicketChannel; code: string; status: TicketStatus;
  priceCents: number; checkedIn: boolean; createdAt: string;
};
```

`priceCents` é inteiro positivo; o cartão não é persistido. Somente `pending` e `confirmed` ocupam vaga. Disponibilidade = `0` para cancelado, caso contrário `capacity - count(pending, confirmed)` (nunca negativa). `declined`, `cancelled` e `refunded` não ocupam vaga. Código de check-in é único.

## API interna aprovada

`TicketingService.reserve({ eventId, channel, participantId?, buyerEmail, cardNumber }): Promise<Ticket>`; a mesma operação é usada pelos adaptadores Web e Partner. `getById(ticketId)`, `listForParticipant(participantId)` e `getAvailableSeats(eventId)` completam a fronteira de consulta. Para mutações de evento, F03 também expõe `countOccupied(eventId, client: PoolClient)` e `cancelForEvent(eventId, client: PoolClient)`. Serviços do consumidor não acessam tabelas de tickets diretamente.

Reserva em transação `READ COMMITTED` usando um `PoolClient` de `pg`: bloquear evento com `SELECT ... FOR UPDATE`, validar `published`/não cancelado, contar tickets ocupantes, rejeitar se lotado, persistir `pending` com `priceCents` capturado e commit. Todas as instruções da transação usam o mesmo cliente checked-out; nunca misturar `pool.query` com esta transação. Para F02, `countOccupied` e `cancelForEvent` recebem o cliente da transação iniciada pelo chamador, não fazem `BEGIN`/`COMMIT`/`ROLLBACK`, e não acessam/modificam a linha de evento; F02 bloqueia a linha de evento primeiro. Antes/depois do commit da reserva, o simulador deriva resultado e atraso do sufixo do cartão; após o commit agenda apenas resultado/horário, sem persistir o cartão. A linha de evento é o mutex comum a compra, redução de lotação e cancelamento; callback só altera ticket ainda `pending` em evento não cancelado. Cancelamento converte tickets ocupantes conforme status em até 10 s.

## Gateway

Modo padrão assíncrono e sem credencial real. Final `0001`: aprova em 2–5s; `0002`: recusa em 2–5s; `0003`: aprova em 30–40s; `0004`: recusa em 30–40s; demais: recusa em 2–5s. Cartão precisa ter 16 dígitos antes de criar ticket. A resposta de compra retorna `pending` sem esperar o gateway.

## Consome/provê

Consome principal do participante (F01) e evento/estado/capacidade/preço (F02). Provê compra/listagem, estado, preço, código e disponibilidade a F04/F05. Todos os adaptadores passam por este serviço, nunca por implementações paralelas.
