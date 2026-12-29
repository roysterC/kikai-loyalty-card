import { timingSafeEqual } from "node:crypto";
import { isUuid } from "../text";
import { apple } from "./apple";
import { walletCard, type WalletCard } from "./card";

/** The card a phone is asking about, if it proves it holds it. Used by the addresses Apple's phones call (src/app/api/apple). */
export async function heldCard(request: Request, type: string, serial: string): Promise<{ card: WalletCard; config: NonNullable<ReturnType<typeof apple>> } | null> {
  const config = apple();
  if (!config || type !== config.passType || !isUuid(serial)) return null;
  const card = await walletCard({ customerId: serial });
  if (!card) return null;
  const [given, wanted] = [Buffer.from(request.headers.get("authorization") ?? ""), Buffer.from(`ApplePass ${card.token}`)];
  return given.length === wanted.length && timingSafeEqual(given, wanted) ? { card, config } : null;
}

export const isDevice = (v: string) => /^[\w-]{1,128}$/.test(v);

export const passResponse = (file: Buffer, changedAt: Date) =>
  new Response(new Uint8Array(file), {
    headers: { "Content-Type": "application/vnd.apple.pkpass", "Content-Disposition": 'inline; filename="stamp-card.pkpass"', "Last-Modified": changedAt.toUTCString(), "Cache-Control": "no-store" },
  });
