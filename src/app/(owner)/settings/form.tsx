"use client";

import { useActionState } from "react";
import { Submit } from "@/components/submit";
import { Check, Field, input, Panel, Problem, Select } from "@/components/ui";
import { GAPS, TRADES } from "@/content/stamp-cards";
import { updateSettings, type SettingsState } from "./actions";

export function SettingsForm({ settings: first, email }: { settings: SettingsState["settings"]; email: string }) {
  const [{ settings, saved, problem }, save] = useActionState(updateSettings, { settings: first });
  return (
    <Panel>
      {/* The key puts the answers back: React empties a form once its action has run. */}
      <form key={JSON.stringify(settings)} action={save} className="flex flex-col gap-6 p-5 sm:p-6">
        <Field label="Business name" hint="Used in emails to your customers. The name on the card is set with its design.">
          <input name="name" required maxLength={60} defaultValue={settings.name} className={input} />
        </Field>
        <Field label="What you do">
          <Select name="trade" defaultValue={settings.trade}>
            {Object.entries(TRADES).map(([key, { label }]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Shortest time between stamps" hint="Stops one visit being stamped twice.">
          <Select name="gap" defaultValue={settings.minGapMinutes}>
            {Object.entries(GAPS).map(([minutes, label]) => (
              <option key={minutes} value={minutes}>
                {label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Days between a regular’s visits" hint="Your best guess. Once someone has been three times, we go by their own visits instead.">
          <input name="usual" type="number" inputMode="numeric" required min={1} max={365} defaultValue={settings.usualGapDays} className={`${input} max-w-32`} />
        </Field>
        <Check name="weekly" defaultChecked={settings.weeklyEmail}>
          Email me on Mondays when regulars have gone quiet
          <span className="block text-sm text-muted wrap-anywhere">To {email}. No email if there’s nobody new.</span>
        </Check>
        {problem && <Problem>{problem}</Problem>}
        <div className="flex items-center gap-4">
          <Submit busy="Saving…">Save</Submit>
          <span role="status" className="text-good">
            {saved && "Saved"}
          </span>
        </div>
      </form>
    </Panel>
  );
}
