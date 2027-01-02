"use server";

import { refresh } from "next/cache";
import { GAPS, isTrade, TRADES, type TradeName } from "@/content/stamp-cards";
import { saveSettings, setWeeklyEmail, type Settings } from "@/lib/programmes";
import { requireBusiness } from "@/lib/session";
import { line } from "@/lib/text";

/** What's on the form comes back, so nothing typed is lost if it can't be saved. */
export type SettingsState = { settings: Settings & { name: string; trade: TradeName }; saved?: boolean; problem?: string };

export async function updateSettings(before: SettingsState, form: FormData): Promise<SettingsState> {
  const { businessId } = await requireBusiness();
  const trade = form.get("trade");
  const settings = {
    name: line(form.get("name"), 60),
    trade: isTrade(trade) ? trade : before.settings.trade,
    minGapMinutes: Number(form.get("gap")),
    usualGapDays: Number(form.get("usual")),
  };
  if (!settings.name) return { settings, problem: "Add your business name." };
  if (!Object.hasOwn(GAPS, settings.minGapMinutes)) return { settings: before.settings, problem: "Pick a shortest time from the list." };
  if (!Number.isInteger(settings.usualGapDays) || settings.usualGapDays < 1 || settings.usualGapDays > 365) return { settings, problem: "Regulars’ usual visits: use a number of days from 1 to 365." };
  // A new trade brings its own usual gap, unless they'd chosen one.
  if (settings.trade !== before.settings.trade && settings.usualGapDays === TRADES[before.settings.trade].days) settings.usualGapDays = TRADES[settings.trade].days;
  await saveSettings(businessId, settings);
  refresh();
  return { settings, saved: true };
}

export async function changeWeekly(on: boolean) {
  const { businessId } = await requireBusiness();
  await setWeeklyEmail(businessId, on === true);
  refresh();
}
