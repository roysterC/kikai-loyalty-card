"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CardholderIcon, GearSixIcon, ScanIcon, UsersIcon } from "@phosphor-icons/react";

const PAGES = [
  { href: "/", label: "Customers", Icon: UsersIcon },
  { href: "/card", label: "Card", Icon: CardholderIcon },
  { href: "/scanner", label: "Scanner", Icon: ScanIcon },
  { href: "/settings", label: "Settings", Icon: GearSixIcon },
];

/** Across the top on a computer, along the bottom on a phone, where thumbs are. */
export function Nav() {
  const path = usePathname();
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] md:static md:border-0 md:pb-0">
      <ul className="mx-auto flex max-w-[480px] md:-mr-3.5 md:gap-1">
        {PAGES.map(({ href, label, Icon }) => {
          const here = href === "/" ? path === "/" || path.startsWith("/customers") : path.startsWith(href);
          return (
            <li key={href} className="flex-1">
              <Link
                href={href}
                aria-current={here ? "page" : undefined}
                className={`flex min-h-16 flex-col items-center justify-center gap-1 text-[13px] font-medium -outline-offset-2! md:min-h-11 md:flex-row md:rounded-control md:px-3.5 md:text-[15px] ${here ? "text-ink md:bg-sunken" : "text-muted hover:text-ink"}`}
              >
                <Icon aria-hidden="true" size={24} weight={here ? "fill" : "regular"} className="md:hidden" />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
