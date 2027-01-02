import type { PoolClient } from "pg";
import type { CardDesign } from "./card-design";
import { withBusiness } from "./db";
import { changed } from "./wallet/card";

/**
 * Every change to a card goes through here, and every change is a new row in
 * the ledger. The balance is never stored, only added up. Follow any of these
 * with sendUpdates, so cards in phones' wallets change too.
 */
export type Card = { customerId: string; name: string; count: number; goal: number; reward: string };

export type ScanResult =
  | ({ result: "stamped" | "full" | "too_soon" | "rewarded" | "undone"; ledgerId?: string } & Card)
  /** Not a card from this shop, or the customer was removed. */
  | { result: "unknown" }
  /** The card changed since the screen was drawn. */
  | { result: "not_now" };

/** Who is making the change. */
export type By = { scannerId: string } | { owner: true; note: string | null };

type Found = Card & { minGapMinutes: number };

/**
 * Finds a card and holds it until the transaction ends, so two scans at once
 * take turns. The balance is read afterwards: a statement sees the ledger as
 * it was when the statement began, which may be before the other scan finished.
 */
async function hold(client: PoolClient, businessId: string, by: { code: string } | { customerId: string }): Promise<Found | null> {
  const [column, value] = "code" in by ? ["card_code", by.code] : ["id", by.customerId];
  const { rows } = await client.query<{ id: string; name: string }>(`select id, name from customers where business_id = $1 and ${column} = $2 for update`, [businessId, value]);
  if (!rows.length) return null;
  const more = await client.query<{ design: CardDesign; min_gap_minutes: number; count: number }>(
    `select design, min_gap_minutes, (select coalesce(sum(amount), 0)::int from ledger where customer_id = $2) as count from programmes where business_id = $1`,
    [businessId, rows[0].id],
  );
  const { design, min_gap_minutes, count } = more.rows[0];
  return { customerId: rows[0].id, name: rows[0].name, count, goal: design.goal, reward: design.reward || "Your reward", minGapMinutes: min_gap_minutes };
}

const cardOf = ({ customerId, name, count, goal, reward }: Card, change = 0): Card => ({ customerId, name, count: count + change, goal, reward });

type Row = { kind: "stamp" | "reward" | "undo"; amount: number; reward?: string; scanId?: string; undoes?: string; by: By };

async function add(client: PoolClient, businessId: string, customerId: string, { kind, amount, reward, scanId, undoes, by }: Row): Promise<string> {
  const { rows } = await client.query<{ id: string }>(
    "insert into ledger (business_id, customer_id, kind, amount, reward, scan_id, scanner_id, note, undoes) values ($1, $2, $3, $4, $5, $6, $7, $8, $9) returning id",
    [businessId, customerId, kind, amount, reward ?? null, scanId ?? null, "scannerId" in by ? by.scannerId : null, "note" in by ? by.note : null, undoes ?? null],
  );
  await changed(client, businessId, customerId);
  return rows[0].id;
}

/** A row already written by this scan: the first answer was lost on its way back. */
async function repeated(client: PoolClient, businessId: string, scanId: string) {
  const { rows } = await client.query<{ id: string; kind: "stamp" | "reward" }>("select id, kind from ledger where business_id = $1 and scan_id = $2", [businessId, scanId]);
  return rows[0];
}

/** A card as it stands, for a screen that asks before it stamps. Null if it isn't from this shop. */
export function look(businessId: string, code: string): Promise<Card | null> {
  return withBusiness(businessId, async (client) => {
    const card = await hold(client, businessId, { code });
    return card && cardOf(card);
  });
}

/** A card held up to the scanner, or opened with a phone's own camera. */
export function scan(businessId: string, code: string, scanId: string, by: By): Promise<ScanResult> {
  return withBusiness(businessId, async (client) => {
    const card = await hold(client, businessId, { code });
    if (!card) return { result: "unknown" };
    const before = await repeated(client, businessId, scanId);
    if (before) return { result: "stamped", ledgerId: before.id, ...cardOf(card) };
    if (card.count >= card.goal) return { result: "full", ...cardOf(card) };
    // A reward counts too, or a card still in view would be stamped again as soon as it emptied.
    const recent = await client.query(
      `select from ledger l where customer_id = $1 and kind in ('stamp', 'reward') and created_at > now() - make_interval(mins => $2)
       and not exists (select from ledger u where u.undoes = l.id) limit 1`,
      [card.customerId, card.minGapMinutes],
    );
    if (recent.rowCount) return { result: "too_soon", ...cardOf(card) };
    const ledgerId = await add(client, businessId, card.customerId, { kind: "stamp", amount: 1, scanId, by });
    return { result: "stamped", ledgerId, ...cardOf(card, 1) };
  });
}

/** Hands over the reward and starts the card again. Any stamps over the goal are kept. */
export function giveReward(businessId: string, customerId: string, scanId: string, by: By): Promise<ScanResult> {
  return withBusiness(businessId, async (client) => {
    const card = await hold(client, businessId, { customerId });
    if (!card) return { result: "unknown" };
    if (await repeated(client, businessId, scanId)) return { result: "rewarded", ...cardOf(card) };
    if (card.count < card.goal) return { result: "not_now" };
    const ledgerId = await add(client, businessId, customerId, { kind: "reward", amount: -card.goal, reward: card.reward, scanId, by });
    return { result: "rewarded", ledgerId, ...cardOf(card, -card.goal) };
  });
}

/** A stamp the owner gives by hand, for someone whose phone was flat. */
export function addStamp(businessId: string, customerId: string, scanId: string, note: string | null): Promise<ScanResult> {
  return withBusiness(businessId, async (client) => {
    const card = await hold(client, businessId, { customerId });
    if (!card) return { result: "unknown" };
    if (await repeated(client, businessId, scanId)) return { result: "stamped", ...cardOf(card) };
    if (card.count >= card.goal) return { result: "full", ...cardOf(card) };
    const ledgerId = await add(client, businessId, customerId, { kind: "stamp", amount: 1, scanId, by: { owner: true, note } });
    return { result: "stamped", ledgerId, ...cardOf(card, 1) };
  });
}

/**
 * Puts a mistake right. A scanner can undo only what it did itself in the last
 * ten minutes; the owner can undo anything. A stamp already spent on a reward
 * can't go until the reward does.
 */
export function undo(businessId: string, customerId: string, ledgerId: string, by: By): Promise<ScanResult> {
  return withBusiness(businessId, async (client) => {
    const card = await hold(client, businessId, { customerId });
    if (!card) return { result: "unknown" };
    const { rows } = await client.query<{ amount: number }>(
      `select amount from ledger l where id = $1 and customer_id = $2 and kind <> 'undo'
       and not exists (select from ledger u where u.undoes = l.id)
       and ($3::uuid is null or (scanner_id = $3 and created_at > now() - interval '10 minutes'))`,
      [ledgerId, customerId, "scannerId" in by ? by.scannerId : null],
    );
    if (!rows.length || card.count - rows[0].amount < 0) return { result: "not_now" };
    await add(client, businessId, customerId, { kind: "undo", amount: -rows[0].amount, undoes: ledgerId, by });
    return { result: "undone", ...cardOf(card, -rows[0].amount) };
  });
}
