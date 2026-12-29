"use server";

import { redirect } from "next/navigation";
import { setScanner } from "@/lib/scanner-session";
import { claimLink } from "@/lib/scanners";

export async function claimPhone(form: FormData) {
  const token = await claimLink(String(form.get("token") ?? ""));
  if (!token) redirect("/scan/link");
  await setScanner(token);
  redirect("/scan");
}
