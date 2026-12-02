"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isEntity } from "@/lib/entities";
import { insertRecord, updateRecord } from "@/lib/records";
import { getSettings } from "@/lib/session";
import { daysAgo, todayIso } from "@/lib/format";

export type ActionResult = { error?: string; ok?: boolean; message?: string };

export async function login(_: ActionResult, formData: FormData): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: String(formData.get("email") ?? ""),
    password: String(formData.get("password") ?? ""),
  });
  if (error) return { error: error.message };
  redirect("/");
}

export async function signup(_: ActionResult, formData: FormData): Promise<ActionResult> {
  const supabase = await createClient();
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? (host?.startsWith("localhost") ? "http" : "https");
  const { data, error } = await supabase.auth.signUp({
    email: String(formData.get("email") ?? ""),
    password: String(formData.get("password") ?? ""),
    options: {
      emailRedirectTo: `${proto}://${host}/auth/callback`,
      data: { full_name: String(formData.get("name") ?? ""), currency: "MGA" },
    },
  });
  if (error) return { error: error.message };
  if (data.session) redirect("/");
  return { ok: true, message: "Compte créé. Vérifiez votre boîte e-mail pour confirmer votre adresse, puis connectez-vous." };
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

export async function saveRow(
  entity: string,
  id: string | null,
  values: Record<string, unknown>,
): Promise<ActionResult & { id?: string }> {
  if (!isEntity(entity)) return { error: "Entité inconnue" };
  const supabase = await createClient();
  const res = id ? await updateRecord(supabase, entity, id, values) : await insertRecord(supabase, entity, values);
  if (res.error) return { error: res.error.message };
  revalidatePath("/", "layout");
  return { ok: true, id: (res.data as { id?: string } | null)?.id };
}

export async function deleteRow(entity: string, id: string): Promise<ActionResult> {
  if (!isEntity(entity)) return { error: "Entité inconnue" };
  const supabase = await createClient();
  const { error } = await supabase.from(entity).delete().eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function setTaskStatus(id: string, status: "todo" | "doing" | "done"): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("tasks")
    .update({ status, completed_at: status === "done" ? new Date().toISOString() : null })
    .eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function markInvoicePaid(id: string): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("invoices")
    .update({ status: "paid", paid_at: new Date().toISOString().slice(0, 10) })
    .eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/", "layout");
  return { ok: true };
}

const f = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

export async function updateProfile(_: ActionResult, formData: FormData): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({
    data: { full_name: f(formData, "full_name"), phone: f(formData, "phone"), job_title: f(formData, "job_title") },
  });
  if (error) return { error: error.message };
  revalidatePath("/", "layout");
  return { ok: true, message: "Profil enregistré." };
}

export async function updateSettings(_: ActionResult, formData: FormData): Promise<ActionResult> {
  const supabase = await createClient();
  const tax = Number(f(formData, "default_tax").replace(",", "."));
  const days = Number(f(formData, "payment_days"));
  const { error } = await supabase.auth.updateUser({
    data: {
      currency: f(formData, "currency") || "MGA",
      business_name: f(formData, "business_name"),
      business_address: f(formData, "business_address"),
      business_contact: f(formData, "business_contact"),
      business_email: f(formData, "business_email"),
      business_phone: f(formData, "business_phone"),
      business_nif: f(formData, "business_nif"),
      business_stat: f(formData, "business_stat"),
      business_bank: f(formData, "business_bank"),
      business_footer: f(formData, "business_footer"),
      default_tax: Number.isFinite(tax) && tax >= 0 ? tax : 0,
      payment_days: Number.isFinite(days) && days >= 0 ? days : 30,
    },
  });
  if (error) return { error: error.message };
  revalidatePath("/", "layout");
  return { ok: true, message: "Paramètres enregistrés." };
}

/** Enregistre l’URL d’une image (déjà envoyée dans le stockage par le navigateur) ou la retire. */
export async function setImage(kind: "avatar" | "logo", url: string): Promise<ActionResult> {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { error: "Non connecté" };
  if (url && !url.includes(`/storage/v1/object/public/branding/${auth.user.id}/`)) return { error: "Image invalide" };
  const { error } = await supabase.auth.updateUser({ data: { [kind === "avatar" ? "avatar_url" : "business_logo"]: url } });
  if (error) return { error: error.message };
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function changePassword(_: ActionResult, formData: FormData): Promise<ActionResult> {
  const pwd = String(formData.get("password") ?? "");
  if (pwd.length < 8) return { error: "Le mot de passe doit contenir au moins 8 caractères." };
  if (pwd !== String(formData.get("confirm") ?? "")) return { error: "Les deux mots de passe ne correspondent pas." };
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: pwd });
  if (error) return { error: error.message };
  return { ok: true, message: "Mot de passe modifié." };
}

/** Transforme un devis en facture (lignes, TVA et client repris). */
export async function quoteToInvoice(quoteId: string): Promise<ActionResult & { id?: string }> {
  const supabase = await createClient();
  const { data: q } = await supabase.from("quotes").select("*").eq("id", quoteId).maybeSingle();
  if (!q) return { error: "Devis introuvable" };
  const s = await getSettings();
  const res = await insertRecord(supabase, "invoices", {
    client_id: q.client_id, project_id: q.project_id, kind: "full", items: q.items, tax_rate: q.tax_rate,
    notes: q.notes, issue_date: todayIso(), due_date: daysAgo(-s.paymentDays), status: "unpaid",
  });
  if (res.error) return { error: res.error.message };
  await supabase.from("invoices").update({ quote_id: quoteId }).eq("id", res.data.id);
  if (q.status !== "accepted") await supabase.from("quotes").update({ status: "accepted" }).eq("id", quoteId);
  revalidatePath("/", "layout");
  return { ok: true, id: res.data.id };
}

/** Génère la facture d’acompte ou de solde d’un contrat. */
export async function contractInvoice(contractId: string, kind: "deposit" | "balance"): Promise<ActionResult & { id?: string }> {
  const supabase = await createClient();
  const { data: c } = await supabase.from("contracts").select("*").eq("id", contractId).maybeSingle();
  if (!c) return { error: "Contrat introuvable" };
  const s = await getSettings();
  const amount = kind === "deposit" ? Number(c.deposit_amount) : Number(c.total_amount) - Number(c.deposit_amount);
  if (amount <= 0) return { error: kind === "deposit" ? "Aucun acompte n’est défini sur ce contrat." : "Le solde est nul." };
  const res = await insertRecord(supabase, "invoices", {
    client_id: c.client_id, project_id: c.project_id, contract_id: c.id, kind, amount, issue_date: todayIso(),
    due_date: kind === "balance" && c.delivery_date ? c.delivery_date : daysAgo(-s.paymentDays),
    notes: `${kind === "deposit" ? "Facture d’acompte" : "Facture de solde"} — ${c.title}${c.reference ? ` (réf. ${c.reference})` : ""}`,
    status: "unpaid",
  });
  if (res.error) return { error: res.error.message };
  revalidatePath("/", "layout");
  return { ok: true, id: res.data.id };
}

export async function saveChatMessage(role: "user" | "assistant", content: string) {
  const supabase = await createClient();
  await supabase.from("chat_messages").insert({ role, content });
}

export async function clearChat() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (data.user) await supabase.from("chat_messages").delete().eq("user_id", data.user.id);
  revalidatePath("/assistant");
}
