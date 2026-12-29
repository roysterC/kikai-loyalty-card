import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Logo } from "@/components/logo";
import { Alone, button } from "@/components/ui";
import { currentScanner } from "@/lib/scanner-session";
import { ScanScreen } from "./scan-screen";

export const metadata: Metadata = { title: "Scan" };
export const viewport: Viewport = { themeColor: "#121310", viewportFit: "cover" };

export default async function Scan() {
  const scanner = await currentScanner();
  if (scanner) return <ScanScreen business={scanner.business} />;
  return (
    <Alone className="gap-10!">
      <Logo />
      <div className="flex flex-col gap-5">
        <h1 className="text-[28px] leading-tight font-semibold tracking-[-0.025em]">This device isn’t set up to scan</h1>
        <p className="text-muted">It may have been switched off. The owner can set it up again from Scanner.</p>
        <Link href="/scanner" className={button.primary}>
          I’m the owner
        </Link>
      </div>
    </Alone>
  );
}
