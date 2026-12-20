import { createApp } from "./app.js";
import { PostgresAuthStore } from "./auth/postgres-store.js";
import { AuthService, createAuthorizationBoundary, type UserRole } from "./auth/service.js";
import { pool } from "./db/pool.js";
import { createEventService } from "./features/events/event-service.js";
import { createManagementExtension } from "./features/check-in/management-extension.js";
import { createTicketingService } from "./features/tickets/ticketing-service.js";

const auth = new AuthService(new PostgresAuthStore(pool));
const authorization = createAuthorizationBoundary((token) => auth.getPrincipal(token));
const ticketing = createTicketingService({ pool });
const events = createEventService({
  pool,
  countOccupied: (eventId, client) => ticketing.countOccupied(eventId, client),
  cancelForEvent: (eventId, client) => ticketing.cancelForEvent(eventId, client),
  authorizeOwner: (principal, ownerId) => {
    try {
      authorization.requireEventOwner({
        id: principal.id,
        name: principal.name ?? "",
        email: principal.email ?? "",
        role: principal.role as UserRole,
      }, ownerId);
      return true;
    }
    catch { return false; }
  },
});
const managementExtension = createManagementExtension(ticketing);
const app = createApp({
  auth,
  authorization,
  pool,
  events,
  tickets: ticketing,
  managementExtension,
  partnerApiKey: process.env.PARTNER_API_KEY,
});

const port = Number(process.env.PORT ?? 3000);
const server = app.listen(port, "0.0.0.0", () => console.log(`Catraca listening on port ${port}.`));
let shuttingDown = false;
function shutdown(signal: string): void {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`Received ${signal}; shutting down.`);
  server.close((error) => {
    if (error) { console.error("HTTP server shutdown failed", error); process.exitCode = 1; }
    void pool.end().catch((poolError: unknown) => { console.error("PostgreSQL pool shutdown failed", poolError); process.exitCode = 1; });
  });
}
process.once("SIGINT", () => shutdown("SIGINT"));
process.once("SIGTERM", () => shutdown("SIGTERM"));
