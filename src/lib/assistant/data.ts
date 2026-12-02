import type { SupabaseClient } from "@supabase/supabase-js";

export type Client = { id: string; name: string; company: string | null; email: string | null; phone: string | null; address: string | null; notes: string | null };
export type Project = { id: string; client_id: string | null; name: string; description: string | null; status: string; start_date: string | null; deadline: string | null; budget: number };
export type Task = { id: string; project_id: string; title: string; status: string; priority: string; due_date: string | null; weight: number };
export type Contract = { id: string; client_id: string | null; project_id: string | null; title: string; reference: string | null; total_amount: number; deposit_amount: number; deposit_paid: boolean; signed_date: string | null; start_date: string | null; delivery_date: string | null; status: string; schedule: { label: string; amount: number; due_date: string | null }[] };
export type QuoteItem = { description: string; qty: number; price: number };
export type Quote = { id: string; client_id: string | null; project_id: string | null; number: string; issue_date: string; valid_until: string | null; status: string; tax_rate: number; items: QuoteItem[] };
export type Invoice = { id: string; client_id: string | null; project_id: string | null; contract_id: string | null; number: string; kind: string; amount: number; due_date: string | null; status: string; paid_at: string | null; schedule_index: number | null; paid_amount: number; issue_date: string | null };
export type Payment = { id: string; invoice_id: string; amount: number; paid_on: string; method: string; reference: string | null; note: string | null };
export type Recurring = { id: string; project_id: string | null; description: string; vendor: string | null; category: string; amount: number; frequency: string; start_date: string; end_date: string | null; active: boolean; last_generated: string | null };
export type Reminder = { id: string; invoice_id: string; step: string; offset_days: number; created_at: string; sent_at: string | null; channel: string | null; dismissed_at: string | null };
export type Expense = { id: string; project_id: string | null; category: string; description: string | null; vendor: string | null; amount: number; spent_on: string };

export type Data = {
  clients: Client[];
  projects: Project[];
  tasks: Task[];
  contracts: Contract[];
  quotes: Quote[];
  invoices: Invoice[];
  cancelled: Invoice[];
  reminders: Reminder[];
  expenses: Expense[];
  payments: Payment[];
  recurring: Recurring[];
};

const num = <T extends Record<string, unknown>>(rows: T[] | null, keys: string[]): T[] =>
  (rows ?? []).map((r) => {
    const c: Record<string, unknown> = { ...r };
    for (const k of keys) c[k] = Number(c[k] ?? 0);
    return c as T;
  });

export async function loadAll(supabase: SupabaseClient): Promise<Data> {
  const q = (t: string) => supabase.from(t).select("*").limit(5000);
  const [c, p, t, k, qu, i, e, pay, rec, rem] = await Promise.all([q("clients"), q("projects"), q("tasks"), q("contracts"), q("quotes"), q("invoices"), q("expenses"), q("payments"), q("recurring_charges"), q("reminders")]);
  const payments = num(pay.data as Payment[], ["amount"]);
  const paid = new Map<string, number>();
  payments.forEach((x) => paid.set(x.invoice_id, (paid.get(x.invoice_id) ?? 0) + x.amount));
  const allInv = num(i.data as Invoice[], ["amount"]).map((x) => ({ ...x, paid_amount: paid.get(x.id) ?? 0 }));
  return {
    clients: (c.data ?? []) as Client[],
    projects: num(p.data as Project[], ["budget"]),
    tasks: num(t.data as Task[], ["weight"]),
    contracts: num(k.data as Contract[], ["total_amount", "deposit_amount"]).map((x) => ({ ...x, schedule: Array.isArray(x.schedule) ? x.schedule : [] })),
    quotes: num(qu.data as Quote[], ["tax_rate"]),
    invoices: allInv.filter((x) => x.status !== "cancelled"),
    cancelled: allInv.filter((x) => x.status === "cancelled"),
    reminders: (rem.data ?? []) as Reminder[],
    expenses: num(e.data as Expense[], ["amount"]),
    payments,
    recurring: num(rec.data as Recurring[], ["amount"]),
  };
}
