"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { CameraRotateIcon, CheckIcon, GiftIcon, XIcon } from "@phosphor-icons/react";
import { button } from "@/components/ui";
import type { ScanAnswer } from "@/app/api/scan/route";
import { midSentence } from "@/lib/card-design";
import { useCamera, type CameraState } from "./camera";
import { allowSound, sound } from "./sounds";

type Known = Extract<ScanAnswer, { customerId: string }>;
type Show =
  | { kind: "ready" }
  | { kind: "checking" }
  | { kind: "answer"; card: Known }
  | { kind: "not_ours" }
  | { kind: "changed" }
  | { kind: "offline"; what: "scan" | "tap" }
  | { kind: "off" };

/** A card has to leave the picture for this long before it's read again. */
const GONE_AFTER = 2500;
/** How long a scan with no answer keeps its id. Longer, and a real later visit could be taken for the same one. */
const SAME_SCAN = 5 * 60_000;
/** How long an answer stays before the screen is ready for the next person. A reward waits to be tapped. */
const STAYS = 7000;

async function ask(body: object): Promise<ScanAnswer> {
  // The same request, sent again, is safe: its scanId makes it count once.
  for (let tries = 0; ; tries++) {
    try {
      const res = await fetch("/api/scan", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(6000) });
      if (res.ok || res.status === 401) return await res.json();
      throw new Error(`Status ${res.status}`);
    } catch (error) {
      if (tries === 2) throw error;
      await new Promise((r) => setTimeout(r, 500 * (tries + 1)));
    }
  }
}

export function ScanScreen({ business, home }: { business: string; home: boolean }) {
  const [show, setShow] = useState<Show>({ kind: "ready" });
  const [working, setWorking] = useState(false);
  const busy = useRef(false);
  const last = useRef({ code: "", at: 0 });
  // A scan that never got an answer keeps its id, so holding the card up again can't stamp it twice.
  const unanswered = useRef<{ code: string; scanId: string; at: number } | null>(null);

  const answered = useCallback((a: ScanAnswer) => {
    if (a.result === "switched_off") return setShow({ kind: "off" });
    if (a.result === "unknown") {
      sound("no");
      return setShow({ kind: "not_ours" });
    }
    if (a.result === "not_now") {
      sound("no");
      return setShow({ kind: "changed" });
    }
    sound(a.result === "stamped" ? "stamp" : a.result === "rewarded" || a.result === "full" ? "reward" : "no");
    setShow({ kind: "answer", card: a });
  }, []);

  const onCode = useCallback(
    async (code: string) => {
      const now = Date.now();
      const same = code === last.current.code && now - last.current.at < GONE_AFTER;
      if (busy.current && !same) return;
      last.current = { code, at: now };
      if (same) return;
      busy.current = true;
      const before = unanswered.current;
      const { scanId } = (unanswered.current = before?.code === code && now - before.at < SAME_SCAN ? before : { code, scanId: crypto.randomUUID(), at: now });
      setShow({ kind: "checking" });
      try {
        const a = await ask({ do: "scan", code, scanId });
        unanswered.current = null;
        answered(a);
      } catch {
        sound("no");
        setShow({ kind: "offline", what: "scan" });
      }
      busy.current = false;
    },
    [answered],
  );

  const { video, ...camera } = useCamera(onCode);

  /** A button on an answer. */
  async function press(body: object) {
    if (busy.current) return;
    busy.current = true;
    setWorking(true);
    try {
      answered(await ask(body));
    } catch {
      sound("no");
      setShow({ kind: "offline", what: "tap" });
    }
    busy.current = false;
    setWorking(false);
  }

  // Ready for the next person.
  useEffect(() => {
    if (show.kind === "ready" || show.kind === "checking" || show.kind === "off" || (show.kind === "answer" && show.card.result === "full")) return;
    const timer = setTimeout(() => setShow({ kind: "ready" }), STAYS);
    return () => clearTimeout(timer);
  }, [show]);

  // Keep the screen on. Phones let go of this whenever the page is hidden.
  useEffect(() => {
    if (camera.state !== "on") return;
    let lock: WakeLockSentinel | undefined;
    const hold = async () => {
      if (document.visibilityState === "visible") lock = await navigator.wakeLock?.request("screen").catch(() => undefined);
    };
    hold();
    document.addEventListener("visibilitychange", hold);
    return () => {
      document.removeEventListener("visibilitychange", hold);
      void lock?.release();
    };
  }, [camera.state]);

  if (show.kind === "off")
    return (
      <Dark>
        <Words as="h1" title="This scanner has been switched off">The owner can set it up again from Settings.</Words>
      </Dark>
    );

  const on = camera.state === "on";
  return (
    <main className="relative flex h-dvh flex-col overflow-hidden bg-night text-on-night">
      <video ref={video} muted playsInline aria-hidden="true" className={`pointer-events-none absolute inset-0 size-full object-cover transition-opacity duration-300 ${on ? "opacity-100" : "opacity-0"} ${camera.facing === "user" ? "-scale-x-100" : ""}`} />
      {on ? (
        <>
          <div className="relative flex items-center justify-between gap-4 px-4 pt-[calc(env(safe-area-inset-top)+12px)] pb-3">
            {home ? <Close /> : <span className="size-12" />}
            <h1 className="truncate rounded-full bg-night/60 px-4 py-2 font-medium">{business}</h1>
            <button type="button" aria-label="Turn the camera round" onClick={() => camera.start(camera.facing === "user" ? "environment" : "user")} className={dark.round}>
              <CameraRotateIcon aria-hidden="true" size={22} />
            </button>
          </div>
          <div className="relative grid min-h-0 flex-1 place-items-center p-6">{show.kind === "ready" && <Corners />}</div>
          <div role="status" className="relative rounded-t-[32px] bg-surface px-6 pt-7 pb-[calc(env(safe-area-inset-bottom)+24px)] text-ink">
            <div className="mx-auto flex min-h-48 max-w-[480px] flex-col md:min-h-60 md:max-w-[760px]">
              <Answer show={show} working={working} press={press} next={() => setShow({ kind: "ready" })} />
            </div>
          </div>
        </>
      ) : (
        <div className="relative m-auto flex max-w-[420px] flex-col gap-6 px-6 md:max-w-[640px]">
          {home && (
            <div className="fixed top-[calc(env(safe-area-inset-top)+12px)] left-4">
              <Close />
            </div>
          )}
          <NoCamera state={camera.state} business={business} />
          <button
            type="button"
            disabled={camera.state === "starting"}
            onClick={() => {
              allowSound();
              camera.start(camera.facing);
            }}
            className={dark.primary}
          >
            {camera.state === "starting" ? "Starting…" : camera.state === "off" ? "Start scanning" : "Try again"}
          </button>
        </div>
      )}
    </main>
  );
}

