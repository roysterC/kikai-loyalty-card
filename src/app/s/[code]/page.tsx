import type { Metadata } from "next";
import Link from "next/link";
import { cardFonts } from "@/components/card/fonts";
import { StampIcons } from "@/components/card/stamp-icons";
import { Logo } from "@/components/logo";
import { Alone, button } from "@/components/ui";
import { getProgramme } from "@/lib/programmes";
import { whoCanStamp } from "@/lib/scanner-session";
import { look } from "@/lib/stamps";
import { isKey } from "@/lib/text";
import { StampIt } from "./stamp-it";

export const metadata: Metadata = { title: "Stamp a card" };

/**
 * Where a card's QR code leads when it's read by a phone's own camera. Opening
 * it changes nothing: a customer could send their link to the shop, so the
 * stamp waits for a press. Anyone else is told nothing about the card, not
 * even whether there is one.
 */
export default async function StampPage({ params }: PageProps<"/s/[code]">) {
  const [{ code }, who] = await Promise.all([params, whoCanStamp()]);
  if (!who)
    return (
      <Alone className="gap-10!">
        <Logo />
        <div className="flex flex-col gap-5">
          <h1 className="text-[28px] leading-tight font-semibold tracking-[-0.025em]">Show this code at the till</h1>
          <p className="text-muted">It’s for the shop to scan. If this is your shop, sign in on this phone, then scan the card again.</p>
          <Link href="/sign-in" className={button.primary}>
            I’m the owner
          </Link>
        </div>
      </Alone>
    );

  const [card, { design }] = await Promise.all([isKey(code) ? look(who.businessId, code) : null, getProgramme(who.businessId)]);
  if (!card)
    return (
      <Alone>
        <h1 className="text-[28px] leading-tight font-semibold tracking-[-0.025em]">That isn’t one of your stamp cards</h1>
        <p className="text-muted">It may be from another shop, or the card may have been removed.</p>
      </Alone>
    );
  return (
    <Alone className={cardFonts}>
      <StampIcons />
      <StampIt code={code} card={card} design={design} />
    </Alone>
  );
}
