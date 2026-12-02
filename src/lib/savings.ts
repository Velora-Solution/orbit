export type Goal = { id: string; name: string; target_amount: number; target_date: string | null; note: string | null; created_at: string };
export type SavingsEntry = { id: string; goal_id: string; amount: number; entry_on: string; note: string | null };

export type GoalState = {
  saved: number;
  target: number;
  pct: number;
  remaining: number;
  reached: boolean;
  monthsLeft: number | null;
  perMonth: number | null;
  late: boolean;
};

const monthsBetween = (from: string, to: string) => {
  const a = new Date(from + "T00:00:00"), b = new Date(to + "T00:00:00");
  const m = (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth()) + (b.getDate() >= a.getDate() ? 0 : -1);
  return Math.max(0, m) + (b.getTime() > a.getTime() && m < 1 ? 1 : 0);
};

/** Avancement d’un objectif : épargné, reste à épargner et effort mensuel nécessaire pour tenir la date visée. */
export function goalState(g: Goal, entries: SavingsEntry[], today: string): GoalState {
  const saved = entries.filter((e) => e.goal_id === g.id).reduce((a, e) => a + Number(e.amount), 0);
  const target = Number(g.target_amount);
  const remaining = Math.max(0, target - saved);
  const reached = target > 0 && saved >= target - 0.005;
  const late = !!g.target_date && g.target_date < today && !reached && target > 0;
  const monthsLeft = g.target_date && g.target_date >= today ? Math.max(1, monthsBetween(today, g.target_date)) : null;
  const perMonth = target > 0 && !reached && monthsLeft ? Math.ceil(remaining / monthsLeft) : null;
  return { saved, target, pct: target > 0 ? Math.min(100, Math.round((saved / target) * 100)) : 0, remaining, reached, monthsLeft, perMonth, late };
}
