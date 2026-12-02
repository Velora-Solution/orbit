"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import { Modal } from "./Modal";
import { MoneyInput, formatAmount } from "./MoneyInput";
import { CustomSelect } from "./CustomSelect";
import type { RefOptions } from "./EntityForm";
import { saveExpenses } from "@/app/actions";
import { ENTITIES } from "@/lib/entities";
import { todayIso } from "@/lib/format";

type Row = { description: string; category: string; amount: string };
const blank = (category = "Autre"): Row => ({ description: "", category, amount: "" });

/** Saisie de plusieurs articles d’une même dépense (ex. un ticket de caisse) en une seule fois. */
export function ExpenseBatch({ refs = {}, defaults = {}, label, variant = "primary", icon, title }: {
  refs?: RefOptions; defaults?: Record<string, unknown>; label?: string; variant?: "primary" | "ghost" | "icon" | "add" | "action"; icon?: React.ReactNode; title?: string;
}) {
  const router = useRouter();
  const field = ENTITIES.expenses.fields.find((f) => f.name === "category")!;
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState(String(defaults.spent_on ?? todayIso()));
  const [project, setProject] = useState(String(defaults.project_id ?? ""));
  const [vendor, setVendor] = useState("");
  const [rows, setRows] = useState<Row[]>([blank(), blank()]);
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const total = rows.reduce((a, r) => a + (Number(r.amount) || 0), 0);
  const filled = rows.filter((r) => r.description.trim() && Number(r.amount) > 0).length;
  const set = (i: number, patch: Partial<Row>) => setRows((rs) => rs.map((r, k) => (k === i ? { ...r, ...patch } : r)));
  const reset = () => { setDate(String(defaults.spent_on ?? todayIso())); setProject(String(defaults.project_id ?? "")); setVendor(""); setRows([blank(), blank()]); setErr(null); setOpen(true); };

  const trigger =
    variant === "add" ? (
      <button onClick={reset} className="pill grid h-10 w-10 place-items-center hover:bg-white/10" aria-label="Nouvelle dépense"><Plus size={18} /></button>
    ) : variant === "action" ? (
      <button onClick={reset} className="pill grid h-8 w-8 place-items-center text-muted hover:bg-white/10 hover:text-white" aria-label={title} title={title}>{icon}</button>
    ) : (
      <button onClick={reset} className={`btn ${variant === "primary" ? "btn-primary" : ""}`}><Plus size={16} /> {label ?? "Nouvelle dépense"}</button>
    );

  return (
    <>
      {trigger}
      <Modal open={open} onClose={() => setOpen(false)} title="Nouvelle dépense">
        <form
          className="grid gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            setErr(null);
            start(async () => {
              const r = await saveExpenses({ spent_on: date, project_id: project || undefined, vendor }, rows);
              if (r.error) return setErr(r.error);
              setOpen(false);
              router.refresh();
            });
          }}
        >
          <div className="grid grid-cols-2 gap-3">
            <label className="block col-span-2 sm:col-span-1"><span className="mb-1 block text-xs text-muted">Date</span><input className="field" type="date" value={date} onChange={(e) => setDate(e.target.value)} required /></label>
            <label className="block col-span-2 sm:col-span-1"><span className="mb-1 block text-xs text-muted">Fournisseur (facultatif)</span><input className="field" value={vendor} onChange={(e) => setVendor(e.target.value)} /></label>
            <div className="col-span-2"><label htmlFor="exp-project" className="mb-1 block text-xs text-muted">Projet (facultatif)</label>
              <select id="exp-project" className="field" value={project} onChange={(e) => setProject(e.target.value)}>
                <option value="">— Aucun —</option>
                {(refs.projects ?? []).map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
              </select>
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs uppercase tracking-wider text-muted">Articles</div>
            {rows.map((r, i) => (
              <div key={i} className="inner grid grid-cols-[minmax(0,1fr)_auto] gap-2 p-3 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,0.9fr)_auto]">
                <input className="field col-span-2 sm:col-span-1" placeholder="Description (ex. Câble HDMI)" value={r.description} onChange={(e) => set(i, { description: e.target.value })} />
                <div className="col-span-2 sm:col-span-1"><CustomSelect label={`Catégorie de l’article ${i + 1}`} f={field} str={r.category} onChange={(v) => set(i, { category: String(v) })} extra={refs.categories ?? []} /></div>
                <div><MoneyInput value={r.amount} onChange={(v) => set(i, { amount: v })} /></div>
                <button type="button" className="pill grid h-10 w-10 place-items-center self-center text-muted hover:text-bad disabled:opacity-30" disabled={rows.length <= 1} onClick={() => setRows((rs) => rs.filter((_, k) => k !== i))} aria-label="Retirer l’article"><Trash2 size={14} /></button>
              </div>
            ))}
            <button type="button" className="btn" onClick={() => setRows((rs) => [...rs, blank(rs[rs.length - 1]?.category)])}><Plus size={15} /> Ajouter un article</button>
          </div>

          {err && <p className="rounded-xl bg-bad/15 px-3 py-2 text-sm text-bad">{err}</p>}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-sm text-muted">{filled} article(s) · Total <strong className="text-white">{formatAmount(String(total))}</strong></div>
            <button className="btn btn-primary" disabled={pending || filled === 0}>{pending ? "Enregistrement…" : `Enregistrer ${filled > 1 ? `les ${filled} articles` : "la dépense"}`}</button>
          </div>
        </form>
      </Modal>
    </>
  );
}
