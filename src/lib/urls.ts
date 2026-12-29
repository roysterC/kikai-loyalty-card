/**
 * A full address in this app, for emails and QR codes. Built from APP_URL and
 * never from the request, whose host a stranger could choose.
 */
export function appUrl(path: string): string {
  const base = process.env.APP_URL ?? (process.env.NODE_ENV === "production" ? undefined : "http://localhost:3000");
  if (!base) throw new Error("APP_URL is not set");
  return new URL(path, base).href;
}
