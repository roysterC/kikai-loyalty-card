"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { removeCustomer } from "@/lib/customers";
import { requireBusiness } from "@/lib/session";
import { addStamp, giveReward, undo } from "@/lib/stamps";
import { isLedgerId, isUuid, line } from "@/lib/text";
import { sendUpdates } from "@/lib/wallet/updates";

export async function stampByHand(customerId: string, form: FormData) {
  const { businessId } = await requireBusiness();
  const scanId = form.get("scan");
  if (!isUuid(customerId) || !isUuid(scanId)) return;
  await addStamp(businessId, customerId, scanId, line(form.get("note"), 100) || null);
  after(() => sendUpdates());
  refresh();
}

export async function rewardByHand(customerId: string, form: FormData) {
  const { businessId } = await requireBusiness();
  const scanId = form.get("scan");
  if (!isUuid(customerId) || !isUuid(scanId)) return;
  await giveReward(businessId, customerId, scanId, { owner: true, note: null });
  after(() => sendUpdates());
  refresh();
}

export async function undoEntry(customerId: string, ledgerId: string) {
  const { businessId } = await requireBusiness();
  if (!isUuid(customerId) || !isLedgerId(ledgerId)) return;
  const { result } = await undo(businessId, customerId, ledgerId, { owner: true, note: null });
  after(() => sendUpdates());
  redirect(`/customers/${customerId}${result === "undone" ? "" : "?problem=undo"}`);
}

export async function remove(customerId: string) {
  const { businessId } = await requireBusiness();
  if (isUuid(customerId)) await removeCustomer(businessId, customerId);
  after(() => sendUpdates());
  redirect("/customers");
}
