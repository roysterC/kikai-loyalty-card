"use client";

import { Alone, button } from "@/components/ui";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <Alone>
      <h1 className="text-[28px] leading-tight font-semibold tracking-[-0.025em]">Something went wrong</h1>
      <p className="text-muted">It’s our side, not yours. Nothing you’ve saved is lost.</p>
      <button type="button" onClick={reset} className={button.primary}>
        Try again
      </button>
    </Alone>
  );
}
