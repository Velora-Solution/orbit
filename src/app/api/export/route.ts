import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { ENTITIES, isEntity } from "@/lib/entities";

function csvCell(v: unknown) {
  if (v === null || v === undefined) return "";
  const s = typeof v === "object" ? JSON.stringify(v) : String(v);
  // Neutralise spreadsheet formula injection
  const safe = /^[=+\-@]/.test(s) && Number.isNaN(Number(s)) ? `'${s}` : s;
  return /[",\n;]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export async function GET(req: NextRequest) {
  const entity = req.nextUrl.searchParams.get("entity") ?? "";
  if (entity === "payments") {
    const supabase = await createClient();
    const { data: auth } = await supabase.auth.getUser();
    if (!auth.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const { data } = await supabase.from("payments").select("paid_on,amount,method,reference,note,invoices(number,clients(name))").order("paid_on", { ascending: false }).limit(5000);
    type Row = { paid_on: string; amount: number; method: string; reference: string | null; note: string | null; invoices: { number: string; clients: { name: string } | null } | null };
    const lines = ["date,facture,client,montant,moyen,reference,note", ...((data ?? []) as unknown as Row[]).map((r) => [r.paid_on, r.invoices?.number, r.invoices?.clients?.name, r.amount, r.method, r.reference, r.note].map(csvCell).join(","))];
    return new NextResponse("﻿" + lines.join("\n"), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="orbit-paiements-${new Date().toISOString().slice(0, 10)}.csv"` } });
  }
  if (!isEntity(entity)) return NextResponse.json({ error: "Unknown entity" }, { status: 400 });
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data, error } = await supabase.from(entity).select("*").order("created_at", { ascending: false }).limit(5000);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const cols = ["id", ...ENTITIES[entity].fields.map((f) => f.name), "created_at"];
  const lines = [cols.join(","), ...(data ?? []).map((r) => cols.map((c) => csvCell((r as Record<string, unknown>)[c])).join(","))];
  return new NextResponse("﻿" + lines.join("\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="orbit-${entity}-${new Date().toISOString().slice(0, 10)}.csv"`,
    },
  });
}
