import { randomUUID } from "node:crypto";
import { beforeEach, expect, test } from "vitest";
import { DAY } from "@/lib/dates";
import { db } from "@/lib/db";
import { busiest, getReport } from "@/lib/reports";
import { scan, undo } from "@/lib/stamps";
import { customer, longAgo, shop } from "./helpers";

let s: Awaited<ReturnType<typeof shop>>;
beforeEach(async () => void (s = await shop()));

const owner = { owner: true, note: null } as const;
const joined = (id: string, days: number) => db().query("update customers set created_at = now() - make_interval(days => $2) where id = $1", [id, days]);
async function stamp(c: { id: string; code: string }, daysAgo = 0) {
  const made = await scan(s.businessId, c.code, randomUUID(), owner);
  if (!("ledgerId" in made) || !made.ledgerId) throw new Error(made.result);
  await db().query("update ledger set created_at = now() - make_interval(days => $2) where id = $1", [made.ledgerId, daysAgo]);
  return made.ledgerId;
}

test("a new shop has nothing to report, and nothing to compare with", async () => {
  expect(await getReport(s.businessId)).toMatchObject({ stamps: 0, before: null, rewards: 0, people: { all: 0, joined: 0, back: 0 }, today: { stamps: 0, joined: 0, rewards: 0 }, latest: [] });
});

test("it counts stamps, and who's new and who came back", async () => {
  const [old, fresh, idle] = [await customer(s.businessId, "Mina"), await customer(s.businessId, "Callum"), await customer(s.businessId, "Leo")];
  await joined(old.id, 90);
  await joined(idle.id, 90);
  await stamp(idle, 70);
  await stamp(old, 45);
  await stamp(old, 3);
  await stamp(fresh);
  const report = await getReport(s.businessId);
  expect(report).toMatchObject({ stamps: 2, before: 1, people: { all: 2, joined: 1, back: 1 }, today: { stamps: 1, joined: 1 } });
  expect(report.days).toHaveLength(30);
  expect(report.days.at(-1)!.stamps).toBe(1);
  expect(report.days.at(-4)!.stamps).toBe(1);
  expect(report.week.filter((n) => n !== null).at(-1)).toBe(1);
  expect(report.latest[0]).toMatchObject({ name: "Callum", count: 1, isNew: true });
  expect(report.latest[1]).toMatchObject({ name: "Mina", count: 2, isNew: false });
});

test("what was undone never happened", async () => {
  const c = await customer(s.businessId);
  const id = await stamp(c);
  await undo(s.businessId, c.id, id, owner);
  expect(await getReport(s.businessId)).toMatchObject({ stamps: 0, people: { all: 0 }, latest: [], today: { stamps: 0 } });
});

test("another shop's stamps aren't in it", async () => {
  const other = await shop("Corner Cup", "cafe");
  const c = await customer(other.businessId);
  await scan(other.businessId, c.code, randomUUID(), owner);
  await longAgo(c.id, "2 hours");
  expect((await getReport(s.businessId)).stamps).toBe(0);
  expect((await getReport(other.businessId)).stamps + (await getReport(other.businessId)).days.at(-2)!.stamps).toBeGreaterThan(0);
});

test("it names the busiest day only when there's enough to go on", () => {
  // Thirty days ending on a Friday.
  const end = Date.UTC(2026, 9, 9);
  const days = (count: (weekday: number) => number, from = 0) => Array.from({ length: 30 }, (_, i) => ({ at: end - (29 - i) * DAY, stamps: i < from ? 0 : count(new Date(end - (29 - i) * DAY).getUTCDay()) }));
  const usual = (weekday: number) => [0, 2, 5, 5, 6, 7, 11][weekday];
  // Closed on Sundays, so Monday is the quietest.
  expect(busiest(days(usual))).toEqual({ most: "Saturday", least: "Monday" });
  expect(busiest(days(usual, 20))).toBeNull();
  expect(busiest(days(() => 4))).toBeNull();
  expect(busiest(days(() => 0))).toBeNull();
});
