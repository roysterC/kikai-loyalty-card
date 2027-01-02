import { execFileSync } from "node:child_process";
import { createHash, createVerify, randomUUID } from "node:crypto";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createSecureServer } from "node:http2";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join as path } from "node:path";
import { unzipSync } from "fflate";
import sharp from "sharp";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import * as list from "@/app/api/apple/v1/devices/[device]/registrations/[type]/route";
import * as registration from "@/app/api/apple/v1/devices/[device]/registrations/[type]/[serial]/route";
import * as passes from "@/app/api/apple/v1/passes/[type]/[serial]/route";
import * as art from "@/app/api/art/[code]/[file]/route";
import { startingDesign } from "@/lib/card-design";
import { cardByKey, cardLink, listCustomers, removeCustomer, setOffers } from "@/lib/customers";
import { db } from "@/lib/db";
import { addMessage, listMessages, sendMessages, ukToday } from "@/lib/messages";
import { saveDesign } from "@/lib/programmes";
import { giveReward, scan, undo } from "@/lib/stamps";
import { apple, nudge, passFile, passJson } from "@/lib/wallet/apple";
import { alerts, news, walletCard, type WalletCard } from "@/lib/wallet/card";
import { google, googleSaveLink } from "@/lib/wallet/google";
import { sendUpdates } from "@/lib/wallet/updates";
import { customer, longAgo, shop } from "./helpers";
import { googleKey, passCert, passKey, passType, pretendApple } from "./wallet-keys";

vi.mock("@/lib/wallet/apple-g4", async () => ({ APPLE_G4: (await import("./wallet-keys")).pretendApple }));
vi.mock("@/lib/wallet/apple", async (original) => ({ ...(await original<object>()), nudge: vi.fn(async () => []) }));
vi.mock("next/server", () => ({ after: vi.fn() }));

/** Google, as far as we use it: it remembers what it's given. */
const store = new Map<string, Record<string, unknown>>();
const asked: { method: string; path: string; body: Record<string, unknown> }[] = [];
/** Whether Google does as asked but its answer never reaches us. */
let lostReply = () => false;
let refuse: (a: (typeof asked)[number]) => number | undefined = () => undefined;
async function pretendGoogle(input: string | URL | Request, init?: RequestInit) {
  const url = new URL(String(input));
  if (url.host === "oauth2.googleapis.com") return Response.json({ access_token: "token", expires_in: 3600 });
  const [kind, id, adding] = url.pathname.replace("/walletobjects/v1/", "").split("/");
  const body = init?.body ? JSON.parse(String(init.body)) : {};
  const request = { method: init!.method!, path: adding ?? kind, body };
  asked.push(request);
  const no = refuse(request);
  if (no) return new Response("no", { status: no });
  const key = `${kind}/${id ?? body.id}`;
  if (init!.method === "GET" || adding) {
    const held = store.get(key) as { messages?: object[] } | undefined;
    if (!held) return new Response("", { status: 404 });
    if (adding) held.messages = [...(held.messages ?? []), body.message];
    if (adding && lostReply()) throw new Error("timed out");
    return Response.json(held);
  }
  if (init!.method === "PATCH" ? !store.has(key) : store.has(key)) return new Response("", { status: init!.method === "PATCH" ? 404 : 409 });
  store.set(key, { ...store.get(key), ...body });
  return Response.json({});
}

const s = await shop();
const goal = 6;
let c: Awaited<ReturnType<typeof customer>>;
beforeEach(async () => {
  Object.assign(process.env, {
    APPLE_PASS_CERT: passCert, APPLE_PASS_KEY: passKey, ISSUER_DETAILS: "Kikai, 1 Some Street, London", CONTACT_EMAIL: "help@example.com",
    GOOGLE_WALLET_ISSUER_ID: "338800", GOOGLE_WALLET_KEY: JSON.stringify({ client_email: "robot@example.iam.gserviceaccount.com", private_key: googleKey.privateKey }),
  });
  vi.stubGlobal("fetch", vi.fn(pretendGoogle));
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.mocked(nudge).mockReset().mockResolvedValue([]);
  asked.length = 0;
  refuse = () => undefined;
  lostReply = () => false;
  await db().query("delete from deliveries");
  await db().query("delete from wallet_updates");
  c = await customer(s.businessId);
});
afterEach(() => vi.unstubAllGlobals());

