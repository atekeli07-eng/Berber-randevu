import { resolveSalonImage, salonAcceptsBookings } from "@berber/shared";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BookingCredit } from "@/components/brand-logo";
import { PublicBooking } from "@/components/public-booking";
import { SalonBanner } from "@/components/salon-banner";
import { ThemeBar } from "@/components/theme-toggle";
import { loadPublicCatalog } from "@/lib/catalog";
import { hasSupabaseEnv } from "@/lib/supabase/env";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  if (!hasSupabaseEnv()) return { title: "Randevu" };
  const catalog = await loadPublicCatalog(slug);
  return { title: catalog ? catalog.salon.name : "Salon bulunamadı" };
}

export default async function BookingPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!hasSupabaseEnv()) {
    return (
      <main className="mx-auto max-w-lg px-5 py-16">
        <ThemeBar />
        <h1 className="font-serif text-4xl">Bağlantı hazır değil.</h1>
        <p className="mt-3 text-sm text-muted">Salon sahibi Supabase ayarlarını tamamladığında bu sayfa açılır.</p>
      </main>
    );
  }
  const catalog = await loadPublicCatalog(slug);
  if (!catalog) notFound();

  const logoUrl = resolveSalonImage(process.env.NEXT_PUBLIC_SUPABASE_URL, catalog.salon.logo_path, catalog.salon.updated_at);
  const coverUrl = resolveSalonImage(process.env.NEXT_PUBLIC_SUPABASE_URL, catalog.salon.cover_path, catalog.salon.updated_at);

  return (
    <main className="mx-auto max-w-lg px-4 py-8">
      <ThemeBar />
      <SalonBanner salon={catalog.salon} logoUrl={logoUrl} coverUrl={coverUrl} />
      {salonAcceptsBookings({
        trialEndsAt: catalog.salon.trial_ends_at,
        paidUntil: catalog.salon.paid_until,
        suspended: catalog.salon.suspended,
      }) ? (
        <PublicBooking catalog={catalog} turnstileSiteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? null} />
      ) : (
        <p className="mt-6 rounded-3xl border border-line bg-card px-5 py-6 text-sm leading-6">
          Bu salon şu anda online randevu almıyor.
        </p>
      )}
      <footer className="mt-10 flex flex-wrap items-center gap-3 border-t border-line pt-4 text-xs text-muted">
        <BookingCredit />
        <Link href="/gizlilik">Gizlilik</Link>
        <Link href="/kvkk">KVKK</Link>
        <Link href="/kosullar">Koşullar</Link>
      </footer>
    </main>
  );
}
