import { NextResponse } from "next/server";
import { cardByKey, setOffers } from "@/lib/customers";
import { isKey } from "@/lib/text";
import { appUrl } from "@/lib/urls";

type Context = RouteContext<"/api/offers/[key]">;

/** The unsubscribe button in someone's mail app, which posts here without opening a page (RFC 8058). */
export async function POST(_: Request, { params }: Context) {
  const { key } = await params;
  const card = isKey(key) ? await cardByKey(key) : null;
  if (card) await setOffers(card.businessId, card.customerId, null);
  return new Response(null, { status: 204 });
}

/** A mail app that opens the address instead. Nothing changes until they press, as some check every link. */
export async function GET(_: Request, { params }: Context) {
  const { key } = await params;
  return isKey(key) ? NextResponse.redirect(appUrl(`/c/${key}#offers`)) : new Response("Not found", { status: 404 });
}
