import Link from "next/link";
import { BrandLogo } from "./brand-logo";
import { ThemeToggle } from "./theme-toggle";

export function PublicHeader({ mark = "responsive" }: { mark?: "responsive" | "compact" }) {
  const compact = mark === "compact";
  return (
    <header className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-3 px-5 py-5">
      <Link href="/" className="flex min-w-0 items-center gap-3">
        {compact ? (
          <>
            <BrandLogo variant="emblem" className="h-12 w-16" eager />
            <span className="font-serif text-xl tracking-tight">Berberimrandevu</span>
          </>
        ) : (
          <>
            <span className="flex items-center gap-3 md:hidden">
              <BrandLogo variant="emblem" className="h-12 w-16" eager />
              <span className="font-serif text-xl tracking-tight">Berberimrandevu</span>
            </span>
            <span className="hidden items-center gap-4 md:flex">
              <BrandLogo variant="lockup" className="w-64 lg:w-80" eager />
              <span className="font-serif text-xl tracking-tight">Berberimrandevu</span>
            </span>
          </>
        )}
      </Link>
      <div className="flex flex-wrap items-center justify-end gap-2 text-sm">
        <ThemeToggle />
        <Link href="/giris" className="rounded-full px-3 py-2 text-ink">
          Giriş yap
        </Link>
        <Link href="/kayit" className="rounded-full bg-metal px-4 py-2 font-semibold text-on-gold">
          1 Ay Ücretsiz Dene
        </Link>
      </div>
    </header>
  );
}
