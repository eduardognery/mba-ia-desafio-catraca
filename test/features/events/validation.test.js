import test from "node:test";
import assert from "node:assert/strict";
import { formatSaoPauloIso, validateEventInput } from "../../../src/features/events/validation.js";

const now = new Date("2026-12-19T12:00:00.000Z");
const valid = { name: "Show", location: "Arena", startsAt: "2027-01-10T20:30", capacity: 10, priceCents: 1250 };

test("validates required event fields, future start, capacity and positive price", () => {
  const result = validateEventInput(valid, now);
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.value.startsAt.toISOString(), "2027-01-10T23:30:00.000Z");
    assert.equal(result.value.priceCents, 1250);
  }
});

test("rejects past, malformed and invalid numeric values", () => {
  const result = validateEventInput({ ...valid, startsAt: "2026-12-19T08:59", capacity: 0, priceCents: 0 }, now);
  assert.equal(result.ok, false);
  if (!result.ok) assert.deepEqual(Object.keys(result.errors).sort(), ["capacity", "priceCents", "startsAt"]);
  assert.equal(validateEventInput({ ...valid, startsAt: "2027-02-30T12:00" }, now).ok, false);
});

test("serializes event instants with the Sao Paulo offset", () => {
  assert.equal(formatSaoPauloIso("2027-01-10T23:30:00.000Z"), "2027-01-10T20:30:00-03:00");
});
