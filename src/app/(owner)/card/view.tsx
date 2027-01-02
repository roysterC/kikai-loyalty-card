import type { ReactNode } from "react";
import { PencilSimpleIcon, QrCodeIcon } from "@phosphor-icons/react/ssr";
import { AppLink } from "@/components/app-link";
import { StampCard } from "@/components/card/stamp-card";
import { button, Panel } from "@/components/ui";
import type { CardDesign } from "@/lib/card-design";
import { Figure, TabTitle } from "../title";
import { round } from "./round";
import { Share } from "./share";

export type CardData = { design: CardDesign; published: boolean; link: string; have: number; used: number; full: number };

export function CardView({ design, published, link, have, used, full }: CardData) {
  return (
    <div className="flex flex-col gap-5 pt-[calc(env(safe-area-inset-top)+20px)] pb-44 md:pt-0 md:pb-16">
      <TabTitle design={design}>Your card</TabTitle>
      <div className="flex flex-col items-center gap-5 @3xl:grid @3xl:grid-cols-[360px_minmax(0,1fr)] @3xl:items-start @3xl:gap-10">
        <StampCard design={design} filled={Math.min(4, design.goal - 1)} customer="Your customer" code={published ? link : undefined} className="w-full max-w-[290px] @3xl:max-w-none" />
        <div className="flex w-full flex-col gap-5">
          {published ? (
            <div className="grid w-full max-w-[330px] grid-cols-3 self-center @3xl:self-start">
              <Act href="/card/change" label="Change">
                <PencilSimpleIcon aria-hidden="true" size={23} />
              </Act>
              <Act href="/sign" label="Counter sign">
                <QrCodeIcon aria-hidden="true" size={23} />
              </Act>
              <Share link={link} name={design.name} />
            </div>
          ) : (
            <Panel className="flex flex-col items-start gap-4 p-[18px]">
              <p className="text-[15px] text-muted">
                <strong className="block text-[17px] font-semibold text-ink">Not open to customers yet</strong>
                Finish your card, then open it. You can change it any time.
              </p>
              <AppLink href="/card/change" className={`${button.primary} w-full @3xl:w-auto`}>
                Finish your card
              </AppLink>
            </Panel>
          )}
          <Panel className="px-[18px] py-4">
            <dl className="grid grid-cols-3 gap-3">
              <Figure n={have}>Have it</Figure>
              <Figure n={used}>Used lately</Figure>
              <Figure n={full}>Full cards</Figure>
            </dl>
          </Panel>
        </div>
      </div>
    </div>
  );
}

const Act = ({ href, label, children }: { href: string; label: string; children: ReactNode }) => (
  <AppLink href={href} className={round.button}>
    <span className={round.picture}>{children}</span>
    {label}
  </AppLink>
);
