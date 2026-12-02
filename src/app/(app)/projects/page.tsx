import Link from "next/link";
import { CalendarClock } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getRefOptions, getSettings } from "@/lib/session";
import { EntityForm } from "@/components/EntityForm";
import { Empty, PageHeader, ProgressBar, StatusBadge } from "@/components/ui";
import { fmtDate, money, relativeDays, todayIso } from "@/lib/format";
import { projectProgress } from "@/lib/progress";

export default async function ProjectsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status } = await searchParams;
  const s = await getSettings();
  const supabase = await createClient();
  const [{ data: projects }, { data: tasks }, refs] = await Promise.all([
    supabase.from("projects").select("*, clients(name)").order("deadline", { ascending: true, nullsFirst: false }),
    supabase.from("tasks").select("project_id,status,weight"),
    getRefOptions(),
  ]);
  const today = todayIso();
  const filters = ["all", "active", "planned", "paused", "done"];
  const list = (projects ?? []).filter((p) => !status || status === "all" || p.status === status);

  return (
    <>
      <PageHeader
        title="Projects"
        subtitle="Progress is computed automatically from the tasks of each project."
        actions={<EntityForm entity="projects" refs={refs} />}
      />
      <div className="mb-4 flex flex-wrap gap-2">
        {filters.map((f) => (
          <Link
            key={f}
            href={f === "all" ? "/projects" : `/projects?status=${f}`}
            className={`pill px-4 py-1.5 text-sm capitalize ${(status ?? "all") === f ? "pill-active" : "text-muted"}`}
          >
            {f}
          </Link>
        ))}
      </div>
      {list.length === 0 ? (
        <Empty>No projects here yet. Create your first one with “New project”.</Empty>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
          {list.map((p) => {
            const pt = (tasks ?? []).filter((t) => t.project_id === p.id);
            const pct = projectProgress(pt, p.status);
            const late = p.deadline && p.deadline < today && p.status !== "done";
            return (
              <Link key={p.id} href={`/projects/${p.id}`} className="card block p-5 transition hover:border-white/20 hover:bg-white/[0.03]">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="truncate text-lg font-medium">{p.name}</h3>
                    <p className="truncate text-sm text-muted">{(p.clients as { name: string } | null)?.name ?? "No client"}</p>
                  </div>
                  <StatusBadge status={p.status} />
                </div>
                <div className="mt-5 flex items-end justify-between">
                  <span className="text-3xl font-medium tracking-tight">{pct}%</span>
                  <span className="text-xs text-muted">{pt.filter((t) => t.status === "done").length}/{pt.length} tasks</span>
                </div>
                <div className="mt-2"><ProgressBar value={pct} /></div>
                <div className="mt-4 flex items-center justify-between text-xs text-muted">
                  <span className={`flex items-center gap-1.5 ${late ? "text-bad" : ""}`}>
                    <CalendarClock size={14} /> {p.deadline ? `${fmtDate(p.deadline)} · ${relativeDays(p.deadline)}` : "No deadline"}
                  </span>
                  <span>{money(p.budget, s.currency)}</span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </>
  );
}
