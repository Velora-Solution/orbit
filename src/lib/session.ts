import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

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
};

export const getSettings = cache(async (): Promise<Settings> => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  const u = data.user;
  if (!u) redirect("/login");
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
  };
});

export async function getRefOptions() {
  const supabase = await createClient();
  const [c, p, k] = await Promise.all([
    supabase.from("clients").select("id,name").order("name"),
    supabase.from("projects").select("id,name").order("name"),
    supabase.from("contracts").select("id,title").order("created_at", { ascending: false }),
  ]);
  return {
    clients: (c.data ?? []).map((x) => ({ value: x.id as string, label: x.name as string })),
    projects: (p.data ?? []).map((x) => ({ value: x.id as string, label: x.name as string })),
    contracts: (k.data ?? []).map((x) => ({ value: x.id as string, label: x.title as string })),
  };
}
