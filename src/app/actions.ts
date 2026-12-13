"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isEntity, EXPENSE_CATEGORIES } from "@/lib/entities";
import { effectiveCategories } from "@/lib/categories";
import { insertRecord, updateRecord } from "@/lib/records";
import { getSettings, parseSteps } from "@/lib/session";
import { addPayment, addRefund, cancelInvoice as cancelInv, restoreInvoice as restoreInv, createTrancheInvoice, syncInvoice } from "@/lib/payments";
import { daysAgo, todayIso } from "@/lib/format";

export type ActionResult = { error?: string; ok?: boolean; message?: string };

/** Messages d’erreur d’authentification en français. */
function frAuthError(msg: string): string {
  const m = msg.toLowerCase();
  if (m.includes("invalid login")) return "E-mail ou mot de passe incorrect.";
  if (m.includes("not confirmed")) return "Adresse e-mail non confirmée : ouvrez le lien reçu par e-mail, puis reconnectez-vous.";
  if (m.includes("already registered") || m.includes("already been registered")) return "Un compte existe déjà avec cet e-mail. Connectez-vous ou réinitialisez votre mot de passe.";
  if (m.includes("at least")) return "Le mot de passe doit contenir au moins 6 caractères.";
  if (m.includes("rate limit") || m.includes("too many") || m.includes("security purposes")) return "Trop de tentatives. Patientez quelques minutes avant de réessayer.";
  if (m.includes("signups not allowed") || m.includes("signup is disabled")) return "La création de compte est désactivée.";
  if (m.includes("invalid") && m.includes("email")) return "Adresse e-mail invalide.";
  if (m.includes("fetch") || m.includes("network")) return "Connexion impossible : vérifiez votre connexion internet.";
  return "Une erreur est survenue. Réessayez dans un instant.";
}

/** N’autorise que les chemins internes (évite les redirections vers un autre site). */
function safeNext(v: FormDataEntryValue | null): string {
  const p = String(v ?? "");
  return p.startsWith("/") && !p.startsWith("//") && !p.startsWith("/login") && !p.startsWith("/\\") ? p : "/";
}

async function originOf() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? (host?.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

export async function login(_: ActionResult, formData: FormData): Promise<ActionResult> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!email || !password) return { error: "Saisissez votre e-mail et votre mot de passe." };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: frAuthError(error.message) };
  redirect(safeNext(formData.get("next")));
}

export async function signup(_: ActionResult, formData: FormData): Promise<ActionResult> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const name = String(formData.get("name") ?? "").trim();
  if (!name) return { error: "Indiquez votre nom." };
  if (password.length < 6) return { error: "Le mot de passe doit contenir au moins 6 caractères." };
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { emailRedirectTo: `${await originOf()}/auth/callback`, data: { full_name: name, currency: "MGA" } },
  });
  if (error) return { error: frAuthError(error.message) };
  // Supabase ne signale pas une adresse déjà inscrite : l’utilisateur renvoyé n’a alors aucune identité.
  if (data.user && (data.user.identities?.length ?? 0) === 0) return { error: frAuthError("User already registered") };
  if (data.session) redirect(safeNext(formData.get("next")));
  return { ok: true, message: "Compte créé. Ouvrez le lien envoyé à votre adresse e-mail pour le confirmer, puis connectez-vous." };
}

