import { listCustomers } from "@/lib/customers";
import { getProgramme } from "@/lib/programmes";
import { requireBusiness } from "@/lib/session";

/** A cell a spreadsheet will show as text: a name starting with = would otherwise run as a sum. */
const cell = (v: string | number) => {
  const s = String(v);
  return `"${(/^[=+\-@\t\r]/.test(s) ? `'${s}` : s).replaceAll('"', '""')}"`;
};
const day = (d: Date | null) => d?.toLocaleDateString("en-CA", { timeZone: "Europe/London" }) ?? "";

export async function GET() {
  const { businessId } = await requireBusiness();
  const { usualGapDays } = await getProgramme(businessId);
  const rows = (await listCustomers(businessId, usualGapDays)).map((c) => [c.name, c.email, c.count, c.visits, day(c.lastStamp), day(c.joined), c.offers ? "Yes" : "No"]);
  const csv = [["Name", "Email", "Stamps now", "Days visited", "Last stamp", "Joined", "Agreed to offers"], ...rows].map((r) => r.map(cell).join(",")).join("\r\n");
  // The mark at the start makes Excel read accents properly.
  return new Response(`\uFEFF${csv}\r\n`, {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="customers-${day(new Date())}.csv"`, "Cache-Control": "private, no-store" },
  });
}
