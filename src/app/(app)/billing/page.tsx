import Link from "next/link";
import { Download, Printer } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getSettings } from "@/lib/session";
import { loadAll } from "@/lib/assistant/data";
import * as A from "@/lib/assistant/analysis";
import { Card, Empty, PageHeader, Stat, StatusBadge } from "@/components/ui";
import { ContractPayments } from "@/components/ContractPayments";
import { DeletePayment } from "@/components/DeletePayment";
import { GenerateInvoice } from "@/components/GenerateInvoice";
import { PaymentButton } from "@/components/PaymentButton";
import { RefundButton } from "@/components/RefundButton";
import { CancelInvoice } from "@/components/CancelInvoice";
import { RelanceCard } from "@/components/RelanceCard";
import { relanceMessage, stepLabel, waNumber } from "@/lib/relances";
import { methodLabel, paidByInvoice, tranchesOf, trancheState, isOpen } from "@/lib/billing";
import { fmtDate, money, relativeDays, short, todayIso } from "@/lib/format";
import { MONTHS_SHORT, tr } from "@/lib/i18n";
import { monthlyEquivalent, nextDue } from "@/lib/recurring";

const TABS = [["overview", "Vue d’ensemble"], ["invoices", "Historique des factures"], ["payments", "Paiements reçus"], ["clients", "Par client"], ["relances", "Relances"], ["recap", "Récapitulatif mensuel"]] as const;
const FILTERS = [["all", "Toutes"], ["open", "À encaisser"], ["late", "En retard"], ["partial", "Partielles"], ["paid", "Payées"], ["cancelled", "Annulées"]] as const;

