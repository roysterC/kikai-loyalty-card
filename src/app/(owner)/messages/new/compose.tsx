"use client";

import { useContext, useState, useTransition } from "react";
import { unstable_rethrow } from "next/navigation";
import { Example } from "@/components/app-link";
import { button, Field, input, Problem, Segments } from "@/components/ui";
import { BODY_MAX } from "@/lib/message-text";
import { send } from "../actions";

type To = "everyone" | "quiet";
type Props = { one: { id: string; name: string } | null; first: To; counts: { all: number } & Record<To, number>; /** How many of them want it in Google Wallet too. */ inGoogle: Record<To, number>; days: { first: string; last: string } };

const people = (n: number) => `${n} ${n === 1 ? "person" : "people"}`;

export function Compose({ one, first, counts, inGoogle, days }: Props) {
  // Made once, so a message sent twice by a shaky connection is one message.
  const [id] = useState(() => crypto.randomUUID());
  const [to, setTo] = useState<To>(first);
  const [body, setBody] = useState(!one && first === "quiet" ? "We’ve missed you. Your card is still here." : "");
  const [when, setWhen] = useState<"now" | "day">("now");
  const [day, setDay] = useState(days.first);
  const [sure, setSure] = useState(false);
  const [problem, setProblem] = useState("");
  const [busy, start] = useTransition();
  const example = useContext(Example);

  const count = one ? 1 : counts[to];
  const google = inGoogle[one ? "everyone" : to];
  const way = !google ? "by email" : one ? "by email and in Google Wallet" : `by email, and in Google Wallet too for the ${google} who asked for that`;
  // One to lots of people can't be taken back, so it takes two presses.
  const ask = !one && when === "now" && !sure;

  function press() {
    if (ask && body.trim()) return setSure(true);
    if (example) return example();
    setProblem("");
    start(async () => {
      try {
        const wrong = await send({ id, body, to: one?.id ?? to, day: when === "day" ? day : null });
        if (wrong) setProblem(wrong);
      } catch (error) {
        unstable_rethrow(error);
        setProblem("That didn’t send. Check your connection and try again.");
      }
    });
  }
  const change = <T,>(set: (v: T) => void) => (v: T) => {
    setSure(false);
    setProblem("");
    set(v);
  };

  return (
    <>
      {!one && (
        <div className="flex flex-col gap-1.5">
          <span className="text-[15px] font-medium">Who gets it?</span>
          <Segments
            label="Who gets it?"
            value={to}
            onChange={change(setTo)}
            options={[
              { key: "everyone", label: `Everyone (${counts.everyone})` },
              { key: "quiet", label: `Gone quiet (${counts.quiet})` },
            ]}
          />
          <span className="text-sm text-muted">
            It only goes to customers who’ve said yes to offers. That’s {counts.everyone} of {counts.all}.
          </span>
        </div>
      )}
      <Field label="Your message" hint={`${BODY_MAX - body.length} characters left. It goes ${way}, with a link to their card.`}>
        <textarea value={body} onChange={(e) => change(setBody)(e.target.value)} rows={5} maxLength={BODY_MAX} placeholder="What’s new, or what’s on offer?" className={`${input} resize-none py-3! leading-normal`} />
      </Field>
      <div className="flex flex-col gap-1.5">
        <span className="text-[15px] font-medium">When?</span>
        <Segments
          label="When?"
          value={when}
          onChange={change(setWhen)}
          options={[
            { key: "now", label: "Now" },
            { key: "day", label: "Pick a day" },
          ]}
        />
        {when === "day" && (
          <>
            <input type="date" aria-label="Day" value={day} min={days.first} max={days.last} onChange={(e) => change(setDay)(e.target.value)} className={`${input} mt-1.5`} />
            <span className="text-sm text-muted">It goes out that morning. You can cancel it until then.</span>
          </>
        )}
      </div>
      {problem && <Problem>{problem}</Problem>}
      <button type="button" disabled={busy || !body.trim() || !count || (when === "day" && !day)} onClick={press} className={`${button.primary} min-h-14!`}>
        {busy ? "Sending…" : sure ? `Yes, send it to ${people(count)}` : when === "day" ? "Set it to send" : one ? `Send to ${one.name}` : count ? `Send to ${people(count)}` : "Nobody to send it to"}
      </button>
      <p role="status" className="-mt-2 min-h-[1lh] text-center text-[15px] text-muted">
        {sure && !busy && "It can’t be taken back once it’s sent."}
      </p>
    </>
  );
}
