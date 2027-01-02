import type { Metadata } from "next";
import { isQuiet, listCustomers, type Customer } from "@/lib/customers";
import { onDay } from "@/lib/dates";
import { myProgramme, requireBusiness } from "@/lib/session";
import { TabTitle } from "../title";
import { CustomerList, type Row } from "./customer-list";

export const metadata: Metadata = { title: "Customers" };

export default async function Customers({ searchParams }: PageProps<"/customers">) {
  const [{ businessId }, { design, usualGapDays }, { show }] = await Promise.all([requireBusiness(), myProgramme(), searchParams]);
  const customers = await listCustomers(businessId, usualGapDays);
  return (
    <div className="flex flex-col gap-4 pt-[calc(env(safe-area-inset-top)+20px)] pb-44 md:pt-0 md:pb-16">
      <TabTitle design={design}>Customers</TabTitle>
      <CustomerList rows={rowsOf(customers, design.goal, new Date())} goal={design.goal} show={show === "quiet" || show === "ready" ? show : "all"} />
    </div>
  );
}

function rowsOf(customers: Customer[], goal: number, now: Date): Row[] {
  // The quietest first: they're the ones to do something about.
  const late = (c: Customer) => (isQuiet(c, now) ? now.getTime() - c.quietFrom!.getTime() : -1);
  return customers
    .map((c) => ({ c, late: late(c) }))
    .sort((a, b) => b.late - a.late || (b.c.lastStamp ?? b.c.joined).getTime() - (a.c.lastStamp ?? a.c.joined).getTime())
    .map(({ c, late }) => ({
      id: c.id, name: c.name, email: c.email,
      count: Math.min(c.count, goal),
      ready: c.count >= goal,
      quiet: late >= 0,
      last: c.lastStamp ? `Stamped ${onDay(c.lastStamp, now)}` : `Joined ${onDay(c.joined, now)}`,
    }));
}
