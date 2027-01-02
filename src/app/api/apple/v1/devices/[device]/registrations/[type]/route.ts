import { apple } from "@/lib/wallet/apple";
import { isDevice } from "@/lib/wallet/apple-request";
import { changedOnDevice } from "@/lib/wallet/card";

/** After a nudge, an iPhone asks which of its cards changed. Apple sends no password here: the device's own long id stands in for one. */
export async function GET(request: Request, { params }: RouteContext<"/api/apple/v1/devices/[device]/registrations/[type]">) {
  const { device, type } = await params;
  if (apple()?.passType !== type || !isDevice(device)) return new Response(null, { status: 404 });
  const since = new URL(request.url).searchParams.get("passesUpdatedSince");
  const { serials, now } = await changedOnDevice(device, since && /^\d{1,15}$/.test(since) ? Number(since) : null);
  if (!serials.length) return new Response(null, { status: 204 });
  return Response.json({ serialNumbers: serials, lastUpdated: now }, { headers: { "Cache-Control": "no-store" } });
}
