"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { StampCard } from "@/components/card/stamp-card";
import { midSentence, type CardDesign } from "@/lib/card-design";

/** Often while they're likely to be at the till, then less, for a page left open. */
const OFTEN = 2500;
const SELDOM = 20_000;
const AT_THE_TILL = 3 * 60_000;

/** The card, which changes by itself when it's stamped. */
export function LiveCard({ pageKey, design, count: first, name, code }: { pageKey: string; design: CardDesign; count: number; name: string; code: string }) {
  const router = useRouter();
  const [count, setCount] = useState(first);
  const [news, setNews] = useState<"stamped" | "rewarded" | "">("");
  const known = useRef(first);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    let running = true;
    let opened = Date.now();
    async function check() {
      try {
        const res = await fetch(`/api/card/${pageKey}`, { cache: "no-store" });
        if (res.status === 404) return router.refresh();
        const { count: now } = (await res.json()) as { count: number };
        if (running && now !== known.current) {
          setNews(now > known.current ? "stamped" : known.current - now >= design.goal ? "rewarded" : "");
          known.current = now;
          setCount(now);
          navigator.vibrate?.(80);
        }
      } catch {
        // No signal. The code still works, and the next check may get through.
      }
      if (running && document.visibilityState === "visible") timer = setTimeout(check, Date.now() - opened < AT_THE_TILL ? OFTEN : SELDOM);
    }
    const back = () => {
      clearTimeout(timer);
      if (document.visibilityState !== "visible") return;
      opened = Date.now();
      check();
    };
    timer = setTimeout(check, OFTEN);
    document.addEventListener("visibilitychange", back);
    return () => {
      running = false;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", back);
    };
  }, [pageKey, design.goal, router]);

  const left = design.goal - count;
  return (
    <>
      <h1 className="sr-only">Your {design.name} stamp card</h1>
      <StampCard design={design} filled={count} customer={name} code={code} landing={news === "stamped"} />
      <p className="sr-only">
        {Math.min(count, design.goal)} of {design.goal} stamps.
      </p>
      <p role="status" className="text-center text-lg leading-snug">
        {news === "stamped" ? (
          <b key={count} className="block animate-arrive font-medium">
            {left > 0 ? `Stamped! ${left} more to go.` : `Stamped, and your card is full. Show it to get ${midSentence(design.reward)}.`}
          </b>
        ) : news === "rewarded" ? (
          <b className="block animate-arrive font-medium">Enjoy it! Your next card has started.</b>
        ) : left > 0 ? (
          "Hold this up to the camera at the till."
        ) : (
          `Your card is full. Show it at the till to get ${midSentence(design.reward)}.`
        )}
      </p>
    </>
  );
}
