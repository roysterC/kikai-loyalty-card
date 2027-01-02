import { listCustomers, type Customer } from "./customers";
import { TRADES, type TradeName } from "@/content/stamp-cards";
import { midnight } from "./dates";
import { db } from "./db";
import { sendEmail } from "./email";
import { appUrl } from "./urls";

const WEEK = 7 * 86_400_000;
/** Enough to act on. The rest are a tap away in the list. */
const NAMED = 10;

/**
 * People who went quiet in the seven days before today, longest away first.
 * Anyone quiet for longer was in an earlier email. Whole days, so a job that
 * runs a little early or late neither misses someone nor repeats them.
 */
export const newlyQuiet = (customers: Customer[], now = new Date()) =>
  customers
    .filter((c) => c.quietFrom && midnight(c.quietFrom) < midnight(now) && midnight(now) - midnight(c.quietFrom) <= WEEK)
    .sort((a, b) => a.lastStamp!.getTime() - b.lastStamp!.getTime());

export function weeklyEmail(business: string, quiet: Customer[]) {
  const people = quiet.length === 1 ? "1 regular has" : `${quiet.length} regulars have`;
  const day = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "Europe/London" });
  return {
    subject: `${people} gone quiet at ${business}`,
    lines: [
      `${people} gone longer than usual without a stamp:`,
      [...quiet.slice(0, NAMED).map((c) => `${c.name}: not stamped since ${day(c.lastStamp!)}`), ...(quiet.length > NAMED ? [`and ${quiet.length - NAMED} more`] : [])].join("\n"),
      "A visit nobody scanned looks the same as staying away, so they may have been in.",
      { button: "See who’s gone quiet", href: appUrl("/customers?show=quiet") },
      `Don’t want this email? Turn it off here: ${appUrl("/settings")}`,
    ],
  };
}

/**
 * Emails each owner whose regulars have gone quiet. Safe to run twice: each
 * business is claimed for the day first, and let go again if the email fails.
 */
export async function sendWeeklyEmails(): Promise<{ sent: number; failed: number }> {
  const { rows } = await db().query<{ id: string; name: string; trade: TradeName; usual: number | null; email: string }>(
    `select b.id, b.name, b.trade, p.usual_gap_days as usual, o.email from programmes p join businesses b on b.id = p.business_id join owners o on o.id = b.owner_id
     where p.weekly_email and p.published_at is not null and p.weekly_sent_on is distinct from current_date`,
  );
  const total = { sent: 0, failed: 0 };
  for (const b of rows) {
    try {
      const quiet = newlyQuiet(await listCustomers(b.id, b.usual ?? TRADES[b.trade].days));
      if (!quiet.length) continue;
      const claimed = await db().query("update programmes set weekly_sent_on = current_date where business_id = $1 and weekly_sent_on is distinct from current_date", [b.id]);
      if (!claimed.rowCount) continue;
      if (await sendEmail({ to: b.email, ...weeklyEmail(b.name, quiet) })) total.sent++;
      else {
        total.failed++;
        await db().query("update programmes set weekly_sent_on = null where business_id = $1", [b.id]);
      }
    } catch (error) {
      // One shop's trouble mustn't cost the others their email.
      total.failed++;
      console.error("[WEEKLY]", b.id, error);
    }
  }
  return total;
}
