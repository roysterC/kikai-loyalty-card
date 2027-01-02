"use client";

import { unstable_rethrow, useRouter } from "next/navigation";
import { useContext, useState, useTransition } from "react";
import { CaretLeftIcon } from "@phosphor-icons/react";
import { AppLink, Example } from "@/components/app-link";
import { Backs, Colours, Goal, Ideas, Lettering, LiveDesign, Pictures, Stamps, TextColour, usePictures } from "@/components/card/edit";
import { button, Field, input, Problem, Segments } from "@/components/ui";
import { NAME_MAX, parseDesign, REWARD_MAX, type CardDesign } from "@/lib/card-design";
import { useKept } from "@/lib/use-kept";

const PARTS = ["Colour", "Lettering", "Picture", "Stamp", "Reward"] as const;
type Part = (typeof PARTS)[number];

type Props = {
  saved: CardDesign;
  published: boolean;
  /** Where changes wait in this tab until they're saved. */
  draftKey: string;
  /** Returns what's wrong, or nothing if it saved. */
  save: (design: CardDesign, publish: boolean) => Promise<string | undefined>;
};

export function Designer({ saved, published, draftKey, save }: Props) {
  const router = useRouter();
  const example = useContext(Example);
  const kept = useKept(draftKey, saved, parseDesign);
  const design = kept.value;
  const [part, setPart] = useState<Part>("Colour");
  const [filled, setFilled] = useState(3);
  const [landing, setLanding] = useState(false);
  const [problem, setProblem] = useState("");
  const [saving, startSaving] = useTransition();
  // Through parseDesign, so spaces at the ends and the order they were stored in don't count.
  const changed = JSON.stringify(parseDesign(design)) !== JSON.stringify(parseDesign(saved));

  function change(changes: Partial<CardDesign>) {
    setProblem("");
    kept.change((now) => ({ ...now, ...changes }));
  }
  const pictures = usePictures({ design, change });
  const edit = { design, change };

  function send(publish: boolean) {
    if (example) return example();
    setProblem("");
    startSaving(async () => {
      let wrong: string | undefined;
      try {
        wrong = await save(design, publish);
      } catch (error) {
        unstable_rethrow(error);
        wrong = "That didn’t save. Check your connection and try again.";
      }
      if (wrong) return setProblem(wrong);
      kept.forget();
      // Tidied the way the server did it, so what's on screen is what was saved.
      kept.set(parseDesign(design) ?? design);
      if (publish) router.push("/card");
    });
  }

  const on = Math.min(filled, design.goal);
  return (
    <div className="flex min-h-dvh flex-col @3xl:min-h-0">
      {/* Stays in view, so every change can be seen as it's made. */}
      <div className="sticky top-0 z-[5] -mx-4 flex flex-col gap-2 border-b border-line bg-paper px-4 pt-[max(12px,var(--page-top))] pb-5 [@media(max-height:560px)]:static @3xl:static @3xl:mx-0 @3xl:border-0 @3xl:px-0 @3xl:pt-0">
        <div className="flex items-center justify-between">
          <AppLink href="/card" className={`${button.quiet} -ml-2 gap-1 px-2! text-muted!`}>
            <CaretLeftIcon aria-hidden="true" size={18} /> Your card
          </AppLink>
          <h1 className="text-[17px] font-semibold">Change your card</h1>
        </div>
        <LiveDesign {...edit} filled={on} landing={landing} moving={part === "Picture" && pictures.part === "photo"} className="w-full max-w-[264px] self-center @3xl:hidden" />
      </div>

      <div className="grid flex-1 items-start gap-10 pt-5 @3xl:grid-cols-[minmax(0,1fr)_360px] @3xl:pt-2">
        <div className="sticky top-8 order-2 hidden flex-col items-center gap-5 @3xl:flex">
          <LiveDesign {...edit} filled={on} landing={landing} moving={part === "Picture" && pictures.part === "photo"} className="w-full" />
          <button
            type="button"
            onClick={() => {
              setFilled(on < design.goal ? on + 1 : 0);
              setLanding(true);
            }}
            className={button.quiet}
          >
            {on < design.goal ? "Try adding a stamp" : "Start the card again"}
          </button>
        </div>

        <div className="flex min-w-0 flex-col gap-[22px] pb-8">
          <Segments label="Part of the card" value={part} onChange={setPart} options={PARTS.map((p) => ({ key: p, label: p }))} />
          {part === "Colour" && (
            <>
              <Colours {...edit} />
              <Backs {...edit} />
            </>
          )}
          {part === "Lettering" && (
            <>
              <Field label="Name on the card">
                <input value={design.name} onChange={(e) => change({ name: e.target.value })} maxLength={NAME_MAX} autoComplete="off" className={input} />
              </Field>
              <Lettering {...edit} />
              <TextColour {...edit} />
            </>
          )}
          {part === "Picture" && <Pictures {...edit} pictures={pictures} />}
          {part === "Stamp" && (
            <>
              <Goal {...edit} hint={published ? "This changes every customer’s card. They keep the stamps they have." : undefined} />
              <Stamps {...edit} />
            </>
          )}
          {part === "Reward" && (
            <>
              <Field label="What do they get?">
                <input value={design.reward} onChange={(e) => change({ reward: e.target.value })} maxLength={REWARD_MAX} autoComplete="off" className={input} />
              </Field>
              <Ideas {...edit} />
            </>
          )}
        </div>
      </div>

      <div className="sticky bottom-0 z-[5] -mx-4 flex flex-col gap-3 border-t border-line bg-paper px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+12px)] @3xl:mx-0 @3xl:px-0">
        {problem && <Problem>{problem}</Problem>}
        <div className="flex flex-wrap gap-2.5">
          {published ? (
            <button type="button" disabled={saving || !changed} onClick={() => send(false)} className={`${button.primary} flex-1 @3xl:flex-none`}>
              {saving ? "Saving…" : changed ? "Save changes" : "Saved"}
            </button>
          ) : (
            <>
              <button type="button" disabled={saving} onClick={() => send(true)} className={`${button.primary} flex-1 @3xl:flex-none`}>
                {saving ? "Saving…" : "Open to customers"}
              </button>
              <button type="button" disabled={saving || !changed} onClick={() => send(false)} className={button.secondary}>
                {changed ? "Save" : "Saved"}
              </button>
            </>
          )}
          {changed && !saving && (
            <button
              type="button"
              onClick={() => {
                kept.set(saved);
                kept.forget();
                setProblem("");
              }}
              className={published ? button.secondary : button.quiet}
            >
              Undo
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
