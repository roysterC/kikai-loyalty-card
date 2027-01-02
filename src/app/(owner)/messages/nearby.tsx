"use client";

import { useContext, useState, useTransition } from "react";
import { unstable_rethrow } from "next/navigation";
import { CrosshairIcon } from "@phosphor-icons/react";
import { Example } from "@/components/app-link";
import { Badge } from "@/components/card/stamp-card";
import { button, input, Panel, Problem } from "@/components/ui";
import { themeOf, type CardDesign } from "@/lib/card-design";
import { NEARBY_MAX } from "@/lib/message-text";
import type { Place } from "@/lib/messages";
import { savePlace } from "./actions";

/** A phone in a shop knows where it is to within a few metres. A laptop can be a street or two out, which is the wrong shop. */
const CLOSE_ENOUGH = 150;

const here = () =>
  new Promise<GeolocationCoordinates>((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error("no geolocation"));
    navigator.geolocation.getCurrentPosition((p) => resolve(p.coords), reject, { enableHighAccuracy: true, timeout: 15_000, maximumAge: 0 });
  });

export function Nearby({ design, place, wallets }: { design: CardDesign; place: Place | null; wallets: { apple: boolean; google: boolean } }) {
  const example = useContext(Example);
  const [text, setText] = useState(place?.text ?? "Pop in for your next stamp.");
  const [problem, setProblem] = useState("");
  const [busy, start] = useTransition();
  const theme = themeOf(design.colour);

  const save = (make: () => Promise<Place | null>) => {
    if (example) return example();
    setProblem("");
    start(async () => {
      try {
        setProblem((await savePlace(await make())) ?? "");
      } catch (error) {
        unstable_rethrow(error);
        setProblem(error instanceof Error ? "That didn’t save. Check your connection and try again." : (error as GeolocationPositionError).code === 1 ? "Your phone said no. Allow location for this site in its settings, then try again." : "We couldn’t tell where you are. Try again near a window.");
      }
    });
  };
  const findMe = () =>
    save(async () => {
      const at = await here();
      // Anything that isn't an Error says what it is above.
      if (at.accuracy > CLOSE_ENOUGH) throw { code: 2 };
      return { lat: at.latitude, lng: at.longitude, text };
    });

  return (
    <>
      <div aria-hidden="true" className="relative h-[200px] overflow-hidden rounded-panel bg-[#e9ebe4]">
        <svg viewBox="0 0 358 200" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 size-full">
          <path d="M-10 150C70 132 120 178 200 158S320 132 370 150V210H-10Z" fill="#cfe0e6" />
          <path d="M-10 44 370 78M86 -10 62 210M214 -10 238 210M-10 112 370 120M310 -10 322 210" stroke="#fff" strokeWidth="13" fill="none" />
          <circle cx="179" cy="96" r="70" fill={theme.second} opacity="0.3" />
        </svg>
        <span className="absolute top-[96px] left-1/2 -translate-1/2 rounded-full shadow-[0_0_0_4px_#fff]">
          <Badge design={design} className="size-13" />
        </span>
      </div>
      <Panel className="flex flex-col gap-3.5 p-[18px]">
        <label className="flex flex-col gap-1.5 text-[15px] font-medium">
          What they see when they’re close
          <textarea value={text} onChange={(e) => setText(e.target.value.replace(/\n/g, " "))} rows={2} maxLength={NEARBY_MAX} className={`${input} resize-none py-3! leading-snug font-normal`} />
        </label>
        <p className="text-[15px] text-muted">
          {wallets.apple && "On an iPhone it shows on the lock screen without a sound, if your card is in Apple Wallet. "}
          {wallets.google && "Google Wallet uses its own words. "}
          Their phone decides what counts as close, and never tells you where they are.
        </p>
        {problem && <Problem>{problem}</Problem>}
        {place ? (
          <div className="grid grid-cols-2 gap-2.5">
            <button type="button" disabled={busy || !text.trim() || text.trim() === place.text} onClick={() => save(async () => ({ ...place, text }))} className={`${button.primary} px-2!`}>
              {busy ? "Saving…" : text.trim() === place.text ? "Saved" : "Save"}
            </button>
            <button type="button" disabled={busy} onClick={() => save(async () => null)} className={`${button.secondary} px-2!`}>
              Turn off
            </button>
            <button type="button" disabled={busy} onClick={findMe} className={`${button.quiet} col-span-2 text-muted!`}>
              We’ve moved. Use where I am now
            </button>
          </div>
        ) : (
          <>
            <button type="button" disabled={busy || !text.trim()} onClick={findMe} className={button.primary}>
              <CrosshairIcon aria-hidden="true" size={22} /> {busy ? "Finding you…" : "Use where I am"}
            </button>
            <p className="text-sm text-muted">Press this while you’re in the shop.</p>
          </>
        )}
      </Panel>
    </>
  );
}
