import { randomUUID } from "node:crypto";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import * as offers from "@/app/api/offers/[key]/route";
import { listCustomers, setOffers } from "@/lib/customers";
import { DAY } from "@/lib/dates";
import { db } from "@/lib/db";
import { addMessage, cancelMessage, dueAuto, getMessaging, listMessages, offerEmail, sendMessages, sendMorning, setAuto, setPlace, ukToday } from "@/lib/messages";
import { lines } from "@/lib/text";
import { giveReward, scan } from "@/lib/stamps";
import { passJson } from "@/lib/wallet/apple";
import { shopVersion, walletCard } from "@/lib/wallet/card";
import { loyaltyClass } from "@/lib/wallet/google";
import { customer, longAgo, shop } from "./helpers";

type Sent = { from: string; to: string[]; subject: string; text: string; html: string; headers: Record<string, string> };
let sent: Sent[] = [];
/** What Resend answers for a batch. */
let answer: (batch: Sent[]) => number = () => 200;
const keys: string[] = [];

let s: Awaited<ReturnType<typeof shop>>;
beforeEach(async () => {
  Object.assign(process.env, { RESEND_API_KEY: "key", EMAIL_FROM: "Kikai Stamps <no-reply@example.com>" });
  vi.stubGlobal("fetch", async (_: string, init: RequestInit) => {
    const batch = JSON.parse(String(init.body)) as Sent[];
    keys.push(new Headers(init.headers).get("Idempotency-Key")!);
    const status = answer(batch);
    if (status === 200) sent.push(...batch);
    return Response.json({}, { status, headers: { "retry-after": "0" } });
  });
  vi.spyOn(console, "error").mockImplementation(() => {});
  [sent, answer] = [[], () => 200];
  await db().query("delete from messages");
  await db().query("delete from deliveries");
  s = await shop();
});
afterEach(() => {
  vi.unstubAllGlobals();
  delete process.env.RESEND_API_KEY;
  delete process.env.EMAIL_FROM;
});

const owner = { owner: true, note: null } as const;
const fan = async (name: string) => {
  const c = await customer(s.businessId, name);
  await setOffers(s.businessId, c.id, "Yes");
  return c;
};
const stamp = async (c: { id: string; code: string }, times = 1) => {
  for (let i = 0; i < times; i++) {
    await longAgo(c.id);
    expect(await scan(s.businessId, c.code, randomUUID(), owner)).toMatchObject({ result: "stamped" });
  }
};
const message = (more: object = {}) => ({ id: randomUUID(), body: "Dahlias are in.", audience: "everyone" as const, customerId: null, sendOn: ukToday(), ...more });
const inDays = (n: number) => ukToday(new Date(Date.now() + n * DAY));
const to = () => sent.map((e) => e.to[0]).sort();

test("only people who said yes get a message, and only once", async () => {
  const [a, b] = [await fan("Ana"), await fan("Ben")];
  await customer(s.businessId, "No thanks");
  const other = await shop("Other");
  const theirs = await customer(other.businessId);
  await setOffers(other.businessId, theirs.id, "Yes");

  const m = message();
  await addMessage(s.businessId, m, 42);
  await addMessage(s.businessId, m, 42);
  expect(await sendMessages()).toEqual({ sent: 2, failed: 0 });
  expect(await sendMessages()).toEqual({ sent: 0, failed: 0 });
  expect(to()).toEqual([a.email, b.email].sort());
  expect((await listMessages(s.businessId)).sent).toMatchObject([{ body: m.body, sent: 2, waiting: 0, failed: 0 }]);
});

test("someone who changes their mind before it goes doesn't get it", async () => {
  const [a, b] = [await fan("Ana"), await fan("Ben")];
  await addMessage(s.businessId, message(), 42);
  await setOffers(s.businessId, b.id, null);
  await sendMessages();
  expect(to()).toEqual([a.email]);
});

