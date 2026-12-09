import type { ReactNode } from "react";
import { fmtDate, money } from "@/lib/format";
import { amountInWords } from "@/lib/words";
import type { LineItem } from "@/lib/entities";
import type { Settings } from "@/lib/session";

export const INK = "#14213d";
export const BRAND = "#1f3a8a";

type Meta = [string, ReactNode][];

/** Feuille A4 : en-tête (logo + société), titre du document, contenu, pied de page légal. */
export function Sheet({
  s,
  title,
  number,
  meta,
  stamp,
  children,
}: {
  s: Settings;
  title: string;
  number?: string;
  meta?: Meta;
  stamp?: { text: string; tone: "ok" | "bad" | "muted" };
  children: ReactNode;
}) {
  const name = s.businessName || s.name;
  const legal = [s.businessNif && `NIF : ${s.businessNif}`, s.businessStat && `STAT : ${s.businessStat}`].filter(Boolean).join("  ·  ");
  const contact = [s.businessPhone, s.businessEmail, s.businessContact].filter(Boolean).join("  ·  ");
  return (
    <div className="sheet-bg">
      <article className="sheet">
        {stamp && <div className={`stamp stamp-${stamp.tone}`}>{stamp.text}</div>}
        <header className="flex items-start justify-between gap-6">
          <div className="flex min-w-0 items-start gap-4">
            {s.businessLogo && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={s.businessLogo} alt="" className="h-16 w-auto max-w-[140px] object-contain" />
            )}
            <div className="min-w-0 text-[12px] leading-relaxed" style={{ color: "#374151" }}>
              <div className="text-[17px] font-semibold" style={{ color: INK }}>{name}</div>
              {s.businessAddress && <div>{s.businessAddress}</div>}
              {contact && <div>{contact}</div>}
              {legal && <div>{legal}</div>}
            </div>
          </div>
          <div className="shrink-0 text-right">
            <h1 className="text-[26px] font-bold uppercase tracking-wide" style={{ color: BRAND }}>{title}</h1>
            {number && <div className="text-[14px] font-semibold" style={{ color: INK }}>N° {number}</div>}
          </div>
        </header>
        <div className="my-5 h-[3px] rounded" style={{ background: `linear-gradient(90deg, ${BRAND}, #7aa2ff)` }} />
        {meta && (
          <dl className="mb-5 grid grid-cols-2 gap-x-6 gap-y-1 text-[12px] sm:grid-cols-4">
            {meta.map(([k, v]) => (
              <div key={k}>
                <dt className="text-[12px] uppercase tracking-wider text-gray-500">{k}</dt>
                <dd className="font-medium" style={{ color: INK }}>{v}</dd>
              </div>
            ))}
          </dl>
        )}
        <div className="sheet-body text-[12.5px] leading-relaxed" style={{ color: "#1f2937" }}>{children}</div>
        <footer className="sheet-foot text-center text-[12px] leading-snug text-gray-500">
          {s.businessFooter && <p className="mb-1 whitespace-pre-line">{s.businessFooter}</p>}
          <p>{[name, s.businessAddress, legal].filter(Boolean).join("  ·  ")}</p>
        </footer>
      </article>
    </div>
  );
}

type Party = { name?: string | null; company?: string | null; address?: string | null; phone?: string | null; email?: string | null } | null;

function Box({ label, name, lines }: { label: string; name: string; lines: (string | null | undefined)[] }) {
return (
  <div className="rounded-lg border border-gray-200 p-3" style={{ background: "#f8fafc" }}>
    <div className="mb-1 text-[12px] font-semibold uppercase tracking-wider" style={{ color: BRAND }}>{label}</div>
    <div className="text-[13px] font-semibold" style={{ color: INK }}>{name}</div>
    {lines.map((l, i) => <div key={i} className="text-[12px] text-gray-600">{l}</div>)}
  </div>

);
}

export function Parties({ s, client, labels = ["Émetteur", "Destinataire"] }: { s: Settings; client: Party; labels?: [string, string] }) {
  const me = [s.businessAddress, [s.businessPhone, s.businessEmail].filter(Boolean).join(" · "), [s.businessNif && `NIF ${s.businessNif}`, s.businessStat && `STAT ${s.businessStat}`].filter(Boolean).join(" · ")].filter(Boolean);
  const them = [client?.company, client?.address, [client?.phone, client?.email].filter(Boolean).join(" · ")].filter(Boolean);
  return (
    <div className="mb-5 grid grid-cols-2 gap-4">
      <Box label={labels[0]} name={s.businessName || s.name} lines={me} />
      <Box label={labels[1]} name={client?.name ?? "—"} lines={them} />
    </div>
  );
}

