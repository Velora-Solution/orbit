import { createClient } from "@/lib/supabase/server";
import { getSettings } from "@/lib/session";
import { PrintButton } from "@/components/PrintButton";
import { Markdown } from "@/components/Markdown";
import { loadAll } from "@/lib/assistant/data";
import * as A from "@/lib/assistant/analysis";
import { parsePeriod } from "@/lib/assistant/nlp";
import { fmtDate, todayIso } from "@/lib/format";

export default async function ReportPage() {
  const s = await getSettings();
  const supabase = await createClient();
  const data = await loadAll(supabase);
  const now = new Date();
  const c: A.Ctx = { data, currency: s.currency, today: now, name: s.name };
  const md = [
    A.summary(c),
    A.projects(c),
    A.invoices(c, "unpaid"),
    A.revenue(c, parsePeriod("cette année", now, "year")),
    A.spending(c, parsePeriod("cette année", now, "year")),
    A.profitability(c),
  ].join("\n\n");

  return (
    <div className="min-h-dvh bg-white p-6 text-black sm:p-12">
      <PrintButton />
      <div className="mx-auto max-w-4xl">
        <header className="border-b border-black/20 pb-5">
          <h1 className="text-3xl font-semibold">Rapport d’activité</h1>
          <p className="text-sm text-black/60">
            {s.businessName || s.name} · généré le {fmtDate(todayIso())}
          </p>
        </header>
        <div className="mt-6 text-sm [&_a]:text-blue-700 [&_p]:my-2 [&_table]:text-xs">
          <Markdown text={md} light />
        </div>
      </div>
    </div>
  );
}