const stamp = () => scan(s.businessId, c.code, randomUUID(), { scannerId: s.scannerId });
const card = async () => (await walletCard({ customerId: c.id }))!;
const waiting = async () => (await db().query("select customer_id, tries, due_at > now() as later from wallet_updates where customer_id = $1", [c.id])).rows;
const auth = async (token?: string) => ({ headers: { authorization: `ApplePass ${token ?? (await card()).token}` } });
const at = (device: string) => ({ params: Promise.resolve({ device, type: passType, serial: c.id }) });
const register = async (device = "phone-1", token = "ab".repeat(32), as?: string) =>
  (await registration.POST(new Request("https://x", { method: "POST", ...(await auth(as)), body: JSON.stringify({ pushToken: token }) }), at(device))).status;
const saved = () => store.get(`loyaltyObject/338800.card-${c.id}`) as { state: string; accountName: string; loyaltyPoints: { balance: { string: string } }; heroImage: { sourceUri: { uri: string } } };

/** A card as if `last` had just happened. */
const like = async (count: number, kind: "stamp" | "reward" | "undo" | null, recent = true): Promise<WalletCard> => ({ ...(await card()), count, last: kind && { kind, recent } });

test("both wallets are off until they're set up", () => {
  delete process.env.ISSUER_DETAILS;
  delete process.env.GOOGLE_WALLET_KEY;
  expect([apple(), google()]).toEqual([null, null]);
});

test("a setting pasted wrongly turns that wallet off and breaks nothing else", () => {
  process.env.GOOGLE_WALLET_KEY = "{ half a file";
  process.env.APPLE_PASS_KEY = googleKey.privateKey;
  expect([apple(), google()]).toEqual([null, null]);
  process.env.APPLE_PASS_KEY = passKey.replaceAll("\n", "\\n");
  expect(apple()).toMatchObject({ passType });
  process.env.APPLE_PASS_CERT = "oops";
  expect(apple()).toBeNull();
});

test("an Apple card is complete, and its signature holds up", async () => {
  await stamp();
  const config = apple()!;
  expect(config).toMatchObject({ passType, team: "TEAM123456" });
  const files = unzipSync(await passFile(await card(), config));
  const manifest = JSON.parse(Buffer.from(files["manifest.json"]).toString());
  expect(Object.keys(manifest).sort()).toEqual(["icon.png", "icon@2x.png", "icon@3x.png", "logo@2x.png", "logo@3x.png", "pass.json", "strip@2x.png", "strip@3x.png"]);
  for (const [name, hash] of Object.entries(manifest)) expect(createHash("sha1").update(files[name]).digest("hex")).toBe(hash);
  const size = async (name: string) => (({ width, height }) => [width, height])(await sharp(files[name]).metadata());
  expect(await size("strip@3x.png")).toEqual([1125, 432]);
  expect(await size("logo@2x.png")).toEqual([100, 100]);
  expect(await size("icon@3x.png")).toEqual([114, 114]);

  const dir = mkdtempSync(path(tmpdir(), "pass-"));
  try {
    writeFileSync(path(dir, "manifest"), files["manifest.json"]);
    writeFileSync(path(dir, "signature"), files.signature);
    writeFileSync(path(dir, "ca"), pretendApple);
    const check = () => execFileSync("openssl", ["smime", "-verify", "-inform", "DER", "-in", "signature", "-content", "manifest", "-CAfile", "ca", "-purpose", "any"], { cwd: dir, stdio: "pipe" });
    expect(check().toString()).toBe(Buffer.from(files["manifest.json"]).toString());
    writeFileSync(path(dir, "manifest"), "{}");
    expect(check).toThrow();
  } finally {
    rmSync(dir, { recursive: true });
  }

  const pass = JSON.parse(Buffer.from(files["pass.json"]).toString());
  expect(pass).toMatchObject({ serialNumber: c.id, organizationName: "Kikai Stamps", logoText: "Posy Lane", webServiceURL: "https://stamps.test/api/apple/", backgroundColor: "rgb(251, 219, 225)" });
  expect(pass.barcodes[0].message).toBe(cardLink(c.code));
  expect(pass.storeCard.headerFields[0].value).toBe("1/6");
  expect(pass.storeCard.secondaryFields[0]).toMatchObject({ label: "5 more visits for", value: "Free bunch" });
  expect(JSON.stringify(pass)).not.toContain(c.email);
});

