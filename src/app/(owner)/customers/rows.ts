import { isQuiet, type Customer } from "@/lib/customers";
import { onDay } from "@/lib/dates";
import type { Row } from "./customer-list";

/** What the list shows for each customer, in order. */
export function rowsOf(customers: Customer[], goal: number, now: Date): Row[] {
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
