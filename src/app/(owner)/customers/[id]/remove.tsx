"use client";

import { useState } from "react";
import { Submit } from "@/components/submit";
import { button } from "@/components/ui";
import { remove } from "./actions";

export function Remove({ customerId, name }: { customerId: string; name: string }) {
  const [sure, setSure] = useState(false);
  if (!sure)
    return (
      <button type="button" onClick={() => setSure(true)} className={`${button.quiet} -ml-3.5 self-start text-alert!`}>
        Remove customer
      </button>
    );
  return (
    <form action={remove.bind(null, customerId)} className="flex flex-col gap-3 border-t border-line pt-4">
      <p className="text-[15px]">This deletes {name}’s card, stamps and details for good.</p>
      <div className="flex flex-wrap gap-2">
        <Submit look="danger" busy="Removing…">
          Remove
        </Submit>
        <button type="button" autoFocus onClick={() => setSure(false)} className={button.quiet}>
          Keep
        </button>
      </div>
    </form>
  );
}
