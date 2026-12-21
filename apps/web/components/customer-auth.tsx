"use client";

import { normalizeReferralCode, resolveSalonImage, type Salon } from "@berber/shared";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { lookupReferral, registerAndSignIn, signInCustomer, type ReferralSalon } from "@/lib/customer-account";
import { LocationFields } from "./location-picker";
import { Button, Notice, inputClass } from "./ui";

export function CustomerAuth({
  mode,
  initialCode = "",
  previewSalon = null,
}: {
  mode: "kayit" | "giris";
  initialCode?: string;
  /** Örnek ekran. Ağ çağrısı yapmaz. */
  previewSalon?: Pick<Salon, "name" | "slug" | "description" | "logo_path" | "referral_code"> | null;
}) {
  const router = useRouter();
  const [code, setCode] = useState(initialCode.toUpperCase());
  const [salon, setSalon] = useState<ReferralSalon | null>(
    previewSalon?.referral_code
      ? {
          name: previewSalon.name,
          slug: previewSalon.slug,
          logo_path: previewSalon.logo_path,
          updated_at: null,
          description: previewSalon.description,
          referral_code: previewSalon.referral_code,
        }
      : null,
  );
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [city, setCity] = useState("");
  const [district, setDistrict] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (previewSalon) return;
    if (normalizeReferralCode(initialCode)) void verify(initialCode);
    // Bağlantıdaki kod bir kez doğrulanır.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialCode, previewSalon]);

  async function verify(value = code) {
    const clean = normalizeReferralCode(value);
    if (!previewSalon) setSalon(null);
    if (!clean) {
      setError("Kod 6 karakter olmalı. 0, O, 1 ve I kullanılmaz.");
      return;
    }
    if (previewSalon) {
      if (clean === previewSalon.referral_code) {
        setCode(clean);
        setSalon({
          name: previewSalon.name,
          slug: previewSalon.slug,
          logo_path: previewSalon.logo_path,
          updated_at: null,
          description: previewSalon.description,
          referral_code: clean,
        });
        setError(null);
      } else {
        setSalon(null);
        setError("Bu koda ait salon yok.");
      }
      return;
    }
    setPending(true);
    setError(null);
    try {
      const found = await lookupReferral(clean);
      if (!found) {
        setError("Bu koda ait salon yok.");
        return;
      }
      setCode(found.referral_code);
      setSalon(found);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Kod doğrulanamadı.");
    } finally {
      setPending(false);
    }
  }

  async function submit() {
    if (mode === "kayit" && !salon) return;
    setPending(true);
    setError(null);
    try {
      if (previewSalon) {
        const params = new URLSearchParams({ hesap: "1", ad: name || "Ayşe Demir", tel: phone || "05329998877" });
        router.push(`/onizleme/randevu?${params.toString()}`);
        return;
      }
      if (mode === "kayit") {
        const joined = await registerAndSignIn({ name, phone, password, code: salon!.referral_code, city, district });
        router.push(`/s/${joined.slug}`);
        router.refresh();
        return;
      }
      const slug = await signInCustomer(phone, password, code);
      router.push(slug ? `/s/${slug}` : "/musteri");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "İşlem tamamlanamadı.");
      setPending(false);
    }
  }

  const logo = salon ? resolveSalonImage(process.env.NEXT_PUBLIC_SUPABASE_URL, salon.logo_path, salon.updated_at) : null;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-serif text-4xl font-semibold">{mode === "kayit" ? "Randevu almak istiyorum" : "Müşteri girişi"}</h1>
        <p className="mt-2 text-sm text-muted">
          {mode === "kayit"
            ? "Salonun 6 haneli kodunu girin. Kod doğruysa salonun adı görünür."
            : "Telefon ve kayıtta belirlediğiniz şifre. Aynı hesap uygulamada da açılır."}
        </p>
      </div>
      {error ? <Notice>{error}</Notice> : null}
      <label className="block">
        <span className="mb-1.5 block text-sm font-medium">Davet kodu</span>
        <input
          className={`${inputClass} font-mono tracking-[0.2em]`}
          value={code}
          autoCapitalize="characters"
          onChange={(event) => {
            setCode(event.target.value.toUpperCase());
            if (!previewSalon) setSalon(null);
          }}
        />
      </label>
      <Button type="button" variant="ghost" className="w-full" disabled={pending} onClick={() => void verify()}>
        {pending && !salon ? "Bakılıyor…" : "Kodu doğrula"}
      </Button>
      {salon ? (
        <div className="rounded-3xl border border-line bg-card px-4 py-5 text-center">
          <div className="mx-auto flex h-20 w-20 items-center justify-center overflow-hidden rounded-full bg-[#020203]">
            {logo ? (
              <img src={logo} alt="" className="h-full w-full object-cover" />
            ) : (
              <span className="font-serif text-3xl text-metal">{salon.name.slice(0, 1)}</span>
            )}
          </div>
          <p className="mt-3 text-xl font-semibold text-metal">{salon.name}</p>
          {salon.description ? <p className="mt-1 text-xs tracking-[0.16em] text-muted">{salon.description.toLocaleUpperCase("tr")}</p> : null}
        </div>
      ) : null}
      {mode === "giris" || salon ? (
        <div className="space-y-4">
          {mode === "kayit" ? (
            <label className="block">
              <span className="mb-1.5 block text-sm font-medium">Ad Soyad</span>
              <input className={inputClass} value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" />
            </label>
          ) : null}
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium">Telefon</span>
            <input className={inputClass} value={phone} onChange={(event) => setPhone(event.target.value)} inputMode="tel" autoComplete="tel" />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium">Şifre</span>
            <input
              className={inputClass}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              type="password"
              autoComplete={mode === "kayit" ? "new-password" : "current-password"}
            />
            {mode === "kayit" ? <span className="mt-1 block text-xs text-muted">En az 8 karakter. Aynı hesap uygulamada da açılır.</span> : null}
          </label>
          {mode === "kayit" ? (
            <LocationFields
              city={city}
              district={district}
              onChange={(next) => {
                setCity(next.city);
                setDistrict(next.district);
              }}
            />
          ) : null}
          <Button type="button" className="w-full" disabled={pending} onClick={() => void submit()}>
            {pending ? "Kaydediliyor…" : mode === "kayit" ? "Kayıt ol ve randevuya geç" : "Giriş yap"}
          </Button>
        </div>
      ) : null}
      {mode === "giris" ? (
        <p className="text-center text-sm">
          <Link
            className="font-semibold text-ink underline"
            href={phone.trim() ? `/sifre-sifirla?rol=musteri&telefon=${encodeURIComponent(phone.trim())}` : "/sifre-sifirla?rol=musteri"}
          >
            Şifremi unuttum
          </Link>
        </p>
      ) : null}
      <p className="text-center text-sm">
        {mode === "kayit" ? (
          <Link className="font-semibold text-metal" href={`/musteri/giris${code ? `?kod=${code}` : ""}`}>
            Hesabım var, giriş yap
          </Link>
        ) : (
          <Link className="font-semibold text-metal" href={`/musteri/kayit${code ? `?kod=${code}` : ""}`}>
            Kodum var, kayıt ol
          </Link>
        )}
      </p>
    </div>
  );
}
