import test from "node:test";
import assert from "node:assert/strict";
import { createTicketingService } from "../../../src/features/tickets/ticketing-service.ts";

function fakePool({ ticket, eventStatus = "published", updateCount = 1, panelRow } = {}) {
  const calls = [];
  const client = {
    async query(sql, values = []) {
      calls.push({ sql, values });
      if (["BEGIN", "COMMIT", "ROLLBACK"].includes(sql)) return { rows: [], rowCount: 0 };
      if (sql.includes("FROM tickets WHERE code = $1")) return { rows: ticket ? [ticket] : [], rowCount: ticket ? 1 : 0 };
      if (sql.includes("SELECT status FROM events")) return { rows: eventStatus ? [{ status: eventStatus }] : [], rowCount: eventStatus ? 1 : 0 };
      if (sql.includes("FROM tickets WHERE id = $1 FOR UPDATE")) return { rows: ticket ? [ticket] : [], rowCount: ticket ? 1 : 0 };
      if (sql.startsWith("UPDATE tickets SET checked_in")) return { rows: updateCount ? [{ id: ticket.id }] : [], rowCount: updateCount };
      throw new Error(`Unexpected transaction SQL: ${sql}`);
    },
    release() { calls.push({ sql: "RELEASE", values: [] }); },
  };
  return {
    calls,
    pool: {
      async connect() { return client; },
      async query(sql, values = []) {
        calls.push({ sql, values });
        if (sql.includes("FROM events e LEFT JOIN tickets")) return { rows: panelRow ? [panelRow] : [], rowCount: panelRow ? 1 : 0 };
        throw new Error(`Unexpected pool SQL: ${sql}`);
      },
    },
  };
}

const confirmedTicket = { id: "tkt_partner", event_id: "evt_one", status: "confirmed", checked_in: false };

test("check-in validates code/event first, then cancellation, status and prior use", async () => {
  const missing = fakePool();
  assert.equal(await createTicketingService({ pool: missing.pool }).checkIn("evt_one", "MISSING"), "invalid");
  assert.equal(missing.calls.some(({ sql }) => sql.includes("FROM events")), false);

  const otherEvent = fakePool({ ticket: { ...confirmedTicket, event_id: "evt_two" } });
  assert.equal(await createTicketingService({ pool: otherEvent.pool }).checkIn("evt_one", "CODE"), "invalid");
  assert.equal(otherEvent.calls.some(({ sql }) => sql.includes("FROM events")), false);

  const cancelled = fakePool({ ticket: { ...confirmedTicket, status: "pending" }, eventStatus: "cancelled" });
  assert.equal(await createTicketingService({ pool: cancelled.pool }).checkIn("evt_one", "CODE"), "cancelled");
  assert.equal(cancelled.calls.some(({ sql }) => sql.includes("FOR UPDATE") && sql.includes("tickets")), false);

  const pending = fakePool({ ticket: { ...confirmedTicket, status: "pending" } });
  assert.equal(await createTicketingService({ pool: pending.pool }).checkIn("evt_one", "CODE"), "unconfirmed");
  assert.equal(pending.calls.some(({ sql }) => sql.startsWith("UPDATE tickets SET checked_in")), false);

  const used = fakePool({ ticket: { ...confirmedTicket, checked_in: true } });
  assert.equal(await createTicketingService({ pool: used.pool }).checkIn("evt_one", "CODE"), "used");
  assert.equal(used.calls.some(({ sql }) => sql.startsWith("UPDATE tickets SET checked_in")), false);
});

test("check-in serializes on the event and updates a partner ticket once", async () => {
  const fake = fakePool({ ticket: confirmedTicket });
  const result = await createTicketingService({ pool: fake.pool }).checkIn("evt_one", "CODE");
  assert.equal(result, "accepted");
  const eventLock = fake.calls.findIndex(({ sql }) => sql.includes("SELECT status FROM events") && sql.includes("FOR UPDATE"));
  const ticketLock = fake.calls.findIndex(({ sql }) => sql.includes("FROM tickets WHERE id = $1 FOR UPDATE"));
  const update = fake.calls.findIndex(({ sql }) => sql.startsWith("UPDATE tickets SET checked_in"));
  assert.ok(eventLock >= 0 && eventLock < ticketLock && ticketLock < update);
  assert.match(fake.calls[update].sql, /checked_in = false/);
  assert.equal(fake.calls.at(-2).sql, "COMMIT");
});

test("panel returns reconciled totals and zero availability for cancelled events", async () => {
  const panelRow = { capacity: 10, status: "cancelled", confirmed: 0, pending: 0, checked_in: 0, revenue_cents: 0, refunded: 2 };
  const fake = fakePool({ panelRow });
  assert.deepEqual(await createTicketingService({ pool: fake.pool }).getEventPanel("evt_one"), {
    confirmed: 0, pending: 0, checkedIn: 0, availableSeats: 0, revenueCents: 0, refunded: 2,
  });
  assert.match(fake.calls[0].sql, /LEFT JOIN tickets t ON t.event_id = e.id/);
  assert.doesNotMatch(fake.calls[0].sql, /channel\s*=/i);
});
