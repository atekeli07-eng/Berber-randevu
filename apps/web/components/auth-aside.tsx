import { PublicHeader } from "@/components/public-header";
import Link from "next/link";
import type { ReactNode } from "react";

export function AuthLayout({
  kicker,
  title,
  text,
  image,
  imageAlt,
  children,
}: {
  kicker: string;
  title: string;
  text: string;
  image: string;
  imageAlt: string;
  children: ReactNode;
}) {
  return (
    <div className="min-h-screen bg-paper lg:grid lg:grid-cols-2">
      <aside className="relative hidden h-full min-h-screen lg:block">
        <img src={image} alt={imageAlt} className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-bark via-bark/55 to-bark/25" />
        <div className="relative flex h-full min-h-screen flex-col justify-between p-10 text-card xl:p-14">
          <Link href="/" className="font-serif text-[1.7rem] leading-none">
            Berberimrandevu
          </Link>
          <div>
            <p className="text-[11px] font-semibold tracking-[0.26em] text-brass">{kicker}</p>
            <h2 className="mt-4 max-w-md font-serif text-5xl leading-[0.96] xl:text-6xl">{title}</h2>
            <p className="mt-5 max-w-md text-base leading-7 text-card/80">{text}</p>
          </div>
        </div>
      </aside>
      <div className="flex min-h-screen flex-col">
        <PublicHeader hideBrandOnDesktop />
        <div className="relative mx-5 h-52 overflow-hidden rounded-[1.5rem] shadow-[0_24px_50px_-32px_rgba(36,28,23,0.7)] lg:hidden">
          <img src={image} alt={imageAlt} className="h-full w-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-bark/90 via-bark/25 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 p-5 text-card">
            <p className="text-[10px] font-semibold tracking-[0.22em] text-brass">{kicker}</p>
            <p className="mt-1 font-serif text-[1.7rem] leading-tight">{title}</p>
          </div>
        </div>
        <main className="flex flex-1 items-start px-5 py-8 lg:items-center lg:py-12">
          <div className="mx-auto w-full max-w-md">{children}</div>
        </main>
      </div>
    </div>
  );
}
