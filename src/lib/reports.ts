import type { PoolClient } from "pg";
import { DAY, midnight } from "./dates";
import { withBusiness } from "./db";

/** How far back "lately" goes. */
export const WINDOW = 30;

export type Report = {
  /** One for each of the last 30 days, oldest first. Today is the last, and isn't over. */
  days: { at: number; stamps: number }[];
  stamps: number;
  /** In the 30 days before those, or null if the shop wasn't stamping yet. */
  before: number | null;
  rewards: number;
  /** Everyone stamped in those 30 days: some joined in them, and the rest came back. */
  people: { all: number; joined: number; back: number };
  today: { stamps: number; joined: number; rewards: number };
  /** Monday to Sunday. Null for a day that hasn't come yet. */
  week: (number | null)[];
  /** The latest stamps, newest first. */
  latest: { id: string; customerId: string; name: string; count: number; at: Date; isNew: boolean }[];
};

/** Only what stands: something undone never happened, and neither did its undoing. */
const STANDS = "kind <> 'undo' and not exists (select from ledger u where u.undoes = l.id)";
const UK_DAY = (column: string) => `(${column} at time zone 'Europe/London')::date`;

/** What a shop has done lately. Days are by the clock in the UK. */
export function getReport(businessId: string, now = new Date()): Promise<Report> {
  return withBusiness(businessId, async (client) => {
    const today = midnight(now);
    const since = new Date(today - (WINDOW - 1) * DAY).toISOString().slice(0, 10);
    const [perDay, people, latest, joined] = [await daily(client, businessId), await stamped(client, businessId, since), await newest(client, businessId, now), await joinedOn(client, businessId, now)];

    const at = (day: number) => perDay.get(day) ?? { stamps: 0, rewards: 0 };
    const days = Array.from({ length: WINDOW }, (_, i) => ({ at: today - (WINDOW - 1 - i) * DAY, stamps: at(today - (WINDOW - 1 - i) * DAY).stamps }));
    const first = Math.min(...perDay.keys());
    // Days since Monday.
    const weekday = (new Date(today).getUTCDay() + 6) % 7;
    return {
      days,
      stamps: days.reduce((n, d) => n + d.stamps, 0),
      // With only part of an earlier month there's nothing fair to compare with.
      before: first <= today - (2 * WINDOW - 1) * DAY ? Array.from({ length: WINDOW }, (_, i) => at(today - (WINDOW + i) * DAY).stamps).reduce((a, b) => a + b, 0) : null,
      rewards: days.reduce((n, d) => n + at(d.at).rewards, 0),
      people: { all: people.all, joined: people.joined, back: people.all - people.joined },
      today: { ...at(today), joined },
      week: Array.from({ length: 7 }, (_, i) => (i > weekday ? null : at(today - (weekday - i) * DAY).stamps)),
      latest,
    };
  });
}

/** Stamps and rewards for every day there were any, by that day's midnight. */
async function daily(client: PoolClient, businessId: string) {
  const { rows } = await client.query<{ day: string; stamps: number; rewards: number }>(
    `select ${UK_DAY("created_at")}::text as day, count(*) filter (where kind = 'stamp')::int as stamps, count(*) filter (where kind = 'reward')::int as rewards
     from ledger l where business_id = $1 and ${STANDS} group by 1`,
    [businessId],
  );
  return new Map(rows.map(({ day, ...counts }) => [Date.parse(day), counts]));
}

async function stamped(client: PoolClient, businessId: string, since: string) {
  const { rows } = await client.query<{ all: number; joined: number }>(
    `select count(*)::int as "all", count(*) filter (where ${UK_DAY("c.created_at")} >= $2::date)::int as joined
     from customers c where business_id = $1
       and exists (select from ledger l where l.customer_id = c.id and kind = 'stamp' and ${STANDS} and ${UK_DAY("l.created_at")} >= $2::date)`,
    [businessId, since],
  );
  return rows[0];
}

async function joinedOn(client: PoolClient, businessId: string, now: Date) {
  const { rows } = await client.query<{ n: number }>(`select count(*)::int as n from customers where business_id = $1 and ${UK_DAY("created_at")} = ${UK_DAY("$2::timestamptz")}`, [businessId, now]);
  return rows[0].n;
}

async function newest(client: PoolClient, businessId: string, now: Date) {
  const { rows } = await client.query<Report["latest"][number]>(
    `select l.id, c.id as "customerId", c.name, l.created_at as at, ${UK_DAY("c.created_at")} = ${UK_DAY("$2::timestamptz")} as "isNew",
            (select sum(amount)::int from ledger where customer_id = c.id) as count
     from ledger l join customers c on c.id = l.customer_id where l.business_id = $1 and kind = 'stamp' and ${STANDS} order by l.id desc limit 3`,
    [businessId, now],
  );
  return rows;
}

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

/**
 * The days of the week with the most and fewest stamps, leaving out today and
 * any weekday with none at all, which is probably a day they're closed. Null
 * until there are four weeks to go on, or if two days tie.
 */
export function busiest(days: Report["days"]): { most: string; least: string } | null {
  const past = days.slice(-29, -1);
  if (past.findIndex((d) => d.stamps) > 6) return null;
  const totals = WEEKDAYS.map((name, i) => ({ name, stamps: past.filter((d) => new Date(d.at).getUTCDay() === i).reduce((n, d) => n + d.stamps, 0) }))
    .filter((d) => d.stamps)
    .sort((a, b) => b.stamps - a.stamps);
  const [first, second] = totals;
  const [last, before] = [totals.at(-1), totals.at(-2)];
  if (!second || !last || !before || first.stamps === second.stamps || last.stamps === before.stamps) return null;
  return { most: first.name, least: last.name };
}
