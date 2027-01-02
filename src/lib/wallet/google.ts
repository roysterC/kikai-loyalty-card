import { createSign } from "node:crypto";
import { themeOf } from "../card-design";
import { withBusiness } from "../db";
import { appUrl } from "../urls";
import { ISSUER } from "./apple";
import { alerts, filled, news, shopVersion, towards, versionOf, walletCard, type WalletCard } from "./card";

type Google = { issuerId: string; email: string; key: string };

/** Null until Google is set up: see "Turn on the wallets" in README.md. A setting pasted wrongly also turns it off, as the card's page must still open at the till. */
export function google(): Google | null {
  const { GOOGLE_WALLET_ISSUER_ID, GOOGLE_WALLET_KEY } = process.env;
  if (!GOOGLE_WALLET_ISSUER_ID || !GOOGLE_WALLET_KEY) return null;
  try {
    const { client_email, private_key } = JSON.parse(GOOGLE_WALLET_KEY) as { client_email?: string; private_key?: string };
    if (!client_email || !private_key) throw new Error("not a key file");
    return { issuerId: GOOGLE_WALLET_ISSUER_ID.trim(), email: client_email, key: private_key };
  } catch {
    // The reason would quote the key.
    console.error("[WALLET] Google is off. GOOGLE_WALLET_KEY should be the whole of the service account's JSON file.");
    return null;
  }
}

const base64 = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
function jwt(claims: object, key: string) {
  const body = `${base64({ alg: "RS256", typ: "JWT" })}.${base64(claims)}`;
  return `${body}.${createSign("RSA-SHA256").update(body).sign(key, "base64url")}`;
}

let pass: { token: string; until: number; for: string } | undefined;

async function accessToken({ email, key }: Google): Promise<string> {
  if (pass && pass.for === email && pass.until > Date.now()) return pass.token;
  const now = Math.floor(Date.now() / 1000);
  const aud = "https://oauth2.googleapis.com/token";
  const assertion = jwt({ iss: email, scope: "https://www.googleapis.com/auth/wallet_object.issuer", aud, iat: now, exp: now + 3600 }, key);
  const res = await fetch(aud, { method: "POST", body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }), signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(`Google refused our key (${res.status}): ${(await res.text()).slice(0, 200)}`);
  const { access_token, expires_in } = (await res.json()) as { access_token: string; expires_in: number };
  pass = { token: access_token, until: Date.now() + (expires_in - 300) * 1000, for: email };
  return access_token;
}

type Kind = "loyaltyClass" | "loyaltyObject";

async function call(config: Google, method: "POST" | "PATCH", kind: Kind, id: string, body: object) {
  const res = await fetch(`https://walletobjects.googleapis.com/walletobjects/v1/${kind}${method === "PATCH" ? `/${id}` : ""}`, {
    method,
    headers: { Authorization: `Bearer ${await accessToken(config)}`, "Content-Type": "application/json" },
    body: JSON.stringify(method === "POST" ? { id, ...body } : body),
    signal: AbortSignal.timeout(10_000),
  });
  return { ok: res.ok, status: res.status, reason: res.ok ? "" : (await res.text()).slice(0, 300) };
}

/** Changes it, or makes it if it isn't there. */
async function put(config: Google, kind: Kind, id: string, body: object) {
  let res = await call(config, "PATCH", kind, id, body);
  if (res.status === 404) res = await call(config, "POST", kind, id, body);
  // Someone else made it in between.
  if (res.status === 409) res = await call(config, "PATCH", kind, id, body);
  if (!res.ok) throw new Error(`Google refused a ${kind} (${res.status}): ${res.reason}`);
}

const classId = (g: Google, businessId: string) => `${g.issuerId}.shop-${businessId}`;
const objectId = (g: Google, customerId: string) => `${g.issuerId}.card-${customerId}`;

/** Google fetches pictures itself and keeps them by address, so the address changes when the picture does. */
const picture = (card: WalletCard, file: string, description: string) => ({
  sourceUri: { uri: appUrl(`/api/art/${card.joinCode}/${file}.png?v=${versionOf(card.design)}`) },
  contentDescription: { defaultValue: { language: "en-GB", value: description } },
});

const show = (...fields: string[]) => ({ firstValue: { fields: fields.map((f) => ({ fieldPath: `object.${f}` })) } });

