"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Something being changed, which waits in this tab until it's saved, so
 * looking at another page doesn't lose it. `read` checks what comes back.
 * A card designed on our website arrives after the # as #card=, so it never
 * reaches a server's logs.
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
        const fromSite = location.hash.startsWith("#card=") ? decodeURIComponent(location.hash.slice(6)) : null;
        if (fromSite) history.replaceState(null, "", location.pathname);
        const found = fromSite ?? sessionStorage.getItem(key);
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
      } catch {}
    },
  };
}
