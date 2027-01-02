import { createHash, createPrivateKey, X509Certificate } from "node:crypto";
import { connect } from "node:http2";
import { zipSync } from "fflate";
import forge from "node-forge";
import { inkOf, themeOf } from "../card-design";
import { appUrl } from "../urls";
import { APPLE_G4 } from "./apple-g4";
import { alerts, filled, news, towards, type WalletCard } from "./card";
import { logoPicture, stampsPicture } from "./pictures";

/** Kikai signs every shop's card, so Kikai is named as who made it. */
export const ISSUER = "Kikai Stamps";

type Apple = { cert: string; key: string; passType: string; team: string; issuer: string; contact: string };

/** Vercel keeps line breaks, but a pasted value may have them written as \n. */
const pem = (value: string) => value.replaceAll("\\n", "\n").trim();

/** Null until Apple is set up: see "Turn on the wallets" in README.md. A setting pasted wrongly also turns it off, as the card's page must still open at the till. */
export function apple(): Apple | null {
  const { APPLE_PASS_CERT, APPLE_PASS_KEY, ISSUER_DETAILS, CONTACT_EMAIL } = process.env;
  if (!APPLE_PASS_CERT || !APPLE_PASS_KEY || !ISSUER_DETAILS || !CONTACT_EMAIL) return null;
  try {
    const cert = pem(APPLE_PASS_CERT);
    const subject = forge.pki.certificateFromPem(cert).subject.attributes;
    const [passType, team] = ["0.9.2342.19200300.100.1.1", "2.5.4.11"].map((oid) => String(subject.find((a) => a.type === oid)?.value ?? ""));
    if (!passType || !team) throw new Error("it isn't a Pass Type ID certificate");
    const key = pem(APPLE_PASS_KEY);
    if (!new X509Certificate(cert).checkPrivateKey(createPrivateKey(key))) throw new Error("the key belongs to another certificate");
    return { cert, key, passType, team, issuer: pem(ISSUER_DETAILS), contact: CONTACT_EMAIL };
  } catch (error) {
    console.error("[WALLET] Apple is off. Check APPLE_PASS_CERT and APPLE_PASS_KEY:", (error as Error).message);
    return null;
  }
}

const rgb = (hex: string) => `rgb(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(", ")})`;

/** pass.json: https://developer.apple.com/documentation/walletpasses/pass */
export function passJson(card: WalletCard, { passType, team, issuer, contact }: Apple) {
  const { design } = card;
  const theme = themeOf(design.colour);
  const page = appUrl(`/c/${card.pageKey}`);
  return {
    formatVersion: 1,
    passTypeIdentifier: passType,
    teamIdentifier: team,
    serialNumber: card.customerId,
    // Neither of these can be changed on a card that's already on a phone.
    webServiceURL: appUrl("/api/apple/"),
    authenticationToken: card.token,
    organizationName: ISSUER,
    description: `${design.name} stamp card`,
    logoText: design.name,
    backgroundColor: rgb(theme.body),
    foregroundColor: rgb(inkOf(design)),
    labelColor: rgb(inkOf(design)),
    sharingProhibited: true,
    barcodes: [{ format: "PKBarcodeFormatQR", message: card.code, messageEncoding: "iso-8859-1" }],
    // Shown on the lock screen nearby, without a sound. The phone works out where it is and never tells us.
    ...(card.place && { locations: [{ latitude: card.place.lat, longitude: card.place.lng, relevantText: card.place.text }] }),
    storeCard: {
      headerFields: [{ key: "stamps", label: "Stamps", value: `${filled(card)}/${design.goal}` }],
      secondaryFields: [
        { key: "reward", label: towards(card), value: design.reward },
        { key: "customer", label: "Customer", value: card.name, textAlignment: "PKTextAlignmentRight" },
      ],
      backFields: [
        // The only field that alerts, so one stamp is one alert. The name's % would be read as a gap to fill.
        { key: "news", label: "Latest", value: news(card), ...(alerts(card) && { changeMessage: `${design.name.replaceAll("%", "")}: %@` }) },
        { key: "how", label: "How it works", value: `Show this card at the till each time you visit. ${design.goal} stamps earn ${design.reward}.` },
        { key: "page", label: "Your details and offers", value: page, attributedValue: `<a href="${page}">Open your card online</a>` },
        { key: "privacy", label: "Your privacy", value: appUrl("/privacy") },
        { key: "issuer", label: "Who made this card", value: `Issued by Kikai for ${design.name}.\n${issuer}\n${contact}` },
      ],
    },
  };
}

