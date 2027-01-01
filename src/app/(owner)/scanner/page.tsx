import type { Metadata } from "next";
import Link from "next/link";
import { DeviceMobileIcon } from "@phosphor-icons/react/ssr";
import { QrCode } from "@/components/card/stamp-card";
import { Submit } from "@/components/submit";
import { button, Field, input, Panel, Title } from "@/components/ui";
import { ago } from "@/lib/dates";
import { currentScanner } from "@/lib/scanner-session";
import { LINK_MINUTES, listScanners } from "@/lib/scanners";
import { requireBusiness } from "@/lib/session";
import { isToken } from "@/lib/text";
import { appUrl } from "@/lib/urls";
import { addAnother, turnOff, scanHere } from "./actions";
import { Watch } from "./watch";

export const metadata: Metadata = { title: "Scanner" };

export default async function ScannerPage({ searchParams }: PageProps<"/scanner">) {
  const { businessId } = await requireBusiness();
  const [scanners, here, { add, link }] = await Promise.all([listScanners(businessId), currentScanner(), searchParams]);
  const isScanner = here?.businessId === businessId;
  const waiting = scanners.some((s) => s.waiting);

  return (
    <div className="flex max-w-[600px] flex-col gap-6">
      <Title>Scanner</Title>
      <p className="-mt-3 text-muted">Leave a phone or tablet by the till with its camera on. Customers hold up their card and the stamp lands. Nothing to press.</p>

      {isToken(link) && waiting ? (
        <Panel className="flex flex-col items-center gap-5 p-6 text-center">
          <Watch />
          <h2 className="text-xl font-semibold tracking-[-0.015em]">Point the other device’s camera at this</h2>
          <QrCode text={appUrl(`/scan/link?token=${link}`)} className="size-56 rounded-control border border-line" />
          <p className="text-muted">It works once, for {LINK_MINUTES} minutes. This page will tell you when it’s ready.</p>
          <Link href="/scanner" className={button.quiet}>
            Close
          </Link>
        </Panel>
      ) : add !== undefined ? (
        <Panel className="p-5 sm:p-6">
          <form action={addAnother} className="flex flex-col gap-5">
            <Field label="What should we call it?" hint="Its name goes next to every stamp it gives.">
              <input name="name" required autoFocus maxLength={30} placeholder="Front desk tablet" className={input} />
            </Field>
            <div className="flex flex-wrap gap-2">
              <Submit busy="Making a code…">Next</Submit>
              <Link href="/scanner" className={button.quiet}>
                Cancel
              </Link>
            </div>
          </form>
        </Panel>
      ) : (
        <div className="flex flex-wrap gap-2">
          {isScanner ? (
            <Link href="/scan" className={button.primary}>
              Start scanning
            </Link>
          ) : (
            <form action={scanHere}>
              <Submit busy="Setting up…">Scan with this device</Submit>
            </form>
          )}
          <Link href="/scanner?add" className={button.secondary}>
            Add another device
          </Link>
        </div>
      )}

      <p className="text-muted">
        No scanner to hand? Point this phone’s own camera at a customer’s card and open the link. You’ll be asked before anything is stamped.
      </p>

      {scanners.length > 0 && (
        <section aria-labelledby="phones" className="flex flex-col gap-3">
          <h2 id="phones" className="text-xl font-semibold tracking-[-0.015em]">
            Your scanners
          </h2>
          <Panel>
            <ul className="divide-y divide-line">
              {scanners.map((s) => (
                <li key={s.id} className="flex items-center gap-4 px-5 py-3.5">
                  <DeviceMobileIcon aria-hidden="true" size={24} className="flex-none text-muted" />
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium wrap-anywhere">{s.name}</span>
                    <span className="block text-sm text-muted">{s.waiting ? "Waiting for it to scan the code" : s.id === here?.id ? "This device" : s.lastUsed ? `Last used ${ago(s.lastUsed)}` : "Ready, not used yet"}</span>
                  </span>
                  <form action={turnOff.bind(null, s.id)}>
                    <Submit look="quiet" busy="Switching off…" className="-mr-2 text-muted!" aria-label={`Switch off ${s.name}`}>
                      Switch off
                    </Submit>
                  </form>
                </li>
              ))}
            </ul>
          </Panel>
          <p className="text-sm text-muted">Lost one? Switch it off here and it stops working straight away.</p>
        </section>
      )}
    </div>
  );
}
