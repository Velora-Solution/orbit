"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import {
  Bell,
  Building2,
  ChevronDown,
  FileText,
  FolderKanban,
  Home,
  LayoutGrid,
  LogOut,
  PiggyBank,
  Search,
  Receipt,
  Sparkles,
  UserCog,
  Users,
  Wallet,
} from "lucide-react";
import { Logo, Wordmark } from "./ui";
import { logout } from "@/app/actions";

const NAV = [
  { href: "/", label: "Vue d’ensemble", short: "Accueil", icon: Home },
  { href: "/projects", label: "Projets", short: "Projets", icon: FolderKanban },
  { href: "/clients", label: "Clients", short: "Clients", icon: Users },
  { href: "/documents", label: "Contrats et devis", short: "Contrats", icon: FileText },
  { href: "/finances", label: "Finances", short: "Finances", icon: Wallet },
  { href: "/billing", label: "Facturation", short: "Factures", icon: Receipt },
  { href: "/savings", label: "Épargne et objectifs", short: "Épargne", icon: PiggyBank },
  { href: "/assistant", label: "Assistant", short: "Assistant", icon: Sparkles },
];

const MOBILE_MAIN = ["/", "/projects", "/clients", "/finances"];

export type Alert = { id: string; text: string; href: string; tone: "bad" | "warn" };

const TITLES: [string, string][] = [
  ["/projects", "Projets"],
  ["/clients", "Clients"],
  ["/documents", "Contrats et devis"],
  ["/finances", "Finances"],
  ["/billing", "Facturation"],
  ["/savings", "Épargne"],
  ["/assistant", "Assistant"],
  ["/account", "Paramètres du compte"],
  ["/settings", "Entreprise"],
  ["/search", "Recherche"],
];

function Avatar({ url, initials, big }: { url: string; initials: string; big?: boolean }) {
  const size = big ? "h-11 w-11" : "h-9 w-9 sm:h-10 sm:w-10";
  return url ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={url} alt="" className={`${size} shrink-0 rounded-full object-cover`} />
  ) : (
    <span className={`${size} grid shrink-0 place-items-center rounded-full bg-gradient-to-br from-accent to-violet text-sm font-semibold text-black`}>{initials}</span>
  );
}

