export function money(n: number | string | null | undefined, currency = "USD") {
  const v = Number(n ?? 0);
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      maximumFractionDigits: currency === "MGA" ? 0 : 2,
    }).format(v);
  } catch {
    return `${v.toFixed(2)} ${currency}`;
  }
}

export function moneyCompact(n: number, currency = "USD") {
  const sym = currencySymbol(currency);
  return `${sym}${Math.round(n).toLocaleString("en-US")}`;
}

export function currencySymbol(currency: string) {
  const map: Record<string, string> = { USD: "$", EUR: "€", GBP: "£", MGA: "Ar ", CAD: "$", CHF: "CHF " };
  return map[currency] ?? currency + " ";
}

export function fmtDate(d: string | Date | null | undefined) {
  if (!d) return "—";
  const date = typeof d === "string" ? new Date(d + (d.length === 10 ? "T00:00:00" : "")) : d;
  return date.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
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

export function relativeDays(d: string | null | undefined) {
  if (!d) return "";
  const target = new Date(d + "T00:00:00").getTime();
  const now = new Date(todayIso() + "T00:00:00").getTime();
  const days = Math.round((target - now) / 86400000);
  if (days === 0) return "today";
  if (days === 1) return "tomorrow";
  if (days === -1) return "yesterday";
  if (days > 0) {
    if (days < 14) return `in ${days} days`;
    if (days < 60) return `in ${Math.round(days / 7)} weeks`;
    return `in ${Math.round(days / 30)} months`;
  }
  const a = Math.abs(days);
  if (a < 14) return `${a} days ago`;
  if (a < 60) return `${Math.round(a / 7)} weeks ago`;
  return `${Math.round(a / 30)} months ago`;
}

export function daysAgo(n: number) {
  return iso(new Date(new Date().getTime() - n * 86400000));
}
