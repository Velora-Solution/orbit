import { createClient } from "@/lib/supabase/server";
import { getSettings } from "@/lib/session";
import { PrintButton } from "@/components/PrintButton";
import { Sheet } from "@/components/print/Doc";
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
    <>
      <PrintButton filename={`Rapport d’activité ${todayIso()}`} back="/" />
      <Sheet s={s} title="Rapport d’activité" meta={[["Généré le", fmtDate(todayIso())], ["Établi pour", s.businessName || s.name]]}>
        <div className="text-[12px] [&_a]:text-blue-700 [&_p]:my-2 [&_table]:text-[12px]">
          <Markdown text={md} light />
        </div>
      </Sheet>
    </>
  );
}
