import { Router, type Request } from "express";
import { DuplicateEmailError, InvalidRegistrationError, type AuthService } from "./service.js";

const COOKIE_NAME = "catraca_session";

function sessionToken(request: Request): string | null {
  const header = request.headers.cookie;
  if (!header) return null;
  for (const part of header.split(";")) {
    const separator = part.indexOf("=");
    if (separator < 0 || part.slice(0, separator).trim() !== COOKIE_NAME) continue;
    try {
      return decodeURIComponent(part.slice(separator + 1).trim());
    } catch {
      return null;
    }
  }
  return null;
}

function principalBody(body: unknown): { name: string | undefined; email: string | undefined; password: string | undefined } {
  if (!body || typeof body !== "object") return { name: undefined, email: undefined, password: undefined };
  const record = body as Record<string, unknown>;
  return {
    name: typeof record.name === "string" ? record.name : undefined,
    email: typeof record.email === "string" ? record.email : undefined,
    password: typeof record.password === "string" ? record.password : undefined,
  };
}

export function createAuthRouter(auth: AuthService): Router {
  const router = Router();

  router.post("/register", async (request, response, next) => {
    const formSubmission = request.is("application/x-www-form-urlencoded");
    const input = principalBody(request.body);
    if (input.name === undefined || input.email === undefined || input.password === undefined) {
      if (formSubmission) return response.redirect(303, "/register?error=invalid");
      response.status(422).json({ error: "invalid_request" });
      return;
    }
    try {
      const principal = await auth.registerParticipant(input.name, input.email, input.password);
      if (formSubmission) return response.redirect(303, "/login?registered=1");
      response.status(201).json(principal);
    } catch (error) {
      if (error instanceof InvalidRegistrationError) {
        if (formSubmission) return response.redirect(303, "/register?error=invalid");
        response.status(422).json({ error: "invalid_request" });
      } else if (error instanceof DuplicateEmailError || (error instanceof Error && error.name === "DuplicateEmailError")) {
        if (formSubmission) return response.redirect(303, "/register?error=exists");
        response.status(409).json({ error: "email_already_exists" });
      } else {
        next(error);
      }
    }
  });

  router.post("/login", async (request, response, next) => {
    const formSubmission = request.is("application/x-www-form-urlencoded");
    const input = principalBody(request.body);
    if (input.email === undefined || input.password === undefined) {
      if (formSubmission) return response.redirect(303, "/login?error=invalid");
      response.status(422).json({ error: "invalid_request" });
      return;
    }
    try {
      const result = await auth.authenticate(input.email, input.password);
      if (!result) {
        if (formSubmission) return response.redirect(303, "/login?error=invalid");
        response.status(401).json({ error: "unauthorized" });
        return;
      }
      response.cookie(COOKIE_NAME, result.sessionToken, {
        httpOnly: true,
        sameSite: "lax",
        secure: request.secure,
        maxAge: 7 * 24 * 60 * 60 * 1000,
        path: "/",
      });
      if (formSubmission) {
        response.redirect(303, result.principal.role === "organizer" ? "/manage/events" : "/events");
        return;
      }
      response.status(200).json(result.principal);
    } catch (error) {
      next(error);
    }
  });

  router.post("/logout", async (request, response, next) => {
    try {
      await auth.endSession(sessionToken(request));
      response.clearCookie(COOKIE_NAME, { httpOnly: true, sameSite: "lax", secure: request.secure, path: "/" });
      if (request.is("application/x-www-form-urlencoded")) {
        response.redirect(303, "/events");
        return;
      }
      response.status(204).end();
    } catch (error) {
      next(error);
    }
  });

  return router;
}
