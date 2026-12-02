import { Fragment } from "react";
import { Download } from "lucide-react";

/* Minimal, safe markdown renderer (no HTML injection): headings, lists, tables, bold, code, links. */
function inline(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g);
  return parts.map((p, i) => {
    if (p.startsWith("**") && p.endsWith("**")) return <strong key={i}>{p.slice(2, -2)}</strong>;
    if (p.startsWith("`") && p.endsWith("`")) return <code key={i} className="rounded bg-white/10 px-1 py-0.5 text-[0.85em]">{p.slice(1, -1)}</code>;
    const m = p.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (m) {
      const href = m[2];
      const safe = href.startsWith("/") || /^https?:\/\//.test(href);
      if (!safe) return <Fragment key={i}>{m[1]}</Fragment>;
      const isExport = href.startsWith("/api/export");
      return (
        <a key={i} href={href} target={href.startsWith("/") ? undefined : "_blank"} rel="noreferrer noopener" className={isExport ? "btn btn-primary my-1 !py-1.5" : "text-accent underline"}>
          {isExport && <Download size={14} />}{m[1]}
        </a>
      );
    }
    return <Fragment key={i}>{p}</Fragment>;
  });
}

export function Markdown({ text, light = false }: { text: string; light?: boolean }) {
  const B = light ? "border-black/20" : "border-line";
  const lines = text.split("\n");
  const out: React.ReactNode[] = [];
  let i = 0;
  while (i < lines.length) {
    const l = lines[i];
    if (/^\s*\|.*\|\s*$/.test(l) && /^\s*\|[\s:|-]+\|\s*$/.test(lines[i + 1] ?? "")) {
      const rows: string[][] = [];
      const head = l.trim().slice(1, -1).split("|").map((c) => c.trim());
      i += 2;
      while (i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i])) {
        rows.push(lines[i].trim().slice(1, -1).split("|").map((c) => c.trim()));
        i++;
      }
      out.push(
        <div key={out.length} className="scroll-thin my-2 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead><tr>{head.map((h, k) => <th key={k} className={`border-b ${B} px-2 py-1.5 font-medium`}>{inline(h)}</th>)}</tr></thead>
            <tbody>{rows.map((r, k) => <tr key={k}>{r.map((c, j) => <td key={j} className={`border-b ${B} px-2 py-1.5`}>{inline(c)}</td>)}</tr>)}</tbody>
          </table>
        </div>,
      );
      continue;
    }
    const h = l.match(/^(#{1,4})\s+(.*)/);
    if (h) { out.push(<p key={out.length} className="mb-1 mt-3 font-semibold">{inline(h[2])}</p>); i++; continue; }
    if (/^\s*[-*]\s+/.test(l)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) items.push(lines[i++].replace(/^\s*[-*]\s+/, ""));
      out.push(<ul key={out.length} className="my-1 list-disc space-y-0.5 pl-5">{items.map((t, k) => <li key={k}>{inline(t)}</li>)}</ul>);
      continue;
    }
    if (/^\s*\d+\.\s+/.test(l)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) items.push(lines[i++].replace(/^\s*\d+\.\s+/, ""));
      out.push(<ol key={out.length} className="my-1 list-decimal space-y-0.5 pl-5">{items.map((t, k) => <li key={k}>{inline(t)}</li>)}</ol>);
      continue;
    }
    if (l.trim() === "") { i++; continue; }
    out.push(<p key={out.length} className="my-1">{inline(l)}</p>);
    i++;
  }
  return <>{out}</>;
}
