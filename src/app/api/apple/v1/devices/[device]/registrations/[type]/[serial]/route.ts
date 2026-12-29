import { after } from "next/server";
import { withBusiness } from "@/lib/db";
import { heldCard, isDevice } from "@/lib/wallet/apple-request";
import { changed } from "@/lib/wallet/card";
import { sendUpdates } from "@/lib/wallet/updates";

export const maxDuration = 60;

type Context = RouteContext<"/api/apple/v1/devices/[device]/registrations/[type]/[serial]">;

/** An iPhone added a card and asks to be told when it changes. */
export async function POST(request: Request, { params }: Context) {
  const { device, type, serial } = await params;
  const held = await heldCard(request, type, serial);
  if (!held) return new Response(null, { status: 401 });
  const body = (await request.json().catch(() => null)) as { pushToken?: unknown } | null;
  const token = body?.pushToken;
  if (!isDevice(device) || typeof token !== "string" || !/^[0-9a-f]{32,200}$/i.test(token)) return new Response(null, { status: 400 });
  const { businessId } = held.card;
  const isNew = await withBusiness(businessId, async (client) => {
    const { rows } = await client.query<{ added: boolean }>(
      `insert into apple_devices (device_id, customer_id, business_id, push_token) values ($1, $2, $3, $4)
       on conflict (device_id, customer_id) do update set push_token = excluded.push_token returning xmax = 0 as added`,
      [device, serial, businessId, token],
    );
    // It may have been stamped between downloading the card and asking to be told.
    if (rows[0].added) await changed(client, businessId, serial);
    return rows[0].added;
  });
  if (isNew) after(() => sendUpdates());
  return new Response(null, { status: isNew ? 201 : 200 });
}

/** It was deleted from the phone's wallet. */
export async function DELETE(request: Request, { params }: Context) {
  const { device, type, serial } = await params;
  const held = await heldCard(request, type, serial);
  if (!held) return new Response(null, { status: 401 });
  await withBusiness(held.card.businessId, (client) => client.query("delete from apple_devices where device_id = $1 and customer_id = $2", [device, serial]));
  return new Response(null, { status: 200 });
}
