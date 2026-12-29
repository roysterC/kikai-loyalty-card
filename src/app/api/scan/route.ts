import { after } from "next/server";
import { CODE_PREFIX } from "@/lib/customers";
import { currentScanner } from "@/lib/scanner-session";
import { giveReward, scan, undo, type ScanResult } from "@/lib/stamps";
import { isKey, isLedgerId, isUuid } from "@/lib/text";
import { sendUpdates } from "@/lib/wallet/updates";

/** The answer goes back at once. The rest is for telling phones' wallets afterwards. */
export const maxDuration = 60;

export type ScanAnswer = ScanResult | { result: "switched_off" };

/**
 * Everything the scanner screen does. Not a server action because those wait
 * for each other and redraw the page. A page on another site can't send the
 * cookie (SameSite) or JSON (it would need our permission).
 */
export async function POST(request: Request) {
  const answer = (a: ScanAnswer, status = 200) => Response.json(a, { status, headers: { "Cache-Control": "no-store" } });
  if (!request.headers.get("content-type")?.startsWith("application/json")) return new Response("Send JSON", { status: 415 });
  const scanner = await currentScanner();
  if (!scanner) return answer({ result: "switched_off" }, 401);
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const by = { scannerId: scanner.id };
  after(() => sendUpdates());

  if (body?.do === "scan" && typeof body.code === "string" && isUuid(body.scanId)) {
    const code = body.code.slice(CODE_PREFIX.length);
    if (!body.code.startsWith(CODE_PREFIX) || !isKey(code)) return answer({ result: "unknown" });
    return answer(await scan(scanner.businessId, code, body.scanId, scanner.id));
  }
  if (body?.do === "reward" && isUuid(body.customerId) && isUuid(body.scanId)) return answer(await giveReward(scanner.businessId, body.customerId, body.scanId, by));
  if (body?.do === "undo" && isUuid(body.customerId) && isLedgerId(body.ledgerId)) return answer(await undo(scanner.businessId, body.customerId, body.ledgerId, by));
  return new Response("Bad request", { status: 400 });
}
