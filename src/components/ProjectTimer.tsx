"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Play, Square, Receipt, Trash2 } from "lucide-react";
import { startTimer, stopTimer, deleteTimeEntry, timeToInvoice } from "@/app/actions";

export type TimeRow = { id: string; description: string; started_at: string; ended_at: string | null; invoice_id: string | null };

const hms = (ms: number) => {
  const t = Math.max(0, Math.floor(ms / 1000));
  return [Math.floor(t / 3600), Math.floor((t % 3600) / 60), t % 60].map((n) => String(n).padStart(2, "0")).join(":");
};

/** Minuteur d’un projet : démarrer/arrêter, liste des entrées, puis facturation en lignes de facture. */
export function ProjectTimer({ projectId, entries }: { projectId: string; entries: TimeRow[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [desc, setDesc] = useState("");
  const [rate, setRate] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const running = entries.find((e) => !e.ended_at);
  useEffect(() => {
    if (!running) return;
    const i = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(i);
  }, [running]);

  const run = (fn: () => Promise<{ error?: string; id?: string }>, then?: (id?: string) => void) =>
    start(async () => {
      setErr(null);
      const r = await fn();
      if (r.error) return setErr(r.error);
      if (then) then(r.id);
      else router.refresh();
    });

  const billable = entries.filter((e) => e.ended_at && !e.invoice_id);
  const total = billable.reduce((a, e) => a + (new Date(e.ended_at!).getTime() - new Date(e.started_at).getTime()), 0);

  return (
    <div className="space-y-3 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        {running ? (
          <>
            <span className="font-mono text-2xl">{hms(now - new Date(running.started_at).getTime())}</span>
            <button className="btn" disabled={pending} onClick={() => run(() => stopTimer(running.id))}><Square size={15} /> Arrêter</button>
          </>
        ) : (
          <>
            <input className="input min-w-0 flex-1" placeholder="Sur quoi travaillez-vous ?" value={desc} onChange={(e) => setDesc(e.target.value)} />
            <button className="btn" disabled={pending} onClick={() => run(() => startTimer(projectId, desc), () => { setDesc(""); router.refresh(); })}><Play size={15} /> Démarrer</button>
          </>
        )}
      </div>
      <ul className="divide-y divide-line">
        {entries.map((e) => (
          <li key={e.id} className="flex items-center justify-between gap-2 py-2">
            <span className="min-w-0 truncate">{e.description || "Temps de travail"} <span className="text-xs text-muted">· {new Date(e.started_at).toLocaleDateString()}{e.invoice_id ? " · facturé" : ""}</span></span>
            <span className="flex items-center gap-2">
              <span className="font-mono text-xs">{e.ended_at ? hms(new Date(e.ended_at).getTime() - new Date(e.started_at).getTime()) : "en cours"}</span>
              {!e.invoice_id && e.ended_at && <button aria-label="Supprimer" className="text-muted hover:text-bad" disabled={pending} onClick={() => run(() => deleteTimeEntry(e.id))}><Trash2 size={14} /></button>}
            </span>
          </li>
        ))}
      </ul>
      {billable.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-muted">{billable.length} entrée(s) à facturer · {hms(total)}</span>
          <input className="input w-28" inputMode="decimal" placeholder="Taux / h" value={rate} onChange={(e) => setRate(e.target.value)} />
          <button className="btn" disabled={pending} onClick={() => run(() => timeToInvoice(projectId, Number(rate.replace(",", "."))), (id) => router.push(`/print/invoice/${id}`))}>
            <Receipt size={15} /> Facturer le temps
          </button>
        </div>
      )}
      {err && <p className="text-xs text-bad">{err}</p>}
    </div>
  );
}
