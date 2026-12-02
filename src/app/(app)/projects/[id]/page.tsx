import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getRefOptions, getSettings } from "@/lib/session";
import { EntityForm } from "@/components/EntityForm";
import { TaskList, type TaskRow } from "@/components/TaskList";
import { Card, Empty, ProgressBar, Stat, StatusBadge } from "@/components/ui";
import { fmtDate, money, relativeDays } from "@/lib/format";
import { projectProgress } from "@/lib/progress";

export default async function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await getSettings();
  const supabase = await createClient();
  const { data: project } = await supabase.from("projects").select("*, clients(id,name)").eq("id", id).maybeSingle();
  if (!project) notFound();

  const [tasks, invoices, expenses, contracts, refs] = await Promise.all([
    supabase.from("tasks").select("*").eq("project_id", id).order("created_at"),
    supabase.from("invoices").select("*").eq("project_id", id).order("due_date"),
    supabase.from("expenses").select("*").eq("project_id", id).order("spent_on", { ascending: false }),
    supabase.from("contracts").select("*").eq("project_id", id),
    getRefOptions(),
  ]);

  const t = (tasks.data ?? []) as TaskRow[];
  const pct = projectProgress(t, project.status);
  const invoiced = (invoices.data ?? []).reduce((a, i) => a + Number(i.amount), 0);
  const received = (invoices.data ?? []).filter((i) => i.status === "paid").reduce((a, i) => a + Number(i.amount), 0);
  const spent = (expenses.data ?? []).reduce((a, e) => a + Number(e.amount), 0);
  const client = project.clients as { id: string; name: string } | null;

  return (
    <>
      <Link href="/projects" className="mb-3 inline-flex items-center gap-1 text-sm text-muted hover:text-white"><ChevronLeft size={16} /> Projects</Link>
      <Card className="mb-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-2xl font-medium tracking-tight sm:text-3xl">{project.name}</h2>
              <StatusBadge status={project.status} />
            </div>
            <p className="mt-1 text-sm text-muted">
              {client ? <Link href={`/clients/${client.id}`} className="hover:text-white">{client.name}</Link> : "No client"} ·{" "}
              {project.start_date ? fmtDate(project.start_date) : "—"} → {project.deadline ? `${fmtDate(project.deadline)} (${relativeDays(project.deadline)})` : "no deadline"}
            </p>
            {project.description && <p className="mt-3 max-w-2xl text-sm text-muted">{project.description}</p>}
          </div>
          <EntityForm entity="projects" record={project} refs={refs} variant="ghost" />
        </div>
        <div className="mt-6 flex items-end justify-between">
          <span className="text-5xl font-medium tracking-tight">{pct}%</span>
          <span className="text-sm text-muted">{t.filter((x) => x.status === "done").length} of {t.length} tasks done</span>
        </div>
        <div className="mt-3"><ProgressBar value={pct} height="h-3" /></div>
      </Card>

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Budget" value={money(project.budget, s.currency)} />
        <Stat label="Invoiced" value={money(invoiced, s.currency)} hint={`${money(received, s.currency)} received`} />
        <Stat label="Expenses" value={money(spent, s.currency)} />
        <Stat label="Margin" value={money(received - spent, s.currency)} hint="received − expenses" />
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <Card>
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-xl font-medium">Tasks</h3>
            <EntityForm entity="tasks" refs={refs} defaults={{ project_id: id }} variant="add" />
          </div>
          {t.length === 0 ? <Empty>Add tasks — the progress above updates automatically.</Empty> : <TaskList tasks={t} refs={refs} />}
        </Card>

        <div className="space-y-4">
          <Card>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-xl font-medium">Contract</h3>
              <EntityForm entity="contracts" refs={refs} defaults={{ project_id: id, client_id: client?.id }} variant="add" />
            </div>
            {(contracts.data ?? []).length === 0 && <p className="text-sm text-muted">No contract yet.</p>}
            {(contracts.data ?? []).map((c) => (
              <div key={c.id} className="inner mt-2 p-3 text-sm">
                <div className="flex items-center justify-between"><span className="font-medium">{c.title}</span><StatusBadge status={c.status} /></div>
                <div className="mt-1 text-xs text-muted">
                  {money(c.total_amount, s.currency)} · deposit {money(c.deposit_amount, s.currency)} {c.deposit_paid ? "(received)" : "(pending)"} · delivery {fmtDate(c.delivery_date)}
                </div>
                <Link href={`/print/contract/${c.id}`} className="mt-1 inline-block text-xs text-accent">Open printable contract</Link>
              </div>
            ))}
          </Card>

          <Card>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-xl font-medium">Invoices</h3>
              <EntityForm entity="invoices" refs={refs} defaults={{ project_id: id, client_id: client?.id }} variant="add" />
            </div>
            {(invoices.data ?? []).length === 0 && <p className="text-sm text-muted">No invoices yet.</p>}
            <ul className="divide-y divide-line text-sm">
              {(invoices.data ?? []).map((i) => (
                <li key={i.id} className="flex items-center justify-between gap-2 py-2.5">
                  <span className="min-w-0 truncate">{i.number} <span className="text-xs text-muted">· {fmtDate(i.due_date)}</span></span>
                  <span className="flex items-center gap-2"><StatusBadge status={i.status} /> {money(i.amount, s.currency)}</span>
                </li>
              ))}
            </ul>
          </Card>

          <Card>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-xl font-medium">Expenses</h3>
              <EntityForm entity="expenses" refs={refs} defaults={{ project_id: id }} variant="add" />
            </div>
            {(expenses.data ?? []).length === 0 && <p className="text-sm text-muted">No expenses yet.</p>}
            <ul className="divide-y divide-line text-sm">
              {(expenses.data ?? []).map((e) => (
                <li key={e.id} className="flex items-center justify-between gap-2 py-2.5">
                  <span className="min-w-0 truncate">{e.description} <span className="text-xs text-muted">· {e.category}</span></span>
                  <span>{money(e.amount, s.currency)}</span>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </>
  );
}
