import { randomBytes } from "node:crypto";
import { TRADES, type TradeName } from "@/content/stamp-cards";
import type { CardDesign } from "./card-design";
import { db, withBusiness } from "./db";
import { changed } from "./wallet/card";

export type Settings = { minGapMinutes: number; usualGapDays: number };

export type Programme = Settings & {
  weeklyEmail: boolean;
  name: string;
  trade: TradeName;
  design: CardDesign;
  joinCode: string;
  published: boolean;
};

/** Short enough to type if a camera won't read the sign, and without letters that look alike. */
const LETTERS = "abcdefghjkmnpqrstuvwxyz23456789";
const newJoinCode = () => Array.from(randomBytes(8), (b) => LETTERS[b % LETTERS.length]).join("");

/** An owner's first business and its card. If they already have one (a form sent twice), it is left as it was. */
export async function createBusiness(ownerId: string, name: string, design: CardDesign, publish: boolean) {
  // There is no business to act as yet, so this can't go through withBusiness.
  await db().query(
    `with b as (insert into businesses (owner_id, name, trade) values ($1, $2, $3) on conflict (owner_id) do nothing returning id)
     insert into programmes (business_id, design, join_code, published_at) select id, $4, $5, case when $6 then now() end from b`,
    [ownerId, name, design.trade, JSON.stringify(design), newJoinCode(), publish],
  );
}

export function getProgramme(businessId: string): Promise<Programme> {
  return withBusiness(businessId, async (client) => {
    const { rows } = await client.query<Omit<Programme, "usualGapDays"> & { usualGapDays: number | null }>(
      `select b.name, b.trade, p.design, p.join_code as "joinCode", p.published_at is not null as published,
              p.min_gap_minutes as "minGapMinutes", p.usual_gap_days as "usualGapDays", p.weekly_email as "weeklyEmail"
       from programmes p join businesses b on b.id = p.business_id where p.business_id = $1`,
      [businessId],
    );
    return { ...rows[0], usualGapDays: rows[0].usualGapDays ?? TRADES[rows[0].trade].days };
  });
}

/** Follow it with sendUpdates, so cards in phones' wallets change too. */
export async function saveDesign(businessId: string, design: CardDesign, publish: boolean) {
  await withBusiness(businessId, async (client) => {
    await client.query("update programmes set design = $2, design_changed_at = now(), published_at = case when $3 then coalesce(published_at, now()) else published_at end where business_id = $1", [businessId, JSON.stringify(design), publish]);
    await changed(client, businessId, null);
  });
}

export async function saveSettings(businessId: string, s: Settings & { name: string; trade: TradeName }) {
  await withBusiness(businessId, async (client) => {
    await client.query("update businesses set name = $2, trade = $3 where id = $1", [businessId, s.name, s.trade]);
    // The trade's own gap is stored as "not set", so it follows if the trade changes.
    await client.query("update programmes set min_gap_minutes = $2, usual_gap_days = $3 where business_id = $1", [
      businessId, s.minGapMinutes, s.usualGapDays === TRADES[s.trade].days ? null : s.usualGapDays,
    ]);
  });
}

export async function setWeeklyEmail(businessId: string, on: boolean) {
  await withBusiness(businessId, (client) => client.query("update programmes set weekly_email = $2 where business_id = $1", [businessId, on]));
}

/** The business behind a counter sign, for a customer who isn't anyone yet. */
export async function programmeByJoinCode(code: string): Promise<{ businessId: string; name: string; design: CardDesign } | null> {
  const { rows } = await db().query(
    `select p.business_id as "businessId", b.name, p.design from programmes p join businesses b on b.id = p.business_id
     where p.join_code = $1 and p.published_at is not null`,
    [code],
  );
  return rows[0] ?? null;
}
