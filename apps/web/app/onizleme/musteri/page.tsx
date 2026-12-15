"use client";

import { CustomerAuth } from "@/components/customer-auth";
import { ThemeBar } from "@/components/theme-toggle";
import { sampleSalon } from "@/lib/sample";

export default function PreviewCustomerPage() {
  const sample = sampleSalon();
  return (
    <main className="mx-auto min-h-screen w-full max-w-md px-4 py-6">
      <ThemeBar />
      <p className="mb-4 rounded-2xl bg-warn-soft px-3 py-2 text-center text-xs text-gold">
        Örnek kayıt. Supabase’e yazılmaz. Kod {sample.salon.referral_code} bu salonu açar.
      </p>
      <CustomerAuth mode="kayit" initialCode={sample.salon.referral_code ?? ""} previewSalon={sample.salon} />
    </main>
  );
}
