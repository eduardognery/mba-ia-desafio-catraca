import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";

const baseUrl = process.env.F05_BASE_URL ?? "http://localhost:3000";
const suffix = randomUUID().replaceAll("-", "").slice(0, 12);
const ids = {
  ownerEvent: `evt_f05_owner_${suffix}`,
  metricsEvent: `evt_f05_metrics_${suffix}`,
  otherEvent: `evt_f05_other_${suffix}`,
  cancelledEvent: `evt_f05_cancelled_${suffix}`,
  wrongEventTicket: `tkt_f05_wrong_${suffix}`,
  cancelledTicket: `tkt_f05_cancelled_${suffix}`,
  pendingTicket: `tkt_f05_pending_${suffix}`,
  usedTicket: `tkt_f05_used_${suffix}`,
  successTicket: `tkt_f05_success_${suffix}`,
  raceTicket: `tkt_f05_race_${suffix}`,
  metricUsed: `tkt_f05_metric_used_${suffix}`,
  metricPartner: `tkt_f05_metric_partner_${suffix}`,
  metricPending: `tkt_f05_metric_pending_${suffix}`,
  metricRefunded: `tkt_f05_metric_refunded_${suffix}`,
  metricDeclined: `tkt_f05_metric_declined_${suffix}`,
};
const codes = Object.fromEntries(Object.keys(ids).filter((key) => key.endsWith("Ticket") || key.startsWith("metric")).map((key) => [key, `F05-${suffix}-${key}`]));
const keys = {
  owner: ["organizador-a@catraca.local", "OrganizadorA-local-demo-2026"],
  other: ["organizador-b@catraca.local", "OrganizadorB-local-demo-2026"],
  participant: ["participante@catraca.local", "Participante-local-demo-2026"],
};
const sessions = {};
const results = [];

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function request(path, { method = "GET", body, cookie, apiKey } = {}) {
  const headers = {};
  if (body !== undefined) headers["Content-Type"] = "application/x-www-form-urlencoded";
  if (cookie) headers.Cookie = cookie;
  if (apiKey) headers["X-Api-Key"] = apiKey;
  const response = await fetch(new URL(path, baseUrl), { method, headers, body });
  return { status: response.status, text: await response.text(), headers: response.headers };
}

async function login([email, password]) {
  const response = await fetch(new URL("/auth/login", baseUrl), {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password }),
  });
  const setCookie = response.headers.get("set-cookie");
  assert(response.status === 200 && setCookie, `login failed for ${email}: HTTP ${response.status}`);
  return setCookie.split(";")[0];
}

function sqlLiteral(value) {
  return `'${String(value).replaceAll("'", "''")}'`;
}

function psql(sql) {
  execFileSync("docker", ["compose", "exec", "-T", "db", "psql", "-v", "ON_ERROR_STOP=1", "-U", "catraca", "-d", "catraca", "-Atc", sql], { stdio: "pipe" });
}

function ticket(id, event, channel, status, priceCents, checkedIn = false) {
  return `INSERT INTO tickets (id,event_id,buyer_email,channel,code,status,price_cents,checked_in)
    VALUES (${sqlLiteral(ids[id])},${sqlLiteral(ids[event])},'f05-${suffix}@example.test',${sqlLiteral(channel)},${sqlLiteral(codes[id])},${sqlLiteral(status)},${priceCents},${checkedIn})`;
}

async function setup() {
  const event = (id, status, capacity = 30) => `INSERT INTO events (id,owner_id,name,starts_at,location,capacity,price_cents,status)
    VALUES (${sqlLiteral(ids[id])},'usr_organizer_a','F05 evaluation ${suffix}',now()+interval '14 days','Local',${capacity},2500,${sqlLiteral(status)})`;
  psql(`BEGIN;
    ${event("ownerEvent", "published")};
    ${event("metricsEvent", "published", 12)};
    ${event("otherEvent", "published")};
    ${event("cancelledEvent", "cancelled")};
    ${ticket("wrongEventTicket", "otherEvent", "web", "confirmed", 2000)};
    ${ticket("cancelledTicket", "cancelledEvent", "web", "confirmed", 2000)};
    ${ticket("pendingTicket", "ownerEvent", "web", "pending", 2000)};
    ${ticket("usedTicket", "ownerEvent", "web", "confirmed", 2000, true)};
    ${ticket("successTicket", "ownerEvent", "partner", "confirmed", 2000)};
    ${ticket("raceTicket", "ownerEvent", "web", "confirmed", 2000)};
    ${ticket("metricUsed", "metricsEvent", "web", "confirmed", 1234, true)};
    ${ticket("metricPartner", "metricsEvent", "partner", "confirmed", 1001)};
    ${ticket("metricPending", "metricsEvent", "web", "pending", 1300)};
    ${ticket("metricRefunded", "metricsEvent", "partner", "refunded", 1400)};
    ${ticket("metricDeclined", "metricsEvent", "web", "declined", 1500)};
    COMMIT;`);
  sessions.owner = await login(keys.owner);
  sessions.other = await login(keys.other);
  sessions.participant = await login(keys.participant);
}

async function checkIn(eventId, code, cookie = sessions.owner) {
  return request(`/manage/events/${encodeURIComponent(ids[eventId])}/check-in`, {
    method: "POST", body: new URLSearchParams({ code }).toString(), cookie,
  });
}

