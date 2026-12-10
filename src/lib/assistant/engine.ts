import { localize, localizeSuggestions } from "./i18n";
import { isOpen } from "../billing";
import type { SupabaseClient } from "@supabase/supabase-js";
import { ENTITIES, type EntityName } from "../entities";
import { fmtDate, iso, money } from "../format";
import { tr } from "../i18n";
import { insertRecord, updateRecord } from "../records";
import * as A from "./analysis";
import { toFrench } from "./lexicon";
import { loadAll, type Client, type Data, type Project } from "./data";
import { amountAfter, findMatches, no, norm, parseAmounts, parseDate, parsePeriod, yes } from "./nlp";
import { webSearch } from "./web";
import { frame, smallTalk } from "./chat";
import { coachReply, isCoach } from "./coach";
import { fallback, helpText, langOf, talk } from "./talk";
import { addPayment, addRefund, cancelInvoice, createTrancheInvoice } from "../payments";
import { methodLabel, tranchesOf, trancheState } from "../billing";

export type Pending = {
  kind: "create" | "delete" | "payment" | "tranche" | "refund" | "cancel";
  entity: EntityName;
  id?: string;
  values?: Record<string, unknown>;
  label: string;
  invoiceId?: string;
  amount?: number;
  method?: string;
  paidOn?: string;
  contractId?: string;
  index?: number;
};
export type AssistantContext = { intent?: string; amount?: number };
export type Reply = { text: string; suggestions?: string[]; pending?: Pending | null; context?: AssistantContext };

type Input = {
  supabase: SupabaseClient;
  message: string;
  pending?: Pending | null;
  context?: AssistantContext;
  currency: string;
  name: string;
};

const HELP = (name: string) => `Bonjour ${name} 👋 Je suis l’assistant intégré d’Orbit. Je connais **tous vos projets, clients, contrats, devis, factures et dépenses**, et je travaille directement sur vos données (aucun service externe).

**Ce que je sais faire**
- **Synthèses et analyses** : « Fais un résumé de ma situation », « Analyse mes dépenses du mois », « Quel est mon chiffre d’affaires cette année ? », « Quelle est ma rentabilité ? »
- **Suivi** : « Où en sont mes projets ? », « Quelles tâches sont en retard ? », « Factures impayées », « Détail du projet Site web », « Fiche du client Dupont »
- **Actions** : « Crée un projet Boutique en ligne pour Dupont avec un budget de 3 000 000 Ar pour le 15 mars », « Ajoute la tâche Maquettes au projet Boutique avant vendredi », « J’ai dépensé 45 000 Ar en repas », « Marque la facture INV-2026-0003 comme payée »
- **Paiements** : « Quel est le prochain paiement de Rakoto ? », « Quels sont mes paiements à recevoir ? », « Rakoto a payé 50 % de la facture INV-2026-0003 par MVola », « Génère la facture de solde pour Rakoto »
- **Charges récurrentes** : « Mes charges récurrentes », « Ajoute une charge mensuelle de 150 000 Ar pour l’abonnement internet », « Mets en pause la charge Internet »
- **Exports** : « Exporte mes factures en CSV », « Génère un rapport complet »
- **Recherche web** : « Recherche sur internet : TVA à Madagascar »

Vous pouvez m’écrire en **français** ou en **malagasy** (ex. « Asehoy ny faktiora tsy voaloa », « Firy ny lany tamin’ny volana lasa ? », « Mamorona tetikasa vaovao… »).

Dites-moi ce dont vous avez besoin.`;

const SUGGEST_MAIN = ["Fais un résumé de ma situation", "Analyse mes dépenses du mois", "Quelles factures sont impayées ?", "Où en sont mes projets ?"];

const ENTITY_WORDS: [RegExp, EntityName][] = [
  [/\b(taches?|todo)\b/, "tasks"],
  [/\b(projets?)\b/, "projects"],
  [/\b(clients?)\b/, "clients"],
  [/\b(factures?)\b/, "invoices"],
  [/\b(depenses?|frais)\b/, "expenses"],
  [/\b(contrats?)\b/, "contracts"],
  [/\b(devis|proforma)\b/, "quotes"],
];
const entityIn = (t: string): EntityName | null => ENTITY_WORDS.find(([re]) => re.test(t))?.[1] ?? null;

const LINK: Record<EntityName, (id: string) => string> = {
  clients: (id) => `/clients/${id}`,
  projects: (id) => `/projects/${id}`,
  tasks: () => "/projects",
  contracts: () => "/documents",
  quotes: () => "/documents?tab=quotes",
  invoices: () => "/finances",
  expenses: () => "/finances?tab=expenses",
  recurring_charges: () => "/finances?tab=recurring",
  savings_goals: () => "/savings",
};

/* ------------------------------ Point d’entrée ------------------------------ */

export async function answer(input: Input): Promise<Reply> {
  const r = await answerFr(input);
  const l = langOf(input.message);
  return l === "fr" ? r : { ...r, text: localize(r.text, l), suggestions: localizeSuggestions(r.suggestions, l) };
}

