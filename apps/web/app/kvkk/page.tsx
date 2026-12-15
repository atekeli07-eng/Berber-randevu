import { KVKK_CONSENT_VERSION } from "@berber/shared";
import Link from "next/link";
import { PublicHeader } from "@/components/public-header";
import { operator } from "@/lib/operator";

const contact = "atekeli07@gmail.com";

export default function KvkkPage() {
  const info = operator();
  return (
    <div>
      <PublicHeader />
      <main className="mx-auto max-w-2xl space-y-4 px-5 py-8 text-sm leading-6">
        <p className="text-xs font-semibold tracking-[0.16em] text-gold">SÜRÜM {KVKK_CONSENT_VERSION}</p>
        <h1 className="font-serif text-4xl">KVKK aydınlatma metni</h1>
        <p>Bu metin Berberimrandevu uygulaması ve web sitesi için hazırlanmıştır.</p>
        {info.companyName && info.address ? (
          <p>
            Veri sorumlusu: {info.companyName}. Adres: {info.address}. İletişim:{" "}
            <a className="underline" href={`mailto:${contact}`}>
              {contact}
            </a>
          </p>
        ) : (
          <>
            <p>
              İletişim:{" "}
              <a className="underline" href={`mailto:${contact}`}>
                {contact}
              </a>
            </p>
            <p className="rounded-2xl bg-warn-soft px-3 py-2 text-gold">
              Şirket unvanı veya adres henüz yok. Vercel ortam değişkenlerinden okunur: NEXT_PUBLIC_COMPANY_NAME, NEXT_PUBLIC_COMPANY_ADDRESS.
            </p>
          </>
        )}
        <h2 className="font-serif text-2xl">Hangi veriler işlenir?</h2>
        <p>
          Salon sahibi hesabında e-posta ve şifre, personel hesabında e-posta ve şifre bulunur. Müşteri hesabında ad, cep telefonu ve şifre bulunur;
          giriş için telefona bağlı bir e-posta adresi oluşturulur ve ekranda gösterilmez. Randevuda hizmet, berber, saat ve durum tutulur. Web’den
          hesap açmadan yazılan randevuda ad, telefon ve onay kaydı tutulur. İzin veren müşteride Expo bildirim anahtarı saklanır. Salon sahibi logo
          veya kapak seçerse seçilen görsel saklanır. Her salonun bir davet kodu vardır. Şifre düz metin olarak saklanmaz.
        </p>
        <h2 className="font-serif text-2xl">Amaç ve hukuki sebep</h2>
        <p>
          Veriler hesabın açılması, randevunun yazılması, çakışmanın önlenmesi ve salonun hizmeti sunması için işlenir. Hatırlatma, izin veren
          müşteriye uygulama bildirimi olarak gider. SMS, WhatsApp veya e-posta ile bilgilendirme yapılmaz. Hukuki sebep, KVKK m.5/2-c (sözleşmenin
          kurulması veya ifası) ve açık rızanızdır. Takvim izni yalnızca seçilen randevuyu cihazınıza eklemek içindir; takvim içeriği sunucuya
          aktarılmaz.
        </p>
        <h2 className="font-serif text-2xl">Aktarım ve süre</h2>
        <p>
          Veriler Supabase üzerinde, Avrupa Birliği’nde (İrlanda) tutulur. Web sitesi Vercel üzerinde yayınlanır. Bildirim, Expo’nun bildirim hizmetine
          iletilir. Randevuyu ilgili salon sahibi ve o randevunun personeli görür. Kayıt, hesap durduğu sürece veya silme talebiniz sonuçlanana kadar
          tutulur. Yasal bir saklama yükümlülüğü doğarsa ilgili kayıt o süre boyunca kalabilir.
        </p>
        <h2 className="font-serif text-2xl">Haklarınız</h2>
        <p>
          KVKK m.11 kapsamındaki haklarınız için {contact} adresine yazabilirsiniz. Müşteri, uygulamada Hesap ekranından Hesabımı sil ile hesabını
          siler. Salon sahibi, Ayarlar ekranından Hesabı sil ile salonu siler. Ayrıntı{" "}
          <Link href="/hesap-sil" className="font-semibold underline">
            hesap silme
          </Link>{" "}
          sayfasındadır. Salon paneli, bir telefona bağlı randevu kaydını o salon için anonimleştirir.
        </p>
      </main>
    </div>
  );
}