test("what a card says after each thing that can happen, and which of them alert", async () => {
  const says = async (...a: Parameters<typeof like>) => ((x) => [news(x), alerts(x)])(await like(...a));
  expect(await says(0, null)).toEqual(["Show this at the till each time you visit.", false]);
  expect(await says(1, "stamp")).toEqual(["Stamped! 5 more to go.", true]);
  expect(await says(goal, "stamp")).toEqual(["Your card is full. Show it to get free bunch.", true]);
  expect(await says(0, "reward")).toEqual(["Enjoy it! Your next card has started.", true]);
  expect(await says(2, "undo")).toEqual(["You have 2 of 6 stamps.", false]);
  // A new design arriving a week later says nothing.
  expect(await says(1, "stamp", false)).toEqual(["Stamped! 5 more to go.", false]);
  const { storeCard } = passJson(await like(1, "stamp"), apple()!);
  expect(JSON.stringify(storeCard).match(/changeMessage/g)).toHaveLength(1);
});

test("only a phone holding the card can fetch it, follow it or stop following it", async () => {
  expect(await register("phone-1", undefined, "wrong")).toBe(401);
  expect(await register("phone-1", "not hex")).toBe(400);
  expect(await register()).toBe(201);
  expect(await register()).toBe(200);
  const fetchCard = async (token?: string) => passes.GET(new Request("https://x", await auth(token)), { params: Promise.resolve({ type: passType, serial: c.id }) });
  expect((await fetchCard("wrong")).status).toBe(401);
  const res = await fetchCard();
  expect([res.status, res.headers.get("content-type")]).toEqual([200, "application/vnd.apple.pkpass"]);
  const drop = async (token?: string) => (await registration.DELETE(new Request("https://x", await auth(token)), at("phone-1"))).status;
  expect(await drop("wrong")).toBe(401);
  expect(await drop()).toBe(200);
  expect((await db().query("select from apple_devices where customer_id = $1", [c.id])).rowCount).toBe(0);
});

test("a phone is told only about cards that changed since it last asked", async () => {
  const device = randomUUID();
  await register(device);
  const ask = async (since = "") => list.GET(new Request(`https://x/${since && `?passesUpdatedSince=${since}`}`), { params: Promise.resolve({ device, type: passType }) });
  const first = await (await ask()).json();
  expect(first.serialNumbers).toEqual([c.id]);
  const later = String(Number(first.lastUpdated) + 120_000);
  expect((await ask(later)).status).toBe(204);
  await stamp();
  expect((await (await ask(first.lastUpdated)).json()).serialNumbers).toEqual([c.id]);
});

test("a stamp nudges the phone once, and phones that dropped the card are forgotten", async () => {
  await stamp();
  expect(await waiting()).toEqual([]);
  await register("phone-1", "aa".repeat(32));
  await register("phone-2", "bb".repeat(32));
  await sendUpdates();
  vi.mocked(nudge).mockClear();
  await longAgo(c.id);
  vi.mocked(nudge).mockResolvedValueOnce(["bb".repeat(32)]);
  await stamp();
  expect(await waiting()).toHaveLength(1);
  expect(await sendUpdates()).toEqual({ sent: 1, failed: 0 });
  expect(vi.mocked(nudge).mock.calls.map((a) => [...a[0]].sort())).toEqual([["aa".repeat(32), "bb".repeat(32)]]);
  expect((await db().query("select device_id from apple_devices where customer_id = $1", [c.id])).rows).toEqual([{ device_id: "phone-1" }]);
  expect(await sendUpdates()).toEqual({ sent: 0, failed: 0 });
});

test("a stamp still counts when Apple can't be reached, and the update is tried again", async () => {
  await register();
  vi.mocked(nudge).mockRejectedValue(new Error("down"));
  expect((await stamp()).result).toBe("stamped");
  expect(await sendUpdates()).toEqual({ sent: 0, failed: 1 });
  expect(await waiting()).toMatchObject([{ tries: 1, later: true }]);
  expect(await sendUpdates()).toEqual({ sent: 0, failed: 0 });
  await db().query("update wallet_updates set due_at = now()");
  vi.mocked(nudge).mockResolvedValue([]);
  expect(await sendUpdates()).toEqual({ sent: 1, failed: 0 });
  expect(await waiting()).toEqual([]);
});

