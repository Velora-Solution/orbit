import type { SupabaseClient } from "@supabase/supabase-js";
import { fmtDate, money, todayIso } from "./format";
import { mailReady, sendEmail } from "./mailer";
import type { Settings } from "./session";

export const stepKey = (offset: number) => (offset < 0 ? "before" : offset === 0 ? "due" : `after${offset}`);

/** Étapes de relance : rappel avant échéance, jour J, puis X jours après. */
export function stepsOf(s: Pick<Settings, "relanceBefore" | "relanceAfter">): { step: string; offset: number }[] {
  const out: { step: string; offset: number }[] = [];
  if (s.relanceBefore > 0) out.push({ step: "before", offset: -s.relanceBefore });
  out.push({ step: "due", offset: 0 });
  for (const n of s.relanceAfter) out.push({ step: `after${n}`, offset: n });
  return out;
}

export function stepLabel(step: string, offset: number) {
  if (step === "before") return `Rappel avant échéance (J${offset})`;
  if (step === "due") return "Échéance aujourd’hui";
  const n = Number(step.replace("after", "")) || offset;
  return `Relance J+${n}`;
}

const dayDiff = (a: string, b: string) => Math.round((Date.parse(a + "T00:00:00Z") - Date.parse(b + "T00:00:00Z")) / 86400000);

/**
 * Prépare (sans rien envoyer) la relance due pour chaque facture ouverte : on ne garde que l’étape la plus récente déjà atteinte.
 * Idempotent grâce à la contrainte unique (facture, étape). Ferme aussi les relances devenues inutiles (facture payée ou annulée).
 */
export async function generateRelances(supabase: SupabaseClient, s: Settings, userId?: string) {
  const now = new Date().toISOString();
    let pq = supabase.from("reminders").select("id,invoices(status)").is("sent_at", null).is("dismissed_at", null);
  if (userId) pq = pq.eq("user_id", userId);
  const { data: pending } = await pq;
  const stale = (pending ?? []).filter((r) => { const st = (r.invoices as unknown as { status: string } | null)?.status; return !st || st === "paid" || st === "cancelled"; }).map((r) => r.id);
  if (stale.length) await supabase.from("reminders").update({ dismissed_at: now }).in("id", stale);
  if (!s.relanceOn) return;

  let iq = supabase.from("invoices").select("id,amount,due_date,status,payments(amount)").not("status", "in", "(paid,cancelled)").not("due_date", "is", null);
  if (userId) iq = iq.eq("user_id", userId);
  const { data: invs } = await iq;
  if (!invs?.length) return;
  const steps = stepsOf(s);
  const today = todayIso();
  const rows: { invoice_id: string; step: string; offset_days: number; user_id?: string }[] = [];
  for (const i of invs) {
    const paid = ((i.payments as unknown as { amount: number }[]) ?? []).reduce((a, p) => a + Number(p.amount), 0);
    if (Number(i.amount) - paid <= 0.005) continue;
    const late = dayDiff(today, i.due_date as string);
    const reached = steps.filter((x) => x.offset <= late);
    const cur = reached[reached.length - 1];
    if (cur) rows.push({ invoice_id: i.id as string, step: cur.step, offset_days: cur.offset, ...(userId ? { user_id: userId } : {}) });
  }
  if (!rows.length) return;
  // Si une étape plus récente existe déjà pour la facture, on n’en recrée pas une plus ancienne.
  const { data: existing } = await supabase.from("reminders").select("invoice_id,step,offset_days").in("invoice_id", rows.map((r) => r.invoice_id));
  const latest = new Map<string, number>();
  (existing ?? []).forEach((e) => latest.set(e.invoice_id as string, Math.max(latest.get(e.invoice_id as string) ?? -1e9, Number(e.offset_days))));
  const fresh = rows.filter((r) => r.offset_days > (latest.get(r.invoice_id) ?? -1e9));
  if (fresh.length) await supabase.from("reminders").upsert(fresh, { onConflict: "invoice_id,step", ignoreDuplicates: true });
}

export type RelanceCtx = {
  step: string;
  offset: number;
  client: string;
  number: string;
  remaining: number;
  total: number;
  dueDate: string | null;
  currency: string;
  sender: string;
  business: string;
  payment: string;
};

