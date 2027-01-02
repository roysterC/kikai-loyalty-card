import { createHash } from "node:crypto";
import type { PoolClient } from "pg";
import { midSentence, type CardDesign } from "../card-design";
import { cardLink } from "../customers";
import { db } from "../db";

/** Everything a wallet shows, for either wallet. */
export type WalletCard = {
  customerId: string;
  businessId: string;
  joinCode: string;
  pageKey: string;
  /** Proves to us which Apple card a phone holds. */
  token: string;
  name: string;
  /** What the QR code holds. */
  code: string;
  design: CardDesign;
  /** Where the shop is, and what an iPhone says when it's near. */
  place: { lat: number; lng: number; text: string } | null;
  count: number;
  last: { kind: "stamp" | "reward" | "undo"; recent: boolean } | null;
  changedAt: Date;
  googleMade: boolean;
  /** The design Google was last given. */
  googleDesign: string | null;
};

const CHANGED = "greatest(p.design_changed_at, c.created_at, (select max(created_at) from ledger where customer_id = c.id))";

export async function walletCard(by: { customerId: string } | { pageKey: string }): Promise<WalletCard | null> {
  const [column, value] = "customerId" in by ? ["id", by.customerId] : ["page_key", by.pageKey];
  const { rows } = await db().query<WalletCard>(
    `select c.id as "customerId", c.business_id as "businessId", p.join_code as "joinCode", c.page_key as "pageKey", c.wallet_token as token, c.name,
            c.card_code as code, p.design, case when p.place_lat is not null then json_build_object('lat', p.place_lat, 'lng', p.place_lng, 'text', p.place_text) end as place, c.google_made_at is not null as "googleMade", p.google_design as "googleDesign", ${CHANGED} as "changedAt",
            (select coalesce(sum(amount), 0)::int from ledger where customer_id = c.id) as count,
            (select json_build_object('kind', kind, 'recent', created_at > greatest(p.design_changed_at, now() - interval '1 hour')) from ledger where customer_id = c.id order by id desc limit 1) as last
     from customers c join programmes p on p.business_id = c.business_id where c.${column} = $1`,
    [value],
  );
  return rows.length ? { ...rows[0], code: cardLink(rows[0].code) } : null;
}

/**
 * The cards on an iPhone that changed since it last asked. Looks back a
 * minute further than that, as a stamp's time is when its scan began, not
 * when it could first be seen.
 */
export async function changedOnDevice(deviceId: string, since: number | null): Promise<{ serials: string[]; now: string }> {
  const { rows } = await db().query<{ id: string }>(
    `select c.id from apple_devices d join customers c on c.id = d.customer_id join programmes p on p.business_id = c.business_id
     where d.device_id = $1 and ($2::bigint is null or ${CHANGED} > to_timestamp($2 / 1000.0) - interval '1 minute')`,
    [deviceId, since],
  );
  const { rows: clock } = await db().query<{ now: string }>("select (extract(epoch from now()) * 1000)::bigint::text as now");
  return { serials: rows.map((r) => r.id), now: clock[0].now };
}

/** Changes when the design does. Raise the number after changing how a design is drawn, or what loyaltyClass sends, so Google gets it again. */
export const versionOf = (design: CardDesign) => `4-${createHash("sha256").update(JSON.stringify(design)).digest("hex").slice(0, 16)}`;

/** What Google was last given for the shop: its design, and where it is. */
export const shopVersion = ({ design, place }: Pick<WalletCard, "design" | "place">) => versionOf(design) + (place ? `@${place.lat},${place.lng}` : "");

/** Stamps on the card in hand. Any over the goal wait for the next one. */
export const filled = (card: Pick<WalletCard, "count" | "design">) => Math.min(card.count, card.design.goal);

/** The words above the reward. */
export function towards({ count, design: { goal } }: WalletCard) {
  const left = goal - count;
  return left > 0 ? `${left} more ${left === 1 ? "visit" : "visits"} for` : "Ready to use";
}

/** What just happened, as someone would want to read it on a locked phone. */
export function news({ count, last, design: { goal, reward } }: WalletCard): string {
  if (!last) return "Show this at the till each time you visit.";
  if (last.kind === "reward") return "Enjoy it! Your next card has started.";
  if (count >= goal) return `Your card is full. Show it to get ${midSentence(reward)}.`;
  return last.kind === "stamp" ? `Stamped! ${goal - count} more to go.` : `You have ${count} of ${goal} stamps.`;
}

/**
 * Alerts are for a stamp or a reward that has just happened, and nothing
 * else: a new design or a correction arrives quietly. Apple forbids using
 * them for marketing, so offers go to Google Wallet alone (see offerAtGoogle).
 */
export const alerts = ({ last }: WalletCard) => !!last?.recent && last.kind !== "undo";

/**
 * Notes that a card changed, or all of a shop's, so its wallets get told.
 * Call it in the transaction that makes the change, then sendUpdates after.
 */
export async function changed(client: PoolClient, businessId: string, customerId: string | null) {
  await client.query(
    `insert into wallet_updates (customer_id, business_id)
     select id, business_id from customers c where business_id = $1 and ($2::uuid is null or id = $2)
       and (google_made_at is not null or exists (select from apple_devices where customer_id = c.id))
     on conflict (customer_id) do update set due_at = now(), tries = 0`,
    [businessId, customerId],
  );
}
