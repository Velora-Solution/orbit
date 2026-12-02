import { AuthForm } from "./AuthForm";
import { Logo } from "@/components/ui";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <div className="grid min-h-dvh place-items-center p-4">
      <div className="frame w-full max-w-md rounded-[40px] p-3">
        <div className="card rounded-[32px] p-7 sm:p-9">
          <Logo className="mb-6 h-10 w-10" />
          <h1 className="text-3xl font-medium tracking-tight">Welcome to Orbit</h1>
          <p className="mt-1 text-sm text-muted">Your projects, clients and finances in one place.</p>
          {error && <p className="mt-4 rounded-xl bg-bad/15 px-3 py-2 text-sm text-bad">The confirmation link is invalid or expired. Try signing in, or create the account again.</p>}
          <AuthForm />
        </div>
      </div>
    </div>
  );
}
