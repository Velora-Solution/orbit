import { money } from "../format";
import * as A from "./analysis";
import type { Client, Project } from "./data";
import { langOf } from "./talk";

/** Habillage conversationnel : une phrase d’introduction tirée des données, puis une question de relance. */

const MG_WORDS = /\b(ny|dia|ve|aho|ianao|misaotra|azafady|tsara|faktiora|tetikasa|mba|manao ahoana|salama|inona|firy|aiza|vola|lany|tsy|efa|mbola|veloma|antsoy|asehoy)\b/i;
export const isMalagasy = (m: string) => (m.match(new RegExp(MG_WORDS.source, "gi")) ?? []).length >= 1;

function pick<T>(arr: T[], seed: string): T {
  let h = 7;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return arr[h % arr.length];
}

const plural = (n: number, one: string, many = one + "s") => `${n} ${n > 1 ? many : one}`;

function situation(c: A.Ctx) {
  const d = c.data;
  const today = c.today.toISOString().slice(0, 10);
  const open = d.invoices.filter((i) => i.status !== "paid" && i.amount - i.paid_amount > 0.005);
  const late = open.filter((i) => i.due_date && i.due_date < today);
  const rest = open.reduce((s, i) => s + (i.amount - i.paid_amount), 0);
  const lateTasks = d.tasks.filter((t) => t.status !== "done" && t.due_date && t.due_date < today);
  const active = d.projects.filter((p) => !["done", "completed", "cancelled"].includes(p.status));
  return { open, late, rest, lateTasks, active, lateRest: late.reduce((s, i) => s + (i.amount - i.paid_amount), 0) };
}

/** Phrase d’accueil personnalisée avec l’essentiel à retenir. */
export function briefing(c: A.Ctx, mg = false): string {
  const s = situation(c);
  const bits: string[] = [];
  if (s.active.length) bits.push(mg ? `tetikasa ${s.active.length} an-dalana` : `${plural(s.active.length, "projet")} en cours`);
  if (s.late.length) bits.push(mg ? `faktiora ${s.late.length} tara (${money(s.lateRest, c.currency)})` : `${plural(s.late.length, "facture")} en retard (${money(s.lateRest, c.currency)})`);
  else if (s.open.length) bits.push(mg ? `${money(s.rest, c.currency)} mbola handray` : `${money(s.rest, c.currency)} encore à encaisser`);
  if (s.lateTasks.length) bits.push(mg ? `asa ${s.lateTasks.length} tara` : `${plural(s.lateTasks.length, "tâche")} en retard`);
  if (!bits.length) return mg ? "Mbola milamina daholo ny zavatra rehetra." : "Tout est calme pour le moment.";
  return (mg ? "Ankehitriny: " : "En ce moment : ") + bits.join(", ") + ".";
}

