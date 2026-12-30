"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarCheck, ChartColumn, Repeat, Settings } from "lucide-react";
import { useStore } from "@/lib/store";
import { supabase } from "@/lib/storage";
import { Auth } from "./Auth";

const links = [
  { href: "/", label: "Month", icon: CalendarCheck },
  { href: "/trends", label: "Trends", icon: ChartColumn },
  { href: "/items", label: "Recurring", icon: Repeat },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { ready, signedOut, error } = useStore();

  if (signedOut) return <Auth />;

  return (
    <div className="mx-auto max-w-5xl px-4 pb-28 md:pb-12">
      <header className="flex items-center justify-between py-4">
        <span className="font-semibold tracking-tight">Expense Tracker</span>
        <nav className="fixed inset-x-0 bottom-0 z-20 flex border-t border-line bg-card pb-[env(safe-area-inset-bottom)] md:static md:gap-1 md:border-0 md:bg-transparent md:pb-0">
          {links.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              aria-current={path === href ? "page" : undefined}
              className={`flex flex-1 flex-col items-center gap-1 py-2 text-xs md:flex-row md:gap-2 md:rounded-xl md:px-3 md:text-sm ${path === href ? "font-semibold text-accent md:bg-card" : "text-muted hover:text-ink"}`}
            >
              <Icon size={18} aria-hidden />
              {label}
            </Link>
          ))}
        </nav>
      </header>
      {!supabase && (
        <p className="mb-3 text-xs text-muted">Local mode: your data is saved in this browser only.</p>
      )}
      {error && <p role="alert" className="card mb-3 p-3 text-sm text-bad">{error}</p>}
      <main>{ready ? children : <p className="py-16 text-center text-sm text-muted">Loading…</p>}</main>
    </div>
  );
}
