import { Router, type Request } from "express";
import type { Event, EventInput, EventService, Principal } from "./event-service.js";
import type { TicketingService } from "../tickets/ticketing-service.js";

export type EventRouterDependencies = {
  service: EventService;
  principalForRequest: (request: Request) => Principal | null | Promise<Principal | null>;
  /** F05 owns the implementation and may provide its event-management section here. */
  renderManagementExtension?: (event: Event, checkInMessage?: string) => string | Promise<string>;
  checkInTicket?: (eventId: string, code: string) => Promise<string>;
  tickets?: Pick<TicketingService, "reserve" | "listForParticipant" | "getAvailableSeats">;
};

const esc = (value: unknown): string => String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]!);
const layout = (title: string, body: string): string => `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)} — Catraca</title></head><body><main><nav aria-label="Navegação principal"><a href="/events">Eventos</a> · <a href="/login">Entrar</a> · <a href="/register">Criar conta</a> · <a href="/my/tickets">Meus ingressos</a> · <a href="/manage/events">Gestão</a></nav><h1>${esc(title)}</h1>${body}</main></body></html>`;
const money = (priceCents: number): string => `R$ ${(priceCents / 100).toFixed(2).replace(".", ",")}`;

function eventFields(event?: Event): string {
  const startsAt = event?.startsAt.slice(0, 16) ?? "";
  return `<label>Nome <input name="name" required maxlength="160" value="${esc(event?.name ?? "")}"></label>
<label>Início (horário de São Paulo) <input type="datetime-local" name="startsAt" required value="${esc(startsAt)}"></label>
<label>Local <input name="location" required maxlength="240" value="${esc(event?.location ?? "")}"></label>
<label>Lotação <input type="number" name="capacity" required min="1" step="1" value="${esc(event?.capacity ?? "")}"></label>
<label>Preço (centavos) <input type="number" name="priceCents" required min="1" step="1" value="${esc(event?.priceCents ?? "")}"></label>`;
}

function formValue(body: Record<string, unknown>): EventInput {
  return {
    name: typeof body.name === "string" ? body.name : "",
    startsAt: typeof body.startsAt === "string" ? body.startsAt : "",
    location: typeof body.location === "string" ? body.location : "",
    capacity: typeof body.capacity === "string" && body.capacity.trim() !== "" ? Number(body.capacity) : Number.NaN,
    priceCents: typeof body.priceCents === "string" && body.priceCents.trim() !== "" ? Number(body.priceCents) : Number.NaN,
  };
}

function card(event: Event, management = false, availableSeats?: number): string {
  const url = management ? `/manage/events/${encodeURIComponent(event.id)}` : `/events/${encodeURIComponent(event.id)}`;
  const availability = !management && availableSeats === 0 ? '<p role="status">Ingressos esgotados</p>' : "";
  return `<article><h2><a href="${url}">${esc(event.name)}</a></h2><p>${esc(event.location)} · ${esc(event.startsAt)}</p><p>${money(event.priceCents)}</p>${availability}</article>`;
}

function eventForm(action: string, event?: Event): string {
  return `<form method="post" action="${action}">${eventFields(event)}<button type="submit">${event ? "Salvar alterações" : "Criar evento"}</button></form>`;
}

function errorPage(error: unknown): { status: number; html: string } {
  const code = (error as { code?: string })?.code;
  const status = code === "not_found" ? 404 : code === "forbidden" ? 403 : code === "invalid" || code === "capacity_below_occupancy" || code === "terminal" || code === "not_publishable" ? 400 : 500;
  const message = error instanceof Error ? error.message : "Falha ao processar a solicitação.";
  return { status, html: layout("Não foi possível concluir", `<p role="alert">${esc(message)}</p><p><a href="/manage/events">Voltar à gestão</a></p>`) };
}

