"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** A card designed on our website arrives here after the #. It opens where it can be changed and saved. */
export function FromSite() {
  const router = useRouter();
  useEffect(() => {
    if (location.hash.startsWith("#card=")) router.replace(`/card/change${location.hash}`);
  }, [router]);
  return null;
}
