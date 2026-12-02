"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { BarChart3, ChevronDown, ChevronLeft, ChevronRight, Minimize2, Maximize2, SendHorizontal, SlidersHorizontal, Sparkles } from "lucide-react";
import { Delta } from "./ui";
import { iso, moneyInt, nb, short } from "@/lib/format";
import { DOW_SHORT, MONTHS_SHORT, MONTHS_LONG } from "@/lib/i18n";

const amt = (n: number, c: string) => moneyInt(n, c);
const parse = (s: string) => new Date(s + "T00:00:00");
const MONTHS = MONTHS_SHORT;
const DOW = DOW_SHORT;

/* ------------------------------ Revenue ------------------------------ */

type Period = "weekly" | "monthly" | "yearly" | "range";
const PERIOD_LABEL: Record<Period, string> = { weekly: "Semaine", monthly: "Mois", yearly: "Année", range: "Période" };
const periodLabel = (d: number) => (d === 365 ? "12 derniers mois" : `${d} derniers jours`);
type Bucket = { label: string; value: number };

function addDays(d: Date, n: number) {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

function buildBuckets(period: Period, today: Date, paid: { d: string; a: number }[], offset: 0 | 1): Bucket[] {
  const sumRange = (from: Date, to: Date) => {
    const f = iso(from), t = iso(to);
    return paid.reduce((s, p) => (p.d >= f && p.d <= t ? s + p.a : s), 0);
  };
  const out: Bucket[] = [];
  if (period === "weekly" || period === "monthly") {
    const n = period === "weekly" ? 7 : 30;
    const end = addDays(today, -n * offset);
    for (let i = n - 1; i >= 0; i--) {
      const day = addDays(end, -i);
      out.push({
        label: period === "weekly" ? DOW[(day.getDay() + 6) % 7] : String(day.getDate()),
        value: sumRange(day, day),
      });
    }
  } else if (period === "range") {
    const end = addDays(today, -84 * offset);
    for (let i = 11; i >= 0; i--) {
      const to = addDays(end, -i * 7);
      const from = addDays(to, -6);
      out.push({ label: `${to.getDate()}/${to.getMonth() + 1}`, value: sumRange(from, to) });
    }
  } else {
    for (let i = 11; i >= 0; i--) {
      const m = new Date(today.getFullYear(), today.getMonth() - i - 12 * offset, 1);
      const end = new Date(m.getFullYear(), m.getMonth() + 1, 0);
      out.push({ label: MONTHS[m.getMonth()], value: sumRange(m, end) });
    }
  }
  return out;
}

function niceMax(v: number) {
  if (v <= 0) return 100;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  const n = v / p;
  const step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 4 ? 4 : n <= 5 ? 5 : 10;
  return step * p;
}

export function RevenueCard({ paid, today, currency }: { paid: { d: string; a: number }[]; today: string; currency: string }) {
  const [period, setPeriod] = useState<Period>("yearly");
  const [hover, setHover] = useState<number | null>(null);
  const t = parse(today);

  const { cur, prev } = useMemo(
    () => ({ cur: buildBuckets(period, t, paid, 0), prev: buildBuckets(period, t, paid, 1) }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [period, today, paid],
  );
  const total = cur.reduce((s, b) => s + b.value, 0);
  const prevTotal = prev.reduce((s, b) => s + b.value, 0);
  const delta = prevTotal > 0 ? ((total - prevTotal) / prevTotal) * 100 : total > 0 ? 100 : null;

  const max = niceMax(Math.max(...cur.map((b) => b.value)));
  const ticks = [0, 1, 2, 3, 4].map((i) => (max / 4) * i);
  const peak = cur.reduce((bi, b, i, a) => (b.value > a[bi].value ? i : bi), 0);
  const sel = hover ?? (cur[peak].value > 0 ? peak : null);
  const dense = cur.length > 14;

  return (
    <section className="card p-5 sm:p-7">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h2 className="text-2xl font-medium tracking-tight sm:text-3xl">Chiffre d’affaires</h2>
        <div className="flex items-center gap-2">
          <div className="pill flex p-1 text-sm">
            {(["weekly", "monthly", "yearly", "range"] as Period[]).map((p) => (
              <button
                key={p}
                onClick={() => setPeriod(p)}
                className={`rounded-full px-2.5 py-1.5 transition sm:px-4 ${period === p ? "bg-white font-medium text-black" : "text-muted hover:text-white"}`}
              >
                {PERIOD_LABEL[p]}
              </button>
            ))}
          </div>
          <span className="pill hidden h-11 w-11 place-items-center sm:grid" aria-hidden>
            <SlidersHorizontal size={16} />
          </span>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <span className="text-4xl font-medium tracking-tight sm:text-5xl">
          {amt(total, currency)}
        </span>
        <Delta value={delta} />
        <span className="text-sm text-muted">
          vs {amt(prevTotal, currency)} période précédente
        </span>
      </div>

      <div className="mt-6 flex gap-3 sm:gap-5">
        <div className="flex h-72 flex-col-reverse justify-between pb-8 text-xs text-muted sm:h-80">
          {ticks.map((tk) => (
            <span key={tk} className="leading-none">
              {short(tk)}
            </span>
          ))}
        </div>
        <div className="min-w-0 flex-1 overflow-x-auto pb-1 scroll-thin">
          <div className={`flex h-72 items-end gap-1.5 sm:h-80 sm:gap-2.5 ${dense ? "min-w-[640px] sm:min-w-0" : ""}`}>
            {cur.map((b, i) => {
              const h = Math.max(b.value > 0 ? (b.value / max) * 100 : 4, 4);
              const isSel = sel === i;
              const prevV = prev[i]?.value ?? 0;
              const d = prevV > 0 ? ((b.value - prevV) / prevV) * 100 : null;
              return (
                <div
                  key={i}
                  className="flex h-full min-w-0 flex-1 cursor-pointer flex-col items-center justify-end"
                  onMouseEnter={() => setHover(i)}
                  onMouseLeave={() => setHover(null)}
                  onClick={() => setHover(i)}
                >
                  <div className="relative flex w-full flex-1 items-end pb-0" style={{ minHeight: 0 }}>
                    <div
                      className={`relative w-full overflow-hidden rounded-t-[999px] rounded-b-[999px] transition-all duration-300 ${
                        isSel ? "bg-gradient-to-b from-[#7bb0ff] to-[#4a86f0]" : "hatch"
                      }`}
                      style={{ height: `${h * 0.88}%` }}
                    >
                      {!isSel && <span className="absolute left-1/2 top-2 h-[3px] w-1/2 -translate-x-1/2 rounded-full bg-white/70" />}
                      {isSel && b.value > 0 && !dense && (
                        <span className="absolute inset-x-0 bottom-3 hidden text-center text-[11px] font-medium text-white sm:block sm:text-xs">
                          {short(b.value)}
                        </span>
                      )}
                    </div>
                    {isSel && (
                      <div
                        className={`absolute z-10 whitespace-nowrap rounded-full bg-[#2b3b57] px-2.5 py-1 text-[11px] font-medium text-white shadow-lg ${i >= cur.length - 2 ? "right-0" : i === 0 ? "left-0" : "left-1/2 -translate-x-1/2"}`}
                        style={{ bottom: `calc(${h * 0.88}% - 6px)` }}
                      >
                        {dense ? short(b.value) : d === null ? "nouveau" : `${d >= 0 ? "▲ +" : "▼ "}${Math.round(d)}%`}
                      </div>
                    )}
                  </div>
                  <span className={`mt-3 h-4 text-[10px] sm:text-sm ${isSel ? "text-white" : "text-muted"} ${dense && i % 3 !== 0 ? "invisible" : ""}`}>{dense ? b.label : <><span className="sm:hidden">{b.label.charAt(0).toUpperCase()}</span><span className="hidden sm:inline">{b.label}</span></>}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ------------------------------ Calendar ------------------------------ */

export type CalEvent = { date: string; label: string; kind: "task" | "project" | "invoice"; amount?: number };

export function CalendarCard({ events, today, currency, dueTotal }: { events: CalEvent[]; today: string; currency: string; dueTotal: Record<string, number> }) {
  const t = parse(today);
  const [view, setView] = useState({ y: t.getFullYear(), m: t.getMonth() });
  const [selected, setSelected] = useState(today);

  const first = new Date(view.y, view.m, 1);
  const lead = (first.getDay() + 6) % 7;
  const daysIn = new Date(view.y, view.m + 1, 0).getDate();
  const cells: { key: string; day?: number; date?: string }[] = [];
  for (let i = 0; i < lead; i++) cells.push({ key: "l" + i });
  for (let d = 1; d <= daysIn; d++) cells.push({ key: "d" + d, day: d, date: iso(new Date(view.y, view.m, d)) });
  while (cells.length % 7 !== 0) cells.push({ key: "t" + cells.length });

  const byDate = useMemo(() => {
    const m = new Map<string, CalEvent[]>();
    events.forEach((e) => m.set(e.date, [...(m.get(e.date) ?? []), e]));
    return m;
  }, [events]);

  const monthKey = `${view.y}-${String(view.m + 1).padStart(2, "0")}`;
  const due = dueTotal[monthKey] ?? 0;
  const dayEvents = byDate.get(selected) ?? [];
  const shift = (n: number) => setView((v) => {
    const d = new Date(v.y, v.m + n, 1);
    return { y: d.getFullYear(), m: d.getMonth() };
  });

  return (
    <section className="card flex flex-col p-5 sm:p-6">
      <div className="flex items-center justify-between">
        <button onClick={() => shift(-1)} className="pill grid h-10 w-10 place-items-center hover:bg-white/10" aria-label="Mois précédent"><ChevronLeft size={16} /></button>
        <span className="text-lg"><span className="capitalize">{MONTHS_LONG[view.m]}</span> {view.y}</span>
        <button onClick={() => shift(1)} className="pill grid h-10 w-10 place-items-center hover:bg-white/10" aria-label="Mois suivant"><ChevronRight size={16} /></button>
      </div>
      <div className="mt-5 grid grid-cols-7 gap-1.5 text-center text-sm">
        {["L", "M", "M", "J", "V", "S", "D"].map((d, i) => (
          <div key={i} className="pb-1 text-muted">{d}</div>
        ))}
        {cells.map((c) =>
          c.day ? (
            <button
              key={c.key}
              onClick={() => setSelected(c.date!)}
              className={`relative grid aspect-[1.15] place-items-center rounded-xl text-sm transition ${
                selected === c.date ? "bg-accent text-white" : c.date === today ? "bg-white/15" : "bg-white/[0.05] hover:bg-white/10"
              }`}
            >
              {c.day}
              {byDate.has(c.date!) && <span className={`absolute bottom-1 h-1 w-1 rounded-full ${selected === c.date ? "bg-white" : "bg-accent"}`} />}
            </button>
          ) : (
            <div key={c.key} className="hatch aspect-[1.15] rounded-xl" />
          ),
        )}
      </div>

      <div className="inner mt-4 flex items-center gap-4 p-3 sm:p-4">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-white/10"><BarChart3 size={20} /></span>
        <div className="min-w-0">
          <div className="flex items-start gap-2">
            <span className="truncate text-3xl font-medium tracking-tight sm:text-4xl">{amt(due, currency)}</span>
          </div>
          <div className="text-xs text-muted">factures à échéance ce mois-ci</div>
        </div>
      </div>

      <div className="mt-3 min-h-10 space-y-1.5 text-sm">
        <div className="text-xs text-muted">{parse(selected).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })}</div>
        {dayEvents.length === 0 ? (
          <div className="text-muted">Rien de prévu ce jour-là.</div>
        ) : (
          dayEvents.slice(0, 4).map((e, i) => (
            <div key={i} className="flex items-center gap-2">
              <span className={`h-2 w-2 rounded-full ${e.kind === "task" ? "bg-accent" : e.kind === "project" ? "bg-warn" : "bg-ok"}`} />
              <span className="truncate">{e.label}</span>
            </div>
          ))
        )}
      </div>
    </section>
  );
}

/* ------------------------------ Spending ------------------------------ */

const CAT_COLORS: Record<string, string> = {
  "Activité": "#ff8a2a",
  Repas: "#3ecf8e",
  "Fournitures de bureau": "#f5c518",
  "Récompenses": "#5c9bff",
  "Internet et téléphone": "#a78bfa",
  Logiciels: "#2dd4bf",
  Transport: "#f472b6",
  Salaires: "#fb7185",
  Autre: "#3a3a3d",
};

export function SpendingCard({ expenses, today, currency }: { expenses: { d: string; a: number; c: string }[]; today: string; currency: string }) {
  const [days, setDays] = useState(30);
  const [open, setOpen] = useState(false);
  const [hoverCat, setHoverCat] = useState<string | null>(null);
  const t = parse(today);
  const from = iso(addDays(t, -days));

  const { total, cats } = useMemo(() => {
    const m = new Map<string, number>();
    expenses.filter((e) => e.d >= from).forEach((e) => m.set(e.c, (m.get(e.c) ?? 0) + e.a));
    const list = [...m.entries()].sort((a, b) => b[1] - a[1]).map(([name, value]) => ({ name, value }));
    return { total: list.reduce((s, c) => s + c.value, 0), cats: list };
  }, [expenses, from]);

  const R = 88, C = 2 * Math.PI * R;
  const gap = cats.length > 1 ? 10 : 0;
  const segs = cats.map((c, idx) => {
    const len = total ? (c.value / total) * C : 0;
    const off = cats.slice(0, idx).reduce((a, x) => a + (total ? (x.value / total) * C : 0), 0);
    return { ...c, len: Math.max(len - gap, 2), off };
  });
  const hov = cats.find((c) => c.name === hoverCat);
  const legend = [...cats.map((c) => c.name), ...Object.keys(CAT_COLORS).filter((k) => !cats.some((c) => c.name === k))].slice(0, 6);
  const top = cats.slice(0, 2).map((c) => c.name);

  return (
    <section className="card flex flex-col p-5 sm:p-6">
      <div className="flex items-start justify-between">
        <h2 className="text-2xl font-medium tracking-tight sm:text-3xl">Dépenses</h2>
        <div className="relative">
          <button onClick={() => setOpen((o) => !o)} className="pill flex items-center gap-2 px-4 py-2.5 text-sm">
            {periodLabel(days)} <ChevronDown size={14} />
          </button>
          {open && (
            <>
              <div className="fixed inset-0 z-20" onClick={() => setOpen(false)} />
              <div className="card absolute right-0 z-30 mt-2 w-40 bg-[#121214] p-1.5 text-sm shadow-xl">
                {[7, 30, 90, 365].map((d) => (
                  <button key={d} onClick={() => { setDays(d); setOpen(false); }} className="block w-full rounded-xl px-3 py-2 text-left hover:bg-white/10">
                    {periodLabel(d)}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      <div className="mt-4 flex flex-col items-center gap-4 sm:flex-row sm:items-center sm:gap-6">
        <div className="relative h-56 w-56 shrink-0">
          <svg viewBox="0 0 220 220" className="h-full w-full -rotate-90">
            <circle cx="110" cy="110" r={R} fill="none" stroke="#1d1d1f" strokeWidth="24" />
            {segs.map((s) => (
              <circle
                key={s.name}
                cx="110"
                cy="110"
                r={R}
                fill="none"
                stroke={CAT_COLORS[s.name] ?? "#888"}
                strokeWidth={hoverCat === s.name ? 28 : 24}
                strokeLinecap="round"
                strokeDasharray={`${s.len} ${C}`}
                strokeDashoffset={-s.off - gap / 2}
                className="cursor-pointer transition-all"
                onMouseEnter={() => setHoverCat(s.name)}
                onMouseLeave={() => setHoverCat(null)}
              />
            ))}
          </svg>
          <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
            <div>
              <div className="text-lg font-medium tracking-tight sm:text-xl">{amt(total, currency)}</div>
              <div className="text-sm text-muted">Total</div>
            </div>
          </div>
          {hov && (
            <div className="absolute -top-1 right-0 rounded-xl bg-[#26262a] px-3 py-1.5 text-xs shadow-lg">
              <span className="mr-1.5 inline-block h-2 w-2 rounded-full" style={{ background: CAT_COLORS[hov.name] ?? "#888" }} />
              {amt(hov.value, currency)} ({Math.round((hov.value / total) * 100)}%)
            </div>
          )}
        </div>
        <ul className="grid w-full grid-cols-2 gap-x-4 gap-y-3 text-sm sm:grid-cols-1">
          {legend.map((name) => (
            <li key={name} className="flex items-center gap-3">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: CAT_COLORS[name] ?? "#888" }} />
              <span className="truncate">{name}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="inner mt-5 flex items-start gap-3 p-4 text-sm text-muted">
        <Sparkles size={16} className="mt-0.5 shrink-0" />
        {total === 0
          ? "Aucune dépense enregistrée sur cette période."
          : `L’essentiel des dépenses provient de « ${top.join(" » et « ")} »${cats.length > 2 ? `, suivi de « ${cats[2].name} »` : ""}.`}
      </div>
    </section>
  );
}

/* ------------------------------ AI card ------------------------------ */

export function AICard({
  summary,
  statA,
  statB,
}: {
  summary: string;
  statA: { label: string; value: number; badge: string; tone: "ok" | "warn" };
  statB: { label: string; value: number; badge: string; tone: "ok" | "warn" };
}) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [min, setMin] = useState(false);
  const badge = (tone: "ok" | "warn") => (tone === "ok" ? "bg-ok text-black" : "bg-warn text-black");

  return (
    <section className="card flex flex-col p-5 sm:p-6">
      <div className="flex items-center justify-between">
        <h2 className="flex items-center gap-2 text-xl font-medium tracking-tight sm:text-2xl">
          <Sparkles size={20} className="shrink-0 text-accent" /> Comment puis-je vous aider ?
        </h2>
        <button onClick={() => setMin((m) => !m)} className="pill grid h-10 w-10 shrink-0 place-items-center hover:bg-white/10" aria-label="Réduire ou agrandir le résumé">
          {min ? <Maximize2 size={15} /> : <Minimize2 size={15} />}
        </button>
      </div>
      {!min && (
        <>
          <div className="mt-5">
            <div className="mb-2 font-medium">Résumé de l’assistant</div>
            <p className="line-clamp-4 text-sm leading-relaxed text-muted">
              {summary}{" "}
              <a href="/assistant?q=Fais%20un%20r%C3%A9sum%C3%A9%20d%C3%A9taill%C3%A9%20de%20ma%20situation" className="text-accent">Lire la suite</a>
            </p>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3">
            {[statA, statB].map((s) => (
              <div key={s.label} className="inner p-4">
                <div className="text-sm text-muted">{s.label}</div>
                <div className="mt-2 flex items-center gap-2">
                  <span className="text-3xl font-medium sm:text-4xl">{s.value}</span>
                  <span className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${badge(s.tone)}`}>{s.badge}</span>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
      <form
        className="pill mt-auto flex items-center gap-2 py-1.5 pl-5 pr-1.5 pt-1.5"
        style={{ marginTop: min ? "1.25rem" : undefined }}
        onSubmit={(e) => {
          e.preventDefault();
          router.push(`/assistant${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ""}`);
        }}
      >
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Posez-moi une question…" className="w-full bg-transparent py-2 text-sm outline-none placeholder:text-muted" />
        <button className="grid h-10 w-10 shrink-0 place-items-center rounded-full hover:bg-white/10" aria-label="Envoyer"><SendHorizontal size={17} /></button>
      </form>
    </section>
  );
}
