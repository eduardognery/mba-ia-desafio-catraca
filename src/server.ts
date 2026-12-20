import express, { type ErrorRequestHandler, type Request } from "express";
import { createAuthRouter } from "./auth/router.js";
import { PostgresAuthStore } from "./auth/postgres-store.js";
import { AuthService, createAuthorizationBoundary } from "./auth/service.js";
import { pool } from "./db/pool.js";
import { createEventRouter } from "./features/events/event-router.js";
import { createEventService } from "./features/events/event-service.js";
import { createManagementExtension } from "./features/check-in/management-extension.js";
import { createPartnerRouter } from "./features/partners/partner-router.js";
import { createTicketingService } from "./features/tickets/ticketing-service.js";

const app = express();
const port = Number(process.env.PORT ?? 3000);

app.disable("x-powered-by");
app.use(express.urlencoded({ extended: false }));
app.use(express.json({ limit: "16kb" }));
const auth = new AuthService(new PostgresAuthStore(pool));
const authorization = createAuthorizationBoundary((sessionToken) => auth.getPrincipal(sessionToken));
app.locals.authorization = authorization;
app.use("/auth", createAuthRouter(auth));
const ticketing = createTicketingService({ pool });
const events = createEventService({
  pool,
  countOccupied: (eventId, client) => ticketing.countOccupied(eventId, client),
  cancelForEvent: (eventId, client) => ticketing.cancelForEvent(eventId, client),
  authorizeOwner: (principal, ownerId) => principal.id === ownerId,
});
app.use("/api/partner", createPartnerRouter({ apiKey: process.env.PARTNER_API_KEY, events, tickets: ticketing }));
app.use((_request, response, next) => {
  response.setHeader("X-Content-Type-Options", "nosniff");
  response.setHeader("Referrer-Policy", "same-origin");
  next();
});

function sessionToken(request: Request): string | null {
  const header = request.headers.cookie;
  if (!header) return null;
  for (const part of header.split(";")) {
    const separator = part.indexOf("=");
    if (separator < 0 || part.slice(0, separator).trim() !== "catraca_session") continue;
    try { return decodeURIComponent(part.slice(separator + 1).trim()); } catch { return null; }
  }
  return null;
}

const tickets = createTicketingService({ pool });
const events = createEventService({
  pool,
  countOccupied: tickets.countOccupied,
  cancelForEvent: tickets.cancelForEvent,
  authorizeOwner: (principal, ownerId) => principal.role === "organizer" && principal.id === ownerId,
});
const managementExtension = createManagementExtension(tickets);
app.use(createEventRouter({
  service: events,
  principalForRequest: (request) => authorization.resolvePrincipal(sessionToken(request)),
  renderManagementExtension: managementExtension.render,
  checkInTicket: managementExtension.checkIn,
}));

app.get("/", (_request, response) => {
  response.status(200).type("html").send(`<!doctype html>
<html lang="pt-BR">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Catraca</title>
  </head>
  <body>
    <main>
      <h1>Catraca</h1>
      <p>Ambiente iniciado. As features do produto serão integradas nas próximas etapas.</p>
    </main>
  </body>
</html>`);
});

app.get("/health", async (_request, response, next) => {
  try {
    await pool.query("SELECT 1");
    response.status(200).json({ status: "ok", database: "ok" });
  } catch (error) {
    next(error);
  }
});

app.use((_request, response) => {
  response.status(404).json({ error: "not_found" });
});

const errorHandler: ErrorRequestHandler = (error, _request, response, _next) => {
  console.error("Unhandled request error", error);
  if (response.headersSent) return;
  response.status(500).json({ error: "internal_error" });
};
app.use(errorHandler);

const server = app.listen(port, "0.0.0.0", () => {
  console.log(`Catraca listening on port ${port}.`);
});

let shuttingDown = false;
function shutdown(signal: string): void {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`Received ${signal}; shutting down.`);
  server.close((error) => {
    if (error) {
      console.error("HTTP server shutdown failed", error);
      process.exitCode = 1;
    }
    void pool.end().catch((poolError: unknown) => {
      console.error("PostgreSQL pool shutdown failed", poolError);
      process.exitCode = 1;
    });
  });
}

process.once("SIGINT", () => shutdown("SIGINT"));
process.once("SIGTERM", () => shutdown("SIGTERM"));
