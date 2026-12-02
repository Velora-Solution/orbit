"use client";

import { useActionState, useState } from "react";
import { login, signup, type ActionResult } from "@/app/actions";

const initial: ActionResult = {};

export function AuthForm() {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [state, action, pending] = useActionState(mode === "login" ? login : signup, initial);

  return (
    <>
      <div className="pill mt-6 grid grid-cols-2 p-1 text-sm">
        {(["login", "signup"] as const).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setMode(m)}
            className={`rounded-full py-2 transition ${mode === m ? "bg-white font-medium text-black" : "text-muted"}`}
          >
            {m === "login" ? "Connexion" : "Créer un compte"}
          </button>
        ))}
      </div>
      <form action={action} className="mt-5 space-y-3" key={mode}>
        {mode === "signup" && <input className="field" name="name" placeholder="Votre nom" required />}
        <input className="field" name="email" type="email" placeholder="Adresse e-mail" required autoComplete="email" />
        <input
          className="field"
          name="password"
          type="password"
          placeholder="Mot de passe (6 caractères minimum)"
          minLength={6}
          required
          autoComplete={mode === "login" ? "current-password" : "new-password"}
        />
        {state.error && <p className="rounded-xl bg-bad/15 px-3 py-2 text-sm text-bad">{state.error}</p>}
        {state.message && <p className="rounded-xl bg-ok/15 px-3 py-2 text-sm text-ok">{state.message}</p>}
        <button className="btn btn-primary w-full py-3" disabled={pending}>
          {pending ? "…" : mode === "login" ? "Se connecter" : "Créer mon compte"}
        </button>
      </form>
    </>
  );
}
