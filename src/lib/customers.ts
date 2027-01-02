import { randomBytes } from "node:crypto";
import type { CardDesign } from "./card-design";
import { db, withBusiness } from "./db";
import { agreed, type Channel } from "./offers";
import { ownGap, quietFrom } from "./quiet";
import { isKey } from "./text";
import { appUrl } from "./urls";
import { changed } from "./wallet/card";

const newKey = () => randomBytes(16).toString("base64url");

/** What a card's QR code says: a link, so a phone's own camera can open it as well as our scanner. */
export const cardLink = (code: string) => appUrl(`/s/${code}`);

/**
 * The card's code from whatever the scanner read, or null if it isn't one of
 * our cards. Any host will do, as the address may change and the code is what
 * counts. Cards used to say "KS1:" and the code, and people keep screenshots.
 */
export function codeFrom(text: string): string | null {
  const code = /^(?:KS1:|https?:\/\/[^/]+\/s\/)([\w-]+)$/.exec(text)?.[1];
  return isKey(code) ? code : null;
}

export type JoinResult = { pageKey: string; isNew: boolean };

/**
 * Gives someone a card. An address that already has one gets nothing new: the
 * caller emails them their link and never shows it, as anyone can type an address.
 * `agreesTo` is the words they said yes to, for each way of getting offers.
 */
export function join(businessId: string, name: string, email: string, agreesTo: Partial<Record<Channel, string>>): Promise<JoinResult> {
  return withBusiness(businessId, async (client) => {
    const added = await client.query<{ id: string; page_key: string }>(
      "insert into customers (business_id, name, email, card_code, page_key) values ($1, $2, $3, $4, $5) on conflict (business_id, email) do nothing returning id, page_key",
      [businessId, name, email, newKey(), newKey()],
    );
    if (!added.rows.length) {
      const { rows } = await client.query<{ page_key: string }>("select page_key from customers where business_id = $1 and email = $2", [businessId, email]);
      return { pageKey: rows[0].page_key, isNew: false };
    }
    for (const [channel, wording] of Object.entries(agreesTo)) await client.query("insert into consents (business_id, customer_id, channel, wording) values ($1, $2, $3, $4)", [businessId, added.rows[0].id, channel, wording]);
    return { pageKey: added.rows[0].page_key, isNew: true };
  });
}

export type CardPage = { customerId: string; businessId: string; business: string; joinCode: string; design: CardDesign; name: string; code: string; count: number; offers: Record<Channel, boolean>; googleMade: boolean; inWallet: boolean };

/** A customer's own card, for whoever holds its link. */
export async function cardByKey(pageKey: string): Promise<CardPage | null> {
  const { rows } = await db().query<CardPage>(
    `select c.id as "customerId", c.business_id as "businessId", b.name as business, p.join_code as "joinCode", p.design, c.name, c.card_code as code,
            (select coalesce(sum(amount), 0)::int from ledger where customer_id = c.id) as count,
            jsonb_build_object('email', ${agreed("c.id", "'email'")}, 'google', ${agreed("c.id", "'google'")}) as offers,
            c.google_made_at is not null as "googleMade",
            (c.google_made_at is not null or exists (select from apple_devices where customer_id = c.id)) as "inWallet"
     from customers c join businesses b on b.id = c.business_id join programmes p on p.business_id = c.business_id
     where c.page_key = $1`,
    [pageKey],
  );
  return rows[0] ?? null;
}

/** Only the count, for a card page that's checking whether its stamp has landed. Null if the card has gone. */
export async function countByKey(pageKey: string): Promise<number | null> {
  const { rows } = await db().query<{ count: number }>("select (select coalesce(sum(amount), 0)::int from ledger where customer_id = c.id) as count from customers c where page_key = $1", [pageKey]);
  return rows[0]?.count ?? null;
}

/** Google Wallet is an extra to email: it can't be had alone, and stopping the emails stops it all. */
export async function setOffers(businessId: string, customerId: string, wording: string | null, channel: Channel = "email") {
  await withBusiness(businessId, async (client) => {
    if (!wording) return void (await client.query("update consents set withdrawn_at = now() where business_id = $1 and customer_id = $2 and withdrawn_at is null and ($3 = 'email' or channel = $3)", [businessId, customerId, channel]));
    await client.query(
      `insert into consents (business_id, customer_id, channel, wording)
       select $1, $2, $3, $4 where not ${agreed("$2", "$3")} and ($3 = 'email' or ${agreed("$2", "'email'")})`,
      [businessId, customerId, channel, wording],
    );
  });
}

