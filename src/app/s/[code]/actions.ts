"use server";

import { after } from "next/server";
import type { ScanAnswer } from "@/app/api/scan/route";
import { whoCanStamp } from "@/lib/scanner-session";
import { giveReward, scan, undo } from "@/lib/stamps";
import { isKey, isLedgerId, isUuid } from "@/lib/text";
import { sendUpdates } from "@/lib/wallet/updates";

/** These answer rather than redraw, so what just happened stays on screen with its Undo. */

export async function stampCard(code: string, scanId: string): Promise<ScanAnswer> {
  const who = await whoCanStamp();
  if (!who) return { result: "switched_off" };
  if (!isKey(code) || !isUuid(scanId)) return { result: "unknown" };
  after(() => sendUpdates());
  return scan(who.businessId, code, scanId, who.by);
}

export async function rewardCard(customerId: string, scanId: string): Promise<ScanAnswer> {
  const who = await whoCanStamp();
  if (!who) return { result: "switched_off" };
  if (!isUuid(customerId) || !isUuid(scanId)) return { result: "unknown" };
  after(() => sendUpdates());
  return giveReward(who.businessId, customerId, scanId, who.by);
}

export async function undoCard(customerId: string, ledgerId: string): Promise<ScanAnswer> {
  const who = await whoCanStamp();
  if (!who) return { result: "switched_off" };
  if (!isUuid(customerId) || !isLedgerId(ledgerId)) return { result: "unknown" };
  after(() => sendUpdates());
  return undo(who.businessId, customerId, ledgerId, who.by);
}
