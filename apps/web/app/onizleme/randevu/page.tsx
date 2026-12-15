"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import type { BookAppointmentResult } from "@berber/shared";
import { resolveSalonImage } from "@berber/shared";
import { BookingWizard } from "@/components/booking-wizard";
import { sampleSalon } from "@/lib/sample";

export default function PreviewBookingPage() {
  return (
    <Suspense>
      <PreviewBooking />
    </Suspense>
  );
}

function PreviewBooking() {
  const sample = sampleSalon();
  const params = useSearchParams();
  const account =
    params.get("hesap") === "1"
      ? {
          name: params.get("ad") || "Ayşe Demir",
          phone: params.get("tel") || "05329998877",
          appointments: [
            {
              id: "gecmis",
              salonSlug: sample.salon.slug,
              salonName: sample.salon.name,
              serviceName: "Saç kesimi",
              staffName: "Emre Usta",
              startsAt: "2026-11-01T11:00:00.000Z",
              endsAt: "2026-11-01T11:30:00.000Z",
              customerName: params.get("ad") || "Ayşe Demir",
              managePath: null,
              preview: true,
              serviceId: "svc-sac",
              staffId: "st-emre",
              status: "done",
            },
          ],
        }
      : null;
  return (
    <main className="mx-auto min-h-screen w-full max-w-md px-4 pb-10">
      <p className="mt-3 rounded-2xl bg-warn-soft px-3 py-2 text-center text-xs text-gold">
        Örnek veri. Randevu bir salona kaydedilmez.
      </p>
      <BookingWizard
        {...sample}
        preview
        account={account}
        logoUrl={resolveSalonImage(undefined, sample.salon.logo_path)}
        onBook={async (input): Promise<BookAppointmentResult> => {
          const service = sample.services.find((item) => item.id === input.serviceId);
          const person = sample.staff.find((item) => item.id === input.staffId);
          return {
            id: "onizleme",
            starts_at: input.startsAt.toISOString(),
            ends_at: new Date(input.startsAt.getTime() + (service?.duration_minutes ?? 30) * 60_000).toISOString(),
            customer_name: input.customerName,
            service_name: service?.name ?? "Hizmet",
            staff_name: person?.name ?? "Berber",
            salon_name: sample.salon.name,
            manage_token: "ornek-yonetim-baglantisi",
          };
        }}
      />
      <footer className="mt-10 flex flex-wrap items-center gap-3 border-t border-line pt-4 text-xs text-muted">
        <span className="font-serif text-sm text-ink">Berberimrandevu</span>
        <Link href="/gizlilik">Gizlilik</Link>
        <Link href="/hesap-sil">Hesap silme</Link>
        <Link href="/kvkk">KVKK</Link>
        <Link href="/kosullar">Koşullar</Link>
      </footer>
    </main>
  );
}