async function answerFr(input: Input): Promise<Reply> {
  const { supabase, pending } = input;
  const message = toFrench(input.message);
  const t = norm(message);

  // Réponse à une demande de confirmation
  if (pending) {
    if (yes(message) || yes(input.message)) return execute(supabase, pending, input.currency, input.name);
    if (no(message) || no(input.message)) return { text: "D’accord, j’annule cette action. Rien n’a été modifié.", suggestions: SUGGEST_MAIN };
  }

  const lang = langOf(input.message);
  if (/\b(aide|help|que sais[- ]tu|que peux[- ]tu|tu sais faire|tes capacites|fonctionnalites|comment (ca )?(marche|fonctionne))\b/.test(t) && !/\b(comment (ca )?(marche|fonctionne))\b.*\b(facture|projet)\b/.test(t)) return { text: lang === "fr" ? HELP(input.name) : helpText(lang, input.name), suggestions: SUGGEST_MAIN };

  const data = await loadAll(supabase);
  const c: A.Ctx = { data, currency: input.currency, today: new Date(), name: input.name };

  // Conversation, humour, états d’âme, glossaire (fr / en / mg)
  const talked = talk(input.message, c);
  if (talked) return { ...talked, context: input.context };

  // Recherche web (explicite ou question de culture générale)
  const web = webQuery(message, t);
  if (web) return doWeb(web);

  if (isCoach(input.message, input.context)) {
    const coached = coachReply(input.message, c, input.context);
    if (coached) return coached;
  }

  const chat = smallTalk(input.message, t, input.name, c) ?? smallTalk(message, t, input.name, c);
  if (chat) return { ...chat, context: input.context };

  if (/\b(export\w*|telecharg\w*|csv|rapport|pdf|imprim\w*)\b/.test(t)) return doExport(t);
  const rec = await doRecurringUpdate(supabase, message, t, c);
  if (rec) return rec;
  const payR = doPayment(message, t, c);
  if (payR) return payR;
  const refundR = doRefundOrCancel(message, t, c);
  if (refundR) return refundR;
  const tranche = doTrancheInvoice(message, t, c);
  if (tranche) return tranche;
  if (/\b(supprime\w*|efface\w*|retire\w*|enleve\w*)\b/.test(t)) return doDelete(message, data);
  if (/\b(j'ai (depense|paye|achete|regle)|cree\w*|creer|ajoute\w*|ajouter|nouveau|nouvelle|enregistre\w*|note[rz]?|planifie\w*|programme\w*)\b/.test(t)) {
    const r = await doCreate(message, t, c);
    if (r) return r;
  }
  const upd = await doUpdate(supabase, message, t, c);
  if (upd) return upd;

  return analyse(message, t, c, input.context, input.message);
}

/* ------------------------------ Analyses ------------------------------ */

function analyse(message: string, t: string, c: A.Ctx, ctx?: AssistantContext, original = message): Reply {
  const { data } = c;
  const ctx0 = original;
  const client = bestClient(message, data);
  // Un projet n’est visé que si son nom apparaît vraiment (« où en sont mes projets » ≠ la fiche d’un projet).
  const named = bestProject(message, data);
  const project = named && (norm(message).includes(norm(named.name)) || !/\b(projets|etat|etats|ou en (sont|est)|liste|tous|toutes|avancement des)\b/.test(t)) ? named : undefined;
  const has = (re: RegExp) => re.test(t);
  const ret = (text: string, intent: string, suggestions?: string[]): Reply => ({ text: frame(text, intent, c, { project, client, message: ctx0 }), context: { intent }, suggestions: suggestions ?? SUGGEST_MAIN });

  let intent: string | null = null;
  if (has(/\b(charges? (recurrentes?|fixes?|mensuelles?|periodiques?)|abonnements?|recurrent\w*|depenses? (fixes?|mensuelles?|recurrentes?)|loyers?)\b/) && !has(/\bfactur/)) intent = "recurring";
  else if (has(/\b(prochains? paiements?|paiements? suivants?|prochaine? (tranche|echeance de paiement)|apres l'acompte|echeancier|prochain versement|reste a payer apres)\b/)) intent = "next-payment";
  else if (has(/\b(paiements? (a recevoir|attendus?|prevus?|en attente|a venir)|encaissements? (a venir|prevus?|attendus?)|prochains? encaissements?|qui (me )?doit|argent attendu|a encaisser)\b/)) intent = "expected";
  else if (has(/\b(paiements? (recus?|effectues?|encaisses?)|historique (des )?(paiements?|versements?|encaissements?)|derniers? paiements?|versements?)\b/)) intent = "payments";
  else if (has(/\b(relances?|rappels? (de |des )?(paiements?|factures?)|a relancer|qui relancer|relancer)\b/)) intent = "relances";
  else if (has(/\b(devis|proforma)\b/)) intent = "quotes";
  else if (has(/\b(contrats?|acomptes?|signature)\b/) && !has(/\bfactur/)) intent = "contracts";
  else if (has(/\b(factur\w*|impaye\w*|relance\w*|a encaisser|reste a payer|a payer|reglement)\b/)) intent = has(/\bretard|impaye|echue?s?|relance/) ? "invoices-overdue" : has(/\bpayee?s?\b/) && !has(/impaye/) ? "invoices-paid" : "invoices";
  else if (has(/\b(taches?|a faire|todo|checklist)\b/)) intent = has(/retard|depass/) ? "tasks-late" : "tasks";
  else if (has(/\b(rentab\w*|marge|benefice|profit|resultat net)\b/)) intent = "profit";
  else if (has(/\b(depens\w*|frais|charges?|couts?|achats?|sorties? d'argent)\b/)) intent = "spending";
  else if (has(/\b(chiffre d'affaires|ca|revenus?|recettes?|encaisse\w*|gagn\w*|entrees? d'argent|ventes?)\b/)) intent = "revenue";
  else if (has(/\b(projets?|avancement|progression|livraison|planning)\b/)) intent = project ? "project" : has(/retard|depass/) ? "projects-late" : has(/\ben cours|actifs?\b/) ? "projects-active" : has(/termine/) ? "projects-done" : "projects";
  else if (has(/\b(clients?|fideles?)\b/)) intent = client ? "client" : "clients";
  else if (has(/\b(alertes?|urgent\w*|priorites?|a surveiller|que dois[- ]je|retards?|attention|echeances?|deadlines?)\b/)) intent = "alerts";
  else if (has(/\b(resume|situation|bilan|point sur|etat des lieux|tableau de bord|vue d'ensemble|synthese|comment va|ou en suis|recapitul\w*|panorama)\b/)) intent = "summary";
  else if (project) intent = "project";
  else if (client) intent = "client";
  else if (ctx?.intent && /\b(et|aussi|pareil|meme chose)\b|^(et |en |pour |sur |ce |cette |le mois|l'annee)/.test(t)) intent = ctx.intent;

  switch (intent) {
    case "recurring":
      return ret(A.recurringList(c), "recurring", ["Analyse mes dépenses du mois", "Ajoute une charge mensuelle de 50 000 Ar pour Internet", "Quels sont mes prochains paiements ?"]);
    case "next-payment":
      return ret(A.nextPayment(c, { client, project }), "next-payment", ["Quels sont mes prochains paiements ?", "Historique des paiements reçus", "Quelles factures sont en retard ?"]);
    case "expected":
      return ret(A.upcomingPayments(c, { client }), "expected", ["Historique des paiements reçus", "Quelles factures sont en retard ?", "Quel est le prochain paiement de mes clients ?"]);
    case "relances":
      return ret(A.relancesList(c, client), "relances", ["Quelles factures sont en retard ?", "Quels sont mes prochains paiements ?"]);
    case "payments":
      return ret(A.paymentsReceived(c, { client }), "payments", ["Quels sont mes prochains paiements ?", "Quel est mon chiffre d’affaires cette année ?"]);
    case "summary":
      return ret(A.summary(c), "summary", ["Analyse mes dépenses du mois", "Quelle est ma rentabilité ?", "Génère un rapport complet"]);
    case "alerts": {
      const al = A.alerts(c);
      return ret(al.length ? `## Points d’attention\n\n${al.map((l) => `- ${l}`).join("\n")}` : "## Points d’attention\n\nAucun retard ni échéance critique dans les 7 prochains jours ✅", "alerts");
    }
    case "spending": {
      const p = parsePeriod(message, c.today, "30d");
      return ret(A.spending(c, p, { project }), "spending", ["Et le mois dernier ?", "Et cette année ?", "Exporte mes dépenses en CSV"]);
    }
    case "revenue": {
      const p = parsePeriod(message, c.today, "year");
      return ret(A.revenue(c, p, { client }), "revenue", ["Et le mois dernier ?", "Quelles factures sont impayées ?", "Quelle est ma rentabilité ?"]);
    }
    case "profit":
      return ret(A.profitability(c), "profit", ["Analyse mes dépenses de l’année", "Chiffre d’affaires cette année"]);
    case "invoices-overdue":
      return ret(A.invoices(c, "overdue", { client, project }), "invoices");
    case "invoices-paid":
      return ret(A.invoices(c, "paid", { client, project }), "invoices");
    case "invoices":
      return ret(A.invoices(c, /\b(toutes?|liste)\b/.test(t) ? "all" : "unpaid", { client, project }), "invoices", ["Quelles factures sont en retard ?", "Exporte mes factures en CSV"]);
    case "tasks-late":
      return ret(A.tasks(c, "late", { project }), "tasks");
    case "tasks":
      return ret(A.tasks(c, "todo", { project }), "tasks");
    case "project":
      return project ? ret(A.projectDetail(c, project), "project", ["Quelles tâches sont en retard ?", "Où en sont mes projets ?"]) : ret(A.projects(c), "projects");
    case "projects-late":
      return ret(A.projects(c, "late", { client }), "projects");
    case "projects-active":
      return ret(A.projects(c, "active", { client }), "projects");
    case "projects-done":
      return ret(A.projects(c, "done", { client }), "projects");
    case "projects":
      return ret(A.projects(c, "all", { client }), "projects", ["Quels projets sont en retard ?", "Quelle est ma rentabilité ?"]);
    case "client":
      return client ? ret(A.clientDetail(c, client), "client") : ret(A.clientsRanking(c), "clients");
    case "clients":
      return ret(A.clientsRanking(c), "clients");
    case "contracts":
      return ret(A.contracts(c, { client }), "contracts");
    case "quotes":
      return ret(A.quotes(c, { client }), "quotes");
  }

  // Compréhension partielle : réponse de repli dans la langue de l’utilisateur
  const q = message.trim().replace(/[?!.\s]+$/, "");
  return { ...fallback(original, langOf(original), q), context: ctx };
}

/** Client dont un mot du nom (ex. « Rakoto » pour « Rakoto Jean ») figure dans le message, s’il est unique. */
const tokenClient = (m: string, d: Data): Client | undefined => {
  const words = new Set(norm(m).split(/[^a-z0-9]+/));
  const hits = d.clients.filter((x) => norm(x.name).split(/\s+/).some((tk) => tk.length >= 3 && words.has(tk)));
  return hits.length === 1 ? hits[0] : undefined;
};
const bestClient = (m: string, d: Data): Client | undefined => findMatches(m, d.clients, (x) => x.name, 0.8)[0]?.item ?? findMatches(m, d.clients.filter((x) => x.company), (x) => x.company ?? "", 0.8)[0]?.item ?? tokenClient(m, d);
const bestProject = (m: string, d: Data): Project | undefined => findMatches(m, d.projects, (x) => x.name, 0.8)[0]?.item;

/* ------------------------------ Web ------------------------------ */

function webQuery(message: string, t: string): string | null {
  const explicit = message.match(/^\s*(?:peux[- ]tu |pouvez[- ]vous )?(?:recherche|cherche|trouve)(?:r|z)?\s*(?:(?:sur )?(?:internet|le web|le net|google|en ligne|web)\s*)?[:\-–]?\s*(.+)$/i);
  const wantsWeb = /\b(internet|le web|google|en ligne|web)\b/.test(t) || /^(recherche|cherche|trouve)\b/.test(t);
  if (explicit && wantsWeb) {
    const q = explicit[1].replace(/^(?:sur |a propos de |à propos de |concernant |des? infos? (?:sur|à propos de) )/i, "").trim();
    if (q.length > 2 && !/\b(mes|mon|ma)\b.*\b(projets?|clients?|factures?|depenses?|taches?)\b/.test(norm(q))) return q;
  }
  const w = message.match(/^\s*recherche web\s*:\s*(.+)$/i);
  if (w) return w[1].trim();
  const know = message.match(/^\s*(?:qu'?est[- ]ce que?|c'est quoi|qui est|qui etait|definition de|d[ée]finition de|que signifie|explique(?:-moi)?)\s+(?:un |une |le |la |les |l'|d'|de |du )?(.{3,})$/i);
  if (know && !/\b(mon|ma|mes)\b/.test(t) && !/\b(depenses?|revenus?|factures?|projets?|clients?|taches?|paiements?|contrats?|devis|ce mois|cette annee|situation)\b/.test(t)) return know[1].replace(/[?!.]+$/, "").trim();
  return null;
}

async function doWeb(query: string): Promise<Reply> {
  const r = await webSearch(query);
  const alt = `https://duckduckgo.com/?q=${encodeURIComponent(query)}`;
  if (!r) return { text: `Je n’ai trouvé aucun résultat exploitable pour « ${query} » (ou le service de recherche est momentanément injoignable).\n\n[Lancer la recherche dans le navigateur](${alt})`, suggestions: SUGGEST_MAIN };
  return {
    text: [`## Recherche web : ${query}`, r.summary || "Aucun résumé direct ; voici les sources les plus pertinentes.", r.sources.length ? `**Sources**\n${r.sources.map((s) => `- [${s.title}](${s.url})`).join("\n")}` : "", `[Voir plus de résultats sur le web](${alt})`, `_Informations issues de sources publiques : vérifiez-les avant de les utiliser dans un document officiel._`].filter(Boolean).join("\n\n"),
    suggestions: SUGGEST_MAIN,
  };
}

/* ------------------------------ Export ------------------------------ */

function doExport(t: string): Reply {
  if (/\b(rapport|bilan|synthese|complet|pdf)\b/.test(t) && !/\bcsv\b/.test(t)) {
    return { text: "Votre rapport est prêt : il rassemble la situation, les projets, les factures à encaisser et les dépenses. Ouvrez-le puis utilisez **Imprimer / Enregistrer en PDF**.\n\n[Ouvrir le rapport complet](/print/rapport)", suggestions: ["Exporte mes factures en CSV"] };
  }
  const e = entityIn(t);
  if (e) return { text: `Voici l’export CSV de vos ${ENTITIES[e].label.toLowerCase()} :\n\n[Télécharger ${ENTITIES[e].label.toLowerCase()}.csv](/api/export?entity=${e})\n\nLe fichier s’ouvre dans Excel ou Google Sheets.`, suggestions: SUGGEST_MAIN };
  const all = (Object.keys(ENTITIES) as EntityName[]).map((k) => `- [${ENTITIES[k].label} (CSV)](/api/export?entity=${k})`).join("\n");
  return { text: `Que souhaitez-vous exporter ? Voici les exports disponibles :\n\n${all}\n- [Rapport complet (PDF)](/print/rapport)`, suggestions: ["Génère un rapport complet", "Exporte mes factures en CSV"] };
}

/* ------------------------------ Création ------------------------------ */

const confirmReply = (p: Pending, lines: string[]): Reply => ({
  text: `Je m’apprête à **${p.kind === "delete" ? "supprimer" : p.kind === "payment" || p.kind === "refund" ? "enregistrer" : p.kind === "cancel" ? "annuler" : p.kind === "tranche" ? "générer" : "créer"}** :\n\n${lines.map((l) => `- ${l}`).join("\n")}\n\n**Confirmez-vous ?**`,
  pending: p,
  suggestions: ["Oui, confirmer", "Non, annuler"],
});

const CATEGORY_RULES: [RegExp, string][] = [
  [/repas|restaurant|resto|dejeuner|diner|cafe|nourriture|boisson/, "Repas"],
  [/logiciel|abonnement|licence|saas|application|hebergement|domaine|figma|adobe/, "Logiciels"],
  [/transport|essence|carburant|taxi|bus|billet|deplacement|voyage/, "Transport"],
  [/internet|wifi|telephone|forfait|credit telma|mobile|data/, "Internet et téléphone"],
  [/fourniture|papier|bureau|stylo|cartouche|imprimante|materiel/, "Fournitures de bureau"],
  [/salaire|paie|prestataire|freelance/, "Salaires"],
  [/formation|atelier|activite|evenement|conference|seminaire/, "Activité"],
  [/cadeau|recompense|prime|bonus/, "Récompenses"],
];

async function doCreate(message: string, t: string, c: A.Ctx): Promise<Reply | null> {
  const { data } = c;
  const date = parseDate(message, c.today);
  let rest = message;
  if (date) rest = rest.replace(new RegExp(date.match.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"), " ");
  const amounts = parseAmounts(rest);
  const clientHit = findMatches(message, data.clients, (x) => x.name, 0.8)[0]?.item;
  const projectHit = findMatches(message, data.projects, (x) => x.name, 0.8)[0]?.item;
  const endName = String.raw`(?=\s+(?:pour|chez|avec|delai|d[eé]lai|deadline|[eé]ch[eé]ance|budget|avant|d'ici|du client|le client|[aà] livrer|le \d|au projet|dans le projet|montant|de \d)\b|[,;]|$)`;
  const quoted = (kw: string) => new RegExp(`${kw}\\s+(?:nomm[eé]e?\\s+|appel[eé]e?\\s+|intitul[eé]e?\\s+)?(?:["«“](.+?)["»”]|(.+?))${endName}`, "i");
  const pick = (m: RegExpMatchArray | null) => (m ? (m[1] ?? m[2] ?? "").trim() : "");

  /* Charge récurrente */
  const freqHit = /\b(mensuel\w*|chaque mois|tous les mois|par mois|hebdomadaire\w*|chaque semaine|toutes les semaines|trimestriel\w*|annuel\w*|chaque annee|par an|tous les ans)\b/.exec(t);
  if (amounts.length > 0 && (/\bcharges?\s+(recurrentes?|fixes?|mensuelles?|hebdomadaires?|trimestrielles?|annuelles?)\b|\b(abonnement|loyer)\b/.test(t) || (freqHit && /\b(depense|charge|frais)\b/.test(t)))) {
    const f = freqHit?.[1] ?? "mensuel";
    const frequency = /hebdo|semaine/.test(f) ? "weekly" : /trimestr/.test(f) ? "quarterly" : /annu|an\b|annee|ans/.test(f) ? "yearly" : "monthly";
    const amount = (amounts.find((a) => a.hasUnit) ?? amounts[0]).value;
    const cat = CATEGORY_RULES.find(([re]) => re.test(t))?.[1] ?? (/loyer|bureau/.test(t) ? "Fournitures de bureau" : /salaire/.test(t) ? "Salaires" : "Autre");
    const m = rest.match(/\b(?:pour|de l'|du|des|:)\s+(?:["«“](.+?)["»”]|([a-zéèêàâîôûç0-9' -]{3,50}?))(?=\s+(?:a partir|à partir|depuis|le|du|au|dès|des|commen\w+)\b|[,.;]|$)/i);
    const rawName = (m?.[1] ?? m?.[2] ?? "").trim();
    const name = (rawName && !/^\d/.test(rawName) ? rawName : /abonnement/.test(t) ? "Abonnement" : /loyer/.test(t) ? "Loyer" : cat !== "Autre" ? cat : "Charge récurrente").replace(/^(un |une |le |la |les |des |l'|d')\s*/i, "");
    const values = { description: name.charAt(0).toUpperCase() + name.slice(1), amount, frequency, category: cat, start_date: date?.iso ?? iso(c.today), active: true, project_id: projectHit?.id ?? null };
    return confirmReply({ kind: "create", entity: "recurring_charges", values, label: `charge récurrente « ${values.description} »` }, [`**Charge récurrente** : ${values.description}`, `Montant : ${money(amount, c.currency)} · ${tr(frequency).toLowerCase()} · catégorie : ${cat}`, `Première échéance : ${fmtDate(values.start_date)} (une dépense sera créée automatiquement à chaque échéance)`]);
  }

  const isExpense = /\b(j'ai (depense|paye|achete|regle)|depense|frais)\b/.test(t) && !/\b(analys\w*|liste|montre|combien)\b/.test(t) && amounts.length > 0;

  /* Dépense */
  if (isExpense) {
    const amount = (amounts.find((a) => a.hasUnit) ?? amounts[0]).value;
    const cat = CATEGORY_RULES.find(([re]) => re.test(t))?.[1] ?? "Autre";
    const desc = (pick(rest.match(/(?:pour|en|de)\s+(?:["«“](.+?)["»”]|([a-zéèêàâîôûç' -]{3,40}?))(?=\s+(?:le|du|au|sur|pour le projet|dans|\d)|[,.;]|$)/i)).trim() || cat).replace(/^(un|une|le|la|les|des)\s+/i, "");
    const values = { description: desc.charAt(0).toUpperCase() + desc.slice(1), amount, category: cat, spent_on: date?.iso ?? iso(c.today), project_id: projectHit?.id ?? null };
    return confirmReply({ kind: "create", entity: "expenses", values, label: `dépense de ${money(amount, c.currency)}` }, [`**Dépense** : ${values.description}`, `Montant : ${money(amount, c.currency)} · catégorie : ${cat} · date : ${fmtDate(values.spent_on)}`, projectHit ? `Projet : ${projectHit.name}` : "Projet : aucun"]);
  }

  /* Tâche */
  if (/\b(taches?)\b/.test(t) && !/\bprojet\s+[^\s]+\s+(?:pour|avec)\b/.test(t)) {
    const title = pick(message.match(quoted("t[aâ]ches?")));
    if (!title) return { text: "Quelle est la tâche à ajouter ? Exemple : « Ajoute la tâche *Maquettes* au projet *Site web* avant vendredi ».", suggestions: SUGGEST_MAIN };
    if (!projectHit) return { text: `À quel projet rattacher la tâche « ${title} » ? Précisez-le, par exemple : « Ajoute la tâche ${title} au projet ${data.projects[0]?.name ?? "Site web"} ».`, suggestions: data.projects.slice(0, 3).map((p) => `Ajoute la tâche ${title} au projet ${p.name}`) };
    const values = { title: title.charAt(0).toUpperCase() + title.slice(1), project_id: projectHit.id, due_date: date?.iso ?? null, status: "todo", priority: /urgent|important|prioritaire/.test(t) ? "high" : "medium", weight: 1 };
    return confirmReply({ kind: "create", entity: "tasks", values, label: `tâche « ${values.title} »` }, [`**Tâche** : ${values.title}`, `Projet : ${projectHit.name} · échéance : ${fmtDate(values.due_date)}`]);
  }

  /* Facture */
  if (/\b(factures?)\b/.test(t)) {
    const amount = (amounts.find((a) => a.hasUnit) ?? amounts[0])?.value;
    if (!amount) return { text: "Quel est le montant de la facture ? Exemple : « Crée une facture de 500 000 Ar pour Dupont à régler avant le 30 janvier ».", suggestions: SUGGEST_MAIN };
    const kind = /acompte/.test(t) ? "deposit" : /solde/.test(t) ? "balance" : "full";
    const values = { amount, client_id: clientHit?.id ?? projectHit?.client_id ?? null, project_id: projectHit?.id ?? null, kind, status: "unpaid", due_date: date?.iso ?? iso(new Date(c.today.getTime() + 30 * 86400000)) };
    return confirmReply({ kind: "create", entity: "invoices", values, label: `facture de ${money(amount, c.currency)}` }, [`**Facture** (${tr(kind)}) de ${money(amount, c.currency)}`, `Client : ${clientHit?.name ?? A.clientName(data, values.client_id as string | null)} · projet : ${projectHit?.name ?? "aucun"} · échéance : ${fmtDate(values.due_date)}`, "Le numéro sera attribué automatiquement."]);
  }

  /* Devis */
  if (/\b(devis|proforma)\b/.test(t)) {
    const amount = (amounts.find((a) => a.hasUnit) ?? amounts[0])?.value;
    if (!amount) return { text: "Quel est le montant du devis ? Exemple : « Crée un devis de 1 200 000 Ar pour Dupont pour la refonte du site ».", suggestions: SUGGEST_MAIN };
    let label = pick(message.match(/.*\b(?:pour|concernant)\s+(?:la |le |l'|les |des |une? )?([^,;]{4,60})$/i)) || "Prestation";
    if (clientHit && norm(label) === norm(clientHit.name)) label = "Prestation";
    const items = [{ description: label.charAt(0).toUpperCase() + label.slice(1), qty: 1, price: amount }];
    const values = { client_id: clientHit?.id ?? null, project_id: projectHit?.id ?? null, items, tax_rate: 0, status: "draft", issue_date: iso(c.today), valid_until: date?.iso ?? iso(new Date(c.today.getTime() + 30 * 86400000)) };
    return confirmReply({ kind: "create", entity: "quotes", values, label: `devis de ${money(amount, c.currency)}` }, [`**Devis proforma** de ${money(amount, c.currency)} — « ${items[0].description} »`, `Client : ${clientHit?.name ?? "aucun"} · valable jusqu’au ${fmtDate(values.valid_until)}`]);
  }

  /* Contrat */
  if (/\b(contrats?)\b/.test(t)) {
    const title = pick(message.match(quoted("contrats?"))) || (projectHit ? `Contrat — ${projectHit.name}` : "");
    const total = amountAfter(message, /(?:montant|total|de)/) ?? amounts[0]?.value;
    if (!title || !total) return { text: "Pour créer un contrat, indiquez au minimum l’intitulé et le montant. Exemple : « Crée un contrat Refonte site pour Dupont de 3 000 000 Ar, acompte de 30 %, livraison le 15 mars ».", suggestions: SUGGEST_MAIN };
    const accPct = message.match(/acompte\s*(?:de|:)?\s*(\d{1,2})\s*%/i);
    const acompte = accPct ? (total * +accPct[1]) / 100 : amountAfter(message, /acompte/) ?? 0;
    const values = { title, client_id: clientHit?.id ?? projectHit?.client_id ?? null, project_id: projectHit?.id ?? null, total_amount: total, deposit_amount: acompte, status: "draft", delivery_date: date?.iso ?? null };
    return confirmReply({ kind: "create", entity: "contracts", values, label: `contrat « ${title} »` }, [`**Contrat** : ${title}`, `Total ${money(total, c.currency)} · acompte ${money(acompte, c.currency)} · livraison ${fmtDate(values.delivery_date)}`, `Client : ${clientHit?.name ?? A.clientName(data, values.client_id as string | null)}`]);
  }

  /* Projet */
  if (/\b(projets?)\b/.test(t)) {
    const name = pick(message.match(quoted("projet")));
    if (!name) return { text: "Quel est le nom du projet ? Exemple : « Crée un projet Boutique en ligne pour Dupont, budget 3 000 000 Ar, pour le 15 mars ».", suggestions: SUGGEST_MAIN };
    const budget = amountAfter(message, /budget/) ?? 0;
    const values = { name: name.charAt(0).toUpperCase() + name.slice(1), client_id: clientHit?.id ?? null, deadline: date?.iso ?? null, budget, status: "active", start_date: iso(c.today) };
    return confirmReply({ kind: "create", entity: "projects", values, label: `projet « ${values.name} »` }, [`**Projet** : ${values.name}`, `Client : ${clientHit?.name ?? "aucun"} · échéance : ${fmtDate(values.deadline)} · budget : ${money(budget, c.currency)}`]);
  }

  /* Client */
  if (/\b(clients?)\b/.test(t)) {
    const name = pick(message.match(quoted("client")));
    if (!name) return { text: "Quel est le nom du client ? Exemple : « Ajoute le client Marie Rakoto, e-mail marie@exemple.com, téléphone 034 12 345 67 ».", suggestions: SUGGEST_MAIN };
    const email = message.match(/[\w.+-]+@[\w-]+\.[\w.-]+/)?.[0] ?? null;
    const phone = message.match(/(?:\+?\d[\d .-]{7,15}\d)/)?.[0]?.trim() ?? null;
    const values = { name: name.replace(/[\w.+-]+@[\w-]+\.[\w.-]+/, "").trim(), email, phone };
    if (data.clients.some((x) => norm(x.name) === norm(values.name))) return { text: `Le client **${values.name}** existe déjà : [ouvrir sa fiche](/clients/${data.clients.find((x) => norm(x.name) === norm(values.name))!.id}).`, suggestions: SUGGEST_MAIN };
    return confirmReply({ kind: "create", entity: "clients", values, label: `client « ${values.name} »` }, [`**Client** : ${values.name}`, `E-mail : ${email ?? "—"} · téléphone : ${phone ?? "—"}`]);
  }
  return null;
}

/* ------------------------------ Paiements ------------------------------ */

const METHOD_RULES: [RegExp, string][] = [[/mvola|m-vola/, "mvola"], [/orange money|orange/, "orange_money"], [/airtel/, "airtel_money"], [/virement|banque|bni|boa|bmoi/, "virement"], [/especes|cash|liquide/, "especes"], [/cheque/, "cheque"]];

/** « Rakoto a payé 500 000 Ar », « Enregistre un paiement de 50 % sur la facture INV-… » */
function doPayment(message: string, t: string, c: A.Ctx): Reply | null {
  const { data } = c;
  const question = /\b(quels?|quelles?|combien|liste\w*|montre\w*|historique|prochains?|suivants?|attendus?|a recevoir|a venir|recus?\b.*\?|echeancier)\b/.test(t) || t.includes("?");
  const acompteInv = /\bacompte\b/.test(t) && /\b(recu|encaisse|paye|regle)\b/.test(t);
  const payWord = /\b(a paye|ont paye|a verse|a regle|a solde|ont verse|j'ai recu|vient de payer|paiement de|enregistre\w* (un |le )?paiement|encaisse\w*|paye)\b/.test(t) || acompteInv;
  if (question || !payWord || /\b(depense|j'ai (depense|achete))\b/.test(t)) return null;
  const num = message.match(/\b(INV|DEV)-\d{4}-\d{3,5}\b/i)?.[0]?.toUpperCase();
  const cl = bestClient(message, data);
  const open = data.invoices.filter((i) => isOpen(i.status));
  let cand = num ? data.invoices.filter((i) => i.number.toUpperCase() === num) : open.filter((i) => !cl || i.client_id === cl.id);
  if (!num && !cl) {
    const k = findMatches(message, data.contracts, (x) => x.title, 0.7)[0]?.item;
    if (k) cand = open.filter((i) => i.contract_id === k.id);
    else return null;
  }
  const dateHit = parseDate(message, c.today);
  let clean = message.replace(/\b(INV|DEV)-\d{4}-\d{3,5}\b/gi, " ").replace(/\d+(?:[.,]\d+)?\s*%/g, " ");
  if (dateHit) clean = clean.replace(new RegExp(dateHit.match.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"), " ");
  const amounts = parseAmounts(clean);
  const stated = (amounts.find((a) => a.hasUnit) ?? amounts.find((a) => a.value >= 1000))?.value;
  const pctM = t.match(/(\d+(?:[.,]\d+)?)\s*%/);
  if (acompteInv && !num) {
    const dep = cand.filter((i) => i.kind === "deposit");
    if (dep.length) cand = dep;
  }
  cand = [...cand].sort((a, b) => (a.due_date ?? "9").localeCompare(b.due_date ?? "9"));
  if (!cand.length && acompteInv && !num) return null;
  if (!cand.length) return { text: num ? `Je ne trouve pas la facture **${num}**.` : `Aucune facture ouverte${cl ? ` pour **${cl.name}**` : ""}. Dites « Génère la facture d’acompte pour ${cl?.name ?? "mon client"} » si le contrat n’a pas encore été facturé.`, suggestions: ["Quels sont mes prochains paiements ?"] };
  let inv = cand[0];
  if (!num && cand.length > 1 && stated) inv = cand.find((i) => Math.abs(i.amount - i.paid_amount - stated) < 1) ?? cand[0];
  else if (!num && cand.length > 1 && !pctM) {
    return { text: `Plusieurs factures sont ouvertes${cl ? ` pour **${cl.name}**` : ""}. Précisez le numéro :\n\n${cand.slice(0, 6).map((i) => `- **${i.number}** — ${tr(i.kind)}, reste ${money(i.amount - i.paid_amount, c.currency)}`).join("\n")}`, suggestions: cand.slice(0, 3).map((i) => `Enregistre un paiement sur la facture ${i.number}`) };
  }
  if (inv.status === "paid") return { text: `La facture **${inv.number}** est déjà entièrement payée.`, suggestions: SUGGEST_MAIN };
  const remaining = inv.amount - inv.paid_amount;
  const full = /\b(payee?s?|solde\w*|totalite|en entier|integral\w*|complet\w*|reglee?s?)\b/.test(t) && !stated && !pctM;
  let amount = stated ?? (pctM ? Math.round((inv.amount * parseFloat(pctM[1].replace(",", "."))) / 100) : remaining);
  if (full) amount = remaining;
  if (amount > remaining + 0.5) return { text: `Le montant (${money(amount, c.currency)}) dépasse le reste à payer de la facture **${inv.number}** (${money(remaining, c.currency)}).`, suggestions: [`Enregistre un paiement de ${Math.round(remaining)} Ar sur la facture ${inv.number}`] };
  const method = METHOD_RULES.find(([re]) => re.test(t))?.[1] ?? "especes";
  const paidOn = dateHit?.iso ?? iso(c.today);
  const after = remaining - amount;
  return confirmReply({ kind: "payment", entity: "invoices", invoiceId: inv.id, amount, method, paidOn, label: `paiement de ${money(amount, c.currency)} sur ${inv.number}` }, [
    `**Paiement** de ${money(amount, c.currency)} sur la facture **${inv.number}** (${A.clientName(data, inv.client_id)})`,
    `Reçu le ${fmtDate(paidOn)}par ${methodLabel(method)}`,
    after > 0.5 ? `Reste à payer après ce paiement : ${money(after, c.currency)} (la facture passera en « Partielle »)` : "La facture sera soldée (« Payée »)",
  ]);
}

/** « Rembourse 100 000 Ar à Rakoto », « Annule la facture INV-2026-0004 » */
function doRefundOrCancel(message: string, t: string, c: A.Ctx): Reply | null {
  const { data } = c;
  if (t.includes("?") || /\b(quels?|quelles?|combien|liste\w*|montre\w*|historique)\b/.test(t)) return null;
  const refund = /\b(rembours\w*|restitu\w*|rend[sz]? l'argent)\b/.test(t);
  const cancel = /\b(annul\w*)\b/.test(t) && /\b(factur\w*|INV-\d{4})/i.test(message);
  if (!refund && !cancel) return null;
  const num = message.match(/\b(INV)-\d{4}-\d{3,5}\b/i)?.[0]?.toUpperCase();
  const cl = bestClient(message, data);
  let cand = num ? data.invoices.filter((i) => i.number.toUpperCase() === num) : data.invoices.filter((i) => !cl || i.client_id === cl.id);
  if (!num && !cl) return { text: `Pour quelle facture ? Donnez le numéro (ex. **INV-2026-0004**) ou le nom du client.`, suggestions: ["Quelles factures sont impayées ?"] };
  if (refund) cand = cand.filter((i) => i.paid_amount > 0.5);
  if (!cand.length) return { text: refund ? `Aucun paiement à rembourser${cl ? ` pour **${cl.name}**` : ""}.` : `Je ne trouve pas cette facture.`, suggestions: SUGGEST_MAIN };
  if (cand.length > 1 && !num) return { text: `Plusieurs factures correspondent. Précisez le numéro :\n\n${cand.slice(0, 6).map((i) => `- **${i.number}** — ${money(i.amount, c.currency)}, reçu ${money(i.paid_amount, c.currency)}`).join("\n")}`, suggestions: cand.slice(0, 3).map((i) => `${refund ? "Rembourse" : "Annule"} la facture ${i.number}`) };
  const inv = cand[0];
  const client = A.clientName(data, inv.client_id);
  if (cancel) {
    const got = inv.paid_amount;
    return confirmReply({ kind: "cancel", entity: "invoices", invoiceId: inv.id, amount: got, label: `annulation de la facture ${inv.number}` }, [
      `**Annulation** de la facture **${inv.number}** (${client}, ${money(inv.amount, c.currency)})`,
      got > 0.5 ? `Les **${money(got, c.currency)}** déjà reçus seront enregistrés en remboursement` : "Aucun paiement reçu : rien à rembourser",
      "La facture reste dans l’historique et pourra être réactivée",
    ]);
  }
  const clean = message.replace(/\b(INV)-\d{4}-\d{3,5}\b/gi, " ");
  const stated = parseAmounts(clean).find((a) => a.hasUnit || a.value >= 1000)?.value;
  const amount = stated ?? inv.paid_amount;
  if (amount > inv.paid_amount + 0.5) return { text: `Le remboursement (${money(amount, c.currency)}) dépasse ce qui a été reçu sur **${inv.number}** (${money(inv.paid_amount, c.currency)}).`, suggestions: SUGGEST_MAIN };
  const method = METHOD_RULES.find(([re]) => re.test(t))?.[1] ?? "especes";
  return confirmReply({ kind: "refund", entity: "invoices", invoiceId: inv.id, amount, method, paidOn: iso(c.today), label: `remboursement de ${money(amount, c.currency)} sur ${inv.number}` }, [
    `**Remboursement** de ${money(amount, c.currency)} sur la facture **${inv.number}** (${client})`,
    `Par ${methodLabel(method)}, le ${fmtDate(iso(c.today))}`,
    `Reste reçu sur la facture après remboursement : ${money(inv.paid_amount - amount, c.currency)}`,
  ]);
}

/** « Génère la facture d’acompte / de solde pour Rakoto » */
function doTrancheInvoice(message: string, t: string, c: A.Ctx): Reply | null {
  if (!/\b(genere\w*|emets|emettre|cree\w*|fais|prepare\w*|facture\w*)\b/.test(t) || !/\bfactures?\b/.test(t) || !/\b(acompte|solde|tranche|premiere|derniere|suivante|prochaine)\b/.test(t)) return null;
  const { data } = c;
  const cl = bestClient(message, data);
  const k = findMatches(message, data.contracts, (x) => x.title, 0.7)[0]?.item ?? (() => {
    const open = data.contracts.filter((x) => (!cl || x.client_id === cl.id) && x.status !== "cancelled" && trancheNext(data, x) !== -1);
    return open.length === 1 ? open[0] : undefined;
  })();
  if (!k) return { text: "Pour quel contrat ? Précisez le client ou l’intitulé, par exemple : « Génère la facture de solde pour Rakoto ».", suggestions: ["Quel est le prochain paiement de mes clients ?"] };
  const tr_ = tranchesOf(k);
  const idx = /\bacompte|premiere\b/.test(t) ? 0 : /\bsolde|derniere\b/.test(t) ? tr_.length - 1 : trancheNext(data, k);
  if (idx < 0 || !tr_[idx]) return { text: `Le contrat **${k.title}** n’a pas de tranche à facturer.`, suggestions: SUGGEST_MAIN };
  const paid = new Map(data.invoices.map((i) => [i.id, i.paid_amount]));
  const st = trancheState(idx, tr_[idx], k.id, data.invoices, paid);
  if (st.invoice) return { text: `La tranche « ${tr_[idx].label} » est déjà facturée : **${(st.invoice as { number: string }).number}** (${st.kind === "paid" ? "payée" : `reste ${money(st.remaining, c.currency)}`}). [Voir la facture](/print/invoice/${st.invoice.id})`, suggestions: ["Quel est le prochain paiement ?"] };
  return confirmReply({ kind: "tranche", entity: "invoices", contractId: k.id, index: idx, label: `facture « ${tr_[idx].label} »` }, [`**Facture** « ${tr_[idx].label} » du contrat **${k.title}**`, `Client : ${A.clientName(data, k.client_id)} · montant : ${money(tr_[idx].amount, c.currency)}${tr_[idx].due_date ? ` · échéance : ${fmtDate(tr_[idx].due_date)}` : ""}`]);
}

function trancheNext(data: Data, k: Data["contracts"][number]) {
  const paid = new Map(data.invoices.map((i) => [i.id, i.paid_amount]));
  return tranchesOf(k).findIndex((x, i) => trancheState(i, x, k.id, data.invoices, paid).kind !== "paid");
}

/** « Mets en pause la charge Internet », « Réactive l’abonnement … » */
async function doRecurringUpdate(supabase: SupabaseClient, message: string, t: string, c: A.Ctx): Promise<Reply | null> {
  if (!/\b(charges?|abonnements?|loyers?)\b/.test(t) || !/\b(pause|suspend\w*|arrete\w*|stoppe\w*|desactive\w*|reactive\w*|reprends?|relance\w*)\b/.test(t)) return null;
  const words = new Set(norm(message).split(/[^a-z0-9]+/));
  const overlap = c.data.recurring
    .map((x) => ({ item: x, score: norm(x.description).split(/[^a-z0-9]+/).filter((tk) => tk.length >= 3 && words.has(tk)).length }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);
  const m = findMatches(message, c.data.recurring, (x) => x.description, 0.6).length ? findMatches(message, c.data.recurring, (x) => x.description, 0.6) : overlap;
  if (m.length > 1 && m[0].score === m[1].score && !("score" in m[0] && m[0].score >= 1 && overlap[0]?.item.id === m[0].item.id && overlap[1]?.score !== overlap[0].score)) return { text: `Plusieurs charges correspondent :\n\n${m.slice(0, 5).map((x) => `- **${x.item.description}** (${money(x.item.amount, c.currency)})`).join("\n")}\n\nPrécisez laquelle.`, suggestions: ["Mes charges récurrentes"] };
  if (!m.length) return { text: "Je n’ai pas retrouvé cette charge récurrente.\n\n" + A.recurringList(c), suggestions: ["Mes charges récurrentes"] };
  const active = /\b(reactive\w*|reprends?|relance\w*)\b/.test(t);
  const r = m[0].item;
  const { error } = await updateRecord(supabase, "recurring_charges", r.id, { active }, true);
  return error ? { text: `Échec de la mise à jour : ${error.message}` } : { text: `${active ? "▶️ Charge **" + r.description + "** réactivée" : "⏸️ Charge **" + r.description + "** mise en pause"} : plus aucune dépense ne sera générée${active ? " avant sa prochaine échéance" : " tant qu’elle est en pause"}.`, suggestions: ["Mes charges récurrentes"] };
}

/* ------------------------------ Mise à jour ------------------------------ */

async function doUpdate(supabase: SupabaseClient, message: string, t: string, c: A.Ctx): Promise<Reply | null> {
  const { data } = c;
  const verb = /\b(marque\w*|passe\w*|mets|met|mettre|change\w*|modifie\w*|termine\w*|finis|coche\w*|valide\w*|reouvre|rouvre|reprends?|annule\w*|solde\w*)\b/.test(t);
  if (!verb) return null;
  const done = /\b(termin\w*|fait\w*|finie?s?|complet\w*|achev\w*|realis\w*)\b/.test(t);
  const doing = /\b(en cours|demarr\w*|commenc\w*)\b/.test(t);
  const todo = /\b(a faire|rouvre|reouvre|reprends?)\b/.test(t);

  /* Facture réglée : « Marque la facture INV-… comme payée » → paiement du solde */
  if ((/\b(INV)-\d{4}-\d{3,5}\b/i.test(message) || /\bfacture/.test(t)) && /\b(payee?s?|reglee?s?|encaissee?s?|soldee?s?)\b/.test(t)) {
    const r = doPayment(message, t + " a solde", c);
    if (r) return r;
  }

  /* Acompte reçu */
  if (/\bacompte\b/.test(t) && /\b(recu|encaisse|paye|regle)\b/.test(t)) {
    const k = findMatches(message, data.contracts, (x) => x.title, 0.6)[0]?.item ?? findMatches(message, data.clients, (x) => x.name, 0.8).map((m) => data.contracts.find((x) => x.client_id === m.item.id && !x.deposit_paid)).find(Boolean);
    if (k) {
      const { error } = await updateRecord(supabase, "contracts", k.id, { deposit_paid: true }, true);
      return error ? { text: `Échec de la mise à jour : ${error.message}` } : { text: `✅ Acompte du contrat **${k.title}** marqué comme **reçu**.`, suggestions: SUGGEST_MAIN };
    }
  }

  /* Tâche */
  if (/\btache\b/.test(t) || (!/\bprojet\b/.test(t) && findMatches(message, data.tasks, (x) => x.title, 0.85).length)) {
    const m = findMatches(message, data.tasks, (x) => x.title, 0.7);
    if (!m.length) return { text: "Je n’ai pas retrouvé cette tâche. Citez son intitulé exact, par exemple : « Marque la tâche Maquettes comme terminée ».", suggestions: ["Quelles tâches sont à faire ?"] };
    if (m.length > 1 && m[0].score - m[1].score < 0.15) return { text: `Plusieurs tâches correspondent :\n\n${m.slice(0, 5).map((x) => `- **${x.item.title}** (${A.projectName(data, x.item.project_id)})`).join("\n")}\n\nPrécisez laquelle.` };
    const status = done ? "done" : doing ? "doing" : todo ? "todo" : null;
    if (!status) return { text: `Quel statut pour la tâche **${m[0].item.title}** : à faire, en cours ou terminée ?`, suggestions: [`Marque la tâche ${m[0].item.title} comme terminée`] };
    const { error } = await updateRecord(supabase, "tasks", m[0].item.id, { status }, true);
    if (error) return { text: `Échec de la mise à jour : ${error.message}` };
    const proj = data.projects.find((p) => p.id === m[0].item.project_id);
    const tasks = data.tasks.filter((x) => x.project_id === m[0].item.project_id).map((x) => (x.id === m[0].item.id ? { ...x, status } : x));
    const pr = proj ? (await import("../progress")).projectProgress(tasks, proj.status) : null;
    return { text: `✅ Tâche **${m[0].item.title}** passée à **${tr(status).toLowerCase()}**.${proj && pr !== null ? ` Le projet **${proj.name}** est maintenant à **${pr} %**.` : ""}`, suggestions: SUGGEST_MAIN };
  }

  /* Projet */
  const pm = findMatches(message, data.projects, (x) => x.name, 0.8)[0]?.item;
  if (pm && (/\bprojet\b/.test(t) || true)) {
    const status = /\b(pause|suspend\w*)\b/.test(t) ? "paused" : /\bannule\w*\b/.test(t) ? "cancelled" : done ? "done" : /\b(reprends?|reactive\w*|en cours|demarr\w*)\b/.test(t) ? "active" : null;
    if (status) {
      const { error } = await updateRecord(supabase, "projects", pm.id, { status }, true);
      return error ? { text: `Échec de la mise à jour : ${error.message}` } : { text: `✅ Projet **${pm.name}** passé au statut **${tr(status).toLowerCase()}**.`, suggestions: SUGGEST_MAIN };
    }
    const d = parseDate(message, c.today);
    if (d && /\b(echeance|deadline|delai|livraison|reporte\w*|decale\w*)\b/.test(t)) {
      const { error } = await updateRecord(supabase, "projects", pm.id, { deadline: d.iso }, true);
      return error ? { text: `Échec de la mise à jour : ${error.message}` } : { text: `✅ Nouvelle échéance du projet **${pm.name}** : **${fmtDate(d.iso)}**.`, suggestions: SUGGEST_MAIN };
    }
  }
  return null;
}

/* ------------------------------ Suppression ------------------------------ */

function doDelete(message: string, data: Data): Reply {
  const t = norm(message);
  const e = entityIn(t);
  const find = <T extends { id: string }>(list: T[], name: (x: T) => string) => findMatches(message, list, name, 0.8);
  let hit: { entity: EntityName; id: string; label: string } | null = null;
  const candidates: { entity: EntityName; id: string; label: string; score: number }[] = [];
  if (!e || e === "tasks") find(data.tasks, (x) => x.title).forEach((m) => candidates.push({ entity: "tasks", id: m.item.id, label: `tâche « ${m.item.title} »`, score: m.score }));
  if (!e || e === "projects") find(data.projects, (x) => x.name).forEach((m) => candidates.push({ entity: "projects", id: m.item.id, label: `projet « ${m.item.name} » (et ses tâches)`, score: m.score }));
  if (!e || e === "clients") find(data.clients, (x) => x.name).forEach((m) => candidates.push({ entity: "clients", id: m.item.id, label: `client « ${m.item.name} »`, score: m.score }));
  if (!e || e === "invoices") find(data.invoices, (x) => x.number).forEach((m) => candidates.push({ entity: "invoices", id: m.item.id, label: `facture ${m.item.number}`, score: m.score }));
  if (!e || e === "contracts") find(data.contracts, (x) => x.title).forEach((m) => candidates.push({ entity: "contracts", id: m.item.id, label: `contrat « ${m.item.title} »`, score: m.score }));
  if (!e || e === "quotes") find(data.quotes, (x) => x.number).forEach((m) => candidates.push({ entity: "quotes", id: m.item.id, label: `devis ${m.item.number}`, score: m.score }));
  candidates.sort((a, b) => b.score - a.score);
  if (candidates.length && (candidates.length === 1 || candidates[0].score - candidates[1].score >= 0.15)) hit = candidates[0];
  if (!hit) {
    return { text: candidates.length ? `Plusieurs éléments correspondent, précisez lequel :\n\n${candidates.slice(0, 5).map((x) => `- ${x.label}`).join("\n")}` : "Je n’ai pas trouvé l’élément à supprimer. Indiquez son type et son nom, par exemple : « Supprime la tâche Maquettes » ou « Supprime la facture INV-2026-0004 ».", suggestions: SUGGEST_MAIN };
  }
  const p: Pending = { kind: "delete", entity: hit.entity, id: hit.id, label: hit.label };
  return { text: `⚠️ Vous allez **supprimer définitivement** : ${hit.label}.\n\n**Confirmez-vous ?**`, pending: p, suggestions: ["Oui, confirmer", "Non, annuler"] };
}

/* ------------------------------ Exécution après confirmation ------------------------------ */

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const fem = (label: string) => /^(dépense|tâche|facture|charge)/i.test(label);

async function execute(supabase: SupabaseClient, p: Pending, currency = "MGA", name = ""): Promise<Reply> {
  if (p.kind === "payment" && p.invoiceId && p.amount) {
    const r = await addPayment(supabase, p.invoiceId, { amount: p.amount, paid_on: p.paidOn, method: p.method, note: "Enregistré via l’assistant" });
    if (r.error) return { text: `Paiement non enregistré : ${r.error}` };
    const data = await loadAll(supabase);
    const c: A.Ctx = { data, currency, today: new Date(), name };
    const inv = data.invoices.find((i) => i.id === p.invoiceId);
    const left = inv ? inv.amount - inv.paid_amount : 0;
    const k = inv?.contract_id ? data.contracts.find((x) => x.id === inv.contract_id) : undefined;
    const head = `✅ Paiement de **${money(p.amount, currency)}** enregistré sur la facture **${inv?.number ?? ""}** — ${left > 0.5 ? `il reste **${money(left, currency)}** à recevoir (statut « Partielle »)` : "facture **soldée** 🎉"}.`;
    const follow = k ? A.nextPayment(c, { contract: k }).replace(/^## .*\n\n/, "") : left > 0.5 ? "" : "";
    return { text: [head, follow, "[Ouvrir la facturation](/billing)"].filter(Boolean).join("\n\n"), suggestions: ["Quels sont mes prochains paiements ?", "Historique des paiements reçus"] };
  }
  if (p.kind === "refund" && p.invoiceId && p.amount) {
    const r = await addRefund(supabase, p.invoiceId, { amount: p.amount, paid_on: p.paidOn, method: p.method, note: "Remboursement via l’assistant" });
    return r.error ? { text: `Remboursement non enregistré : ${r.error}` } : { text: `✅ Remboursement de **${money(p.amount, currency)}** enregistré. [Ouvrir la facturation](/billing?tab=payments)`, suggestions: ["Historique des paiements reçus", "Quelles factures sont impayées ?"] };
  }
  if (p.kind === "cancel" && p.invoiceId) {
    const r = await cancelInvoice(supabase, p.invoiceId, { refund: true, method: "especes" });
    return r.error ? { text: `Annulation impossible : ${r.error}` } : { text: `✅ Facture annulée${r.refunded ? ` et **${money(r.refunded, currency)}** remboursés` : ""}. [Ouvrir la facturation](/billing?tab=invoices&f=cancelled)`, suggestions: SUGGEST_MAIN };
  }
  if (p.kind === "tranche" && p.contractId !== undefined && p.index !== undefined) {
    const { data: auth } = await supabase.auth.getUser();
    const days = Number((auth.user?.user_metadata as Record<string, unknown> | undefined)?.payment_days ?? 30) || 30;
    const r = await createTrancheInvoice(supabase, p.contractId, p.index, days);
    return r.error ? { text: `Création impossible : ${r.error}` } : { text: `✅ Facture **${r.number}** ${r.existing ? "déjà existante" : "créée"}. [Ouvrir l’aperçu PDF](/print/invoice/${r.id})`, suggestions: ["Quel est le prochain paiement ?", "Quelles factures sont impayées ?"] };
  }
  if (!(p.entity in ENTITIES)) return { text: "Action invalide." };
  if (p.kind === "delete" && p.id) {
    const { error } = await supabase.from(p.entity).delete().eq("id", p.id);
    return error ? { text: `Suppression impossible : ${error.message}` } : { text: `🗑️ ${cap(p.label)} ${fem(p.label) ? "supprimée" : "supprimé"}.`, suggestions: SUGGEST_MAIN };
  }
  const { data, error } = await insertRecord(supabase, p.entity, p.values ?? {});
  if (error) return { text: `Création impossible : ${error.message}` };
  const id = (data as { id: string }).id;
  const extra = p.entity === "invoices" || p.entity === "quotes" ? ` (n° ${(data as { number: string }).number})` : "";
  return {
    text: `✅ ${cap(p.label)} ${fem(p.label) ? "créée" : "créé"}${extra}. [Ouvrir](${LINK[p.entity](id)})`,
    suggestions: p.entity === "projects" ? [`Ajoute une tâche au projet ${(p.values as { name?: string })?.name ?? ""}`, ...SUGGEST_MAIN.slice(0, 2)] : SUGGEST_MAIN,
  };
}
