import Link from "next/link";
import { CalendarClock, FilePlus2, ListPlus, Pencil, Receipt } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getRefOptions, getSettings } from "@/lib/session";
import { EntityForm } from "@/components/EntityForm";
import { DeleteButton } from "@/components/DeleteButton";
import { SetStatus } from "@/components/SetStatus";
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
  const FILTER_FR: Record<string, string> = { all: "Tous", active: "En cours", planned: "Planifiés", paused: "En pause", done: "Terminés" };
  const list = (projects ?? []).filter((p) => !status || status === "all" || p.status === status);

  return (
    <>
      <PageHeader
        title="Projets"
        subtitle="L’avancement est calculé automatiquement à partir des tâches de chaque projet."
        actions={<EntityForm entity="projects" refs={refs} />}
      />
      <div className="mb-4 flex flex-wrap gap-2">
        {filters.map((f) => (
          <Link
            key={f}
            href={f === "all" ? "/projects" : `/projects?status=${f}`}
            className={`pill px-4 py-1.5 text-sm ${(status ?? "all") === f ? "pill-active" : "text-muted"}`}
          >
            {FILTER_FR[f]}
          </Link>
        ))}
      </div>
      {list.length === 0 ? (
        <Empty>Aucun projet pour le moment. Créez le premier avec « Nouveau projet ».</Empty>
      ) : (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2 2xl:grid-cols-3">
          {list.map((p) => {
            const pt = (tasks ?? []).filter((t) => t.project_id === p.id);
            const pct = projectProgress(pt, p.status);
            const late = p.deadline && p.deadline < today && p.status !== "done";
            return (
              <div key={p.id} className="card relative flex flex-col p-5 transition hover:border-white/20 hover:bg-white/[0.03]">
                <Link href={`/projects/${p.id}`} className="absolute inset-0 rounded-[inherit]" aria-label={`Ouvrir ${p.name}`} />
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="truncate text-lg font-medium">{p.name}</h3>
                    <p className="truncate text-sm text-muted">{(p.clients as { name: string } | null)?.name ?? "Sans client"}</p>
                  </div>
                  <StatusBadge status={p.status} />
                </div>
                <div className="mt-5 flex items-end justify-between">
                  <span className="text-3xl font-medium tracking-tight">{pct} %</span>
                  <span className="text-xs text-muted">{pt.filter((t) => t.status === "done").length}/{pt.length} tâches</span>
                </div>
                <div className="mt-2"><ProgressBar value={pct} /></div>
                <div className="mt-4 flex items-center justify-between text-xs text-muted">
                  <span className={`flex items-center gap-1.5 ${late ? "text-bad" : ""}`}>
                    <CalendarClock size={14} /> {p.deadline ? `${fmtDate(p.deadline)} · ${relativeDays(p.deadline)}` : "Sans échéance"}
                  </span>
                  <span>{money(p.budget, s.currency)}</span>
                </div>
                <div className="relative z-10 mt-4 flex flex-wrap items-center gap-1.5 border-t border-line pt-3">
                  <EntityForm entity="tasks" refs={refs} defaults={{ project_id: p.id }} variant="action" icon={<ListPlus size={14} />} title="Ajouter une tâche" />
                  <EntityForm entity="expenses" refs={refs} defaults={{ project_id: p.id }} variant="action" icon={<Receipt size={14} />} title="Ajouter une dépense" />
                  <EntityForm entity="invoices" refs={refs} defaults={{ project_id: p.id, client_id: p.client_id }} variant="action" icon={<FilePlus2 size={14} />} title="Nouvelle facture" />
                  {p.status !== "done" && <SetStatus id={p.id} />}
                  <span className="ml-auto flex items-center gap-1.5">
                    <EntityForm entity="projects" record={p} refs={refs} variant="action" icon={<Pencil size={14} />} title="Modifier" />
                    <DeleteButton entity="projects" id={p.id} what={`le projet ${p.name}`} />
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
