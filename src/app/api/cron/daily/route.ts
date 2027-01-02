import { fromCron } from "@/lib/cron";
import { sendMorning } from "@/lib/messages";
import { sendUpdates } from "@/lib/wallet/updates";

export const maxDuration = 300;

/** Run by Vercel each morning (vercel.json): the day's messages, then wallet updates that failed and that no scan has retried since. */
export async function GET(request: Request) {
  if (!fromCron(request)) return new Response("Not found", { status: 404 });
  const messages = await sendMorning(180);
  const wallets = await sendUpdates(60);
  return Response.json({ messages, wallets }, { status: messages.failed || wallets.failed ? 500 : 200 });
}
