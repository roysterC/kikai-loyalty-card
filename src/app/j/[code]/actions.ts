"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { join } from "@/lib/customers";
import { sendEmail } from "@/lib/email";
import { visitor, withinLimit } from "@/lib/limits";
import { googleWording, offersWording } from "@/lib/offers";
import { programmeByJoinCode } from "@/lib/programmes";
import { emailAddress, line } from "@/lib/text";
import { appUrl } from "@/lib/urls";
import { cardCookie, cookieOptions } from "./cookie";

export type JoinState = { name?: string; email?: string; offers?: boolean; googleOffers?: boolean; problem?: string; sentTo?: string };

export async function getCard(code: string, _: JoinState, form: FormData): Promise<JoinState> {
  const typed = { name: line(form.get("name"), 40), email: line(form.get("email"), 254), offers: form.has("offers"), googleOffers: form.has("offers") && form.has("googleOffers") };
  const email = emailAddress(form.get("email"));
  if (!typed.name) return { ...typed, problem: "Add your first name." };
  if (!email) return { ...typed, problem: "Check your email address. It should look like name@example.com." };

  let pageKey: string;
  try {
    const shop = typeof code === "string" ? await programmeByJoinCode(code) : null;
    if (!shop) return { ...typed, problem: "This shop isn’t giving out cards at the moment." };
    // Everyone in a shop may share its Wi-Fi, so the first limit is high. The second stops one address being filled with email.
    if (!(await withinLimit(`join from ${visitor(await headers())}`, 60)) || !(await withinLimit(`join as ${email}`, 5))) return { ...typed, problem: "Too many tries. Please wait an hour and try again." };

    const card = await join(shop.businessId, typed.name, email, { ...(typed.offers && { email: offersWording(shop.name) }), ...(typed.googleOffers && { google: googleWording(shop.name) }) });
    const link = appUrl(`/c/${card.pageKey}`);
    const sent = await sendEmail({
      to: email,
      subject: `Your stamp card for ${shop.name}`,
      lines: [
        card.isNew ? `Here’s your stamp card for ${shop.name}. Open it at the till each time you visit.` : `You asked for a stamp card for ${shop.name}, and you already have one. Here it is.`,
        { button: "Open my card", href: link },
        ...(card.isNew && typed.offers ? [`You said yes to offers from ${shop.name} by email${typed.googleOffers ? " and in Google Wallet" : ""}. You can turn them off on your card.`] : []),
        card.isNew ? "If this wasn’t you, open the card and choose “Remove my card”." : "If you didn’t ask for it, you can ignore this email.",
      ],
    });
    if (!card.isNew) {
      if (!sent && process.env.NODE_ENV === "production") return { ...typed, problem: "You already have a card here, but we couldn’t email it to you. Ask at the till." };
      return { sentTo: email };
    }
    pageKey = card.pageKey;
    (await cookies()).set(cardCookie(code), pageKey, cookieOptions);
  } catch (error) {
    console.error("[JOIN]", error);
    return { ...typed, problem: "Something went wrong on our side. Please try again." };
  }
  redirect(`/c/${pageKey}`);
}
