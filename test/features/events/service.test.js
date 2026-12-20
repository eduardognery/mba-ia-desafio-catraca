import test from "node:test";
import assert from "node:assert/strict";
import { createEventService } from "../../../src/features/events/event-service.ts";

const row = (overrides = {}) => ({
  id: "evt_test", owner_id: "usr_a", name: "Show", starts_at: new Date("2027-01-10T23:30:00Z"),
  location: "Arena", capacity: 10, price_cents: 1200, status: "published", ...overrides,
});

function transactionPool({ initial = row(), occupied = 2 } = {}) {
  const calls = [];
  const client = {
    async query(sql, values = []) {
      calls.push({ sql, values });
      if (sql === "BEGIN" || sql === "COMMIT" || sql === "ROLLBACK") return { rows: [], rowCount: 0 };
      if (sql.startsWith("SELECT id, owner_id")) return { rows: [initial], rowCount: 1 };
      if (sql.startsWith("UPDATE events")) {
        const updated = row({ ...initial, capacity: values[4] ?? initial.capacity, status: values[0] === "evt_test" && sql.includes("status = 'cancelled'") ? "cancelled" : initial.status });
        return { rows: [updated], rowCount: 1 };
      }
      throw new Error(`Unexpected SQL: ${sql}`);
    },
    release() { calls.push({ sql: "RELEASE", values: [] }); },
  };
  return {
    calls,
    client,
    pool: { async connect() { return client; }, async query() { throw new Error("Unexpected pool query"); } },
    occupied,
  };
}

test("rejects reducing capacity below pending plus confirmed occupancy and rolls back", async () => {
  const fake = transactionPool({ occupied: 4 });
  const service = createEventService({
    pool: fake.pool,
    countOccupied: async (_eventId, client) => { assert.equal(client, fake.client); return fake.occupied; },
    cancelForEvent: async () => {},
    authorizeOwner: () => true,
  });
  await assert.rejects(service.updateEvent("usr_a", "evt_test", { capacity: 3 }), { code: "capacity_below_occupancy" });
  assert.equal(fake.calls.some(({ sql }) => sql === "ROLLBACK"), true);
  assert.equal(fake.calls.some(({ sql }) => sql === "COMMIT"), false);
});

test("locks the event before invoking ticket cancellation in the same transaction", async () => {
  const fake = transactionPool();
  let callbackClient;
  const service = createEventService({
    pool: fake.pool,
    countOccupied: async () => 0,
    cancelForEvent: async (eventId, client) => { assert.equal(eventId, "evt_test"); callbackClient = client; fake.calls.push({ sql: "CANCEL_TICKETS", values: [] }); },
    authorizeOwner: () => true,
  });
  const result = await service.cancelEvent("usr_a", "evt_test");
  const lockIndex = fake.calls.findIndex(({ sql }) => sql.includes("FOR UPDATE"));
  const cancellationIndex = fake.calls.findIndex(({ sql }) => sql === "CANCEL_TICKETS");
  const updateIndex = fake.calls.findIndex(({ sql }) => sql.startsWith("UPDATE events"));
  assert.ok(lockIndex >= 0 && lockIndex < cancellationIndex && cancellationIndex < updateIndex);
  assert.equal(callbackClient, fake.client);
  assert.equal(result.status, "cancelled");
  assert.equal(fake.calls.at(-2).sql, "COMMIT");
});

test("does not return management data without organizer role and matching owner identity", async () => {
  const fake = transactionPool();
  fake.pool.query = async () => ({ rows: [row()], rowCount: 1 });
  const service = createEventService({
    pool: fake.pool,
    countOccupied: async () => 0,
    cancelForEvent: async () => {},
    authorizeOwner: () => true,
  });
  assert.equal(await service.getOwnedEvent({ id: "usr_b", role: "organizer" }, "evt_test"), null);
  assert.equal(await service.getOwnedEvent({ id: "usr_a", role: "participant" }, "evt_test"), null);
  assert.equal((await service.getOwnedEvent({ id: "usr_a", role: "organizer" }, "evt_test"))?.id, "evt_test");
});
