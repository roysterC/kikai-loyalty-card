"use client";

import { useState, type ReactNode } from "react";
import { CheckIcon, GiftIcon } from "@phosphor-icons/react";
import type { ScanAnswer } from "@/app/api/scan/route";
import { button } from "@/components/ui";
import { midSentence } from "@/lib/card-design";

export type Known = Extract<ScanAnswer, { customerId: string }>;
export type Show =
  | { kind: "ready" }
  | { kind: "checking" }
  | { kind: "answer"; card: Known }
  | { kind: "not_ours" }
  | { kind: "changed" }
  | { kind: "offline"; what: "scan" | "tap" }
  | { kind: "off" };

const shape = "inline-flex items-center justify-center gap-2 rounded-control font-medium transition-colors duration-150 disabled:opacity-60 outline-on-night!";
/** On the camera's picture. */
export const dark = {
  primary: `${shape} min-h-14 px-6 text-lg bg-on-night text-night hover:bg-white`,
  round: `${shape} size-12 flex-none rounded-full! bg-night/60 text-on-night hover:bg-night`,
};

/** Read from the other side of a counter, so it's big. */
export function Words({ title, children, as: Tag = "p" }: { title: ReactNode; children?: ReactNode; as?: "p" | "h1" }) {
  return (
    <div className="flex flex-col gap-1.5">
      <Tag className="text-[32px] leading-[1.12] font-semibold tracking-[-0.025em] text-balance wrap-anywhere @3xl:text-[48px]">{title}</Tag>
      {children && <p className="text-lg leading-snug opacity-70 @3xl:text-2xl @3xl:leading-snug">{children}</p>}
    </div>
  );
}

export function Answer({ show, working, press, next }: { show: Show; working: boolean; press: (body: object) => void; next: () => void }) {
  if (show.kind === "ready") return <Words title="Hold the card up to the camera">It stamps by itself.</Words>;
  if (show.kind === "checking") return <Words title="Checking…" />;
  if (show.kind === "not_ours") return <Words title="That isn’t one of our stamp cards">It may be from another shop. Scan the counter sign to get one here.</Words>;
  if (show.kind === "changed") return <Words title="That card has changed">Hold it up again to see where it is now.</Words>;
  if (show.kind === "offline") return <Words title="No connection">{show.what === "scan" ? "Hold the card up again in a moment. It won’t be stamped twice." : "That may not have gone through. Hold the card up again to check."}</Words>;
  if (show.kind === "off") return null;

  const { card } = show;
  const reward = midSentence(card.reward);
  const left = card.goal - card.count;
  const more = `${left} more ${left === 1 ? "visit" : "visits"} for ${reward}`;
  const wide = `${button.primary} min-h-14!`;
  const other = `${button.secondary} min-h-14!`;
  if (card.result === "full")
    return (
      <Done words={<Words title={`${card.name}’s card is full`}>Time for {reward}. Give it now?</Words>}>
        <button type="button" onClick={next} className={other}>
          Not now
        </button>
        {/* The id is made once per press of a card, so pressing twice gives one reward. */}
        <RewardButton key={card.customerId} working={working} className={wide} onGive={(scanId) => press({ do: "reward", customerId: card.customerId, scanId })} />
      </Done>
    );
  const again = (
    <button type="button" onClick={next} className={card.ledgerId ? wide : `${wide} col-span-2`}>
      Next card
    </button>
  );
  const buttons = (
    <>
      {card.ledgerId && (
        <button type="button" disabled={working} onClick={() => press({ do: "undo", customerId: card.customerId, ledgerId: card.ledgerId })} className={other}>
          Undo
        </button>
      )}
      {again}
    </>
  );
  if (card.result === "rewarded")
    return (
      <Done mark={<GiftIcon aria-hidden="true" size={28} weight="fill" />} words={<Words title={`Enjoy it, ${card.name}`}>{card.count ? `The next card starts with ${card.count} ${card.count === 1 ? "stamp" : "stamps"}.` : "Your next card starts with your next visit."}</Words>}>
        {buttons}
      </Done>
    );
  if (card.result === "undone") return <Done words={<Words title="Undone">{`${card.name} has ${Math.min(card.count, card.goal)} of ${card.goal} stamps.`}</Words>}>{buttons}</Done>;
  if (card.result === "too_soon")
    return (
      <Done
        words={
          <Words title={`Already done, ${card.name}`}>
            This visit has been counted. {card.count} of {card.goal}.
          </Words>
        }
      >
        {buttons}
      </Done>
    );
  return (
    <Done
      mark={<CheckIcon aria-hidden="true" size={28} weight="bold" />}
      words={<Words title={`Stamped, ${card.name}`}>{left > 0 ? `${more}.` : `That’s a full card. ${card.reward} next time.`}</Words>}
      bar={
        <div aria-hidden="true" className="flex gap-1.5">
          {Array.from({ length: card.goal }, (_, i) => (
            <span key={i} className={`h-2.5 flex-1 rounded-full ${i < card.count ? "bg-good" : "bg-line"}`} />
          ))}
        </div>
      }
    >
      {buttons}
    </Done>
  );
}

/** What happened at the top, and what can be done about it at the bottom. */
const Done = ({ mark, words, bar, children }: { mark?: ReactNode; words: ReactNode; bar?: ReactNode; children: ReactNode }) => (
  <div className="flex flex-1 animate-arrive flex-col justify-between gap-5">
    <div className="flex flex-col gap-[18px]">
      <div className="flex items-start gap-3.5">
        {mark && <span className="grid size-13 flex-none animate-stamp place-items-center rounded-full bg-good-tint text-good">{mark}</span>}
        {words}
      </div>
      {bar}
    </div>
    <div className="grid grid-cols-2 gap-2.5">{children}</div>
  </div>
);

function RewardButton({ working, className, onGive }: { working: boolean; className: string; onGive: (scanId: string) => void }) {
  const [scanId] = useState(() => crypto.randomUUID());
  return (
    <button type="button" disabled={working} onClick={() => onGive(scanId)} className={className}>
      {working ? "One moment…" : "Give reward"}
    </button>
  );
}

/** Where to hold the card. The whole picture is read, not only this square. */
export const Corners = () => (
  <svg aria-hidden="true" viewBox="0 0 100 100" className="size-[min(58vw,38dvh,320px)] drop-shadow-[0_1px_6px_rgb(0_0_0/0.6)]" fill="none" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round">
    <path d="M3 22V13A10 10 0 0 1 13 3H22M78 3H87A10 10 0 0 1 97 13V22M97 78V87A10 10 0 0 1 87 97H78M22 97H13A10 10 0 0 1 3 87V78" />
  </svg>
);
