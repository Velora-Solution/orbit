import type { SupabaseClient } from "@supabase/supabase-js";
import { ENTITIES, quoteTotals, type EntityName, type Field, type LineItem } from "./entities";

/** Convert raw (form or tool) values into a safe DB payload using the entity config as whitelist. */
export function sanitize(entity: EntityName, raw: Record<string, unknown>, partial = false) {
  const out: Record<string, unknown> = {};
  for (const f of ENTITIES[entity].fields) {
    if (!(f.name in raw)) {
      if (!partial && f.type === "checkbox") out[f.name] = false;
      continue;
    }
    out[f.name] = coerce(f, raw[f.name]);
    if (f.custom) out[f.name] = String(out[f.name] ?? "").trim().replace(/\s+/g, " ").slice(0, 60) || String(f.default ?? "Autre");
  }
  if (entity === "tasks" && "status" in out) {
    out.completed_at = out.status === "done" ? new Date().toISOString() : null;
  }
  if (entity === "invoices" && Array.isArray(out.items)) {
    const items = (out.items as LineItem[]).filter((i) => (i.description ?? "").trim() || Number(i.price));
    out.items = items;
    if (items.length) out.amount = Math.round(quoteTotals(items, Number(out.tax_rate ?? 0)).total * 100) / 100;
  }
  if (entity === "contracts" && Array.isArray(out.schedule)) {
    const rows = (out.schedule as { label?: string; amount?: number | string; due_date?: string | null }[])
      .filter((t) => Number(t.amount) > 0)
      .map((t) => ({ label: String(t.label ?? "").trim() || "Paiement", amount: Number(t.amount), due_date: t.due_date || null }));
    out.schedule = rows;
    if (rows.length) {
      out.total_amount = rows.reduce((a, t) => a + t.amount, 0);
      out.deposit_amount = rows.length > 1 ? rows[0].amount : 0;
    }
  }
  if (entity === "invoices" && out.status === "paid" && !out.paid_at) {
    out.paid_at = new Date().toISOString().slice(0, 10);
  }
  return out;
}

function coerce(f: Field, v: unknown): unknown {
  switch (f.type) {
    case "number": {
      if (v === "" || v === null || v === undefined) return f.default ?? 0;
      const n = Number(v);
      return Number.isFinite(n) ? n : 0;
    }
    case "checkbox":
      return v === true || v === "on" || v === "true";
    case "date":
    case "time":
    case "ref":
      return v === "" || v === null || v === undefined ? null : String(v);
    case "schedule":
    case "items": {
      if (Array.isArray(v)) return v;
      try {
        const parsed = JSON.parse(String(v || "[]"));
        return Array.isArray(parsed) ? parsed : [];
      } catch {
        return [];
      }
    }
    default:
      return v === null || v === undefined ? null : String(v).trim() === "" && !f.required ? null : String(v);
  }
}

export async function nextNumber(supabase: SupabaseClient, table: "invoices" | "quotes") {
  const prefix = table === "invoices" ? "INV" : "DEV";
  const year = new Date().getFullYear();
  const { count } = await supabase.from(table).select("id", { count: "exact", head: true });
  return `${prefix}-${year}-${String((count ?? 0) + 1).padStart(4, "0")}`;
}

export async function insertRecord(
  supabase: SupabaseClient,
  entity: EntityName,
  raw: Record<string, unknown>,
) {
  const payload = sanitize(entity, raw);
  if ((entity === "invoices" || entity === "quotes") && !payload.number) {
    payload.number = await nextNumber(supabase, entity);
  }
  if ((entity === "quotes" || entity === "invoices") && !payload.issue_date) payload.issue_date = new Date().toISOString().slice(0, 10);
  if (entity === "expenses" && !payload.spent_on) payload.spent_on = new Date().toISOString().slice(0, 10);
  return supabase.from(entity).insert(payload).select().single();
}

export async function updateRecord(
  supabase: SupabaseClient,
  entity: EntityName,
  id: string,
  raw: Record<string, unknown>,
  partial = false,
) {
  const payload = sanitize(entity, raw, partial);
  return supabase.from(entity).update(payload).eq("id", id).select().single();
}
