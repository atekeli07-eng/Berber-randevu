import {
  canHideAppointment,
  daySummary,
  formatSlotTime,
  formatTurkishMobile,
  getAvailableSlots,
  toTelHref,
} from "@berber/shared";
import { useRouter } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { Linking, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect } from "expo-router";
import {
  hideSalonAppointment,
  loadAppointments,
  loadSalonGraph,
  todayInSalon,
  type MobileAppointment,
} from "@/src/data";
import { SwipeToDeleteRow } from "@/src/swipe-to-delete";
import type { Palette } from "@/src/theme";
import { useColors } from "@/src/theme-context";
import { headingFont } from "@/src/fonts";
import { ScreenTitle, ThemeSwitch } from "@/src/ui";
import type { DayOff, Salon, Staff, StaffBlockedHour, WorkingHour } from "@berber/shared";

export default function TodayScreen({ embedded = false }: { embedded?: boolean }) {
  const router = useRouter();
  const colors = useColors();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [salon, setSalon] = useState<Salon | null>(null);
  const [staff, setStaff] = useState<Staff[]>([]);
  const [hours, setHours] = useState<WorkingHour[]>([]);
  const [daysOff, setDaysOff] = useState<DayOff[]>([]);
  const [blocks, setBlocks] = useState<StaffBlockedHour[]>([]);
  const [appointments, setAppointments] = useState<MobileAppointment[]>([]);
  const [staffId, setStaffId] = useState<string>("all");

  const load = useCallback(async () => {
    try {
      const graph = await loadSalonGraph();
      const today = todayInSalon(graph.salon);
      const rows = await loadAppointments(graph.salon, today, { includeHidden: true });
      setSalon(graph.salon);
      setStaff(graph.staff);
      setHours(graph.workingHours);
      setDaysOff(graph.daysOff);
      setBlocks(graph.blockedHours);
      setAppointments(rows);
      setError(null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Liste alınamadı.");
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const visible = appointments.filter((item) => (staffId === "all" || item.staffId === staffId) && !item.hiddenBySalon);

  async function hide(id: string) {
    try {
      await hideSalonAppointment(id);
      setAppointments((current) => current.map((row) => (row.id === id ? { ...row, hiddenBySalon: true } : row)));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Randevu silinemedi.");
      await load();
    }
  }
  const selected = staff.find((person) => person.id === staffId) ?? null;
  const openSlots =
    salon && selected
      ? getAvailableSlots({
          date: todayInSalon(salon),
          timeZone: salon.timezone,
          durationMinutes: 30,
          workingHours: hours
            .filter((row) => row.staff_id === selected.id)
            .map((row) => ({ dayOfWeek: row.day_of_week, startMinute: row.start_minute, endMinute: row.end_minute })),
          dayOff: daysOff.some((row) => row.staff_id === selected.id && row.off_date === todayInSalon(salon)),
          blockedIntervals: blocks
            .filter((row) => row.staff_id === selected.id && row.block_date === todayInSalon(salon))
            .map((row) => ({ startMinute: row.start_minute, endMinute: row.end_minute })),
          busy: appointments
            .filter((item) => item.staffId === selected.id && item.status !== "cancelled")
            .map((item) => ({ startsAt: new Date(item.startsAt), endsAt: new Date(item.endsAt) })),
        })
      : [];

  return (
    <SafeAreaView style={styles.safe} edges={embedded ? [] : ["top"]}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={async () => {
              setRefreshing(true);
              await load();
              setRefreshing(false);
            }}
            tintColor={colors.metal}
            colors={[colors.metal]}
          />
        }
      >
        <ThemeSwitch />
        <ScreenTitle kicker="BUGÜN" title={salon?.name ?? "Salon"} />
        {salon ? (
          <DayStrip
            summary={daySummary({
              now: new Date(),
              freeSlots: staff.reduce((sum, person) => {
                const slots = getAvailableSlots({
                  date: todayInSalon(salon),
                  timeZone: salon.timezone,
                  durationMinutes: 30,
                  workingHours: hours
                    .filter((row) => row.staff_id === person.id)
                    .map((row) => ({ dayOfWeek: row.day_of_week, startMinute: row.start_minute, endMinute: row.end_minute })),
                  dayOff: daysOff.some((row) => row.staff_id === person.id && row.off_date === todayInSalon(salon)),
                  blockedIntervals: blocks
                    .filter((row) => row.staff_id === person.id && row.block_date === todayInSalon(salon))
                    .map((row) => ({ startMinute: row.start_minute, endMinute: row.end_minute })),
                  busy: appointments
                    .filter((item) => item.staffId === person.id && item.status !== "cancelled")
                    .map((item) => ({ startsAt: new Date(item.startsAt), endsAt: new Date(item.endsAt) })),
                });
                return sum + slots.length;
              }, 0),
              appointments: appointments.map((item) => ({
                startsAt: item.startsAt,
                endsAt: item.endsAt,
                status: item.status,
                customerName: item.customerName,
                serviceName: item.serviceName,
              })),
            })}
            timeZone={salon.timezone}
          />
        ) : null}
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          <Chip label="Tümü" active={staffId === "all"} onPress={() => setStaffId("all")} />
          {staff.map((person) => (
            <Chip key={person.id} label={person.name} active={staffId === person.id} onPress={() => setStaffId(person.id)} />
          ))}
        </ScrollView>
        {visible.filter((item) => item.status === "booked" || item.status === "done" || item.status === "cancelled").length === 0 ? (
          <Text style={styles.muted}>Bugün randevu yok</Text>
        ) : null}
        {visible
          .filter((item) => item.status === "booked" || item.status === "done" || item.status === "cancelled")
          .map((item) => (
            <SwipeToDeleteRow
              key={item.id}
              enabled={canHideAppointment(item.status, item.startsAt)}
              onDelete={() => hide(item.id)}
            >
              <Pressable style={styles.card} onPress={() => router.push(`/panel/randevu/${item.id}`)}>
                <Text style={styles.time}>{salon ? formatSlotTime(new Date(item.startsAt), salon.timezone) : ""}</Text>
                <Text style={styles.name}>{item.customerName}</Text>
                <Text style={styles.muted}>
                  {item.staffName} · {item.serviceName}
                </Text>
                {item.customerPhone ? (
                  <Text style={styles.link} onPress={() => Linking.openURL(toTelHref(item.customerPhone))}>
                    {formatTurkishMobile(item.customerPhone)}
                  </Text>
                ) : null}
              </Pressable>
            </SwipeToDeleteRow>
          ))}
        {selected ? (
          <View style={styles.card}>
            <Text style={styles.name}>Boş saatler · {selected.name}</Text>
            <Text style={styles.slots}>
              {openSlots.length === 0
                ? "Bugün boş saat kalmadı."
                : openSlots.map((slot) => (salon ? formatSlotTime(slot.startsAt, salon.timezone) : "")).join("  ")}
            </Text>
          </View>
        ) : (
          <Text style={styles.muted}>Berber seçin</Text>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function DayStrip({
  summary,
  timeZone,
}: {
  summary: ReturnType<typeof daySummary>;
  timeZone: string;
}) {
  const colors = useColors();
  return (
    <View style={{ backgroundColor: colors.card, borderRadius: 20, borderWidth: 1, borderColor: colors.line, padding: 16, gap: 6 }}>
      <Text style={{ color: colors.gold, fontSize: 12, fontWeight: "700", letterSpacing: 1.2 }}>GÜNÜN ÖZETİ</Text>
      <Text style={{ color: colors.ink, fontSize: 32, fontFamily: headingFont }}>{summary.bookedCount} randevu</Text>
      <Text style={{ color: colors.ink }}>
        {summary.next
          ? `Sıradaki: ${formatSlotTime(new Date(summary.next.startsAt), timeZone)} · ${summary.next.customerName} · ${summary.next.serviceName}`
          : "Sırada bekleyen müşteri yok."}
      </Text>
      <Text style={{ color: colors.muted }}>{summary.freeSlots} boş başlangıç kaldı.</Text>
    </View>
  );
}

function Chip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  const colors = useColors();
  const styles = useMemo(() => createStyles(colors), [colors]);
  return (
    <Pressable onPress={onPress} style={[styles.chip, active && styles.chipOn]}>
      <Text style={[styles.chipText, active && styles.chipTextOn]}>{label}</Text>
    </Pressable>
  );
}

function createStyles(colors: Palette) {
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.paper },
    content: { padding: 20, gap: 12, paddingBottom: 120 },
    chips: { gap: 8 },
    chip: { borderRadius: 999, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: colors.card },
    chipOn: { backgroundColor: colors.metal, borderColor: colors.metalDeep },
    chipText: { color: colors.ink, fontWeight: "600" },
    chipTextOn: { color: colors.onMetal },
    card: { backgroundColor: colors.card, borderRadius: 20, borderWidth: 1, borderColor: colors.line, padding: 14, gap: 4 },
    time: { fontSize: 22, fontWeight: "600", color: colors.ink },
    name: { fontSize: 16, fontWeight: "700", color: colors.ink },
    muted: { color: colors.muted },
    link: { color: colors.clay, fontWeight: "700", marginTop: 4 },
    error: { color: colors.bad },
    slots: { marginTop: 8, lineHeight: 22, color: colors.ink },
  });
}
