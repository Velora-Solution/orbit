"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isEntity } from "@/lib/entities";
import { insertRecord, updateRecord } from "@/lib/records";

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
): Promise<ActionResult> {
  if (!isEntity(entity)) return { error: "Entité inconnue" };
  const supabase = await createClient();
  const res = id ? await updateRecord(supabase, entity, id, values) : await insertRecord(supabase, entity, values);
  if (res.error) return { error: res.error.message };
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

export async function updateSettings(_: ActionResult, formData: FormData): Promise<ActionResult> {
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({
    data: {
      full_name: String(formData.get("full_name") ?? ""),
      currency: String(formData.get("currency") ?? "MGA"),
      business_name: String(formData.get("business_name") ?? ""),
      business_address: String(formData.get("business_address") ?? ""),
      business_contact: String(formData.get("business_contact") ?? ""),
    },
  });
  if (error) return { error: error.message };
  revalidatePath("/", "layout");
  return { ok: true, message: "Enregistré" };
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
