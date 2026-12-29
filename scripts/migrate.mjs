// Applies any files in db/migrations that haven't been applied yet, in order,
// all or none. Anything but a local database needs --remote, so a live one is
// never changed by accident.
import { readdir, readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import pg from "pg";

const folder = new URL("../db/migrations/", import.meta.url);

export async function migrate(connectionString) {
  const client = new pg.Client({ connectionString });
  await client.connect();
  const applied = [];
  try {
    await client.query("begin");
    // Two runs at once wait for each other. Held until the commit.
    await client.query("select pg_advisory_xact_lock(727201)");
    await client.query("create table if not exists schema_migrations (name text primary key, applied_at timestamptz not null default now())");
    const { rows } = await client.query("select name from schema_migrations");
    const done = new Set(rows.map((r) => r.name));
    for (const name of (await readdir(folder)).filter((f) => f.endsWith(".sql")).sort()) {
      if (done.has(name)) continue;
      await client.query(await readFile(new URL(name, folder), "utf8"));
      await client.query("insert into schema_migrations (name) values ($1)", [name]);
      applied.push(name);
    }
    await client.query("commit");
  } finally {
    await client.end();
  }
  return applied;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error("DATABASE_URL is not set.");
    process.exit(1);
  }
  const { hostname, pathname } = new URL(url);
  const local = ["localhost", "127.0.0.1", "[::1]", ""].includes(hostname);
  if (!local && !process.argv.includes("--remote")) {
    console.error(`${hostname}${pathname} is not a local database. If you mean to change it: npm run migrate -- --remote`);
    process.exit(1);
  }
  const applied = await migrate(url);
  console.log(applied.length ? `Applied to ${pathname.slice(1)}: ${applied.join(", ")}` : `${pathname.slice(1)} is up to date.`);
}
