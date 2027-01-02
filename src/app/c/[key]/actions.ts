"use server";

import { refresh } from "next/cache";
import { cookies } from "next/headers";
import { after } from "next/server";
import { cardCookie, cookieOptions } from "@/app/j/[code]/cookie";
import { cardByKey, removeCustomer, setOffers } from "@/lib/customers";
import { googleWording, offersWording, type Channel } from "@/lib/offers";
import { isKey } from "@/lib/text";
import { sendUpdates } from "@/lib/wallet/updates";

/** Whoever holds the card's link may change it: it was only ever sent to them. */
const holder = async (key: unknown) => (isKey(key) ? cardByKey(key) : null);

export async function changeOffers(key: string, channel: Channel, on: boolean) {
  const card = await holder(key);
  const wording = { email: offersWording, google: googleWording }[channel];
  if (card && wording) await setOffers(card.businessId, card.customerId, on ? wording(card.business) : null, channel);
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
