import { encode } from "uqr";
import { FACES, type Theme } from "@/content/stamp-cards";
import { themeOf, type CardDesign } from "@/lib/card-design";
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

function Drawing({ shapes }: { shapes: Shape[] }) {
  return shapes.map((s, i) => {
    const paint = { fill: s.fill ?? "none", stroke: s.stroke, strokeWidth: s.width, opacity: s.opacity === 1 ? undefined : s.opacity };
    if ("d" in s) return <path key={i} d={s.d} transform={s.transform} {...paint} />;
    return <use key={i} href={`#stamp-${s.icon}`} x={-s.size / 2} y={-s.size / 2} width={s.size} height={s.size} transform={`translate(${s.x} ${s.y})${s.turn ? ` rotate(${s.turn})` : ""}`} {...paint} />;
  });
}

const BAND = { "aria-hidden": true, viewBox: "0 0 375 144", className: "absolute inset-0 size-full", strokeLinecap: "round", strokeLinejoin: "round" } as const;

/** The business's name in the card's lettering. */
export const lettering = (design: Pick<CardDesign, "face">) => {
  const face = FACES[design.face];
  return { fontFamily: `${face.font}, var(--font-geist-sans), sans-serif`, fontWeight: face.weight, letterSpacing: face.tracking };
};

export function Badge({ design, theme, className = "" }: { design: CardDesign; theme: Theme; className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 100 100" className={`flex-none rounded-full ${className}`} style={{ background: theme.ink, fill: theme.body }}>
      {design.logo ? <image href={design.logo} width="100" height="100" preserveAspectRatio="xMidYMid slice" /> : <use href={`#stamp-${design.stamp}`} x="19" y="19" width="62" height="62" />}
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
  const photo = design.look === "photo";
  return (
    <div className={`@container text-left ${className}`}>
      <div className="overflow-hidden rounded-[4.6cqw] shadow-card" style={{ background: theme.body, color: theme.ink }}>
        <div className="flex h-[18cqw] items-center justify-between gap-[3cqw] px-[4.5cqw]">
          <span className="flex min-w-0 items-center gap-[2.8cqw]">
            <Badge design={design} theme={theme} className="size-[10.6cqw]" />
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
            {photo && design.photo && (
              <>
                <image href={design.photo} width="375" height="144" preserveAspectRatio="xMidYMid slice" />
                <rect width="375" height="144" opacity="0.3" />
              </>
            )}
            {photo && !design.photo && <use href="#stamp-image" x="142" y="27" width="90" height="90" fill={theme.first} opacity="0.6" />}
            <Drawing shapes={background(design.trade, design.look, theme)} />
            {stamps(design.goal, on, design.stamp, theme, photo).map((shapes, i) => (
              // The key changes when a stamp lands, so the animation starts.
              <g key={`${i}-${i < on}`} className={landing && i === on - 1 ? "origin-center animate-stamp [transform-box:fill-box]" : undefined}>
                <Drawing shapes={shapes} />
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
