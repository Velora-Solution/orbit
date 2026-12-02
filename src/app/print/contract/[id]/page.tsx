import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getSettings } from "@/lib/session";
import { PrintButton } from "@/components/PrintButton";
import { Parties, Section, Sheet, Signatures, when } from "@/components/print/Doc";
import { money } from "@/lib/format";
import { amountInWords } from "@/lib/words";
import { tranchesOf } from "@/lib/billing";

export default async function PrintContract({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await getSettings();
  const supabase = await createClient();
  const { data: c } = await supabase.from("contracts").select("*, clients(*), projects(name)").eq("id", id).maybeSingle();
  if (!c) notFound();
  const client = c.clients as { name: string; company: string | null; address: string | null; phone: string | null; email: string | null } | null;
  const project = (c.projects as { name: string } | null)?.name;
  const tranches = tranchesOf(c);
  const total = tranches.reduce((a, t) => a + t.amount, 0) || Number(c.total_amount), deposit = Number(c.deposit_amount), balance = total - deposit;
  const ref = c.reference || c.id.slice(0, 8).toUpperCase();
  const me = s.businessName || s.name;

  return (
    <>
      <PrintButton filename={`Contrat ${ref}`} back="/documents" />
      <Sheet
        s={s}
        title="Contrat de prestation"
        number={ref}
        meta={[
          ["Objet", c.title],
          ["Projet", project ?? "—"],
          ["Montant total", money(total, s.currency)],
          ["Livraison", when(c.delivery_date)],
        ]}
      >
        <p className="mb-3 text-[12px]">Entre les soussignés :</p>
        <Parties s={s} client={client} labels={["Le prestataire", "Le client"]} />

        <Section title="Article 1 — Objet">{`Le client confie au prestataire la réalisation de la prestation suivante : « ${c.title} »${project ? `, dans le cadre du projet « ${project} »` : ""}. Le prestataire s’engage à l’exécuter avec diligence et selon les règles de l’art.${c.description ? `\n\nDescription des prestations :\n${c.description}` : ""}`}</Section>

        <Section title="Article 2 — Prix et modalités de paiement">
          {`Le prix total de la prestation est fixé à ${money(total, s.currency)} (${amountInWords(total, s.currency).toLowerCase()}).`}
          {tranches.length > 1
            ? `\nLe règlement s’effectue selon l’échéancier suivant :\n${tranches.map((t, i) => `  ${i + 1}. ${t.label} : ${money(t.amount, s.currency)} (${Math.round((t.amount / total) * 100)} %)${t.due_date ? `, au plus tard le ${when(t.due_date)}` : ""}${i === 0 && c.deposit_paid ? " — reçu" : ""}`).join("\n")}`
            : deposit > 0
              ? `\nUn acompte de ${money(deposit, s.currency)} est dû à la signature. Le solde de ${money(balance, s.currency)} est payable à la livraison.`
              : "\nLe règlement intervient selon les modalités convenues entre les parties."}
          {s.businessBank ? `\nMoyens de paiement :\n${s.businessBank}` : ""}
        </Section>

        <Section title="Article 3 — Délais">
          {`Date de début : ${when(c.start_date)}.\nDate de livraison prévue : ${when(c.delivery_date)}.\nCes délais sont conditionnés à la fourniture en temps utile des éléments, contenus et validations nécessaires par le client. Tout retard imputable au client reporte d’autant la date de livraison.`}
        </Section>

        <Section title="Article 4 — Obligations des parties">
          {`Le prestataire réalise la prestation décrite à l’article 1 et informe le client de l’avancement. Le client collabore activement, fournit les informations requises et règle les sommes dues aux échéances prévues. Toute demande complémentaire non prévue fait l’objet d’un avenant ou d’un devis distinct.`}
        </Section>

        <Section title="Article 5 — Propriété intellectuelle et confidentialité">
          {`Les droits sur les livrables sont cédés au client à compter du paiement intégral du prix. Chaque partie s’engage à garder confidentielles les informations non publiques échangées dans le cadre du présent contrat.`}
        </Section>

        <Section title="Article 6 — Résiliation et litiges">
          {`En cas de manquement grave non corrigé sous quinze (15) jours après mise en demeure écrite, le contrat peut être résilié ; les travaux déjà réalisés restent dus. Les parties recherchent une solution amiable avant toute action devant les juridictions compétentes.`}
        </Section>

        {c.terms && <Section title="Article 7 — Conditions particulières">{c.terms}</Section>}

        <Signatures left={`Le prestataire — ${me}`} right={`Le client — ${client?.name ?? ""}`} place={`Fait en deux exemplaires originaux, le ${c.signed_date ? when(c.signed_date) : "……………………"}. « Lu et approuvé ».`} />
      </Sheet>
    </>
  );
}
