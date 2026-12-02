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

export type Pending = { kind: "create" | "delete"; entity: EntityName; id?: string; values?: Record<string, unknown>; label: string };
export type AssistantContext = { intent?: string };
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
};

/* ------------------------------ Point d’entrée ------------------------------ */

export async function answer(input: Input): Promise<Reply> {
  const { supabase, pending } = input;
  const message = toFrench(input.message);
  const t = norm(message);

  // Réponse à une demande de confirmation
  if (pending) {
    if (yes(message) || yes(input.message)) return execute(supabase, pending);
    if (no(message) || no(input.message)) return { text: "D’accord, j’annule cette action. Rien n’a été modifié.", suggestions: SUGGEST_MAIN };
  }

  if (/^(bonjour|salut|hello|bonsoir|coucou|salama)\b/.test(t) && t.split(" ").length <= 3) return { text: HELP(input.name), suggestions: SUGGEST_MAIN };
  if (/^(merci|super|parfait|genial|top|excellent)\b/.test(t) && t.split(" ").length <= 4) return { text: "Avec plaisir ! N’hésitez pas si vous avez besoin d’autre chose.", suggestions: SUGGEST_MAIN };
  if (/\b(aide|help|que sais[- ]tu|que peux[- ]tu|tu sais faire|tes capacites|fonctionnalites|comment (ca )?(marche|fonctionne))\b/.test(t)) return { text: HELP(input.name), suggestions: SUGGEST_MAIN };

  // Recherche web (explicite ou question de culture générale)
  const web = webQuery(message, t);
  if (web) return doWeb(web);

  const data = await loadAll(supabase);
  const c: A.Ctx = { data, currency: input.currency, today: new Date(), name: input.name };

  if (/\b(export\w*|telecharg\w*|csv|rapport|pdf|imprim\w*)\b/.test(t)) return doExport(t);
  if (/\b(supprime\w*|efface\w*|retire\w*|enleve\w*)\b/.test(t)) return doDelete(message, data);
  if (/\b(j'ai (depense|paye|achete|regle)|cree\w*|creer|ajoute\w*|ajouter|nouveau|nouvelle|enregistre\w*|note[rz]?|planifie\w*|programme\w*)\b/.test(t)) {
    const r = await doCreate(message, t, c);
    if (r) return r;
  }
  const upd = await doUpdate(supabase, message, t, c);
  if (upd) return upd;

  return analyse(message, t, c, input.context);
}

/* ------------------------------ Analyses ------------------------------ */

function analyse(message: string, t: string, c: A.Ctx, ctx?: AssistantContext): Reply {
  const { data } = c;
  const client = bestClient(message, data);
  const project = bestProject(message, data);
  const has = (re: RegExp) => re.test(t);
  const ret = (text: string, intent: string, suggestions?: string[]): Reply => ({ text, context: { intent }, suggestions: suggestions ?? SUGGEST_MAIN });

  let intent: string | null = null;
  if (has(/\b(devis|proforma)\b/)) intent = "quotes";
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

  // Compréhension partielle : proposer une recherche web plutôt que d’inventer
  const q = message.trim().replace(/[?!.]+$/, "");
  return {
    text: `Je n’ai pas bien compris votre demande. Je peux analyser vos **projets, clients, factures, dépenses, contrats et devis**, créer ou modifier des éléments, exporter vos données et faire des recherches web.\n\nSi votre question porte sur un sujet extérieur à Orbit, je peux lancer une recherche sur le web.`,
    suggestions: [...SUGGEST_MAIN.slice(0, 3), `Recherche web : ${q.slice(0, 80)}`],
    context: ctx,
  };
}

const bestClient = (m: string, d: Data): Client | undefined => findMatches(m, d.clients, (x) => x.name, 0.8)[0]?.item ?? findMatches(m, d.clients.filter((x) => x.company), (x) => x.company ?? "", 0.8)[0]?.item;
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
  if (know && !/\b(mon|ma|mes)\b/.test(t)) return know[1].replace(/[?!.]+$/, "").trim();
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
  text: `Je m’apprête à **${p.kind === "delete" ? "supprimer" : "créer"}** :\n\n${lines.map((l) => `- ${l}`).join("\n")}\n\n**Confirmez-vous ?**`,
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

/* ------------------------------ Mise à jour ------------------------------ */

async function doUpdate(supabase: SupabaseClient, message: string, t: string, c: A.Ctx): Promise<Reply | null> {
  const { data } = c;
  const verb = /\b(marque\w*|passe\w*|mets|met|mettre|change\w*|modifie\w*|termine\w*|finis|coche\w*|valide\w*|reouvre|rouvre|reprends?|annule\w*|solde\w*)\b/.test(t);
  if (!verb) return null;
  const done = /\b(termin\w*|fait\w*|finie?s?|complet\w*|achev\w*|realis\w*)\b/.test(t);
  const doing = /\b(en cours|demarr\w*|commenc\w*)\b/.test(t);
  const todo = /\b(a faire|rouvre|reouvre|reprends?)\b/.test(t);

  /* Facture réglée */
  const num = message.match(/\b(INV|DEV)-\d{4}-\d{3,5}\b/i)?.[0]?.toUpperCase();
  if ((num || /\bfacture/.test(t)) && /\b(payee?s?|reglee?s?|encaissee?s?|soldee?s?)\b/.test(t)) {
    let cand = num ? data.invoices.filter((i) => i.number.toUpperCase() === num) : [];
    if (!cand.length) {
      const cl = findMatches(message, data.clients, (x) => x.name, 0.8)[0]?.item;
      cand = data.invoices.filter((i) => i.status !== "paid" && (!cl || i.client_id === cl.id));
      const amt = parseAmounts(message).find((a) => a.hasUnit)?.value;
      if (amt) cand = cand.filter((i) => Math.abs(i.amount - amt) < 1);
      if (!cl && !amt) cand = [];
    }
    if (cand.length !== 1) return { text: cand.length ? `Plusieurs factures correspondent. Précisez le numéro :\n\n${cand.slice(0, 6).map((i) => `- **${i.number}** — ${A.clientName(data, i.client_id)}, ${money(i.amount, c.currency)}`).join("\n")}` : "Je n’ai pas trouvé cette facture. Indiquez son numéro, par exemple : « Marque la facture INV-2026-0003 comme payée ».", suggestions: ["Quelles factures sont impayées ?"] };
    const inv = cand[0];
    if (inv.status === "paid") return { text: `La facture **${inv.number}** est déjà marquée comme payée.`, suggestions: SUGGEST_MAIN };
    const { error } = await updateRecord(supabase, "invoices", inv.id, { status: "paid", paid_at: iso(c.today) }, true);
    return error ? { text: `Je n’ai pas pu mettre à jour la facture : ${error.message}` } : { text: `✅ Facture **${inv.number}** (${A.clientName(data, inv.client_id)}, ${money(inv.amount, c.currency)}) marquée comme **payée** aujourd’hui.`, suggestions: ["Quelles factures sont impayées ?", "Quel est mon chiffre d’affaires cette année ?"] };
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
const fem = (label: string) => /^(dépense|tâche|facture)/i.test(label);

async function execute(supabase: SupabaseClient, p: Pending): Promise<Reply> {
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
