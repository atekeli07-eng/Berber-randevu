import {
  getAvailableSlots,
  normalizePersonName,
  normalizeTurkishMobile,
  type Salon,
  type Service,
  type Staff,
  type StaffBlockedHour,
  type WorkingHour,
  type DayOff,
} from "@berber/shared";
import { useEffect, useMemo, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { loadAccess, loadAppointments, loadSalonGraph, todayInSalon, type MobileAppointment } from "./data";
import { createBlockedTime, createManualAppointment } from "./manual";
import { DayChips, SlotChips, upcomingDates } from "./pickers";
import { useColors } from "./theme-context";
import { ActionButton } from "./ui";

const BLOCK_LENGTHS = [30, 45, 60, 90, 120];

export function DeskForm({
  onChanged,
  initialName = "",
  initialPhone = "",
}: {
  onChanged: () => void;
  initialName?: string;
  initialPhone?: string;
}) {
  const colors = useColors();
  const [salon, setSalon] = useState<Salon | null>(null);
  const [staff, setStaff] = useState<Staff[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [hours, setHours] = useState<WorkingHour[]>([]);
  const [daysOff, setDaysOff] = useState<DayOff[]>([]);
  const [blocks, setBlocks] = useState<StaffBlockedHour[]>([]);
  const [rows, setRows] = useState<MobileAppointment[]>([]);
  const [staffId, setStaffId] = useState("");
  const [serviceId, setServiceId] = useState("");
  const [day, setDay] = useState("");
  const [slotIso, setSlotIso] = useState<string | null>(null);
  const [blockIso, setBlockIso] = useState<string | null>(null);
  const [blockMinutes, setBlockMinutes] = useState(60);
  const [name, setName] = useState(initialName);
  const [phone, setPhone] = useState(initialPhone);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      const access = await loadAccess();
      const graph = await loadSalonGraph();
      const people = graph.staff.filter((person) => person.active && (access.role === "owner" || person.id === access.staffId));
      const activeServices = graph.services.filter((service) => service.active);
      const today = todayInSalon(access.salon);
      setSalon(access.salon);
      setStaff(people);
      setServices(activeServices);
      setHours(graph.workingHours);
      setDaysOff(graph.daysOff);
      setBlocks(graph.blockedHours);
      setStaffId(people[0]?.id ?? "");
      setServiceId(activeServices[0]?.id ?? "");
      setDay(today);
    })();
  }, []);

  useEffect(() => {
    if (!salon || !day) return;
    void loadAppointments(salon, day)
      .then(setRows)
      .catch(() => setRows([]));
  }, [salon, day]);

  const today = salon ? todayInSalon(salon) : "";
  const service = services.find((item) => item.id === serviceId) ?? null;

  const appointmentSlots = useMemo(() => {
    if (!salon || !staffId || !service || !day) return [];
    return slotsFor(salon, staffId, day, service.duration_minutes, hours, daysOff, blocks, rows);
  }, [salon, staffId, service, day, hours, daysOff, blocks, rows]);

  const blockSlots = useMemo(() => {
    if (!salon || !staffId || !day) return [];
    return slotsFor(salon, staffId, day, blockMinutes, hours, daysOff, blocks, rows);
  }, [salon, staffId, day, blockMinutes, hours, daysOff, blocks, rows]);

  function chooseDay(next: string) {
    setDay(next);
    setSlotIso(null);
    setBlockIso(null);
  }

  async function addAppointment() {
    const cleanName = normalizePersonName(name);
    const cleanPhone = phone.trim() ? normalizeTurkishMobile(phone) : null;
    if (!cleanName || !staffId || !serviceId || !slotIso || (phone.trim() && !cleanPhone)) {
      setError("Ad, hizmet, tarih ve saat seçin. Telefon boş veya 05xx olabilir.");
      return;
    }
    try {
      await createManualAppointment({
        staffId,
        serviceId,
        startsAt: slotIso,
        customerName: cleanName,
        customerPhone: cleanPhone,
      });
      setInfo("Randevu eklendi.");
      setError(null);
      setName("");
      setPhone("");
      setSlotIso(null);
      onChanged();
      if (salon) setRows(await loadAppointments(salon, day));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Eklenemedi.");
    }
  }

  async function block() {
    if (!staffId || !blockIso) {
      setError("Kapatmak için personel, tarih ve saat seçin.");
      return;
    }
    try {
      await createBlockedTime({ staffId, startsAt: blockIso, durationMinutes: blockMinutes });
      setInfo("Saat kapatıldı.");
      setError(null);
      setBlockIso(null);
      onChanged();
      if (salon) setRows(await loadAppointments(salon, day));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Kapatılamadı.");
    }
  }

  return (
    <View style={{ gap: 8, marginTop: 12 }}>
      <Text style={{ fontSize: 18, fontWeight: "700", marginTop: 8, color: colors.ink }}>Telefon veya kapıdan</Text>
      {error ? <Text style={{ color: colors.bad }}>{error}</Text> : null}
      {info ? <Text style={{ color: colors.good }}>{info}</Text> : null}
      <Text style={{ fontWeight: "600", color: colors.ink }}>Personel</Text>
      <ChoiceRow items={staff.map((person) => ({ id: person.id, label: person.name }))} selected={staffId} onSelect={setStaffId} />
      <Text style={{ fontWeight: "600", color: colors.ink }}>Hizmet</Text>
      <ChoiceRow items={services.map((item) => ({ id: item.id, label: item.name }))} selected={serviceId} onSelect={setServiceId} />
      <Text style={{ fontWeight: "600", color: colors.ink }}>Tarih</Text>
      {today ? <DayChips dates={upcomingDates(today)} selected={day} today={today} onSelect={chooseDay} /> : null}
      <Text style={{ fontWeight: "600", color: colors.ink }}>Saat</Text>
      {salon ? (
        <SlotChips slots={appointmentSlots} selectedIso={slotIso} timeZone={salon.timezone} onSelect={setSlotIso} />
      ) : null}
      <Text style={{ fontWeight: "600", color: colors.ink }}>Ad</Text>
      <TextInput
        style={inputStyle(colors)}
        value={name}
        onChangeText={setName}
        placeholder="Ad soyad"
        placeholderTextColor={colors.muted}
      />
      <Text style={{ fontWeight: "600", color: colors.ink }}>Telefon</Text>
      <TextInput
        style={inputStyle(colors)}
        value={phone}
        onChangeText={setPhone}
        placeholder="Boş bırakılabilir"
        placeholderTextColor={colors.muted}
        keyboardType="phone-pad"
      />
      <ActionButton label="Randevu ekle" onPress={() => void addAppointment()} />
      <Text style={{ fontSize: 18, fontWeight: "700", marginTop: 8, color: colors.ink }}>Saat kapat</Text>
      <Text style={{ fontWeight: "600", color: colors.ink }}>Süre</Text>
      <ChoiceRow
        items={BLOCK_LENGTHS.map((minutes) => ({ id: String(minutes), label: `${minutes} dk` }))}
        selected={String(blockMinutes)}
        onSelect={(value) => {
          setBlockMinutes(Number(value));
          setBlockIso(null);
        }}
      />
      {salon ? <SlotChips slots={blockSlots} selectedIso={blockIso} timeZone={salon.timezone} onSelect={setBlockIso} /> : null}
      <ActionButton tone="ghost" label="Seçilen saati kapat" onPress={() => void block()} />
    </View>
  );
}

function slotsFor(
  salon: Salon,
  staffId: string,
  day: string,
  durationMinutes: number,
  hours: WorkingHour[],
  daysOff: DayOff[],
  blocks: StaffBlockedHour[],
  rows: MobileAppointment[],
) {
  return getAvailableSlots({
    date: day,
    timeZone: salon.timezone,
    durationMinutes,
    workingHours: hours
      .filter((row) => row.staff_id === staffId)
      .map((row) => ({ dayOfWeek: row.day_of_week, startMinute: row.start_minute, endMinute: row.end_minute })),
    dayOff: daysOff.some((row) => row.staff_id === staffId && row.off_date === day),
    blockedIntervals: blocks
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
