import type { Metadata } from "next";
import type { ReactNode } from "react";
import { DeviceMobileIcon } from "@phosphor-icons/react/ssr";
import { signOut } from "@/app/sign-in/actions";
import { AppLink } from "@/components/app-link";
import { Submit } from "@/components/submit";
import { button, Panel } from "@/components/ui";
import { ago } from "@/lib/dates";
import { currentScanner } from "@/lib/scanner-session";
import { listScanners } from "@/lib/scanners";
import { myProgramme, requireBusiness } from "@/lib/session";
import { Back } from "../title";
import { turnOff } from "./devices/actions";
import { SettingsForm } from "./form";
import { Weekly } from "./weekly";

export const metadata: Metadata = { title: "Settings" };

export default async function Settings() {
  const { businessId, email } = await requireBusiness();
  const [{ name, trade, minGapMinutes, usualGapDays, weeklyEmail }, scanners, here] = await Promise.all([myProgramme(), listScanners(businessId), currentScanner()]);
  return (
    <div className="flex max-w-[600px] flex-col gap-4 pt-[calc(env(safe-area-inset-top)+12px)] pb-12 md:pt-0">
      <Back href="/home">Home</Back>
      <h1 className="text-[32px] leading-[1.15] font-semibold tracking-[-0.025em]">Settings</h1>

      <Heading>Devices that can stamp</Heading>
      <Panel className="px-[18px] pb-[18px]">
        {scanners.length > 0 && (
          <ul>
            {scanners.map((s) => (
              <li key={s.id} className="flex min-h-[72px] items-center gap-3 border-b border-line">
                <DeviceMobileIcon aria-hidden="true" size={24} className="flex-none text-muted" />
                <span className="min-w-0 flex-1">
                  <span className="block font-medium wrap-anywhere">{s.name}</span>
                  <span className="block text-sm text-muted">{s.waiting ? "Waiting for it to scan the code" : s.id === here?.id ? "This device" : s.lastUsed ? `Last used ${ago(s.lastUsed)}` : "Ready, not used yet"}</span>
                </span>
                <form action={turnOff.bind(null, s.id)}>
                  <Submit look="quiet" busy="Switching off…" className="-mr-3 text-[15px] text-muted!" aria-label={`Switch off ${s.name}`}>
                    Switch off
                  </Submit>
                </form>
              </li>
            ))}
          </ul>
        )}
        <AppLink href="/settings/devices?add" className={`${button.secondary} mt-[18px] w-full`}>
          Add another device
        </AppLink>
        <p className="mt-3 text-sm text-muted">
          {scanners.length > 0 && "Lost one? Switch it off and it stops working straight away. "}
          While you’re signed in, this phone’s own camera can stamp too: point it at a customer’s card and open the link.
        </p>
      </Panel>

      <Heading>Your shop</Heading>
      <SettingsForm settings={{ name, trade, minGapMinutes, usualGapDays }} />

      <Panel className="divide-y divide-line px-[18px] py-0.5">
        <Row title="Monday email" text="When regulars have gone quiet.">
          <Weekly on={weeklyEmail} />
        </Row>
        <Row title="Your customer list" text="Names, emails and stamps.">
          <a href="/export" download className={button.small}>
            Download
          </a>
        </Row>
        <Row title="Signed in" text={email}>
          <form action={signOut}>
            <Submit look="small" busy="Signing out…">
              Sign out
            </Submit>
          </form>
        </Row>
      </Panel>
    </div>
  );
}

const Heading = ({ children }: { children: ReactNode }) => <h2 className="mt-1 text-[17px] font-semibold">{children}</h2>;

const Row = ({ title, text, children }: { title: string; text: string; children: ReactNode }) => (
  <div className="flex min-h-[76px] items-center justify-between gap-3.5 py-2">
    <span className="min-w-0">
      <span className="block font-medium">{title}</span>
      <span className="block text-sm text-muted wrap-anywhere">{text}</span>
    </span>
    {children}
  </div>
);
