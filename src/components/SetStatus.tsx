"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCheck } from "lucide-react";
import { setProjectDone } from "@/app/actions";

/** Raccourci « marquer le projet comme terminé ». */
export function SetStatus({ id }: { id: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button
      disabled={pending}
      title="Marquer comme terminé"
      aria-label="Marquer comme terminé"
      className="pill grid h-8 w-8 place-items-center text-muted hover:bg-white/10 hover:text-ok"
      onClick={() => { if (confirm("Marquer ce projet comme terminé ?")) start(async () => { await setProjectDone(id); router.refresh(); }); }}
    ><CheckCheck size={14} /></button>
  );
}
