import { createHash, randomBytes } from "node:crypto";
import { db, transaction } from "./db";

/**
 * Signing in without a password: we email a link, and the link starts a
 * session. Both are long random tokens, and only their hashes are stored.
 */
export const LINK_MINUTES = 15;
export const SESSION_DAYS = 30;

const newToken = () => randomBytes(32).toString("base64url");
const hashOf = (token: string) => createHash("sha256").update(token).digest();

/** A new link's token. The address must already be checked and lower-cased (emailAddress in ./text). */
export async function createLink(email: string): Promise<string> {
  const token = newToken();
  await db().query("delete from sign_in_links where expires_at < now()");
  await db().query("insert into sign_in_links (token_hash, email, expires_at) values ($1, $2, now() + make_interval(mins => $3))", [hashOf(token), email, LINK_MINUTES]);
  return token;
}

/**
 * Spends a link and starts a session, or returns null if the link is wrong,
 * used or too old. Someone new becomes an owner here, once they've shown the
 * address is theirs.
 */
export async function spendLink(token: string): Promise<string | null> {
  return transaction(async (client) => {
    const link = await client.query<{ email: string }>(
      "update sign_in_links set used_at = now() where token_hash = $1 and used_at is null and expires_at > now() returning email",
      [hashOf(token)],
    );
    if (!link.rows.length) return null;
    const owner = await client.query<{ id: string }>(
      "insert into owners (email) values ($1) on conflict (email) do update set email = excluded.email returning id",
      [link.rows[0].email],
    );
    const session = newToken();
    await client.query("delete from sessions where expires_at < now()");
    await client.query("insert into sessions (token_hash, owner_id, expires_at) values ($1, $2, now() + make_interval(days => $3))", [hashOf(session), owner.rows[0].id, SESSION_DAYS]);
    return session;
  });
}

export type Owner = {
  id: string;
  email: string;
  /** Null until they've told us about their business. */
  businessId: string | null;
};

export async function ownerOf(session: string): Promise<Owner | null> {
  const { rows } = await db().query<Owner>(
    `select o.id, o.email, b.id as "businessId"
     from sessions s join owners o on o.id = s.owner_id left join businesses b on b.owner_id = o.id
     where s.token_hash = $1 and s.expires_at > now()`,
    [hashOf(session)],
  );
  return rows[0] ?? null;
}

export async function endSession(session: string) {
  await db().query("delete from sessions where token_hash = $1", [hashOf(session)]);
}
