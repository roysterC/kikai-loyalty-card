import type { Metadata } from "next";
import { isQuiet, listCustomers } from "@/lib/customers";
import { getReport } from "@/lib/reports";
import { listScanners } from "@/lib/scanners";
import { myProgramme, requireBusiness } from "@/lib/session";
import { HomeView, StartView } from "./view";

export const metadata: Metadata = { title: "Home" };

export default async function Home() {
  const [{ businessId }, { design, published, usualGapDays }] = await Promise.all([requireBusiness(), myProgramme()]);
  const now = new Date();
  const [customers, report] = await Promise.all([listCustomers(businessId, usualGapDays), getReport(businessId, now)]);
  if (!customers.length) return <StartView design={design} published={published} scanned={(await listScanners(businessId)).some((s) => !s.waiting)} />;
  return <HomeView design={design} report={report} now={now} quiet={customers.filter((c) => isQuiet(c, now)).length} ready={customers.filter((c) => c.count >= design.goal).length} />;
}
