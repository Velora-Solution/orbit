import { isOpen } from "../billing";
import { fmtDate, iso, money, relativeDays } from "../format";
import { tr } from "../i18n";
import { projectProgress } from "../progress";
import { quoteTotals } from "../entities";
import type { Client, Contract, Data, Expense, Invoice, Project } from "./data";
import type { Period } from "./nlp";
import { methodLabel, tranchesOf, trancheState } from "../billing";
import { monthlyEquivalent, nextDue } from "../recurring";
import { relanceMessage, stepLabel } from "../relances";

export type Ctx = { data: Data; currency: string; today: Date; name: string };

const sum = (a: { amount: number }[]) => a.reduce((s, x) => s + Number(x.amount), 0);
const rem = (i: Invoice) => Math.max(0, i.amount - i.paid_amount);
const sumRem = (a: Invoice[]) => a.reduce((s, i) => s + rem(i), 0);
const sumPaid = (a: Invoice[]) => a.reduce((s, i) => s + i.paid_amount, 0);
const pct = (n: number) => `${n.toLocaleString("fr-FR", { maximumFractionDigits: 1 })} %`;
const delta = (cur: number, prev: number) => (prev > 0 ? ((cur - prev) / prev) * 100 : cur > 0 ? null : 0);
const arrow = (d: number | null) => (d === null ? "nouveau" : d >= 0 ? `▲ +${pct(d)}` : `▼ ${pct(d)}`);
const table = (head: string[], rows: (string | number)[][]) =>
  `| ${head.join(" | ")} |\n| ${head.map(() => "---").join(" | ")} |\n${rows.map((r) => `| ${r.join(" | ")} |`).join("\n")}`;
const inRange = (d: string | null, from: string, to: string) => !!d && d >= from && d <= to;

export const clientName = (d: Data, id: string | null) => d.clients.find((c) => c.id === id)?.name ?? "—";
export const projectName = (d: Data, id: string | null) => d.projects.find((p) => p.id === id)?.name ?? "—";

export function progressOf(d: Data, p: Project) {
  return projectProgress(d.tasks.filter((t) => t.project_id === p.id), p.status);
}

const today = (c: Ctx) => iso(c.today);
const daysTo = (c: Ctx, date: string | null) => (date ? Math.round((new Date(date + "T00:00:00").getTime() - new Date(today(c) + "T00:00:00").getTime()) / 86400000) : null);

/* ------------------------------ Points d’attention ------------------------------ */

export function alerts(c: Ctx) {
  const { data: d } = c;
  const t = today(c);
  const lines: string[] = [];
  const lateTasks = d.tasks.filter((x) => x.status !== "done" && x.due_date && x.due_date < t);
  const lateInv = d.invoices.filter((x) => isOpen(x.status) && x.due_date && x.due_date < t);
  const soonProj = d.projects.filter((p) => ["active", "planned"].includes(p.status) && p.deadline && p.deadline >= t && (daysTo(c, p.deadline) ?? 99) <= 7);
  const lateProj = d.projects.filter((p) => ["active", "planned"].includes(p.status) && p.deadline && p.deadline < t);
  const depositsDue = d.contracts.filter((k) => ["signed", "sent"].includes(k.status) && !k.deposit_paid && k.deposit_amount > 0);

  for (const p of lateProj) lines.push(`🔴 Projet **${p.name}** : échéance dépassée (${fmtDate(p.deadline)}), avancement ${progressOf(d, p)} %.`);
  for (const x of lateTasks.slice(0, 6)) lines.push(`🔴 Tâche **${x.title}** (${projectName(d, x.project_id)}) : en retard depuis le ${fmtDate(x.due_date)}.`);
  if (lateTasks.length > 6) lines.push(`🔴 … et ${lateTasks.length - 6} autre(s) tâche(s) en retard.`);
  for (const i of lateInv) lines.push(`🔴 Facture **${i.number}** (${clientName(d, i.client_id)}) : ${money(rem(i), c.currency)} restant à payer, échue ${relativeDays(i.due_date)}.`);
  for (const p of soonProj) lines.push(`🟠 Projet **${p.name}** : échéance ${relativeDays(p.deadline)} (${fmtDate(p.deadline)}), avancement ${progressOf(d, p)} %.`);
  for (const k of depositsDue) lines.push(`🟠 Contrat **${k.title}** : acompte de ${money(k.deposit_amount, c.currency)} non encore reçu.`);
  return lines;
}

/* ------------------------------ Résumé global ------------------------------ */

