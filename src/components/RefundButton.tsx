"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Undo2 } from "lucide-react";
import { Modal } from "./Modal";
import { MoneyInput } from "./MoneyInput";
import { refundPayment } from "@/app/actions";
import { PAYMENT_METHODS } from "@/lib/billing";
import { money, todayIso } from "@/lib/format";

/** Rembourse tout ou partie de ce qui a été reçu sur une facture (enregistré comme un paiement négatif). */
export function RefundButton({ invoiceId, number, received, currency }: { invoiceId: string; number: string; received: number; currency: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState(String(Math.round(received)));
  const [date, setDate] = useState(todayIso());
  const [method, setMethod] = useState("especes");
  const [note, setNote] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const n = Number(amount) || 0;

  return (
    <>
      <button onClick={() => { setAmount(String(Math.round(received))); setDate(todayIso()); setErr(null); setOpen(true); }} className="pill grid h-8 w-8 place-items-center text-warn hover:bg-white/10" title="Rembourser le client" aria-label="Rembourser le client"><Undo2 size={15} /></button>
      <Modal open={open} onClose={() => setOpen(false)} title={`Remboursement — ${number}`}>
        <form
          className="grid grid-cols-2 gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            setErr(null);
            start(async () => {
              const r = await refundPayment(invoiceId, { amount: n, paid_on: date, method, note });
              if (r.error) return setErr(r.error);
              setOpen(false);
              router.refresh();
            });
          }}
        >
          <p className="col-span-2 text-sm text-muted">Déjà reçu sur cette facture : <strong className="text-white">{money(received, currency)}</strong>. Le remboursement est enregistré comme un paiement négatif : il diminue le chiffre d’affaires encaissé et rouvre le reste à payer de la facture.</p>
          <div className="col-span-2">
            <label htmlFor="amt-field" className="mb-1 block text-xs text-muted">Montant remboursé</label>
            <MoneyInput id="amt-field" value={amount} onChange={setAmount} required autoFocus />
            <div className="mt-2 flex flex-wrap gap-2 text-xs">
              {[["Tout", received], ["Moitié", received / 2]].filter(([, v]) => (v as number) > 0).map(([l, v]) => (
                <button key={l as string} type="button" className="pill px-3 py-1 hover:bg-white/10" onClick={() => setAmount(String(Math.round(v as number)))}>{l as string} · {money(v as number, currency)}</button>
              ))}
            </div>
          </div>
          <label className="block col-span-2 sm:col-span-1"><span className="mb-1 block text-xs text-muted">Date du remboursement</span><input className="field" type="date" value={date} onChange={(e) => setDate(e.target.value)} required /></label>
          <label className="block col-span-2 sm:col-span-1"><span className="mb-1 block text-xs text-muted">Moyen</span><select className="field" value={method} onChange={(e) => setMethod(e.target.value)}>{PAYMENT_METHODS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}</select></label>
          <label className="block col-span-2"><span className="mb-1 block text-xs text-muted">Motif</span><input className="field" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ex. prestation annulée par le client" /></label>
          {err && <p className="col-span-2 rounded-xl bg-bad/15 px-3 py-2 text-sm text-bad">{err}</p>}
          <div className="col-span-2 flex justify-end"><button className="btn btn-primary" disabled={pending || n <= 0}>{pending ? "Enregistrement…" : `Rembourser ${money(n, currency)}`}</button></div>
        </form>
      </Modal>
    </>
  );
}
