"use client";

import { resolveSalonImage, type Salon } from "@berber/shared";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { createBrowserSupabase } from "@/lib/supabase/browser";
import { ThemeToggle } from "./theme-toggle";
import { cx } from "./ui";

const LINKS = [
  { href: "/panel", label: "Bugün" },
  { href: "/panel/randevular", label: "Randevu" },
  { href: "/panel/hizmetler", label: "Hizmet" },
  { href: "/panel/personel", label: "Ekip" },
  { href: "/panel/salon", label: "Salon" },
  { href: "/panel/abonelik", label: "Abonelik" },
];

function isActive(href: string, path: string): boolean {
  if (href === "/panel") return path === "/panel";
  return path.startsWith(href);
}

export function PanelShell({
  salon,
  email,
  role = "owner",
  platformAdmin = false,
  children,
}: {
  salon: Pick<Salon, "name" | "slug" | "logo_path" | "updated_at">;
  email: string;
  role?: "owner" | "staff";
  platformAdmin?: boolean;
  children: ReactNode;
}) {
  const path = usePathname();
  const router = useRouter();
  const logoUrl = resolveSalonImage(process.env.NEXT_PUBLIC_SUPABASE_URL, salon.logo_path, salon.updated_at);
  const links =
    role === "owner" ? LINKS : LINKS.filter((link) => link.href === "/panel" || link.href === "/panel/randevular");

  async function signOut() {
    const supabase = createBrowserSupabase();
    await supabase.auth.signOut();
    router.push("/");
    router.refresh();
  }

  return (
    <div className="min-h-screen md:pl-64">
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-64 flex-col bg-bark text-on-dark md:flex">
        <div className="px-6 py-7">
          <p className="font-serif text-lg leading-none">Berberimrandevu</p>
          <p className="mt-1 text-[11px] tracking-[0.18em] text-gold-bright">SALON PANELİ</p>
          {logoUrl ? <img src={logoUrl} alt="" className="mt-4 h-14 w-14 rounded-2xl object-cover" /> : null}
          <p className="mt-2 font-serif text-2xl leading-tight">{salon.name}</p>
          <p className="mt-2 truncate text-xs text-on-dark/60">{email}</p>
        </div>
        <nav className="flex flex-1 flex-col gap-1 px-3">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={cx(
                "rounded-2xl px-4 py-3 text-sm",
                isActive(link.href, path) ? "bg-metal text-on-gold" : "text-on-dark/80 hover:bg-white/5",
              )}
            >
              {link.label}
            </Link>
          ))}
          {platformAdmin ? (
            <Link
              href="/admin"
              className="mt-auto rounded-2xl border border-gold-bright/40 px-4 py-3 text-sm font-semibold text-gold-bright hover:bg-white/5"
            >
              Kurucu paneli
            </Link>
          ) : null}
        </nav>
        <div className="m-3 space-y-2">
          <ThemeToggle onDark />
          <button type="button" onClick={signOut} className="w-full rounded-2xl px-4 py-3 text-left text-sm text-on-dark/70">
            Çıkış yap
          </button>
        </div>
      </aside>

      <div className="mx-auto w-full max-w-5xl px-4 py-6 pb-28 md:px-8 md:pb-10">
        {platformAdmin ? (
          <Link
            href="/admin"
            className="mb-3 flex h-11 items-center justify-center rounded-full border border-gold-bright/40 bg-bark text-sm font-semibold text-gold-bright md:hidden"
          >
            Kurucu paneli
          </Link>
        ) : null}
        <div className="mb-4 flex justify-end md:hidden">
          <ThemeToggle />
        </div>
        {children}
      </div>

      <nav
        className="fixed inset-x-0 bottom-0 z-20 grid border-t border-line bg-card md:hidden"
        style={{ gridTemplateColumns: `repeat(${links.length}, minmax(0, 1fr))` }}
      >
        {links.map((link) => (
          <Link
            key={link.href}
            href={link.href}
            className={cx(
              "px-1 py-3 text-center text-[11px] font-semibold",
              isActive(link.href, path) ? "text-clay" : "text-muted",
            )}
          >
            {link.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
