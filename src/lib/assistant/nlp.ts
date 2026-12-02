import { iso } from "../format";

/** Minuscules, sans accents ni apostrophes typographiques. */
export const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[’`´]/g, "'")
    .replace(/\s+/g, " ")
    .trim();

const MONTHS = ["janvier", "fevrier", "mars", "avril", "mai", "juin", "juillet", "aout", "septembre", "octobre", "novembre", "decembre"];
const WEEKDAYS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
const MONTH_RE = MONTHS.join("|");

export const MONTH_LABELS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

/* ------------------------------ Dates ------------------------------ */

export type DateHit = { iso: string; match: string };

/** Reconnaît une date en français (« demain », « le 15 janvier », « 15/01/2027 », « dans 2 semaines »…). */
export function parseDate(text: string, today: Date): DateHit | null {
  const t = norm(text);
  const T = startOfDay(today);
  let m: RegExpMatchArray | null;

  if ((m = t.match(/\b(\d{4})-(\d{2})-(\d{2})\b/))) return { iso: m[0], match: m[0] };

  if ((m = t.match(/\b(\d{1,2})[\/.-](\d{1,2})(?:[\/.-](\d{2,4}))?\b/))) {
    const d = +m[1], mo = +m[2];
    if (d >= 1 && d <= 31 && mo >= 1 && mo <= 12) {
      let y = m[3] ? +m[3] : T.getFullYear();
      if (y < 100) y += 2000;
      let dt = new Date(y, mo - 1, d);
      if (!m[3] && dt < T) dt = new Date(y + 1, mo - 1, d);
      return { iso: iso(dt), match: m[0] };
    }
  }

  if ((m = t.match(new RegExp(`\\b(\\d{1,2})(?:er)?\\s+(${MONTH_RE})(?:\\s+(\\d{4}))?\\b`)))) {
    const mo = MONTHS.indexOf(m[2]);
    let y = m[3] ? +m[3] : T.getFullYear();
    let dt = new Date(y, mo, +m[1]);
    if (!m[3] && dt < T) { y += 1; dt = new Date(y, mo, +m[1]); }
    return { iso: iso(dt), match: m[0] };
  }

  if ((m = t.match(/\bapres[- ]demain\b/))) return { iso: iso(addDays(T, 2)), match: m[0] };
  if ((m = t.match(/\bdemain\b/))) return { iso: iso(addDays(T, 1)), match: m[0] };
  if ((m = t.match(/\baujourd'?hui\b/))) return { iso: iso(T), match: m[0] };
  if ((m = t.match(/\bhier\b/))) return { iso: iso(addDays(T, -1)), match: m[0] };

  if ((m = t.match(/\bdans (\d+) (jour|jours|semaine|semaines|mois)\b/))) {
    const n = +m[1];
    const dt = m[2].startsWith("jour") ? addDays(T, n) : m[2].startsWith("semaine") ? addDays(T, 7 * n) : new Date(T.getFullYear(), T.getMonth() + n, T.getDate());
    return { iso: iso(dt), match: m[0] };
  }
  if ((m = t.match(/\bfin (?:du |de )?mois\b/))) return { iso: iso(new Date(T.getFullYear(), T.getMonth() + 1, 0)), match: m[0] };
  if ((m = t.match(/\bfin (?:de la |de )?semaine\b/))) return { iso: iso(addDays(T, (7 - ((T.getDay() + 6) % 7)) - 2)), match: m[0] };
  if ((m = t.match(/\bfin (?:de l')?annee\b/))) return { iso: iso(new Date(T.getFullYear(), 11, 31)), match: m[0] };

  if ((m = t.match(new RegExp(`\\b(${WEEKDAYS.join("|")})(?: prochain)?\\b`)))) {
    const target = WEEKDAYS.indexOf(m[1]);
    let diff = (target - T.getDay() + 7) % 7;
    if (diff === 0) diff = 7;
    return { iso: iso(addDays(T, diff)), match: m[0] };
  }
  return null;
}

/* ------------------------------ Montants ------------------------------ */

export type AmountHit = { value: number; hasUnit: boolean; index: number; match: string };

/** Extrait les montants (« 1 500 000 Ar », « 45,50 € », « 2,5 millions », « 300k »). */
export function parseAmounts(text: string): AmountHit[] {
  const out: AmountHit[] = [];
  const re = /(\d{1,3}(?:[  .]\d{3})+|\d+)(?:[.,](\d{1,2}))?\s*(millions?|million|milliers?|k|m)?\s*(ar|ariary|mga|eur|euros?|€|\$|usd|dollars?)?(?![\w])/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    const intPart = m[1].replace(/[  .]/g, "");
    let value = parseFloat(intPart + (m[2] ? "." + m[2] : ""));
    const mult = (m[3] ?? "").toLowerCase();
    if (mult.startsWith("million") || mult === "m") value *= 1_000_000;
    else if (mult.startsWith("millier") || mult === "k") value *= 1_000;
    if (Number.isFinite(value)) out.push({ value, hasUnit: !!m[4] || !!m[3], index: m.index, match: m[0] });
  }
  return out;
}

/** Montant qui suit un mot-clé (« budget 2 000 000 », « acompte de 30 % »). */
export function amountAfter(text: string, keyword: RegExp): number | null {
  const m = text.match(new RegExp(keyword.source + "\\s*(?:de|d'|:|=|a|à)?\\s*([^\\n]{0,40})", "i"));
  if (!m) return null;
  const hits = parseAmounts(m[m.length - 1]);
  return hits.length ? hits[0].value : null;
}

/* ------------------------------ Périodes ------------------------------ */

export type Period = { from: string; to: string; prevFrom: string; prevTo: string; label: string; explicit: boolean };

const range = (from: Date, to: Date, label: string, explicit = true): Period => {
  const days = Math.round((to.getTime() - from.getTime()) / 86400000) + 1;
  const pTo = addDays(from, -1);
  const pFrom = addDays(pTo, -(days - 1));
  return { from: iso(from), to: iso(to), prevFrom: iso(pFrom), prevTo: iso(pTo), label, explicit };
};

export function parsePeriod(text: string, today: Date, fallback: "30d" | "year" | "month" = "30d"): Period {
  const t = norm(text);
  const T = startOfDay(today);
  const y = T.getFullYear();
  let m: RegExpMatchArray | null;

  const monthRange = (year: number, mo: number, label: string): Period => {
    const from = new Date(year, mo, 1);
    const to = new Date(year, mo + 1, 0);
    const pFrom = new Date(year, mo - 1, 1);
    const pTo = new Date(year, mo, 0);
    return { from: iso(from), to: iso(to), prevFrom: iso(pFrom), prevTo: iso(pTo), label, explicit: true };
  };
  const yearRange = (year: number, label: string, to?: Date): Period => ({
    from: iso(new Date(year, 0, 1)),
    to: iso(to ?? new Date(year, 11, 31)),
    prevFrom: iso(new Date(year - 1, 0, 1)),
    prevTo: iso(to ? new Date(year - 1, to.getMonth(), to.getDate()) : new Date(year - 1, 11, 31)),
    label,
    explicit: true,
  });

  if (/\b(mois (?:dernier|precedent)|le mois passe)\b/.test(t)) {
    const d = new Date(y, T.getMonth() - 1, 1);
    return monthRange(d.getFullYear(), d.getMonth(), `le mois dernier (${MONTH_LABELS[d.getMonth()]} ${d.getFullYear()})`);
  }
  if (/\b(ce mois|mois en cours|ce mois-ci|du mois|mensuel\w*)\b/.test(t)) {
    const p = monthRange(y, T.getMonth(), `ce mois-ci (${MONTH_LABELS[T.getMonth()]} ${y})`);
    p.to = iso(T);
    return p;
  }
  if (/\bsemaine (?:derniere|precedente)\b/.test(t)) {
    const mon = addDays(T, -((T.getDay() + 6) % 7) - 7);
    return range(mon, addDays(mon, 6), "la semaine dernière");
  }
  if (/\bcette semaine\b/.test(t)) return range(addDays(T, -((T.getDay() + 6) % 7)), T, "cette semaine");
  if (/\bannee (?:derniere|precedente)\b/.test(t)) return yearRange(y - 1, `l’année dernière (${y - 1})`);
  if (/\b(cette annee|annee en cours|depuis janvier)\b/.test(t)) return yearRange(y, `cette année (${y})`, T);
  if (/\btrimestre\b/.test(t)) {
    const q = Math.floor(T.getMonth() / 3);
    const from = new Date(y, q * 3, 1);
    return range(from, T, `ce trimestre (T${q + 1} ${y})`);
  }
  if ((m = t.match(/\b(\d{1,3}) derniers? (jours?|mois|semaines?)\b/)) || (m = t.match(/\b(?:sur|depuis|ces) (\d{1,3}) (jours?|mois|semaines?)\b/))) {
    const n = +m[1];
    const unit = m[2].startsWith("jour") ? 1 : m[2].startsWith("semaine") ? 7 : 30;
    return range(addDays(T, -(n * unit - 1)), T, `les ${n} derniers ${m[2].startsWith("jour") ? "jours" : m[2].startsWith("semaine") ? "semaines" : "mois"}`);
  }
  if ((m = t.match(new RegExp(`\\b(?:en |de |du |mois de |pour )?(${MONTH_RE})(?: (\\d{4}))?\\b`)))) {
    const mo = MONTHS.indexOf(m[1]);
    let year = m[2] ? +m[2] : y;
    if (!m[2] && mo > T.getMonth()) year -= 1;
    return monthRange(year, mo, `${MONTH_LABELS[mo]} ${year}`);
  }
  if ((m = t.match(/\b(?:en |de |pour |annee )?(20\d{2})\b/))) {
    const yr = +m[1];
    return yearRange(yr, `l’année ${yr}`, yr === y ? T : undefined);
  }

  if (fallback === "year") return { ...yearRange(y, `cette année (${y})`, T), explicit: false };
  if (fallback === "month") {
    const p = monthRange(y, T.getMonth(), `ce mois-ci (${MONTH_LABELS[T.getMonth()]} ${y})`);
    p.to = iso(T);
    return { ...p, explicit: false };
  }
  return { ...range(addDays(T, -29), T, "les 30 derniers jours"), explicit: false };
}

/* ------------------------------ Rapprochement de noms ------------------------------ */

const STOP = new Set(["le", "la", "les", "de", "du", "des", "un", "une", "et", "au", "aux", "pour", "sur", "dans", "en", "mon", "ma", "mes", "ce", "cette", "projet", "client", "tache", "facture", "depense", "contrat", "devis"]);
const tokens = (s: string) => norm(s).split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !STOP.has(w));

/** Retourne les éléments dont le nom apparaît dans le texte, du meilleur au moins bon. */
export function findMatches<T>(text: string, items: T[], getName: (t: T) => string, min = 0.75): { item: T; score: number }[] {
  const q = norm(text);
  const qTokens = new Set(tokens(text));
  const out: { item: T; score: number }[] = [];
  for (const item of items) {
    const name = norm(getName(item) ?? "");
    if (!name) continue;
    let score = 0;
    if (name.length >= 3 && new RegExp(`(^|[^a-z0-9])${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}($|[^a-z0-9])`).test(q)) {
      score = 1 + Math.min(name.length / 100, 0.3);
    } else {
      const nt = tokens(name);
      if (nt.length) {
        const hit = nt.filter((w) => qTokens.has(w)).length;
        score = hit / nt.length;
        if (nt.length === 1 && hit === 1) score = 0.8;
      }
    }
    if (score >= min) out.push({ item, score });
  }
  out.sort((a, b) => b.score - a.score);
  // Un nom plus long qui contient le nom d’un autre élément l’emporte (« Maquettes boutique » > « Maquettes »).
  const exact = out.filter((o) => o.score >= 1).map((o) => norm(getName(o.item)));
  return out.filter((o) => !(o.score >= 1 && exact.some((n) => n.length > norm(getName(o.item)).length && n.includes(norm(getName(o.item))))));
}

export const yes = (t: string) => /^(oui|ouais|ok|okay|d'accord|dacord|confirme|confirmer|valide|valider|vas-y|vas y|go|yes|bien sur|parfait|c'est bon|eny|eka|ie|marina|ekena|ataovy|tsara)\b/.test(norm(t));
export const no = (t: string) => /^(non|annule|annuler|stop|laisse|laisse tomber|pas maintenant|nope|tsia|aoka|foano|aza atao|tsy mety|tsy hanao)\b/.test(norm(t));
