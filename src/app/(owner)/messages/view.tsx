"use client";

import { useContext, useState, useTransition, type ReactNode } from "react";
import { CheckIcon, ClockIcon, PlusIcon } from "@phosphor-icons/react";
import { AppLink, Example } from "@/components/app-link";
import { Badge } from "@/components/card/stamp-card";
import { Submit } from "@/components/submit";
import { button, Chip, Panel, Problem, Segments, Switch } from "@/components/ui";
import type { CardDesign } from "@/lib/card-design";
import { onDay } from "@/lib/dates";
import { autoText, type Auto } from "@/lib/message-text";
import type { Message, Messaging } from "@/lib/messages";
import { cancel, changeAuto } from "./actions";
import { Nearby } from "./nearby";

type View = "all" | "nearby" | "auto";
export type MessagesData = { design: CardDesign; waiting: Message[]; sent: Message[]; now: Date; /** Which wallets this site can put cards in. */ wallets: { apple: boolean; google: boolean } } & Messaging;

export function MessagesView({ design, waiting, sent, auto, place, now, wallets }: MessagesData) {
  const [view, setView] = useState<View>("all");
  const options: { key: View; label: string }[] = [
    { key: "all", label: "All" },
    // Only a card in a wallet can show up nearby.
    ...(wallets.apple || wallets.google ? [{ key: "nearby" as const, label: "Nearby" }] : []),
    { key: "auto", label: "Automatic" },
  ];
  return (
    <>
      <Segments label="Show" value={view} onChange={setView} options={options} />
      {view === "all" && (
        <>
          <AppLink href="/messages/new" className={button.secondary}>
            <PlusIcon aria-hidden="true" size={20} /> Write a message
          </AppLink>
          {waiting.length > 0 && (
            <List title="Going out soon">
              {waiting.map((m) => (
                <Item key={m.id} design={design} message={m}>
                  <span className="flex items-center gap-1.5 text-muted">
                    <ClockIcon aria-hidden="true" size={16} /> {morning(m.sendOn)}
                  </span>
                  <form action={cancel.bind(null, m.id)}>
                    <Submit look="quiet" busy="Cancelling…" className="-my-3 -mr-2.5 text-sm text-muted!">
                      Cancel
                    </Submit>
                  </form>
                </Item>
              ))}
            </List>
          )}
          {sent.length > 0 && (
            <List title="Sent">
              {sent.map((m) => (
                <Item key={m.id} design={design} message={m}>
                  <Went message={m} now={now} />
                </Item>
              ))}
            </List>
          )}
          {!waiting.length && !sent.length && <p className="text-muted">Nothing sent yet. Messages go by email to customers who’ve said yes to offers.</p>}
        </>
      )}
      {view === "nearby" && <Nearby design={design} place={place} wallets={wallets} />}
      {view === "auto" && <Automatic design={design} auto={auto} />}
    </>
  );
}

const List = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="flex flex-col gap-2.5">
    <h2 className="mt-1 text-[17px] font-semibold">{title}</h2>
    <ul className="flex flex-col gap-3">{children}</ul>
  </section>
);

function Item({ design, message: { body, audience, to }, children }: { design: CardDesign; message: Message; children: ReactNode }) {
  return (
    <li>
      <Panel className="p-2 pb-3.5">
        <div className="flex gap-3 rounded-control bg-sunken p-3">
          <Badge design={design} className="size-10 flex-none" />
          <span className="min-w-0 text-[15px] leading-snug">
            <strong className="block font-semibold">{design.name}</strong>
            <span className="wrap-anywhere whitespace-pre-line">{body}</span>
          </span>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-2.5 pt-3 text-sm">
          <span className="font-medium wrap-anywhere">{audience === "everyone" ? "Everyone who said yes" : audience === "quiet" ? "Gone quiet" : to}</span>
          {children}
        </div>
      </Panel>
    </li>
  );
}

function Went({ message: { startedAt, sent, waiting, failed, google }, now }: { message: Message; now: Date }) {
  if (waiting) return <span className="text-muted">Sending…</span>;
  const when = onDay(startedAt!, now);
  if (!sent) return <span className="text-muted">{failed ? `Didn’t send, ${when}` : `Nobody to send it to, ${when}`}</span>;
  return (
    <span className="flex items-center gap-1.5 text-good">
      <CheckIcon aria-hidden="true" size={16} /> {sent === 1 ? "1 person" : `${sent} people`}, {when}
      {google > 0 && <span className="text-muted">({sent === 1 ? "and" : `${google} also`} in Google Wallet)</span>}
      {failed > 0 && <span className="text-muted">({failed} didn’t send)</span>}
    </span>
  );
}

/** "Saturday 9 January, in the morning", from a day like 2027-01-09. */
const morning = (day: string) => `${new Date(day).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" })}, morning`;

const RULES: { kind: Auto; name: string }[] = [
  { kind: "last", name: "One stamp to go" },
  { kind: "ready", name: "Their card is full" },
  { kind: "quiet", name: "They go quiet" },
];

function Automatic({ design, auto }: { design: CardDesign; auto: Messaging["auto"] }) {
  const example = useContext(Example);
  const [on, setOn] = useState(auto);
  const [problem, setProblem] = useState(false);
  const [, start] = useTransition();
  const flip = (kind: Auto) => {
    const to = !on[kind];
    setOn({ ...on, [kind]: to });
    setProblem(false);
    if (example) return example();
    start(async () => {
      try {
        await changeAuto(kind, to);
      } catch {
        setOn((now) => ({ ...now, [kind]: !to }));
        setProblem(true);
      }
    });
  };
  return (
    <>
      <p className="text-muted">Set these once and they send themselves, the next morning. They go to customers who’ve said yes to offers.</p>
      <Panel className="divide-y divide-line px-[18px] py-1">
        <Rule name="They get a card" text="Here’s your stamp card. Open it at the till each time you visit.">
          <Chip>Always on</Chip>
        </Rule>
        {RULES.map(({ kind, name }) => (
          <Rule key={kind} name={name} text={autoText(kind, design)}>
            <Switch aria-label={name} on={on[kind]} onClick={() => flip(kind)} />
          </Rule>
        ))}
      </Panel>
      {problem && <Problem>That didn’t save. Check your connection and try again.</Problem>}
    </>
  );
}

const Rule = ({ name, text, children }: { name: string; text: string; children: ReactNode }) => (
  <div className="flex items-center gap-3.5 py-3.5">
    <span className="min-w-0 flex-1">
      <span className="block font-medium">{name}</span>
      <span className="block text-sm text-muted wrap-anywhere">“{text}”</span>
    </span>
    {children}
  </div>
);
