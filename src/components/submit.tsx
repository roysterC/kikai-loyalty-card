"use client";

import type { ComponentProps, ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { button } from "./ui";

/** A form's button. Can't be pressed twice, and says what it's doing. */
export function Submit({ children, busy, look = "primary", className = "", ...props }: { children: ReactNode; busy: string; look?: keyof typeof button } & ComponentProps<"button">) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={`${button[look]} ${className}`} {...props}>
      {pending ? busy : children}
    </button>
  );
}
