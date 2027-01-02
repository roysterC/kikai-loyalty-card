import { passFile } from "@/lib/wallet/apple";
import { heldCard, passResponse } from "@/lib/wallet/apple-request";

/** An iPhone fetches the new version of its card. */
export async function GET(request: Request, { params }: RouteContext<"/api/apple/v1/passes/[type]/[serial]">) {
  const { type, serial } = await params;
  const held = await heldCard(request, type, serial);
  if (!held) return new Response(null, { status: 401 });
  return passResponse(await passFile(held.card, held.config), held.card.changedAt);
}
