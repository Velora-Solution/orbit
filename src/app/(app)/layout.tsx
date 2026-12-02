import type { ReactNode } from "react";
import { after } from "next/server";
import { Shell, type Alert } from "@/components/Shell";
import { createClient } from "@/lib/supabase/server";
import { getSettings } from "@/lib/session";
import { generateRecurring } from "@/lib/recurring";
import { generateRelances, sendPendingRelances } from "@/lib/relances";
import { todayIso, daysAgo, fmtDate, money } from "@/lib/format";

const lastHousekeeping = new Map<string, number>();

export default async function AppLayout({ children }: { children: ReactNode }) {
  const s = await getSettings();
  const supabase = await createClient();
  // Tâches de fond (charges récurrentes, relances) : exécutées après l’envoi de la page, au plus toutes les 5 minutes.
  const uid = s.userId;
  if (Date.now() - (lastHousekeeping.get(uid) ?? 0) > 5 * 60_000) {
    lastHousekeeping.set(uid, Date.now());
    after(async () => {
      try {
        await generateRecurring(supabase);
        await generateRelances(supabase, s);
        await sendPendingRelances(supabase, s);
      } catch {
        /* sera retenté au prochain chargement */
      }
    });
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
