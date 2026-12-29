"use client";

import Link from "next/link";
import { useEffect, useId, useState, useTransition, type ChangeEvent, type ComponentProps, type ReactNode } from "react";
import { StampCard } from "@/components/card/stamp-card";
import { button, Chip, Choice, Field, input, Panel, Problem, Segments, Title } from "@/components/ui";
import { FACES, GOALS, LOOKS, STAMPS, THEMES, TRADES, type FaceName, type LookName, type StampName, type ThemeName } from "@/content/stamp-cards";
import { NAME_MAX, parseDesign, REWARD_MAX, themeOf, type CardDesign } from "@/lib/card-design";
import { shrinkLogo, shrinkPhoto } from "@/lib/shrink-image";
import { saveCard } from "./actions";

type Part = "look" | "stamp" | "reward";

/** `draftKey` is where changes wait in this tab until they're saved, so looking at another page doesn't lose them. */
export function Designer({ saved, published, draftKey }: { saved: CardDesign; published: boolean; draftKey: string }) {
  const [design, setDesign] = useState(saved);
  const [part, setPart] = useState<Part>("look");
  const [filled, setFilled] = useState(3);
  const [landing, setLanding] = useState(false);
  const [problem, setProblem] = useState("");
  const [saving, startSaving] = useTransition();
  // Through parseDesign, so spaces at the ends and the order they were stored in don't count.
  const changed = JSON.stringify(parseDesign(design)) !== JSON.stringify(parseDesign(saved));

  useEffect(() => {
    const open = () => {
      let found: string | null = null;
      try {
        // A card designed on our website arrives after the #, so it never reaches a server's logs.
        if (location.hash.startsWith("#card=")) {
          found = decodeURIComponent(location.hash.slice(6));
          history.replaceState(null, "", location.pathname);
        } else found = sessionStorage.getItem(draftKey);
        const card = found && parseDesign(JSON.parse(found));
        if (card) setDesign(card);
      } catch {}
    };
    const frame = requestAnimationFrame(open);
    window.addEventListener("hashchange", open);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("hashchange", open);
    };
  }, [draftKey]);

  function change(changes: Partial<CardDesign>) {
    const next = { ...design, ...changes };
    setDesign(next);
    setProblem("");
    try {
      sessionStorage.setItem(draftKey, JSON.stringify(next));
    } catch {}
  }

  function forgetDraft() {
    try {
      sessionStorage.removeItem(draftKey);
    } catch {}
  }

  function save(publish: boolean) {
    setProblem("");
    startSaving(async () => {
      let wrong: string | undefined;
      try {
        // Tidied the way the server will, so what's on screen is what was saved.
        wrong = await saveCard(design, publish);
        const tidy = parseDesign(design);
        if (!wrong && tidy) setDesign(tidy);
      } catch {
        wrong = "That didn’t save. Check your connection and try again.";
      }
      if (wrong) setProblem(wrong);
      else forgetDraft();
    });
  }

  async function pickImage(e: ChangeEvent<HTMLInputElement>, kind: "logo" | "photo") {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      change(kind === "logo" ? { logo: await shrinkLogo(file) } : { look: "photo", photo: await shrinkPhoto(file) });
    } catch {
      setProblem("We couldn’t open that picture. Try a PNG or JPG.");
    }
  }

  const trade = TRADES[design.trade];
  const theme = themeOf(design.colour);
  const ownColour = design.colour.startsWith("#");
  const on = Math.min(filled, design.goal);
  // The ones that suit the trade first.
  const stampChoices: StampName[] = [...trade.icons, ...STAMPS.filter((s) => !(trade.icons as StampName[]).includes(s))];

  return (
    <>
      <Title aside={published ? <Chip tone="good">Open to customers</Chip> : <Chip>Not open yet</Chip>}>Your card</Title>

      <div className="grid items-start gap-6 md:grid-cols-[minmax(0,1fr)_360px] md:gap-10">
        {/* Stays in view, so every change can be seen as it's made. */}
        <div className="sticky top-0 z-[5] -mx-4 max-md:[@media(max-height:560px)]:static flex flex-col items-center gap-3 border-b border-line bg-paper px-4 pt-3 pb-5 sm:-mx-6 md:top-8 md:order-2 md:mx-0 md:gap-5 md:border-0 md:p-0">
          <StampCard design={design} filled={on} customer="Your customer" landing={landing} className="w-full max-w-[270px] md:max-w-none" />
          <button
            type="button"
            onClick={() => {
              setFilled(on < design.goal ? on + 1 : 0);
              setLanding(true);
            }}
            className={`${button.quiet} max-md:hidden`}
          >
            {on < design.goal ? "Try adding a stamp" : "Start the card again"}
          </button>
        </div>

        <div className="flex min-w-0 flex-col gap-6">
          <Segments label="Part of the card" value={part} onChange={setPart} options={[{ key: "look", label: "Look" }, { key: "stamp", label: "Stamp" }, { key: "reward", label: "Reward" }]} />

          {part === "look" && (
            <>
              <Field label="Name on the card">
                <input value={design.name} onChange={(e) => change({ name: e.target.value })} maxLength={NAME_MAX} autoComplete="off" className={input} />
              </Field>
              <Group label="Colour">
                <div className="flex flex-wrap gap-3">
                  {(Object.keys(THEMES) as ThemeName[]).map((name) => (
                    <button
                      key={name}
                      type="button"
                      aria-label={name}
                      aria-pressed={name === design.colour}
                      onClick={() => change({ colour: name })}
                      className={`size-11 rounded-full ring-offset-3 ring-offset-paper ${name === design.colour ? "ring-2 ring-ink" : "inset-ring inset-ring-black/10 hover:inset-ring-black/40"}`}
                      style={{ background: THEMES[name].body }}
                    />
                  ))}
                </div>
                <PickerButton type="color" value={theme.body} onChange={(e) => change({ colour: e.target.value as `#${string}` })}>
                  <span aria-hidden="true" className="size-5 rounded-full inset-ring inset-ring-black/10" style={{ background: ownColour ? theme.body : "conic-gradient(#b3264f, #ffcf4a, #0f5e56, #1b3a8c, #4a2378, #b3264f)" }} />
                  {ownColour ? "Change my colour" : "Use my own colour"}
                </PickerButton>
              </Group>
              <Group label="Background">
                <div className="flex flex-wrap gap-2">
                  {(Object.keys(LOOKS) as LookName[]).map((name) => (
                    <Choice key={name} on={name === design.look} onClick={() => change({ look: name })}>
                      {LOOKS[name]}
                    </Choice>
                  ))}
                </div>
                {design.look === "photo" && (
                  <PickerButton type="file" accept="image/*" onChange={(e) => pickImage(e, "photo")}>
                    {design.photo ? "Change the photo" : "Choose a photo"}
                  </PickerButton>
                )}
              </Group>
              <Group label="Lettering">
                <div className="flex flex-wrap gap-2">
                  {(Object.keys(FACES) as FaceName[]).map((name) => (
                    <Choice
                      key={name}
                      on={name === design.face}
                      aria-label={`${name} lettering`}
                      onClick={() => change({ face: name })}
                      className="max-w-full text-lg"
                      style={{ fontFamily: `${FACES[name].font}, var(--font-geist-sans), sans-serif`, fontWeight: FACES[name].weight }}
                    >
                      <span className="truncate">{design.name || "Your name"}</span>
                    </Choice>
                  ))}
                </div>
              </Group>
              <Group label="Logo">
                <div className="flex flex-wrap gap-2">
                  <PickerButton type="file" accept="image/*" onChange={(e) => pickImage(e, "logo")}>
                    {design.logo ? "Change the logo" : "Add a logo"}
                  </PickerButton>
                  {design.logo && (
                    <button type="button" onClick={() => change({ logo: undefined })} className={button.quiet}>
                      Remove it
                    </button>
                  )}
                </div>
              </Group>
            </>
          )}

          {part === "stamp" && (
            <>
              <Group label="Stamp">
                {/* Without its own width, Safari makes this one column when the tab opens. */}
                <div className="grid w-full grid-cols-[repeat(auto-fill,minmax(48px,1fr))] gap-2">
                  {stampChoices.map((name) => (
                    <Choice key={name} on={name === design.stamp} aria-label={name} onClick={() => change({ stamp: name })} className="aspect-square min-h-0! px-0!">
                      <svg aria-hidden="true" width="26" height="26" fill="currentColor">
                        <use href={`#stamp-${name}`} width="26" height="26" />
                      </svg>
                    </Choice>
                  ))}
                </div>
              </Group>
              <Group label="Stamps to fill the card" hint={published ? "This changes every customer’s card. They keep the stamps they have." : undefined}>
                <div className="flex gap-2">
                  {GOALS.map((goal) => (
                    <Choice key={goal} on={goal === design.goal} onClick={() => change({ goal })} className="min-w-14">
                      {goal}
                    </Choice>
                  ))}
                </div>
              </Group>
            </>
          )}

          {part === "reward" && (
            <>
              <Field label="What do they get?">
                <input value={design.reward} onChange={(e) => change({ reward: e.target.value })} maxLength={REWARD_MAX} autoComplete="off" className={input} />
              </Field>
              <Group label="Ideas">
                <div className="flex flex-wrap gap-2">
                  {trade.rewards.map((reward) => (
                    <Choice key={reward} on={reward === design.reward} onClick={() => change({ reward })}>
                      {reward}
                    </Choice>
                  ))}
                </div>
              </Group>
            </>
          )}

          {problem && <Problem>{problem}</Problem>}
          <div className="flex flex-wrap items-center gap-2 border-t border-line pt-6">
            {published ? (
              <button type="button" disabled={saving || !changed} onClick={() => save(false)} className={button.primary}>
                {saving ? "Saving…" : changed ? "Save changes" : "Saved"}
              </button>
            ) : (
              <>
                <button type="button" disabled={saving} onClick={() => save(true)} className={button.primary}>
                  {saving ? "Saving…" : "Open to customers"}
                </button>
                <button type="button" disabled={saving || !changed} onClick={() => save(false)} className={button.secondary}>
                  {changed ? "Save for later" : "Saved"}
                </button>
              </>
            )}
            {changed && !saving && (
              <button
                type="button"
                onClick={() => {
                  setDesign(saved);
                  setProblem("");
                  forgetDraft();
                }}
                className={button.quiet}
              >
                Undo changes
              </button>
            )}
          </div>
          {published && (
            <Panel className="flex flex-wrap items-center justify-between gap-4 p-5">
              <span>
                <span className="block font-medium">Counter sign</span>
                <span className="text-muted">Customers scan it to get their card.</span>
              </span>
              <Link href="/sign" className={button.secondary}>
                See and print
              </Link>
            </Panel>
          )}
        </div>
      </div>
    </>
  );
}

function Group({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  const id = useId();
  return (
    <div role="group" aria-labelledby={id} className="flex flex-col items-start gap-2.5 *:max-w-full">
      <span id={id} className="text-[15px] font-medium">
        {label}
      </span>
      {children}
      {hint && <span className="text-sm text-muted">{hint}</span>}
    </div>
  );
}

/** A file or colour input that looks like the other buttons. */
function PickerButton({ children, ...props }: { children: ReactNode } & ComponentProps<"input">) {
  return (
    <label className={`${button.secondary} relative min-h-11! px-4! has-focus-visible:outline-2 has-focus-visible:outline-offset-2`}>
      {children}
      <input {...props} className="absolute inset-0 size-full cursor-pointer opacity-0" />
    </label>
  );
}
