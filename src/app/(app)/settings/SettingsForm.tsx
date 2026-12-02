"use client";

import { useActionState } from "react";
import { updateSettings, type ActionResult } from "@/app/actions";
import type { Settings } from "@/lib/session";

const CURRENCIES = [["MGA", "Ariary (Ar)"], ["EUR", "Euro (€)"], ["USD", "Dollar US ($)"]];

const L = ({ children }: { children: React.ReactNode }) => <label className="mb-1 block text-xs text-muted">{children}</label>;

export function SettingsForm({ s, mailReady }: { s: Settings; mailReady: boolean }) {
  const [state, action, pending] = useActionState<ActionResult, FormData>(updateSettings, {});
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-2">
      <div className="sm:col-span-2"><L>Raison sociale ou nom commercial</L><input className="field" name="business_name" defaultValue={s.businessName} placeholder="Ex. Velora Solution" /></div>
      <div className="sm:col-span-2"><L>Adresse</L><input className="field" name="business_address" defaultValue={s.businessAddress} placeholder="Lot, quartier, ville, pays" /></div>
      <div><L>Téléphone</L><input className="field" name="business_phone" defaultValue={s.businessPhone} /></div>
      <div><L>E-mail professionnel</L><input className="field" type="email" name="business_email" defaultValue={s.businessEmail} /></div>
      <div><L>NIF</L><input className="field" name="business_nif" defaultValue={s.businessNif} /></div>
      <div><L>STAT / RCS</L><input className="field" name="business_stat" defaultValue={s.businessStat} /></div>
      <div className="sm:col-span-2"><L>Site web ou autres coordonnées</L><input className="field" name="business_contact" defaultValue={s.businessContact} /></div>
      <div className="sm:col-span-2"><L>Moyens de paiement (affichés sur les factures)</L><textarea className="field min-h-24" name="business_bank" defaultValue={s.businessBank} placeholder={"Banque, IBAN / RIB\nMVola : 034 00 000 00 (au nom de …)\nOrange Money : 032 00 000 00"} /></div>
      <div className="sm:col-span-2"><L>Mentions légales en pied de page</L><textarea className="field min-h-20" name="business_footer" defaultValue={s.businessFooter} placeholder="Ex. Pénalités de retard : 1,5 % par mois. Aucun escompte pour paiement anticipé." /></div>
      <div>
        <L>Devise</L>
        <select className="field" name="currency" defaultValue={s.currency}>{CURRENCIES.map(([c, l]) => <option key={c} value={c}>{l}</option>)}</select>
      </div>
      <div><L>TVA par défaut (%)</L><input className="field" type="number" step="any" min="0" name="default_tax" defaultValue={s.defaultTax} /></div>
      <div><L>Délai de paiement par défaut (jours)</L><input className="field" type="number" min="0" name="payment_days" defaultValue={s.paymentDays} /></div>
      <div className="inner sm:col-span-2 grid gap-3 p-4 sm:grid-cols-2">
        <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" name="relance_on" defaultChecked={s.relanceOn} className="h-4 w-4" /> <span><strong>Relances automatiques</strong> : préparer les rappels de paiement des factures ouvertes</span></label>
        <div><L>Rappel avant l’échéance (jours, 0 = aucun)</L><input className="field" type="number" min="0" max="60" name="relance_before" defaultValue={s.relanceBefore} /></div>
        <div><L>Relances après l’échéance (jours, séparés par des virgules)</L><input className="field" name="relance_after" defaultValue={s.relanceAfter.join(", ")} placeholder="3, 7, 15" /></div>
        <label className="flex items-start gap-2 text-sm sm:col-span-2"><input type="checkbox" name="relance_auto" defaultChecked={s.relanceAuto} className="mt-1 h-4 w-4" /> <span><strong>Envoyer les relances par e-mail automatiquement</strong> aux clients ayant une adresse e-mail (réponses reçues sur votre e-mail professionnel).{" "}
          {mailReady ? <span className="text-ok">Service d’e-mail connecté ✓</span> : <span className="text-warn">Service d’e-mail non configuré : la clé RESEND_API_KEY doit être ajoutée dans Vercel, sinon les relances restent à envoyer manuellement.</span>}</span></label>
        <p className="text-xs text-muted sm:col-span-2">Orbit prépare chaque relance (message prêt à envoyer) le jour dit, tant que la facture n’est pas payée ni annulée. Vous l’envoyez en un clic par e-mail ou WhatsApp depuis Facturation → Relances.</p>
      </div>
      <div className="sticky bottom-24 z-30 -mx-1 flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-[#101012]/95 px-3 py-2.5 backdrop-blur sm:col-span-2 lg:bottom-28">
        <button className="btn btn-primary" disabled={pending}>{pending ? "Enregistrement…" : "Enregistrer"}</button>
        {state.error && <p className="min-w-0 flex-1 text-sm text-bad">{state.error}</p>}
        {state.message && <p className="min-w-0 flex-1 text-sm text-ok">{state.message}</p>}
      </div>
    </form>
  );
}
