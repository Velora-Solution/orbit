"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowDownToLine, ArrowUpFromLine, Trash2 } from "lucide-react";
import { Modal } from "./Modal";
import { MoneyInput } from "./MoneyInput";
import { addSavingsEntry, deleteSavingsEntry } from "@/app/actions";
import { money, todayIso } from "@/lib/format";

/** Dépôt ou retrait sur un objectif d’épargne. */
export function SavingsEntryButton({ goalId, goalName, kind, saved, suggestion, currency }: { goalId: string; goalName: string; kind: "deposit" | "withdraw"; saved: number; suggestion?: number | null; currency: string }) {
  const router = useRouter();
  const dep = kind === "deposit";
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(todayIso());
  const [note, setNote] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const n = Number(amount) || 0;
  const chips = dep ? (suggestion ? [["Mensualité conseillée", suggestion]] : []) : [["Tout retirer", saved]];

  return (
    <>
      <button
        disabled={!dep && saved <= 0}
        onClick={() => { setAmount(dep && suggestion ? String(suggestion) : ""); setDate(todayIso()); setNote(""); setErr(null); setOpen(true); }}
        className={`btn !py-1.5 ${dep ? "btn-primary" : ""} disabled:opacity-40`}
      >
        {dep ? <ArrowDownToLine size={15} /> : <ArrowUpFromLine size={15} />} {dep ? "Déposer" : "Retirer"}
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title={`${dep ? "Déposer sur" : "Retirer de"} « ${goalName} »`}>
        <form
          className="grid gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            setErr(null);
            start(async () => {
              const r = await addSavingsEntry(goalId, { amount: dep ? n : -n, entry_on: date, note });
              if (r.error) return setErr(r.error);
              setOpen(false);
              router.refresh();
            });
          }}
        >
          <p className="text-sm text-muted">Épargné actuellement : <strong className="text-white">{money(saved, currency)}</strong></p>
          <div>
            <label htmlFor="amt-field" className="mb-1 block text-xs text-muted">Montant</label>
            <MoneyInput id="amt-field" value={amount} onChange={setAmount} required autoFocus />
            {chips.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-2 text-xs">
                {chips.map(([l, v]) => <button key={l as string} type="button" className="pill px-3 py-1 hover:bg-white/10" onClick={() => setAmount(String(Math.round(v as number)))}>{l as string} · {money(v as number, currency)}</button>)}
              </div>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="block"><span className="mb-1 block text-xs text-muted">Date</span><input className="field" type="date" value={date} onChange={(e) => setDate(e.target.value)} required /></label>
            <label className="block"><span className="mb-1 block text-xs text-muted">Note (facultatif)</span><input className="field" value={note} onChange={(e) => setNote(e.target.value)} /></label>
          </div>
          {err && <p className="rounded-xl bg-bad/15 px-3 py-2 text-sm text-bad">{err}</p>}
          <div className="flex justify-end"><button className="btn btn-primary" disabled={pending || n <= 0}>{pending ? "Enregistrement…" : dep ? `Déposer ${money(n, currency)}` : `Retirer ${money(n, currency)}`}</button></div>
        </form>
      </Modal>
    </>
  );
}

export function DeleteSavingsEntry({ id }: { id: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button
      disabled={pending}
      aria-label="Supprimer l’opération"
      title="Supprimer cette opération"
      className="grid h-7 w-7 place-items-center rounded-full text-muted hover:bg-white/10 hover:text-bad"
      onClick={() => { if (confirm("Supprimer cette opération ?")) start(async () => { await deleteSavingsEntry(id); router.refresh(); }); }}
    ><Trash2 size={13} /></button>
  );
}
