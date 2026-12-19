import assert from "node:assert/strict";
import test from "node:test";
import {
  AuthService,
  AuthorizationError,
  createAuthorizationBoundary,
  DuplicateEmailError,
  InvalidRegistrationError,
  requireEventOwner,
  requireRole,
} from "../src/auth/service.ts";

class MemoryAuthStore {
  users = [];
  sessions = new Map();

  async findUserByEmail(email) {
    return this.users.find((user) => user.email === email) ?? null;
  }

  async createParticipant(input) {
    if (this.users.some((user) => user.email === input.email)) throw new DuplicateEmailError();
    const user = { ...input, role: "participant" };
    this.users.push(user);
    return user;
  }

  async createSession(input) {
    this.sessions.set(input.tokenHash, input);
  }

  async findPrincipalBySession(tokenHash, now) {
    const session = this.sessions.get(tokenHash);
    if (!session || session.expiresAt <= now) return null;
    const user = this.users.find((candidate) => candidate.id === session.userId);
    if (!user) return null;
    const { id, name, email, role } = user;
    return { id, name, email, role };
  }

  async deleteSession(tokenHash) {
    this.sessions.delete(tokenHash);
  }
}

test("registers a normalized participant without returning or storing a plaintext password", async () => {
  const store = new MemoryAuthStore();
  const auth = new AuthService(store);
  const principal = await auth.registerParticipant("  Ana Silva ", " Ana@Example.COM ", "long-enough-secret");

  assert.equal(principal.name, "Ana Silva");
  assert.equal(principal.email, "ana@example.com");
  assert.equal(principal.role, "participant");
  assert.equal("passwordHash" in principal, false);
  assert.match(store.users[0].passwordHash, /^scrypt\$/);
  assert.notEqual(store.users[0].passwordHash, "long-enough-secret");
});

test("rejects invalid registrations and duplicate normalized email", async () => {
  const auth = new AuthService(new MemoryAuthStore());
  await assert.rejects(auth.registerParticipant(" ", "bad", "x"), InvalidRegistrationError);
  await auth.registerParticipant("Ana", "ana@example.com", "secret");
  await assert.rejects(auth.registerParticipant("Outra Ana", " ANA@example.com ", "secret"), DuplicateEmailError);
});

test("authenticates case-insensitively, persists an opaque seven-day session and ends it", async () => {
  const store = new MemoryAuthStore();
  const now = new Date("2026-12-19T12:00:00.000Z");
  const auth = new AuthService(store, () => new Date(now));
  const expected = await auth.registerParticipant("Ana", "ana@example.com", "secret");

  const login = await auth.authenticate(" ANA@EXAMPLE.COM ", "secret");
  assert.ok(login);
  assert.deepEqual(login.principal, expected);
  assert.equal(login.sessionToken.length, 43);
  assert.equal(store.sessions.size, 1);
  const persisted = [...store.sessions.values()][0];
  assert.equal(persisted.userId, expected.id);
  assert.equal(persisted.expiresAt.getTime() - now.getTime(), 7 * 24 * 60 * 60 * 1000);
  assert.notEqual(persisted.tokenHash, login.sessionToken);
  assert.deepEqual(await auth.getPrincipal(login.sessionToken), expected);

  await auth.endSession(login.sessionToken);
  assert.equal(await auth.getPrincipal(login.sessionToken), null);
});

test("does not create sessions for invalid credentials and rejects expired sessions", async () => {
  const store = new MemoryAuthStore();
  let now = new Date("2026-12-19T12:00:00.000Z");
  const auth = new AuthService(store, () => new Date(now));
  await auth.registerParticipant("Ana", "ana@example.com", "secret");
  assert.equal(await auth.authenticate("ana@example.com", "wrong"), null);
  assert.equal(store.sessions.size, 0);

  const login = await auth.authenticate("ana@example.com", "secret");
  assert.ok(login);
  now = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  assert.equal(await auth.getPrincipal(login.sessionToken), null);
});

test("role and owner guards allow only the matching organizer principal", () => {
  const organizer = { id: "org-a", name: "A", email: "a@example.com", role: "organizer" };
  assert.equal(requireRole(organizer, "organizer"), organizer);
  assert.equal(requireEventOwner(organizer, "org-a"), organizer);
  assert.throws(() => requireRole(null, "organizer"), AuthorizationError);
  assert.throws(() => requireRole({ ...organizer, role: "participant" }, "organizer"), AuthorizationError);
  assert.throws(() => requireEventOwner({ ...organizer, id: "org-b" }, "org-a"), AuthorizationError);
});

test("authorization boundary resolves the injected principal for future consumers", async () => {
  const organizer = { id: "org-a", name: "A", email: "a@example.com", role: "organizer" };
  const boundary = createAuthorizationBoundary(async (token) => token === "valid" ? organizer : null);
  assert.equal(await boundary.resolvePrincipal("valid"), organizer);
  assert.equal(boundary.requireEventOwner(organizer, "org-a"), organizer);
  assert.throws(() => boundary.requireRole(null, "organizer"), AuthorizationError);
});
