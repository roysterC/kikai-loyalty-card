import { Panel } from "@/components/ui";
import type { CardDesign } from "@/lib/card-design";
import { busiest, type Report } from "@/lib/reports";
import { Figure, TabTitle } from "../title";

const day = (at: number) => new Date(at).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

export function ReportsView({ design, report, quiet }: { design: CardDesign; report: Report; quiet: number }) {
  const { days, stamps, before, rewards, people } = report;
  const most = Math.max(1, ...days.map((d) => d.stamps));
  const top = days.find((d) => d.stamps === most);
  const week = busiest(days);
  const change = before === null ? "" : stamps === before ? "The same as the 30 days before" : `${Math.abs(stamps - before)} ${stamps > before ? "more" : "fewer"} than the 30 days before`;
  return (
    <div className="flex flex-col gap-4 pt-[calc(env(safe-area-inset-top)+20px)] pb-44 md:pt-0 md:pb-16">
      <TabTitle design={design} aside={<span className="text-[15px] text-muted">Last 30 days</span>}>
        Reports
      </TabTitle>
      <Panel className="p-[18px]">
        <h2 className="text-[15px] text-muted">Stamps given</h2>
        <p className="mt-0.5 flex flex-wrap items-baseline gap-x-2.5 text-[15px]">
          <span className="text-[44px] leading-[1.1] font-semibold tracking-[-0.03em] tabular-nums">{stamps.toLocaleString("en-GB")}</span>
          {change}
        </p>
        <div role="img" aria-label={stamps ? `Stamps each day for 30 days. The most was ${most}, on ${day(top!.at)}.` : "No stamps in the last 30 days."} className="mt-5 flex h-[132px] items-end gap-[3px] border-b border-line">
          {days.map((d, i) => (
            <span key={d.at} title={`${day(d.at)}: ${d.stamps}`} className="group flex h-full flex-1 items-end">
              <span className={`w-full rounded-t-[3px] ${i === days.length - 1 ? "bg-field" : "bg-ink group-hover:bg-ink-hover"}`} style={{ height: d.stamps ? `max(3px, ${(d.stamps / most) * 100}%)` : 0 }} />
            </span>
          ))}
        </div>
        <div aria-hidden="true" className="mt-2 flex justify-between text-[13px] text-muted">
          <span>{day(days[0].at)}</span>
          <span>{day(days[14].at)}</span>
          <span>Today</span>
        </div>
        {week && (
          <p className="mt-3.5 border-t border-line pt-3.5 text-[15px]">
            <strong className="font-semibold">{week.most} is your busiest day.</strong> {week.least} is the quietest you’re open.
          </p>
        )}
      </Panel>

      <div className="grid grid-cols-1 gap-4 @3xl:grid-cols-2">
        <Panel className="flex flex-col gap-3 p-[18px]">
          <h2 className="text-[17px] font-semibold">
            {people.all === 1 ? "1 person was" : `${people.all.toLocaleString("en-GB")} people were`} stamped
          </h2>
          {people.all > 0 && (
            <div aria-hidden="true" className="flex h-5 gap-[3px] overflow-hidden rounded-md">
              {people.back > 0 && <span className="rounded-[2px] bg-ink" style={{ flex: people.back }} />}
              {people.joined > 0 && <span className="rounded-[2px] bg-field/50" style={{ flex: people.joined }} />}
            </div>
          )}
          <p className="flex justify-between text-[15px]">
            <span>
              <strong className="font-semibold tabular-nums">{people.back}</strong> came back
            </span>
            <span>
              <strong className="font-semibold tabular-nums">{people.joined}</strong> new
            </span>
          </p>
        </Panel>
        <Panel className="p-[18px]">
          <dl className="grid grid-cols-2 gap-4">
            <Figure n={rewards}>{rewards === 1 ? "Reward given" : "Rewards given"}</Figure>
            <Figure n={quiet}>Gone quiet</Figure>
          </dl>
        </Panel>
      </div>
    </div>
  );
}