export function summary(c: Ctx) {
  const { data: d } = c;
  const t = today(c);
  const y = String(c.today.getFullYear());
  const month = t.slice(0, 7);
  const active = d.projects.filter((p) => p.status === "active");
  const avg = active.length ? Math.round(active.reduce((s, p) => s + progressOf(d, p), 0) / active.length) : 0;
  const caYear = sum(d.payments.filter((p) => p.paid_on.startsWith(y)));
  const caMonth = sum(d.payments.filter((p) => p.paid_on.startsWith(month)));
  const open = d.invoices.filter((i) => isOpen(i.status));
  const overdue = open.filter((i) => i.due_date && i.due_date < t);
  const expYear = sum(d.expenses.filter((e) => e.spent_on.startsWith(y)));
  const expMonth = sum(d.expenses.filter((e) => e.spent_on.startsWith(month)));

  if (!d.projects.length && !d.invoices.length && !d.clients.length) {
    return "Votre espace est encore vide. Commencez par **ajouter un client** et **créer un projet** (vous pouvez me le demander : « Crée un projet Site web pour le client Dupont avec un budget de 2 000 000 Ar »).";
  }

  const events: { date: string; text: string }[] = [];
  d.tasks.filter((x) => x.status !== "done" && x.due_date && x.due_date >= t).forEach((x) => events.push({ date: x.due_date!, text: `Tâche « ${x.title} » (${projectName(d, x.project_id)})` }));
  d.projects.filter((p) => p.deadline && p.deadline >= t && ["active", "planned"].includes(p.status)).forEach((p) => events.push({ date: p.deadline!, text: `Échéance du projet « ${p.name} »` }));
  open.filter((i) => i.due_date && i.due_date >= t).forEach((i) => events.push({ date: i.due_date!, text: `Facture ${i.number} — ${money(rem(i), c.currency)} restant (${clientName(d, i.client_id)})` }));
  events.sort((a, b) => a.date.localeCompare(b.date));

  const al = alerts(c);
  return [
    `## Situation au ${fmtDate(t)}`,
    `**Projets** : ${active.length} en cours (avancement moyen **${avg} %**), ${d.projects.filter((p) => p.status === "done").length} terminé(s), ${d.projects.filter((p) => p.status === "planned").length} planifié(s).`,
    `**Chiffre d’affaires encaissé** : ${money(caYear, c.currency)} sur l’année, dont ${money(caMonth, c.currency)} ce mois-ci.`,
    `**À encaisser** : ${money(sumRem(open), c.currency)} (${open.length} facture(s)${overdue.length ? `, dont ${overdue.length} en retard pour ${money(sumRem(overdue), c.currency)}` : ""}).`,
    upcomingTotal(c) > 0 ? `**Prochains paiements attendus** (contrats non encore facturés) : ${money(upcomingTotal(c), c.currency)}. Dites « Quels sont mes prochains paiements ? » pour le détail.` : "",
    fixedCharges(c) > 0 ? `**Charges fixes** : ${money(fixedCharges(c), c.currency)} par mois (${d.recurring.filter((r) => r.active).length} charge(s) récurrente(s)).` : "",
    `**Dépenses** : ${money(expMonth, c.currency)} ce mois-ci, ${money(expYear, c.currency)} sur l’année.`,
    `**Résultat net de l’année** : ${money(caYear - expYear, c.currency)}.`,
    al.length ? `### Points d’attention\n${al.map((l) => `- ${l}`).join("\n")}` : "### Points d’attention\nAucun retard ni échéance critique. Tout est sous contrôle ✅",
    events.length ? `### Prochaines échéances\n${events.slice(0, 6).map((e) => `- **${fmtDate(e.date)}** (${relativeDays(e.date)}) — ${e.text}`).join("\n")}` : "",
  ].filter(Boolean).join("\n\n");
}

/* ------------------------------ Dépenses ------------------------------ */

