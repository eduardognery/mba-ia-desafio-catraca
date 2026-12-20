import { readdir, readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pool } from "./pool.js";
import { findAppliedMigration } from "./migration-compat.js";

async function migrate(): Promise<void> {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      name TEXT PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `);

  const directory = resolve(process.cwd(), "db", "migrations");
  const migrations = (await readdir(directory))
    .filter((name) => name.endsWith(".sql"))
    .sort();

  for (const name of migrations) {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const appliedName = await findAppliedMigration(client, name);
      if (!appliedName) {
        const sql = await readFile(resolve(directory, name), "utf8");
        await client.query(sql);
        await client.query("INSERT INTO schema_migrations (name) VALUES ($1)", [name]);
      } else if (appliedName !== name) {
        await client.query("INSERT INTO schema_migrations (name) VALUES ($1) ON CONFLICT (name) DO NOTHING", [name]);
      }
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  console.log(`Database migrations ready (${migrations.length} migration files).`);
}

try {
  await migrate();
} catch (error) {
  console.error("Database migration failed", error);
  process.exitCode = 1;
} finally {
  await pool.end();
}
