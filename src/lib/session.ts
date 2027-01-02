import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { getProgramme } from "./programmes";
import { ownerOf, SESSION_DAYS } from "./sign-in";

const secure = process.env.NODE_ENV === "production";
// __Host- makes the browser refuse the cookie unless it is secure and from this exact address.
const NAME = secure ? "__Host-session" : "session";

export const sessionToken = async () => (await cookies()).get(NAME)?.value;

export async function setSession(token: string) {
  (await cookies()).set(NAME, token, { httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: SESSION_DAYS * 86_400 });
}

export async function clearSession() {
  (await cookies()).set(NAME, "", { httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: 0 });
}

/** Who is signed in, or null. Looked up once per page. */
export const currentOwner = cache(async () => {
  const token = await sessionToken();
  return token ? ownerOf(token) : null;
});

/** For pages and actions that need a business: anyone without one is sent to the right step. */
export async function requireBusiness() {
  const owner = await currentOwner();
  if (!owner) redirect("/sign-in");
  if (!owner.businessId) redirect("/setup");
  return { email: owner.email, businessId: owner.businessId };
}

/** The signed-in owner's card and settings. Looked up once per page, as most of a screen wants them. */
export const myProgramme = cache(async () => getProgramme((await requireBusiness()).businessId));
