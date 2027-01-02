import { CheckCircleIcon, CircleIcon } from "@phosphor-icons/react/ssr";
import type { ReactNode } from "react";
import { AppLink } from "@/components/app-link";
import { lettering } from "@/components/card/stamp-card";
import { button, Panel } from "@/components/ui";
import { FACES, type StampName } from "@/content/stamp-cards";
import { themeOf, type CardDesign } from "@/lib/card-design";
import { clock, midnight, onDay } from "@/lib/dates";
import type { Report } from "@/lib/reports";
import { Figure, QuietNotice, ToSettings } from "../title";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const some = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** The top of Home, in the shop's own colours, up to the edges of the phone. */
function Banner({ design, children }: { design: CardDesign; children: ReactNode }) {
  const theme = themeOf(design.colour);
  return (
    <section className="relative -mx-4 overflow-hidden rounded-b-[32px] px-4 pt-[calc(env(safe-area-inset-top)+20px)] pb-6 @3xl:mx-0 @3xl:rounded-[32px] @3xl:px-8 @3xl:pt-7" style={{ background: theme.body, color: theme.ink }}>
      <svg aria-hidden="true" viewBox="0 0 200 200" className="absolute -top-2 -right-6 size-60">
        <use href={`#stamp-${design.stamp}`} x="60" y="62" width="120" height="120" fill={theme.band} transform="rotate(14 120 122)" />
        <use href={`#stamp-${design.stamp}`} x="22" y="48" width="44" height="44" fill={theme.second} opacity="0.5" transform="rotate(-18 44 70)" />
      </svg>
      <div className="relative flex flex-col gap-[22px]">
        <div className="flex items-center gap-3">
          <ToSettings design={design} />
          <span className="min-w-0 truncate py-1" style={{ ...lettering(design), fontSize: 24 * FACES[design.face].scale }}>
            {design.name}
          </span>
        </div>
        {children}
      </div>
    </section>
  );
}

export type HomeData = { design: CardDesign; report: Report; quiet: number; ready: number; now: Date };

export function HomeView({ design, report, quiet, ready, now }: HomeData) {
  const theme = themeOf(design.colour);
  const { today, week, latest } = report;
  const weekday = week.findLastIndex((n) => n !== null);
  const also = [today.joined && some(today.joined, "new customer"), today.rewards && `${some(today.rewards, "reward")} given`].filter(Boolean).join(", ");
  return (
    <div className="pb-44 md:pb-16">
      <Banner design={design}>
        <div>
          <p>{DAYS[weekday]}</p>
          <h1 className="mt-0.5 flex items-baseline gap-2 font-semibold">
            <span className="text-[76px] leading-none tracking-[-0.035em] tabular-nums">{today.stamps}</span>
            <span className="text-[26px] leading-none tracking-[-0.02em]">{today.stamps === 1 ? "stamp" : "stamps"} today</span>
          </h1>
          <p className="mt-2 min-h-[1lh]">{also && `${also}.`}</p>
        </div>
        <div role="img" aria-label={`Stamps this week: ${week.flatMap((n, i) => (n === null ? [] : [`${DAYS[i]} ${n}${i === weekday ? " so far" : ""}`])).join(", ")}`} className="grid max-w-[440px] grid-cols-7 gap-1.5 text-[13px] font-medium">
          {week.map((n, i) => {
            const look = !n ? { boxShadow: `inset 0 0 0 1.5px ${theme.ink}`, opacity: n === null ? 0.45 : 0.75 } : i === weekday ? { background: theme.first, color: themeOf(theme.first as `#${string}`).ink } : { background: theme.ink, color: theme.body };
            return (
              <span key={DAYS[i]} className="flex flex-col items-center gap-[5px]">
                <span className={`grid size-11 place-items-center rounded-full font-semibold tabular-nums ${n && n > 99 ? "text-sm" : "text-[17px]"}`} style={look}>
                  {n || ""}
                </span>
                {DAYS[i][0]}
              </span>
            );
          })}
        </div>
      </Banner>

      <div className="flex flex-col gap-4 pt-4 @3xl:grid @3xl:grid-cols-2 @3xl:items-start">
        {quiet > 0 && (
          <div className="@3xl:col-span-2">
            <QuietNotice count={quiet} />
          </div>
        )}
        <Panel className="flex flex-col gap-4 p-[18px]">
          <h2 className="text-[17px] font-semibold">Last 30 days</h2>
          <dl className="grid grid-cols-2 gap-4">
            <Figure n={report.stamps}>{report.stamps === 1 ? "Stamp" : "Stamps"}</Figure>
            <Figure n={report.people.back}>Customers came back</Figure>
            <Figure n={report.people.joined}>New customers</Figure>
            <Figure n={ready}>Rewards ready to use</Figure>
          </dl>
        </Panel>
        {latest.length > 0 && (
          <Panel className="px-[18px] pt-[18px] pb-1.5">
            <h2 className="mb-1 text-[17px] font-semibold">Just stamped</h2>
            <ul className="divide-y divide-line">
              {latest.map((l) => (
                <li key={l.id}>
                  <AppLink href={`/customers/${l.customerId}`} className="flex items-start justify-between gap-3 py-3 -outline-offset-2!">
                    <span className="min-w-0">
                      <span className="block truncate font-medium">{l.name}</span>
                      <span className="text-sm text-muted">
                        {l.count >= design.goal ? "Card full" : `${l.count} of ${design.goal}`}
                        {l.isNew && ", new today"}
                      </span>
                    </span>
                    <span className="flex-none text-sm text-muted first-letter:uppercase">{midnight(l.at) === midnight(now) ? clock(l.at) : onDay(l.at, now)}</span>
                  </AppLink>
                </li>
              ))}
            </ul>
          </Panel>
        )}
      </div>
    </div>
  );
}

