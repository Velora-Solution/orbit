import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { settingsFromUser } from "@/lib/session";
import { generateRelances, sendPendingRelances } from "@/lib/relances";
import { mailReady } from "@/lib/mailer";

export const dynamic = "force-dynamic";

/**
 * Tâche quotidienne (Vercel Cron) : prépare et envoie les relances même si personne n’ouvre l’application.
 * Variables requises : CRON_SECRET, SUPABASE_SERVICE_ROLE_KEY, RESEND_API_KEY.
 */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key || !mailReady()) return NextResponse.json({ error: "SUPABASE_SERVICE_ROLE_KEY ou RESEND_API_KEY manquante" }, { status: 501 });
  const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await admin.auth.admin.listUsers({ perPage: 200 });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  let sent = 0, failed = 0, users = 0;
  for (const u of data.users) {
    const s = settingsFromUser(u);
    if (!s.relanceOn || !s.relanceAuto) continue;
    users++;
    await generateRelances(admin, s, u.id);
    const r = await sendPendingRelances(admin, s, u.id);
    sent += r.sent; failed += r.failed;
  }
  return NextResponse.json({ users, sent, failed });
}
