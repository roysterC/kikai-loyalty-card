import { randomUUID } from "node:crypto";
import { beforeEach, expect, test } from "vitest";
import { midSentence, parseDesign } from "@/lib/card-design";
import { cardLink, codeFrom, countByKey, getCustomer, join, listCustomers, removeCustomer } from "@/lib/customers";
import { db } from "@/lib/db";
import { getProgramme, saveDesign, saveSettings } from "@/lib/programmes";
import { claimLink, linkForPhone, scannerOf, switchOff } from "@/lib/scanners";
import { addStamp, giveReward, look, scan, undo } from "@/lib/stamps";
import { customer, ledger, longAgo, shop } from "./helpers";

let s: Awaited<ReturnType<typeof shop>>, c: Awaited<ReturnType<typeof customer>>;
beforeEach(async () => {
  s = await shop();
  c = await customer(s.businessId);
});
const stamp = (scanId: string = randomUUID()) => scan(s.businessId, c.code, scanId, { scannerId: s.scannerId });
const owner = { owner: true, note: null } as const;
const fill = async (n = 6) => {
  for (let i = 0; i < n; i++) await addStamp(s.businessId, c.id, randomUUID(), null);
};

test("a full card is earned, claimed and starts again", async () => {
  for (let n = 1; n <= 6; n++) {
    expect(await stamp()).toMatchObject({ result: "stamped", count: n, goal: 6, name: "Ravi" });
    await longAgo(c.id);
  }
  expect(await stamp()).toMatchObject({ result: "full", count: 6, reward: "Free bunch" });
  expect(await giveReward(s.businessId, c.id, randomUUID(), { scannerId: s.scannerId })).toMatchObject({ result: "rewarded", count: 0 });
  // Still in view of the camera.
  expect(await stamp()).toMatchObject({ result: "too_soon", count: 0 });
  await longAgo(c.id);
  expect(await stamp()).toMatchObject({ result: "stamped", count: 1 });
  expect(await countByKey(c.pageKey)).toBe(1);
});

test("the same visit is stamped once", async () => {
  expect(await stamp()).toMatchObject({ result: "stamped" });
  expect(await stamp()).toMatchObject({ result: "too_soon", count: 1 });
});

test("a card opened with the owner's own camera follows the same rules", async () => {
  expect(await look(s.businessId, c.code)).toMatchObject({ name: "Ravi", count: 0, goal: 6 });
  expect(await ledger(c.id)).toHaveLength(0);
  const by = { owner: true, note: "Phone camera" } as const;
  expect(await scan(s.businessId, c.code, randomUUID(), by)).toMatchObject({ result: "stamped", count: 1 });
  expect(await stamp()).toMatchObject({ result: "too_soon", count: 1 });
  expect((await getCustomer(s.businessId, c.id))!.history[0]).toMatchObject({ scanner: null, note: "Phone camera" });
});

test("the scanner reads a card's link and the codes cards used to have, and nothing else", () => {
  expect(cardLink(c.code)).toBe(`https://stamps.test/s/${c.code}`);
  for (const ours of [cardLink(c.code), `KS1:${c.code}`]) expect(codeFrom(ours)).toBe(c.code);
  for (const other of ["", c.code, "https://stamps.test/", `https://stamps.test/c/${c.code}`, "https://stamps.test/s/short", `javascript:/s/${c.code}`]) expect(codeFrom(other)).toBeNull();
});

test("a scan sent twice, because the answer was lost, counts once", async () => {
  const id = randomUUID();
  const first = await stamp(id);
  expect(await stamp(id)).toEqual(first);
  expect(await ledger(c.id)).toHaveLength(1);
});

test("ten scans at the same moment make one stamp", async () => {
  const results = await Promise.all(Array.from({ length: 10 }, () => stamp()));
  expect(results.filter((r) => r.result === "stamped")).toHaveLength(1);
  expect(await ledger(c.id)).toHaveLength(1);
});

test("two people pressing Give reward at once give one", async () => {
  await fill();
  const results = await Promise.all([1, 2, 3].map(() => giveReward(s.businessId, c.id, randomUUID(), owner)));
  expect(results.map((r) => r.result).sort()).toEqual(["not_now", "not_now", "rewarded"]);
});

test("a reward can't be given early", async () => {
  await fill(5);
  expect(await giveReward(s.businessId, c.id, randomUUID(), owner)).toEqual({ result: "not_now" });
});

test("lowering the goal keeps everyone's stamps, and what's over carries on", async () => {
  await saveDesign(s.businessId, { ...(await getProgramme(s.businessId)).design, goal: 10 }, true);
  await fill(8);
  await saveDesign(s.businessId, { ...(await getProgramme(s.businessId)).design, goal: 6 }, false);
  expect(await stamp()).toMatchObject({ result: "full", count: 8, goal: 6 });
  expect(await giveReward(s.businessId, c.id, randomUUID(), owner)).toMatchObject({ result: "rewarded", count: 2 });
});

