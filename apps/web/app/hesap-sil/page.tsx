import Link from "next/link";
import { PublicHeader } from "@/components/public-header";

const contact = "atekeli07@gmail.com";

export const metadata = { title: "Hesap silme" };

export default function DeleteAccountPage() {
  return (
    <div>
      <PublicHeader />
      <main className="mx-auto max-w-2xl space-y-4 px-5 py-8 text-sm leading-6">
        <h1 className="font-serif text-4xl">Hesap silme</h1>
        <p>
          Berberimrandevu hesabı uygulamadan silinebilir. İşlem geri alınmaz. Silme düğmesi görünmüyorsa veya hesap uygulamadaki hesaba bağlı değilse{" "}
          <a className="underline" href={`mailto:${contact}`}>
            {contact}
          </a>{" "}
          adresine yazın.
        </p>

        <h2 className="font-serif text-2xl">Müşteri</h2>
        <p>Uygulamada müşteri olarak giriş yapın. Hesap ekranını açın. Telefon numaranızı başında 0 ile yazın. Hesabımı sil düğmesine basın.</p>
        <p>Bu adım şunları siler:</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>Ad, telefon ve müşteri kaydı</li>
          <li>Şifre ve giriş hesabı</li>
          <li>Salonlara bağlar</li>
          <li>Expo bildirim anahtarı</li>
        </ul>
        <p>Şunlar kalır:</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>Salondaki randevu satırı. Saat, hizmet, berber ve durum durur. Ad “Silinmiş müşteri” olur, telefon kalkar.</li>
          <li>Randevu notu bu adımda ayrıca silinmez.</li>
          <li>Hesaba hiç bağlanmamış web randevusu. Orada ad ve telefon durur.</li>
          <li>Salonun kendi kaydı ve başka müşteriler.</li>
        </ul>

        <h2 className="font-serif text-2xl">Salon sahibi</h2>
        <p>
          Uygulamada salon sahibi olarak giriş yapın. Ayarlar ekranında Hesabı sil bölümünü açın. Salon adını aynen yazın. Hesabı ve salonu sil
          düğmesine basın. Web panelindeki Salon sayfasında da aynı düğme vardır.
        </p>
        <p>Bu adım şunları siler:</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>Salon, davet kodu, tanıtım ve adres</li>
          <li>Ekip kayıtları, çalışma saatleri ve personel davetleri</li>
          <li>Hizmetler</li>
          <li>O salonun bütün randevuları</li>
          <li>Logo ve kapak görselleri</li>
          <li>O salona ait ödeme kayıtları</li>
          <li>Salon sahibinin e-posta hesabı ve şifresi</li>
          <li>Müşterilerin bu salona bağları</li>
        </ul>
        <p>Şunlar kalır:</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>Müşteri hesapları. Ad, telefon ve şifre durur. Başka salonlardaki randevuları da durur.</li>
          <li>Personelin kendi giriş hesabı. Bu salona erişimi kalmaz.</li>
          <li>Başka salonlar.</li>
        </ul>
        <p>Personel kendi giriş hesabını uygulamadan silemez. Silinmesini istiyorsa aşağıdaki adrese yazsın.</p>

        <h2 className="font-serif text-2xl">E-posta ile silme</h2>
        <p>
          <a className="underline" href={`mailto:${contact}?subject=Hesap%20silme`}>
            {contact}
          </a>{" "}
          adresine, hesap türünü (müşteri, salon sahibi veya personel), salonun adını ve girişte kullandığınız telefonu veya e-postayı yazın. Hesaba
          bağlanmamış web randevusunun da silinmesini istiyorsanız telefon numarasını ekleyin. Talep, hesabın size ait olduğu anlaşılınca işlenir.
        </p>
        <p>
          Gizlilik metni <Link href="/gizlilik" className="font-semibold underline">/gizlilik</Link> adresindedir.
        </p>
      </main>
    </div>
  );
}
