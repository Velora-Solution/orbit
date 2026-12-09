import Link from "next/link";
import { Check, Printer } from "lucide-react";
import { GenerateInvoice } from "./GenerateInvoice";
import { PaymentButton } from "./PaymentButton";
import { ProgressBar } from "./ui";
import { tranchesOf, trancheState, type InvoiceLite } from "@/lib/billing";
import { fmtDate, money, relativeDays, todayIso } from "@/lib/format";

type C = { id: string; total_amount: number | string; deposit_amount: number | string; signed_date: string | null; start_date: string | null; delivery_date: string | null; schedule?: unknown };

/** Échéancier d’un contrat : état de chaque tranche, progression des paiements et prochain paiement attendu. */
export function ContractPayments({ c, invoices, paid, currency }: { c: C; invoices: (InvoiceLite & { number: string })[]; paid: Map<string, number>; currency: string }) {
  const tranches = tranchesOf(c);
  const total = tranches.reduce((a, t) => a + t.amount, 0) || Number(c.total_amount);
  const states = tranches.map((t, i) => trancheState(i, t, c.id, invoices, paid));
  const received = states.reduce((a, s) => a + s.paid, 0);
  const nextIdx = states.findIndex((s) => s.kind !== "paid");
  const today = todayIso();
  const chip = (k: string) =>
    k === "paid" ? ["Payée", "bg-ok"] : k === "partial" ? ["Partielle", "bg-warn"] : k === "invoiced" ? ["Facturée", "bg-accent"] : ["À facturer", "bg-muted"];

  return (
    <div className="mt-4 space-y-3 text-sm">
      <div className="grid grid-cols-3 gap-2 text-xs text-muted">
        <div><div className="text-base text-white">{money(total, currency)}</div>total</div>
        <div><div className="text-base text-ok">{money(received, currency)}</div>reçu</div>
        <div><div className="text-base text-white">{fmtDate(c.delivery_date)}</div>livraison</div>
      </div>
      {total > 0 && <ProgressBar value={(received / total) * 100} height="h-1.5" />}
      {tranches.length === 0 ? (
        <p className="text-xs text-muted">Aucun montant défini. Modifiez le contrat pour ajouter un échéancier.</p>
      ) : (
        <ul className="space-y-2">
          {tranches.map((t, i) => {
            const st = states[i];
            const [label, dot] = chip(st.kind);
            const late = st.kind !== "paid" && t.due_date && t.due_date < today;
            return (
              <li key={i} className={`inner flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 ${i === nextIdx ? "ring-1 ring-accent/60" : ""}`}>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 font-medium">
                    {st.kind === "paid" && <Check size={14} className="text-ok" />}
                    <span className="truncate">{t.label}</span>
                    {i === nextIdx && <span className="rounded-full bg-accent px-2 py-0.5 text-[12px] font-semibold text-black">Prochain paiement</span>}
                  </div>
                  <div className={`text-xs ${late ? "text-bad" : "text-muted"}`}>
                    {money(t.amount, currency)}
                    {st.kind === "partial" && ` · reste ${money(st.remaining, currency)}`}
                    {t.due_date && ` · ${fmtDate(t.due_date)}${st.kind !== "paid" ? ` (${relativeDays(t.due_date)})` : ""}`}
                    {st.invoice && ` · ${st.invoice.number}`}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.07] px-2.5 py-1 text-[12px] font-medium"><span className={`h-1.5 w-1.5 rounded-full ${dot}`} />{label}</span>
                  {st.kind === "todo" && <GenerateInvoice contractId={c.id} index={i} label="Facturer" />}
                  {st.invoice && st.kind !== "paid" && <PaymentButton invoiceId={st.invoice.id} number={st.invoice.number} total={Number(st.invoice.amount)} remaining={st.remaining} currency={currency} />}
                  {st.invoice && <Link href={`/print/invoice/${st.invoice.id}`} className="pill grid h-8 w-8 place-items-center text-muted hover:bg-white/10 hover:text-white" aria-label="Facture PDF" title="Facture PDF"><Printer size={14} /></Link>}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