/** Apple's signature: PKCS #7, detached, over the manifest. */
function sign(manifest: string, { cert, key }: Apple) {
  if (!new X509Certificate(cert).checkIssued(new X509Certificate(APPLE_G4))) throw new Error("APPLE_PASS_CERT wasn't issued by Apple's G4 certificate, so phones would refuse the card. Add the one that issued it.");
  const signed = forge.pkcs7.createSignedData();
  signed.content = forge.util.createBuffer(manifest, "utf8");
  signed.addCertificate(cert);
  signed.addCertificate(APPLE_G4);
  signed.addSigner({
    key,
    certificate: cert,
    digestAlgorithm: forge.pki.oids.sha256,
    authenticatedAttributes: [{ type: forge.pki.oids.contentType, value: forge.pki.oids.data }, { type: forge.pki.oids.messageDigest }, { type: forge.pki.oids.signingTime, value: new Date() as unknown as string }],
  });
  signed.sign({ detached: true });
  return Buffer.from(forge.asn1.toDer(signed.toAsn1()).getBytes(), "binary");
}

/** The .pkpass file a phone adds to its wallet. */
export async function passFile(card: WalletCard, config: Apple): Promise<Buffer> {
  const { design } = card;
  const pictures = await Promise.all(
    [2, 3].flatMap((x) => [
      logoPicture(design, "square", 38 * x).then((b) => [`icon@${x}x.png`, b] as const),
      logoPicture(design, "round", 50 * x).then((b) => [`logo@${x}x.png`, b] as const),
      stampsPicture(design, filled(card), "wide", 375 * x).then((b) => [`strip@${x}x.png`, b] as const),
    ]),
  );
  // A card without a plain icon.png is refused, though every phone in use shows a bigger one.
  const files: Record<string, Buffer> = { "pass.json": Buffer.from(JSON.stringify(passJson(card, config))), "icon.png": await logoPicture(design, "square", 38), ...Object.fromEntries(pictures) };
  const manifest = JSON.stringify(Object.fromEntries(Object.entries(files).map(([name, data]) => [name, createHash("sha1").update(data).digest("hex")])));
  return Buffer.from(zipSync({ ...files, "manifest.json": Buffer.from(manifest), signature: sign(manifest, config) }));
}

/**
 * Tells iPhones to come and fetch their card. Returns the ones that no longer
 * hold it, and throws if Apple couldn't be reached or refused us.
 */
export async function nudge(pushTokens: string[], { cert, key, passType }: Apple, host = "https://api.push.apple.com", ca?: string): Promise<string[]> {
  if (!pushTokens.length) return [];
  const session = connect(host, { cert, key, ca });
  const lost = new Promise<never>((_, reject) => {
    session.on("error", reject);
    session.setTimeout(10_000, () => reject(new Error("Apple didn't answer")));
  });
  const send = (token: string) =>
    new Promise<string | null>((resolve, reject) => {
      const request = session.request({ ":method": "POST", ":path": `/3/device/${token}`, "apns-topic": passType });
      let status = 0;
      let body = "";
      request.on("response", (h) => (status = h[":status"] ?? 0));
      request.setEncoding("utf8").on("data", (part) => (body += part));
      request.on("error", reject);
      request.on("end", () => {
        if (status === 200) return resolve(null);
        if (status === 410 || /BadDeviceToken|DeviceTokenNotForTopic/.test(body)) return resolve(token);
        reject(new Error(`Apple refused an update (${status}): ${body.slice(0, 200)}`));
      });
      request.end("{}");
    });
  try {
    return (await Promise.race([Promise.all(pushTokens.map(send)), lost])).filter((t) => t !== null);
  } finally {
    lost.catch(() => {});
    session.destroy();
  }
}
