import { resolveSalonImage, salonAcceptsBookings } from "@berber/shared";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PublicBooking } from "@/components/public-booking";
import { ThemeBar } from "@/components/theme-toggle";
import { loadPublicCatalog } from "@/lib/catalog";
import { loadBookingAccount } from "@/lib/customer-session";
import { hasSupabaseEnv } from "@/lib/supabase/env";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  if (!hasSupabaseEnv()) return { title: "Randevu" };
  const catalog = await loadPublicCatalog(slug);
  if (!catalog) return { title: "Salon bulunamadı" };
  return {
    title: catalog.salon.name,
    appleWebApp: { capable: true, title: catalog.salon.name, statusBarStyle: "default" },
  };
}

export default async function BookingPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ hizmet?: string; calisan?: string }>;
}) {
  const { slug } = await params;
  const query = await searchParams;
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
  const account = await loadBookingAccount(catalog.salon.id, catalog.salon.slug);
  const accepting = salonAcceptsBookings({
    trialEndsAt: catalog.salon.trial_ends_at,
    paidUntil: catalog.salon.paid_until,
    suspended: catalog.salon.suspended,
  });

  return (
    <main className="mx-auto min-h-screen w-full max-w-md px-4 pb-10">
      <PublicBooking
        catalog={catalog}
        logoUrl={logoUrl}
        closed={!accepting}
        account={account}
        initialServiceId={query.hizmet ?? null}
        initialStaffId={query.calisan ?? null}
        initialStep={query.hizmet && query.calisan ? 2 : 0}
        turnstileSiteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? null}
      />
      <footer className="mt-10 flex flex-wrap items-center gap-3 border-t border-line pt-4 text-xs text-muted">
        <span className="font-serif text-sm text-ink">Berberimrandevu</span>
        <Link href="/gizlilik">Gizlilik</Link>
        <Link href="/hesap-sil">Hesap silme</Link>
        <Link href="/kvkk">KVKK</Link>
        <Link href="/kosullar">Koşullar</Link>
      </footer>
    </main>
  );
}