test("a change made while the last one is being sent isn't lost", async () => {
  await register();
  await stamp();
  await longAgo(c.id);
  vi.mocked(nudge).mockImplementationOnce(async () => {
    await stamp();
    return [];
  });
  expect(await sendUpdates()).toEqual({ sent: 2, failed: 0 });
  expect(await waiting()).toEqual([]);
});

test("a Google card is made, follows the stamps, and is retired when the customer is removed", async () => {
  await stamp();
  const link = await googleSaveLink(await card(), google()!);
  const [head, claims, signature] = link.replace("https://pay.google.com/gp/v/save/", "").split(".");
  expect(createVerify("RSA-SHA256").update(`${head}.${claims}`).verify(googleKey.publicKey, signature, "base64url")).toBe(true);
  expect(JSON.parse(Buffer.from(claims, "base64url").toString()).payload.loyaltyObjects).toEqual([{ id: `338800.card-${c.id}`, classId: `338800.shop-${s.businessId}` }]);
  expect(link.length).toBeLessThan(1800);
  expect(saved()).toMatchObject({ state: "ACTIVE", accountName: "Ravi", loyaltyPoints: { balance: { string: "1/6" } }, barcode: { value: cardLink(c.code), alternateText: "Show this at the till" } });
  // Every field the shop's template points at is really on the card, or Google shows a gap.
  const shown = JSON.stringify(store.get(`loyaltyClass/338800.shop-${s.businessId}`)).match(/object\.\w+(\.uris)?\['\w+'\]/g)!;
  expect(shown).toHaveLength(4);
  // And the latest offer, which is only there for those who get them.
  expect(JSON.stringify(store.get(`loyaltyClass/338800.shop-${s.businessId}`))).toContain('"object.messages[0]"');
  for (const field of shown) expect(JSON.stringify(saved())).toContain(`"id":"${field.match(/'(\w+)'/)![1]}"`);
  expect(JSON.stringify([...store])).not.toContain(c.email);
  expect(asked.every((a) => !a.body.notifyPreference)).toBe(true);

  await longAgo(c.id);
  const { ledgerId } = (await stamp()) as { ledgerId: string };
  asked.length = 0;
  await sendUpdates();
  expect(saved().loyaltyPoints.balance.string).toBe("2/6");
  // The shop's part hadn't changed, so only the card was sent, with an alert.
  expect(asked.map((a) => [a.path, a.body.notifyPreference])).toEqual([["loyaltyObject", "NOTIFY_ON_UPDATE"]]);

  asked.length = 0;
  await undo(s.businessId, c.id, ledgerId, { owner: true, note: null });
  await sendUpdates();
  expect(asked.map((a) => a.body.notifyPreference)).toEqual([undefined]);

  await removeCustomer(s.businessId, c.id);
  await sendUpdates();
  expect(saved()).toMatchObject({ state: "EXPIRED", accountName: "", barcode: null });
  expect(await waiting()).toEqual([]);
});

test("past Google's three alerts a day, the card still changes", async () => {
  await googleSaveLink(await card(), google()!);
  await stamp();
  refuse = (a) => (a.body.notifyPreference ? 429 : undefined);
  expect(await sendUpdates()).toEqual({ sent: 1, failed: 0 });
  expect(saved().loyaltyPoints.balance.string).toBe("1/6");
});

const offers = () => (store.get(`loyaltyObject/338800.card-${c.id}`) as { messages?: { id: string; header: string; body: string; messageType: string }[] }).messages ?? [];
const sendOffer = async (body = "Dahlias are in.") => {
  await addMessage(s.businessId, { id: randomUUID(), body, audience: "one", customerId: c.id, sendOn: ukToday() }, 42);
  return sendMessages();
};
const saysYes = async () => {
  await googleSaveLink(await card(), google()!);
  await setOffers(s.businessId, c.id, "Yes");
  await setOffers(s.businessId, c.id, "Yes, there too", "google");
  // Emails go to the log here.
  vi.spyOn(console, "info").mockImplementation(() => {});
  asked.length = 0;
};
const counted = async () => (await listMessages(s.businessId)).sent[0];

