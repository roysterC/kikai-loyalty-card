/** One line of trimmed text from a form. Control characters would break an email subject, and Postgres refuses NUL. */
export const line = (v: unknown, max: number) =>
  typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f]+/g, " ").trim().slice(0, max).replace(/\p{Surrogate}/gu, "") : "";

/** Trimmed text that may run over several lines. */
export const lines = (v: unknown, max: number) =>
  typeof v === "string" ? v.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0009\u000b-\u001f\u007f]+/g, " ").replace(/\n{3,}/g, "\n\n").trim().slice(0, max).replace(/\p{Surrogate}/gu, "") : "";

/** A lower-cased email address, or null if it isn't one. */
export function emailAddress(v: unknown): string | null {
  // One over the longest valid address, so a longer one is refused rather than cut to a different address.
  const email = line(v, 255).toLowerCase();
  return email.length <= 254 && /^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]+$/.test(email) ? email : null;
}

export const isUuid = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(v);
export const isLedgerId = (v: unknown): v is string => typeof v === "string" && /^\d{1,18}$/.test(v);
/** The keys made by newKey in ./customers. */
export const isKey = (v: unknown): v is string => typeof v === "string" && /^[\w-]{22}$/.test(v);
/** The longer secrets in links that set up a phone. */
export const isToken = (v: unknown): v is string => typeof v === "string" && /^[\w-]{43}$/.test(v);
