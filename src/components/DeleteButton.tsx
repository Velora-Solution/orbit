"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { deleteRow } from "@/app/actions";

/** Raccourci « supprimer » pour une carte ou une ligne (avec confirmation). */
export function DeleteButton({ entity, id, what }: { entity: string; id: string; what: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button
      disabled={pending}
      aria-label={`Supprimer ${what}`}
      title="Supprimer"
      className="pill grid h-8 w-8 place-items-center text-muted hover:bg-white/10 hover:text-bad"
      onClick={() => {
        if (confirm(`Supprimer ${what} ? Cette action est définitive.`)) start(async () => { const r = await deleteRow(entity, id); if (r.error) alert(r.error); router.refresh(); });
      }}
    >
      <Trash2 size={14} />
    </button>
  );
}
