import type { Metadata } from "next";
import { isQuiet, listCustomers } from "@/lib/customers";
import { DAY } from "@/lib/dates";
import { DAYS_AHEAD } from "@/lib/message-text";
import { ukToday } from "@/lib/messages";
import { myProgramme, requireBusiness } from "@/lib/session";
import { google } from "@/lib/wallet/google";
import { Back } from "../../title";
import { Compose } from "./compose";

export const metadata: Metadata = { title: "Write a message" };
/** Sending carries on after the page has answered. */
export const maxDuration = 300;

export default async function NewMessage({ searchParams }: PageProps<"/messages/new">) {
  const [{ businessId }, { usualGapDays }, { to }] = await Promise.all([requireBusiness(), myProgramme(), searchParams]);
  const customers = await listCustomers(businessId, usualGapDays);
  const agreed = customers.filter((c) => c.offers);
  const one = customers.find((c) => c.id === to);
  const quiet = agreed.filter((c) => isQuiet(c));
  const inGoogle = (list: typeof agreed) => (google() ? list.filter((c) => c.googleOffers).length : 0);
  const day = (n: number) => new Date(Date.parse(ukToday()) + n * DAY).toISOString().slice(0, 10);
  return (
    <div className="flex max-w-[600px] flex-col gap-4 pt-(--page-top) pb-12">
      <Back href={one ? `/customers/${one.id}` : "/messages"}>{one ? one.name : "Messages"}</Back>
      <h1 className="text-[32px] leading-[1.15] font-semibold tracking-[-0.025em] wrap-anywhere">{one ? `Message ${one.name}` : "Write a message"}</h1>
      {one && !one.offers ? (
        <p className="text-muted">{one.name} hasn’t said yes to offers, so you can’t send them one. They can say yes on their card at any time.</p>
      ) : !agreed.length ? (
        <p className="text-muted">Nobody has said yes to offers yet. Customers are asked when they get their card, and can say yes on it at any time.</p>
      ) : (
        <Compose
          one={one ? { id: one.id, name: one.name } : null}
          first={to === "quiet" ? "quiet" : "everyone"}
          counts={{ all: customers.length, everyone: agreed.length, quiet: quiet.length }}
          inGoogle={{ everyone: inGoogle(one ? [one] : agreed), quiet: inGoogle(quiet) }}
          days={{ first: day(1), last: day(DAYS_AHEAD) }}
        />
      )}
    </div>
  );
}
