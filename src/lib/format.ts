/** Nombre à la française avec espaces insécables classiques (le fin insécable s’affiche mal avec certaines polices). */
export const nb = (n: number) => Math.round(n).toLocaleString("fr-FR").replace(/[\u202f\u00a0]/g, "\u00a0");

export function money(n: number | string | null | undefined, currency = "MGA") {
  const v = Number(n ?? 0);
  if (currency === "MGA") return `${nb(Math.round(v))} Ar`;
  try {
    return new Intl.NumberFormat("fr-FR", {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(v).replace(/[\u202f\u00a0]/g, "\u00a0");
  } catch {
    return `${v.toFixed(2)} ${currency}`;
  }
}

export function currencySymbol(currency: string) {
  const map: Record<string, string> = { USD: "$", EUR: "€", GBP: "£", MGA: "Ar", CAD: "$", CHF: "CHF " };
  return map[currency] ?? currency + " ";
}

export function fmtDate(d: string | Date | null | undefined) {
  if (!d) return "—";
  const date = typeof d === "string" ? new Date(d + (d.length === 10 ? "T00:00:00" : "")) : d;
  return date.toLocaleDateString("fr-FR", { day: "2-digit", month: "short", year: "numeric" });
}

export function iso(d: Date) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function todayIso() {
  return iso(new Date());
}

export function daysAgo(n: number) {
  return iso(new Date(new Date().getTime() - n * 86400000));
}

export function relativeDays(d: string | null | undefined) {
  if (!d) return "";
  const target = new Date(d + "T00:00:00").getTime();
  const now = new Date(todayIso() + "T00:00:00").getTime();
  const days = Math.round((target - now) / 86400000);
  if (days === 0) return "aujourd’hui";
  if (days === 1) return "demain";
  if (days === -1) return "hier";
  if (days > 0) {
    if (days < 14) return `dans ${days} jours`;
    if (days < 60) return `dans ${Math.round(days / 7)} semaines`;
    return `dans ${Math.round(days / 30)} mois`;
  }
  const a = Math.abs(days);
  if (a < 14) return `il y a ${a} jours`;
  if (a < 60) return `il y a ${Math.round(a / 7)} semaines`;
  return `il y a ${Math.round(a / 30)} mois`;
}

/** Montant entier avec devise (ex. « 15 375 Ar » ou « 1 200 € »). */
export function moneyInt(n: number, currency = "MGA") {
  const txt = nb(n);
  return currency === "MGA" ? `${txt} Ar` : `${txt} ${currencySymbol(currency).trim()}`;
}

/** Format court pour les axes et étiquettes de graphique (ex. « 2,9 M », « 450 k »). */
export function short(n: number) {
  const a = Math.abs(n);
  const f = (x: number) => x.toLocaleString("fr-FR", { maximumFractionDigits: 1 });
  if (a >= 1_000_000) return `${f(n / 1_000_000)} M`;
  if (a >= 1_000) return `${f(n / 1_000)} k`;
  return f(n);
}
