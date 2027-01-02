"use client";

import { usePathname } from "next/navigation";
import { CardholderIcon, ChartBarIcon, ChatTextIcon, HouseIcon, ScanIcon, UsersIcon } from "@phosphor-icons/react";
import { AppLink } from "@/components/app-link";
import { Submit } from "@/components/submit";
import { button } from "@/components/ui";
import { scanHere } from "./settings/devices/actions";

const TABS = [
  { href: "/home", label: "Home", Icon: HouseIcon },
  { href: "/messages", label: "Messages", Icon: ChatTextIcon },
  { href: "/reports", label: "Reports", Icon: ChartBarIcon },
  { href: "/card", label: "Card", Icon: CardholderIcon },
  { href: "/customers", label: "Customers", Icon: UsersIcon },
];

/** Opens the scanner. The first press on a device sets it up. */
function ScanButton({ ready, className }: { ready: boolean; className: string }) {
  const inside = (
    <>
      <ScanIcon aria-hidden="true" size={22} /> Scan a card
    </>
  );
  return ready ? (
    <AppLink href="/scan" className={`${button.primary} ${className}`}>
      {inside}
    </AppLink>
  ) : (
    <form action={scanHere} className="contents">
      <Submit busy="Setting up…" className={className}>
        {inside}
      </Submit>
    </form>
  );
}

/** Along the bottom of a phone, where thumbs are. */
export function TabBar({ path, scanReady }: { path: string; scanReady: boolean }) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-10 flex flex-col gap-2.5 bg-linear-to-b from-paper/0 to-paper to-30% px-4 pt-6 pb-[calc(env(safe-area-inset-bottom)+12px)] *:pointer-events-auto">
      <ScanButton ready={scanReady} className="w-full" />
      <nav aria-label="Main" className="rounded-panel bg-surface p-1 shadow-[0_0_0_1px_var(--color-line),0_10px_24px_-14px_rgb(25_26_23/0.4)]">
        <ul className="grid grid-cols-5">
          {TABS.map(({ href, label, Icon }) => {
            const here = path.startsWith(href);
            return (
              <li key={href}>
                <AppLink href={href} aria-current={here ? "page" : undefined} className={`flex h-13 flex-col items-center justify-center gap-[3px] rounded-2xl text-xs font-medium -outline-offset-2! ${here ? "bg-sunken text-ink" : "text-muted hover:text-ink"}`}>
                  <Icon aria-hidden="true" size={23} weight={here ? "fill" : "regular"} />
                  {label}
                </AppLink>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}

/** Screens with one thing to do and their own way back. */
const ALONE = ["/settings", "/card/change", "/messages/new"];

export function PhoneBar({ scanReady }: { scanReady: boolean }) {
  const path = usePathname();
  return ALONE.some((p) => path.startsWith(p)) ? null : <TabBar path={path} scanReady={scanReady} />;
}

/** Across the top of a computer. */
export function TopBar({ scanReady }: { scanReady: boolean }) {
  const path = usePathname();
  return (
    <div className="flex items-center gap-4">
      <nav aria-label="Main">
        <ul className="flex gap-1">
          {TABS.map(({ href, label }) => {
            const here = path.startsWith(href);
            return (
              <li key={href}>
                <AppLink href={href} aria-current={here ? "page" : undefined} className={`flex min-h-11 items-center rounded-control px-3.5 text-[15px] font-medium ${here ? "bg-sunken text-ink" : "text-muted hover:text-ink"}`}>
                  {label}
                </AppLink>
              </li>
            );
          })}
        </ul>
      </nav>
      <ScanButton ready={scanReady} className="min-h-11! px-4! text-[15px]!" />
    </div>
  );
}
