"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Download, SendHorizontal, Sparkles, Trash2 } from "lucide-react";
import { clearChat } from "@/app/actions";

type Msg = { role: "user" | "assistant"; content: string };

const SUGGESTIONS = [
  "Give me a summary of my projects and deadlines",
  "Analyse my expenses of the last 90 days",
  "Which invoices are late or unpaid?",
  "Export my invoices to CSV",
  "Create a project 'Website redesign' with 4 tasks",
  "Search the web: average freelance web design rates in 2026",
];

export function Chat({ initial, autoSend }: { initial: Msg[]; autoSend: string | null }) {
  const router = useRouter();
  const [msgs, setMsgs] = useState<Msg[]>(initial);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const sent = useRef(false);

  useEffect(() => endRef.current?.scrollIntoView({ behavior: "smooth" }), [msgs, busy]);

  async function send(text: string) {
    const t = text.trim();
    if (!t || busy) return;
    const next = [...msgs, { role: "user" as const, content: t }];
    setMsgs(next);
    setInput("");
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: next }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Request failed");
      setMsgs([...next, { role: "assistant", content: json.reply }]);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (autoSend && !sent.current) {
      sent.current = true;
      void send(autoSend);
      router.replace("/assistant");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="card flex h-[calc(100dvh-9.5rem)] flex-col p-3 sm:p-5 lg:h-[calc(100dvh-10rem)]">
      <div className="mb-2 flex items-center justify-between px-2">
        <span className="flex items-center gap-2 text-sm text-muted"><Sparkles size={16} className="text-accent" /> Knows your projects, clients &amp; finances · can search the web</span>
        {msgs.length > 0 && (
          <button
            className="pill flex items-center gap-1.5 px-3 py-1.5 text-xs text-muted hover:text-white"
            onClick={async () => { await clearChat(); setMsgs([]); }}
          >
            <Trash2 size={13} /> Clear
          </button>
        )}
      </div>

      <div className="scroll-thin flex-1 space-y-4 overflow-y-auto px-1 py-2 sm:px-3">
        {msgs.length === 0 && (
          <div className="grid h-full place-items-center">
            <div className="max-w-xl text-center">
              <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-full bg-accent/15 text-accent"><Sparkles /></div>
              <h2 className="text-2xl font-medium">How can I help you?</h2>
              <p className="mt-1 text-sm text-muted">Ask for summaries, analyses, exports, create or update records, or research anything online.</p>
              <div className="mt-5 grid gap-2 sm:grid-cols-2">
                {SUGGESTIONS.map((s) => (
                  <button key={s} onClick={() => send(s)} className="inner p-3 text-left text-sm hover:bg-white/10">{s}</button>
                ))}
              </div>
            </div>
          </div>
        )}
        {msgs.map((m, i) => (
          <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
            <div className={`max-w-[92%] rounded-3xl px-4 py-3 text-sm leading-relaxed sm:max-w-[80%] ${m.role === "user" ? "bg-white text-black" : "inner"}`}>
              {m.role === "user" ? <p className="whitespace-pre-wrap">{m.content}</p> : <Markdown text={m.content} />}
            </div>
          </div>
        ))}
        {busy && (
          <div className="flex justify-start">
            <div className="inner flex items-center gap-2 px-4 py-3 text-sm text-muted">
              <span className="flex gap-1">{[0, 1, 2].map((d) => <span key={d} className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted" style={{ animationDelay: `${d * 0.15}s` }} />)}</span>
              Working on it…
            </div>
          </div>
        )}
        {error && <p className="rounded-2xl bg-bad/15 px-4 py-3 text-sm text-bad">{error}</p>}
        <div ref={endRef} />
      </div>

      <form className="pill mt-2 flex items-center gap-2 py-1.5 pl-5 pr-1.5" onSubmit={(e) => { e.preventDefault(); void send(input); }}>
        <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ask me anything…" className="w-full bg-transparent py-2 text-sm outline-none placeholder:text-muted" disabled={busy} />
        <button disabled={busy || !input.trim()} className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white text-black disabled:opacity-40" aria-label="Send"><SendHorizontal size={17} /></button>
      </form>
    </div>
  );
}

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

function Markdown({ text }: { text: string }) {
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
            <thead><tr>{head.map((h, k) => <th key={k} className="border-b border-line px-2 py-1.5 font-medium">{inline(h)}</th>)}</tr></thead>
            <tbody>{rows.map((r, k) => <tr key={k}>{r.map((c, j) => <td key={j} className="border-b border-line/50 px-2 py-1.5">{inline(c)}</td>)}</tr>)}</tbody>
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
