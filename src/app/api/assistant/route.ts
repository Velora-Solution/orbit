import { NextResponse, type NextRequest } from "next/server";
import { createClient as createTokenClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { answer, type AssistantContext, type Pending } from "@/lib/assistant/engine";

export const maxDuration = 60;

export async function POST(req: NextRequest) {
  // Application Android : jeton Bearer au lieu du cookie de session.
  const bearer = req.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  const supabase = bearer
    ? createTokenClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
        global: { headers: { Authorization: `Bearer ${bearer}` } },
        auth: { persistSession: false, autoRefreshToken: false },
      })
    : await createClient();
  const { data: auth } = await supabase.auth.getUser(bearer);
  if (!auth.user) return NextResponse.json({ error: "Non autorisé" }, { status: 401 });

  const body = (await req.json().catch(() => ({}))) as { message?: string; pending?: Pending | null; context?: AssistantContext };
  const message = String(body.message ?? "").trim().slice(0, 1000);
  if (!message) return NextResponse.json({ error: "Message vide" }, { status: 400 });

  const meta = (auth.user.user_metadata ?? {}) as Record<string, string>;
  try {
    const reply = await answer({
      supabase,
      message,
      pending: body.pending ?? null,
      context: body.context,
      currency: meta.currency || "MGA",
      name: (meta.full_name || (auth.user.email ?? "").split("@")[0]).split(" ")[0],
    });
    await supabase.from("chat_messages").insert([
      { role: "user", content: message },
      { role: "assistant", content: reply.text },
    ]);
    return NextResponse.json(reply);
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : "Erreur inattendue" }, { status: 500 });
  }
}
