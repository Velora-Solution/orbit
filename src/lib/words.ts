const U = ["zéro", "un", "deux", "trois", "quatre", "cinq", "six", "sept", "huit", "neuf", "dix", "onze", "douze", "treize", "quatorze", "quinze", "seize", "dix-sept", "dix-huit", "dix-neuf"];
const T = ["", "", "vingt", "trente", "quarante", "cinquante", "soixante", "soixante", "quatre-vingt", "quatre-vingt"];

function below100(n: number, final: boolean): string {
  if (n < 20) return U[n];
  const t = Math.floor(n / 10), u = n % 10;
  if (t === 7 || t === 9) {
    const r = n - (t - 1) * 10; // 10..19
    return `${T[t]}${t === 7 && r === 11 ? " et " : "-"}${U[r]}`;
  }
  if (u === 0) return t === 8 && final ? "quatre-vingts" : T[t];
  if (u === 1 && t < 8) return `${T[t]} et un`;
  return `${T[t]}-${U[u]}`;
}

function below1000(n: number, final: boolean): string {
  const h = Math.floor(n / 100), r = n % 100;
  const head = h === 0 ? "" : h === 1 ? "cent" : `${U[h]} cent${r === 0 && final ? "s" : ""}`;
  if (r === 0) return head;
  return `${head ? head + " " : ""}${below100(r, final)}`;
}

/** Entier en toutes lettres (français), jusqu’aux milliards. */
export function numberToWords(value: number): string {
  let n = Math.round(Math.abs(value));
  if (n === 0) return "zéro";
  const parts: string[] = [];
  const scales: [number, string][] = [[1e9, "milliard"], [1e6, "million"]];
  for (const [size, name] of scales) {
    if (n >= size) {
      const q = Math.floor(n / size);
      parts.push(`${below1000(q, false)} ${name}${q > 1 ? "s" : ""}`);
      n %= size;
    }
  }
  if (n >= 1000) {
    const q = Math.floor(n / 1000);
    parts.push(q === 1 ? "mille" : `${below1000(q, false)} mille`);
    n %= 1000;
  }
  if (n > 0) parts.push(below1000(n, true));
  return parts.join(" ");
}

const UNITS: Record<string, [string, string]> = { MGA: ["ariary", "ariary"], EUR: ["euro", "euros"], USD: ["dollar US", "dollars US"] };

/** « Quatre cent cinquante mille ariary » */
export function amountInWords(value: number, currency = "MGA"): string {
  const [one, many] = UNITS[currency] ?? [currency, currency];
  const n = Math.round(Math.abs(value));
  const w = numberToWords(n);
  const cents = Math.round((Math.abs(value) - Math.floor(Math.abs(value))) * 100);
  const unit = n > 1 ? many : one;
  const link = n >= 1e6 && n % 1e6 === 0 ? (/^[aeiouhéè]/i.test(unit) ? "d’" : "de ") : " ";
  const base = `${w.charAt(0).toUpperCase()}${w.slice(1)}${link === " " ? " " : " " + link}${unit}`;
  return currency !== "MGA" && cents > 0 ? `${base} et ${numberToWords(cents)} centime${cents > 1 ? "s" : ""}` : base;
}