export function spending(c: Ctx, p: Period, opts: { project?: Project } = {}) {
  const { data: d } = c;
  const scope = (e: Expense) => !opts.project || e.project_id === opts.project.id;
  const cur = d.expenses.filter((e) => scope(e) && inRange(e.spent_on, p.from, p.to));
  const prev = d.expenses.filter((e) => scope(e) && inRange(e.spent_on, p.prevFrom, p.prevTo));
  const total = sum(cur);
  const prevTotal = sum(prev);
  const title = `## Analyse des dépenses — ${p.label}${opts.project ? ` (projet ${opts.project.name})` : ""}`;
  if (!cur.length) return `${title}\n\nAucune dépense enregistrée sur cette période.`;

  const days = Math.max(1, Math.round((new Date(p.to).getTime() - new Date(p.from).getTime()) / 86400000) + 1);
  const byCat = new Map<string, number>();
  const byCatPrev = new Map<string, number>();
  cur.forEach((e) => byCat.set(e.category, (byCat.get(e.category) ?? 0) + e.amount));
  prev.forEach((e) => byCatPrev.set(e.category, (byCatPrev.get(e.category) ?? 0) + e.amount));
  const cats = [...byCat.entries()].sort((a, b) => b[1] - a[1]);
  const dTot = delta(total, prevTotal);

  const insights: string[] = [];
  const [topName, topVal] = cats[0];
  insights.push(`Le poste **${topName}** représente **${pct((topVal / total) * 100)}** des dépenses (${money(topVal, c.currency)}).`);
  if (cats.length > 1 && (topVal + cats[1][1]) / total > 0.7) insights.push(`Deux postes (« ${cats[0][0]} » et « ${cats[1][0]} ») concentrent plus de 70 % du total : c’est là que se trouvent vos principales marges d’économie.`);
  const rises = cats.map(([k, v]) => ({ k, v, pv: byCatPrev.get(k) ?? 0 })).filter((x) => x.pv > 0 && x.v > x.pv * 1.25 && x.v - x.pv > total * 0.05).sort((a, b) => b.v - b.pv - (a.v - a.pv));
  if (rises[0]) insights.push(`Hausse notable sur **${rises[0].k}** : ${money(rises[0].v, c.currency)} contre ${money(rises[0].pv, c.currency)} sur la période précédente (+${pct(((rises[0].v - rises[0].pv) / rises[0].pv) * 100)}).`);
  const falls = cats.length ? [...byCatPrev.entries()].filter(([k, pv]) => (byCat.get(k) ?? 0) < pv * 0.75 && pv > total * 0.05).sort((a, b) => b[1] - a[1]) : [];
  if (falls[0]) insights.push(`Baisse sur **${falls[0][0]}** par rapport à la période précédente.`);
  if (dTot !== null && dTot > 20) insights.push("Les dépenses progressent nettement : vérifiez qu’elles correspondent à des projets facturés.");
  const unassigned = sum(cur.filter((e) => !e.project_id));
  if (!opts.project && unassigned / total > 0.5) insights.push(`${pct((unassigned / total) * 100)} des dépenses ne sont rattachées à aucun projet : les affecter améliorerait le calcul de rentabilité.`);

  const top5 = [...cur].sort((a, b) => b.amount - a.amount).slice(0, 5);
  const byProject = new Map<string, number>();
  cur.forEach((e) => e.project_id && byProject.set(e.project_id, (byProject.get(e.project_id) ?? 0) + e.amount));

  return [
    title,
    `**Total : ${money(total, c.currency)}** · période précédente : ${money(prevTotal, c.currency)} (${arrow(dTot)}) · moyenne ${money(total / days, c.currency)} / jour · ${cur.length} dépense(s).`,
    "### Répartition par catégorie",
    table(["Catégorie", "Montant", "Part", "Évolution"], cats.map(([k, v]) => [k, money(v, c.currency), pct((v / total) * 100), (byCatPrev.get(k) ?? 0) ? arrow(delta(v, byCatPrev.get(k)!)) : "—"])),
    "### Plus grosses dépenses",
    table(["Date", "Description", "Catégorie", "Montant"], top5.map((e) => [fmtDate(e.spent_on), e.description ?? e.vendor ?? "—", e.category, money(e.amount, c.currency)])),
    byProject.size && !opts.project ? `### Par projet\n${[...byProject.entries()].sort((a, b) => b[1] - a[1]).map(([id, v]) => `- **${projectName(d, id)}** : ${money(v, c.currency)}`).join("\n")}` : "",
    `### Analyse\n${insights.map((i) => `- ${i}`).join("\n")}`,
  ].filter(Boolean).join("\n\n");
}

/* ------------------------------ Chiffre d’affaires ------------------------------ */

