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
            {m === "login" ? "Sign in" : "Create account"}
          </button>
        ))}
      </div>
      <form action={action} className="mt-5 space-y-3" key={mode}>
        {mode === "signup" && <input className="field" name="name" placeholder="Your name" required />}
        <input className="field" name="email" type="email" placeholder="Email" required autoComplete="email" />
        <input
          className="field"
          name="password"
          type="password"
          placeholder="Password (min. 6 characters)"
          minLength={6}
          required
          autoComplete={mode === "login" ? "current-password" : "new-password"}
        />
        {state.error && <p className="rounded-xl bg-bad/15 px-3 py-2 text-sm text-bad">{state.error}</p>}
        {state.message && <p className="rounded-xl bg-ok/15 px-3 py-2 text-sm text-ok">{state.message}</p>}
        <button className="btn btn-primary w-full py-3" disabled={pending}>
          {pending ? "…" : mode === "login" ? "Sign in" : "Create account"}
        </button>
      </form>
    </>
  );
}
