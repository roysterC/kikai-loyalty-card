import type { Metadata } from "next";
import { listCustomers } from "@/lib/customers";
import { myProgramme, requireBusiness } from "@/lib/session";
import { TabTitle } from "../title";
import { CustomerList } from "./customer-list";
import { rowsOf } from "./rows";

export const metadata: Metadata = { title: "Customers" };

export default async function Customers({ searchParams }: PageProps<"/customers">) {
  const [{ businessId }, { design, usualGapDays }, { show }] = await Promise.all([requireBusiness(), myProgramme(), searchParams]);
  const customers = await listCustomers(businessId, usualGapDays);
  return (
    <div className="flex flex-col gap-4 pt-(--tab-top) pb-(--tab-bottom)">
      <TabTitle design={design}>Customers</TabTitle>
      <CustomerList rows={rowsOf(customers, design.goal, new Date())} goal={design.goal} show={show === "quiet" || show === "ready" ? show : "all"} />
    </div>
  );
}
