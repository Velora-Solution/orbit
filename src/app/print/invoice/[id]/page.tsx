import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSettings } from "@/lib/session";
import { PrintButton } from "@/components/PrintButton";
import { Lines, Parties, Section, Sheet, Totals, when } from "@/components/print/Doc";
import { money, todayIso } from "@/lib/format";
import { quoteTotals, type LineItem } from "@/lib/entities";
import { tr } from "@/lib/i18n";
import { methodLabel, isOpen } from "@/lib/billing";

export default async function PrintInvoice({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await getSettings();
  const supabase = await createClient();
  const { data: i } = await supabase.from("invoices").select("*, clients(*), projects(name), contracts(title, reference)").eq("id", id).maybeSingle();
  if (!i) notFound();
  const client = i.clients as { name: string; company: string | null; address: string | null; phone: string | null; email: string | null } | null;
  const project = (i.projects as { name: string } | null)?.name;
  const contract = i.contracts as { title: string; reference: string | null } | null;
  const { data: pays } = await supabase.from("payments").select("amount,paid_on,method,reference").eq("invoice_id", id).order("paid_on");
  const rate = Number(i.tax_rate ?? 0);
  const stored = (i.items ?? []) as LineItem[];

  // Facture sans lignes : une seule ligne reconstituée à partir du montant global.
  const label = [tr(i.kind), project, contract?.title].filter(Boolean).join(" — ");
  const items: LineItem[] = stored.length ? stored : [{ description: label || "Prestation", qty: 1, price: rate ? Number(i.amount) / (1 + rate / 100) : Number(i.amount) }];
  const t = stored.length ? quoteTotals(stored, rate) : quoteTotals(items, rate);
  const total = stored.length ? t.total : Number(i.amount);
  const paid = (pays ?? []).reduce((a, p) => a + Number(p.amount), 0);
  const late = isOpen(i.status) && i.due_date && i.due_date < todayIso();
  const subject = `Facture ${i.number}${s.businessName ? ` — ${s.businessName}` : ""}`;
  const body = `Bonjour${client?.name ? ` ${client.name}` : ""},\n\nVeuillez trouver ci-joint la facture ${i.number} d’un montant de ${money(total, s.currency)}${i.due_date ? `, à régler avant le ${when(i.due_date)}` : ""}.\n\nCordialement,\n${s.businessName || s.name}`;

  return (
    <>
      <PrintButton filename={`Facture ${i.number}`} back="/finances" mailto={`mailto:${client?.email ?? ""}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`} />
      <Sheet
        s={s}
        title="Facture"
        number={i.number}
        stamp={i.status === "cancelled" ? { text: "Annulée", tone: "bad" } : i.status === "paid" ? { text: "Payée", tone: "ok" } : i.status === "partial" ? { text: "Acompte reçu", tone: "muted" } : late ? { text: "En retard", tone: "bad" } : undefined}
        meta={[
          ["Date d’émission", when(i.issue_date)],
          ["Échéance", when(i.due_date)],
          ["Type", tr(i.kind)],
          ["Projet / contrat", [project, contract?.reference || contract?.title].filter(Boolean).join(" · ") || "—"],
        ]}
      >
        <Parties s={s} client={client} labels={["Facturé par", "Facturé à"]} />
        <Lines items={items} currency={s.currency} />
        <Totals currency={s.currency} subtotal={t.subtotal} tax={t.tax} taxRate={rate} total={total} paid={paid} />
        {(pays ?? []).length > 0 && (
          <Section title="Paiements reçus">
            {(pays ?? []).map((p) => `${when(p.paid_on)} — ${money(p.amount, s.currency)} (${methodLabel(p.method)}${p.reference ? `, réf. ${p.reference}` : ""})`).join("\n")}
          </Section>
        )}
        {i.status === "paid" && i.paid_at && <p className="mt-3 text-[12px] text-gray-600">Facture acquittée le {when(i.paid_at)}. Merci pour votre règlement.</p>}
        {isOpen(i.status) && s.businessBank && <Section title="Moyens de paiement">{s.businessBank}</Section>}
        {isOpen(i.status) && <Section title="Conditions de règlement">{`${paid > 0 ? `Le solde de ${money(Math.max(0, total - paid), s.currency)} est` : "Le paiement est"} à régler au plus tard le ${when(i.due_date)}. Merci d’indiquer le numéro de facture ${i.number} en référence de votre règlement.`}</Section>}
        {i.notes && <Section title="Notes">{i.notes}</Section>}
      </Sheet>
    </>
  );
}
