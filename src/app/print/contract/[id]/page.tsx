import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSettings } from "@/lib/session";
import { PrintButton } from "@/components/PrintButton";
import { fmtDate, money } from "@/lib/format";

export default async function PrintContract({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await getSettings();
  const supabase = await createClient();
  const { data: c } = await supabase.from("contracts").select("*, clients(*), projects(name)").eq("id", id).maybeSingle();
  if (!c) notFound();
  const client = c.clients as { name: string; company: string | null; address: string | null; email: string | null } | null;
  const balance = Number(c.total_amount) - Number(c.deposit_amount);

  return (
    <div className="min-h-dvh bg-white p-6 text-black sm:p-12">
      <PrintButton />
      <div className="mx-auto max-w-3xl">
        <header className="flex flex-wrap items-start justify-between gap-4 border-b border-black/20 pb-6">
          <div>
            <h1 className="text-3xl font-semibold">SERVICE CONTRACT</h1>
            <p className="text-sm text-black/60">Ref. {c.reference || c.id.slice(0, 8).toUpperCase()}</p>
          </div>
          <div className="text-right text-sm">
            <div className="font-semibold">{s.businessName || s.name}</div>
            <div className="text-black/60">{s.businessAddress}</div>
            <div className="text-black/60">{s.businessContact}</div>
          </div>
        </header>

        <section className="mt-6 grid gap-6 sm:grid-cols-2 text-sm">
          <div><div className="text-xs uppercase text-black/50">Provider</div><div className="font-medium">{s.businessName || s.name}</div></div>
          <div>
            <div className="text-xs uppercase text-black/50">Client</div>
            <div className="font-medium">{client?.name}</div>
            <div className="text-black/60">{client?.company}</div>
            <div className="text-black/60">{client?.address}</div>
          </div>
        </section>

        <section className="mt-8">
          <h2 className="text-lg font-semibold">{c.title}</h2>
          {(c.projects as { name: string } | null)?.name && <p className="text-sm text-black/60">Project: {(c.projects as { name: string }).name}</p>}
          <table className="mt-4 w-full text-sm">
            <tbody className="divide-y divide-black/10">
              <tr><td className="py-2 text-black/60">Total amount</td><td className="py-2 text-right font-medium">{money(c.total_amount, s.currency)}</td></tr>
              <tr><td className="py-2 text-black/60">Deposit (acompte){c.deposit_paid ? " — received" : ""}</td><td className="py-2 text-right font-medium">{money(c.deposit_amount, s.currency)}</td></tr>
              <tr><td className="py-2 text-black/60">Balance on delivery</td><td className="py-2 text-right font-medium">{money(balance, s.currency)}</td></tr>
              <tr><td className="py-2 text-black/60">Start date</td><td className="py-2 text-right">{fmtDate(c.start_date)}</td></tr>
              <tr><td className="py-2 text-black/60">Delivery date</td><td className="py-2 text-right">{fmtDate(c.delivery_date)}</td></tr>
              <tr><td className="py-2 text-black/60">Signed on</td><td className="py-2 text-right">{fmtDate(c.signed_date)}</td></tr>
            </tbody>
          </table>
        </section>

        {c.terms && (
          <section className="mt-8">
            <h3 className="font-semibold">Terms &amp; conditions</h3>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-black/80">{c.terms}</p>
          </section>
        )}

        <section className="mt-16 grid grid-cols-2 gap-10 text-sm">
          <div><div className="h-16 border-b border-black/40" /><div className="mt-2 text-black/60">The provider</div></div>
          <div><div className="h-16 border-b border-black/40" /><div className="mt-2 text-black/60">The client</div></div>
        </section>
      </div>
    </div>
  );
}
