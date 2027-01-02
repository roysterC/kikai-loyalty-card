import type { Metadata } from "next";
import { Logo } from "@/components/logo";
import { Submit } from "@/components/submit";
import { Alone } from "@/components/ui";
import { isToken } from "@/lib/text";
import { claimPhone } from "./actions";

export const metadata: Metadata = { title: "Set up a scanner" };

export default async function ScannerLink({ searchParams }: PageProps<"/scan/link">) {
  const { token } = await searchParams;
  return (
    <Alone className="gap-10!">
      <Logo />
      {isToken(token) ? (
        <form action={claimPhone} className="flex flex-col gap-5">
          <h1 className="text-[28px] leading-tight font-semibold tracking-[-0.025em]">Use this device to stamp cards?</h1>
          <p className="text-muted">It can only scan. It won’t see your customer list or settings.</p>
          <input type="hidden" name="token" value={token} />
          <Submit busy="Setting up…">Use this device</Submit>
        </form>
      ) : (
        <div className="flex flex-col gap-3">
          <h1 className="text-[28px] leading-tight font-semibold tracking-[-0.025em]">That code has stopped working</h1>
          <p className="text-muted">Each one works once, for 15 minutes. Make a new one from Settings in the owner’s account.</p>
        </div>
      )}
    </Alone>
  );
}
