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

export function Logo({ className = "h-7 w-7" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      <defs>
        <linearGradient id="orbit-g" x1="8" y1="8" x2="56" y2="56" gradientUnits="userSpaceOnUse">
          <stop stopColor="#7db0ff" />
          <stop offset="1" stopColor="#a78bfa" />
        </linearGradient>
      </defs>
      <g transform="rotate(-28 32 32)">
        <ellipse cx="32" cy="32" rx="24" ry="10" fill="none" stroke="url(#orbit-g)" strokeWidth="4" />
      </g>
      <circle cx="32" cy="32" r="10" fill="#fff" />
      <circle cx="53" cy="21.5" r="4.5" fill="#a78bfa" />
    </svg>
  );
}
