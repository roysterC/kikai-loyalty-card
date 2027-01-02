"use client";

import { useRef, useState, type FormEvent, type MouseEvent, type ReactNode } from "react";
import { CardholderIcon, ChartBarIcon, ChatTextIcon, HouseIcon, ScanIcon, UsersIcon } from "@phosphor-icons/react";
import { TabBar } from "@/app/(owner)/nav";
import { Example } from "@/components/app-link";

const BOXES = [
  { at: "/home", name: "Home", text: "Today at a glance", Icon: HouseIcon },
  { at: "/messages", name: "Messages", text: "Straight to their inbox", Icon: ChatTextIcon },
  { at: "/reports", name: "Reports", text: "Who came back, and when", Icon: ChartBarIcon },
  { at: "/card", name: "Card", text: "Your colours, lettering and pictures", Icon: CardholderIcon },
  { at: "/customers", name: "Customers", text: "Everyone, name by name", Icon: UsersIcon },
  { at: "/scan", name: "Scan a card", text: "It stamps by itself", Icon: ScanIcon },
];

const CAPTIONS: [string, string][] = [
  ["/home", "Today’s stamps, your week so far and anyone who’s gone quiet."],
  ["/messages/new", "Write once, to everyone who said yes or only those who’ve gone quiet."],
  ["/messages", "What’s been sent and what’s going out next. Try Nearby and Automatic."],
  ["/reports", "Which days are busy, who’s new and who came back."],
  ["/card/change", "Colour, lettering, pictures, stamp and reward. The card changes as you go."],
  ["/card", "Change the design, print the counter sign or share the link."],
  ["/customers/", "Every stamp they’ve had. Add one by hand, or undo a mistake."],
  ["/customers", "Everyone with your card. Press a name to open it."],
  ["/scan", "They hold up their card and the stamp lands. Press the button to try it."],
  ["/settings", "Your devices, your shop and your customer list."],
];

/** Screens with their own way back, as in the app. */
const noTabs = (at: string) => ["/scan", "/settings", "/card/change", "/messages/new"].some((p) => at.startsWith(p));

/** What the app does, as boxes to press and a phone that shows each one. `screens` are the app's own, by address. */
export function Tour({ screens, children }: { screens: Record<string, ReactNode>; children: ReactNode }) {
  const [at, setAt] = useState("/home");
  const [note, setNote] = useState(false);
  const phone = useRef<HTMLDivElement>(null);

  function go(to: string) {
    if (!(to in screens)) return setNote(true);
    setNote(false);
    setAt(to);
  }
  function follow(e: MouseEvent) {
    const link = (e.target as Element).closest("a");
    if (!link) return;
    e.preventDefault();
    e.stopPropagation();
    const { pathname, search } = new URL(link.href);
    go(pathname + search in screens ? pathname + search : pathname);
  }
  function stop(e: FormEvent) {
    e.preventDefault();
    e.stopPropagation();
    setNote(true);
  }

  return (
    <div className="grid items-center gap-x-16 gap-y-12 pt-8 lg:grid-cols-[minmax(0,1fr)_auto] lg:pt-11">
      <div className="flex max-w-[680px] min-w-0 flex-col gap-10">
        {children}
        <div className="flex flex-col gap-3.5">
          <h2 className="text-lg font-semibold">What you can do. Press one to see it.</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {BOXES.map(({ at: to, name, text, Icon }) => {
              const on = at === to || at.startsWith(`${to}/`) || at.startsWith(`${to}?`);
              return (
                <button
                  key={to}
                  type="button"
                  aria-pressed={on}
                  onClick={() => {
                    go(to);
                    // On a phone the example is further down.
                    const box = phone.current?.getBoundingClientRect();
                    if (box && (box.top < 0 || box.bottom > innerHeight)) phone.current?.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
                  }}
                  className={`flex flex-col items-start gap-3 rounded-panel p-4 text-left transition-colors sm:p-[18px] ${on ? "bg-ink text-white" : "bg-surface inset-ring inset-ring-line hover:bg-sunken"}`}
                >
                  <Icon aria-hidden="true" size={28} />
                  <span>
                    <span className="block text-lg leading-snug font-semibold tracking-[-0.01em]">{name}</span>
                    <span className={`block text-[15px] leading-snug ${on ? "text-white/75" : "text-muted"}`}>{text}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="mx-auto flex flex-col items-center gap-5 [--k:0.84] max-[389px]:[--k:0.74] max-[349px]:[--k:0.66]">
        <section ref={phone} aria-label="Example of the app" className="scroll-my-6 rounded-[56px] bg-night p-2.5 shadow-[0_40px_60px_-36px_rgb(25_26_23/0.55)]">
          <div className="relative h-[calc(844px*var(--k))] w-[calc(390px*var(--k))] overflow-hidden rounded-[46px] bg-paper">
            <div onClickCapture={follow} onSubmitCapture={stop} className="relative h-[844px] w-[390px] origin-top-left scale-(--k)">
              <Example value={() => setNote(true)}>
                {/* Starts each screen at its top. */}
                <div key={at} className={`@container h-full overflow-x-hidden overflow-y-auto overscroll-contain [scrollbar-width:none] [--page-top:52px] [--tab-bottom:176px] [--tab-top:60px] ${at === "/scan" ? "" : "px-4"}`}>
                  {screens[at]}
                </div>
                {!noTabs(at) && <TabBar path={at} scanReady />}
              </Example>
            </div>
            <span aria-hidden="true" className="absolute top-2.5 left-1/2 h-6.5 w-23 -translate-x-1/2 rounded-full bg-night" />
          </div>
        </section>
        <p role="status" className="min-h-[3lh] max-w-[340px] text-center text-balance sm:min-h-[2lh]">
          {note ? "This is only an example, so nothing is saved or sent." : CAPTIONS.find(([path]) => at.startsWith(path))?.[1]}
        </p>
        <p className="-mt-2 text-sm text-muted">Posy Lane is a made-up shop, as an example.</p>
      </div>
    </div>
  );
}
