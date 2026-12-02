"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Trash2 } from "lucide-react";
import { Modal } from "./Modal";
import { deleteCategory, renameCategory } from "@/app/actions";

export type CategoryRow = { name: string; expenses: number; charges: number; total: string };

/** Gestion des catégories : renommer (ou fusionner) et supprimer (avec reclassement des dépenses). */
export function CategoryManager({ rows, all }: { rows: CategoryRow[]; all: string[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [edit, setEdit] = useState<CategoryRow | null>(null);
  const [del, setDel] = useState<CategoryRow | null>(null);
  const [name, setName] = useState("");
  const [target, setTarget] = useState("Autre");
  const [err, setErr] = useState<string | null>(null);
  const run = (fn: () => Promise<{ error?: string }>, close: () => void) => start(async () => { const r = await fn(); if (r.error) return setErr(r.error); close(); router.refresh(); });

  return (
    <>
      <div className="scroll-thin overflow-x-auto">
        <table className="w-full min-w-[520px] text-left text-sm">
          <thead className="text-xs text-muted"><tr><th className="p-3">Catégorie</th><th className="text-right">Dépenses</th><th className="text-right">Charges récurrentes</th><th className="text-right">Montant total</th><th><span className="sr-only">Actions</span></th></tr></thead>
          <tbody className="divide-y divide-line">
            {rows.map((r) => (
              <tr key={r.name}>
                <td className="p-3 font-medium">{r.name}</td>
                <td className="text-right text-muted">{r.expenses}</td>
                <td className="text-right text-muted">{r.charges}</td>
                <td className="text-right">{r.total}</td>
                <td className="p-3"><div className="flex justify-end gap-2">
                  <button className="pill grid h-8 w-8 place-items-center text-muted hover:bg-white/10 hover:text-white" title="Renommer" aria-label={`Renommer ${r.name}`} onClick={() => { setEdit(r); setName(r.name); setErr(null); }}><Pencil size={14} /></button>
                  <button className="pill grid h-8 w-8 place-items-center text-muted hover:bg-white/10 hover:text-bad" title="Supprimer" aria-label={`Supprimer ${r.name}`} onClick={() => { setDel(r); setTarget(all.find((c) => c !== r.name && c === "Autre") ?? all.find((c) => c !== r.name) ?? "Autre"); setErr(null); }}><Trash2 size={14} /></button>
                </div></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal open={!!edit} onClose={() => setEdit(null)} title="Renommer la catégorie">
        <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); run(() => renameCategory(edit!.name, name), () => setEdit(null)); }}>
          <input className="field" value={name} maxLength={60} autoFocus onChange={(e) => setName(e.target.value)} />
          <p className="text-xs text-muted">Les {edit ? edit.expenses + edit.charges : 0} dépense(s) et charge(s) concernées seront mises à jour. Si ce nom existe déjà, les deux catégories seront fusionnées.</p>
          {err && <p className="rounded-xl bg-bad/15 px-3 py-2 text-sm text-bad">{err}</p>}
          <div className="flex justify-end gap-2"><button type="button" className="btn" onClick={() => setEdit(null)}>Annuler</button><button className="btn btn-primary" disabled={pending || !name.trim()}>{pending ? "Enregistrement…" : "Renommer"}</button></div>
        </form>
      </Modal>

      <Modal open={!!del} onClose={() => setDel(null)} title="Supprimer la catégorie">
        <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); run(() => deleteCategory(del!.name, target), () => setDel(null)); }}>
          <p className="text-sm">Supprimer <strong>{del?.name}</strong> ? {del && del.expenses + del.charges > 0 ? `Ses ${del.expenses} dépense(s) et ${del.charges} charge(s) seront reclassées dans :` : "Aucune dépense n’y est rattachée."}</p>
          {del && del.expenses + del.charges > 0 && (
            <select className="field" value={target} onChange={(e) => setTarget(e.target.value)}>
              {[...new Set([...all.filter((c) => c !== del.name), "Autre"])].map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          )}
          {err && <p className="rounded-xl bg-bad/15 px-3 py-2 text-sm text-bad">{err}</p>}
          <div className="flex justify-end gap-2"><button type="button" className="btn" onClick={() => setDel(null)}>Annuler</button><button className="btn btn-primary" disabled={pending}>{pending ? "Suppression…" : "Supprimer"}</button></div>
        </form>
      </Modal>
    </>
  );
}
