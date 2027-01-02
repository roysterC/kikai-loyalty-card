import type { PoolClient } from "pg";
import { TRADES, type TradeName } from "@/content/stamp-cards";
import type { CardDesign } from "./card-design";
import { isQuiet, listCustomers, type Customer } from "./customers";
import { DAY, midnight } from "./dates";
import { db, withBusiness } from "./db";
import { sendBatch } from "./email";
import { AUTO, autoText, type Audience, type Auto } from "./message-text";
import { appUrl } from "./urls";
import { changed } from "./wallet/card";

/**
 * Messages go by email, and only to people who have said yes to offers and not
 * changed their mind by the moment of sending. Apple forbids sending adverts
 * to a wallet, so cards in wallets stay out of it.
 */

/** Today in the UK, as YYYY-MM-DD. */
export const ukToday = (now = new Date()) => new Date(midnight(now)).toISOString().slice(0, 10);

export type NewMessage = { id: string; body: string; audience: Audience; customerId: string | null; sendOn: string };

/** Saves a message. One for today is also started: follow it with sendMessages. The same id twice is the same message. */
export async function addMessage(businessId: string, m: NewMessage, usualGapDays: number) {
  await withBusiness(businessId, (client) =>
    client.query("insert into messages (id, business_id, body, audience, customer_id, send_on) values ($1, $2, $3, $4, $5, $6) on conflict (id) do nothing", [m.id, businessId, m.body, m.audience, m.customerId, m.sendOn]),
  );
  if (m.sendOn <= ukToday()) await start(businessId, m.id, usualGapDays);
}

/** Settles who gets a message. Only happens once, however often it's asked. */
async function start(businessId: string, messageId: string, usualGapDays: number) {
  const quiet = (await listCustomers(businessId, usualGapDays)).filter((c) => isQuiet(c)).map((c) => c.id);
  await withBusiness(businessId, async (client) => {
    const { rowCount } = await client.query("update messages set started_at = now() where id = $1 and started_at is null and cancelled_at is null", [messageId]);
    if (!rowCount) return;
    await client.query(
      `insert into deliveries (business_id, customer_id, kind, message_id)
       select m.business_id, c.id, 'message', m.id from messages m join customers c on c.business_id = m.business_id
       where m.id = $1 and ${AGREED}
         and case m.audience when 'everyone' then true when 'quiet' then c.id = any($2::uuid[]) else c.id = m.customer_id end`,
      [messageId, quiet],
    );
  });
}

const AGREED = "exists (select from consents where customer_id = c.id and withdrawn_at is null)";

/** Stops one that hasn't gone yet. */
export async function cancelMessage(businessId: string, messageId: string) {
  await withBusiness(businessId, (client) => client.query("update messages set cancelled_at = now() where id = $1 and started_at is null and cancelled_at is null", [messageId]));
}

export type Message = { id: string; body: string; audience: Audience; to: string | null; sendOn: string; startedAt: Date | null; sent: number; waiting: number; failed: number };

/** What's waiting, soonest first, then the latest 50 that have gone. */
export function listMessages(businessId: string): Promise<{ waiting: Message[]; sent: Message[] }> {
  return withBusiness(businessId, async (client) => {
    const read = async (where: string) =>
      (
        await client.query<Message>(
          `select m.id, m.body, m.audience, c.name as to, m.send_on::text as "sendOn", m.started_at as "startedAt", d.*
           from messages m left join customers c on c.id = m.customer_id
           cross join lateral (select count(sent_at)::int as sent, count(failed_at)::int as failed, (count(*) - count(sent_at) - count(failed_at))::int as waiting from deliveries where message_id = m.id) d
           where m.business_id = $1 and m.cancelled_at is null and ${where} limit 50`,
          [businessId],
        )
      ).rows;
    return { waiting: await read("m.started_at is null order by m.send_on, m.created_at"), sent: await read("m.started_at is not null order by m.started_at desc") };
  });
}

export type Place = { lat: number; lng: number; text: string };
export type Messaging = { auto: Record<Auto, boolean>; place: Place | null };

