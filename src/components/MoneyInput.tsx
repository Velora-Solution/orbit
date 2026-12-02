"use client";

import { useLayoutEffect, useRef, useState } from "react";

/** Groupe les milliers avec une espace : « 1500000,5 » → « 1 500 000,5 ». */
export function formatAmount(raw: string): string {
  const [int, dec] = raw.split(".");
  const grouped = (int || "").replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return dec !== undefined ? `${grouped},${dec}` : grouped;
}

/** Texte saisi (espaces, virgule ou point) → nombre en chaîne : « 1 500 000,5 » → « 1500000.5 ». */
export function parseAmount(text: string): string {
  const t = text.replace(/[\s  ]/g, "").replace(",", ".");
  const m = t.match(/^(\d*)(?:\.(\d{0,2}))?/);
  if (!m) return "";
  const int = m[1].replace(/^0+(?=\d)/, "");
  return m[2] !== undefined && t.includes(".") ? `${int || "0"}.${m[2]}` : int;
}

type Props = {
  value: string | number | null | undefined;
  onChange: (raw: string) => void;
  placeholder?: string;
  required?: boolean;
  className?: string;
  autoFocus?: boolean;
  title?: string;
  "aria-label"?: string;
  id?: string;
};

/** Champ montant : sépare automatiquement les milliers pendant la saisie et conserve la position du curseur. */
export function MoneyInput({ value, onChange, className = "field", placeholder = "0", ...rest }: Props) {
  const ref = useRef<HTMLInputElement>(null);
  const caret = useRef<number | null>(null);
  const external = value === null || value === undefined || value === "" || Number(value) === 0 ? "" : String(value);
  const [text, setText] = useState(() => formatAmount(external));

  // Resynchronise si la valeur est modifiée de l’extérieur (modèles 50 %, solde, réinitialisation…).
  const [seen, setSeen] = useState(external);
  if (external !== seen) {
    setSeen(external);
    if (parseAmount(text) !== external) setText(formatAmount(external));
  }

  useLayoutEffect(() => {
    if (caret.current !== null && ref.current) {
      ref.current.setSelectionRange(caret.current, caret.current);
      caret.current = null;
    }
  }, [text]);

  return (
    <input
      ref={ref}
      {...rest}
      placeholder={placeholder}
      className={className}
      inputMode="decimal"
      autoComplete="off"
      value={text}
      onChange={(e) => {
        const input = e.target.value;
        const pos = e.target.selectionStart ?? input.length;
        const significant = input.slice(0, pos).replace(/[^\d.,]/g, "").length; // caractères utiles avant le curseur
        const raw = parseAmount(input);
        const formatted = formatAmount(raw);
        let seenChars = 0, np = 0;
        for (; np < formatted.length && seenChars < significant; np++) if (/[\d,]/.test(formatted[np])) seenChars++;
        caret.current = np;
        setText(formatted);
        setSeen(raw);
        onChange(raw);
      }}
    />
  );
}
