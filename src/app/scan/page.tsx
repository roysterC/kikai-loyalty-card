import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Logo } from "@/components/logo";
import { Submit } from "@/components/submit";
import { Alone, button } from "@/components/ui";
import { scanHere } from "@/app/(owner)/settings/devices/actions";
import { currentScanner } from "@/lib/scanner-session";
import { currentOwner } from "@/lib/session";
import { ScanScreen } from "./scan-screen";

export const metadata: Metadata = { title: "Scan" };
export const viewport: Viewport = { themeColor: "#121310", viewportFit: "cover" };

export default async function Scan() {
  const [scanner, owner] = await Promise.all([currentScanner(), currentOwner()]);
  // Only the owner has somewhere else to go: a till's tablet just scans.
  if (scanner) return <ScanScreen business={scanner.business} home={owner?.businessId === scanner.businessId} />;
  return (
    <Alone className="gap-10!">
      <Logo />
      <div className="flex flex-col gap-5">
        <h1 className="text-[28px] leading-tight font-semibold tracking-[-0.025em]">This device isn’t set up to scan</h1>
        {owner?.businessId ? (
          <form action={scanHere} className="contents">
            <Submit busy="Setting up…">Scan with this device</Submit>
          </form>
        ) : (
          <>
            <p className="text-muted">It may have been switched off. The owner can set it up again from Settings.</p>
            <Link href="/sign-in" className={button.primary}>
              I’m the owner
            </Link>
          </>
        )}
      </div>
    </Alone>
  );
}