export function Lines({ items, currency }: { items: LineItem[]; currency: string }) {
  return (
    <table className="w-full border-collapse text-[12px]">
      <thead>
        <tr style={{ background: BRAND, color: "#fff" }}>
          <th className="w-8 px-2 py-2 text-left font-medium">#</th>
          <th className="px-2 py-2 text-left font-medium">Désignation</th>
          <th className="w-14 px-2 py-2 text-right font-medium">Qté</th>
          <th className="w-28 px-2 py-2 text-right font-medium">Prix unitaire</th>
          <th className="w-32 px-2 py-2 text-right font-medium">Total HT</th>
        </tr>
      </thead>
      <tbody>
        {items.map((i, k) => (
          <tr key={k} style={{ background: k % 2 ? "#f8fafc" : "#fff", breakInside: "avoid" }} className="border-b border-gray-200">
            <td className="px-2 py-2 text-gray-500">{k + 1}</td>
            <td className="whitespace-pre-line px-2 py-2">{i.description}</td>
            <td className="px-2 py-2 text-right">{i.qty}</td>
            <td className="px-2 py-2 text-right">{money(i.price, currency)}</td>
            <td className="px-2 py-2 text-right font-medium">{money(i.qty * i.price, currency)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Row({ k, v, strong, light }: { k: string; v: string; strong?: boolean; light?: boolean }) {
  return (
    <div className={`flex justify-between gap-6 py-1 ${strong ? "text-[14px] font-bold" : ""}`}><span className={light ? "" : "text-gray-600"}>{k}</span><span>{v}</span></div>
  );
}

export function Totals({
  currency,
  subtotal,
  tax,
  taxRate,
  total,
  paid,
  totalLabel = "Total TTC",
}: {
  currency: string;
  subtotal: number;
  tax: number;
  taxRate: number;
  total: number;
  paid?: number;
  totalLabel?: string;
}) {
  return (
    <div className="mt-4 flex flex-wrap items-start justify-between gap-6" style={{ breakInside: "avoid" }}>
      <p className="max-w-[55%] text-[11.5px] italic text-gray-600">
        Arrêté la présente somme à : <strong className="not-italic" style={{ color: INK }}>{amountInWords(total, currency)}</strong>.
      </p>
      <div className="w-64 rounded-lg border border-gray-200 px-3 py-2 text-[12.5px]">
        <Row k="Total HT" v={money(subtotal, currency)} />
        <Row k={`TVA (${taxRate} %)`} v={money(tax, currency)} />
        <div className="my-1 h-px bg-gray-300" />
        <div style={{ color: BRAND }}><Row k={totalLabel} v={money(total, currency)} strong /></div>
        {paid !== undefined && paid > 0 && <Row k="Déjà réglé" v={`− ${money(paid, currency)}`} />}
        {paid !== undefined && (
          <div className="mt-1 rounded px-2 py-1" style={{ background: BRAND, color: "#fff" }}>
            <Row k="Reste à payer" v={money(Math.max(0, total - paid), currency)} strong light />
          </div>
        )}
      </div>
    </div>
  );
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-5" style={{ breakInside: "avoid" }}>
      <h3 className="mb-1 text-[12px] font-semibold uppercase tracking-wider" style={{ color: BRAND }}>{title}</h3>
      <div className="whitespace-pre-line text-[12px] text-gray-700">{children}</div>
    </section>
  );
}

export function Signatures({ left, right, place }: { left: string; right: string; place?: string }) {
  return (
    <div className="mt-8" style={{ breakInside: "avoid" }}>
      {place && <p className="mb-3 text-[12px]">{place}</p>}
      <div className="grid grid-cols-2 gap-8 text-[12px]">
        {[left, right].map((l) => (
          <div key={l} className="rounded-lg border border-dashed border-gray-300 p-3">
            <div className="font-medium" style={{ color: INK }}>{l}</div>
            <div className="text-[12px] text-gray-500">Date, signature et cachet</div>
            <div className="h-20" />
          </div>
        ))}
      </div>
    </div>
  );
}

export const when = (d: string | null | undefined) => (d ? fmtDate(d) : "—");
