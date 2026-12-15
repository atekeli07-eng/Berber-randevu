const HOUR_MS = 60 * 60 * 1000;

export type ReminderKind = "day" | "hour";

/**
 * Hatırlatma penceresi. Günlük iş, randevudan 24 saat önce açılır ve
 * 2 saat kala kapanır. Saatlik iş, 1 saat önce açılır ve randevu başlayınca kapanır.
 * Gönderilmiş olan bir daha seçilmez. Geçmiş randevuya hatırlatma yoktur.
 */
export function dueReminders(input: {
  now: Date;
  startsAt: Date;
  sentDay: boolean;
  sentHour: boolean;
}): ReminderKind[] {
  const remaining = input.startsAt.getTime() - input.now.getTime();
  if (remaining <= 0) return [];
  const due: ReminderKind[] = [];
  if (!input.sentDay && remaining <= 24 * HOUR_MS && remaining > 2 * HOUR_MS) due.push("day");
  if (!input.sentHour && remaining <= 1 * HOUR_MS) due.push("hour");
  return due;
}

export type CalendarEvent = {
  uid: string;
  title: string;
  description?: string | null;
  location?: string | null;
  startsAt: Date;
  endsAt: Date;
};

function icsStamp(date: Date): string {
  return date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

function icsText(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;");
}

/** Takvime eklemek için tek etkinlikli .ics metni. */
export function buildIcs(event: CalendarEvent): string {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Berberimrandevu//Randevu//TR",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:${icsText(event.uid)}`,
    `DTSTAMP:${icsStamp(new Date())}`,
    `DTSTART:${icsStamp(event.startsAt)}`,
    `DTEND:${icsStamp(event.endsAt)}`,
    `SUMMARY:${icsText(event.title)}`,
  ];
  if (event.description) lines.push(`DESCRIPTION:${icsText(event.description)}`);
  if (event.location) lines.push(`LOCATION:${icsText(event.location)}`);
  lines.push("END:VEVENT", "END:VCALENDAR");
  return `${lines.join("\r\n")}\r\n`;
}

export type RebookTarget = {
  serviceId: string;
  staffId: string;
  /** Tarih adımı. Hizmet ve çalışan doldurulmuş kabul edilir. */
  step: 2;
};

export function rebookTarget(input: { serviceId: string; staffId: string }): RebookTarget {
  return { serviceId: input.serviceId, staffId: input.staffId, step: 2 };
}

export function rebookPath(salonSlug: string, target: RebookTarget): string {
  return `/s/${salonSlug}?hizmet=${encodeURIComponent(target.serviceId)}&calisan=${encodeURIComponent(target.staffId)}`;
}

export type SummaryAppointment = {
  startsAt: string;
  endsAt: string;
  status: string;
  customerName: string;
  serviceName: string;
};

export type DaySummary = {
  bookedCount: number;
  next: { customerName: string; serviceName: string; startsAt: string } | null;
  freeSlots: number;
};

/** Bugünün özeti: bekleyen sayı, sıradaki müşteri ve kalan boş başlangıç. */
export function daySummary(input: {
  now: Date;
  appointments: SummaryAppointment[];
  freeSlots: number;
}): DaySummary {
  const booked = input.appointments
    .filter((item) => item.status === "booked" && new Date(item.endsAt).getTime() > input.now.getTime())
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const next = booked[0];
  return {
    bookedCount: input.appointments.filter((item) => item.status === "booked").length,
    next: next
      ? { customerName: next.customerName, serviceName: next.serviceName, startsAt: next.startsAt }
      : null,
    freeSlots: Math.max(0, input.freeSlots),
  };
}

export function whatsAppHref(phone: string): string | null {
  const digits = phone.replace(/\D/g, "");
  const national = digits.startsWith("90") && digits.length === 12 ? digits : digits.startsWith("0") && digits.length === 11 ? `90${digits.slice(1)}` : null;
  if (!national) return null;
  return `https://wa.me/${national}`;
}

export function directionsHref(input: { mapsUrl?: string | null; address?: string | null }): string | null {
  const maps = input.mapsUrl?.trim();
  if (maps) return maps;
  const address = input.address?.trim();
  if (!address) return null;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
}
