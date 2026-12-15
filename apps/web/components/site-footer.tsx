import type { Operator } from "@/lib/operator";
import Link from "next/link";
import { BrandLogo } from "./brand-logo";

export function SiteFooter({ operator }: { operator: Operator }) {
  return (
    <footer className="border-t border-on-dark/30 bg-bark text-on-dark">
      <div className="mx-auto grid max-w-6xl gap-8 px-5 py-12 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <BrandLogo variant="lockup" className="w-full max-w-xs" />
          <p className="mt-4 font-serif text-2xl">Berberimrandevu</p>
          <p className="mt-3 max-w-sm text-sm leading-6 text-on-dark/70">
            Erkek kuaförü ve berber salonları için randevu sayfası. Müşteri hesap açmaz; siz günü telefondan görürsünüz.
          </p>
        </div>
        <div className="text-sm leading-6">
          <p className="font-semibold">{operator.companyName || "Berberimrandevu"}</p>
          {operator.address ? <p className="mt-2 text-on-dark/70">{operator.address}</p> : null}
          {operator.contactEmail ? (
            <a className="mt-2 inline-block text-on-dark underline" href={`mailto:${operator.contactEmail}`}>
              {operator.contactEmail}
            </a>
          ) : (
            <p className="mt-2 text-on-dark/50">İletişim adresi yayında eklenecek.</p>
          )}
        </div>
        <nav className="flex flex-col gap-2 text-sm">
          <Link href="/gizlilik" className="text-on-dark/80 hover:text-on-dark">Gizlilik</Link>
          <Link href="/kvkk" className="text-on-dark/80 hover:text-on-dark">KVKK</Link>
          <Link href="/kosullar" className="text-on-dark/80 hover:text-on-dark">Kullanım koşulları</Link>
          <Link href="/giris" className="text-on-dark/80 hover:text-on-dark">Giriş yap</Link>
        </nav>
      </div>
    </footer>
  );
}
