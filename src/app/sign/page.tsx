import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CaretLeftIcon } from "@phosphor-icons/react/ssr";
import { cardFonts } from "@/components/card/fonts";
import { Badge, lettering, QrCode } from "@/components/card/stamp-card";
import { StampIcons } from "@/components/card/stamp-icons";
import { button } from "@/components/ui";
import { midSentence, themeOf } from "@/lib/card-design";
import { getProgramme } from "@/lib/programmes";
import { requireBusiness } from "@/lib/session";
import { appUrl } from "@/lib/urls";
import { Print } from "./print";

export const metadata: Metadata = { title: "Counter sign" };

/** One A5 page to stand on the counter. Sized from its own width, so it looks the same on screen and paper. */
export default async function Sign() {
  const { businessId } = await requireBusiness();
  const { design, joinCode, published } = await getProgramme(businessId);
  if (!published) redirect("/card");
  const theme = themeOf(design.colour);
  const link = appUrl(`/j/${joinCode}`);

  return (
    <div className={`mx-auto flex max-w-[520px] flex-col gap-6 px-4 py-6 print:block print:max-w-none print:p-0 ${cardFonts}`}>
      {/* The page itself takes the card's colour, or a hair of white shows at the paper's edge. */}
      <style>{`@page { size: A5 portrait; margin: 0 } @media print { html, body { background: ${theme.body}; print-color-adjust: exact; -webkit-print-color-adjust: exact } }`}</style>
      <StampIcons />
      <header className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href="/card" className={`${button.quiet} -ml-3.5 gap-1 text-muted`}>
          <CaretLeftIcon aria-hidden="true" size={18} /> Your card
        </Link>
        <Print />
      </header>
      <main className="@container shadow-card print:shadow-none">
        <div className="flex aspect-[148/210] flex-col items-center justify-between px-[8cqw] py-[9cqw] text-center print:h-screen" style={{ background: theme.body, color: theme.ink }}>
          <div className="flex w-full flex-col items-center gap-[3cqw]">
            <Badge design={design} theme={theme} className="size-[14cqw]" />
            <span className="max-w-full text-[7.4cqw] leading-[1.05] wrap-anywhere" style={lettering(design)}>
              {design.name}
            </span>
          </div>
          <QrCode text={link} className="size-[50cqw] rounded-[4cqw]" />
          <div className="flex flex-col gap-[2.5cqw]">
            <h1 className="text-[8cqw] leading-[1.08] font-semibold tracking-[-0.03em]">
              {design.goal} stamps, then {midSentence(design.reward)}
            </h1>
            <p className="text-[4.2cqw] leading-snug">Point your phone’s camera at the code to get your card. No app needed.</p>
            <p className="text-[3cqw] wrap-anywhere">{link.replace(/^https?:\/\//, "")}</p>
          </div>
        </div>
      </main>
    </div>
  );
}
