export type TaskLite = { status: string; weight: number | null };

/** Automatic progress: share of task weight that is done. */
export function projectProgress(tasks: TaskLite[], projectStatus?: string) {
  if (projectStatus === "done") return 100;
  const total = tasks.reduce((s, t) => s + (t.weight ?? 1), 0);
  if (!total) return 0;
  const done = tasks.filter((t) => t.status === "done").reduce((s, t) => s + (t.weight ?? 1), 0);
  const doing = tasks.filter((t) => t.status === "doing").reduce((s, t) => s + (t.weight ?? 1), 0);
  return Math.min(100, Math.round(((done + doing * 0.5) / total) * 100));
}
