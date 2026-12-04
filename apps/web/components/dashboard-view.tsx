import { APPOINTMENT_STATUS_LABEL, formatSlotTime, type AppointmentStatus } from "@berber/shared";
import Link from "next/link";
import { CopyLink } from "./copy-link";
import { Card } from "./ui";

export type DashItem = {
  id: string;
  customerName: string;
  startsAt: string;
  status: AppointmentStatus;
  staffName: string;
  serviceName: string;
};

export function DashboardView({
  salonName,
  city,
  logoUrl,
  bookingPath,
  todayLabel,
  bookedToday,
  doneToday,
  staffCount,
  serviceCount,
  upcoming,
  timeZone,
}: {
  salonName: string;
  city: string | null;
  logoUrl?: string | null;
  bookingPath: string;
  todayLabel: string;
  bookedToday: number;
  doneToday: number;
  staffCount: number;
  serviceCount: number;
  upcoming: DashItem[];
  timeZone: string;
}) {
  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        {logoUrl ? (
          <img src={logoUrl} alt="" className="h-16 w-16 rounded-2xl object-cover shadow-[0_12px_28px_-18px_rgba(36,28,23,0.7)] ring-1 ring-ink/10" />
        ) : null}
        <div>
          <p className="text-[11px] font-semibold tracking-[0.22em] text-gold">{todayLabel}</p>
          <h1 className="mt-2 font-serif text-4xl leading-[0.95] md:text-5xl">{salonName}</h1>
          {city ? <p className="mt-2 text-sm text-muted">{city}</p> : null}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Bugün bekleyen" value={bookedToday} />
        <Stat label="Bugün biten" value={doneToday} />
        <Stat label="Ekip" value={staffCount} />
        <Stat label="Hizmet" value={serviceCount} />
      </div>

      <Card>
          <h2 className="font-serif text-[1.7rem]">Müşteri bağlantısı</h2>
        <p className="mt-1 mb-4 text-sm text-muted">Hesap açmadan randevu alırlar. Bağlantıyı dilediğiniz yerde paylaşın.</p>
        <CopyLink path={bookingPath} />
      </Card>

      <Card>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-serif text-[1.7rem]">Sıradaki randevular</h2>
          <Link href="/panel/randevular" className="text-sm font-semibold text-clay">
            Günü aç
          </Link>
        </div>
        {upcoming.length === 0 ? (
          <p className="text-sm text-muted">Bugün için bekleyen randevu yok.</p>
        ) : (
          <ul className="divide-y divide-line">
            {upcoming.map((item) => (
              <li key={item.id} className="flex items-center justify-between gap-3 py-4">
                <div>
                  <p className="font-semibold">
                    {formatSlotTime(new Date(item.startsAt), timeZone)} · {item.customerName}
                  </p>
                  <p className="text-sm text-muted">
                    {item.staffName} · {item.serviceName}
                  </p>
                </div>
                <span className="text-xs font-semibold text-gold">{APPOINTMENT_STATUS_LABEL[item.status]}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-[1.4rem] border border-line bg-card px-4 py-5 shadow-[0_16px_36px_-28px_rgba(36,28,23,0.45)]">
      <p className="font-serif text-4xl leading-none">{value}</p>
      <p className="mt-2 text-xs text-muted">{label}</p>
    </div>
  );
}
