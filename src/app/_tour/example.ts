import type { HomeData } from "@/app/(owner)/home/view";
import type { MessagesData } from "@/app/(owner)/messages/view";
import type { CardDesign } from "@/lib/card-design";
import type { Customer, CustomerDetail, Entry } from "@/lib/customers";
import { DAY, midnight } from "@/lib/dates";
import { ownGap, quietFrom } from "@/lib/quiet";
import { WINDOW } from "@/lib/reports";

/** Posy Lane, a shop we made up for the product page. Nothing here is anyone's. */

export const design: CardDesign = { trade: "flowers", colour: "blossom", look: "art", face: "chunky", stamp: "tulip", goal: 6, name: "Posy Lane", reward: "Free bunch" };
const USUAL = 28;

/** Name, stamps now, days since the last one, days between visits, how many stamps ever, offers. */
const PEOPLE: [string, number, number, number, number, boolean][] = [
  ["Hannah", 4, 47, 14, 10, true],
  ["Leo", 2, 52, 21, 8, true],
  ["Mina", 5, 0, 12, 11, true],
  ["Callum", 1, 0, 30, 1, false],
  ["Aisha", 6, 1, 9, 12, true],
  ["Tom", 3, 2, 18, 9, true],
  ["Priya", 2, 4, 15, 2, true],
  ["Ravi", 4, 6, 20, 10, false],
  ["Grace", 1, 8, 25, 7, true],
];

/** Last Friday afternoon, so the shop always looks open and the dates are never old. */
function lastFriday() {
  const today = midnight(new Date());
  const back = (new Date(today).getUTCDay() + 2) % 7 || 7;
  return new Date(today - back * DAY + 13 * 3_600_000 + 25 * 60_000);
}

function person([name, count, last, gap, stamps, offers]: (typeof PEOPLE)[number], i: number, now: Date): CustomerDetail & Customer {
  // Newest first, each a visit apart, with a reward each time a card was filled.
  const history: Entry[] = [];
  for (let n = 0; n < stamps; n++) {
    const at = new Date(now.getTime() - (last + n * gap) * DAY - (i * 37 + n * 11) * 60_000);
    const row = { at, note: null, undoes: null, undone: false, scanner: "Front desk tablet" };
    history.push({ ...row, id: `${i}-${n}`, kind: "stamp", amount: 1, reward: null });
    if (n >= count - 1 && n < stamps - 1 && (n - count + 1) % design.goal === 0) history.push({ ...row, id: `${i}-${n}r`, kind: "reward", amount: -design.goal, reward: design.reward });
  }
  const days = history.filter((e) => e.kind === "stamp").map((e) => e.at).reverse();
  return { id: `example-${name.toLowerCase()}`, name, email: `${name.toLowerCase()}@example.com`, count, joined: days[0], visits: days.length, lastStamp: days.at(-1)!, offers, googleOffers: false, usualGap: ownGap(days), quietFrom: quietFrom(days, USUAL), history };
}

export function example() {
  const now = lastFriday();
  const today = midnight(now);
  const customers = PEOPLE.map((p, i) => person(p, i, now));
  // Sunday to Saturday, with a little unevenness, as a real shop has. Closed on Sundays.
  const usual = [0, 4, 5, 6, 7, 9, 12];
  const days = Array.from({ length: WINDOW }, (_, i) => {
    const at = today - (WINDOW - 1 - i) * DAY;
    const stamps = usual[new Date(at).getUTCDay()];
    return { at, stamps: stamps && stamps + [0, 2, -1, 1, 0, 3, -2, 1, 2, 0, -1][i % 11] };
  });
  const stamps = days.reduce((n, d) => n + d.stamps, 0);
  const report: HomeData["report"] = {
    days,
    stamps,
    before: stamps - 21,
    rewards: 14,
    people: { all: 88, joined: 19, back: 69 },
    today: { stamps: days.at(-1)!.stamps, joined: 2, rewards: 1 },
    week: [...days.slice(-5).map((d) => d.stamps), null, null],
    latest: customers.filter((c) => [0, 1].includes(Math.round((today - midnight(c.lastStamp!)) / DAY))).slice(0, 3).map((c) => ({ id: c.id, customerId: c.id, name: c.name, count: c.count, at: c.lastStamp!, isNew: c.visits === 1 })),
  };
  const sent = (id: string, body: string, audience: "everyone" | "quiet", people: number, daysAgo: number) => ({ id, body, audience, to: null, sendOn: "", startedAt: new Date(now.getTime() - daysAgo * DAY), sent: people, waiting: 0, failed: 0, google: 0 });
  const messages: Omit<MessagesData, "design"> = {
    now,
    waiting: [{ id: "next", body: "Dahlias are in. Come and pick your own bunch this weekend.", audience: "everyone", to: null, sendOn: new Date(today + DAY).toISOString().slice(0, 10), startedAt: null, sent: 0, waiting: 0, failed: 0, google: 0 }],
    sent: [sent("quiet", "We’ve missed you. Your stamps are still on your card.", "quiet", 2, 3), sent("late", "Open late on Thursday, until 8.", "everyone", 61, 9)],
    auto: { last: true, ready: true, quiet: true },
    place: { lat: 0, lng: 0, text: "Fresh tulips today. Pop in for your next stamp." },
    wallets: { apple: true, google: true },
  };
  return { now, customers, report, messages };
}
