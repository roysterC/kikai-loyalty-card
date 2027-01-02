"use client";

import { useState } from "react";
import { AppLink } from "@/components/app-link";
import { Submit } from "@/components/submit";
import { button, Field, input } from "@/components/ui";
import { midSentence } from "@/lib/card-design";
import { rewardByHand, stampByHand } from "./actions";

/** For when the scanner can't: a flat phone, or a stamp somebody forgot. */
export function ByHand({ customerId, reward }: { customerId: string; reward: string | null }) {
  const [open, setOpen] = useState(false);
  // Made once per press, so a form sent twice counts once.
  const [scan] = useState(() => crypto.randomUUID());

  if (reward)
    return (
      <form action={rewardByHand.bind(null, customerId)}>
        <input type="hidden" name="scan" value={scan} suppressHydrationWarning />
        <Submit busy="Giving…" className="w-full whitespace-normal! @3xl:w-auto">
          Give reward: {midSentence(reward)}
        </Submit>
      </form>
    );
  if (!open)
    return (
      <div className="grid grid-cols-2 gap-2.5 @3xl:flex">
        <button type="button" onClick={() => setOpen(true)} className={`${button.primary} px-2.5! @3xl:px-5!`}>
          Add a stamp
        </button>
        <AppLink href={`/messages/new?to=${customerId}`} className={`${button.secondary} px-2.5! @3xl:px-5!`}>
          Message
        </AppLink>
      </div>
    );
  return (
    <form action={stampByHand.bind(null, customerId)} className="flex flex-col gap-4">
      <input type="hidden" name="scan" value={scan} />
      <Field label="Why? (optional)" hint="Kept in their history, so you can tell later.">
        <input name="note" maxLength={100} autoFocus placeholder="Phone was flat" className={input} />
      </Field>
      <div className="grid grid-cols-2 gap-2.5 @3xl:flex">
        <Submit busy="Adding…">Add stamp</Submit>
        <button type="button" onClick={() => setOpen(false)} className={button.secondary}>
          Cancel
        </button>
      </div>
    </form>
  );
}
