"use client";

import { useState } from "react";
import { Submit } from "@/components/submit";
import { button, Field, input } from "@/components/ui";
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
        <Submit busy="Giving…" className="max-w-full whitespace-normal!">
          Give reward: {reward}
        </Submit>
      </form>
    );
  if (!open)
    return (
      <button type="button" onClick={() => setOpen(true)} className={`${button.secondary} self-start`}>
        Add a stamp by hand
      </button>
    );
  return (
    <form action={stampByHand.bind(null, customerId)} className="flex flex-col gap-4">
      <input type="hidden" name="scan" value={scan} />
      <Field label="Why? (optional)" hint="Kept in their history, so you can tell later.">
        <input name="note" maxLength={100} autoFocus placeholder="Phone was flat" className={input} />
      </Field>
      <div className="flex flex-wrap gap-2">
        <Submit busy="Adding…">Add stamp</Submit>
        <button type="button" onClick={() => setOpen(false)} className={button.quiet}>
          Cancel
        </button>
      </div>
    </form>
  );
}
