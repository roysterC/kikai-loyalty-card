import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { cache } from "react";
import { cardFonts } from "@/components/card/fonts";
import { StampIcons } from "@/components/card/stamp-icons";
import { Alone } from "@/components/ui";
import { cardByKey, cardLink } from "@/lib/customers";
import { googleWording, offersWording } from "@/lib/offers";
import { isKey } from "@/lib/text";
import { google } from "@/lib/wallet/google";
import { LiveCard } from "./live-card";
import { Options } from "./options";
import { Wallets } from "./wallets";

const load = cache(async (key: string) => (isKey(key) ? cardByKey(key) : null));

export async function generateMetadata({ params }: PageProps<"/c/[key]">): Promise<Metadata> {
  const card = await load((await params).key);
  return { title: { absolute: card ? `${card.business} stamp card` : "Stamp card" } };
}

export default async function CardPage({ params, searchParams }: PageProps<"/c/[key]">) {
  const { key } = await params;
  const card = await load(key);
  if (!card)
    return (
      <Alone>
        <h1 className="text-[28px] leading-tight font-semibold tracking-[-0.025em]">This card isn’t here any more</h1>
        <p className="text-muted">It may have been removed. You can get a new one from the sign at the till.</p>
      </Alone>
    );

  // Asked of anyone who has the card in Google Wallet, or could.
  const askGoogle = !!google() && (card.googleMade || card.offers.google || /Android/.test((await headers()).get("user-agent") ?? ""));
  return (
    <main className={`mx-auto flex w-full max-w-[420px] flex-col gap-6 px-5 pt-5 pb-12 ${cardFonts}`}>
      <StampIcons />
      <LiveCard pageKey={key} design={card.design} count={card.count} name={card.name} code={cardLink(card.code)} />
      <Wallets pageKey={key} problem={(await searchParams).problem === "wallet"} />
      <Options pageKey={key} inWallet={card.inWallet} offers={card.offers} wording={{ email: offersWording(card.business), google: askGoogle ? googleWording(card.business) : null }} />
      <div className="flex flex-wrap gap-x-5 text-[15px] text-muted">
        <Link href={`/j/${card.joinCode}?another`} className="inline-flex min-h-11 items-center underline underline-offset-2">
          Card for someone else
        </Link>
        <Link href="/privacy" className="inline-flex min-h-11 items-center underline underline-offset-2">
          Your privacy
        </Link>
      </div>
    </main>
  );
}
