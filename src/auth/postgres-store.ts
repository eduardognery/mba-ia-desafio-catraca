import type { Pool } from "pg";
import { DuplicateEmailError } from "./service.js";
import type { AuthStore, Principal, UserRecord, UserRole } from "./service.js";

interface UserRow {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  password_hash: string;
}

interface PrincipalRow extends Omit<UserRow, "password_hash"> {}

function userRecord(row: UserRow): UserRecord {
  return { id: row.id, name: row.name, email: row.email, role: row.role, passwordHash: row.password_hash };
}

function principal(row: PrincipalRow): Principal {
  return { id: row.id, name: row.name, email: row.email, role: row.role };
}

export class PostgresAuthStore implements AuthStore {
  constructor(private readonly pool: Pool) {}

  async findUserByEmail(email: string): Promise<UserRecord | null> {
    const result = await this.pool.query<UserRow>(
      "SELECT id, name, email, role, password_hash FROM users WHERE email = $1",
      [email],
    );
    return result.rows[0] ? userRecord(result.rows[0]) : null;
  }

  async createParticipant(input: { id: string; name: string; email: string; passwordHash: string }): Promise<UserRecord> {
    try {
      const result = await this.pool.query<UserRow>(
        `INSERT INTO users (id, name, email, role, password_hash)
         VALUES ($1, $2, $3, 'participant', $4)
         RETURNING id, name, email, role, password_hash`,
        [input.id, input.name, input.email, input.passwordHash],
      );
      return userRecord(result.rows[0]!);
    } catch (error) {
      if (typeof error === "object" && error !== null && "code" in error && error.code === "23505") {
        throw new DuplicateEmailError();
      }
      throw error;
    }
  }

  async createSession(input: { tokenHash: string; userId: string; expiresAt: Date }): Promise<void> {
    await this.pool.query(
      "INSERT INTO user_sessions (token_hash, user_id, expires_at) VALUES ($1, $2, $3)",
      [input.tokenHash, input.userId, input.expiresAt],
    );
  }

  async findPrincipalBySession(tokenHash: string, now: Date): Promise<Principal | null> {
    const result = await this.pool.query<PrincipalRow>(
      `SELECT users.id, users.name, users.email, users.role
       FROM user_sessions
       JOIN users ON users.id = user_sessions.user_id
       WHERE user_sessions.token_hash = $1 AND user_sessions.expires_at > $2`,
      [tokenHash, now],
    );
    return result.rows[0] ? principal(result.rows[0]) : null;
  }

  async deleteSession(tokenHash: string): Promise<void> {
    await this.pool.query("DELETE FROM user_sessions WHERE token_hash = $1", [tokenHash]);
  }
}
