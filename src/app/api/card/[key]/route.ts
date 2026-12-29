import { countByKey } from "@/lib/customers";
import { isKey } from "@/lib/text";

/** How many stamps a card has, for the card's own page to check while it's open. */
export async function GET(_: Request, { params }: RouteContext<"/api/card/[key]">) {
  const { key } = await params;
  const count = isKey(key) ? await countByKey(key) : null;
  return Response.json({ count }, { status: count === null ? 404 : 200, headers: { "Cache-Control": "no-store" } });
}
