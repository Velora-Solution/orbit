"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { SendHorizontal, Sparkles, Trash2 } from "lucide-react";
import { clearChat } from "@/app/actions";
import { Markdown } from "@/components/Markdown";

type Msg = { role: "user" | "assistant"; content: string };
type Reply = { text: string; suggestions?: string[]; pending?: unknown; context?: { intent?: string } };

const STARTERS = [
  "Fais un résumé de ma situation",
  "Analyse mes dépenses du mois",
  "Quelles factures sont impayées ?",
  "Où en sont mes projets ?",
  "Quelle est ma rentabilité ?",
  "Génère un rapport complet",
];

export function Chat({ initial, autoSend }: { initial: Msg[]; autoSend: string | null }) {
  const router = useRouter();
  const [msgs, setMsgs] = useState<Msg[]>(initial);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<unknown>(null);
  const [context, setContext] = useState<{ intent?: string } | undefined>();
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const endRef = useRef<HTMLDivElement>(null);
  const sent = useRef(false);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [msgs, busy]);

  async function send(text: string) {
    const t = text.trim();
    if (!t || busy) return;
    setMsgs((m) => [...m, { role: "user", content: t }]);
    setInput("");
    setSuggestions([]);
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: t, pending, context }),
      });
      const json = (await res.json()) as Reply & { error?: string };
      if (!res.ok) throw new Error(json.error ?? "La demande a échoué");
      setMsgs((m) => [...m, { role: "assistant", content: json.text }]);
      setPending(json.pending ?? null);
      setContext(json.context ?? context);
      setSuggestions(json.suggestions ?? []);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Une erreur est survenue");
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
    <div className="card flex h-[calc(100dvh-9.5rem)] flex-col p-3 sm:p-5 lg:h-[calc(100dvh-8.5rem)]">
      <div className="mb-2 flex items-center justify-between px-2">
        <span className="flex items-center gap-2 text-sm text-muted">
          <Sparkles size={16} className="text-accent" /> Assistant intégré · connaît vos projets, clients et finances
        </span>
        {msgs.length > 0 && (
          <button
            className="pill flex items-center gap-1.5 px-3 py-1.5 text-xs text-muted hover:text-white"
            onClick={async () => {
              await clearChat();
              setMsgs([]);
              setPending(null);
              setSuggestions([]);
            }}
          >
            <Trash2 size={13} /> Effacer
          </button>
        )}
      </div>

      <div className="scroll-thin flex-1 space-y-4 overflow-y-auto px-1 py-2 sm:px-3">
        {msgs.length === 0 && (
          <div className="grid h-full place-items-center">
            <div className="max-w-xl text-center">
              <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-full bg-accent/15 text-accent">
                <Sparkles />
              </div>
              <h2 className="text-2xl font-medium">Comment puis-je vous aider ?</h2>
              <p className="mt-1 text-sm text-muted">
                Posez vos questions en français : synthèses, analyse des dépenses, suivi des projets et des factures, création d’éléments, exports et recherche web.
              </p>
              <div className="mt-5 grid gap-2 sm:grid-cols-2">
                {STARTERS.map((s) => (
                  <button key={s} onClick={() => send(s)} className="inner p-3 text-left text-sm hover:bg-white/10">
                    {s}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
        {msgs.map((m, i) => (
          <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
            <div className={`max-w-[94%] rounded-3xl px-4 py-3 text-sm leading-relaxed sm:max-w-[82%] ${m.role === "user" ? "bg-white text-black" : "inner"}`}>
              {m.role === "user" ? <p className="whitespace-pre-wrap">{m.content}</p> : <Markdown text={m.content} />}
            </div>
          </div>
        ))}
        {busy && (
          <div className="flex justify-start">
            <div className="inner flex items-center gap-2 px-4 py-3 text-sm text-muted">
              <span className="flex gap-1">
                {[0, 1, 2].map((d) => (
                  <span key={d} className="h-1.5 w-1.5 animate-bounce rounded-full bg-muted" style={{ animationDelay: `${d * 0.15}s` }} />
                ))}
              </span>
              Analyse de vos données…
            </div>
          </div>
        )}
        {error && <p className="rounded-2xl bg-bad/15 px-4 py-3 text-sm text-bad">{error}</p>}
        <div ref={endRef} />
      </div>

      {suggestions.length > 0 && !busy && (
        <div className="scroll-thin mt-2 flex gap-2 overflow-x-auto pb-1">
          {suggestions.map((s) => (
            <button key={s} onClick={() => send(s)} className={`pill shrink-0 px-4 py-2 text-xs ${/^oui/i.test(s) ? "pill-active" : "hover:bg-white/10"}`}>
              {s}
            </button>
          ))}
        </div>
      )}

      <form
        className="pill mt-2 flex items-center gap-2 py-1.5 pl-5 pr-1.5"
        onSubmit={(e) => {
          e.preventDefault();
          void send(input);
        }}
      >
        <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Posez-moi une question…" className="w-full bg-transparent py-2 text-sm outline-none placeholder:text-muted" disabled={busy} />
        <button disabled={busy || !input.trim()} className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white text-black disabled:opacity-40" aria-label="Envoyer">
          <SendHorizontal size={17} />
        </button>
      </form>
    </div>
  );
}
