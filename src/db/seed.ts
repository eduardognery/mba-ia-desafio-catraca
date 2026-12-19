import { randomBytes, scryptSync } from "node:crypto";
import { pool } from "./pool.js";

type SeedUser = {
  id: string;
  name: string;
  email: string;
  password: string;
  role: "participant" | "organizer";
};

function requiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing required seed configuration: ${name}`);
  return value;
}

function passwordHash(password: string): string {
  const salt = randomBytes(16);
  const derivedKey = scryptSync(password, salt, 64);
  return `scrypt$${salt.toString("hex")}$${derivedKey.toString("hex")}`;
}

const users: SeedUser[] = [
  {
    id: "usr_organizer_a",
    name: "Organizador A",
    email: requiredEnv("SEED_ORGANIZER_A_EMAIL").trim().toLowerCase(),
    password: requiredEnv("SEED_ORGANIZER_A_PASSWORD"),
    role: "organizer",
  },
  {
    id: "usr_organizer_b",
    name: "Organizador B",
    email: requiredEnv("SEED_ORGANIZER_B_EMAIL").trim().toLowerCase(),
    password: requiredEnv("SEED_ORGANIZER_B_PASSWORD"),
    role: "organizer",
  },
  {
    id: "usr_participant",
    name: "Participante de demonstração",
    email: requiredEnv("SEED_PARTICIPANT_EMAIL").trim().toLowerCase(),
    password: requiredEnv("SEED_PARTICIPANT_PASSWORD"),
    role: "participant",
  },
];

async function seed(): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    for (const user of users) {
      await client.query(
        `INSERT INTO users (id, name, email, role, password_hash)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (id) DO UPDATE SET
           name = EXCLUDED.name,
           email = EXCLUDED.email,
           role = EXCLUDED.role,
           password_hash = EXCLUDED.password_hash`,
        [user.id, user.name, user.email, user.role, passwordHash(user.password)],
      );
    }
    await client.query("COMMIT");
    console.log(`Seed ready (${users.length} demonstration users).`);
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

try {
  await seed();
} catch (error) {
  console.error("Database seed failed", error);
  process.exitCode = 1;
} finally {
  await pool.end();
}
