"use server";

import { refresh } from "next/cache";
import { cookies } from "next/headers";
import { after } from "next/server";
import { cardCookie, cookieOptions } from "@/app/j/[code]/cookie";
import { cardByKey, removeCustomer, setOffers } from "@/lib/customers";
import { offersWording } from "@/lib/offers";
import { isKey } from "@/lib/text";
import { sendUpdates } from "@/lib/wallet/updates";

/** Whoever holds the card's link may change it: it was only ever sent to them. */
const holder = async (key: unknown) => (isKey(key) ? cardByKey(key) : null);

export async function changeOffers(key: string, on: boolean) {
  const card = await holder(key);
  if (card) await setOffers(card.businessId, card.customerId, on ? offersWording(card.business) : null);
  refresh();
}

export async function removeMyCard(key: string) {
  const card = await holder(key);
  if (card) {
    await removeCustomer(card.businessId, card.customerId);
    after(() => sendUpdates());
    (await cookies()).set(cardCookie(card.joinCode), "", { ...cookieOptions, maxAge: 0 });
  }
  refresh();
}
