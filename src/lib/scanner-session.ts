import { cookies } from "next/headers";
import { cache } from "react";
import { scannerOf } from "./scanners";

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
