"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { Modal } from "./Modal";
import { ENTITIES, type EntityName, type Field, type LineItem } from "@/lib/entities";
import { deleteRow, saveRow } from "@/app/actions";

export type RefOptions = {
  clients?: { value: string; label: string }[];
  projects?: { value: string; label: string }[];
  contracts?: { value: string; label: string }[];
};

type Props = {
  entity: EntityName;
  record?: Record<string, unknown> | null;
  refs?: RefOptions;
  defaults?: Record<string, unknown>;
  label?: string;
  variant?: "primary" | "ghost" | "icon" | "add";
  allowDelete?: boolean;
};

export function EntityForm({ entity, record, refs = {}, defaults = {}, label, variant = "primary", allowDelete }: Props) {
  const cfg = ENTITIES[entity];
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const editing = !!record;

  const initial = () => {
    const v: Record<string, unknown> = {};
    for (const f of cfg.fields) {
      const base = record?.[f.name] ?? defaults[f.name] ?? f.default;
      v[f.name] = f.type === "items" ? (Array.isArray(base) ? base : [{ description: "", qty: 1, price: 0 }]) : base ?? (f.type === "checkbox" ? false : "");
    }
    return v;
  };
  const [values, setValues] = useState<Record<string, unknown>>(initial);

  const set = (name: string, val: unknown) => setValues((p) => ({ ...p, [name]: val }));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    start(async () => {
      const res = await saveRow(entity, (record?.id as string) ?? null, values);
      if (res.error) return setError(res.error);
      setOpen(false);
      if (!editing) setValues(initial());
      router.refresh();
    });
  };

  const remove = () => {
    if (!record?.id || !confirm(`Supprimer ce ${cfg.singular.toLowerCase()} ? Cette action est définitive.`)) return;
    start(async () => {
      const res = await deleteRow(entity, record.id as string);
      if (res.error) return setError(res.error);
      setOpen(false);
      router.refresh();
    });
  };

  const trigger =
    variant === "add" ? (
      <button onClick={() => { setValues(initial()); setOpen(true); }} className="pill grid h-10 w-10 place-items-center hover:bg-white/10" aria-label={`Nouveau ${cfg.singular}`}>
        <Plus size={18} />
      </button>
    ) : variant === "icon" ? (
      <button onClick={() => { setValues(initial()); setOpen(true); }} className="pill grid h-8 w-8 place-items-center text-muted hover:bg-white/10 hover:text-white" aria-label="Modifier">
        <Pencil size={14} />
      </button>
    ) : (
      <button
        onClick={() => { setValues(initial()); setOpen(true); }}
        className={`btn ${variant === "primary" ? "btn-primary" : ""}`}
      >
        {editing ? <Pencil size={15} /> : <Plus size={16} />}
        {label ?? (editing ? "Modifier" : `Nouveau ${cfg.singular.toLowerCase()}`)}
      </button>
    );

  return (
    <>
      {trigger}
      <Modal open={open} onClose={() => setOpen(false)} title={`${editing ? "Modifier" : "Nouveau"} ${cfg.singular.toLowerCase()}`}>
        <form onSubmit={submit} className="grid grid-cols-2 gap-3">
          {cfg.fields.map((f) => (
            <div key={f.name} className={f.half ? "col-span-2 sm:col-span-1" : "col-span-2"}>
              {f.type !== "checkbox" && <label className="mb-1 block text-xs text-muted">{f.label}</label>}
              <FieldInput f={f} value={values[f.name]} onChange={(v) => set(f.name, v)} refs={refs} />
            </div>
          ))}
          {error && <p className="col-span-2 rounded-xl bg-bad/15 px-3 py-2 text-sm text-bad">{error}</p>}
          <div className="col-span-2 mt-2 flex items-center justify-between gap-2">
            {editing && allowDelete !== false ? (
              <button type="button" onClick={remove} className="btn btn-danger" disabled={pending}>
                <Trash2 size={15} /> Supprimer
              </button>
            ) : (
              <span />
            )}
            <button type="submit" className="btn btn-primary" disabled={pending}>
              {pending ? "Enregistrement…" : "Enregistrer"}
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
}

function FieldInput({ f, value, onChange, refs }: { f: Field; value: unknown; onChange: (v: unknown) => void; refs: RefOptions }) {
  const str = value === null || value === undefined ? "" : String(value);
  switch (f.type) {
    case "textarea":
      return <textarea className="field min-h-24" value={str} onChange={(e) => onChange(e.target.value)} placeholder={f.placeholder} />;
    case "number":
      return <input className="field" type="number" step="any" value={str} onChange={(e) => onChange(e.target.value)} required={f.required} />;
    case "date":
      return <input className="field" type="date" value={str} onChange={(e) => onChange(e.target.value)} />;
    case "select":
      return (
        <select className="field" value={str} onChange={(e) => onChange(e.target.value)}>
          {f.options!.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
      );
    case "ref": {
      const list = (f.ref && refs[f.ref]) || [];
      return (
        <select className="field" value={str} onChange={(e) => onChange(e.target.value)} required={f.required}>
          <option value="">— aucun —</option>
          {list.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
      );
    }
    case "checkbox":
      return (
        <label className="inner flex cursor-pointer items-center gap-3 px-4 py-3 text-sm">
          <input type="checkbox" className="h-4 w-4 accent-[#5c9bff]" checked={!!value} onChange={(e) => onChange(e.target.checked)} />
          {f.label}
        </label>
      );
    case "items":
      return <ItemsEditor items={(value as LineItem[]) ?? []} onChange={onChange} />;
    default:
      return <input className="field" value={str} onChange={(e) => onChange(e.target.value)} required={f.required} placeholder={f.placeholder} />;
  }
}

function ItemsEditor({ items, onChange }: { items: LineItem[]; onChange: (v: LineItem[]) => void }) {
  const upd = (i: number, patch: Partial<LineItem>) => onChange(items.map((it, k) => (k === i ? { ...it, ...patch } : it)));
  return (
    <div className="space-y-2">
      {items.map((it, i) => (
        <div key={i} className="grid grid-cols-[1fr_64px_96px_32px] items-center gap-2">
          <input className="field" placeholder="Désignation" value={it.description} onChange={(e) => upd(i, { description: e.target.value })} />
          <input className="field px-2" type="number" step="any" placeholder="Qté" value={it.qty} onChange={(e) => upd(i, { qty: Number(e.target.value) })} />
          <input className="field px-2" type="number" step="any" placeholder="Prix" value={it.price} onChange={(e) => upd(i, { price: Number(e.target.value) })} />
          <button type="button" onClick={() => onChange(items.filter((_, k) => k !== i))} className="grid h-8 w-8 place-items-center rounded-full text-muted hover:bg-white/10 hover:text-bad" aria-label="Supprimer la ligne">
            <Trash2 size={14} />
          </button>
        </div>
      ))}
      <button type="button" className="btn" onClick={() => onChange([...items, { description: "", qty: 1, price: 0 }])}>
        <Plus size={14} /> Ajouter une ligne
      </button>
    </div>
  );
}
