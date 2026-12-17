import { formatTry } from "@berber/shared";
import { PublicHeader } from "@/components/public-header";
import { loadPublicPlan } from "@/lib/billing";
import { operator } from "@/lib/operator";

export const dynamic = "force-dynamic";

export default async function TermsPage() {
  const info = operator();
  const plan = await loadPublicPlan();
  const price = plan && plan.monthlyPriceKurus > 0 ? formatTry(plan.monthlyPriceKurus) : "panelde ilan edilen tutar";
  const trial = plan ? `${plan.trialDays} gün` : "tanımlanan süre";
  return (
    <div>
      <PublicHeader />
      <main className="mx-auto max-w-2xl space-y-4 px-5 py-8 text-sm leading-6">
        <h1 className="font-serif text-4xl">Kullanım koşulları</h1>
        {info.ready ? (
          <p>
            Berberimrandevu, {info.companyName} tarafından sunulan bir salon randevu aracıdır. İletişim: {info.contactEmail}. Adres: {info.address}.
          </p>
        ) : (
          <p className="rounded-2xl bg-warn-soft px-3 py-2 text-gold">
            Şirket bilgisi henüz yok. Vercel ortam değişkenlerinden okunur: {info.missing.join(", ")}.
          </p>
        )}
        <h2 className="font-serif text-2xl">Hesaplar</h2>
        <p>
          Salon sahibi ve davet edilen personel e-posta ile giriş yapar. Müşteri ad, telefon ve şifreyle hesap açar; isteyen, salonun web
          bağlantısından hesap açmadan da randevu yazar. Müşteri hesabını uygulamada Hesap ekranından, salon sahibinin hesabını Ayarlar ekranından
          veya web panelinden silebilirsiniz. Adımlar{" "}
          <a className="font-semibold underline" href="/hesap-sil">
            hesap silme
          </a>{" "}
          sayfasındadır.
        </p>
        <h2 className="font-serif text-2xl">Randevu</h2>
        <p>
          Müsait saatler çalışma düzenine ve mevcut kayıtlara göre hesaplanır. İptal, salonun belirlediği süreden önce ve size verilen bağlantıyla
          yapılabilir. Geç iptal için salona başvurun.
        </p>
        <h2 className="font-serif text-2xl">Abonelik</h2>
        <p>
          Yeni salon {trial} ücretsiz deneme ile açılır. Deneme bitince online randevu, aylık {price} tutarındaki ücretin havale veya EFT ile
          ödenmesine bağlıdır. Ödeme yapılmazsa veya salon askıya alınırsa yeni randevu alınamaz. Daha önce yazılmış randevular silinmez. Hesabınızı
          panelden istediğiniz zaman silebilirsiniz. Kartlı otomatik çekim bu sürümde yoktur.
        </p>
        <h2 className="font-serif text-2xl">Sorumluluk</h2>
        <p>
          Hizmetin içeriğinden ve randevuya gelinmemesinden salon sorumludur. Hatırlatma, izin veren müşteriye uygulama bildirimi olarak gider. SMS,
          WhatsApp veya e-posta gönderilmez.
        </p>
      </main>
    </div>
  );
}
