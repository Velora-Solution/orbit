"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { deletePayment } from "@/app/actions";

export function DeletePayment({ id }: { id: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button
      disabled={pending}
      aria-label="Supprimer le paiement"
      title="Supprimer ce paiement"
      className="grid h-8 w-8 place-items-center rounded-full text-muted hover:bg-white/10 hover:text-bad"
      onClick={() => {
        if (confirm("Supprimer ce paiement ? Le statut de la facture sera recalculé.")) start(async () => { await deletePayment(id); router.refresh(); });
      }}
    >
      <Trash2 size={14} />
    </button>
  );
}
