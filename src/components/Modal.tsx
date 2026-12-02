"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { X } from "lucide-react";

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

// Dernier élément ayant eu le focus hors d’une fenêtre : c’est lui qui le récupère à la fermeture.
let lastOutside: HTMLElement | null = null;
if (typeof document !== "undefined") {
  document.addEventListener("focusin", (e) => {
    const t = e.target as HTMLElement;
    if (!t.closest?.('[role="dialog"]')) lastOutside = t;
  });
}

export function Modal({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  const titleId = useId();
  const panel = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; });

  // Échap ferme, Tab reste dans la fenêtre, le focus revient au bouton d’origine à la fermeture.
  useEffect(() => {
    if (!open) return;
    const origin = lastOutside;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") return close.current();
      if (e.key !== "Tab" || !panel.current) return;
      const items = [...panel.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.offsetParent !== null);
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    // Si aucun champ n’a pris le focus (autoFocus), on met le focus sur le premier champ de saisie.
    queueMicrotask(() => {
      if (panel.current && !panel.current.contains(document.activeElement)) {
        (panel.current.querySelector<HTMLElement>("input, select, textarea") ?? panel.current).focus();
      }
    });
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
      if (origin && document.contains(origin)) origin.focus();
    };
  }, [open]);

  if (!open) return null;
  return (
    <div className="modal-root fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-labelledby={titleId}>
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} aria-hidden="true" />
      <div ref={panel} tabIndex={-1} className="modal-panel card relative z-10 max-h-[92dvh] w-full overflow-y-auto rounded-b-none bg-[#101012] p-5 outline-none sm:max-w-xl sm:rounded-b-[28px] sm:p-6 scroll-thin">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h3 id={titleId} className="min-w-0 text-lg font-medium">{title}</h3>
          <button type="button" onClick={onClose} className="pill grid h-9 w-9 shrink-0 place-items-center hover:bg-white/10" aria-label="Fermer">
            <X size={16} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
