import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import express from "express";
import { createPartnerRouter } from "../../../src/features/partners/partner-router.ts";

const event = { id: "evt_one", name: "Show", startsAt: "2027-01-10T20:30:00-03:00", priceCents: 2500 };
const ticket = { id: "tkt_one", eventId: "evt_one", code: "CAT-ONE", status: "pending", checkedIn: false };

async function withApp(overrides, run) {
  const app = express();
  app.use(express.json());
  const events = { async listPublishedEvents() { return [event]; }, ...overrides.events };
  const tickets = {
    async getAvailableSeats() { return 3; },
    async reserve() { return ticket; },
    async getById(id) { return id === ticket.id ? ticket : null; },
    ...overrides.tickets,
  };
  app.use("/api/partner", createPartnerRouter({ apiKey: overrides.apiKey ?? "secret", events, tickets }));
  const server = createServer(app);
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  try { await run(`http://127.0.0.1:${server.address().port}`); }
  finally { await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve())); }
}

test("all partner routes reject missing and invalid API keys", async () => {
  await withApp({}, async (base) => {
    for (const [path, method] of [["/events", "GET"], ["/events/evt_one/purchases", "POST"], ["/tickets/tkt_one", "GET"]]) {
      for (const key of [undefined, "wrong"]) {
        const response = await fetch(`${base}/api/partner${path}`, {
          method, headers: { ...(key ? { "X-Api-Key": key } : {}), ...(method === "POST" ? { "Content-Type": "application/json" } : {}) },
          ...(method === "POST" ? { body: JSON.stringify({ buyerEmail: "a@b.com", cardNumber: "1234567890123456" }) } : {}),
        });
        assert.equal(response.status, 401);
        assert.deepEqual(await response.json(), { error: "unauthorized" });
      }
    }
  });
});

test("lists published event fields with shared availability", async () => {
  await withApp({}, async (base) => {
    const response = await fetch(`${base}/api/partner/events`, { headers: { "X-Api-Key": "secret" } });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), [{ ...event, availableSeats: 3 }]);
  });
});

test("validates purchase body before calling the shared reservation and returns 202", async () => {
  let reservations = 0;
  await withApp({ tickets: { async reserve() { reservations++; return ticket; } } }, async (base) => {
    const invalid = await fetch(`${base}/api/partner/events/evt_one/purchases`, {
      method: "POST", headers: { "X-Api-Key": "secret", "Content-Type": "application/json" }, body: JSON.stringify({ buyerEmail: "bad", cardNumber: "1" }),
    });
    assert.equal(invalid.status, 422);
    assert.deepEqual(await invalid.json(), { error: "invalid_request" });
    assert.equal(reservations, 0);
    const valid = await fetch(`${base}/api/partner/events/evt_one/purchases`, {
      method: "POST", headers: { "X-Api-Key": "secret", "Content-Type": "application/json" }, body: JSON.stringify({ buyerEmail: "buyer@example.com", cardNumber: "1234567890120001" }),
    });
    assert.equal(valid.status, 202);
    assert.deepEqual(await valid.json(), { ticketId: ticket.id, code: ticket.code, status: "pending" });
  });
});

test("maps unavailable and sold-out reservation errors and ticket lookup", async () => {
  for (const code of ["event_not_available", "sold_out"]) {
    await withApp({ tickets: { async reserve() { throw Object.assign(new Error(code), { code }); } } }, async (base) => {
      const response = await fetch(`${base}/api/partner/events/evt_missing/purchases`, {
        method: "POST", headers: { "X-Api-Key": "secret", "Content-Type": "application/json" }, body: JSON.stringify({ buyerEmail: "buyer@example.com", cardNumber: "1234567890120001" }),
      });
      assert.equal(response.status, code === "event_not_available" ? 404 : 409);
      assert.deepEqual(await response.json(), { error: code });
    });
  }
  await withApp({}, async (base) => {
    const found = await fetch(`${base}/api/partner/tickets/tkt_one`, { headers: { "X-Api-Key": "secret" } });
    assert.deepEqual(await found.json(), { ticketId: ticket.id, code: ticket.code, eventId: ticket.eventId, status: ticket.status, checkedIn: false });
    const missing = await fetch(`${base}/api/partner/tickets/missing`, { headers: { "X-Api-Key": "secret" } });
    assert.equal(missing.status, 404);
    assert.deepEqual(await missing.json(), { error: "ticket_not_found" });
  });
});
