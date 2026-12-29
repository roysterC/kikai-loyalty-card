import { fromCron } from "@/lib/cron";
import { sendWeeklyEmails } from "@/lib/weekly";

export const maxDuration = 300;

/** Run by Vercel on Mondays (vercel.json). */
export async function GET(request: Request) {
  if (!fromCron(request)) return new Response("Not found", { status: 404 });
  const result = await sendWeeklyEmails();
  // A failure shows up as one in Vercel's list of runs.
  return Response.json(result, { status: result.failed ? 500 : 200 });
}
