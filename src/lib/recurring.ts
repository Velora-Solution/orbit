import type { SupabaseClient } from "@supabase/supabase-js";
import { iso, todayIso } from "./format";

type Freq = "weekly" | "monthly" | "quarterly" | "yearly";

/** k-ième échéance à partir de la date de départ (le jour du mois est conservé, ramené à la fin du mois si besoin). */
export function occurrence(start: string, freq: Freq, k: number): string {
  const [y, m, d] = start.split("-").map(Number);
  if (freq === "weekly") return iso(new Date(y, m - 1, d + 7 * k));
  const step = freq === "monthly" ? 1 : freq === "quarterly" ? 3 : 12;
  const total = m - 1 + step * k;
  const yy = y + Math.floor(total / 12);
  const mm = ((total % 12) + 12) % 12;
  const last = new Date(yy, mm + 1, 0).getDate();
  return iso(new Date(yy, mm, Math.min(d, last)));
}

/** Équivalent mensuel d’une charge, pour afficher le total des charges par mois. */
export function monthlyEquivalent(amount: number, freq: string) {
  return freq === "weekly" ? (amount * 52) / 12 : freq === "quarterly" ? amount / 3 : freq === "yearly" ? amount / 12 : amount;
}

/** Crée les dépenses échues des charges récurrentes actives (idempotent grâce à l’index unique). */
export async function generateRecurring(supabase: SupabaseClient) {
  const { data: charges } = await supabase.from("recurring_charges").select("*").eq("active", true);
  if (!charges?.length) return;
  const today = todayIso();
  for (const c of charges) {
    const rows: Record<string, unknown>[] = [];
    let last: string | null = c.last_generated;
    for (let k = 0; k < 400; k++) {
      const d = occurrence(c.start_date, c.frequency, k);
      if (d > today || (c.end_date && d > c.end_date)) break;
      if (last && d <= last) continue;
      rows.push({ recurring_id: c.id, project_id: c.project_id, category: c.category, description: c.description, vendor: c.vendor, amount: c.amount, spent_on: d });
      last = d;
    }
    if (!rows.length) continue;
    const { error } = await supabase.from("expenses").insert(rows.slice(-60));
    if (!error) await supabase.from("recurring_charges").update({ last_generated: last }).eq("id", c.id);
  }
}

/** Prochaine échéance non encore générée. */
export function nextDue(start: string, freq: string, last: string | null) {
  for (let k = 0; k < 600; k++) {
    const d = occurrence(start, freq as Freq, k);
    if (!last || d > last) return d;
  }
  return null;
}
