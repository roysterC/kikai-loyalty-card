"use client";

import { useContext, useOptimistic, useTransition } from "react";
import { Example } from "@/components/app-link";
import { Switch } from "@/components/ui";
import { changeWeekly } from "./actions";

export function Weekly({ on: saved }: { on: boolean }) {
  const [on, setOn] = useOptimistic(saved);
  const example = useContext(Example);
  const [, start] = useTransition();
  return (
    <Switch
      aria-label="Monday email"
      on={on}
      onClick={() => {
        if (example) return example();
        start(async () => {
          setOn(!on);
          // If it fails the switch goes back to where it was.
          await changeWeekly(!on).catch(() => {});
        });
      }}
    />
  );
}
