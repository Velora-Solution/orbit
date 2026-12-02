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
  const fem = /^(charge|dépense|tâche|facture)/i.test(cfg.singular);
  const nouveau = fem ? "Nouvelle" : "Nouveau";

  const initial = () => {
    const v: Record<string, unknown> = {};
    for (const f of cfg.fields) {
      const base = record?.[f.name] ?? defaults[f.name] ?? f.default;
      v[f.name] = f.type === "items" ? (Array.isArray(base) ? base : [{ description: "", qty: 1, price: 0 }]) : base ?? (f.type === "checkbox" ? false : "");
    }
    return v;
  };
  const [values, setValues] = useState<Record<string, unknown>>(initial);
  const [extra, setExtra] = useState<RefOptions>({});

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
    if (!record?.id || !confirm(`Supprimer ${fem ? "cette" : "ce"} ${cfg.singular.toLowerCase()} ? Cette action est définitive.`)) return;
    start(async () => {
      const res = await deleteRow(entity, record.id as string);
      if (res.error) return setError(res.error);
      setOpen(false);
      router.refresh();
    });
  };

  const trigger =
    variant === "add" ? (
      <button onClick={() => { setValues(initial()); setOpen(true); }} className="pill grid h-10 w-10 place-items-center hover:bg-white/10" aria-label={`${nouveau} ${cfg.singular}`}>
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
        {label ?? (editing ? "Modifier" : `${nouveau} ${cfg.singular.toLowerCase()}`)}
      </button>
    );

  return (
    <>
      {trigger}
      <Modal open={open} onClose={() => setOpen(false)} title={`${editing ? "Modifier" : nouveau} ${cfg.singular.toLowerCase()}`}>
        <form onSubmit={submit} className="grid grid-cols-2 gap-3">
          {cfg.fields.map((f) => (
            <div key={f.name} className={f.half && f.type !== "ref" ? "col-span-2 sm:col-span-1" : "col-span-2"}>
              {f.type !== "checkbox" && <label className="mb-1 block text-xs text-muted">{f.label}</label>}
              <FieldInput
                f={f}
                value={values[f.name]}
                onChange={(v) => set(f.name, v)}
                refs={{
                  clients: [...(refs.clients ?? []), ...(extra.clients ?? [])],
                  projects: [...(refs.projects ?? []), ...(extra.projects ?? [])],
                  contracts: refs.contracts,
                }}
                clientId={String(values.client_id ?? "")}
                onCreated={(kind, opt) => {
                  setExtra((p) => ({ ...p, [kind]: [...(p[kind] ?? []), opt] }));
                  set(f.name, opt.value);
                }}
              />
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

function FieldInput({ f, value, onChange, refs, clientId, onCreated }: { f: Field; value: unknown; onChange: (v: unknown) => void; refs: RefOptions; clientId: string; onCreated: (kind: "clients" | "projects", opt: { value: string; label: string }) => void }) {
  const str = value === null || value === undefined ? "" : String(value);
  const [quickOpen, setQuickOpen] = useState(false);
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
      const quick = f.ref === "clients" || f.ref === "projects" ? f.ref : null;
      return (
        <>
          <div className="flex items-center gap-2">
            <select className="field" value={str} onChange={(e) => onChange(e.target.value)} required={f.required}>
              <option value="">— aucun —</option>
              {list.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
            {quick && (
              <button type="button" onClick={() => setQuickOpen((o) => !o)} className={`pill grid h-11 w-11 shrink-0 place-items-center hover:bg-white/10 ${quickOpen ? "bg-white/15" : ""}`} aria-label={quick === "clients" ? "Nouveau client" : "Nouveau projet"} title={quick === "clients" ? "Ajouter un client" : "Ajouter un projet"}>
                <Plus size={18} className={`transition ${quickOpen ? "rotate-45" : ""}`} />
              </button>
            )}
          </div>
          {quick && quickOpen && (
            <QuickCreate kind={quick} clientId={clientId} clients={refs.clients ?? []} onDone={(opt) => { onCreated(quick, opt); setQuickOpen(false); }} onCancel={() => setQuickOpen(false)} />
          )}
        </>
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

function QuickCreate({
  kind,
  clientId,
  clients,
  onDone,
  onCancel,
}: {
  kind: "clients" | "projects";
  clientId: string;
  clients: { value: string; label: string }[];
  onDone: (opt: { value: string; label: string }) => void;
  onCancel: () => void;
}) {
  const [v, setV] = useState<Record<string, string>>({ client_id: kind === "projects" ? clientId : "" });
  const [err, setErr] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const up = (k: string, val: string) => setV((p) => ({ ...p, [k]: val }));
  const save = () => {
    if (!v.name?.trim()) return setErr(kind === "clients" ? "Le nom du client est obligatoire." : "Le nom du projet est obligatoire.");
    setErr(null);
    start(async () => {
      const res = await saveRow(kind, null, v);
      if (res.error || !res.id) return setErr(res.error ?? "Création impossible");
      onDone({ value: res.id, label: v.name.trim() });
    });
  };
  return (
    <div
      className="inner mt-2 grid grid-cols-2 gap-2 p-3"
      onKeyDown={(e) => {
        if (e.key === "Enter" && (e.target as HTMLElement).tagName === "INPUT") { e.preventDefault(); save(); }
      }}
    >
      <p className="col-span-2 text-xs font-medium text-muted">{kind === "clients" ? "Nouveau client" : "Nouveau projet"}</p>
      <input className="field col-span-2" placeholder={kind === "clients" ? "Nom du client *" : "Nom du projet *"} value={v.name ?? ""} onChange={(e) => up("name", e.target.value)} autoFocus />
      {kind === "clients" ? (
        <>
          <input className="field col-span-2 sm:col-span-1" placeholder="Téléphone" value={v.phone ?? ""} onChange={(e) => up("phone", e.target.value)} />
          <input className="field col-span-2 sm:col-span-1" placeholder="E-mail" type="email" value={v.email ?? ""} onChange={(e) => up("email", e.target.value)} />
          <input className="field col-span-2 sm:col-span-1" placeholder="Société" value={v.company ?? ""} onChange={(e) => up("company", e.target.value)} />
          <input className="field col-span-2 sm:col-span-1" placeholder="Adresse" value={v.address ?? ""} onChange={(e) => up("address", e.target.value)} />
        </>
      ) : (
        <>
          <select className="field col-span-2" value={v.client_id ?? ""} onChange={(e) => up("client_id", e.target.value)}>
            <option value="">— client : aucun —</option>
            {clients.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
          <input className="field col-span-2 sm:col-span-1" type="number" step="any" placeholder="Budget" value={v.budget ?? ""} onChange={(e) => up("budget", e.target.value)} />
          <input className="field col-span-2 sm:col-span-1" type="date" title="Échéance" value={v.deadline ?? ""} onChange={(e) => up("deadline", e.target.value)} />
        </>
      )}
      {err && <p className="col-span-2 text-xs text-bad">{err}</p>}
      <div className="col-span-2 flex justify-end gap-2">
        <button type="button" className="btn" onClick={onCancel}>Annuler</button>
        <button type="button" className="btn btn-primary" onClick={save} disabled={busy}>{busy ? "Création…" : "Créer et sélectionner"}</button>
      </div>
    </div>
  );
}
