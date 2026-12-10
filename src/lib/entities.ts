import { tr } from "./i18n";

export type FieldType = "text" | "textarea" | "number" | "date" | "time" | "select" | "ref" | "checkbox" | "items" | "schedule";

export type Field = {
  name: string;
  label: string;
  type: FieldType;
  required?: boolean;
  options?: { value: string; label: string }[];
  ref?: "clients" | "projects" | "contracts";
  placeholder?: string;
  default?: string | number | boolean;
  half?: boolean;
  money?: boolean;
  /** Liste modifiable : l’utilisateur peut créer une nouvelle valeur. */
  custom?: boolean;
};

export type EntityName =
  | "clients"
  | "projects"
  | "tasks"
  | "contracts"
  | "quotes"
  | "invoices"
  | "expenses"
  | "recurring_charges"
  | "savings_goals";

export type Entity = {
  label: string;
  singular: string;
  fields: Field[];
};

const opts = (...v: string[]) => v.map((x) => ({ value: x, label: tr(x) }));

export const EXPENSE_CATEGORIES = [
  "Activité",
  "Repas",
  "Fournitures de bureau",
  "Récompenses",
  "Internet et téléphone",
  "Logiciels",
  "Transport",
  "Salaires",
  "Autre",
];

export const ENTITIES: Record<EntityName, Entity> = {
  clients: {
    label: "Clients",
    singular: "client",
    fields: [
      { name: "name", label: "Nom", type: "text", required: true },
      { name: "company", label: "Société", type: "text", half: true },
      { name: "email", label: "E-mail", type: "text", half: true },
      { name: "phone", label: "Téléphone", type: "text", half: true },
      { name: "address", label: "Adresse", type: "text", half: true },
      { name: "notes", label: "Notes", type: "textarea" },
    ],
  },
  projects: {
    label: "Projets",
    singular: "projet",
    fields: [
      { name: "name", label: "Nom du projet", type: "text", required: true },
      { name: "client_id", label: "Client", type: "ref", ref: "clients" },
      { name: "status", label: "Statut", type: "select", options: opts("planned", "active", "paused", "done", "cancelled"), default: "active", half: true },
      { name: "budget", label: "Budget", type: "number", money: true, default: 0, half: true },
      { name: "start_date", label: "Date de début", type: "date", half: true },
      { name: "deadline", label: "Échéance", type: "date", half: true },
      { name: "description", label: "Description", type: "textarea" },
    ],
  },
  tasks: {
    label: "Tâches",
    singular: "tâche",
    fields: [
      { name: "title", label: "Tâche", type: "text", required: true },
      { name: "project_id", label: "Projet", type: "ref", ref: "projects", required: true },
      { name: "status", label: "Statut", type: "select", options: opts("todo", "doing", "done"), default: "todo", half: true },
      { name: "priority", label: "Priorité", type: "select", options: opts("low", "medium", "high"), default: "medium", half: true },
      { name: "due_date", label: "Échéance", type: "date", half: true },
      { name: "weight", label: "Poids (effort)", type: "number", default: 1, half: true },
      { name: "start_time", label: "Heure de début", type: "time", half: true },
      { name: "end_time", label: "Heure de fin", type: "time", half: true },
    ],
  },
  contracts: {
    label: "Contrats",
    singular: "contrat",
    fields: [
      { name: "title", label: "Intitulé", type: "text", required: true },
      { name: "description", label: "Description et résumé des prestations (apparaît sur le contrat)", type: "textarea", placeholder: "Ex.\n• Création du site vitrine (5 pages)\n• Boutique en ligne avec paiement MVola\n• Formation d’une demi-journée" },
      { name: "reference", label: "Référence", type: "text", half: true },
      { name: "status", label: "Statut", type: "select", options: opts("draft", "sent", "signed", "completed", "cancelled"), default: "draft", half: true },
      { name: "client_id", label: "Client", type: "ref", ref: "clients", half: true },
      { name: "project_id", label: "Projet", type: "ref", ref: "projects", half: true },
      { name: "total_amount", label: "Montant total (calculé si échéancier)", type: "number", money: true, default: 0, half: true },
      { name: "deposit_amount", label: "Acompte (calculé si échéancier)", type: "number", money: true, default: 0, half: true },
      { name: "schedule", label: "Échéancier de paiement (ex. 50 % à la signature, 50 % à la livraison)", type: "schedule" },
      { name: "deposit_paid", label: "Acompte reçu", type: "checkbox" },
      { name: "signed_date", label: "Date de signature", type: "date", half: true },
      { name: "start_date", label: "Date de début", type: "date", half: true },
      { name: "delivery_date", label: "Date de livraison", type: "date", half: true },
      { name: "terms", label: "Conditions générales", type: "textarea" },
    ],
  },
  quotes: {
    label: "Devis",
    singular: "devis proforma",
    fields: [
      { name: "description", label: "Description et résumé de la prestation (apparaît sur le devis)", type: "textarea", placeholder: "Ex.\n• Refonte du site vitrine (5 pages)\n• Hébergement et nom de domaine 1 an\n• Formation d’une demi-journée" },
      { name: "number", label: "Numéro (automatique si vide)", type: "text", half: true },
      { name: "status", label: "Statut", type: "select", options: opts("draft", "sent", "accepted", "rejected"), default: "draft", half: true },
      { name: "client_id", label: "Client", type: "ref", ref: "clients", half: true },
      { name: "project_id", label: "Projet", type: "ref", ref: "projects", half: true },
      { name: "issue_date", label: "Date d’émission", type: "date", half: true },
      { name: "valid_until", label: "Valable jusqu’au", type: "date", half: true },
      { name: "tax_rate", label: "Taux de TVA %", type: "number", default: 0, half: true },
      { name: "items", label: "Lignes du devis", type: "items" },
      { name: "notes", label: "Notes", type: "textarea" },
    ],
  },
  invoices: {
    label: "Factures",
    singular: "facture",
    fields: [
      { name: "number", label: "Numéro (automatique si vide)", type: "text", half: true },
      { name: "kind", label: "Type", type: "select", options: opts("deposit", "balance", "full", "other"), default: "full", half: true },
      { name: "client_id", label: "Client", type: "ref", ref: "clients", half: true },
      { name: "project_id", label: "Projet", type: "ref", ref: "projects", half: true },
      { name: "contract_id", label: "Contrat", type: "ref", ref: "contracts" },
      { name: "issue_date", label: "Date d’émission", type: "date", half: true },
      { name: "due_date", label: "Date d’échéance", type: "date", half: true },
      { name: "items", label: "Lignes de la facture (laisser vide pour saisir un montant global)", type: "items" },
      { name: "tax_rate", label: "Taux de TVA %", type: "number", default: 0, half: true },
      { name: "amount", label: "Montant total TTC (calculé si lignes)", type: "number", money: true, default: 0, half: true },
      { name: "notes", label: "Notes et conditions", type: "textarea" },
    ],
  },
  expenses: {
    label: "Dépenses",
    singular: "dépense",
    fields: [
      { name: "description", label: "Description", type: "text", required: true },
      { name: "amount", label: "Montant", type: "number", money: true, default: 0, required: true, half: true },
      { name: "spent_on", label: "Date", type: "date", half: true },
      {
        name: "category",
        label: "Catégorie",
        type: "select",
        options: EXPENSE_CATEGORIES.map((c) => ({ value: c, label: c })),
        custom: true,
        default: "Autre",
        half: true,
      },
      { name: "vendor", label: "Fournisseur", type: "text", half: true },
      { name: "project_id", label: "Projet", type: "ref", ref: "projects" },
    ],
  },
  savings_goals: {
    label: "Objectifs d’épargne",
    singular: "objectif d’épargne",
    fields: [
      { name: "name", label: "Nom de l’objectif (ex. Voiture, Fonds d’urgence)", type: "text", required: true },
      { name: "target_amount", label: "Montant à atteindre (0 = épargne libre)", type: "number", money: true, default: 0, half: true },
      { name: "target_date", label: "Date souhaitée", type: "date", half: true },
      { name: "note", label: "Note", type: "text" },
    ],
  },
  recurring_charges: {
    label: "Charges récurrentes",
    singular: "charge récurrente",
    fields: [
      { name: "description", label: "Libellé (ex. Abonnement internet)", type: "text", required: true },
      { name: "amount", label: "Montant", type: "number", money: true, default: 0, required: true, half: true },
      { name: "frequency", label: "Périodicité", type: "select", options: opts("monthly", "weekly", "quarterly", "yearly"), default: "monthly", half: true },
      { name: "category", label: "Catégorie", type: "select", options: EXPENSE_CATEGORIES.map((c) => ({ value: c, label: c })), custom: true, default: "Autre", half: true },
      { name: "vendor", label: "Fournisseur", type: "text", half: true },
      { name: "start_date", label: "Première échéance", type: "date", required: true, half: true },
      { name: "end_date", label: "Fin (facultatif)", type: "date", half: true },
      { name: "project_id", label: "Projet", type: "ref", ref: "projects" },
      { name: "active", label: "Charge active (génère une dépense à chaque échéance)", type: "checkbox", default: true },
    ],
  },
};

export const ENTITY_NAMES = Object.keys(ENTITIES) as EntityName[];

export function isEntity(x: string): x is EntityName {
  return x in ENTITIES;
}

export type LineItem = { description: string; qty: number; price: number };

export function quoteTotals(items: LineItem[], taxRate: number) {
  const subtotal = (items ?? []).reduce((s, i) => s + Number(i.qty || 0) * Number(i.price || 0), 0);
  const tax = (subtotal * Number(taxRate || 0)) / 100;
  return { subtotal, tax, total: subtotal + tax };
}
