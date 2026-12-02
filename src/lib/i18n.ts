export const STATUS_FR: Record<string, string> = {
  weekly: "Chaque semaine",
  monthly: "Chaque mois",
  quarterly: "Chaque trimestre",
  yearly: "Chaque année",
  unpaid: "Impayée",
  partial: "Partielle",
  paid: "Payée",
  pending: "En attente",
  active: "En cours",
  planned: "Planifié",
  paused: "En pause",
  done: "Terminé",
  completed: "Terminé",
  cancelled: "Annulé",
  draft: "Brouillon",
  sent: "Envoyé",
  signed: "Signé",
  accepted: "Accepté",
  rejected: "Refusé",
  todo: "À faire",
  doing: "En cours",
  high: "Haute",
  medium: "Moyenne",
  low: "Basse",
  deposit: "Acompte",
  balance: "Solde",
  full: "Totale",
  other: "Autre",
};

export const tr = (k: string | null | undefined) => (k ? STATUS_FR[k] ?? k : "");

export const MONTHS_SHORT = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
export const MONTHS_LONG = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
export const DOW_SHORT = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];
export const DOW_LONG = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];
