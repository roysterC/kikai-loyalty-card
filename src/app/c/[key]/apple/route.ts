import { redirect } from "next/navigation";
import { isKey } from "@/lib/text";
import { apple, passFile } from "@/lib/wallet/apple";
import { passResponse } from "@/lib/wallet/apple-request";
import { walletCard } from "@/lib/wallet/card";

/** The card as a file, which an iPhone opens in its wallet. */
export async function GET(_: Request, { params }: RouteContext<"/c/[key]/apple">) {
  const { key } = await params;
  const config = apple();
  const card = config && isKey(key) ? await walletCard({ pageKey: key }) : null;
  if (!config || !card) return new Response("Not found", { status: 404 });
  try {
    return passResponse(await passFile(card, config), card.changedAt);
  } catch (error) {
    console.error("[WALLET] couldn't make an Apple card:", error);
  }
  redirect(`/c/${key}?problem=wallet`);
}
