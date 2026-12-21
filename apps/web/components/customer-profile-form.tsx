"use client";

import { formatTurkishMobile } from "@berber/shared";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { updateCustomerProfile } from "@/lib/customer-account";
import { LocationFields } from "./location-picker";
import { Button, Notice, inputClass } from "./ui";

export function CustomerProfileForm({
  name,
  phone,
  city,
  district,
}: {
  name: string;
  phone: string;
  city: string;
  district: string;
}) {
  const router = useRouter();
  const [nextName, setNextName] = useState(name);
  const [nextPhone, setNextPhone] = useState(formatTurkishMobile(phone) || phone);
  const [nextCity, setNextCity] = useState(city);
  const [nextDistrict, setNextDistrict] = useState(district);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function save() {
    setPending(true);
    setError(null);
    setInfo(null);
    try {
      await updateCustomerProfile({
        name: nextName,
        phone: nextPhone,
        city: nextCity,
        district: nextDistrict,
      });
      setInfo("Profil kaydedildi.");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Profil kaydedilemedi.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="mt-6 space-y-3 rounded-3xl border border-line bg-card p-4">
      <h2 className="font-serif text-2xl font-semibold">Profil</h2>
      {error ? <Notice>{error}</Notice> : null}
      {info ? <Notice tone="good">{info}</Notice> : null}
      <label className="block">
        <span className="mb-1.5 block text-sm font-medium">Ad soyad</span>
        <input className={inputClass} value={nextName} onChange={(event) => setNextName(event.target.value)} />
      </label>
      <label className="block">
        <span className="mb-1.5 block text-sm font-medium">Telefon</span>
        <input className={inputClass} value={nextPhone} onChange={(event) => setNextPhone(event.target.value)} inputMode="tel" />
      </label>
      <LocationFields
        city={nextCity}
        district={nextDistrict}
        extraPlaces={[{ city, district }]}
        onChange={(next) => {
          setNextCity(next.city);
          setNextDistrict(next.district);
        }}
      />
      <Button type="button" className="w-full" disabled={pending} onClick={() => void save()}>
        {pending ? "Kaydediliyor…" : "Kaydet"}
      </Button>
    </div>
  );
}
