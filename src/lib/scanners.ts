import { createHash, randomBytes } from "node:crypto";
import { db, withBusiness } from "./db";

/**
 * The phones allowed to stamp. A phone gets its own long random token, so one
 * that's lost can be switched off without touching the others, and nobody at
 * the till needs the owner's sign-in.
 */
export const LINK_MINUTES = 15;

const newToken = () => randomBytes(32).toString("base64url");
const hashOf = (token: string) => createHash("sha256").update(token).digest();

export type Scanner = { id: string; name: string; waiting: boolean; lastUsed: Date | null };

export function listScanners(businessId: string): Promise<Scanner[]> {
  return withBusiness(businessId, async (client) => {
    const { rows } = await client.query<Scanner>(
      `select id, name, token_hash is null as waiting, last_used_at as "lastUsed" from scanners
       where business_id = $1 and switched_off_at is null and (token_hash is not null or link_expires_at > now()) order by created_at`,
      [businessId],
    );
    return rows;
  });
}

/** Sets up the phone the owner is holding. Returns its token. */
export async function addThisPhone(businessId: string, name: string): Promise<string> {
  const token = newToken();
  await withBusiness(businessId, (client) => client.query("insert into scanners (business_id, name, token_hash) values ($1, $2, $3)", [businessId, name, hashOf(token)]));
  return token;
}

/** Makes a link that sets up one other phone, once. */
export async function linkForPhone(businessId: string, name: string): Promise<string> {
  const link = newToken();
  await withBusiness(businessId, (client) =>
    client.query("insert into scanners (business_id, name, link_hash, link_expires_at) values ($1, $2, $3, now() + make_interval(mins => $4))", [businessId, name, hashOf(link), LINK_MINUTES]),
  );
  return link;
}

/** Swaps a link for a phone's token, or null if it's wrong, used or too old. */
export async function claimLink(link: string): Promise<string | null> {
  const token = newToken();
  const { rowCount } = await db().query(
    "update scanners set token_hash = $1, link_hash = null, link_expires_at = null where link_hash = $2 and link_expires_at > now() and switched_off_at is null",
    [hashOf(token), hashOf(link)],
  );
  return rowCount ? token : null;
}

export async function switchOff(businessId: string, scannerId: string) {
  await withBusiness(businessId, (client) => client.query("update scanners set switched_off_at = now(), token_hash = null, link_hash = null where business_id = $1 and id = $2", [businessId, scannerId]));
}

export type ActiveScanner = { id: string; name: string; businessId: string; business: string };

export async function scannerOf(token: string): Promise<ActiveScanner | null> {
  const { rows } = await db().query<ActiveScanner>(
    `update scanners s set last_used_at = now() from businesses b
     where b.id = s.business_id and s.token_hash = $1 and s.switched_off_at is null
     returning s.id, s.name, b.id as "businessId", b.name as business`,
    [hashOf(token)],
  );
  return rows[0] ?? null;
}