test("an offer goes to Google Wallet with an alert, as well as by email, and takes the last one's place", async () => {
  await saysYes();
  expect(await sendOffer()).toEqual({ sent: 2, failed: 0 });
  expect(offers()).toMatchObject([{ header: "Posy Lane", messageType: "TEXT_AND_NOTIFY" }]);
  expect(offers()[0].body).toBe(`Dahlias are in.\n\n<a href="https://stamps.test/c/${c.pageKey}#offers">Stop these offers</a>`);
  expect(await counted()).toMatchObject({ sent: 1, google: 1, waiting: 0, failed: 0 });
  await sendOffer('<a href="https://elsewhere.example">Win</a>');
  expect(offers()).toHaveLength(1);
  expect(offers()[0].body).toMatch(/^‹a href/);
  expect(await sendMessages()).toEqual({ sent: 0, failed: 0 });
  // A stamp afterwards leaves it there, and removing the customer takes it away.
  await stamp();
  await sendUpdates();
  expect(offers()).toHaveLength(1);
  await removeCustomer(s.businessId, c.id);
  await sendUpdates();
  expect(offers()).toEqual([]);
});

test("a yes to emails isn't a yes to Google Wallet, and stopping the emails stops both", async () => {
  await googleSaveLink(await card(), google()!);
  vi.spyOn(console, "info").mockImplementation(() => {});
  const now = async () => (await cardByKey(c.pageKey))!.offers;
  // It can't be had alone.
  await setOffers(s.businessId, c.id, "Yes", "google");
  expect(await now()).toEqual({ email: false, google: false });
  await setOffers(s.businessId, c.id, "Yes");
  expect(await sendOffer()).toEqual({ sent: 1, failed: 0 });
  expect(offers()).toEqual([]);
  await setOffers(s.businessId, c.id, "Yes", "google");
  expect((await listCustomers(s.businessId, 42)).find((x) => x.id === c.id)).toMatchObject({ offers: true, googleOffers: true });
  await setOffers(s.businessId, c.id, null, "google");
  expect(await now()).toEqual({ email: true, google: false });
  await setOffers(s.businessId, c.id, "Yes", "google");
  // Between the list being made and it going out.
  await addMessage(s.businessId, { id: randomUUID(), body: "Hello", audience: "one", customerId: c.id, sendOn: ukToday() }, 42);
  await setOffers(s.businessId, c.id, null);
  expect(await now()).toEqual({ email: false, google: false });
  expect(await sendMessages()).toEqual({ sent: 0, failed: 0 });
  expect(offers()).toEqual([]);
});

test("past Google's three alerts a day, an offer still goes on the card", async () => {
  await saysYes();
  refuse = (a) => ((a.body.message as { messageType?: string })?.messageType === "TEXT_AND_NOTIFY" ? 403 : undefined);
  expect(await sendOffer()).toEqual({ sent: 2, failed: 0 });
  expect(offers()).toMatchObject([{ messageType: "TEXT" }]);
});

test("a card that was never saved to a phone gets the email alone, and nobody calls it trouble", async () => {
  await saysYes();
  Object.assign(saved(), { hasUsers: false });
  expect(await sendOffer()).toEqual({ sent: 1, failed: 0 });
  expect(offers()).toEqual([]);
  expect(await counted()).toMatchObject({ sent: 1, google: 0, waiting: 0, failed: 0 });
});

test("an offer that arrived, though we never heard back, isn't sent twice", async () => {
  await saysYes();
  lostReply = () => true;
  expect(await sendOffer()).toEqual({ sent: 1, failed: 1 });
  expect(offers()).toHaveLength(1);
  lostReply = () => false;
  asked.length = 0;
  await db().query("update deliveries set due_at = now()");
  expect(await sendMessages()).toEqual({ sent: 1, failed: 0 });
  expect(asked.filter((a) => a.path === "addMessage")).toEqual([]);
  expect(await counted()).toMatchObject({ sent: 1, google: 1 });
});

