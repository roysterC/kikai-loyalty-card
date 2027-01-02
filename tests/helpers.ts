import { randomUUID } from "node:crypto";
import { startingDesign } from "@/lib/card-design";
import { db } from "@/lib/db";
import { join } from "@/lib/customers";
import { createBusiness } from "@/lib/programmes";
import { addThisPhone, scannerOf } from "@/lib/scanners";
import { createLink, ownerOf, spendLink } from "@/lib/sign-in";
import type { TradeName } from "@/content/stamp-cards";

/** A signed-up shop with a scanner. Its card takes 6 stamps. */
export async function shop(name = "Posy Lane", trade: TradeName = "flowers") {
  const email = `${randomUUID()}@example.com`;
  const session = (await spendLink(await createLink(email)))!;
  await createBusiness((await ownerOf(session))!.id, name, { ...startingDesign(trade, name), goal: 6 }, false);
  const businessId = (await ownerOf(session))!.businessId!;
  const scanner = (await scannerOf(await addThisPhone(businessId, "Till")))!;
  return { email, session, businessId, scannerId: scanner.id };
}

export async function customer(businessId: string, name = "Ravi", email = `${randomUUID()}@example.com`) {
  const { pageKey } = await join(businessId, name, email, null);
  const { rows } = await db().query<{ id: string; code: string }>("select id, card_code as code from customers where page_key = $1", [pageKey]);
  return { ...rows[0], pageKey, email };
}

/** Moves everything on a card back in time, past the shortest gap. */
export const longAgo = (customerId: string, time = "1 day") => db().query("update ledger set created_at = created_at - $2::interval where customer_id = $1", [customerId, time]);

export const ledger = async (customerId: string) => (await db().query<{ kind: string; amount: number }>("select kind, amount from ledger where customer_id = $1 order by id", [customerId])).rows;
