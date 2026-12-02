"use client";

import { Mail, Printer } from "lucide-react";
import Link from "next/link";

export function PrintButton({ filename, back, mailto }: { filename?: string; back?: string; mailto?: string }) {
  const print = () => {
    const prev = document.title;
    if (filename) document.title = filename; // le navigateur propose ce nom pour le fichier PDF
    window.print();
    setTimeout(() => (document.title = prev), 500);
  };
  return (
    <div className="no-print fixed inset-x-0 top-0 z-50 flex items-center justify-between gap-2 border-b border-black/10 bg-white/90 px-4 py-2 backdrop-blur">
      {back ? <Link href={back} className="whitespace-nowrap rounded-full border border-black/15 px-4 py-1.5 text-sm text-black hover:bg-black/5">← Retour</Link> : <span />}
      <div className="flex items-center gap-2">
        {mailto && (
          <a href={mailto} className="flex items-center gap-2 rounded-full border border-black/15 px-4 py-1.5 text-sm text-black hover:bg-black/5">
            <Mail size={15} /> <span className="hidden sm:inline">Envoyer par e-mail</span>
          </a>
        )}
        <button onClick={print} className="flex items-center gap-2 whitespace-nowrap rounded-full bg-black px-4 py-1.5 text-sm text-white">
          <Printer size={15} /> <span className="sm:hidden">PDF</span><span className="hidden sm:inline">Imprimer / Télécharger en PDF</span>
        </button>
      </div>
    </div>
  );
}
