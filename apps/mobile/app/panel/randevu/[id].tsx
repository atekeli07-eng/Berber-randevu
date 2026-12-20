import {
  canHideAppointment,
  formatLongDate,
  formatSlotTime,
  formatTurkishMobile,
  getAvailableSlots,
  normalizePersonName,
  normalizeTurkishMobile,
  toTelHref,
  type Salon,
  type Service,
  type Staff,
} from "@berber/shared";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { Alert, Linking, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { hideSalonAppointment, loadAppointment, loadAppointments, loadSalonGraph, setAppointmentStatus, todayInSalon, type MobileAppointment } from "@/src/data";
import { updateSalonAppointment } from "@/src/manual";
import { DayChips, SlotChips, upcomingDates } from "@/src/pickers";
import type { Palette } from "@/src/theme";
import { useColors } from "@/src/theme-context";
import { ActionButton, FormScroll, ScreenTitle } from "@/src/ui";

export default function AppointmentDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const colors = useColors();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [salon, setSalon] = useState<Salon | null>(null);
  const [item, setItem] = useState<MobileAppointment | null>(null);
  const [staff, setStaff] = useState<Staff[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [editing, setEditing] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const result = await loadAppointment(id);
      const graph = await loadSalonGraph();
      setSalon(result.salon);
      setItem(result.item);
      setStaff(graph.staff.filter((person) => person.active));
      setServices(graph.services.filter((service) => service.active));
      setError(result.item ? null : "Randevu bulunamadı.");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Randevu açılamadı.");
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  async function update(status: "done" | "cancelled") {
    if (!id) return;
    setPending(true);
    try {
      await setAppointmentStatus(id, status);
      router.back();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Kaydedilemedi.");
    } finally {
      setPending(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <FormScroll contentContainerStyle={styles.content}>
        <ScreenTitle title={item?.customerName ?? "Randevu"} kicker="DETAY" />
        {error ? <Text style={styles.error}>{error}</Text> : null}
        {item && salon ? (
          <>
            <Text style={styles.line}>{formatLongDate(new Date(item.startsAt), salon.timezone)}</Text>
            <Text style={styles.line}>{formatSlotTime(new Date(item.startsAt), salon.timezone)}</Text>
            <Text style={styles.line}>{[item.staffName, item.serviceName].filter(Boolean).join(" · ")}</Text>
            {item.notes ? <Text style={styles.muted}>{item.notes}</Text> : null}
            {item.status !== "blocked" && item.customerPhone ? (
              <Text style={styles.link} onPress={() => Linking.openURL(toTelHref(item.customerPhone))}>
                Ara · {formatTurkishMobile(item.customerPhone)}
              </Text>
            ) : null}
            {item.status === "booked" ? (
              <>
                <ActionButton label={editing ? "Düzenlemeyi kapat" : "Düzenle"} tone="ghost" onPress={() => setEditing((value) => !value)} />
                {editing ? (
                  <EditForm
                    salon={salon}
                    item={item}
                    staff={staff}
                    services={services}
                    onSaved={() => {
                      setEditing(false);
                      void load();
                    }}
                  />
                ) : null}
                <ActionButton label={pending ? "Kaydediliyor…" : "Tamamlandı"} onPress={() => update("done")} disabled={pending} />
                <ActionButton
                  tone="ghost"
                  label="İptal et"
                  disabled={pending}
                  onPress={() =>
                    Alert.alert("Randevu iptal edilsin mi?", "İptal edilen randevu listeden kalkar ve saat yeniden açılır.", [
                      { text: "Vazgeç", style: "cancel" },
                      { text: "İptal et", style: "destructive", onPress: () => update("cancelled") },
                    ])
                  }
                />
              </>
            ) : (
              <Text style={styles.muted}>{item.status === "done" ? "Tamamlandı" : item.status === "blocked" ? "Bu saat kapalı." : "İptal edildi"}</Text>
            )}
            {canHideAppointment(item.status, item.startsAt) ? (
              <ActionButton
                tone="danger"
                label="Sil"
                disabled={pending}
                onPress={() =>
                  Alert.alert("Randevu silinsin mi?", "Bu randevu listenizden kaldırılacak.", [
                    { text: "Vazgeç", style: "cancel" },
                    {
                      text: "Sil",
                      style: "destructive",
                      onPress: () => {
                        setPending(true);
                        void hideSalonAppointment(item.id)
                          .then(() => router.back())
                          .catch((caught) => {
                            setError(caught instanceof Error ? caught.message : "Randevu silinemedi.");
                          })
                          .finally(() => setPending(false));
                      },
                    },
                  ])
                }
              />
            ) : null}
          </>
        ) : null}
        <ActionButton tone="ghost" label="Geri" onPress={() => router.back()} />
      </FormScroll>
    </SafeAreaView>
  );
}

function EditForm({
  salon,
  item,
  staff,
  services,
  onSaved,
}: {
  salon: Salon;
  item: MobileAppointment;
  staff: Staff[];
  services: Service[];
  onSaved: () => void;
}) {
  const colors = useColors();
  const today = todayInSalon(salon);
  const [staffId, setStaffId] = useState(item.staffId);
  const [serviceId, setServiceId] = useState(item.serviceId);
  const [day, setDay] = useState(item.startsAt ? localDay(item.startsAt, salon.timezone) : today);
  const [slotIso, setSlotIso] = useState<string | null>(item.startsAt);
  const [name, setName] = useState(item.customerName);
  const [phone, setPhone] = useState(item.customerPhone);
  const [notes, setNotes] = useState(item.notes ?? "");
  const [busy, setBusy] = useState<MobileAppointment[]>([]);
  const [graphHours, setGraphHours] = useState<Awaited<ReturnType<typeof loadSalonGraph>> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useFocusEffect(
    useCallback(() => {
      void loadSalonGraph().then(setGraphHours);
    }, []),
  );

  useFocusEffect(
    useCallback(() => {
      if (!day) return;
      void loadAppointments(salon, day, { includeHidden: true }).then(setBusy);
    }, [salon, day]),
  );

  const service = services.find((entry) => entry.id === serviceId);
  const slots = useMemo(() => {
    if (!graphHours || !service) return [];
    return getAvailableSlots({
      date: day,
      timeZone: salon.timezone,
      durationMinutes: service.duration_minutes,
      workingHours: graphHours.workingHours
        .filter((row) => row.staff_id === staffId)
        .map((row) => ({ dayOfWeek: row.day_of_week, startMinute: row.start_minute, endMinute: row.end_minute })),
      dayOff: graphHours.daysOff.some((row) => row.staff_id === staffId && row.off_date === day),
      blockedIntervals: graphHours.blockedHours
        .filter((row) => row.staff_id === staffId && row.block_date === day)
        .map((row) => ({ startMinute: row.start_minute, endMinute: row.end_minute })),
      busy: busy
        .filter((row) => row.staffId === staffId && row.id !== item.id && row.status !== "cancelled")
        .map((row) => ({ startsAt: new Date(row.startsAt), endsAt: new Date(row.endsAt) })),
    });
  }, [graphHours, service, day, salon.timezone, staffId, busy, item.id]);

  const shown = useMemo(() => {
    const current = slots.some((slot) => slot.startsAt.toISOString() === new Date(item.startsAt).toISOString());
    if (current || staffId !== item.staffId || serviceId !== item.serviceId) return slots;
    return [{ startsAt: new Date(item.startsAt), endsAt: new Date(item.endsAt) }, ...slots].sort(
      (a, b) => a.startsAt.getTime() - b.startsAt.getTime(),
    );
  }, [slots, item, staffId, serviceId]);

  async function save() {
    const cleanName = normalizePersonName(name);
    const cleanPhone = phone.trim() ? normalizeTurkishMobile(phone) : null;
    if (!cleanName || !staffId || !serviceId || !slotIso || (phone.trim() && !cleanPhone)) {
      setError("Ad, personel, hizmet ve saat seçin. Telefon boş veya 05xx olabilir.");
      return;
    }
    setPending(true);
    try {
      await updateSalonAppointment({
        id: item.id,
        staffId,
        serviceId,
        startsAt: new Date(slotIso).toISOString(),
        customerName: cleanName,
        customerPhone: cleanPhone,
        notes: notes.trim() || null,
      });
      setError(null);
      onSaved();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Kaydedilemedi.");
    } finally {
      setPending(false);
    }
  }

  return (
    <View style={{ gap: 8 }}>
      {error ? <Text style={{ color: colors.bad }}>{error}</Text> : null}
      <Text style={{ color: colors.ink, fontWeight: "700" }}>Personel</Text>
      <Wrap items={staff.map((person) => ({ id: person.id, label: person.name }))} selected={staffId} onSelect={setStaffId} />
      <Text style={{ color: colors.ink, fontWeight: "700" }}>Hizmet</Text>
      <Wrap items={services.map((entry) => ({ id: entry.id, label: entry.name }))} selected={serviceId} onSelect={setServiceId} />
      <Text style={{ color: colors.ink, fontWeight: "700" }}>Tarih</Text>
      <DayChips dates={upcomingDates(today)} selected={day} today={today} onSelect={(next) => { setDay(next); setSlotIso(null); }} />
      <Text style={{ color: colors.ink, fontWeight: "700" }}>Saat</Text>
      <SlotChips slots={shown} selectedIso={slotIso ? new Date(slotIso).toISOString() : null} timeZone={salon.timezone} onSelect={setSlotIso} />
      <Text style={{ color: colors.ink, fontWeight: "700" }}>Ad</Text>
      <TextInput value={name} onChangeText={setName} style={field(colors)} />
      <Text style={{ color: colors.ink, fontWeight: "700" }}>Telefon</Text>
      <TextInput value={phone} onChangeText={setPhone} keyboardType="phone-pad" style={field(colors)} />
      <Text style={{ color: colors.ink, fontWeight: "700" }}>Not</Text>
      <TextInput value={notes} onChangeText={setNotes} style={field(colors)} />
      <ActionButton label={pending ? "Kaydediliyor…" : "Değişikliği kaydet"} onPress={() => void save()} disabled={pending} />
    </View>
  );
}

function Wrap({ items, selected, onSelect }: { items: Array<{ id: string; label: string }>; selected: string; onSelect: (id: string) => void }) {
  const colors = useColors();
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      {items.map((entry) => {
        const on = entry.id === selected;
        return (
          <Pressable key={entry.id} onPress={() => onSelect(entry.id)}>
            {({ pressed }) => (
              <View style={{ borderRadius: 999, borderWidth: 1, borderColor: on ? colors.metal : colors.line, backgroundColor: on ? colors.metal : pressed ? "#EFEAE3" : colors.card, paddingHorizontal: 12, paddingVertical: 8, opacity: pressed ? 0.85 : 1 }}>
                <Text style={{ color: on ? colors.onMetal : colors.ink, fontWeight: "700" }}>{entry.label}</Text>
              </View>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

function localDay(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso));
}

function field(colors: { card: string; line: string; ink: string }) {
  return { backgroundColor: colors.card, color: colors.ink, borderColor: colors.line, borderWidth: 1, borderRadius: 14, padding: 12 };
}

function createStyles(colors: Palette) {
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.paper },
    content: { padding: 20, gap: 12 },
    line: { fontSize: 16, color: colors.ink },
    link: { color: colors.clay, fontWeight: "700", fontSize: 16 },
    error: { color: colors.bad },
    muted: { color: colors.muted },
  });
}
