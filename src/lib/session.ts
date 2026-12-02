import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { effectiveCategories } from "@/lib/categories";

export type Settings = {
  userId: string;
  email: string;
  name: string;
  currency: string;
  businessName: string;
  businessAddress: string;
  businessContact: string;
  avatarUrl: string;
  phone: string;
  jobTitle: string;
  businessEmail: string;
  businessPhone: string;
  businessNif: string;
  businessStat: string;
  businessLogo: string;
  businessBank: string;
  businessFooter: string;
  defaultTax: number;
  paymentDays: number;
  relanceOn: boolean;
  relanceBefore: number;
  relanceAfter: number[];
  relanceAuto: boolean;
  expenseCategories: string[];
};

export function parseSteps(v: string): number[] {
  return [...new Set(String(v).split(/[,\s;]+/).map((x) => Math.round(Number(x))).filter((n) => n > 0 && n <= 365))].sort((a, b) => a - b).slice(0, 6);
}

export const getSettings = cache(async (): Promise<Settings> => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  const u = data.user;
  if (!u) redirect("/login");
  return settingsFromUser(u);
});

export function settingsFromUser(u: { id: string; email?: string | null; user_metadata?: Record<string, unknown> | null }): Settings {
  const m = (u.user_metadata ?? {}) as Record<string, string>;
  return {
    userId: u.id,
    email: u.email ?? "",
    name: m.full_name || (u.email ?? "").split("@")[0],
    currency: m.currency || "MGA",
    businessName: m.business_name ?? "",
    businessAddress: m.business_address ?? "",
    businessContact: m.business_contact ?? "",
    avatarUrl: m.avatar_url ?? "",
    phone: m.phone ?? "",
    jobTitle: m.job_title ?? "",
    businessEmail: m.business_email ?? "",
    businessPhone: m.business_phone ?? "",
    businessNif: m.business_nif ?? "",
    businessStat: m.business_stat ?? "",
    businessLogo: m.business_logo ?? "",
    businessBank: m.business_bank ?? "",
    businessFooter: m.business_footer ?? "",
    defaultTax: Number(m.default_tax ?? 0) || 0,
    paymentDays: Number(m.payment_days ?? 30) || 30,
    relanceOn: m.relance_on !== "0",
    relanceBefore: m.relance_before === undefined || m.relance_before === "" ? 3 : Math.max(0, Number(m.relance_before) || 0),
    relanceAfter: parseSteps(m.relance_after ?? "3,7,15"),
    relanceAuto: m.relance_auto === "1",
    expenseCategories: Array.isArray((u.user_metadata as Record<string, unknown> | null)?.expense_categories) ? ((u.user_metadata as Record<string, unknown>).expense_categories as unknown[]).map(String) : [],
  };
}

export async function getRefOptions() {
  const [supabase, settings] = await Promise.all([createClient(), getSettings()]);
  const [c, p, k, ce, cr] = await Promise.all([
    supabase.from("clients").select("id,name").order("name"),
    supabase.from("projects").select("id,name").order("name"),
    supabase.from("contracts").select("id,title").order("created_at", { ascending: false }),
    supabase.from("expenses").select("category").limit(1000),
    supabase.from("recurring_charges").select("category").limit(500),
  ]);
  const categories = effectiveCategories(settings.expenseCategories, [...(ce.data ?? []), ...(cr.data ?? [])].map((x) => String(x.category ?? "")));
  return {
    clients: (c.data ?? []).map((x) => ({ value: x.id as string, label: x.name as string })),
    projects: (p.data ?? []).map((x) => ({ value: x.id as string, label: x.name as string })),
    contracts: (k.data ?? []).map((x) => ({ value: x.id as string, label: x.title as string })),
    categories,
  };
}