test("it can go to those who've gone quiet, or to one person", async () => {
  const [away, recent] = [await fan("Ana"), await fan("Ben")];
  await stamp(away);
  await longAgo(away.id, "100 days");
  await stamp(recent);
  await addMessage(s.businessId, message({ audience: "quiet" }), 42);
  await sendMessages();
  expect(to()).toEqual([away.email]);
  await addMessage(s.businessId, message({ audience: "one", customerId: recent.id }), 42);
  await sendMessages();
  expect(to()).toEqual([away.email, recent.email].sort());
});

test("one set for later waits for its day, and can be cancelled until then", async () => {
  await fan("Ana");
  const [m, stopped] = [message({ sendOn: inDays(3) }), message({ sendOn: inDays(3) })];
  for (const x of [m, stopped]) await addMessage(s.businessId, x, 42);
  await cancelMessage(s.businessId, stopped.id);
  await sendMorning(10);
  expect(sent).toHaveLength(0);
  expect((await listMessages(s.businessId)).waiting).toMatchObject([{ id: m.id }]);
  await db().query("update messages set send_on = $1", [ukToday()]);
  await sendMorning(10);
  await sendMorning(10);
  expect(sent).toHaveLength(1);
  // Too late now.
  await cancelMessage(s.businessId, m.id);
  expect((await listMessages(s.businessId)).sent).toHaveLength(1);
});

test("one bad address doesn't stop the rest", async () => {
  const people = await Promise.all(["Ana", "Ben", "Cal", "Dee", "Eve"].map(fan));
  answer = (batch) => (batch.some((e) => e.to[0] === people[3].email) ? 422 : 200);
  await addMessage(s.businessId, message(), 42);
  expect(await sendMessages()).toEqual({ sent: 4, failed: 1 });
  expect((await listMessages(s.businessId)).sent).toMatchObject([{ sent: 4, waiting: 0, failed: 1 }]);
  expect(new Set(keys).size).toBe(keys.length);
});

test("when Resend is busy it waits and asks again", async () => {
  await fan("Ana");
  let asked = 0;
  answer = () => (++asked < 3 ? 429 : 200);
  await addMessage(s.businessId, message(), 42);
  expect(await sendMessages()).toEqual({ sent: 1, failed: 0 });
});

test("when Resend is down it's tried again later, three times at most", async () => {
  await fan("Ana");
  answer = () => 500;
  await addMessage(s.businessId, message(), 42);
  expect(await sendMessages()).toEqual({ sent: 0, failed: 1 });
  // Not straight away.
  expect(await sendMessages()).toEqual({ sent: 0, failed: 0 });
  for (let i = 0; i < 2; i++) {
    await db().query("update deliveries set due_at = now()");
    await sendMessages();
  }
  await db().query("update deliveries set due_at = now()");
  answer = () => 200;
  expect(await sendMessages()).toEqual({ sent: 0, failed: 0 });
  expect((await listMessages(s.businessId)).sent).toMatchObject([{ failed: 1, waiting: 0 }]);
});

