import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { CardView } from "@/app/(owner)/card/view";
import { CustomerView } from "@/app/(owner)/customers/[id]/view";
import { CustomerList } from "@/app/(owner)/customers/customer-list";
import { rowsOf } from "@/app/(owner)/customers/rows";
import { HomeView } from "@/app/(owner)/home/view";
import { Compose } from "@/app/(owner)/messages/new/compose";
import { MessagesView } from "@/app/(owner)/messages/view";
import { ReportsView } from "@/app/(owner)/reports/view";
import { SettingsView } from "@/app/(owner)/settings/view";
import { Back, TabTitle } from "@/app/(owner)/title";
import { cardFonts } from "@/components/card/fonts";
import { StampIcons } from "@/components/card/stamp-icons";
import { Logo } from "@/components/logo";
import { button } from "@/components/ui";
import { isQuiet } from "@/lib/customers";
import { DAY } from "@/lib/dates";
import { currentOwner } from "@/lib/session";
import { appUrl } from "@/lib/urls";
import { design, example } from "./_tour/example";
import { ExampleDesigner } from "./_tour/example-designer";
import { ScanDemo } from "./_tour/scan-demo";
import { Tour } from "./_tour/tour";

export const metadata: Metadata = { title: { absolute: "Kikai Stamps" }, description: "Stamp cards for small shops, run from your phone." };

export default async function ProductPage() {
  if (await currentOwner()) redirect("/home");
  return (
    <div className={`mx-auto max-w-[1264px] px-4 py-5 sm:px-6 sm:py-7 ${cardFonts}`}>
      <StampIcons />
      <header className="flex items-center justify-between gap-4">
        <Logo />
        <Link href="/sign-in" className={button.small}>
          Sign in
        </Link>
      </header>
      <main>
        <Tour screens={screens()}>
          <div className="flex flex-col items-start gap-5">
            <h1 className="text-[clamp(40px,4.6vw,64px)] leading-[1.02] font-semibold tracking-[-0.04em]">Run your stamp card from your phone.</h1>
            <p className="max-w-[560px] text-xl leading-snug text-muted">Stamp cards at the counter, message your regulars and see who came back. Nothing to download, for you or your customers.</p>
            <Link href="/sign-in" className={`${button.primary} min-h-14! px-6.5! text-lg!`}>
              Make your card
            </Link>
          </div>
        </Tour>
      </main>
    </div>
  );
}

/** The app's own screens, filled in for a shop we made up. */
function screens() {
  const { now, customers, report, messages } = example();
  const quiet = customers.filter((c) => isQuiet(c, now)).length;
  const ready = customers.filter((c) => c.count >= design.goal).length;
  // Nowhere, as there's no such shop.
  const link = appUrl("/");
  const tab = "flex flex-col gap-4 pt-(--tab-top) pb-(--tab-bottom)";
  const day = (n: number) => new Date(now.getTime() + n * DAY).toISOString().slice(0, 10);
  const write = (to: "everyone" | "quiet") => (
    <div className="flex flex-col gap-4 pt-(--page-top) pb-12">
      <Back href="/messages">Messages</Back>
      <h1 className="text-[32px] leading-[1.15] font-semibold tracking-[-0.025em]">Write a message</h1>
      <Compose one={null} first={to} counts={{ all: 88, everyone: 61, quiet }} inGoogle={{ everyone: 0, quiet: 0 }} days={{ first: day(1), last: day(60) }} />
    </div>
  );
  return {
    "/home": <HomeView design={design} report={report} quiet={quiet} ready={ready} now={now} />,
    "/messages": (
      <div className={tab}>
        <TabTitle design={design}>Messages</TabTitle>
        <MessagesView design={design} {...messages} />
      </div>
    ),
    "/messages/new": write("everyone"),
    "/messages/new?to=quiet": write("quiet"),
    "/reports": <ReportsView design={design} report={report} quiet={quiet} />,
    "/card": <CardView design={design} published link={link} have={103} used={88} full={ready} />,
    "/card/change": <ExampleDesigner design={design} />,
    "/customers": (
      <div className={tab}>
        <TabTitle design={design}>Customers</TabTitle>
        <CustomerList rows={rowsOf(customers, design.goal, now)} goal={design.goal} show="all" />
      </div>
    ),
    ...Object.fromEntries(customers.map((c) => [`/customers/${c.id}`, <CustomerView key={c.id} customer={c} design={design} now={now} />])),
    "/settings": (
      <SettingsView
        programme={{ name: design.name, trade: design.trade, minGapMinutes: 60, usualGapDays: 28, weeklyEmail: true }}
        email="you@example.com"
        scanners={[{ id: "1", name: "Front desk tablet", waiting: false, lastUsed: new Date() }]}
      />
    ),
    "/scan": <ScanDemo design={design} code={link} />,
  };
}
