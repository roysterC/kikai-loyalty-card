"use client";

import { unstable_rethrow, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { CaretLeftIcon } from "@phosphor-icons/react";
import { Colours, Goal, Group, Ideas, Lettering, LiveDesign, Pictures, Stamps, TextColour, Trades, usePictures } from "@/components/card/edit";
import { Logo } from "@/components/logo";
import { button, Field, input, Problem } from "@/components/ui";
import type { TradeName } from "@/content/stamp-cards";
import { NAME_MAX, parseDesign, REWARD_MAX, startingDesign, type CardDesign } from "@/lib/card-design";
import { useKept } from "@/lib/use-kept";
import { startBusiness } from "./actions";

const LAST = 6;
/** `trade` is null until they've said what they do, and the card shown is only a stand-in. */
type Kept = { step: number; name: string; trade: TradeName | null; design: CardDesign };
const START: Kept = { step: 1, name: "", trade: null, design: startingDesign("other", "") };

function read(found: unknown): Kept | null {
  // From our website it's the card alone.
  const { step, name, trade, design: card } = (found ?? {}) as Record<string, unknown>;
  const design = parseDesign(card ?? found);
  if (!design) return null;
  const text = typeof name === "string" ? name.slice(0, 60) : design.name;
  return { step: Number.isInteger(step) ? Math.min(LAST, Math.max(1, Number(step))) : 1, name: text, trade: card && trade === null ? null : design.trade, design };
}

/** A new shop's first card, a step at a time, with the card always in view. */
export function Steps() {
  const router = useRouter();
  const kept = useKept("setup", START, read);
  const { step, name, trade, design } = kept.value;
  const [problem, setProblem] = useState("");
  const [saving, startSaving] = useTransition();

  const change = (changes: Partial<CardDesign>) => {
    setProblem("");
    kept.change((now) => ({ ...now, design: { ...now.design, ...changes } }));
  };
  const pictures = usePictures({ design, change });
  const edit = { design, change };
  const go = (to: number) => kept.change((now) => ({ ...now, step: to }));

  // Each step starts at its top, and a screen reader hears its name.
  const heading = useRef<HTMLHeadingElement>(null);
  const shown = useRef(step);
  useEffect(() => {
    if (shown.current === step) return;
    shown.current = step;
    window.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, [step]);

  function finish(publish: boolean) {
    setProblem("");
    startSaving(async () => {
      try {
        const wrong = await startBusiness(name, design, publish);
        if (wrong) return setProblem(wrong);
        kept.forget();
        router.replace("/home");
      } catch (error) {
        unstable_rethrow(error);
        setProblem("That didn’t save. Check your connection and try again.");
      }
    });
  }

  const Head = (title: string, text?: string): ReactNode => (
    <div>
      <h1 ref={heading} tabIndex={-1} className="text-[28px] leading-[1.15] font-semibold tracking-[-0.025em] outline-none">
        {title}
      </h1>
      {text && <p className="mt-1.5 text-muted">{text}</p>}
    </div>
  );

  return (
    <main className="mx-auto flex min-h-dvh max-w-[520px] flex-col bg-sunken sm:min-h-0 sm:rounded-[32px]">
      <div className="flex h-[calc(env(safe-area-inset-top)+60px)] items-center justify-between px-4 pt-[env(safe-area-inset-top)] sm:px-6">
        {step === 1 ? (
          <Logo />
        ) : (
          <button type="button" onClick={() => go(step - 1)} className={`${button.quiet} -ml-2 gap-1 px-2! text-muted!`}>
            <CaretLeftIcon aria-hidden="true" size={18} /> Back
          </button>
        )}
        <span role="status" className="text-[15px] text-muted">
          Step {step} of {LAST}
        </span>
      </div>

      <div className="grid flex-1 place-items-center px-4 pt-1 pb-6">
        <LiveDesign {...edit} filled={Math.min(step, design.goal)} moving={step === 5 && pictures.part === "photo"} className="w-full max-w-[280px] [@media(max-height:740px)]:max-w-[230px]" />
      </div>

      <div className="flex flex-col gap-[18px] rounded-t-[32px] bg-surface px-4 pt-6 pb-[calc(env(safe-area-inset-bottom)+24px)] shadow-[0_-18px_40px_-30px_rgb(25_26_23/0.5)] sm:rounded-b-[32px] sm:px-6">
        {step === 1 && (
          <>
            {Head("Tell us about your shop")}
            <Field label="Business name">
              <input
                value={name}
                maxLength={60}
                autoComplete="organization"
                onChange={(e) => {
                  const name = e.target.value;
                  kept.change((now) => ({ ...now, name, design: { ...now.design, name: name.slice(0, NAME_MAX) } }));
                }}
                className={input}
              />
            </Field>
            <Group label="What do you do?">
              <Trades
                value={trade}
                // Their own pictures stay: only what we chose for them changes.
                onPick={(to) => to !== trade && kept.change((now) => ({ ...now, trade: to, design: { ...now.design, ...startingDesign(to, now.name), text: undefined } }))}
              />
            </Group>
          </>
        )}
        {step === 2 && (
          <>
            {Head("Pick your colour", "We’ve chosen one to start you off.")}
            <Colours {...edit} />
          </>
        )}
        {step === 3 && (
          <>
            {Head("Pick your lettering")}
            <Lettering {...edit} />
            <TextColour {...edit} />
          </>
        )}
        {step === 4 && (
          <>
            {Head("Pick your stamp", "One lands on the card each time you scan it.")}
            <Stamps {...edit} scroll />
            <Goal {...edit} />
          </>
        )}
        {step === 5 && (
          <>
            {Head("Add your own pictures", "A background, an icon, or neither.")}
            <Pictures {...edit} pictures={pictures} />
          </>
        )}
        {step === LAST && (
          <>
            {Head("Choose the reward", "What they get when their card is full.")}
            <input aria-label="Reward" value={design.reward} maxLength={REWARD_MAX} autoComplete="off" onChange={(e) => change({ reward: e.target.value })} className={input} />
            <Ideas {...edit} />
          </>
        )}

        {problem && <Problem>{problem}</Problem>}
        {step < LAST ? (
          <button type="button" disabled={step === 1 && (!name.trim() || !trade)} onClick={() => go(step + 1)} className={`${button.primary} min-h-14!`}>
            {step === 5 && !design.photo && !design.logo ? "Skip" : "Next"}
          </button>
        ) : (
          <div className="flex flex-col gap-1">
            <button type="button" disabled={saving || !design.reward.trim()} onClick={() => finish(true)} className={`${button.primary} min-h-14!`}>
              {saving ? "Saving…" : "Open to customers"}
            </button>
            <button type="button" disabled={saving || !design.reward.trim()} onClick={() => finish(false)} className={`${button.quiet} text-muted!`}>
              Save for later
            </button>
          </div>
        )}
      </div>
    </main>
  );
}
