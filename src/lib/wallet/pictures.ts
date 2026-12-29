import sharp from "sharp";
import { background, stamps, type Shape } from "@/components/card/card-art";
import { PATHS } from "@/components/card/stamp-icons";
import { themeOf, type CardDesign } from "../card-design";

/**
 * The pictures wallets show, as PNGs. The same shapes the web card draws, but
 * there is no lettering in them: wallets write the words themselves, and a
 * picture of words can't be read aloud.
 */
const draw = (shapes: Shape[]) =>
  shapes
    .map((s) => {
      const paint = `fill="${s.fill ?? "none"}"${s.stroke ? ` stroke="${s.stroke}" stroke-width="${s.width}"` : ""}${s.opacity === undefined ? "" : ` opacity="${s.opacity}"`}`;
      if ("d" in s) return `<path d="${s.d}"${s.transform ? ` transform="${s.transform}"` : ""} ${paint}/>`;
      return `<path d="${PATHS[s.icon]}" transform="translate(${s.x} ${s.y}) rotate(${s.turn ?? 0}) scale(${s.size / 256}) translate(-128 -128)" ${paint}/>`;
    })
    .join("");

const png = (svg: string, width: number) => sharp(Buffer.from(svg)).resize({ width }).png({ palette: true, quality: 90 }).toBuffer();

/** The card's picture with its stamps on. `wide` is Apple's strip, `tall` is Google's picture. */
export function stampsPicture(design: CardDesign, filled: number, layout: "wide" | "tall", width: number) {
  const theme = themeOf(design.colour);
  const height = layout === "wide" ? 144 : 295;
  const photo = design.look === "photo";
  const behind =
    photo && design.photo
      ? `<image href="${design.photo}" width="375" height="${height}" preserveAspectRatio="xMidYMid slice"/><rect width="375" height="${height}" opacity="0.3"/>`
      : `<svg width="375" height="${height}" viewBox="0 0 375 144" preserveAspectRatio="xMidYMid slice">${draw(background(design.trade, design.look, theme))}</svg>`;
  return png(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" viewBox="0 0 375 ${height}" stroke-linecap="round" stroke-linejoin="round"><rect width="375" height="${height}" fill="${theme.band}"/>${behind}${draw(stamps(design.goal, filled, design.stamp, theme, photo, layout).flat())}</svg>`,
    width,
  );
}

/** The shop's logo, or its stamp. Square where the wallet rounds it off itself. */
export function logoPicture(design: CardDesign, shape: "round" | "square", size: number) {
  const theme = themeOf(design.colour);
  const inside = design.logo ? `<image href="${design.logo}" width="100" height="100"/>` : `<rect width="100" height="100" fill="${theme.ink}"/>${draw([{ icon: design.stamp, x: 50, y: 50, size: 62, fill: theme.body }])}`;
  return png(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" viewBox="0 0 100 100"><clipPath id="c"><circle cx="50" cy="50" r="50"/></clipPath><g${shape === "round" ? ' clip-path="url(#c)"' : ""}>${inside}</g></svg>`,
    size,
  );
}
