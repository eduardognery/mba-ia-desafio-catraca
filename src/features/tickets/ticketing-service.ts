import { randomBytes, randomUUID } from "node:crypto";
import type { Pool, PoolClient, QueryResultRow } from "pg";

export type TicketStatus = "pending" | "confirmed" | "declined" | "cancelled" | "refunded";
export type TicketChannel = "web" | "partner";
export type Ticket = {
  id: string; eventId: string; participantId: string | null; buyerEmail: string;
  channel: TicketChannel; code: string; status: TicketStatus; priceCents: number;
  checkedIn: boolean; createdAt: string; eventName?: string;
};
export type EventTicketPanel = {
  confirmed: number;
  pending: number;
  checkedIn: number;
  availableSeats: number;
  revenueCents: number;
  refunded: number;
};
export type ReserveInput = {
  eventId: string; channel: TicketChannel; participantId?: string; buyerEmail: string; cardNumber: string;
};

type EventRow = QueryResultRow & { id: string; capacity: number; price_cents: number; status: string };
type TicketRow = QueryResultRow & {
  id: string; event_id: string; participant_id: string | null; buyer_email: string; channel: TicketChannel;
  code: string; status: TicketStatus; price_cents: number; checked_in: boolean; created_at: Date | string; event_name?: string;
};

export class TicketingError extends Error {
  readonly code: "invalid_request" | "event_not_available" | "sold_out" | "ticket_not_found";

  constructor(code: "invalid_request" | "event_not_available" | "sold_out" | "ticket_not_found", message = code) {
    super(message);
    this.name = "TicketingError";
    this.code = code;
  }
}

export type GatewayScheduler = (ticketId: string, cardFinal: string) => void;
export type TicketingServiceDependencies = { pool: Pool; scheduleGateway?: GatewayScheduler };

const ticketColumns = "id, event_id, participant_id, buyer_email, channel, code, status, price_cents, checked_in, created_at";
const occupancySql = "SELECT count(*)::int AS occupied FROM tickets WHERE event_id = $1 AND status IN ('pending', 'confirmed')";

function toTicket(row: TicketRow): Ticket {
  return {
    id: row.id, eventId: row.event_id, participantId: row.participant_id, buyerEmail: row.buyer_email,
    channel: row.channel, code: row.code, status: row.status, priceCents: row.price_cents,
    checkedIn: row.checked_in, createdAt: new Date(row.created_at).toISOString(),
    ...(row.event_name ? { eventName: row.event_name } : {}),
  };
}

function gatewayPlan(cardNumber: string): { approved: boolean; delayMs: number } {
  const final = cardNumber.slice(-4);
  const fast = () => 2_000 + Math.floor(Math.random() * 3_001);
  const slow = () => 30_000 + Math.floor(Math.random() * 10_001);
  if (final === "0001") return { approved: true, delayMs: fast() };
  if (final === "0002") return { approved: false, delayMs: fast() };
  if (final === "0003") return { approved: true, delayMs: slow() };
  if (final === "0004") return { approved: false, delayMs: slow() };
  return { approved: false, delayMs: fast() };
}

function scheduleDefaultGateway(pool: Pool, ticketId: string, cardFinal: string): void {
  const plan = gatewayPlan(cardFinal);
  const timer = setTimeout(() => {
    void pool.query(
      `UPDATE tickets AS t SET status = $2
       FROM events AS e
       WHERE t.id = $1 AND t.event_id = e.id AND t.status = 'pending' AND e.status <> 'cancelled'`,
      [ticketId, plan.approved ? "confirmed" : "declined"],
    ).catch((error: unknown) => console.error("Ticket gateway callback failed", error));
  }, plan.delayMs);
  timer.unref?.();
}

async function withTransaction<T>(pool: Pool, action: (client: PoolClient) => Promise<T>): Promise<T> {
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

function validReservation(input: ReserveInput): boolean {
  return typeof input.eventId === "string" && input.eventId.length > 0
    && (input.channel === "web" || input.channel === "partner")
    && (input.channel === "web"
      ? typeof input.participantId === "string" && input.participantId.length > 0
      : input.participantId === undefined)
    && typeof input.buyerEmail === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.buyerEmail)
    && typeof input.cardNumber === "string" && /^\d{16}$/.test(input.cardNumber);
}

