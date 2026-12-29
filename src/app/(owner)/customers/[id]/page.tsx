import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CaretLeftIcon } from "@phosphor-icons/react/ssr";
import { Submit } from "@/components/submit";
import { button, Chip, Panel, Title } from "@/components/ui";
import { getCustomer, type Entry } from "@/lib/customers";
import { dateAndTime, every, longDate } from "@/lib/dates";
import { getProgramme } from "@/lib/programmes";
import { requireBusiness } from "@/lib/session";
import { isUuid } from "@/lib/text";
import { undoEntry } from "./actions";
import { ByHand } from "./by-hand";
import { Remove } from "./remove";

export const metadata: Metadata = { title: "Customer" };

export default async function CustomerPage({ params, searchParams }: PageProps<"/customers/[id]">) {
  const [{ businessId }, { id }, { problem }] = await Promise.all([requireBusiness(), params, searchParams]);
  const [customer, { design }] = await Promise.all([isUuid(id) ? getCustomer(businessId, id) : null, getProgramme(businessId)]);
  if (!customer) notFound();
  const { goal } = design;
  const count = Math.min(customer.count, goal);

  return (
    <>
      <Link href="/" className={`${button.quiet} -mb-3 -ml-3.5 gap-1 self-start text-muted`}>
        <CaretLeftIcon aria-hidden="true" size={18} /> Customers
      </Link>
      <Title aside={count === goal && <Chip tone="good">Reward ready</Chip>}>{customer.name}</Title>

      <div className="grid items-start gap-6 md:grid-cols-[1fr_320px]">
        <Panel className="flex flex-col gap-5 p-5 sm:p-6">
          <div className="flex flex-col gap-3">
            <p className="text-[17px] font-medium">
              {count} of {goal} stamps
            </p>
            <div aria-hidden="true" className="flex gap-1.5">
              {Array.from({ length: goal }, (_, i) => (
                <span key={i} className={`h-2.5 max-w-12 flex-1 rounded-full ${i < count ? "bg-ink" : "bg-line"}`} />
              ))}
            </div>
          </div>
          <ByHand key={customer.history.length} customerId={customer.id} reward={count === goal ? design.reward || "Your reward" : null} />
          {problem === "undo" && (
            <p role="alert" className="text-alert">
              That can’t be undone now. If the stamp went towards a reward, undo the reward first.
            </p>
          )}
        </Panel>

        <Panel className="flex flex-col gap-4 p-5 sm:p-6 md:row-span-2">
          <dl className="flex flex-col gap-4 text-[15px]">
            <Fact label="Email">{customer.email}</Fact>
            <Fact label="Joined">{longDate(customer.joined)}</Fact>
            {customer.usualGap !== null && <Fact label="Usually in">About every {every(customer.usualGap)}</Fact>}
            <Fact label="Offers by email">{customer.offers ? "Yes, they’ve agreed" : "No"}</Fact>
          </dl>
          <Remove customerId={customer.id} name={customer.name} />
        </Panel>

        <section aria-labelledby="history" className="flex flex-col gap-3">
          <h2 id="history" className="text-xl font-semibold tracking-[-0.015em]">
            History
          </h2>
          {customer.history.length ? (
            <Panel>
              <ul className="divide-y divide-line">
                {customer.history.map((e) => (
                  <li key={e.id} className="flex min-h-16 items-center justify-between gap-4 px-5 py-2.5">
                    <span className="min-w-0">
                      <span className={`block wrap-anywhere ${e.undone ? "text-muted line-through" : ""}`}>{title(e)}</span>
                      <span className="block text-sm text-muted wrap-anywhere">
                        {dateAndTime(e.at)} · {e.scanner ?? "By hand"}
                        {e.note && ` · ${e.note}`}
                      </span>
                    </span>
                    {e.kind !== "undo" && !e.undone && (
                      <form action={undoEntry.bind(null, customer.id, e.id)}>
                        <Submit look="quiet" busy="Undoing…" className="-mr-2 text-muted!" aria-label={`Undo ${title(e).toLowerCase()} from ${dateAndTime(e.at)}`}>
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
      </div>
    </>
  );
}

const title = (e: Entry) => (e.kind === "stamp" ? "Stamp" : e.kind === "reward" ? `Reward: ${e.reward}` : e.amount < 0 ? "Stamp undone" : "Reward undone");

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="wrap-anywhere">{children}</dd>
    </div>
  );
}
