import { normalizeReferralCode, referralAppUrl, resolveSalonImage } from "@berber/shared";
import type { Metadata } from "next";
import Link from "next/link";
import { ThemeBar } from "@/components/theme-toggle";
import { hasSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

type SalonPreview = {
  name: string;
  slug: string;
  logo_path: string | null;
  updated_at: string | null;
  description: string | null;
  referral_code: string;
};

export async function generateMetadata({ params }: { params: Promise<{ code: string }> }): Promise<Metadata> {
  const { code } = await params;
  return { title: normalizeReferralCode(code) ? "Salon daveti" : "Kod geçersiz" };
}

export default async function ReferralJoinPage({ params }: { params: Promise<{ code: string }> }) {
  const { code: raw } = await params;
  const code = normalizeReferralCode(raw);

  return (
    <main className="mx-auto min-h-screen w-full max-w-md px-4 py-8">
      <ThemeBar />
      {!code ? <Invalid reason="Kod 6 karakter olmalı. 0, O, 1 ve I kullanılmaz." typed={raw} /> : <Resolved code={code} />}
    </main>
  );
}

async function Resolved({ code }: { code: string }) {
  if (!hasSupabaseEnv()) {
    return <Invalid reason="Salon bağlantısı hazır değil." typed={code} />;
  }
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("lookup_referral_code", { p_code: code });
  if (error || !data) {
    return <Invalid reason="Bu koda ait salon yok." typed={code} />;
  }
  const salon = data as SalonPreview;
  const logo = resolveSalonImage(process.env.NEXT_PUBLIC_SUPABASE_URL, salon.logo_path, salon.updated_at);
  return (
    <section className="mt-6 text-center">
      <div className="mx-auto flex h-28 w-28 items-center justify-center overflow-hidden rounded-full bg-[#020203] ring-2 ring-metal/50">
        {logo ? (
          <img src={logo} alt="" className="h-full w-full object-cover" />
        ) : (
          <span className="font-serif text-4xl text-metal">{salon.name.slice(0, 1)}</span>
        )}
      </div>
      <h1 className="mt-4 text-2xl font-semibold text-metal">{salon.name}</h1>
      {salon.description ? <p className="mt-1 text-xs tracking-[0.18em] text-muted">{salon.description.toLocaleUpperCase("tr")}</p> : null}
      <p className="mt-6 text-sm text-muted">Salon kodu</p>
      <p className="mt-1 font-mono text-3xl tracking-[0.28em] text-ink">{salon.referral_code}</p>
      <Link
        href={`/musteri/kayit?kod=${salon.referral_code}`}
        className="mt-6 inline-flex h-12 w-full items-center justify-center rounded-full bg-metal text-sm font-semibold text-on-gold"
      >
        Hesap aç ve randevuya geç
      </Link>
      <Link href={`/musteri/giris?kod=${salon.referral_code}`} className="mt-3 inline-flex h-12 w-full items-center justify-center rounded-full border border-line text-sm font-semibold">
        Hesabım var
      </Link>
      <Link href={`/s/${salon.slug}`} className="mt-3 inline-flex h-12 w-full items-center justify-center rounded-full border border-line text-sm font-semibold">
        Hesapsız randevu al
      </Link>
      <a href={referralAppUrl(salon.referral_code)} className="mt-3 inline-block text-sm font-semibold text-metal">
        Uygulamada aç
      </a>
    </section>
  );
}

function Invalid({ reason, typed }: { reason: string; typed: string }) {
  return (
    <section className="mt-10">
      <h1 className="font-serif text-4xl">Kod geçersiz</h1>
      <p className="mt-3 text-sm text-muted">{reason}</p>
      {typed ? <p className="mt-4 font-mono text-xl tracking-[0.2em] text-bad">{typed.toUpperCase()}</p> : null}
    </section>
  );
}
