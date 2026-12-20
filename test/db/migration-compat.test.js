import test from "node:test";
import assert from "node:assert/strict";
import { findAppliedMigration } from "../../src/db/migration-compat.ts";

function reader(appliedNames) {
  let parameters;
  return {
    get parameters() { return parameters; },
    async query(sql, values) {
      assert.match(sql, /SELECT name FROM schema_migrations WHERE name = ANY\(\$1::text\[\]\)/);
      parameters = values;
      const name = values[0].find((candidate) => appliedNames.includes(candidate));
      return { rows: name ? [{ name }] : [], rowCount: name ? 1 : 0 };
    },
  };
}

test("recognizes historical event and ticket migration names without rerunning DDL", async () => {
  const events = reader(["0003_create_events.sql"]);
  const tickets = reader(["0004_create_tickets.sql"]);
  assert.equal(await findAppliedMigration(events, "0002_create_events.sql"), "0003_create_events.sql");
  assert.deepEqual(events.parameters, [["0002_create_events.sql", "0003_create_events.sql"]]);
  assert.equal(await findAppliedMigration(tickets, "0003_f03_tickets.sql"), "0004_create_tickets.sql");
  assert.deepEqual(tickets.parameters, [["0003_f03_tickets.sql", "0004_create_tickets.sql"]]);
});

test("treats a migration as pending when neither current nor historical names exist", async () => {
  assert.equal(await findAppliedMigration(reader([]), "0002_create_events.sql"), null);
});