export function getMessaging(businessId: string): Promise<Messaging> {
  return withBusiness(businessId, async (client) => {
    const { rows } = await client.query<Record<Auto, boolean> & { lat: number | null; lng: number; text: string }>(
      "select auto_last as last, auto_ready as ready, auto_quiet as quiet, place_lat as lat, place_lng as lng, place_text as text from programmes where business_id = $1",
      [businessId],
    );
    const { last, ready, quiet, lat, lng, text } = rows[0];
    return { auto: { last, ready, quiet }, place: lat === null ? null : { lat, lng, text } };
  });
}

const COLUMN: Record<Auto, string> = { last: "auto_last", ready: "auto_ready", quiet: "auto_quiet" };
export async function setAuto(businessId: string, kind: Auto, on: boolean) {
  await withBusiness(businessId, (client) => client.query(`update programmes set ${COLUMN[kind]} = $2 where business_id = $1`, [businessId, on]));
}

/** Where the shop is and what its card says nearby, or null to take it off. Follow it with sendUpdates. */
export async function setPlace(businessId: string, place: Place | null) {
  await withBusiness(businessId, async (client) => {
    // It's part of the card in the wallet, so it counts as a change to its design.
    await client.query("update programmes set place_lat = $2, place_lng = $3, place_text = $4, design_changed_at = now() where business_id = $1", [businessId, place?.lat ?? null, place?.lng ?? null, place?.text ?? null]);
    await changed(client, businessId, null);
  });
}

/** How long after the day something happens that its message still makes sense, for a morning when the job didn't run. */
const FRESH = 3 * DAY;

/** Who each message that sends itself is for this morning. */
export function dueAuto(customers: Customer[], goal: number, now = new Date()): Record<Auto, string[]> {
  const recent = (d: Date | null) => !!d && d <= now && midnight(now) - midnight(d) <= FRESH;
  const ids = (is: (c: Customer) => boolean) => customers.filter((c) => c.offers && is(c)).map((c) => c.id);
  return {
    last: ids((c) => c.count === goal - 1 && recent(c.lastStamp)),
    ready: ids((c) => c.count >= goal && recent(c.lastStamp)),
    quiet: ids((c) => recent(c.quietFrom)),
  };
}

async function addAuto(client: PoolClient, businessId: string, kind: Auto, customerIds: string[]) {
  // One for each card they fill, and one for each time they stay away.
  const about = kind === "quiet" ? "select max(id) from ledger where customer_id = c.id" : "select max(id) from ledger l where customer_id = c.id and kind = 'reward' and not exists (select from ledger u where u.undoes = l.id)";
  await client.query(`insert into deliveries (business_id, customer_id, kind, about) select $1, c.id, $2, coalesce((${about}), 0) from customers c where c.id = any($3::uuid[]) on conflict do nothing`, [businessId, kind, customerIds]);
}

/** Each morning: starts the messages set for today, adds the ones that send themselves, and sends them all. */
export async function sendMorning(seconds: number): Promise<{ sent: number; failed: number }> {
  let trouble = 0;
  const { rows } = await db().query<{ id: string; trade: TradeName; usual: number | null; design: CardDesign; messages: string[] } & Record<Auto, boolean>>(
    `select b.id, b.trade, p.usual_gap_days as usual, p.design, p.auto_last as last, p.auto_ready as ready, p.auto_quiet as quiet, m.ids as messages
     from programmes p join businesses b on b.id = p.business_id
     cross join lateral (select coalesce(array_agg(id), '{}') as ids from messages where business_id = b.id and started_at is null and cancelled_at is null and send_on <= $1::date) m
     where cardinality(m.ids) > 0 or (p.published_at is not null and (p.auto_last or p.auto_ready or p.auto_quiet))`,
    [ukToday()],
  );
  for (const b of rows) {
    try {
      const usual = b.usual ?? TRADES[b.trade].days;
      for (const id of b.messages) await start(b.id, id, usual);
      const on = AUTO.filter((kind) => b[kind]);
      if (!on.length) continue;
      const due = dueAuto(await listCustomers(b.id, usual), b.design.goal);
      await withBusiness(b.id, async (client) => {
        for (const kind of on) if (due[kind].length) await addAuto(client, b.id, kind, due[kind]);
      });
    } catch (error) {
      // One shop's trouble mustn't cost the others their messages.
      trouble++;
      console.error("[MESSAGES]", b.id, error);
    }
  }
  const total = await sendMessages(seconds);
  return { ...total, failed: total.failed + trouble };
}

