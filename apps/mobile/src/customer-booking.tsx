import {
  calendarDateInZone,
  formatDateLine,
  formatLongDate,
  formatSalonAddress,
  formatSlotTime,
  getBookingSlotGrid,
  isBookingDayOpen,
  normalizePersonName,
  normalizeTurkishMobile,
  weekdayIndex,
  addCalendarDays,
  webBaseUrl,
  type BookAppointmentResult,
  type BookingStaffDay,
  type DayOff,
  type Salon,
  type Service,
  type Staff,
  type WorkingHour,
} from "@berber/shared";
import { useMemo, useState } from "react";
import * as Linking from "expo-linking";
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { addToDeviceCalendar, calendarResultCopy } from "./reminders";
import { headingFont } from "./fonts";
import { useTheme } from "./theme-context";
import { ActionButton, ConsentCheckbox } from "./ui";

const ANY = "any";
const HEADS = ["Paz", "Pzt", "Sal", "Çar", "Per", "Cum", "Cmt"];

type Busy = { staff_id: string; starts_at: string; ends_at: string };

export function CustomerBooking({
  salon,
  services,
  staff,
  workingHours,
  daysOff,
  busy,
  initialName,
  initialPhone,
  onBook,
  initialServiceId = null,
  initialStaffId = null,
}: {
  salon: Salon;
  services: Service[];
  staff: Staff[];
  workingHours: WorkingHour[];
  daysOff: DayOff[];
  busy: Busy[];
  initialName: string;
  initialPhone: string;
  initialServiceId?: string | null;
  initialStaffId?: string | null;
  onBook: (input: {
    staffId: string;
    serviceId: string;
    startsAt: Date;
    customerName: string;
    customerPhone: string;
  }) => Promise<BookAppointmentResult>;
}) {
  const { colors } = useTheme();
  const [now] = useState(() => new Date());
  const today = calendarDateInZone(now, salon.timezone);
  const presetService = initialServiceId && services.some((item) => item.id === initialServiceId) ? initialServiceId : null;
  const presetStaff = initialStaffId && staff.some((item) => item.id === initialStaffId) ? initialStaffId : null;
  const [step, setStep] = useState(presetService && presetStaff ? 2 : presetService ? 1 : 0);
  const [serviceId, setServiceId] = useState<string | null>(presetService);
  const [staffId, setStaffId] = useState<string | null>(presetStaff);
  const [date, setDate] = useState<string | null>(null);
  const [month, setMonth] = useState(today.slice(0, 7));
  const [slotIso, setSlotIso] = useState<string | null>(null);
  const [name, setName] = useState(initialName);
  const [phone, setPhone] = useState(initialPhone);
  const [consent, setConsent] = useState(false);
  const [consentInvalid, setConsentInvalid] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<BookAppointmentResult | null>(null);

  const service = services.find((item) => item.id === serviceId) ?? null;
  const barber = staff.find((item) => item.id === staffId) ?? null;
  const anyStaff = staffId === ANY;

  const roster = useMemo<BookingStaffDay[]>(() => {
    const people = anyStaff || !staffId ? staff : staff.filter((person) => person.id === staffId);
    return people.map((person) => ({
      staffId: person.id,
      workingHours: workingHours
        .filter((row) => row.staff_id === person.id)
        .map((row) => ({ dayOfWeek: row.day_of_week, startMinute: row.start_minute, endMinute: row.end_minute })),
      dayOff: false,
      busy: busy
        .filter((row) => row.staff_id === person.id)
        .map((row) => ({ startsAt: new Date(row.starts_at), endsAt: new Date(row.ends_at) })),
    }));
  }, [anyStaff, staffId, staff, workingHours, busy]);

  const grid = useMemo(() => {
    if (!service || !date) return [];
    return getBookingSlotGrid({
      date,
      timeZone: salon.timezone,
      durationMinutes: service.duration_minutes,
      staff: roster.map((person) => ({
        ...person,
        dayOff: daysOff.some((row) => row.staff_id === person.staffId && row.off_date === date),
      })),
      now,
    });
  }, [service, date, salon.timezone, roster, daysOff, now]);

  function dayOpen(day: string): boolean {
    return isBookingDayOpen({
      date: day,
      timeZone: salon.timezone,
      staff: roster.map((person) => ({
        ...person,
        dayOff: daysOff.some((row) => row.staff_id === person.staffId && row.off_date === day),
      })),
      now,
    });
  }

  async function submit() {
    if (!service || !slotIso) return;
    const cleanName = normalizePersonName(name);
    const cleanPhone = normalizeTurkishMobile(phone);
    if (!cleanName) return setError("Ad soyad en az 2 harf olmalı.");
    if (!cleanPhone) return setError("Cep telefonunu 05xx xxx xx xx biçiminde girin.");
    if (!consent) {
      setConsentInvalid(true);
      setError(null);
      return;
    }
    const chosen = grid.find((slot) => slot.startsAt.toISOString() === slotIso);
    const candidates = (chosen?.staffIds ?? []).filter((id) => anyStaff || id === staffId);
    if (candidates.length === 0) return setError("Bu saat doldu. Başka bir saat seçin.");
    setPending(true);
    setError(null);
    for (let index = 0; index < candidates.length; index += 1) {
      try {
        const booked = await onBook({
          staffId: candidates[index]!,
          serviceId: service.id,
          startsAt: new Date(slotIso),
          customerName: cleanName,
          customerPhone: cleanPhone,
        });
        setResult(booked);
        setPending(false);
        return;
      } catch (caught) {
        const message = caught instanceof Error ? caught.message : "";
        const taken = /doldu|dolu|exclusion/i.test(message);
        if (taken && index < candidates.length - 1) continue;
        setError(message || "Randevu kaydedilemedi.");
        setPending(false);
        return;
      }
    }
  }

  if (result) {
    return (
      <View style={{ gap: 8, padding: 20 }}>
        <Text style={{ color: colors.metal, fontSize: 13, fontWeight: "700", letterSpacing: 1.2 }}>RANDEVU ALINDI</Text>
        <Text style={{ color: colors.ink, fontSize: 34, fontFamily: headingFont }}>Sizi bekliyoruz.</Text>
        <Line label="Hizmet" value={result.service_name} />
        <Line label="Berber" value={result.staff_name} />
        <Line label="Zaman" value={formatLongDate(new Date(result.starts_at), salon.timezone)} />
        <Line label="Saat" value={formatSlotTime(new Date(result.starts_at), salon.timezone)} />
        <ActionButton
          label="Takvime ekle"
          tone="ghost"
          onPress={() => {
            const place = formatSalonAddress(salon) || result.salon_name;
            void addToDeviceCalendar({
              title: `${result.service_name} · ${result.salon_name}`,
              notes: [`Hizmet: ${result.service_name}`, `Berber: ${result.staff_name}`, place].filter(Boolean).join("\n"),
              location: place,
              startsAt: new Date(result.starts_at),
              endsAt: new Date(result.ends_at),
              timeZone: salon.timezone,
            }).then((saved) => {
              const copy = calendarResultCopy(saved);
              Alert.alert(copy.title, copy.body);
            });
          }}
        />
      </View>
    );
  }

  const titles = ["Hizmet Seçin", "Çalışan Seçin", "Tarih Seçin", "Saat Seçin", "Bilgileriniz"];
  const hints = [
    "",
    "",
    "",
    date ? `${formatDateLine(date)} • ${anyStaff ? "Farketmez" : (barber?.name ?? "")}` : "",
    "",
  ];

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 20, gap: 12, paddingBottom: 120 }}>
      <Text style={{ color: colors.metal, fontSize: 30, fontFamily: headingFont }}>{salon.name}</Text>
      <Text style={{ color: colors.ink, fontSize: 34, fontFamily: headingFont }}>{titles[step]}</Text>
      {hints[step] ? <Text style={{ color: colors.muted }}>{hints[step]}</Text> : null}
      {error ? <Text style={{ color: colors.bad }}>{error}</Text> : null}

      {step === 0
        ? services.map((item) => (
            <Pressable
              key={item.id}
              onPress={() => {
                setServiceId(item.id);
                setSlotIso(null);
                setStep(staffId ? 2 : 1);
              }}
              style={card(colors.card, colors.line)}
            >
              <Text style={{ color: colors.ink, fontWeight: "700" }}>{item.name}</Text>
              <Text style={{ color: colors.muted }}>{item.duration_minutes} dakika</Text>
              <Text style={{ color: colors.metal, fontWeight: "700" }}>{price(item.price_kurus)}</Text>
            </Pressable>
          ))
        : null}

      {step === 1 ? (
        <>
          <Pressable
            onPress={() => {
              setStaffId(ANY);
              setDate(null);
              setSlotIso(null);
              setStep(2);
            }}
            style={card(colors.card, colors.line)}
          >
            <Text style={{ color: colors.ink, fontWeight: "700" }}>Farketmez</Text>
          </Pressable>
          {staff.map((item) => (
            <Pressable
              key={item.id}
              onPress={() => {
                setStaffId(item.id);
                setDate(null);
                setSlotIso(null);
                setStep(2);
              }}
              style={card(colors.card, colors.line)}
            >
              <Text style={{ color: colors.ink, fontWeight: "700" }}>{item.name}</Text>
              <Text style={{ color: colors.muted }}>{item.title || "Berber"}</Text>
            </Pressable>
          ))}
        </>
      ) : null}

      {step === 2 ? (
        <Month
          month={month}
          today={today}
          selected={date}
          onMonth={setMonth}
          isOpen={dayOpen}
          onPick={(next) => {
            setDate(next);
            setSlotIso(null);
            setStep(3);
          }}
        />
      ) : null}

      {step === 3 ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {grid.map((slot) => {
            const iso = slot.startsAt.toISOString();
            const open = slot.staffIds.length > 0;
            return (
              <Pressable
                key={iso}
                disabled={!open}
                onPress={() => {
                  setSlotIso(iso);
                  setStep(4);
                }}
                style={{
                  width: "31%",
                  paddingVertical: 14,
                  borderRadius: 12,
                  alignItems: "center",
                  backgroundColor: open ? colors.card : "#F6E6E4",
                  borderWidth: 1,
                  borderColor: open ? colors.line : "transparent",
                }}
              >
                <Text style={{ color: open ? colors.ink : colors.bad, textDecorationLine: open ? "none" : "line-through", fontWeight: "700" }}>
                  {formatSlotTime(slot.startsAt, salon.timezone)}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      {step === 4 ? (
        <View style={{ gap: 10 }}>
          <Field label="Ad Soyad" value={name} onChange={setName} />
          <Field label="Telefon" value={phone} onChange={setPhone} keyboard="phone-pad" />
          <ConsentCheckbox
            checked={consent}
            invalid={consentInvalid}
            onChange={(value) => {
              setConsent(value);
              if (value) {
                setConsentInvalid(false);
                setError(null);
              }
            }}
            label={
              <Text style={{ color: colors.ink, lineHeight: 20 }}>
                Randevu oluşturmak amacıyla ad ve telefon bilgilerimin {salon.name} tarafından işlenmesini kabul ediyorum.
                Bilgileriniz yalnızca randevu takibi ve hatırlatma amacıyla kullanılır, üçüncü kişilerle paylaşılmaz.
              </Text>
            }
            extra={
              <Pressable
                onPress={() => {
                  void Linking.openURL(`${webBaseUrl(process.env.EXPO_PUBLIC_SITE_URL)}/kvkk`);
                }}
              >
                <Text style={{ color: colors.clay, fontWeight: "700", marginTop: 6 }}>KVKK metnini oku</Text>
              </Pressable>
            }
          />
          <ActionButton label={pending ? "Kaydediliyor…" : "Randevuyu onayla"} onPress={() => void submit()} disabled={pending} />
        </View>
      ) : null}

      {step > 0 ? (
        <Pressable onPress={() => setStep((value) => value - 1)}>
          <Text style={{ color: colors.muted }}>← Geri</Text>
        </Pressable>
      ) : null}
    </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Month({
  month,
  today,
  selected,
  onMonth,
  isOpen,
  onPick,
}: {
  month: string;
  today: string;
  selected: string | null;
  onMonth: (month: string) => void;
  isOpen: (day: string) => boolean;
  onPick: (day: string) => void;
}) {
  const { colors } = useTheme();
  const start = `${month}-01`;
  const lead = weekdayIndex(start);
  const cells: Array<string | null> = Array.from({ length: lead }, () => null);
  let cursor = start;
  while (cursor.slice(0, 7) === month) {
    cells.push(cursor);
    cursor = addCalendarDays(cursor, 1);
  }
  const titleMonth = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"][
    Number(month.slice(5, 7)) - 1
  ];
  return (
    <View style={{ backgroundColor: colors.card, borderRadius: 20, padding: 12, borderWidth: 1, borderColor: colors.line }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
        <Pressable onPress={() => onMonth(shiftMonth(month, -1))}>
          <Text style={{ color: colors.ink, fontSize: 18 }}>←</Text>
        </Pressable>
        <Text style={{ color: colors.ink, fontWeight: "700" }}>
          {titleMonth} {month.slice(0, 4)}
        </Text>
        <Pressable onPress={() => onMonth(shiftMonth(month, 1))}>
          <Text style={{ color: colors.ink, fontSize: 18 }}>→</Text>
        </Pressable>
      </View>
      <View style={{ flexDirection: "row", marginTop: 8 }}>
        {HEADS.map((day) => (
          <Text key={day} style={{ width: "14.28%", textAlign: "center", color: colors.muted, fontSize: 12 }}>
            {day}
          </Text>
        ))}
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
        {cells.map((day, index) => {
          if (!day) return <View key={`e-${index}`} style={{ width: "14.28%", height: 36 }} />;
          const open = isOpen(day);
          const isSelected = day === selected;
          return (
            <Pressable key={day} disabled={!open} onPress={() => onPick(day)} style={{ width: "14.28%", height: 36, alignItems: "center", justifyContent: "center" }}>
              <Text style={{ color: isSelected ? colors.onMetal : open ? colors.ink : colors.muted, opacity: open ? 1 : 0.35, fontWeight: day === today ? "700" : "400" }}>
                {Number(day.slice(8, 10))}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function Field({
  label,
  value,
  onChange,
  keyboard,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  keyboard?: "phone-pad";
}) {
  const { colors } = useTheme();
  return (
    <View>
      <Text style={{ color: colors.ink, fontWeight: "600", marginBottom: 6 }}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChange}
        keyboardType={keyboard}
        style={{
          backgroundColor: colors.card,
          color: colors.ink,
          borderColor: colors.line,
          borderWidth: 1,
          borderRadius: 16,
          paddingHorizontal: 14,
          paddingVertical: 12,
        }}
      />
    </View>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 12 }}>
      <Text style={{ color: colors.muted }}>{label}</Text>
      <Text style={{ color: colors.ink, fontWeight: "600", flex: 1, textAlign: "right" }}>{value}</Text>
    </View>
  );
}

function card(background: string, border: string) {
  return { backgroundColor: background, borderColor: border, borderWidth: 1, borderRadius: 18, padding: 14, gap: 4 };
}

function price(kurus: number): string {
  const formatted = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 2 }).format(kurus / 100);
  return `${formatted} ₺`;
}

function shiftMonth(month: string, delta: number): string {
  const year = Number(month.slice(0, 4));
  const mon = Number(month.slice(5, 7));
  const next = new Date(Date.UTC(year, mon - 1 + delta, 1));
  return `${next.getUTCFullYear()}-${String(next.getUTCMonth() + 1).padStart(2, "0")}`;
}
