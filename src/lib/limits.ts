import { createHmac } from "node:crypto";
import { db } from "./db";

/**
 * Counts a try, and says whether it is within the limit for this hour. Counted
 * in the database because on Vercel each server instance has its own memory.
 * Who it was is stored only as a hash keyed with the database's own secret,
 * and dropped after a day.
 */
export async function withinLimit(who: string, perHour: number): Promise<boolean> {
  const hash = createHmac("sha256", process.env.DATABASE_URL ?? "").update(who).digest("hex");
  await db().query("delete from attempts where window_start < now() - interval '1 day'");
  const { rows } = await db().query<{ hits: number }>(
    `insert into attempts (who, window_start) values ($1, date_trunc('hour', now()))
     on conflict (who, window_start) do update set hits = attempts.hits + 1
     returning hits`,
    [hash],
  );
  return rows[0].hits <= perHour;
}

/** The visitor's network. Vercel sets x-forwarded-for itself and drops whatever the client sent. */
export function visitor(headers: Headers): string {
  return networkOf(headers.get("x-forwarded-for")?.split(",")[0].trim() || "unknown");
}

/** IPv6 customers get a whole /64, so they are counted by network; IPv4 as it is. */
export function networkOf(ip: string): string {
  if (!ip.includes(":") || ip.includes(".")) return ip.replace(/^::ffff:/i, "");
  const [head, tail] = ip.toLowerCase().split("::").map((half) => half.split(":").filter(Boolean));
  const groups = tail ? [...head, ...Array<string>(Math.max(0, 8 - head.length - tail.length)).fill("0"), ...tail] : head;
  return groups.slice(0, 4).map((g) => g.replace(/^0+(?=.)/, "")).join(":");
}
