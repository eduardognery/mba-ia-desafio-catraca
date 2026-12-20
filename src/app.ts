import express, { type ErrorRequestHandler, type Request } from "express";
import type { Pool } from "pg";
import type { AuthService, Principal } from "./auth/service.js";
import { createAuthRouter } from "./auth/router.js";
import type { createAuthorizationBoundary } from "./auth/service.js";
import { createEventRouter } from "./features/events/event-router.js";
import type { EventService } from "./features/events/event-service.js";
import type { createManagementExtension } from "./features/check-in/management-extension.js";
import { createPartnerRouter } from "./features/partners/partner-router.js";
import type { TicketingService } from "./features/tickets/ticketing-service.js";

export type AuthorizationBoundary = ReturnType<typeof createAuthorizationBoundary>;
export type AppDependencies = {
  auth: AuthService;
  authorization: AuthorizationBoundary;
  pool: Pick<Pool, "query">;
  events: EventService;
  tickets: TicketingService;
  managementExtension: ReturnType<typeof createManagementExtension>;
  partnerApiKey: string | undefined;
};

function sessionToken(request: Request): string | null {
  const cookie = request.headers.cookie;
  if (!cookie) return null;
  for (const part of cookie.split(";")) {
    const separator = part.indexOf("=");
    if (separator < 0 || part.slice(0, separator).trim() !== "catraca_session") continue;
    try { return decodeURIComponent(part.slice(separator + 1).trim()); } catch { return null; }
  }
  return null;
}

export function createApp(dependencies: AppDependencies) {
  const { auth, authorization, pool, events, tickets, managementExtension, partnerApiKey } = dependencies;
  const app = express();
  app.disable("x-powered-by");
  app.use(express.urlencoded({ extended: false }));
  app.use(express.json({ limit: "16kb" }));
  app.use((_request, response, next) => {
    response.setHeader("X-Content-Type-Options", "nosniff");
    response.setHeader("Referrer-Policy", "same-origin");
    next();
  });

  app.locals.authorization = authorization;
  app.use("/auth", createAuthRouter(auth));
  app.use("/api/partner", createPartnerRouter({ apiKey: partnerApiKey, events, tickets }));
  app.use(createEventRouter({
    service: events,
    principalForRequest: (request): Promise<Principal | null> => authorization.resolvePrincipal(sessionToken(request)),
    renderManagementExtension: managementExtension.render,
    checkInTicket: managementExtension.checkIn,
    tickets,
  }));
  app.get("/", (_request, response) => response.redirect(302, "/events"));
  app.get("/health", async (_request, response, next) => {
    try { await pool.query("SELECT 1"); response.status(200).json({ status: "ok", database: "ok" }); }
    catch (error) { next(error); }
  });
  app.use((_request, response) => response.status(404).json({ error: "not_found" }));
  const errorHandler: ErrorRequestHandler = (error, _request, response, _next) => {
    console.error("Unhandled request error", error);
    if (!response.headersSent) response.status(500).json({ error: "internal_error" });
  };
  app.use(errorHandler);
  return app;
}
