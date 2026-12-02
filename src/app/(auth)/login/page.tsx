import { AuthForm } from "./AuthForm";
import { Wordmark } from "@/components/ui";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <div className="grid min-h-dvh place-items-center p-4">
      <div className="w-full max-w-md">
        <div className="card rounded-[32px] p-7 sm:p-9">
          <Wordmark className="mb-7 h-7 w-auto" />
          <h1 className="text-3xl font-medium tracking-tight">Bienvenue sur Orbit</h1>
          <p className="mt-1 text-sm text-muted">Vos projets, vos clients et vos finances au même endroit.</p>
          {error && <p className="mt-4 rounded-xl bg-bad/15 px-3 py-2 text-sm text-bad">Le lien de confirmation est invalide ou expiré. Essayez de vous connecter ou recréez votre compte.</p>}
          <AuthForm />
        </div>
      </div>
    </div>
  );
}
