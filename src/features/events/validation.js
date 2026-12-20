/** @typedef {{ name: string; startsAt: string; location: string; capacity: number; priceCents: number }} EventInput */

const zone = "America/Sao_Paulo";
const dateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: zone,
  year: "numeric", month: "2-digit", day: "2-digit",
  hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
});

function offsetAt(epochMs) {
  const parts = Object.fromEntries(dateFormatter.formatToParts(new Date(epochMs)).map(({ type, value }) => [type, value]));
  const localAsUtc = Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day), Number(parts.hour), Number(parts.minute), Number(parts.second));
  return localAsUtc - Math.floor(epochMs / 1000) * 1000;
}

function parseLocalStart(value) {
  if (typeof value !== "string") return null;
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:\d{2})$/.test(value)) {
    const zoned = new Date(value);
    return Number.isNaN(zoned.getTime()) ? null : zoned;
  }
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(value);
  if (!match) return null;
  const [, year, month, day, hour, minute, second = "00"] = match;
  const localEpoch = Date.UTC(Number(year), Number(month) - 1, Number(day), Number(hour), Number(minute), Number(second));
  const normalized = new Date(localEpoch);
  if (normalized.getUTCFullYear() !== Number(year) || normalized.getUTCMonth() + 1 !== Number(month) || normalized.getUTCDate() !== Number(day) || Number(hour) > 23 || Number(minute) > 59 || Number(second) > 59) return null;
  let epoch = localEpoch - offsetAt(localEpoch);
  epoch = localEpoch - offsetAt(epoch);
  const parsed = new Date(epoch);
  const localParts = Object.fromEntries(dateFormatter.formatToParts(parsed).map(({ type, value: part }) => [type, part]));
  if (Number(localParts.year) !== Number(year) || Number(localParts.month) !== Number(month) || Number(localParts.day) !== Number(day) || Number(localParts.hour) !== Number(hour) || Number(localParts.minute) !== Number(minute) || Number(localParts.second) !== Number(second)) return null;
  return parsed;
}

/** @param {unknown} input @param {Date} [now] */
export function validateEventInput(input, now = new Date()) {
  const errors = {};
  if (!input || typeof input !== "object") return { ok: false, errors: { form: "Dados inválidos." } };
  const value = /** @type {Record<string, unknown>} */ (input);
  if (typeof value.name !== "string" || value.name.trim().length === 0) errors.name = "Informe o nome do evento.";
  if (typeof value.location !== "string" || value.location.trim().length === 0) errors.location = "Informe o local do evento.";
  const startsAt = parseLocalStart(value.startsAt);
  if (!startsAt) errors.startsAt = "Informe uma data e hora válidas.";
  else if (startsAt.getTime() <= now.getTime()) errors.startsAt = "O início deve ser no futuro.";
  if (!Number.isSafeInteger(value.capacity) || Number(value.capacity) < 1) errors.capacity = "A lotação deve ser um inteiro maior ou igual a 1.";
  if (!Number.isSafeInteger(value.priceCents) || Number(value.priceCents) <= 0) errors.priceCents = "O preço deve ser um inteiro positivo em centavos.";
  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, value: { name: /** @type {string} */ (value.name).trim(), location: /** @type {string} */ (value.location).trim(), startsAt: /** @type {Date} */ (startsAt), capacity: /** @type {number} */ (value.capacity), priceCents: /** @type {number} */ (value.priceCents) } };
}

/** @param {Date | string} value */
export function formatSaoPauloIso(value) {
  const date = value instanceof Date ? value : new Date(value);
  const parts = Object.fromEntries(dateFormatter.formatToParts(date).map(({ type, value: part }) => [type, part]));
  const offsetMinutes = Math.round(offsetAt(date.getTime()) / 60000);
  const sign = offsetMinutes < 0 ? "-" : "+";
  const abs = Math.abs(offsetMinutes);
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:${parts.second}${sign}${String(Math.floor(abs / 60)).padStart(2, "0")}:${String(abs % 60).padStart(2, "0")}`;
}