/** Home before there's anyone to show. */
export function StartView({ design, published, scanned }: { design: CardDesign; published: boolean; scanned: boolean }) {
  const steps = [
    { done: published, title: "Design your card", text: published ? "It’s open to customers." : "Finish it, then open it to customers.", href: "/card/change", link: published ? "Change it" : "Finish your card" },
    { done: false, title: "Print your counter sign", text: published ? "Customers point their camera at it to get their card." : "Ready once your card is open to customers.", href: published ? "/sign" : undefined, link: "See the sign" },
    { done: scanned, title: "Try a scan", text: scanned ? "This phone is set up." : "The first press of Scan a card sets up this phone." },
  ];
  const done = steps.filter((s) => s.done).length;
  const theme = themeOf(design.colour);
  return (
    <div className="pb-44 md:pb-16">
      <Banner design={design}>
        <h1 className="max-w-[270px] text-4xl leading-[1.05] font-semibold tracking-[-0.03em]">Get your first customer</h1>
        <div role="img" aria-label={`${done} of 3 steps done`} className="flex items-center gap-2.5 font-medium">
          {steps.map((_, i) => (
            <span key={i} className="grid size-13 place-items-center rounded-full" style={i < done ? { background: theme.ink, color: theme.body } : { boxShadow: `inset 0 0 0 1.5px ${theme.ink}`, opacity: 0.6 }}>
              <Stamp name={design.stamp} />
            </span>
          ))}
          <span className="ml-1.5">{done} of 3 done</span>
        </div>
      </Banner>
      <Panel className="mt-4 max-w-[600px] px-[18px]">
        <ol className="divide-y divide-line">
          {steps.map(({ done, title, text, href, link }) => {
            const Icon = done ? CheckCircleIcon : CircleIcon;
            return (
              <li key={title} className="flex gap-3.5 py-[18px]">
                <Icon aria-hidden="true" size={28} weight={done ? "fill" : "regular"} className={`flex-none ${done ? "text-good" : "text-field"}`} />
                <div className="flex flex-1 flex-col items-start gap-3">
                  <p className="text-[15px] leading-snug text-muted">
                    <strong className="block text-[17px] font-semibold text-ink">
                      {title}
                      {done && <span className="sr-only"> (done)</span>}
                    </strong>
                    {text}
                  </p>
                  {href && !done && (
                    <AppLink href={href} className={`${button.small} bg-sunken! inset-ring-0! hover:bg-line!`}>
                      {link}
                    </AppLink>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      </Panel>
    </div>
  );
}

const Stamp = ({ name }: { name: StampName }) => (
  <svg aria-hidden="true" width="28" height="28" fill="currentColor">
    <use href={`#stamp-${name}`} width="28" height="28" />
  </svg>
);
