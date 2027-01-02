"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/** A card designed on our website, which arrives after the # as #card= so it never reaches a server's logs. Takes it out of the address. */
export function cardInAddress(): string | null {
  if (!location.hash.startsWith("#card=")) return null;
  const card = location.hash.slice(6);
  history.replaceState(null, "", location.pathname);
  return decodeURIComponent(card);
}

/**
 * Something being changed, which waits in this tab until it's saved, so
 * looking at another page doesn't lose it. `read` checks what comes back.
 * A card from our website opens here, straight from the address or as left by
 * the sign-in page, which has to last longer: the link it emails opens a new tab.
 */
export function useKept<T>(key: string, first: T, read: (found: unknown) => T | null) {
  const [value, setValue] = useState(first);
  const latest = useRef(first);
  const waiting = useRef<ReturnType<typeof setTimeout>>(undefined);

  const set = useCallback((next: T) => {
    latest.current = next;
    setValue(next);
  }, []);

  useEffect(() => {
    const open = () => {
      try {
        const found = cardInAddress() ?? sessionStorage.getItem(key) ?? localStorage.getItem(key);
        const next = found && read(JSON.parse(found));
        if (next) set(next);
      } catch {}
    };
    const frame = requestAnimationFrame(open);
    window.addEventListener("hashchange", open);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("hashchange", open);
    };
  }, [key, read, set]);

  return {
    value,
    set,
    /** Works from the latest value, which may be newer than the one on screen. */
    change(make: (now: T) => T) {
      set(make(latest.current));
      // Not at every step of a drag: pictures make it long.
      clearTimeout(waiting.current);
      waiting.current = setTimeout(() => {
        try {
          sessionStorage.setItem(key, JSON.stringify(latest.current));
        } catch {}
      }, 250);
    },
    forget() {
      clearTimeout(waiting.current);
      try {
        sessionStorage.removeItem(key);
        localStorage.removeItem(key);
      } catch {}
    },
  };
}
