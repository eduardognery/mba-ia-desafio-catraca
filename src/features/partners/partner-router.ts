import { timingSafeEqual } from "node:crypto";
import { Router, type Request, type Response, type NextFunction } from "express";
import type { EventService } from "../events/event-service.js";
import type { TicketingService } from "../tickets/ticketing-service.js";

export type PartnerRouterDependencies = {
  apiKey: string | undefined;
  events: Pick<EventService, "listPublishedEvents">;
  tickets: Pick<TicketingService, "reserve" | "getById" | "getAvailableSeats">;
};

function validBody(body: unknown): body is { buyerEmail: string; cardNumber: string } {
  if (!body || typeof body !== "object" || Array.isArray(body)) return false;
  const value = body as Record<string, unknown>;
  return typeof value.buyerEmail === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.buyerEmail)
    && typeof value.cardNumber === "string" && /^\d{16}$/.test(value.cardNumber);
}

function unauthorized(response: Response): void {
  response.status(401).json({ error: "unauthorized" });
}

function authenticate(apiKey: string | undefined) {
  return (request: Request, response: Response, next: NextFunction): void => {
    const supplied = request.get("X-Api-Key");
    if (!apiKey || !supplied) return unauthorized(response);
    const expectedBytes = Buffer.from(apiKey, "utf8");
    const suppliedBytes = Buffer.from(supplied, "utf8");
    if (expectedBytes.length !== suppliedBytes.length || !timingSafeEqual(expectedBytes, suppliedBytes)) return unauthorized(response);
    next();
  };
}

export function createPartnerRouter(dependencies: PartnerRouterDependencies): Router {
  const router = Router();
  router.use(authenticate(dependencies.apiKey));

  router.get("/events", async (_request, response, next) => {
    try {
      const events = await dependencies.events.listPublishedEvents();
      const result = await Promise.all(events.map(async (event) => ({
        id: event.id,
        name: event.name,
        startsAt: event.startsAt,
        priceCents: event.priceCents,
        availableSeats: await dependencies.tickets.getAvailableSeats(event.id),
      })));
      response.status(200).json(result);
    } catch (error) { next(error); }
  });

  router.post("/events/:eventId/purchases", async (request, response, next) => {
    if (!validBody(request.body)) return response.status(422).json({ error: "invalid_request" });
    try {
      const ticket = await dependencies.tickets.reserve({
        eventId: request.params.eventId!, channel: "partner", buyerEmail: request.body.buyerEmail, cardNumber: request.body.cardNumber,
      });
      response.status(202).json({ ticketId: ticket.id, code: ticket.code, status: ticket.status });
    } catch (error) {
      const code = (error as { code?: string })?.code;
      if (code === "invalid_request" || code === "event_not_available" || code === "sold_out") {
        const status = code === "invalid_request" ? 422 : code === "event_not_available" ? 404 : 409;
        return response.status(status).json({ error: code });
      }
      next(error);
    }
  });

  router.get("/tickets/:ticketId", async (request, response, next) => {
    try {
      const ticket = await dependencies.tickets.getById(request.params.ticketId!);
      if (!ticket) return response.status(404).json({ error: "ticket_not_found" });
      response.status(200).json({
        ticketId: ticket.id, code: ticket.code, eventId: ticket.eventId, status: ticket.status, checkedIn: ticket.checkedIn,
      });
    } catch (error) { next(error); }
  });

  return router;
}
