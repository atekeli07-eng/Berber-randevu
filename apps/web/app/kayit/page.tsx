import { AuthLayout } from "@/components/auth-aside";
import { SignupForm } from "@/components/auth-forms";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "1 ay ücretsiz dene",
  description: "Berber salonunuz için randevu sayfasını 30 gün ücretsiz açın. Kart gerekmez. Müşteri hesap açmadan saat seçer.",
  openGraph: {
    title: "1 ay ücretsiz dene · Berberimrandevu",
    description: "Salonunuzu kaydedin. Kart istenmez.",
    locale: "tr_TR",
  },
};

export default function SignupPage() {
  return (
    <AuthLayout
      kicker="YENİ SALON"
      title="Link bu akşam hazır olsun."
      text="Hizmeti, süreyi ve berberi yazın. Müşteri kalan saati kendisi seçsin. Deneme bitince karttan çekim olmaz."
      image="/brand/koltuk.jpg"
      imageAlt="Sıcak ışıkta deri berber koltuğu ve koyu ahşap"
    >
      <SignupForm />
    </AuthLayout>
  );
}
