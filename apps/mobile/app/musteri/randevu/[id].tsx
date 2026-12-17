import { customerCancelHint, formatSlotTime, getAvailableSlots } from "@berber/shared";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { loadCatalog, loadMyAppointments, rescheduleMyAppointment, type CustomerAppointment } from "@/src/customer";
import { DayChips, SlotChips, upcomingDates } from "@/src/pickers";
import { useColors } from "@/src/theme-context";
import { ActionButton, FormScroll, ScreenTitle } from "@/src/ui";
import { calendarDateInZone } from "@berber/shared";

export default function RescheduleScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const colors = useColors();
  const router = useRouter();
  const [item, setItem] = useState<CustomerAppointment | null>(null);
  const [catalog, setCatalog] = useState<Awaited<ReturnType<typeof loadCatalog>>>(null);
  const [staffId, setStaffId] = useState("");
  const [serviceId, setServiceId] = useState("");
  const [day, setDay] = useState("");
  const [slotIso, setSlotIso] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    void (async () => {
      try {
        const rows = await loadMyAppointments();
        const found = rows.find((row) => row.id === id) ?? null;
        setItem(found);
        if (!found) {
          setError("Randevu bulunamadı.");
          return;
        }
        const next = await loadCatalog(found.salonSlug);
        setCatalog(next);
        setStaffId(found.staffId ?? next?.staff[0]?.id ?? "");
        setServiceId(found.serviceId ?? next?.services[0]?.id ?? "");
        const today = next ? calendarDateInZone(new Date(), next.salon.timezone) : "";
        const currentDay = new Intl.DateTimeFormat("en-CA", {
          timeZone: found.timezone,
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
        }).format(new Date(found.startsAt));
        setDay(currentDay < today ? today : currentDay);
        setSlotIso(found.startsAt);
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : "Randevu açılamadı.");
      }
    })();
  }, [id]);

  const service = catalog?.services.find((entry) => entry.id === serviceId) ?? null;
  const today = catalog ? calendarDateInZone(new Date(), catalog.salon.timezone) : "";
  const slots = useMemo(() => {
    if (!catalog || !service || !day || !staffId) return [];
    const personHours = catalog.workingHours.filter((row) => row.staff_id === staffId);
    return getAvailableSlots({
      date: day,
      timeZone: catalog.salon.timezone,
      durationMinutes: service.duration_minutes,
      workingHours: personHours.map((row) => ({ dayOfWeek: row.day_of_week, startMinute: row.start_minute, endMinute: row.end_minute })),
      dayOff: catalog.daysOff.some((row) => row.staff_id === staffId && row.off_date === day),
      busy: catalog.busy
        .filter((row) => {
          if (row.staff_id !== staffId) return false;
          if (!item) return true;
          return new Date(row.starts_at).getTime() !== new Date(item.startsAt).getTime();
        })
        .map((row) => ({ startsAt: new Date(row.starts_at), endsAt: new Date(row.ends_at) })),
    });
  }, [catalog, service, day, staffId, item]);

  async function save() {
    if (!item || !staffId || !serviceId || !slotIso) {
      setError("Personel, hizmet ve saat seçin.");
      return;
    }
    setPending(true);
    try {
      await rescheduleMyAppointment({ id: item.id, staffId, serviceId, startsAt: new Date(slotIso).toISOString() });
      router.back();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Ertelenemedi.");
    } finally {
      setPending(false);
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.paper }} edges={["top"]}>
      <FormScroll contentContainerStyle={{ padding: 20, gap: 10 }}>
        <ScreenTitle title="Randevuyu ertele" kicker="MÜŞTERİ" />
        {item ? <Text style={{ color: colors.muted }}>{customerCancelHint(item.cutoffHours)}</Text> : null}
        {error ? <Text style={{ color: colors.bad }}>{error}</Text> : null}
        {catalog ? (
          <>
            <Text style={{ color: colors.ink, fontWeight: "700" }}>Hizmet</Text>
            <Choices items={catalog.services.map((entry) => ({ id: entry.id, label: entry.name }))} selected={serviceId} onSelect={setServiceId} />
            <Text style={{ color: colors.ink, fontWeight: "700" }}>Berber</Text>
            <Choices items={catalog.staff.map((entry) => ({ id: entry.id, label: entry.name }))} selected={staffId} onSelect={setStaffId} />
            <Text style={{ color: colors.ink, fontWeight: "700" }}>Tarih</Text>
            {today ? <DayChips dates={upcomingDates(today)} selected={day} today={today} onSelect={(next) => { setDay(next); setSlotIso(null); }} /> : null}
            <Text style={{ color: colors.ink, fontWeight: "700" }}>Saat</Text>
            <SlotChips slots={slots} selectedIso={slotIso ? new Date(slotIso).toISOString() : null} timeZone={catalog.salon.timezone} onSelect={setSlotIso} />
            {slotIso ? <Text style={{ color: colors.muted }}>Seçilen: {formatSlotTime(new Date(slotIso), catalog.salon.timezone)}</Text> : null}
            <ActionButton label={pending ? "Kaydediliyor…" : "Yeni saati kaydet"} onPress={() => void save()} disabled={pending} />
          </>
        ) : null}
        <ActionButton tone="ghost" label="Geri" onPress={() => router.back()} />
      </FormScroll>
    </SafeAreaView>
  );
}

function Choices({ items, selected, onSelect }: { items: Array<{ id: string; label: string }>; selected: string; onSelect: (id: string) => void }) {
  const colors = useColors();
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      {items.map((entry) => {
        const on = entry.id === selected;
        return (
          <Pressable key={entry.id} onPress={() => onSelect(entry.id)}>
            {({ pressed }) => (
              <View style={{ borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8, borderWidth: 1, borderColor: on ? colors.metal : colors.line, backgroundColor: on ? colors.metal : pressed ? "#EFEAE3" : colors.card }}>
                <Text style={{ color: on ? colors.onMetal : colors.ink, fontWeight: "700" }}>{entry.label}</Text>
              </View>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}
