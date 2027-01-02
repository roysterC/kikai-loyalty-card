import { useId } from "react";
import { encode } from "uqr";
import { FACES } from "@/content/stamp-cards";
import { inkOf, LOGO_AT, PHOTO_AT, photoBox, themeOf, type CardDesign } from "@/lib/card-design";
import { background, stamps, type Shape } from "./card-art";

/** A code a camera can read. The white edge is part of it: cameras need the space. */
export function QrCode({ text, className = "" }: { text: string; className?: string }) {
  const { data, size } = encode(text, { ecc: "M", border: 0 });
  const d = data.flatMap((row, y) => row.flatMap((dark, x) => (dark ? `M${x} ${y}h1v1h-1z` : []))).join("");
  return (
    <svg aria-hidden="true" viewBox={`-3 -3 ${size + 6} ${size + 6}`} shapeRendering="crispEdges" className={`bg-white ${className}`}>
      <path d={d} fill="#000000" />
    </svg>
  );
}

/** `logo` is the id of the shop's own, drawn once by <Logo /> and reused. */
function Drawing({ shapes, logo }: { shapes: Shape[]; logo?: string }) {
  return shapes.map((s, i) => {
    const paint = { fill: s.fill ?? "none", stroke: s.stroke, strokeWidth: s.width, opacity: s.opacity === 1 ? undefined : s.opacity };
    if ("d" in s) return <path key={i} d={s.d} transform={s.transform} {...paint} />;
    if ("logo" in s) return <use key={i} href={`#${logo}`} transform={`translate(${s.x - s.r} ${s.y - s.r}) scale(${s.r / 50})`} opacity={s.opacity} />;
    return <use key={i} href={`#stamp-${s.icon}`} x={-s.size / 2} y={-s.size / 2} width={s.size} height={s.size} transform={`translate(${s.x} ${s.y})${s.turn ? ` rotate(${s.turn})` : ""}`} {...paint} />;
  });
}

const BAND = { "aria-hidden": true, viewBox: "0 0 375 144", className: "absolute inset-0 size-full", strokeLinecap: "round", strokeLinejoin: "round" } as const;

/** The business's name in the card's lettering. */
export const lettering = (design: Pick<CardDesign, "face">) => {
  const face = FACES[design.face];
  return { fontFamily: `${face.font}, var(--font-geist-sans), sans-serif`, fontWeight: face.weight, letterSpacing: face.tracking };
};

/** The shop's logo where the owner put it, in a circle 100 across. */
function Logo({ design, id }: { design: CardDesign; id: string }) {
  const at = design.logoAt ?? LOGO_AT;
  return (
    <>
      <clipPath id={`${id}-circle`}>
        <circle cx="50" cy="50" r="50" />
      </clipPath>
      <g id={id} clipPath={`url(#${id}-circle)`}>
        <rect width="100" height="100" fill={at.back} />
        <image href={design.logo} width="100" height="100" transform={`translate(${50 + at.x} ${50 + at.y}) scale(${at.zoom}) translate(-50 -50)`} />
      </g>
    </>
  );
}

/** The shop's sign: its logo, or its stamp. */
export function Badge({ design, className = "" }: { design: CardDesign; className?: string }) {
  const id = useId();
  const theme = themeOf(design.colour);
  return (
    <svg aria-hidden="true" viewBox="0 0 100 100" className={`flex-none rounded-full ${className}`} style={{ background: theme.ink, fill: theme.body }}>
      {design.logo ? <Logo design={design} id={id} /> : <use href={`#stamp-${design.stamp}`} x="19" y="19" width="62" height="62" />}
    </svg>
  );
}

/**
 * The card, laid out as a phone's wallet lays one out: name and count, one
 * picture, two lines of writing and a code. Everything is sized from the
 * card's own width, so it can be any size. The page needs <StampIcons /> on it.
 *
 * `code` is left out where nobody will scan it. `landing` plays the newest
 * stamp's animation; leave it off for a card nobody has just stamped.
 */
export function StampCard({ design, filled, customer, code, landing = false, className = "" }: { design: CardDesign; filled: number; customer: string; code?: string; landing?: boolean; className?: string }) {
  const theme = themeOf(design.colour);
  const on = Math.min(filled, design.goal);
  const left = design.goal - on;
  const at = design.photoAt ?? PHOTO_AT;
  const logo = useId();
  return (
    <div className={`@container text-left ${className}`}>
      <div className="overflow-hidden rounded-[4.6cqw] shadow-card" style={{ background: theme.body, color: inkOf(design) }}>
        <div className="flex h-[18cqw] items-center justify-between gap-[3cqw] px-[4.5cqw]">
          <span className="flex min-w-0 items-center gap-[2.8cqw]">
            <Badge design={design} className="size-[10.6cqw]" />
            <span className="line-clamp-2 min-w-0 leading-[1.08] wrap-anywhere" style={{ ...lettering(design), fontSize: `${(6.2 * FACES[design.face].scale * (design.name.length > 13 ? 0.86 : 1)).toFixed(2)}cqw` }}>
              {design.name}
            </span>
          </span>
          <span className="flex-none text-right text-[3.7cqw] leading-[1.2]">
            Stamps
            <span className="block text-[5.6cqw] tabular-nums">
              {on}/{design.goal}
            </span>
          </span>
        </div>
        <div className="relative aspect-[375/144] overflow-hidden" style={{ background: theme.band }}>
          <svg {...BAND}>
            {design.logo && design.logoStamp && (
              <defs>
                <Logo design={design} id={logo} />
              </defs>
            )}
            {design.look === "photo" && design.photo && (
              <>
                <image href={design.photo} {...photoBox(at, 375, 144)} preserveAspectRatio="none" />
                <rect width="375" height="144" fill="#000000" opacity={at.dark / 100} />
              </>
            )}
            {design.look === "photo" && !design.photo && <use href="#stamp-image" x="142" y="27" width="90" height="90" fill={theme.first} opacity="0.6" />}
            <Drawing shapes={background(design.trade, design.look, theme)} />
            {stamps(design, on, theme).map((shapes, i) => (
              // The key changes when a stamp lands, so the animation starts.
              <g key={`${i}-${i < on}`} className={landing && i === on - 1 ? "origin-center animate-stamp [transform-box:fill-box]" : undefined}>
                <Drawing shapes={shapes} logo={logo} />
              </g>
            ))}
          </svg>
        </div>
        <div className="flex flex-col gap-[5cqw] px-[4.5cqw] pt-[4cqw] pb-[5cqw]">
          <div className="flex justify-between gap-[4cqw] text-[3.7cqw] leading-tight">
            <span className="min-w-0">
              {left ? `${left} more ${left === 1 ? "visit" : "visits"} for` : "Ready to use"}
              <span className="block min-h-[1lh] text-[4.9cqw] font-medium wrap-anywhere">{design.reward}</span>
            </span>
            <span className="max-w-[45%] flex-none text-right">
              Customer
              <span className="block min-h-[1lh] truncate text-[4.9cqw] font-medium">{customer}</span>
            </span>
          </div>
          {code && <QrCode text={code} className="size-[56cqw] self-center rounded-[3.5cqw]" />}
        </div>
      </div>
    </div>
  );
}
