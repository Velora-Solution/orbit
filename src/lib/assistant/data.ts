import type { SupabaseClient } from "@supabase/supabase-js";

export type Client = { id: string; name: string; company: string | null; email: string | null; phone: string | null; address: string | null; notes: string | null };
export type Project = { id: string; client_id: string | null; name: string; description: string | null; status: string; start_date: string | null; deadline: string | null; budget: number };
export type Task = { id: string; project_id: string; title: string; status: string; priority: string; due_date: string | null; weight: number };
export type Contract = { id: string; client_id: string | null; project_id: string | null; title: string; reference: string | null; total_amount: number; deposit_amount: number; deposit_paid: boolean; signed_date: string | null; start_date: string | null; delivery_date: string | null; status: string };
export type QuoteItem = { description: string; qty: number; price: number };
export type Quote = { id: string; client_id: string | null; project_id: string | null; number: string; issue_date: string; valid_until: string | null; status: string; tax_rate: number; items: QuoteItem[] };
export type Invoice = { id: string; client_id: string | null; project_id: string | null; contract_id: string | null; number: string; kind: string; amount: number; due_date: string | null; status: string; paid_at: string | null };
export type Expense = { id: string; project_id: string | null; category: string; description: string | null; vendor: string | null; amount: number; spent_on: string };

export type Data = {
  clients: Client[];
  projects: Project[];
  tasks: Task[];
  contracts: Contract[];
  quotes: Quote[];
  invoices: Invoice[];
  expenses: Expense[];
};

const num = <T extends Record<string, unknown>>(rows: T[] | null, keys: string[]): T[] =>
  (rows ?? []).map((r) => {
    const c: Record<string, unknown> = { ...r };
    for (const k of keys) c[k] = Number(c[k] ?? 0);
    return c as T;
  });

export async function loadAll(supabase: SupabaseClient): Promise<Data> {
  const q = (t: string) => supabase.from(t).select("*").limit(5000);
  const [c, p, t, k, qu, i, e] = await Promise.all([q("clients"), q("projects"), q("tasks"), q("contracts"), q("quotes"), q("invoices"), q("expenses")]);
  return {
    clients: (c.data ?? []) as Client[],
    projects: num(p.data as Project[], ["budget"]),
    tasks: num(t.data as Task[], ["weight"]),
    contracts: num(k.data as Contract[], ["total_amount", "deposit_amount"]),
    quotes: num(qu.data as Quote[], ["tax_rate"]),
    invoices: num(i.data as Invoice[], ["amount"]),
    expenses: num(e.data as Expense[], ["amount"]),
  };
}
