"use server";

import { redirect } from "next/navigation";
import { parseDesign } from "@/lib/card-design";
import { createBusiness } from "@/lib/programmes";
import { currentOwner } from "@/lib/session";
import { line } from "@/lib/text";

/** Returns what's wrong, or nothing if it's made. */
export async function startBusiness(shop: unknown, card: unknown, publish: boolean): Promise<string | undefined> {
  const owner = await currentOwner();
  if (!owner) redirect("/sign-in");
  const name = line(shop, 60);
  const design = parseDesign(card);
  if (!name || !design?.name) return "Add your business name.";
  if (!design.reward) return "Add the reward they’re collecting for.";
  await createBusiness(owner.id, name, design, publish === true);
}
