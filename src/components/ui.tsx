import type { ComponentProps, ReactNode } from "react";
import { CaretDownIcon } from "@phosphor-icons/react/ssr";

/** The app's few building blocks. Every screen is made of these. */

const shape = "inline-flex items-center justify-center gap-2 rounded-control font-medium whitespace-nowrap transition-colors duration-150 disabled:cursor-default disabled:opacity-50";
export const button = {
  primary: `${shape} min-h-13 px-5 text-[17px] bg-ink text-white hover:bg-ink-hover`,
  secondary: `${shape} min-h-13 px-5 text-[17px] bg-surface text-ink inset-ring inset-ring-field/60 hover:bg-sunken`,
  /** For a row that has other things in it. */
  small: `${shape} min-h-11 px-4 text-[15px] bg-surface text-ink inset-ring inset-ring-field/60 hover:bg-sunken`,
  quiet: `${shape} min-h-11 px-3.5 text-ink hover:bg-sunken`,
  danger: `${shape} min-h-13 px-5 text-[17px] bg-alert text-white hover:bg-[#8f1d16]`,
};

export const input = "min-h-12 w-full rounded-control border border-field bg-surface px-3.5 text-base text-ink placeholder:text-muted";

export function Select(props: ComponentProps<"select">) {
  return (
    <span className="relative block">
      <select {...props} className={`${input} appearance-none pr-11`} />
      <CaretDownIcon aria-hidden="true" size={18} className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2" />
    </span>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-[15px] font-medium">{label}</span>
      {children}
      {hint && <span className="text-sm text-muted">{hint}</span>}
    </label>
  );
}

/** A tick box with its words beside it, all of it pressable. */
export function Check({ children, ...props }: { children: ReactNode } & ComponentProps<"input">) {
  return (
    <label className="flex cursor-pointer items-start gap-3 py-1 leading-snug">
      <input type="checkbox" {...props} className="mt-px size-5.5 flex-none accent-ink" />
      <span>{children}</span>
    </label>
  );
}

export function Panel({ className = "", ...props }: ComponentProps<"section">) {
  return <section className={`rounded-panel border border-line bg-surface ${className}`} {...props} />;
}

export function Title({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
      <h1 className="text-[28px] leading-tight font-semibold tracking-[-0.025em] wrap-anywhere">{children}</h1>
      {aside}
    </div>
  );
}

export function Problem({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="rounded-control bg-alert-tint px-4 py-3 text-alert">
      {children}
    </p>
  );
}

const tones = { good: "bg-good-tint text-good", quiet: "bg-quiet-tint text-quiet", plain: "bg-sunken text-muted" };
export function Chip({ tone = "plain", children }: { tone?: keyof typeof tones; children: ReactNode }) {
  return <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-[13px] leading-none font-medium whitespace-nowrap ${tones[tone]}`}>{children}</span>;
}

/** A page with one thing to do, for anyone who isn't in the owner's pages. */
export function Alone({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <main className={`mx-auto flex min-h-dvh w-full max-w-[420px] flex-col justify-center gap-6 px-5 py-10 ${className}`}>{children}</main>;
}

/** A choice that stays pressed. */
export function Choice({ on, className = "", ...props }: { on: boolean } & ComponentProps<"button">) {
  return <button type="button" aria-pressed={on} className={`${shape} min-h-11 px-3.5 inset-ring ${chosen(on)} ${className}`} {...props} />;
}
const chosen = (on: boolean) => (on ? "bg-ink text-white inset-ring-ink" : "bg-surface text-ink inset-ring-field/60 hover:bg-sunken");

/** A choice with a picture above its name, in a grid of equal boxes. */
export function Tile({ on, picture, children, className = "", ...props }: { on: boolean; picture: ReactNode } & ComponentProps<"button">) {
  return (
    <button type="button" aria-pressed={on} className={`flex min-w-0 flex-col items-center justify-center gap-1 rounded-control px-0.5 py-1.5 text-[13px] leading-[1.15] font-medium transition-colors inset-ring ${chosen(on)} ${className}`} {...props}>
      {picture}
      <span className="grid min-h-[2.3em] place-items-center text-balance">{children}</span>
    </button>
  );
}

/** On or off, and it happens straight away. Give it a name with aria-label or aria-labelledby. */
export function Switch({ on, ...props }: { on: boolean } & ComponentProps<"button">) {
  return (
    <button type="button" role="switch" aria-checked={on} className="group/switch flex h-11 w-13.5 flex-none items-center disabled:opacity-60" {...props}>
      <span className={`flex h-8 w-full rounded-full p-[3px] transition-colors ${on ? "justify-end bg-ink" : "bg-field"}`}>
        <span className="size-6.5 rounded-full bg-surface" />
      </span>
    </button>
  );
}

/** Two or more views of the same thing, side by side. One is always showing. */
export function Segments<T extends string>({ label, value, onChange, options }: { label: string; value: T; onChange: (v: T) => void; options: { key: T; label: ReactNode }[] }) {
  return (
    <div role="group" aria-label={label} className="flex rounded-control bg-sunken p-1">
      {options.map(({ key, label }) => (
        <button
          key={key}
          type="button"
          aria-pressed={key === value}
          onClick={() => onChange(key)}
          className={`min-h-11 flex-1 rounded-[10px] px-1 ${options.length > 4 ? "text-sm" : "text-[15px]"} leading-tight font-medium transition-colors ${key === value ? "bg-surface text-ink shadow-[0_1px_3px_rgb(25_26_23/0.16)]" : "text-muted hover:text-ink"}`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
