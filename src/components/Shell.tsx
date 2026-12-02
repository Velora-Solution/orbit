"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import {
  Bell,
  ChevronDown,
  FileText,
  FolderKanban,
  Home,
  LogOut,
  Search,
  Settings as Cog,
  Sparkles,
  Users,
  Wallet,
} from "lucide-react";
import { Logo } from "./ui";
import { logout } from "@/app/actions";

const NAV = [
  { href: "/", label: "Overview", icon: Home },
  { href: "/projects", label: "Projects", icon: FolderKanban },
  { href: "/clients", label: "Clients", icon: Users },
  { href: "/documents", label: "Contracts & quotes", icon: FileText },
  { href: "/finances", label: "Finances", icon: Wallet },
  { href: "/assistant", label: "Assistant", icon: Sparkles },
  { href: "/settings", label: "Settings", icon: Cog },
];

export type Alert = { id: string; text: string; href: string; tone: "bad" | "warn" };

const TITLES: [string, string][] = [
  ["/projects", "Projects"],
  ["/clients", "Clients"],
  ["/documents", "Contracts & quotes"],
  ["/finances", "Finances"],
  ["/assistant", "Assistant"],
  ["/settings", "Settings"],
  ["/search", "Search"],
];

export function Shell({
  children,
  name,
  email,
  alerts,
}: {
  children: ReactNode;
  name: string;
  email: string;
  alerts: Alert[];
}) {
  const path = usePathname();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [bell, setBell] = useState(false);
  const title = path === "/" ? "Overview" : TITLES.find(([p]) => path.startsWith(p))?.[1] ?? "Orbit";
  const active = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));
  const initials = name
    .split(" ")
    .map((s) => s[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="mx-auto min-h-dvh max-w-[1560px] p-0 lg:p-8">
      <div className="frame flex min-h-dvh gap-0 overflow-hidden lg:min-h-[calc(100dvh-4rem)] lg:gap-5 lg:rounded-[48px] lg:p-3">
        {/* Desktop rail */}
        <aside className="card hidden w-[92px] shrink-0 flex-col items-center rounded-[40px] py-6 lg:flex">
          <Link href="/" aria-label="Orbit" className="mb-10 grid h-12 w-12 place-items-center">
            <Logo className="h-9 w-9" />
          </Link>
          <nav className="flex flex-1 flex-col items-center gap-3">
            {NAV.map(({ href, label, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                title={label}
                aria-label={label}
                className={`grid h-12 w-12 place-items-center rounded-2xl transition ${
                  active(href) ? "bg-white text-black" : "text-muted hover:bg-white/10 hover:text-white"
                }`}
              >
                <Icon size={20} strokeWidth={active(href) ? 2.4 : 1.8} />
              </Link>
            ))}
          </nav>
          <form action={logout}>
            <button title="Sign out" aria-label="Sign out" className="grid h-12 w-12 place-items-center rounded-2xl text-muted hover:bg-white/10 hover:text-white">
              <LogOut size={20} />
            </button>
          </form>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col px-4 pb-28 pt-5 sm:px-6 lg:px-2 lg:pb-4 lg:pt-3">
          {/* Header */}
          <header className="mb-5 flex items-center gap-3 lg:mb-6">
            <Link href="/" className="lg:hidden" aria-label="Orbit">
              <Logo className="h-8 w-8" />
            </Link>
            <h1 className="min-w-0 flex-1 truncate text-2xl font-medium tracking-tight sm:text-4xl">{title}</h1>
            <form
              className="pill hidden h-12 w-72 items-center gap-3 px-4 md:flex"
              onSubmit={(e) => {
                e.preventDefault();
                if (q.trim()) router.push(`/search?q=${encodeURIComponent(q.trim())}`);
              }}
            >
              <Search size={16} className="text-muted" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search"
                className="w-full bg-transparent text-sm outline-none placeholder:text-muted"
              />
            </form>
            <Link href="/search" className="pill grid h-11 w-11 place-items-center md:hidden" aria-label="Search">
              <Search size={18} />
            </Link>
            <Link href="/settings" className="pill hidden h-12 items-center gap-3 py-1 pl-1 pr-4 sm:flex">
              <span className="grid h-10 w-10 place-items-center rounded-full bg-gradient-to-br from-accent to-violet text-sm font-semibold text-black">
                {initials}
              </span>
              <span className="leading-tight">
                <span className="block text-sm">{name}</span>
                <span className="block max-w-40 truncate text-xs text-muted">{email}</span>
              </span>
              <ChevronDown size={14} className="ml-2 text-muted" />
            </Link>
            <div className="relative">
              <button onClick={() => setBell((b) => !b)} className="pill relative grid h-11 w-11 place-items-center sm:h-12 sm:w-12" aria-label="Notifications">
                <Bell size={18} />
                {alerts.length > 0 && <span className="absolute right-3 top-3 h-2.5 w-2.5 rounded-full bg-bad ring-2 ring-black" />}
              </button>
              {bell && (
                <>
                  <div className="fixed inset-0 z-30" onClick={() => setBell(false)} />
                  <div className="card absolute right-0 z-40 mt-2 w-80 max-w-[85vw] bg-[#121214] p-3 shadow-2xl">
                    <div className="px-2 pb-2 text-sm font-medium">Alerts</div>
                    {alerts.length === 0 ? (
                      <p className="px-2 pb-2 text-sm text-muted">All clear 🎉</p>
                    ) : (
                      <ul className="max-h-80 space-y-1 overflow-y-auto scroll-thin">
                        {alerts.map((a) => (
                          <li key={a.id}>
                            <Link href={a.href} onClick={() => setBell(false)} className="flex items-start gap-2 rounded-xl px-2 py-2 text-sm hover:bg-white/5">
                              <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${a.tone === "bad" ? "bg-bad" : "bg-warn"}`} />
                              {a.text}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </>
              )}
            </div>
          </header>

          <main className="min-w-0 flex-1">{children}</main>
        </div>
      </div>

      {/* Mobile bottom nav */}
      <nav className="fixed inset-x-3 bottom-3 z-40 lg:hidden">
        <div className="card flex items-center justify-between rounded-full bg-[#101012]/95 px-2 py-2 backdrop-blur">
          {NAV.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              aria-label={label}
              className={`grid h-11 w-11 place-items-center rounded-full transition ${
                active(href) ? "bg-white text-black" : "text-muted"
              }`}
            >
              <Icon size={20} />
            </Link>
          ))}
        </div>
      </nav>
    </div>
  );
}
