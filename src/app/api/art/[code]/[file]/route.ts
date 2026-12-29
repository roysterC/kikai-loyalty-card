import type { CardDesign } from "@/lib/card-design";
import { db } from "@/lib/db";
import { versionOf } from "@/lib/wallet/card";
import { logoPicture, stampsPicture } from "@/lib/wallet/pictures";

/**
 * The pictures on Google's cards, which Google fetches. There's one per number
 * of stamps, shared by all of a shop's customers, so they say nothing about anyone.
 */
export async function GET(request: Request, { params }: RouteContext<"/api/art/[code]/[file]">) {
  const { code, file } = await params;
  const { rows } = await db().query<{ design: CardDesign }>("select design from programmes where join_code = $1", [code]);
  const design = rows[0]?.design;
  const count = file.match(/^stamps-(\d{1,2})\.png$/)?.[1];
  if (!design || (file !== "logo.png" && (count === undefined || Number(count) > design.goal))) return new Response("Not found", { status: 404 });
  // Only today's design is drawn, and only once: any other version is sent to it.
  const version = versionOf(design);
  if (new URL(request.url).searchParams.get("v") !== version) return new Response(null, { status: 307, headers: { Location: `/api/art/${code}/${file}?v=${version}` } });
  const picture = count === undefined ? await logoPicture(design, "square", 660) : await stampsPicture(design, Number(count), "tall", 1032);
  return new Response(new Uint8Array(picture), { headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=31536000, immutable" } });
}
