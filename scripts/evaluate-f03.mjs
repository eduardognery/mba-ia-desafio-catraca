import { writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";

const base = (process.env.BASE_URL ?? "http://localhost:3000").replace(/\/$/, "");
const apiKey = process.env.PARTNER_API_KEY ?? "catraca-local-partner-demo-key";
const organizer = {
  email: process.env.SEED_ORGANIZER_A_EMAIL ?? "organizador-a@catraca.local",
  password: process.env.SEED_ORGANIZER_A_PASSWORD ?? "OrganizadorA-local-demo-2026",
};
const participant = {
  email: process.env.SEED_PARTICIPANT_EMAIL ?? "participante@catraca.local",
  password: process.env.SEED_PARTICIPANT_PASSWORD ?? "Participante-local-demo-2026",
};
const partnerHeaders = { "X-Api-Key": apiKey, "Content-Type": "application/json" };
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const timestamp = () => new Date().toISOString();
const results = [];

function record(name, details, passed) {
  const item = { criterion: name, result: passed ? "APROVADO" : "REPROVADO", details };
  results.push(item);
  console.log(JSON.stringify({ at: timestamp(), ...item }));
  return item;
}

async function login(user) {
  const response = await fetch(`${base}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(user),
  });
  const cookie = response.headers.get("set-cookie")?.split(";")[0];
  if (response.status !== 200 || !cookie) throw new Error(`Login falhou: HTTP ${response.status}`);
  return cookie;
}

async function createPublishedEvent(cookie, tag, capacity = 5, priceCents = 1200) {
  const form = new URLSearchParams({
    name: `F03-${tag}-${Date.now()}`,
    startsAt: "2035-06-10T20:00",
    location: "Arena de avaliação",
    capacity: String(capacity),
    priceCents: String(priceCents),
  });
  const created = await fetch(`${base}/manage/events`, {
    method: "POST", headers: { Cookie: cookie, "Content-Type": "application/x-www-form-urlencoded" },
    body: form, redirect: "manual",
  });
  const location = created.headers.get("location");
  if (created.status !== 303 || !location) throw new Error(`Criação de evento falhou: HTTP ${created.status}`);
  const published = await fetch(`${base}${location}/publish`, { method: "POST", headers: { Cookie: cookie }, redirect: "manual" });
  if (published.status !== 303) throw new Error(`Publicação falhou para ${location}: HTTP ${published.status}`);
  return { id: location.split("/").at(-1), location, capacity, priceCents };
}

async function partnerPurchase(eventId, final = "0001") {
  const startedAt = Date.now();
  const response = await fetch(`${base}/api/partner/events/${eventId}/purchases`, {
    method: "POST", headers: partnerHeaders,
    body: JSON.stringify({ buyerEmail: `f03-${randomUUID()}@example.test`, cardNumber: `411111111111${final}` }),
  });
  const body = await response.json();
  return { channel: "partner", final, http: response.status, elapsedMs: Date.now() - startedAt, body };
}

async function webPurchase(eventId, cookie, final = "0001") {
  const startedAt = Date.now();
  const response = await fetch(`${base}/events/${eventId}/purchases`, {
    method: "POST", headers: { Cookie: cookie, "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ buyerEmail: participant.email, cardNumber: `411111111111${final}` }),
  });
  const html = await response.text();
  return { channel: "web", final, http: response.status, elapsedMs: Date.now() - startedAt, code: html.match(/Ingresso ([A-Z0-9-]+):/)?.[1] ?? null };
}

async function partnerTicket(ticketId) {
  const response = await fetch(`${base}/api/partner/tickets/${ticketId}`, { headers: { "X-Api-Key": apiKey } });
  return { http: response.status, body: await response.json() };
}

async function panel(event, cookie) {
  const response = await fetch(`${base}${event.location}`, { headers: { Cookie: cookie } });
  const html = await response.text();
  const values = {};
  for (const label of ["Ingressos confirmados", "Ingressos pendentes", "Vagas disponíveis", "Receita confirmada", "Ingressos estornados"]) {
    values[label] = html.match(new RegExp(`<dt>${label}</dt><dd>(.*?)</dd>`))?.[1] ?? null;
  }
  return { http: response.status, values };
}

async function participantTickets(cookie) {
  const response = await fetch(`${base}/my/tickets`, { headers: { Cookie: cookie } });
  return { http: response.status, html: await response.text() };
}

async function waitForTicket(ticketId, predicate, timeoutMs = 8000, intervalMs = 100) {
  const startedAt = Date.now();
  let last;
  while (Date.now() - startedAt <= timeoutMs) {
    last = await partnerTicket(ticketId);
    if (predicate(last.body?.status)) return { ...last, elapsedMs: Date.now() - startedAt };
    await sleep(intervalMs);
  }
  return { ...last, elapsedMs: Date.now() - startedAt, timedOut: true };
}

async function waitForWebCode(cookie, code, desiredStatus, timeoutMs = 8000, intervalMs = 100) {
  const startedAt = Date.now();
  let html = "";
  while (Date.now() - startedAt <= timeoutMs) {
    const listed = await participantTickets(cookie);
    html = listed.html;
    if (html.includes(`${code} — ${desiredStatus} —`)) return { http: listed.http, status: desiredStatus, elapsedMs: Date.now() - startedAt };
    await sleep(intervalMs);
  }
  return { http: 200, status: "not-observed", elapsedMs: Date.now() - startedAt };
}

async function cancel(event, cookie) {
  const startedAt = Date.now();
  const response = await fetch(`${base}${event.location}/cancel`, { method: "POST", headers: { Cookie: cookie }, redirect: "manual" });
  return { http: response.status, elapsedMs: Date.now() - startedAt };
}

const healthResponse = await fetch(`${base}/health`);
const health = await healthResponse.json();
if (healthResponse.status !== 200 || health.status !== "ok" || health.database !== "ok") throw new Error("Healthcheck indisponível; nenhum CT executado.");
console.log(JSON.stringify({ at: timestamp(), setup: "health", http: healthResponse.status, body: health }));
const organizerCookie = await login(organizer);
const participantCookie = await login(participant);

// CT1 — pending must occupy a seat before the gateway callback.
{
  const event = await createPublishedEvent(organizerCookie, "CT1", 5);
  const before = await panel(event, organizerCookie);
  const purchase = await webPurchase(event.id, participantCookie, "0001");
  const after = await panel(event, organizerCookie);
  const list = await participantTickets(participantCookie);
  record("F03-CT1", { eventId: event.id, before, purchase, after: after.values, visibleToParticipant: list.html.includes(purchase.code) },
    purchase.http === 202 && purchase.code && before.values["Vagas disponíveis"] === "5" && after.values["Ingressos pendentes"] === "1" && after.values["Vagas disponíveis"] === "4" && list.html.includes(purchase.code));
}

// CT2 — two independent 30-way Partner bursts, each with capacity five.
{
  const rounds = [];
  for (let round = 1; round <= 2; round++) {
    const event = await createPublishedEvent(organizerCookie, `CT2-${round}`, 5);
    const attempts = await Promise.all(Array.from({ length: 30 }, () => partnerPurchase(event.id)));
    const finalPanel = await panel(event, organizerCookie);
    rounds.push({ eventId: event.id, statuses: attempts.map((x) => x.http), accepted: attempts.filter((x) => x.http === 202).map((x) => x.body), panel: finalPanel.values });
  }
  record("F03-CT2", { rounds }, rounds.every((round) => round.statuses.filter((s) => s === 202).length === 5 && round.statuses.filter((s) => s === 409).length === 25 && round.panel["Ingressos pendentes"] === "5" && round.panel["Vagas disponíveis"] === "0"));
}

// CT3 — mixed concurrent channels, repeated with fresh events.
{
  const rounds = [];
  for (let round = 1; round <= 2; round++) {
    const event = await createPublishedEvent(organizerCookie, `CT3-${round}`, 5);
    const attempts = await Promise.all(Array.from({ length: 40 }, (_, i) => i % 2 === 0
      ? partnerPurchase(event.id)
      : webPurchase(event.id, participantCookie)));
    const finalPanel = await panel(event, organizerCookie);
    const owned = await participantTickets(participantCookie);
    const byChannel = Object.fromEntries(["partner", "web"].map((channel) => {
      const rows = attempts.filter((x) => x.channel === channel);
      return [channel, { accepted: rows.filter((x) => x.http === 202), rejected: rows.filter((x) => x.http === 409).length }];
    }));
    const partnerChecks = await Promise.all(byChannel.partner.accepted.map((x) => partnerTicket(x.body.ticketId)));
    const webPersisted = byChannel.web.accepted.every((x) => x.code && owned.html.includes(x.code));
    rounds.push({ eventId: event.id, byChannel, partnerChecks, webAcceptedPersisted: webPersisted, panel: finalPanel.values });
  }
  const accepted = rounds.flatMap((x) => [x.byChannel.partner.accepted.length, x.byChannel.web.accepted.length]);
  record("F03-CT3", { rounds }, rounds.every((x) => Number(x.panel["Ingressos pendentes"]) <= 5 && x.panel["Vagas disponíveis"] === String(5 - Number(x.panel["Ingressos pendentes"])) && x.partnerChecks.every((y) => y.http === 200 && ["pending", "confirmed"].includes(y.body.status)) && x.webAcceptedPersisted) && accepted[0] + accepted[1] <= 5 && accepted[2] + accepted[3] <= 5 && accepted[0] > 0 && accepted[2] > 0 && accepted[3] > 0);
}

// CT4 — record status-transition brackets, not just a late final status.
{
  const event = await createPublishedEvent(organizerCookie, "CT4", 8);
  const cases = [];
  for (const final of ["0001", "0002", "0003", "0004", "0005"]) {
    const purchase = await partnerPurchase(event.id, final);
    const started = Date.now();
    let lastPendingMs = 0;
    let terminal = null;
    while (Date.now() - started < 47000) {
      const observed = await partnerTicket(purchase.body.ticketId);
      const elapsedMs = Date.now() - started;
      if (observed.body.status !== "pending") { terminal = { status: observed.body.status, elapsedMs }; break; }
      lastPendingMs = elapsedMs;
      await sleep(100);
    }
    cases.push({ final, ticketId: purchase.body.ticketId, initialHttp: purchase.http, initialStatus: purchase.body.status, lastPendingMs, terminal });
  }
  const inRange = (row, min, max, status) => row.initialHttp === 202 && row.initialStatus === "pending" && row.terminal?.status === status && row.lastPendingMs <= max && row.terminal.elapsedMs >= min;
  record("F03-CT4", { eventId: event.id, cases }, inRange(cases[0], 2000, 5000, "confirmed") && inRange(cases[1], 2000, 5000, "declined") && inRange(cases[2], 30000, 40000, "confirmed") && inRange(cases[3], 30000, 40000, "declined") && inRange(cases[4], 2000, 5000, "declined"));
}

// CT5 — participant ownership and Partner lookup are distinct.
{
  const event = await createPublishedEvent(organizerCookie, "CT5", 5);
  const web = await webPurchase(event.id, participantCookie);
  const partner = await partnerPurchase(event.id);
  const list = await participantTickets(participantCookie);
  const partnerLookup = await partnerTicket(partner.body.ticketId);
  const missingResponse = await fetch(`${base}/api/partner/tickets/tkt_missing_f03_contract`, { headers: { "X-Api-Key": apiKey } });
  const missing = { http: missingResponse.status, body: await missingResponse.json() };
  record("F03-CT5", { eventId: event.id, web, partner, partnerLookup, participantHasWeb: list.html.includes(web.code), participantHasPartner: list.html.includes(partner.body.code), missing },
    web.http === 202 && partner.http === 202 && web.code !== partner.body.code && list.html.includes(web.code) && !list.html.includes(partner.body.code) && partnerLookup.http === 200 && missing.http === 404 && missing.body.error === "ticket_not_found");
}

// CT6 — individual historical prices and revenue before/after refund.
{
  const event = await createPublishedEvent(organizerCookie, "CT6", 5, 1200);
  const first = await webPurchase(event.id, participantCookie, "0001");
  const firstConfirmed = await waitForWebCode(participantCookie, first.code, "confirmed");
  // The Web-owned list is the contract surface exposing each paid price.
  const edit = await fetch(`${base}${event.location}`, {
    method: "POST", headers: { Cookie: organizerCookie, "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ name: `F03-CT6-${Date.now()}`, startsAt: "2035-06-10T20:00", location: "Arena de avaliação", capacity: "5", priceCents: "2400" }), redirect: "manual",
  });
  const second = await webPurchase(event.id, participantCookie, "0001");
  const secondConfirmed = await waitForWebCode(participantCookie, second.code, "confirmed");
  const beforeList = await participantTickets(participantCookie);
  const beforePanel = await panel(event, organizerCookie);
  const cancelled = await cancel(event, organizerCookie);
  const afterPanel = await panel(event, organizerCookie);
  const priced = beforeList.html.includes(`${first.code} — confirmed — 1200 centavos`) && beforeList.html.includes(`${second.code} — confirmed — 2400 centavos`);
  record("F03-CT6", { eventId: event.id, first, second, firstConfirmed, secondConfirmed, editHttp: edit.status, pricesVisible: priced, panelBefore: beforePanel.values, cancel: cancelled, panelAfter: afterPanel.values },
    first.http === 202 && second.http === 202 && firstConfirmed.status === "confirmed" && secondConfirmed.status === "confirmed" && edit.status === 303 && priced && beforePanel.values["Receita confirmada"] === "R$ 36,00" && cancelled.http === 303 && afterPanel.values["Receita confirmada"] === "R$ 0,00" && afterPanel.values["Ingressos estornados"] === "2");
}

// CT7 — cancel a slow pending ticket beside a confirmed one; observe after callback deadline.
{
  const event = await createPublishedEvent(organizerCookie, "CT7", 5);
  const startedAt = Date.now();
  const slow = await partnerPurchase(event.id, "0003");
  const fast = await partnerPurchase(event.id, "0001");
  const fastConfirmed = await waitForTicket(fast.body.ticketId, (status) => status === "confirmed", 8000, 100);
  const cancelled = await cancel(event, organizerCookie);
  const within10s = await Promise.all([slow, fast].map((x) => partnerTicket(x.body.ticketId)));
  const repeatedCancel = await cancel(event, organizerCookie);
  await sleep(Math.max(0, 46000 - (Date.now() - startedAt)));
  const afterCallback = await Promise.all([slow, fast].map((x) => partnerTicket(x.body.ticketId)));
  record("F03-CT7", { eventId: event.id, slow, fast, fastConfirmed, cancel: cancelled, within10s, repeatedCancel, afterCallback },
    slow.http === 202 && fast.http === 202 && fastConfirmed.body.status === "confirmed" && cancelled.http === 303 && cancelled.elapsedMs < 10000 && within10s[0].body.status === "cancelled" && within10s[1].body.status === "refunded" && repeatedCancel.http === 400 && afterCallback[0].body.status === "cancelled" && afterCallback[1].body.status === "refunded");
}

const summary = {
  evaluatedAt: timestamp(), baseUrl: base, result: results.every((x) => x.result === "APROVADO") ? "APROVADO" : "REPROVADO",
  criteria: results,
  note: "Harness runtime; avaliador independente deve inspecionar as evidências e registrar seu próprio veredito/relatório.",
};
const outIndex = process.argv.indexOf("--out");
if (outIndex >= 0 && process.argv[outIndex + 1]) {
  await writeFile(process.argv[outIndex + 1], `${JSON.stringify(summary, null, 2)}\n`, { flag: "wx" });
  console.log(JSON.stringify({ at: timestamp(), reportWritten: process.argv[outIndex + 1] }));
}
console.log(JSON.stringify({ summary: summary.result, counts: Object.fromEntries(["APROVADO", "REPROVADO"].map((status) => [status, results.filter((x) => x.result === status).length])) }));
if (summary.result !== "APROVADO") process.exitCode = 1;
