import type { ReactNode } from "react";
import { CaretLeftIcon } from "@phosphor-icons/react/ssr";
import { AppLink } from "@/components/app-link";
import { Badge } from "@/components/card/stamp-card";
import { button } from "@/components/ui";
import type { CardDesign } from "@/lib/card-design";

/** The shop's own sign, which opens Settings. */
export const ToSettings = ({ design }: { design: CardDesign }) => (
  <AppLink href="/settings" aria-label="Settings" className="flex-none rounded-full shadow-[0_0_0_1px_rgb(25_26_23/0.08)]">
    <Badge design={design} className="size-11" />
  </AppLink>
);

/** The top of each tab. */
export function TabTitle({ children, aside, design }: { children: ReactNode; aside?: ReactNode; design: CardDesign }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="flex flex-wrap items-baseline gap-x-2.5">
        <h1 className="text-[28px] leading-[1.15] font-semibold tracking-[-0.025em]">{children}</h1>
        {aside}
      </div>
      <ToSettings design={design} />
    </div>
  );
}

export const Back = ({ href, children }: { href: string; children: ReactNode }) => (
  <AppLink href={href} className={`${button.quiet} -mb-2 -ml-2 gap-1 self-start px-2! text-muted!`}>
    <CaretLeftIcon aria-hidden="true" size={18} /> {children}
  </AppLink>
);

/** A number and what it counts. */
export const Figure = ({ n, children }: { n: number; children: ReactNode }) => (
  <div className="flex flex-col-reverse justify-end gap-0.5">
    <dt className="text-sm leading-snug text-muted">{children}</dt>
    <dd className="text-[26px] leading-[1.15] font-semibold tracking-[-0.02em] tabular-nums">{n.toLocaleString("en-GB")}</dd>
  </div>
);

/** Some regulars are overdue, and what to do about it. */
export function QuietNotice({ count }: { count: number }) {
  if (!count) return null;
  return (
    <section className="flex items-center gap-3 rounded-panel bg-quiet-tint py-3.5 pr-3.5 pl-[18px] text-quiet">
      <p className="flex-1 text-[15px] leading-snug">
        <strong className="block text-[17px] font-semibold">{count === 1 ? "1 has gone quiet" : `${count} have gone quiet`}</strong>
        Not stamped for longer than usual.
      </p>
      <AppLink href="/messages/new?to=quiet" className="inline-flex min-h-11 flex-none items-center rounded-xl bg-surface px-4 text-[15px] font-medium">
        Message
      </AppLink>
    </section>
  );
}
