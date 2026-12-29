import { timingSafeEqual } from "node:crypto";
import { sendWeeklyEmails } from "@/lib/weekly";

export const maxDuration = 300;

/** Run by Vercel on Mondays (vercel.json), which sends CRON_SECRET with it. */
export async function GET(request: Request) {
  const [given, wanted] = [Buffer.from(request.headers.get("authorization") ?? ""), Buffer.from(`Bearer ${process.env.CRON_SECRET}`)];
  if (!process.env.CRON_SECRET || given.length !== wanted.length || !timingSafeEqual(given, wanted)) return new Response("Not found", { status: 404 });
  const result = await sendWeeklyEmails();
  // A failure shows up as one in Vercel's list of runs.
  return Response.json(result, { status: result.failed ? 500 : 200 });
}
