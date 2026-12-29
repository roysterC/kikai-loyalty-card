"use client";

import { useActionState } from "react";
import { Submit } from "@/components/submit";
import { button, Field, input, Problem } from "@/components/ui";
import { requestLink, type SignInState } from "./actions";

export function SignInForm() {
  const [state, send] = useActionState<SignInState, FormData>(async (before, form) => (form.has("again") ? {} : requestLink(before, form)), {});

  if (state.sentTo)
    return (
      <div role="status" className="flex flex-col gap-4">
        <h1 className="text-[28px] leading-tight font-semibold tracking-[-0.025em]">Check your email</h1>
        <p>
          We’ve sent a sign-in link to <b className="font-medium wrap-anywhere">{state.sentTo}</b>. It works for 15 minutes.
        </p>
        <p className="text-muted">Nothing there? Look in your spam folder, or check the address.</p>
        <form action={send}>
          <button name="again" className={`${button.quiet} -ml-3.5`}>
            Use a different address
          </button>
        </form>
      </div>
    );

  return (
    <form action={send} className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <h1 className="text-[28px] leading-tight font-semibold tracking-[-0.025em]">Sign in or get started</h1>
        <p className="text-muted">We’ll email you a link. No password to remember.</p>
      </div>
      <Field label="Email">
        <input key={state.email} name="email" type="email" required maxLength={254} autoComplete="email" defaultValue={state.email} className={input} />
      </Field>
      {state.problem && <Problem>{state.problem}</Problem>}
      <Submit busy="Sending…">Email me a link</Submit>
    </form>
  );
}
