import { createHash, randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const scrypt = promisify(scryptCallback);
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export type UserRole = "participant" | "organizer";

export interface Principal {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}

export interface UserRecord extends Principal {
  passwordHash: string;
}

export interface AuthStore {
  findUserByEmail(email: string): Promise<UserRecord | null>;
  createParticipant(input: { id: string; name: string; email: string; passwordHash: string }): Promise<UserRecord>;
  createSession(input: { tokenHash: string; userId: string; expiresAt: Date }): Promise<void>;
  findPrincipalBySession(tokenHash: string, now: Date): Promise<Principal | null>;
  deleteSession(tokenHash: string): Promise<void>;
}

export class InvalidRegistrationError extends Error {}
export class DuplicateEmailError extends Error {}
export class AuthorizationError extends Error {}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function validRegistration(name: string, email: string, password: string): boolean {
  const normalizedEmail = normalizeEmail(email);
  return name.trim().length > 0 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail) && password.length > 0;
}

async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = (await scrypt(password, salt, 64)) as Buffer;
  return `scrypt$${salt.toString("hex")}$${key.toString("hex")}`;
}

async function verifyPassword(password: string, encoded: string): Promise<boolean> {
  const [algorithm, saltHex, keyHex] = encoded.split("$");
  if (algorithm !== "scrypt" || !saltHex || !keyHex || !/^[a-f\d]+$/i.test(saltHex) || !/^[a-f\d]+$/i.test(keyHex)) {
    return false;
  }
  const expected = Buffer.from(keyHex, "hex");
  const actual = (await scrypt(password, Buffer.from(saltHex, "hex"), expected.length)) as Buffer;
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

function tokenHash(token: string): string {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

function publicPrincipal(user: UserRecord): Principal {
  return { id: user.id, name: user.name, email: user.email, role: user.role };
}

export class AuthService {
  private readonly store: AuthStore;
  private readonly now: () => Date;

  constructor(store: AuthStore, now: () => Date = () => new Date()) {
    this.store = store;
    this.now = now;
  }

  async registerParticipant(name: string, email: string, password: string): Promise<Principal> {
    if (!validRegistration(name, email, password)) throw new InvalidRegistrationError();
    const normalizedEmail = normalizeEmail(email);
    const user = await this.store.createParticipant({
      id: `usr_${randomBytes(18).toString("base64url")}`,
      name: name.trim(),
      email: normalizedEmail,
      passwordHash: await hashPassword(password),
    });
    return publicPrincipal(user);
  }

  async authenticate(email: string, password: string): Promise<{ principal: Principal; sessionToken: string } | null> {
    if (!email.trim() || !password) return null;
    const user = await this.store.findUserByEmail(normalizeEmail(email));
    if (!user || !(await verifyPassword(password, user.passwordHash))) return null;

    const sessionToken = randomBytes(32).toString("base64url");
    await this.store.createSession({
      tokenHash: tokenHash(sessionToken),
      userId: user.id,
      expiresAt: new Date(this.now().getTime() + SESSION_TTL_MS),
    });
    return { principal: publicPrincipal(user), sessionToken };
  }

  async getPrincipal(sessionToken: string | null | undefined): Promise<Principal | null> {
    if (!sessionToken || !/^[A-Za-z\d_-]{40,50}$/.test(sessionToken)) return null;
    return this.store.findPrincipalBySession(tokenHash(sessionToken), this.now());
  }

  async endSession(sessionToken: string | null | undefined): Promise<void> {
    if (!sessionToken || !/^[A-Za-z\d_-]{40,50}$/.test(sessionToken)) return;
    await this.store.deleteSession(tokenHash(sessionToken));
  }
}

export function requireRole(principal: Principal | null | undefined, role: UserRole): Principal {
  if (!principal || principal.role !== role) throw new AuthorizationError();
  return principal;
}

export function requireEventOwner(principal: Principal | null | undefined, ownerId: string): Principal {
  if (!principal || principal.role !== "organizer" || principal.id !== ownerId) throw new AuthorizationError();
  return principal;
}

export function createAuthorizationBoundary(resolvePrincipal: (sessionToken: string | null | undefined) => Promise<Principal | null>) {
  return { resolvePrincipal, requireRole, requireEventOwner };
}

export function toSessionTokenHash(sessionToken: string): string {
  return tokenHash(sessionToken);
}
