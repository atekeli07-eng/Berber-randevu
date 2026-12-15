import Image from "next/image";
import Link from "next/link";
import { cx } from "./ui";

const ASSETS = {
  lockup: { src: "/brand/logo-lockup.webp", width: 1280, height: 798 },
  emblem: { src: "/brand/logo-emblem.webp", width: 512, height: 361 },
} as const;

/** Written BK lockup, or the emblem alone, on a black plaque so the artwork stays intact in both themes. */
export function BrandLogo({
  variant = "lockup",
  className,
  eager = false,
}: {
  variant?: keyof typeof ASSETS;
  className?: string;
  eager?: boolean;
}) {
  const asset = ASSETS[variant];
  const emblem = variant === "emblem";
  return (
    <span
      className={cx(
        "inline-flex shrink-0 items-center justify-center bg-black ring-1 ring-metal/70",
        emblem ? "rounded-2xl p-1" : "rounded-3xl px-3 py-2",
        className,
      )}
    >
      <Image
        src={asset.src}
        alt={emblem ? "" : "BERBER & KUAFÖR ONLINE RANDEVU"}
        width={asset.width}
        height={asset.height}
        sizes={emblem ? "64px" : "(min-width: 1024px) 320px, 100vw"}
        loading={eager ? "eager" : "lazy"}
        className={emblem ? "h-full w-full object-contain" : "h-auto w-full"}
      />
    </span>
  );
}

export function BookingCredit() {
  return (
    <Link href="/" className="inline-flex items-center gap-2 text-ink">
      <BrandLogo variant="emblem" className="h-9 w-12" />
      <span className="font-serif text-sm">Berberimrandevu</span>
    </Link>
  );
}
