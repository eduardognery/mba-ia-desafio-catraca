import type { Event } from "../events/event-service.js";
import type { EventTicketPanel, TicketingService } from "../tickets/ticketing-service.js";

const messages = {
  invalid: "Ingresso inválido para este evento",
  cancelled: "Evento cancelado",
  unconfirmed: "Ingresso não confirmado",
  used: "Ingresso já utilizado",
  accepted: "Entrada liberada",
} as const;

const escapeHtml = (value: unknown): string => String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]!);
const money = (cents: number): string => `R$ ${(cents / 100).toFixed(2).replace(".", ",")}`;

function panelMarkup(panel: EventTicketPanel): string {
  return `<dl aria-label="Painel do evento">
<dt>Ingressos confirmados</dt><dd>${panel.confirmed}</dd>
<dt>Ingressos pendentes</dt><dd>${panel.pending}</dd>
<dt>Check-ins</dt><dd>${panel.checkedIn}</dd>
<dt>Vagas disponíveis</dt><dd>${panel.availableSeats}</dd>
<dt>Receita confirmada</dt><dd>${money(panel.revenueCents)}</dd>
<dt>Ingressos estornados</dt><dd>${panel.refunded}</dd>
</dl>`;
}

export function createManagementExtension(tickets: TicketingService) {
  return {
    async render(event: Event, checkInMessage?: string): Promise<string> {
      const panel = await tickets.getEventPanel(event.id);
      if (!panel) return "<p>Painel indisponível.</p>";
      const feedback = checkInMessage ? `<p role="status">${escapeHtml(checkInMessage)}</p>` : "";
      return `${feedback}<h2>Check-in</h2><form method="post" action="/manage/events/${encodeURIComponent(event.id)}/check-in"><label>Código do ingresso <input name="code" required maxlength="80"></label><button type="submit">Validar ingresso</button></form><h2>Painel</h2>${panelMarkup(panel)}`;
    },
    async checkIn(eventId: string, code: string): Promise<string> {
      const result = await tickets.checkIn(eventId, code);
      return messages[result];
    },
  };
}
