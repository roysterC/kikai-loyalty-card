import { existsSync } from "node:fs";
import pg from "pg";
import { migrate } from "../scripts/migrate.mjs";

/** Empties the test database and builds it again from the migrations. */
export default async function setup() {
  if (existsSync(".env.local")) process.loadEnvFile(".env.local");
  const url = process.env.TEST_DATABASE_URL;
  if (!url) throw new Error("TEST_DATABASE_URL is not set: see .env.example");
  if (!new URL(url).pathname.endsWith("_test")) throw new Error("The test database's name must end in _test. The tests wipe it.");
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  await client.query("drop schema public cascade; create schema public");
  await client.end();
  await migrate(url);
  process.env.DATABASE_URL = url;
  process.env.APP_URL = "https://stamps.test";
  delete process.env.RESEND_API_KEY;
}
