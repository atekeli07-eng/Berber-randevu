import Link from "next/link";
import { ThemeToggle } from "./theme-toggle";

export function PublicHeader() {
  return (
    <header className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-x-3 gap-y-3 px-5 py-5">
      <Link href="/" className="font-serif text-xl tracking-tight">
        Berberimrandevu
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