export function createEventRouter(dependencies: EventRouterDependencies): Router {
  const { service, principalForRequest, renderManagementExtension, checkInTicket, tickets } = dependencies;
  const router = Router();

  const requireOrganizer = async (request: Request): Promise<Principal | null> => {
    const principal = await principalForRequest(request);
    return principal?.role === "organizer" ? principal : null;
  };

  router.get("/events", async (_request, response, next) => {
    try {
      const events = await service.listPublishedEvents();
      const cards = await Promise.all(events.map(async (event) => card(event, false, tickets ? await tickets.getAvailableSeats(event.id) : undefined)));
      response.status(200).type("html").send(layout("Eventos", cards.length ? cards.join("") : "<p>Nenhum evento publicado.</p>"));
    } catch (error) { next(error); }
  });

  router.get("/events/:eventId", async (request, response, next) => {
    try {
      const event = await service.getSellableEvent(request.params.eventId!);
      if (!event) return response.status(404).type("html").send(layout("Evento não encontrado", "<p>Este evento não está disponível.</p>"));
      const principal = await principalForRequest(request);
      const availableSeats = tickets ? await tickets.getAvailableSeats(event.id) : undefined;
      const purchase = availableSeats === 0
        ? '<p role="alert">Ingressos esgotados</p>'
        : principal?.role === "participant" && tickets
          ? `<form method="post" action="/events/${encodeURIComponent(event.id)}/purchases"><label>E-mail do comprador <input type="email" name="buyerEmail" required value="${esc(principal.email ?? "")}"></label><label>Número do cartão de demonstração <input name="cardNumber" inputmode="numeric" pattern="[0-9]{16}" required></label><button type="submit">Comprar ingresso</button></form>`
        : "<p>Entre como participante para comprar.</p>";
      response.status(200).type("html").send(layout(event.name, `<p>${esc(event.location)}</p><p>${esc(event.startsAt)}</p><p>${money(event.priceCents)}</p>${purchase}`));
    } catch (error) { next(error); }
  });

  router.post("/events/:eventId/purchases", async (request, response) => {
    const principal = await principalForRequest(request);
    if (!principal || principal.role !== "participant") return response.status(403).type("html").send(layout("Acesso negado", "<p>É necessário entrar como participante.</p>"));
    if (!tickets) return response.status(404).type("html").send(layout("Compra indisponível", "<p>Operação não configurada.</p>"));
    const body = request.body as Record<string, unknown>;
    try {
      const ticket = await tickets.reserve({ eventId: request.params.eventId!, channel: "web", participantId: principal.id,
        buyerEmail: typeof body.buyerEmail === "string" ? body.buyerEmail : "", cardNumber: typeof body.cardNumber === "string" ? body.cardNumber : "" });
      response.status(202).type("html").send(layout("Compra recebida", `<p>Ingresso ${esc(ticket.code)}: ${esc(ticket.status)}.</p><p><a href="/my/tickets">Meus ingressos</a></p>`));
    } catch (error) {
      const code = (error as { code?: string })?.code;
      const status = code === "invalid_request" ? 422 : code === "event_not_available" ? 404 : code === "sold_out" ? 409 : 500;
      const message = code === "sold_out" ? "Ingressos esgotados" : esc(code ?? "internal_error");
      response.status(status).type("html").send(layout("Compra não concluída", `<p role="alert">${message}</p>`));
    }
  });

  router.get("/my/tickets", async (request, response) => {
    const principal = await principalForRequest(request);
    if (!principal || principal.role !== "participant") return response.status(403).type("html").send(layout("Acesso negado", "<p>É necessário entrar como participante.</p>"));
    if (!tickets) return response.status(404).type("html").send(layout("Ingressos indisponíveis", "<p>Operação não configurada.</p>"));
    const owned = await tickets.listForParticipant(principal.id);
    const rows = owned.map((ticket) => `<li>${esc(ticket.eventName ?? ticket.eventId)} — ${esc(ticket.code)} — ${esc(ticket.status)} — ${esc(ticket.priceCents)} centavos</li>`).join("");
    response.status(200).type("html").send(layout("Meus ingressos", `<ul>${rows || "<li>Nenhum ingresso.</li>"}</ul>`));
  });

  router.get("/manage/events", async (request, response) => {
    const principal = await requireOrganizer(request);
    if (!principal) return response.status(403).type("html").send(layout("Acesso negado", "<p>É necessário entrar como organizador.</p>"));
    try {
      const events = await service.listOwnedEvents(principal);
      response.status(200).type("html").send(layout("Gestão de eventos", `<p><a href="/manage/events/new">Criar evento</a></p>${events.map((event) => card(event, true)).join("")}`));
    } catch (error) { const page = errorPage(error); response.status(page.status).type("html").send(page.html); }
  });

  router.get("/manage/events/new", async (request, response) => {
    if (!(await requireOrganizer(request))) return response.status(403).type("html").send(layout("Acesso negado", "<p>É necessário entrar como organizador.</p>"));
    response.status(200).type("html").send(layout("Criar evento", eventForm("/manage/events")));
  });

  router.post("/manage/events", async (request, response) => {
    const principal = await requireOrganizer(request);
    if (!principal) return response.status(403).type("html").send(layout("Acesso negado", "<p>É necessário entrar como organizador.</p>"));
    try {
      const event = await service.createEvent(principal.id, formValue(request.body as Record<string, unknown>));
      if (!(await service.isAuthorizedOwner(principal, event.ownerId))) return response.status(403).type("html").send(layout("Acesso negado", "<p>Não autorizado.</p>"));
      response.redirect(303, `/manage/events/${encodeURIComponent(event.id)}`);
    } catch (error) { const page = errorPage(error); response.status(page.status).type("html").send(page.html); }
  });

  router.get("/manage/events/:eventId", async (request, response) => {
    const principal = await requireOrganizer(request);
    if (!principal) return response.status(403).type("html").send(layout("Acesso negado", "<p>É necessário entrar como organizador.</p>"));
    try {
      const event = await service.getOwnedEvent(principal, request.params.eventId!);
      if (!event) return response.status(404).type("html").send(layout("Evento não encontrado", "<p>Evento indisponível.</p>"));
      const locked = event.status === "cancelled";
      const controls = locked ? "<p>Este evento foi cancelado e não pode mais ser alterado.</p>" : `${eventForm(`/manage/events/${encodeURIComponent(event.id)}`, event)}<form method="post" action="/manage/events/${encodeURIComponent(event.id)}/publish"><button type="submit">Publicar</button></form><form method="post" action="/manage/events/${encodeURIComponent(event.id)}/cancel"><button type="submit">Cancelar evento</button></form>`;
      const integration = renderManagementExtension ? await renderManagementExtension(event) : "";
      response.status(200).type("html").send(layout(`Gestão: ${event.name}`, `<p>Status: ${esc(event.status)}</p>${controls}<section aria-label="Integrações de gestão">${integration}</section>`));
    } catch (error) { const page = errorPage(error); response.status(page.status).type("html").send(page.html); }
  });

  router.post("/manage/events/:eventId/check-in", async (request, response) => {
    const principal = await requireOrganizer(request);
    if (!principal) return response.status(403).type("html").send(layout("Acesso negado", "<p>É necessário entrar como organizador.</p>"));
    try {
      const event = await service.getOwnedEvent(principal, request.params.eventId!);
      if (!event) return response.status(404).type("html").send(layout("Evento não encontrado", "<p>Evento indisponível.</p>"));
      if (!checkInTicket || !renderManagementExtension) return response.status(404).type("html").send(layout("Check-in indisponível", "<p>Operação não configurada.</p>"));
      const rawCode = (request.body as Record<string, unknown> | undefined)?.code;
      const code = typeof rawCode === "string" ? rawCode.trim() : "";
      const message = await checkInTicket(event.id, code);
      const integration = await renderManagementExtension(event, message);
      response.status(200).type("html").send(layout(`Gestão: ${event.name}`, `<p>Status: ${esc(event.status)}</p><section aria-label="Integrações de gestão">${integration}</section>`));
    } catch (error) { const page = errorPage(error); response.status(page.status).type("html").send(page.html); }
  });

  router.post("/manage/events/:eventId", async (request, response) => {
    const principal = await requireOrganizer(request);
    if (!principal) return response.status(403).type("html").send(layout("Acesso negado", "<p>É necessário entrar como organizador.</p>"));
    try {
      const event = await service.getOwnedEvent(principal, request.params.eventId!);
      if (!event) return response.status(404).type("html").send(layout("Evento não encontrado", "<p>Evento indisponível.</p>"));
      await service.updateEvent(principal.id, event.id, formValue(request.body as Record<string, unknown>));
      response.redirect(303, `/manage/events/${encodeURIComponent(event.id)}`);
    } catch (error) { const page = errorPage(error); response.status(page.status).type("html").send(page.html); }
  });

  router.post("/manage/events/:eventId/publish", async (request, response) => {
    const principal = await requireOrganizer(request);
    if (!principal) return response.status(403).type("html").send(layout("Acesso negado", "<p>É necessário entrar como organizador.</p>"));
    try {
      const event = await service.getOwnedEvent(principal, request.params.eventId!);
      if (!event) return response.status(404).type("html").send(layout("Evento não encontrado", "<p>Evento indisponível.</p>"));
      await service.publishEvent(principal.id, event.id);
      response.redirect(303, `/manage/events/${encodeURIComponent(event.id)}`);
    } catch (error) { const page = errorPage(error); response.status(page.status).type("html").send(page.html); }
  });

  router.post("/manage/events/:eventId/cancel", async (request, response) => {
    const principal = await requireOrganizer(request);
    if (!principal) return response.status(403).type("html").send(layout("Acesso negado", "<p>É necessário entrar como organizador.</p>"));
    try {
      const event = await service.getOwnedEvent(principal, request.params.eventId!);
      if (!event) return response.status(404).type("html").send(layout("Evento não encontrado", "<p>Evento indisponível.</p>"));
      await service.cancelEvent(principal.id, event.id);
      response.redirect(303, `/manage/events/${encodeURIComponent(event.id)}`);
    } catch (error) { const page = errorPage(error); response.status(page.status).type("html").send(page.html); }
  });

  return router;
}
