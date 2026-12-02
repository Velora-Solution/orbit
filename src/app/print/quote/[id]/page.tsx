import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSettings } from "@/lib/session";
import { PrintButton } from "@/components/PrintButton";
import { Lines, Parties, Section, Sheet, Signatures, Totals, when } from "@/components/print/Doc";
import { money } from "@/lib/format";
import { quoteTotals, type LineItem } from "@/lib/entities";

export default async function PrintQuote({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await getSettings();
  const supabase = await createClient();
  const { data: q } = await supabase.from("quotes").select("*, clients(*), projects(name)").eq("id", id).maybeSingle();
  if (!q) notFound();
  const client = q.clients as { name: string; company: string | null; address: string | null; phone: string | null; email: string | null } | null;
  const project = (q.projects as { name: string } | null)?.name;
  const items = (q.items ?? []) as LineItem[];
  const t = quoteTotals(items, q.tax_rate);
  const subject = `Devis ${q.number}${s.businessName ? ` — ${s.businessName}` : ""}`;
  const body = `Bonjour${client?.name ? ` ${client.name}` : ""},\n\nVeuillez trouver ci-joint notre devis ${q.number} d’un montant de ${money(t.total, s.currency)}${q.valid_until ? `, valable jusqu’au ${when(q.valid_until)}` : ""}.\n\nCordialement,\n${s.businessName || s.name}`;

  return (
    <>
      <PrintButton filename={`Devis ${q.number}`} back="/documents?tab=quotes" mailto={`mailto:${client?.email ?? ""}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`} />
      <Sheet
        s={s}
        title="Devis proforma"
        number={q.number}
        stamp={q.status === "accepted" ? { text: "Accepté", tone: "ok" } : q.status === "rejected" ? { text: "Refusé", tone: "bad" } : undefined}
        meta={[
          ["Date d’émission", when(q.issue_date)],
          ["Valable jusqu’au", when(q.valid_until)],
          ["Projet", project ?? "—"],
          ["Montant TTC", money(t.total, s.currency)],
        ]}
      >
        <Parties s={s} client={client} labels={["Prestataire", "Client"]} />
        {q.description && <Section title="Description de la prestation">{q.description}</Section>}
        <Lines items={items} currency={s.currency} />
        <Totals currency={s.currency} subtotal={t.subtotal} tax={t.tax} taxRate={q.tax_rate} total={t.total} totalLabel="Total TTC" />
        <Section title="Conditions">{`Ce devis proforma est valable jusqu’au ${when(q.valid_until)}. Il ne constitue pas une facture et n’a pas valeur de pièce comptable. Les travaux débutent après acceptation écrite du présent devis.`}</Section>
        {s.businessBank && <Section title="Moyens de paiement">{s.businessBank}</Section>}
        {q.notes && <Section title="Notes">{q.notes}</Section>}
        <Signatures left="Le prestataire" right="Bon pour accord — le client" place={`Fait le ${when(q.issue_date)}`} />
      </Sheet>
    </>
  );
}
