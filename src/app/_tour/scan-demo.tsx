"use client";

import { useState } from "react";
import { XIcon } from "@phosphor-icons/react";
import { Answer, Corners, dark, type Show } from "@/app/scan/answer";
import { AppLink } from "@/components/app-link";
import { StampCard } from "@/components/card/stamp-card";
import { button } from "@/components/ui";
import type { CardDesign } from "@/lib/card-design";

/** The scanner without a camera: pressing the button is holding up a card. */
export function ScanDemo({ design, code }: { design: CardDesign; code: string }) {
  const [count, setCount] = useState(3);
  const [show, setShow] = useState<Show>({ kind: "ready" });
  const card = { customerId: "example", name: "Tom", goal: design.goal, reward: design.reward };

  const scan = () => {
    const now = count >= design.goal ? count : count + 1;
    setCount(now);
    setShow({ kind: "answer", card: count >= design.goal ? { ...card, count, result: "full" } : { ...card, count: now, result: "stamped", ledgerId: "1" } });
  };
  const press = (body: object) => {
    const undoing = "do" in body && body.do === "undo";
    const now = undoing ? Math.max(0, count - 1) : 0;
    setCount(now);
    setShow({ kind: "answer", card: undoing ? { ...card, count: now, result: "undone" } : { ...card, count: now, result: "rewarded" } });
  };

  return (
    <div className="flex h-[844px] flex-col overflow-hidden bg-[#33362f] text-on-night">
      <div className="flex items-center justify-between px-4 pt-13 pb-3">
        <AppLink href="/home" aria-label="Close the scanner" className={dark.round}>
          <XIcon aria-hidden="true" size={22} />
        </AppLink>
        <span className="rounded-full bg-night/60 px-4 py-2 font-medium">{design.name}</span>
        <span className="size-12" />
      </div>
      <div className="relative grid min-h-0 flex-1 place-items-center">
        {/* A customer's phone, as the camera sees it. */}
        <div aria-hidden="true" className="w-[216px] -rotate-4 rounded-[30px] bg-night p-2 shadow-[0_24px_40px_-16px_rgb(0_0_0/0.7)]">
          <div className="rounded-[23px] bg-paper px-2 py-6">
            <StampCard design={design} filled={count} customer="Tom" code={code} />
          </div>
        </div>
        {show.kind === "ready" && (
          <div className="absolute">
            <Corners />
          </div>
        )}
      </div>
      <div role="status" className="rounded-t-[32px] bg-surface px-6 pt-7 pb-6 text-ink">
        <div className="flex min-h-52 flex-col">
          {show.kind === "ready" ? (
            <div className="flex flex-1 flex-col justify-between gap-5">
              <Answer show={show} working={false} press={press} next={() => {}} />
              <button type="button" onClick={scan} className={`${button.primary} min-h-14!`}>
                Hold up a card
              </button>
            </div>
          ) : (
            <Answer show={show} working={false} press={press} next={() => setShow({ kind: "ready" })} />
          )}
        </div>
      </div>
    </div>
  );
}
