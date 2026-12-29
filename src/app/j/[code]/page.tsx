import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { cardFonts } from "@/components/card/fonts";
import { StampCard } from "@/components/card/stamp-card";
import { StampIcons } from "@/components/card/stamp-icons";
import { cardByKey } from "@/lib/customers";
import { offersWording } from "@/lib/offers";
import { programmeByJoinCode } from "@/lib/programmes";
import { isKey } from "@/lib/text";
import { cardCookie } from "./cookie";
import { JoinForm } from "./form";

export async function generateMetadata({ params }: PageProps<"/j/[code]">): Promise<Metadata> {
  const shop = await programmeByJoinCode((await params).code.toLowerCase());
  return { title: { absolute: shop ? `Stamp card for ${shop.name}` : "Stamp card" } };
}

export default async function Join({ params, searchParams }: PageProps<"/j/[code]">) {
  const code = (await params).code.toLowerCase();
  const [shop, cookie, { another }] = await Promise.all([programmeByJoinCode(code), cookies(), searchParams]);
  if (!shop) notFound();
  // Scanning the sign again opens the card this phone already has.
  const mine = cookie.get(cardCookie(code))?.value;
  if (another === undefined && isKey(mine) && (await cardByKey(mine))?.businessId === shop.businessId) redirect(`/c/${mine}`);

  return (
    <main className={`mx-auto flex w-full max-w-[420px] flex-col gap-7 px-5 pt-6 pb-12 ${cardFonts}`}>
      <StampIcons />
      <StampCard design={shop.design} filled={0} customer="You" />
      <JoinForm code={code} business={shop.name} offers={offersWording(shop.name)} />
    </main>
  );
}
