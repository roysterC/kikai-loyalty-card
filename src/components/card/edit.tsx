"use client";

import { useId, useRef, useState, type ComponentProps, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { DotsNineIcon, ImageIcon, MinusIcon, PaintBrushIcon, PlusIcon, SquareIcon, StorefrontIcon } from "@phosphor-icons/react";
import { Choice, Problem, Switch, Tile } from "@/components/ui";
import { FACES, GOAL, LOOKS, STAMPS, THEMES, TRADES, type FaceName, type StampName, type ThemeName, type TradeName } from "@/content/stamp-cards";
import { inkOf, LOGO_AT, LOGO_RANGE, PHOTO_AT, PHOTO_RANGE, readable, themeOf, type CardDesign, type LogoAt, type PhotoAt } from "@/lib/card-design";
import { shrinkLogo, shrinkPhoto } from "@/lib/shrink-image";
import { StampCard } from "./stamp-card";

/** The pieces a card is changed with, shared by setting up and "Change your card". */
type Edit = { design: CardDesign; change: (changes: Partial<CardDesign>) => void };

const StampIcon = ({ name, size = 24 }: { name: StampName; size?: number }) => (
  <svg aria-hidden="true" width={size} height={size} fill="currentColor" className="flex-none">
    <use href={`#stamp-${name}`} width={size} height={size} />
  </svg>
);

// Every grid here is w-full. Without its own width, Safari makes one a single column when its tab opens.

export function Trades({ value, onPick }: { value: TradeName | null; onPick: (trade: TradeName) => void }) {
  return (
    <div role="group" aria-label="What do you do?" className="grid w-full auto-rows-[76px] grid-cols-[repeat(auto-fill,minmax(64px,1fr))] gap-2">
      {(Object.keys(TRADES) as TradeName[]).map((trade) => (
        <Tile key={trade} on={trade === value} picture={<StampIcon name={TRADES[trade].sign} />} onClick={() => onPick(trade)} className="text-xs!">
          {TRADES[trade].label}
        </Tile>
      ))}
    </div>
  );
}

const ring = (on: boolean) => (on ? "shadow-[0_0_0_3px_var(--color-surface),0_0_0_5px_var(--color-ink)]" : "inset-ring inset-ring-black/10");

export function Colours({ design, change }: Edit) {
  return (
    <div role="group" aria-label="Colour" className="grid w-full max-w-[440px] grid-cols-[repeat(7,44px)] justify-between gap-y-3.5 px-0.5 py-1">
      {(Object.keys(THEMES) as ThemeName[]).map((name) => (
        <button key={name} type="button" aria-label={name} aria-pressed={name === design.colour} onClick={() => change({ colour: name })} className={`size-11 rounded-full ${ring(name === design.colour)}`} style={{ background: THEMES[name].body }} />
      ))}
      <OwnColour label="Choose your own colour" value={themeOf(design.colour).body} mine={design.colour.startsWith("#")} onPick={(colour) => change({ colour })} />
    </div>
  );
}

/** Every colour there is, behind a plus. */
function OwnColour({ label, value, mine, onPick }: { label: string; value: string; mine: boolean; onPick: (colour: `#${string}`) => void }) {
  return (
    <span className={`relative grid size-11 flex-none place-items-center rounded-full bg-[conic-gradient(#e5484d,#f5b43c,#6fbf73,#2f9fb5,#4a63d8,#a24bc4,#e5484d)] has-focus-visible:outline-2 has-focus-visible:outline-offset-2 ${mine ? ring(true) : ""}`}>
      <span className="grid size-[27px] place-items-center rounded-full" style={mine ? { background: value, color: themeOf(value as `#${string}`).ink } : { background: "#ffffff" }}>
        <PlusIcon aria-hidden="true" size={17} />
      </span>
      <input type="color" aria-label={label} title={label} value={value} onChange={(e) => onPick(e.target.value as `#${string}`)} className="absolute inset-0 size-full cursor-pointer opacity-0" />
    </span>
  );
}

export function Backs({ design, change }: Edit) {
  const backs = [
    { look: "art", Icon: PaintBrushIcon },
    { look: "icons", Icon: DotsNineIcon },
    { look: "plain", Icon: SquareIcon },
  ] as const;
  return (
    <Group label="Behind the stamps" hint="Or use your own, in Picture.">
      <div className="grid w-full grid-cols-3 gap-2">
        {backs.map(({ look, Icon }) => (
          <Tile key={look} on={look === design.look} picture={<Icon aria-hidden="true" size={24} />} onClick={() => change({ look })}>
            {LOOKS[look]}
          </Tile>
        ))}
      </div>
    </Group>
  );
}

export function Lettering({ design, change }: Edit) {
  return (
    <div role="group" aria-label="Lettering" className="grid w-full auto-rows-[68px] grid-cols-[repeat(auto-fill,minmax(80px,1fr))] gap-2">
      {(Object.keys(FACES) as FaceName[]).map((name) => {
        const { label, font, weight, scale } = FACES[name];
        return (
          <button key={name} type="button" aria-pressed={name === design.face} onClick={() => change({ face: name })} className={`flex min-w-0 flex-col items-center justify-center gap-0.5 rounded-control text-[13px] leading-tight font-medium transition-colors inset-ring ${name === design.face ? "bg-ink text-white inset-ring-ink" : "bg-surface inset-ring-field/60 hover:bg-sunken"}`}>
            <span aria-hidden="true" className="h-8 leading-8" style={{ fontFamily: `${font}, var(--font-geist-sans), sans-serif`, fontWeight: weight, fontSize: Math.round(25 * scale) }}>
              Aa
            </span>
            {label}
          </button>
        );
      })}
    </div>
  );
}

export function TextColour({ design, change }: Edit) {
  const id = useId();
  const own = design.text?.startsWith("#") ?? false;
  return (
    <>
      <div role="group" aria-labelledby={id} className="flex flex-wrap items-center justify-between gap-2.5">
        <span id={id} className="text-[15px] font-medium">
          Text colour
        </span>
        <div className="flex items-center gap-2.5">
          <div className="flex rounded-control bg-sunken p-[3px]">
            {([undefined, "light", "dark"] as const).map((text) => (
              <button
                key={text ?? "auto"}
                type="button"
                aria-pressed={design.text === text}
                onClick={() => change({ text })}
                className={`min-h-11 rounded-[11px] px-3 text-[15px] font-medium transition-colors ${design.text === text ? "bg-surface text-ink shadow-[0_1px_3px_rgb(25_26_23/0.16)]" : "text-muted hover:text-ink"}`}
              >
                {text === "light" ? "Light" : text === "dark" ? "Dark" : "Auto"}
              </button>
            ))}
          </div>
          <OwnColour label="Choose your own text colour" value={inkOf(design)} mine={own} onPick={(text) => change({ text })} />
        </div>
      </div>
      <div role="status" className="empty:hidden">
        {!readable(design) && <p className="rounded-control bg-quiet-tint px-4 py-3 text-[15px] text-quiet">Hard to read on this colour. Auto always shows up.</p>}
      </div>
    </>
  );
}

/** `scroll` lays them out in two rows to swipe along, where there's no room for all thirty. */
export function Stamps({ design, change, scroll = false }: Edit & { scroll?: boolean }) {
  // The ones that suit the trade first.
  const fitting: StampName[] = TRADES[design.trade].icons;
  return (
    <div role="group" aria-label="Stamp" className={scroll ? "-mx-4 grid auto-cols-[59px] grid-flow-col grid-rows-[56px_56px] gap-2 overflow-x-auto px-4 py-1 [scrollbar-width:none] sm:-mx-6 sm:px-6" : "grid w-full grid-cols-[repeat(auto-fill,minmax(50px,1fr))] gap-2"}>
      {[...fitting, ...STAMPS.filter((s) => !fitting.includes(s))].map((name) => (
        <Choice key={name} on={name === design.stamp && !design.logoStamp} aria-label={name} onClick={() => change({ stamp: name, logoStamp: undefined })} className={`px-0! ${scroll ? "" : "aspect-square min-h-0!"}`}>
          <StampIcon name={name} size={29} />
        </Choice>
      ))}
    </div>
  );
}

export function Goal({ design, change, hint }: Edit & { hint?: string }) {
  const id = useId();
  const step = (by: 1 | -1) => {
    const goal = design.goal + by;
    const Icon = by === 1 ? PlusIcon : MinusIcon;
    return (
      <button type="button" aria-label={by === 1 ? "One more" : "One fewer"} disabled={goal < GOAL.least || goal > GOAL.most} onClick={() => change({ goal })} className="grid size-[46px] place-items-center rounded-[13px] bg-surface hover:bg-paper disabled:opacity-35">
        <Icon aria-hidden="true" size={20} />
      </button>
    );
  };
  return (
    <div role="group" aria-labelledby={id} className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-3">
        <span id={id} className="text-[15px] font-medium">
          Stamps to fill the card
        </span>
        <div className="flex items-center gap-1 rounded-2xl bg-sunken p-[3px]">
          {step(-1)}
          <span role="status" className="min-w-[46px] text-center text-2xl font-semibold tabular-nums">
            {design.goal}
          </span>
          {step(1)}
        </div>
      </div>
      {hint && <span className="text-sm text-muted">{hint}</span>}
    </div>
  );
}

export function Ideas({ design, change }: Edit) {
  return (
    <Group label="Ideas">
      <div className="flex flex-wrap gap-2">
        {TRADES[design.trade].rewards.map((reward) => (
          <Choice key={reward} on={reward === design.reward} onClick={() => change({ reward })}>
            {reward}
          </Choice>
        ))}
      </div>
    </Group>
  );
}

export function Group({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  const id = useId();
  return (
    <div role="group" aria-labelledby={id} className="flex flex-col items-start gap-2.5">
      <span id={id} className="text-[15px] font-medium">
        {label}
      </span>
      {children}
      {hint && <span className="text-sm text-muted">{hint}</span>}
    </div>
  );
}

// ---- The owner's own pictures

type Part = "photo" | "logo";

const keep = (v: number, [least, most]: readonly [number, number]) => Math.min(most, Math.max(least, v));

/** Moves the background by a share of its frame. How far that takes it depends on how much of it is cut off. */
function movePhoto(from: PhotoAt, dx: number, dy: number): PhotoAt {
  const frame = 375 / 144;
  const spare = { x: Math.max(1, from.shape / frame) * from.zoom - 1, y: Math.max(1, frame / from.shape) * from.zoom - 1 };
  return {
    ...from,
    x: spare.x > 0.01 ? keep(from.x - (dx / spare.x) * 100, PHOTO_RANGE.x) : from.x,
    y: spare.y > 0.01 ? keep(from.y - (dy / spare.y) * 100, PHOTO_RANGE.y) : from.y,
  };
}
const moveLogo = (from: LogoAt, dx: number, dy: number): LogoAt => ({ ...from, x: keep(from.x + dx * 100, LOGO_RANGE.x), y: keep(from.y + dy * 100, LOGO_RANGE.y) });

/** Which picture is being changed. Kept by the page, as the background is moved on the card itself. */
export function usePictures({ design, change }: Edit) {
  const [picked, setPicked] = useState<Part | null>(null);
  const [problem, setProblem] = useState(false);
  const has = { photo: !!design.photo && design.look === "photo", logo: !!design.logo };
  const part = picked && has[picked] ? picked : has.photo ? "photo" : has.logo ? "logo" : null;
  return {
    part,
    problem,
    pick(next: Part) {
      setPicked(next);
      if (next === "photo") change({ look: "photo" });
    },
    async choose(next: Part, file: File) {
      try {
        const made = next === "photo" ? { ...(await shrinkPhoto(file)), look: "photo" as const } : await shrinkLogo(file);
        setPicked(next);
        setProblem(false);
        change(made);
      } catch {
        setProblem(true);
      }
    },
  };
}
type PicturesState = ReturnType<typeof usePictures>;

export function Pictures({ design, change, pictures: { part, problem, pick, choose } }: Edit & { pictures: PicturesState }) {
  const photoAt = design.photoAt ?? PHOTO_AT;
  const logoAt = design.logoAt ?? LOGO_AT;
  const stampToo = useId();
  return (
    <>
      <div className="grid w-full grid-cols-2 gap-2.5">
        {(["photo", "logo"] as const).map((key) => {
          const [name, Icon, round] = key === "photo" ? (["Background", ImageIcon, "rounded-[11px]"] as const) : (["Your icon", StorefrontIcon, "rounded-full"] as const);
          const picture = design[key];
          const state = part === key ? "Adjusting" : key === "photo" && design.look !== "photo" ? "Not in use" : "Adjust";
          if (!picture)
            return (
              <FileButton key={key} label={`Upload: ${name}`} onFile={(file) => choose(key, file)} className="min-h-[76px] gap-3 rounded-2xl border-[1.5px] border-dashed border-field px-3 hover:bg-sunken">
                <span className={`grid size-11 flex-none place-items-center bg-sunken ${round}`}>
                  <Icon aria-hidden="true" size={23} />
                </span>
                <span className="leading-tight font-medium">
                  {name}
                  <span className="mt-0.5 block text-sm font-normal text-muted">Upload</span>
                </span>
              </FileButton>
            );
          return (
            <button key={key} type="button" aria-pressed={part === key} onClick={() => pick(key)} className={`flex min-h-[76px] items-center gap-3 rounded-2xl px-3 text-left ${part === key ? "bg-sunken inset-ring-2 inset-ring-ink" : "bg-surface inset-ring inset-ring-field/60 hover:bg-sunken"}`}>
              <span aria-hidden="true" className={`size-11 flex-none bg-cover bg-center ${round}`} style={{ backgroundImage: `url("${picture}")`, backgroundColor: key === "logo" ? logoAt.back : undefined }} />
              <span className="leading-tight font-medium">
                {name}
                <span className="mt-0.5 block text-sm font-normal text-muted">{state}</span>
              </span>
            </button>
          );
        })}
      </div>

      {problem && <Problem>We couldn’t open that picture. Try a PNG or JPG.</Problem>}

      {part === "photo" && (
        <div className="flex flex-col">
          <p className="mb-1 text-[15px] text-muted">Drag it on the card to move it.</p>
          <Slider label="Size" range={PHOTO_RANGE.zoom} step={0.05} value={photoAt.zoom} onChange={(zoom) => change({ photoAt: { ...photoAt, zoom } })} />
          <Slider label="Darken" range={PHOTO_RANGE.dark} step={1} value={photoAt.dark} onChange={(dark) => change({ photoAt: { ...photoAt, dark } })} />
        </div>
      )}
      {part === "logo" && (
        <div className="flex items-center gap-4">
          <Mover label="Move your icon. Drag it, or use the arrow keys." from={logoAt} onMove={(from, dx, dy) => change({ logoAt: moveLogo(from, dx, dy) })} className="relative size-[104px] flex-none overflow-hidden rounded-full shadow-[0_0_0_3px_var(--color-surface),0_0_0_5px_var(--color-ink)]" style={{ background: logoAt.back }}>
            <span className="absolute inset-0 bg-contain bg-center bg-no-repeat" style={{ backgroundImage: `url("${design.logo}")`, transform: `translate(${logoAt.x}%, ${logoAt.y}%) scale(${logoAt.zoom})` }} />
          </Mover>
          <div className="flex min-w-0 flex-1 flex-col">
            <span className="text-[15px] text-muted">Drag it in the circle to move it.</span>
            <Slider label="Size" range={LOGO_RANGE.zoom} step={0.05} value={logoAt.zoom} onChange={(zoom) => change({ logoAt: { ...logoAt, zoom } })} />
            <div className="flex items-center justify-between gap-2.5">
              <span id={stampToo} className="text-[15px] font-medium">
                Use it as the stamp too
              </span>
              <Switch aria-labelledby={stampToo} on={!!design.logoStamp} onClick={() => change({ logoStamp: design.logoStamp ? undefined : true })} />
            </div>
          </div>
        </div>
      )}
      {part && (
        <div className="grid w-full grid-cols-2 gap-2.5">
          <FileButton label="Choose a different picture" onFile={(file) => choose(part, file)} className={small}>
            Change it
          </FileButton>
          <button type="button" onClick={() => change(part === "photo" ? { photo: undefined, photoAt: undefined, look: "art" } : { logo: undefined, logoAt: undefined, logoStamp: undefined })} className={small}>
            Take it off
          </button>
        </div>
      )}
    </>
  );
}
const small = "min-h-11 justify-center rounded-control bg-sunken text-[15px] font-medium hover:bg-line";

function FileButton({ label, onFile, children, className }: { label: string; onFile: (file: File) => void; children: ReactNode; className: string }) {
  return (
    <label className={`relative flex cursor-pointer items-center has-focus-visible:outline-2 has-focus-visible:outline-offset-2 ${className}`}>
      {children}
      <input
        type="file"
        accept="image/*"
        aria-label={label}
        onChange={(e) => {
          const file = e.target.files?.[0];
          // Cleared so choosing the same one again counts.
          e.target.value = "";
          if (file) onFile(file);
        }}
        className="absolute inset-0 size-full cursor-pointer opacity-0"
      />
    </label>
  );
}

function Slider({ label, range: [min, max], step, value, onChange }: { label: string; range: readonly [number, number]; step: number; value: number; onChange: (v: number) => void }) {
  return (
    <label className="grid min-h-11 grid-cols-[62px_minmax(0,1fr)] items-center text-[15px] font-medium">
      {label}
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="h-11 w-full cursor-pointer accent-ink" />
    </label>
  );
}

/** Something that can be dragged about. `onMove` is given where it was when the drag began, and how far it's gone since as a share of the frame. */
function Mover<T>({ label, from, onMove, className = "", ...props }: { label: string; from: T; onMove: (from: T, dx: number, dy: number) => void } & Omit<ComponentProps<"div">, "onPointerMove">) {
  const held = useRef<{ x: number; y: number; width: number; height: number; from: T } | null>(null);
  const drop = () => void (held.current = null);
  return (
    <div
      role="group"
      tabIndex={0}
      aria-label={label}
      onPointerDown={(e: PointerEvent<HTMLDivElement>) => {
        const { width, height } = e.currentTarget.getBoundingClientRect();
        e.currentTarget.setPointerCapture(e.pointerId);
        held.current = { x: e.clientX, y: e.clientY, width, height, from };
      }}
      onPointerMove={(e: PointerEvent<HTMLDivElement>) => {
        const h = held.current;
        if (h) onMove(h.from, (e.clientX - h.x) / h.width, (e.clientY - h.y) / h.height);
      }}
      onPointerUp={drop}
      onPointerCancel={drop}
      onKeyDown={(e: KeyboardEvent<HTMLDivElement>) => {
        const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
        if (!way) return;
        e.preventDefault();
        onMove(from, way[0] * 0.03, way[1] * 0.03);
      }}
      className={`cursor-move touch-none select-none ${className}`}
      {...props}
    />
  );
}

/** The card as it's being changed. While the background is being adjusted, it can be dragged. */
export function LiveDesign({ design, change, filled, landing = false, moving, className = "" }: Edit & { filled: number; landing?: boolean; moving: boolean; className?: string }) {
  return (
    <div className={`@container relative ${className}`}>
      <StampCard design={design.name ? design : { ...design, name: "Your shop" }} filled={filled} customer="Your customer" landing={landing} />
      {moving && (
        <Mover
          label="Move the background. Drag it, or use the arrow keys."
          from={design.photoAt ?? PHOTO_AT}
          onMove={(from, dx, dy) => change({ photoAt: movePhoto(from, dx, dy) })}
          className="absolute inset-x-0 top-[18cqw] aspect-[375/144] shadow-[inset_0_0_0_3px_var(--color-surface),0_0_0_2px_var(--color-ink)]"
        />
      )}
    </div>
  );
}
