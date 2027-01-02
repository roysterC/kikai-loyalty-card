import { cookies } from "next/headers";
import { cache } from "react";
import { scannerOf } from "./scanners";
import { currentOwner } from "./session";
import type { By } from "./stamps";

const secure = process.env.NODE_ENV === "production";
const NAME = secure ? "__Host-scanner" : "scanner";

/** Lasts as long as browsers allow. Switching it off is what ends it. */
export async function setScanner(token: string) {
  (await cookies()).set(NAME, token, { httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: 400 * 86_400 });
}

/** The scanner this phone is set up as, or null. Separate from the owner's sign-in, so staff never need it. */
export const currentScanner = cache(async () => {
  const token = (await cookies()).get(NAME)?.value;
  return token ? scannerOf(token) : null;
});

/** Who is holding this phone, if they may stamp: a scanner first, or else the signed-in owner. */
export async function whoCanStamp(): Promise<{ businessId: string; by: By } | null> {
  const scanner = await currentScanner();
  if (scanner) return { businessId: scanner.businessId, by: { scannerId: scanner.id } };
  const owner = await currentOwner();
  return owner?.businessId ? { businessId: owner.businessId, by: { owner: true, note: "Phone camera" } } : null;
}
