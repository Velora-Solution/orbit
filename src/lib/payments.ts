import type { SupabaseClient } from "@supabase/supabase-js";
import { daysAgo, todayIso } from "./format";
import { insertRecord } from "./records";
import { tranchesOf } from "./billing";

/** Recalcule le statut (impayée / partielle / payée) et la date de paiement d’une facture à partir de ses paiements. */
export async function syncInvoice(supabase: SupabaseClient, invoiceId: string) {
  const [{ data: inv }, { data: pays }] = await Promise.all([
    supabase.from("invoices").select("amount,contract_id,schedule_index,kind").eq("id", invoiceId).maybeSingle(),
    supabase.from("payments").select("amount,paid_on").eq("invoice_id", invoiceId),
  ]);
  if (!inv) return;
  const paid = (pays ?? []).reduce((s, p) => s + Number(p.amount), 0);
  const amount = Number(inv.amount);
  const full = amount > 0 && paid >= amount - 0.005;
  const last = (pays ?? []).map((p) => p.paid_on as string).sort().pop() ?? null;
  if (inv.contract_id && (inv.schedule_index === 0 || inv.kind === "deposit")) await supabase.from("contracts").update({ deposit_paid: full }).eq("id", inv.contract_id);
  await supabase.from("invoices").update({ status: full ? "paid" : paid > 0 ? "partial" : "unpaid", paid_at: full ? last : null }).eq("id", invoiceId);
}

export async function addPayment(
  supabase: SupabaseClient,
  invoiceId: string,
  p: { amount: number; paid_on?: string; method?: string; reference?: string; note?: string },
): Promise<{ error?: string }> {
  const { data: inv } = await supabase.from("invoices").select("amount").eq("id", invoiceId).maybeSingle();
  if (!inv) return { error: "Facture introuvable" };
  const { data: pays } = await supabase.from("payments").select("amount").eq("invoice_id", invoiceId);
  const remaining = Number(inv.amount) - (pays ?? []).reduce((s, x) => s + Number(x.amount), 0);
  const amount = Math.round(Number(p.amount) * 100) / 100;
  if (!(amount > 0)) return { error: "Le montant doit être supérieur à zéro." };
  if (amount > remaining + 0.005) return { error: `Le montant dépasse le reste à payer (${Math.round(remaining).toLocaleString("fr-FR")}).` };
  const { error } = await supabase.from("payments").insert({
    invoice_id: invoiceId, amount, paid_on: p.paid_on || todayIso(), method: p.method || "autre", reference: p.reference?.trim() || null, note: p.note?.trim() || null,
  });
  if (error) return { error: error.message };
  await syncInvoice(supabase, invoiceId);
  return {};
}

/** Crée la facture d’une tranche de l’échéancier d’un contrat (une seule facture par tranche). */
export async function createTrancheInvoice(
  supabase: SupabaseClient,
  contractId: string,
  index: number,
  paymentDays: number,
): Promise<{ error?: string; id?: string; number?: string; existing?: boolean }> {
  const { data: c } = await supabase.from("contracts").select("*").eq("id", contractId).maybeSingle();
  if (!c) return { error: "Contrat introuvable" };
  const tranches = tranchesOf(c);
  const t = tranches[index];
  if (!t) return { error: "Tranche introuvable" };
  const { data: existing } = await supabase.from("invoices").select("id,number").eq("contract_id", contractId).eq("schedule_index", index).maybeSingle();
  if (existing) return { id: existing.id as string, number: existing.number as string, existing: true };
  const kind = tranches.length === 1 ? "full" : index === 0 ? "deposit" : index === tranches.length - 1 ? "balance" : "other";
  const res = await insertRecord(supabase, "invoices", {
    client_id: c.client_id, project_id: c.project_id, contract_id: c.id, kind, amount: t.amount, issue_date: todayIso(),
    due_date: t.due_date && t.due_date >= todayIso() ? t.due_date : daysAgo(-paymentDays),
    notes: `${t.label} — ${c.title}${c.reference ? ` (réf. ${c.reference})` : ""}`,
  });
  if (res.error) return { error: res.error.message };
  await supabase.from("invoices").update({ schedule_index: index }).eq("id", res.data.id);
  return { id: res.data.id as string, number: res.data.number as string };
}
