"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Ban, RotateCcw } from "lucide-react";
import { Modal } from "./Modal";
import { cancelInvoice, restoreInvoice } from "@/app/actions";
import { PAYMENT_METHODS } from "@/lib/billing";
import { money } from "@/lib/format";

export function CancelInvoice({ invoiceId, number, received, currency, cancelled }: { invoiceId: string; number: string; received: number; currency: string; cancelled?: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [refund, setRefund] = useState(true);
  const [method, setMethod] = useState("especes");
  const [reason, setReason] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();

  if (cancelled) {
    return (
      <button
        disabled={pending}
        className="pill grid h-8 w-8 place-items-center text-muted hover:bg-white/10 hover:text-white"
        title="Réactiver la facture"
        aria-label="Réactiver la facture"
        onClick={() => { if (confirm(`Réactiver la facture ${number} ?`)) start(async () => { await restoreInvoice(invoiceId); router.refresh(); }); }}
      ><RotateCcw size={14} /></button>
    );
  }
  return (
    <>
      <button onClick={() => { setErr(null); setOpen(true); }} className="pill grid h-8 w-8 place-items-center text-muted hover:bg-white/10 hover:text-bad" title="Annuler la facture" aria-label="Annuler la facture"><Ban size={14} /></button>
      <Modal open={open} onClose={() => setOpen(false)} title={`Annuler la facture ${number}`}>
        <form
          className="grid gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            setErr(null);
            start(async () => {
              const r = await cancelInvoice(invoiceId, { refund, method, reason });
              if (r.error) return setErr(r.error);
              setOpen(false);
              router.refresh();
            });
          }}
        >
          <p className="text-sm text-muted">Une facture annulée reste dans l’historique (numérotation conservée) mais ne compte plus dans le « reste à encaisser » ni dans le chiffre d’affaires facturé. Vous pourrez la réactiver.</p>
          {received > 0 && (
            <div className="inner grid gap-2 p-3 text-sm">
              <label className="flex items-start gap-2"><input type="checkbox" className="mt-1 h-4 w-4" checked={refund} onChange={(e) => setRefund(e.target.checked)} /><span>Rembourser le client : <strong>{money(received, currency)}</strong> déjà reçus seront enregistrés en remboursement.</span></label>
              {refund && <select className="field" value={method} onChange={(e) => setMethod(e.target.value)}>{PAYMENT_METHODS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}</select>}
              {!refund && <p className="text-xs text-warn">Sans remboursement, l’annulation sera refusée tant que des paiements restent sur la facture.</p>}
            </div>
          )}
          <label className="block"><span className="mb-1 block text-xs text-muted">Motif (facultatif)</span><input className="field" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Ex. erreur de facturation, prestation annulée" /></label>
          {err && <p className="rounded-xl bg-bad/15 px-3 py-2 text-sm text-bad">{err}</p>}
          <div className="flex justify-end gap-2"><button type="button" className="btn" onClick={() => setOpen(false)}>Retour</button><button className="btn btn-primary" disabled={pending}>{pending ? "Annulation…" : "Annuler la facture"}</button></div>
        </form>
      </Modal>
    </>
  );
}