export function revenue(c: Ctx, p: Period, opts: { client?: Client } = {}) {
  const { data: d } = c;
  const invOf = new Map(d.invoices.map((i) => [i.id, i]));
  const scope = (x: { invoice_id: string }) => !opts.client || invOf.get(x.invoice_id)?.client_id === opts.client.id;
  const pays = d.payments.filter(scope);
  const cur = pays.filter((x) => inRange(x.paid_on, p.from, p.to));
  const prev = pays.filter((x) => inRange(x.paid_on, p.prevFrom, p.prevTo));
  const total = sum(cur);
  const prevTotal = sum(prev);
  const open = d.invoices.filter((i) => (!opts.client || i.client_id === opts.client.id) && isOpen(i.status));
  const overdue = open.filter((i) => i.due_date && i.due_date < today(c));
  const title = `## Chiffre d’affaires — ${p.label}${opts.client ? ` (client ${opts.client.name})` : ""}`;

  const months = new Map<string, number>();
  cur.forEach((x) => months.set(x.paid_on.slice(0, 7), (months.get(x.paid_on.slice(0, 7)) ?? 0) + x.amount));
  const monthRows = [...months.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  const best = [...months.entries()].sort((a, b) => b[1] - a[1])[0];

  const byClient = new Map<string, number>();
  if (!opts.client) cur.forEach((x) => { const cid = invOf.get(x.invoice_id)?.client_id; if (cid) byClient.set(cid, (byClient.get(cid) ?? 0) + x.amount); });

  const lines = [
    title,
    `**Encaissé : ${money(total, c.currency)}** · période précédente : ${money(prevTotal, c.currency)} (${arrow(delta(total, prevTotal))}) · ${cur.length} paiement(s) reçu(s).`,
    `**Reste à encaisser** : ${money(sumRem(open), c.currency)} (${open.length} facture(s)${overdue.length ? `, dont ${overdue.length} en retard : ${money(sumRem(overdue), c.currency)}` : ""}).`,
  ];
  if (monthRows.length > 1) {
    const max = Math.max(...monthRows.map((m) => m[1]));
    lines.push("### Par mois", table(["Mois", "Encaissé", ""], monthRows.map(([m, v]) => [`${m.slice(5)}/${m.slice(0, 4)}`, money(v, c.currency), "█".repeat(Math.max(1, Math.round((v / max) * 12)))])));
    if (best) lines.push(`Meilleur mois : **${best[0].slice(5)}/${best[0].slice(0, 4)}** (${money(best[1], c.currency)}).`);
  }
  if (byClient.size) lines.push("### Principaux clients", [...byClient.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([id, v]) => `- **${clientName(d, id)}** : ${money(v, c.currency)} (${pct((v / total) * 100)})`).join("\n"));
  if (!cur.length) lines.push("Aucun encaissement sur cette période.");
  return lines.join("\n\n");
}

/* ------------------------------ Factures ------------------------------ */

export function invoices(c: Ctx, filter: "overdue" | "unpaid" | "paid" | "all", opts: { client?: Client; project?: Project } = {}) {
  const { data: d } = c;
  const t = today(c);
  let list = d.invoices.filter((i) => (!opts.client || i.client_id === opts.client.id) && (!opts.project || i.project_id === opts.project.id));
  const titles = { overdue: "Factures en retard", unpaid: "Factures à encaisser", paid: "Factures payées", all: "Factures" };
  if (filter === "overdue") list = list.filter((i) => isOpen(i.status) && i.due_date && i.due_date < t);
  if (filter === "unpaid") list = list.filter((i) => isOpen(i.status));
  if (filter === "paid") list = list.filter((i) => i.status === "paid");
  list = [...list].sort((a, b) => (a.due_date ?? "9").localeCompare(b.due_date ?? "9"));
  const head = `## ${titles[filter]}${opts.client ? ` — ${opts.client.name}` : ""}${opts.project ? ` — ${opts.project.name}` : ""}`;
  if (!list.length) return `${head}\n\n${filter === "overdue" ? "Aucune facture en retard 🎉" : "Aucune facture correspondante."}`;
  return [
    head,
    `**${list.length} facture(s)** · montant **${money(sum(list), c.currency)}** · reste à encaisser **${money(sumRem(list), c.currency)}**.`,
    table(["N°", "Client", "Type", "Échéance", "Montant", "Reste", "Statut"], list.slice(0, 25).map((i) => [i.number, clientName(d, i.client_id), tr(i.kind), `${fmtDate(i.due_date)}${isOpen(i.status) && i.due_date ? ` (${relativeDays(i.due_date)})` : ""}`, money(i.amount, c.currency), money(rem(i), c.currency), tr(i.status)])),
    list.length > 25 ? `… ${list.length - 25} autre(s). Utilisez « Exporte mes factures » pour tout obtenir.` : "",
    filter === "overdue" ? "Conseil : relancez ces clients en priorité ; je peux marquer une facture comme payée dès réception (« Enregistre un paiement de 500 000 Ar sur la facture INV-… »)." : "",
  ].filter(Boolean).join("\n\n");
}

/* ------------------------------ Projets ------------------------------ */

export function projectDetail(c: Ctx, p: Project) {
  const { data: d } = c;
  const tasks = d.tasks.filter((x) => x.project_id === p.id);
  const inv = d.invoices.filter((i) => i.project_id === p.id);
  const exp = d.expenses.filter((e) => e.project_id === p.id);
  const kc = d.contracts.filter((k) => k.project_id === p.id);
  const pr = progressOf(d, p);
  const left = daysTo(c, p.deadline);
  const received = sumPaid(inv);
  const expenses = sum(exp);
  const late = tasks.filter((x) => x.status !== "done" && x.due_date && x.due_date < today(c));
  const verdict =
    p.status === "done" ? "Projet terminé." :
    left !== null && left < 0 ? `⚠️ Échéance dépassée de ${-left} jour(s).` :
    left !== null && left <= 7 && pr < 80 ? `⚠️ Échéance dans ${left} jour(s) pour ${pr} % d’avancement : risque de retard.` :
    late.length ? `⚠️ ${late.length} tâche(s) en retard.` : "Le projet avance normalement.";
  return [
    `## ${p.name}`,
    `**Client** : ${clientName(d, p.client_id)} · **Statut** : ${tr(p.status)} · **Échéance** : ${p.deadline ? `${fmtDate(p.deadline)} (${relativeDays(p.deadline)})` : "non définie"}`,
    `**Avancement : ${pr} %** (${tasks.filter((x) => x.status === "done").length}/${tasks.length} tâches terminées) — ${verdict}`,
    tasks.length ? table(["Tâche", "Statut", "Échéance", "Poids"], tasks.map((x) => [x.title, tr(x.status), x.due_date ? fmtDate(x.due_date) : "—", x.weight])) : "Aucune tâche : ajoutez-en pour que l’avancement soit calculé automatiquement.",
    `### Finances`,
    `Budget ${money(p.budget, c.currency)} · facturé ${money(sum(inv), c.currency)} · encaissé ${money(received, c.currency)} · dépenses ${money(expenses, c.currency)} · **marge ${money(received - expenses, c.currency)}**.`,
    kc.length ? `Contrat : ${kc.map((k) => `**${k.title}** (${tr(k.status)}, acompte ${money(k.deposit_amount, c.currency)} ${k.deposit_paid ? "reçu" : "non reçu"}, livraison ${fmtDate(k.delivery_date)})`).join(" ; ")}.` : "",
    `[Ouvrir la fiche du projet](/projects/${p.id})`,
  ].filter(Boolean).join("\n\n");
}

export function projects(c: Ctx, filter: "all" | "late" | "active" | "done" = "all", opts: { client?: Client } = {}) {
  const { data: d } = c;
  const t = today(c);
  let list = d.projects.filter((p) => !opts.client || p.client_id === opts.client.id);
  if (filter === "late") list = list.filter((p) => ["active", "planned"].includes(p.status) && ((p.deadline && p.deadline < t) || d.tasks.some((x) => x.project_id === p.id && x.status !== "done" && x.due_date && x.due_date < t)));
  if (filter === "active") list = list.filter((p) => p.status === "active");
  if (filter === "done") list = list.filter((p) => p.status === "done");
  list = [...list].sort((a, b) => (a.deadline ?? "9").localeCompare(b.deadline ?? "9"));
  const head = `## ${filter === "late" ? "Projets en retard" : filter === "done" ? "Projets terminés" : filter === "active" ? "Projets en cours" : "Projets"}${opts.client ? ` — ${opts.client.name}` : ""}`;
  if (!list.length) return `${head}\n\n${filter === "late" ? "Aucun projet en retard 🎉" : "Aucun projet correspondant."}`;
  return [
    head,
    table(["Projet", "Client", "Avancement", "Échéance", "Statut"], list.map((p) => [`[${p.name}](/projects/${p.id})`, clientName(d, p.client_id), `${progressOf(d, p)} %`, p.deadline ? `${fmtDate(p.deadline)} (${relativeDays(p.deadline)})` : "—", tr(p.status)])),
    `Dites « Détail du projet <nom> » pour obtenir les tâches et les finances d’un projet.`,
  ].join("\n\n");
}

/* ------------------------------ Tâches ------------------------------ */

export function tasks(c: Ctx, filter: "late" | "todo" | "all", opts: { project?: Project } = {}) {
  const { data: d } = c;
  const t = today(c);
  let list = d.tasks.filter((x) => !opts.project || x.project_id === opts.project.id);
  if (filter === "late") list = list.filter((x) => x.status !== "done" && x.due_date && x.due_date < t);
  if (filter === "todo") list = list.filter((x) => x.status !== "done");
  list = [...list].sort((a, b) => (a.due_date ?? "9").localeCompare(b.due_date ?? "9"));
  const head = `## ${filter === "late" ? "Tâches en retard" : filter === "todo" ? "Tâches à faire" : "Tâches"}${opts.project ? ` — ${opts.project.name}` : ""}`;
  if (!list.length) return `${head}\n\n${filter === "late" ? "Aucune tâche en retard 🎉" : "Aucune tâche."}`;
  return [head, table(["Tâche", "Projet", "Échéance", "Priorité", "Statut"], list.slice(0, 30).map((x) => [x.title, projectName(d, x.project_id), x.due_date ? `${fmtDate(x.due_date)}${x.status !== "done" ? ` (${relativeDays(x.due_date)})` : ""}` : "—", tr(x.priority), tr(x.status)]))].join("\n\n");
}

/* ------------------------------ Clients ------------------------------ */

export function clientDetail(c: Ctx, cl: Client) {
  const { data: d } = c;
  const inv = d.invoices.filter((i) => i.client_id === cl.id);
  const billed = sum(inv);
  const paid = sumPaid(inv);
  const pr = d.projects.filter((p) => p.client_id === cl.id);
  const kc = d.contracts.filter((k) => k.client_id === cl.id);
  const qs = d.quotes.filter((q) => q.client_id === cl.id);
  return [
    `## ${cl.name}${cl.company ? ` — ${cl.company}` : ""}`,
    [cl.email, cl.phone, cl.address].filter(Boolean).join(" · ") || "Aucune coordonnée enregistrée.",
    `**Facturé** ${money(billed, c.currency)} · **encaissé** ${money(paid, c.currency)} · **reste à payer ${money(billed - paid, c.currency)}**. Dites « Prochain paiement de ${cl.name} » pour l’échéancier.`,
    pr.length ? `### Projets\n${pr.map((p) => `- [${p.name}](/projects/${p.id}) — ${progressOf(d, p)} %, échéance ${fmtDate(p.deadline)} (${tr(p.status)})`).join("\n")}` : "Aucun projet.",
    kc.length ? `### Contrats\n${kc.map((k) => `- ${k.title} — ${money(k.total_amount, c.currency)}, acompte ${money(k.deposit_amount, c.currency)} ${k.deposit_paid ? "reçu" : "en attente"}, livraison ${fmtDate(k.delivery_date)} (${tr(k.status)})`).join("\n")}` : "",
    qs.length ? `### Devis\n${qs.map((q) => `- ${q.number} — ${money(quoteTotals(q.items, q.tax_rate).total, c.currency)} (${tr(q.status)})`).join("\n")}` : "",
    `[Ouvrir la fiche client](/clients/${cl.id})`,
  ].filter(Boolean).join("\n\n");
}

export function clientsRanking(c: Ctx) {
  const { data: d } = c;
  if (!d.clients.length) return "## Clients\n\nAucun client enregistré.";
  const rows = d.clients.map((cl) => {
    const inv = d.invoices.filter((i) => i.client_id === cl.id);
    return { cl, billed: sum(inv), paid: sumPaid(inv), n: d.projects.filter((p) => p.client_id === cl.id).length };
  }).sort((a, b) => b.paid - a.paid);
  return ["## Clients", table(["Client", "Projets", "Facturé", "Encaissé", "Reste à payer"], rows.map((r) => [`[${r.cl.name}](/clients/${r.cl.id})`, r.n, money(r.billed, c.currency), money(r.paid, c.currency), money(r.billed - r.paid, c.currency)])), rows[0]?.paid ? `Meilleur client : **${rows[0].cl.name}** (${money(rows[0].paid, c.currency)} encaissés).` : ""].filter(Boolean).join("\n\n");
}

/* ------------------------------ Contrats et devis ------------------------------ */

export function contracts(c: Ctx, opts: { client?: Client } = {}) {
  const { data: d } = c;
  const list = d.contracts.filter((k) => !opts.client || k.client_id === opts.client.id);
  if (!list.length) return "## Contrats\n\nAucun contrat enregistré.";
  const pending = list.filter((k) => !k.deposit_paid && k.deposit_amount > 0 && k.status !== "cancelled");
  return [
    `## Contrats${opts.client ? ` — ${opts.client.name}` : ""}`,
    table(["Contrat", "Client", "Total", "Acompte", "Livraison", "Statut"], list.map((k) => [k.title, clientName(d, k.client_id), money(k.total_amount, c.currency), `${money(k.deposit_amount, c.currency)} ${k.deposit_paid ? "✓" : "…"}`, k.delivery_date ? `${fmtDate(k.delivery_date)} (${relativeDays(k.delivery_date)})` : "—", tr(k.status)])),
    pending.length ? `⚠️ Acomptes en attente : ${pending.map((k) => `${k.title} (${money(k.deposit_amount, c.currency)})`).join(", ")}.` : "Tous les acomptes ont été reçus.",
    "Chaque contrat peut être imprimé ou enregistré en PDF depuis la page « Contrats et devis ».",
  ].join("\n\n");
}

export function quotes(c: Ctx, opts: { client?: Client } = {}) {
  const { data: d } = c;
  const list = d.quotes.filter((q) => !opts.client || q.client_id === opts.client.id);
  if (!list.length) return "## Devis\n\nAucun devis enregistré.";
  return [
    `## Devis proforma${opts.client ? ` — ${opts.client.name}` : ""}`,
    table(["N°", "Client", "Total TTC", "Valable jusqu’au", "Statut"], list.map((q) => [q.number, clientName(d, q.client_id), money(quoteTotals(q.items, q.tax_rate).total, c.currency), fmtDate(q.valid_until), tr(q.status)])),
    `Devis acceptés : ${money(list.filter((q) => q.status === "accepted").reduce((s, q) => s + quoteTotals(q.items, q.tax_rate).total, 0), c.currency)}.`,
  ].join("\n\n");
}

/* ------------------------------ Rentabilité ------------------------------ */

export function profitability(c: Ctx) {
  const { data: d } = c;
  const y = String(c.today.getFullYear());
  const caYear = sum(d.payments.filter((x) => x.paid_on.startsWith(y)));
  const expYear = sum(d.expenses.filter((e) => e.spent_on.startsWith(y)));
  const rows = d.projects.map((p) => {
    const rec = sumPaid(d.invoices.filter((i) => i.project_id === p.id));
    const dep = sum(d.expenses.filter((e) => e.project_id === p.id));
    return { p, rec, dep, margin: rec - dep };
  }).filter((r) => r.rec || r.dep).sort((a, b) => b.margin - a.margin);
  return [
    `## Rentabilité (${y})`,
    `Encaissé **${money(caYear, c.currency)}** − dépenses **${money(expYear, c.currency)}** = **résultat net ${money(caYear - expYear, c.currency)}**${caYear > 0 ? ` (marge ${pct(((caYear - expYear) / caYear) * 100)})` : ""}.`,
    rows.length ? table(["Projet", "Encaissé", "Dépenses", "Marge"], rows.map((r) => [r.p.name, money(r.rec, c.currency), money(r.dep, c.currency), money(r.margin, c.currency)])) : "Aucun projet n’a encore de facture payée ou de dépense rattachée.",
  ].join("\n\n");
}

/* ------------------------------ Charges récurrentes ------------------------------ */

export const fixedCharges = (c: Ctx) => c.data.recurring.filter((r) => r.active).reduce((s, r) => s + monthlyEquivalent(r.amount, r.frequency), 0);

export function recurringList(c: Ctx) {
  const { data: d } = c;
  if (!d.recurring.length) return "## Charges récurrentes\n\nAucune charge récurrente enregistrée. Dites par exemple : « Ajoute une charge mensuelle de 150 000 Ar pour l’abonnement internet » ou ouvrez Finances → Charges récurrentes.";
  const active = d.recurring.filter((r) => r.active);
  const month = fixedCharges(c);
  const rows = [...d.recurring].sort((a, b) => Number(b.active) - Number(a.active) || b.amount - a.amount).map((r) => {
    const next = r.active ? nextDue(r.start_date, r.frequency, r.last_generated) : null;
    return [r.description, tr(r.frequency), money(r.amount, c.currency), r.category, r.active ? (next && (!r.end_date || next <= r.end_date) ? `${fmtDate(next)} (${relativeDays(next)})` : "terminée") : "en pause"];
  });
  const byCat = new Map<string, number>();
  active.forEach((r) => byCat.set(r.category, (byCat.get(r.category) ?? 0) + monthlyEquivalent(r.amount, r.frequency)));
  const top = [...byCat.entries()].sort((a, b) => b[1] - a[1])[0];
  return [
    "## Charges récurrentes",
    `**${active.length} charge(s) active(s)** · **${money(month, c.currency)} par mois** · soit **${money(month * 12, c.currency)} par an**.`,
    table(["Charge", "Périodicité", "Montant", "Catégorie", "Prochaine échéance"], rows),
    top ? `Premier poste : **${top[0]}** (${money(top[1], c.currency)} / mois, ${pct((top[1] / month) * 100)} des charges fixes).` : "",
    "Chaque échéance crée automatiquement une dépense. Vous pouvez en ajouter (« Ajoute une charge mensuelle de … pour … ») ou en suspendre une (« Mets en pause la charge Internet »).",
  ].filter(Boolean).join("\n\n");
}

/* ------------------------------ Paiements attendus ------------------------------ */

export type Expected = { date: string | null; label: string; client: string; amount: number; kind: "facture" | "tranche"; late: boolean; invoiceId?: string; number?: string; total?: number; contractId?: string; index?: number };

export function expectedPayments(c: Ctx, opts: { client?: Client } = {}): Expected[] {
  const { data: d } = c;
  const t = today(c);
  const paid = new Map(d.invoices.map((i) => [i.id, i.paid_amount]));
  const out: Expected[] = [];
  for (const i of d.invoices) {
    if (i.status === "paid" || (opts.client && i.client_id !== opts.client.id)) continue;
    out.push({ date: i.due_date, label: `Facture ${i.number}${i.paid_amount > 0 ? " (solde)" : ""}`, client: clientName(d, i.client_id), amount: rem(i), kind: "facture", late: !!i.due_date && i.due_date < t, invoiceId: i.id, number: i.number, total: i.amount });
  }
  for (const k of d.contracts) {
    if (k.status === "cancelled" || (opts.client && k.client_id !== opts.client.id)) continue;
    tranchesOf(k).forEach((tr_, idx) => {
      if (trancheState(idx, tr_, k.id, d.invoices, paid).kind !== "todo") return;
      out.push({ date: tr_.due_date, label: `${tr_.label} — ${k.title} (à facturer)`, client: clientName(d, k.client_id), amount: tr_.amount, kind: "tranche", late: !!tr_.due_date && tr_.due_date < t, contractId: k.id, index: idx });
    });
  }
  return out.sort((a, b) => (a.date ?? "9999").localeCompare(b.date ?? "9999"));
}

export const upcomingTotal = (c: Ctx) => expectedPayments(c).filter((e) => e.kind === "tranche").reduce((s, e) => s + e.amount, 0);

export function upcomingPayments(c: Ctx, opts: { client?: Client } = {}) {
  const list = expectedPayments(c, opts);
  const head = `## Paiements à recevoir${opts.client ? ` — ${opts.client.name}` : ""}`;
  if (!list.length) return `${head}\n\nAucun paiement en attente 🎉`;
  const t = today(c);
  const soon = iso(new Date(c.today.getFullYear(), c.today.getMonth(), c.today.getDate() + 30));
  const groups: [string, Expected[]][] = [
    ["🔴 En retard", list.filter((e) => e.late)],
    ["🟠 Dans les 30 prochains jours", list.filter((e) => !e.late && e.date && e.date >= t && e.date <= soon)],
    ["🔵 Plus tard", list.filter((e) => !e.late && e.date && e.date > soon)],
    ["⚪ Sans date d’échéance", list.filter((e) => !e.date)],
  ];
  const total = list.reduce((s, e) => s + e.amount, 0);
  const lines = [head, `**Total attendu : ${money(total, c.currency)}** (${list.length} paiement(s)), dont **${money(list.filter((e) => e.late).reduce((s, e) => s + e.amount, 0), c.currency)} en retard**.`];
  for (const [title, items] of groups) {
    if (!items.length) continue;
    lines.push(`### ${title}`, table(["Échéance", "Paiement", "Client", "Montant"], items.slice(0, 15).map((e) => [e.date ? `${fmtDate(e.date)} (${relativeDays(e.date)})` : "—", e.label, e.client, money(e.amount, c.currency)])));
  }
  lines.push("Retrouvez le détail, l’historique et les récapitulatifs dans la page [Facturation](/billing).");
  return lines.join("\n\n");
}

/** « Et le paiement suivant ? » : état de l’échéancier de chaque contrat (acompte reçu, prochain paiement…). */
export function nextPayment(c: Ctx, opts: { client?: Client; project?: Project; contract?: Contract } = {}) {
  const { data: d } = c;
  const list = d.contracts.filter((k) => k.status !== "cancelled" && (!opts.contract || k.id === opts.contract.id) && (!opts.client || k.client_id === opts.client.id) && (!opts.project || k.project_id === opts.project.id));
  const head = `## Prochain paiement${opts.client ? ` — ${opts.client.name}` : ""}${opts.project ? ` — ${opts.project.name}` : ""}`;
  if (!list.length) return `${head}\n\nAucun contrat correspondant. ${upcomingPayments(c, opts).replace(/^##.*\n\n/, "")}`;
  const paid = new Map(d.invoices.map((i) => [i.id, i.paid_amount]));
  const blocks = list.map((k) => {
    const tr_ = tranchesOf(k);
    const total = tr_.reduce((s, x) => s + x.amount, 0) || k.total_amount;
    const states = tr_.map((x, i) => trancheState(i, x, k.id, d.invoices, paid));
    const received = states.reduce((s, x) => s + x.paid, 0);
    const next = states.findIndex((x) => x.kind !== "paid");
    const lines = tr_.map((x, i) => {
      const st = states[i];
      const icon = st.kind === "paid" ? "✅" : i === next ? "➡️" : "⏳";
      const when = x.due_date ? ` — échéance ${fmtDate(x.due_date)} (${relativeDays(x.due_date)})` : "";
      const state = st.kind === "paid" ? "payé" : st.kind === "partial" ? `partiellement payé, reste ${money(st.remaining, c.currency)}` : st.kind === "invoiced" ? `facturé (${(st.invoice as Invoice).number}), en attente` : "pas encore facturé";
      return `- ${icon} **${x.label}** : ${money(x.amount, c.currency)}${when} · ${state}`;
    });
    const verdict = next === -1
      ? "🎉 Contrat entièrement payé."
      : `**Prochain paiement : ${tr_[next].label} — ${money(states[next].remaining, c.currency)}**${tr_[next].due_date ? `, à recevoir le ${fmtDate(tr_[next].due_date)}` : ""}.${states[next].kind === "todo" ? ` Dites « Génère la facture de ${tr_[next].label.toLowerCase()} pour ${clientName(d, k.client_id)} » ou utilisez le bouton « Facturer » dans [Contrats](/documents).` : ""}`;
    return [`### ${k.title} — ${clientName(d, k.client_id)}`, `Reçu **${money(received, c.currency)}** sur **${money(total, c.currency)}** (${pct(total ? (received / total) * 100 : 0)}).`, lines.join("\n"), verdict].join("\n\n");
  });
  return [head, ...blocks].join("\n\n");
}

export function paymentsReceived(c: Ctx, opts: { client?: Client } = {}) {
  const { data: d } = c;
  const inv = new Map(d.invoices.map((i) => [i.id, i]));
  const list = d.payments.filter((p) => !opts.client || inv.get(p.invoice_id)?.client_id === opts.client.id).sort((a, b) => b.paid_on.localeCompare(a.paid_on));
  const head = `## Paiements reçus${opts.client ? ` — ${opts.client.name}` : ""}`;
  if (!list.length) return `${head}\n\nAucun paiement enregistré.`;
  return [head, `**${list.length} paiement(s)** pour **${money(sum(list), c.currency)}**.`, table(["Date", "Facture", "Client", "Moyen", "Montant"], list.slice(0, 20).map((p) => [fmtDate(p.paid_on), inv.get(p.invoice_id)?.number ?? "—", clientName(d, inv.get(p.invoice_id)?.client_id ?? null), methodLabel(p.method), money(p.amount, c.currency)])), "Historique complet : page [Facturation](/billing?tab=payments)."].join("\n\n");
}

/** Relances de paiement à envoyer (préparées automatiquement par Orbit). */
export function relancesList(c: Ctx, client?: Client) {
  const { data: d, currency } = c;
  const inv = new Map(d.invoices.map((i) => [i.id, i]));
  const list = d.reminders.filter((r) => !r.sent_at && !r.dismissed_at && inv.has(r.invoice_id) && (!client || inv.get(r.invoice_id)!.client_id === client.id));
  if (!list.length) return `## Relances\n\nAucune relance à envoyer${client ? ` pour **${client.name}**` : ""} : Orbit en prépare automatiquement avant l’échéance, le jour J et après le retard.\n\n[Ouvrir les relances](/billing?tab=relances)`;
  const rows = list.map((r) => {
    const i = inv.get(r.invoice_id)!;
    return [clientName(d, i.client_id), i.number, fmtDate(i.due_date), stepLabel(r.step, r.offset_days), money(Math.max(0, i.amount - i.paid_amount), currency)];
  });
  const first = list[0];
  const fi = inv.get(first.invoice_id)!;
  const msg = relanceMessage({ step: first.step, offset: first.offset_days, client: clientName(d, fi.client_id), number: fi.number, remaining: Math.max(0, fi.amount - fi.paid_amount), total: fi.amount, dueDate: fi.due_date, currency, sender: c.name, business: "", payment: "" });
  return `## Relances à envoyer\n\n**${list.length}** relance(s) prête(s) :\n\n${table(["Client", "Facture", "Échéance", "Étape", "Reste"], rows)}\n\nExemple de message pour **${clientName(d, fi.client_id)}** :\n\n> ${msg.body.split("\n").filter(Boolean).slice(0, 3).join(" ")}\n\n[Envoyer par e-mail ou WhatsApp](/billing?tab=relances)`;
}
