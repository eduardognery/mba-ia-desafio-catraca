import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import { createApp } from "../dist/app.js";

async function withServer(app, action) {
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  try {
    const address = server.address();
    assert.ok(address && typeof address !== "string");
    await action(`http://127.0.0.1:${address.port}`);
  } finally {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
}

test("createApp injects identity resolution and partner credentials and exposes health", async () => {
  const resolutions = [];
  const app = createApp({
    auth: { registerParticipant() {}, authenticate() {}, getPrincipal() {}, endSession() {} },
    authorization: {
      resolvePrincipal: async (token) => {
        resolutions.push(token);
        return token === "demo-session" ? { id: "usr_demo", name: "Demo", email: "demo@example.test", role: "organizer" } : null;
      },
      requireRole: () => {},
      requireEventOwner: () => {},
    },
    pool: { query: async (sql) => { assert.equal(sql, "SELECT 1"); return { rows: [], rowCount: 0 }; } },
    events: {
      listPublishedEvents: async () => [],
      listOwnedEvents: async (principal) => { assert.equal(principal.id, "usr_demo"); return []; },
    },
    tickets: { getAvailableSeats: async () => 0 },
    managementExtension: { render: async () => "", checkIn: async () => "" },
    partnerApiKey: "f06-test-key",
  });

  await withServer(app, async (baseUrl) => {
    const health = await fetch(`${baseUrl}/health`);
    assert.equal(health.status, 200);
    assert.deepEqual(await health.json(), { status: "ok", database: "ok" });
    assert.equal(health.headers.get("x-content-type-options"), "nosniff");

    const anonymous = await fetch(`${baseUrl}/manage/events`);
    assert.equal(anonymous.status, 403);
    const organizer = await fetch(`${baseUrl}/manage/events`, { headers: { cookie: "catraca_session=demo-session" } });
    assert.equal(organizer.status, 200);
    assert.deepEqual(resolutions, [null, "demo-session"]);

    const partner = await fetch(`${baseUrl}/api/partner/events`, { headers: { "X-Api-Key": "f06-test-key" } });
    assert.equal(partner.status, 200);
    assert.deepEqual(await partner.json(), []);
  });
});

test("the delivery gate is database-independent and the Docker startup owns migrations and seed", async () => {
  const fs = await import("node:fs/promises");
  const packageJson = JSON.parse(await fs.readFile(new URL("../package.json", import.meta.url), "utf8"));
  const compose = await fs.readFile(new URL("../docker-compose.yml", import.meta.url), "utf8");
  const state = JSON.parse(await fs.readFile(new URL("../project-state.json", import.meta.url), "utf8"));
  assert.equal(packageJson.scripts.gates, "npm run lint && npm run build && npm run typecheck && npm test && npm run test:contract && npm run test:integration && npm run test:burst");
  assert.match(packageJson.scripts["start:container"], /db:migrate.*db:seed.*start/);
  assert.match(compose, /condition: service_healthy/);
  assert.match(compose, /test:\s*\[\"CMD\", \"node\", \"-e\", \"fetch\('http:\/\/127\.0\.0\.1:3000\/health'\)/);
  for (const id of ["F01", "F02", "F03", "F04", "F05"]) {
    assert.equal(state.features[id].status, "approved");
    await fs.access(new URL(`../${state.features[id].latestApprovedReport}`, import.meta.url));
  }
  assert.equal(state.features.F06.status, "in_progress");
});
