import type { Metadata } from "next";
import { Submit } from "@/components/submit";
import { button, Panel, Title } from "@/components/ui";
import { signOut } from "@/app/sign-in/actions";
import { getProgramme } from "@/lib/programmes";
import { requireBusiness } from "@/lib/session";
import { SettingsForm } from "./form";

export const metadata: Metadata = { title: "Settings" };

export default async function Settings() {
  const { businessId, email } = await requireBusiness();
  const { name, trade, minGapMinutes, usualGapDays, weeklyEmail } = await getProgramme(businessId);
  return (
    <div className="flex max-w-[600px] flex-col gap-6">
      <Title>Settings</Title>
      <SettingsForm settings={{ name, trade, minGapMinutes, usualGapDays, weeklyEmail }} email={email} />
      <Panel className="divide-y divide-line">
        <Row title="Your customer list" text="A spreadsheet of names, emails and stamps.">
          <a href="/export" download className={button.secondary}>
            Download
          </a>
        </Row>
        <Row title="Signed in" text={email}>
          <form action={signOut}>
            <Submit look="secondary" busy="Signing out…">
              Sign out
            </Submit>
          </form>
        </Row>
      </Panel>
    </div>
  );
}

function Row({ title, text, children }: { title: string; text: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-4 p-5 sm:px-6">
      <span className="min-w-0">
        <span className="block font-medium">{title}</span>
        <span className="block text-muted wrap-anywhere">{text}</span>
      </span>
      {children}
    </div>
  );
}
