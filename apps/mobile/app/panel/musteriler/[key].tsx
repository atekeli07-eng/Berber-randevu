import { formatLongDate, formatSlotTime, formatTurkishMobile, toTelHref } from "@berber/shared";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Linking, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { loadSalonCustomers, loadSalonGraph, type SalonCustomer } from "@/src/data";
import { useColors } from "@/src/theme-context";
import { ActionButton, FormScroll, ScreenTitle } from "@/src/ui";

export default function CustomerDetailScreen() {
  const params = useLocalSearchParams<{ key: string }>();
  const key = decodeURIComponent(typeof params.key === "string" ? params.key : "");
  const colors = useColors();
  const router = useRouter();
  const [customer, setCustomer] = useState<SalonCustomer | null>(null);
  const [zone, setZone] = useState("Europe/Istanbul");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      try {
        const graph = await loadSalonGraph();
        setZone(graph.salon.timezone);
        const rows = await loadSalonCustomers(graph.salon);
        setCustomer(rows.find((item) => item.key === key) ?? null);
        setError(null);
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : "Müşteri açılamadı.");
      }
    })();
  }, [key]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.paper }} edges={["top"]}>
      <FormScroll contentContainerStyle={{ padding: 20, gap: 10 }}>
        <ScreenTitle title={customer?.name ?? "Müşteri"} kicker="GEÇMİŞ" />
        {error ? <Text style={{ color: colors.bad }}>{error}</Text> : null}
        {!customer && !error ? <Text style={{ color: colors.muted }}>Müşteri bulunamadı.</Text> : null}
        {customer ? (
          <>
            <Text style={{ color: colors.ink }}>{customer.phone ? formatTurkishMobile(customer.phone) : "Telefon yok"}</Text>
            <Text style={{ color: colors.muted }}>{customer.visitCount} randevu</Text>
            {customer.phone ? (
              <ActionButton label="Ara" onPress={() => void Linking.openURL(toTelHref(customer.phone))} />
            ) : null}
            <ActionButton
              tone="ghost"
              label="Randevu yaz"
              onPress={() =>
                router.push({
                  pathname: "/panel/randevular",
                  params: { ad: customer.name, tel: customer.phone },
                })
              }
            />
            {customer.visits.map((visit) => (
              <View key={visit.id} style={{ backgroundColor: colors.card, borderRadius: 16, borderWidth: 1, borderColor: colors.line, padding: 12, gap: 4 }}>
                <Text style={{ color: colors.ink, fontWeight: "700" }}>
                  {formatLongDate(new Date(visit.startsAt), zone)} · {formatSlotTime(new Date(visit.startsAt), zone)}
                </Text>
                <Text style={{ color: colors.muted }}>{[visit.staffName, visit.serviceName].filter(Boolean).join(" · ")}</Text>
                <Text style={{ color: colors.gold, fontWeight: "700" }}>{visit.status === "done" ? "Tamamlandı" : "Rezerve"}</Text>
              </View>
            ))}
          </>
        ) : null}
        <ActionButton tone="ghost" label="Geri" onPress={() => router.back()} />
      </FormScroll>
    </SafeAreaView>
  );
}