export function Shell({
  children,
  name,
  email,
  avatarUrl,
  alerts,
}: {
  children: ReactNode;
  name: string;
  email: string;
  avatarUrl: string;
  alerts: Alert[];
}) {
  const path = usePathname();
  const router = useRouter();
  const [q, setQ] = useState("");
  const [bell, setBell] = useState(false);
  const [menu, setMenu] = useState(false);
  const [more, setMore] = useState(false);
  // Échap referme les menus ouverts ; ils se ferment aussi à chaque changement de page.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { setMenu(false); setBell(false); setMore(false); } };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);
  const title = path === "/" ? "Vue d’ensemble" : TITLES.find(([p]) => path.startsWith(p))?.[1] ?? "Orbit";
  const shortTitle = ({ "Vue d’ensemble": "Accueil", "Contrats et devis": "Contrats", "Paramètres du compte": "Compte" } as Record<string, string>)[title] ?? title;
  const active = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));
  const initials = name
    .split(" ")
    .map((s) => s[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="min-h-dvh lg:flex lg:gap-6 lg:p-5">
      {/* Barre latérale (bureau) */}
      <aside className="card sticky top-5 hidden h-[calc(100dvh-2.5rem)] w-[96px] shrink-0 flex-col items-center rounded-[36px] py-5 lg:flex">
        <Link href="/" aria-label="Orbit" className="mb-7 mt-1 grid place-items-center px-2">
          <Wordmark className="h-[18px] w-auto" />
        </Link>
        <nav aria-label="Navigation principale" className="scroll-thin flex w-full flex-1 flex-col items-center gap-1.5 overflow-y-auto px-2">
          {NAV.map(({ href, label, short, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              title={label}
              aria-label={label}
              className={`flex w-full flex-col items-center gap-1 rounded-2xl py-2.5 text-[11px] leading-none transition ${
                active(href) ? "bg-white font-medium text-black" : "text-muted hover:bg-white/10 hover:text-white"
              }`}
            >
              <Icon size={20} strokeWidth={active(href) ? 2.4 : 1.8} />
              {short}
            </Link>
          ))}
        </nav>
        <form action={logout}>
          <button title="Se déconnecter" aria-label="Se déconnecter" className="grid h-12 w-12 place-items-center rounded-2xl text-muted hover:bg-white/10 hover:text-white">
            <LogOut size={20} />
          </button>
        </form>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col px-4 pb-28 pt-5 sm:px-6 lg:px-0 lg:pb-2 lg:pt-1">
        {/* En-tête */}
        <header className="mb-5 flex items-center gap-3 lg:mb-6">
          <Link href="/" className="lg:hidden" aria-label="Orbit">
            <Logo className="h-8 w-8" />
          </Link>
          <h1 className="min-w-0 flex-1 truncate text-2xl font-medium tracking-tight sm:text-4xl"><span className="sm:hidden">{shortTitle}</span><span className="hidden sm:inline">{title}</span></h1>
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
              placeholder="Rechercher"
              className="w-full bg-transparent text-sm outline-none placeholder:text-muted"
            />
          </form>
          <Link href="/search" className="pill grid h-11 w-11 place-items-center md:hidden" aria-label="Rechercher">
            <Search size={18} />
          </Link>
          <div className="relative">
            <button
              onClick={() => { setMenu((m) => !m); setBell(false); }}
              className="pill flex h-11 items-center gap-3 py-1 pl-1 pr-1 sm:h-12 sm:pr-4"
              aria-label="Menu du compte"
              aria-expanded={menu}
            >
              <Avatar url={avatarUrl} initials={initials} />
              <span className="hidden leading-tight text-left sm:block">
                <span className="block text-sm">{name}</span>
                <span className="block max-w-40 truncate text-xs text-muted">{email}</span>
              </span>
              <ChevronDown size={14} className={`ml-1 hidden text-muted transition sm:block ${menu ? "rotate-180" : ""}`} />
            </button>
            {menu && (
              <>
                <div className="fixed inset-0 z-30" onClick={() => setMenu(false)} />
                <div className="card absolute right-0 z-40 mt-2 w-72 max-w-[88vw] bg-[#121214] p-2 shadow-2xl">
                  <div className="flex items-center gap-3 px-3 py-3">
                    <Avatar url={avatarUrl} initials={initials} big />
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium">{name}</div>
                      <div className="truncate text-xs text-muted">{email}</div>
                    </div>
                  </div>
                  <div className="my-1 h-px bg-line" />
                  <Link href="/account" onClick={() => setMenu(false)} className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm hover:bg-white/5">
                    <UserCog size={16} className="text-muted" /> Paramètres du compte
                  </Link>
                  <Link href="/settings" onClick={() => setMenu(false)} className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm hover:bg-white/5">
                    <Building2 size={16} className="text-muted" /> Entreprise et facturation
                  </Link>
                  <div className="my-1 h-px bg-line" />
                  <form action={logout}>
                    <button className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm text-bad hover:bg-white/5">
                      <LogOut size={16} /> Se déconnecter
                    </button>
                  </form>
                </div>
              </>
            )}
          </div>
          <div className="relative">
            <button onClick={() => { setBell((b) => !b); setMenu(false); }} className="pill relative grid h-11 w-11 place-items-center sm:h-12 sm:w-12" aria-label={alerts.length ? `Notifications (${alerts.length})` : "Notifications"} aria-expanded={bell}>
              <Bell size={18} />
              {alerts.length > 0 && <span className="absolute right-3 top-3 h-2.5 w-2.5 rounded-full bg-bad ring-2 ring-black" />}
            </button>
            {bell && (
              <>
                <div className="fixed inset-0 z-30" onClick={() => setBell(false)} />
                <div className="card absolute right-0 z-40 mt-2 w-80 max-w-[85vw] bg-[#121214] p-3 shadow-2xl">
                  <div className="px-2 pb-2 text-sm font-medium">Alertes</div>
                  {alerts.length === 0 ? (
                    <p className="px-2 pb-2 text-sm text-muted">Aucune alerte. Tout est à jour.</p>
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

      {/* Navigation mobile : 4 raccourcis + « Plus » (le reste dans un tiroir) */}
      {more && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <button className="absolute inset-0 bg-black/60" aria-label="Fermer" onClick={() => setMore(false)} />
          <div className="card absolute inset-x-3 bottom-3 rounded-[28px] bg-[#101012] p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
            <div className="grid grid-cols-3 gap-2">
              {[...NAV.filter((n) => !MOBILE_MAIN.includes(n.href)), { href: "/account", label: "Mon compte", short: "Mon compte", icon: UserCog }, { href: "/settings", label: "Entreprise", short: "Entreprise", icon: Building2 }].map(({ href, short, icon: Icon }) => (
                <Link key={href} href={href} onClick={() => setMore(false)} className={`flex flex-col items-center gap-1.5 rounded-2xl py-3.5 text-xs ${active(href) ? "bg-white font-medium text-black" : "bg-white/[0.05] text-white"}`}>
                  <Icon size={22} />{short}
                </Link>
              ))}
            </div>
            <form action={logout} className="mt-3"><button className="btn w-full justify-center"><LogOut size={16} /> Se déconnecter</button></form>
          </div>
        </div>
      )}
      <nav aria-label="Navigation mobile" className="fixed inset-x-3 bottom-3 z-40 lg:hidden" style={{ paddingBottom: "env(safe-area-inset-bottom)" }}>
        <div className="card flex items-center justify-between gap-1 rounded-[28px] bg-[#101012]/95 px-2 py-1.5 backdrop-blur">
          {[...NAV.filter((n) => MOBILE_MAIN.includes(n.href))].map(({ href, label, short, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              aria-label={label}
              className={`flex min-w-0 flex-1 flex-col items-center gap-1 rounded-2xl py-2 text-[11px] leading-none transition ${active(href) ? "bg-white font-medium text-black" : "text-muted"}`}
            >
              <Icon size={20} />
              <span className="max-w-full truncate">{short}</span>
            </Link>
          ))}
          <button
            type="button"
            aria-label="Plus"
            aria-expanded={more}
            onClick={() => setMore(true)}
            className={`flex min-w-0 flex-1 flex-col items-center gap-1 rounded-2xl py-2 text-[11px] leading-none transition ${NAV.some((n) => !MOBILE_MAIN.includes(n.href) && active(n.href)) || active("/account") || active("/settings") ? "bg-white font-medium text-black" : "text-muted"}`}
          >
            <LayoutGrid size={20} />
            <span>Plus</span>
          </button>
        </div>
      </nav>
    </div>
  );
}