const shape = "inline-flex items-center justify-center gap-2 rounded-control font-medium transition-colors duration-150 disabled:opacity-60 outline-on-night!";
const dark = {
  primary: `${shape} min-h-14 px-6 text-lg bg-on-night text-night hover:bg-white`,
  round: `${shape} size-12 flex-none rounded-full! bg-night/60 text-on-night hover:bg-night`,
};

const Close = () => (
  <Link href="/home" aria-label="Close the scanner" className={dark.round}>
    <XIcon aria-hidden="true" size={22} />
  </Link>
);

const Dark = ({ children }: { children: ReactNode }) => <main className="grid min-h-dvh place-items-center bg-night px-6 text-on-night">{children}</main>;

/** Read from the other side of a counter, so it's big. */
function Words({ title, children, as: Tag = "p" }: { title: ReactNode; children?: ReactNode; as?: "p" | "h1" }) {
  return (
    <div className="flex flex-col gap-1.5">
      <Tag className="text-[32px] leading-[1.12] font-semibold tracking-[-0.025em] text-balance wrap-anywhere md:text-[48px]">{title}</Tag>
      {children && <p className="text-lg leading-snug opacity-70 md:text-2xl md:leading-snug">{children}</p>}
    </div>
  );
}

function Answer({ show, working, press, next }: { show: Show; working: boolean; press: (body: object) => void; next: () => void }) {
  if (show.kind === "ready") return <Words title="Hold the card up to the camera">It stamps by itself.</Words>;
  if (show.kind === "checking") return <Words title="Checking…" />;
  if (show.kind === "not_ours") return <Words title="That isn’t one of our stamp cards">It may be from another shop. Scan the counter sign to get one here.</Words>;
  if (show.kind === "changed") return <Words title="That card has changed">Hold it up again to see where it is now.</Words>;
  if (show.kind === "offline") return <Words title="No connection">{show.what === "scan" ? "Hold the card up again in a moment. It won’t be stamped twice." : "That may not have gone through. Hold the card up again to check."}</Words>;
  if (show.kind === "off") return null;

  const { card } = show;
  const reward = midSentence(card.reward);
  const left = card.goal - card.count;
  const more = `${left} more ${left === 1 ? "visit" : "visits"} for ${reward}`;
  const wide = `${button.primary} min-h-14!`;
  const other = `${button.secondary} min-h-14!`;
  if (card.result === "full")
    return (
      <Done words={<Words title={`${card.name}’s card is full`}>Time for {reward}. Give it now?</Words>}>
        <button type="button" onClick={next} className={other}>
          Not now
        </button>
        {/* The id is made once per press of a card, so pressing twice gives one reward. */}
        <RewardButton key={card.customerId} working={working} className={wide} onGive={(scanId) => press({ do: "reward", customerId: card.customerId, scanId })} />
      </Done>
    );
  const again = (
    <button type="button" onClick={next} className={card.ledgerId ? wide : `${wide} col-span-2`}>
      Next card
    </button>
  );
  const buttons = (
    <>
      {card.ledgerId && (
        <button type="button" disabled={working} onClick={() => press({ do: "undo", customerId: card.customerId, ledgerId: card.ledgerId })} className={other}>
          Undo
        </button>
      )}
      {again}
    </>
  );
  if (card.result === "rewarded")
    return (
      <Done mark={<GiftIcon aria-hidden="true" size={28} weight="fill" />} words={<Words title={`Enjoy it, ${card.name}`}>{card.count ? `The next card starts with ${card.count} ${card.count === 1 ? "stamp" : "stamps"}.` : "Your next card starts with your next visit."}</Words>}>
        {buttons}
      </Done>
    );
  if (card.result === "undone") return <Done words={<Words title="Undone">{`${card.name} has ${Math.min(card.count, card.goal)} of ${card.goal} stamps.`}</Words>}>{buttons}</Done>;
  if (card.result === "too_soon")
    return (
      <Done
        words={
          <Words title={`Already done, ${card.name}`}>
            This visit has been counted. {card.count} of {card.goal}.
          </Words>
        }
      >
        {buttons}
      </Done>
    );
  return (
    <Done
      mark={<CheckIcon aria-hidden="true" size={28} weight="bold" />}
      words={<Words title={`Stamped, ${card.name}`}>{left > 0 ? `${more}.` : `That’s a full card. ${card.reward} next time.`}</Words>}
      bar={
        <div aria-hidden="true" className="flex gap-1.5">
          {Array.from({ length: card.goal }, (_, i) => (
            <span key={i} className={`h-2.5 flex-1 rounded-full ${i < card.count ? "bg-good" : "bg-line"}`} />
          ))}
        </div>
      }
    >
      {buttons}
    </Done>
  );
}

