"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Copy, Mail, MessageCircle, X } from "lucide-react";
import { markRelance } from "@/app/actions";

export function RelanceCard({
  id, title, meta, amount, subject, body, email, wa, tone,
}: { id: string; title: string; meta: string; amount: string; subject: string; body: string; email: string; wa: string; tone: "bad" | "warn" | "accent" }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState(body);
  const [copied, setCopied] = useState(false);
  const [pending, start] = useTransition();
  const done = (action: "sent" | "dismissed", channel?: string) => start(async () => { await markRelance(id, action, channel); router.refresh(); });
  const mail = `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`;
  const wapp = `https://wa.me/${wa}?text=${encodeURIComponent(text)}`;
  const dot = tone === "bad" ? "bg-bad" : tone === "warn" ? "bg-warn" : "bg-accent";

  return (
    <li className="inner p-3 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2 font-medium"><span className={`h-2 w-2 rounded-full ${dot}`} /> <span className="truncate">{title}</span></div>
          <div className="text-xs text-muted">{meta}</div>
        </div>
        <span className="font-medium">{amount}</span>
      </div>
      <button type="button" className="mt-2 text-xs text-accent underline" onClick={() => setOpen(!open)}>{open ? "Masquer le message" : "Voir / modifier le message"}</button>
      {open && <textarea className="field mt-2 min-h-44 text-xs" value={text} onChange={(e) => setText(e.target.value)} />}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {email ? (
          <a href={mail} onClick={() => done("sent", "email")} className="btn btn-primary !py-1.5"><Mail size={14} /> E-mail</a>
        ) : (
          <span className="pill px-3 py-1.5 text-xs text-muted" title="Ajoutez l’e-mail dans la fiche client">Pas d’e-mail</span>
        )}
        {wa ? (
          <a href={wapp} target="_blank" rel="noreferrer" onClick={() => done("sent", "whatsapp")} className="btn !py-1.5"><MessageCircle size={14} /> WhatsApp</a>
        ) : (
          <span className="pill px-3 py-1.5 text-xs text-muted" title="Ajoutez le téléphone dans la fiche client">Pas de téléphone</span>
        )}
        <button type="button" className="btn !py-1.5" onClick={async () => { try { await navigator.clipboard.writeText(`${subject}\n\n${text}`); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch {} }}><Copy size={14} /> {copied ? "Copié" : "Copier"}</button>
        <button type="button" disabled={pending} className="btn !py-1.5" onClick={() => done("sent", "autre")}><Check size={14} /> Marquer envoyée</button>
        <button type="button" disabled={pending} className="pill ml-auto grid h-8 w-8 place-items-center text-muted hover:bg-white/10 hover:text-bad" title="Ignorer cette relance" aria-label="Ignorer" onClick={() => done("dismissed")}><X size={14} /></button>
      </div>
    </li>
  );
}
