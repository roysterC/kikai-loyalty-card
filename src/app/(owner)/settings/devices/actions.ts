"use server";

import { refresh } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { setScanner } from "@/lib/scanner-session";
import { addThisPhone, linkForPhone, switchOff } from "@/lib/scanners";
import { requireBusiness } from "@/lib/session";
import { isUuid, line } from "@/lib/text";

export async function scanHere() {
  const { businessId } = await requireBusiness();
  await setScanner(await addThisPhone(businessId, deviceName((await headers()).get("user-agent") ?? "")));
  redirect("/scan");
}

export async function addAnother(form: FormData) {
  const { businessId } = await requireBusiness();
  const link = await linkForPhone(businessId, line(form.get("name"), 30) || "Scanner");
  redirect(`/settings/devices?link=${link}`);
}

export async function turnOff(scannerId: string) {
  const { businessId } = await requireBusiness();
  if (isUuid(scannerId)) await switchOff(businessId, scannerId);
  refresh();
}

/** Good enough to tell two phones apart in a list. An iPad says it's a Mac. */
function deviceName(userAgent: string): string {
  const [, name] = [["iPhone", "iPhone"], ["Android.*Mobile", "Android phone"], ["Android", "Android tablet"], ["iPad|Macintosh", "iPad or Mac"], ["Windows", "Windows computer"]].find(([match]) => new RegExp(match).test(userAgent)) ?? [];
  return name ?? "Scanner";
}
