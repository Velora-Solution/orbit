import { DeleteButton } from "@/components/DeleteButton";
import { RefundButton } from "@/components/RefundButton";
import { CancelInvoice } from "@/components/CancelInvoice";
import Link from "next/link";
import { Download, Printer, Receipt, Repeat } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getRefOptions, getSettings } from "@/lib/session";
import { CategoryManager } from "@/components/CategoryManager";
import { EntityForm } from "@/components/EntityForm";
import { PaymentButton } from "@/components/PaymentButton";
import { paidByInvoice, isOpen } from "@/lib/billing";
import { Card, Empty, PageHeader, Stat, StatusBadge, TabBar } from "@/components/ui";
import { daysAgo, fmtDate, money, todayIso } from "@/lib/format";
import { monthlyEquivalent, nextDue } from "@/lib/recurring";
import { tr } from "@/lib/i18n";

export default async function FinancesPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab = "invoices" } = await searchParams;
  const s = await getSettings();
  const supabase = await createClient();
  const [refs, inv, exp, rec, pay] = await Promise.all([
    getRefOptions(),
    supabase.from("invoices").select("*, clients(name), projects(name)").order("created_at", { ascending: false }),
    supabase.from("expenses").select("*, projects(name)").order("spent_on", { ascending: false }),
    supabase.from("recurring_charges").select("*, projects(name)").order("created_at", { ascending: false }),
    supabase.from("payments").select("invoice_id,amount,paid_on"),
  ]);
  const paidMap = paidByInvoice((pay.data ?? []) as { invoice_id: string; amount: number }[]);
  const recurring = rec.data ?? [];
  const monthlyTotal = recurring.filter((r) => r.active).reduce((a, r) => a + monthlyEquivalent(Number(r.amount), r.frequency), 0);
  const invoices = inv.data ?? [];
  const expenses = exp.data ?? [];
  const year = String(new Date().getFullYear());
  const today = todayIso();

  const revenue = (pay.data ?? []).filter((p) => String(p.paid_on).startsWith(year)).reduce((a, p) => a + Number(p.amount), 0);
  const outstanding = invoices.filter((i) => isOpen(i.status)).reduce((a, i) => a + Math.max(0, Number(i.amount) - (paidMap.get(i.id) ?? 0)), 0);
  const spent = expenses.filter((e) => e.spent_on.startsWith(year)).reduce((a, e) => a + Number(e.amount), 0);
  const isExp = tab === "expenses";
  const isRec = tab === "recurring";
  const isCat = tab === "categories";
  const catRows = (refs.categories ?? []).map((name) => {
    const ex = expenses.filter((e) => e.category === name);
    const ch = recurring.filter((r) => r.category === name);
    return { name, expenses: ex.length, charges: ch.length, total: money(ex.reduce((a, e) => a + Number(e.amount), 0), s.currency) };
  });

  return (
    <>
      <PageHeader
        title="Finances"
        subtitle={`Chiffre d’affaires, dépenses et factures (${year}).`}
        actions={
          <>
            <Link href="/billing" className="btn"><Receipt size={15} /> Facturation</Link>
            {!isCat && <a href={`/api/export?entity=${isRec ? "recurring_charges" : isExp ? "expenses" : "invoices"}`} className="btn"><Download size={15} /> Exporter en CSV</a>}
            {!isCat && <EntityForm entity={isRec ? "recurring_charges" : isExp ? "expenses" : "invoices"} refs={refs} defaults={isRec ? { start_date: today } : isExp ? {} : { issue_date: today, due_date: daysAgo(-s.paymentDays), tax_rate: s.defaultTax }} />}
          </>
        }
      />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Encaissé (payé)" value={money(revenue, s.currency)} />
        <Stat label="Reste à encaisser" value={money(outstanding, s.currency)} />
        <Stat label="Dépenses" value={money(spent, s.currency)} hint={monthlyTotal > 0 ? `dont ${money(monthlyTotal, s.currency)} / mois de charges fixes` : undefined} />
        <Stat label="Résultat net" value={<span className={revenue - spent < 0 ? "text-bad" : "text-ok"}>{money(revenue - spent, s.currency)}</span>} />
      </div>
      <TabBar base="/finances" current={isCat ? "categories" : isRec ? "recurring" : isExp ? "expenses" : "invoices"} tabs={[["invoices", "Factures"], ["expenses", "Dépenses"], ["recurring", "Charges récurrentes"], ["categories", "Catégories"]]} />

      {isCat ? (
        <Card title="Catégories de dépenses et de charges">
          <p className="mb-3 text-sm text-muted">Renommez une catégorie pour la mettre à jour partout, ou supprimez-la : ses dépenses sont alors reclassées dans la catégorie de votre choix. Pour en créer une, choisissez « ＋ Nouvelle catégorie… » en saisissant une dépense.</p>
          <CategoryManager rows={catRows} all={refs.categories ?? []} />
        </Card>
      ) : isRec ? (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-3 md:grid-cols-2">
          {recurring.length === 0 && <div className="md:col-span-2"><Empty>Aucune charge récurrente. Ajoutez vos abonnements, loyers, salaires ou licences : une dépense est créée automatiquement à chaque échéance.</Empty></div>}
          {recurring.map((r) => {
            const next = nextDue(r.start_date, r.frequency, r.last_generated);
            return (
              <div key={r.id} className={`card p-5 ${r.active ? "" : "opacity-60"}`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="truncate text-lg font-medium">{r.description}</h3>
                    <p className="truncate text-sm text-muted">{[r.category, r.vendor, (r.projects as { name: string } | null)?.name].filter(Boolean).join(" · ")}</p>
                  </div>
                  <span className="inline-flex items-center gap-2 rounded-full bg-white/[0.07] px-3 py-1 text-xs font-medium"><Repeat size={12} />{tr(r.frequency)}</span>
                </div>
                <div className="mt-4 flex items-end justify-between gap-3">
                  <div>
                    <div className="text-2xl font-medium">{money(r.amount, s.currency)}</div>
                    <div className="text-xs text-muted">{!r.active ? "En pause" : next && (!r.end_date || next <= r.end_date) ? `Prochaine échéance : ${fmtDate(next)}` : "Terminée"}</div>
                  </div>
                  <EntityForm entity="recurring_charges" record={r} refs={refs} variant="icon" />
                </div>
              </div>
            );
          })}
        </div>
      ) : (
      <div className="card overflow-hidden p-2 sm:p-3">
        {(isExp ? expenses : invoices).length === 0 ? (
          <Empty>Rien d’enregistré pour le moment.</Empty>
        ) : (
          <>
          <ul className="divide-y divide-line md:hidden">
            {isExp
              ? expenses.map((e) => (
                  <li key={e.id} className="p-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="truncate font-medium">{e.description}</div>
                        <div className="mt-0.5 text-xs text-muted">{fmtDate(e.spent_on)} · {e.category}{(e.projects as { name: string } | null)?.name ? ` · ${(e.projects as { name: string }).name}` : ""}</div>
                      </div>
                      <div className="shrink-0 font-medium">{money(e.amount, s.currency)}</div>
                    </div>
                    <div className="mt-2 flex items-center justify-end gap-2"><EntityForm entity="expenses" record={e} refs={refs} variant="icon" /><DeleteButton entity="expenses" id={e.id} what="cette dépense" /></div>
                  </li>
                ))
              : invoices.map((i) => {
                  const paid = paidMap.get(i.id) ?? 0;
                  const remaining = Math.max(0, Number(i.amount) - paid);
                  return (
                    <li key={i.id} className="p-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="font-medium">{i.number} <span className="text-xs font-normal text-muted">· {tr(i.kind)}</span></div>
                          <div className="truncate text-sm text-muted">{(i.clients as { name: string } | null)?.name ?? "—"}</div>
                        </div>
                        <StatusBadge status={i.status} />
                      </div>
                      <div className="mt-2 flex items-end justify-between gap-3 text-sm">
                        <div className={isOpen(i.status) && i.due_date && i.due_date < today ? "text-bad" : "text-muted"}>Échéance {fmtDate(i.due_date)}</div>
                        <div className="text-right"><div className="font-medium">{money(i.amount, s.currency)}</div>{isOpen(i.status) && remaining > 0.005 && paid > 0.005 && <div className="text-xs text-muted">reste {money(remaining, s.currency)}</div>}</div>
                      </div>
                      <div className="mt-2 flex flex-wrap items-center justify-end gap-2">{isOpen(i.status) && <PaymentButton invoiceId={i.id} number={i.number} total={Number(i.amount)} remaining={remaining} currency={s.currency} />}<Link href={`/print/invoice/${i.id}`} className="pill grid h-8 w-8 place-items-center text-muted hover:bg-white/10 hover:text-white" title="Aperçu / PDF" aria-label="Aperçu PDF"><Printer size={14} /></Link>{paid > 0.005 && i.status !== "cancelled" && <RefundButton invoiceId={i.id} number={i.number} received={paid} currency={s.currency} />}<EntityForm entity="invoices" record={i} refs={refs} variant="icon" /><CancelInvoice invoiceId={i.id} number={i.number} received={Math.max(0, paid)} currency={s.currency} cancelled={i.status === "cancelled"} /></div>
                    </li>
                  );
                })}
          </ul>
          <div className="hidden overflow-x-auto scroll-thin md:block">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="text-xs text-muted">
                {isExp ? (
                  <tr><th className="p-3">Date</th><th>Description</th><th>Catégorie</th><th>Projet</th><th className="text-right">Montant</th><th><span className="sr-only">Actions</span></th></tr>
                ) : (
                  <tr><th className="p-3">Numéro</th><th>Client</th><th>Échéance</th><th>Statut</th><th className="text-right">Montant</th><th className="text-right">Reste</th><th><span className="sr-only">Actions</span></th></tr>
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
                        <td className="p-3"><div className="flex items-center justify-end gap-2"><EntityForm entity="expenses" record={e} refs={refs} variant="icon" /><DeleteButton entity="expenses" id={e.id} what="cette dépense" /></div></td>
                      </tr>
                    ))
                  : invoices.map((i) => (
                      <tr key={i.id}>
                        <td className="p-3">{i.number}<span className="block text-xs text-muted">{tr(i.kind)}</span></td>
                        <td>{(i.clients as { name: string } | null)?.name ?? "—"}<span className="block text-xs text-muted">{(i.projects as { name: string } | null)?.name}</span></td>
                        <td className={isOpen(i.status) && i.due_date && i.due_date < today ? "text-bad" : "text-muted"}>{fmtDate(i.due_date)}</td>
                        <td><StatusBadge status={i.status} /></td>
                        <td className="text-right font-medium">{money(i.amount, s.currency)}</td>
                        <td className={`text-right ${isOpen(i.status) ? "font-medium" : "text-muted"}`}>{money(isOpen(i.status) ? Math.max(0, Number(i.amount) - (paidMap.get(i.id) ?? 0)) : 0, s.currency)}</td>
                        <td className="p-3"><div className="flex items-center justify-end gap-2">{isOpen(i.status) && <PaymentButton invoiceId={i.id} number={i.number} total={Number(i.amount)} remaining={Math.max(0, Number(i.amount) - (paidMap.get(i.id) ?? 0))} currency={s.currency} />}<Link href={`/print/invoice/${i.id}`} className="pill grid h-8 w-8 place-items-center text-muted hover:bg-white/10 hover:text-white" title="Aperçu / PDF" aria-label="Aperçu PDF"><Printer size={14} /></Link>{(paidMap.get(i.id) ?? 0) > 0.005 && i.status !== "cancelled" && <RefundButton invoiceId={i.id} number={i.number} received={paidMap.get(i.id) ?? 0} currency={s.currency} />}<EntityForm entity="invoices" record={i} refs={refs} variant="icon" /><CancelInvoice invoiceId={i.id} number={i.number} received={Math.max(0, paidMap.get(i.id) ?? 0)} currency={s.currency} cancelled={i.status === "cancelled"} /></div></td>
                      </tr>
                    ))}
              </tbody>
            </table>
          </div>
          </>
        )}
      </div>
      )}
    </>
  );
}

