import Link from "next/link";
import { paidByInvoice, isOpen } from "@/lib/billing";
import { ArrowUpRight } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getSettings, getRefOptions } from "@/lib/session";
import { AICard, CalendarCard, RevenueCard, SpendingCard, type CalEvent } from "@/components/dashboard";
import { EntityForm } from "@/components/EntityForm";
import { StatusBadge } from "@/components/ui";
import { daysAgo, money, relativeDays, todayIso } from "@/lib/format";
import { projectProgress } from "@/lib/progress";

export default async function OverviewPage() {
  const s = await getSettings();
  const supabase = await createClient();
  const today = todayIso();
  const yearAgo = daysAgo(800);

  const [paidRes, invRes, expRes, projRes, taskRes, refs] = await Promise.all([
    supabase.from("payments").select("invoice_id,amount,paid_on"),
    supabase.from("invoices").select("id,number,amount,status,due_date,paid_at,clients(name)").neq("status", "cancelled").order("due_date", { ascending: true, nullsFirst: false }).limit(500),
    supabase.from("expenses").select("amount,spent_on,category").gte("spent_on", daysAgo(366)),
    supabase.from("projects").select("id,name,status,deadline"),
    supabase.from("tasks").select("id,title,status,weight,due_date,project_id"),
    getRefOptions(),
  ]);

  const paidMap = paidByInvoice((paidRes.data ?? []) as { invoice_id: string; amount: number }[]);
  const paid = (paidRes.data ?? []).filter((p) => (p.paid_on as string) >= yearAgo).map((p) => ({ d: p.paid_on as string, a: Number(p.amount) }));
  const remOf = (i: { id: string; amount: number | string }) => Math.max(0, Number(i.amount) - (paidMap.get(i.id) ?? 0));
  const invoices = invRes.data ?? [];
  const expenses = (expRes.data ?? []).map((e) => ({ d: e.spent_on as string, a: Number(e.amount), c: e.category as string }));
  const projects = projRes.data ?? [];
  const tasks = taskRes.data ?? [];

  // Calendar events + invoices due per month
  const events: CalEvent[] = [];
  const dueTotal: Record<string, number> = {};
  tasks.forEach((t) => t.due_date && t.status !== "done" && events.push({ date: t.due_date, label: `Tâche : ${t.title}`, kind: "task" }));
  projects.forEach((p) => p.deadline && events.push({ date: p.deadline, label: `Échéance : ${p.name}`, kind: "project" }));
  invoices.forEach((i) => {
    if (i.due_date && isOpen(i.status)) {
      events.push({ date: i.due_date, label: `Facture ${i.number} · ${money(remOf(i), s.currency)}`, kind: "invoice", amount: remOf(i) });
      const k = (i.due_date as string).slice(0, 7);
      dueTotal[k] = (dueTotal[k] ?? 0) + remOf(i);
    }
  });

  // Payment score = invoices settled on time / invoices that should be settled by now
  const eligible = invoices.filter((i) => i.status === "paid" || (i.due_date && i.due_date < today));
  const good = eligible.filter((i) => i.status === "paid" && (!i.due_date || !i.paid_at || i.paid_at <= i.due_date));
  const score = eligible.length ? Math.round((good.length / eligible.length) * 100) : null;

  const open = invoices.filter((i) => isOpen(i.status));
  const shown = (open.length ? open : [...invoices].reverse()).slice(0, 3);

  // AI summary (deterministic, from live data)
  const active = projects.filter((p) => p.status === "active");
  const overdueTasks = tasks.filter((t) => t.status !== "done" && t.due_date && t.due_date < today);
  const overdueInv = open.filter((i) => i.due_date && i.due_date < today);
  const yearStart = `${new Date().getFullYear()}-01-01`;
  const revenueYear = paid.filter((p) => p.d >= yearStart).reduce((a, p) => a + p.a, 0);
  const outstanding = open.reduce((a, i) => a + remOf(i), 0);
  const avg = active.length
    ? Math.round(active.reduce((a, p) => a + projectProgress(tasks.filter((t) => t.project_id === p.id), p.status), 0) / active.length)
    : 0;
  const summary = projects.length + invoices.length === 0
    ? "Bienvenue ! Commencez par ajouter un client et un projet : l’avancement, les échéances et les finances seront suivis automatiquement ici."
    : `Vous avez ${active.length} projet${active.length > 1 ? "s" : ""} en cours (avancement moyen : ${avg} %). Le chiffre d’affaires de l’année s’élève à ${money(revenueYear, s.currency)}, dont ${money(outstanding, s.currency)} restent à encaisser. ${overdueTasks.length || overdueInv.length ? `Attention : ${[overdueTasks.length ? `${overdueTasks.length} tâche${overdueTasks.length > 1 ? "s" : ""}` : "", overdueInv.length ? `${overdueInv.length} facture${overdueInv.length > 1 ? "s" : ""}` : ""].filter(Boolean).join(" et ")} en retard.` : "Aucune tâche ni facture en retard : tout est sous contrôle."}`;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:gap-5 xl:grid-cols-[minmax(0,1fr)_430px]">
      <RevenueCard paid={paid} today={today} currency={s.currency} />
      <CalendarCard events={events} today={today} currency={s.currency} dueTotal={dueTotal} />

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:gap-5 lg:grid-cols-2 xl:col-span-2 xl:grid-cols-3">
        <AICard
          summary={summary}
          statA={{ label: "Projets en cours", value: active.length, badge: overdueTasks.length ? "À risque" : "Dans les temps", tone: overdueTasks.length ? "warn" : "ok" }}
          statB={{ label: "Factures ouvertes", value: open.length, badge: overdueInv.length ? `${overdueInv.length} en retard` : "À jour", tone: overdueInv.length ? "warn" : "ok" }}
        />
        <SpendingCard expenses={expenses} today={today} currency={s.currency} />

        <section className="card flex flex-col p-5 sm:p-6 lg:col-span-2 xl:col-span-1">
          <div className="flex items-start justify-between">
            <h2 className="text-2xl font-medium tracking-tight sm:text-3xl">Factures</h2>
            <EntityForm entity="invoices" refs={refs} variant="add" />
          </div>
          <div className="pill mt-4 flex items-center gap-3 px-4 py-3 text-sm">
            <span className="text-muted">Score de paiement</span>
            <div className="flex h-5 flex-1 items-center gap-[2px]">
              {Array.from({ length: 48 }).map((_, i) => (
                <span
                  key={i}
                  className={`h-full flex-1 rounded-full ${score !== null && i < (score / 100) * 48 ? "bg-gold" : "bg-white/15"}`}
                />
              ))}
            </div>
            <span className="font-medium">{score ?? "—"}</span>
          </div>

          <ul className="mt-3 divide-y divide-line">
            {shown.length === 0 && <li className="py-6 text-sm text-muted">Aucune facture pour le moment.</li>}
            {shown.map((i) => (
              <li key={i.id} className="grid grid-cols-[84px_1fr_auto] items-center gap-3 py-3 text-sm sm:grid-cols-[84px_auto_1fr_auto]">
                <div>
                  <div className="font-medium">{i.due_date ? new Date(i.due_date + "T00:00:00").toLocaleDateString("fr-FR", { day: "numeric", month: "short" }) : "—"}</div>
                  <div className="text-xs text-muted">{relativeDays(i.due_date)}</div>
                </div>
                <div className="hidden sm:block"><StatusBadge status={i.status} /></div>
                <div className="min-w-0 truncate">
                  {(i.clients as unknown as { name: string } | null)?.name ?? i.number}
                  <span className="sm:hidden"> · <StatusBadge status={i.status} /></span>
                </div>
                <div className="font-medium">{money(i.status === "paid" ? i.amount : remOf(i), s.currency)}</div>
              </li>
            ))}
          </ul>
          <Link href="/billing" className="mt-auto flex items-center gap-2 pt-4 text-sm font-medium">
            Ouvrir la facturation <ArrowUpRight size={15} />
          </Link>
        </section>
      </div>
    </div>
  );
}
