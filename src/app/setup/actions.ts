"use server";

import { redirect } from "next/navigation";
import { isTrade } from "@/content/stamp-cards";
import { createBusiness } from "@/lib/programmes";
import { currentOwner } from "@/lib/session";
import { line } from "@/lib/text";

export async function startBusiness(_: string, form: FormData): Promise<string> {
  const owner = await currentOwner();
  if (!owner) redirect("/sign-in");
  const name = line(form.get("name"), 60);
  const trade = form.get("trade");
  if (!name || !isTrade(trade)) return "Add your business name and pick what you do.";
  await createBusiness(owner.id, name, trade);
  redirect("/card");
}
