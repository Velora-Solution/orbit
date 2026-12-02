"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Circle, CircleDot } from "lucide-react";
import { setTaskStatus } from "@/app/actions";
import { EntityForm, type RefOptions } from "./EntityForm";
import { fmtDate, todayIso } from "@/lib/format";
import { StatusBadge } from "./ui";

export type TaskRow = { id: string; title: string; status: string; priority: string; due_date: string | null; weight: number; project_id: string };

export function TaskList({ tasks, refs }: { tasks: TaskRow[]; refs: RefOptions }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const today = todayIso();
  const next = (s: string) => (s === "todo" ? "doing" : s === "doing" ? "done" : "todo");

  return (
    <ul className={`divide-y divide-line ${pending ? "opacity-70" : ""}`}>
      {tasks.map((t) => {
        const late = t.status !== "done" && t.due_date && t.due_date < today;
        return (
          <li key={t.id} className="flex items-center gap-3 py-3">
            <button
              onClick={() => start(async () => { await setTaskStatus(t.id, next(t.status) as "todo" | "doing" | "done"); router.refresh(); })}
              className={`grid h-8 w-8 shrink-0 place-items-center rounded-full border border-line transition hover:bg-white/10 ${t.status === "done" ? "bg-ok text-black" : t.status === "doing" ? "text-accent" : "text-muted"}`}
              title="Cliquer pour changer le statut (à faire → en cours → terminé)"
              aria-label="Changer le statut"
            >
              {t.status === "done" ? <Check size={16} /> : t.status === "doing" ? <CircleDot size={16} /> : <Circle size={16} />}
            </button>
            <div className="min-w-0 flex-1">
              <div className={`truncate text-sm ${t.status === "done" ? "text-muted line-through" : ""}`}>{t.title}</div>
              <div className={`text-xs ${late ? "text-bad" : "text-muted"}`}>
                {t.due_date ? `Échéance ${fmtDate(t.due_date)}` : "Sans échéance"} · poids {t.weight}
              </div>
            </div>
            <span className="hidden sm:block"><StatusBadge status={t.priority} /></span>
            <EntityForm entity="tasks" record={t} refs={refs} variant="icon" />
          </li>
        );
      })}
    </ul>
  );
}