/** What happened at the top, and what can be done about it at the bottom. */
const Done = ({ mark, words, bar, children }: { mark?: ReactNode; words: ReactNode; bar?: ReactNode; children: ReactNode }) => (
  <div className="flex flex-1 animate-arrive flex-col justify-between gap-5">
    <div className="flex flex-col gap-[18px]">
      <div className="flex items-start gap-3.5">
        {mark && <span className="grid size-13 flex-none animate-stamp place-items-center rounded-full bg-good-tint text-good">{mark}</span>}
        {words}
      </div>
      {bar}
    </div>
    <div className="grid grid-cols-2 gap-2.5">{children}</div>
  </div>
);

function RewardButton({ working, className, onGive }: { working: boolean; className: string; onGive: (scanId: string) => void }) {
  const [scanId] = useState(() => crypto.randomUUID());
  return (
    <button type="button" disabled={working} onClick={() => onGive(scanId)} className={className}>
      {working ? "One moment…" : "Give reward"}
    </button>
  );
}

/** Where to hold the card. The whole picture is read, not only this square. */
const Corners = () => (
  <svg aria-hidden="true" viewBox="0 0 100 100" className="size-[min(58vw,38dvh,320px)] drop-shadow-[0_1px_6px_rgb(0_0_0/0.6)]" fill="none" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round">
    <path d="M3 22V13A10 10 0 0 1 13 3H22M78 3H87A10 10 0 0 1 97 13V22M97 78V87A10 10 0 0 1 87 97H78M22 97H13A10 10 0 0 1 3 87V78" />
  </svg>
);

function NoCamera({ state, business }: { state: CameraState; business: string }) {
  if (state === "refused") return <Words as="h1" title="The camera is blocked">Allow the camera for this site in your browser’s settings, then try again.</Words>;
  if (state === "missing") return <Words as="h1" title="We can’t find a camera">Use a phone or tablet with one, or plug one in.</Words>;
  if (state === "busy") return <Words as="h1" title="Something else is using the camera">Close other apps that use it, then try again.</Words>;
  return <Words as="h1" title="Ready to stamp">{business}. Your browser will ask to use the camera. Say yes, then leave this screen open by the till.</Words>;
}
