"use client";

import { createContext, useContext, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Calculator,
  ChartColumn,
  ChevronDown,
  Kanban,
  LayoutDashboard,
  Menu,
  Moon,
  Package,
  Receipt,
  Settings,
  Sun,
  Truck,
  UserRound,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { api } from "../../lib/api-client";
import { canAccessBackOfficePath } from "../../lib/back-office-access";
import {
  destinationLabel,
  findActiveModule,
  moduleHome,
  visibleModules,
  type NavIcon,
  type NavModule,
} from "./nav";
import { setDefaultCurrency, btnGhost } from "./shared";

type Role = "ADMIN" | "MANAGER" | "CASHIER";
type Me = {
  id: string;
  name: string;
  email?: string;
  role: Role;
  roleName?: string;
  permissions?: string[];
  salesCode?: string | null;
  isHeadOffice?: boolean;
  branch?: { id: string; name: string; code: string } | null;
};
type Business = { currencySymbol: string };

type BackOfficeContextValue = { me: Me; currency: string };
const BackOfficeContext = createContext<BackOfficeContextValue | null>(null);

export function useBackOffice(): BackOfficeContextValue {
  const value = useContext(BackOfficeContext);
  if (!value) throw new Error("useBackOffice must be used inside the back-office shell");
  return value;
}

const ICONS: Record<NavIcon, LucideIcon> = {
  overview: LayoutDashboard,
  sales: Receipt,
  inventory: Package,
  purchasing: Truck,
  customers: Users,
  accounting: Calculator,
  reports: ChartColumn,
  projects: Kanban,
  staff: UserRound,
  settings: Settings,
};

function NavList({
  me,
  pathname,
  onNavigate,
}: {
  me: Me;
  pathname: string;
  onNavigate?: () => void;
}) {
  const active = findActiveModule(me, pathname);
  return (
    <nav aria-label="Back office" className="flex flex-col gap-1">
      {visibleModules(me).map((module: NavModule) => {
        const Icon = ICONS[module.icon];
        const isActive = active?.module.key === module.key;
        return (
          <div key={module.key}>
            <Link
              href={moduleHome(module, me)}
              onClick={onNavigate}
              aria-current={isActive && !active?.section ? "page" : undefined}
              className={`relative flex items-center gap-3 rounded-control px-3 py-2 text-sm font-medium ${
                isActive ? "bg-card-2 text-ink" : "text-muted hover:bg-card-2 hover:text-ink"
              }`}
            >
              {isActive && <span aria-hidden className="absolute inset-y-1.5 left-0 w-1 rounded-full bg-brand" />}
              <Icon aria-hidden size={18} className="shrink-0" />
              <span className="min-w-0 flex-1 truncate">{module.label}</span>
              {module.sections.length > 0 && (
                <ChevronDown
                  aria-hidden
                  size={14}
                  className={`shrink-0 transition-transform ${isActive ? "rotate-0" : "-rotate-90"}`}
                />
              )}
            </Link>
            {isActive && module.sections.length > 0 && (
              <ul className="mb-1 ml-5 mt-0.5 flex flex-col gap-0.5 border-l border-line pl-2">
                {module.sections.map((section) => {
                  const sectionActive = active?.section?.key === section.key;
                  return (
                    <li key={section.key}>
                      <Link
                        href={section.href}
                        onClick={onNavigate}
                        aria-current={sectionActive ? "page" : undefined}
                        className={`block rounded-control px-3 py-1.5 text-sm ${
                          sectionActive
                            ? "bg-card-2 font-semibold text-ink"
                            : "text-muted hover:bg-card-2 hover:text-ink"
                        }`}
                      >
                        {section.label}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        );
      })}
    </nav>
  );
}

function ThemeToggle() {
  const [dark, setDark] = useState(false);

  useEffect(() => {
    // A saved choice wins. Otherwise the page follows the device, through the CSS media query.
    const saved = localStorage.getItem("theme");
    if (saved === "light" || saved === "dark") document.documentElement.dataset.theme = saved;
    const isDark = saved ? saved === "dark" : window.matchMedia("(prefers-color-scheme: dark)").matches;
    setDark(isDark);
  }, []);

  function toggle() {
    const next = dark ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    localStorage.setItem("theme", next);
    setDark(!dark);
  }

  const label = dark ? "Switch to light theme" : "Switch to dark theme";
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={label}
      title={label}
      className="rounded-control border border-line-strong bg-card p-2 text-ink hover:bg-card-2"
    >
      {dark ? <Sun size={18} aria-hidden /> : <Moon size={18} aria-hidden />}
    </button>
  );
}

export function BackOfficeShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [me, setMe] = useState<Me | null>(null);
  const [currency, setCurrency] = useState("$");
  const [loadError, setLoadError] = useState("");
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    // Load the signed-in user and the business currency before any screen renders money.
    Promise.all([api<Me>("/api/v1/auth/me"), api<Business>("/api/v1/business")])
      .then(([who, biz]) => {
        setDefaultCurrency(biz.currencySymbol);
        setCurrency(biz.currencySymbol || "$");
        setMe(who);
      })
      .catch((err: unknown) => {
        setLoadError(err instanceof Error ? err.message : "Could not open the back office");
      });
  }, []);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDrawerOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawerOpen]);

  const label = me ? destinationLabel(me, pathname) : { title: "Back office", crumb: [] };

  useEffect(() => {
    if (me) document.title = `${label.title} | Back office`;
  }, [me, label.title]);

  // Close the mobile drawer whenever a destination changes.
  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

  if (!me) {
    if (loadError) {
      return (
        <main className="flex min-h-screen items-center justify-center p-4">
          <section className="w-full max-w-md rounded-panel border border-line bg-card p-6">
            <h1 className="font-display text-xl text-ink">Back office unavailable</h1>
            <p role="alert" className="mt-2 text-sm text-danger">{loadError}</p>
            <div className="mt-4 flex gap-2">
              <button type="button" onClick={() => window.location.reload()} className={btnGhost}>
                Try again
              </button>
              <a href="/login" className={btnGhost}>Sign in</a>
            </div>
          </section>
        </main>
      );
    }
    return <div className="p-8 text-muted">Loading…</div>;
  }

  const allowed = canAccessBackOfficePath(me, pathname);
  const activeModule = findActiveModule(me, pathname);
  const homeHref = activeModule ? moduleHome(activeModule.module, me) : "/app/back-office/overview";

  async function signOut() {
    await api("/api/v1/auth/logout", { body: {} }).catch(() => undefined);
    window.location.href = "/login";
  }

  return (
    <BackOfficeContext.Provider value={{ me, currency }}>
      <div className="flex min-h-screen">
        <aside className="sticky top-0 hidden h-screen w-56 shrink-0 flex-col overflow-y-auto border-r border-line bg-card p-2 md:flex lg:w-60 lg:p-3">
          <Link href="/app/back-office/overview" className="mb-4 hidden px-3 font-display text-lg text-ink md:block">
            Back office
          </Link>
          <NavList me={me} pathname={pathname} />
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex items-center gap-2 border-b border-line bg-card px-3 py-2.5 sm:gap-3 sm:px-5">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              aria-label="Open menu"
              className="rounded-control p-2 text-ink hover:bg-card-2 md:hidden"
            >
              <Menu size={22} aria-hidden />
            </button>
            <div className="min-w-0 flex-1">
              <nav aria-label="Breadcrumb" className="hidden truncate text-xs text-muted sm:block">
                <Link href="/app/back-office/overview" className="hover:text-ink">Back office</Link>
                {label.crumb.map((part, i) => (
                  <span key={`${part}-${i}`}>
                    <span aria-hidden className="px-1.5">/</span>
                    <span className={i === label.crumb.length - 1 ? "text-ink" : undefined}>{part}</span>
                  </span>
                ))}
              </nav>
              <h1 className="min-w-0 truncate font-display text-xl text-ink">{label.title}</h1>
              {me.branch && (
                <span className="hidden shrink-0 rounded-control border border-line bg-card-2 px-2 py-1 text-xs font-medium text-muted lg:inline">
                  {me.branch.name} · {me.branch.code}
                </span>
              )}
            </div>
            <Link href="/app/profile" className="hidden text-sm text-muted hover:text-ink sm:inline">
              {me.name} · {me.roleName ?? me.role.toLowerCase()}
            </Link>
            <ThemeToggle />
            <button type="button" onClick={signOut} className={btnGhost}>Sign out</button>
          </header>

          <main className="mx-auto w-full max-w-6xl flex-1 px-3 py-4 sm:px-6 sm:py-6">
            {allowed ? children : (
              <section className="rounded-panel border border-line bg-card p-6">
                <h2 className="font-display text-xl text-ink">You do not have access to this page</h2>
                <p className="mt-2 max-w-prose text-sm text-muted">
                  Your role ({me.role.toLowerCase()}) cannot open this workspace. Ask an administrator if you need access.
                </p>
                <Link href={homeHref} className="mt-4 inline-block rounded-control bg-brand px-4 py-2 text-sm font-semibold text-white">
                  Go to an available page
                </Link>
              </section>
            )}
          </main>
        </div>

        {drawerOpen && (
          <>
            <div aria-hidden className="fixed inset-0 z-40 bg-black/50" onClick={() => setDrawerOpen(false)} />
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Menu"
              className="fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col overflow-y-auto bg-card p-3 shadow-pop"
            >
              <div className="mb-3 flex items-center justify-between">
                <span className="font-display text-lg text-ink">Back office</span>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close menu"
                  className="rounded-control p-2 text-ink hover:bg-card-2"
                >
                  <X size={20} aria-hidden />
                </button>
              </div>
              <NavList me={me} pathname={pathname} onNavigate={() => setDrawerOpen(false)} />
            </div>
          </>
        )}
      </div>
    </BackOfficeContext.Provider>
  );
}
