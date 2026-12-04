"use client";

import { resolveSalonImage, type Salon } from "@berber/shared";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { createBrowserSupabase } from "@/lib/supabase/browser";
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
  children,
}: {
  salon: Pick<Salon, "name" | "slug" | "logo_path" | "updated_at">;
  email: string;
  role?: "owner" | "staff";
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
    <div className="min-h-screen bg-paper md:pl-64">
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-64 flex-col border-r border-white/5 bg-bark text-card md:flex">
        <div className="border-b border-white/10 px-6 py-8">
          <p className="font-serif text-xl leading-none">Berberimrandevu</p>
          <p className="mt-3 text-[10px] font-semibold tracking-[0.24em] text-brass">SALON PANELİ</p>
          {logoUrl ? <img src={logoUrl} alt="" className="mt-5 h-14 w-14 rounded-2xl object-cover ring-1 ring-white/15" /> : null}
          <p className="mt-3 font-serif text-[1.65rem] leading-tight">{salon.name}</p>
          <p className="mt-2 truncate text-xs text-card/60">{email}</p>
        </div>
        <nav className="flex flex-1 flex-col gap-1 px-3 py-4">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={cx(
                "rounded-2xl px-4 py-3 text-sm",
                isActive(link.href, path) ? "bg-card text-ink shadow-[0_10px_24px_-18px_rgba(0,0,0,0.8)]" : "text-card/80 hover:bg-white/5",
              )}
            >
              {link.label}
            </Link>
          ))}
        </nav>
        <button type="button" onClick={signOut} className="m-3 rounded-2xl px-4 py-3 text-left text-sm text-card/70 hover:bg-white/5">
          Çıkış yap
        </button>
      </aside>

      <div className="mx-auto w-full max-w-5xl px-4 py-8 pb-28 md:px-10 md:py-10 md:pb-12">{children}</div>

      <nav
        className="fixed inset-x-0 bottom-0 z-20 grid border-t border-line bg-card shadow-[0_-12px_30px_-22px_rgba(36,28,23,0.45)] md:hidden"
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
