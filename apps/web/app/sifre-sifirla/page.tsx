import { AuthLayout } from "@/components/auth-aside";
import { ResetForm } from "@/components/auth-forms";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Şifre sıfırlama",
  description: "Berberimrandevu salon paneli şifrenizi e-posta bağlantısıyla yenileyin.",
  openGraph: {
    title: "Şifre sıfırlama · Berberimrandevu",
    description: "Kayıtlı e-postanıza sıfırlama bağlantısı gönderin.",
    locale: "tr_TR",
  },
};

export default function ResetPage() {
  return (
    <AuthLayout
      kicker="HESAP"
      title="Şifre salonun kapısıdır."
      text="Bağlantı yalnızca kayıtlı e-postaya gider. Gelen kutusu boşsa gereksiz klasörüne bakın."
      image="/brand/detay.jpg"
      imageAlt="Deri üzerinde tarak ve çelik berber aletleri"
    >
      <ResetForm />
    </AuthLayout>
  );
}
