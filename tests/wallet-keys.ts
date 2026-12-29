import { generateKeyPairSync } from "node:crypto";
import forge from "node-forge";

/** A pretend Apple, and a Pass Type ID certificate it issued. Made afresh each run. */
const newKey = () => generateKeyPairSync("rsa", { modulusLength: 2048, publicKeyEncoding: { type: "spki", format: "pem" }, privateKeyEncoding: { type: "pkcs1", format: "pem" } });

function certificate(subject: forge.pki.CertificateField[], issuer: forge.pki.CertificateField[], publicKey: string, signWith: string, extensions: object[]) {
  const c = forge.pki.createCertificate();
  c.publicKey = forge.pki.publicKeyFromPem(publicKey);
  c.serialNumber = "0" + Math.floor(Math.random() * 1e9).toString(16);
  c.validity.notBefore = new Date(Date.now() - 86_400_000);
  c.validity.notAfter = new Date(Date.now() + 30 * 86_400_000);
  c.setSubject(subject);
  c.setIssuer(issuer);
  c.setExtensions(extensions);
  c.sign(forge.pki.privateKeyFromPem(signWith), forge.md.sha256.create());
  return forge.pki.certificateToPem(c);
}

const [apple, ours] = [newKey(), newKey()];
const root = [{ name: "commonName", value: "Pretend Apple" }];
export const passType = "pass.com.example.stamps";
export const pretendApple = certificate(root, root, apple.publicKey, apple.privateKey, [{ name: "basicConstraints", cA: true }]);
export const passKey = ours.privateKey;
export const passCert = certificate(
  [{ type: "0.9.2342.19200300.100.1.1", value: passType }, { name: "commonName", value: `Pass Type ID: ${passType}` }, { shortName: "OU", value: "TEAM123456" }],
  root, ours.publicKey, apple.privateKey, [{ name: "subjectAltName", altNames: [{ type: 2, value: "localhost" }] }],
);
export const googleKey = generateKeyPairSync("rsa", { modulusLength: 2048, publicKeyEncoding: { type: "spki", format: "pem" }, privateKeyEncoding: { type: "pkcs8", format: "pem" } });
