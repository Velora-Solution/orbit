import Link from "next/link";
import { Download } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getRefOptions, getSettings } from "@/lib/session";
import { EntityForm } from "@/components/EntityForm";
import { MarkPaid } from "@/components/MarkPaid";
import { Empty, PageHeader, Stat, StatusBadge } from "@/components/ui";
import { fmtDate, money, todayIso } from "@/lib/format";

export default async function FinancesPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab = "invoices" } = await searchParams;
  const s = await getSettings();
  const supabase = await createClient();
  const refs = await getRefOptions();
  const [inv, exp] = await Promise.all([
    supabase.from("invoices").select("*, clients(name), projects(name)").order("created_at", { ascending: false }),
    supabase.from("expenses").select("*, projects(name)").order("spent_on", { ascending: false }),
  ]);
  const invoices = inv.data ?? [];
  const expenses = exp.data ?? [];
  const year = String(new Date().getFullYear());
  const today = todayIso();

  const revenue = invoices.filter((i) => i.status === "paid" && (i.paid_at ?? "").startsWith(year)).reduce((a, i) => a + Number(i.amount), 0);
  const outstanding = invoices.filter((i) => i.status !== "paid").reduce((a, i) => a + Number(i.amount), 0);
  const spent = expenses.filter((e) => e.spent_on.startsWith(year)).reduce((a, e) => a + Number(e.amount), 0);
  const isExp = tab === "expenses";

  return (
    <>
      <PageHeader
        title="Finances"
        subtitle={`Revenue, expenses and invoices (${year}).`}
        actions={
          <>
            <a href={`/api/export?entity=${isExp ? "expenses" : "invoices"}`} className="btn"><Download size={15} /> Export CSV</a>
            <EntityForm entity={isExp ? "expenses" : "invoices"} refs={refs} />
          </>
        }
      />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Revenue (paid)" value={money(revenue, s.currency)} />
        <Stat label="Outstanding" value={money(outstanding, s.currency)} />
        <Stat label="Expenses" value={money(spent, s.currency)} />
        <Stat label="Net result" value={<span className={revenue - spent < 0 ? "text-bad" : "text-ok"}>{money(revenue - spent, s.currency)}</span>} />
      </div>
      <div className="pill mb-4 inline-flex p-1 text-sm">
        {[["invoices", "Invoices"], ["expenses", "Expenses"]].map(([k, l]) => (
          <Link key={k} href={`/finances?tab=${k}`} className={`rounded-full px-5 py-2 ${(k === "expenses") === isExp ? "bg-white font-medium text-black" : "text-muted"}`}>{l}</Link>
        ))}
      </div>

      <div className="card overflow-hidden p-2 sm:p-3">
        {(isExp ? expenses : invoices).length === 0 ? (
          <Empty>Nothing recorded yet.</Empty>
        ) : (
          <div className="overflow-x-auto scroll-thin">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="text-xs text-muted">
                {isExp ? (
                  <tr><th className="p-3">Date</th><th>Description</th><th>Category</th><th>Project</th><th className="text-right">Amount</th><th /></tr>
                ) : (
                  <tr><th className="p-3">Number</th><th>Client</th><th>Due</th><th>Status</th><th className="text-right">Amount</th><th /></tr>
                )}
              </thead>
              <tbody className="divide-y divide-line">
                {isExp
                  ? expenses.map((e) => (
                      <tr key={e.id}>
                        <td className="p-3 text-muted">{fmtDate(e.spent_on)}</td>
                        <td>{e.description}{e.vendor && <span className="text-muted"> · {e.vendor}</span>}</td>
                        <td>{e.category}</td>
                        <td className="text-muted">{(e.projects as { name: string } | null)?.name ?? "—"}</td>
                        <td className="text-right font-medium">{money(e.amount, s.currency)}</td>
                        <td className="p-3 text-right"><EntityForm entity="expenses" record={e} refs={refs} variant="icon" /></td>
                      </tr>
                    ))
                  : invoices.map((i) => (
                      <tr key={i.id}>
                        <td className="p-3">{i.number}<span className="block text-xs capitalize text-muted">{i.kind}</span></td>
                        <td>{(i.clients as { name: string } | null)?.name ?? "—"}<span className="block text-xs text-muted">{(i.projects as { name: string } | null)?.name}</span></td>
                        <td className={i.status !== "paid" && i.due_date && i.due_date < today ? "text-bad" : "text-muted"}>{fmtDate(i.due_date)}</td>
                        <td><StatusBadge status={i.status} /></td>
                        <td className="text-right font-medium">{money(i.amount, s.currency)}</td>
                        <td className="p-3"><div className="flex items-center justify-end gap-2">{i.status !== "paid" && <MarkPaid id={i.id} />}<EntityForm entity="invoices" record={i} refs={refs} variant="icon" /></div></td>
                      </tr>
                    ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
