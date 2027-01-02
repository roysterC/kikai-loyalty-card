import sharp from "sharp";
import { expect, test } from "vitest";
import { startingDesign, type CardDesign } from "@/lib/card-design";
import { createBusiness, getProgramme } from "@/lib/programmes";
import { ownerOf, createLink, spendLink } from "@/lib/sign-in";
import { logoPicture, stampsPicture } from "@/lib/wallet/pictures";

const flat = async (colour: string, type: "png" | "jpeg") => `data:image/${type};base64,${(await sharp({ create: { width: 60, height: 60, channels: 3, background: colour } })[type]().toBuffer()).toString("base64")}` as const;
const own = async (): Promise<CardDesign> => ({
  ...startingDesign("cafe", "Corner Cup"), goal: 3, look: "photo",
  logo: await flat("#0000ff", "png"), logoAt: { x: 0, y: 0, zoom: 1, back: "#ffffff" }, logoStamp: true,
  photo: await flat("#ff0000", "jpeg"), photoAt: { x: 50, y: 50, zoom: 1, dark: 0, shape: 1 },
});

/** How much of a picture is close to a colour, from 0 to 1. */
async function share(png: Buffer, [r, g, b]: number[]) {
  const { data, info } = await sharp(png).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  let n = 0;
  for (let i = 0; i < data.length; i += 3) if (Math.abs(data[i] - r) + Math.abs(data[i + 1] - g) + Math.abs(data[i + 2] - b) < 40) n++;
  return n / (info.width * info.height);
}

test("a wallet shows the shop's own background and icon", async () => {
  const design = await own();
  expect(await share(await stampsPicture(design, 2, "wide", 375), [255, 0, 0])).toBeGreaterThan(0.3);
  const [none, two] = await Promise.all([0, 2].map(async (n) => share(await stampsPicture(design, n, "wide", 375), [0, 0, 255])));
  expect(two).toBeGreaterThan(none + 0.02);
  expect(await share(await logoPicture(design, "round", 100), [0, 0, 255])).toBeGreaterThan(0.2);
});

test("a wallet can draw any number of stamps", async () => {
  for (const goal of [3, 11, 20]) {
    const { width, height } = await sharp(await stampsPicture({ ...(await own()), goal }, goal, "wide", 375)).metadata();
    expect([width, height]).toEqual([375, 144]);
  }
});

test("a new shop keeps the card made in setup, and a form sent twice changes nothing", async () => {
  const session = (await spendLink(await createLink("setup@example.com")))!;
  const { id } = (await ownerOf(session))!;
  const design = await own();
  await createBusiness(id, "Corner Cup", design, true);
  await createBusiness(id, "Again", { ...design, goal: 9 }, false);
  expect(await getProgramme((await ownerOf(session))!.businessId!)).toMatchObject({ name: "Corner Cup", published: true, trade: "cafe", design });
});
