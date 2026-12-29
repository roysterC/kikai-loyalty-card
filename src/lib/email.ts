/**
 * Email through Resend: RESEND_API_KEY, EMAIL_FROM and optionally
 * EMAIL_REPLY_TO.
 *
 * Without a key, a development build writes each email to the server log. In
 * production it logs that nothing was sent. Returns whether it went.
 */
/** A paragraph, or a link shown as a button. */
type Line = string | { button: string; href: string };
type Email = { to: string; subject: string; lines: Line[]; replyTo?: string };

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export async function sendEmail({ to, subject, lines, replyTo = process.env.EMAIL_REPLY_TO }: Email): Promise<boolean> {
  const text = lines.map((l) => (typeof l === "string" ? l : `${l.button}: ${l.href}`)).join("\n\n");
  if (!process.env.RESEND_API_KEY || !process.env.EMAIL_FROM) {
    if (process.env.NODE_ENV === "production") console.error("[EMAIL] not sent: RESEND_API_KEY and EMAIL_FROM are not set");
    else console.info(`[EMAIL] (not sent: no RESEND_API_KEY) to=${to} subject=${JSON.stringify(subject)}\n${text}`);
    return false;
  }

  const body = lines
    .map((l) =>
      typeof l === "string"
        ? `<p style="margin:0 0 16px;font-size:16px;line-height:1.5;color:#191a17">${escapeHtml(l).replaceAll("\n", "<br>")}</p>`
        : `<p style="margin:24px 0"><a href="${escapeHtml(l.href)}" style="display:inline-block;background:#191a17;color:#ffffff;text-decoration:none;font-size:16px;font-weight:600;padding:14px 22px;border-radius:12px">${escapeHtml(l.button)}</a></p>`,
    )
    .join("\n");
  const html = `<!doctype html><html lang="en-GB"><body style="margin:0;background:#fafaf8;padding:32px 16px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif">
<div style="max-width:480px;margin:0 auto;background:#ffffff;border:1px solid #e6e6e0;border-radius:20px;padding:32px">
<p style="margin:0 0 24px;font-size:18px;font-weight:600;color:#191a17">Kikai Stamps</p>
${body}
</div></body></html>`;

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: process.env.EMAIL_FROM, to: [to], subject, text, html, ...(replyTo ? { reply_to: replyTo } : {}) }),
      signal: AbortSignal.timeout(15_000),
    });
    if (res.ok) return true;
    // Resend says why: an unverified domain, a bad key, a rate limit.
    const reason = ((await res.json().catch(() => ({}))) as { message?: string }).message;
    console.error(`[EMAIL] Resend refused (${res.status}): ${reason ?? "no reason given"}`);
  } catch (error) {
    console.error("[EMAIL] send failed:", error);
  }
  return false;
}
