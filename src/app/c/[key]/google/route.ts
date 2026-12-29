import { redirect } from "next/navigation";
import { isKey } from "@/lib/text";
import { walletCard } from "@/lib/wallet/card";
import { google, googleSaveLink } from "@/lib/wallet/google";

/** Makes the card at Google, then sends them there to save it. */
export async function GET(_: Request, { params }: RouteContext<"/c/[key]/google">) {
  const { key } = await params;
  const config = google();
  const card = config && isKey(key) ? await walletCard({ pageKey: key }) : null;
  if (!config || !card) return new Response("Not found", { status: 404 });
  let link: string;
  try {
    link = await googleSaveLink(card, config);
  } catch (error) {
    console.error("[WALLET] couldn't make a Google card:", error);
    link = `/c/${key}?problem=wallet`;
  }
  redirect(link);
}
