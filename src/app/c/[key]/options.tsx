"use client";

import { useOptimistic, useState, useTransition } from "react";
import { Submit } from "@/components/submit";
import { button, Check, Panel, Problem } from "@/components/ui";
import type { Channel } from "@/lib/offers";
import { changeOffers, removeMyCard } from "./actions";

export function Options({ pageKey, inWallet, offers, wording }: { pageKey: string; inWallet: boolean; offers: Record<Channel, boolean>; /** Null for one this phone can't have. */ wording: { email: string; google: string | null } }) {
  const [on, setOn] = useOptimistic(offers);
  const [, start] = useTransition();
  const [sure, setSure] = useState(false);
  const [problem, setProblem] = useState(false);
  const change = (channel: Channel, to: boolean) => {
    setProblem(false);
    start(async () => {
      // Google Wallet is an extra to the emails, so it stops with them.
      setOn(channel === "google" ? { ...on, google: to } : { email: to, google: false });
      await changeOffers(pageKey, channel, to).catch(() => setProblem(true));
    });
  };

  return (
    <Panel id="offers" className="flex flex-col gap-3 p-5">
      <Check checked={on.email} onChange={(e) => change("email", e.target.checked)}>
        {wording.email}
      </Check>
      {on.email && wording.google && (
        <Check checked={on.google} onChange={(e) => change("google", e.target.checked)}>
          {wording.google}
        </Check>
      )}
      {problem && <Problem>That didn’t save. Check your connection and try again.</Problem>}
      {sure ? (
        <form action={removeMyCard.bind(null, pageKey)} className="flex flex-col gap-3 border-t border-line pt-4">
          <p>This deletes your card, your stamps and your details for good.{inWallet && " Delete the card from your phone’s wallet too."}</p>
          <div className="flex flex-wrap gap-2">
            <Submit look="danger" busy="Removing…">
              Remove
            </Submit>
            <button type="button" autoFocus onClick={() => setSure(false)} className={button.quiet}>
              Keep it
            </button>
          </div>
        </form>
      ) : (
        <button type="button" onClick={() => setSure(true)} className={`${button.quiet} -mb-2 -ml-3.5 self-start text-muted!`}>
          Remove my card
        </button>
      )}
    </Panel>
  );
}
