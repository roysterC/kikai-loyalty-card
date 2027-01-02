"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { sendEmail } from "@/lib/email";
import { visitor, withinLimit } from "@/lib/limits";
import { clearSession, sessionToken, setSession } from "@/lib/session";
import { createLink, endSession, LINK_MINUTES, spendLink } from "@/lib/sign-in";
import { emailAddress } from "@/lib/text";
import { appUrl } from "@/lib/urls";

export type SignInState = { sentTo?: string; problem?: string; email?: string };

export async function requestLink(_: SignInState, form: FormData): Promise<SignInState> {
  const email = emailAddress(form.get("email"));
  if (!email) return { problem: "Check your email address. It should look like name@example.com.", email: String(form.get("email") ?? "").slice(0, 254) };
  try {
    if (!(await withinLimit(`sign-in from ${visitor(await headers())}`, 20)) || !(await withinLimit(`sign-in to ${email}`, 5)))
      return { problem: "That’s a lot of tries. Wait an hour, or use a link we’ve already sent you.", email };
    const link = appUrl(`/sign-in/link?token=${await createLink(email)}`);
    const sent = await sendEmail({
      to: email,
      subject: "Your sign-in link for Kikai Stamps",
      lines: ["Here’s your link to sign in to Kikai Stamps.", { button: "Sign in", href: link }, `It works once, for ${LINK_MINUTES} minutes.`, "If you didn’t ask for it, you can ignore this email."],
    });
    // Without an email key, development prints the link in the server's log.
    if (!sent && process.env.NODE_ENV === "production") return { problem: "We couldn’t send the email. Try again in a few minutes.", email };
    return { sentTo: email };
  } catch (error) {
    console.error("[SIGN-IN]", error);
    return { problem: "Something went wrong on our side. Try again in a few minutes.", email };
  }
}

export async function openLink(form: FormData) {
  const session = await spendLink(String(form.get("token") ?? ""));
  if (!session) redirect("/sign-in/link");
  await setSession(session);
  redirect("/home");
}

export async function signOut() {
  const token = await sessionToken();
  if (token) await endSession(token);
  await clearSession();
  redirect("/sign-in");
}
