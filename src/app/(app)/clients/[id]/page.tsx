import Link from "next/link";
import { paidByInvoice } from "@/lib/billing";
import { notFound } from "next/navigation";
import { ChevronLeft, Mail, MapPin, Phone } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getRefOptions, getSettings } from "@/lib/session";
import { EntityForm } from "@/components/EntityForm";
import { Card, ProgressBar, Stat, StatusBadge } from "@/components/ui";
import { fmtDate, money } from "@/lib/format";
import { tr } from "@/lib/i18n";
import { projectProgress } from "@/lib/progress";
import { quoteTotals, type LineItem } from "@/lib/entities";

export default async function ClientPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await getSettings();
  const supabase = await createClient();
  const { data: client } = await supabase.from("clients").select("*").eq("id", id).maybeSingle();
  if (!client) notFound();

  const [projects, tasks, contracts, quotes, invoices, refs, pays] = await Promise.all([
    supabase.from("projects").select("*").eq("client_id", id),
    supabase.from("tasks").select("project_id,status,weight"),
    supabase.from("contracts").select("*").eq("client_id", id).order("created_at", { ascending: false }),
    supabase.from("quotes").select("*").eq("client_id", id).order("created_at", { ascending: false }),
    supabase.from("invoices").select("*").eq("client_id", id).order("due_date"),
    getRefOptions(),
    supabase.from("payments").select("invoice_id,amount"),
  ]);
  const paidMap = paidByInvoice((pays.data ?? []) as { invoice_id: string; amount: number }[]);
  const billed = (invoices.data ?? []).reduce((a, i) => a + Number(i.amount), 0);
  const paid = (invoices.data ?? []).reduce((a, i) => a + (paidMap.get(i.id) ?? 0), 0);

  return (
    <>
      <Link href="/clients" className="mb-3 inline-flex items-center gap-1 text-sm text-muted hover:text-white"><ChevronLeft size={16} /> Clients</Link>
      <Card className="mb-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-2xl font-medium tracking-tight sm:text-3xl">{client.name}</h2>
            <p className="text-sm text-muted">{client.company}</p>
            <div className="mt-3 space-y-1 text-sm text-muted">
              {client.email && <div className="flex items-center gap-2"><Mail size={14} /> {client.email}</div>}
              {client.phone && <div className="flex items-center gap-2"><Phone size={14} /> {client.phone}</div>}
              {client.address && <div className="flex items-center gap-2"><MapPin size={14} /> {client.address}</div>}
            </div>
            {client.notes && <p className="mt-3 max-w-2xl text-sm text-muted">{client.notes}</p>}
          </div>
          <EntityForm entity="clients" record={client} variant="ghost" />
        </div>
      </Card>
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Projets" value={(projects.data ?? []).length} />
        <Stat label="Facturé" value={money(billed, s.currency)} />
        <Stat label="Encaissé" value={money(paid, s.currency)} />
        <Stat label="Reste à payer" value={money(billed - paid, s.currency)} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <div className="mb-3 flex items-center justify-between"><h3 className="text-xl font-medium">Projets</h3><EntityForm entity="projects" refs={refs} defaults={{ client_id: id }} variant="add" /></div>
          <ul className="space-y-3">
            {(projects.data ?? []).map((p) => {
              const pct = projectProgress((tasks.data ?? []).filter((t) => t.project_id === p.id), p.status);
              return (
                <li key={p.id}>
                  <Link href={`/projects/${p.id}`} className="inner block p-3 hover:bg-white/5">
                    <div className="flex items-center justify-between text-sm"><span className="font-medium">{p.name}</span><span>{pct} %</span></div>
                    <div className="mt-2"><ProgressBar value={pct} /></div>
                    <div className="mt-1 text-xs text-muted">Échéance {fmtDate(p.deadline)}</div>
                  </Link>
                </li>
              );
            })}
            {(projects.data ?? []).length === 0 && <p className="text-sm text-muted">Aucun projet.</p>}
          </ul>
        </Card>

        <Card>
          <div className="mb-3 flex items-center justify-between"><h3 className="text-xl font-medium">Contrats</h3><EntityForm entity="contracts" refs={refs} defaults={{ client_id: id }} variant="add" /></div>
          <ul className="space-y-2 text-sm">
            {(contracts.data ?? []).map((c) => (
              <li key={c.id} className="inner p-3">
                <div className="flex items-center justify-between"><span className="font-medium">{c.title}</span><StatusBadge status={c.status} /></div>
                <div className="mt-1 text-xs text-muted">{money(c.total_amount, s.currency)} · acompte {money(c.deposit_amount, s.currency)} · livraison {fmtDate(c.delivery_date)}</div>
                <div className="mt-2 flex gap-3"><EntityForm entity="contracts" record={c} refs={refs} variant="icon" /><Link href={`/print/contract/${c.id}`} className="self-center text-xs text-accent">Imprimer / PDF</Link></div>
              </li>
            ))}
            {(contracts.data ?? []).length === 0 && <p className="text-muted">Aucun contrat.</p>}
          </ul>
        </Card>

        <Card>
          <div className="mb-3 flex items-center justify-between"><h3 className="text-xl font-medium">Devis</h3><EntityForm entity="quotes" refs={refs} defaults={{ client_id: id }} variant="add" /></div>
          <ul className="space-y-2 text-sm">
            {(quotes.data ?? []).map((q) => (
              <li key={q.id} className="inner p-3">
                <div className="flex items-center justify-between"><span className="font-medium">{q.number}</span><StatusBadge status={q.status} /></div>
                <div className="mt-1 text-xs text-muted">{money(quoteTotals(q.items as LineItem[], q.tax_rate).total, s.currency)} · valable jusqu’au {fmtDate(q.valid_until)}</div>
                <div className="mt-2 flex gap-3"><EntityForm entity="quotes" record={q} refs={refs} variant="icon" /><Link href={`/print/quote/${q.id}`} className="self-center text-xs text-accent">Imprimer / PDF</Link></div>
              </li>
            ))}
            {(quotes.data ?? []).length === 0 && <p className="text-muted">Aucun devis.</p>}
          </ul>
        </Card>

        <Card>
          <div className="mb-3 flex items-center justify-between"><h3 className="text-xl font-medium">Factures</h3><EntityForm entity="invoices" refs={refs} defaults={{ client_id: id }} variant="add" /></div>
          <ul className="divide-y divide-line text-sm">
            {(invoices.data ?? []).map((i) => (
              <li key={i.id} className="flex items-center justify-between gap-2 py-2.5">
                <span>{i.number} <span className="text-xs text-muted">· {tr(i.kind)} · {fmtDate(i.due_date)}</span></span>
                <span className="flex items-center gap-2"><StatusBadge status={i.status} />{money(i.amount, s.currency)}</span>
              </li>
            ))}
            {(invoices.data ?? []).length === 0 && <p className="text-muted">Aucune facture.</p>}
          </ul>
        </Card>
      </div>
    </>
  );
}
