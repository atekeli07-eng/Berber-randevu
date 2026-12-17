import { calendarDateInZone, dayBounds, daySummary, formatDayHeading, formatSalonAddress, getAvailableSlots, resolveSalonImage } from "@berber/shared";
import { DashboardView, type DashItem } from "@/components/dashboard-view";
import { toAgendaItem } from "@/lib/agenda";
import { getAccessContext } from "@/lib/owner";

export const dynamic = "force-dynamic";

export default async function PanelHome() {
  const { supabase, salon, role, staffId } = await getAccessContext();
  const today = calendarDateInZone(new Date(), salon.timezone);
  const bounds = dayBounds(today, salon.timezone);
  let appointmentQuery = supabase
    .from("appointments")
    .select("*, staff(name), services(name)")
    .eq("salon_id", salon.id)
    .neq("status", "cancelled")
    .gte("starts_at", bounds.start.toISOString())
    .lt("starts_at", bounds.end.toISOString())
    .order("starts_at");
  if (staffId) appointmentQuery = appointmentQuery.eq("staff_id", staffId);
  const [{ data: appointmentRows }, { count: staffCount }, { count: serviceCount }] = await Promise.all([
    appointmentQuery,
    supabase.from("staff").select("id", { count: "exact", head: true }).eq("salon_id", salon.id).eq("active", true),
    supabase.from("services").select("id", { count: "exact", head: true }).eq("salon_id", salon.id).eq("active", true),
  ]);

  const todayItems = (appointmentRows ?? []).map((row) => toAgendaItem(row as Record<string, unknown>));
  const staffIds = Array.from(new Set(todayItems.map((item) => item.staffId)));
  const { data: activeStaff } = await supabase.from("staff").select("id").eq("salon_id", salon.id).eq("active", true);
  const activeIds = (activeStaff ?? []).map((row) => String((row as { id: string }).id));
  const ids = activeIds.length > 0 ? activeIds : staffIds;
  let freeSlots = 0;
  if (ids.length > 0) {
    const [{ data: hourRows }, { data: offRows }, { data: blockRows }] = await Promise.all([
      supabase.from("working_hours").select("staff_id, day_of_week, start_minute, end_minute").in("staff_id", ids),
      supabase.from("days_off").select("staff_id, off_date").in("staff_id", ids).eq("off_date", today),
      supabase.from("staff_blocked_hours").select("staff_id, block_date, start_minute, end_minute").in("staff_id", ids).eq("block_date", today),
    ]);
    const hours = (hourRows ?? []) as Array<{ staff_id: string; day_of_week: number; start_minute: number; end_minute: number }>;
    const off = new Set((offRows ?? []).map((row) => String((row as { staff_id: string }).staff_id)));
    const blocks = (blockRows ?? []) as Array<{ staff_id: string; start_minute: number; end_minute: number }>;
    freeSlots = ids.reduce((sum, id) => {
      return (
        sum +
        getAvailableSlots({
          date: today,
          timeZone: salon.timezone,
          durationMinutes: 30,
          workingHours: hours
            .filter((row) => row.staff_id === id)
            .map((row) => ({ dayOfWeek: row.day_of_week, startMinute: row.start_minute, endMinute: row.end_minute })),
          dayOff: off.has(id),
          blockedIntervals: blocks
            .filter((row) => row.staff_id === id)
            .map((row) => ({ startMinute: row.start_minute, endMinute: row.end_minute })),
          busy: todayItems
            .filter((item) => item.staffId === id && item.status !== "cancelled")
            .map((item) => ({ startsAt: new Date(item.startsAt), endsAt: new Date(item.endsAt) })),
        }).length
      );
    }, 0);
  }
  const summary = daySummary({
    now: new Date(),
    freeSlots,
    appointments: todayItems.map((item) => ({
      startsAt: item.startsAt,
      endsAt: item.endsAt,
      status: item.status,
      customerName: item.customerName,
      serviceName: item.serviceName,
    })),
  });
  const upcoming: DashItem[] = todayItems
    .filter((item) => item.status === "booked")
    .slice(0, 6)
    .map((item) => ({
      id: item.id,
      customerName: item.customerName,
      startsAt: item.startsAt,
      status: item.status,
      staffName: item.staffName,
      serviceName: item.serviceName,
    }));

  return (
    <DashboardView
      salonName={salon.name}
      city={formatSalonAddress(salon) || salon.city}
      logoUrl={resolveSalonImage(process.env.NEXT_PUBLIC_SUPABASE_URL, salon.logo_path, salon.updated_at)}
      bookingPath={`/s/${salon.slug}`}
      todayLabel={formatDayHeading(today, salon.timezone)}
      bookedToday={todayItems.filter((item) => item.status === "booked").length}
      doneToday={todayItems.filter((item) => item.status === "done").length}
      staffCount={staffCount ?? 0}
      serviceCount={serviceCount ?? 0}
      upcoming={upcoming}
      timeZone={salon.timezone}
      summary={summary}
    />
  );
}
