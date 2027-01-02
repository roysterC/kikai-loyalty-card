"use client";

import Link from "next/link";
import { createContext, useContext, type ComponentProps } from "react";

/**
 * Set around the example screens on the product page, where links are caught
 * and nothing is fetched or saved. Call it in place of saving, to say so.
 */
export const Example = createContext<(() => void) | null>(null);

/** A link between the owner's screens. */
export function AppLink(props: ComponentProps<typeof Link>) {
  return <Link {...props} prefetch={useContext(Example) ? false : undefined} />;
}
