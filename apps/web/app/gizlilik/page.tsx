import Link from "next/link";
import { PublicHeader } from "@/components/public-header";
import { operator } from "@/lib/operator";

const contact = "atekeli07@gmail.com";

export const metadata = { title: "Gizlilik politikası" };

export default function PrivacyPage() {
  const info = operator();
  return (
    <div>
      <PublicHeader />
      <main className="mx-auto max-w-2xl space-y-4 px-5 py-8 text-sm leading-6">
        <h1 className="font-serif text-4xl">Gizlilik politikası</h1>
        <p>
          Berberimrandevu, berber ve erkek kuaförü salonları için randevu aracıdır. Bu metin uygulamayı ve web sitesini kapsar.
        </p>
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

        <h2 className="font-serif text-2xl">Salon sahibi hesabı</h2>
        <p>
          Salon sahibi e-posta ve şifreyle hesap açar. Şifre Supabase Auth üzerinde saklanır; uygulama şifreyi düz metin tutmaz. Salon kaydında ad,
          telefon, adres, ilçe, şehir, tanıtım, çalışma saati özeti, harita bağlantısı ve Instagram adı bulunabilir. Davet edilen personel de e-posta
          ve şifreyle giriş yapar ve yalnızca kendi takvimini görür.
        </p>

        <h2 className="font-serif text-2xl">Müşteri hesabı</h2>
        <p>
          Müşteri ad, cep telefonu ve şifreyle hesap açar. Giriş için telefona bağlı bir e-posta adresi oluşturulur
          (05xxxxxxxxx@musteri.berberimrandevu.app). Bu adres ekranda gösterilmez. Şifre düz metin tutulmaz. Müşteri, salonun davet kodunu yazarak o
          salona bağlanır.
        </p>
        <p>
          Web sitesinden hesap açmadan da randevu yazılabilir. O kayıtta ad, cep telefonu, KVKK onay zamanı ve onay sürümü tutulur. Bu kayıt bir
          müşteri hesabına bağlanmaz.
        </p>

        <h2 className="font-serif text-2xl">Randevu</h2>
        <p>
          Randevuda hizmet, berber, başlangıç ve bitiş saati ile durum tutulur. Kaydı ilgili salon sahibi ve o randevunun personeli görür. Hesabı olan
          müşteri kendi randevularını görür.
        </p>

        <h2 className="font-serif text-2xl">Bildirim</h2>
        <p>
          İzin veren müşterinin cihazından Expo bildirim anahtarı alınır ve hatırlatma için saklanır. Randevudan yaklaşık bir gün önce ve bir saat
          önce uygulama bildirimi gider. Bildirimde salon ve hizmet adı bulunur. Gönderim Expo’nun bildirim hizmeti üzerinden yapılır. SMS, WhatsApp
          veya e-posta gönderilmez. İzin verilmezse anahtar kaydedilmez ve randevu akışı sürer.
        </p>

        <h2 className="font-serif text-2xl">Takvim izni</h2>
        <p>
          Takvim izni yalnızca müşterinin seçtiği randevuyu kendi cihazının takvimine eklemek için istenir. Mevcut takvim kayıtları sunucuya
          gönderilmez.
        </p>

        <h2 className="font-serif text-2xl">Fotoğraf arşivi</h2>
        <p>
          Fotoğraf arşivi izni, salon sahibinin logo ve kapak görseli seçmesi içindir. Yalnızca seçilen görsel yüklenir. Kamera ve mikrofon
          kullanılmaz. Yüklenen görsel, Supabase Storage üzerinde herkese açık bir kovada durur.
        </p>

        <h2 className="font-serif text-2xl">Davet kodu</h2>
        <p>
          Her salonun altı karakterlik bir davet kodu vardır. Müşteri bu kodla salona katılır. Kod salona aittir; müşterinin kimliği değildir.
        </p>

        <h2 className="font-serif text-2xl">Nerede tutulur</h2>
        <p>
          Hesap, randevu, bildirim anahtarı ve salon görselleri Supabase üzerinde, Avrupa Birliği’nde (İrlanda) tutulur. Web sitesi Vercel üzerinde
          yayınlanır. Veriler reklam için satılmaz.
        </p>

        <h2 className="font-serif text-2xl">Saklama ve silme</h2>
        <p>
          Veriler hesap durduğu sürece saklanır. Müşteri hesabını silince adı ve telefonu kalkar; salondaki randevu saati kalır ve ad “Silinmiş
          müşteri” olur. Salon sahibi hesabını silince salon, ekip, hizmetler, görseller, o salonun randevuları ve ödeme kayıtları silinir. Ayrıntı{" "}
          <Link href="/hesap-sil" className="font-semibold underline">
            hesap silme
          </Link>{" "}
          sayfasındadır. Yasal bir saklama yükümlülüğü doğarsa ilgili kayıt o süre boyunca tutulabilir.
        </p>

        <h2 className="font-serif text-2xl">KVKK hakları</h2>
        <p>
          KVKK m.11 kapsamındaki erişim, düzeltme, silme, işlemenin sınırlanması ve itiraz haklarınız için {contact} adresine yazabilirsiniz. Aydınlatma
          metni <Link href="/kvkk" className="font-semibold underline">/kvkk</Link> adresindedir.
        </p>
      </main>
    </div>
  );
}
