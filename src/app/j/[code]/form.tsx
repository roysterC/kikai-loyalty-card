"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Submit } from "@/components/submit";
import { Check, Field, input, Problem } from "@/components/ui";
import { getCard, type JoinState } from "./actions";

/** `googleOffers` is null on a phone that can't use Google Wallet. */
export function JoinForm({ code, business, offers, googleOffers }: { code: string; business: string; offers: string; googleOffers: string | null }) {
  const [state, send] = useActionState<JoinState, FormData>(getCard.bind(null, code), {});

  if (state.sentTo)
    return (
      <div role="status" className="flex flex-col gap-2">
        <h1 className="text-[26px] leading-tight font-semibold tracking-[-0.025em]">You already have a card here</h1>
        <p>
          We’ve emailed it to <b className="font-medium wrap-anywhere">{state.sentTo}</b>. Open the link and your stamps will be there.
        </p>
      </div>
    );

  return (
    <form key={JSON.stringify(state)} action={send} className="flex flex-col gap-5">
      <h1 className="text-[26px] leading-tight font-semibold tracking-[-0.025em]">Get your card for {business}</h1>
      <Field label="First name">
        <input name="name" required maxLength={40} autoComplete="given-name" defaultValue={state.name} className={input} />
      </Field>
      <Field label="Email" hint="So you can find your card again on any phone.">
        <input name="email" type="email" required maxLength={254} autoComplete="email" defaultValue={state.email} className={input} />
      </Field>
      <div className="group flex flex-col gap-2">
        <Check name="offers" defaultChecked={state.offers}>
          {offers}
        </Check>
        {googleOffers && (
          // Only asked once they've said yes to the first, as it's an extra to it.
          <div className="hidden group-has-[[name=offers]:checked]:block">
            <Check name="googleOffers" defaultChecked={state.googleOffers}>
              {googleOffers}
            </Check>
          </div>
        )}
      </div>
      {state.problem && <Problem>{state.problem}</Problem>}
      <Submit busy="Making your card…">Get my card</Submit>
      <p className="text-sm text-muted">
        Your details are for {business} to run this card.{" "}
        <Link href="/privacy" className="underline underline-offset-2">
          How we look after them
        </Link>
      </p>
    </form>
  );
}
