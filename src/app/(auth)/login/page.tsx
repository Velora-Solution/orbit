import { CalendarCheck, Receipt, Sparkles } from "lucide-react";
import { AuthForm } from "./AuthForm";
import { Wordmark } from "@/components/ui";

export const metadata = { title: "Connexion — Orbit" };

const POINTS = [
  { icon: CalendarCheck, title: "Projets suivis automatiquement", text: "L’avancement se calcule à partir de vos tâches, sans rien saisir deux fois." },
  { icon: Receipt, title: "Facturation et paiements", text: "Acomptes, échéanciers, relances et récapitulatifs, en Ariary." },
  { icon: Sparkles, title: "Un assistant intégré", text: "Posez vos questions en français ou en malagasy : il connaît vos données." },
];

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string; next?: string }> }) {
  const { error, next = "/" } = await searchParams;
  const safeNext = next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/login") ? next : "/";
  return (
    <div className="relative min-h-dvh overflow-hidden">
      <div aria-hidden className="pointer-events-none absolute -right-40 -top-40 h-[640px] w-[640px] rounded-full opacity-60 blur-3xl" style={{ background: "radial-gradient(circle, rgba(125,176,255,.16), transparent 65%)" }} />
      <div aria-hidden className="pointer-events-none absolute -bottom-52 -left-40 h-[560px] w-[560px] rounded-full opacity-60 blur-3xl" style={{ background: "radial-gradient(circle, rgba(167,139,250,.14), transparent 65%)" }} />
      <div className="relative mx-auto grid min-h-dvh w-full max-w-6xl items-center gap-12 p-4 sm:p-8 lg:grid-cols-[1.1fr_minmax(0,440px)] lg:gap-20">
        <section className="hidden lg:block">
          <Wordmark className="h-8 w-auto" />
          <h1 className="mt-10 max-w-lg text-5xl font-medium leading-[1.08] tracking-tight">Pilotez vos projets, clients et finances au même endroit.</h1>
          <p className="mt-5 max-w-md text-lg text-muted">Un tableau de bord simple et professionnel pour travailler sereinement, du devis à l’encaissement.</p>
          <ul className="mt-10 space-y-5">
            {POINTS.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex gap-4">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl border border-line bg-white/[0.04]"><Icon size={20} className="text-accent" /></span>
                <div><div className="font-medium">{title}</div><p className="text-sm text-muted">{text}</p></div>
              </li>
            ))}
          </ul>
        </section>

        <main className="mx-auto w-full max-w-md">
          <div className="card rounded-[32px] p-7 sm:p-9">
            <Wordmark className="mb-6 h-6 w-auto lg:hidden" />
            <h2 className="text-2xl font-medium tracking-tight sm:text-3xl">Bienvenue</h2>
            <p className="mt-1 text-sm text-muted">Connectez-vous pour accéder à votre espace Orbit.</p>
            {error && <p role="alert" className="mt-4 rounded-xl bg-bad/15 px-3 py-2 text-sm text-bad">Le lien de confirmation est invalide ou expiré. Connectez-vous, ou demandez un nouveau lien via « Mot de passe oublié ».</p>}
            <AuthForm next={safeNext} />
          </div>
          <p className="mt-5 text-center text-xs text-muted">© {new Date().getFullYear()} Orbit</p>
        </main>
      </div>
    </div>
  );
}
