import { AppLink } from "@/components/app-link";
import { cardFonts } from "@/components/card/fonts";
import { StampIcons } from "@/components/card/stamp-icons";
import { Logo } from "@/components/logo";
import { currentScanner } from "@/lib/scanner-session";
import { requireBusiness } from "@/lib/session";
import { PhoneBar, TopBar } from "./nav";

export default async function OwnerLayout({ children }: LayoutProps<"/">) {
  const [{ businessId }, scanner] = await Promise.all([requireBusiness(), currentScanner()]);
  const scanReady = scanner?.businessId === businessId;
  return (
    <div className={cardFonts}>
      <StampIcons />
      <header className="border-b border-line bg-surface max-md:hidden">
        <div className="mx-auto flex h-16 max-w-[1040px] items-center justify-between gap-6 px-6">
          <AppLink href="/home">
            <Logo />
          </AppLink>
          <TopBar scanReady={scanReady} />
        </div>
      </header>
      {/* Screens go by the room they're given rather than the window, so the product page can show them in a small phone. */}
      <main className="@container mx-auto max-w-[1040px] px-4 [--page-top:calc(env(safe-area-inset-top)+12px)] [--tab-bottom:176px] [--tab-top:calc(env(safe-area-inset-top)+20px)] md:px-6 md:pt-10 md:[--page-top:0px] md:[--tab-bottom:64px] md:[--tab-top:0px]">{children}</main>
      <div className="md:hidden">
        <PhoneBar scanReady={scanReady} />
      </div>
    </div>
  );
}