export function createTicketingService({ pool, scheduleGateway }: TicketingServiceDependencies) {
  const schedule = scheduleGateway ?? ((ticketId: string, final: string) => scheduleDefaultGateway(pool, ticketId, final));

  return {
    async reserve(input: ReserveInput): Promise<Ticket> {
      if (!validReservation(input)) throw new TicketingError("invalid_request");
      const ticket = await withTransaction(pool, async (client) => {
        const eventResult = await client.query<EventRow>(
          "SELECT id, capacity, price_cents, status FROM events WHERE id = $1 FOR UPDATE", [input.eventId],
        );
        const event = eventResult.rows[0];
        if (!event || event.status !== "published") throw new TicketingError("event_not_available");
        const occupiedResult = await client.query<{ occupied: number }>(occupancySql, [input.eventId]);
        if ((occupiedResult.rows[0]?.occupied ?? 0) >= event.capacity) throw new TicketingError("sold_out");

        const id = `tkt_${randomUUID()}`;
        const code = `CAT-${randomBytes(12).toString("hex").toUpperCase()}`;
        const inserted = await client.query<TicketRow>(
          `INSERT INTO tickets (id, event_id, participant_id, buyer_email, channel, code, status, price_cents)
           VALUES ($1, $2, $3, $4, $5, $6, 'pending', $7) RETURNING ${ticketColumns}`,
          [id, input.eventId, input.participantId ?? null, input.buyerEmail.trim().toLowerCase(), input.channel, code, event.price_cents],
        );
        return toTicket(inserted.rows[0]!);
      });

      // The full card number is discarded before scheduling; only its final selects the simulator behavior.
      schedule(ticket.id, input.cardNumber.slice(-4));
      return ticket;
    },

    async getById(ticketId: string): Promise<Ticket | null> {
      const result = await pool.query<TicketRow>(`SELECT ${ticketColumns} FROM tickets WHERE id = $1`, [ticketId]);
      return result.rows[0] ? toTicket(result.rows[0]) : null;
    },

    async listForParticipant(participantId: string): Promise<Ticket[]> {
      const result = await pool.query<TicketRow>(
        `SELECT t.${ticketColumns.split(", ").join(", t.")}, e.name AS event_name
         FROM tickets t JOIN events e ON e.id = t.event_id
         WHERE t.participant_id = $1 ORDER BY t.created_at DESC, t.id`, [participantId],
      );
      return result.rows.map(toTicket);
    },

    async getAvailableSeats(eventId: string): Promise<number> {
      const result = await pool.query<{ capacity: number; status: string; occupied: number }>(
        `SELECT e.capacity, e.status, count(t.id) FILTER (WHERE t.status IN ('pending', 'confirmed'))::int AS occupied
         FROM events e LEFT JOIN tickets t ON t.event_id = e.id WHERE e.id = $1 GROUP BY e.id`, [eventId],
      );
      const event = result.rows[0];
      return !event || event.status === "cancelled" ? 0 : Math.max(0, event.capacity - event.occupied);
    },

    async getEventPanel(eventId: string): Promise<EventTicketPanel | null> {
      const result = await pool.query<{
        capacity: number; status: string; confirmed: number; pending: number;
        checked_in: number; revenue_cents: number; refunded: number;
      }>(
        `SELECT e.capacity, e.status,
                count(t.id) FILTER (WHERE t.status = 'confirmed')::int AS confirmed,
                count(t.id) FILTER (WHERE t.status = 'pending')::int AS pending,
                count(t.id) FILTER (WHERE t.status = 'confirmed' AND t.checked_in)::int AS checked_in,
                coalesce(sum(t.price_cents) FILTER (WHERE t.status = 'confirmed'), 0)::int AS revenue_cents,
                count(t.id) FILTER (WHERE t.status = 'refunded')::int AS refunded
         FROM events e LEFT JOIN tickets t ON t.event_id = e.id
         WHERE e.id = $1 GROUP BY e.id`, [eventId],
      );
      const row = result.rows[0];
      if (!row) return null;
      const occupied = row.confirmed + row.pending;
      return {
        confirmed: row.confirmed,
        pending: row.pending,
        checkedIn: row.checked_in,
        availableSeats: row.status === "cancelled" ? 0 : Math.max(0, row.capacity - occupied),
        revenueCents: row.revenue_cents,
        refunded: row.refunded,
      };
    },

    async checkIn(eventId: string, code: string): Promise<"invalid" | "cancelled" | "unconfirmed" | "used" | "accepted"> {
      return withTransaction(pool, async (client) => {
        const ticketLookup = await client.query<TicketRow>(
          `SELECT ${ticketColumns} FROM tickets WHERE code = $1`, [code],
        );
        const candidate = ticketLookup.rows[0];
        if (!candidate || candidate.event_id !== eventId) return "invalid";

        const event = await client.query<{ status: string }>(
          "SELECT status FROM events WHERE id = $1 FOR UPDATE", [eventId],
        );
        if (event.rows[0]?.status === "cancelled") return "cancelled";

        const lockedTicket = await client.query<TicketRow>(
          `SELECT ${ticketColumns} FROM tickets WHERE id = $1 FOR UPDATE`, [candidate.id],
        );
        const ticket = lockedTicket.rows[0];
        if (!ticket || ticket.event_id !== eventId) return "invalid";
        if (ticket.status !== "confirmed") return "unconfirmed";
        if (ticket.checked_in) return "used";

        const updated = await client.query(
          "UPDATE tickets SET checked_in = true WHERE id = $1 AND status = 'confirmed' AND checked_in = false RETURNING id",
          [ticket.id],
        );
        return updated.rowCount === 1 ? "accepted" : "used";
      });
    },

    async countOccupied(eventId: string, client: PoolClient): Promise<number> {
      const result = await client.query<{ occupied: number }>(occupancySql, [eventId]);
      return result.rows[0]?.occupied ?? 0;
    },

    async cancelForEvent(eventId: string, client: PoolClient): Promise<void> {
      await client.query(
        `UPDATE tickets SET status = CASE status WHEN 'confirmed' THEN 'refunded' WHEN 'pending' THEN 'cancelled' END
         WHERE event_id = $1 AND status IN ('pending', 'confirmed')`, [eventId],
      );
    },
  };
}

export type TicketingService = ReturnType<typeof createTicketingService>;
