import { EXPENSE_CATEGORIES } from "./entities";

/** Liste effective des catégories : celle de l’utilisateur (sinon la liste de base) + celles encore utilisées, « Autre » toujours présent. */
export function effectiveCategories(saved: string[], used: string[] = []): string[] {
  const base = saved.length ? saved : [...EXPENSE_CATEGORIES];
  const all = [...new Set([...base, ...used.map((c) => c.trim()).filter(Boolean)])];
  if (!all.includes("Autre")) all.push("Autre");
  return all;
}
