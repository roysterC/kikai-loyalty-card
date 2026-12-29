"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Looks again every few seconds, so the list changes by itself once the other phone is ready. */
export function Watch() {
  const router = useRouter();
  useEffect(() => {
    const timer = setInterval(() => document.visibilityState === "visible" && router.refresh(), 3000);
    return () => clearInterval(timer);
  }, [router]);
  return null;
}
