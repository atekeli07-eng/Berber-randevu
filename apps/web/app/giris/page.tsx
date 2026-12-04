import { AuthLayout } from "@/components/auth-aside";
import { LoginForm } from "@/components/auth-forms";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Giriş",
  description: "Berberimrandevu salon paneline girin. Bugünün randevularını, ekibi ve hizmetleri yönetin.",
  openGraph: {
    title: "Giriş · Berberimrandevu",
    description: "Salon panelinize e-posta ve şifre ile girin.",
    locale: "tr_TR",
  },
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ yapilandirma?: string }>;
}) {
  const params = await searchParams;
  return (
    <AuthLayout
      kicker="SALON SAHİBİ"
      title="Günün listesi burada."
      text="Müşteri linkten yazar. Siz randevuyu görür, arar, tamamlar veya iptal edersiniz."
      image="/brand/salon.jpg"
      imageAlt="Koyu ahşap dolaplar, pirinç ışık ve deri koltuklu salon"
    >
      <LoginForm missingConfig={params.yapilandirma === "1"} />
    </AuthLayout>
  );
}
