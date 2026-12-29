import { randomUUID } from "node:crypto";
import { afterEach, expect, test, vi } from "vitest";
import type { Customer } from "@/lib/customers";
import { db } from "@/lib/db";
import { saveDesign, getProgramme } from "@/lib/programmes";
import { ownGap, quietFrom } from "@/lib/quiet";
import { addStamp } from "@/lib/stamps";
import { newlyQuiet, sendWeeklyEmails } from "@/lib/weekly";
import { customer, shop } from "./helpers";

const day = (n: number) => new Date(Date.UTC(2026, 0, 1 + n, 12));
const daysUntilQuiet = (visits: number[], usual: number) => (quietFrom(visits.map(day), usual)!.getTime() - day(visits.at(-1)!).getTime()) / 86_400_000;

test("new customers go by the trade's usual gap", () => {
  expect(quietFrom([], 14)).toBeNull();
  expect(daysUntilQuiet([0], 14)).toBe(21);
  expect(daysUntilQuiet([0, 60], 14)).toBe(21);
});

test("after three visits their own rhythm is used", () => {
  expect(ownGap([0, 28].map(day))).toBeNull();
  expect(daysUntilQuiet([0, 28, 56], 14)).toBe(42);
});

test("one long holiday doesn't change someone's rhythm", () => {
  expect(ownGap([0, 14, 28, 100, 114].map(day))).toBe(14);
});

test("someone in every day isn't quiet after a weekend", () => {
  expect(daysUntilQuiet([0, 1, 2, 3], 14)).toBe(7);
});

test("everyone is in exactly one weekly email, even if the job runs at a different time", () => {
  const mondays = ["2026-06-01T07:00Z", "2026-06-08T07:50Z", "2026-06-15T06:55Z"].map((d) => new Date(d));
  for (let hour = 0; hour < 24 * 13; hour += 5) {
    const c = { quietFrom: new Date(Date.UTC(2026, 5, 1, 0) + hour * 3_600_000), lastStamp: new Date(0) } as Customer;
    expect(mondays.filter((now) => newlyQuiet([c], now).length)).toHaveLength(1);
  }
});

afterEach(() => vi.unstubAllGlobals());

/** A published shop where each named customer was stamped these many days ago. */
async function shopWith(people: Record<string, number[]>) {
  const s = await shop("Posy Lane");
  await saveDesign(s.businessId, (await getProgramme(s.businessId)).design, true);
  for (const [name, visits] of Object.entries(people)) {
    const c = await customer(s.businessId, name);
    for (const ago of visits) {
      const r = await addStamp(s.businessId, c.id, randomUUID(), null);
      if (r.result !== "stamped") throw new Error(r.result);
      await db().query("update ledger set created_at = now() - make_interval(days => $2) where id = $1", [r.ledgerId, ago]);
    }
  }
  return s;
}

function catchEmails(ok = true) {
  const sent: { to: string[]; subject: string; text: string }[] = [];
  vi.stubEnv("RESEND_API_KEY", "x");
  vi.stubEnv("EMAIL_FROM", "x");
  vi.stubGlobal("fetch", async (_: string, o: { body: string }) => {
    sent.push(JSON.parse(o.body));
    return Response.json({}, { status: ok ? 200 : 403 });
  });
  return sent;
}

test("the weekly email names the people who just went quiet, and nobody else", async () => {
  const s = await shopWith({
    // Every 10 days, so overdue at 15: went quiet 2 days ago.
    Newly: [37, 27, 17],
    // Same rhythm, but they were in an earlier email.
    LongGone: [90, 80, 70],
    OnTime: [25, 15, 5],
    // Usual gap for a florist is 42 days, so not until 63.
    OnlyOnce: [50],
    Never: [],
  });
  const sent = catchEmails();
  await sendWeeklyEmails();
  const mine = sent.filter((m) => m.to[0] === s.email);
  expect(mine).toHaveLength(1);
  expect(mine[0].subject).toBe("1 regular has gone quiet at Posy Lane");
  expect(mine[0].text).toContain("Newly: not stamped since");
  for (const name of ["LongGone", "OnTime", "OnlyOnce", "Never"]) expect(mine[0].text).not.toContain(name);

  // Running the job again the same day sends nothing more.
  await sendWeeklyEmails();
  expect(sent.filter((m) => m.to[0] === s.email)).toHaveLength(1);
});

test("nobody quiet means no email, and a failed email is tried again", async () => {
  const fine = await shopWith({ OnTime: [25, 15, 5] });
  const s = await shopWith({ Newly: [37, 27, 17] });
  const refused = catchEmails(false);
  expect((await sendWeeklyEmails()).failed).toBeGreaterThan(0);
  expect(refused.some((m) => m.to[0] === fine.email)).toBe(false);
  const sent = catchEmails();
  await sendWeeklyEmails();
  expect(sent.filter((m) => m.to[0] === s.email)).toHaveLength(1);
});