/** As many as Resend takes at once. */
const AT_ONCE = 100;
const MOST_TRIES = 3;

type Due = { id: string; kind: "message" | Auto; email: string; pageKey: string; agreed: boolean; business: string; design: CardDesign; count: number; body: string | null };

/** Takes some that are due. Nobody else will for half an hour, so a run that dies is picked up by a later one. */
async function take(): Promise<Due[]> {
  const { rows } = await db().query<Due>(
    `with taken as (
       update deliveries set tries = tries + 1, due_at = now() + interval '30 minutes'
       where id in (select id from deliveries where sent_at is null and failed_at is null and due_at <= now() order by id limit $1 for update skip locked) returning *)
     select d.id, d.kind, c.email, c.page_key as "pageKey", ${AGREED} as agreed, b.name as business, p.design, m.body,
            (select coalesce(sum(amount), 0)::int from ledger where customer_id = c.id) as count
     from taken d join customers c on c.id = d.customer_id join businesses b on b.id = d.business_id join programmes p on p.business_id = d.business_id
     left join messages m on m.id = d.message_id order by d.id`,
    [AT_ONCE],
  );
  return rows;
}

/** Everything still to go. Run with after() once a message is saved, so its sender doesn't wait. Never throws. */
export async function sendMessages(seconds = 240): Promise<{ sent: number; failed: number }> {
  const total = { sent: 0, failed: 0 };
  const stop = Date.now() + seconds * 1000;
  try {
    for (let due = await take(); due.length; due = Date.now() < stop ? await take() : []) {
      // They changed their mind after the list was made.
      const no = due.filter((d) => !d.agreed);
      if (no.length) await db().query("delete from deliveries where id = any($1::bigint[])", [no.map((d) => d.id)]);
      const yes = due.filter((d) => d.agreed);
      if (!yes.length) continue;
      const results = await sendBatch(yes.map(offerEmail), `offers-${yes[0].id}-${yes.at(-1)!.id}-${yes.length}`);
      const which = (r: (typeof results)[number]) => yes.filter((_, i) => results[i] === r).map((d) => d.id);
      await db().query("update deliveries set sent_at = now() where id = any($1::bigint[])", [which("sent")]);
      // An address that's refused once will be again.
      await db().query("update deliveries set failed_at = now() where id = any($1::bigint[]) or (id = any($2::bigint[]) and tries >= $3)", [which("refused"), which("failed"), MOST_TRIES]);
      total.sent += which("sent").length;
      total.failed += yes.length - which("sent").length;
    }
  } catch (error) {
    total.failed++;
    console.error("[MESSAGES]", error);
  }
  return total;
}

/** An email from a shop, with a way to stop them in the email and in the mail app itself. */
export function offerEmail({ kind, email, pageKey, business, design, count, body }: Omit<Due, "id" | "agreed">) {
  const text = body ?? autoText(kind as Auto, design, count);
  const first = text.split("\n")[0];
  return {
    to: email,
    from: business,
    subject: `${business}: ${first.length > 60 ? `${first.slice(0, 60).replace(/\s+\S*$/, "")}…` : first}`,
    lines: [text, { button: "Open my card", href: appUrl(`/c/${pageKey}`) }],
    footer: { text: `You said yes to offers by email from ${business}. Kikai sends them for the shop.`, link: "Stop these emails", href: appUrl(`/c/${pageKey}#offers`) },
    headers: { "List-Unsubscribe": `<${appUrl(`/api/offers/${pageKey}`)}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
  };
}
