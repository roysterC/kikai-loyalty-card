/**
 * Email through Resend: RESEND_API_KEY, EMAIL_FROM and optionally
 * EMAIL_REPLY_TO.
 *
 * Without a key, a development build writes each email to the server log. In
 * production it logs that nothing was sent.
 */
/** A paragraph, or a link shown as a button. */
type Line = string | { button: string; href: string };
type Email = {
  to: string;
  subject: string;
  lines: Line[];
  replyTo?: string;
  /** The shop it's from, if it isn't from us. */
  from?: string;
  footer?: { text: string; link: string; href: string };
  headers?: Record<string, string>;
};

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

const plain = ({ lines, footer }: Email) => [...lines.map((l) => (typeof l === "string" ? l : `${l.button}: ${l.href}`)), ...(footer ? [`${footer.text}\n${footer.link}: ${footer.href}`] : [])].join("\n\n");

function html({ lines, from, footer }: Email) {
  const body = lines
    .map((l) =>
      typeof l === "string"
        ? `<p style="margin:0 0 16px;font-size:16px;line-height:1.5;color:#191a17">${escapeHtml(l).replaceAll("\n", "<br>")}</p>`
        : `<p style="margin:24px 0"><a href="${escapeHtml(l.href)}" style="display:inline-block;background:#191a17;color:#ffffff;text-decoration:none;font-size:16px;font-weight:600;padding:14px 22px;border-radius:12px">${escapeHtml(l.button)}</a></p>`,
    )
    .join("\n");
  const end = footer ? `<p style="max-width:480px;margin:20px auto 0;font-size:13px;line-height:1.5;color:#62645c">${escapeHtml(footer.text)} <a href="${escapeHtml(footer.href)}" style="color:#62645c">${escapeHtml(footer.link)}</a></p>` : "";
  return `<!doctype html><html lang="en-GB"><body style="margin:0;background:#fafaf8;padding:32px 16px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif">
<div style="max-width:480px;margin:0 auto;background:#ffffff;border:1px solid #e6e6e0;border-radius:20px;padding:32px">
<p style="margin:0 0 24px;font-size:18px;font-weight:600;color:#191a17">${escapeHtml(from ?? "Kikai Stamps")}</p>
${body}
</div>${end}</body></html>`;
}

/** Our address, under the shop's name. */
function sender(from: string | undefined) {
  const ours = process.env.EMAIL_FROM!;
  if (!from) return ours;
  return `"${from.replace(/["\\<>\r\n]/g, "")}" <${/<([^>]+)>/.exec(ours)?.[1] ?? ours.trim()}>`;
}

const payload = (e: Email) => {
  const replyTo = e.replyTo ?? process.env.EMAIL_REPLY_TO;
  return { from: sender(e.from), to: [e.to], subject: e.subject, text: plain(e), html: html(e), ...(replyTo && { reply_to: replyTo }), ...(e.headers && { headers: e.headers }) };
};

const ready = () => !!process.env.RESEND_API_KEY && !!process.env.EMAIL_FROM;
function instead(emails: Email[]) {
  if (process.env.NODE_ENV === "production") console.error("[EMAIL] not sent: RESEND_API_KEY and EMAIL_FROM are not set");
  else for (const e of emails) console.info(`[EMAIL] (not sent: no RESEND_API_KEY) to=${e.to} subject=${JSON.stringify(e.subject)}\n${plain(e)}`);
}

async function post(path: string, body: object, headers: Record<string, string> = {}, tries = 4): Promise<"sent" | "refused" | "failed"> {
  try {
    const res = await fetch(`https://api.resend.com/${path}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json", ...headers },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15_000),
    });
    if (res.ok) return "sent";
    // It only takes a few requests a second, and says how long to wait.
    if (res.status === 429 && tries > 1) {
      await new Promise((done) => setTimeout(done, Math.min(5, Number(res.headers.get("retry-after") ?? 1)) * 1000));
      return post(path, body, headers, tries - 1);
    }
    // Resend says why: an unverified domain, a bad key, a rate limit.
    const reason = ((await res.json().catch(() => ({}))) as { message?: string }).message;
    console.error(`[EMAIL] Resend refused (${res.status}): ${reason ?? "no reason given"}`);
    // Something in the email itself, so it would be refused again.
    if (res.status === 422) return "refused";
  } catch (error) {
    console.error("[EMAIL] send failed:", error);
  }
  return "failed";
}

/** Returns whether it went. */
export async function sendEmail(email: Email): Promise<boolean> {
  if (ready()) return (await post("emails", payload(email))) === "sent";
  instead([email]);
  return false;
}

/**
 * Up to 100 at once. "refused" is one Resend won't send, and "failed" is worth
 * another try. The same key within a day sends nothing new, for a run that
 * died before it could note what it had sent.
 */
export async function sendBatch(emails: Email[], key: string): Promise<("sent" | "refused" | "failed")[]> {
  if (!ready()) {
    instead(emails);
    return emails.map(() => (process.env.NODE_ENV === "production" ? "failed" : "sent"));
  }
  const result = await post("emails/batch", emails.map(payload), { "Idempotency-Key": key });
  if (result !== "refused" || emails.length === 1) return emails.map(() => result);
  // One bad address stops a whole batch, so halve it until it's on its own.
  const half = emails.length >> 1;
  return [...(await sendBatch(emails.slice(0, half), `${key}-a`)), ...(await sendBatch(emails.slice(half), `${key}-b`))];
}