test("the email is from the shop, says why they got it, and can be stopped in one press", async () => {
  const c = await fan("Ana");
  const email = offerEmail({ kind: "message", email: c.email, pageKey: c.pageKey, business: 'Bob\'s "Cuts" <x>', design: (await walletCard({ customerId: c.id }))!.design, count: 0, body: "<b>Hi</b>\nSecond line" });
  expect(email.subject).toBe('Bob\'s "Cuts" <x>: <b>Hi</b>');
  await addMessage(s.businessId, message({ body: "<b>Hi</b>" }), 42);
  await sendMessages();
  expect(sent[0]).toMatchObject({ from: '"Posy Lane" <no-reply@example.com>', headers: { "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } });
  expect(sent[0].html).toContain("&lt;b&gt;Hi&lt;/b&gt;");
  expect(sent[0].text).toContain("Stop these emails");

  const address = new URL(sent[0].headers["List-Unsubscribe"].slice(1, -1));
  const context = { params: Promise.resolve({ key: address.pathname.split("/").at(-1)! }) };
  const agreed = async () => (await listCustomers(s.businessId, 42))[0].offers;
  await offers.GET(new Request(address), context);
  expect(await agreed()).toBe(true);
  expect((await offers.POST(new Request(address, { method: "POST" }), context)).status).toBe(204);
  expect(await agreed()).toBe(false);
});

test("messages send themselves once, to those who said yes, when switched on", async () => {
  await db().query("update programmes set published_at = now() where business_id = $1", [s.businessId]);
  const [nearly, full, away] = [await fan("Nearly"), await fan("Full"), await fan("Away")];
  await stamp(nearly, 5);
  await stamp(full, 6);
  await stamp(away);
  // Overdue yesterday: 42 days, and half as long again.
  await longAgo(away.id, "64 days");
  const no = await customer(s.businessId, "No thanks");
  await stamp(no, 5);

  await sendMorning(10);
  expect(sent).toHaveLength(0);
  for (const kind of ["last", "ready", "quiet"] as const) await setAuto(s.businessId, kind, true);
  expect((await getMessaging(s.businessId)).auto).toEqual({ last: true, ready: true, quiet: true });
  await sendMorning(10);
  await sendMorning(10);
  expect(to()).toEqual([nearly.email, full.email, away.email].sort());
  expect(sent.find((e) => e.to[0] === nearly.email)!.text).toContain("One more stamp");
  expect(sent.find((e) => e.to[0] === full.email)!.text).toContain("Your reward is ready");
  expect(sent.find((e) => e.to[0] === away.email)!.text).toContain("missed you");

  // The next card they fill is news again.
  await giveReward(s.businessId, full.id, randomUUID(), owner);
  await stamp(full, 6);
  sent = [];
  await sendMorning(10);
  expect(to()).toEqual([full.email]);
});

test("switching one on doesn't write to everyone it was ever true for", async () => {
  const c = await fan("Ana");
  await stamp(c, 6);
  await longAgo(c.id, "20 days");
  const customers = await listCustomers(s.businessId, 42);
  expect(dueAuto(customers, 6)).toEqual({ last: [], ready: [], quiet: [] });
  // Their own gap is a day, so they're overdue after a week, and it's only news then.
  const quiet = customers[0].quietFrom!;
  expect(dueAuto(customers, 6, new Date(quiet.getTime() + DAY)).quiet).toEqual([c.id]);
  expect(dueAuto(customers, 6, new Date(quiet.getTime() + 30 * DAY)).quiet).toEqual([]);
});

test("where the shop is goes on its cards, and comes off again", async () => {
  const c = await fan("Ana");
  const card = async () => (await walletCard({ customerId: c.id }))!;
  const config = { cert: "", key: "", passType: "p", team: "t", issuer: "i", contact: "c" };
  const before = await card();
  expect(passJson(before, config)).not.toHaveProperty("locations");
  await setPlace(s.businessId, { lat: 51.5, lng: -0.12, text: "Pop in." });
  expect(passJson(await card(), config)).toMatchObject({ locations: [{ latitude: 51.5, longitude: -0.12, relevantText: "Pop in." }] });
  expect(loyaltyClass(await card())).toMatchObject({ merchantLocations: [{ latitude: 51.5, longitude: -0.12 }] });
  expect(shopVersion(await card())).not.toBe(shopVersion(before));
  await setPlace(s.businessId, null);
  expect((await getMessaging(s.businessId)).place).toBeNull();
  expect(loyaltyClass(await card())).toMatchObject({ merchantLocations: [] });
});

test("a message keeps its lines but nothing hidden", () => {
  expect(lines("  One\r\nTwo\n\n\n\nThree\u0000\u0007 ", 300)).toBe("One\nTwo\n\nThree");
  expect(lines({}, 300)).toBe("");
});
