import { createClient } from "@/lib/supabase/server";
import { Chat } from "./Chat";

export default async function AssistantPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  const supabase = await createClient();
  const { data } = await supabase.from("chat_messages").select("role,content").order("created_at", { ascending: false }).limit(40);
  const history = (data ?? []).reverse() as { role: "user" | "assistant"; content: string }[];
  return <Chat initial={history} autoSend={q ?? null} />;
}
