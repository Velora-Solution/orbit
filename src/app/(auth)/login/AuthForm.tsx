"use client";

import { useActionState, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { forgotPassword, login, signup, type ActionResult } from "@/app/actions";

const initial: ActionResult = {};
type Mode = "login" | "signup" | "forgot";

const L = ({ htmlFor, children }: { htmlFor: string; children: React.ReactNode }) => (
  <label htmlFor={htmlFor} className="mb-1.5 block text-xs font-medium text-muted">{children}</label>
);

export function AuthForm({ next }: { next: string }) {
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [show, setShow] = useState(false);
  // Un état par formulaire : changer d’onglet n’affiche jamais l’erreur d’un autre formulaire.
  const [sLogin, aLogin, pLogin] = useActionState(login, initial);
  const [sSignup, aSignup, pSignup] = useActionState(signup, initial);
  const [sForgot, aForgot, pForgot] = useActionState(forgotPassword, initial);
  const state = mode === "login" ? sLogin : mode === "signup" ? sSignup : sForgot;
  const pending = mode === "login" ? pLogin : mode === "signup" ? pSignup : pForgot;
  const action = mode === "login" ? aLogin : mode === "signup" ? aSignup : aForgot;
  const done = mode !== "login" && !!state.ok;

  return (
    <>
      {mode !== "forgot" && (
        <div role="tablist" aria-label="Accès" className="pill mt-6 grid grid-cols-2 p-1 text-sm">
          {(["login", "signup"] as const).map((m) => (
            <button
              key={m}
              type="button"
              role="tab"
              aria-selected={mode === m}
              onClick={() => setMode(m)}
              className={`rounded-full py-2.5 transition ${mode === m ? "bg-white font-medium text-black" : "text-muted hover:text-white"}`}
            >
              {m === "login" ? "Connexion" : "Créer un compte"}
            </button>
          ))}
        </div>
      )}
      {mode === "forgot" && (
        <div className="mt-6">
          <h2 className="text-lg font-medium">Mot de passe oublié</h2>
          <p className="mt-1 text-sm text-muted">Saisissez votre adresse e-mail : nous vous envoyons un lien pour choisir un nouveau mot de passe.</p>
        </div>
      )}

      <form action={action} className="mt-5 space-y-4" noValidate={false}>
        <input type="hidden" name="next" value={next} />
        {mode === "signup" && (
          <div><L htmlFor="name">Votre nom</L><input id="name" className="field" name="name" autoComplete="name" required maxLength={80} /></div>
        )}
        <div>
          <L htmlFor="email">Adresse e-mail</L>
          <input id="email" className="field" name="email" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="vous@exemple.com" />
        </div>
        {mode !== "forgot" && (
          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label htmlFor="password" className="text-xs font-medium text-muted">Mot de passe</label>
              {mode === "login" && <button type="button" className="text-xs text-accent hover:underline" onClick={() => setMode("forgot")}>Mot de passe oublié ?</button>}
            </div>
            <div className="relative">
              <input id="password" className="field pr-11" name="password" type={show ? "text" : "password"} minLength={mode === "signup" ? 6 : undefined} required autoComplete={mode === "login" ? "current-password" : "new-password"} />
              <button type="button" onClick={() => setShow(!show)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-white" aria-label={show ? "Masquer le mot de passe" : "Afficher le mot de passe"} title={show ? "Masquer" : "Afficher"}>
                {show ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
            {mode === "signup" && <p className="mt-1.5 text-xs text-muted">6 caractères minimum.</p>}
          </div>
        )}
        <div aria-live="polite" className="space-y-2">
          {state.error && <p role="alert" className="rounded-xl bg-bad/15 px-3 py-2 text-sm text-bad">{state.error}</p>}
          {state.message && <p className="rounded-xl bg-ok/15 px-3 py-2 text-sm text-ok">{state.message}</p>}
        </div>
        {!done && (
          <button className="btn btn-primary w-full py-3" disabled={pending}>
            {pending ? "Un instant…" : mode === "login" ? "Se connecter" : mode === "signup" ? "Créer mon compte" : "Envoyer le lien"}
          </button>
        )}
        {mode === "forgot" && (
          <button type="button" className="w-full text-center text-sm text-muted hover:text-white" onClick={() => setMode("login")}>← Retour à la connexion</button>
        )}
      </form>
    </>
  );
}
