import { expect, test } from "vitest";
import { stamps } from "@/components/card/card-art";
import { THEMES } from "@/content/stamp-cards";
import { inkOf, parseDesign, photoBox, readable, startingDesign } from "@/lib/card-design";

const card = startingDesign("flowers", "Posy Lane");
const jpeg = "data:image/jpeg;base64,abcd";
const png = "data:image/png;base64,abcd";

test("a card saved before pictures could be moved opens unchanged", () => {
  const old = { trade: "flowers", colour: "blossom", look: "photo", face: "chunky", stamp: "tulip", goal: 6, name: "Posy Lane", reward: "Free bunch", logo: jpeg, photo: jpeg };
  expect(parseDesign(old)).toEqual(old);
});

test("a card takes from 3 to 20 stamps, and starts at 8", () => {
  expect(card.goal).toBe(8);
  for (const goal of [3, 7, 20]) expect(parseDesign({ ...card, goal })?.goal).toBe(goal);
  for (const goal of [2, 21, 7.5, "8", null, NaN]) expect(parseDesign({ ...card, goal })).toBeNull();
});

test("pictures stay where they were put, and inside their limits", () => {
  const logoAt = { x: 12.3456, y: -400, zoom: 99, back: "#ABCDEF" };
  const photoAt = { x: 20, y: "up", zoom: 1.5, dark: 45, shape: 1.5, more: "x" };
  expect(parseDesign({ ...card, look: "photo", logo: png, logoAt, logoStamp: true, photo: jpeg, photoAt })).toMatchObject({
    logoAt: { x: 12.346, y: -60, zoom: 3, back: "#ABCDEF" },
    logoStamp: true,
    photoAt: { x: 20, y: 50, zoom: 1.5, dark: 45, shape: 1.5 },
  });
  expect(parseDesign({ ...card, logo: png, logoAt: { back: 'red"/><script>' } })?.logoAt?.back).toBe("#ffffff");
  // There's nothing to place without a picture.
  expect(parseDesign({ ...card, logoAt, logoStamp: true, photoAt })).toEqual(card);
});

test("only pictures can be pictures", () => {
  for (const logo of ["https://example.com/a.png", "data:image/svg+xml;base64,abcd", 'data:image/png;base64,"/>', jpeg + "a".repeat(80_000)]) expect(parseDesign({ ...card, logo })?.logo).toBeUndefined();
});

test("the writing is theirs to colour, and we say when it can't be read", () => {
  expect(inkOf(card)).toBe(THEMES.blossom.ink);
  expect(inkOf({ ...card, text: "light" })).toBe("#ffffff");
  expect(readable(card)).toBe(true);
  expect(readable({ ...card, text: "light" })).toBe(false);
  expect(parseDesign({ ...card, text: "#12345" })?.text).toBeUndefined();
  // Auto can be read on any of our colours, and on any of theirs.
  for (const colour of [...(Object.keys(THEMES) as (keyof typeof THEMES)[]), "#777777", "#ff0000", "#00ff00"] as const) expect(readable({ colour })).toBe(true);
});

test("a picture always covers its frame", () => {
  for (const shape of [0.3, 1, 2.6, 5])
    for (const [x, y, zoom] of [[0, 0, 1], [100, 100, 1], [50, 30, 2.5]]) {
      const box = photoBox({ x, y, zoom, dark: 0, shape }, 375, 144);
      expect(box.x).toBeLessThanOrEqual(0.001);
      expect(box.y).toBeLessThanOrEqual(0.001);
      expect(box.x + box.width).toBeGreaterThanOrEqual(374.999);
      expect(box.y + box.height).toBeGreaterThanOrEqual(143.999);
    }
});

test("any number of stamps fits on the card without touching", () => {
  for (const [layout, height] of [["wide", 144], ["tall", 295]] as const)
    for (let goal = 3; goal <= 20; goal++) {
      // The last shape of each is the line around it: M left, middle, then its radius.
      const at = stamps({ ...card, goal }, 0, THEMES.blossom, layout).map((shapes) => {
        const line = shapes.at(-1)!;
        const [, left, y, r] = /^M([\d.]+) ([\d.]+)a([\d.]+)/.exec("d" in line ? line.d : "")!.map(Number);
        return { x: left + r, y, r };
      });
      expect(at).toHaveLength(goal);
      for (const [i, a] of at.entries()) {
        expect(a.x - a.r, `${layout} ${goal}`).toBeGreaterThan(4);
        expect(a.x + a.r, `${layout} ${goal}`).toBeLessThan(371);
        expect(a.y - a.r, `${layout} ${goal}`).toBeGreaterThan(4);
        expect(a.y + a.r, `${layout} ${goal}`).toBeLessThan(height - 4);
        for (const b of at.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.y - b.y), `${layout} ${goal}`).toBeGreaterThan(a.r + b.r + 3);
      }
    }
});
