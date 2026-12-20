import type { PoolClient } from "pg";

const legacyMigrationNames: Record<string, readonly string[]> = {
  "0002_create_events.sql": ["0003_create_events.sql"],
  "0003_f03_tickets.sql": ["0004_create_tickets.sql"],
};

export async function findAppliedMigration(client: Pick<PoolClient, "query">, migrationName: string): Promise<string | null> {
  const names = [migrationName, ...(legacyMigrationNames[migrationName] ?? [])];
  const result = await client.query<{ name: string }>(
    "SELECT name FROM schema_migrations WHERE name = ANY($1::text[]) LIMIT 1",
    [names],
  );
  return result.rows[0]?.name ?? null;
}
