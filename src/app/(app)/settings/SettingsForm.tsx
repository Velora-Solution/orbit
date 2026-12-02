"use client";

import { useActionState } from "react";
import { updateSettings, type ActionResult } from "@/app/actions";
import type { Settings } from "@/lib/session";

const CURRENCIES = ["USD", "EUR", "GBP", "MGA", "CAD", "CHF"];

export function SettingsForm({ s }: { s: Settings }) {
  const [state, action, pending] = useActionState<ActionResult, FormData>(updateSettings, {});
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-2">
      <div><label className="mb-1 block text-xs text-muted">Your name</label><input className="field" name="full_name" defaultValue={s.name} /></div>
      <div><label className="mb-1 block text-xs text-muted">Email</label><input className="field opacity-60" value={s.email} disabled readOnly /></div>
      <div>
        <label className="mb-1 block text-xs text-muted">Currency</label>
        <select className="field" name="currency" defaultValue={s.currency}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select>
      </div>
      <div><label className="mb-1 block text-xs text-muted">Business / brand name</label><input className="field" name="business_name" defaultValue={s.businessName} /></div>
      <div className="sm:col-span-2"><label className="mb-1 block text-xs text-muted">Business address</label><input className="field" name="business_address" defaultValue={s.businessAddress} /></div>
      <div className="sm:col-span-2"><label className="mb-1 block text-xs text-muted">Business contact (phone, email, tax id…)</label><input className="field" name="business_contact" defaultValue={s.businessContact} /></div>
      {state.error && <p className="rounded-xl bg-bad/15 px-3 py-2 text-sm text-bad sm:col-span-2">{state.error}</p>}
      {state.message && <p className="rounded-xl bg-ok/15 px-3 py-2 text-sm text-ok sm:col-span-2">{state.message}</p>}
      <div className="sm:col-span-2"><button className="btn btn-primary" disabled={pending}>{pending ? "Saving…" : "Save settings"}</button></div>
    </form>
  );
}
