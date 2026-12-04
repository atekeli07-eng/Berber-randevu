"use client";

import { SalonForm } from "@/components/salon-form";
import { ThemeBar } from "@/components/theme-toggle";
import { sampleSalon } from "@/lib/sample";

export default function PreviewSalonPage() {
  const sample = sampleSalon();
  return (
    <main className="mx-auto max-w-3xl px-4 py-8">
      <ThemeBar />
      <p className="mb-4 rounded-2xl bg-warn-soft px-3 py-2 text-sm text-gold">
        Örnek form. Kayıt ve görsel yükleme Supabase olmadan tamamlanmaz.
      </p>
      <SalonForm salon={sample.salon} />
    </main>
  );
}