/** What all of a shop's cards share: https://developers.google.com/wallet/retail/loyalty-cards/rest/v1/loyaltyclass */
export const loyaltyClass = (card: WalletCard) => ({
  issuerName: ISSUER,
  programName: card.design.name,
  programLogo: picture(card, "logo", `${card.design.name} logo`),
  accountNameLabel: "Customer",
  hexBackgroundColor: themeOf(card.design.colour).body,
  countryCode: "GB",
  // Google says something of its own when they're close. An empty list takes the old place off.
  merchantLocations: card.place ? [{ latitude: card.place.lat, longitude: card.place.lng }] : [],
  reviewStatus: "UNDER_REVIEW",
  multipleDevicesAndHoldersAllowedStatus: "ONE_USER_ALL_DEVICES",
  classTemplateInfo: {
    cardTemplateOverride: { cardRowTemplateInfos: [{ twoItems: { startItem: show("loyaltyPoints.balance"), endItem: show("accountName") } }, { oneItem: { item: show("textModulesData['reward']") } }] },
    // Under the card. Left alone, Google repeats what the card already says.
    detailsTemplateOverride: { detailsItemInfos: ["textModulesData['news']", "linksModuleData.uris['page']", "linksModuleData.uris['privacy']"].map((field) => ({ item: show(field) })) },
  },
});

/** One customer's card. Google alerts when the count changes, if asked to, in its own words. */
export const loyaltyObject = (card: WalletCard, classId: string) => ({
  classId,
  state: "ACTIVE",
  accountName: card.name,
  loyaltyPoints: { label: "Stamps", balance: { string: `${filled(card)}/${card.design.goal}` } },
  heroImage: picture(card, `stamps-${filled(card)}`, `${filled(card)} of ${card.design.goal} stamps`),
  // Without words of ours, Google prints the code itself.
  barcode: { type: "QR_CODE", value: card.code, alternateText: "Show this at the till" },
  textModulesData: [
    { id: "reward", header: towards(card), body: card.design.reward },
    { id: "news", header: "Latest", body: news(card) },
  ],
  linksModuleData: {
    uris: [
      { id: "page", uri: appUrl(`/c/${card.pageKey}`), description: "Your details and offers" },
      { id: "privacy", uri: appUrl("/privacy"), description: "Your privacy" },
    ],
  },
});

/** Brings a card at Google up to date. */
export async function updateGoogle(card: WalletCard, config: Google) {
  const version = shopVersion(card);
  const shop = classId(config, card.businessId);
  if (card.googleDesign !== version) {
    await put(config, "loyaltyClass", shop, loyaltyClass(card));
    await withBusiness(card.businessId, (client) => client.query("update programmes set google_design = $2 where business_id = $1", [card.businessId, version]));
  }
  const body = loyaltyObject(card, shop);
  const id = objectId(config, card.customerId);
  // At most three alerts a day are allowed. After that the card must still change, only quietly.
  if (alerts(card)) {
    const res = await call(config, "PATCH", "loyaltyObject", id, { ...body, notifyPreference: "NOTIFY_ON_UPDATE" });
    if (res.ok) return;
  }
  await put(config, "loyaltyObject", id, body);
}

/** For someone who has been removed: Google's copy forgets their name and moves to expired cards. */
export async function retireAtGoogle(customerId: string, config: Google) {
  const res = await call(config, "PATCH", "loyaltyObject", objectId(config, customerId), { state: "EXPIRED", accountName: "", barcode: null, textModulesData: [], linksModuleData: { uris: [] } });
  if (!res.ok && res.status !== 404) throw new Error(`Google refused to retire a card (${res.status}): ${res.reason}`);
}

/** Makes the card at Google and returns the address that offers to save it. */
export async function googleSaveLink(before: WalletCard, config: Google): Promise<string> {
  // Marked first, then read again: a stamp given meanwhile is either in what we read or gets sent after.
  await withBusiness(before.businessId, (client) => client.query("update customers set google_made_at = coalesce(google_made_at, now()) where id = $1", [before.customerId]));
  const card = await walletCard(before);
  if (!card) throw new Error("The card was removed");
  await updateGoogle({ ...card, last: card.last && { ...card.last, recent: false } }, config);
  // Only names the card, which keeps the address short enough for every browser.
  const claims = { iss: config.email, aud: "google", typ: "savetowallet", iat: Math.floor(Date.now() / 1000), origins: [], payload: { loyaltyObjects: [{ id: objectId(config, card.customerId), classId: classId(config, card.businessId) }] } };
  return `https://pay.google.com/gp/v/save/${jwt(claims, config.key)}`;
}