/** Message prêt à envoyer, plus ferme à mesure que le retard augmente. */
export function relanceMessage(c: RelanceCtx): { subject: string; body: string } {
  const due = c.dueDate ? fmtDate(c.dueDate) : "—";
  const amount = money(c.remaining, c.currency);
  const partial = c.total - c.remaining > 0.005 ? ` (solde restant sur ${money(c.total, c.currency)})` : "";
  const late = c.step.startsWith("after") ? Number(c.step.replace("after", "")) : 0;
  let intro: string;
  let subject: string;
  if (c.step === "before") { subject = `Rappel : facture ${c.number} à échéance le ${due}`; intro = `Je me permets de vous rappeler que la facture ${c.number}, d’un montant de ${amount}${partial}, arrive à échéance le ${due}.`; }
  else if (c.step === "due") { subject = `Facture ${c.number} — échéance aujourd’hui`; intro = `Pour rappel, la facture ${c.number}, d’un montant de ${amount}${partial}, arrive à échéance aujourd’hui (${due}).`; }
  else if (late < 10) { subject = `Facture ${c.number} — règlement en attente`; intro = `Sauf erreur de ma part, la facture ${c.number} de ${amount}${partial}, échue le ${due}, n’a pas encore été réglée.`; }
  else { subject = `Dernier rappel — facture ${c.number} impayée`; intro = `Malgré mes précédents rappels, la facture ${c.number} de ${amount}${partial}, échue le ${due} (${late} jours de retard), reste impayée. Je vous remercie de bien vouloir la régler dans les plus brefs délais.`; }
  const how = c.payment.trim() ? `\n\nModalités de paiement :\n${c.payment.trim()}` : "";
  const body = `Bonjour ${c.client},\n\n${intro}${c.step === "before" ? "" : " Si le paiement a déjà été effectué, merci de ne pas tenir compte de ce message et de m’en communiquer la référence."}${how}\n\nCordialement,\n${c.sender}${c.business && c.business !== c.sender ? `\n${c.business}` : ""}`;
  return { subject, body };
}

/** Numéro au format international pour wa.me (Madagascar par défaut : 0xx → 261xx). */
export function waNumber(phone: string | null | undefined) {
  const d = String(phone ?? "").replace(/[^\d+]/g, "");
  if (!d) return "";
  if (d.startsWith("+")) return d.slice(1);
  if (d.startsWith("00")) return d.slice(2);
  if (d.startsWith("0")) return "261" + d.slice(1);
  return d;
}

/**
 * Envoie par e-mail les relances prêtes (clients avec adresse e-mail). Chaque relance est « réservée » avant l’envoi
 * (mise à jour atomique) pour ne jamais partir deux fois, et remise en attente si l’envoi échoue.
 */
export async function sendPendingRelances(supabase: SupabaseClient, s: Settings, userId?: string): Promise<{ sent: number; failed: number }> {
  if (!s.relanceOn || !s.relanceAuto || !mailReady()) return { sent: 0, failed: 0 };
  let q = supabase.from("reminders").select("id,step,offset_days,invoices(id,number,amount,due_date,status,clients(name,email),payments(amount))").is("sent_at", null).is("dismissed_at", null).limit(25);
  if (userId) q = q.eq("user_id", userId);
  const { data } = await q;
  let sent = 0, failed = 0;
  for (const r of data ?? []) {
    const inv = r.invoices as unknown as { number: string; amount: number; due_date: string | null; status: string; clients: { name: string; email: string | null } | null; payments: { amount: number }[] } | null;
    const email = inv?.clients?.email?.trim();
    if (!inv || !email || inv.status === "paid" || inv.status === "cancelled") continue;
    const remaining = Number(inv.amount) - (inv.payments ?? []).reduce((a, p) => a + Number(p.amount), 0);
    if (remaining <= 0.005) continue;
    const claim = await supabase.from("reminders").update({ sent_at: new Date().toISOString(), channel: "email-auto" }).eq("id", r.id).is("sent_at", null).select("id");
    if (!claim.data?.length) continue;
    const msg = relanceMessage({ step: r.step, offset: r.offset_days, client: inv.clients?.name ?? "", number: inv.number, remaining, total: Number(inv.amount), dueDate: inv.due_date, currency: s.currency, sender: s.name, business: s.businessName, payment: s.businessBank });
    const res = await sendEmail({ to: email, subject: msg.subject, text: msg.body, fromName: s.businessName || s.name, replyTo: s.businessEmail || s.email });
    if (res.ok) sent++;
    else { failed++; await supabase.from("reminders").update({ sent_at: null, channel: null }).eq("id", r.id); }
  }
  return { sent, failed };
}
