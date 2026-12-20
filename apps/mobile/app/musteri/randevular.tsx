import { customerCancelHint, formatLongDate, formatSlotTime } from "@berber/shared";
import { useCallback, useState } from "react";
import { Alert, Pressable, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import { cancelMyAppointment, loadMyAppointments, type CustomerAppointment } from "@/src/customer";
import { headingFont } from "@/src/fonts";
import { addToDeviceCalendar, calendarResultCopy } from "@/src/reminders";
import { useColors } from "@/src/theme-context";
import { ActionButton, FormScroll } from "@/src/ui";

export default function MyAppointments() {
  const colors = useColors();
  const router = useRouter();
  const [rows, setRows] = useState<CustomerAppointment[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setRows(await loadMyAppointments());
      setError(null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Randevular okunamadı.");
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  async function cancel(id: string) {
    try {
      await cancelMyAppointment(id);
      setRows((current) => current.filter((row) => row.id !== id));
      await load();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "İptal edilemedi.");
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.paper }} edges={["top"]}>
      <FormScroll contentContainerStyle={{ padding: 20, gap: 12 }}>
        <Text style={{ color: colors.ink, fontSize: 34, fontFamily: headingFont }}>Randevularım</Text>
        {error ? <Text style={{ color: colors.bad }}>{error}</Text> : null}
        {rows.length === 0 ? <Text style={{ color: colors.muted }}>Kayıtlı randevunuz yok.</Text> : null}
        {rows.map((item) => {
          const upcoming = item.status === "booked" && new Date(item.startsAt).getTime() > Date.now();
          return (
            <View key={item.id} style={{ backgroundColor: colors.card, borderRadius: 18, padding: 14, gap: 4, borderWidth: 1, borderColor: colors.line }}>
              <Text style={{ color: colors.ink, fontWeight: "700" }}>{item.serviceName}</Text>
              <Text style={{ color: colors.muted }}>{item.salonName} · {item.staffName}</Text>
              <Text style={{ color: colors.ink }}>
                {formatLongDate(new Date(item.startsAt), item.timezone)} · {formatSlotTime(new Date(item.startsAt), item.timezone)}
              </Text>
              <Text style={{ color: colors.muted }}>{label(item.status)}</Text>
              {new Date(item.endsAt).getTime() < Date.now() ? (
                <Pressable
                  onPress={() =>
                    router.push(
                      `/musteri/randevu-al?hizmet=${item.serviceId ?? ""}&calisan=${item.staffId ?? ""}&salon=${item.salonSlug}`,
                    )
                  }
                >
                  <Text style={{ color: colors.metal, fontWeight: "700", marginTop: 6 }}>Tekrar randevu al</Text>
                </Pressable>
              ) : null}
              {upcoming ? (
                <>
                  <Text style={{ color: colors.muted }}>{customerCancelHint(item.cutoffHours)}</Text>
                  <ActionButton
                    tone="ghost"
                    label="Takvime ekle"
                    onPress={() => {
                      void addToDeviceCalendar({
                        title: `${item.serviceName} · ${item.salonName}`,
                        notes: [`Hizmet: ${item.serviceName}`, `Berber: ${item.staffName}`, item.salonAddress].filter(Boolean).join("\n"),
                        location: item.salonAddress || item.salonName,
                        startsAt: new Date(item.startsAt),
                        endsAt: new Date(item.endsAt),
                        timeZone: item.timezone,
                      }).then((saved) => {
                        const copy = calendarResultCopy(saved);
                        Alert.alert(copy.title, copy.body);
                      });
                    }}
                  />
                  <ActionButton tone="ghost" label="Ertele" onPress={() => router.push(`/musteri/randevu/${item.id}`)} />
                  <ActionButton tone="danger" label="İptal et" onPress={() => void cancel(item.id)} />
                </>
              ) : null}
            </View>
          );
        })}
      </FormScroll>
    </SafeAreaView>
  );
}

function label(status: string): string {
  if (status === "done") return "Tamamlandı";
  if (status === "cancelled") return "İptal";
  if (status === "blocked") return "Kapalı";
  return "Rezerve";
}