export async function forgotPassword(_: ActionResult, formData: FormData): Promise<ActionResult> {
  const email = String(formData.get("email") ?? "").trim();
  if (!email) return { error: "Saisissez votre adresse e-mail." };
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${await originOf()}/auth/callback?next=/account` });
  if (error && /rate|too many|security/i.test(error.message)) return { error: frAuthError(error.message) };
  // Réponse identique que le compte existe ou non (pas de fuite d’information).
  return { ok: true, message: "Si un compte existe pour cette adresse, un lien de réinitialisation vient d’être envoyé." };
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
  if (entity === "invoices" && res.data?.id) await syncInvoice(supabase, res.data.id as string);
  if (entity === "expenses" || entity === "recurring_charges") await rememberCategories(supabase, [String((res.data as { category?: string } | null)?.category ?? "")]);
  revalidatePath("/", "layout");
  return { ok: true, id: (res.data as { id?: string } | null)?.id };
}

/** Mémorise les catégories personnalisées (dépenses et charges) avec les catégories de base. */
async function rememberCategories(supabase: Awaited<ReturnType<typeof createClient>>, cats: string[]) {
  const clean = [...new Set(cats.map((c) => c.trim()).filter(Boolean))];
  if (!clean.length) return;
  const { data } = await supabase.auth.getUser();
  const known = ((data.user?.user_metadata as Record<string, unknown> | undefined)?.expense_categories as string[] | undefined) ?? [];
  const list = known.length ? known : [...EXPENSE_CATEGORIES];
  const fresh = clean.filter((c) => !list.includes(c));
  if (!fresh.length) return;
  await supabase.auth.updateUser({ data: { expense_categories: [...list, ...fresh].slice(0, 100) } });
}

async function categoryList(supabase: Awaited<ReturnType<typeof createClient>>) {
  const { data } = await supabase.auth.getUser();
  const known = ((data.user?.user_metadata as Record<string, unknown> | undefined)?.expense_categories as string[] | undefined) ?? [];
  const [e, r] = await Promise.all([supabase.from("expenses").select("category").limit(2000), supabase.from("recurring_charges").select("category").limit(500)]);
  return effectiveCategories(known, [...(e.data ?? []), ...(r.data ?? [])].map((x) => String(x.category ?? "")));
}

/** Renomme une catégorie partout (dépenses et charges récurrentes). Si le nouveau nom existe déjà, les deux sont fusionnées. */
export async function renameCategory(from: string, to: string): Promise<ActionResult> {
  const name = to.trim().replace(/\s+/g, " ").slice(0, 60);
  if (!name) return { error: "Le nom ne peut pas être vide." };
  if (name === from) return { ok: true };
  const supabase = await createClient();
  const list = await categoryList(supabase);
  const [e, r] = await Promise.all([supabase.from("expenses").update({ category: name }).eq("category", from), supabase.from("recurring_charges").update({ category: name }).eq("category", from)]);
  if (e.error || r.error) return { error: (e.error ?? r.error)!.message };
  const next = [...new Set(list.map((c) => (c === from ? name : c)))];
  await supabase.auth.updateUser({ data: { expense_categories: next } });
  revalidatePath("/", "layout");
  return { ok: true };
}

/** Supprime une catégorie : ses dépenses et charges sont reclassées dans une autre catégorie (« Autre » par défaut). */
export async function deleteCategory(name: string, moveTo = "Autre"): Promise<ActionResult> {
  const target = moveTo.trim() || "Autre";
  if (target === name) return { error: "Choisissez une autre catégorie de destination." };
  const supabase = await createClient();
  const list = await categoryList(supabase);
  const [e, r] = await Promise.all([supabase.from("expenses").update({ category: target }).eq("category", name), supabase.from("recurring_charges").update({ category: target }).eq("category", name)]);
  if (e.error || r.error) return { error: (e.error ?? r.error)!.message };
  const next = list.filter((c) => c !== name);
  if (!next.includes(target)) next.push(target);
  await supabase.auth.updateUser({ data: { expense_categories: next } });
  revalidatePath("/", "layout");
  return { ok: true };
}

/** Enregistre plusieurs articles d’une même dépense (même date, projet et fournisseur). */
export async function saveExpenses(
  common: { spent_on?: string; project_id?: string; vendor?: string },
  rows: { description: string; category: string; amount: number | string }[],
): Promise<ActionResult & { count?: number }> {
  const supabase = await createClient();
  const list = rows
    .map((r) => ({ description: String(r.description ?? "").trim(), category: String(r.category ?? "").trim() || "Autre", amount: Number(r.amount) }))
    .filter((r) => r.description && r.amount > 0)
    .slice(0, 50);
  if (!list.length) return { error: "Ajoutez au moins un article avec une description et un montant." };
  for (const r of list) {
    const res = await insertRecord(supabase, "expenses", { ...common, ...r });
    if (res.error) return { error: res.error.message };
  }
  await rememberCategories(supabase, list.map((r) => r.category));
  revalidatePath("/", "layout");
  return { ok: true, count: list.length };
}

/** Dépôt (montant positif) ou retrait (montant négatif) sur un objectif d’épargne. */
export async function addSavingsEntry(goalId: string, p: { amount: number; entry_on?: string; note?: string }): Promise<ActionResult> {
  const amount = Math.round(Number(p.amount) * 100) / 100;
  if (!Number.isFinite(amount) || amount === 0) return { error: "Le montant doit être différent de zéro." };
  const supabase = await createClient();
  const { data: goal } = await supabase.from("savings_goals").select("id").eq("id", goalId).maybeSingle();
  if (!goal) return { error: "Objectif introuvable." };
  if (amount < 0) {
    const { data: rows } = await supabase.from("savings_entries").select("amount").eq("goal_id", goalId);
    const saved = (rows ?? []).reduce((a, r) => a + Number(r.amount), 0);
    if (-amount > saved + 0.005) return { error: `Vous ne pouvez retirer que ${Math.round(saved).toLocaleString("fr-FR")} Ar (montant épargné).` };
  }
  const { error } = await supabase.from("savings_entries").insert({ goal_id: goalId, amount, entry_on: p.entry_on || todayIso(), note: p.note?.trim() || null });
  if (error) return { error: error.message };
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function deleteSavingsEntry(id: string): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase.from("savings_entries").delete().eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function setProjectDone(id: string): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase.from("projects").update({ status: "done" }).eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/", "layout");
  return { ok: true };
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

/** Enregistre un paiement (total ou partiel) sur une facture. */
export async function recordPayment(
  invoiceId: string,
  p: { amount: number; paid_on?: string; method?: string; reference?: string; note?: string },
): Promise<ActionResult> {
  const supabase = await createClient();
  const r = await addPayment(supabase, invoiceId, p);
  if (r.error) return { error: r.error };
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function refundPayment(
  invoiceId: string,
  p: { amount: number; paid_on?: string; method?: string; reference?: string; note?: string },
): Promise<ActionResult> {
  const supabase = await createClient();
  const r = await addRefund(supabase, invoiceId, p);
  if (r.error) return { error: r.error };
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function cancelInvoice(invoiceId: string, opts: { refund?: boolean; method?: string; reason?: string }): Promise<ActionResult> {
  const supabase = await createClient();
  const r = await cancelInv(supabase, invoiceId, opts);
  if (r.error) return { error: r.error };
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function restoreInvoice(invoiceId: string): Promise<ActionResult> {
  const supabase = await createClient();
  const r = await restoreInv(supabase, invoiceId);
  if (r.error) return { error: r.error };
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function markRelance(id: string, action: "sent" | "dismissed" | "reopen", channel?: string): Promise<ActionResult> {
  const supabase = await createClient();
  const patch = action === "sent" ? { sent_at: new Date().toISOString(), channel: channel ?? null, dismissed_at: null } : action === "dismissed" ? { dismissed_at: new Date().toISOString() } : { sent_at: null, dismissed_at: null };
  const { error } = await supabase.from("reminders").update(patch).eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function deletePayment(id: string): Promise<ActionResult> {
  const supabase = await createClient();
  const { data: pay } = await supabase.from("payments").select("invoice_id").eq("id", id).maybeSingle();
  const { error } = await supabase.from("payments").delete().eq("id", id);
  if (error) return { error: error.message };
  if (pay) await syncInvoice(supabase, pay.invoice_id as string);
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
      relance_on: formData.get("relance_on") ? "1" : "0",
      relance_auto: formData.get("relance_auto") ? "1" : "0",
      relance_before: String(Math.max(0, Math.min(60, Math.round(Number(f(formData, "relance_before")) || 0)))),
      relance_after: parseSteps(f(formData, "relance_after")).join(","),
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

/** Génère la facture d’une tranche de l’échéancier d’un contrat (une seule facture par tranche). */
export async function contractTranche(contractId: string, index: number): Promise<ActionResult & { id?: string }> {
  const supabase = await createClient();
  const s = await getSettings();
  const r = await createTrancheInvoice(supabase, contractId, index, s.paymentDays);
  if (r.error) return { error: r.error };
  revalidatePath("/", "layout");
  return { ok: true, id: r.id };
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

/* ---------- Minuteur par projet → lignes de facture ---------- */

/** Démarre un minuteur sur un projet (un seul minuteur actif par utilisateur). */
export async function startTimer(projectId: string, description: string): Promise<ActionResult> {
  const supabase = await createClient();
  const { data: running } = await supabase.from("time_entries").select("id").is("ended_at", null).maybeSingle();
  if (running) return { error: "Un minuteur est déjà en cours : arrêtez-le d’abord." };
  const { error } = await supabase.from("time_entries").insert({ project_id: projectId, description: description.trim().slice(0, 200) });
  if (error) return { error: error.message };
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function stopTimer(id: string): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase.from("time_entries").update({ ended_at: new Date().toISOString() }).eq("id", id).is("ended_at", null);
  if (error) return { error: error.message };
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function deleteTimeEntry(id: string): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase.from("time_entries").delete().eq("id", id).is("invoice_id", null);
  if (error) return { error: error.message };
  revalidatePath("/", "layout");
  return { ok: true };
}

/** Crée une facture dont chaque entrée de temps non facturée devient une ligne (heures × taux), puis les marque facturées. */
export async function timeToInvoice(projectId: string, hourlyRate: number): Promise<ActionResult & { id?: string }> {
  if (!Number.isFinite(hourlyRate) || hourlyRate <= 0) return { error: "Indiquez un taux horaire supérieur à 0." };
  const supabase = await createClient();
  const { data: project } = await supabase.from("projects").select("id,client_id").eq("id", projectId).maybeSingle();
  if (!project) return { error: "Projet introuvable" };
  const { data: entries } = await supabase
    .from("time_entries").select("id,description,started_at,ended_at").eq("project_id", projectId).is("invoice_id", null).not("ended_at", "is", null).order("started_at");
  if (!entries?.length) return { error: "Aucune entrée de temps terminée à facturer." };
  const items = entries.map((e) => {
    const hours = Math.max(0, (new Date(e.ended_at!).getTime() - new Date(e.started_at).getTime()) / 3_600_000);
    return {
      description: `${e.description || "Temps de travail"} (${new Date(e.started_at).toISOString().slice(0, 10)})`,
      qty: Math.round(hours * 100) / 100,
      price: hourlyRate,
    };
  }).filter((i) => i.qty > 0);
  if (!items.length) return { error: "Les entrées sont trop courtes pour être facturées." };
  const s = await getSettings();
  const res = await insertRecord(supabase, "invoices", {
    client_id: project.client_id, project_id: projectId, kind: "full", items, tax_rate: 0,
    issue_date: todayIso(), due_date: daysAgo(-s.paymentDays), status: "unpaid",
  });
  if (res.error) return { error: res.error.message };
  const { error } = await supabase.from("time_entries").update({ invoice_id: res.data.id }).in("id", entries.map((e) => e.id));
  if (error) return { error: error.message };
  revalidatePath("/", "layout");
  return { ok: true, id: res.data.id };
}
