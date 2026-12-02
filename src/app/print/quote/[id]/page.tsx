import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSettings } from "@/lib/session";
import { PrintButton } from "@/components/PrintButton";
import { fmtDate, money } from "@/lib/format";
import { quoteTotals, type LineItem } from "@/lib/entities";

export default async function PrintQuote({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await getSettings();
  const supabase = await createClient();
  const { data: q } = await supabase.from("quotes").select("*, clients(*), projects(name)").eq("id", id).maybeSingle();
  if (!q) notFound();
  const client = q.clients as { name: string; company: string | null; address: string | null } | null;
  const items = (q.items ?? []) as LineItem[];
  const t = quoteTotals(items, q.tax_rate);

  return (
    <div className="min-h-dvh bg-white p-6 text-black sm:p-12">
      <PrintButton />
      <div className="mx-auto max-w-3xl">
        <header className="flex flex-wrap items-start justify-between gap-4 border-b border-black/20 pb-6">
          <div>
            <h1 className="text-3xl font-semibold">DEVIS PROFORMA</h1>
            <p className="text-sm text-black/60">N° {q.number} · émis le {fmtDate(q.issue_date)} · valable jusqu’au {fmtDate(q.valid_until)}</p>
          </div>
          <div className="text-right text-sm">
            <div className="font-semibold">{s.businessName || s.name}</div>
            <div className="text-black/60">{s.businessAddress}</div>
            <div className="text-black/60">{s.businessContact}</div>
          </div>
        </header>
        <section className="mt-6 text-sm">
          <div className="text-xs uppercase text-black/50">Destinataire</div>
          <div className="font-medium">{client?.name}</div>
          <div className="text-black/60">{client?.company}</div>
          <div className="text-black/60">{client?.address}</div>
        </section>
        <table className="mt-8 w-full text-sm">
          <thead><tr className="border-b border-black/30 text-left text-xs uppercase text-black/50"><th className="py-2">Désignation</th><th className="text-right">Qté</th><th className="text-right">Prix unitaire</th><th className="text-right">Total</th></tr></thead>
          <tbody className="divide-y divide-black/10">
            {items.map((i, k) => (
              <tr key={k}><td className="py-2">{i.description}</td><td className="text-right">{i.qty}</td><td className="text-right">{money(i.price, s.currency)}</td><td className="text-right">{money(i.qty * i.price, s.currency)}</td></tr>
            ))}
          </tbody>
        </table>
        <div className="ml-auto mt-6 w-64 space-y-1 text-sm">
          <div className="flex justify-between"><span className="text-black/60">Sous-total</span><span>{money(t.subtotal, s.currency)}</span></div>
          <div className="flex justify-between"><span className="text-black/60">TVA ({q.tax_rate} %)</span><span>{money(t.tax, s.currency)}</span></div>
          <div className="flex justify-between border-t border-black/30 pt-2 text-base font-semibold"><span>Total</span><span>{money(t.total, s.currency)}</span></div>
        </div>
        {q.notes && <p className="mt-10 whitespace-pre-wrap text-sm text-black/70">{q.notes}</p>}
      </div>
    </div>
  );
}
