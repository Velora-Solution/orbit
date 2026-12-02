import { AuthForm } from "./AuthForm";
import { Logo } from "@/components/ui";

export default function LoginPage() {
  return (
    <div className="grid min-h-dvh place-items-center p-4">
      <div className="frame w-full max-w-md rounded-[40px] p-3">
        <div className="card rounded-[32px] p-7 sm:p-9">
          <Logo className="mb-6 h-10 w-10" />
          <h1 className="text-3xl font-medium tracking-tight">Welcome to Orbit</h1>
          <p className="mt-1 text-sm text-muted">Your projects, clients and finances in one place.</p>
          <AuthForm />
        </div>
      </div>
    </div>
  );
}
