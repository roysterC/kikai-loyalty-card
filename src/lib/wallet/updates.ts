import { db, withBusiness } from "../db";
import { apple, nudge } from "./apple";
import { walletCard } from "./card";
import { google, retireAtGoogle, updateGoogle } from "./google";

/** Google allows 20 requests a second and each card takes one or two. */
const AT_ONCE = 8;
/** About two days of trying. */
const MOST_TRIES = 12;

type Due = { customerId: string; businessId: string; tries: number; claim: string };

/** Takes some cards that are due. Until `claim` nobody else will, so a run that dies is picked up later; the wait doubles each time. */
async function take(): Promise<Due[]> {
  const { rows } = await db().query<Due>(
    `update wallet_updates set tries = tries + 1, due_at = clock_timestamp() + make_interval(mins => least(power(2, least(tries, 9))::int, 360))
     where customer_id in (select customer_id from wallet_updates where due_at <= now() order by due_at limit $1 for update skip locked)
     returning customer_id as "customerId", business_id as "businessId", tries, due_at::text as claim`,
    [AT_ONCE],
  );
  return rows;
}

async function tell({ customerId, businessId }: Due) {
  const [a, g] = [apple(), google()];
  const card = await walletCard({ customerId });
  if (!card) return void (g && (await retireAtGoogle(customerId, g)));
  // Each gets its turn even if the other fails. Telling one twice does no harm.
  const results = await Promise.allSettled([
    a &&
      (async () => {
        const { rows } = await db().query<{ push_token: string }>("select distinct push_token from apple_devices where customer_id = $1", [customerId]);
        const gone = await nudge(rows.map((r) => r.push_token), a);
        if (gone.length) await withBusiness(businessId, (client) => client.query("delete from apple_devices where customer_id = $1 and push_token = any($2)", [customerId, gone]));
      })(),
    g && card.googleMade && updateGoogle(card, g),
  ]);
  const failed = results.find((r) => r.status === "rejected");
  if (failed) throw failed.reason;
}

/**
 * Tells wallets about every card that has changed. Run with after() once a
 * change is saved, so nobody at the till waits for Apple or Google. Whatever
 * fails stays in wallet_updates for the next scan at any shop, or the nightly
 * job, to try again. Never throws.
 */
export async function sendUpdates(seconds = 45): Promise<{ sent: number; failed: number }> {
  const total = { sent: 0, failed: 0 };
  const stop = Date.now() + seconds * 1000;
  try {
    for (let due = await take(); due.length; due = Date.now() < stop ? await take() : [])
      await Promise.all(
        due.map(async (d) => {
          let done = false;
          try {
            await tell(d);
            done = true;
            total.sent++;
          } catch (error) {
            total.failed++;
            done = d.tries >= MOST_TRIES;
            console.error("[WALLET]", d.customerId, done ? "gave up:" : "will try again:", error);
          }
          // If the card changed again meanwhile, due_at did too, and it stays.
          if (done) await db().query("delete from wallet_updates where customer_id = $1 and due_at = $2::timestamptz", [d.customerId, d.claim]);
        }),
      );
  } catch (error) {
    console.error("[WALLET]", error);
  }
  return total;
}
