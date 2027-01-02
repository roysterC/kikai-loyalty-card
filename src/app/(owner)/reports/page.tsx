import type { Metadata } from "next";
import { isQuiet, listCustomers } from "@/lib/customers";
import { getReport } from "@/lib/reports";
import { myProgramme, requireBusiness } from "@/lib/session";
import { ReportsView } from "./view";

export const metadata: Metadata = { title: "Reports" };

export default async function Reports() {
  const [{ businessId }, { design, usualGapDays }] = await Promise.all([requireBusiness(), myProgramme()]);
  const now = new Date();
  const [report, customers] = await Promise.all([getReport(businessId, now), listCustomers(businessId, usualGapDays)]);
  return <ReportsView design={design} report={report} quiet={customers.filter((c) => isQuiet(c, now)).length} />;
}
