"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Receipt } from "lucide-react";
import { contractInvoice, quoteToInvoice } from "@/app/actions";

type Props = { quoteId: string } | { contractId: string; kind: "deposit" | "balance"; label: string };

export function GenerateInvoice(props: Props) {
  const router = useRouter();
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const run = () =>
    start(async () => {
      setErr(null);
      const r = "quoteId" in props ? await quoteToInvoice(props.quoteId) : await contractInvoice(props.contractId, props.kind);
      if (r.error || !r.id) return setErr(r.error ?? "Échec");
      router.push(`/print/invoice/${r.id}`);
    });
  return (
    <>
      <button className="btn" onClick={run} disabled={pending} title="Crée la facture puis l’ouvre en aperçu PDF">
        <Receipt size={15} /> {pending ? "Création…" : "quoteId" in props ? "Convertir en facture" : props.label}
      </button>
      {err && <span className="text-xs text-bad">{err}</span>}
    </>
  );
}
