import { Pool, type PoolClient } from "pg";

/** This app's own Postgres. Never the website's or the booking system's. */
let pool: Pool | undefined;

export function db(): Pool {
  if (!pool) {
    if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set");
    pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 3, idleTimeoutMillis: 5_000, connectionTimeoutMillis: 5_000 });
    // An idle connection dropping (the database going to sleep) must not take the process down.
    pool.on("error", (error) => console.error("[DB] idle connection lost:", error.message));
  }
  return pool;
}

/** Runs the queries together: all of them happen, or none do. */
export async function transaction<T>(work: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await db().connect();
  let broken: Error | undefined;
  try {
    await client.query("begin");
    const result = await work(client);
    await client.query("commit");
    return result;
  } catch (error) {
    // A connection that can't roll back is thrown away rather than reused.
    await client.query("rollback").catch((e: Error) => (broken = e));
    throw error;
  } finally {
    client.release(broken);
  }
}

/**
 * The only way to touch a business's data. Inside, the database itself hides
 * every other business (db/migrations/0001_foundations.sql), so a query that
 * forgets its "where" still can't leak. Both settings end with the transaction.
 */
export function withBusiness<T>(businessId: string, work: (client: PoolClient) => Promise<T>): Promise<T> {
  return transaction(async (client) => {
    await client.query("select set_config('app.business_id', $1, true)", [businessId]);
    await client.query("set local role stamps_tenant");
    return work(client);
  });
}
