import type { Metadata } from "next";
import Link from "next/link";
import { CaretRightIcon, CheckCircleIcon, CircleIcon } from "@phosphor-icons/react/ssr";
import { Panel, Title } from "@/components/ui";
import { listCustomers } from "@/lib/customers";
import { ago } from "@/lib/dates";
import { getProgramme } from "@/lib/programmes";
import { listScanners } from "@/lib/scanners";
import { requireBusiness } from "@/lib/session";
import { CustomerList, type Row } from "./customer-list";

export const metadata: Metadata = { title: "Customers" };

export default async function Customers({ searchParams }: PageProps<"/">) {
  const { businessId } = await requireBusiness();
  const [programme, scanners, { show }] = await Promise.all([getProgramme(businessId), listScanners(businessId), searchParams]);
  const customers = await listCustomers(businessId, programme.usualGapDays);
  const now = new Date();

  if (!customers.length)
    return (
      <>
        <Title>Get your first customer</Title>
        <Panel>
          <ol className="divide-y divide-line">
            <Step done={programme.published} href="/card" title="Design your card" text="Pick your colours, stamp and reward, then open it to customers." />
            <Step done={scanners.some((s) => !s.waiting)} href="/scanner" title="Set up a scanner" text="Any phone or tablet with a camera. Leave it by the till." />
            <Step done={false} href={programme.published ? "/sign" : undefined} title="Print your counter sign" text={programme.published ? "Customers point their camera at it to get their card." : "Ready once your card is open to customers."} />
          </ol>
        </Panel>
        <p className="text-muted">Everyone who gets a card will be listed here.</p>
      </>
    );

  // The quietest first: they're the ones to do something about.
  const overdue = (c: (typeof customers)[number]) => (c.quietFrom && c.quietFrom <= now ? now.getTime() - c.quietFrom.getTime() : -1);
  const rows: Row[] = customers
    .map((c) => ({ c, late: overdue(c) }))
    .sort((a, b) => b.late - a.late || (b.c.lastStamp ?? b.c.joined).getTime() - (a.c.lastStamp ?? a.c.joined).getTime())
    .map(({ c, late }) => ({
      id: c.id, name: c.name, email: c.email,
      count: Math.min(c.count, programme.design.goal),
      ready: c.count >= programme.design.goal,
      quiet: late >= 0,
      last: c.lastStamp ? `Stamped ${ago(c.lastStamp, now)}` : `Joined ${ago(c.joined, now)}`,
    }));

  return <CustomerList rows={rows} goal={programme.design.goal} show={show === "quiet" || show === "ready" ? show : "all"} />;
}

function Step({ done, href, title, text }: { done: boolean; href?: string; title: string; text: string }) {
  const Icon = done ? CheckCircleIcon : CircleIcon;
  const body = (
    <>
      <Icon aria-hidden="true" size={26} weight={done ? "fill" : "regular"} className={`flex-none ${done ? "text-good" : "text-field"}`} />
      <span className="flex flex-1 flex-col gap-0.5">
        <span className="text-[17px] font-medium">
          {title}
          {done && <span className="sr-only"> (done)</span>}
        </span>
        <span className="text-muted">{text}</span>
      </span>
      {href && <CaretRightIcon aria-hidden="true" size={18} className="flex-none self-center text-field" />}
    </>
  );
  const look = "flex items-start gap-4 px-5 py-5 sm:px-6";
  return <li className="group">{href ? <Link href={href} className={`${look} -outline-offset-2! hover:bg-sunken/60 group-first:rounded-t-panel group-last:rounded-b-panel`}>{body}</Link> : <div className={`${look} opacity-70`}>{body}</div>}</li>;
}
