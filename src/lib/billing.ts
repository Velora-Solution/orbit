export type Payment = { id: string; invoice_id: string; amount: number; paid_on: string; method: string; reference: string | null; note: string | null };
export type Tranche = { label: string; amount: number; due_date: string | null };

export const PAYMENT_METHODS = [
  { value: "mvola", label: "MVola" },
  { value: "orange_money", label: "Orange Money" },
  { value: "airtel_money", label: "Airtel Money" },
  { value: "virement", label: "Virement bancaire" },
  { value: "especes", label: "Espèces" },
  { value: "cheque", label: "Chèque" },
  { value: "autre", label: "Autre" },
];
export const methodLabel = (m: string) => PAYMENT_METHODS.find((x) => x.value === m)?.label ?? m;

type ContractLike = { total_amount: number | string; deposit_amount: number | string; signed_date: string | null; start_date: string | null; delivery_date: string | null; schedule?: unknown };

/** Échéancier d’un contrat : celui saisi, sinon déduit de l’acompte (à la signature) et du solde (à la livraison). */
export function tranchesOf(c: ContractLike): Tranche[] {
  const raw = Array.isArray(c.schedule) ? (c.schedule as Partial<Tranche>[]) : [];
  const own = raw.filter((t) => Number(t.amount) > 0).map((t) => ({ label: String(t.label ?? "").trim() || "Paiement", amount: Number(t.amount), due_date: t.due_date || null }));
  if (own.length) return own;
  const total = Number(c.total_amount), dep = Number(c.deposit_amount);
  if (total <= 0) return [];
  if (dep <= 0 || dep >= total) return [{ label: "Paiement total", amount: total, due_date: c.delivery_date }];
  return [
    { label: "Acompte", amount: dep, due_date: c.signed_date ?? c.start_date },
    { label: "Solde", amount: total - dep, due_date: c.delivery_date },
  ];
}

/** Une facture « ouverte » attend encore un règlement (ni soldée, ni annulée). */
export const isOpen = (status: string) => status !== "paid" && status !== "cancelled";

export const sumBy = <T,>(a: T[], f: (x: T) => number) => a.reduce((s, x) => s + f(x), 0);

export function paidByInvoice(payments: { invoice_id: string; amount: number | string }[]) {
  const m = new Map<string, number>();
  for (const p of payments) m.set(p.invoice_id, (m.get(p.invoice_id) ?? 0) + Number(p.amount));
  return m;
}

export type InvoiceLite = { id: string; amount: number | string; contract_id: string | null; schedule_index: number | null; due_date: string | null; status: string };

/** Facture d’une tranche : celle rattachée par son index, sinon une ancienne facture (créée avant l’échéancier) de même nature. */
export function trancheInvoice<I extends InvoiceLite & { kind?: string }>(index: number, contractId: string, invoices: I[]): I | undefined {
  const own = invoices.filter((i) => i.contract_id === contractId && i.status !== "cancelled");
  const hit = own.find((i) => i.schedule_index === index);
  if (hit) return hit;
  const legacy = own.filter((i) => i.schedule_index === null || i.schedule_index === undefined);
  return legacy.find((i) => (index === 0 ? i.kind === "deposit" || i.kind === "full" : i.kind === "balance"));
}

/** Statut d’une tranche de contrat à partir des factures émises et des paiements reçus. */
export function trancheState<I extends InvoiceLite>(index: number, tr: Tranche, contractId: string, invoices: I[], paid: Map<string, number>) {
  const inv = trancheInvoice(index, contractId, invoices as (I & { kind?: string })[]);
  if (!inv) return { kind: "todo" as const, invoice: null as I | null, paid: 0, remaining: tr.amount };
  const p = paid.get(inv.id) ?? 0;
  const remaining = Math.max(0, Number(inv.amount) - p);
  return { kind: remaining <= 0.005 ? ("paid" as const) : p > 0 ? ("partial" as const) : ("invoiced" as const), invoice: inv, paid: p, remaining };
}
