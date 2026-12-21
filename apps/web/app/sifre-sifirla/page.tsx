import { AuthAside } from "@/components/auth-aside";
import { PasswordResetPanel } from "@/components/password-reset";
import { PublicHeader } from "@/components/public-header";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Şifre sıfırlama",
  description: "Berberimrandevu şifrenizi e-posta bağlantısıyla yenileyin.",
  openGraph: {
    title: "Şifre sıfırlama · Berberimrandevu",
    description: "Kayıtlı e-postanıza sıfırlama bağlantısı gönderin.",
    locale: "tr_TR",
  },
};

export default async function ResetPage({
  searchParams,
}: {
  searchParams: Promise<{ email?: string; telefon?: string; rol?: string }>;
}) {
  const params = await searchParams;
  const audience = params.rol === "musteri" ? "musteri" : "salon";
  const initial = audience === "musteri" ? (params.telefon ?? "") : (params.email ?? "");
  return (
    <div className="hero-wash min-h-screen">
      <PublicHeader />
      <main className="mx-auto grid max-w-6xl items-center gap-10 px-5 py-8 lg:grid-cols-2">
        <AuthAside
          kicker="HESAP"
          title="Şifre hesabın kapısıdır."
          text={
            audience === "musteri"
              ? "Müşteri hesabı telefonla açılır. Sıfırlama için kayıtlı telefonu yazın."
              : "Bağlantı kayıtlı e-postaya gider. Gelen kutusu boşsa gereksiz klasörüne bakın."
          }
        />
        <PasswordResetPanel initialEmail={initial} audience={audience} />
      </main>
    </div>
  );
}
