import type { Metadata } from "next";
import { listCustomers } from "@/lib/customers";
import { DAY, midnight } from "@/lib/dates";
import { WINDOW } from "@/lib/reports";
import { myProgramme, requireBusiness } from "@/lib/session";
import { appUrl } from "@/lib/urls";
import { FromSite } from "./from-site";
import { CardView } from "./view";

export const metadata: Metadata = { title: "Your card" };

export default async function CardPage() {
  const [{ businessId }, { design, published, joinCode, usualGapDays }] = await Promise.all([requireBusiness(), myProgramme()]);
  const customers = await listCustomers(businessId, usualGapDays);
  const since = midnight(new Date()) - (WINDOW - 1) * DAY;
  return (
    <>
      <FromSite />
      <CardView
        design={design}
        published={published}
        link={appUrl(`/j/${joinCode}`)}
        have={customers.length}
        used={customers.filter((c) => c.lastStamp && midnight(c.lastStamp) >= since).length}
        full={customers.filter((c) => c.count >= design.goal).length}
      />
    </>
  );
}
