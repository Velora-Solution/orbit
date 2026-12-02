"use client";

import { useActionState } from "react";
import { changePassword, updateProfile, type ActionResult } from "@/app/actions";
import type { Settings } from "@/lib/session";

function Msg({ s }: { s: ActionResult }) {
  return (
    <>
      {s.error && <p className="rounded-xl bg-bad/15 px-3 py-2 text-sm text-bad sm:col-span-2">{s.error}</p>}
      {s.message && <p className="rounded-xl bg-ok/15 px-3 py-2 text-sm text-ok sm:col-span-2">{s.message}</p>}
    </>
  );
}

export function ProfileForm({ s }: { s: Settings }) {
  const [state, action, pending] = useActionState<ActionResult, FormData>(updateProfile, {});
  return (
    <form action={action} className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-2">
      <label className="block"><span className="mb-1 block text-xs text-muted">Nom complet</span><input className="field" name="full_name" defaultValue={s.name} required /></label>
      <label className="block"><span className="mb-1 block text-xs text-muted">Fonction</span><input className="field" name="job_title" defaultValue={s.jobTitle} placeholder="Ex. Développeur indépendant" /></label>
      <label className="block"><span className="mb-1 block text-xs text-muted">Téléphone</span><input className="field" name="phone" defaultValue={s.phone} placeholder="+261 34 00 000 00" /></label>
      <label className="block"><span className="mb-1 block text-xs text-muted">Adresse e-mail (identifiant de connexion)</span><input className="field opacity-60" value={s.email} disabled readOnly /></label>
      <Msg s={state} />
      <div className="sm:col-span-2"><button className="btn btn-primary" disabled={pending}>{pending ? "Enregistrement…" : "Enregistrer le profil"}</button></div>
    </form>
  );
}

export function PasswordForm() {
  const [state, action, pending] = useActionState<ActionResult, FormData>(changePassword, {});
  return (
    <form action={action} className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-2">
      <label className="block"><span className="mb-1 block text-xs text-muted">Nouveau mot de passe</span><input className="field" type="password" name="password" minLength={8} autoComplete="new-password" required /></label>
      <label className="block"><span className="mb-1 block text-xs text-muted">Confirmation</span><input className="field" type="password" name="confirm" minLength={8} autoComplete="new-password" required /></label>
      <Msg s={state} />
      <div className="sm:col-span-2"><button className="btn" disabled={pending}>{pending ? "Modification…" : "Modifier le mot de passe"}</button></div>
    </form>
  );
}