async function run() {
  await setup();
  const cases = [
    ["não existe", "ownerEvent", `F05-MISSING-${suffix}`, "Ingresso inválido para este evento"],
    ["outro evento", "ownerEvent", codes.wrongEventTicket, "Ingresso inválido para este evento"],
    ["evento cancelado", "cancelledEvent", codes.cancelledTicket, "Evento cancelado"],
    ["pendente", "ownerEvent", codes.pendingTicket, "Ingresso não confirmado"],
    ["já utilizado", "ownerEvent", codes.usedTicket, "Ingresso já utilizado"],
    ["confirmado elegível", "ownerEvent", codes.successTicket, "Entrada liberada"],
    ["repetição", "ownerEvent", codes.successTicket, "Ingresso já utilizado"],
  ];
  for (const [name, eventId, code, message] of cases) {
    const response = await checkIn(eventId, code);
    assert(response.status === 200 && response.text.includes(message), `CT1 ${name}: unexpected HTTP/message`);
    results.push(`CT1 ${name}: HTTP ${response.status}; ${message}`);
  }

  const before = await request(`/manage/events/${ids.metricsEvent}`, { cookie: sessions.owner });
  const values = { confirmed: 2, pending: 1, checkedIn: 1, availableSeats: 9, revenue: "R$ 22,35", refunded: 1 };
  assert(before.status === 200, `CT2 panel GET returned ${before.status}`);
  for (const [label, value] of [["Ingressos confirmados", "2"], ["Ingressos pendentes", "1"], ["Check-ins", "1"], ["Vagas disponíveis", "9"], ["Receita confirmada", "R$ 22,35"], ["Ingressos estornados", "1"]]) {
    assert(before.text.includes(`<dt>${label}</dt><dd>${value}</dd>`), `CT2 panel mismatch: ${label}`);
  }
  results.push(`CT2 antes: confirmed=${values.confirmed}, pending=${values.pending}, checkedIn=${values.checkedIn}, availableSeats=${values.availableSeats}, revenueCents=2235 (${values.revenue}), refunded=${values.refunded}; painel reconciliado`);

  const partnerBefore = await request(`/api/partner/tickets/${ids.metricPartner}`, { apiKey: "catraca-local-partner-demo-key" });
  assert(partnerBefore.status === 200 && JSON.parse(partnerBefore.text).checkedIn === false, "CT3 partner ticket initial state mismatch");
  const partnerCheckin = await checkIn("metricsEvent", codes.metricPartner);
  assert(partnerCheckin.status === 200 && partnerCheckin.text.includes("Entrada liberada"), "CT3 partner check-in failed");
  const partnerAfter = await request(`/api/partner/tickets/${ids.metricPartner}`, { apiKey: "catraca-local-partner-demo-key" });
  assert(partnerAfter.status === 200 && JSON.parse(partnerAfter.text).checkedIn === true, "CT3 partner state not visible through API");
  const after = await request(`/manage/events/${ids.metricsEvent}`, { cookie: sessions.owner });
  assert(after.status === 200 && after.text.includes("<dt>Check-ins</dt><dd>2</dd>"), "CT3 panel did not count partner check-in");
  results.push(`CT3 Partner ticket ${ids.metricPartner}: API before HTTP ${partnerBefore.status} checkedIn=false; check-in HTTP ${partnerCheckin.status}; API after HTTP ${partnerAfter.status} checkedIn=true; painel check-ins=2`);

  const race = await Promise.all([checkIn("ownerEvent", codes.raceTicket), checkIn("ownerEvent", codes.raceTicket)]);
  const raceMessages = race.map((response) => response.text.includes("Entrada liberada") ? "Entrada liberada" : response.text.includes("Ingresso já utilizado") ? "Ingresso já utilizado" : `HTTP ${response.status}`);
  assert(race.every((response) => response.status === 200) && raceMessages.filter((message) => message === "Entrada liberada").length === 1 && raceMessages.filter((message) => message === "Ingresso já utilizado").length === 1, "CT1 concurrent check-in was not exactly-once");
  results.push(`CT1 concorrência: duas submissões simultâneas HTTP 200; ${raceMessages.join(" / ")}; exatamente uma entrada liberada`);

  for (const [role, cookie, expectedGet, expectedPost] of [
    ["proprietário", sessions.owner, 200, 200], ["outro organizador", sessions.other, 404, 404],
    ["participante", sessions.participant, 403, 403], ["visitante", null, 403, 403],
  ]) {
    const page = await request(`/manage/events/${ids.ownerEvent}`, { cookie });
    const post = await checkIn("ownerEvent", codes.successTicket, cookie);
    assert(page.status === expectedGet && post.status === expectedPost, `CT4 ${role}: GET=${page.status}, POST=${post.status}`);
    if (role !== "proprietário") assert(!page.text.includes("Painel do evento") && !post.text.includes("Painel do evento"), `CT4 ${role} received panel metrics`);
    results.push(`CT4 ${role}: GET ${page.status}; POST direto ${post.status}`);
  }

  console.log(JSON.stringify({ suffix, eventIds: [ids.ownerEvent, ids.metricsEvent, ids.otherEvent, ids.cancelledEvent], ticketIds: ids, codes, results }, null, 2));
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