test("a saved design comes back the same, and one we can't draw is refused", async () => {
  const { design } = await getProgramme(s.businessId);
  expect(parseDesign(design)).toEqual(design);
  for (const bad of [null, "x", { ...design, goal: 7 }, { ...design, colour: "red;" }, { ...design, stamp: "nope" }]) expect(parseDesign(bad)).toBeNull();
  expect(parseDesign({ ...design, logo: "https://example.com/x.jpg" })).not.toHaveProperty("logo");
});

test("rewards read properly in a sentence", () => {
  expect(["Free coffee", "A free treat", "20% off", "VIP day"].map(midSentence)).toEqual(["free coffee", "a free treat", "20% off", "VIP day"]);
});

test("the owner's shortest gap is used", async () => {
  await saveSettings(s.businessId, { name: "Posy Lane", trade: "flowers", minGapMinutes: 0, usualGapDays: 42, weeklyEmail: true });
  await stamp();
  expect(await stamp()).toMatchObject({ result: "stamped", count: 2 });
});

test("an undone stamp leaves a record, and the visit can be stamped again", async () => {
  const first = await stamp();
  if (first.result !== "stamped") throw new Error();
  const by = { scannerId: s.scannerId };
  expect(await undo(s.businessId, c.id, first.ledgerId!, by)).toMatchObject({ result: "undone", count: 0 });
  expect(await undo(s.businessId, c.id, first.ledgerId!, by)).toEqual({ result: "not_now" });
  expect(await ledger(c.id)).toEqual([{ kind: "stamp", amount: 1 }, { kind: "undo", amount: -1 }]);
  expect(await stamp()).toMatchObject({ result: "stamped", count: 1 });
});

test("a scanner can only undo its own recent work; the owner can undo anything", async () => {
  const first = await stamp();
  if (first.result !== "stamped") throw new Error();
  const other = (await scannerOf((await claimLink(await linkForPhone(s.businessId, "Back room")))!))!;
  expect(await undo(s.businessId, c.id, first.ledgerId!, { scannerId: other.id })).toEqual({ result: "not_now" });
  await longAgo(c.id, "11 minutes");
  expect(await undo(s.businessId, c.id, first.ledgerId!, { scannerId: s.scannerId })).toEqual({ result: "not_now" });
  expect(await undo(s.businessId, c.id, first.ledgerId!, owner)).toMatchObject({ result: "undone" });
});

test("a stamp spent on a reward can't be undone until the reward is", async () => {
  await fill();
  await giveReward(s.businessId, c.id, randomUUID(), owner);
  const [reward, , , , , , firstStamp] = (await getCustomer(s.businessId, c.id))!.history;
  expect(await undo(s.businessId, c.id, firstStamp.id, owner)).toEqual({ result: "not_now" });
  expect(await undo(s.businessId, c.id, reward.id, owner)).toMatchObject({ result: "undone", count: 6 });
  expect(await undo(s.businessId, c.id, firstStamp.id, owner)).toMatchObject({ result: "undone", count: 5 });
});

test("a phone that's switched off, or a link used twice, stops working", async () => {
  const link = await linkForPhone(s.businessId, "Tablet");
  const token = (await claimLink(link))!;
  expect(await claimLink(link)).toBeNull();
  const phone = (await scannerOf(token))!;
  await switchOff(s.businessId, phone.id);
  expect(await scannerOf(token)).toBeNull();
});

test("joining twice gives the same card and says it isn't new", async () => {
  expect(await join(s.businessId, "Someone else", c.email, "Yes")).toEqual({ pageKey: c.pageKey, isNew: false });
  // Typing someone's address mustn't sign them up to offers.
  expect((await listCustomers(s.businessId, 42))[0].offers).toBe(false);
});

test("removing someone removes every trace of them", async () => {
  await stamp();
  await db().query("insert into consents (business_id, customer_id, wording) values ($1, $2, 'x')", [s.businessId, c.id]);
  await removeCustomer(s.businessId, c.id);
  for (const t of ["ledger", "consents"]) expect((await db().query(`select from ${t} where customer_id = $1`, [c.id])).rowCount).toBe(0);
  expect(await countByKey(c.pageKey)).toBeNull();
});

test("visits are counted by day, without undone stamps", async () => {
  await saveSettings(s.businessId, { name: "Posy Lane", trade: "flowers", minGapMinutes: 0, usualGapDays: 42, weeklyEmail: true });
  await stamp();
  await stamp();
  await longAgo(c.id, "3 days");
  const r = await stamp();
  if (r.result !== "stamped") throw new Error();
  expect((await listCustomers(s.businessId, 42))[0]).toMatchObject({ visits: 2, count: 3 });
  await undo(s.businessId, c.id, r.ledgerId!, owner);
  expect((await listCustomers(s.businessId, 42))[0]).toMatchObject({ visits: 1, count: 2 });
});
