import {
  WEEKDAYS,
  formatMinuteOfDay,
  normalizePersonName,
  translateError,
  type DayOff,
  type Staff,
  type StaffBlockedHour,
  type WorkingHour,
} from "@berber/shared";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { Alert, Pressable, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { loadSalonGraph, todayInSalon } from "@/src/data";
import { DayChips, HALF_HOUR_MINUTES, MinuteChips, upcomingDates } from "@/src/pickers";
import { getSupabase } from "@/src/supabase";
import { useColors } from "@/src/theme-context";
import { ActionButton, FormScroll, ScreenTitle } from "@/src/ui";

type Shift = { start: number; end: number };
type DayState = { enabled: boolean; first: Shift; second: Shift | null };

function initialDays(hours: WorkingHour[]): DayState[] {
  return WEEKDAYS.map((day) => {
    const rows = hours.filter((hour) => hour.day_of_week === day.value).sort((a, b) => a.start_minute - b.start_minute);
    const first = rows[0];
    const second = rows[1];
    return {
      enabled: rows.length > 0,
      first: { start: first?.start_minute ?? 9 * 60, end: first?.end_minute ?? 19 * 60 },
      second: second ? { start: second.start_minute, end: second.end_minute } : null,
    };
  });
}

export default function StaffDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const colors = useColors();
  const router = useRouter();
  const [person, setPerson] = useState<Staff | null>(null);
  const [name, setName] = useState("");
  const [title, setTitle] = useState("");
  const [active, setActive] = useState(true);
  const [days, setDays] = useState<DayState[]>(() => initialDays([]));
  const [offs, setOffs] = useState<DayOff[]>([]);
  const [blocks, setBlocks] = useState<StaffBlockedHour[]>([]);
  const [today, setToday] = useState("");
  const [offDate, setOffDate] = useState("");
  const [blockDate, setBlockDate] = useState("");
  const [blockStart, setBlockStart] = useState(12 * 60);
  const [blockEnd, setBlockEnd] = useState(14 * 60);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const graph = await loadSalonGraph();
      const found = graph.staff.find((item) => item.id === id) ?? null;
      setPerson(found);
      if (!found) {
        setError("Personel bulunamadı.");
        return;
      }
      const day = todayInSalon(graph.salon);
      setToday(day);
      setOffDate((current) => current || day);
      setBlockDate((current) => current || day);
      setName(found.name);
      setTitle(found.title ?? "");
      setActive(found.active);
      setDays(initialDays(graph.workingHours.filter((row) => row.staff_id === found.id)));
      setOffs(graph.daysOff.filter((row) => row.staff_id === found.id).sort((a, b) => a.off_date.localeCompare(b.off_date)));
      setBlocks(
        graph.blockedHours
          .filter((row) => row.staff_id === found.id)
          .sort((a, b) => a.block_date.localeCompare(b.block_date) || a.start_minute - b.start_minute),
      );
      setError(null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Personel açılamadı.");
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  async function saveProfile() {
    if (!person) return;
    const clean = normalizePersonName(name);
    if (!clean) {
      setError("Ad en az 2 harf olmalı.");
      return;
    }
    const { error: updateError } = await getSupabase().from("staff").update({ name: clean, title: title.trim() || null, active }).eq("id", person.id);
    if (updateError) {
      setError(translateError(updateError));
      return;
    }
    setInfo("Personel kaydedildi.");
    setError(null);
    await load();
  }

  async function saveHours() {
    if (!person) return;
    const payload: Array<{ day_of_week: number; start_minute: number; end_minute: number }> = [];
    for (let index = 0; index < WEEKDAYS.length; index += 1) {
      const day = days[index];
      const meta = WEEKDAYS[index];
      if (!day || !meta || !day.enabled) continue;
      const shifts = [day.first, ...(day.second ? [day.second] : [])];
      for (const shift of shifts) {
        if (shift.end <= shift.start) {
          setError(`${meta.long} saatleri geçersiz.`);
          return;
        }
        payload.push({ day_of_week: meta.value, start_minute: shift.start, end_minute: shift.end });
      }
    }
    const { error: rpcError } = await getSupabase().rpc("replace_working_hours", { p_staff_id: person.id, p_hours: payload });
    if (rpcError) {
      setError(translateError(rpcError));
      return;
    }
    setError(null);
    setInfo("Çalışma saatleri güncellendi.");
    await load();
  }

  async function addOff() {
    if (!person || !/^\d{4}-\d{2}-\d{2}$/.test(offDate)) {
      setError("İzin günü seçin.");
      return;
    }
    const { error: insertError } = await getSupabase().from("days_off").insert({ staff_id: person.id, off_date: offDate, reason: null });
    if (insertError) {
      setError(translateError(insertError));
      return;
    }
    setError(null);
    setInfo("İzin günü eklendi.");
    await load();
  }

  async function removeOff(offId: string) {
    const { error: deleteError } = await getSupabase().from("days_off").delete().eq("id", offId);
    if (deleteError) {
      setError(translateError(deleteError));
      return;
    }
    await load();
  }

  async function addBlock() {
    if (!person) return;
    if (blockEnd <= blockStart) {
      setError("Bitiş, başlangıçtan sonra olmalı.");
      return;
    }
    const { error: insertError } = await getSupabase().from("staff_blocked_hours").insert({
      staff_id: person.id,
      block_date: blockDate,
      start_minute: blockStart,
      end_minute: blockEnd,
      reason: reason.trim() || null,
    });
    if (insertError) {
      setError(translateError(insertError));
      return;
    }
    setReason("");
    setError(null);
    setInfo("Kapalı saat eklendi. Müşteri bu aralığı seçemez.");
    await load();
  }

  async function removeBlock(blockId: string) {
    const { error: deleteError } = await getSupabase().from("staff_blocked_hours").delete().eq("id", blockId);
    if (deleteError) {
      setError(translateError(deleteError));
      return;
    }
    await load();
  }

  function patchDay(index: number, patch: Partial<DayState>) {
    setDays((current) => current.map((day, i) => (i === index ? { ...day, ...patch } : day)));
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.paper }} edges={["top"]}>
      <FormScroll contentContainerStyle={{ padding: 20, gap: 10 }}>
        <ScreenTitle title={person?.name ?? "Personel"} kicker="ÇALIŞMA" />
        {error ? <Text style={{ color: colors.bad }}>{error}</Text> : null}
        {info ? <Text style={{ color: colors.good }}>{info}</Text> : null}
        <Text style={{ color: colors.ink, fontWeight: "700" }}>Ad</Text>
        <TextInput value={name} onChangeText={setName} style={field(colors)} />
        <Text style={{ color: colors.ink, fontWeight: "700" }}>Ünvan</Text>
        <TextInput value={title} onChangeText={setTitle} style={field(colors)} />
        <Pressable onPress={() => setActive((value) => !value)} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <View style={{ width: 22, height: 22, borderRadius: 6, borderWidth: 1, borderColor: colors.line, backgroundColor: active ? colors.metal : colors.card }} />
          <Text style={{ color: colors.ink, fontWeight: "600" }}>Randevuya açık</Text>
        </Pressable>
        <ActionButton label="Kaydet" onPress={() => void saveProfile()} />

        <Text style={{ color: colors.ink, fontSize: 22, fontWeight: "700", marginTop: 8 }}>Haftalık saatler</Text>
        <Text style={{ color: colors.muted }}>Öğle arası için ikinci aralığı açın. Aralıklar çakışmamalı.</Text>
        {WEEKDAYS.map((meta, index) => {
          const day = days[index];
          if (!day) return null;
          return (
            <View key={meta.value} style={{ borderWidth: 1, borderColor: colors.line, borderRadius: 16, padding: 12, gap: 8, backgroundColor: colors.card }}>
              <Pressable onPress={() => patchDay(index, { enabled: !day.enabled })}>
                <Text style={{ color: colors.ink, fontWeight: "700" }}>{day.enabled ? "Açık" : "Kapalı"} · {meta.long}</Text>
              </Pressable>
              {day.enabled ? (
                <>
                  <Text style={{ color: colors.muted }}>Başlangıç {formatMinuteOfDay(day.first.start)}</Text>
                  <MinuteChips minutes={HALF_HOUR_MINUTES} selected={day.first.start} onSelect={(start) => patchDay(index, { first: { ...day.first, start } })} />
                  <Text style={{ color: colors.muted }}>Bitiş {formatMinuteOfDay(day.first.end)}</Text>
                  <MinuteChips minutes={HALF_HOUR_MINUTES} selected={day.first.end} onSelect={(end) => patchDay(index, { first: { ...day.first, end } })} />
                  {day.second ? (
                    <>
                      <Text style={{ color: colors.muted }}>İkinci aralık {formatMinuteOfDay(day.second.start)}–{formatMinuteOfDay(day.second.end)}</Text>
                      <MinuteChips minutes={HALF_HOUR_MINUTES} selected={day.second.start} onSelect={(start) => patchDay(index, { second: { ...day.second!, start } })} />
                      <MinuteChips minutes={HALF_HOUR_MINUTES} selected={day.second.end} onSelect={(end) => patchDay(index, { second: { ...day.second!, end } })} />
                    </>
                  ) : null}
                  <Text style={{ color: colors.clay, fontWeight: "700" }} onPress={() => patchDay(index, { second: day.second ? null : { start: 13 * 60, end: 19 * 60 } })}>
                    {day.second ? "İkinci aralığı kaldır" : "Öğle arası ekle"}
                  </Text>
                </>
              ) : (
                <Text style={{ color: colors.muted }}>Bu gün kapalı.</Text>
              )}
            </View>
          );
        })}
        <ActionButton label="Saatleri kaydet" onPress={() => void saveHours()} />

        <Text style={{ color: colors.ink, fontSize: 22, fontWeight: "700", marginTop: 8 }}>İzin günleri</Text>
        {today ? <DayChips dates={upcomingDates(today, 30)} selected={offDate} today={today} onSelect={setOffDate} /> : null}
        <ActionButton tone="ghost" label="Seçilen günü izin yap" onPress={() => void addOff()} />
        {offs.map((day) => (
          <View key={day.id} style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <Text style={{ color: colors.ink }}>{day.off_date}{day.reason ? ` · ${day.reason}` : ""}</Text>
            <Text style={{ color: colors.bad, fontWeight: "700" }} onPress={() => void removeOff(day.id)}>Kaldır</Text>
          </View>
        ))}

        <Text style={{ color: colors.ink, fontSize: 22, fontWeight: "700", marginTop: 8 }}>Kapalı saat</Text>
        <Text style={{ color: colors.muted }}>Örneğin öğle işi için 12:00–14:00. Müşteri bu aralığı göremez.</Text>
        {today ? <DayChips dates={upcomingDates(today, 30)} selected={blockDate} today={today} onSelect={setBlockDate} /> : null}
        <Text style={{ color: colors.muted }}>Başlangıç</Text>
        <MinuteChips minutes={HALF_HOUR_MINUTES} selected={blockStart} onSelect={setBlockStart} />
        <Text style={{ color: colors.muted }}>Bitiş</Text>
        <MinuteChips minutes={HALF_HOUR_MINUTES.filter((minute) => minute > blockStart)} selected={blockEnd} onSelect={setBlockEnd} />
        <TextInput value={reason} onChangeText={setReason} placeholder="Not, isteğe bağlı" placeholderTextColor={colors.muted} style={field(colors)} />
        <ActionButton label="Aralığı kapat" onPress={() => void addBlock()} />
        {blocks.map((block) => (
          <View key={block.id} style={{ flexDirection: "row", justifyContent: "space-between", gap: 8 }}>
            <Text style={{ color: colors.ink, flex: 1 }}>
              {block.block_date} · {formatMinuteOfDay(block.start_minute)}–{formatMinuteOfDay(block.end_minute)}
              {block.reason ? ` · ${block.reason}` : ""}
            </Text>
            <Text style={{ color: colors.bad, fontWeight: "700" }} onPress={() => void removeBlock(block.id)}>Kaldır</Text>
          </View>
        ))}

        <ActionButton
          tone="danger"
          label="Personeli sil"
          onPress={() =>
            Alert.alert("Personel silinsin mi?", "Randevusu olan personel silinemez. Pasife alabilirsiniz.", [
              { text: "Vazgeç", style: "cancel" },
              {
                text: "Sil",
                style: "destructive",
                onPress: () => {
                  if (!person) return;
                  void getSupabase()
                    .from("staff")
                    .delete()
                    .eq("id", person.id)
                    .then(({ error: deleteError }) => {
                      if (deleteError) {
                        setError(translateError(deleteError));
                        return;
                      }
                      router.replace("/panel/personel");
                    });
                },
              },
            ])
          }
        />
        <ActionButton tone="ghost" label="Geri" onPress={() => router.back()} />
      </FormScroll>
    </SafeAreaView>
  );
}

function field(colors: { card: string; line: string; ink: string }) {
  return {
    backgroundColor: colors.card,
    color: colors.ink,
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 12,
  };
}
