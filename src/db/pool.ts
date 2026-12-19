import { Pool } from "pg";

const requiredDatabaseVariables = ["PGHOST", "PGDATABASE", "PGUSER", "PGPASSWORD"] as const;
const missing = requiredDatabaseVariables.filter((key) => !process.env[key]);

if (missing.length > 0) {
  throw new Error(`Missing required database configuration: ${missing.join(", ")}`);
}

export const pool = new Pool({
  max: 10,
  connectionTimeoutMillis: 5_000,
  idleTimeoutMillis: 30_000,
});

pool.on("error", (error) => {
  console.error("Unexpected idle PostgreSQL client error", error);
});
