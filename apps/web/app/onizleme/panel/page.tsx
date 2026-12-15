"use client";

import { AppointmentsBoard } from "@/components/appointments-board";
import { DashboardView } from "@/components/dashboard-view";
import { daySummary, formatDayHeading, formatSalonAddress, getAvailableSlots, resolveSalonImage } from "@berber/shared";
import { ThemeBar } from "@/components/theme-toggle";
import { sampleSalon } from "@/lib/sample";

export default function PreviewPanelPage() {
  const sample = sampleSalon();
  const booked = sample.appointments.filter((item) => item.status === "booked");
  return (
    <main className="mx-auto max-w-5xl space-y-8 px-4 py-6">
      <ThemeBar />
      <p className="rounded-2xl bg-warn-soft px-3 py-2 text-sm text-gold">
        Örnek veri. Düğmeler salona yazmaz; gün görünümünü ve akışı göstermek içindir.
      </p>
      <DashboardView
        salonName={sample.salon.name}
        city={formatSalonAddress(sample.salon)}
        logoUrl={resolveSalonImage(undefined, sample.salon.logo_path)}
        bookingPath="/onizleme/randevu"
        todayLabel={formatDayHeading(sample.today, sample.salon.timezone)}
        bookedToday={booked.length}
        doneToday={sample.appointments.filter((item) => item.status === "done").length}
        staffCount={sample.staff.length}
        serviceCount={sample.services.length}
        upcoming={booked.map((item) => ({
          id: item.id,
          customerName: item.customerName,
          startsAt: item.startsAt,
          status: item.status,
          staffName: item.staffName,
          serviceName: item.serviceName,
        }))}
        timeZone={sample.salon.timezone}
        summary={daySummary({
          now: new Date(),
          freeSlots: sample.staff.reduce((sum, person) => {
            return (
              sum +
              getAvailableSlots({
                date: sample.today,
                timeZone: sample.salon.timezone,
                durationMinutes: 30,
                workingHours: sample.workingHours
                  .filter((row) => row.staff_id === person.id)
                  .map((row) => ({ dayOfWeek: row.day_of_week, startMinute: row.start_minute, endMinute: row.end_minute })),
                dayOff: sample.daysOff.some((row) => row.staff_id === person.id && row.off_date === sample.today),
                busy: sample.busy
                  .filter((row) => row.staff_id === person.id)
                  .map((row) => ({ startsAt: new Date(row.starts_at), endsAt: new Date(row.ends_at) })),
              }).length
            );
          }, 0),
          appointments: sample.appointments.map((item) => ({
            startsAt: item.startsAt,
            endsAt: item.endsAt,
            status: item.status,
            customerName: item.customerName,
            serviceName: item.serviceName,
          })),
        })}
      />
      <AppointmentsBoard
        salon={sample.salon}
        staff={sample.staff}
        services={sample.services}
        workingHours={sample.workingHours}
        daysOff={sample.daysOff}
        appointments={sample.appointments}
        date={sample.today}
        preview
      />
    </main>
  );
}
