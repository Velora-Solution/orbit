/** Envoi d’e-mails transactionnels via Resend (https://resend.com). Inactif tant que RESEND_API_KEY n’est pas définie. */
export const mailReady = () => !!process.env.RESEND_API_KEY;

export async function sendEmail(o: { to: string; subject: string; text: string; fromName?: string; replyTo?: string }): Promise<{ ok: boolean; error?: string }> {
  const key = process.env.RESEND_API_KEY;
  if (!key) return { ok: false, error: "RESEND_API_KEY manquante" };
  const addr = process.env.MAIL_FROM || "onboarding@resend.dev";
  const name = (o.fromName || "Orbit").replace(/[<>"\r\n]/g, "").trim() || "Orbit";
  const html = `<div style="font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.6;color:#111;white-space:pre-wrap">${o.text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")}</div>`;
  try {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: `${name} <${addr}>`, to: [o.to], subject: o.subject, text: o.text, html, ...(o.replyTo ? { reply_to: o.replyTo } : {}) }),
    });
    if (!r.ok) return { ok: false, error: `${r.status} ${(await r.text()).slice(0, 200)}` };
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Erreur réseau" };
  }
}