export default async function BillingPage({ searchParams }: { searchParams: Promise<{ tab?: string; f?: string }> }) {
  const { tab = "overview", f = "all" } = await searchParams;
  const s = await getSettings();
  const supabase = await createClient();
  const d = await loadAll(supabase);
  const c: A.Ctx = { data: d, currency: s.currency, today: new Date(), name: s.name };
  const today = todayIso();
  const year = today.slice(0, 4);
  const cur = s.currency;
  const paidMap = paidByInvoice(d.payments);
  const rem = (i: { id: string; amount: number; status?: string }) => (i.status === "cancelled" ? 0 : Math.max(0, i.amount - (paidMap.get(i.id) ?? 0)));
  const cname = (id: string | null) => d.clients.find((x) => x.id === id)?.name ?? "—";
  const invById = new Map([...d.invoices, ...d.cancelled].map((i) => [i.id, i]));

  const invoicedYear = d.invoices.filter((i) => (i.issue_date ?? "").startsWith(year)).reduce((a, i) => a + i.amount, 0);
  const receivedYear = d.payments.filter((p) => p.paid_on.startsWith(year)).reduce((a, p) => a + p.amount, 0);
  const open = d.invoices.filter((i) => isOpen(i.status));
  const toCollect = open.reduce((a, i) => a + rem(i), 0);
  const late = open.filter((i) => i.due_date && i.due_date < today);
  const lateTotal = late.reduce((a, i) => a + rem(i), 0);
  const expensesYear = d.expenses.filter((e) => e.spent_on.startsWith(year)).reduce((a, e) => a + e.amount, 0);
  const netYear = receivedYear - expensesYear;
  const monthKey = today.slice(0, 7);
  const monthEnd = `${monthKey}-31`;
  const receivedMonth = d.payments.filter((p) => p.paid_on.startsWith(monthKey)).reduce((a, p) => a + p.amount, 0);
  const spentMonth = d.expenses.filter((e) => e.spent_on.startsWith(monthKey)).reduce((a, e) => a + e.amount, 0);
  const activeRec = d.recurring.filter((r) => r.active);
  const recMonthly = activeRec.reduce((a, r) => a + monthlyEquivalent(r.amount, r.frequency), 0);
  const recUpcoming = activeRec
    .map((r) => ({ r, due: nextDue(r.start_date, r.frequency, r.last_generated) }))
    .filter((x) => x.due && x.due <= monthEnd && (!x.r.end_date || x.due <= x.r.end_date))
    .sort((a, b) => (a.due ?? "").localeCompare(b.due ?? ""));
  const recUpcomingTotal = recUpcoming.reduce((a, x) => a + x.r.amount, 0);
  const expected = A.expectedPayments(c);
  const expectedMonth = expected.filter((e) => e.kind === "facture" && (!e.date || e.date <= monthEnd)).reduce((a, e) => a + e.amount, 0);
  const forecast = receivedMonth + expectedMonth - spentMonth - recUpcomingTotal;
  const toInvoice = expected.filter((e) => e.kind === "tranche").reduce((a, e) => a + e.amount, 0);

  const soon = new Date(); soon.setDate(soon.getDate() + 30);
  const soonIso = `${soon.getFullYear()}-${String(soon.getMonth() + 1).padStart(2, "0")}-${String(soon.getDate()).padStart(2, "0")}`;
  const groups: [string, string, typeof expected][] = [
    ["En retard", "text-bad", expected.filter((e) => e.late)],
    ["Dans les 30 prochains jours", "text-warn", expected.filter((e) => !e.late && e.date && e.date <= soonIso)],
    ["Plus tard", "text-accent", expected.filter((e) => !e.late && e.date && e.date > soonIso)],
    ["Sans date d’échéance", "text-muted", expected.filter((e) => !e.date)],
  ];

  // Récapitulatif mensuel (12 derniers mois)
  const months: { key: string; label: string; invoiced: number; received: number; spent: number }[] = [];
  for (let k = 11; k >= 0; k--) {
    const dt = new Date(new Date().getFullYear(), new Date().getMonth() - k, 1);
    const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`;
    months.push({
      key,
      label: `${MONTHS_SHORT[dt.getMonth()]} ${String(dt.getFullYear()).slice(2)}`,
      invoiced: d.invoices.filter((i) => (i.issue_date ?? "").startsWith(key)).reduce((a, i) => a + i.amount, 0),
      received: d.payments.filter((p) => p.paid_on.startsWith(key)).reduce((a, p) => a + p.amount, 0),
      spent: d.expenses.filter((e) => e.spent_on.startsWith(key)).reduce((a, e) => a + e.amount, 0),
    });
  }
  const maxM = Math.max(1, ...months.flatMap((m) => [m.invoiced, m.received]));

  const activeContracts = d.contracts.filter((k) => k.status !== "cancelled" && tranchesOf(k).length > 0);
  const contractRows = activeContracts.map((k) => {
    const tr_ = tranchesOf(k);
    const done = tr_.every((t, i) => trancheState(i, t, k.id, d.invoices, paidMap).kind === "paid");
    return { k, done };
  });
  const invLite = d.invoices.map((i) => ({ id: i.id, number: i.number, amount: i.amount, contract_id: i.contract_id, schedule_index: i.schedule_index, due_date: i.due_date, status: i.status, kind: i.kind }));

  let list = [...d.invoices, ...(f === "all" || f === "cancelled" ? d.cancelled : [])].sort((a, b) => (b.issue_date ?? "").localeCompare(a.issue_date ?? ""));
  if (f === "open") list = list.filter((i) => isOpen(i.status));
  if (f === "late") list = list.filter((i) => isOpen(i.status) && i.due_date && i.due_date < today);
  if (f === "partial") list = list.filter((i) => i.status === "partial");
  if (f === "paid") list = list.filter((i) => i.status === "paid");
  if (f === "cancelled") list = list.filter((i) => i.status === "cancelled");

  const byClient = d.clients
    .map((cl) => {
      const inv = d.invoices.filter((i) => i.client_id === cl.id);
      const billed = inv.reduce((a, i) => a + i.amount, 0);
      const got = inv.reduce((a, i) => a + (paidMap.get(i.id) ?? 0), 0);
      const lt = inv.filter((i) => isOpen(i.status) && i.due_date && i.due_date < today).reduce((a, i) => a + rem(i), 0);
      return { cl, billed, got, left: billed - got, late: lt, n: inv.length };
    })
    .filter((r) => r.n > 0)
    .sort((a, b) => b.left - a.left);

  const pendingRel = d.reminders.filter((r) => !r.sent_at && !r.dismissed_at);
  const doneRel = d.reminders.filter((r) => r.sent_at).sort((a, b) => (b.sent_at ?? "").localeCompare(a.sent_at ?? ""));
  const relInfo = (r: (typeof d.reminders)[number]) => {
    const inv = invById.get(r.invoice_id);
    const cl = d.clients.find((x) => x.id === inv?.client_id);
    if (!inv) return null;
    const msg = relanceMessage({ step: r.step, offset: r.offset_days, client: cl?.name ?? "", number: inv.number, remaining: rem(inv), total: inv.amount, dueDate: inv.due_date, currency: cur, sender: s.name, business: s.businessName, payment: s.businessBank });
    return { inv, cl, ...msg };
  };
  const payments = [...d.payments].sort((a, b) => b.paid_on.localeCompare(a.paid_on));

  return (
    <>
      <PageHeader
        title="Facturation"
        subtitle="Historique des factures, paiements reçus et récapitulatif de tout ce qu’il reste à encaisser."
        actions={
          <>
            <a href="/api/export?entity=payments" className="btn"><Download size={15} /> Paiements (CSV)</a>
            <a href="/api/export?entity=invoices" className="btn"><Download size={15} /> Factures (CSV)</a>
          </>
        }
      />
      <div className="scroll-thin mb-4 flex max-w-full overflow-x-auto">
        <div className="pill inline-flex shrink-0 p-1 text-sm">
          {TABS.map(([k, l]) => (
            <Link key={k} href={`/billing?tab=${k}`} className={`whitespace-nowrap rounded-full px-4 py-2 ${tab === k ? "bg-white font-medium text-black" : "text-muted"}`}>{l}</Link>
          ))}
        </div>
      </div>

      {tab === "overview" && (
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
        <Stat label={`Facturé en ${year}`} value={money(invoicedYear, cur)} />
        <Stat label={`Encaissé en ${year}`} value={<span className="text-ok">{money(receivedYear, cur)}</span>} />
        <Stat label="Reste à encaisser" value={money(toCollect, cur)} hint={`${open.length} facture(s) ouverte(s)`} />
        <Stat label="En retard" value={<span className={lateTotal ? "text-bad" : ""}>{money(lateTotal, cur)}</span>} hint={`${late.length} facture(s)`} />
        <Stat label={`Net ${year} (après dépenses)`} value={<span className={netYear < 0 ? "text-bad" : "text-ok"}>{money(netYear, cur)}</span>} hint={`${money(expensesYear, cur)} de dépenses et charges`} />
        <Stat label="Pas encore facturé" value={money(toInvoice, cur)} hint="tranches de contrats" />
      </div>
      )}

      {tab === "overview" && (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4 xl:grid-cols-2">
          <Card title="Paiements à recevoir">
            {expected.length === 0 ? (
              <Empty>Rien à encaisser pour le moment 🎉</Empty>
            ) : (
              <div className="space-y-5">
                {groups.filter(([, , items]) => items.length).map(([title, tone, items]) => (
                  <div key={title}>
                    <div className={`mb-2 flex items-center justify-between text-xs font-medium uppercase tracking-wider ${tone}`}>
                      <span>{title}</span><span>{money(items.reduce((a, e) => a + e.amount, 0), cur)}</span>
                    </div>
                    <ul className="space-y-2">
                      {items.map((e, k) => (
                        <li key={k} className="inner flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 text-sm">
                          <div className="min-w-0">
                            <div className="truncate font-medium">{e.label}</div>
                            <div className="text-xs text-muted">{e.client}{e.date ? ` · ${fmtDate(e.date)} (${relativeDays(e.date)})` : ""}</div>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="font-medium">{money(e.amount, cur)}</span>
                            {e.kind === "facture" && e.invoiceId && <PaymentButton invoiceId={e.invoiceId} number={e.number ?? ""} total={e.total ?? e.amount} remaining={e.amount} currency={cur} />}
                            {e.kind === "tranche" && e.contractId !== undefined && e.index !== undefined && <GenerateInvoice contractId={e.contractId} index={e.index} label="Facturer" />}
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <div className="space-y-4">
            <Card title="Charges fixes et solde du mois">
              <dl className="space-y-2 text-sm">
                <div className="flex justify-between"><dt className="text-muted">Encaissé ce mois</dt><dd className="text-ok">{money(receivedMonth, cur)}</dd></div>
                <div className="flex justify-between"><dt className="text-muted">À encaisser d’ici fin du mois (factures)</dt><dd>{money(expectedMonth, cur)}</dd></div>
                <div className="flex justify-between"><dt className="text-muted">Dépenses et charges déjà payées</dt><dd className="text-warn">− {money(spentMonth, cur)}</dd></div>
                <div className="flex justify-between"><dt className="text-muted">Charges fixes encore à venir ce mois</dt><dd className="text-warn">− {money(recUpcomingTotal, cur)}</dd></div>
                <div className="flex justify-between border-t border-line pt-2 font-medium"><dt>Solde prévisionnel du mois</dt><dd className={forecast < 0 ? "text-bad" : "text-ok"}>{money(forecast, cur)}</dd></div>
              </dl>
              {activeRec.length > 0 && (
                <div className="mt-4">
                  <div className="mb-1 flex justify-between text-xs uppercase tracking-wider text-muted"><span>Charges fixes actives</span><span>{money(recMonthly, cur)} / mois</span></div>
                  <ul className="divide-y divide-line text-sm">
                    {activeRec.map((r) => (<li key={r.id} className="flex justify-between py-1.5"><span className="truncate">{r.description}</span><span className="shrink-0 text-muted">{money(r.amount, cur)}</span></li>))}
                  </ul>
                </div>
              )}
              <Link href="/finances?tab=recurring" className="mt-3 inline-block text-xs text-accent underline">Gérer les charges récurrentes</Link>
            </Card>
            <Card title="Échéanciers des contrats">
              {contractRows.length === 0 ? (
                <Empty>Aucun contrat avec montant. Créez un contrat et définissez son échéancier (ex. 50 % à la signature, 50 % à la livraison).</Empty>
              ) : (
                <div className="space-y-5">
                  {contractRows.sort((a, b) => Number(a.done) - Number(b.done)).slice(0, 6).map(({ k, done }) => (
                    <div key={k.id}>
                      <div className="flex items-center justify-between gap-2"><h4 className="truncate font-medium">{k.title}</h4><span className="shrink-0 text-xs text-muted">{cname(k.client_id)}{done ? " · soldé ✓" : ""}</span></div>
                      <ContractPayments c={k} invoices={invLite} paid={paidMap} currency={cur} />
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>

          <Card title="Facturé et encaissé — 6 derniers mois" className="xl:col-span-2">
            <MonthBars months={months.slice(-6)} max={maxM} currency={cur} />
          </Card>
        </div>
      )}

      {tab === "invoices" && (
        <>
          <div className="scroll-thin mb-3 flex gap-2 overflow-x-auto">
            {FILTERS.map(([k, l]) => (
              <Link key={k} href={`/billing?tab=invoices&f=${k}`} className={`pill whitespace-nowrap px-4 py-2 text-sm ${f === k ? "pill-active" : "text-muted"}`}>{l}</Link>
            ))}
          </div>
          <div className="card overflow-hidden p-2 sm:p-3">
            {list.length === 0 ? <Empty>Aucune facture correspondante.</Empty> : (
              <>
              <ul className="divide-y divide-line md:hidden">
                {list.map((i) => {
                  const got = paidMap.get(i.id) ?? 0;
                  const isLate = isOpen(i.status) && i.due_date && i.due_date < today;
                  return (
                    <li key={i.id} className="p-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0"><div className="font-medium">{i.number} <span className="text-xs font-normal text-muted">· {tr(i.kind)}</span></div><div className="truncate text-sm text-muted">{cname(i.client_id)}</div></div>
                        <StatusBadge status={i.status} />
                      </div>
                      <div className="mt-2 flex items-end justify-between gap-3 text-sm">
                        <div className={isLate ? "text-bad" : "text-muted"}>Échéance {fmtDate(i.due_date)}</div>
                        <div className="text-right"><div className="font-medium">{money(i.amount, cur)}</div>{got > 0.005 && <div className="text-xs text-muted">payé {money(got, cur)}{rem(i) > 0.005 ? ` · reste ${money(rem(i), cur)}` : ""}</div>}</div>
                      </div>
                      <div className="mt-2 flex flex-wrap items-center justify-end gap-2">
                        {isOpen(i.status) && <PaymentButton invoiceId={i.id} number={i.number} total={i.amount} remaining={rem(i)} currency={cur} />}
                        {got > 0.005 && i.status !== "cancelled" && <RefundButton invoiceId={i.id} number={i.number} received={got} currency={cur} />}
                        <CancelInvoice invoiceId={i.id} number={i.number} received={Math.max(0, got)} currency={cur} cancelled={i.status === "cancelled"} />
                        <Link href={`/print/invoice/${i.id}`} className="pill grid h-8 w-8 place-items-center text-muted hover:bg-white/10 hover:text-white" aria-label="Aperçu PDF" title="Aperçu / PDF"><Printer size={14} /></Link>
                      </div>
                    </li>
                  );
                })}
              </ul>
              <div className="scroll-thin hidden overflow-x-auto md:block">
                <table className="w-full min-w-[820px] text-left text-sm">
                  <thead className="text-xs text-muted"><tr><th className="p-3">Numéro</th><th>Client</th><th>Émise le</th><th>Échéance</th><th>Statut</th><th className="text-right">Montant</th><th className="text-right">Payé</th><th className="text-right">Reste</th><th><span className="sr-only">Actions</span></th></tr></thead>
                  <tbody className="divide-y divide-line">
                    {list.map((i) => {
                      const got = paidMap.get(i.id) ?? 0;
                      const isLate = isOpen(i.status) && i.due_date && i.due_date < today;
                      return (
                        <tr key={i.id}>
                          <td className="p-3">{i.number}<span className="block text-xs text-muted">{tr(i.kind)}</span></td>
                          <td>{cname(i.client_id)}</td>
                          <td className="text-muted">{fmtDate(i.issue_date)}</td>
                          <td className={isLate ? "text-bad" : "text-muted"}>{fmtDate(i.due_date)}</td>
                          <td><StatusBadge status={i.status} /></td>
                          <td className="text-right">{money(i.amount, cur)}</td>
                          <td className="text-right text-ok">{money(got, cur)}</td>
                          <td className={`text-right font-medium ${rem(i) > 0 ? "" : "text-muted"}`}>{money(rem(i), cur)}</td>
                          <td className="p-3"><div className="flex items-center justify-end gap-2">
                            {isOpen(i.status) && <PaymentButton invoiceId={i.id} number={i.number} total={i.amount} remaining={rem(i)} currency={cur} />}
                            {got > 0.005 && i.status !== "cancelled" && <RefundButton invoiceId={i.id} number={i.number} received={got} currency={cur} />}
                            <CancelInvoice invoiceId={i.id} number={i.number} received={Math.max(0, got)} currency={cur} cancelled={i.status === "cancelled"} />
                            <Link href={`/print/invoice/${i.id}`} className="pill grid h-8 w-8 place-items-center text-muted hover:bg-white/10 hover:text-white" aria-label="Aperçu PDF" title="Aperçu / PDF"><Printer size={14} /></Link>
                          </div></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              </>
            )}
          </div>
        </>
      )}

      {tab === "payments" && (
        <div className="card overflow-hidden p-2 sm:p-3">
          {payments.length === 0 ? <Empty>Aucun paiement enregistré. Utilisez le bouton « Enregistrer un paiement » sur une facture.</Empty> : (
            <>
            <ul className="divide-y divide-line md:hidden">
              {payments.map((p) => {
                const inv = invById.get(p.invoice_id);
                return (
                  <li key={p.id} className="flex items-center justify-between gap-3 p-3">
                    <div className="min-w-0">
                      <div className="font-medium">{inv?.number ?? "—"} <span className="text-xs font-normal text-muted">· {cname(inv?.client_id ?? null)}</span></div>
                      <div className="text-xs text-muted">{fmtDate(p.paid_on)} · {methodLabel(p.method)}{p.reference ?? p.note ? ` · ${p.reference ?? p.note}` : ""}</div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <span className={`font-medium ${p.amount < 0 ? "text-bad" : "text-ok"}`}>{money(p.amount, cur)}</span>
                      <DeletePayment id={p.id} />
                    </div>
                  </li>
                );
              })}
            </ul>
            <div className="scroll-thin hidden overflow-x-auto md:block">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead className="text-xs text-muted"><tr><th className="p-3">Date</th><th>Facture</th><th>Client</th><th>Moyen</th><th>Référence</th><th className="text-right">Montant</th><th><span className="sr-only">Actions</span></th></tr></thead>
                <tbody className="divide-y divide-line">
                  {payments.map((p) => {
                    const inv = invById.get(p.invoice_id);
                    return (
                      <tr key={p.id}>
                        <td className="p-3 text-muted">{fmtDate(p.paid_on)}</td>
                        <td>{inv?.number ?? "—"}<span className="block text-xs text-muted">{inv ? tr(inv.kind) : ""}</span></td>
                        <td>{cname(inv?.client_id ?? null)}</td>
                        <td>{methodLabel(p.method)}</td>
                        <td className="text-muted">{p.reference ?? p.note ?? "—"}</td>
                        <td className={`text-right font-medium ${p.amount < 0 ? "text-bad" : "text-ok"}`}>{p.amount < 0 ? "Remboursement " : ""}{money(p.amount, cur)}</td>
                        <td className="p-3 text-right"><DeletePayment id={p.id} /></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            </>
          )}
        </div>
      )}

      {tab === "clients" && (
        <div className="card overflow-hidden p-2 sm:p-3">
          {byClient.length === 0 ? <Empty>Aucune facture client pour le moment.</Empty> : (
            <>
            <ul className="divide-y divide-line md:hidden">
              {byClient.map((r) => (
                <li key={r.cl.id} className="p-3">
                  <div className="flex items-center justify-between gap-3"><Link href={`/clients/${r.cl.id}`} className="truncate font-medium hover:underline">{r.cl.name}</Link><span className="shrink-0 text-xs text-muted">{r.n} facture(s)</span></div>
                  <div className="mt-1 grid grid-cols-3 gap-2 text-xs"><div><div className="text-muted">Facturé</div>{money(r.billed, cur)}</div><div><div className="text-muted">Encaissé</div><span className="text-ok">{money(r.got, cur)}</span></div><div><div className="text-muted">Reste</div><span className="font-medium">{money(r.left, cur)}</span>{r.late > 0 && <div className="text-bad">dont {money(r.late, cur)} en retard</div>}</div></div>
                </li>
              ))}
            </ul>
            <div className="scroll-thin hidden overflow-x-auto md:block">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="text-xs text-muted"><tr><th className="p-3">Client</th><th className="text-right">Factures</th><th className="text-right">Facturé</th><th className="text-right">Encaissé</th><th className="text-right">Reste à payer</th><th className="text-right">Dont en retard</th></tr></thead>
                <tbody className="divide-y divide-line">
                  {byClient.map((r) => (
                    <tr key={r.cl.id}>
                      <td className="p-3"><Link href={`/clients/${r.cl.id}`} className="hover:underline">{r.cl.name}</Link></td>
                      <td className="text-right text-muted">{r.n}</td>
                      <td className="text-right">{money(r.billed, cur)}</td>
                      <td className="text-right text-ok">{money(r.got, cur)}</td>
                      <td className="text-right font-medium">{money(r.left, cur)}</td>
                      <td className={`text-right ${r.late ? "text-bad" : "text-muted"}`}>{money(r.late, cur)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            </>
          )}
        </div>
      )}

      {tab === "relances" && (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4 xl:grid-cols-2">
          <Card title={`À envoyer (${pendingRel.length})`}>
            {!s.relanceOn && <p className="mb-3 rounded-xl bg-warn/15 px-3 py-2 text-xs text-warn">Les relances automatiques sont désactivées. Activez-les dans <Link href="/settings" className="underline">Entreprise</Link>.</p>}
            {pendingRel.length === 0 ? (
              <Empty>Aucune relance à envoyer. Orbit prépare automatiquement un rappel {s.relanceBefore > 0 ? `${s.relanceBefore} jour(s) avant l’échéance, ` : ""}le jour J{s.relanceAfter.length ? ` puis ${s.relanceAfter.map((n) => `J+${n}`).join(", ")}` : ""} pour chaque facture non payée.</Empty>
            ) : (
              <ul className="space-y-3">
                {pendingRel.map((r) => {
                  const x = relInfo(r);
                  if (!x) return null;
                  const days = r.step.startsWith("after") ? Number(r.step.slice(5)) : 0;
                  return <RelanceCard key={r.id} id={r.id} title={`${x.cl?.name ?? "Client"} — ${x.inv.number}`} meta={`${stepLabel(r.step, r.offset_days)} · échéance ${fmtDate(x.inv.due_date)}`} amount={money(rem(x.inv), cur)} subject={x.subject} body={x.body} email={x.cl?.email ?? ""} wa={waNumber(x.cl?.phone)} tone={days >= 7 ? "bad" : days > 0 || r.step === "due" ? "warn" : "accent"} />;
                })}
              </ul>
            )}
            <p className="mt-4 text-xs text-muted">Le message s’ouvre dans votre messagerie ou WhatsApp, prêt à envoyer : Orbit ne l’envoie jamais à votre insu. Les relances s’arrêtent dès que la facture est payée ou annulée.</p>
          </Card>
          <Card title="Historique des relances envoyées">
            {doneRel.length === 0 ? <Empty>Aucune relance envoyée pour le moment.</Empty> : (
              <ul className="divide-y divide-line text-sm">
                {doneRel.slice(0, 40).map((r) => {
                  const inv = invById.get(r.invoice_id);
                  return (
                    <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                      <div className="min-w-0"><div className="truncate font-medium">{cname(inv?.client_id ?? null)} — {inv?.number ?? "—"}</div><div className="text-xs text-muted">{stepLabel(r.step, r.offset_days)}</div></div>
                      <div className="text-right text-xs text-muted">{fmtDate((r.sent_at ?? "").slice(0, 10))}<br />{r.channel === "whatsapp" ? "WhatsApp" : r.channel === "email" ? "E-mail" : "Envoyée"}</div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
        </div>
      )}

      {tab === "recap" && (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4">
          <Card title="12 derniers mois"><MonthBars months={months} max={maxM} currency={cur} /></Card>
          <div className="card overflow-hidden p-2 sm:p-3">
            <div className="scroll-thin overflow-x-auto" tabIndex={0} role="region" aria-label="Récapitulatif mensuel">
              <table className="w-full min-w-[480px] text-left text-sm">
                <thead className="text-xs text-muted"><tr><th className="p-3">Mois</th><th className="text-right">Facturé</th><th className="text-right">Encaissé</th><th className="text-right">Dépenses</th><th className="text-right">Net</th></tr></thead>
                <tbody className="divide-y divide-line">
                  {[...months].reverse().map((m) => (
                    <tr key={m.key}><td className="p-3">{m.label}</td><td className="text-right">{money(m.invoiced, cur)}</td><td className="text-right text-ok">{money(m.received, cur)}</td><td className="text-right text-warn">{money(m.spent, cur)}</td><td className={`text-right font-medium ${m.received - m.spent < 0 ? "text-bad" : ""}`}>{money(m.received - m.spent, cur)}</td></tr>
                  ))}
                </tbody>
                <tfoot className="border-t border-line font-medium"><tr><td className="p-3">Total</td><td className="text-right">{money(months.reduce((a, m) => a + m.invoiced, 0), cur)}</td><td className="text-right text-ok">{money(months.reduce((a, m) => a + m.received, 0), cur)}</td><td className="text-right text-warn">{money(months.reduce((a, m) => a + m.spent, 0), cur)}</td><td className="text-right">{money(months.reduce((a, m) => a + m.received - m.spent, 0), cur)}</td></tr></tfoot>
              </table>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function MonthBars({ months, max, currency }: { months: { key: string; label: string; invoiced: number; received: number }[]; max: number; currency: string }) {
  return (
    <div>
      <div className="mb-3 flex gap-4 text-xs text-muted"><span className="flex items-center gap-2"><i className="h-2.5 w-2.5 rounded-sm bg-white/30" />Facturé</span><span className="flex items-center gap-2"><i className="h-2.5 w-2.5 rounded-sm bg-accent" />Encaissé</span></div>
      <div className="flex h-44 items-end gap-2 sm:gap-4">
        {months.map((m) => (
          <div key={m.key} className="flex h-full min-w-0 flex-1 flex-col justify-end gap-1">
            <div className="flex flex-1 items-end justify-center gap-1">
              <div className="w-full max-w-5 rounded-t bg-white/30" style={{ height: `${Math.max(m.invoiced ? 3 : 0, (m.invoiced / max) * 100)}%` }} title={`Facturé : ${money(m.invoiced, currency)}`} />
              <div className="w-full max-w-5 rounded-t bg-accent" style={{ height: `${Math.max(m.received ? 3 : 0, (m.received / max) * 100)}%` }} title={`Encaissé : ${money(m.received, currency)}`} />
            </div>
            <div className="truncate text-center text-[10px] text-muted sm:text-xs">{m.label}</div>
            <div className="truncate text-center text-[10px] sm:text-xs">{short(m.received)}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
