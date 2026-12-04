import Link from "next/link";
import { cx } from "./ui";

export function PublicHeader({
  dark = false,
  hideBrandOnDesktop = false,
}: {
  dark?: boolean;
  hideBrandOnDesktop?: boolean;
}) {
  return (
    <header
      className={cx(
        "flex w-full items-center justify-between gap-2 px-4 py-5 sm:gap-3 sm:px-5 sm:py-6",
        hideBrandOnDesktop ? "lg:justify-end" : "mx-auto max-w-6xl",
      )}
    >
      <Link
        href="/"
        className={cx(
          "font-serif text-[1.15rem] leading-none sm:text-[1.45rem]",
          dark ? "text-card" : "text-ink",
          hideBrandOnDesktop && "lg:hidden",
        )}
      >
        Berberimrandevu
      </Link>
      <nav className="flex shrink-0 items-center gap-1 text-[13px] sm:gap-2 sm:text-sm">
        <Link
          href="/giris"
          className={cx("whitespace-nowrap rounded-full px-2 py-2 font-medium sm:px-3", dark ? "text-card/80" : "text-ink")}
        >
          Giriş yap
        </Link>
        <Link
          href="/kayit"
          className="whitespace-nowrap rounded-full bg-clay px-3 py-2 font-semibold text-card shadow-[0_12px_24px_-16px_rgba(141,61,40,0.95)] transition hover:bg-clay-dark sm:px-4 sm:py-2.5"
        >
          1 Ay Ücretsiz Dene
        </Link>
      </nav>
    </header>
  );
}
