import Anthropic from "@anthropic-ai/sdk";
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { CUSTOM_TOOLS, runTool } from "@/lib/assistant-tools";

export const maxDuration = 300;

const MODEL = process.env.ANTHROPIC_MODEL || "claude-opus-5-5";

export async function POST(req: NextRequest) {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  if (!process.env.ANTHROPIC_API_KEY) {
    return NextResponse.json(
      { error: "The assistant is not configured yet: add ANTHROPIC_API_KEY to the environment variables (Vercel → Settings → Environment Variables) and redeploy." },
      { status: 503 },
    );
  }

  const body = (await req.json()) as { messages: { role: "user" | "assistant"; content: string }[] };
  const history = (body.messages ?? []).filter((m) => m.content?.trim()).slice(-30);
  if (!history.length || history[history.length - 1].role !== "user") {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const meta = (auth.user.user_metadata ?? {}) as Record<string, string>;
  const system = `You are Orbit Assistant, the built-in AI of a personal project-, client- and finance-management app used by one freelancer / small studio owner. You can see and manage ALL of their data through tools: clients, projects, tasks (project progress is computed automatically from task completion and weight), contracts (total, deposit/acompte, signed/delivery dates), quotes (devis proforma), invoices and expenses. You can also search the internet.

Today is ${new Date().toISOString().slice(0, 10)}. The user's name is ${meta.full_name || "unknown"}; their currency is ${meta.currency || "USD"}.

How to work:
- Reply in the language the user writes in (Malagasy, French or English), concise and well structured (short markdown, tables when comparing numbers).
- Never guess figures: read them with list_records or get_overview first. Quote real numbers with the currency.
- For summaries, analyses (spending analysis, project health, cash flow, late payments) start with get_overview, then drill down if needed.
- To create or edit data, look up the needed ids first, do it, then say exactly what you created/changed. For deletions, ask for explicit confirmation first and only then call delete_record with confirmed=true.
- For exports, call export_data and give the user the download link.
- Use web_search when the user asks about anything external or time-sensitive (market rates, tools, regulations, competitors, how-tos). Cite the sources you used.
- If the request is ambiguous in a way that changes the result, ask one short clarifying question.`;

  const client = new Anthropic();
  const messages: Anthropic.MessageParam[] = history.map((m) => ({ role: m.role, content: m.content }));

  // Persist the user's message (best effort)
  await supabase.from("chat_messages").insert({ role: "user", content: history[history.length - 1].content });

  try {
    let reply = "";
    for (let i = 0; i < 12; i++) {
      const response = await client.messages.create({
        model: MODEL,
        max_tokens: 16000,
        system,
        thinking: { type: "adaptive" },
        tools: [
          ...(CUSTOM_TOOLS as unknown as Anthropic.Tool[]),
          { type: "web_search_20260209", name: "web_search", max_uses: 5 } as unknown as Anthropic.ToolUnion,
        ],
        messages,
      });

      if (response.stop_reason === "refusal") {
        reply = "I can't help with that request.";
        break;
      }

      messages.push({ role: "assistant", content: response.content });

      if (response.stop_reason === "pause_turn") continue;

      const uses = response.content.filter((b): b is Anthropic.ToolUseBlock => b.type === "tool_use");
      if (response.stop_reason !== "tool_use" || uses.length === 0) {
        reply = response.content
          .filter((b): b is Anthropic.TextBlock => b.type === "text")
          .map((b) => b.text)
          .join("\n")
          .trim();
        if (response.stop_reason === "max_tokens") reply += "\n\n_(answer truncated — ask me to continue)_";
        break;
      }

      const results = await Promise.all(
        uses.map(async (u) => {
          const r = await runTool(supabase, u.name, (u.input ?? {}) as Record<string, unknown>);
          return { type: "tool_result" as const, tool_use_id: u.id, content: r.text, is_error: r.error === true };
        }),
      );
      messages.push({ role: "user", content: results });
    }

    reply = reply || "I couldn't complete that request. Please try again.";
    await supabase.from("chat_messages").insert({ role: "assistant", content: reply });
    return NextResponse.json({ reply });
  } catch (e) {
    const msg = e instanceof Anthropic.APIError ? `${e.status}: ${e.message}` : e instanceof Error ? e.message : "Unknown error";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
