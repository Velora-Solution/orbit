import type { ReactNode } from "react";
import { Shell, type Alert } from "@/components/Shell";
import { createClient } from "@/lib/supabase/server";
import { getSettings } from "@/lib/session";
import { generateRecurring } from "@/lib/recurring";
import { generateRelances, sendPendingRelances } from "@/lib/relances";
import { todayIso, daysAgo, fmtDate, money } from "@/lib/format";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const s = await getSettings();
  const supabase = await createClient();
  try {
    await generateRecurring(supabase);
  } catch {
    /* les charges récurrentes seront générées au prochain chargement */
  }
  try {
    await generateRelances(supabase, s);
    await sendPendingRelances(supabase, s);
  } catch {
    /* les relances seront préparées au prochain chargement */
  }
  const today = todayIso();
  const soon = daysAgo(-7);

  const [tasks, invoices, projects, relances] = await Promise.all([
    supabase.from("tasks").select("id,title,due_date,project_id").neq("status", "done").lt("due_date", today).limit(5),
    supabase.from("invoices").select("id,number,amount,due_date,paid_amount:payments(amount)").not("status", "in", "(paid,cancelled)").lt("due_date", today).limit(5),
    supabase
      .from("projects")
      .select("id,name,deadline")
      .in("status", ["active", "planned"])
      .gte("deadline", today)
      .lte("deadline", soon)
      .limit(5),
    supabase.from("reminders").select("id", { count: "exact", head: true }).is("sent_at", null).is("dismissed_at", null),
  ]);

  const alerts: Alert[] = [
    ...(tasks.data ?? []).map((t) => ({
      id: "t" + t.id,
      text: `Tâche en retard : ${t.title} (${fmtDate(t.due_date)})`,
      href: `/projects/${t.project_id}`,
      tone: "bad" as const,
    })),
    ...(invoices.data ?? []).map((i) => ({
      id: "i" + i.id,
      text: `Facture ${i.number} en retard — ${money(Math.max(0, Number(i.amount) - ((i.paid_amount as unknown as { amount: number }[]) ?? []).reduce((a, p) => a + Number(p.amount), 0)), s.currency)} à payer`,
      href: "/billing",
      tone: "bad" as const,
    })),
    ...((relances.count ?? 0) > 0 ? [{ id: "relances", text: `${relances.count} relance(s) de paiement à envoyer`, href: "/billing?tab=relances", tone: "warn" as const }] : []),
    ...(projects.data ?? []).map((p) => ({
      id: "p" + p.id,
      text: `Échéance proche : ${p.name} (${fmtDate(p.deadline)})`,
      href: `/projects/${p.id}`,
      tone: "warn" as const,
    })),
  ];

  return (
    <Shell name={s.name} email={s.email} avatarUrl={s.avatarUrl} alerts={alerts}>
      {children}
    </Shell>
  );
}
