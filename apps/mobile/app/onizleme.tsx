import { CustomerBooking } from "@/src/customer-booking";
import { QrMark } from "@/src/qr-mark";
import { headingFont } from "@/src/fonts";
import { useColors } from "@/src/theme-context";
import { ThemeSwitch } from "@/src/ui";
import type { DayOff, Salon, Service, Staff, WorkingHour } from "@berber/shared";
import { useLocalSearchParams } from "expo-router";
import { ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const stamp = "2026-12-15T00:00:00.000Z";
const salon: Salon = {
  id: "salon-ornek",
  owner_id: "owner",
  name: "Sakal & Makas",
  slug: "sakal-makas",
  phone: null,
  address: null,
  district: null,
  city: "İstanbul",
  description: "Erkek kuaförü",
  maps_url: null,
  instagram: null,
  hours_summary: null,
  max_active_bookings: 3,
  max_daily_bookings: 1,
  cancellation_cutoff_hours: 3,
  logo_path: null,
  cover_path: null,
  timezone: "Europe/Istanbul",
  referral_code: "K7NP3Q",
  created_at: stamp,
  updated_at: stamp,
};
const services: Service[] = [
  { id: "a", salon_id: salon.id, name: "Saç kesimi", duration_minutes: 30, price_kurus: 35000, description: null, active: true, sort_order: 0, created_at: stamp, updated_at: stamp },
  { id: "b", salon_id: salon.id, name: "Sakal tıraşı", duration_minutes: 20, price_kurus: 20000, description: null, active: true, sort_order: 1, created_at: stamp, updated_at: stamp },
];
const staff: Staff[] = [
  { id: "e", salon_id: salon.id, name: "Emre Usta", title: "Kurucu & Usta Berber", active: true, user_id: null, created_at: stamp, updated_at: stamp },
];
const workingHours: WorkingHour[] = [1, 2, 3, 4, 5, 6].map((day) => ({
  id: `h-${day}`,
  staff_id: "e",
  day_of_week: day,
  start_minute: 10 * 60,
  end_minute: 19 * 60,
}));
const daysOff: DayOff[] = [];

export default function MobilePreview() {
  const colors = useColors();
  const params = useLocalSearchParams<{ ekran?: string }>();
  const ekran = typeof params.ekran === "string" ? params.ekran : "kod";
  if (ekran === "randevu") {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.paper }}>
        <CustomerBooking
          salon={salon}
          services={services}
          staff={staff}
          workingHours={workingHours}
          daysOff={daysOff}
          busy={[]}
          initialName="Ayşe Demir"
          initialPhone="05329998877"
          onBook={async () => {
            throw new Error("Örnek");
          }}
        />
      </SafeAreaView>
    );
  }
  if (ekran === "ozet") {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.paper }}>
        <View style={{ padding: 20, gap: 8 }}>
          <Text style={{ color: colors.muted }}>Örnek ekran. Supabase’e yazılmaz.</Text>
          <Text style={{ color: colors.gold, fontSize: 12, fontWeight: "700", letterSpacing: 1.2 }}>GÜNÜN ÖZETİ</Text>
          <Text style={{ color: colors.ink, fontSize: 34, fontFamily: headingFont }}>3 randevu</Text>
          <Text style={{ color: colors.ink }}>Sıradaki: 14:00 · Ayşe Demir · Saç kesimi</Text>
          <Text style={{ color: colors.muted }}>8 boş başlangıç kaldı.</Text>
        </View>
      </SafeAreaView>
    );
  }
  if (ekran === "liste") {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.paper }}>
        <ScrollView contentContainerStyle={{ padding: 20, gap: 12 }}>
          <Text style={{ color: colors.ink, fontSize: 34, fontFamily: headingFont }}>Randevularım</Text>
          <View style={{ backgroundColor: colors.card, borderRadius: 18, padding: 14, gap: 4, borderWidth: 1, borderColor: colors.line }}>
            <Text style={{ color: colors.ink, fontWeight: "700" }}>Saç kesimi</Text>
            <Text style={{ color: colors.muted }}>Sakal & Makas · Emre Usta</Text>
            <Text style={{ color: colors.ink }}>16 Aralık 2026 Çarşamba · 14:00</Text>
            <Text style={{ color: colors.muted }}>Geçmiş randevu</Text>
            <Text style={{ color: colors.metal, fontWeight: "700", marginTop: 6 }}>Tekrar randevu al</Text>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.paper }}>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 12 }}>
        <ThemeSwitch />
        <Text style={{ color: colors.muted }}>Örnek ekran. Supabase’e yazılmaz.</Text>
        <Text style={{ color: colors.ink, fontSize: 34, fontFamily: headingFont }}>Müşteri kodu</Text>
        <Text style={{ color: colors.metal, fontSize: 28, letterSpacing: 4, fontWeight: "700" }}>K7NP3Q</Text>
        <Text style={{ color: colors.muted }}>Müşteri bu kodu uygulamaya yazar veya QR’ı okutur.</Text>
        <View style={{ backgroundColor: colors.card, borderRadius: 24, borderWidth: 1, borderColor: colors.line, padding: 20, gap: 8 }}>
          <Text style={{ color: colors.gold, letterSpacing: 2, fontSize: 12 }}>BERBER & KUAFÖR</Text>
          <Text style={{ color: colors.gold, letterSpacing: 1.6, fontSize: 11 }}>ONLINE RANDEVU</Text>
          <Text style={{ color: colors.ink, fontSize: 34, fontFamily: headingFont }}>Sakal & Makas</Text>
          <QrMark text="https://berberimrandevu.example/k/K7NP3Q" />
          <Text style={{ color: colors.gold, fontSize: 22, letterSpacing: 3 }}>K7NP3Q</Text>
          <Text style={{ color: colors.ink }}>Berberimrandevu</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
