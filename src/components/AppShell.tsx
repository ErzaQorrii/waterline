import { BooksIcon, EyeIcon, MagnifyingGlassIcon, PlusIcon, SquaresFourIcon, UserIcon } from "@phosphor-icons/react";
import { NavLink, Outlet, ScrollRestoration } from "react-router";
import { useMigrateLegacySensitivities } from "../lib/profile";
import { ImportProvider, useImport } from "./import/ImportContext";
import { Button } from "./ui";

const LINKS = [
  { to: "/", label: "Check", icon: MagnifyingGlassIcon, end: true },
  { to: "/catalog", label: "Catalog", icon: SquaresFourIcon, end: false },
  { to: "/shelf", label: "My shelf", icon: BooksIcon, end: false },
  { to: "/profile", label: "Triggers", icon: UserIcon, end: false },
];

export function AppShell() {
  useMigrateLegacySensitivities();
  return (
    <ImportProvider>
      <div className="flex min-h-[100dvh] flex-col">
        <Nav />
        <main className="flex-1">
          <Outlet />
        </main>
        <Footer />
      </div>
      <ScrollRestoration />
    </ImportProvider>
  );
}

function Nav() {
  const { openImport } = useImport();
  return (
    <header className="sticky top-0 z-20 border-b border-line/70 bg-bg/85 backdrop-blur-md">
      <nav className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8" aria-label="Main">
        <NavLink to="/" className="flex shrink-0 items-center gap-2 text-base font-semibold tracking-tight text-ink">
          <span className="grid size-8 place-items-center rounded-full bg-accent text-accent-ink">
            <EyeIcon size={18} weight="bold" />
          </span>
          <span className="hidden sm:inline">Waterline</span>
        </NavLink>
        <div className="flex items-center gap-0.5 sm:gap-1">
          {LINKS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              title={label}
              className={({ isActive }) =>
                `flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-sm md:px-3 ${
                  isActive ? "bg-surface-2 font-medium text-ink" : "text-ink-2 hover:bg-surface-2 hover:text-ink"
                }`
              }
            >
              <Icon size={18} className="md:hidden" aria-hidden />
              <span className="sr-only md:not-sr-only">{label}</span>
            </NavLink>
          ))}
          <Button variant="primary" size="sm" className="ml-1 md:ml-2" onClick={() => openImport()} aria-label="Add product">
            <PlusIcon size={14} weight="bold" />
            <span className="hidden lg:inline">Add product</span>
          </Button>
        </div>
      </nav>
    </header>
  );
}

function Footer() {
  return (
    <footer className="border-t border-line">
      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-10 text-sm text-ink-3 sm:px-6 md:grid-cols-2 lg:px-8">
        <p className="max-w-[55ch]">
          Waterline is an educational tool, not medical advice. If your eyes are painful, swollen or your vision changes,
          see a doctor or pharmacist.
        </p>
        <p className="md:text-right">
          Product data from{" "}
          <a className="underline underline-offset-4 hover:text-ink" href="https://world.openbeautyfacts.org" target="_blank" rel="noreferrer">
            Open Beauty Facts
          </a>
          , available under the{" "}
          <a className="underline underline-offset-4 hover:text-ink" href="https://opendatacommons.org/licenses/odbl/1-0/" target="_blank" rel="noreferrer">
            Open Database License
          </a>
          .
        </p>
      </div>
    </footer>
  );
}
