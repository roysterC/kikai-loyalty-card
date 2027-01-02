import type { ReactNode } from "react";
import { Submit } from "@/components/submit";
import { Chip, Panel } from "@/components/ui";
import type { StampName } from "@/content/stamp-cards";
import type { CardDesign } from "@/lib/card-design";
import { isQuiet, type CustomerDetail, type Entry } from "@/lib/customers";
import { dateAndTime, every, longDate } from "@/lib/dates";
import { Back } from "../../title";
import { undoEntry } from "./actions";
import { ByHand } from "./by-hand";
import { Remove } from "./remove";

export function CustomerView({ customer, design, now, cantUndo = false }: { customer: CustomerDetail; design: CardDesign; now: Date; cantUndo?: boolean }) {
  const { goal } = design;
  const count = Math.min(customer.count, goal);
  const full = count === goal;
  return (
    <div className="flex flex-col gap-4 pt-(--page-top) pb-(--tab-bottom)">
      <Back href="/customers">Customers</Back>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[32px] leading-[1.15] font-semibold tracking-[-0.025em] wrap-anywhere">{customer.name}</h1>
        {full ? <Chip tone="good">Reward ready</Chip> : isQuiet(customer, now) && <Chip tone="quiet">Gone quiet</Chip>}
      </div>

      <div className="grid grid-cols-1 items-start gap-4 @3xl:grid-cols-[minmax(0,1fr)_340px]">
        <Panel className="flex flex-col gap-4 p-[18px]">
          <p className="text-[17px] font-semibold">
            {count} of {goal} stamps
          </p>
          <div aria-hidden="true" className="grid max-w-[520px] grid-cols-[repeat(auto-fill,minmax(42px,1fr))] gap-2">
            {Array.from({ length: goal }, (_, i) => (
              <Dot key={i} on={i < count} icon={i === goal - 1 ? "gift" : design.stamp} />
            ))}
          </div>
          <ByHand key={customer.history.length} customerId={customer.id} reward={full ? design.reward || "Your reward" : null} />
          {cantUndo && (
            <p role="alert" className="text-alert">
              That can’t be undone now. If the stamp went towards a reward, undo the reward first.
            </p>
          )}
        </Panel>

        <Panel className="px-[18px] py-1.5 @3xl:row-span-2">
          <dl className="divide-y divide-line text-[15px]">
            <Fact label="Email">{customer.email}</Fact>
            <Fact label="Joined">{longDate(customer.joined)}</Fact>
            {customer.usualGap !== null && <Fact label="Usually in">About every {every(customer.usualGap)}</Fact>}
            <Fact label="Offers">{customer.googleOffers ? "Yes, by email and in Google Wallet" : customer.offers ? "Yes, by email" : "No"}</Fact>
          </dl>
        </Panel>

        <section aria-labelledby="history" className="flex flex-col gap-2.5">
          <h2 id="history" className="mt-1 text-[17px] font-semibold">
            History
          </h2>
          {customer.history.length ? (
            <Panel className="px-[18px] py-0.5">
              <ul className="divide-y divide-line">
                {customer.history.map((e) => (
                  <li key={e.id} className="flex min-h-16 items-center justify-between gap-3 py-2">
                    <span className="min-w-0">
                      <span className={`block font-medium wrap-anywhere ${e.undone ? "text-muted line-through" : ""}`}>{title(e)}</span>
                      <span className="block text-sm text-muted wrap-anywhere">
                        {dateAndTime(e.at)} · {e.scanner ?? "By hand"}
                        {e.note && ` · ${e.note}`}
                      </span>
                    </span>
                    {e.kind !== "undo" && !e.undone && (
                      <form action={undoEntry.bind(null, customer.id, e.id)}>
                        <Submit look="quiet" busy="Undoing…" className="-mr-3 text-[15px] text-muted!" aria-label={`Undo ${title(e).toLowerCase()} from ${dateAndTime(e.at)}`}>
                          Undo
                        </Submit>
                      </form>
                    )}
                  </li>
                ))}
              </ul>
            </Panel>
          ) : (
            <p className="text-muted">No stamps yet.</p>
          )}
        </section>
        <div className="@3xl:col-start-1">
          <Remove customerId={customer.id} name={customer.name} />
        </div>
      </div>
    </div>
  );
}

const title = (e: Entry) => (e.kind === "stamp" ? "Stamp" : e.kind === "reward" ? `Reward: ${e.reward}` : e.amount < 0 ? "Stamp undone" : "Reward undone");

const Dot = ({ on, icon }: { on: boolean; icon: StampName | "gift" }) => (
  <span className={`grid aspect-square place-items-center rounded-full ${on ? "bg-ink text-white" : "text-field inset-ring-[1.5px] inset-ring-field/60"}`}>
    <svg width="22" height="22" fill="currentColor">
      <use href={`#stamp-${icon}`} width="22" height="22" />
    </svg>
  </span>
);

const Fact = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="flex justify-between gap-4 py-3">
    <dt className="flex-none text-muted">{label}</dt>
    <dd className="text-right wrap-anywhere">{children}</dd>
  </div>
);
