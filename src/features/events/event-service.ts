import { randomUUID } from "node:crypto";
import type { Pool, PoolClient, QueryResultRow } from "pg";
import { formatSaoPauloIso, validateEventInput } from "./validation.js";

export type EventStatus = "draft" | "published" | "cancelled";
export type Principal = { id: string; role: string; email?: string; name?: string };
export type Event = {
  id: string; ownerId: string; name: string; startsAt: string; location: string;
  capacity: number; priceCents: number; status: EventStatus;
};
export type EventInput = { name: string; startsAt: string; location: string; capacity: number; priceCents: number };
export type EventPatch = Partial<EventInput>;
export type Occupancy = (eventId: string, client: PoolClient) => Promise<number>;
export type CancelTickets = (eventId: string, client: PoolClient) => Promise<void>;

type EventRow = QueryResultRow & {
  id: string; owner_id: string; name: string; starts_at: Date | string; location: string;
  capacity: number; price_cents: number; status: EventStatus;
};

export class EventError extends Error {
  readonly code: "not_found" | "forbidden" | "invalid" | "capacity_below_occupancy" | "terminal" | "not_publishable";

  constructor(code: "not_found" | "forbidden" | "invalid" | "capacity_below_occupancy" | "terminal" | "not_publishable", message: string) {
    super(message);
    this.name = "EventError";
    this.code = code;
  }
}

export type EventServiceDependencies = {
  pool: Pool;
  countOccupied: Occupancy;
  cancelForEvent: CancelTickets;
  authorizeOwner: (principal: Principal, ownerId: string) => boolean | Promise<boolean>;
};

const selectColumns = "id, owner_id, name, starts_at, location, capacity, price_cents, status";
function toEvent(row: EventRow): Event {
  return {
    id: row.id,
    ownerId: row.owner_id,
    name: row.name,
    startsAt: formatSaoPauloIso(row.starts_at),
    location: row.location,
    capacity: row.capacity,
    priceCents: row.price_cents,
    status: row.status,
  };
}

function assertValid(input: unknown): Omit<EventInput, "startsAt"> & { startsAt: Date } {
  const result = validateEventInput(input);
  if (!result.ok) throw new EventError("invalid", JSON.stringify(result.errors));
  return result.value;
}

async function transaction<T>(pool: Pool, action: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await action(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

async function selectOwned(client: PoolClient, ownerId: string, eventId: string, lock = false): Promise<EventRow> {
  const result = await client.query<EventRow>(
    `SELECT ${selectColumns} FROM events WHERE id = $1 AND owner_id = $2${lock ? " FOR UPDATE" : ""}`,
    [eventId, ownerId],
  );
  const event = result.rows[0];
  if (!event) throw new EventError("not_found", "Evento não encontrado.");
  return event;
}

export function createEventService(dependencies: EventServiceDependencies) {
  const { pool, countOccupied, cancelForEvent, authorizeOwner } = dependencies;

  return {
    async createEvent(ownerId: string, input: EventInput): Promise<Event> {
      const value = assertValid(input);
      const id = `evt_${randomUUID()}`;
      const result = await pool.query<EventRow>(
        `INSERT INTO events (id, owner_id, name, starts_at, location, capacity, price_cents, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, 'draft') RETURNING ${selectColumns}`,
        [id, ownerId, value.name, value.startsAt, value.location, value.capacity, value.priceCents],
      );
      return toEvent(result.rows[0]!);
    },

    async updateEvent(ownerId: string, eventId: string, patch: EventPatch): Promise<Event> {
      return transaction(pool, async (client) => {
        const current = await selectOwned(client, ownerId, eventId, true);
        if (current.status === "cancelled") throw new EventError("terminal", "Evento cancelado não pode ser editado.");
        const merged = {
          name: patch.name ?? current.name,
          startsAt: patch.startsAt ?? formatSaoPauloIso(current.starts_at),
          location: patch.location ?? current.location,
          capacity: patch.capacity ?? current.capacity,
          priceCents: patch.priceCents ?? current.price_cents,
        };
        const value = assertValid(merged);
        if (value.capacity < current.capacity) {
          const occupied = await countOccupied(eventId, client);
          if (value.capacity < occupied) throw new EventError("capacity_below_occupancy", "A lotação não pode ser menor que os ingressos pendentes e confirmados.");
        }
        const result = await client.query<EventRow>(
          `UPDATE events SET name = $2, starts_at = $3, location = $4, capacity = $5, price_cents = $6, updated_at = now()
           WHERE id = $1 RETURNING ${selectColumns}`,
          [eventId, value.name, value.startsAt, value.location, value.capacity, value.priceCents],
        );
        return toEvent(result.rows[0]!);
      });
    },

    async publishEvent(ownerId: string, eventId: string): Promise<Event> {
      return transaction(pool, async (client) => {
        const current = await selectOwned(client, ownerId, eventId, true);
        if (current.status === "cancelled") throw new EventError("terminal", "Evento cancelado não pode ser republicado.");
        if (new Date(current.starts_at).getTime() <= Date.now()) throw new EventError("not_publishable", "Não é possível publicar um evento com início no passado.");
        const result = await client.query<EventRow>(
          `UPDATE events SET status = 'published', updated_at = now() WHERE id = $1 RETURNING ${selectColumns}`,
          [eventId],
        );
        return toEvent(result.rows[0]!);
      });
    },

    async cancelEvent(ownerId: string, eventId: string): Promise<Event> {
      return transaction(pool, async (client) => {
        const current = await selectOwned(client, ownerId, eventId, true);
        if (current.status === "cancelled") throw new EventError("terminal", "Evento já cancelado.");
        await cancelForEvent(eventId, client);
        const result = await client.query<EventRow>(
          `UPDATE events SET status = 'cancelled', updated_at = now() WHERE id = $1 RETURNING ${selectColumns}`,
          [eventId],
        );
        return toEvent(result.rows[0]!);
      });
    },

    async getSellableEvent(eventId: string): Promise<Event | null> {
      const result = await pool.query<EventRow>(
        `SELECT ${selectColumns} FROM events WHERE id = $1 AND status = 'published'`, [eventId],
      );
      return result.rows[0] ? toEvent(result.rows[0]) : null;
    },

    async listPublishedEvents(): Promise<Event[]> {
      const result = await pool.query<EventRow>(
        `SELECT ${selectColumns} FROM events WHERE status = 'published' ORDER BY starts_at, id`,
      );
      return result.rows.map(toEvent);
    },

    async getOwnedEvent(principal: Principal, eventId: string): Promise<Event | null> {
      if (principal.role !== "organizer") return null;
      const result = await pool.query<EventRow>(`SELECT ${selectColumns} FROM events WHERE id = $1`, [eventId]);
      const row = result.rows[0];
      if (!row || principal.id !== row.owner_id || !(await authorizeOwner(principal, row.owner_id))) return null;
      return toEvent(row);
    },

    async listOwnedEvents(principal: Principal): Promise<Event[]> {
      if (principal.role !== "organizer") return [];
      const result = await pool.query<EventRow>(
        `SELECT ${selectColumns} FROM events WHERE owner_id = $1 ORDER BY starts_at, id`, [principal.id],
      );
      const events: Event[] = [];
      for (const row of result.rows) {
        if (await authorizeOwner(principal, row.owner_id)) events.push(toEvent(row));
      }
      return events;
    },

    async isAuthorizedOwner(principal: Principal, ownerId: string): Promise<boolean> {
      return principal.role === "organizer" && principal.id === ownerId && await authorizeOwner(principal, ownerId);
    },
  };
}

export type EventService = ReturnType<typeof createEventService>;
