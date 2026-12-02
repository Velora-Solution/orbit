"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
import { markInvoicePaid } from "@/app/actions";

export function MarkPaid({ id }: { id: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button
      disabled={pending}
      onClick={() => start(async () => { await markInvoicePaid(id); router.refresh(); })}
      className="pill flex items-center gap-1.5 px-3 py-1.5 text-xs hover:bg-ok hover:text-black"
      title="Marquer comme payée"
    >
      <Check size={13} /> Payée
    </button>
  );
}
