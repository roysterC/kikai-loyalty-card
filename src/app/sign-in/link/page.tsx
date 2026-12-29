import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/logo";
import { Submit } from "@/components/submit";
import { Alone, button } from "@/components/ui";
import { openLink } from "../actions";

export const metadata: Metadata = { title: "Sign in" };

/** Opening the page doesn't spend the link: some email systems open every link to check it. */
export default async function SignInLink({ searchParams }: PageProps<"/sign-in/link">) {
  const { token } = await searchParams;
  return (
    <Alone className="gap-10!">
      <Logo />
      {typeof token === "string" ? (
        <form action={openLink} className="flex flex-col gap-5">
          <h1 className="text-[28px] leading-tight font-semibold tracking-[-0.025em]">You’re nearly in</h1>
          <input type="hidden" name="token" value={token} />
          <Submit busy="Signing in…">Sign in to Kikai Stamps</Submit>
        </form>
      ) : (
        <div className="flex flex-col gap-5">
          <h1 className="text-[28px] leading-tight font-semibold tracking-[-0.025em]">That link has stopped working</h1>
          <p className="text-muted">Each one works once, for 15 minutes. Ask for a new one and use it straight away.</p>
          <Link href="/sign-in" className={button.primary}>
            Get a new link
          </Link>
        </div>
      )}
    </Alone>
  );
}
