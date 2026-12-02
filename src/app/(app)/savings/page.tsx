import { Pencil, PiggyBank, Target } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getSettings } from "@/lib/session";
import { Card, Empty, PageHeader, ProgressBar, Stat } from "@/components/ui";
import { EntityForm } from "@/components/EntityForm";
import { DeleteButton } from "@/components/DeleteButton";
import { DeleteSavingsEntry, SavingsEntryButton } from "@/components/SavingsEntryButton";
import { goalState, type Goal, type SavingsEntry } from "@/lib/savings";
import { fmtDate, money, relativeDays, todayIso } from "@/lib/format";

export default async function SavingsPage() {
  const s = await getSettings();
  const supabase = await createClient();
  const today = todayIso();
  const month = today.slice(0, 7);
  const [g, e, pay, exp] = await Promise.all([
    supabase.from("savings_goals").select("*").order("created_at"),
    supabase.from("savings_entries").select("*").order("entry_on", { ascending: false }).order("created_at", { ascending: false }).limit(2000),
    supabase.from("payments").select("amount,paid_on").gte("paid_on", `${month}-01`),
    supabase.from("expenses").select("amount,spent_on").gte("spent_on", `${month}-01`),
  ]);
  const goals = ((g.data ?? []) as Goal[]).map((x) => ({ ...x, target_amount: Number(x.target_amount) }));
  const entries = ((e.data ?? []) as SavingsEntry[]).map((x) => ({ ...x, amount: Number(x.amount) }));
  const rows = goals.map((x) => ({ goal: x, st: goalState(x, entries, today) }));
  const totalSaved = rows.reduce((a, r) => a + r.st.saved, 0);
  const withTarget = rows.filter((r) => r.st.target > 0);
  const totalTarget = withTarget.reduce((a, r) => a + r.st.target, 0);
  const totalSavedTargeted = withTarget.reduce((a, r) => a + Math.min(r.st.saved, r.st.target), 0);
  const monthlyNeed = rows.reduce((a, r) => a + (r.st.perMonth ?? 0), 0);
  const received = (pay.data ?? []).filter((p) => String(p.paid_on).startsWith(month)).reduce((a, p) => a + Number(p.amount), 0);
  const spent = (exp.data ?? []).filter((x) => String(x.spent_on).startsWith(month)).reduce((a, x) => a + Number(x.amount), 0);
  const savedThisMonth = entries.filter((x) => x.entry_on.startsWith(month)).reduce((a, x) => a + x.amount, 0);
  const capacity = received - spent - savedThisMonth;

  return (
    <>
      <PageHeader title="Épargne et objectifs" subtitle="Mettez de l’argent de côté pour vos projets et suivez votre progression." actions={<EntityForm entity="savings_goals" label="Nouvel objectif" />} />
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Total épargné" value={<span className="text-ok">{money(totalSaved, s.currency)}</span>} hint={`${goals.length} objectif(s)`} />
        <Stat label="Objectifs à atteindre" value={money(totalTarget, s.currency)} hint={totalTarget > 0 ? `${Math.round((totalSavedTargeted / totalTarget) * 100)} % atteint` : "aucun montant fixé"} />
        <Stat label="À épargner par mois" value={money(monthlyNeed, s.currency)} hint="pour tenir toutes les dates" />
        <Stat label="Capacité d’épargne du mois" value={<span className={capacity < 0 ? "text-bad" : ""}>{money(capacity, s.currency)}</span>} hint="encaissé − dépenses − déjà épargné" />
      </div>

      {rows.length === 0 ? (
        <Empty>Aucun objectif pour le moment. Créez-en un (voiture, fonds d’urgence, terrain, vacances…) puis déposez-y de l’argent au fil des mois.</Empty>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
          {rows.map(({ goal, st }) => {
            const mine = entries.filter((x) => x.goal_id === goal.id);
            return (
              <div key={goal.id} className="card flex flex-col p-5">
                <div className="flex items-start gap-3">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-white/[0.06]">{st.target > 0 ? <Target size={20} className="text-accent" /> : <PiggyBank size={20} className="text-ok" />}</span>
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate text-lg font-medium">{goal.name}</h3>
                    <p className="truncate text-xs text-muted">{goal.target_date ? `Avant le ${fmtDate(goal.target_date)} (${relativeDays(goal.target_date)})` : st.target > 0 ? "Sans date limite" : "Épargne libre"}</p>
                  </div>
                  {st.reached && <span className="rounded-full bg-ok/15 px-2.5 py-1 text-xs text-ok">Atteint ✓</span>}
                  {st.late && <span className="rounded-full bg-bad/15 px-2.5 py-1 text-xs text-bad">En retard</span>}
                </div>
                <div className="mt-4 flex items-end justify-between gap-2">
                  <span className="text-2xl font-medium tracking-tight sm:text-3xl">{money(st.saved, s.currency)}</span>
                  {st.target > 0 && <span className="text-sm text-muted">sur {money(st.target, s.currency)}</span>}
                </div>
                {st.target > 0 && (
                  <>
                    <div className="mt-2"><ProgressBar value={st.pct} /></div>
                    <div className="mt-2 flex justify-between text-xs text-muted">
                      <span>{st.pct} %</span>
                      <span>{st.reached ? "Objectif atteint" : `Reste ${money(st.remaining, s.currency)}`}</span>
                    </div>
                    {st.perMonth && <p className="mt-3 rounded-xl bg-white/[0.04] px-3 py-2 text-xs text-muted">Pour tenir la date : <strong className="text-white">{money(st.perMonth, s.currency)}</strong> par mois pendant {st.monthsLeft} mois.</p>}
                  </>
                )}
                {goal.note && <p className="mt-3 text-xs text-muted">{goal.note}</p>}

                {mine.length > 0 && (
                  <details className="mt-3 text-sm">
                    <summary className="cursor-pointer text-xs text-accent">Historique ({mine.length})</summary>
                    <ul className="mt-2 divide-y divide-line">
                      {mine.slice(0, 20).map((x) => (
                        <li key={x.id} className="flex items-center justify-between gap-2 py-1.5">
                          <div className="min-w-0"><div className="text-xs">{fmtDate(x.entry_on)}{x.note ? <span className="text-muted"> · {x.note}</span> : null}</div></div>
                          <div className="flex items-center gap-1"><span className={`text-sm font-medium ${x.amount < 0 ? "text-bad" : "text-ok"}`}>{x.amount > 0 ? "+" : ""}{money(x.amount, s.currency)}</span><DeleteSavingsEntry id={x.id} /></div>
                        </li>
                      ))}
                    </ul>
                  </details>
                )}

                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-3">
                  <SavingsEntryButton goalId={goal.id} goalName={goal.name} kind="deposit" saved={st.saved} suggestion={st.perMonth} currency={s.currency} />
                  <SavingsEntryButton goalId={goal.id} goalName={goal.name} kind="withdraw" saved={st.saved} currency={s.currency} />
                  <span className="ml-auto flex items-center gap-1.5">
                    <EntityForm entity="savings_goals" record={goal} variant="action" icon={<Pencil size={14} />} title="Modifier" />
                    <DeleteButton entity="savings_goals" id={goal.id} what={`l’objectif ${goal.name}`} />
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
      <Card title="Comment ça marche" className="mt-4">
        <p className="text-sm text-muted">Chaque dépôt ou retrait est enregistré à part : l’épargne ne compte ni comme une dépense ni comme un revenu. La « capacité d’épargne » estime ce qu’il vous reste ce mois-ci (paiements reçus moins dépenses et charges, moins ce que vous avez déjà mis de côté).</p>
      </Card>
    </>
  );
}
