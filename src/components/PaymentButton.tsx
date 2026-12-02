"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { HandCoins } from "lucide-react";
import { Modal } from "./Modal";
import { MoneyInput } from "./MoneyInput";
import { recordPayment } from "@/app/actions";
import { PAYMENT_METHODS } from "@/lib/billing";
import { money, todayIso } from "@/lib/format";

export function PaymentButton({
  invoiceId,
  number,
  total,
  remaining,
  currency,
  variant = "icon",
}: {
  invoiceId: string;
  number: string;
  total: number;
  remaining: number;
  currency: string;
  variant?: "icon" | "button";
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState(String(Math.round(remaining)));
  const [date, setDate] = useState(todayIso());
  const [method, setMethod] = useState("mvola");
  const [ref, setRef] = useState("");
  const [note, setNote] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const reset = () => { setAmount(String(Math.round(remaining))); setDate(todayIso()); setErr(null); setOpen(true); };
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    start(async () => {
      const r = await recordPayment(invoiceId, { amount: Number(amount), paid_on: date, method, reference: ref, note });
      if (r.error) return setErr(r.error);
      setOpen(false);
      setRef(""); setNote("");
      router.refresh();
    });
  };
  const n = Number(amount) || 0;
  const after = Math.max(0, remaining - n);

  return (
    <>
      {variant === "icon" ? (
        <button onClick={reset} className="pill grid h-8 w-8 place-items-center text-ok hover:bg-white/10" title="Enregistrer un paiement" aria-label="Enregistrer un paiement"><HandCoins size={15} /></button>
      ) : (
        <button onClick={reset} className="btn btn-primary"><HandCoins size={15} /> Enregistrer un paiement</button>
      )}
      <Modal open={open} onClose={() => setOpen(false)} title={`Paiement — ${number}`}>
        <form onSubmit={submit} className="grid grid-cols-2 gap-3">
          <div className="inner col-span-2 grid grid-cols-3 gap-2 p-3 text-center text-xs text-muted">
            <div><div className="text-base text-white">{money(total, currency)}</div>facture</div>
            <div><div className="text-base text-white">{money(total - remaining, currency)}</div>déjà reçu</div>
            <div><div className="text-base text-warn">{money(remaining, currency)}</div>reste à payer</div>
          </div>
          <div className="col-span-2">
            <label className="mb-1 block text-xs text-muted">Montant reçu</label>
            <MoneyInput value={amount} onChange={setAmount} required autoFocus />
            <div className="mt-2 flex flex-wrap gap-2 text-xs">
              {[["Solde", remaining], ["50 % du total", total / 2], ["30 % du total", total * 0.3]].filter(([, v]) => (v as number) > 0 && (v as number) <= remaining + 0.005).map(([l, v]) => (
                <button key={l as string} type="button" className="pill px-3 py-1 hover:bg-white/10" onClick={() => setAmount(String(Math.round(v as number)))}>{l as string} · {money(v as number, currency)}</button>
              ))}
            </div>
          </div>
          <div className="col-span-2 sm:col-span-1"><label className="mb-1 block text-xs text-muted">Date de réception</label><input className="field" type="date" value={date} onChange={(e) => setDate(e.target.value)} required /></div>
          <div className="col-span-2 sm:col-span-1"><label className="mb-1 block text-xs text-muted">Moyen de paiement</label>
            <select className="field" value={method} onChange={(e) => setMethod(e.target.value)}>{PAYMENT_METHODS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}</select>
          </div>
          <div className="col-span-2 sm:col-span-1"><label className="mb-1 block text-xs text-muted">Référence de transaction</label><input className="field" value={ref} onChange={(e) => setRef(e.target.value)} placeholder="N° MVola, virement…" /></div>
          <div className="col-span-2 sm:col-span-1"><label className="mb-1 block text-xs text-muted">Note</label><input className="field" value={note} onChange={(e) => setNote(e.target.value)} /></div>
          <p className="col-span-2 text-sm text-muted">
            {n > 0 && after > 0 && <>Après ce paiement, il restera <strong className="text-white">{money(after, currency)}</strong> à recevoir : la facture passera en « Partielle ».</>}
            {n > 0 && after === 0 && <>La facture sera soldée et marquée « Payée ».</>}
          </p>
          {err && <p className="col-span-2 rounded-xl bg-bad/15 px-3 py-2 text-sm text-bad">{err}</p>}
          <div className="col-span-2 flex justify-end"><button className="btn btn-primary" disabled={pending}>{pending ? "Enregistrement…" : "Enregistrer le paiement"}</button></div>
        </form>
      </Modal>
    </>
  );
}