/** Removes someone and everything about them. Follow it with sendUpdates, as Google may hold a copy of their card. */
export async function removeCustomer(businessId: string, customerId: string) {
  await withBusiness(businessId, async (client) => {
    await changed(client, businessId, customerId);
    await client.query("delete from customers where business_id = $1 and id = $2", [businessId, customerId]);
  });
}

export type Customer = {
  id: string;
  name: string;
  email: string;
  count: number;
  joined: Date;
  visits: number;
  lastStamp: Date | null;
  quietFrom: Date | null;
  offers: boolean;
  /** Gets them in Google Wallet as well. */
  googleOffers: boolean;
};

/**
 * Everyone with a card. Visits are days, by the clock in the UK, with a stamp
 * or a reward that wasn't undone.
 */
export function listCustomers(businessId: string, usualGapDays: number): Promise<Customer[]> {
  return withBusiness(businessId, async (client) => {
    const { rows } = await client.query<Omit<Customer, "visits" | "lastStamp" | "quietFrom"> & { days: Date[] }>(
      `select c.id, c.name, c.email, c.created_at as joined, coalesce(l.count, 0)::int as count, coalesce(l.days, '{}') as days,
              ${agreed("c.id", "'email'")} as offers, c.google_made_at is not null and ${agreed("c.id", "'google'")} as "googleOffers"
       from customers c left join (
         select customer_id, sum(n) as count, array_agg(at order by at) filter (where at is not null) as days
         from (
           select customer_id, sum(amount) as n,
                  max(created_at) filter (where kind <> 'undo' and not exists (select from ledger u where u.undoes = e.id)) as at
           from ledger e where business_id = $1
           group by customer_id, (created_at at time zone 'Europe/London')::date
         ) by_day group by customer_id
       ) l on l.customer_id = c.id
       where c.business_id = $1
       order by c.created_at desc`,
      [businessId],
    );
    return rows.map(({ days, ...c }) => ({ ...c, visits: days.length, lastStamp: days.at(-1) ?? null, quietFrom: quietFrom(days, usualGapDays) }));
  });
}

/** Overdue, by their own usual gap or the shop's. */
export const isQuiet = (c: Pick<Customer, "quietFrom">, now = new Date()) => !!c.quietFrom && c.quietFrom <= now;

export type Entry = { id: string; kind: "stamp" | "reward" | "undo"; amount: number; reward: string | null; note: string | null; scanner: string | null; undone: boolean; undoes: string | null; at: Date };

export type CustomerDetail = { id: string; name: string; email: string; joined: Date; count: number; offers: boolean; googleOffers: boolean; usualGap: number | null; quietFrom: Date | null; history: Entry[] };

export function getCustomer(businessId: string, customerId: string, usualGapDays: number): Promise<CustomerDetail | null> {
  return withBusiness(businessId, async (client) => {
    const { rows } = await client.query<Omit<CustomerDetail, "count" | "usualGap" | "quietFrom" | "history">>(
      `select id, name, email, created_at as joined, ${agreed("customers.id", "'email'")} as offers,
              google_made_at is not null and ${agreed("customers.id", "'google'")} as "googleOffers"
       from customers where business_id = $1 and id = $2`,
      [businessId, customerId],
    );
    if (!rows.length) return null;
    const { rows: history } = await client.query<Entry>(
      `select l.id, l.kind, l.amount, l.reward, l.note, s.name as scanner, l.undoes, l.created_at as at,
              exists (select from ledger u where u.undoes = l.id) as undone
       from ledger l left join scanners s on s.id = l.scanner_id where l.customer_id = $1 order by l.id desc`,
      [customerId],
    );
    const visits = new Map<string, Date>();
    for (const e of history) if (e.kind !== "undo" && !e.undone) visits.set(ukDay(e.at), e.at);
    const days = [...visits.values()].reverse();
    return { ...rows[0], count: history.reduce((n, e) => n + e.amount, 0), usualGap: ownGap(days), quietFrom: quietFrom(days, usualGapDays), history };
  });
}

const ukDay = (d: Date) => d.toLocaleDateString("en-GB", { timeZone: "Europe/London" });
