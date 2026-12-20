import { addCalendarDays, canHideAppointment, formatDayHeading, formatSlotTime, formatTurkishMobile } from "@berber/shared";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Pressable, RefreshControl, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { hideSalonAppointment, loadAppointments, loadSalonGraph, todayInSalon, type MobileAppointment } from "@/src/data";
import { DeskSheets } from "@/src/desk-form";
import { SwipeToDeleteRow } from "@/src/swipe-to-delete";
import type { Palette } from "@/src/theme";
import { useColors } from "@/src/theme-context";
import { BackLink } from "@/src/menu-sheet";
import { ActionButton, FormScroll, ScreenTitle } from "@/src/ui";
import type { Salon } from "@berber/shared";

export default function AppointmentsScreen({ embedded = false }: { embedded?: boolean }) {
  const router = useRouter();
  const params = useLocalSearchParams<{ ad?: string; tel?: string }>();
  const colors = useColors();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [salon, setSalon] = useState<Salon | null>(null);
  const [date, setDate] = useState<string | null>(null);
  const [rows, setRows] = useState<MobileAppointment[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [sheet, setSheet] = useState<"appointment" | "block" | null>(null);
  const [sheetKey, setSheetKey] = useState(0);
  const dateRef = useRef<string | null>(null);
  const prefilled = useRef(false);
  const initialName = typeof params.ad === "string" ? params.ad : "";
  const initialPhone = typeof params.tel === "string" ? params.tel : "";

  function openSheet(next: "appointment" | "block") {
    setSheetKey((value) => value + 1);
    setSheet(next);
  }

  useEffect(() => {
    if (prefilled.current || (!initialName && !initialPhone)) return;
    prefilled.current = true;
    openSheet("appointment");
  }, [initialName, initialPhone]);

  const load = useCallback(async (nextDate?: string) => {
    try {
      const graph = await loadSalonGraph();
      const day = nextDate ?? dateRef.current ?? todayInSalon(graph.salon);
      dateRef.current = day;
      const list = await loadAppointments(graph.salon, day);
      setSalon(graph.salon);
      setDate(day);
      setRows(list);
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

  async function hide(id: string) {
    try {
      await hideSalonAppointment(id);
      setRows((current) => current.filter((row) => row.id !== id));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Randevu silinemedi.");
      await load();
    }
  }

  const today = salon ? todayInSalon(salon) : null;

  return (
    <SafeAreaView style={styles.safe} edges={embedded ? [] : ["top"]}>
      <FormScroll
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
        {embedded ? null : <BackLink onPress={() => router.replace("/panel/randevu")} />}
        <ScreenTitle title="Randevular" kicker={date && salon ? formatDayHeading(date, salon.timezone) : "GÜN"} />
        <View style={styles.actions}>
          <View style={styles.action}>
            <ActionButton label="+ Randevu ekle" onPress={() => openSheet("appointment")} />
          </View>
          <View style={styles.action}>
            <ActionButton tone="ghost" label="Saat kapat" onPress={() => openSheet("block")} />
          </View>
        </View>
        <View style={styles.row}>
          <DayNav label="Önceki gün" active={false} onPress={() => date && void load(addCalendarDays(date, -1))} />
          <DayNav label="Bugün" active={Boolean(today && date === today)} onPress={() => salon && void load(todayInSalon(salon))} />
          <DayNav label="Sonraki gün" active={false} onPress={() => date && void load(addCalendarDays(date, 1))} />
        </View>
        {error ? <Text style={styles.error}>{error}</Text> : null}
        {rows.length === 0 ? <Text style={styles.muted}>Randevu yok</Text> : null}
        {rows.map((item) => (
          <SwipeToDeleteRow
            key={item.id}
            enabled={canHideAppointment(item.status, item.startsAt)}
            onDelete={() => hide(item.id)}
          >
            <Pressable
              onPress={() => router.push(`/panel/randevu/${item.id}`)}
              style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}
            >
              <Text style={styles.time}>
                {salon ? formatSlotTime(new Date(item.startsAt), salon.timezone) : ""} · {item.customerName}
              </Text>
              <Text style={styles.muted}>
                {[item.staffName, item.serviceName, item.customerPhone ? formatTurkishMobile(item.customerPhone) : ""]
                  .filter(Boolean)
                  .join(" · ")}
              </Text>
              <Text style={styles.status}>
                {item.status === "booked" ? "Rezerve" : item.status === "done" ? "Tamamlandı" : item.status === "blocked" ? "Kapalı" : "İptal"}
              </Text>
            </Pressable>
          </SwipeToDeleteRow>
        ))}
      </FormScroll>
      <DeskSheets
        open={sheet}
        sheetKey={sheetKey}
        initialDay={date}
        initialName={initialName}
        initialPhone={initialPhone}
        onClose={() => setSheet(null)}
        onSaved={(day) => {
          setSheet(null);
          void load(day);
        }}
      />
    </SafeAreaView>
  );
}

function DayNav({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  const colors = useColors();
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: active }} onPress={onPress}>
      {({ pressed }) => (
        <View
          style={{
            borderRadius: 999,
            borderWidth: 1,
            borderColor: active ? colors.metalDeep : colors.line,
            backgroundColor: active ? colors.metal : pressed ? "#E7D7B4" : colors.card,
            paddingHorizontal: 14,
            paddingVertical: 10,
            transform: [{ scale: pressed ? 0.96 : 1 }],
            opacity: pressed ? 0.8 : 1,
          }}
        >
          <Text style={{ color: active ? colors.onMetal : colors.clay, fontWeight: "700" }}>{label}</Text>
        </View>
      )}
    </Pressable>
  );
}

function createStyles(colors: Palette) {
  return StyleSheet.create({
    safe: { flex: 1, backgroundColor: colors.paper },
    content: { padding: 20, gap: 12, paddingBottom: 120 },
    actions: { flexDirection: "row", gap: 10 },
    action: { flex: 1 },
    row: { flexDirection: "row", justifyContent: "space-between", gap: 8 },
    card: { backgroundColor: colors.card, borderRadius: 20, borderWidth: 1, borderColor: colors.line, padding: 14, gap: 4 },
    cardPressed: { opacity: 0.82, transform: [{ scale: 0.99 }] },
    time: { fontSize: 16, fontWeight: "700", color: colors.ink },
    muted: { color: colors.muted },
    status: { color: colors.gold, fontWeight: "700", marginTop: 4 },
    error: { color: colors.bad },
  });
}
