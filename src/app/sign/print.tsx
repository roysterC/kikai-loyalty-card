"use client";

import { button } from "@/components/ui";

export const Print = () => (
  <button type="button" onClick={() => print()} className={button.primary}>
    Print or save as PDF
  </button>
);
