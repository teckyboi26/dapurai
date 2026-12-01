// Run Supabase migrations directly against the Postgres database.
// Usage: node scripts/migrate.mjs <db-password>
// Reads connection info from .env.local (NEXT_PUBLIC_SUPABASE_URL).
import { readFileSync } from "node:fs";
import postgres from "postgres";

const password = process.argv[2];
if (!password) {
  console.error("Usage: node scripts/migrate.mjs <db-password>");
  process.exit(1);
}

const env = readFileSync(".env.local", "utf8");
const urlMatch = env.match(/^NEXT_PUBLIC_SUPABASE_URL=(.+)$/m);
if (!urlMatch) {
  console.error("NEXT_PUBLIC_SUPABASE_URL missing in .env.local");
  process.exit(1);
}
const projectRef = new URL(urlMatch[1]).hostname.split(".")[0];

const sql = postgres(
  `postgres://postgres:${encodeURIComponent(password)}@db.${projectRef}.supabase.co:5432/postgres`,
  { ssl: "require", max: 1, idle_timeout: 30 }
);

const migration = readFileSync(
  "supabase/migrations/0001_initial_schema.sql",
  "utf8"
);

try {
  await sql.unsafe(migration);
  console.log("MIGRATION OK");
  const tables = await sql`
    select tablename from pg_tables where schemaname = 'public' order by tablename
  `;
  console.log("Tables:", tables.map((t) => t.tablename).join(", "));
} catch (err) {
  console.error("MIGRATION FAILED:", err.message);
  process.exit(1);
} finally {
  await sql.end();
}
