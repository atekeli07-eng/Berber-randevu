import {
  blockedRangeError,
  getAvailableSlots,
  normalizePersonName,
  normalizeTurkishMobile,
  weekdayIndex,
  formatMinuteOfDay,
  zonedDate,
  type Salon,
  type Service,
  type Staff,
  type StaffBlockedHour,
  type WorkingHour,
  type DayOff,
} from "@berber/shared";
import { useEffect, useMemo, useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { loadAccess, loadAppointments, loadSalonGraph, todayInSalon, type MobileAppointment } from "./data";
import { createBlockedTime, createManualAppointment } from "./manual";
import { DayChips, MinuteChips, SlotChips, upcomingDates } from "./pickers";
import { useColors } from "./theme-context";
import { ActionButton } from "./ui";

type SheetMode = "appointment" | "block";

type Graph = {
  salon: Salon;
  staff: Staff[];
  services: Service[];
  hours: WorkingHour[];
  daysOff: DayOff[];
  blocks: StaffBlockedHour[];
};

export function DeskSheets({
  open,
  sheetKey,
  initialDay,
  initialName = "",
  initialPhone = "",
  onClose,
  onSaved,
}: {
  open: SheetMode | null;
  sheetKey: number;
  initialDay: string | null;
  initialName?: string;
  initialPhone?: string;
  onClose: () => void;
  onSaved: (day: string) => void;
}) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [graph, setGraph] = useState<Graph | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setGraph(null);
    setLoadError(null);
    void (async () => {
      try {
        const access = await loadAccess();
        const loaded = await loadSalonGraph();
        if (cancelled) return;
        setGraph({
          salon: access.salon,
          staff: loaded.staff.filter((person) => person.active && (access.role === "owner" || person.id === access.staffId)),
          services: loaded.services.filter((service) => service.active),
          hours: loaded.workingHours,
          daysOff: loaded.daysOff,
          blocks: loaded.blockedHours,
        });
      } catch (caught) {
        if (!cancelled) setLoadError(caught instanceof Error ? caught.message : "Bilgiler alınamadı.");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open, sheetKey]);

  const title = open === "block" ? "Saat kapat" : "Randevu ekle";

  return (
    <Modal visible={open !== null} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView style={{ flex: 1, justifyContent: "flex-end" }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <Pressable accessibilityLabel="Kapat" onPress={onClose} style={{ flex: 1, backgroundColor: "rgba(28,25,22,0.35)" }} />
        <View
          style={{
            maxHeight: "88%",
            backgroundColor: colors.paper,
            borderTopLeftRadius: 28,
            borderTopRightRadius: 28,
            paddingBottom: Math.max(insets.bottom, 12),
          }}
        >
          <View style={{ alignItems: "center", paddingTop: 10 }}>
            <View style={{ width: 42, height: 4, borderRadius: 999, backgroundColor: colors.line }} />
          </View>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingTop: 12, paddingBottom: 8 }}>
            <Text style={{ color: colors.ink, fontSize: 24, fontWeight: "700" }}>{title}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="Kapat" onPress={onClose} hitSlop={8}>
              {({ pressed }) => (
                <View
                  style={{
                    borderRadius: 999,
                    borderWidth: 1,
                    borderColor: colors.line,
                    backgroundColor: pressed ? "#EFEAE3" : colors.card,
                    paddingHorizontal: 14,
                    paddingVertical: 8,
                  }}
                >
                  <Text style={{ color: colors.ink, fontWeight: "700" }}>Kapat</Text>
                </View>
              )}
            </Pressable>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive" contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 24, gap: 10 }}>
            {loadError ? <Text style={{ color: colors.bad }}>{loadError}</Text> : null}
            {!graph && !loadError ? <ActivityIndicator color={colors.metal} style={{ marginVertical: 24 }} /> : null}
            {graph && open === "appointment" ? (
              <AppointmentForm key={`appointment-${sheetKey}`} graph={graph} initialDay={initialDay} initialName={initialName} initialPhone={initialPhone} onSaved={onSaved} />
            ) : null}
            {graph && open === "block" ? (
              <BlockForm key={`block-${sheetKey}`} graph={graph} initialDay={initialDay} onSaved={onSaved} />
            ) : null}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function AppointmentForm({
  graph,
  initialDay,
  initialName,
  initialPhone,
  onSaved,
}: {
  graph: Graph;
  initialDay: string | null;
  initialName: string;
  initialPhone: string;
  onSaved: (day: string) => void;
}) {
  const colors = useColors();
  const today = todayInSalon(graph.salon);
  const dates = upcomingDates(today);
  const [staffId, setStaffId] = useState(graph.staff[0]?.id ?? "");
  const [serviceId, setServiceId] = useState(graph.services[0]?.id ?? "");
  const [day, setDay] = useState(initialDay && dates.includes(initialDay) ? initialDay : today);
  const [slotIso, setSlotIso] = useState<string | null>(null);
  const [name, setName] = useState(initialName);
  const [phone, setPhone] = useState(initialPhone);
  const [rows, setRows] = useState<MobileAppointment[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const service = graph.services.find((item) => item.id === serviceId) ?? null;

  useEffect(() => {
    let cancelled = false;
    void loadAppointments(graph.salon, day)
      .then((list) => {
        if (!cancelled) setRows(list);
      })
      .catch(() => {
        if (!cancelled) setRows([]);
      });
    return () => {
      cancelled = true;
    };
  }, [graph.salon, day]);

  const slots = useMemo(() => {
    if (!staffId || !service) return [];
    return slotsFor(graph, staffId, day, service.duration_minutes, rows);
  }, [graph, staffId, service, day, rows]);

  async function save() {
    const cleanName = normalizePersonName(name);
    const cleanPhone = phone.trim() ? normalizeTurkishMobile(phone) : null;
    if (!cleanName || !staffId || !serviceId || !slotIso || (phone.trim() && !cleanPhone)) {
      setError("Ad, hizmet, tarih ve saat seçin. Telefon boş veya 05xx olabilir.");
      return;
    }
    setPending(true);
    try {
      await createManualAppointment({
        staffId,
        serviceId,
        startsAt: slotIso,
        customerName: cleanName,
        customerPhone: cleanPhone,
      });
      onSaved(day);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Eklenemedi.");
      setPending(false);
    }
  }

  return (
    <View style={{ gap: 8 }}>
      {error ? <Text style={{ color: colors.bad }}>{error}</Text> : null}
      {graph.staff.length > 1 ? (
        <>
          <Text style={label(colors.ink)}>Personel</Text>
          <ChoiceRow items={graph.staff.map((person) => ({ id: person.id, label: person.name }))} selected={staffId} onSelect={setStaffId} />
        </>
      ) : null}
      <Text style={label(colors.ink)}>Hizmet</Text>
      <ChoiceRow
        items={graph.services.map((item) => ({ id: item.id, label: item.name }))}
        selected={serviceId}
        onSelect={(id) => {
          setServiceId(id);
          setSlotIso(null);
        }}
      />
      <Text style={label(colors.ink)}>Tarih</Text>
      <DayChips
        dates={dates}
        selected={day}
        today={today}
        onSelect={(next) => {
          setDay(next);
          setSlotIso(null);
        }}
      />
      <Text style={label(colors.ink)}>Saat</Text>
      <SlotChips slots={slots} selectedIso={slotIso} timeZone={graph.salon.timezone} onSelect={setSlotIso} />
      <Text style={label(colors.ink)}>Ad</Text>
      <TextInput style={inputStyle(colors)} value={name} onChangeText={setName} placeholder="Ad soyad" placeholderTextColor={colors.muted} />
      <Text style={label(colors.ink)}>Telefon</Text>
      <TextInput
        style={inputStyle(colors)}
        value={phone}
        onChangeText={setPhone}
        placeholder="Boş bırakılabilir"
        placeholderTextColor={colors.muted}
        keyboardType="phone-pad"
      />
      <ActionButton label="Randevu ekle" disabled={pending} onPress={() => void save()} />
    </View>
  );
}

function BlockForm({
  graph,
  initialDay,
  onSaved,
}: {
  graph: Graph;
  initialDay: string | null;
  onSaved: (day: string) => void;
}) {
  const colors = useColors();
  const today = todayInSalon(graph.salon);
  const dates = upcomingDates(today);
  const [staffId, setStaffId] = useState(graph.staff[0]?.id ?? "");
  const [day, setDay] = useState(initialDay && dates.includes(initialDay) ? initialDay : today);
  const [startMinute, setStartMinute] = useState<number | null>(null);
  const [endMinute, setEndMinute] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const intervals = useMemo(() => intervalsFor(graph.hours, staffId, day), [graph.hours, staffId, day]);
  const dayOff = graph.daysOff.some((row) => row.staff_id === staffId && row.off_date === day);
  const startChoices = useMemo(() => startMarks(intervals), [intervals]);
  const endChoices = useMemo(() => endMarks(intervals, startMinute), [intervals, startMinute]);

  useEffect(() => {
    setStartMinute((current) => (current != null && startChoices.includes(current) ? current : (startChoices[0] ?? null)));
  }, [startChoices]);

  useEffect(() => {
    setEndMinute((current) => {
      if (current != null && endChoices.includes(current)) return current;
      if (startMinute != null && endChoices.includes(startMinute + 60)) return startMinute + 60;
      return endChoices[0] ?? null;
    });
  }, [endChoices, startMinute]);

  async function save() {
    if (!staffId || startMinute == null || endMinute == null) {
      setError("Personel, tarih ve saat seçin.");
      return;
    }
    const message = blockedRangeError({ startMinute, endMinute, intervals, dayOff });
    if (message) {
      setError(message);
      return;
    }
    setPending(true);
    try {
      // Gün listesinde "Kapalı" satırı olarak durur. RPC çalışma saatini ve çakışmayı doğrular.
      // Personel ekranındaki staff_blocked_hours kaydı ayrıdır; ikisini birden yazmak çakışma tetikler.
      await createBlockedTime({
        staffId,
        startsAt: zonedDate(day, startMinute, graph.salon.timezone).toISOString(),
        durationMinutes: endMinute - startMinute,
      });
      onSaved(day);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Kapatılamadı.");
      setPending(false);
    }
  }

  return (
    <View style={{ gap: 8 }}>
      <Text style={{ color: colors.muted }}>
        Başlangıç ve bitiş seçin. Aralık çalışma saatinin içinde kalır ve müşteri o saatleri göremez.
      </Text>
      {error ? <Text style={{ color: colors.bad }}>{error}</Text> : null}
      {graph.staff.length > 1 ? (
        <>
          <Text style={label(colors.ink)}>Personel</Text>
          <ChoiceRow items={graph.staff.map((person) => ({ id: person.id, label: person.name }))} selected={staffId} onSelect={setStaffId} />
        </>
      ) : null}
      <Text style={label(colors.ink)}>Tarih</Text>
      <DayChips dates={dates} selected={day} today={today} onSelect={setDay} />
      <Text style={label(colors.ink)}>Başlangıç{startMinute != null ? ` ${formatMinuteOfDay(startMinute)}` : ""}</Text>
      {startChoices.length === 0 ? (
        <Text style={{ color: colors.muted }}>{dayOff ? "Bu gün personelin izin günü." : "Bu gün çalışma saati yok."}</Text>
      ) : (
        <MinuteChips minutes={startChoices} selected={startMinute} onSelect={setStartMinute} />
      )}
      <Text style={label(colors.ink)}>Bitiş{endMinute != null ? ` ${formatMinuteOfDay(endMinute)}` : ""}</Text>
      {endChoices.length === 0 ? (
        <Text style={{ color: colors.muted }}>Önce bir başlangıç seçin.</Text>
      ) : (
        <MinuteChips minutes={endChoices} selected={endMinute} onSelect={setEndMinute} />
      )}
      <ActionButton label="Saati kapat" disabled={pending || startChoices.length === 0} onPress={() => void save()} />
    </View>
  );
}

function intervalsFor(hours: WorkingHour[], staffId: string, day: string) {
  const dow = weekdayIndex(day);
  return hours
    .filter((row) => row.staff_id === staffId && row.day_of_week === dow && row.end_minute > row.start_minute)
    .map((row) => ({ startMinute: row.start_minute, endMinute: row.end_minute }))
    .sort((a, b) => a.startMinute - b.startMinute);
}

function startMarks(intervals: Array<{ startMinute: number; endMinute: number }>): number[] {
  const marks = new Set<number>();
  for (const interval of intervals) {
    const first = Math.ceil(interval.startMinute / 15) * 15;
    for (let minute = first; minute + 15 <= interval.endMinute; minute += 15) marks.add(minute);
  }
  return [...marks].sort((a, b) => a - b);
}

function endMarks(intervals: Array<{ startMinute: number; endMinute: number }>, startMinute: number | null): number[] {
  if (startMinute == null) return [];
  const interval = intervals.find((item) => item.startMinute <= startMinute && item.endMinute > startMinute);
  if (!interval) return [];
  const marks: number[] = [];
  for (let minute = startMinute + 15; minute <= interval.endMinute && minute - startMinute <= 480; minute += 15) {
    marks.push(minute);
  }
  return marks;
}

function slotsFor(graph: Graph, staffId: string, day: string, durationMinutes: number, rows: MobileAppointment[]) {
  return getAvailableSlots({
    date: day,
    timeZone: graph.salon.timezone,
    durationMinutes,
    workingHours: graph.hours
      .filter((row) => row.staff_id === staffId)
      .map((row) => ({ dayOfWeek: row.day_of_week, startMinute: row.start_minute, endMinute: row.end_minute })),
    dayOff: graph.daysOff.some((row) => row.staff_id === staffId && row.off_date === day),
    blockedIntervals: graph.blocks
      .filter((row) => row.staff_id === staffId && row.block_date === day)
      .map((row) => ({ startMinute: row.start_minute, endMinute: row.end_minute })),
    busy: rows
      .filter((row) => row.staffId === staffId && row.status !== "cancelled")
      .map((row) => ({ startsAt: new Date(row.startsAt), endsAt: new Date(row.endsAt) })),
  });
}

function ChoiceRow({
  items,
  selected,
  onSelect,
}: {
  items: Array<{ id: string; label: string }>;
  selected: string;
  onSelect: (id: string) => void;
}) {
  const colors = useColors();
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      {items.map((item) => {
        const on = item.id === selected;
        return (
          <Pressable key={item.id} onPress={() => onSelect(item.id)} accessibilityState={{ selected: on }}>
            {({ pressed }) => (
              <View
                style={{
                  borderRadius: 999,
                  borderWidth: 1,
                  borderColor: on ? colors.metal : colors.line,
                  backgroundColor: on ? colors.metal : pressed ? "#EFEAE3" : colors.card,
                  paddingHorizontal: 12,
                  paddingVertical: 8,
                  transform: [{ scale: pressed ? 0.96 : 1 }],
                  opacity: pressed ? 0.85 : 1,
                }}
              >
                <Text style={{ color: on ? colors.onMetal : colors.ink, fontWeight: "600" }}>{item.label}</Text>
              </View>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

function label(color: string) {
  return { fontWeight: "600" as const, color };
}

function inputStyle(colors: { card: string; line: string; ink: string }) {
  return {
    backgroundColor: colors.card,
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: 14,
    padding: 12,
    color: colors.ink,
  };
}
