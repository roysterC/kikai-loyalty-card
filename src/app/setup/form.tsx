"use client";

import { useActionState } from "react";
import { Submit } from "@/components/submit";
import { Field, input, Problem } from "@/components/ui";
import { TRADES } from "@/content/stamp-cards";
import { startBusiness } from "./actions";

export function SetupForm() {
  const [problem, start] = useActionState(startBusiness, "");
  return (
    <form action={start} className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-[28px] leading-tight font-semibold tracking-[-0.025em]">Tell us about your business</h1>
        <p className="text-muted">We’ll make a card to start you off. You can change all of it.</p>
      </div>
      <Field label="Business name">
        <input name="name" required maxLength={60} autoComplete="organization" className={input} />
      </Field>
      <fieldset>
        <legend className="mb-2 text-[15px] font-medium">What do you do?</legend>
        <div className="flex flex-wrap gap-2">
          {Object.entries(TRADES).map(([key, { label }]) => (
            <label
              key={key}
              className="inline-flex min-h-11 cursor-pointer items-center rounded-control bg-surface px-3.5 inset-ring inset-ring-field/60 hover:bg-sunken has-checked:bg-ink has-checked:text-white has-checked:inset-ring-ink has-focus-visible:outline-2 has-focus-visible:outline-offset-2"
            >
              <input type="radio" name="trade" value={key} required className="sr-only" />
              {label}
            </label>
          ))}
        </div>
      </fieldset>
      {problem && <Problem>{problem}</Problem>}
      <Submit busy="Making your card…">Make my card</Submit>
    </form>
  );
}