/** Conversation légère (salutations, remerciements, « ça va ? », « qui es-tu ? »…). Renvoie null si ce n’est pas du bavardage. */
export function smallTalk(message: string, t: string, name: string, c: A.Ctx): { text: string; suggestions: string[] } | null {
  const words = t.split(/\s+/).filter(Boolean).length;
  const mg = isMalagasy(message);
  const brief = briefing(c, mg);
  const S = ["Fais un résumé de ma situation", "Quelles factures sont impayées ?", "Où en sont mes projets ?", "Quelles tâches sont en retard ?"];
  if (words <= 6 && /^(bonjour|salut|hello|bonsoir|coucou|hey|salama|manao ahoana|mbola tsara|akory)\b/.test(t)) {
    const hour = c.today.getHours();
    const hi = mg ? `Manao ahoana ${name}! 😊` : hour >= 18 ? `Bonsoir ${name} ! 🌙` : hour < 5 ? `Bonjour ${name} ! 🌙` : `Bonjour ${name} ! ☀️`;
    const ask = mg ? "Inona no azoko atao ho anao androany? Azonao anontaniana ny tetikasa, faktiora, lany…" : pick(["Par quoi voulez-vous commencer ?", "Que puis-je faire pour vous aujourd’hui ?", "Dites-moi ce dont vous avez besoin — je m’en occupe."], message);
    return { text: `${hi}\n\n${brief}\n\n${ask}`, suggestions: S };
  }
  if (/\b(ca va|comment vas[- ]tu|comment allez[- ]vous|tu vas bien|ca roule|izay tsara|manao ahoana ianao)\b/.test(t) && words <= 8) {
    return { text: mg ? `Tsara ihany aho, misaotra! 😊 ${brief}\n\nInona no hanaovana ankehitriny?` : `Ça va très bien, merci de demander ! 😊 Et vous, ${name} ?\n\n${brief}\n\nOn regarde quelque chose ensemble ?`, suggestions: S };
  }
  if (/^(merci|misaotra|super|parfait|genial|top|excellent|bravo|ok merci|nickel|cool|tres bien|tsara)\b/.test(t) && words <= 5 && !/\bve\b/i.test(message) && !/\?/.test(message)) {
    return { text: mg ? pick(["Tsy misy fisaorana! 😊 Raha mila zavatra hafa ianao dia eto foana aho.", "Faly aho nanampy! Misy zavatra hafa ve?"], message) : pick([`Avec plaisir ${name} ! 😊 Si vous voulez, je peux aussi regarder vos factures en retard ou l’avancement de vos projets.`, "Content d’avoir pu aider ! Une autre question ? Je peux creuser n’importe quel projet, client ou facture.", "Je vous en prie ! Dites-moi si je peux faire autre chose."], message), suggestions: S };
  }
  if (/^(au revoir|a bientot|bye|a plus|bonne (journee|soiree|nuit)|veloma|salut a plus)\b/.test(t) && words <= 5) {
    return { text: mg ? "Veloma! Mandehana soa 👋 Eto foana aho rehefa mila." : `À bientôt ${name} ! Bonne continuation 👋 Je reste là dès que vous avez besoin.`, suggestions: S.slice(0, 2) };
  }
  if (/\b(qui es[- ]tu|tu es qui|c'?est quoi orbit|presente[- ]toi|qui etes[- ]vous|iza ianao)\b/.test(t)) {
    return { text: mg ? "Izaho no mpanampy anatiny an'i Orbit. Fantatro ny tetikasa, mpanjifa, faktiora, lany ary kaontrao rehetra ao aminao, ary afaka mamaly, mamorona na manova zavatra ho anao. 😊" : "Je suis l’assistant intégré d’Orbit 😊 Je connais tous vos projets, clients, contrats, devis, factures et dépenses. Je peux répondre à vos questions, vous alerter, et créer ou modifier des éléments pour vous — simplement en discutant.\n\nPar exemple, demandez-moi « Où en sont mes projets ? » ou « J’ai dépensé 45 000 Ar en repas ».", suggestions: S };
  }
  if (/^(ok|d'accord|dacord|entendu|compris|oui|ouais|tsara ihany)\b/.test(t) && words <= 3) {
    return { text: mg ? "Eny! Inona no manaraka?" : "Très bien. Qu’est-ce que je peux regarder pour vous ensuite ?", suggestions: S };
  }
  return null;
}

type Opts = { project?: Project; client?: Client; message: string };

/** Phrase d’introduction adaptée au sujet, calculée à partir des données. */
function lead(intent: string, c: A.Ctx, o: Opts): string {
  const s = situation(c);
  const mg = isMalagasy(o.message);
  const m = (a: string[]) => pick(a, o.message + intent);
  if (!mg && langOf(o.message) === "en") {
    const en: Record<string, string> = {
      projects: `Here is where your projects stand, ${c.name}. You have **${s.active.length}** ongoing${s.lateTasks.length ? ` and ${s.lateTasks.length} late task${s.lateTasks.length > 1 ? "s" : ""}` : ""}.`,
      "projects-active": "Here are your ongoing projects:", "projects-late": "Here are your late projects:", "projects-done": "Here are your completed projects:",
      project: o.project ? `Here is the summary of **${o.project.name}**, ${A.progressOf(c.data, o.project)} % done.` : "",
      invoices: s.open.length ? `**${money(s.rest, c.currency)}** is still to be collected across **${s.open.length}** invoice${s.open.length > 1 ? "s" : ""}${s.late.length ? `, **${money(s.lateRest, c.currency)}** of it overdue` : ""}. Details:` : "No unpaid invoices.",
      "invoices-overdue": "Here are your overdue invoices:", "invoices-paid": "Here are the invoices already paid:",
      summary: `Here is your situation, ${c.name}.`, alerts: "Here is what needs your attention first:",
      tasks: s.lateTasks.length ? `You have **${s.lateTasks.length}** late task${s.lateTasks.length > 1 ? "s" : ""}. Here are your tasks:` : "Here are your tasks to do:",
      "tasks-late": s.lateTasks.length ? `You have **${s.lateTasks.length}** late task${s.lateTasks.length > 1 ? "s" : ""}:` : "No late tasks.",
      clients: `Here are your clients, ranked by revenue (${c.data.clients.length} in total).`, client: o.client ? `Here is **${o.client.name}**'s profile:` : "",
      revenue: "Here is what you collected:", spending: "Here is where your money goes:", profit: "Here is your profitability:",
      expected: "Here is what is due to come in:", payments: "Here are the payments received:", relances: "Here is the status of your reminders:",
      contracts: "Here are your contracts:", quotes: "Here are your quotes:", recurring: "Here are your recurring charges:",
    };
    return en[intent] ?? "";
  }
  if (mg) {
    const map: Record<string, string> = {
      projects: `Ity ny toetran'ny tetikasanao, ${c.name}.`, project: "Ity ny antsipiriany:", invoices: "Jereo ny faktiora:", "invoices-overdue": "Ireto ny faktiora tara:",
      summary: "Ity ny fanangonana ny toe-javatra:", spending: "Ireto ny lany:", revenue: "Ity ny vola niditra:", tasks: "Ireto ny asa:", clients: "Ireto ny mpanjifa:", alerts: "Ireto ny zavatra mila jerena:",
    };
    return map[intent] ?? "";
  }
  switch (intent) {
    case "projects": case "projects-active": case "projects-late": case "projects-done": {
      const late = s.active.filter((p) => A.progressOf(c.data, p) < 100 && p.deadline && p.deadline < c.today.toISOString().slice(0, 10));
      if (!c.data.projects.length) return "Vous n’avez pas encore de projet.";
      return m([`Voici où en sont vos projets, ${c.name}.`, `Faisons le point sur vos projets.`]) + ` Vous en avez **${s.active.length}** en cours${late.length ? `, dont **${late.length}** en retard sur l’échéance` : ""}${s.lateTasks.length ? ` et ${plural(s.lateTasks.length, "tâche")} à rattraper` : ""}.`;
    }
    case "project": return o.project ? m([`Voici le point sur **${o.project.name}**.`, `Je vous résume **${o.project.name}**.`]) + ` Il est avancé à **${A.progressOf(c.data, o.project)} %**.` : "";
    case "invoices": case "invoices-overdue": case "invoices-paid":
      if (intent === "invoices-paid") return m(["Voici les factures déjà réglées.", "Bonne nouvelle, voici ce qui est déjà payé."]);
      return s.open.length ? m([`Il vous reste **${money(s.rest, c.currency)}** à encaisser sur **${plural(s.open.length, "facture")}**${s.late.length ? ` — dont **${money(s.lateRest, c.currency)}** en retard` : ""}. Voici le détail :`, `Regardons vos factures : **${money(s.rest, c.currency)}** sont encore attendus${s.late.length ? ` et **${plural(s.late.length, "facture")}** ${s.late.length > 1 ? "sont" : "est"} en retard` : ""}.`]) : "Bonne nouvelle : toutes vos factures sont réglées ✅";
    case "summary": return m([`Voici la situation, ${c.name}.`, `Je fais le tour de vos chiffres, ${c.name}.`]) + " " + briefing(c);
    case "alerts": return s.late.length || s.lateTasks.length ? "Voici ce qui demande votre attention en priorité :" : "";
    case "tasks": case "tasks-late": return s.lateTasks.length ? `Vous avez **${plural(s.lateTasks.length, "tâche")}** en retard. Voici vos tâches :` : "Voici vos tâches à faire :";
    case "clients": return `Voici vos clients, classés par chiffre d’affaires (${c.data.clients.length} au total).`;
    case "client": return o.client ? `Voici la fiche de **${o.client.name}** :` : "";
    case "revenue": return m(["Voici vos encaissements.", "Regardons ce que vous avez encaissé."]);
    case "spending": return m(["Voici où part votre argent.", "Je regarde vos dépenses."]);
    case "profit": return "Voici votre rentabilité :";
    case "expected": return "Voici ce qui doit rentrer prochainement :";
    case "payments": return "Voici les paiements reçus :";
    case "relances": return "Voici l’état de vos relances :";
    case "contracts": return "Voici vos contrats :";
    case "quotes": return "Voici vos devis :";
    case "recurring": return "Voici vos charges récurrentes :";
    case "next-payment": return "";
    default: return "";
  }
}

/** Question de relance naturelle pour poursuivre la discussion. */
function follow(intent: string, c: A.Ctx, o: Opts): string {
  const s = situation(c);
  const mg = isMalagasy(o.message);
  if (mg) return "\n\nIo ve no nokasainao, sa misy zavatra hafa ho jerena?";
  if (langOf(o.message) === "en") return ["projects", "projects-active", "projects-late", "invoices", "invoices-overdue", "summary", "spending", "revenue", "tasks", "tasks-late", "clients", "alerts"].includes(intent) ? "\n\nWant me to dig into a specific point?" : "";
  switch (intent) {
    case "projects": case "projects-active": case "projects-late": return s.lateTasks.length ? "\n\nVoulez-vous que je détaille les tâches en retard, ou que j’ouvre un projet en particulier ?" : "\n\nDites-moi le nom d’un projet si vous voulez le détail de ses tâches et de ses factures.";
    case "project": return "\n\nJe peux aussi ajouter une tâche à ce projet ou regarder ses factures. Que préférez-vous ?";
    case "invoices": case "invoices-overdue": return s.late.length ? "\n\nVoulez-vous que je prépare les relances pour les factures en retard ?" : "\n\nSouhaitez-vous enregistrer un paiement reçu ?";
    case "summary": return s.late.length || s.lateTasks.length ? "\n\nPar quoi voulez-vous commencer : les retards de paiement ou les tâches à rattraper ?" : "\n\nOn creuse un point en particulier ?";
    case "spending": return "\n\nJe peux comparer avec le mois précédent ou détailler une catégorie si vous voulez.";
    case "revenue": return "\n\nVoulez-vous le détail par client ou la comparaison avec le mois dernier ?";
    case "tasks": case "tasks-late": return "\n\nVoulez-vous que j’ajoute une tâche ou que je marque l’une d’elles comme terminée ?";
    case "clients": return "\n\nDonnez-moi le nom d’un client pour voir sa fiche, ses projets et ce qu’il vous doit.";
    case "alerts": return "\n\nPar quoi voulez-vous qu’on commence ?";
    default: return "";
  }
}

export function frame(text: string, intent: string, c: A.Ctx, o: Opts): string {
  const l = lead(intent, c, o);
  // L’analyse propose déjà une piste (« Dites … ») : inutile d’en ajouter une seconde.
  const f = /Dites [«"]/.test(text) ? "" : follow(intent, c, o);
  return (l ? l + "\n\n" : "") + text + f;
}
