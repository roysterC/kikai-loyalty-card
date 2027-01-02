import { timingSafeEqual } from "node:crypto";

/** Whether Vercel is asking: it sends CRON_SECRET with every job in vercel.json. */
export function fromCron(request: Request) {
  const [given, wanted] = [Buffer.from(request.headers.get("authorization") ?? ""), Buffer.from(`Bearer ${process.env.CRON_SECRET}`)];
  return !!process.env.CRON_SECRET && given.length === wanted.length && timingSafeEqual(given, wanted);
}
