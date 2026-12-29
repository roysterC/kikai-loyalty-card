import { fromCron } from "@/lib/cron";
import { sendUpdates } from "@/lib/wallet/updates";

export const maxDuration = 300;

/** Run by Vercel each night (vercel.json), for updates that failed and that no scan has retried since. */
export async function GET(request: Request) {
  if (!fromCron(request)) return new Response("Not found", { status: 404 });
  const result = await sendUpdates(240);
  return Response.json(result, { status: result.failed ? 500 : 200 });
}
