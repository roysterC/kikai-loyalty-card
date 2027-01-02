"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { CameraRotateIcon, XIcon } from "@phosphor-icons/react";
import type { ScanAnswer } from "@/app/api/scan/route";
import { Answer, Corners, dark, Words, type Show } from "./answer";
import { useCamera, type CameraState } from "./camera";
import { allowSound, sound } from "./sounds";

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
    <main className="@container relative flex h-dvh flex-col overflow-hidden bg-night text-on-night">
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
            <div className="mx-auto flex min-h-48 max-w-[480px] flex-col @3xl:min-h-60 @3xl:max-w-[760px]">
              <Answer show={show} working={working} press={press} next={() => setShow({ kind: "ready" })} />
            </div>
          </div>
        </>
      ) : (
        <div className="relative m-auto flex max-w-[420px] flex-col gap-6 px-6 @3xl:max-w-[640px]">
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

const Close = () => (
  <Link href="/home" aria-label="Close the scanner" className={dark.round}>
    <XIcon aria-hidden="true" size={22} />
  </Link>
);

const Dark = ({ children }: { children: ReactNode }) => <main className="grid min-h-dvh place-items-center bg-night px-6 text-on-night">{children}</main>;

function NoCamera({ state, business }: { state: CameraState; business: string }) {
  if (state === "refused") return <Words as="h1" title="The camera is blocked">Allow the camera for this site in your browser’s settings, then try again.</Words>;
  if (state === "missing") return <Words as="h1" title="We can’t find a camera">Use a phone or tablet with one, or plug one in.</Words>;
  if (state === "busy") return <Words as="h1" title="Something else is using the camera">Close other apps that use it, then try again.</Words>;
  return <Words as="h1" title="Ready to stamp">{business}. Your browser will ask to use the camera. Say yes, then leave this screen open by the till.</Words>;
}
