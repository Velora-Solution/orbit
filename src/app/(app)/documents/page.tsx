import { DeleteButton } from "@/components/DeleteButton";
import Link from "next/link";
import { Printer } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getRefOptions, getSettings } from "@/lib/session";
import { EntityForm } from "@/components/EntityForm";
import { ContractPayments } from "@/components/ContractPayments";
import { paidByInvoice, type InvoiceLite } from "@/lib/billing";
import { GenerateInvoice } from "@/components/GenerateInvoice";
import { Empty, PageHeader, StatusBadge, TabBar } from "@/components/ui";
import { daysAgo, fmtDate, money, todayIso } from "@/lib/format";
import { quoteTotals, type LineItem } from "@/lib/entities";

export default async function DocumentsPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab = "contracts" } = await searchParams;
  const s = await getSettings();
  const supabase = await createClient();
  const isQ = tab === "quotes";
  const [refs, { data: invs }, { data: pays }, { data }] = await Promise.all([
    getRefOptions(),
    supabase.from("invoices").select("id,number,amount,contract_id,schedule_index,due_date,status,kind"),
    supabase.from("payments").select("invoice_id,amount"),
    isQ
      ? supabase.from("quotes").select("*, clients(name), projects(name)").order("created_at", { ascending: false })
      : supabase.from("contracts").select("*, clients(name), projects(name)").order("created_at", { ascending: false }),
  ]);
  const paid = paidByInvoice((pays ?? []) as { invoice_id: string; amount: number }[]);
  const invoices = (invs ?? []) as InvoiceLite[] & { number: string }[];

  return (
    <>
      <PageHeader
        title="Contrats et devis"
        subtitle="Contrats avec acompte et dates de livraison, et devis proforma."
        actions={<EntityForm entity={isQ ? "quotes" : "contracts"} refs={refs} defaults={isQ ? { tax_rate: s.defaultTax, issue_date: todayIso(), valid_until: daysAgo(-30) } : { signed_date: todayIso() }} />}
      />
      <TabBar base="/documents" current={isQ ? "quotes" : "contracts"} tabs={[["contracts", "Contrats"], ["quotes", "Devis"]]} />
      {(data ?? []).length === 0 ? (
        <Empty>Rien pour le moment.</Empty>
      ) : (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2">
          {(data ?? []).map((d) => {
            const rel = (d.clients as { name: string } | null)?.name;
            const proj = (d.projects as { name: string } | null)?.name;
            return (
              <div key={d.id} className="card p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="truncate text-lg font-medium">{isQ ? d.number : d.title}</h3>
                    <p className="truncate text-sm text-muted">{[rel, proj].filter(Boolean).join(" · ") || "—"}</p>
                  </div>
                  <StatusBadge status={d.status} />
                </div>
                {isQ ? (
                  <div className="mt-4 text-sm">
                    {d.description && <p className="mb-3 line-clamp-3 whitespace-pre-line text-muted">{d.description}</p>}
                    <div className="text-2xl font-medium">{money(quoteTotals(d.items as LineItem[], d.tax_rate).total, s.currency)}</div>
                    <div className="text-xs text-muted">Émis le {fmtDate(d.issue_date)} · valable jusqu’au {fmtDate(d.valid_until)}</div>
                  </div>
                ) : (
                  <>
                    {d.description && <p className="mt-3 line-clamp-3 whitespace-pre-line text-sm text-muted">{d.description}</p>}
                    <ContractPayments c={d} invoices={invoices as unknown as (InvoiceLite & { number: string })[]} paid={paid} currency={s.currency} />
                  </>
                )}
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <EntityForm entity={isQ ? "quotes" : "contracts"} record={d} refs={refs} variant="ghost" />
                  <DeleteButton entity={isQ ? "quotes" : "contracts"} id={d.id} what={isQ ? `le devis ${d.number}` : `le contrat ${d.title}`} />
                  <Link href={`/print/${isQ ? "quote" : "contract"}/${d.id}`} className="btn"><Printer size={15} /> PDF</Link>
                  {isQ ? (
                    <GenerateInvoice quoteId={d.id} />
                  ) : (
                    null
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
