"use client";

import { useState, useTransition } from "react";
import type { ScanAnswer } from "@/app/api/scan/route";
import { StampCard } from "@/components/card/stamp-card";
import { button, Problem } from "@/components/ui";
import { midSentence, type CardDesign } from "@/lib/card-design";
import type { Card } from "@/lib/stamps";
import { rewardCard, stampCard, undoCard } from "./actions";

const PROBLEMS = {
  unknown: "This card isn’t here any more. It may have been removed.",
  not_now: "That card has changed. Scan it again to see where it is now.",
  switched_off: "This phone can’t stamp any more. Sign in, or set it up again from Settings.",
  offline: "That may not have gone through. Check your connection and try again. It won’t count twice.",
};

/** One card, and the one thing to do to it. */
export function StampIt({ code, card: first, design }: { code: string; card: Card; design: CardDesign }) {
  const [card, setCard] = useState(first);
  const [done, setDone] = useState<{ result: "stamped" | "rewarded" | "too_soon"; ledgerId?: string } | null>(null);
  const [problem, setProblem] = useState<keyof typeof PROBLEMS | "">("");
  // Kept until there's an answer, so pressing again after a lost one counts once.
  const [scanId, setScanId] = useState(() => crypto.randomUUID());
  const [working, start] = useTransition();

  const press = (ask: () => Promise<ScanAnswer>) =>
    start(async () => {
      setProblem("");
      try {
        const answer = await ask();
        if (!("customerId" in answer)) return setProblem(answer.result);
        setCard(answer);
        setScanId(crypto.randomUUID());
        // Full or undone: back to the button, which now says what can be done.
        setDone(answer.result === "full" || answer.result === "undone" ? null : { result: answer.result, ledgerId: answer.ledgerId });
      } catch {
        setProblem("offline");
      }
    });

  const left = card.goal - card.count;
  const reward = midSentence(card.reward);
  const words = !done
    ? left > 0
      ? `${card.count} of ${card.goal} stamps.`
      : `The card is full. Time for ${reward}.`
    : done.result === "stamped"
      ? left > 0
        ? `Stamped. ${left} more to go.`
        : `Stamped. That’s a full card: ${reward} next time.`
      : done.result === "rewarded"
        ? "Reward given. The next card has started."
        : "Already stamped. This visit has been counted.";

  return (
    <>
      <StampCard design={design} filled={card.count} customer={card.name} landing={done?.result === "stamped"} />
      <div className="flex flex-col gap-1.5 text-center">
        <h1 className="text-[28px] leading-tight font-semibold tracking-[-0.025em] wrap-anywhere">{card.name}</h1>
        <p role="status" className="text-lg leading-snug text-muted">
          {words}
        </p>
      </div>
      {problem && <Problem>{PROBLEMS[problem]}</Problem>}
      {!done ? (
        <button
          type="button"
          disabled={working}
          onClick={() => press(() => (left > 0 ? stampCard(code, scanId) : rewardCard(card.customerId, scanId)))}
          className={`${button.primary} min-h-14! text-lg`}
        >
          {working ? "One moment…" : left > 0 ? "Add stamp" : "Give reward"}
        </button>
      ) : (
        done.ledgerId && (
          <button type="button" disabled={working} onClick={() => press(() => undoCard(card.customerId, done.ledgerId!))} className={`${button.quiet} self-center text-muted!`}>
            {working ? "Undoing…" : "Undo"}
          </button>
        )
      )}
    </>
  );
}
