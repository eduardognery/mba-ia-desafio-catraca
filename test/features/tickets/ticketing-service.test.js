import test from "node:test";
import assert from "node:assert/strict";
import { createTicketingService, TicketingError } from "../../../src/features/tickets/ticketing-service.ts";

const publishedEvent = { id: "evt_one", capacity: 2, price_cents: 1499, status: "published" };
const ticketRow = {
  id: "tkt_one", event_id: "evt_one", participant_id: "usr_one", buyer_email: "buyer@example.com",
  channel: "web", code: "CAT-ONE", status: "pending", price_cents: 1499, checked_in: false,
  created_at: new Date("2026-12-19T12:00:00Z"),
};

function fakePool({ event = publishedEvent, occupied = 0, inserted = ticketRow } = {}) {
  const calls = [];
  const client = {
    async query(sql, values = []) {
      calls.push({ sql, values });
      if (["BEGIN", "COMMIT", "ROLLBACK"].includes(sql)) return { rows: [], rowCount: 0 };
      if (sql.includes("FROM events WHERE id = $1 FOR UPDATE")) return { rows: event ? [event] : [], rowCount: event ? 1 : 0 };
      if (sql.startsWith("SELECT count(*)::int AS occupied")) return { rows: [{ occupied }], rowCount: 1 };
      if (sql.startsWith("INSERT INTO tickets")) return { rows: [inserted], rowCount: 1 };
      return { rows: [], rowCount: 0 };
    },
    release() { calls.push({ sql: "RELEASE", values: [] }); },
  };
  return { calls, client, pool: { async connect() { return client; }, async query() { throw new Error("unexpected pool query"); } } };
}

const reservation = { eventId: "evt_one", channel: "web", participantId: "usr_one", buyerEmail: "BUYER@example.com", cardNumber: "4242424242420001" };

test("reserves a pending ticket at the event's current price under the event row lock", async () => {
  const fake = fakePool();
  const scheduled = [];
  const service = createTicketingService({ pool: fake.pool, scheduleGateway: (...args) => scheduled.push(args) });
  const ticket = await service.reserve(reservation);
  assert.equal(ticket.status, "pending");
  assert.equal(ticket.priceCents, 1499);
  assert.equal(ticket.eventId, "evt_one");
  assert.equal(scheduled.length, 1);
  assert.equal(scheduled[0][1], "0001");
  const lock = fake.calls.findIndex(({ sql }) => sql.includes("FOR UPDATE"));
  const count = fake.calls.findIndex(({ sql }) => sql.startsWith("SELECT count(*)"));
  const insert = fake.calls.findIndex(({ sql }) => sql.startsWith("INSERT INTO tickets"));
  assert.ok(lock >= 0 && lock < count && count < insert);
  assert.equal(fake.calls.at(-2).sql, "COMMIT");
});

test("rejects sold out events without inserting a ticket", async () => {
  const fake = fakePool({ occupied: 2 });
  const service = createTicketingService({ pool: fake.pool, scheduleGateway: () => assert.fail("gateway must not be scheduled") });
  await assert.rejects(service.reserve(reservation), (error) => error instanceof TicketingError && error.code === "sold_out");
  assert.equal(fake.calls.some(({ sql }) => sql.startsWith("INSERT INTO tickets")), false);
  assert.equal(fake.calls.some(({ sql }) => sql === "ROLLBACK"), true);
});

test("rejects unavailable events and malformed card before creating a ticket", async () => {
  const fake = fakePool({ event: { ...publishedEvent, status: "draft" } });
  const service = createTicketingService({ pool: fake.pool, scheduleGateway: () => {} });
  await assert.rejects(service.reserve(reservation), { code: "event_not_available" });
  await assert.rejects(service.reserve({ ...reservation, cardNumber: "1234" }), { code: "invalid_request" });
  assert.equal(fake.calls.some(({ sql }) => sql.startsWith("INSERT INTO tickets")), false);
});

test("cancellation cooperates with the caller's transaction and only updates occupying statuses", async () => {
  const fake = fakePool();
  const service = createTicketingService({ pool: fake.pool, scheduleGateway: () => {} });
  await service.cancelForEvent("evt_one", fake.client);
  assert.equal(fake.calls.length, 1);
  assert.match(fake.calls[0].sql, /confirmed.*refunded.*pending.*cancelled/s);
  assert.match(fake.calls[0].sql, /status IN \('pending', 'confirmed'\)/);
});
