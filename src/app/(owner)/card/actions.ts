"use server";

import { refresh } from "next/cache";
import { after } from "next/server";
import { parseDesign } from "@/lib/card-design";
import { saveDesign } from "@/lib/programmes";
import { requireBusiness } from "@/lib/session";
import { sendUpdates } from "@/lib/wallet/updates";

/** Returns what's wrong, or nothing if it saved. */
export async function saveCard(value: unknown, publish: boolean): Promise<string | undefined> {
  const { businessId } = await requireBusiness();
  const design = parseDesign(value);
  if (!design) return "We couldn’t save that. Reload the page and try again.";
  if (!design.name) return "Add the name that goes on the card.";
  if (!design.reward) return "Add the reward they’re collecting for.";
  await saveDesign(businessId, design, publish);
  after(() => sendUpdates());
  refresh();
}
