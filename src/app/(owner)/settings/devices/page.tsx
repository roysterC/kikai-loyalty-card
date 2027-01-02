import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AppLink } from "@/components/app-link";
import { QrCode } from "@/components/card/stamp-card";
import { Submit } from "@/components/submit";
import { button, Field, input, Panel } from "@/components/ui";
import { LINK_MINUTES, listScanners } from "@/lib/scanners";
import { requireBusiness } from "@/lib/session";
import { isToken } from "@/lib/text";
import { appUrl } from "@/lib/urls";
import { Back } from "../../title";
import { addAnother } from "./actions";
import { Watch } from "./watch";

export const metadata: Metadata = { title: "Add a device" };

/** Names a new device, then shows the code that sets it up. */
export default async function AddDevice({ searchParams }: PageProps<"/settings/devices">) {
  const [{ businessId }, { link }] = await Promise.all([requireBusiness(), searchParams]);
  // Once the other device has read the code there's nothing left to do here.
  if (link !== undefined && (!isToken(link) || !(await listScanners(businessId)).some((s) => s.waiting))) redirect("/settings");

  return (
    <div className="flex max-w-[600px] flex-col gap-4 pt-[calc(env(safe-area-inset-top)+12px)] pb-12 md:pt-0">
      <Back href="/settings">Settings</Back>
      {isToken(link) ? (
        <Panel className="flex flex-col items-center gap-5 p-6 text-center">
          <Watch />
          <h1 className="text-[28px] leading-[1.15] font-semibold tracking-[-0.025em]">Point the other device’s camera at this</h1>
          <QrCode text={appUrl(`/scan/link?token=${link}`)} className="size-56 rounded-control border border-line" />
          <p className="text-muted">It works once, for {LINK_MINUTES} minutes. This page closes when the device is ready.</p>
        </Panel>
      ) : (
        <>
          <h1 className="text-[32px] leading-[1.15] font-semibold tracking-[-0.025em]">Add a device</h1>
          <p className="text-muted">Leave a phone or tablet by the till with its camera on. Customers hold up their card and the stamp lands.</p>
          <form action={addAnother} className="flex flex-col gap-5">
            <Field label="What should we call it?" hint="Its name goes next to every stamp it gives.">
              <input name="name" required maxLength={30} placeholder="Front desk tablet" className={input} />
            </Field>
            <div className="flex gap-2.5">
              <Submit busy="Making a code…" className="flex-1 @3xl:flex-none">
                Next
              </Submit>
              <AppLink href="/settings" className={button.secondary}>
                Cancel
              </AppLink>
            </div>
          </form>
        </>
      )}
    </div>
  );
}
