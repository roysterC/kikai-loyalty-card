"use client";

import { useContext, useState } from "react";
import { CheckIcon, ShareNetworkIcon } from "@phosphor-icons/react";
import { Example } from "@/components/app-link";
import { round } from "./round";

/** The phone's own way to send a link, or a copy of it where there isn't one. */
export function Share({ link, name }: { link: string; name: string }) {
  const [copied, setCopied] = useState(false);
  const example = useContext(Example);
  async function share() {
    if (example) return example();
    try {
      if (navigator.share) return await navigator.share({ title: `${name} stamp card`, url: link });
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // They closed it, or the browser said no.
    }
  }
  return (
    <button type="button" onClick={share} className={round.button}>
      <span className={round.picture}>{copied ? <CheckIcon aria-hidden="true" size={23} /> : <ShareNetworkIcon aria-hidden="true" size={23} />}</span>
      <span role="status">{copied ? "Link copied" : "Share"}</span>
    </button>
  );
}
