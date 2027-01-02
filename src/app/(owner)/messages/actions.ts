"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { DAY } from "@/lib/dates";
import { withinLimit } from "@/lib/limits";
import { AUTO, BODY_MAX, DAYS_AHEAD, NEARBY_MAX, type Auto } from "@/lib/message-text";
import { addMessage, cancelMessage, sendMessages, setAuto, setPlace, ukToday } from "@/lib/messages";
import { myProgramme, requireBusiness } from "@/lib/session";
import { isUuid, line, lines } from "@/lib/text";
import { sendUpdates } from "@/lib/wallet/updates";

export type Draft = { id: string; body: string; to: string; /** YYYY-MM-DD, or null for now. */ day: string | null };

/** Returns what's wrong, or goes back to Messages. */
export async function send(draft: Draft): Promise<string | undefined> {
  const [{ businessId }, { usualGapDays }] = await Promise.all([requireBusiness(), myProgramme()]);
  const { id, to, day } = draft ?? {};
  const body = lines(draft?.body, BODY_MAX);
  if (!body) return "Write your message first.";
  const one = isUuid(to);
  if (!isUuid(id) || !(one || to === "everyone" || to === "quiet")) return "We couldn’t send that. Reload the page and try again.";
  const today = ukToday();
  const last = new Date(Date.parse(today) + DAYS_AHEAD * DAY).toISOString().slice(0, 10);
  if (day !== null && !(typeof day === "string" && /^\d{4}-\d\d-\d\d$/.test(day) && !Number.isNaN(Date.parse(day)) && day > today && day <= last)) return `Pick a day from tomorrow, up to ${DAYS_AHEAD} days ahead.`;
  // Enough for any shop, and not enough to bother its customers all day.
  if (!(await withinLimit(`message from ${businessId} to ${one ? "one" : "many"}`, one ? 30 : 5))) return "That’s a lot of messages in an hour. Please try again later.";
  try {
    await addMessage(businessId, { id, body, audience: one ? "one" : to, customerId: one ? to : null, sendOn: day ?? today }, usualGapDays);
  } catch (error) {
    console.error("[MESSAGES]", error);
    return "That didn’t send. Please try again.";
  }
  if (!day) after(() => sendMessages());
  redirect("/messages");
}

export async function cancel(messageId: string) {
  const { businessId } = await requireBusiness();
  if (isUuid(messageId)) await cancelMessage(businessId, messageId);
  refresh();
}

export async function changeAuto(kind: Auto, on: boolean) {
  const { businessId } = await requireBusiness();
  if (AUTO.includes(kind)) await setAuto(businessId, kind, on === true);
}

/** Returns what's wrong, or nothing if it saved. Null takes the shop off its cards. */
export async function savePlace(place: { lat: number; lng: number; text: string } | null): Promise<string | undefined> {
  const { businessId } = await requireBusiness();
  if (place) {
    const text = line(place.text, NEARBY_MAX);
    const { lat, lng } = place;
    if (!text) return "Write what they’ll see.";
    if (!(Math.abs(lat) <= 90 && Math.abs(lng) <= 180)) return "We couldn’t tell where you are. Please try again.";
    await setPlace(businessId, { lat, lng, text });
  } else await setPlace(businessId, null);
  after(() => sendUpdates());
  refresh();
}