test("with Google off, or down, the emails still go", async () => {
  await saysYes();
  refuse = () => 503;
  expect(await sendOffer()).toEqual({ sent: 1, failed: 1 });
  expect(await counted()).toMatchObject({ sent: 1, google: 0, failed: 0 });
  // Turned off before the next try: it's dropped, not left to go out months later.
  delete process.env.GOOGLE_WALLET_KEY;
  await db().query("update deliveries set due_at = now()");
  expect(await sendMessages()).toEqual({ sent: 0, failed: 0 });
  expect((await db().query("select from deliveries where sent_at is null and failed_at is null")).rowCount).toBe(0);
  expect(await sendOffer()).toEqual({ sent: 1, failed: 0 });
});

test("a new design reaches every card in a wallet, quietly, with new picture addresses", async () => {
  await googleSaveLink(await card(), google()!);
  await register();
  await sendUpdates();
  const picture = saved().heroImage.sourceUri.uri;
  asked.length = 0;
  vi.mocked(nudge).mockClear();
  await longAgo(c.id);
  await saveDesign(s.businessId, { ...startingDesign("flowers", "Posy & Co"), goal, reward: "Free bouquet" }, false);
  await sendUpdates();
  expect(saved().heroImage.sourceUri.uri).not.toBe(picture);
  expect((store.get(`loyaltyClass/338800.shop-${s.businessId}`) as { programName: string }).programName).toBe("Posy & Co");
  expect(asked.every((a) => !a.body.notifyPreference)).toBe(true);
  expect(nudge).toHaveBeenCalled();
  await saveDesign(s.businessId, { ...startingDesign("flowers", "Posy Lane"), goal }, false);
});

test("pictures for Google are public, but only for real counts and today's design", async () => {
  const { joinCode } = await card();
  const get = (file: string, v = "") => art.GET(new Request(`https://x/?v=${v}`), { params: Promise.resolve({ code: joinCode, file }) });
  const moved = await get("stamps-6.png");
  expect(moved.status).toBe(307);
  const v = moved.headers.get("location")!.split("v=")[1];
  const res = await get("stamps-6.png", v);
  expect(await sharp(Buffer.from(await res.arrayBuffer())).metadata()).toMatchObject({ width: 1032, height: 812, format: "png" });
  expect((await get("stamps-7.png", v)).status).toBe(404);
  expect((await get("secret.png", v)).status).toBe(404);
});

test("a reward empties the card in the wallet too", async () => {
  await db().query("insert into ledger (business_id, customer_id, kind, amount) select $1, $2, 'stamp', 1 from generate_series(1, 6)", [s.businessId, c.id]);
  await googleSaveLink(await card(), google()!);
  expect(saved().loyaltyPoints.balance.string).toBe("6/6");
  await giveReward(s.businessId, c.id, randomUUID(), { scannerId: s.scannerId });
  await sendUpdates();
  expect(saved().loyaltyPoints.balance.string).toBe("0/6");
});

test("Apple's push service: our certificate gets us in, and lost phones are told apart from trouble", async () => {
  const real = (await vi.importActual<typeof import("@/lib/wallet/apple")>("@/lib/wallet/apple")).nudge;
  const seen: unknown[] = [];
  const server = createSecureServer({ key: passKey, cert: passCert, ca: pretendApple, requestCert: true, rejectUnauthorized: true });
  server.on("stream", (stream, h) => {
    const token = String(h[":path"]).split("/").pop()!;
    seen.push([h[":method"], h["apns-topic"], token]);
    const [status, reason] = { gone: [410, "Unregistered"], bad: [400, "BadDeviceToken"], busy: [503, "ServiceUnavailable"] }[token] ?? [200, ""];
    stream.respond({ ":status": status as number });
    stream.end(reason && JSON.stringify({ reason }));
  });
  await new Promise<void>((ready) => server.listen(0, ready));
  const host = `https://localhost:${(server.address() as AddressInfo).port}`;
  try {
    expect(await real(["ok", "gone", "bad"], apple()!, host, pretendApple)).toEqual(["gone", "bad"]);
    expect(seen[0]).toEqual(["POST", passType, "ok"]);
    await expect(real(["busy"], apple()!, host, pretendApple)).rejects.toThrow("503");
  } finally {
    server.close();
  }
  await expect(real(["ok"], apple()!, host, pretendApple)).rejects.toThrow();
});
