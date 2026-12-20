import test from "node:test";
import assert from "node:assert/strict";
import { createManagementExtension } from "../../src/features/check-in/management-extension.ts";

function ticketService({ result = "accepted", panel = { confirmed: 3, pending: 2, checkedIn: 1, availableSeats: 5, revenueCents: 3598, refunded: 1 } } = {}) {
  const calls = [];
  return {
    calls,
    service: {
      async checkIn(eventId, code) { calls.push(["checkIn", eventId, code]); return result; },
      async getEventPanel(eventId) { calls.push(["panel", eventId]); return panel; },
    },
  };
}

test("renders F05 metrics and a scoped check-in form for the management page", async () => {
  const fake = ticketService();
  const extension = createManagementExtension(fake.service);
  const html = await extension.render({ id: "evt_one", status: "published" });
  assert.match(html, /action="\/manage\/events\/evt_one\/check-in"/);
  assert.match(html, /Ingressos confirmados<\/dt><dd>3/);
  assert.match(html, /Ingressos pendentes<\/dt><dd>2/);
  assert.match(html, /Check-ins<\/dt><dd>1/);
  assert.match(html, /Vagas disponíveis<\/dt><dd>5/);
  assert.match(html, /R\$ 35,98/);
  assert.match(html, /Ingressos estornados<\/dt><dd>1/);
  assert.deepEqual(fake.calls, [["panel", "evt_one"]]);
});

test("renders the exact success and validation messages as escaped status feedback", async () => {
  const expectations = [
    ["invalid", "Ingresso inválido para este evento"],
    ["cancelled", "Evento cancelado"],
    ["unconfirmed", "Ingresso não confirmado"],
    ["used", "Ingresso já utilizado"],
    ["accepted", "Entrada liberada"],
  ];
  for (const [result, message] of expectations) {
    const fake = ticketService({ result });
    const extension = createManagementExtension(fake.service);
    assert.equal(await extension.checkIn("evt_one", "CAT-ONE"), message);
    const html = await extension.render({ id: "evt_one", status: "published" }, message);
    assert.ok(html.includes(`<p role="status">${message}</p>`));
    assert.deepEqual(fake.calls[0], ["checkIn", "evt_one", "CAT-ONE"]);
    assert.deepEqual(fake.calls[1], ["panel", "evt_one"]);
  }
});

test("escapes a supplied check-in feedback message", async () => {
  const extension = createManagementExtension(ticketService().service);
  const html = await extension.render({ id: "evt_one", status: "published" }, "<script>alert(1)</script>");
  assert.doesNotMatch(html, /<script>/);
  assert.match(html, /&lt;script&gt;/);
});
