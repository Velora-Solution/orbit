import { NextResponse, type NextRequest } from "next/server";
import { createClient as createTokenClient, type SupabaseClient } from "@supabase/supabase-js";
import { ENTITIES, isEntity, EXPENSE_CATEGORIES } from "@/lib/entities";
import { insertRecord, updateRecord } from "@/lib/records";
import { settingsFromUser } from "@/lib/session";
import { addPayment, addRefund, cancelInvoice, restoreInvoice, createTrancheInvoice, syncInvoice } from "@/lib/payments";
import { daysAgo, todayIso } from "@/lib/format";

export const maxDuration = 60;

type Body = Record<string, unknown> & { op?: string };
type Out = { error?: string; id?: string; [k: string]: unknown };

/**
 * Point d’entrée unique de l’application Android : mêmes règles métier que les actions du site
 * (numérotation, échéancier, statut des factures…), authentifié par le jeton Bearer de l’utilisateur.
 */
export async function POST(req: NextRequest) {
  const bearer = req.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!bearer) return NextResponse.json({ error: "Non autorisé" }, { status: 401 });
  const supabase = createTokenClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    global: { headers: { Authorization: `Bearer ${bearer}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: auth } = await supabase.auth.getUser(bearer);
  if (!auth.user) return NextResponse.json({ error: "Non autorisé" }, { status: 401 });

  const b = (await req.json().catch(() => ({}))) as Body;
  try {
    const out = await run(supabase, auth.user, b);
    return NextResponse.json(out, { status: out.error ? 400 : 200 });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Erreur inattendue" }, { status: 500 });
  }
}

const str = (v: unknown) => (typeof v === "string" ? v : v == null ? "" : String(v));
const obj = (v: unknown) => (v && typeof v === "object" ? (v as Record<string, unknown>) : {});

async function remember(supabase: SupabaseClient, user: { user_metadata?: Record<string, unknown> | null }, cats: string[]) {
  const clean = [...new Set(cats.map((c) => c.trim()).filter(Boolean))];
  if (!clean.length) return;
  const known = Array.isArray(user.user_metadata?.expense_categories) ? (user.user_metadata!.expense_categories as unknown[]).map(String) : [];
  const list = known.length ? known : [...EXPENSE_CATEGORIES];
  const fresh = clean.filter((c) => !list.includes(c));
  if (fresh.length) await supabase.auth.updateUser({ data: { expense_categories: [...list, ...fresh].slice(0, 100) } });
}

async function run(supabase: SupabaseClient, user: { id: string; email?: string | null; user_metadata?: Record<string, unknown> | null }, b: Body): Promise<Out> {
  const s = settingsFromUser(user);
  switch (b.op) {
    case "save": {
      const entity = str(b.entity);
      if (!isEntity(entity)) return { error: "Entité inconnue" };
      const id = b.id ? str(b.id) : null;
      const values = obj(b.values);
      // Champs obligatoires (le formulaire du site les vérifie côté navigateur ; ici on les garantit côté serveur).
      for (const f of ENTITIES[entity].fields) {
        if (f.required && (f.type === "text" || f.type === "ref" || f.type === "date") && (id ? f.name in values : true) && !str(values[f.name]).trim()) return { error: `Renseignez « ${f.label} ».` };
      }
      const res = id ? await updateRecord(supabase, entity, id, values) : await insertRecord(supabase, entity, values);
      if (res.error) return { error: res.error.message };
      const row = res.data as { id?: string; category?: string } | null;
      if (entity === "invoices" && row?.id) await syncInvoice(supabase, row.id);
      if (entity === "expenses" || entity === "recurring_charges") await remember(supabase, user, [str(row?.category)]);
      return { id: row?.id };
    }
    case "delete": {
      const entity = str(b.entity);
      if (!isEntity(entity)) return { error: "Entité inconnue" };
      const { error } = await supabase.from(entity).delete().eq("id", str(b.id));
      return error ? { error: error.message } : {};
    }
    case "taskStatus": {
      const status = str(b.status);
      if (!["todo", "doing", "done"].includes(status)) return { error: "Statut invalide" };
      const { error } = await supabase.from("tasks").update({ status, completed_at: status === "done" ? new Date().toISOString() : null }).eq("id", str(b.id));
      return error ? { error: error.message } : {};
    }
    case "projectDone": {
      const { error } = await supabase.from("projects").update({ status: "done" }).eq("id", str(b.id));
      return error ? { error: error.message } : {};
    }
    case "payment": return await addPayment(supabase, str(b.invoiceId), obj(b.payment) as never);
    case "refund": return await addRefund(supabase, str(b.invoiceId), obj(b.payment) as never);
    case "cancelInvoice": return await cancelInvoice(supabase, str(b.invoiceId), obj(b.options) as never);
    case "restoreInvoice": return await restoreInvoice(supabase, str(b.invoiceId));
    case "deletePayment": {
      const { data: pay } = await supabase.from("payments").select("invoice_id").eq("id", str(b.id)).maybeSingle();
      const { error } = await supabase.from("payments").delete().eq("id", str(b.id));
      if (error) return { error: error.message };
      if (pay) await syncInvoice(supabase, pay.invoice_id as string);
      return {};
    }
    case "tranche": {
      const r = await createTrancheInvoice(supabase, str(b.contractId), Number(b.index), s.paymentDays);
      return r.error ? { error: r.error } : { id: r.id, number: r.number, existing: r.existing };
    }
    case "quoteToInvoice": {
      const { data: q } = await supabase.from("quotes").select("*").eq("id", str(b.quoteId)).maybeSingle();
      if (!q) return { error: "Devis introuvable" };
      const res = await insertRecord(supabase, "invoices", {
        client_id: q.client_id, project_id: q.project_id, kind: "full", items: q.items, tax_rate: q.tax_rate,
        notes: q.notes, issue_date: todayIso(), due_date: daysAgo(-s.paymentDays), status: "unpaid",
      });
      if (res.error) return { error: res.error.message };
      await supabase.from("invoices").update({ quote_id: q.id }).eq("id", res.data.id);
      if (q.status !== "accepted") await supabase.from("quotes").update({ status: "accepted" }).eq("id", q.id);
      return { id: res.data.id as string };
    }
    case "expenses": {
      const common = obj(b.common);
      const rows = (Array.isArray(b.rows) ? b.rows : []).map((r) => obj(r))
        .map((r) => ({ description: str(r.description).trim(), category: str(r.category).trim() || "Autre", amount: Number(r.amount) }))
        .filter((r) => r.description && r.amount > 0).slice(0, 50);
      if (!rows.length) return { error: "Ajoutez au moins un article avec une description et un montant." };
      for (const r of rows) {
        const res = await insertRecord(supabase, "expenses", { ...common, ...r });
        if (res.error) return { error: res.error.message };
      }
      await remember(supabase, user, rows.map((r) => r.category));
      return { count: rows.length };
    }
    case "savingsEntry": {
      const amount = Math.round(Number(b.amount) * 100) / 100;
      if (!Number.isFinite(amount) || amount === 0) return { error: "Le montant doit être différent de zéro." };
      const goalId = str(b.goalId);
      const { data: goal } = await supabase.from("savings_goals").select("id").eq("id", goalId).maybeSingle();
      if (!goal) return { error: "Objectif introuvable." };
      if (amount < 0) {
        const { data: rows } = await supabase.from("savings_entries").select("amount").eq("goal_id", goalId);
        const saved = (rows ?? []).reduce((a, r) => a + Number(r.amount), 0);
        if (-amount > saved + 0.005) return { error: `Vous ne pouvez retirer que ${Math.round(saved).toLocaleString("fr-FR")} (montant épargné).` };
      }
      const { error } = await supabase.from("savings_entries").insert({ goal_id: goalId, amount, entry_on: str(b.date) || todayIso(), note: str(b.note).trim() || null });
      return error ? { error: error.message } : {};
    }
    case "deleteSavingsEntry": {
      const { error } = await supabase.from("savings_entries").delete().eq("id", str(b.id));
      return error ? { error: error.message } : {};
    }
    case "relance": {
      const action = str(b.action);
      const patch = action === "sent" ? { sent_at: new Date().toISOString(), channel: str(b.channel) || null, dismissed_at: null } : action === "dismissed" ? { dismissed_at: new Date().toISOString() } : { sent_at: null, dismissed_at: null };
      const { error } = await supabase.from("reminders").update(patch).eq("id", str(b.id));
      return error ? { error: error.message } : {};
    }
    case "clearChat": {
      await supabase.from("chat_messages").delete().eq("user_id", user.id);
      return {};
    }
    default:
      return { error: "Opération inconnue" };
  }
}
