import type { Metadata } from "next";
import { currentScanner } from "@/lib/scanner-session";
import { listScanners } from "@/lib/scanners";
import { myProgramme, requireBusiness } from "@/lib/session";
import { SettingsView } from "./view";

export const metadata: Metadata = { title: "Settings" };

export default async function Settings() {
  const { businessId, email } = await requireBusiness();
  const [programme, scanners, here] = await Promise.all([myProgramme(), listScanners(businessId), currentScanner()]);
  return <SettingsView programme={programme} email={email} scanners={scanners} hereId={here?.id} />;
}
