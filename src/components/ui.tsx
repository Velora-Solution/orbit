import Link from "next/link";
import type { ReactNode } from "react";
import { tr } from "@/lib/i18n";

export function Card({ children, className = "", title }: { children: ReactNode; className?: string; title?: string }) {
  return (
    <section className={`card p-5 sm:p-6 ${className}`}>
      {title && <h3 className="mb-4 text-lg font-medium">{title}</h3>}
      {children}
    </section>
  );
}

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 className="sr-only">{title}</h2>
        {subtitle && <p className="text-sm text-muted">{subtitle}</p>}
      </div>
      <div className="flex flex-wrap items-center gap-2">{actions}</div>
    </div>
  );
}

const DOT: Record<string, string> = {
  unpaid: "bg-bad",
  paid: "bg-ok",
  pending: "bg-warn",
  partial: "bg-warn",
  active: "bg-ok",
  planned: "bg-accent",
  paused: "bg-warn",
  done: "bg-ok",
  completed: "bg-ok",
  cancelled: "bg-bad",
  draft: "bg-muted",
  sent: "bg-accent",
  signed: "bg-ok",
  accepted: "bg-ok",
  rejected: "bg-bad",
  todo: "bg-muted",
  doing: "bg-accent",
  high: "bg-bad",
  medium: "bg-warn",
  low: "bg-ok",
};

export function StatusBadge({ status }: { status: string }) {
  return (
    <span className="inline-flex items-center gap-2 rounded-full bg-white/[0.07] px-3 py-1 text-xs font-medium">
      <span className={`h-2 w-2 rounded-full ${DOT[status] ?? "bg-muted"}`} />
      {tr(status)}
    </span>
  );
}

export function Delta({ value, className = "" }: { value: number | null; className?: string }) {
  if (value === null || !Number.isFinite(value)) return null;
  const up = value >= 0;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
        up ? "bg-ok text-black" : "bg-bad text-black"
      } ${className}`}
    >
      {up ? "▲" : "▼"} {Math.abs(value).toLocaleString("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} %
    </span>
  );
}

export function ProgressBar({ value, height = "h-2" }: { value: number; height?: string }) {
  return (
    <div className={`w-full overflow-hidden rounded-full bg-white/10 ${height}`}>
      <div
        className="h-full rounded-full bg-gradient-to-r from-accent to-[#8fbaff] transition-all"
        style={{ width: `${Math.max(0, Math.min(100, value))}%` }}
      />
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="rounded-2xl border border-dashed border-line p-8 text-center text-sm text-muted">{children}</div>;
}

export function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: ReactNode }) {
  return (
    <div className="inner p-4">
      <div className="text-xs text-muted">{label}</div>
      <div className="mt-1 text-2xl font-medium tracking-tight">{value}</div>
      {hint && <div className="mt-1 text-xs text-muted">{hint}</div>}
    </div>
  );
}

/** Symbole Orbit : un anneau et un satellite, repris du « O » du logotype. */
export function Logo({ className = "h-7 w-7" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      <defs>
        <linearGradient id="orbit-g" x1="40" y1="8" x2="56" y2="28" gradientUnits="userSpaceOnUse">
          <stop stopColor="#7db0ff" />
          <stop offset="1" stopColor="#a78bfa" />
        </linearGradient>
        <mask id="orbit-m"><rect width="64" height="64" fill="#fff" /><circle cx="46.1" cy="17.9" r="10.5" fill="#000" /></mask>
      </defs>
      <circle cx="32" cy="32" r="20" fill="none" stroke="currentColor" strokeWidth="7" mask="url(#orbit-m)" />
      <circle cx="46.1" cy="17.9" r="6" fill="url(#orbit-g)" />
    </svg>
  );
}

/** Logotype ORBIT : lettres géométriques à trait constant, le « O » porte le satellite. */
export function Wordmark({ className = "h-5 w-auto" }: { className?: string }) {
  return (
    <svg viewBox="0 0 194 48" className={className} role="img" aria-label="Orbit">
      <defs>
        <linearGradient id="orbit-wg" x1="28" y1="4" x2="42" y2="18" gradientUnits="userSpaceOnUse">
          <stop stopColor="#7db0ff" />
          <stop offset="1" stopColor="#a78bfa" />
        </linearGradient>
        <mask id="orbit-wm"><rect width="194" height="48" fill="#fff" /><circle cx="34.7" cy="11.3" r="8" fill="#000" /></mask>
      </defs>
      <g fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="square" strokeLinejoin="miter">
        <circle cx="22" cy="24" r="18" mask="url(#orbit-wm)" />
        <path d="M58 42V6h18a11 11 0 0 1 0 22H58M73 28l14 14" />
        <path d="M102 42V6h16a9 9 0 0 1 0 18h-16M102 24h18a9 9 0 0 1 0 18h-18" />
        <path d="M144 6v36" />
        <path d="M156 6h34M173 6v36" />
      </g>
      <circle cx="34.7" cy="11.3" r="4.6" fill="url(#orbit-wg)" />
    </svg>
  );
}

// Onglets : défilement horizontal sur petit écran (jamais de débordement de la page).
export function TabBar({ tabs, current, base }: { tabs: [string, string][]; current: string; base: string }) {
  return (
    <div className="scroll-thin mb-4 flex max-w-full overflow-x-auto" role="tablist">
      <div className="pill inline-flex shrink-0 p-1 text-sm">
        {tabs.map(([k, l]) => (
          <Link key={k} role="tab" aria-selected={k === current} href={`${base}?tab=${k}`} className={`whitespace-nowrap rounded-full px-4 py-2 sm:px-5 ${k === current ? "bg-white font-medium text-black" : "text-muted"}`}>{l}</Link>
        ))}
      </div>
    </div>
  );
}
