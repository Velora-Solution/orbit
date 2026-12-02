"use client";

import { Printer } from "lucide-react";

export function PrintButton() {
  return (
    <button onClick={() => window.print()} className="no-print fixed right-4 top-4 flex items-center gap-2 rounded-full bg-black px-4 py-2 text-sm text-white shadow-lg">
      <Printer size={15} /> Imprimer / Enregistrer en PDF
    </button>
  );
}
