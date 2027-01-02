"use client";

import { useOptimistic, useTransition } from "react";
import { Switch } from "@/components/ui";
import { changeWeekly } from "./actions";

export function Weekly({ on: saved }: { on: boolean }) {
  const [on, setOn] = useOptimistic(saved);
  const [, start] = useTransition();
  return (
    <Switch
      aria-label="Monday email"
      on={on}
      onClick={() =>
        start(async () => {
          setOn(!on);
          // If it fails the switch goes back to where it was.
          await changeWeekly(!on).catch(() => {});
        })
      }
    />
  );
}
