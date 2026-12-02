"use client";

import { useState } from "react";
import type { Field } from "@/lib/entities";

const NEW = "__new__";

/** Liste déroulante dont on peut ajouter une valeur (ex. nouvelle catégorie de dépense). */
export function CustomSelect({ id, label, f, str, onChange, extra }: { id?: string; label?: string; f: Field; str: string; onChange: (v: unknown) => void; extra: string[] }) {
  const base = f.options!.map((o) => o.value);
  const all = [...new Set([...(extra.length ? extra : base), ...(str && str !== NEW ? [str] : [])])];
  const [adding, setAdding] = useState(false);
  if (adding) {
    return (
      <div className="flex gap-2">
        <input
          id={id}
          aria-label={id ? undefined : label ?? f.label}
          className="field min-w-0"
          autoFocus
          placeholder="Nom de la nouvelle catégorie"
          value={str === NEW ? "" : str}
          maxLength={60}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter") e.preventDefault(); }}
        />
        <button type="button" className="pill grid h-10 w-10 shrink-0 place-items-center text-muted hover:text-white" aria-label="Annuler" title="Annuler" onClick={() => { setAdding(false); onChange(f.default ?? base[0]); }}>✕</button>
      </div>
    );
  }
  return (
    <select id={id} aria-label={id ? undefined : label ?? f.label} className="field" value={str} onChange={(e) => { if (e.target.value === NEW) { setAdding(true); onChange(""); } else onChange(e.target.value); }}>
      {all.map((v) => <option key={v} value={v}>{v}</option>)}
      <option value={NEW}>＋ Nouvelle catégorie…</option>
    </select>
  );
}
